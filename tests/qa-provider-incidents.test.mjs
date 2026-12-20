import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {issueSession,deriveVerifier} from '../src/server/owner-session.mjs';
import {handleIaRequest} from '../src/server/router.mjs';

const origin='https://order-ia-portal.pages.dev';
const url=origin+'/api/ia/r3-qa/provider-incidents';

test('only QA owners can record a provider issue, and another owner session sees only bounded aggregates',async t=>{
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  for(const migration of ['0001_r3_qa','0013_owner_session_revocations','0017_product_operations']){
    db.exec(readFileSync(new URL('../migrations/'+migration+'.sql',import.meta.url),'utf8'));
  }
  const store={
    prepare(query){return {bind(...args){const st=db.prepare(query);return {
      first:()=>st.get(...args),all:()=>({results:st.all(...args)}),run:()=>({meta:st.run(...args)})
    };}};},
    batch(statements){
      db.exec('BEGIN');
      try{const result=statements.map(st=>st.run());db.exec('COMMIT');return result;}
      catch(error){db.exec('ROLLBACK');throw error;}
    }
  };
  const env={ORDER_QA_DB:store,IA_OWNER_LOGIN_ENABLED:'true',IA_OWNER_EMAIL:'owner@example.invalid',
    IA_OWNER_SESSION_KEY:randomBytes(32).toString('base64url'),
    IA_OWNER_PASSWORD_VERIFIER:await deriveVerifier(randomBytes(30).toString('base64url'))};
  const a=await issueSession(env),b=await issueSession(env);
  const send=(session,payload,headers={})=>handleIaRequest(new Request(url,{
    method:payload?'POST':'GET',body:payload&&JSON.stringify(payload),
    headers:{'Content-Type':'application/json',Origin:origin,...(session?{Cookie:session.cookie.split(';')[0],'X-IA-CSRF':session.csrf}:{}),...headers}
  }),env);
  const data={provider:'naver',purpose:'signup',requestKey:randomUUID()};
  assert.equal((await send(null)).status,403);
  assert.equal((await send(a,data,{'X-IA-CSRF':''})).status,403);
  assert.equal((await send(a,data,{Origin:'https://other.invalid'})).status,403);
  for(const payload of [{provider:'other'},{purpose:'other'},{email:'never@example.invalid'},{requestKey:'bad'},{requestKey:'x'.repeat(300)}]){
    assert.equal((await send(a,{...data,...payload})).status,400);
  }
  assert.equal((await send(a,data)).status,200);
  assert.equal((await send(a,data)).status,200);
  assert.equal((await send(a,{...data,provider:'google'})).status,409);
  const summary=await (await send(b)).json();
  assert.equal(summary.items.length,1);
  const [{at,...record}]=summary.items;
  assert.ok(Number.isSafeInteger(at));
  assert.deepEqual(record,{provider:'naver',purpose:'signup',count:1});
  for(let i=0;i<29;i++)assert.equal((await send(a,{...data,purpose:'login',requestKey:randomUUID()})).status,200);
  assert.equal((await send(a,{...data,requestKey:randomUUID()})).status,429);
  assert.equal((await send(a,data)).status,200);
  assert.equal((await (await send(b)).json()).items.find(row=>row.purpose==='login').count,29);
  assert.equal(db.prepare('SELECT count(*) AS n FROM qa_review_events').get().n,0);
  assert.equal(db.prepare('SELECT count(*) AS n FROM order_operation_event').get().n,0);
  assert.equal(db.prepare('SELECT count(*) AS n FROM order_notification').get().n,0);
  db.exec("UPDATE order_operation SET updated_at='2020-01-01T00:00:00.000Z'");
  assert.deepEqual(await (await send(b)).json(),{items:[]});
  assert.equal((await send(b,{...data,requestKey:randomUUID()})).status,200);
  assert.equal(db.prepare('SELECT count(*) AS n FROM order_operation').get().n,1);
});
