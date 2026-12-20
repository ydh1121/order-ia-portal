import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {issueSession} from '../src/server/owner-session.mjs';
import {handleIaRequest} from '../src/server/router.mjs';
import {verifyResearchLogin} from '../src/server/research-login.mjs';

const wrong={sample:'buyer',code:''},right={sample:'buyer',code:'OrderQA!2026'};
function fixture(t){
  const raw=new DatabaseSync(':memory:');
  t.after(()=>raw.close());
  for(const name of ['0013_owner_session_revocations','0017_product_operations'])
    raw.exec(readFileSync(new URL('../migrations/'+name+'.sql',import.meta.url),'utf8'));
  const db={
    prepare(query){return {bind(...args){const stmt=raw.prepare(query);return {
      first:async()=>stmt.get(...args),run:()=>stmt.columns().length?{results:stmt.all(...args)}:{meta:stmt.run(...args)}};}};},
    async batch(stmts){
      raw.exec('BEGIN');
      try{const result=stmts.map(s=>s.run());raw.exec('COMMIT');return result;}
      catch(error){raw.exec('ROLLBACK');throw error;}
    }
  };
  return {raw,db};
}
test('login simulation requires a private owner session, matching origin and CSRF, and accepts only synthetic fields',async t=>{
  const {db}=fixture(t),now=1795392000,origin='https://sample-login.order-ia-portal.pages.dev';
  const env={IA_PREVIEW_OWNER_ORIGIN:origin,IA_OWNER_EMAIL:'owner@example.test',
    IA_OWNER_SESSION_KEY:Buffer.alloc(32,7).toString('base64url'),ORDER_QA_DB:db};
  const session=await issueSession(env,now);
  const call=(payload=wrong,headers={})=>handleIaRequest(new Request(origin+'/api/ia/research-login',{
    method:'POST',headers:{origin,'sec-fetch-site':'same-origin','content-type':'application/json',
    cookie:session.cookie.split(';')[0],'X-IA-CSRF':session.csrf,...headers},body:JSON.stringify(payload)
  }),env,{now,fetcher:()=>{throw Error('Unexpected network');}});
  assert.equal((await call(right,{cookie:''})).status,403);
  assert.equal((await call(right,{origin:'https://unrelated.example'})).status,403);
  assert.equal((await call(right,{'X-IA-CSRF':''})).status,403);
  assert.equal((await call({...right,email:'unauthorized@example.test'})).status,400);
  assert.equal((await call({...right,code:'arbitrary'})).status,400);
  assert.equal((await call({...right,code:'x'.repeat(512)})).status,400);
  const result=await call(right);
  assert.deepEqual(await result.json(),{confirmed:true,fixture:true});
  assert.equal(result.headers.get('set-cookie'),null);
});
test('only the QA sample consumes login attempts, aborting a browser session does not clear the deadline',async t=>{
  const {db,raw}=fixture(t),now=1700000000000;
  const check=(body,elapsed=0,owner='synthetic-owner')=>verifyResearchLogin(db,owner,body,now+elapsed);
  assert.equal((await (await check({sample:'missing',code:''})).json()).reason,'email_unknown');
  assert.equal((await (await check(wrong)).json()).remainingAttempts,4);
  assert.equal((await (await check(right)).json()).confirmed,true);
  for(let i=1;i<=5;i++){
    const result=await check(wrong,i*1000),data=await result.json();
    assert.equal(data.failedAttempts,i);assert.equal(data.remainingAttempts,5-i);
    if(i===5){assert.equal(result.status,429);assert.equal(data.retryAt,now+905000);}
  }
  const blocked=await check(right,60000);
  assert.equal(blocked.status,429);assert.equal((await blocked.json()).retryAt,now+905000);
  assert.equal((await check(right,60000,'second-owner')).status,200);
  assert.equal((await check(right,904999)).status,429);
  assert.equal((await (await check(wrong,905000)).json()).remainingAttempts,4);
  assert.equal((await (await check(wrong,1805000)).json()).remainingAttempts,4);
  const rows=raw.prepare('SELECT * FROM order_operation').all();
  assert.equal(rows.length,1);assert.doesNotMatch(JSON.stringify(rows),/synthetic-owner|OrderQA|@/);
});
test('parallel login requests cannot exceed the cap or change other recovery scopes',async t=>{
  const {db,raw}=fixture(t);
  raw.exec("INSERT INTO order_operation VALUES('other','id','org','','qa',1,'ACTIVE','{}','1','1')");
  await Promise.all(Array.from({length:8},()=>verifyResearchLogin(db,'synthetic',wrong,1700000000000)));
  assert.equal(raw.prepare("SELECT COUNT(*) n FROM order_operation WHERE kind='qa-signin-attempt-v1'").get().n,5);
  assert.equal(raw.prepare("SELECT updated_at FROM order_operation WHERE kind='other'").get().updated_at,'1');
});
