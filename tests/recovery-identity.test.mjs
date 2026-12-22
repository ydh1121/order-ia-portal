import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {handleRecoveryIdentity} from '../src/server/recovery-identity.mjs';
import {reserveRecoveryAttempt, reserveVerifiedRecoveryAccount} from '../src/server/recovery-rate.mjs';
import {createRecoveryIdentityClient} from '../src/server/research-app/recovery-identity-client.mjs';

export function fixture() {
  const sql = new DatabaseSync(':memory:');
  sql.exec('CREATE TABLE order_account(actor_id TEXT PRIMARY KEY,state TEXT,profile_json TEXT); CREATE TABLE r3_membership(actor_id TEXT,active INTEGER)');
  for (const name of ['0023_recovery_rate','0024_recovery_credentials']) sql.exec(readFileSync(new URL('../migrations/'+name+'.sql',import.meta.url),'utf8'));
  function statement(q, values = []) {
    return {bind:(...params) => statement(q,params), first:async() => sql.prepare(q).get(...values), all:async() => ({results:sql.prepare(q).all(...values)}), run:async() => ({meta:{changes:sql.prepare(q).run(...values).changes}}), execute:() => ({meta:{changes:sql.prepare(q).run(...values).changes}})};
  }
  const db = {prepare:statement, batch: async list => {
    sql.exec('BEGIN');
    try {const result=list.map(stmt=>stmt.execute());sql.exec('COMMIT');return result;}
    catch(error){sql.exec('ROLLBACK');throw error;}
  }};
  const env = {ORDER_QA_DB:db,RECOVERY_RATE_KEY:'a'.repeat(32),IA_ACCESS_TEAM_DOMAIN:'https://order-fixture.cloudflareaccess.com',IA_BUSINESS_ACCESS_AUD:'member_access_tests',IA_ACCESS_AUD:'owner_access_tests',RECOVERY_SOCIAL_ACCESS_AUD:'oauth_callback_tests'};
  return {sql,env};
}
const origin = 'https://order-ia-portal.pages.dev';
const path = '/api/ia/account-recovery/identity/';
const seconds = 1_800_000_000;
const ipA = '192.0.2.10';
const ipB = '192.0.2.11';
export function edge(ip) {return new Request(origin,{headers:{'CF-Connecting-IP':ip}});}
test('all recovery methods share an atomic sliding limit without storing the subject or the edge address',async() => {
  const {env,sql}=fixture();
  const who='member-one';
  const reserve=(ip,id,now)=>reserveRecoveryAttempt(env,edge(ip),{accountId:id,now});
  await reserve(ipA,who,2000);
  await reserve(ipB,who,2001);
  await reserveVerifiedRecoveryAccount(env,who,{now:2002});
  await assert.rejects(reserve(ipA,who,2003),{status:429});
  // A full member bucket must leave the unrelated edge bucket untouched.
  await reserve(ipA,'member-two',2003);
  await reserve(ipA,'member-three',2004);
  await assert.rejects(reserve(ipA,'member-four',2005),{status:429});
  const stored=sql.prepare('SELECT scope_hash,occurred_ms FROM order_recovery_attempt').all();
  assert.equal(stored.length,9);
  for (const row of stored) assert.match(row.scope_hash,/^[a-f0-9]{64}$/);
  await reserve(ipA,who,902000);
  const other=await Promise.allSettled(Array.from({length:7},()=>reserve('198.51.100.9',undefined,903000)));
  assert.equal(other.filter(x=>x.status==='fulfilled').length,3);
  assert.equal(other.filter(x=>x.reason?.status===429).length,4);
  await assert.rejects(async()=>reserveRecoveryAttempt(env,new Request(origin,{headers:{'X-Forwarded-For':ipA}})),{status:503});
  await assert.rejects(async()=>reserveRecoveryAttempt({...env,RECOVERY_RATE_KEY:''},edge(ipA)),{status:503});
});

