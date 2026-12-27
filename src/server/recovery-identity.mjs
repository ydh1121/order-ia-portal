import {generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse} from '@simplewebauthn/server';
import {verifyAccessIdentity} from './auth.mjs';
import {businessActor} from './r3-business-session.mjs';
import {sameOrigin, hasSessionCookie} from './owner-session.mjs';
import {reserveRecoveryAttempt, reserveVerifiedRecoveryAccount} from './recovery-rate.mjs';

const root = '/api/ia/account-recovery/identity/';
const cookie = '__Host-order_recovery';
const ttl = 300_000;
const encoder = new TextEncoder();
const headers = {'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'",Vary:'Cookie, Cf-Access-Jwt-Assertion'};
const asJson = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), {status,headers:{...headers,...extra}});
const fail = (message = 'RECOVERY_NOT_VERIFIED', status = 403) => { throw Object.assign(new Error(message), {status}); };
const b64 = value => btoa(Array.from(value, n => String.fromCharCode(n)).join('')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const bytes = value => Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/') + '='.repeat((4-value.length%4)%4)), c => c.charCodeAt(0));
const hash = async text => new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(text)));
const validSubject = id => typeof id === 'string' && id.length > 0 && id.length <= 255 && id !== 'owner';
const masked = email => {const at = email.lastIndexOf('@');return Array.from(email.slice(0,at))[0] + '***' + email.slice(at);};
const cookieText = (value,name=cookie) => name + '=' + value + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=' + (value ? ttl/1000 : 0);
const extraCookie = (value,name) => ({'Set-Cookie':cookieText(value,name)});

async function readJson(request) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type') || '')) fail('INVALID_REQUEST', 415);
  const reader = request.body?.getReader();
  if (!reader) fail('INVALID_REQUEST', 400);
  const chunks = [];
  let size = 0;
  for (;;) {
    const {value,done} = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 65536) {await reader.cancel();fail('INVALID_REQUEST',413);}
    chunks.push(value);
  }
  const data = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {data.set(chunk,offset); offset += chunk.length;}
  try {
    const result = JSON.parse(new TextDecoder().decode(data));
    if (result && typeof result === 'object' && !Array.isArray(result)) return result;
  } catch {}
  fail('INVALID_REQUEST',400);
}

