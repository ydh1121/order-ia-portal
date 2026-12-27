import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {adminSections,createAdminWorkspace} from '../src/server/research-app/admin-workspace.mjs';
import {listResearchRows,researchScene} from '../src/server/research-app/page.mjs';

const {JSDOM}=createRequire(new URL('./build-tools/package.json',import.meta.url))('jsdom');
const links=adminSections.flatMap(([,rows])=>rows);
function setup(fixture=true,prepare){
  const dom=new JSDOM('<main id="order-app-page"></main>',{pretendToBeVisual:true}),doc=dom.window.document;
  const page=doc.querySelector('main'),mount=createAdminWorkspace(),adapter=fixture?{fixture:{},context:{actor:{authenticated:true},persona:'operator'}}:{};
  const requests=[];
  let release,route;
  const navigate=async next=>{
    const scene=await researchScene(next.screen,next.state);
    assert.ok(scene,next.screen+'/'+next.state);
    release?.();
    page.innerHTML=scene.html;prepare?.(page,next);
    route=next;release=mount(page,next,{adapter,navigate:request=>{requests.push(request);},notify:()=>{}});
  };
  const click=async selector=>{
    const b=page.querySelector(selector);assert.ok(b,route.screen+' '+route.state+' '+selector);
    b.click();
    if(requests.length)await navigate(requests.shift());
  };
  return {page,requests,navigate,click,route:()=>route,close(){release?.();dom.window.close();}};
}

test('every admin family and cross-link resolves to a current research catalog target',async()=>{
  const rows=await listResearchRows(),ids=new Set(rows.map(r=>r.id));
  const catalog=new Set(rows.filter(r=>r.screen.startsWith('admin-')||['receipt','member-email-templates','price-workspace'].includes(r.screen)).map(r=>r.screen));
  assert.deepEqual(new Set(links.map(([id])=>id)),catalog);
  const h=setup();
  try{
    for(const [screen,state] of links){
      assert.ok(ids.has(screen+'/'+state+'/email'),screen+'/'+state);
      if(['admin-evidence','price-workspace'].includes(screen))continue; // Each has its own authenticated workspace.
      await h.navigate({screen,state});
      assert.equal(h.page.dataset.adminWorkspace,screen);
      for(const b of h.page.querySelectorAll('[data-op-route],[data-qa-go],[data-qa-action=admin-route]')){
        const id=b.dataset.opRoute||b.dataset.qaGo||b.dataset.target;
        if(!catalog.has(id))continue;
        const expected=b.dataset.opNext||b.dataset.qaState||links.find(([target])=>target===id)[1];
        assert.ok(ids.has(id+'/'+expected+'/email'),screen+' -> '+id+'/'+expected);
      }
    }
    assert.equal(h.page.ownerDocument.head.querySelectorAll('style').length,1);
  }finally{h.close();}
});

test('changing a second entity preserves the first, restores filters and renders edits as text',async()=>{
  const h=setup(),get=s=>h.page.querySelector(s);
  try{
    await h.navigate({screen:'admin-buyers',state:'list'});
    const first=get('tbody tr').textContent;
    const search=get('input[type=search]');search.value='두 번째';search.dispatchEvent(new h.page.ownerDocument.defaultView.Event('input'));
    assert.equal(h.page.querySelectorAll('tbody tr:not([hidden])').length,1);
    await h.click('tr:not([hidden]) [data-action=detail]');
    assert.match(get('.ops-facts').textContent,/두 번째 사업체/);
    await h.click('[data-action=edit]');
    assert.equal(get('[name=name]').value,'두 번째 사업체');
    get('[name=name]').value='<b>새 이름</b>';
    await h.click('[data-action=submit-entity]');
    assert.equal(get('tbody tr').textContent,first);
    assert.equal(get('tbody tr:nth-child(2) td').textContent,'<b>새 이름</b>');
    assert.equal(get('tbody tr:nth-child(2) td b'),null);
    await h.click('.aw-bar button:last-child');
    assert.equal(get('tbody tr:nth-child(2) td').textContent,'<b>새 이름</b>');
  }finally{h.close();}
});

test('review work is scoped to a fixture and the originating case',async()=>{
  const h=setup(),get=s=>h.page.querySelector(s);
  try{
    await h.navigate({screen:'admin-support',state:'list'});
    await h.click('tbody tr:nth-child(2) button');
    assert.match(get('.ops-facts').textContent,/CS-1117-013/);
    get('textarea').value='두 번째 문의 검토';
    await h.click('[data-action=save-draft]');
    await h.click('.aw-bar button:last-child');
    await h.click('tbody tr button');
    assert.notEqual(get('textarea').value,'두 번째 문의 검토');
    await h.click('.aw-bar button:last-child');
    await h.click('tbody tr:nth-child(2) button');
    assert.equal(get('textarea').value,'두 번째 문의 검토');
    await h.click('[data-action=submit-reply]');
    assert.equal(h.route().state,'closed');
  }finally{h.close();}
  const real=setup(false);
  try{
    await real.navigate({screen:'admin-orders',state:'detail'});
    await real.click('[data-action=pause-order]');
    assert.equal(real.route().state,'detail');
    assert.equal(real.page.querySelector('.aw-message'),null);
  }finally{real.close();}
});

