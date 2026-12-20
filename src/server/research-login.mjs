import {readSession,sameOrigin} from './owner-session.mjs';

// This endpoint verifies one synthetic QA account only. No membership, owner
// credential or product-session table participates in the simulated sign-in.
const windowMs=15*60*1000,limit=5;
const reply=(body,status=200,headers={})=>new Response(JSON.stringify(body),{status,headers:{
  'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store',
  'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'",...headers
}});
const unavailable=()=>reply({confirmed:false,error:'AUTH_PROVIDER_UNAVAILABLE'},503);

// The QA database already indexes (kind,org_id,site_id,updated_at). Keep a
// synthetic namespace, independent of real sign-in and account recovery.
// Keep the five rows until 15 min after failure five. A new session, another
// browser tab or a blocked retry can neither reset nor extend this deadline.
export async function verifyResearchLogin(db,ownerId,{sample,code},now=Date.now()){
  if(sample==='missing')return reply({confirmed:false,reason:'email_unknown'});
  const bytes=new TextEncoder().encode('order.login.qa.v1\n'+ownerId);
  const scope=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  const sql=(q,...args)=>db.prepare(q).bind(...args);
  const group="kind='qa-signin-attempt-v1' AND org_id=? AND site_id=''";
  const count='(SELECT count(*) FROM order_operation WHERE '+group+')';
  const accepted=code==='OrderQA!2026';
  const stamp=new Date(now).toISOString(),cutoff=new Date(now-windowMs).toISOString();
  // Never write the code or email. A D1 transaction serializes the guarded
  // insert, freezes the window on the fifth failure and reads the same result.
  const results=await db.batch([
    sql('DELETE FROM order_operation WHERE '+group+' AND updated_at<=?',scope,cutoff),
    accepted?sql('DELETE FROM order_operation WHERE '+group+' AND '+count+'<?',scope,scope,limit)
      :sql(`INSERT INTO order_operation(kind,id,org_id,site_id,created_by,revision,state,data_json,created_at,updated_at)
        SELECT 'qa-signin-attempt-v1',?,?,'','qa',1,'FAILED','{}',?,? WHERE `+count+'<?',crypto.randomUUID(),scope,stamp,stamp,scope,limit),
    sql('UPDATE order_operation SET updated_at=(SELECT MAX(updated_at) FROM order_operation WHERE '+group+') WHERE '+group+' AND '+count+'=?',scope,scope,scope,limit),
    sql('SELECT count(*) n,MAX(updated_at) last FROM order_operation WHERE '+group,scope)
  ]);
  const row=results.at(-1)?.results?.[0];
  if(!Number.isInteger(row?.n)||row.n<0||row.n>limit)return unavailable();
  const attempts={failedAttempts:row.n,remainingAttempts:limit-row.n};
  if(row.n===limit){
    const retryAt=Date.parse(row.last)+windowMs;
    if(!Number.isFinite(retryAt))return unavailable();
    return reply({confirmed:false,error:'LOGIN_LIMITED',retryAt,...attempts},429,{'Retry-After':String(Math.max(1,Math.ceil((retryAt-now)/1000)))});
  }
  if(accepted&&row.n===0)return reply({confirmed:true,fixture:true});
  if(!row.n||accepted)return unavailable();
  return reply({confirmed:false,reason:'password_incorrect',...attempts});
}
export async function handleResearchLogin({request,env,actor},dependencies={}){
  const denied=()=>reply({confirmed:false,error:'IA_ACCESS_DENIED'},403);
  if(actor?.role!=='OWNER'||!actor.id||!sameOrigin(request,env))return denied();
  if(request.method!=='POST')return reply({confirmed:false},405,{Allow:'POST'});
  let session;
  try{session=await readSession(request,env,dependencies.now);}catch{return denied();}
  if(!session?.csrf||session.id!==actor.id||request.headers.get('X-IA-CSRF')!==session.csrf)return denied();
  const invalid=()=>reply({confirmed:false,error:'INVALID_REQUEST'},400);
  if(new URL(request.url).search||!request.headers.get('content-type')?.startsWith('application/json')||
    !request.body||Number(request.headers.get('content-length'))>120)return invalid();
  let body;
  try{
    const reader=request.body.getReader(),bytes=new Uint8Array(120);
    let length=0;
    while(true){
      const {value,done}=await reader.read();if(done)break;
      if(value.length>bytes.length-length){await reader.cancel();return invalid();}
      bytes.set(value,length);length+=value.length;
    }
    body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,length)));
  }catch{return invalid();}
  if(!body||Object.keys(body).length!==2||!['buyer','missing'].includes(body.sample)||
    typeof body.code!=='string'||body.code!==''&&!/^OrderQA![0-9]{4}$/.test(body.code)||
    body.sample==='missing'&&body.code!=='')return invalid();
  try{return await verifyResearchLogin(env.ORDER_QA_DB,actor.id,body);}
  catch{return unavailable();}
}