function socialConfigured(env) {
  return /^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.cloudflareaccess\.com$/i.test(env.IA_ACCESS_TEAM_DOMAIN || '')
    && /^[A-Za-z0-9_-]{10,128}$/.test(env.RECOVERY_SOCIAL_ACCESS_AUD || '')
    && ![env.IA_BUSINESS_ACCESS_AUD,env.IA_ACCESS_AUD].includes(env.RECOVERY_SOCIAL_ACCESS_AUD);
}
async function existingMember(db,actorId) {
  return db.prepare('SELECT state, profile_json FROM order_account WHERE actor_id=?').bind(actorId).first();
}
async function registrationActor(request,env,db,fetcher,now) {
  if (hasSessionCookie(request) || !request.headers.has('Cf-Access-Jwt-Assertion')) return null;
  let actor;
  try {
    // Personal account settings already grants this verified role before organization approval.
    const session = new Request(new URL('/api/ia/product/session',request.url),{headers:request.headers});
    actor = await businessActor(session,env,fetcher,Math.floor(now/1000));
  } catch (error) {
    if (error?.message === 'AUTH_KEY_UNAVAILABLE' || /D1_ERROR/.test(error?.message || '')) throw error;
    return null;
  }
  if (actor.role !== 'BUSINESS' || !validSubject(actor.id) || (await existingMember(db,actor.id))?.state === 'WITHDRAWN') return null;
  return actor;
}
async function begin(db,purpose,challenge,actorId,rateActorId,now) {
  const nonce = b64(crypto.getRandomValues(new Uint8Array(32)));
  await db.batch([
    db.prepare('DELETE FROM order_recovery_challenge WHERE handle IN (SELECT handle FROM order_recovery_challenge WHERE expires_ms<=? ORDER BY expires_ms LIMIT 128)').bind(now),
    db.prepare('INSERT INTO order_recovery_challenge(handle,purpose,challenge,actor_id,rate_actor_id,expires_ms) VALUES(?,?,?,?,?,?)').bind(b64(await hash(nonce)),purpose,challenge,actorId,rateActorId,now+ttl)
  ]);
  return nonce;
}
async function consume(request,db,purpose,actorId,now,name=cookie) {
  const segments = (request.headers.get('Cookie') || '').split(';').map(s => s.trim()).filter(s => s.startsWith(name+'='));
  if (segments.length !== 1) fail();
  const nonce = segments[0].slice(name.length+1);
  if (!/^[a-zA-Z0-9_-]{43}$/.test(nonce)) fail();
  const saved = await db.prepare('DELETE FROM order_recovery_challenge WHERE handle=? AND purpose=? AND actor_id IS ? AND expires_ms>? RETURNING challenge,rate_actor_id').bind(b64(await hash(nonce)),purpose,actorId,now).first();
  if (!saved) fail();
  return saved;
}
async function verifyProof(check) {
  try {const result=await check(); if (result.verified) return result;} catch {}
  fail();
}
const mobileDevice = request => /Android|iPhone/i.test(request.headers.get('user-agent')||'');
async function registrationOptions(request,rpID,rpName,userName,userID,prior) {
  const mobile=mobileDevice(request);
  const options=await generateRegistrationOptions({
    rpName,rpID,userName,userDisplayName:userName,userID,timeout:120000,attestationType:'none',supportedAlgorithmIDs:[-7,-257],
    authenticatorSelection:{residentKey:'required',userVerification:'required',...(mobile?{authenticatorAttachment:'platform'}:{})},
    excludeCredentials:prior.map(r=>({id:r.credential_id}))
  });
  // The OS chooses the available local verification method, e.g. Face ID or a passcode.
  if(mobile) options.hints=['client-device'];
  return options;
}
function activeAccountCondition() {
  return "coalesce((SELECT state FROM order_account WHERE actor_id=?),'ACTIVE')='ACTIVE'";
}
function resultPage(maskedEmail, status = 200) {
  const escape = value => value.replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const title = maskedEmail ? '가입 이메일' : '계정 확인';
  const message = maskedEmail ? escape(maskedEmail) : status===429 ? '시도 횟수를 초과했습니다. 15분 후 다시 시도해 주세요.' : status===503 ? '계정 확인을 잠시 사용할 수 없습니다.' : '연결된 계정을 확인할 수 없습니다. 다시 시도해 주세요.';
  const nonce = b64(crypto.getRandomValues(new Uint8Array(16)));
  const style = '<style nonce="'+nonce+'">*{box-sizing:border-box}body{margin:0;color:#182438;background:#f5f7fa;font:16px/1.55 system-ui,sans-serif}main{width:min(92%,420px);margin:18vh auto;padding:28px;border-radius:20px;background:#fff}h1{margin:0 0 16px;font-size:24px}p{overflow-wrap:anywhere;margin:0 0 24px}a{display:inline-block;padding:11px 18px;background:#355dec;color:white;font-weight:650;border-radius:10px;text-decoration:none}</style>';
  const html = '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+' · Order</title>'+style+'<main><h1>'+title+'</h1><p>'+message+'</p><a href="/ia?view=product-r3">오더로 돌아가기</a></main></html>';
  return new Response(html,{status,headers:{...headers,...extraCookie(''),'Content-Security-Policy':headers['Content-Security-Policy']+"; style-src 'nonce-"+nonce+"'",'Content-Type':'text/html; charset=utf-8',...(status===429?{'Retry-After':'900'}:{})}});

}

