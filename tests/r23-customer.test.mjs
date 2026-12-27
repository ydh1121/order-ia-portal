import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mountCustomerOperations} from '../src/server/research-app/customer-operations.mjs';
import {mountMerchantEntry} from '../src/server/research-app/merchant-entrypoints.mjs';
import {researchRoute} from '../src/server/research-app/routes.mjs';
import {researchSceneSource} from '../src/server/research-app/scene-source-adapter.mjs';
import {getProductApplicationDocument} from '../src/server/product-ui/documents.mjs';

const {JSDOM}=createRequire(new URL('./build-tools/package.json',import.meta.url))('jsdom');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const find=(root,text)=>[...root.querySelectorAll('button')].find(button=>button.textContent.trim()===text);
function setup(t){
  const dom=new JSDOM('<div id="order-app-page"></div>',{runScripts:'outside-only',url:'https://qa.example.invalid/'});
  t.after(()=>dom.window.close());
  const win=dom.window,page=win.document.querySelector('div'),calls=[],routes=[],requests=[];
  win.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  win.HTMLDialogElement.prototype.close=function(){this.open=false;};
  const base={product:'특란 30구',revision:3,target:'예시 매장',shipmentOrigin:'출고처',quantity:30,total:180000,paid:0,unitPrice:6000,serviceDate:'2026-11-21',createdAt:'2026-11-19',paymentMethod:'cash'};
  const items=[{...base,id:'sample-cash',status:'AWAITING_CASH',actions:['cancel','documents']},{...base,id:'sample-paid',status:'PAID',paid:180000,actions:['documents']},
    {...base,id:'sample-shipping',status:'DISPATCHED',paid:180000,actions:['receive','documents']}];
  const adapter={
    fixture:{inspect:()=>({source:{kind:'dummy'}})},context:{actor:{id:'buyer',authenticated:true},persona:'buyer'},selectedPurchaseId:items[0].id,
    async request(path,body){
      calls.push({path,body});
      if(path.startsWith('/documents/'))return {purchaseId:path.slice(11),quote:{...base}};
      assert.equal(path,'/purchases');
      if(!body)return {items:structuredClone(items),capabilities:{}};
      const item=items.find(row=>row.id===body.id);
      assert.ok(item.actions.includes(body.action));assert.equal(item.revision,body.expectedRevision);
      item.status=body.action==='cancel'?'CANCELLED':'RECEIVED';item.actions=['documents'];item.revision++;
      return {item};
    },
    consultation:{async request(input){requests.push(input);return {id:'request',status:'OPEN'};}}
  };
  const navigate=next=>routes.push(next);
  async function view(screen,state,options={}){
    const release=mountCustomerOperations(page,{screen,state},{adapter,navigate,review:true,...options});
    await release.ready;t.after(release);return release;
  }
  return {page,win,items,calls,adapter,requests,view,navigate,routes};
}

test('each delivery review has its own page, the account menu keeps its original parent and summary',()=>{
  for(const state of ['calendar','change','paused','empty','cutoff','detail']){
    const route=researchRoute({screen:'delivery-schedule',state});
    assert.equal(route.kind,'page');assert.equal(route.panel,null);
  }
  const parent={screen:'onboarding',state:'member-4'};
  const panel=researchRoute({screen:'delivery-schedule',state:'calendar',parent});
  assert.equal(panel.kind,'account');assert.equal(panel.panel,'manage.delivery');assert.equal(panel.parent,parent);
});

test('a partial preview calculates the remaining balance without changing any account order',async t=>{
  const f=setup(t),original=structuredClone(f.items);
  await f.view('order-detail','partial');
  assert.equal(f.page.querySelector('.cu-hero strong').textContent,'90,000원');
  f.page.querySelector('.cu-request button').click();await flush();
  assert.equal(f.requests.length,1);assert.match(f.requests[0].memo,/sample-cash/);
  assert.deepEqual(f.items,original);assert.equal(f.calls.filter(c=>c.body).length,0);
  f.adapter.selectedPurchaseId='sample-shipping';
  await f.view('order-detail','payment',{inspect:false});
  assert.match(f.page.querySelector('.cu-hero').textContent,/배송 중/);
  f.adapter.selectedPurchaseId='another-account';
  await f.view('order-detail','payment',{inspect:false});
  assert.match(f.page.querySelector('h1').textContent,/찾을 수 없어요/);
});

test('calendar arrow selection, cutoff and schedule changes respect eligibility and confirmed requests',async t=>{
  const f=setup(t);f.adapter.selectedPurchaseId='sample-shipping';
  await f.view('delivery-schedule','calendar');
  const current=f.page.querySelector('.cu-days button[aria-pressed=true]');
  current.dispatchEvent(new f.win.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}));
  assert.notEqual(f.win.document.activeElement.textContent,current.textContent);
  await f.view('delivery-schedule','cutoff');
  assert.ok(!find(f.page,'납품일 변경 요청'));
  await f.view('delivery-schedule','change');
  const submit=f.page.querySelector('.cu-request button');assert.ok(submit.disabled);
  f.page.querySelector('.cu-picks button').click();assert.ok(!submit.disabled);
  submit.click();submit.click();await flush();
  assert.equal(f.requests.length,1);assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(f.requests[0].desiredDate));
  assert.equal(f.items[1].serviceDate,'2026-11-21');
});