export async function identityFixture() {
  const {sql,env}=fixture();
  const key=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',hash:'SHA-256',modulusLength:2048,publicExponent:new Uint8Array([1,0,1])},true,['sign','verify']);
  const jwk={...await crypto.subtle.exportKey('jwk',key.publicKey),kid:'fixture-key',use:'sig',alg:'RS256'};
  const fetcher=async url => {assert.equal(url,env.IA_ACCESS_TEAM_DOMAIN+'/cdn-cgi/access/certs');return Response.json({keys:[jwk]});};
  const enc=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
  async function jwt(aud,sub='fixture-member',email='sample@example.test'){
    const payload=enc({alg:'RS256',kid:jwk.kid})+'.'+enc({aud:[aud],iss:env.IA_ACCESS_TEAM_DOMAIN,sub,email,iat:seconds-60,exp:seconds+3600});
    const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key.privateKey,new TextEncoder().encode(payload));
    return payload+'.'+Buffer.from(sig).toString('base64url');
  }
  const request=async (suffix,{body,token,csrf,jar,ip=ipA,source=origin,at=seconds,userAgent}={})=>{
    const h={'CF-Connecting-IP':ip};
    if(body!==undefined){h.Origin=source;h['Content-Type']='application/json';}
    if(userAgent)h['User-Agent']=userAgent;
    if(token)h['Cf-Access-Jwt-Assertion']=token;
    if(csrf)h['X-IA-CSRF']=csrf;
    if(jar)h.Cookie=jar;
    const response=await handleRecoveryIdentity(new Request(origin+path+suffix,{method:body===undefined?'GET':'POST',headers:h,body:body===undefined?undefined:JSON.stringify(body)}),env,{fetcher,now:at});
    const raw=await response.text(); return {response,status:response.status,jar:response.headers.get('set-cookie')?.split(';')[0],raw,data:response.headers.get('Content-Type')?.startsWith('application/json')?JSON.parse(raw):null};
  };
  return {sql,env,jwt,request};
}

test('only registered product subjects can recover through the dedicated social callback',async()=>{
  const {env,sql,request,jwt}=await identityFixture();
  const anonymous=(await request('status')).data;
  assert.equal(anonymous.canRegister,false);
  assert.equal(Object.hasOwn(anonymous,'registered'),false);
  assert.equal((await request('passkey/register/options',{body:{}})).status,403);
  const token=await jwt(env.IA_BUSINESS_ACCESS_AUD);
  const status=await request('status',{token});
  assert.equal(status.data.canRegister,true);
  assert.equal(status.data.registered,false);
  assert.equal(status.data.social,true);
  assert.equal((await request('passkey/register/options',{token,body:{}})).status,403);
  assert.equal((await request('social/start',{body:{},source:'https://example.test'})).status,403);
  assert.equal((await request('social/return',{token})).status,403);
  sql.prepare("INSERT INTO order_account(actor_id,state) VALUES('fixture-member','ACTIVE')").run();
  const start = async(ip)=>request('social/start',{body:{},ip});
  const signed = await jwt(env.RECOVERY_SOCIAL_ACCESS_AUD);
  const first=await start(ipA);
  assert.equal(first.data.redirect,path+'social/return');
  const result=await request('social/return',{token:signed,jar:first.jar});
  assert.equal(result.status,200);
  assert.match(result.raw,/s\*\*\*@example\.test/);
  assert.doesNotMatch(result.raw,/sample@example/);
  assert.equal((await request('social/return',{token:signed,jar:first.jar})).status,403);
  const wrong=await start(ipA);
  assert.equal((await request('social/return',{token,jar:wrong.jar})).status,403);
  const alien=await start(ipA);
  assert.equal((await request('social/return',{token:await jwt(env.RECOVERY_SOCIAL_ACCESS_AUD,'unregistered-subject'),jar:alien.jar})).status,403);
  const expired=await start(ipB);
  assert.equal((await request('social/return',{token:signed,jar:expired.jar,at:seconds+301})).status,403);
  sql.prepare("UPDATE order_account SET state='WITHDRAWN'").run();
  const closed=await start(ipB);
  assert.equal((await request('social/return',{token:signed,jar:closed.jar})).status,403);
  assert.equal((await request('status',{token})).data.canRegister,false);
  env.RECOVERY_SOCIAL_ACCESS_AUD=env.IA_BUSINESS_ACCESS_AUD;
  assert.equal((await request('status')).data.social,false);
  assert.equal((await request('social/start',{body:{},ip:ipB})).status,503);
});

