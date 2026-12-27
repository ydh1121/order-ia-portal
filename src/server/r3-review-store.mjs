import {isD1DailyReadLimit,qaDailyLimitHeaders} from './d1-daily-limit.mjs';
import {readFeedbackAudit} from './r3-feedback-audit.mjs';
const sourceSha = 'e27b3a1ea210fbdad4e1a7a8cf7537619820bad5db7e6ccac7cd1d5aaa09d144';
const kinds = new Set(['comment','reply','draft','review','change','figma','artifact','screen','feedback']);
const actions = new Set(['save','relocate','resolve','delete','reopen']);
const viewFields = new Set(['id','locator','instance','x','y','viewport','scale','scroll','layers','artifactHash','mode']);
const pointId = x => typeof x === 'string' && /^[\w.:-]{1,120}$/u.test(x);
const recordId = x => typeof x === 'string' && /^[\w./:-]{1,240}$/u.test(x);
const sha = x => typeof x === 'string' && /^[0-9a-f]{64}$/u.test(x);
const integer = (x,min,max) => Number.isSafeInteger(x) && x >= min && x <= max;
const number = (x,min,max) => Number.isFinite(x) && x >= min && x <= max;
const text = (x,max) => typeof x === 'string' && x.length <= max;
const obj = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const keys = (x,allowed) => obj(x) && Object.keys(x).every(k=>allowed.has(k));
const allowed = (...fields) => new Set(fields);
const canonical = x => Array.isArray(x) ? x.map(canonical) : obj(x)
  ? Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])) : x;
