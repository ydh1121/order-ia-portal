import {runtimes} from '../src/server/product-ui/runtime.gen.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {webcrypto} from 'node:crypto';
import {researchScene} from '../src/server/research-app/page.mjs';
import {researchPassRows,installResearchPasses} from '../src/server/research-app/passes.mjs';
import {installQaFixtureAdapter} from '../src/server/r3-ui/qa-fixture-adapter.mjs';
import {installProductAdapter} from '../src/server/product-app-adapter.mjs';
import {mountAsyncMotion} from '../src/server/r3-async-motion.mjs';
const {JSDOM,VirtualConsole}=createRequire(new URL('./build-tools/package.json',import.meta.url))('jsdom');
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
async function until(check,label='response'){const end=Date.now()+3000;while(!check()&&Date.now()<end)await tick();assert.ok(check(),label);}
async function setup(t,screen='passes',state='grid',reduced=true){
  const errors=[],vc=new VirtualConsole();vc.on('jsdomError',error=>{if(error.type!=='css parsing')errors.push(error.message);});const dom=new JSDOM('<main id="app"></main>',{url:'https://research.test/ia',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc}),w=dom.window,root=w.document.querySelector('main');
  Object.defineProperty(w,'crypto',{value:webcrypto});w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.matchMedia=()=>({matches:true,addEventListener(){},removeEventListener(){}});w.ResizeObserver=class{observe(){}disconnect(){}};w.IntersectionObserver=class{observe(){}disconnect(){}};w.HTMLElement.prototype.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};w.HTMLElement.prototype.animate=()=>({finished:Promise.resolve(),cancel(){}});w.fetch=()=>assert.fail('no network');
  w.eval('window.__adapter=('+installQaFixtureAdapter.toString()+')({screen:'+JSON.stringify(screen)+',state:'+JSON.stringify(state)+',fixture:{persona:"buyer"}},'+installProductAdapter.toString()+')');const adapter=w.__adapter;await adapter.ready;const installed=installResearchPasses(w),source=await researchScene(screen,state,'email');w.ORDER_DESIGN_MODULES=[];w.eval(source.mount);const module=w.ORDER_DESIGN_MODULES.find(row=>row.id===screen);root.innerHTML=source.html;
  const writes=[],request=adapter.request;adapter.request=(path,body,signal)=>{if(body)writes.push({path,body:JSON.parse(JSON.stringify(body))});return request(path,body,signal);};
  w.__root=root;w.eval('window.__motion=('+mountAsyncMotion.toString()+')(__root)');const motion=w.__motion,controller=new w.AbortController(),notices=[],disposers=[];
  const mount=(reviewScenario=false)=>{const dispose=module.mount(root,state,{mode:'product',reviewScenario,screen,adapter,motion,signal:controller.signal,reduced:()=>reduced,select(){},toast:message=>notices.push(message)});disposers.push(dispose);return dispose;};
  t.after(()=>{controller.abort();for(const dispose of disposers)dispose?.();installed.destroy();motion.destroy();adapter.fixture.dispose();w.dispatchEvent(new w.Event('pagehide'));w.close();assert.deepEqual(errors,[]);});
  return {w,root,adapter,motion,mount,notices,controller,writes};
}
test('pass projection keeps compound rows and escaping inputs, deduplicates issued purchases and only trusts server receipt actions',()=>{
  const rows=researchPassRows({items:[{id:'p',revision:3,status:'DISPATCHED',product:'대란',quantity:3,date:'2026-11-20',target:'<img src=x onerror=alert(1)>',quoteId:'ordered',actions:[]}]},{quotes:[{id:'ordered'},{id:'multi',site_id:'s',org_id:'o',expires_at:'2027-01-01',lines:[{productName:'특란',quantity:10,unit:'tray',serviceDate:'2026-12-01'},{productName:'대란',quantity:5,unit:'box',serviceDate:'2026-12-02'}]}],businesses:[{org_id:'o',site_id:'s',businessName:'테스트'}]},Date.parse('2026-11-23'));
  assert.equal(rows.length,2);assert.equal(rows[0].canReceive,false);assert.equal(rows[1].lines.length,2);assert.equal(rows[1].lines[1][1],'5상자');assert.equal(rows[1].canReceive,false);
});
test('distinct business identities with one display name have separately selectable pass chips',async t=>{
  const v=await setup(t),request=v.adapter.request,role=v.adapter.roleRequest;
  const purchases=[{id:'purchase-west',quoteId:'west',targetId:'main',status:'RECEIVED',target:'main'}];
  const quotes=[
    {id:'west',org_id:'west',site_id:'main'},
    {id:'east',org_id:'east',site_id:'main'},
    {id:'annex',org_id:'east',site_id:'annex'}
  ];
  const location='동남권 분점 '+ '긴 도로명 '.repeat(24).trim();
  const businesses=quotes.map(({org_id,site_id})=>({org_id,site_id,businessName:'공동 상호',branchName:site_id==='annex'?location:''}));
  v.adapter.request=(path,body,signal)=>path==='/purchases'&&!body?Promise.resolve({items:purchases}):request(path,body,signal);
  v.adapter.roleRequest=(path,body,signal)=>path==='/workspace'?Promise.resolve({quotes,businesses}):role(path,body,signal);
  await v.mount().ready;
  const chips=[...v.root.querySelectorAll('.site-chips button')];
  assert.equal(chips.length,4);
  const capture=()=>Object.fromEntries([...v.root.querySelectorAll('.site-chips button')].map(chip=>[chip.dataset.site,chip.title]));
  const labels=capture();
  assert.equal(new Set(Object.values(labels)).size,4);
  assert.equal(labels['["east","annex"]'],'공동 상호 · '+location);
  assert.equal(labels['["west","main"]'],'공동 상호 · 사업장 3');
  assert.equal(labels['["east","main"]'],'공동 상호 · 사업장 2');
  const longChip=chips.find(chip=>chip.title.endsWith(location));
  assert.equal(v.w.getComputedStyle(longChip).maxWidth,'100%');
  assert.equal(v.w.getComputedStyle(longChip.querySelector('.pass-site-hint')).textOverflow,'ellipsis');
  for(const [key,expected] of [[['west','main'],'purchase-west'],[['east','main'],'quote:east'],[['east','annex'],'quote:annex']]){
    const chip=chips.find(button=>button.dataset.site===JSON.stringify(key));
    assert.ok(chip);chip.click();
    assert.equal(chip.getAttribute('aria-pressed'),'true');
    assert.deepEqual([...v.root.querySelectorAll('.pass-stage [data-pass-id]')].map(card=>card.dataset.passId),[expected]);
  }
  chips[0].click();
  assert.equal(v.root.querySelectorAll('.pass-stage [data-pass-id]').length,3);
  assert.equal(v.writes.length,0);
  quotes.reverse();
  await v.mount().ready;
  assert.deepEqual(capture(),labels,'fallback labels survive changes in service enumeration order');
  const legacyRow=researchPassRows({items:[{id:'legacy',target:'이전 상호'}]})[0];
  assert.deepEqual(JSON.parse(legacyRow.siteKey),[null,null,'이전 상호']);
  const scoped=researchPassRows({items:[{id:'p',buyerOrgId:'east',targetId:'main'}]},{businesses})[0];
  assert.deepEqual(JSON.parse(scoped.siteKey),['east','main']);
});
test('purchase display names require a unique authorized business for a local site key',()=>{
  const item={id:'p',targetId:'main',target:'main',revision:1,status:'DISPATCHED',actions:['receive'],quantity:1,product:'특란'},alpha={org_id:'alpha',site_id:'main',businessName:'알파 사업장'},beta={org_id:'beta',site_id:'main',businessName:'베타 사업장'};
  assert.equal(researchPassRows({items:[item]},{businesses:[alpha]})[0].site,'알파 사업장');
  for(const businesses of [[alpha,beta],[beta,alpha]]){
    const rows=researchPassRows({items:[item,{...item,id:'p2'}]},{businesses});
    assert.deepEqual(rows.map(row=>row.site),['main','main'],'ambiguous organization names are not inferred from a local site key');
    assert.ok(rows.every(row=>row.canReceive),'display fallback does not alter the server-provided receipt capability');
  }
});
test('actual research pass runtime loads the current adapter, retains cards across deck/grid, and receives only after server acknowledgement',async t=>{
  const v=await setup(t);const mount=v.mount();await mount.ready;assert.equal(v.root.dataset.passDataState,'ready');assert.equal(v.root.querySelectorAll('[data-pass-id]').length,6);assert.equal(v.root.querySelector('[data-pass-id=b17]'),null);assert.equal(v.root.querySelector('.nav-sample'),null);
  const stage=v.root.querySelector('.pass-stage'),cards=[...stage.children];v.root.querySelector('[data-view=deck]').click();assert.equal(stage.classList.contains('is-deck'),true);assert.deepEqual([...stage.children],cards);assert.equal(cards[0].style.getPropertyValue('--deck-turn'),'0deg');v.root.querySelector('[data-view=grid]').click();
  v.root.querySelector('[data-pass-id="qa-order-shipped"]').click();v.root.querySelector('[data-action=tear-ticket]').click();const confirm=v.root.querySelector('[data-action=confirm-tear]');
  v.adapter.fixture.configure({requests:{'product POST /purchases':{scenario:'error',status:503}}});confirm.click();await until(()=>/다시|실패|UNAVAILABLE/.test(v.root.querySelector('[data-receipt-message]').textContent));assert.equal(v.root.querySelectorAll('.ticket-received').length,0);assert.equal(v.adapter.fixture.inspect().data.purchases.find(row=>row.id==='qa-order-shipped').status,'DISPATCHED');
  v.adapter.fixture.configure({requests:{'product POST /purchases':{scenario:'loading'}}});confirm.click();await until(()=>v.adapter.fixture.inspect().pending===1);assert.equal(confirm.disabled,true);assert.equal(v.root.querySelectorAll('.ticket-received').length,0);v.adapter.fixture.releasePending({requests:{}});await until(()=>v.root.querySelector('.ticket-received'));assert.equal(v.adapter.fixture.inspect().data.purchases.find(row=>row.id==='qa-order-shipped').status,'RECEIVED');assert.equal(stage.lastElementChild.dataset.passId,'qa-order-shipped');
  const writes=v.writes.filter(call=>call.path==='/purchases');assert.equal(writes.length,2);assert.equal(writes[0].body.action,'receive');assert.equal(writes[0].body.id,'qa-order-shipped');assert.equal(writes[0].body.expectedRevision,1);assert.ok(writes[0].body.requestKey);assert.deepEqual(writes[0].body,writes[1].body);mount();v.mount();await until(()=>v.root.dataset.passDataState==='ready'&&v.root.querySelector('.ticket-received'));assert.equal(v.root.querySelector('[data-pass-id="qa-order-shipped"] .pass-state').textContent,'수령 확인');
});
test('the first tap after a touch swipe opens the front order even when onboarding ran first',async t=>{
  const v=await setup(t,'passes','deck');
  // Replay the historical global owner. The live product carousel is now
  // an ES module and does not install or replace these legacy controls.
  v.w.eval(runtimes.onboarding);
  const previous=v.w.ORDER_CUSTOMER_CONTROLS;
  assert.equal(typeof previous?.swipeDeck,'function');
  await v.mount().ready;
  const front=()=>[...v.root.querySelectorAll('.pass-stage [data-pass-id]')].find(card=>!card.inert);
  const pointer=(target,type,x,id)=>{
    const event=new v.w.MouseEvent(type,{bubbles:true,button:0,clientX:x,clientY:100});
    Object.defineProperties(event,{isPrimary:{value:true},pointerType:{value:'touch'},pointerId:{value:id}});
    target.dispatchEvent(event);
  };
  const first=front();
  pointer(first,'pointerdown',230,1);pointer(first,'pointermove',110,1);pointer(first,'pointerup',90,1);
  const order=front(),open=order.querySelector('.pass-open'),area=v.root.querySelector('.expanded-pass');
  assert.notEqual(order,first);assert.equal(order.dataset.passId,'qa-order-cash');assert.ok(area.hidden);
  // A browser that pans the touch does not dispatch a click for the swipe.
  pointer(open,'pointerdown',200,2);pointer(open,'pointerup',200,2);
  open.dispatchEvent(new v.w.MouseEvent('click',{bubbles:true,cancelable:true,detail:1}));
  assert.equal(area.hidden,false);assert.match(area.textContent,/30판/);
  area.querySelector('[data-action=close-ticket]').click();
  assert.equal(front(),order);assert.equal(v.w.document.activeElement,order);
  assert.equal(v.w.ORDER_CUSTOMER_CONTROLS,previous);assert.equal(v.writes.length,0);
});