export async function handleRecoveryIdentity(request, env, {fetcher = fetch, now: seconds} = {}) {
  const url = new URL(request.url);
  const action = url.pathname.slice(root.length);
  const now = seconds === undefined ? Date.now() : seconds*1000;
  const db = env.ORDER_PRODUCT_DB || env.ORDER_QA_DB;
  const allowedOrigin = sameOrigin(new Request(url, {headers:{Origin:url.origin}}),env);
  if (!allowedOrigin) return asJson({error:'ORIGIN_DENIED'},403);
  const read = ['status','social/return'].includes(action);
  if (request.method !== (read ? 'GET' : 'POST')) return asJson({error:'METHOD_NOT_ALLOWED'},405);
  if (!read && !sameOrigin(request,env)) return asJson({error:'ORIGIN_DENIED'},403);
  try {
    if (!db || (env.RECOVERY_RATE_KEY || env.IA_OWNER_SESSION_KEY || '').length < 32) fail('RECOVERY_UNAVAILABLE',503);
    const rpID = url.hostname;
    const social = socialConfigured(env);
    if (action === 'status') {
      const actor = await registrationActor(request,env,db,fetcher,now);
      // Only the verified account can read its own enrolment status.
      const registered=actor&&await db.prepare('SELECT 1 AS present FROM order_recovery_credential WHERE actor_id=? LIMIT 1').bind(actor.id).first();
      return asJson({passkey:true,canRegister:Boolean(actor),social,...(actor ? {csrf:actor.csrf,registered:Boolean(registered)} : {})});
    }
    if (action === 'social/return') {
      if (!social) fail('SOCIAL_RECOVERY_UNAVAILABLE',503);
      const ceremony = await consume(request,db,'social',null,now);
      let identity;
      try {identity=await verifyAccessIdentity(request,env.IA_ACCESS_TEAM_DOMAIN,env.RECOVERY_SOCIAL_ACCESS_AUD,fetcher,Math.floor(now/1000));}
      catch (error) {if(error?.message==='AUTH_KEY_UNAVAILABLE')throw error;fail();}
      if (!validSubject(identity.id)) fail();
      if (ceremony.rate_actor_id !== identity.id) await reserveVerifiedRecoveryAccount(env,identity.id,{now});
      const account = await existingMember(db,identity.id);
      if (account?.state === 'WITHDRAWN') fail();
      const profileEmail = account?.profile_json ? JSON.parse(account.profile_json)?.email : null;
      if (typeof profileEmail === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profileEmail)) return resultPage(masked(profileEmail));
      const enrolled = await db.prepare('SELECT masked_email FROM order_recovery_credential WHERE actor_id=? ORDER BY rowid DESC LIMIT 1').bind(identity.id).first();
      if (enrolled) return resultPage(enrolled.masked_email);
      if (!account) {
        const membershipDb = env.ORDER_QA_DB || db;
        if (!(await membershipDb.prepare('SELECT 1 ok FROM r3_membership WHERE actor_id=? AND active=1 LIMIT 1').bind(identity.id).first())) fail();
      }
      return resultPage(masked(identity.email));
    }
    if (!['social/start','passkey/register/options','passkey/register/verify','passkey/recover/options','passkey/recover/verify'].includes(action)) fail('NOT_FOUND',404);
    const body = await readJson(request);
    if (action === 'social/start') {
      if (!social) fail('SOCIAL_RECOVERY_UNAVAILABLE',503);
      const member = await registrationActor(request,env,db,fetcher,now);
      await reserveRecoveryAttempt(env,request,{accountId:member?.id,now});
      return asJson({redirect:root+'social/return'},200,extraCookie(await begin(db,'social','',null,member?.id || null,now)));
    }
    const registering = action.startsWith('passkey/register/');
    const purpose = registering ? 'register' : 'recover';
    const actor = registering ? await registrationActor(request,env,db,fetcher,now) : null;
    if (registering && (!actor || !actor.csrf || request.headers.get('X-IA-CSRF') !== actor.csrf)) fail();
    if (action.endsWith('/options')) {
      const member = actor || await registrationActor(request,env,db,fetcher,now);
      await reserveRecoveryAttempt(env,request,{accountId:member?.id,now});
      let options;
      if (actor) {
        const prior = await db.prepare('SELECT credential_id FROM order_recovery_credential WHERE actor_id=?').bind(actor.id).all();
        options = await registrationOptions(request,rpID,'Order',actor.email,await hash('order.recovery.user.v1/'+actor.id),prior.results);
      } else {
        options = await generateAuthenticationOptions({rpID,timeout:120000,userVerification:'required'});
        if (mobileDevice(request)) options.hints=['client-device'];
      }
      return asJson({options},200,extraCookie(await begin(db,purpose,options.challenge,actor?.id || null,member?.id || null,now)));
    }
    const ceremony = await consume(request,db,purpose,actor?.id || null,now);
    const expectedChallenge = ceremony.challenge;
    const response = body.response;
    if (!response || typeof response.id !== 'string' || !/^[A-Za-z0-9_-]{1,2048}$/.test(response.id)) fail();
    const expected = {response,expectedChallenge,expectedOrigin:url.origin,expectedRPID:rpID,requireUserVerification:true};
    if (registering) {
      const {registrationInfo} = await verifyProof(() => verifyRegistrationResponse({...expected,supportedAlgorithmIDs:[-7,-257]}));
      const {credential} = registrationInfo;
      const statement = 'INSERT INTO order_recovery_credential(credential_id,actor_id,user_handle,public_key,counter,masked_email) SELECT ?,?,?,?,?,? WHERE '+activeAccountCondition()+' ON CONFLICT(credential_id) DO NOTHING';
      const saved = await db.prepare(statement).bind(credential.id,actor.id,b64(await hash('order.recovery.user.v1/'+actor.id)),b64(credential.publicKey),credential.counter,masked(actor.email),actor.id).run();
      if (saved.meta?.changes !== 1) fail();
      return asJson({registered:true},200,extraCookie(''));
    }
    const row = await db.prepare('SELECT * FROM order_recovery_credential WHERE credential_id=?').bind(response.id).first();
    if (!row || response.response?.userHandle !== row.user_handle) fail();
    const {authenticationInfo} = await verifyProof(() => verifyAuthenticationResponse({...expected,credential:{id:row.credential_id,publicKey:bytes(row.public_key),counter:row.counter}}));
    if (ceremony.rate_actor_id !== row.actor_id) await reserveVerifiedRecoveryAccount(env,row.actor_id,{now});
    const saved = await db.prepare('UPDATE order_recovery_credential SET counter=? WHERE credential_id=? AND counter=? AND '+activeAccountCondition()).bind(authenticationInfo.newCounter,row.credential_id,row.counter,row.actor_id).run();
    if (saved.meta?.changes !== 1) fail();
    return asJson({maskedEmail:row.masked_email},200,extraCookie(''));
  } catch (error) {
    const status = error.status || 503;
    if (action === 'social/return') return resultPage(null,status);
    const extra = status===429 ? {'Retry-After':String(error.retryAfter || 900)} : {};
    return asJson({error:error.status ? error.message : 'RECOVERY_UNAVAILABLE'},status,extra);
  }
}