test('audit search combines category, text and start date and can be cleared',async()=>{
  const h=setup(),get=s=>h.page.querySelector(s);
  try{
    await h.navigate({screen:'admin-audit',state:'list'});
    await h.click('.ops-tabs button:nth-child(3)');
    const rows=()=>h.page.querySelectorAll('tbody tr:not([hidden])');
    assert.equal(rows().length,1);assert.match(rows()[0].textContent,/서류 확인/);
    const date=get('[name=from]');
    date.value='2026-11-18';date.dispatchEvent(new h.page.ownerDocument.defaultView.Event('change'));
    assert.equal(rows().length,0);assert.equal(get('.ops-filter-empty').hidden,false);
    date.value='';date.dispatchEvent(new h.page.ownerDocument.defaultView.Event('change'));
    await h.click('.ops-tabs button:first-child');
    assert.equal(rows().length,4);
  }finally{h.close();}
});

test('a receipt opened outside an operator session has no administrator controls',async()=>{
  const h=setup(false);
  try{
    await h.navigate({screen:'receipt',state:'before'});
    assert.equal(h.page.querySelector('.aw-bar'),null);
    assert.equal(h.page.hasAttribute('data-admin-workspace'),false);
  }finally{h.close();}
});

test('a payment review needs an identified matching deposit with no outstanding amount',async()=>{
  let sample;
  const h=setup(true,page=>{
    if(!sample)return;
    const cells=page.querySelector('tbody tr').cells;
    cells[2].textContent=sample[0];cells[3].textContent=sample[1];
    const fact=label=>[...page.querySelectorAll('.ops-facts dt')].find(dt=>dt.textContent===label).nextElementSibling;
    fact('미확인 금액').textContent=sample[2];
    if(sample[3])fact('원 주문').textContent=sample[3];
  });
  const screen='admin-payments',check='input[name=payment-check]',confirm='[data-action=confirm-payment]';
  const status=()=>h.page.querySelector('tbody .ops-badge').textContent;
  try{
    await h.navigate({screen,state:'list'});
    await h.click(confirm);
    assert.match(h.page.querySelector('.aw-message').textContent,/검토 항목/);
    for(sample of [null,['0원','0원','0원'],['—','—','0원'],['6,00원','600원','0원'],['-600원','600원','0원'],
      ['1,200원','600원','600원'],['600원','600원','—'],['600원','600원','10원'],['600원','600원','0원','other']]){
      await h.navigate({screen,state:'list'});
      await h.click(check);await h.click(confirm);
      assert.equal(status(),'확인 대기');assert.match(h.page.querySelector('.aw-message').textContent,/보류/);
      assert.equal(h.page.querySelector('.aw-history'),null);
    }
    sample=['1,200원','1200','0원'];
    await h.navigate({screen,state:'list'});await h.click(check);
    h.page.querySelector('tbody tr').cells[3].textContent='—';
    await h.click(confirm);assert.equal(status(),'확인 대기');
    await h.navigate({screen,state:'list'});await h.click(check);await h.click(confirm);
    assert.equal(status(),'대조 완료');assert.ok(h.page.querySelector(confirm).disabled);
    await h.navigate({screen,state:'list'});
    assert.ok(h.page.querySelector(confirm).disabled);assert.equal(status(),'대조 완료');assert.match(h.page.querySelector('.aw-history summary').textContent,/1건/);
    sample=null;await h.navigate({screen,state:'partial'});await h.click(check);await h.click(confirm);
    assert.equal(status(),'일부 입금');assert.equal(h.page.querySelector('.aw-history'),null);
    await h.navigate({screen,state:'list'});assert.equal(status(),'확인 대기');
    await h.click(check);await h.click(confirm);assert.ok(h.page.querySelector('.aw-message[data-error]'));
    await h.click('[data-action=hold-payment]');assert.equal(status(),'확인 보류');
    assert.equal(h.page.querySelector('.aw-message[data-error]'),null);
    await h.navigate({screen,state:'refund'});await h.click(check);await h.click(confirm);assert.equal(status(),'환불 검토 요청');
    await h.navigate({screen,state:'duplicate'});assert.ok(h.page.querySelector(confirm).disabled);
    await h.navigate({screen,state:'denied'});assert.equal(h.page.querySelector(confirm),null);
  }finally{h.close();}
});