test('a direct deck sorts immediately, binds delivery to the selected purchase and restores only that purchase',async t=>{
  const v=await setup(t,'passes','deck'),find=key=>v.root.querySelector('[data-action="'+key+'"]');
  let dispose=v.mount();await dispose.ready;
  const front=()=>[...v.root.querySelectorAll('.pass-stage [data-pass-id]')].find(card=>!card.inert);
  const first=front();
  const dates=[...v.root.querySelectorAll('.pass-stage time')].map(el=>el.textContent.split(' · ').at(-1));
  assert.equal(dates[0],dates.toSorted().at(-1));
  assert.ok(first.dataset.passId.startsWith('quote:'));
  first.querySelector('.pass-open').click();
  assert.equal(find('work-delivery'),null);
  assert.equal(v.w.document.activeElement,find('work-quotes'));
  find('close-ticket').click();
  find('deck-next').click();find('deck-next').click();
  const order=front(),id=order.dataset.passId;
  assert.ok(!id.startsWith('quote:'));assert.ok(order.querySelector('.pass-branch'));
  order.querySelector('.pass-open').click();find('work-delivery').click();
  assert.equal(v.adapter.selectedPurchaseId,id);dispose();
  dispose=v.mount();await dispose.ready;
  assert.equal(v.root.querySelector('.expanded-pass').hidden,false);
  find('close-ticket').click();
  assert.equal(front().dataset.passId,id);
  assert.equal(v.w.document.activeElement,front());
  dispose();await v.mount().ready;
  assert.equal(v.root.querySelector('.expanded-pass').hidden,true);
  assert.equal(front().dataset.passId,first.dataset.passId);
  assert.equal(v.writes.length,0);
});
test('same-day pass results distinguish orders by site, quantity and status before opening details',async t=>{
  for(const screen of ['passes','search']){
    const v=await setup(t,screen,screen==='passes'?'grid':'results');await v.mount().ready;
    const rows=['cash','paid','shipped','card'].map(key=>v.root.querySelector('[data-detail="qa-order-'+key+'"]'));
    assert.deepEqual(rows.map(row=>row.querySelector('.pass-state').textContent),['입금 대기','결제 완료','배송 중','결제 대기']);
    assert.equal(new Set(rows.map(row=>row.querySelector('time').textContent)).size,1);
    for(const row of rows){
      assert.ok(row.querySelector('.pass-branch'));assert.match(row.querySelector('small').textContent,/\d+판/);
      assert.ok(!row.textContent.includes(row.dataset.detail));
    }
    assert.deepEqual(v.writes,[]);
  }
});
test('an unmatched typed term clears stale search results and can be removed',async t=>{
  const v=await setup(t);await v.mount().ready;
  const input=v.root.querySelector('.tag-field input');
  const term='<img src=x>없는품목';
  input.value=term;
  input.dispatchEvent(new v.w.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
  assert.equal(v.root.querySelector('.search-results .quote-search-row'),null);
  assert.equal(v.root.querySelector('.tag-list img'),null);
  assert.equal(v.root.querySelector('[data-tag]').dataset.tag,term);
  v.root.querySelector('[data-action="clear-tags"]').click();
  assert.ok(v.root.querySelector('.search-results .quote-search-row'));
  assert.equal(v.writes.length,0);
});
test('malformed receipt responses fail inside the motion task before any success or received state',async t=>{
  const expected={id:'qa-order-shipped',status:'RECEIVED',revision:2},cases=[['missing revision',{id:expected.id,status:expected.status}],['string revision',{...expected,revision:'2'}],['future revision',{...expected,revision:99}],['stale revision',{...expected,revision:1}],['fractional revision',{...expected,revision:2.5}],['wrong id',{...expected,id:'another-purchase'}],['wrong status',{...expected,status:'DISPATCHED'}]];
  for(const [label,item] of cases){
    const v=await setup(t);await v.mount().ready;const send=v.adapter.request,commands=[],phases=[];
    v.adapter.request=async(path,body,signal)=>{if(path==='/purchases'&&body?.action==='receive'){commands.push(JSON.parse(JSON.stringify(body)));return {item};}return send(path,body,signal);};
    v.root.addEventListener('r3:async-state',event=>phases.push(event.detail.phase));
    v.root.querySelector('[data-pass-id="qa-order-shipped"]').click();v.root.querySelector('[data-action=tear-ticket]').click();const confirm=v.root.querySelector('[data-action=confirm-tear]');confirm.click();
    await until(()=>/수령 결과를 확인하지 못했어요/.test(v.root.querySelector('[data-receipt-message]')?.textContent||''),label);
    assert.deepEqual(phases,['pending','error'],label+' must never announce success');assert.equal(v.root.querySelector('.ticket-received'),null,label);assert.deepEqual(v.notices,[],label);assert.equal(v.adapter.fixture.inspect().data.purchases.find(row=>row.id===expected.id).status,'DISPATCHED');assert.equal(commands[0].expectedRevision,1);
    if(label==='missing revision'){
      v.adapter.request=send;confirm.click();await until(()=>v.root.querySelector('.ticket-received'));
      assert.deepEqual(v.writes.find(call=>call.path==='/purchases').body,commands[0],'a failed response keeps the same idempotent receive command for retry');
      assert.deepEqual(phases,['pending','error','pending','success']);
    }
  }
});
test('actual search uses only retrieved tag values, escapes data, and displays a multi-line issued quote',async t=>{
  const v=await setup(t,'search','empty'),send=v.adapter.roleRequest;v.adapter.roleRequest=async(...args)=>{const response=await send(...args);if(args[0]==='/workspace')return {...response,quotes:[{id:'safe',org_id:'o',site_id:'s',issued_at:'2026-11-23',expires_at:'2027-01-01',lines:[{productName:'<img src=x onerror=alert(1)>',quantity:4,unit:'tray',serviceDate:'2026-12-01'},{productName:'특란',quantity:7,unit:'box',serviceDate:'2026-12-02'}]}],businesses:[{org_id:'o',site_id:'s',businessName:'복합 사업장'}]};return response;};
  await v.mount().ready;const input=v.root.querySelector('.tag-field input');input.value='복합';input.dispatchEvent(new v.w.Event('input',{bubbles:true}));const option=v.root.querySelector('[data-suggestion="복합 사업장"]');assert.ok(option);assert.equal(option.querySelector('svg'),null);option.click();assert.equal(input.placeholder,'');assert.equal(v.root.querySelectorAll('.search-tag').length,1);v.root.querySelector('[data-detail="quote:safe"]').click();assert.equal(v.root.querySelectorAll('.ticket-item').length,2);assert.match(v.root.querySelector('[data-search-detail]').textContent,/7상자/);assert.equal(v.root.querySelector('img'),null);assert.match(v.root.querySelector('[data-search-detail]').textContent,/<img src=x/);
});
test('closing a pending pass load aborts the adapter request and cannot paint late rows',async t=>{
  const v=await setup(t);v.adapter.fixture.configure({requests:{'product GET /purchases':{scenario:'loading'}}});const dispose=v.mount();await until(()=>v.adapter.fixture.inspect().pending===1);dispose();await until(()=>v.adapter.fixture.inspect().pending===0);v.adapter.fixture.releasePending({requests:{}});await tick();assert.notEqual(v.root.dataset.passDataState,'ready');
});
test('loading retains three pass silhouettes with the shared gray brand dots and measures each card geometry',async t=>{
  const v=await setup(t),measured=[],destroyed=[],authored=v.root.querySelector('#r3-navigation'),authoredCss=authored.textContent;
  assert.ok(authored.parentElement!==v.root,'the original stylesheet starts inside the authored nested scene');
  v.w.ORDER_COMMON_MOTION={skeleton(card){measured.push(card);card.dataset.r3Skeleton='pending';return {destroy(){destroyed.push(card);delete card.dataset.r3Skeleton;}};}};
  v.adapter.fixture.configure({requests:{'product GET /purchases':{scenario:'loading'}}});const dispose=v.mount();await until(()=>v.adapter.fixture.inspect().pending===1);
  const stage=v.root.querySelector('.pass-stage.pass-loading'),cards=[...stage.querySelectorAll('.order-pass.nav-ticket')];assert.equal(cards.length,3);assert.deepEqual(measured,cards);assert.equal(stage.querySelectorAll('.loading-ticket-brand .pass-dots i').length,9);
  assert.equal(v.root.querySelector('#r3-navigation'),authored);assert.equal(authored.textContent,authoredCss);
  for(const card of cards){const brand=card.querySelector('.loading-ticket-brand');assert.equal(brand.getAttribute('aria-hidden'),'true');assert.equal(v.w.getComputedStyle(brand).opacity,'1');assert.equal(v.w.getComputedStyle(brand.querySelector('i')).backgroundColor,'rgb(211, 217, 225)');}
  dispose();await until(()=>v.adapter.fixture.inspect().pending===0);assert.deepEqual(destroyed,cards);assert.equal(v.writes.length,0);
});
test('tear gesture previews physical separation but only a validated receipt acknowledgement can complete it',async t=>{
  const v=await setup(t,'passes','grid',false);v.w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});await v.mount().ready;
  v.root.querySelector('[data-pass-id="qa-order-shipped"]').click();
  const area=v.root.querySelector('.expanded-pass'),ticket=area.querySelector('.ticket-detail'),line=ticket.querySelector('.pass-perforation'),cut=area.querySelector('[data-action=tear-ticket]'),confirm=area.querySelector('.tear-confirm');
  assert.equal(cut.parentNode,line,'scissors action belongs to the actual perforation');
  area.getBoundingClientRect=()=>({left:16,top:100,width:358,height:600});ticket.getBoundingClientRect=()=>({left:16,top:100,width:358,height:420});line.getBoundingClientRect=()=>({left:16,top:260,width:358,height:48});
  const flights=[],animate=v.w.HTMLElement.prototype.animate;v.w.HTMLElement.prototype.animate=function(frames,timing){if(this.dataset.passTearPart!=='lower')return animate.call(this,frames,timing);let resolve;const flight={frames,timing,cancelled:false,finished:new Promise(done=>{resolve=done;}),cancel(){flight.cancelled=true;},finish(){resolve();}};flights.push(flight);return flight;};
  const pointer=(type,x,y=280)=>{const event=new v.w.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y,button:0});Object.defineProperties(event,{pointerId:{value:1},isPrimary:{value:true}});cut.dispatchEvent(event);};
  pointer('pointerdown',100);pointer('pointermove',124);let preview=area.querySelector('.pass-tear-preview');assert.equal(preview.dataset.phase,'preview');assert.equal(preview.dataset.progress,'0.5');assert.match(preview.querySelector('[data-pass-tear-part=lower]').style.transform,/rotate\(2deg\)/);assert.equal(ticket.style.opacity,'0');assert.equal(v.writes.length,0);
  pointer('pointerup',124);cut.click();assert.equal(area.querySelector('.pass-tear-preview'),null);assert.equal(confirm.hidden,true,'a short drag and its follow-up click cannot confirm');assert.equal(ticket.style.opacity,'');
  pointer('pointerdown',100);pointer('pointermove',155);pointer('pointerup',155);cut.click();assert.equal(confirm.hidden,false);assert.equal(area.querySelector('.pass-tear-preview').dataset.phase,'preview');assert.equal(v.writes.length,0);
  area.querySelector('[data-action=cancel-tear]').click();assert.equal(confirm.hidden,true);assert.equal(area.querySelector('.pass-tear-preview'),null);assert.equal(ticket.style.opacity,'');
  pointer('pointerdown',100);pointer('pointermove',130);pointer('pointercancel',130);assert.equal(area.querySelector('.pass-tear-preview'),null);cut.click();cut.click();
  v.adapter.fixture.configure({requests:{'product POST /purchases':{scenario:'error',status:503}}});area.querySelector('[data-action=confirm-tear]').click();await until(()=>/다시|실패|UNAVAILABLE/.test(area.querySelector('[data-receipt-message]').textContent));assert.equal(area.querySelector('.pass-tear-preview'),null);assert.equal(v.root.querySelector('.ticket-received'),null);assert.equal(flights.length,0);
  v.adapter.fixture.configure({requests:{'product POST /purchases':{scenario:'loading'}}});area.querySelector('[data-action=confirm-tear]').click();await until(()=>v.adapter.fixture.inspect().pending===1);assert.equal(area.querySelector('[data-phase=acknowledged]'),null);assert.equal(flights.length,0);
  v.adapter.fixture.releasePending({requests:{}});await until(()=>flights.length===1);assert.equal(area.querySelector('.pass-tear-preview').dataset.phase,'acknowledged');assert.equal(v.adapter.fixture.inspect().data.purchases.find(row=>row.id==='qa-order-shipped').status,'RECEIVED');assert.equal(v.root.querySelector('.ticket-received'),null,'the acknowledged visual handoff finishes before the deck moves');
  flights[0].finish();await until(()=>v.root.querySelector('.ticket-received'));assert.equal(area.querySelector('.pass-tear-preview'),null);assert.equal(v.root.querySelector('.pass-stage').lastElementChild.dataset.passId,'qa-order-shipped');assert.equal(v.writes.filter(call=>call.path==='/purchases').length,2);
});


