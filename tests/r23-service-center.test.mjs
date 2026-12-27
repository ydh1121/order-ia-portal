import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {installQaFixtureAdapter} from '../src/server/r3-ui/qa-fixture-adapter.mjs';
import {installProductAdapter} from '../src/server/product-app-adapter.mjs';
import {isServiceCenter,mountServiceCenter} from '../src/server/research-app/service-center.mjs';

const {JSDOM}=createRequire(new URL('./build-tools/package.json',import.meta.url))('jsdom');
const tick=()=>new Promise(r=>setImmediate(r));
async function waitFor(check){
  for(let i=0;i<80;i++){if(check())return;await tick();}
  assert.ok(check(),'the asynchronous view should settle');
}
async function setup(){
  const dom=new JSDOM('<main id="order-app-page"></main>',{runScripts:'outside-only',url:'https://example.test/ia',pretendToBeVisual:true});
  const win=dom.window,page=win.document.querySelector('main');
  win.eval('('+installQaFixtureAdapter.toString()+')({screen:"help-center",state:"home"},('+installProductAdapter.toString()+'))');
  const adapter=win.ORDER_APP_ADAPTER;await adapter.ready;
  const selected=[],one=s=>page.querySelector(s);
  let release,backs=0;
  const navigate=async request=>{selected.push(request);return true;};
  const mount=(screen,state,review=false)=>{
    release?.();release=mountServiceCenter(page,{screen,state},{adapter,navigate,review,back:{click(){backs++;}}});
  };
  const fill=(name,value)=>{
    const n=one('[name="'+name+'"]');n.value=value;n.dispatchEvent(new win.Event('input',{bubbles:true}));
  };
  return {page,adapter,mount,one,selected,fill,backs:()=>backs,close(){release?.();adapter.fixture.dispose();dom.window.close();}};
}
test('the isolated customer center submits once through consultation and reads only its own ticket',async()=>{
  const h=await setup(),{page,adapter,mount,one,fill,selected}=h;
  try{
    mount('help-center','contact');
    const submit=one('button[type=submit]');
    assert.equal(submit.disabled,true);fill('contact-title','   ');fill('contact-body','견적 문의');
    assert.equal(submit.disabled,true);
    fill('contact-title','납품일 확인');fill('contact-body','<img src=x>일정 확인 부탁드립니다.');
    one('[data-mf-choice="납품"]').click();submit.click();submit.click();
    await waitFor(()=>selected.length);
    assert.deepEqual(selected,[{screen:'help-center',state:'submitted'}]);
    const session=adapter.fixture.inspect(),cases=session.data.cases.filter(c=>c.kind==='consult');
    assert.equal(cases.length,1);assert.equal(cases[0].state,'OPEN');
    assert.equal(cases[0].context.subject,'[납품] 납품일 확인');
    assert.equal(session.calls.filter(c=>c.domain==='role'&&c.method==='POST').length,2);
    assert.equal(session.calls.some(c=>c.path==='/evidence'),false);
    mount('help-center','history');await waitFor(()=>one('[data-mf-go="help-center/detail"]'));
    assert.match(page.textContent,/납품일 확인/);
    one('[data-mf-go="help-center/detail"]').click();
    mount('help-center','detail');await waitFor(()=>one('.sc-note'));
    assert.match(page.textContent,/<img src=x>일정/);assert.equal(one('img'),null);
    adapter.fixture.configure({persona:'supplier'});
    mount('help-center','detail');await waitFor(()=>one('h1'));
    assert.doesNotMatch(page.textContent,/납품일 확인|일정 확인/);
  }finally{h.close();}
});
test('a failed support request preserves the form and does not display confirmation',async()=>{
  const h=await setup(),{adapter,mount,one,fill,selected}=h;
  try{
    mount('help-center','contact');
    adapter.fixture.configure({requests:{'role POST ':{scenario:'error'}}});
    fill('contact-title','수량 확인');fill('contact-body','납품 수량을 확인하고 싶어요.');
    one('button[type=submit]').click();await waitFor(()=>!one('[role=alert]').hidden);
    assert.equal(selected.length,0);assert.equal(one('[name=contact-body]').value,'납품 수량을 확인하고 싶어요.');
    adapter.fixture.configure({requests:{}});one('button[type=submit]').click();
    await waitFor(()=>selected.length===1);
    assert.equal(selected[0].state,'submitted');
  }finally{h.close();}
});
test('an issue can name only a visible dispatched or received order and never changes its status',async()=>{
  const h=await setup(),{adapter,mount,one,fill,selected}=h;
  try{
    const before=adapter.fixture.inspect().data.purchases;
    mount('help-center','issue');await waitFor(()=>one('select'));
    const select=one('select'),shipped=before.filter(r=>['DISPATCHED','RECEIVED'].includes(r.status));
    assert.equal(select.options.length,shipped.length+1);
    select.selectedIndex=1;select.dispatchEvent(new select.ownerDocument.defaultView.Event('change'));
    fill('contact-title','납품 중 파손');fill('contact-body','파손 수량 확인을 요청합니다.');
    one('button[type=submit]').click();await waitFor(()=>selected.length===1);
    const data=adapter.fixture.inspect().data;
    assert.deepEqual(data.purchases,before);
    assert.ok(data.cases.find(item=>item.kind==='consult').context.memo.includes(shipped[0].id));
  }finally{h.close();}
});
test('empty store, failed store and approved application have distinct safe exits',async()=>{
  const h=await setup(),{page,mount,one,selected}=h;
  try{
    assert.equal(isServiceCenter({screen:'store-home',state:'normal'}),false);
    assert.equal(isServiceCenter({screen:'store-home',state:'loading'}),false);
    mount('store-home','empty');one('[data-mf-go="store-settings/add"]').click();
    assert.deepEqual(selected.pop(),{screen:'store-settings',state:'add'});
    mount('store-home','error');one('button.secondary').click();
    assert.equal(h.backs(),1);one('button.primary').click();
    assert.deepEqual(selected.pop(),{screen:'store-home',state:'normal'});
    mount('application-status','approved',true);
    assert.equal(page.querySelectorAll('.sc-steps li.done').length,4);
    assert.doesNotMatch(one('.sc-steps').textContent,/대기|확인 중/);
    mount('application-status','approved',false);await waitFor(()=>one('h1'));
    assert.match(one('h1').textContent,/신청이 없어요/);
    assert.doesNotMatch(page.textContent,/OR-261117/);
    mount('store-home','review',true);await waitFor(()=>one('[data-mf-go="delivery-schedule/calendar"]'));
    one('[data-mf-go="customer-orders/list"]').click();assert.deepEqual(selected.pop(),{screen:'customer-orders',state:'list'});
  }finally{h.close();}
});
