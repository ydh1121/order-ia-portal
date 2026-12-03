import {isD1DailyReadLimit,qaDailyLimitResponse,qaSessionReadLimits} from './d1-daily-limit.mjs';
/** Existing Pages only: single OWNER password verifier and fixed 12-hour cookie.
 * All secrets are injected by Pages as encrypted bindings; none are stored in Git.
 * Per-isolate throttling is defense-in-depth only, NOT a distributed rate limit.
 */
const enc=new TextEncoder();
const COOKIE='__Host-ia_session';
const LEGACY_TTL=600;
const LEGACY_RENEWAL_TTL=30*60;
export const OWNER_SESSION_MAX_SECONDS=12*60*60;
// Existing production/preview D1 records logout revocations across Worker isolates.
// A deployment without the existing database may issue only a legacy 10-minute
// bootstrap session. It cannot issue or renew the longer-lived session.
const MAX_BODY=2048;
const CHALLENGE_COOKIE='__Host-ia_challenge';
const CHALLENGE_TTL=90; // bounded proof validity; no persistent store or new infra
const consumed=new Map(); // defense-in-depth only: per-isolate replay throttle
const attempts=new Map();
const bytes=x=>enc.encode(x);
const b64=x=>btoa(String.fromCharCode(...new Uint8Array(x))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64=x=>{
  if(typeof x!=='string'||x.length>4096||!/^[A-Za-z0-9_-]+$/.test(x))throw Error('INVALID_B64');
  const decoded=Uint8Array.from(atob(x.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-x.length%4)%4)),v=>v.charCodeAt(0));
  if(b64(decoded)!==x)throw Error('INVALID_B64');
  return decoded;
};
const eq=(a,b)=>{
  if(a.length!==b.length)return false;
  let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];return diff===0;
};
const rand=n=>crypto.getRandomValues(new Uint8Array(n));
async function hmacKey(env){
  const key=unb64(env.IA_OWNER_SESSION_KEY);
  if(key.length!==32)throw Error('LOGIN_NOT_CONFIGURED');
  return crypto.subtle.importKey('raw',key,{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
}
const sign=async (key,text)=>new Uint8Array(await crypto.subtle.sign('HMAC',key,bytes(text)));
export const ownerConfigured=env=>{
  try{
    if(!env||env.IA_OWNER_LOGIN_ENABLED!=='true'||typeof env.IA_OWNER_EMAIL!=='string'||
       !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(env.IA_OWNER_EMAIL)||
       typeof env.IA_OWNER_PASSWORD_VERIFIER!=='string'||
       !/^pbkdf2-sha256\$([1-9]\d*)\$[A-Za-z0-9_-]+\$[A-Za-z0-9_-]+$/.test(env.IA_OWNER_PASSWORD_VERIFIER))return false;
    const [,i,s,h]=env.IA_OWNER_PASSWORD_VERIFIER.split('$');
    const n=Number(i);
    if(n<310000||n>1000000||unb64(s).length<16||unb64(h).length!==32)return false;
    if(unb64(env.IA_OWNER_SESSION_KEY).length!==32)return false;
    return true;
  }catch{return false;}
};
export async function deriveVerifier(password,salt=rand(16),rounds=310000){
  if(typeof password!=='string'||password.length<16||password.length>1024||rounds<310000)throw Error('PASSWORD_POLICY');
  const key=await crypto.subtle.importKey('raw',bytes(password),'PBKDF2',false,['deriveBits']);
  const digest=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:rounds},key,256);
  return `pbkdf2-sha256$${rounds}$${b64(salt)}$${b64(digest)}`;
}
export async function verifyPassword(password,env){
  if(!ownerConfigured(env)||typeof password!=='string'||password.length<16||password.length>1024)return false;
  const [,rounds,salt,hash]=env.IA_OWNER_PASSWORD_VERIFIER.split('$');
  const key=await crypto.subtle.importKey('raw',bytes(password),'PBKDF2',false,['deriveBits']);
  const computed=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:unb64(salt),iterations:Number(rounds)},key,256));
  return eq(computed,unb64(hash));
}
// Preview credentials are independent of the production password and cookie.
export function previewOwnerOrigin(env) {
  const origin=env?.IA_PREVIEW_OWNER_ORIGIN;
  return typeof origin==='string' && /^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.order-ia-portal\.pages\.dev$/.test(origin) ? origin : null;
}
function sessionConfigured(env) {
  if(env?.IA_PREVIEW_OWNER_ORIGIN===undefined)return ownerConfigured(env);
  return !!previewOwnerOrigin(env) && env.IA_OWNER_LOGIN_ENABLED!=='true' &&
    typeof env.IA_OWNER_EMAIL==='string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(env.IA_OWNER_EMAIL);
}
const sessionPrefix=env=>env?.IA_PREVIEW_OWNER_ORIGIN===undefined?'ia.session.v1.':'ia.preview.session.v1.'+previewOwnerOrigin(env)+'.';
export function sameOrigin(request,env){
  const url=new URL(request.url);
  const allowed=env?.IA_PREVIEW_OWNER_ORIGIN===undefined?'https://order-ia-portal.pages.dev':previewOwnerOrigin(env);
  return url.origin===allowed && request.headers.get('Origin')===url.origin &&
    request.headers.get('Sec-Fetch-Site')!=='cross-site';
}
function cookieValue(request,name){
  const text=request.headers.get('Cookie')||'';
  const list=text.split(';').map(x=>x.trim()).filter(x=>x.startsWith(name+'='));
  if(list.length!==1)return null;
  return list[0].slice(name.length+1);
}
const getCookie=request=>cookieValue(request,COOKIE);