test('empty, expired and compound QA examples use the requested states without changing the underlying orders',async t=>{
  for(const [screen,state] of [['passes','empty'],['passes','expired'],['search','empty'],['search','detail']]){
    const view=await setup(t,screen,state);
    const before=await view.adapter.request('/purchases');
    await view.mount(true).ready;
    if(screen==='search'){
      assert.match(view.root.textContent,/특란 30구/);assert.match(view.root.textContent,/대란 30구/);
      if(state==='detail')assert.equal(view.root.querySelectorAll('.ticket-detail .ticket-item').length,2);
    }else if(state==='empty'){
      assert.ok(view.root.querySelector('.empty-ticket [data-action="new-quote"]'));assert.equal(view.root.querySelectorAll('.pass-stage [data-pass-id]').length,0);
    }else{
      const reminder=view.root.querySelector('.expired-reminder');
      assert.equal(reminder.nextElementSibling,view.root.querySelector('.pass-stage'));
      assert.equal(reminder.hidden,false);reminder.querySelector('button').click();assert.equal(reminder.hidden,true);
      view.root.querySelector('.order-pass.tone-expired').click();
      assert.equal(view.root.querySelector('.expanded-pass [data-action="tear-ticket"]'),null);
    }
    assert.deepEqual(await view.adapter.request('/purchases'),before);assert.deepEqual(view.writes,[]);
  }
});
