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
      if(screen!=='admin-access')assert.equal(h.page.querySelectorAll('.aw-bar').length,1);
      assert.equal(h.page.querySelectorAll('.ops-side-brand .brand,.qa-admin-brand .brand').length,0);
      for(const b of h.page.querySelectorAll('[data-op-route],[data-qa-go],[data-qa-action=admin-route]')){
        const id=b.dataset.opRoute||b.dataset.qaGo||b.dataset.target;
        if(id==='partner-settlements'&&screen==='admin-analytics'&&state==='campaign-sales'){
          assert.equal(b.disabled,true);
          assert.ok(b.title);
          assert.equal(h.page.querySelector('[data-qa-go="admin-settlements"]').disabled,false);
        }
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

test('catalog regions belong to the authored spec and supplier, not the open panel or an edited name',async()=>{
  const h=setup(),get=s=>h.page.querySelector(s);
  const region=()=>[...h.page.querySelectorAll('.ops-facts dt')].find(dt=>dt.textContent==='선택 가능한 지역').nextElementSibling.textContent;
  try{
    await h.navigate({screen:'admin-catalog',state:'list'});
    assert.equal(get('.ops-panel-heading h2').textContent,'상품 규격 목록');
    for(const [i,name,status] of [[1,'2번 특란 30구','승인'],[3,'1번 왕란 20구','판매 중지'],[2,'2번 대란 30구','검토 중']]){
      await h.click('tbody tr:nth-child('+i+') [data-action=detail]');
      assert.equal(get('.ops-panel:last-child h2').textContent,name);
      assert.equal(get('.ops-panel:last-child .ops-panel-heading .ops-badge').textContent,status);
      assert.equal(region(),i===1?'서울 마포구, 송파구':'미확인');
      await h.click('[data-action=edit]');
      assert.equal(get('[name=name]').value,name);
      assert.equal(get('[name=entityStatus]').value,status);
      assert.equal(get('[name=entityStatus]').getAttribute('aria-label'),'변경할 상태');
      assert.equal(get('.ops-panel:last-child .ops-panel-heading .ops-badge').textContent,'현재 '+status);
    }
    // The second row shares the supplier. A rename must not give it the first row's region.
    get('[name=name]').value='2번 특란 30구';
    await h.click('[data-action=submit-entity]');
    assert.equal(region(),'미확인');
    await h.click('tbody tr [data-action=detail]');
    assert.equal(region(),'서울 마포구, 송파구');
    await h.navigate({screen:'admin-catalog',state:'empty'});
    assert.equal(get('tbody tr,.ops-facts,[data-action=edit],.ops-panel-heading .ops-badge'),null);
  }finally{h.close();}
});

test('an approved-only catalog keeps its title and a different supplier cannot inherit the authored region',async()=>{
  const h=setup(true,page=>{
    for(const badge of page.querySelectorAll('tbody .ops-badge'))badge.textContent='승인';
    page.querySelector('tbody tr').cells[1].textContent='다른 공급처';
  });
  try{
    await h.navigate({screen:'admin-catalog',state:'detail'});
    assert.equal(h.page.querySelector('.ops-panel-heading h2').textContent,'승인된 규격');
    assert.match(h.page.querySelector('.ops-facts').textContent,/공급처다른 공급처.*선택 가능한 지역미확인/);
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

test('retry follows the visible failed transaction, never the first issued document',async()=>{
  const screen='admin-documents',h=setup(),get=s=>h.page.querySelector(s);
  const issue='[data-action=issue-document]',tab=i=>h.click('.ops-tabs button:nth-child('+i+')');
  const rows=()=>[...h.page.querySelectorAll('tbody tr')].map(tr=>[...tr.cells].map(c=>c.textContent));
  try{
    await h.navigate({screen,state:'list'});
    await h.navigate({screen,state:'failed'});
    const before=rows();
    await tab(4);
    assert.match(get('.ops-facts').textContent,/계산서.*11월 거래/);
    assert.equal(get('tbody tr:not([hidden]) .ops-badge').textContent,'발급 실패');
    await tab(2);
    assert.ok(get(issue).closest('.ops-panel').hidden);assert.ok(get(issue).disabled);
    await tab(4);await h.click('tbody tr:not([hidden]) button');
    assert.equal(get(issue).textContent,'다시 요청');
    await h.click(issue);
    assert.equal(h.route().state,'list');
    before[2][4]='발급 요청';
    assert.deepEqual(rows(),before);assert.match(get('.aw-history').textContent,/계산서 · 11월 거래/);
    for(const index of [3,2,1]){
      await h.click('tbody tr:nth-child('+index+') button');
      assert.ok(get(issue).disabled);await h.click(issue);
      await h.click('.aw-bar button:last-child');
      assert.deepEqual(rows(),before);assert.match(get('.aw-history summary').textContent,/1건/);
    }
  }finally{h.close();}
});

test('same-store invoices stay distinct and a changed reference invalidates a pending retry',async()=>{
  const h=setup(true,page=>{
    const original=page.querySelector('tbody tr:last-child'),other=original.cloneNode(true);
    other.cells[2].textContent='10월 거래';other.cells[4].firstElementChild.textContent='발급 완료';original.before(other);
  });
  try{
    await h.navigate({screen:'admin-documents',state:'failed'});
    assert.match(h.page.querySelector('.ops-facts').textContent,/11월 거래/);
    h.page.querySelector('tbody tr:last-child').cells[2].textContent='12월 거래';
    await h.click('[data-action=issue-document]');
    assert.equal(h.route().state,'failed');assert.match(h.page.querySelector('.aw-message').textContent,/다시 선택/);
    assert.deepEqual([...h.page.querySelectorAll('tbody .ops-badge')].map(n=>n.textContent),['발급 완료','발급 완료','발급 완료','발급 실패']);
  }finally{h.close();}
});

test('revoked operator and reinvitation keep the exact role and scope, separate from a new invitation',async()=>{
  const h=setup(),get=s=>h.page.querySelector(s),screen='admin-team';
  try{
    await h.navigate({screen,state:'revoked'});
    assert.equal(get('.ops-panel:last-child h2').textContent,'이심사');
    assert.match(get('[data-aw-selected]').textContent,/이심사.*권한 회수/);
    await h.click('.ops-panel [data-action=invite]');
    assert.equal(get('[name=role]').value,'심사 담당');assert.equal(get('[name=scope]').value,'배정된 공급처');
    assert.ok(get('[name=role]').disabled&&get('[name=scope]').disabled);
    get('[name=scope]').selectedIndex=0;
    await h.click('[data-action=submit-invite]');assert.equal(h.route().state,'invite');
    await h.click('[data-action=list]');await h.click('.ops-heading [data-action=invite]');
    assert.ok(!get('[name=role]').disabled&&!get('[name=scope]').disabled);
  }finally{h.close();}
});

test('completed contracts stay closed, edited orders identify the existing customer, amount and unit',async()=>{
  const h=setup(),get=s=>h.page.querySelector(s);
  try{
    await h.navigate({screen:'admin-contracts',state:'signed'});
    assert.ok(get('[data-action=request-signature]').disabled);
    await h.navigate({screen:'admin-contracts',state:'changed'});
    assert.ok(!get('[data-action=request-signature]').disabled);
    await h.navigate({screen:'admin-orders',state:'list'});
    await h.click('tbody tr:nth-child(2) button');await h.click('[data-action=edit]');
    assert.match(get('form').textContent,/두 번째 매장.*OR-1117-0041.*기존 200판/);
    assert.match(get('[name=quantity]').closest('label').textContent,/수량\(판\)/);
  }finally{h.close();}
});

test('a masked offer stays a review request in the list, history and reopened detail',async()=>{
  const h=setup(),get=s=>h.page.querySelector(s),request='[data-action=submit-price-review]';
  try{
    await h.navigate({screen:'admin-offers',state:'detail'});
    assert.equal(get(request).textContent,'승인 검토 요청');
    await h.click(request);
    assert.match(get('.aw-history').textContent,/O-1117-03 · 승인 검토 요청 · 납품가 미확인/);
    assert.equal(get('tbody tr:first-child .ops-badge').textContent,'승인 검토 요청');
    assert.equal(get('tbody tr:last-child .ops-badge').textContent,'조건 보완');
    await h.click('tbody tr:first-child button');
    assert.equal(get(request).textContent,'승인 검토 요청 기록됨');
    assert.ok(get(request).disabled);
    await h.click('[data-action=needs-info]');
    get('[name=correction]').value='납품가 확인';await h.click(request);
    assert.equal(get('tbody tr:first-child .ops-badge').textContent,'보완 요청');
  }finally{h.close();}
});

test('a hidden price is never presented as checked, and evidence follow-up stays available',async()=>{
  const h=setup(),get=s=>h.page.querySelector(s);
  try{
    await h.navigate({screen:'admin-price-approval',state:'detail'});
    assert.match(get('.aw-message').textContent,/납품가를 확인할 수 없어요/);
    assert.equal(get('.ops-price-hero strong[data-aw-unconfirmed]').textContent,'미확인');
    assert.equal(get('[data-action=approve-price]').textContent,'승인 검토 요청');
    await h.click('[name=sameTerms]');await h.click('[name=contract]');await h.click('[data-action=approve-price]');
    assert.match(get('.aw-history').textContent,/O-1117-03 · 승인 검토 요청 · 납품가 미확인/);
    assert.equal(get('tbody tr:first-child .ops-badge').textContent,'승인 검토 요청');
    assert.equal(get('tbody tr:last-child .ops-badge').textContent,'조건 보완');
    assert.equal(get('tbody tr:first-child').cells[3].textContent,'미확인');
    await h.click('tbody tr:first-child button');
    assert.ok(get('[data-action=approve-price]').disabled);
    await h.navigate({screen:'admin-negotiations',state:'list'});
    await h.click('tbody tr:first-child [data-action=detail]');
    await h.click('.ops-decision-options button');await h.click('[data-action=save-negotiation]');
    assert.equal(h.route().state,'detail');assert.match(get('.aw-message').textContent,/조정을 저장할 수 없어요/);
    await h.click('.ops-decision-options button:last-child');await h.click('[data-action=save-negotiation]');
    assert.match(get('.aw-history').textContent,/N-1117-04 · 증빙 보완/);
  }finally{h.close();}
});

test('standalone negotiation previews require a request before accepting a decision',async()=>{
  const h=setup(),screen='admin-negotiations',get=s=>h.page.querySelector(s);
  try{
    for(const state of ['detail','approved','alternative','unchanged','more']){
      await h.navigate({screen,state});
      assert.equal(get('[data-action=save-negotiation]'),null);
      assert.ok(get('[name=memo]').disabled);
      assert.match(get('.aw-message').textContent,/접수 건을 선택/);
      await h.click('.ops-actions [data-action=list]');
      assert.equal(h.route().state,'list');assert.equal(get('.aw-history'),null);
      assert.equal(get('tbody tr:first-child .ops-badge').textContent,'검토 대기');
    }
    await h.click('tbody tr:last-child [data-action=detail]');
    const id=get('.ops-facts dd');
    assert.equal(id.textContent,'N-1116-02');
    assert.doesNotMatch(get('.ops-facts').textContent,/200판|서울 마포구/);
    assert.match(get('.ops-document-row').textContent,/첨부 내역 미확인/);
    await h.click('.ops-decision-options button:last-child');
    id.textContent='N-1117-04';await h.click('[data-action=save-negotiation]');
    assert.equal(h.route().state,'detail');assert.match(get('.aw-message[data-error]').textContent,/접수번호/);
    id.textContent='N-1116-02';await h.click('[data-action=save-negotiation]');
    assert.match(get('.aw-history').textContent,/N-1116-02 · 증빙 보완/);
    assert.equal(get('tbody tr:first-child .ops-badge').textContent,'검토 대기');
    await h.click('tbody tr:first-child [data-action=detail]');
    assert.equal(get('.ops-facts dd').textContent,'N-1117-04');
    assert.match(get('.ops-document-row').textContent,/거래명세서/);
  }finally{h.close();}
});

test('a quote drawer follows its selected row and acknowledging an expired quote preserves expiry',async()=>{
  const h=setup(true,page=>{page.querySelector('.qa-amount-cell').textContent='1,234원';});
  const get=s=>h.page.querySelector(s),ack='[data-qa-action=mark-quote]';
  try{
    await h.navigate({screen:'admin-quotes',state:'list'});
    for(const index of [2,5,1]){
      const row='.qa-quote-table tbody tr:nth-child('+index+')';
      const expected=[...get(row).cells].map(td=>td.textContent.trim());
      await h.click(row+' button');
      assert.equal(get('.qa-detail-drawer .qa-status-tag').textContent,expected[4]);
      assert.equal(get('.qa-drawer-total').textContent,expected[3]);
      assert.ok(get('.qa-detail-drawer').textContent.includes(expected[0]));
      assert.ok(!get(ack).disabled);
      await h.click(ack);
      const after=index===5?'견적 만료':'확인 완료';
      assert.equal(get(row+' .qa-status-tag').textContent,after);
      const history=get('.aw-history').textContent;
      assert.ok(history.includes(expected[0]+' · 확인 완료'));
      await h.click(row+' button');
      assert.equal(get('.qa-detail-drawer .qa-status-tag').textContent,after);
      assert.ok(get(ack).disabled);
      await h.click(ack);
      assert.equal(h.route().state,'detail');
      await h.navigate({screen:'admin-quotes',state:'list'});
      assert.equal(get('.aw-history').textContent,history);
    }
  }finally{h.close();}
});

test('quote exports use only the displayed amount, preserving both visible and masked values',async()=>{
  const h=setup(true,page=>{page.querySelector('.qa-amount-cell').textContent='1,234원';});
  try{
    await h.navigate({screen:'admin-quotes',state:'list'});
    const win=h.page.ownerDocument.defaultView;
    let blob;
    win.URL.createObjectURL=value=>{blob=value;return 'blob:preview';};
    win.HTMLAnchorElement.prototype.click=()=>{};
    await h.click('[data-qa-action=export-quotes]');
    const html=await new Promise((resolve,reject)=>{
      const reader=new win.FileReader();
      reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsText(blob);
    });
    const visible=[...h.page.querySelectorAll('.qa-amount-cell')].map(td=>td.textContent);
    assert.equal(visible[0],'1,234원');assert.ok(visible.slice(1).every(v=>v==='미확인'));
    const output=new win.DOMParser().parseFromString(html,'text/html');
    const index=h.page.querySelector('.qa-amount-cell').cellIndex;
    assert.deepEqual([...output.querySelectorAll('tr')].slice(1).map(r=>r.cells[index].textContent),visible);
  }finally{h.close();}
});

test('settlement disputes retain their visible period and trader, including direct examples',async()=>{
  const screen='admin-settlements',submit='[data-action=submit-dispute]',open='[data-action=dispute]';
  const h=setup(),get=s=>h.page.querySelector(s);
  try{
    await h.navigate({screen,state:'dispute'});
    await h.click(submit);
    assert.match(get('.aw-history').textContent,/2026\.11\.01–11\.15 · 해온농장 · 이의 접수/);
    // In this isolated mount no period filter is applied. An ambiguous list needs a row first.
    await h.click(open);
    assert.equal(h.route().state,'summary');
    assert.match(get('.aw-message').textContent,/거래처/);
    get('tbody tr:last-child').hidden=true;
    await h.click(open);
    assert.equal(h.route().state,'dispute');
    const partner=[...h.page.querySelectorAll('dt')].find(el=>el.textContent==='거래처').nextElementSibling;
    partner.textContent='다른 거래처';await h.click(submit);
    assert.equal(h.route().state,'dispute');
    assert.match(get('.aw-message').textContent,/거래처/);
    partner.textContent='해온농장';await h.click(submit);
    assert.equal(h.page.querySelectorAll('.aw-history p').length,2);
    assert.match(get('.aw-history p').textContent,/11\.01–11\.15 · 해온농장 · 이의 접수/);
  }finally{h.close();}
});

test('settlement review preserves a hold and never reopens a completed period',async()=>{
  const h=setup(),get=s=>h.page.querySelector(s),screen='admin-settlements',review='[data-action=confirm-ledger]';
  try{
    await h.navigate({screen,state:'summary'});
    await h.navigate({screen,state:'held'});
    assert.equal(get('.ops-metric strong').textContent,'12,000구');
    assert.equal(get('.ops-metric [data-aw-unconfirmed]').textContent,'미확인');
    assert.equal(get('.ops-facts [data-aw-unconfirmed]').textContent,'구당 미확인');
    await h.click(review);
    assert.equal(get('tbody tr .ops-badge').textContent,'확인 보류');
    assert.match(get('.aw-history').textContent,/11.01–11.15 · 정산 검토 요청/);
    assert.ok(get(review).disabled);
    const period=get('[name=period]');
    period.selectedIndex=1;period.dispatchEvent(new period.ownerDocument.defaultView.Event('change'));
    assert.ok(get(review).closest('[hidden]'));
    await h.click('tbody tr:last-child button');
    assert.equal(get('[name=period]').selectedIndex,1);
    assert.ok(get(review).disabled);
    assert.match(get('.ops-facts').textContent,/18,000구/);
    assert.doesNotMatch(get('.ops-facts').textContent,/C-2611-04/);
    await h.click(review);
    assert.equal(get('tbody tr:last-child .ops-badge').textContent,'정산 완료');
    await h.click('[data-action=dispute]');
    assert.match(get('.ops-facts').textContent,/10.16–10.31/);
    await h.click('[data-action=submit-dispute]');
    assert.match(get('.aw-history p').textContent,/10\.16–10\.31 · 해온농장 · 이의 접수/);
    assert.equal(get('[name=period]').selectedIndex,1);
    assert.equal(get('tbody tr:last-child .ops-badge').textContent,'정산 완료');
  }finally{h.close();}
});

test('buyer counts, an unsupported zone and a selected-day shortage use the current projection',async()=>{
  const h=setup(),get=s=>h.page.querySelector(s);
  try{
    await h.navigate({screen:'admin-buyers',state:'empty'});
    assert.equal(get('.ops-panel-heading h2').textContent,'매장 0개');
    await h.navigate({screen:'admin-zones',state:'unsupported'});
    assert.match(get('.ops-panel:last-child').textContent,/제주 제주시/);
    await h.navigate({screen:'admin-capacity',state:'shortage'});
    await h.click('.ops-week button');await h.click('.ops-week button:nth-child(3)');
    assert.match(get('.ops-metrics').textContent,/선택일 잔여 물량.*부족 200판/);
    assert.match(get('.ops-capacity-detail').textContent,/800판.*1,000판/);
  }finally{h.close();}
});

test('paused schedules are historical and closed reviews and support tickets keep their own history',async()=>{
  const h=setup(),get=s=>h.page.querySelector(s);
  try{
    await h.navigate({screen:'admin-orders',state:'list'});
    await h.click('tbody tr button');await h.click('[data-action=pause-order]');
    assert.match(get('.ops-facts').textContent,/중단 전 납품일2026.11.25/);
    await h.click('[data-action=resume-order]');
    assert.match(get('.ops-facts').textContent,/다음 납품2026.11.25/);
    for(const screen of ['admin-business-review','admin-supplier-review','admin-feed-review']){
      await h.navigate({screen,state:'approved'});
      assert.ok(get('[data-action=approved]'));assert.equal(get('[data-action=needs-info]'),null);
    }
    await h.navigate({screen:'admin-support',state:'list'});
    await h.click('tbody tr:nth-child(2) button');get('[name=reply]').value='상담 예시 답변';
    await h.click('[data-action=submit-reply]');
    assert.match(get('.ops-panel:last-child').textContent,/상담 예시 답변/);
    assert.equal(get('[data-action=submit-reply]'),null);
    await h.click('.aw-bar button:last-child');await h.click('tbody tr:last-child button');
    assert.doesNotMatch(get('.ops-panel:last-child').textContent,/상담 예시 답변/);
  }finally{h.close();}
});

test('a direct review follows its own supplier and reference after a back action, never table position',async()=>{
  const screen='admin-price-approval',approve='[data-action=approve-price]';
  const h=setup(true,(page,next)=>{
    if(next.screen===screen&&next.state==='list'){
      const body=page.querySelector('tbody');body.prepend(body.lastElementChild);
    }
  });
  const get=s=>h.page.querySelector(s);
  try{
    await h.navigate({screen,state:'list'});
    await h.click('tbody tr:first-child button');
    assert.match(get('.ops-timeline').textContent,/O-1117-02/);
    await h.click('.aw-bar button:last-child');
    await h.navigate({screen,state:'detail'});
    assert.match(get('.ops-timeline').textContent,/O-1117-03/);
    await h.click('[name=sameTerms]');await h.click('[name=contract]');await h.click(approve);
    assert.match(get('tbody tr:last-child').textContent,/O-1117-03.*해온농장.*승인 검토 요청/);
    assert.match(get('tbody tr:first-child').textContent,/O-1117-02.*고운선별장.*조건 보완/);
    await h.click('tbody tr:first-child button');await h.click('[data-action=needs-info]');
    assert.match(get('.ops-facts').textContent,/고운선별장.*O-1117-02/);
    get('[name=correction]').value='배송 조건 확인';await h.click('[data-action=submit-price-review]');
    assert.match(get('tbody tr:last-child').textContent,/O-1117-02.*보완 요청/);
    assert.match(get('tbody tr:first-child').textContent,/O-1117-03.*검토 대기/);
    await h.navigate({screen,state:'list'});
    assert.match(get('tbody tr:first-child').textContent,/O-1117-02.*조건 보완/);
    assert.match(get('tbody tr:last-child').textContent,/O-1117-03.*승인 검토 요청/);
  }finally{h.close();}
});

test('missing or changed proposal identity cannot create a review or overwrite another supplier',async()=>{
  let missing=true;
  const screen='admin-price-approval',approve='[data-action=approve-price]';
  const h=setup(true,(page,next)=>{
    if(missing&&next.state==='detail')page.querySelector('.ops-timeline li span').remove();
  });
  const get=s=>h.page.querySelector(s);
  try{
    await h.navigate({screen,state:'detail'});
    assert.ok(get(approve).disabled&&get('[data-action=needs-info]').disabled);
    assert.match(get('.aw-message').textContent,/목록에서 검토할 제안/);
    await h.click('.aw-bar button:last-child');missing=false;
    await h.click('tbody tr:last-child button');
    get('.ops-facts dd').textContent='다른 공급처';
    await h.click('[name=sameTerms]');await h.click('[name=contract]');await h.click(approve);
    assert.equal(h.route().state,'detail');assert.match(get('.aw-message').textContent,/제안번호와 공급처/);
    await h.click('.aw-bar button:last-child');
    assert.equal(get('.aw-history'),null);
    assert.equal(get('tbody tr:last-child .ops-badge').textContent,'조건 보완');
    for(const state of ['self-approval','conflict','expired']){
      await h.navigate({screen,state});assert.ok(get(approve).disabled);
    }
  }finally{h.close();}
});

test('a masked refund explains the currency, invalid amount and review-only fallback',async()=>{
  const h=setup(),get=s=>h.page.querySelector(s),confirm='[data-action=confirm-payment]';
  try{
    await h.navigate({screen:'admin-payments',state:'refund'});
    const amount=get('[name=refundAmount]');
    assert.match(get('#'+amount.getAttribute('aria-labelledby')).textContent,/금액\(원\)/);
    assert.match(get('#'+amount.id+'-scope').textContent,/입금액 미확인/);
    assert.equal(get('#'+amount.id+'-message').textContent,'');
    await h.click('[name=payment-check]');
    amount.value='0';await h.click(confirm);
    assert.match(get('.aw-message[data-error]').textContent,/1원 이상/);
    amount.value='1';await h.click(confirm);
    assert.match(get('.aw-message[data-error]').textContent,/입금액을 확인할 수 없어/);
    assert.equal(get('tbody .ops-badge').textContent,'환불 검토');
    amount.value='';await h.click(confirm);
    assert.equal(get('tbody .ops-badge').textContent,'환불 검토 요청');
    assert.ok(get(confirm).disabled);
    assert.equal(h.page.ownerDocument.activeElement,get('.aw-message'));
  }finally{h.close();}
});

test('an explicit refund amount must match its scope and the original deposit',async()=>{
  let payment;
  const h=setup(true,page=>{if(payment)page.querySelector('tbody tr').cells[3].textContent=payment;});
  const get=s=>h.page.querySelector(s),confirm='[data-action=confirm-payment]',hold='[data-action=hold-payment]';
  try{
    for(const [paid,scope,amount] of [[null,'전체','999999'],['1,200원','전체','999999'],['1,200원','전체','600'],
      ['1,200원','일부',''],['1,200원','일부','1200'],['1,200원','일부','600']]){
      payment=paid;await h.navigate({screen:'admin-payments',state:'refund'});
      get('[name=refundType]').value=scope;get('[name=refundAmount]').value=amount;
      await h.click('[name=payment-check]');await h.click(confirm);
      if(scope==='일부'&&amount==='600'){
        assert.equal(get('tbody .ops-badge').textContent,'환불 검토 요청');
        assert.ok(get(hold).disabled&&get(confirm).disabled&&get('[name=refundAmount]').disabled);
      }else{
        assert.equal(get('tbody .ops-badge').textContent,'환불 검토');
        assert.ok(get('.aw-message[data-error]'));assert.ok(!get(hold).disabled);
      }
    }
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

test('an amendment keeps its own signature request and never overwrites an earlier contract or version',async()=>{
  const h=setup(),screen='admin-contracts',request='[data-action=request-signature]',get=s=>h.page.querySelector(s);
  try{
    await h.navigate({screen,state:'list'});
    const original=get('tbody').textContent;
    await h.click('tbody tr:nth-child(2) button');
    assert.match(get('.ops-facts').textContent,/C-2611-05.*v1.*고운선별장/);
    assert.doesNotMatch(get('.ops-content').textContent,/김해온|v2|2번 특란 30구/);
    await h.navigate({screen,state:'changed'});
    assert.match(get('.ops-facts').textContent,/C-2611-04.*v3.*해온농장/);
    assert.match(get('.ops-timeline').textContent,/이전.*v2/);
    assert.match(get('.ops-signer').textContent,/재서명 필요/);
    const version=[...h.page.querySelectorAll('.ops-facts dt')].find(dt=>dt.textContent==='문서 버전').nextElementSibling;
    version.textContent='v2';await h.click(request);
    assert.match(get('.aw-message').textContent,/계약/);assert.equal(h.route().state,'changed');
    version.textContent='v3';await h.click(request);
    assert.equal(h.route().state,'changed');assert.ok(get(request).disabled);
    assert.match(get('.aw-message').textContent,/C-2611-04.*v3.*재서명 요청/);
    await h.click(request);await h.click('.aw-bar button:last-child');
    assert.equal(get('tbody').textContent,original);
    assert.match(get('.aw-history').textContent,/1건.*C-2611-04.*v3.*재서명 요청/);
    await h.navigate({screen,state:'changed'});assert.ok(get(request).disabled);
    assert.equal(get(request).textContent,'재서명 요청 기록됨');await h.click(request);
    await h.click('.aw-bar button:last-child');assert.equal(get('tbody').textContent,original);
    assert.equal(h.page.querySelectorAll('.aw-history p').length,1);
  }finally{h.close();}
});

test('approved campaign evidence stays visible without reopening its performance review',async()=>{
  const h=setup(),screen='admin-campaigns',get=s=>h.page.querySelector(s);
  try{
    await h.navigate({screen,state:'normal'});await h.click('[data-action=more]');assert.equal(h.route().state,'more');
    await h.navigate({screen,state:'normal'});await h.click('[data-action=approve-performance]');
    assert.equal(h.route().state,'reviewing');
    await h.navigate({screen,state:'approved'});
    assert.match(get('.ops-heading').textContent,/실적 승인/);
    assert.match(get('.ops-facts').textContent,/정산 대상확인 전/);assert.match(get('.ops-document-row').textContent,/검토 중/);
    assert.equal(get('[data-action=approve-performance],[data-action=more],[name=campaignProof]'),null);
    await h.click('.aw-bar button:last-child');assert.equal(h.route().state,'normal');
    assert.match(get('.ops-heading').textContent,/실적 승인/);
    assert.equal(get('[data-action=approve-performance],[data-action=more],[name=campaignProof]'),null);
  }finally{h.close();}
});

test('a revoked document supersedes cached issue status without changing other documents',async()=>{
  const h=setup(),screen='admin-documents',get=s=>h.page.querySelector(s),issue='[data-action=issue-document]';
  const badges=()=>[...h.page.querySelectorAll('tbody .ops-badge')].map(b=>b.textContent);
  try{
    await h.navigate({screen,state:'list'});const expected=badges();expected[0]='발급 취소';
    await h.navigate({screen,state:'revoked'});assert.deepEqual(badges(),expected);
    await h.click('tbody tr:first-child button');assert.ok(get(issue).disabled);
    assert.match(get('.ops-facts').textContent,/거래명세서.*OR-1117-0042/);
    await h.navigate({screen,state:'reissue'});assert.equal(get(issue).textContent,'발급 취소');
    assert.ok(get(issue).disabled);await h.click(issue);
    await h.click('.aw-bar button:last-child');assert.deepEqual(badges(),expected);assert.equal(get('.aw-history'),null);
  }finally{h.close();}
});
