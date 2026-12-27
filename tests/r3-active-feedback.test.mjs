import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {handleR3Review} from '../src/server/r3-review-store.mjs';

const release='MSG0585-R3',sourceSha='e27b3a1ea210fbdad4e1a7a8cf7537619820bad5db7e6ccac7cd1d5aaa09d144';
const currentHash='c'.repeat(64),oldHash='a'.repeat(64);
const target={screen:'login',state:'empty',variant:'email',viewport:390,artifactHash:currentHash};
function fixture(t,comments=[],{includeActiveTarget,legacyKey='login/empty/email/390'}={}){
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  db.exec(readFileSync(new URL('../migrations/0001_r3_qa.sql',import.meta.url),'utf8'));
  db.exec(readFileSync(new URL('../migrations/0021_qa_feedback_parent_index.sql',import.meta.url),'utf8'));
  const payload=JSON.stringify({status:'fix',comments,note:'보존할 원래 화면 메모'});
  db.prepare('INSERT INTO qa_legacy_sources(sha256,original_bytes,chunk_count,record_count,normalization_version) VALUES(?,0,0,1,1)').run(sourceSha);
  db.prepare('INSERT INTO qa_legacy_records VALUES(?,?,?,?,?)').run(sourceSha,legacyKey,'/records/original',1,payload);
  db.prepare('UPDATE qa_legacy_sources SET complete=1 WHERE sha256=?').run(sourceSha);
  const calls=[];
  const binding={prepare(sql){return {bind(...args){calls.push({sql,args});const statement=db.prepare(sql);return {
    first:async()=>statement.get(...args),all:async()=>({results:statement.all(...args)}),run:async()=>({meta:statement.run(...args)})
  };}};}};
  let request=0;
  const seed=(kind,id,data,{action='save',revision=1}={})=>Number(db.prepare(`INSERT INTO qa_review_events
    (release,kind,id,revision,action,reason,data,actor,request_key,request_hash) VALUES(?,?,?,?,?,'fixture',?,'owner',?,?)`)
    .run(release,kind,id,revision,action,JSON.stringify(data),'request-'+(++request),'0'.repeat(64)).lastInsertRowid);
  const read=async suffix=>{
    const url=new URL('https://qa.invalid'+suffix);
    return handleR3Review({request:new Request(url),env:{ORDER_QA_DB:binding},actor:{id:'owner'},path:url.pathname,currentArtifactHash:async()=>currentHash,includeActiveTarget});
  };
  const records=extra=>read('/records?release='+release+(extra||'')).then(response=>response.json());
  const originalRows=()=>db.prepare('SELECT * FROM qa_review_events ORDER BY cursor').all();
  return {db,seed,read,records,originalRows,payload,calls};
}

test('default feedback responses omit resolved and archived bodies, replies and drafts; explicit history remains intact',async t=>{
  const h=fixture(t),closed={target,body:'해결한 원댓글 원문',anchor:{id:'retained-anchor'}};
  h.seed('comment','closed',closed,{action:'resolve'});
  h.seed('reply','closed-reply',{target,parent:{origin:'current',id:'closed'},body:'해결한 의견의 답글'});
  h.seed('draft','closed',{target,body:'해결한 의견의 임시저장'});
  h.seed('feedback','closed-feedback',{target,parent:{origin:'current',id:'closed'},status:'resolved'});
  h.seed('comment','archived',{target,body:'아카이브 원문'},{action:'delete'});
  h.seed('comment','active',{target,body:'남은 원댓글'});
  h.seed('review','screen-verdict',{target,decision:'unreviewed'});
  const before=h.originalRows(),active=await h.records();
  assert.deepEqual(active.items.map(row=>row.id),['active','screen-verdict']);
  assert.equal(active.scope,'active');assert.equal(active.until,7);assert.equal(active.nextCursor,7);
  assert.doesNotMatch(JSON.stringify(active),/해결한 원댓글|해결한 의견|아카이브 원문|retained-anchor/);
  const all=await h.records('&scope=all');assert.equal(all.items.length,7);
  assert.deepEqual(all.items.find(row=>row.id==='closed'&&row.kind==='comment').data,closed);
  const events=await (await h.read('/events?release='+release+'&kind=comment&id=closed')).json();
  assert.deepEqual(events.items[0].data,closed);
  const backup=await (await h.read('/backup?release='+release)).json();assert.equal(backup.events.length,7);
  assert.deepEqual(h.originalRows(),before,'read projections do not alter source bytes, state or history');
  assert.equal((await h.read('/records?release='+release+'&scope=unknown')).status,400);
});