test('reissue retains text on failure, no read on denial, no fabricated tax in a lab run',async t=>{
  const f=setup(t);await f.view('trade-documents','denied');assert.deepEqual(f.calls,[]);
  await f.view('trade-documents','tax',{review:false});assert.equal(f.page.querySelector('.cu-paper'),null);
  await f.view('trade-documents','reissue');
  const field=f.page.querySelector('textarea'),submit=f.page.querySelector('.cu-request button');
  assert.ok(submit.disabled);
  field.value='   ';field.dispatchEvent(new f.win.Event('input'));assert.ok(submit.disabled);
  field.value='수량 검토';field.dispatchEvent(new f.win.Event('input'));assert.ok(!submit.disabled);
  f.adapter.consultation.request=async()=>({status:'DRAFT'});
  submit.click();await flush();assert.equal(field.value,'수량 검토');
  assert.ok(!submit.disabled);assert.equal(f.page.querySelector('[role=alert]').hidden,false);
});

test('unavailable consultation requires a new time and valid contact before submit',async t=>{
  const f=setup(t);await f.view('consultation','unavailable');
  find(f.page,'다른 날짜 보기').click();
  const submit=f.page.querySelector('.cu-request button'),phone=f.page.querySelector('input[type=tel]');
  assert.ok(submit.disabled);f.page.querySelector('.cu-slots button').click();assert.ok(!submit.disabled);
  phone.value='010';phone.dispatchEvent(new f.win.Event('input'));assert.ok(submit.disabled);
  assert.equal(f.requests.length,0);
  phone.value='01000000001';phone.dispatchEvent(new f.win.Event('input'));submit.click();await flush();
  assert.equal(f.requests.length,1);assert.equal(f.requests[0].desiredTime,'오전 10시');
  assert.match(f.page.querySelector('h1').textContent,/요청했어요/);
});

test('optional contact uses the shared syntax result after email mounting and restores focus after a request',async t=>{
  const f=setup(t);await f.view('consultation','filled');
  const mail=f.page.querySelector('[name=consult-email]'),submit=f.page.querySelector('.cu-request button');
  mail.type='text';
  f.win.OrderEmail={parse:value=>({valid:value==='store@example.invalid'})};
  for(const value of ['@example.invalid','store@.invalid']){
    mail.value=value;mail.dispatchEvent(new f.win.Event('input'));
    mail.setAttribute('aria-invalid','false');mail.dispatchEvent(new f.win.Event('research-field-state'));
    assert.equal(mail.getAttribute('aria-invalid'),'true');assert.ok(submit.disabled);
  }
  assert.equal(f.requests.length,0);
  for(const value of ['store@example.invalid','']){
    mail.value=value;mail.dispatchEvent(new f.win.Event('input'));
    assert.equal(mail.getAttribute('aria-invalid'),'false');assert.ok(!submit.disabled);
  }
  submit.click();await flush();assert.equal(f.requests.length,1);
  assert.equal(f.win.document.activeElement,f.page.querySelector('h1'));
});

test('recurring pause and resume produce scoped support requests and no automatic order writes',async t=>{
  const f=setup(t);await f.view('customer-orders','recurring');
  find(f.page,'일시 중단 신청').click();f.page.querySelector('.cu-picks button').click();
  find(f.page,'중단 요청하기').click();await flush();
  find(f.page,'정기발주 관리').click();find(f.page,'재개 요청하기').click();await flush();
  assert.deepEqual(f.requests.map(input=>input.subject),['정기발주 일시 중단 요청','정기발주 재개 요청']);
  assert.equal(f.requests[0].desiredDate,f.requests[1].desiredDate);
  assert.ok(!f.calls.some(call=>call.body));
  await f.view('customer-orders','recurring',{inspect:false});assert.ok(!find(f.page,'재개 요청하기'));
});

test('canonical purchase owner backs searchable rows, documents and confirmed permission-checked changes',async t=>{
  const f=setup(t),source=await getProductApplicationDocument('store-purchase','select');
  const {page,win,adapter,navigate}=f;
  page.innerHTML=source.body;
  win.eval(researchSceneSource('product',source.mount));
  const owner=win.ORDER_DESIGN_MODULES.find(item=>item.id==='store-purchase');
  const customerView=mountMerchantEntry(page,{screen:'customer-orders',state:'list'},{adapter,navigate,review:true});
  const release=owner.mount(page,'select',{screen:'store-purchase',adapter,customerView});
  await flush();
  assert.equal(page.querySelectorAll('.cu-order').length,3);assert.equal(f.calls.length,1);
  find(page,'진행 중').click();assert.equal(page.querySelectorAll('.cu-order').length,2);
  page.querySelector('.cu-order-open').click();
  assert.equal(adapter.selectedPurchaseId,'sample-paid');assert.equal(f.routes[0].screen,'order-detail');
  find(page,'거래 문서').click();await flush();
  assert.equal(page.querySelector('[data-document-id]').textContent,'sample-paid');
  find(page,'주문 관리').click();assert.equal(page.querySelector('[data-order-action=cancel]').hidden,true);
  find(page,'전체').click();find(page,'주문 관리').click();
  page.querySelector('[data-order-action=cancel]').click();assert.ok(page.querySelector('dialog[open]'));
  assert.equal(f.calls.filter(c=>c.body).length,0);
  page.querySelector('dialog[open] button.primary').click();await flush();
  assert.equal(f.items[0].status,'CANCELLED');assert.equal(page.querySelectorAll('.cu-order[data-state=CANCELLED]').length,1);
  release();customerView();
});