// The IA router requires the owner's signed session and CSRF on every write.
// The lab identity survives run resets. Its proofs never grant a member session.
export async function handleQaDevice({request,env,actor,csrf,path},seconds) {
  const url=new URL(request.url),rpID=url.hostname;
  const now=seconds===undefined?Date.now():seconds*1000;
  const read=path==='/status',action=path.match(/^\/passkey\/(register|recover)\/(options|verify)$/);
  if(!read&&!action&&!['/pin','/review'].includes(path))return asJson({error:'NOT_FOUND'},404);
  if(request.method!==(read?'GET':'POST'))return asJson({error:'METHOD_NOT_ALLOWED'},405);
  if(read&&!sameOrigin(new Request(url,{headers:{Origin:request.headers.get('Origin')??url.origin,'Sec-Fetch-Site':request.headers.get('Sec-Fetch-Site')||''}}),env))return asJson({error:'ORIGIN_DENIED'},403);
  try {
    const {requireLabDb}=await import('./product-lab.mjs');
    const db=await requireLabDb(env);
    if(db===env.ORDER_PRODUCT_DB)fail('ISOLATED_LAB_DB_REQUIRED',503);
    const userID=await hash('order.qa.device.v1/'+url.origin+'/'+actor.id+'/'+actor.email);
    const subject=b64(userID);
    if(path==='/pin'){
      const {handlePin}=await import('./qa-pin.mjs');
      return await handlePin({db,env,subject,now,body:await readJson(request),asJson});
    }
    if(path==='/review'){
      const {handleReview}=await import('./qa-review.mjs');
      return await handleReview({request,db,env,subject,now,asJson});
    }
    if(read){
      const known=await db.prepare('SELECT 1 FROM qa_device_credential WHERE actor_id=? LIMIT 1').bind(subject).first();
      return asJson({passkey:true,canRegister:true,registered:Boolean(known),csrf});
    }

    const body=await readJson(request);
    const registering=action[1]==='register',purpose='qa-'+action[1];
    const session=b64(await hash(subject+'/'+csrf));
    const name='__Host-order_qa_device';
    if(action[2]==='options'){
      const prior=await db.prepare('SELECT credential_id FROM qa_device_credential WHERE actor_id=?').bind(subject).all();
      if(!registering&&!prior.results.length)fail('NO_DEVICE',409);
      await reserveRecoveryAttempt({ORDER_QA_DB:db,IA_OWNER_SESSION_KEY:env.IA_OWNER_SESSION_KEY},request,{accountId:subject,now});
      let options;
      if(registering){
        options=await registrationOptions(request,rpID,'Order QA','Order QA',userID,prior.results);
      }else{
        const mobile=mobileDevice(request);
        const allowCredentials=prior.results.map(r=>({id:r.credential_id,...(mobile?{transports:['internal']}:{})}));
        options=await generateAuthenticationOptions({rpID,timeout:120000,userVerification:'required',allowCredentials});
        if(mobile)options.hints=['client-device'];
      }
      return asJson({options},200,extraCookie(await begin(db,purpose,options.challenge,session,subject,now),name));
    }

    const {challenge}=await consume(request,db,purpose,session,now,name);
    const {response}=body;
    if(!response||typeof response.id!=='string'||!/^[A-Za-z0-9_-]{1,2048}$/.test(response.id))fail();
    const expected={response,expectedChallenge:challenge,expectedOrigin:url.origin,expectedRPID:rpID,requireUserVerification:true};
    if(registering){
      const {registrationInfo:{credential}}=await verifyProof(()=>verifyRegistrationResponse({...expected,supportedAlgorithmIDs:[-7,-257]}));
      const saved=await db.prepare('INSERT INTO qa_device_credential(credential_id,actor_id,public_key,counter) VALUES(?,?,?,?) ON CONFLICT(credential_id) DO NOTHING').bind(credential.id,subject,b64(credential.publicKey),credential.counter).run();
      if(saved.meta?.changes!==1)fail();
      return asJson({registered:true},200,extraCookie('',name));
    }
    const row=await db.prepare('SELECT public_key,counter FROM qa_device_credential WHERE credential_id=? AND actor_id=?').bind(response.id,subject).first();
    // A credential selected from an explicit allow list can omit its user handle.
    if(!row||(response.response?.userHandle!=null&&response.response.userHandle!==subject))fail();
    const {authenticationInfo}=await verifyProof(()=>verifyAuthenticationResponse({...expected,credential:{id:response.id,publicKey:bytes(row.public_key),counter:row.counter}}));
    const saved=await db.prepare('UPDATE qa_device_credential SET counter=? WHERE credential_id=? AND actor_id=? AND counter=?').bind(authenticationInfo.newCounter,response.id,subject,row.counter).run();
    if(saved.meta?.changes!==1)fail();
    return asJson({maskedEmail:'or***@example.com'},200,extraCookie('',name));
  } catch(error) {
    const status=error.status||503;
    return asJson({error:error.status?error.message:'QA_DEVICE_UNAVAILABLE'},status,status===429?{'Retry-After':'900'}:{});
  }
}