test('retired screens leave the default queue while their unresolved records and original legacy bytes remain in explicit history',async t=>{
  const original={id:'legacy-retired',status:'open',body:'이전 화면의 미해결 원문'},retired={...target,screen:'quote-review',state:'normal'};
  const h=fixture(t,[original],{legacyKey:'quote-review/normal/email/390',includeActiveTarget:row=>row.screen!=='quote-review'});
  h.seed('comment','retired',{target:retired,body:'폐기된 화면의 미해결 원문'});
  h.seed('reply','retired-reply',{target:retired,parent:{origin:'current',id:'retired'},body:'원문에 연결된 지시'});
  h.seed('review','retired-review',{target:retired,decision:'changes_requested'});
  h.seed('comment','held-q1',{target:{...target,screen:'q1',state:'before'},body:'하이파이 이후 검토할 미해결 원문'});
  const before=h.originalRows();assert.deepEqual((await h.records()).items.map(row=>row.id),['held-q1']);
  const activeLegacy=await (await h.read('/legacy?release='+release)).json();assert.equal(activeLegacy.items.length,0);assert.equal(activeLegacy.nextCursor,1);
  const all=await h.records('&scope=all');assert.equal(all.items.length,4);assert.equal(all.items.find(row=>row.id==='retired').action,'save');
  const legacy=await (await h.read('/legacy?release='+release+'&scope=all')).json();assert.deepEqual(legacy.items[0].data.comments,[original]);
  assert.equal(h.db.prepare('SELECT payload FROM qa_legacy_records').get().payload,h.payload);assert.deepEqual(h.originalRows(),before);
});

test('current-artifact decisions retain precedence and an explicit recheck restores the original comment',async t=>{
  const h=fixture(t),source={target:{...target,artifactHash:oldHash},body:'이전 판 원문'},parent={origin:'current',id:'prior'};
  h.seed('comment','prior',source);
  h.seed('feedback','current-state',{target,parent,status:'unresolved'});
  h.seed('feedback','prior-state',{target:source.target,parent,status:'resolved'});
  h.seed('comment','prior',source,{action:'resolve',revision:2});
  assert((await h.records('&unresolved=1')).items.some(row=>row.id==='prior'),'an explicit current-artifact open state wins over a later old-artifact resolution');
  h.seed('feedback','current-state',{target,parent,status:'resolved'},{revision:2});
  assert(!(await h.records()).items.some(row=>row.id==='prior'));
  h.seed('feedback','current-state',{target,parent,status:'recheck'},{revision:3});
  assert.deepEqual((await h.records()).items.find(row=>row.id==='prior').data,source);
  h.seed('comment','prior',source,{action:'delete',revision:3});
  assert(!(await h.records()).items.some(row=>row.id==='prior'),'an archive remains out of the active queue until the original is explicitly reopened');
  h.seed('comment','prior',source,{action:'reopen',revision:4});
  assert.deepEqual((await h.records()).items.find(row=>row.id==='prior').data,source);
});

test('bounded pages advance across omitted rows and never mix a later resolution into an earlier snapshot',async t=>{
  const h=fixture(t),source={target,body:'스냅샷의 활성 원문'};
  h.seed('comment','already-resolved',{target,body:'과거 해결 원문'},{action:'resolve'});
  h.seed('comment','open',source);
  const first=await h.records('&limit=1');
  assert.equal(first.items.length,0);assert.equal(first.nextCursor,1);assert.equal(first.hasMore,true);assert.equal(first.until,2);
  h.seed('comment','open',source,{action:'resolve',revision:2});
  const frozen=await h.records('&limit=1&since='+first.nextCursor+'&until='+first.until);
  assert.equal(frozen.items[0].id,'open');assert.equal(frozen.items[0].revision,1);assert.equal(frozen.until,2);
  assert.equal((await h.records()).items.length,0,'a fresh snapshot removes both terminal comments');
  assert.equal((await h.read('/records?release='+release+'&until=99999')).status,400);
  assert.equal((await h.read('/records?release='+release+'&since=3&until=2')).status,400);
});

