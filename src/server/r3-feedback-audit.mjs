// Authenticated read-only handoff. Cursor bounds refer to QA events, never to Figma.
const changedParents=`SELECT CASE kind WHEN 'comment' THEN 'current' ELSE json_extract(data,'$.parent.origin') END AS origin,
  CASE kind WHEN 'comment' THEN id ELSE json_extract(data,'$.parent.id') END AS id,cursor
  FROM qa_review_events WHERE release=? AND cursor>? AND cursor<=? AND kind IN ('comment','reply','feedback')`;
const number=(s,min,max,defaultValue)=>s===null?defaultValue:/^(0|[1-9]\d*)$/.test(s)&&Number.isSafeInteger(Number(s))&&Number(s)>=min&&Number(s)<=max?Number(s):null;
const rootKey=(origin,id)=>JSON.stringify([origin,id]);
const rootToken=selection=>JSON.stringify(selection.map(({origin,id})=>rootKey(origin,id)));
export async function readFeedbackAudit({db,query,sourceSha,activeFeedbackAt,currentArtifactHash,includeActiveTarget,json,invalid}){
  const release=query.get('release')||'MSG0585-R3';
  const initial=query.get('initial')==='1';
  if(release!=='MSG0585-R3'||initial===query.has('since')||[...query.keys()].some(k=>!['release','initial','since','until','offset','limit'].includes(k)))return invalid();
  const head=(await db.prepare('SELECT coalesce(max(cursor),0) AS head FROM qa_review_events WHERE release=?').bind(release).first()).head;
  const until=number(query.get('until'),0,head,head),since=number(query.get('since'),0,until,0);
  const limit=number(query.get('limit'),1,40,20),offset=number(query.get('offset'),0,Number.MAX_SAFE_INTEGER,0);
  if(until===null||since===null||limit===null||offset===null||offset&&!query.has('until'))return invalid();
  if(initial){
    const source=await db.prepare('SELECT complete FROM qa_legacy_sources WHERE sha256=?').bind(sourceSha).first();
    if(!source?.complete)return json({error:'SOURCE_IMPORT_PENDING'},503);
  }
  const candidates=initial?`SELECT 'current' AS origin,id,min(cursor) AS cursor FROM qa_review_events
    WHERE release=? AND kind='comment' AND cursor<=? GROUP BY id UNION ALL
    SELECT 'legacy' AS origin,json_extract(c.value,'$.id') AS id,0 AS cursor
    FROM qa_legacy_records r,json_each(r.payload,'$.comments') c WHERE source_sha=?`:changedParents;
  const args=initial?[release,until,sourceSha]:[release,since,until];
  const listed=(await db.prepare(`SELECT origin,id,max(cursor) AS changed FROM (${candidates})
    WHERE id IS NOT NULL AND id NOT IN ('1b4de0a2-8e22-40fd-b191-6b722b2417eb','682bf278-9317-4944-be49-c6bfd906d950')
    GROUP BY origin,id ORDER BY origin,id LIMIT ? OFFSET ?`).bind(...args,limit+1,offset).all()).results;
  const page=listed.slice(0,limit),hasMore=listed.length>limit;
  const response={release,since,until,initial,offset,scanned:page.length,hasMore,nextOffset:hasMore?offset+page.length:null,items:[]};
  if(!page.length)return json(response);
  const projection=await activeFeedbackAt(db,release,until,currentArtifactHash,includeActiveTarget,page);
  const open=[],items=new Map();
  for(const {origin,id,changed} of page){
    const parent={origin,id},source=projection.sourceFor(parent);
    if(!source)continue;
    const state=await projection.stateFor(parent,source.target);
    if(['resolved','archived','inactive'].includes(state)){
      if(!initial)response.items.push({...parent,state,changed});
      continue;
    }
    const item={...parent,state,changed,target:source.target,replies:[]};
    open.push(item);items.set(rootKey(origin,id),item);
  }
  if(!open.length)return json(response);
  const selection=rootToken(open);
  // If an opinion changed after our snapshot, a future delta owns its body.
  // This guard runs in the same statement as every body projection.
  const safeParents=`WITH wanted AS (SELECT json_extract(value,'$[0]') origin,json_extract(value,'$[1]') id FROM json_each(?)),
    later AS (${changedParents}), allowed AS (SELECT w.* FROM wanted w WHERE NOT EXISTS
    (SELECT 1 FROM later l WHERE l.origin=w.origin AND l.id=w.id))`;
  const safeArgs=[selection,release,until,Number.MAX_SAFE_INTEGER];
  const select=(sql,args)=>db.prepare(safeParents+' '+sql).bind(...safeArgs,...args).all().then(r=>r.results);
  const sources=await select(`SELECT 'current' AS origin,c.id,json_extract(c.data,'$.body') AS original,json_extract(c.data,'$.anchor') AS anchor,
    (SELECT json_extract(l.data,'$.body') FROM qa_review_events l WHERE l.release=c.release AND l.kind='comment' AND l.id=c.id AND l.cursor<=? ORDER BY l.revision DESC LIMIT 1) AS currentBody,
    NULL AS legacyReplies FROM qa_review_events c JOIN allowed a ON a.origin='current' AND a.id=c.id
    WHERE c.release=? AND c.kind='comment' AND c.revision=1 AND c.cursor<=?
    UNION ALL SELECT 'legacy',a.id,json_extract(c.value,'$.body'),json_extract(c.value,'$.anchor'),json_extract(c.value,'$.body'),
    (SELECT json_group_array(json_object('id',json_extract(v.value,'$.id'),'body',json_extract(v.value,'$.body'))) FROM json_each(c.value,'$.replies') v
     WHERE NOT coalesce(json_extract(v.value,'$.deleted'),0) AND json_type(v.value,'$.body')='text')
    FROM allowed a JOIN qa_legacy_records r ON a.origin='legacy' AND r.source_sha=?
    JOIN json_each(r.payload,'$.comments') c ON json_extract(c.value,'$.id')=a.id`,[until,release,until,sourceSha]);
  for(const source of sources){
    const item=items.get(rootKey(source.origin,source.id));
    item.original=source.original;item.currentBody=source.currentBody;item.anchor=JSON.parse(source.anchor||'null');
    item.replies=JSON.parse(source.legacyReplies||'[]');
  }
  const replies=await select(`SELECT a.origin,a.id,e.id AS replyId,e.cursor,e.revision,
    json_extract(e.data,'$.body') AS body,json_extract(e.data,'$.purpose') AS purpose
    FROM allowed a JOIN qa_review_events e ON e.release=? AND e.kind='reply'
    AND json_extract(e.data,'$.parent.origin')=a.origin AND json_extract(e.data,'$.parent.id')=a.id
    WHERE e.cursor<=? AND e.action!='delete' AND NOT EXISTS (SELECT 1 FROM qa_review_events n
    WHERE n.release=e.release AND n.kind=e.kind AND n.id=e.id AND n.cursor>e.cursor AND n.cursor<=?) ORDER BY e.cursor`,[release,until,until]);
  for(const {origin,id,replyId,...reply} of replies)items.get(rootKey(origin,id)).replies.push({id:replyId,...reply});
  const liveAllowed=await select('SELECT origin,id FROM allowed',[]);
  const liveKeys=new Set(liveAllowed.map(row=>rootKey(row.origin,row.id)));
  response.items.push(...open.filter(item=>typeof item.original==='string'&&liveKeys.has(rootKey(item.origin,item.id))));
  return json(response);
}