const json = (body,status=200,headers={}) => Response.json(body,{status,headers:{
  'Cache-Control':'private, no-store, max-age=0','Vary':'Cookie, Cf-Access-Jwt-Assertion',
  'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",...headers}});
const invalid = () => json({error:'INVALID_REVIEW_REQUEST'},400);
const validMode = x => !Object.hasOwn(x,'mode') || ['simple','detailed'].includes(x.mode);
const reviewMode = x => x.mode ?? 'simple';

function validTarget(x) {
  return keys(x,allowed('screen','state','variant','viewport','artifactHash','mode')) && validMode(x) &&
    [x.screen,x.state,x.variant].every(pointId) && integer(x.viewport,240,8192) && sha(x.artifactHash);
}
function validAnchor(x) {
  return keys(x,viewFields) && (!Object.hasOwn(x,'locator')||typeof x.locator==='string'&&/^k-[a-z0-9]{1,7}-[a-z0-9]{1,7}$/.test(x.locator)) && validMode(x) && pointId(x.id) && pointId(x.instance) && sha(x.artifactHash) &&
    number(x.x,0,1) && number(x.y,0,1) && number(x.scale,.1,5) &&
    keys(x.viewport,allowed('width','height')) && integer(x.viewport.width,1,8192) && integer(x.viewport.height,1,16384) &&
    Array.isArray(x.scroll) && x.scroll.length<=24 && x.scroll.every(s=>keys(s,allowed('id','x','y')) &&
      pointId(s.id) && number(s.x,0,1000000) && number(s.y,0,1000000)) &&
    Array.isArray(x.layers) && x.layers.length<=24 && x.layers.every(pointId);
}
function figmaLink(raw) {
  if (!text(raw,2048)) return false;
  try {const u=new URL(raw);return u.protocol==='https:' && ['www.figma.com','figma.com'].includes(u.hostname) && !u.username && !u.password && !u.port;}
  catch{return false;}
}
function validData(kind,d) {
  const types = {
    comment:['body','anchor','sourceKey','sourceCommentId'], reply:['body','parent','purpose','sourceArtifactHash'], draft:['body','anchor','sourceKey','sourceCommentId','parent','purpose','sourceArtifactHash'],
    review:['decision','sourceKey'], change:['status','evidenceRef','body','sourceKey','sourceCommentId'],
    figma:['figmaUrl','status','evidenceRef','sourceKey','note'], artifact:['evidenceRef','status'], screen:['sourceKey','evidenceRef','status','body'],
    feedback:['parent','status']
  };
  if (!keys(d,allowed('target',...types[kind])) || !validTarget(d.target)) return false;
  if ('sourceKey' in d && !recordId(d.sourceKey)) return false;
  if ('sourceCommentId' in d && !recordId(d.sourceCommentId)) return false;
  if ('evidenceRef' in d && (!text(d.evidenceRef,512) || !d.evidenceRef.trim())) return false;
  if ('body' in d && !text(d.body,kind==='screen'?8000:10000)) return false;
  if (d.anchor!=null && (!validAnchor(d.anchor) || d.anchor.artifactHash!==d.target.artifactHash || reviewMode(d.anchor)!==reviewMode(d.target))) return false;
  if ('parent' in d && (!keys(d.parent,allowed('origin','id')) ||
      !['current','legacy'].includes(d.parent.origin) || !recordId(d.parent.id))) return false;
  // Historical records without a mode remain the original simple review. A
  // detailed review may not relabel a legacy comment or its processing state.
  if (d.parent?.origin==='legacy' && reviewMode(d.target)!=='simple') return false;
  if ('purpose' in d && (d.purpose!=='rework'||!d.parent)) return false;
  if (d.purpose==='rework') {
    if (d.parent.origin==='current' ? !sha(d.sourceArtifactHash) : 'sourceArtifactHash' in d) return false;
  } else if ('sourceArtifactHash' in d) return false;
  if (kind==='reply' && !d.parent) return false;
  if (kind==='feedback') return Boolean(d.parent) && ['unresolved','recheck','resolved'].includes(d.status);
  if (kind==='reply'||kind==='comment') return typeof d.body==='string' && d.body.trim().length>0;
  if (kind==='draft') return typeof d.body==='string';
  if (kind==='review') return ['changes_requested','unreviewed','approved'].includes(d.decision);
  if (kind==='change') return ['unknown','not_started','implemented','verified','recheck','blocked','carried'].includes(d.status) &&
    (!['implemented','verified','recheck','carried'].includes(d.status) || Boolean(d.evidenceRef));
  if (kind==='figma') return ['none','linked','exported','imported','editing','edited','commented','reviewed','unlinked'].includes(d.status) &&
    (d.note===undefined || text(d.note,10000)) &&
    (d.figmaUrl===undefined || figmaLink(d.figmaUrl)) && (d.status!=='exported'||Boolean(d.evidenceRef));
  return (d.status===undefined || pointId(d.status)) && (kind!=='artifact'||Boolean(d.evidenceRef));
}
// Match the parent expression in migration 0021, including in atomic writes.
// Checking a single rework instruction must not scan unrelated decisions.
function parentPair(alias){
  return `json_array(json_extract(${alias}.data,'$.parent.origin'),json_extract(${alias}.data,'$.parent.id'))`;
}
function reworkParent(b) {
  const {parent,target,sourceArtifactHash}=b.data;
  if(parent.origin==='legacy')return {
    sql:` AND EXISTS (SELECT 1 FROM qa_legacy_records r JOIN qa_legacy_sources s ON s.sha256=r.source_sha AND s.complete=1,
      json_each(r.payload,'$.comments') c
      WHERE r.source_sha=? AND r.source_key=? AND json_extract(c.value,'$.id')=?
      AND coalesce(json_extract(c.value,'$.deleted'),0)=0
      AND coalesce((SELECT json_extract(f.data,'$.status') FROM qa_review_events f
        WHERE f.release=? AND f.kind='feedback'
        AND ${parentPair('f')}=json_array('legacy',json_extract(c.value,'$.id'))
        AND json_extract(f.data,'$.target.screen')=? AND json_extract(f.data,'$.target.state')=?
        AND json_extract(f.data,'$.target.variant')=? AND json_extract(f.data,'$.target.viewport')=?
        AND json_extract(f.data,'$.target.artifactHash')=? ORDER BY f.cursor DESC LIMIT 1),
        CASE WHEN json_extract(c.value,'$.status')='resolved' THEN 'resolved' ELSE 'unresolved' END) IN ('unresolved','recheck'))`,
    args:[sourceSha,[target.screen,target.state,target.variant,target.viewport].join('/'),parent.id,
      b.release,target.screen,target.state,target.variant,target.viewport,target.artifactHash]
  };
  return {
    sql:` AND EXISTS (SELECT 1 FROM qa_review_events p LEFT JOIN qa_review_events f ON f.cursor=(
        SELECT max(v.cursor) FROM qa_review_events v WHERE v.release=p.release AND v.kind='feedback'
        AND ${parentPair('v')}=json_array('current',p.id)
        AND json_extract(v.data,'$.target.screen')=json_extract(p.data,'$.target.screen')
        AND json_extract(v.data,'$.target.state')=json_extract(p.data,'$.target.state')
        AND json_extract(v.data,'$.target.variant')=json_extract(p.data,'$.target.variant')
        AND json_extract(v.data,'$.target.viewport')=json_extract(p.data,'$.target.viewport')
        AND coalesce(json_extract(v.data,'$.target.mode'),'simple')=coalesce(json_extract(p.data,'$.target.mode'),'simple')
        AND json_extract(v.data,'$.target.artifactHash')=?)
      WHERE p.release=? AND p.kind='comment' AND p.id=? AND p.revision=(
        SELECT max(n.revision) FROM qa_review_events n WHERE n.release=p.release AND n.kind=p.kind AND n.id=p.id)
      AND p.action<>'delete' AND json_extract(p.data,'$.target.screen')=? AND json_extract(p.data,'$.target.state')=?
      AND json_extract(p.data,'$.target.variant')=? AND json_extract(p.data,'$.target.viewport')=?
      AND coalesce(json_extract(p.data,'$.target.mode'),'simple')=?
      AND json_extract(p.data,'$.target.artifactHash')=?
      AND CASE WHEN json_extract(p.data,'$.target.artifactHash')=? AND (f.cursor IS NULL OR p.cursor>f.cursor)
        THEN CASE WHEN p.action='resolve' THEN 'resolved' ELSE 'unresolved' END
        ELSE coalesce(json_extract(f.data,'$.status'),CASE WHEN p.action='resolve' THEN 'resolved' ELSE 'unresolved' END)
        END IN ('unresolved','recheck'))`,
    args:[target.artifactHash,b.release,parent.id,target.screen,target.state,target.variant,target.viewport,reviewMode(target),sourceArtifactHash,target.artifactHash]
  };
}
async function readJson(request,limit=32768) {
  if (request.headers.get('content-type')?.split(';')[0].trim()!=='application/json' || !request.body) return null;
  if(Number(request.headers.get('content-length'))>limit) return null;
  const reader=request.body.getReader(),decode=new TextDecoder('utf-8',{fatal:true});
  let bytes=0,body='';
  try {
    while(true){const next=await reader.read();if(next.done)break;
      bytes+=next.value.length;if(bytes>limit){await reader.cancel();return null;}body+=decode.decode(next.value,{stream:true});}
    return JSON.parse(body+decode.decode());
  }catch{return null;}finally{reader.releaseLock();}
}
function shape(r) {
  if (!r) return null;
  return {id:r.id,release:r.release,kind:r.kind,revision:r.revision,data:JSON.parse(r.data),
    action:r.action,reason:r.reason,actor:r.actor,updatedAt:r.updated_at,cursor:r.cursor};
}
const currentSql='SELECT * FROM qa_review_events WHERE release=? AND kind=? AND id=? ORDER BY revision DESC LIMIT 1';
const statusOfSourceParent=`FROM qa_review_events f WHERE f.release=p.release AND f.kind='feedback'
  AND ${parentPair('f')}=json_array('current',p.id)`;
const sameSourceHash="json_extract(f.data,'$.target.artifactHash')=json_extract(p.data,'$.target.artifactHash')";
const sourceDecisionCursor=`coalesce((SELECT max(f.cursor) ${statusOfSourceParent} AND ${sameSourceHash}),
  (SELECT max(f.cursor) ${statusOfSourceParent}))`;
const sourceDecision=`coalesce((SELECT json_extract(d.data,'$.status') FROM qa_review_events d
  WHERE d.cursor=${sourceDecisionCursor} AND d.cursor>p.cursor),
  CASE WHEN p.action='resolve' THEN 'resolved' ELSE 'unresolved' END)`;

async function write(db,actor,b) {
  if (!keys(b,allowed('release','id','kind','expectedRevision','idempotencyKey','data','action','reason','sourceState')) ||
      !pointId(b.release)||!kinds.has(b.kind)||!recordId(b.id)||!pointId(b.idempotencyKey)||
      !integer(b.expectedRevision,0,2147483646)||!validData(b.kind,b.data)) return invalid();
  const action=b.action??'save',reason=b.reason??'';
  if (!actions.has(action)||!text(reason,1000)||
      (action!=='save' && (!reason.trim()||b.kind!=='comment'||b.expectedRevision<1))) return invalid();
  const state=b.sourceState;
  if(state!==undefined&&(b.kind!=='feedback'||b.data.parent.origin!=='current'||!keys(state,allowed('revision','cursor','status'))||
    !integer(state.revision,1,2147483647)||!integer(state.cursor,0,Number.MAX_SAFE_INTEGER)||
    !['resolved','unresolved','recheck'].includes(state.status)||state.status===b.data.status||
    ((state.status==='resolved'||b.data.status==='resolved')&&!reason.trim())))return invalid();
  const clean={id:b.id,release:b.release,kind:b.kind,data:b.data,expectedRevision:b.expectedRevision,action,reason,...(state?{sourceState:state}:{})};
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(canonical(clean))))),
    x=>x.toString(16).padStart(2,'0')).join('');
  const replay=()=>db.prepare('SELECT * FROM qa_review_events WHERE actor=? AND request_key=?').bind(actor,b.idempotencyKey).first();
  const result=(prior,replayed=true)=>prior.request_hash===hash ? json({...shape(prior),replayed}):json({error:'IDEMPOTENCY_KEY_REUSED'},409);
  const prior=await replay(); if(prior) return result(prior);
  const getCurrent=()=>db.prepare(currentSql).bind(b.release,b.kind,b.id).first();
  const previous=await getCurrent();
  const conflict=async()=>{const retry=await replay();return retry?result(retry):json({error:'REVISION_CONFLICT',current:shape(await getCurrent())},409);};
  if ((previous?.revision??0)!==b.expectedRevision) return conflict();
  if(previous){
    const data=JSON.parse(previous.data);
    if (['reply','feedback'].includes(b.kind) && (data.parent.id!==b.data.parent.id || data.parent.origin!==b.data.parent.origin)) return invalid();
    if(b.kind==='reply'&&(data.purpose!==b.data.purpose||data.sourceArtifactHash!==b.data.sourceArtifactHash))return invalid();
    // A moved point may attach to the next build of the same logical screen. The
    // old target/hash and coordinates remain on their previous immutable event.
    const oldTarget=action==='relocate'?{...data.target,artifactHash:b.data.target.artifactHash}:data.target;
    if(JSON.stringify(canonical(oldTarget))!==JSON.stringify(canonical(b.data.target))) return invalid();
    if(previous.action==='delete' && action!=='reopen') return invalid();
    if(previous.action==='resolve' && !['reopen','delete'].includes(action)){
      // A source resolved by an older client can be reopened by a newer status.
      const current=await db.prepare(`SELECT ${sourceDecision} AS status FROM qa_review_events p WHERE p.cursor=?`).bind(previous.cursor).first();
      if(current?.status==='resolved')return invalid();
    }
    if(action==='reopen' && !['delete','resolve'].includes(previous.action)) return invalid();
    if(action==='relocate' && (!b.data.anchor || data.body!==b.data.body)) return invalid();
    if(['delete','resolve','reopen'].includes(action) && JSON.stringify(canonical(data))!==JSON.stringify(canonical(b.data))) return invalid();
  }
  // The comparison and insert are one SQL statement; validation never grants a stale write.
  // A new reply must be attached to an existing comment on this exact screen.
  // Evaluate the parent and revision in the insert so a concurrent delete wins cleanly.
  let parentCondition='',parentArgs=[];
  const isRework=b.kind==='reply'&&b.data.purpose==='rework';
  const editsComment=b.kind==='comment'&&previous&&['save','relocate'].includes(action);
  if(editsComment){
    parentCondition=` AND EXISTS (SELECT 1 FROM qa_review_events p WHERE p.cursor=? AND p.action<>'delete' AND ${sourceDecision}<>'resolved')`;
    parentArgs=[previous.cursor];
  }else if(isRework){
    // Rework belongs to the current review of the original comment. Resolve,
    // delete and relocation races are checked in the same INSERT as its save.
    const guard=reworkParent(b);parentCondition=guard.sql;parentArgs=guard.args;
  }else if(b.kind==='reply'||b.kind==='feedback'){
    const {parent,target}=b.data;
    if(parent.origin==='legacy'){
      parentCondition=` AND EXISTS (SELECT 1 FROM qa_legacy_records r JOIN qa_legacy_sources s ON s.sha256=r.source_sha AND s.complete=1,
        json_each(r.payload,'$.comments') c
        WHERE r.source_sha=? AND r.source_key=? AND json_extract(c.value,'$.id')=?
        AND coalesce(json_extract(c.value,'$.deleted'),0)=0)`;
      parentArgs=[sourceSha,[target.screen,target.state,target.variant,target.viewport].join('/'),parent.id];
    }else{
      parentCondition=` AND EXISTS (SELECT 1 FROM qa_review_events p
        WHERE p.release=? AND p.kind='comment' AND p.id=? AND p.revision=(
          SELECT max(newer.revision) FROM qa_review_events newer WHERE newer.release=p.release AND newer.kind=p.kind AND newer.id=p.id)
        AND p.action<>'delete'
        AND json_extract(p.data,'$.target.screen')=? AND json_extract(p.data,'$.target.state')=?
        AND json_extract(p.data,'$.target.variant')=? AND json_extract(p.data,'$.target.viewport')=?
        AND coalesce(json_extract(p.data,'$.target.mode'),'simple')=?
        ${state?`AND json_extract(p.data,'$.target.artifactHash')=? AND p.revision=?
          AND coalesce((SELECT max(f.cursor) ${statusOfSourceParent} AND ${sameSourceHash}),0)=?
          AND ${sourceDecision}=?`:b.kind==='feedback'?`AND (json_extract(p.data,'$.target.artifactHash')<>? OR
          (?='resolved' AND p.action='resolve') OR (?<>'resolved' AND p.action<>'resolve'))`:
          `AND json_extract(p.data,'$.target.artifactHash')=? AND ${sourceDecision}<>'resolved'`})`;
      // The same-artifact status follows the latest source action atomically.
      // A late second request must not conceal a concurrent resolve or reopen.
      // Comments from older artifacts keep their independent review status.
      parentArgs=[b.release,parent.id,target.screen,target.state,target.variant,target.viewport,reviewMode(target),target.artifactHash,
        ...(state?[state.revision,state.cursor,state.status]:b.kind==='feedback'?[b.data.status,b.data.status]:[])];
    }
  }
  const insertion=await db.prepare(`INSERT OR IGNORE INTO qa_review_events
    (release,kind,id,revision,action,reason,data,actor,request_key,request_hash)
    SELECT ?,?,?,?,?,?,?,?,?,? WHERE ?=coalesce(
      (SELECT max(revision) FROM qa_review_events WHERE release=? AND kind=? AND id=?),0)`+parentCondition)
    .bind(b.release,b.kind,b.id,b.expectedRevision+1,action,reason,JSON.stringify(b.data),actor,b.idempotencyKey,hash,
      b.expectedRevision,b.release,b.kind,b.id,...parentArgs).run();
  const saved=await replay();
  if(saved)return result(saved,insertion.meta.changes===0);
  if(editsComment&&(await getCurrent())?.revision===b.expectedRevision)return json({error:'COMMENT_SOURCE_RESOLVED'},409);
  if(state)return json({error:'FEEDBACK_SOURCE_CHANGED'},409);
  if(b.kind==='reply'&&(await getCurrent())?.revision===b.expectedRevision)return json({error:'REPLY_PARENT_UNAVAILABLE'},409);
  if(parentCondition && !await getCurrent())return json({error:b.kind==='feedback'?'FEEDBACK_SOURCE_UNAVAILABLE':'REPLY_PARENT_UNAVAILABLE'},409);
  return conflict();
}
function pageNumber(s,fallback,min,max) {
  if(s===null)return fallback;
  if (!/^\d+$/.test(s)) return null;
  const n=Number(s);return integer(n,min,max)?n:null;
}
const feedbackViewKey=target=>JSON.stringify([target.screen,target.state,target.variant,target.viewport,reviewMode(target)]);
const feedbackParentKey=(parent,target)=>JSON.stringify([parent.origin,parent.id,feedbackViewKey(target)]);
const feedbackParentSql=parentPair('e');
const viewSourceKey=t=>[t.screen,t.state,t.variant,t.viewport].join('/');
const sourceTarget=key=>{const [screen,state,variant,width]=key.split('/');return {screen,state,variant,viewport:Number(width)};};
const jsonSet=values=>JSON.stringify([...new Set(values)]);
// The revision key is unique. Exclude older rows at the same cutoff without
// grouping and sorting every matched row in a temporary SQLite table.
const latestAtCutoff='NOT EXISTS (SELECT 1 FROM qa_review_events n WHERE n.release=e.release AND n.kind=e.kind AND n.id=e.id AND n.revision>e.revision AND n.cursor<=?)';
async function activeFeedbackAt(db,release,until,currentArtifactHash,includeActiveTarget,parents,{sourceKeys,legacyRows,currentRows=[]}={}){
  // Each page supplies its parent identities. Read the latest state of those
  // identities at the same frozen cursor, without reading any opinion bodies.
  // The current page has already applied latestAtCutoff. Reuse its comment
  // metadata and fetch only parents missing from this page.
  const sources=new Map(),known=new Set();
  for(const row of currentRows)if(row.kind==='comment'){
    known.add(row.id);
    sources.set(feedbackParentKey({origin:'current',id:row.id},row.target),row);
  }
  const currentIds=parents.filter(p=>p.origin==='current'&&!known.has(p.id)).map(p=>p.id);
  const legacyIds=parents.filter(p=>p.origin==='legacy').map(p=>p.id);
  const lookups=[],args=[];
  function lookup(kind,field,ids){
    if(!ids.length)return;
    // Prefer the indexed parent IDs over the release-wide cursor range.
    lookups.push(`SELECT e.kind,e.id,e.action,e.cursor,e.revision,
      json_extract(e.data,'$.target') AS target,json_extract(e.data,'$.parent') AS parent,json_extract(e.data,'$.status') AS status
      FROM qa_review_events e WHERE e.release=? AND e.kind='${kind}' AND ${field} IN (SELECT value FROM json_each(?))
      AND +e.cursor<=? AND ${latestAtCutoff}`);
    args.push(release,jsonSet(ids),until,until);
  }
  lookup('comment','e.id',currentIds);
  lookup('feedback',feedbackParentSql,parents.map(p=>JSON.stringify([p.origin,p.id])));
  const rows=lookups.length?(await db.prepare(lookups.join(' UNION ALL ')).bind(...args).all()).results:[];
  // Later decisions take precedence, even across different artifact hashes.
  rows.sort((a,b)=>a.cursor-b.cursor);
  const feedback=new Map(),hashes=new Map(),states=new Map();
  for(const row of rows){
    const target=JSON.parse(row.target),parent=row.kind==='comment'?{origin:'current',id:row.id}:JSON.parse(row.parent);
    const key=feedbackParentKey(parent,target);
    if(row.kind==='comment')sources.set(key,{...row,target});
    else{if(!feedback.has(key))feedback.set(key,[]);feedback.get(key).push({...row,target});}
  }
  const legacy=legacyRows??(!legacyIds.length?[]:(await db.prepare(`SELECT r.source_key,json_extract(c.value,'$.id') AS id,
    json_extract(c.value,'$.status') AS status,coalesce(json_extract(c.value,'$.deleted'),0) AS deleted
    FROM qa_legacy_records r JOIN qa_legacy_sources s ON s.sha256=r.source_sha AND s.complete=1,
    json_each(r.payload,'$.comments') c WHERE r.source_sha=? ${sourceKeys?'AND r.source_key IN (SELECT value FROM json_each(?))':''}
    AND json_extract(c.value,'$.id') IN (SELECT value FROM json_each(?))`)
    .bind(sourceSha,...(sourceKeys?[jsonSet(sourceKeys)]:[]),jsonSet(legacyIds)).all()).results);
  for(const row of legacy){
    const target=sourceTarget(row.source_key);
    sources.set(feedbackParentKey({origin:'legacy',id:row.id},target),{...row,target,cursor:0});
  }
  const stateFor=(parent,target)=>{
    const key=feedbackParentKey(parent,target);
    if(!states.has(key))states.set(key,(async()=>{
      if(includeActiveTarget?.(target,release)===false)return 'inactive';
      const source=sources.get(key);
      if(source?.action==='delete'||source?.deleted)return 'archived';
      const fallback=(parent.origin==='current'?source?.action==='resolve':source?.status==='resolved')?'resolved':'unresolved';
      const history=feedback.get(key);
      if(!history?.length)return fallback;
      const viewKey=feedbackViewKey(target);
      if(!hashes.has(viewKey))hashes.set(viewKey,Promise.resolve(currentArtifactHash?.(target,release)??null));
      const hash=await hashes.get(viewKey);
      const entry=hash?history.findLast(row=>row.target.artifactHash===hash):null,previous=history.at(-1),decision=entry||previous;
      const newerSource=parent.origin==='current'&&source&&source.cursor>decision.cursor&&(!entry||source.target.artifactHash===hash);
      return newerSource?fallback:decision.status||fallback;
    })());
    return states.get(key);
  };
  const isActive=async(parent,target)=>!['resolved','archived','inactive'].includes(await stateFor(parent,target));
  return {
    stateFor,
    sourceFor(parent){for(const row of sources.values())if(row.id===parent.id&&(row.kind==='comment'?'current':'legacy')===parent.origin)return row;return null;},
    async record(row){
      const parent=row.kind==='comment'?{origin:'current',id:row.id}:row.parent;
      if(includeActiveTarget?.(row.target,release)===false)return false;
      if(parent)return isActive(parent,row.target);
      const id=row.sourceCommentId||(row.kind==='draft'?row.id:null);
      if(id)for(const origin of ['current','legacy']){
        const candidate={origin,id};if(sources.has(feedbackParentKey(candidate,row.target))&&!await isActive(candidate,row.target))return false;
      }
      return true;
    },
    async legacy(data,sourceKey){
      const target=sourceTarget(sourceKey);
      if(includeActiveTarget?.(target,release)===false)return null;
      const comments=data.comments||[],keep=await Promise.all(comments.map(comment=>isActive({origin:'legacy',id:comment.id},target)));
      return {...data,comments:comments.filter((_,i)=>keep[i]),...(keep.some(value=>!value)?{inactiveCommentsOmitted:true}:{})};
    }
  };
}
// The write path keeps each revision and its parent on the same logical
// view. Relocation can change the artifact hash. Replacing the whole view
// also removes resolved items and restores reopened ones across builds.
async function changedViewsSince(db,release,since,cursor){
  if(since===null||since>cursor)return null;
  if(since===cursor)return [];
  try{
    // Cursors are shared by all releases. Bound the number of matching
    // events, not the numeric difference, and deduplicate only afterwards.
    const {results}=await db.prepare(`SELECT cursor,json_extract(data,'$.target') AS target
      FROM qa_review_events WHERE release=? AND cursor>? AND cursor<=? ORDER BY cursor LIMIT 33`)
      .bind(release,since,cursor).all();
    if(results.length>32||results.at(-1)?.cursor!==cursor)return null;
    const views=new Map();
    for(const row of results){
      const target=JSON.parse(row.target);
      if(!validTarget(target))return null;
      const {screen,state,variant,viewport}=target;
      views.set(feedbackViewKey(target),{screen,state,variant,viewport,mode:reviewMode(target)});
    }
    return [...views.values()];
  }catch(error){
    // Do not turn an exhausted quota into a more expensive full refresh.
    if(isD1DailyReadLimit(error))throw error;
    return null;
  }
}
async function read(db,url,path,currentArtifactHash,includeActiveTarget) {
  const q=url.searchParams,limit=pageNumber(q.get('limit'),50,1,150);
  if(path==='/feedback-audit')return readFeedbackAudit({db,query:q,sourceSha,activeFeedbackAt,currentArtifactHash,includeActiveTarget,json,invalid});
  if(limit===null) return invalid();
  if(path==='/cursor'){
    const release=q.get('release');if(!pointId(release))return invalid();
    const {cursor}=await db.prepare('SELECT coalesce(max(cursor),0) AS cursor FROM qa_review_events WHERE release=?').bind(release).first();
    if(!q.has('since'))return json({release,cursor});
    const since=q.getAll('since').length===1?pageNumber(q.get('since'),null,0,Number.MAX_SAFE_INTEGER):null;
    return json({release,cursor,changedViews:await changedViewsSince(db,release,since,cursor)});
  }
  if(path==='/legacy-source'){
    const source=await db.prepare('SELECT original_bytes,chunk_count,complete FROM qa_legacy_sources WHERE sha256=?').bind(sourceSha).first();
    if(!source?.complete)return json({error:'SOURCE_IMPORT_PENDING'},503);
    const {results}=await db.prepare('SELECT ordinal,hex(raw_bytes) AS bytes FROM qa_legacy_chunks WHERE source_sha=? ORDER BY ordinal').bind(sourceSha).all();
    if(results.length!==source.chunk_count)return json({error:'SOURCE_INCOMPLETE'},503);
    const bytes=new Uint8Array(source.original_bytes);
    let offset=0;
    for(const [i,row] of results.entries()){
      if(row.ordinal!==i||typeof row.bytes!=='string'||row.bytes.length%2||offset+row.bytes.length/2>bytes.length)return json({error:'SOURCE_INCOMPLETE'},503);
      for(let j=0;j<row.bytes.length;j+=2)bytes[offset++]=parseInt(row.bytes.slice(j,j+2),16);
    }
    if(offset!==bytes.length)return json({error:'SOURCE_INCOMPLETE'},503);
    return new Response(bytes,{headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store, max-age=0','Vary':'Cookie, Cf-Access-Jwt-Assertion','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",'Referrer-Policy':'no-referrer'}});
  }
  const scope=q.get('scope')??'active';if(!['active','all'].includes(scope))return invalid();
  const projection=q.get('projection'),view=q.get('view'),mode=q.get('mode')??'simple',sourceHash=q.get('hash');
  const summary=projection==='summary',search=projection==='search',pins=projection==='pins';
  const includePrior=q.get('include')==='prior';
  if(q.has('include')&&(!includePrior||!pins||path!=='/records'||q.getAll('include').length!==1))return invalid();
  if((projection||view)&&!['/records','/legacy'].includes(path))return invalid();
  if(projection&&(!['summary','search','pins'].includes(projection)||scope!=='active'))return invalid();
  const parts=view?.split('/');
  if(view!==null&&(parts.length!==4||!parts.slice(0,3).every(pointId)||pageNumber(parts[3],null,240,8192)===null)||!['simple','detailed'].includes(mode))return invalid();
  if(pins&&(!view||!sha(sourceHash)))return invalid();
  const viewKey=view?JSON.stringify([...parts.slice(0,3),Number(parts[3]),mode]):null;
  const shown=projection?{projection}:{};
  if(path==='/legacy'){
    const after=pageNumber(q.get('after'),0,0,2147483647);if(after===null)return invalid();
    const release=q.get('release')??'MSG0585-R3';if(!pointId(release))return invalid();
    const bound=await db.prepare('SELECT coalesce(max(cursor),0) AS n FROM qa_review_events WHERE release=?').bind(release).first();
    const until=pageNumber(q.get('until'),bound.n,0,bound.n);if(until===null)return invalid();
    if(scope==='active'&&(view||search)&&until!==bound.n)return json({error:'REVIEW_SNAPSHOT_CHANGED'},409);
    if(view&&(mode==='detailed'||pins))return json({items:[],scope,until,nextCursor:after,hasMore:false,...shown});
    const source=await db.prepare('SELECT complete FROM qa_legacy_sources WHERE sha256=?').bind(sourceSha).first();
    if(!source?.complete)return json({error:'SOURCE_IMPORT_PENDING'},503);
    const pageFields=scope==='all'?'payload':`${summary||search?"json_object('status',json_extract(r.payload,'$.status'))":"json_remove(r.payload,'$.comments')"} AS payload,
      (SELECT json_group_array(json_object('id',json_extract(c.value,'$.id'),'status',json_extract(c.value,'$.status'),
        'deleted',coalesce(json_extract(c.value,'$.deleted'),0))) FROM json_each(r.payload,'$.comments') c) AS roots`;
    const {results:rows}=await db.prepare(`SELECT source_key,source_pointer,ordinal,${pageFields} FROM qa_legacy_records r
      WHERE source_sha=? AND ordinal>? ${view?'AND source_key=?':''} ORDER BY ordinal LIMIT ?`).bind(sourceSha,after,...(view?[view]:[]),limit).all();
    const page=rows.map(r=>({sourceKey:r.source_key,sourcePointer:r.source_pointer,sourceSha256:sourceSha,reviewedReleaseId:null,artifactHash:null,data:JSON.parse(r.payload)}));
    let items=page;
    if(scope==='active'&&page.length){
      const roots=rows.flatMap((r,i)=>{
        page[i].data.comments=JSON.parse(r.roots);
        return page[i].data.comments.map(c=>({...c,source_key:r.source_key}));
      });
      const queue=await activeFeedbackAt(db,release,until,currentArtifactHash,includeActiveTarget,
        roots.map(c=>({origin:'legacy',id:c.id})),{legacyRows:roots});
      const visible=await Promise.all(page.map(row=>queue.legacy(row.data,row.sourceKey)));
      items=page.flatMap((row,i)=>visible[i]?[{...row,data:visible[i]}]:[]);
      const open=new Map(items.filter(row=>row.data.comments.length).map(row=>[row.sourceKey,row.data]));
      const allowed=items.flatMap(row=>row.data.comments.map(c=>JSON.stringify([row.sourceKey,c.id])));
      if(!summary)for(const row of items)row.data.comments=[];
      if(!summary&&allowed.length){
        const {results}=await db.prepare(`SELECT r.source_key,${search?"json_object('id',json_extract(c.value,'$.id'),'status',json_extract(c.value,'$.status'),'body',json_extract(c.value,'$.body'))":"c.value"} AS comment FROM qa_legacy_records r,json_each(r.payload,'$.comments') c
          WHERE r.source_sha=? AND r.source_key IN (SELECT value FROM json_each(?))
          AND json_array(r.source_key,json_extract(c.value,'$.id')) IN (SELECT value FROM json_each(?))
          ${view||search?'AND (SELECT coalesce(max(cursor),0) FROM qa_review_events WHERE release=?)=?':''}
          ORDER BY c.key`).bind(sourceSha,jsonSet(open.keys()),jsonSet(allowed),...(view||search?[release,until]:[])).all();
        if((view||search)&&results.length!==allowed.length)return json({error:'REVIEW_SNAPSHOT_CHANGED'},409);
        for(const entry of results)open.get(entry.source_key).comments.push(JSON.parse(entry.comment));
      }
    }
    return json({items,scope,until,nextCursor:rows.at(-1)?.ordinal??after,hasMore:rows.length===limit,...shown});
  }
  const release=q.get('release'),since=pageNumber(q.get('since'),0,0,Number.MAX_SAFE_INTEGER),kind=q.get('kind'),id=q.get('id');
  if(!pointId(release)||since===null||(kind&&!kinds.has(kind))||(id&&!recordId(id)))return invalid();
  if(path==='/backup'){
    const bound=await db.prepare('SELECT coalesce(max(cursor),0) AS n FROM qa_review_events WHERE release=?').bind(release).first();
    const until=pageNumber(q.get('until'),bound.n,0,bound.n);
    if(until===null || since>until || kind || id)return invalid();
    const rows=(await db.prepare('SELECT * FROM qa_review_events WHERE release=? AND cursor>? AND cursor<=? ORDER BY cursor LIMIT ?')
      .bind(release,since,until,limit).all()).results;
    const nextCursor=rows.at(-1)?.cursor??since;
    return json({release,until,nextCursor,hasMore:nextCursor<until,legacySourceSha256:sourceSha,
      events:rows.map(r=>({...shape(r),requestKey:r.request_key,requestHash:r.request_hash}))});
  }
  if(path==='/events' && !(kind&&id))return invalid();
  // Read the short revision chain for a single identity before sorting by cursor.
  const cursorField=kind&&id?'+e.cursor':'e.cursor';
  const terms=['e.release=?',cursorField+'>?'],args=[release,since];
  if(viewKey){
    terms.push("json_array(json_extract(e.data,'$.target.screen'),json_extract(e.data,'$.target.state'),json_extract(e.data,'$.target.variant'),json_extract(e.data,'$.target.viewport'),coalesce(json_extract(e.data,'$.target.mode'),'simple'))=?");args.push(viewKey);
  }
  if(pins){
    // The visible view may request anchors across builds. Keep the original
    // target and anchor together, using only the latest active revision below.
    terms.push("e.kind='comment'","json_type(e.data,'$.anchor')='object'");
    if(!includePrior){terms.push("json_extract(e.data,'$.target.artifactHash')=?");args.push(sourceHash);}
  }
  if(kind){terms.push('e.kind=?');args.push(kind);}if(id){terms.push('e.id=?');args.push(id);}
  let until=null;
  if(path!=='/events'){
    const bound=await db.prepare('SELECT coalesce(max(cursor),0) AS n FROM qa_review_events WHERE release=?').bind(release).first();
    until=pageNumber(q.get('until'),bound.n,0,bound.n);if(until===null||since>until)return invalid();
    if(scope==='active'&&(view||search)&&until!==bound.n)return json({error:'REVIEW_SNAPSHOT_CHANGED'},409);
    // Seek the view + lower bound for every single-screen projection.
    // Keep the upper snapshot boundary as a filter. Both bounds participate
    // in the ordinary release-wide index for incremental reads.
    const upperCursor=viewKey?'+e.cursor':cursorField;
    terms.push(upperCursor+'<=?',latestAtCutoff);args.push(until,until);
  }
  if(q.get('unresolved')==='1')terms.push(path==='/events'?"e.kind='comment' AND e.action NOT IN ('resolve','delete')":"e.kind='comment'");
  const active=path!=='/events'&&(scope==='active'||q.get('unresolved')==='1');
  const fields=active?`e.cursor,e.id,e.kind,e.action,json_extract(e.data,'$.target') AS target,
    json_extract(e.data,'$.parent') AS parent,json_extract(e.data,'$.sourceCommentId') AS sourceCommentId`:'e.*';
  const {results:rows}=await db.prepare('SELECT '+fields+' FROM qa_review_events e WHERE '+terms.join(' AND ')+' ORDER BY '+cursorField+' LIMIT ?').bind(...args,limit).all();
  let visible=rows;
  if(active&&rows.length){
    const page=rows.map(row=>({...row,target:JSON.parse(row.target),parent:JSON.parse(row.parent)}));
    const parents=[],sourceKeys=[];
    for(const row of page){
      const parent=row.kind==='comment'?{origin:'current',id:row.id}:row.parent;
      if(parent)parents.push(parent);
      const sourceId=row.sourceCommentId||(row.kind==='draft'?row.id:null);
      if(!parent&&sourceId)parents.push({origin:'current',id:sourceId},{origin:'legacy',id:sourceId});
      if(parent?.origin==='legacy'||sourceId)sourceKeys.push(viewSourceKey(row.target));
    }
    const queue=await activeFeedbackAt(db,release,until,currentArtifactHash,includeActiveTarget,parents,{sourceKeys,currentRows:page});
    const keep=await Promise.all(page.map(row=>queue.record(row)));
    const cursors=page.filter((row,i)=>keep[i]).map(row=>row.cursor);
    const projected=pins?"json_object('target',json_extract(data,'$.target'),'anchor',json_extract(data,'$.anchor'))":
      summary||search?`json_object('target',json_extract(data,'$.target'),'parent',json_extract(data,'$.parent'),'status',json_extract(data,'$.status'),
        'decision',json_extract(data,'$.decision'),'sourceCommentId',json_extract(data,'$.sourceCommentId'),'hasAnchor',json_type(data,'$.anchor')='object'
        ${search?",'body',json_extract(data,'$.body')":''})`:null;
    const selected=projected?'id,release,kind,revision,action,cursor,updated_at,'+projected+' AS data':'*';
    const currentRead=Boolean(view||search);
    const sameCursor=currentRead?' AND (SELECT coalesce(max(cursor),0) FROM qa_review_events WHERE release=?)=?':'';
    visible=cursors.length?(await db.prepare('SELECT '+selected+' FROM qa_review_events WHERE cursor IN (SELECT value FROM json_each(?))'+sameCursor+' ORDER BY cursor')
      .bind(JSON.stringify(cursors),...(currentRead?[release,until]:[])).all()).results:[];
    if(currentRead&&visible.length!==cursors.length)return json({error:'REVIEW_SNAPSHOT_CHANGED'},409);
  }
  return json({items:visible.map(shape),...(until===null?{}:{scope,until,...shown}),nextCursor:rows.at(-1)?.cursor??since,hasMore:rows.length===limit});
}
export async function handleR3Review({request,env,actor,path,checkTarget,currentArtifactHash,includeActiveTarget}) {
  if(!env.ORDER_QA_DB)return json({error:'QA_STORE_UNAVAILABLE'},503);
  try {
    if(request.method==='GET' && ['/records','/cursor','/events','/legacy','/legacy-source','/backup','/feedback-audit'].includes(path))return await read(env.ORDER_QA_DB,new URL(request.url),path,currentArtifactHash,includeActiveTarget);
    if(request.method==='POST' && path==='/records'){
      const body=await readJson(request);
      if(checkTarget){
        if(!validTarget(body?.data?.target))return invalid();
        if(!await checkTarget(body.data.target,body.release)){
          // An already stored live comment keeps its immutable source target
          // after deployment. This grants no arbitrary historical new target.
          let source=null;
          if(body.expectedRevision>0&&kinds.has(body.kind)&&recordId(body.id))source=await env.ORDER_QA_DB.prepare(currentSql).bind(body.release,body.kind,body.id).first();
          if(!source&&['reply','feedback'].includes(body.kind)&&body.data.parent?.origin==='current'&&recordId(body.data.parent.id))source=await env.ORDER_QA_DB.prepare(currentSql).bind(body.release,'comment',body.data.parent.id).first();
          if(!source||!body.data.target.screen.startsWith('live-')||JSON.stringify(canonical(JSON.parse(source.data).target))!==JSON.stringify(canonical(body.data.target)))return json({error:'REVIEW_TARGET_UNAVAILABLE'},400);
        }
      }
      return await write(env.ORDER_QA_DB,actor.id??actor.email,body);
    }
    return json({error:'NOT_FOUND'},404);
  }catch(error){
    if(isD1DailyReadLimit(error))return json({error:'QA_DAILY_READ_LIMIT'},503,qaDailyLimitHeaders());
    return json({error:'QA_STORE_UNAVAILABLE'},503);
  }
}