test('legacy active projection excludes resolved threads while retaining original payload and explicit archive retrieval',async t=>{
  const comments=[
    {id:'legacy-resolved',body:'이전 해결 원문',status:'resolved',anchor:{path:'input',x:.2,y:.5},replies:[{body:'이전 답글'}]},
    {id:'legacy-accepted',body:'추가 승인 원문',status:'open'},
    {id:'legacy-open',body:'남은 이전 의견',status:'open'},
    {id:'legacy-deleted',body:'이전 삭제 원문',deleted:true}
  ];
  const h=fixture(t,comments),parent={origin:'legacy',id:'legacy-accepted'};
  h.seed('feedback','accepted',{target,parent,status:'resolved'});
  h.seed('reply','legacy-reply',{target,parent,body:'승인 의견의 재작업 답글'});
  h.seed('change','legacy-change',{target,sourceCommentId:'legacy-accepted',status:'verified',evidenceRef:'fixture'});
  const before=h.originalRows(),response=await (await h.read('/legacy?release='+release)).json();
  assert.deepEqual(response.items[0].data.comments,[comments[2]]);assert.equal(response.items[0].data.inactiveCommentsOmitted,true);
  assert.equal(response.items[0].data.note,'보존할 원래 화면 메모');
  assert.equal((await h.records()).items.length,0);
  const all=await (await h.read('/legacy?release='+release+'&scope=all')).json();
  assert.equal(JSON.stringify(all.items[0].data),h.payload);
  assert.equal(h.db.prepare('SELECT payload FROM qa_legacy_records').get().payload,h.payload);
  assert.deepEqual(h.originalRows(),before);
  h.seed('feedback','accepted',{target,parent,status:'recheck'},{revision:2});
  const reopened=await (await h.read('/legacy?release='+release)).json();
  assert.deepEqual(reopened.items[0].data.comments,[comments[1],comments[2]]);
});

test('audit gates body queries by active root and distinguishes a frozen first read from subsequent deltas',async t=>{
  const h=fixture(t,[{id:'legacy-live',status:'open',body:'old original',replies:[{id:'first-reply',body:'old follow-up'}]},
    {id:'legacy-closed',status:'resolved',body:'never fetch closed'}]);
  const parent={origin:'current',id:'issue'};
  h.seed('comment','issue',{target,body:'original'});
  h.seed('comment','issue',{target,body:'updated'},{revision:2});
  const reply={target,parent,purpose:'rework',sourceArtifactHash:currentHash,body:'first rework'};
  h.seed('reply','work',reply);h.seed('reply','work',{...reply,body:'amended rework'},{revision:2});
  h.seed('comment','closed',{target,body:'old private'});
  h.seed('feedback','done',{target,parent:{origin:'current',id:'closed'},status:'resolved'});
  const get=async q=>{const r=await h.read('/feedback-audit?'+q);assert.equal(r.status,200);return r.json();};
  const page=await get('initial=1&limit=2');
  assert.equal(page.hasMore,true);assert.equal(page.items.length,1);assert.equal(page.items[0].original,'original');
  assert.equal(page.items[0].currentBody,'updated');assert.deepEqual(page.items[0].replies.map(r=>r.body),['amended rework']);
  const continuation=await get('initial=1&until='+page.until+'&offset='+page.nextOffset+'&limit=2');
  assert.deepEqual(continuation.items.map(r=>[r.id,r.original,r.replies[0].body]),[['legacy-live','old original','old follow-up']]);
  const bodyCalls=h.calls.filter(call=>call.sql.includes('WITH wanted AS'));
  assert.ok(bodyCalls.length>0);assert.ok(bodyCalls.every(call=>!call.args[0].includes('closed')));
  const cursor=page.until;
  h.calls.length=0;
  let next=await get('since='+cursor);assert.deepEqual(next.items,[]);assert.equal(next.until,cursor);
  assert.equal(h.calls.some(c=>c.sql.includes('qa_legacy_records')||c.sql.includes("'$.body'")),false);
  h.seed('change','developer',{target,body:'evidence only'});
  next=await get('since='+cursor);assert.deepEqual(next.items,[]);assert.ok(next.until>cursor);
  h.seed('feedback','close-issue',{target,parent,status:'resolved'});
  h.calls.length=0;next=await get('since='+cursor);assert.deepEqual(next.items.map(r=>[r.id,r.state]),[['issue','resolved']]);
  assert.equal(h.calls.some(c=>c.sql.includes("'$.body'")),false);
  const closed=next.until;
  h.seed('feedback','close-issue',{target,parent,status:'recheck'},{revision:2});
  h.seed('reply','next',{...reply,body:'new user follow-up'});
  const reopened=await get('since='+closed);assert.deepEqual(reopened.items.map(r=>r.id),['issue']);
  assert.equal(reopened.items[0].state,'recheck');assert.equal(reopened.items[0].original,'original');
  assert.deepEqual(reopened.items[0].replies.map(r=>r.body),['amended rework','new user follow-up']);
  h.seed('comment','issue',{target,body:'no leak on deletion'},{revision:3,action:'delete'});
  assert.deepEqual((await get('since='+closed+'&until='+reopened.until)).items,[],'do not emit a body when the live state changed after a frozen page');
  const deletion=await get('since='+reopened.until);assert.equal(deletion.items[0].state,'archived');assert.equal('original' in deletion.items[0],false);
  assert.equal((await h.read('/feedback-audit?initial=1&since=0')).status,400);
  assert.equal((await h.read('/feedback-audit?since='+(deletion.until+1))).status,400);
});

