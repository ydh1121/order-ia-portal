// QA owner telemetry only. Dedicated kind and hostname isolate this from orders,
// notifications, review history and recorded commercial operations.
const kind='qa-provider-incident-v1';
const day=86400000;
const eligible=(provider,purpose)=>['naver','kakao','google'].includes(provider)&&['signup','login'].includes(purpose);

async function readIncident(request){
  if(request.headers.get('content-type')?.split(';')[0].trim()!=='application/json'||!request.body||Number(request.headers.get('content-length'))>256)return null;
  const reader=request.body.getReader(),decode=new TextDecoder('utf-8',{fatal:true});
  try{
    let body='',size=0;
    for(;;){
      const {value,done}=await reader.read();if(done)break;
      size+=value.byteLength;
      if(size>256){await reader.cancel();return null;}
      body+=decode.decode(value,{stream:true});
    }
    const input=JSON.parse(body+decode.decode());
    if(!input||Object.keys(input).length!==3||!eligible(input.provider,input.purpose)||
      typeof input.requestKey!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(input.requestKey))return null;
    return input;
  }catch{return null;}finally{reader.releaseLock();}
}

export async function handleProviderIncidents({request,env,actor},json,now=Date.now()){
  if(!actor?.id||actor.role!=='OWNER')return json({error:'FORBIDDEN'},403);
  const db=env.ORDER_QA_DB;
  if(!db)return json({error:'STORAGE_UNAVAILABLE'},503);
  const url=new URL(request.url),scope='qa:'+url.hostname;
  const since=new Date(now-day).toISOString(),at=new Date(now).toISOString();
  if(url.search)return json({error:'INVALID_QUERY'},400);
  if(request.method==='GET'){
    const {results}=await db.prepare(`SELECT json_extract(data_json,'$.provider') AS provider,
      json_extract(data_json,'$.purpose') AS purpose,count(*) AS count,max(updated_at) AS lastSeen
      FROM order_operation WHERE kind=? AND org_id=? AND site_id='' AND updated_at>=?
      GROUP BY provider,purpose ORDER BY lastSeen DESC`).bind(kind,scope,since).all();
    const items=results.filter(r=>eligible(r.provider,r.purpose)).map(r=>({provider:r.provider,purpose:r.purpose,count:r.count,at:Date.parse(r.lastSeen)}));
    return json({items});
  }
  if(request.method!=='POST')return json({error:'METHOD_NOT_ALLOWED'},405);
  // The router already checks owner session, same-origin and the CSRF token.
  if(!actor.csrf||request.headers.get('X-IA-CSRF')!==actor.csrf)return json({error:'CSRF_DENIED'},403);
  const payload=await readIncident(request);
  if(!payload)return json({error:'INVALID_INCIDENT'},400);
  const {provider,purpose,requestKey}=payload;
  const id=scope+':'+requestKey,data=JSON.stringify({provider,purpose});
  const minute=new Date(now-60000).toISOString();
  // Atomic INSERT SELECT prevents two concurrent reports from racing the cap.
  const cleanup=db.prepare("DELETE FROM order_operation WHERE kind=? AND org_id=? AND site_id='' AND updated_at<?").bind(kind,scope,since);
  const insert=db.prepare(`INSERT INTO order_operation(kind,id,org_id,site_id,created_by,revision,state,data_json,created_at,updated_at)
    SELECT ?,?,?,'','qa-monitor',1,'REPORTED',?,?,?
    WHERE (SELECT count(*) FROM order_operation WHERE kind=? AND org_id=? AND site_id='' AND updated_at>=?)<30
      AND (SELECT count(*) FROM order_operation WHERE kind=? AND org_id=? AND site_id='')<1000
    ON CONFLICT(kind,id) DO NOTHING`).bind(kind,id,scope,data,at,at,kind,scope,minute,kind,scope);
  const [,write]=await db.batch([cleanup,insert]);
  if(write.meta.changes)return json({recorded:true});
  const prior=await db.prepare('SELECT data_json FROM order_operation WHERE kind=? AND id=? AND org_id=?').bind(kind,id,scope).first();
  if(!prior)return json({error:'REPORT_LIMIT'},429);
  return prior.data_json===data?json({recorded:true}):json({error:'REQUEST_KEY_CONFLICT'},409);
}
