import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {inflateSync} from 'node:zlib';
import {registrationIntake,recoveryReview} from '../src/server/account-recovery-review.mjs';
import {documentConsent} from '../src/server/account-recovery-document.mjs';

const origin='https://order-ia-portal.pages.dev';
function setup(t){
  const db=new DatabaseSync(':memory:');t.after(()=>db.close());
  for(const path of ['0023_recovery_rate','0025_account_recovery_documents'])db.exec(readFileSync(new URL('../migrations/'+path+'.sql',import.meta.url),'utf8'));
  const prepare=(sql,args=[])=>({bind:(...params)=>prepare(sql,params),run:async()=>({meta:db.prepare(sql).run(...args)}),first:async()=>db.prepare(sql).get(...args),all:async()=>({results:db.prepare(sql).all(...args)})});
  async function batch(statements){
    db.exec('BEGIN');
    try{const result=[];for(const statement of statements)result.push(await statement.run());db.exec('COMMIT');return result;}
    catch(error){db.exec('ROLLBACK');throw error;}
  }
  const stored=new Map(),calls=[],env={ORDER_PRODUCT_DB:{prepare,batch},ORDER_PRIVATE_EVIDENCE:{put:async(k,v)=>stored.set(k,v),get:async k=>stored.has(k)?{text:()=>stored.get(k)}:null,delete:async k=>stored.delete(k)},ORDER_RECOVERY_REVIEWERS:'designated',RECOVERY_RATE_KEY:'isolated-synthetic-hmac-key-0123456789',ORDER_RECOVERY_OPENAI_API_KEY:'synthetic-value',ORDER_RECOVERY_VISION_MODEL:'synthetic-vision',ORDER_RECOVERY_DAILY_DOCUMENT_LIMIT:'5'};
  const bytes=new Uint8Array(10+40*40);bytes.set([79,82,80,88,1,1,0,40,0,40]);bytes.fill(177,10);
  const request=(key=crypto.randomUUID(),overrides={})=>new Request(origin+'/api/ia/account-recovery/document',{method:'POST',headers:{Origin:origin,'Content-Type':'application/vnd.order.masked-rasters','X-Order-Recovery-Consent':documentConsent,'Idempotency-Key':key,'CF-Connecting-IP':'192.0.2.33',...overrides},body:bytes});
  const fetcher=async(url,options)=>{
    calls.push({url,body:JSON.parse(options.body)});
    return Response.json({status:'completed',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify({is_registration:true,registration_number:'000-00-00000',business_name:'합성 상호'})}]}]});
  };
  const intake=(req,opts={})=>registrationIntake(req,env,{now:1770000000000,fetcher,...opts});
  return {db,env,bytes,stored,calls,request,intake};
}
test('a consented synthetic registration creates a human review receipt once and never issues credentials',async t=>{
  const h=setup(t),key=crypto.randomUUID(),res=await h.intake(h.request(key));assert.equal(res.status,202);
  const item=await res.json();assert.deepEqual(Object.keys(item).sort(),['receipt','state']);assert.equal(item.state,'review_pending');
  assert.equal(h.calls.length,1);const {url,body}=h.calls[0];
  assert.equal(url,'https://api.openai.com/v1/responses');assert.equal(body.store,false);assert.equal(body.text.format.strict,true);
  const png=Buffer.from(body.input[0].content[0].image_url.split(',')[1],'base64');assert.equal(png.subarray(1,4).toString(),'PNG');
  const idat=png.indexOf('IDAT'),size=png.readUInt32BE(idat-4),scan=inflateSync(png.subarray(idat+4,idat+4+size));
  assert.equal(scan.length,41*40);assert.equal(scan[0],0);assert.equal(scan[1],177);
  assert.equal(h.stored.size,1);assert.deepEqual(Object.keys(JSON.parse([...h.stored.values()][0])).sort(),['businessName','businessNumber','consentVersion']);
  assert.equal(JSON.stringify(h.db.prepare('SELECT * FROM order_recovery_document').all()).includes('합성 상호'),false);
  assert.deepEqual(await (await h.intake(h.request(key))).json(),item);assert.equal(h.calls.length,1);
  h.bytes[25]++;assert.equal((await h.intake(h.request(key))).status,409);assert.equal(h.calls.length,1);h.bytes[25]--;
  const path=origin+'/api/ia/account-recovery/reviews/'+item.receipt,staff={id:'designated',csrf:'test-csrf'};
  assert.equal((await recoveryReview(new Request(path),h.env,{id:'other'},item.receipt)).status,403);
  assert.equal((await (await recoveryReview(new Request(path),h.env,staff,item.receipt)).json()).businessName,'합성 상호');
  const finish=independentVerification=>new Request(path,{method:'POST',headers:{Origin:origin,'X-IA-CSRF':'test-csrf'},body:JSON.stringify({outcome:'contacted_on_verified_channel',independentVerification})});
  assert.equal((await recoveryReview(finish(false),h.env,staff,item.receipt)).status,422);assert.equal(h.stored.size,1);
  assert.deepEqual(await (await recoveryReview(finish(true),h.env,staff,item.receipt)).json(),{state:'closed'});assert.equal(h.stored.size,0);
  assert.deepEqual(await (await h.intake(h.request(key))).json(),item);
});
test('missing consent, unsafe origins, missing paid configuration and exhausted budgets cannot send pixels',async t=>{
  const h=setup(t);
  assert.equal((await h.intake(h.request(undefined,{Origin:'https://unrelated.invalid'}))).status,403);
  assert.equal((await h.intake(h.request(undefined,{'X-Order-Recovery-Consent':'no'}))).status,400);
  h.env.ORDER_RECOVERY_REVIEWERS='';assert.equal((await h.intake(h.request())).status,503);h.env.ORDER_RECOVERY_REVIEWERS='designated';
  assert.equal(h.calls.length,0);
  h.env.ORDER_RECOVERY_DAILY_DOCUMENT_LIMIT='1';
  assert.equal((await h.intake(h.request())).status,202);
  assert.equal((await h.intake(h.request(undefined,{'CF-Connecting-IP':'192.0.2.144'}))).status,429);
  assert.equal(h.calls.length,1);
});
test('the shared 15-minute gate caps document attempts; a provider refusal cannot become a ticket',async t=>{
  const h=setup(t);let count=0;
  const refuse=async()=>{count++;return Response.json({status:'completed',output:[{type:'message',role:'assistant',content:[{type:'refusal',refusal:'synthetic refusal'}]}]});};
  for(let i=0;i<3;i++)assert.equal((await h.intake(h.request(),{fetcher:refuse,accountId:'verified-test-id'})).status,422);
  assert.equal((await h.intake(h.request(),{fetcher:refuse,accountId:'verified-test-id'})).status,429);
  assert.equal(count,3);assert.equal(h.stored.size,0);
});
