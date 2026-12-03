import {sameOrigin} from './owner-session.mjs';
import {readRegistration,extractRegistration,documentConsent} from './account-recovery-document.mjs';
import {reserveRecoveryAttempt} from './recovery-rate.mjs';
const reply=(body,status=200,headers={})=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie, Cf-Access-Jwt-Assertion','X-Content-Type-Options':'nosniff',...headers}});
const unavailable=()=>reply({error:'DOCUMENT_REVIEW_UNAVAILABLE'},503);
const uuid=value=>/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value||'');
const hex=v=>Array.from(new Uint8Array(v),b=>b.toString(16).padStart(2,'0')).join('');
const objectKey=id=>'account-recovery/registrations/'+id+'.json';
const reviewers=env=>(env.ORDER_RECOVERY_REVIEWERS||'').split(',').map(v=>v.trim()).filter(Boolean);
const pending=id=>reply({state:'review_pending',receipt:id},202);

async function originScope(request,env,accountId){
  const address=request.headers.get('CF-Connecting-IP'),secret=env.RECOVERY_RATE_KEY||env.IA_OWNER_SESSION_KEY;
  if(!address||typeof secret!=='string'||secret.length<32)return null;
  const e=new TextEncoder(),k=await crypto.subtle.importKey('raw',e.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return hex(await crypto.subtle.sign('HMAC',k,e.encode('order.registration.receipt\n'+(accountId||'')+'\n'+address)));
}
function prior(row,digest,now){
  if(row.document_digest!==digest)return reply({error:'REQUEST_KEY_REUSED'},409);
  if(['pending','closed','rejected'].includes(row.state))return pending(row.id);
  // A terminated request must not run paid extraction a second time with the
  // same receipt. A fresh request still consumes the ordinary rate limit.
  if(row.state==='processing'&&now-row.updated_at<120000)return reply({error:'REVIEW_REQUEST_PROCESSING'},409,{'Retry-After':'5'});
  return reply({error:row.state==='unreadable'?'DOCUMENT_UNREADABLE':'DOCUMENT_NEW_REQUEST_REQUIRED'},row.state==='unreadable'?422:409);
}
export async function registrationIntake(request,env,{accountId,fetcher=fetch,now=Date.now()}={}){
  if(request.method!=='POST')return reply({error:'METHOD_NOT_ALLOWED'},405);
  if(!sameOrigin(request,env))return reply({error:'ORIGIN_DENIED'},403);
  const db=env.ORDER_PRODUCT_DB||env.ORDER_QA_DB,bucket=env.ORDER_PRIVATE_EVIDENCE,cap=Number(env.ORDER_RECOVERY_DAILY_DOCUMENT_LIMIT);
  if(!db||!bucket||!reviewers(env).length||!env.ORDER_RECOVERY_OPENAI_API_KEY||!env.ORDER_RECOVERY_VISION_MODEL||!Number.isSafeInteger(cap)||cap<1)return unavailable();
  const key=request.headers.get('Idempotency-Key');if(!uuid(key))return reply({error:'INVALID_REQUEST_KEY'},400);
  let claim;
  try{
    const document=await readRegistration(request);
    const scope=await originScope(request,env,accountId);if(!scope)return unavailable();
    const digest=hex(await crypto.subtle.digest('SHA-256',document.bytes));
    const existing=()=>db.prepare('SELECT id,state,document_digest,updated_at FROM order_recovery_document WHERE scope_key=? AND request_key=?').bind(scope,key).first();
    const seen=await existing();if(seen)return prior(seen,digest,now);
    await reserveRecoveryAttempt(env,request,{accountId,now});
    const id=crypto.randomUUID(),day=Math.floor(now/86400000)*86400000;
    const record=await db.prepare("INSERT INTO order_recovery_document(id,scope_key,request_key,document_digest,state,created_at,updated_at) SELECT ?,?,?,?,'processing',?,? WHERE (SELECT COUNT(*) FROM order_recovery_document WHERE created_at>=?)<? ON CONFLICT(scope_key,request_key) DO NOTHING").bind(id,scope,key,digest,now,now,day,cap).run();
    if(!record.meta?.changes){const replay=await existing();return replay?prior(replay,digest,now):reply({error:'DOCUMENT_BUDGET_REACHED'},429,{'Retry-After':String(Math.ceil((day+86400000-now)/1000))});}
    claim=id;
    const fields=await extractRegistration(env,document,fetcher);
    // Human reviewers identify a pre-existing, independently verified business
    // contact. Neither OCR nor knowledge of the registration number proves ownership.
    await bucket.put(objectKey(id),JSON.stringify({...fields,consentVersion:documentConsent}),{httpMetadata:{contentType:'application/json'}});
    const updated=await db.prepare("UPDATE order_recovery_document SET state='pending',updated_at=? WHERE id=? AND state='processing'").bind(now,id).run();
    if(!updated.meta?.changes)throw Error('UNCONFIRMED');
    return pending(id);
  }catch(error){
    if(claim){
      try{
        const row=await db.prepare('SELECT state FROM order_recovery_document WHERE id=?').bind(claim).first();
        if(row?.state==='pending')return pending(claim);
        if(row?.state==='processing'){
          await db.prepare("UPDATE order_recovery_document SET state=?,updated_at=? WHERE id=? AND state='processing'").bind(error.status===422?'unreadable':'failed',now,claim).run();
          await bucket.delete(objectKey(claim));
        }
      }catch{return unavailable();}
    }
    if(error.message==='RECOVERY_RATE_LIMITED')return reply({error:error.message,retryAfter:error.retryAfter},429,{'Retry-After':String(error.retryAfter)});
    if([400,413,422].includes(error.status))return reply({error:error.message},error.status);
    return unavailable();
  }
}
export async function recoveryReview(request,env,actor,id){
  if(!actor?.id||!reviewers(env).includes(actor.id))return reply({error:'REVIEW_ACCESS_DENIED'},403);
  const db=env.ORDER_PRODUCT_DB||env.ORDER_QA_DB,bucket=env.ORDER_PRIVATE_EVIDENCE;if(!db||!bucket)return unavailable();
  if(!id&&request.method==='GET'){
    const {results}=await db.prepare("SELECT id,created_at FROM order_recovery_document WHERE state='pending' ORDER BY created_at LIMIT 50").all();
    return reply({items:results});
  }
  if(!uuid(id))return reply({error:'NOT_FOUND'},404);
  const row=await db.prepare('SELECT state FROM order_recovery_document WHERE id=?').bind(id).first();
  if(!row)return reply({error:'NOT_FOUND'},404);
  if(request.method==='GET'&&row.state==='pending'){
    const object=await bucket.get(objectKey(id));if(!object)return unavailable();
    const fields=JSON.parse(await object.text());return reply({state:'pending',businessNumber:fields.businessNumber,businessName:fields.businessName});
  }
  if(request.method!=='POST')return reply({error:'METHOD_NOT_ALLOWED'},405);
  if(!sameOrigin(request,env)||!actor.csrf||actor.csrf!==request.headers.get('X-IA-CSRF'))return reply({error:'ORIGIN_OR_CSRF_DENIED'},403);
  const command=await request.json().catch(()=>null),next=command?.outcome==='contacted_on_verified_channel'&&command.independentVerification===true?'closed':command?.outcome==='rejected'?'rejected':null;
  if(!next)return reply({error:'INDEPENDENT_VERIFICATION_REQUIRED'},422);
  if(row.state!=='pending'&&row.state!==next)return reply({error:'REVIEW_STATE_CHANGED'},409);
  if(row.state==='pending'){
    const saved=await db.prepare("UPDATE order_recovery_document SET state=?,updated_at=?,reviewer=? WHERE id=? AND state='pending'").bind(next,Date.now(),actor.id,id).run();
    if(!saved.meta?.changes)return reply({error:'REVIEW_STATE_CHANGED'},409);
  }
  await bucket.delete(objectKey(id));return reply({state:next});
}