test('the registered subject owns the recovery address even if another account shares contact data',async()=>{
  const {env,sql,jwt,request}=await identityFixture();
  const accounts=[
    ['fixture-member',{email:'registered@example.test',phone:'01000000000'}],
    ['other-member',{email:'collision@example.test',phone:'01000000000'}]
  ];
  for(const [actor,profile] of accounts){
    sql.prepare("INSERT INTO order_account(actor_id,state,profile_json) VALUES(?,'ACTIVE',?)").run(actor,JSON.stringify(profile));
  }
  const stored=()=>sql.prepare('SELECT actor_id,state,profile_json FROM order_account ORDER BY actor_id').all();
  const original=stored();
  for(const [subject,email,status] of [
    ['fixture-member','registered@example.test',200],
    ['fixture-member','collision@example.test',200],
    ['unknown-member','registered@example.test',403]
  ]){
    const start=await request('social/start',{body:{}});
    const token=await jwt(env.RECOVERY_SOCIAL_ACCESS_AUD,subject,email);
    const result=await request('social/return',{token,jar:start.jar});
    assert.equal(result.status,status);
    if(status===200)assert.match(result.raw,/r\*\*\*@example\.test/);
    else assert.doesNotMatch(result.raw,/@example\.test/);
    assert.doesNotMatch(result.raw,/registered@|collision@|c\*\*\*@|01000000000/);
    assert.deepEqual(stored(),original);
  }
});

test('public recovery client only follows the fixed local identity callback',async()=>{
  let target='';
  const win={navigator:{},location:{assign:url=>{target=url;}}};
  const valid=createRecoveryIdentityClient({window:win,fetcher:async()=>Response.json({redirect:path+'social/return'})});
  await valid.recoverWithSocial();assert.equal(target,path+'social/return');
  const unexpected=createRecoveryIdentityClient({window:win,fetcher:async()=>Response.json({redirect:'https://example.test'})});
  await assert.rejects(unexpected.recoverWithSocial());assert.equal(target,path+'social/return');
});

test('a logged-in member cannot multiply attempts across devices or methods and a proof charges them once',async()=>{
  const {sql,env,jwt,request}=await identityFixture();
  const memberToken=await jwt(env.IA_BUSINESS_ACCESS_AUD);
  const callbackToken=await jwt(env.RECOVERY_SOCIAL_ACCESS_AUD,'fixture-member','linked@example.test');
  sql.prepare("INSERT INTO order_account(actor_id,state,profile_json) VALUES(?,'ACTIVE',?)").run('fixture-member',JSON.stringify({email:'original@example.test'}));
  const started=await request('social/start',{body:{},token:memberToken,ip:'192.0.2.41'});
  const result=await request('social/return',{token:callbackToken,jar:started.jar});
  assert.equal(result.status,200);
  assert.match(result.raw,/o\*\*\*@example\.test/);
  assert.doesNotMatch(result.raw,/linked|original/);
  assert.equal((await request('passkey/recover/options',{body:{},token:memberToken,ip:'192.0.2.42'})).status,200);
  assert.equal((await request('social/start',{body:{},token:memberToken,ip:'192.0.2.43'})).status,200);
  const final=await request('social/start',{body:{},token:memberToken,ip:'192.0.2.44'});
  assert.equal(final.status,429);assert.equal(final.response.headers.get('Retry-After'),'900');
});
