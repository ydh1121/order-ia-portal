import test from 'node:test';
import assert from 'node:assert/strict';
import {signedWorkspace, issueExampleQuote} from './r3-business-identities.fixture.mjs';

test('signed transactions deliver buyer, supplier and operator notices to their actual participants once', async t => {
  const f=signedWorkspace();t.after(()=>f.db.close());
  f.db.exec(`INSERT INTO r3_membership VALUES('peer-buyer','BUYER','store','site',1),
    ('wrong-site','BUYER','store','elsewhere',1),('supplier-buyer','BUYER','farm','site',1),
    ('revoked-buyer','BUYER','store','site',0)`);
  async function api(actor,path,body){
    const result=await f.request(actor,'/api/ia/product'+path,body);
    const data=await result.json();assert.equal(result.status,200,JSON.stringify(data));return data;
  }
  const inbox=async actor=>(await api(actor,'/notifications')).items;
  const quote=await issueExampleQuote(f);
  for(const actor of ['buyer','peer-buyer']){
    const items=await inbox(actor);assert.equal(items.length,1);assert.equal(items[0].entityId,quote);
    assert.equal(items[0].title,'새 견적이 발행됐어요');assert.equal(items[0].category,'quote');
    assert.equal(items[0].body,'오더 패스에서 확인해 주세요.');
    assert.doesNotMatch(JSON.stringify(items),/unitPrice|supplierId|total|sourceDigest/);
  }
  for(const actor of ['supplier','operator','wrong-site','supplier-buyer','revoked-buyer'])assert.deepEqual(await inbox(actor),[]);
  const [offer]=(await api('buyer','/purchases')).offers;
  const order={offerId:offer.id,quantity:31,paymentMethod:'cash',channel:'farm',action:'create',requestKey:crypto.randomUUID(),expectedRevision:0};
  const created=await api('buyer','/purchases',order),id=created.item.id;
  assert.deepEqual(await api('buyer','/purchases',order),created);
  const change=(actor,action,revision,extra)=>api(actor,'/purchases',{action,id,expectedRevision:revision,requestKey:crypto.randomUUID(),...extra});
  await change('operator','confirm-cash',1,{reference:'test deposit'});
  await change('supplier','dispatch',2,{carrier:'farm'});
  await change('buyer','receive',3,{});
  const expected={
    buyer:['주문을 접수했어요','주문 결제가 확인됐어요','주문한 계란이 출발했어요','배송 완료를 확인했어요'],
    supplier:['새 주문이 들어왔어요','출고할 주문이 있어요','주문을 출고했어요','매장이 배송 완료를 확인했어요'],
    operator:['새 주문이 접수됐어요','주문 결제를 확인했어요','공급사가 주문을 출고했어요','매장이 배송 완료를 확인했어요']
  };
  for(const [actor,titles] of Object.entries(expected)){
    const items=await inbox(actor),notices=items.filter(row=>row.entityId===id).sort((a,b)=>a.id.localeCompare(b.id));
    assert.deepEqual(notices.map(n=>n.title),titles);
    assert.deepEqual(notices.map(n=>n.category),['order','order','delivery','delivery']);
    if(actor==='supplier')assert.equal(notices[1].priority,'urgent');
    assert.equal(items.filter(n=>n.category==='quote').length,actor==='buyer'?1:0,'the purchase quote calculation did not create another alert');
  }
  for(const actor of ['wrong-site','supplier-buyer','revoked-buyer'])assert.deepEqual(await inbox(actor),[]);
  // Already-sent notices are displayed from the stored transaction snapshot.
  const previousBody='내 견적에서 내용을 확인해 주세요.';
  f.db.prepare(`INSERT INTO order_notification(id,actor_id,revision,data_json,created_at)
    SELECT 'archived-quote',actor_id,revision,json_set(data_json,'$.body',?),created_at
    FROM order_notification WHERE id=? AND actor_id='buyer'`).run(previousBody,'quote:'+quote);
  const saved=await inbox('buyer');
  assert.equal(saved.find(item=>item.id==='archived-quote').body,previousBody);
  assert.equal(saved.find(item=>item.id==='quote:'+quote).body,'오더 패스에서 확인해 주세요.');
  f.db.prepare("UPDATE r3_membership SET active=0 WHERE actor_id='supplier'").run();
  assert.deepEqual(await inbox('supplier'),[]);
  f.db.prepare("UPDATE r3_business_site SET verification='REVOKED' WHERE org_id='store' AND site_id='site'").run();
  assert.equal((await inbox('buyer')).some(n=>n.category==='quote'),false);
});