test('cursor revalidation is a release-scoped indexed lookup without loading feedback bodies',async t=>{
  const h=fixture(t);
  const cursor=async name=>(await h.read('/cursor?release='+name)).json();
  assert.deepEqual(await cursor(release),{release,cursor:0});
  h.seed('comment','new',{target,body:'first'});
  assert.equal((await cursor(release)).cursor,1);
  h.seed('comment','new',{target,body:'new body'},{revision:2});
  h.calls.length=0;
  assert.equal((await cursor(release)).cursor,2);
  assert.deepEqual(await cursor('another-release'),{release:'another-release',cursor:0});
  assert.equal(h.calls.length,2);
  assert.match(h.db.prepare('EXPLAIN QUERY PLAN '+h.calls[0].sql).all(...h.calls[0].args)[0].detail,/COVERING INDEX qa_changes_for_release/);
  assert.equal((await h.read('/cursor')).status,400);
});

test('cursor deltas use the release range and disclose only distinct logical views',async t=>{
  const h=fixture(t);
  const get=async since=>(await h.read('/cursor?release='+release+'&since='+since)).json();
  const view={screen:'login',state:'empty',variant:'email',viewport:390,mode:'simple'};
  const prior={...target,artifactHash:oldHash};
  h.seed('comment','root',{target:prior,body:'private',anchor:{x:.4}});
  h.calls.length=0;
  assert.deepEqual(await get(1),{release,cursor:1,changedViews:[]});
  assert.equal(h.calls.length,1);
  h.seed('comment','root',{target,body:'private',anchor:{x:.8}},{revision:2,action:'relocate'});
  h.seed('reply','private-reply',{target,parent:{origin:'current',id:'root'},body:'note'});
  h.seed('feedback','private-status',{target:prior,parent:{origin:'current',id:'root'},status:'resolved'});
  h.seed('comment','detailed',{target:{...target,mode:'detailed'},body:'detail'});
  h.seed('review','wide',{target:{...target,viewport:1440},decision:'approved'});
  h.calls.length=0;
  assert.deepEqual(await get(1),{release,cursor:6,changedViews:[view,{...view,mode:'detailed'},{...view,viewport:1440}]});
  assert.equal(h.calls.length,2);
  const {sql,args}=h.calls[1];
  assert.doesNotMatch(sql,/\$\.(body|parent|anchor)|SELECT \*/i);
  assert.match(h.db.prepare('EXPLAIN QUERY PLAN '+sql).all(...args)[0].detail,/qa_changes_for_release .*cursor>\? AND cursor<\?/);
  assert.equal((await get('6&since=1')).changedViews,null);
  for(const since of [7,'-1','invalid',''])assert.equal((await get(since)).changedViews,null);
});

