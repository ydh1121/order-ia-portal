import test from 'node:test';
import assert from 'node:assert/strict';
import {signedWorkspace,origin,issueExampleQuote} from './r3-business-identities.fixture.mjs';
import {handleIaRequest} from '../src/server/router.mjs';
import {issuedQuoteBand} from '../src/server/r3-guest-quote.mjs';

const neutral={preview:{band:'neutral',direction:'unknown'}};
const base='/api/ia/r3-price';
const now=new Date().toISOString();
const future=new Date(Date.now()+86400000).toISOString().slice(0,10);
const sample={housing:'3',size:'특란',pack:'30',qty:'54231',qtyUnit:'tray',price:'69531'};
const sampleInput=()=>({requestKey:crypto.randomUUID(),lines:[sample]});
async function approve(f){
  const grades=[{id:'xl',name:'특란'}];
  const definition={supplierName:'공급처',originName:'출고지',productName:'특란 30구',shells:['3'],packSizes:[30],grades};
  const update=await f.request('operator',base+'/catalog',{supplierId:'farm',originId:'dep',productId:'sku',expectedRevision:1,definition});
  assert.equal(update.status,200,await update.text());
  const policy={supplierId:'farm',originId:'dep',productId:'sku',groupId:'egg',unit:'tray',packaging:'s3.p30',policyId:'egg',currency:'KRW',timeZone:'Asia/Seoul',packSize:30,minimumOrder:1,effectiveFrom:now,effectiveTo:null,rounding:'HALF_UP',discount:{ruleId:'none',type:'NONE'},tax:{ruleId:'included',type:'INCLUDED'},performance:{basis:'DELIVERY'},matrix:{schema:1,shell:'3',grades,rows:[{min:1,max:null,cells:['5000','5500']}]},delivery:{ruleSetId:'terms',regionVersion:'v1',groupBasis:'SHIPMENT',regions:[{id:'local',prefix:'11',label:'서울',priority:1,minimumQty:1,weekdays:[0,1,2,3,4,5,6],status:'FEE',fee:'3500'}]}};
  for(const [who,action,expectedRevision] of [['supplier','create',0],['supplier','submit',1],['operator','approve',2]]){
    const r=await f.request(who,base+'/version',{id:'published',action,expectedRevision,requestKey:crypto.randomUUID(),...(action==='create'?{policy}:{})});
    assert.equal(r.status,200,await r.text());
  }
}
async function browser(f){
  const send=(path,body,cookie)=>handleIaRequest(new Request(origin+base+path,{method:body?'POST':'GET',headers:{Origin:origin,'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},body:body?JSON.stringify(body):undefined}),f.env);
  const session=await send('/guest-session');
  const header=session.headers.get('Set-Cookie');
  assert.match(header,/Secure; HttpOnly; SameSite=Strict/);
  const cookie=header.split(';')[0];
  return {send:(path,body)=>send(path,body,cookie),detached:send,cookie};
}

test('guest submits once, a separate authorized operator issues one delivery using approved prices, original guest reads only coarse output',async t=>{
  const f=signedWorkspace();t.after(()=>f.db.close());await approve(f);
  const first=await browser(f),second=await browser(f),request=sampleInput();
  const create=()=>first.send('/guest-requests',request).then(r=>r.json());
  const [a,b]=await Promise.all([create(),create()]);assert.deepEqual(a,b);assert.ok(a.reference);
  assert.equal((await first.send('/guest-requests',{...request,lines:[{...sample,price:'1'}]})).status,409);
  assert.equal((await first.detached('/guest-requests',request)).status,428);
  assert.equal((await second.send('/guest-quote-desk')).status,403);
  assert.equal((await f.request('supplier',base+'/guest-quote-desk')).status,403);
  const read=client=>client.send('/quote-preview?reference='+a.reference);
  assert.deepEqual(await (await read(first)).json(),neutral);
  const queue=await (await f.request('operator',base+'/guest-quote-desk')).json();
  assert.equal(queue.requests[0].lines[0].qty,sample.qty);
  assert.doesNotMatch(JSON.stringify(queue),/69531|5000|5500|fingerprint/);
  const issue={reference:a.reference,region:'1100000000',zip:'08843',serviceDate:future,lines:[{versionId:'published',deliveryQty:3,packing:'raw'}]};
  assert.notEqual((await f.request('operator',base+'/guest-quote-desk',{...issue,region:'2200000000'})).status,200);
  assert.equal((await f.request('buyer',base+'/guest-quote-desk',issue)).status,403);
  const issued=await f.request('operator',base+'/guest-quote-desk',issue);
  assert.equal(issued.status,200,await issued.text());assert.equal((await f.request('operator',base+'/guest-quote-desk',issue)).status,200);
  assert.equal((await f.request('operator',base+'/guest-quote-desk',{...issue,lines:[{...issue.lines[0],deliveryQty:2}]})).status,409);
  const response=await read(first);assert.match(response.headers.get('cache-control'),/no-store/);
  assert.deepEqual(await response.json(),{preview:{band:'offer-low',direction:'unknown'}});
  assert.deepEqual(await (await read(second)).json(),neutral);
  assert.deepEqual(await (await first.send('/quote-preview?id='+a.reference)).json(),neutral);
  const signedOther=new Request(origin+base+'/quote-preview?reference='+a.reference,{headers:{Cookie:first.cookie,'Cf-Access-Jwt-Assertion':f.assertion('buyer2')}});
  assert.deepEqual(await (await handleIaRequest(signedOther,f.env,{fetcher:f.certs})).json(),neutral);
  for(const [total,expected] of [['18499',{band:'near',direction:'unknown'}],['18500',{band:'near',direction:'unknown'}],['22500',{band:'medium',direction:'lower'}],['31000',{band:'wide',direction:'lower'}],['12000',{band:'wide',direction:'higher'}]]){
    const receipt=await (await first.send('/guest-requests',sampleInput())).json();
    const comparison={confirmed:true,sourceRef:'Doc-104',total};
    const created=await f.request('operator',base+'/guest-quote-desk',{...issue,reference:receipt.reference,comparison});
    assert.equal(created.status,200,await created.text());
    const result=await first.send('/quote-preview?reference='+receipt.reference);
    assert.deepEqual(await result.json(),{preview:expected});
  }
  const stored=f.db.prepare("SELECT data_json FROM order_operation WHERE kind='guest-quote-request' AND id=?").get(a.reference);
  assert.doesNotMatch(stored.data_json,/69531|18500|5500/);
  f.db.prepare("UPDATE order_operation SET created_at='2010-01-01' WHERE kind='guest-quote-request' AND id=?").run(a.reference);
  assert.deepEqual(await (await read(first)).json(),neutral);
});
test('owned snapshots project only to the issuing buyer in the active site context and the generic failure shape is stable',async t=>{
  const f=signedWorkspace();t.after(()=>f.db.close());const id=await issueExampleQuote(f);
  const path=base+'/quote-preview?id='+id;
  const own=await f.request('buyer',path);assert.deepEqual(await own.json(),{preview:{band:'offer-low',direction:'unknown'}});
  const guest=await browser(f);assert.deepEqual(await (await guest.send('/quote-preview?id='+id)).json(),neutral);
  f.db.exec("INSERT INTO r3_membership VALUES('colleague','BUYER','store','site',1); UPDATE r3_business_site SET verification='PENDING' WHERE org_id='store'");
  assert.deepEqual(await (await f.request('colleague',path)).json(),neutral);
  assert.deepEqual(await (await f.request('buyer',path)).json(),{preview:{band:'offer-low',direction:'unknown'}});
  assert.equal((await f.request('buyer',base+'/quote?id='+id)).status,403);
  f.db.exec("UPDATE r3_business_site SET verification='REVOKED' WHERE org_id='store'");
  assert.deepEqual(await (await f.request('buyer',path)).json(),neutral);
  assert.deepEqual(issuedQuoteBand({id,status:'ISSUED',expiresAt:'2021-01-01T00:00:00.000Z'},now),neutral.preview);
});
