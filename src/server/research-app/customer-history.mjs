import {ui,dayLabel,money,orderStates,labels,enableSharing} from './customer-core.mjs';

const tabs=[
  ['전체',()=>true],
  ['결제 대기',item=>['AWAITING_CASH','AWAITING_CARD'].includes(item.status)],
  ['진행 중',item=>['PAID','DISPATCHED'].includes(item.status)],
  ['완료',item=>item.status==='RECEIVED'],
  ['취소',item=>item.status==='CANCELLED']
];
const savedFilters=new WeakMap();
const status=item=>item.status==='PAID'?'결제 완료':labels[orderStates[item.status]]||'확인 중';

// The list is a view over the same order owner. The selected form moves
// between rows, so permissions, mutations, retries and document reads are
// never implemented by a second controller.
export function mountOrderHistory(shell,{adapter,navigate,signal,review}){
  const doc=shell.ownerDocument,win=doc.defaultView,{el,btn,box,style,icon}=ui(doc);
  const ops=shell.querySelector('[data-purchase-operations]'),form=ops.querySelector('[data-order-form]');
  const select=form.querySelector('[data-order-select]'),open=form.querySelector('[data-order-documents-open]');
  const receipt=ops.querySelector('[data-order-documents]'),notice=shell.querySelector('[data-order-status]');
  const actions=shell.querySelector('.research-merchant-actions'),head=shell.querySelector('.page-title');
  shell.classList.add('customer','cu-page','cu-history');shell.prepend(style());
  const owner=box('cu-order-owner',form,receipt);
  owner.hidden=true;ops.append(owner);
  select.closest('label').hidden=true;
  const share=enableSharing(receipt);receipt.append(box('cu-actions',share,btn('인쇄하기',()=>win.print())));
  const recurring=btn('정기발주',()=>navigate({screen:'customer-orders',state:'recurring'}),'plain');
  recurring.prepend(icon('calendar'));
  if(review)head.append(recurring);
  actions.removeAttribute('style');actions.classList.add('cu-actions');
  const results=el('section','cu-rows'),summary=el('p','cu-note');
  summary.setAttribute('role','status');summary.setAttribute('aria-live','polite');
  const search=el('input','cu-field');search.type='search';search.autocomplete='off';
  search.placeholder='상품명, 사업장, 주문 번호 검색';
  search.setAttribute('aria-label',search.placeholder);
  const bar=box('cu-tabs');
  bar.setAttribute('role','group');bar.setAttribute('aria-label','주문 상태');
  const tools=box('cu-group',search,bar,summary);
  ops.prepend(tools,results);
  let items=[],active=0,expanded=null,refresh=false;
  const scope=()=>[adapter.context?.actor?.id,adapter.context?.persona].join('|');
  const remembered=savedFilters.get(adapter);
  if(remembered?.scope===scope()){active=remembered.active;search.value=remembered.search;}
  const busy=()=>Boolean(form.querySelector('[data-busy=true]'))||form.inert;
  function dismiss(){
    owner.hidden=true;receipt.hidden=true;share.clear();ops.append(owner);
    if(expanded){expanded.setAttribute('aria-expanded','false');expanded.textContent='주문 관리';}
    expanded=null;
  }
  function selectOrder(item){
    if(signal.aborted||busy()||!items.includes(item))return false;
    select.value=item.id;
    if(select.value!==item.id)return false;
    select.dispatchEvent(new win.Event('change',{bubbles:true}));
    return true;
  }
  function card(item){
    const container=el('article','cu-order');container.dataset.state=item.status;
    const detail=btn('',()=>{
      if(!selectOrder(item))return;
      const key=orderStates[item.status];
      navigate({screen:'order-detail',state:key==='card'?'payment':key==='cancelled'?'cancel':key||'payment'});
    },'plain');
    detail.classList.add('cu-order-open');
    const date=item.serviceDate&&item.status!=='CANCELLED'?dayLabel(item.serviceDate)+' 납품':dayLabel(item.createdAt)+' 주문';
    const product=el('strong','',item.product||'주문 상품');
    const line=el('span','cu-note',[item.target,(item.quantity??item.trays)+'판'].filter(Boolean).join(' · '));
    const amount=el('strong','',money(item.total));
    const badge=el('span','cu-count',status(item));
    const text=box('cu-order-line',box('cu-product',product,line),amount);
    const thumb=el('span','cu-tray');thumb.setAttribute('aria-hidden','true');
    for(let i=0;i<6;i++)thumb.append(el('i'));
    text.prepend(thumb);
    detail.append(box('cu-bar',el('span','cu-note',date),badge),text);
    const view=btn('거래 문서',()=>{
      if(!selectOrder(item))return;
      dismiss();container.append(owner);owner.hidden=false;form.hidden=true;
      if(open.disabled)return dismiss();
      open.click();
    });
    const manage=btn('주문 관리',()=>{
      if(busy())return;
      if(expanded===manage)return dismiss();
      if(!selectOrder(item))return;
      dismiss();container.append(owner);owner.hidden=form.hidden=false;
      expanded=manage;manage.textContent='접기';manage.setAttribute('aria-expanded','true');
    });
    manage.setAttribute('aria-expanded','false');
    const controls=box('cu-actions',view,manage);
    container.append(detail,controls);
    return container;
  }
  function filter(){
    if(busy()||signal.aborted)return;
    dismiss();
    const query=search.value.trim().toLocaleLowerCase('ko-KR');
    savedFilters.set(adapter,{scope:scope(),active,search:search.value});
    for(const [i,button] of [...bar.children].entries())button.setAttribute('aria-pressed',String(i===active));
    const matches=items.filter(item=>tabs[active][1](item)&&[item.product,item.target,item.id].some(word=>String(word||'').toLocaleLowerCase('ko-KR').includes(query)));
    summary.textContent='주문 '+matches.length+'건';
    results.replaceChildren(...matches.map(card));
    if(!matches.length){
      results.append(box('cu-group',el('p','cu-note','조건에 맞는 주문이 없어요.'),btn('전체 주문 보기',()=>{active=0;search.value='';filter();})));
    }
  }
  search.oninput=filter;
  tabs.forEach(([title],i)=>bar.append(btn(title,()=>{active=i;filter();},'plain')));
  const sync=()=>{
    const pending=busy();
    if(refresh&&!pending){refresh=false;filter();}
    tools.inert=pending;
    for(const control of results.querySelectorAll('.cu-order-open,.cu-order>.cu-actions button'))control.disabled=pending;
    if(receipt.hidden)share.clear();
    else if(receipt.querySelector('[data-document-id]').textContent!==select.value)receipt.hidden=true;
    else receipt.scrollIntoView?.({block:'nearest'});
    notice.classList.toggle('sr-only',notice.textContent==='저장된 주문 정보입니다.');
  };
  const observer=new win.MutationObserver(sync);
  observer.observe(receipt,{attributes:true,attributeFilter:['hidden']});
  observer.observe(form,{attributes:true,subtree:true,attributeFilter:['inert','data-busy']});
  observer.observe(notice,{childList:true});
  signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
  // Reconfirm consequential transitions against the current item; the actual
  // click, scope, idempotency key and revision stay with the product owner.
  let bypass=null;
  form.addEventListener('click',event=>{
    const button=event.target.closest('[data-order-action]');
    if(!button||bypass===button||!['cancel','receive'].includes(button.dataset.orderAction))return;
    event.preventDefault();event.stopImmediatePropagation();
    const item=items.find(item=>item.id===select.value);
    if(!item||button.disabled||button.hidden||busy())return;
    const cancel=button.dataset.orderAction==='cancel';
    const modal=el('dialog','cu-confirm');modal.setAttribute('aria-label',cancel?'주문 취소':'수령 확인');
    const close=()=>{
      if(modal.open)modal.close();
      modal.remove();
      if(button.isConnected)button.focus({preventScroll:true});
    };
    const confirm=btn(cancel?'주문 취소':'수령 확인',()=>{
      close();
      if(signal.aborted||!button.isConnected||items.find(row=>row.id===select.value)!==item||button.disabled||button.hidden||busy())return;
      bypass=button;
      try{button.click();}finally{bypass=null;}
    },'primary');
    modal.append(el('h2','',cancel?'주문을 취소할까요?':'상품을 받으셨나요?'),el('p','cu-note',item.product+' · '+item.quantity+'판 · '+money(item.total)),
      box('cu-actions',btn(cancel?'주문 유지':'돌아가기',close),confirm));
    modal.oncancel=event=>{event.preventDefault();close();};
    modal.onclick=event=>{if(event.target===modal)close();};
    shell.append(modal);modal.showModal();
  },{capture:true,signal});
  return {
    loading(){items=[];dismiss();results.replaceChildren();tools.hidden=true;},
    orders(rows){
      if(signal.aborted)return;
      items=rows.slice().sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
      tools.hidden=!items.length;
      refresh=true;sync();
    }
  };
}