test('cursor deltas fall back for oversized or ambiguous changes and preserve daily read limits',async t=>{
  const h=fixture(t);
  const get=since=>h.read('/cursor?release='+release+'&since='+since);
  for(let i=0;i<32;i++)h.seed('comment','c'+i,{target,body:'note'});
  assert.equal((await (await get(0)).json()).changedViews.length,1);
  h.seed('comment','more',{target,body:'note'});
  assert.deepEqual(await (await get(0)).json(),{release,cursor:33,changedViews:null});
  h.seed('comment','bad',{target:{...target,mode:'unknown'}});
  assert.equal((await (await get(33)).json()).changedViews,null);
  const prepare=h.db.prepare.bind(h.db);
  let error=new Error('temporary');
  h.db.prepare=sql=>{
    if(sql.includes('LIMIT 33'))throw error;
    return prepare(sql);
  };
  assert.equal((await (await get(33)).json()).changedViews,null);
  error=new Error('D1 daily row read limit');
  const limited=await get(33);
  assert.equal(limited.status,503);
  assert.equal((await limited.json()).error,'QA_DAILY_READ_LIMIT');
});

test('replacing changed summaries restores current and legacy threads at a single cursor',async t=>{
  const h=fixture(t,[{id:'import',status:'open',body:'old private'}]);
  h.db.exec(readFileSync(new URL('../migrations/0022_qa_feedback_view_index.sql',import.meta.url),'utf8'));
  const parent={origin:'current',id:'root'},legacy={origin:'legacy',id:'import'};
  h.seed('comment','root',{target:{...target,artifactHash:oldHash},body:'private',anchor:{x:.5}});
  h.seed('reply','reply',{target,parent,body:'follow-up'});
  h.seed('feedback','close',{target,parent,status:'resolved'});
  h.seed('feedback','legacy-close',{target,parent:legacy,status:'resolved'});
  h.seed('comment','other',{target:{...target,state:'other'},body:'untouched'});
  const summary=async(path,extra='')=>(await h.read('/'+path+'?release='+release+'&projection=summary'+extra)).json();
  const before=await summary('records');
  assert.deepEqual(before.items.map(r=>r.id),['other']);
  assert.equal((await summary('legacy')).items[0].data.comments.length,0);
  h.seed('feedback','close',{target,parent,status:'recheck'},{revision:2});
  h.seed('feedback','legacy-close',{target,parent:legacy,status:'unresolved'},{revision:2});
  const delta=await (await h.read('/cursor?release='+release+'&since='+before.until)).json();
  assert.equal(delta.changedViews.length,1);
  const {screen,state,variant,viewport,mode}=delta.changedViews[0];
  const extra='&view='+encodeURIComponent([screen,state,variant,viewport].join('/'))+'&mode='+mode+'&until='+delta.cursor;
  const next=await summary('records',extra);
  assert.deepEqual(next.items.map(r=>r.id),['root','reply','close','legacy-close']);
  assert.equal(next.items[0].data.hasAnchor,1);
  assert.deepEqual([...before.items,...next.items].sort((a,b)=>a.cursor-b.cursor),(await summary('records')).items);
  const imported=await summary('legacy',extra);
  assert.equal(imported.items[0].data.comments[0].id,'import');
  assert.deepEqual(imported.items,(await summary('legacy')).items);
  assert.doesNotMatch(JSON.stringify([next,imported]),/private|follow-up/);
  h.seed('comment','root',{target:{...target,artifactHash:oldHash},body:'private'},{revision:2,action:'delete'});
  assert.equal((await summary('records',extra)).error,'REVIEW_SNAPSHOT_CHANGED');
  assert.equal((await summary('legacy',extra)).error,'REVIEW_SNAPSHOT_CHANGED');
});