export const hasSessionCookie=request=>getCookie(request)!==null;
/** Avoid edge CPU exhaustion without changing the existing 310000-round PBKDF2 verifier.
 * Browser derives the same PBKDF2 result, then proves possession with HMAC
 * over a fresh server-signed challenge. Server verifies HMAC only (fast).
 * The proof is scoped to challenge+owner email+origin; it is NOT the verifier.
 * Stateless replay is limited by short expiry and a per-isolate best-effort
 * consumed-nonce set; full cross-isolate one-time replay prevention needs state.
 */
async function createChallenge(env,now){
  const [,i,salt]=env.IA_OWNER_PASSWORD_VERIFIER.split('$');
  const nonce=b64(rand(24));
  const tokenBody=b64(bytes(JSON.stringify({v:1,nonce,exp:now+CHALLENGE_TTL})));
  const sig=b64(await sign(await hmacKey(env),'ia.challenge.v1.'+tokenBody));
  return {
    challenge:{algorithm:'PBKDF2-SHA256',iterations:Number(i),salt,nonce,expiresIn:CHALLENGE_TTL},
    cookie:CHALLENGE_COOKIE+'='+tokenBody+'.'+sig+'; Path=/; Max-Age='+CHALLENGE_TTL+'; Secure; HttpOnly; SameSite=Strict'
  };
}
function clearChallenge(){return CHALLENGE_COOKIE+'=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Strict';}
async function verifyChallenge(request,env,body,now){
  if(typeof body?.proof!=='string'||typeof body?.nonce!=='string'||
     !/^[A-Za-z0-9_-]{32,64}$/.test(body.nonce)||!/^[A-Za-z0-9_-]{43,44}$/.test(body.proof))return false;
  const token=cookieValue(request,CHALLENGE_COOKIE);
  if(!token||token.length>512||token.split('.').length!==2)return false;
  const [packed,mac]=token.split('.');
  const key=await hmacKey(env);
  let signature;
  try {signature=unb64(mac)} catch{return false}
  if(signature.length!==32)return false;
  const valid=await crypto.subtle.verify('HMAC',key,signature,bytes('ia.challenge.v1.'+packed));
  if(!valid)return false;
  let record;
  try{record=JSON.parse(new TextDecoder().decode(unb64(packed)))}catch{return false}
  if(record.v!==1||record.nonce!==body.nonce||!Number.isSafeInteger(record.exp)||
      record.exp<=now||record.exp>now+CHALLENGE_TTL)return false;
  const email=typeof body.email==='string'?body.email.trim().toLowerCase():'';
  if(email!==env.IA_OWNER_EMAIL.trim().toLowerCase())return false;
  const expected=unb64(env.IA_OWNER_PASSWORD_VERIFIER.split('$')[3]);
  const derived=await crypto.subtle.importKey('raw',expected,{name:'HMAC',hash:'SHA-256'},false,['verify']);
  let proof;try{proof=unb64(body.proof)}catch{return false}
  if(proof.length!==32)return false;
  const ok=await crypto.subtle.verify('HMAC',derived,proof,bytes('ia.login.v1.'+body.nonce+'.'+email));
  if(!ok)return false;
  if(consumed.size>=256){
    for(const [nonce,exp] of consumed)if(exp<=now)consumed.delete(nonce);
    while(consumed.size>=256)consumed.delete(consumed.keys().next().value);
  }
  if(consumed.has(record.nonce))return false;
  consumed.set(record.nonce,record.exp);
  return true;
}
const revocationId=async (env,sid)=>b64(await crypto.subtle.digest('SHA-256',bytes(sessionPrefix(env)+sid)));
async function isRevoked(env,p,now) {
  const id=await revocationId(env,p.sid);
  if(env.ORDER_QA_DB){
    try{
      const row=await env.ORDER_QA_DB.prepare('SELECT 1 revoked FROM ia_owner_session_revocations WHERE session_hash=? AND expires_at>? LIMIT 1').bind(id,now).first();
      return !!row?.revoked;
    }catch(cause){throw Error('SESSION_STORE_UNAVAILABLE',{cause});}
  }
  if(p.v>=2)throw Error('SESSION_STORE_UNAVAILABLE');
  return false;
}
async function revokeSession(env,p,now) {
  const id=await revocationId(env,p.sid),expiresAt=p.iat+OWNER_SESSION_MAX_SECONDS;
  if(env.ORDER_QA_DB){
    try{await env.ORDER_QA_DB.prepare('INSERT INTO ia_owner_session_revocations(session_hash,revoked_at,expires_at) VALUES(?,?,?) ON CONFLICT(session_hash) DO UPDATE SET expires_at=MAX(expires_at,excluded.expires_at)').bind(id,now,expiresAt).run();}
    catch{throw Error('SESSION_STORE_UNAVAILABLE');}
    // Bounded retention. Failure to prune must not undo the already durable revocation.
    try{await env.ORDER_QA_DB.prepare('DELETE FROM ia_owner_session_revocations WHERE expires_at<=?').bind(now).run();}catch{}
  }else if(p.v>=2)throw Error('SESSION_STORE_UNAVAILABLE');
}
async function sessionEnvelope(env,p,now) {
  const key=await hmacKey(env),body=b64(bytes(JSON.stringify(p)));
  const token=body+'.'+b64(await sign(key,sessionPrefix(env)+body));
  const csrf=b64(await sign(key,'ia.csrf.v1.'+p.sid)),expiresIn=p.exp-now;
  return {cookie:`${COOKIE}=${token}; Path=/; Max-Age=${expiresIn}; Secure; HttpOnly; SameSite=Strict`,csrf,expiresIn,expiresAt:p.exp,absoluteExpiresAt:p.iat+OWNER_SESSION_MAX_SECONDS,serverNow:now};
}
export async function issueSession(env,now=Math.floor(Date.now()/1000)){
  if(!sessionConfigured(env))throw Error('LOGIN_NOT_CONFIGURED');
  const sid=b64(rand(24));
  if(!env.ORDER_QA_DB)return sessionEnvelope(env,{v:1,sid,iat:now,exp:now+LEGACY_TTL},now);
  return sessionEnvelope(env,{v:3,sid,iat:now,exp:now+OWNER_SESSION_MAX_SECONDS},now);
}
async function readSessionPayload(request,env,now){
  if(!sessionConfigured(env))throw Error('LOGIN_NOT_CONFIGURED');
  if(env?.IA_PREVIEW_OWNER_ORIGIN!==undefined && new URL(request.url).origin!==previewOwnerOrigin(env))throw Error('SESSION_DENIED');
  const value=getCookie(request);
  if(!value||value.length>900||value.split('.').length!==2)throw Error('SESSION_DENIED');
  const [body,sig]=value.split('.'),key=await hmacKey(env);
  if(!eq(await sign(key,sessionPrefix(env)+body),unb64(sig)))throw Error('SESSION_DENIED');
  let p;try{p=JSON.parse(new TextDecoder().decode(unb64(body)))}catch{throw Error('SESSION_DENIED')}
  const legacy=p.v===1&&p.exp-p.iat===LEGACY_TTL;
  const renewed=p.v===2&&Number.isSafeInteger(p.renewedAt)&&p.renewedAt>=p.iat&&p.renewedAt<=now+30&&p.exp===Math.min(p.renewedAt+LEGACY_RENEWAL_TTL,p.iat+OWNER_SESSION_MAX_SECONDS);
  const current=p.v===3&&p.exp===p.iat+OWNER_SESSION_MAX_SECONDS;
  if((!legacy&&!renewed&&!current)||typeof p.sid!=='string'||unb64(p.sid).length!==24||!Number.isSafeInteger(p.iat)||!Number.isSafeInteger(p.exp)||
    p.iat>now+30||p.exp<=now||p.iat+OWNER_SESSION_MAX_SECONDS<=now)throw Error('SESSION_DENIED');
  if(await isRevoked(env,p,now))throw Error('SESSION_DENIED');
  return p;
}
async function sessionDetails(env,p,now){
  const key=await hmacKey(env);
  return {id:'owner',role:'OWNER',email:env.IA_OWNER_EMAIL.trim().toLowerCase(),csrf:b64(await sign(key,'ia.csrf.v1.'+p.sid)),expiresAt:p.exp,absoluteExpiresAt:p.iat+OWNER_SESSION_MAX_SECONDS,serverNow:now};
}
export async function readSession(request,env,now=Math.floor(Date.now()/1000)){
  try {return sessionDetails(env,await readSessionPayload(request,env,now),now);}
  catch (error) {
    if(isD1DailyReadLimit(error))qaSessionReadLimits.add(request);
    throw error;
  }
}
export async function ownerActor(request,env,now){const {id,email,role}=await readSession(request,env,now);return{id,email,role};}
export const clearSessionCookie=()=>`${COOKIE}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Strict`;
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store, max-age=0','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",Vary:'Cookie'};
const result=(body,status=200,extra={})=>new Response(JSON.stringify(body),{status,headers:{...headers,...extra}});
const reject=()=>result({error:'LOGIN_DENIED'},401);
const sessionFailure=error=>isD1DailyReadLimit(error)?qaDailyLimitResponse(headers):error?.message==='SESSION_STORE_UNAVAILABLE'?result({error:'SESSION_STORE_UNAVAILABLE'},503):reject();
const limiter=(request,now=Date.now())=>{
  // Per-isolate protection; owner must apply managed rate limiting for distributed protection.
  const ip=(request.headers.get('CF-Connecting-IP')||'unknown').slice(0,65);
  if(attempts.size>256){for(const [k,v] of attempts)if(v.until<=now)attempts.delete(k);if(attempts.size>256)attempts.clear();}
  const record=attempts.get(ip);
  if(record&&record.until>now&&record.count>=5)return false;
  if(!record||record.until<=now)attempts.set(ip,{count:1,until:now+15*60000});
  else record.count++;
  return true;
};
export async function handleOwnerAuthRequest(request,env,now=Math.floor(Date.now()/1000)){
  const pathname=new URL(request.url).pathname;
  if(pathname==='/api/ia/auth/me'){
    if(request.method!=='GET')return result({error:'METHOD_NOT_ALLOWED'},405,{Allow:'GET'});
    try{
      const p=await readSessionPayload(request,env,now);
      // An already valid cookie can migrate without another password prompt.
      // The original login time is preserved, so GET never starts a new 12-hour period.
      if(p.v<3&&env.ORDER_QA_DB){
        const upgraded=await sessionEnvelope(env,{v:3,sid:p.sid,iat:p.iat,exp:p.iat+OWNER_SESSION_MAX_SECONDS},now);
        return result({authenticated:true,role:'OWNER',email:env.IA_OWNER_EMAIL.trim().toLowerCase(),csrf:upgraded.csrf,expiresAt:upgraded.expiresAt,absoluteExpiresAt:upgraded.absoluteExpiresAt,serverNow:now},200,{'Set-Cookie':upgraded.cookie});
      }
      const actor=await sessionDetails(env,p,now);return result({authenticated:true,role:actor.role,email:actor.email,csrf:actor.csrf,expiresAt:actor.expiresAt,absoluteExpiresAt:actor.absoluteExpiresAt,serverNow:now});
    }
    catch(error){return sessionFailure(error)}
  }
  if(pathname==='/api/ia/auth/refresh'){
    if(request.method!=='POST')return result({error:'METHOD_NOT_ALLOWED'},405,{Allow:'POST'});
    if(!sameOrigin(request,env))return result({error:'ORIGIN_DENIED'},403);
    try{
      const p=await readSessionPayload(request,env,now),key=await hmacKey(env);
      const csrf=b64(await sign(key,'ia.csrf.v1.'+p.sid));
      if(request.headers.get('X-IA-CSRF')!==csrf)return result({error:'CSRF_DENIED'},403);
      if(!env.ORDER_QA_DB)return result({error:'SESSION_STORE_UNAVAILABLE'},503);
      // Preserve the signed login time, SID and CSRF across tabs. No expired or
      // logged-out session can be refreshed, including a pre-migration v1 cookie.
      const session=await sessionEnvelope(env,{v:3,sid:p.sid,iat:p.iat,exp:p.iat+OWNER_SESSION_MAX_SECONDS},now);
      return result({authenticated:true,role:'OWNER',csrf:session.csrf,expiresAt:session.expiresAt,absoluteExpiresAt:session.absoluteExpiresAt,serverNow:now},200,{'Set-Cookie':session.cookie});
    }catch(error){return sessionFailure(error)}
  }
  if(pathname==='/api/ia/auth/challenge'){
    if(request.method!=='GET')return result({error:'METHOD_NOT_ALLOWED'},405,{Allow:'GET'});
    // A cross-site fetch must not create browser login state.
    if(request.headers.get('Sec-Fetch-Site')==='cross-site')return result({error:'ORIGIN_DENIED'},403);
    if(!ownerConfigured(env))return result({error:'LOGIN_NOT_CONFIGURED'},503);
    try{
      const challenge=await createChallenge(env,now);
      return result(challenge.challenge,200,{'Set-Cookie':challenge.cookie});
    }catch{
      console.error('IA_AUTH_RUNTIME_UNAVAILABLE','challenge');
      return result({error:'AUTH_SERVER_UNAVAILABLE'},503);
    }
  }
  if(pathname==='/api/ia/auth/login'){
    if(request.method!=='POST')return result({error:'METHOD_NOT_ALLOWED'},405,{Allow:'POST'});
    if(!sameOrigin(request,env))return result({error:'ORIGIN_DENIED'},403);
    if(!ownerConfigured(env))return result({error:'LOGIN_NOT_CONFIGURED'},503);
    if(!limiter(request,now*1000))return result({error:'RATE_LIMITED'},429,{'Retry-After':'900'});
    if(!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')||''))return reject();
    let body;try{
      if(Number(request.headers.get('Content-Length')||0)>MAX_BODY)return reject();
      const raw=await request.text();if(raw.length>MAX_BODY)return reject();body=JSON.parse(raw);
    }catch{return reject()}
    // No plaintext-password PBKDF2 derivation inside a Cloudflare HTTP request.
    // Existing verifier iterations and owner password are unchanged.
    if('password' in (body||{}))return result({error:'LOGIN_CLIENT_UPDATE_REQUIRED'},409);
    try {
      if(!await verifyChallenge(request,env,body,now))return reject();
      const session=await issueSession(env,now);
      const h=new Headers(headers);
      // Response supports both cookies (session set and one-time challenge clear).
      h.append('Set-Cookie',session.cookie);
      h.append('Set-Cookie',clearChallenge());
      return new Response(JSON.stringify({authenticated:true,expiresIn:session.expiresIn}),{status:200,headers:h});
    }catch{
      console.error('IA_AUTH_RUNTIME_UNAVAILABLE','proof_or_session');
      return result({error:'AUTH_SERVER_UNAVAILABLE'},503);
    }
  }
  if(pathname==='/api/ia/auth/logout'){
    if(request.method!=='POST')return result({error:'METHOD_NOT_ALLOWED'},405,{Allow:'POST'});
    if(!sameOrigin(request,env))return result({error:'ORIGIN_DENIED'},403);
    try{
      const p=await readSessionPayload(request,env,now),key=await hmacKey(env);
      if(request.headers.get('X-IA-CSRF')!==b64(await sign(key,'ia.csrf.v1.'+p.sid)))return result({error:'CSRF_DENIED'},403);
      await revokeSession(env,p,now);
      return result({authenticated:false},200,{'Set-Cookie':clearSessionCookie()});
    }catch(error){return sessionFailure(error)}
  }
  return result({error:'NOT_FOUND'},404);
}