test('active pages project only their referenced parents and hydrate only open originals',async t=>{
  const h=fixture(t,[
    {id:'old-closed',body:'closed',status:'resolved'},
    {id:'old-live',body:'live',status:'open'}
  ]);
  h.seed('comment','closed',{target,body:'secret'},{action:'resolve'});
  h.seed('comment','live',{target,body:'visible'});
  h.seed('feedback','decision',{target,parent:{origin:'current',id:'live'},status:'unresolved'});
  const records=await h.records('&kind=comment&id=live');
  assert.deepEqual(records.items.map(row=>row.id),['live']);
  const plan=call=>h.db.prepare('EXPLAIN QUERY PLAN '+call.sql).all(...call.args).map(row=>row.detail).join('\n');
  const metadata=h.calls.find(call=>call.sql.includes('SELECT e.kind,e.id,e.action,e.cursor,e.revision'));
  assert.doesNotMatch(JSON.stringify(metadata.args),/closed/);
  assert.doesNotMatch(metadata.sql,/e.kind='comment'/,'the current page already contains the latest source metadata');
  assert.match(plan(metadata),/qa_feedback_parent .*<expr>=\?/);
  const page=h.calls.find(call=>call.sql.includes(' AS sourceCommentId'));
  assert.match(plan(page),/sqlite_autoindex_qa_review_events_1 .*id=\?/);
  assert.equal(h.calls.some(call=>call.sql.includes('qa_legacy_records')),false);
  h.calls.length=0;
  assert.deepEqual((await h.records('&kind=comment&id=closed')).items,[]);
  assert.equal(h.calls.some(call=>call.sql.includes('SELECT * FROM qa_review_events')),false);
  h.calls.length=0;
  await h.read('/legacy?release='+release);
  const hydrate=h.calls.find(call=>call.sql.includes('c.value AS comment'));
  assert.match(JSON.stringify(hydrate.args),/old-live/);
  assert.doesNotMatch(JSON.stringify(hydrate.args),/old-closed/);
  assert.match(plan(hydrate),/source_sha=\? AND source_key=\?/);
  h.calls.length=0;
  assert.deepEqual((await h.records('&since=3')).items,[]);
  assert.equal(h.calls.some(call=>call.sql.includes('SELECT e.kind,e.id,e.action,e.cursor,e.revision')||call.sql.includes('qa_legacy_records')),false);
  h.db.exec('DROP INDEX qa_feedback_parent');
  assert.deepEqual(await h.records('&kind=comment&id=live'),records,'correct during rollout before the optional index is applied');
});

test('background metadata and explicit search omit pin coordinates; current pins and detailed history stay scoped',async t=>{
  const h=fixture(t,[{id:'legacy',status:'open',body:'legacy private',anchor:{path:'old coordinate'}}]);
  h.db.exec(readFileSync(new URL('../migrations/0022_qa_feedback_view_index.sql',import.meta.url),'utf8'));
  const anchor={id:'current coordinate',x:.27,y:.71};
  h.seed('comment','live',{target,anchor,body:'new private opinion'});
  h.seed('comment','old',{target:{...target,artifactHash:oldHash},anchor,body:'earlier opinion'});
  h.seed('comment','done',{target,anchor,body:'resolved secret'},{action:'resolve'});
  h.seed('comment','other',{target:{...target,state:'other'},anchor,body:'other screen'});
  const summary=await h.records('&projection=summary');
  assert.deepEqual(summary.items.map(row=>row.id),['live','old','other']);
  assert.ok(summary.items.every(row=>row.data.hasAnchor===1));
  assert.doesNotMatch(JSON.stringify(summary),/new private|earlier opinion|resolved secret|current coordinate|other screen/);
  const search=await h.records('&projection=search');
  assert.equal(search.items[0].data.body,'new private opinion');
  assert.doesNotMatch(JSON.stringify(search),/resolved secret|current coordinate/);
  const legacySummary=await(await h.read('/legacy?release='+release+'&projection=summary')).json();
  assert.equal(legacySummary.items[0].data.comments[0].id,'legacy');
  assert.doesNotMatch(JSON.stringify(legacySummary),/legacy private|old coordinate/);
  const legacySearch=await(await h.read('/legacy?release='+release+'&projection=search')).json();
  assert.equal(legacySearch.items[0].data.comments[0].body,'legacy private');
  assert.doesNotMatch(JSON.stringify(legacySearch),/old coordinate/);
  const view='&view=login%2Fempty%2Femail%2F390&mode=simple';
  // The full review, summary and current pins should seek this viewport
  // instead of scanning the release range before testing the JSON key.
  for(const suffix of ['', '&projection=summary', '&projection=pins&hash='+currentHash]){
    h.calls.length=0;
    await h.records(view+suffix);
    const page=h.calls.find(call=>call.sql.includes(' AS sourceCommentId'));
    const plan=h.db.prepare('EXPLAIN QUERY PLAN '+page.sql).all(...page.args);
    assert.ok(plan.some(r=>r.detail.includes('qa_review_view')&&r.detail.includes('<expr>=?')),suffix+JSON.stringify(plan));
  }
  const pins=await h.records(view+'&projection=pins&hash='+currentHash);
  assert.deepEqual(pins.items.map(row=>row.id),['live']);
  assert.deepEqual(pins.items[0].data.anchor,anchor);
  assert.equal('body' in pins.items[0].data,false);
  const history=await h.records(view+'&scope=all');
  assert.deepEqual(history.items.map(row=>row.id),['live','old','done']);
  assert.equal(history.items[2].data.body,'resolved secret');
  h.seed('comment','live',{target,anchor,body:'new private opinion'},{action:'resolve',revision:2});
  for(const path of ['/records','/legacy']){
    h.calls.length=0;
    const stale=await h.read(path+'?release='+release+view+'&until='+summary.until);
    assert.equal(stale.status,409);
    assert.equal((await stale.json()).error,'REVIEW_SNAPSHOT_CHANGED');
    assert.equal(h.calls.length,1);
  }
});

test('visible pins can include older builds of just this view without reading bodies or superseded coordinates',async t=>{
  const h=fixture(t);
  h.db.exec(readFileSync(new URL('../migrations/0022_qa_feedback_view_index.sql',import.meta.url),'utf8'));
  const prior={...target,artifactHash:oldHash};
  const pin=(target,x=.3)=>({target,anchor:{id:'button',x,y:.7,artifactHash:target.artifactHash},body:'synthetic text'});
  h.seed('comment','current',pin(target));
  h.seed('comment','prior',pin(prior));
  h.seed('comment','moved',pin(prior,.1));
  h.seed('comment','moved',pin(target,.8),{action:'relocate',revision:2});
  h.seed('comment','closed',pin(prior),{action:'resolve'});
  h.seed('comment','deleted',pin(prior),{action:'delete'});
  h.seed('comment','decided',pin(prior));
  h.seed('feedback','decision',{target,parent:{origin:'current',id:'decided'},status:'resolved'});
  h.seed('comment','recheck',pin(prior));
  h.seed('feedback','check',{target,parent:{origin:'current',id:'recheck'},status:'recheck'});
  h.seed('comment','no-point',{target:prior,body:'synthetic text'});
  for(const [field,value] of Object.entries({screen:'signup',state:'other',variant:'other',viewport:430,mode:'detailed'})){
    h.seed('comment','other-'+field,pin({...prior,[field]:value}));
  }
  const view='&view=login%2Fempty%2Femail%2F390&mode=simple',query=view+'&projection=pins&hash='+currentHash;
  assert.deepEqual((await h.records(query)).items.map(r=>r.id),['current','moved']);
  const withPrior=query+'&include=prior';
  h.calls.length=0;
  const results=await h.records(withPrior);
  assert.deepEqual(results.items.map(r=>[r.id,r.revision]),[['current',1],['prior',1],['moved',2],['recheck',1]]);
  assert.deepEqual(results.items[1].data,{target:prior,anchor:pin(prior).anchor});
  assert.equal(results.items[2].data.anchor.x,.8);
  assert.ok(results.items.every(r=>Object.keys(r.data).sort().join(',')==='anchor,target'));
  assert.ok(h.calls.every(({sql})=>!sql.includes('$.body')&&!/SELECT \*/i.test(sql)));
  const pageQuery=h.calls.find(({sql})=>sql.includes('FROM qa_review_events e WHERE')&&sql.includes('ORDER BY e.cursor'));
  assert.ok(h.db.prepare('EXPLAIN QUERY PLAN '+pageQuery.sql).all(...pageQuery.args).some(r=>r.detail.includes('qa_review_view')));
  const detail=await h.records(withPrior.replace('mode=simple','mode=detailed'));
  assert.deepEqual(detail.items.map(r=>r.id),['other-mode']);
  h.seed('comment','prior',pin(prior),{action:'resolve',revision:2});
  const stale=await h.read('/records?release='+release+withPrior+'&until='+results.until);
  assert.equal(stale.status,409);
  assert.equal((await stale.json()).error,'REVIEW_SNAPSHOT_CHANGED');
  assert.deepEqual((await h.records(withPrior)).items.map(r=>r.id),['current','moved','recheck']);
  for(const suffix of [view+'&projection=summary&include=prior',view+'&projection=pins&include=prior',
      '&projection=pins&hash='+currentHash+'&include=prior',withPrior+'&scope=all',query+'&include=all']){
    assert.equal((await h.read('/records?release='+release+suffix)).status,400);
  }
});
