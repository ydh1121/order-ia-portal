import {mountToolbarSelect} from './toolbar-select.mjs';

// Keep the source form, native controls and field-level validation. All
// mutations and prices still come from the product module and its adapter.
export function mountResearchPurchase(page,route,{adapter,navigate,bindToolbarMenu}){
  const doc=page.ownerDocument,win=doc.defaultView,life=new win.AbortController(),signal=life.signal;
  const find=selector=>page.querySelector(selector);
  const shell=find('.page'),form=find('[data-purchase-form]'),detail=find('[data-purchase-detail]');
  const status=find('[data-purchase-status]'),pay=find('[data-purchase-card]');
  const quantity=find('[name=quantity]'),select=find('[data-purchase-offer]'),submit=find('[data-purchase-confirm]');
  const make=(tag,cls,text)=>{
    const el=doc.createElement(tag);el.className=cls;
    if(text!=null)el.textContent=text;return el;
  };
  function button(label,run,kind='secondary'){
    const node=make('button','btn '+kind,label);node.type='button';
    node.addEventListener('click',run,{signal});return node;
  }
  const money=value=>Number(value).toLocaleString('ko-KR')+'원';
  const count=value=>Number(value).toLocaleString('ko-KR')+'판';
  const receiptLink=()=>navigate({screen:'customer-orders',state:'list'});
  const retry=()=>navigate({screen:'store-purchase',state:form?'select':route.state},
    {replace:true,reloadPurchase:true,scenario:route.state.startsWith('qa-')});
  shell.classList.add('store-sale');
  const heading=find('.page-title');
  const historyLink=button('주문 내역',receiptLink,'text');
  if(form)heading.append(historyLink);
  const fallback=make('section','sale-empty');
  const glyph=make('div','sale-glyph'),title=make('h2',''),description=make('p','');
  const retryAction=button('다시 시도',()=>phase==='guest'
    ?navigate({screen:'login',state:'empty'}):retry(),'primary');
  const alternative=button('주문 내역',receiptLink);
  fallback.setAttribute('role','status');
  fallback.append(glyph,title,description,retryAction,alternative);
  const skeleton=make('div','sale-skeleton');
  skeleton.setAttribute('aria-hidden','true');
  for(let i=0;i<5;i++)skeleton.append(make('div',''));
  heading.after(skeleton,fallback);
  const content=make('div','sale-content');
  heading.after(content);
  // The selected scene owns its existing order controls and server grants.
  // Loading, empty results and errors cannot expose stale form values.
  for(const el of [...shell.children]){
    if(![heading,content,skeleton,fallback,status].includes(el))content.append(el);
  }
  let phase,activeOffer,confirmed,order,disposeOffer,disposeOrder;
  function setPhase(next){
    if(next==='denied'&&adapter.context?.actor?.authenticated!==true)next='guest';
    phase=shell.dataset.salePhase=next;
    skeleton.hidden=next!=='loading';content.hidden=next!=='ready';
    fallback.hidden=next==='ready'||next==='loading';
    shell.setAttribute('aria-busy',String(next==='loading'));
    historyLink.hidden=!['ready','error'].includes(next);
    if(!fallback.hidden){
      const [mark,heading,body]={
        empty:['○','판매 중인 상품이 없어요','새 상품이 등록되면 이곳에서 주문할 수 있어요.'],
        guest:['i','로그인하고 주문해 주세요','로그인하면 판매 상품과 주문 내역을 확인할 수 있어요.'],
        denied:['i','구매 권한을 확인해 주세요','주문 내역에서 진행 중인 주문을 확인할 수 있어요.'],
        missing:['i','주문을 찾을 수 없어요','주문 내역에서 확인할 주문을 다시 선택해 주세요.'],
        error:['!',form?'상품을 불러오지 못했어요':'주문을 불러오지 못했어요','연결 상태를 확인한 뒤 다시 시도해 주세요.']
      }[next];
      glyph.textContent=mark;title.textContent=heading;description.textContent=body;
      retryAction.hidden=next==='denied'||next==='missing';
      retryAction.textContent=next==='guest'?'로그인':next==='empty'?'새로고침':'다시 시도';
      alternative.hidden=next==='error'||next==='guest';
      alternative.textContent=next==='empty'?'주문 내역 보기':'주문 내역';
    }
  }
  // Closing sign-in returns to the retained sale page. Ask for its new
  // account-scoped offers only after the adapter reports authentication.
  win.addEventListener('order:research-route',event=>{
    if(event.detail?.screen==='store-purchase'&&phase==='guest'&&adapter.context?.actor?.authenticated===true)
      queueMicrotask(()=>{if(!signal.aborted)navigate({screen:'store-purchase',state:'select'},{replace:true,reloadPurchase:true});});
  },{signal});
  const alert=()=>status.getAttribute('role')==='alert';
  const observer=new win.MutationObserver(()=>{
    if(phase==='loading'&&alert())setPhase(adapter.context?.actor?.authenticated===false?'guest':'error');
    // The original status stays live for assistive technology, while the
    // structured summary carries ready and loading messages visually.
    status.classList.toggle('sr-only',!alert()||phase!=='ready');
    if(phase==='ready'&&alert()&&form&&submit.textContent.includes('금액 확인'))confirmed=null;
    if(form)paintAmount();
  });
  observer.observe(status,{attributes:true,attributeFilter:['role'],childList:true});
  status.classList.add('sr-only');
  setPhase('loading');
  const preview=make('section','sale-preview'),product=make('h2',''),descriptionLine=make('span','');
  const summary=make('div','sale-summary'),sumLabel=make('span',''),sum=make('strong','');
  const unit=make('span','sale-unit'),minimum=make('p','sale-minimum');
  const total=find('[data-purchase-total]');
  const down=button('−',()=>step(-1)),up=button('+',()=>step(1));
  const bill=make('div','sale-bill'),billTitle=make('span',''),billNote=make('p','');
  function step(direction){
    if(quantity.disabled||!activeOffer)return;
    const floor=Number(quantity.min)||1,raw=Number(quantity.value);
    quantity.value=String(Math.max(floor,Number.isSafeInteger(raw)?raw+direction:floor));
    quantity.dispatchEvent(new win.Event('input',{bubbles:true}));
    win.QAUI?.syncField?.(quantity);
  }
  function paintAmount(){
    if(!form||!activeOffer||signal.aborted)return;
    const n=Number(quantity.value),min=Number(activeOffer.minQuantity)||1;
    const ok=Number.isSafeInteger(n)&&n>=min&&quantity.validity.valid&&Number.isSafeInteger(n*activeOffer.unitPrice);
    const busy=submit.dataset.busy==='true';
    submit.disabled=busy||!ok||form.inert;
    down.disabled=busy||!ok||n<=min;up.disabled=busy||n>=Number.MAX_SAFE_INTEGER;
    sumLabel.textContent=confirmed?'주문 금액':'예상 금액';
    sum.textContent=ok?money(confirmed?.total??activeOffer.unitPrice*n):'—';
    minimum.textContent='최소 '+count(min)+'부터 주문할 수 있어요.';
    minimum.classList.toggle('sale-invalid',!ok);
    descriptionLine.textContent=ok?money(confirmed?.unitPrice??activeOffer.unitPrice)+' × '+count(n):'주문할 판수를 확인해 주세요.';
    summary.classList.toggle('sale-confirmed',Boolean(confirmed));
    if(confirmed)descriptionLine.textContent+=' · '+(find('[name=payment]:checked')?.value==='card'?'카드':'현금 입금');
  }
  if(form){
    const field=select.closest('.field'),grid=find('.ops-form-grid'),priceField=find('[name=unit-price]').closest('.field');
    field.querySelector('span').classList.add('sr-only');
    const row=make('div','sale-quantity'),origin=find('[data-purchase-origin]');
    const methods=find('[role=radiogroup]'),same=methods.nextElementSibling;
    const from=make('div','sale-item');
    from.append(product,unit,origin);preview.append(from);
    // This small tray is decorative. No invented product photos or badges.
    const tray=make('div','sale-tray');tray.setAttribute('aria-hidden','true');
    for(let n=0;n<6;n++)tray.append(make('i',''));
    preview.append(tray);
    const totalBox=total.closest('.ops-panel');
    priceField.hidden=true;totalBox.hidden=true;
    for(const out of methods.querySelectorAll('output'))out.hidden=true;
    for(const input of methods.querySelectorAll('input')){
      const label=input.closest('label');
      const text=[...label.childNodes].find(node=>node.nodeType===3);
      if(text)text.textContent=input.value==='cash'?'현금 입금':'카드 결제';
    }
    same.textContent='현금과 카드의 결제 금액은 같아요.';
    grid.classList.add('sale-count');
    down.setAttribute('aria-label','한 판 빼기');up.setAttribute('aria-label','한 판 추가');
    quantity.inputMode='numeric';row.append(down,quantity.closest('.field'),up);
    grid.append(row,minimum);
    field.after(preview);
    summary.append(sumLabel,sum,descriptionLine);
    submit.parentElement.classList.add('sale-checkout');
    form.insertBefore(summary,submit.parentElement);
    heading.after(status);
    const ops=find('[data-purchase-operations]'),orderMenu=find('[data-order-select]');
    if(ops){
      const history=make('details','sale-history');
      history.append(make('summary','','지난 주문 확인'));ops.before(history);history.append(ops);
      ops.querySelector('header').hidden=true;
      const refresh=()=>{
        if(!ops.hidden&&!disposeOrder){
          orderMenu.setAttribute('aria-label','주문 선택');
          disposeOrder=mountToolbarSelect(orderMenu,bindToolbarMenu,'sale-orders');
        }
      };
      const obs=new win.MutationObserver(refresh);obs.observe(ops,{attributes:true,attributeFilter:['hidden']});
      signal.addEventListener('abort',()=>obs.disconnect(),{once:true});
    }
    for(const event of ['input','change']){
      form.addEventListener(event,()=>queueMicrotask(paintAmount),{signal});
    }
  }else if(detail){
    bill.append(billTitle,billNote);detail.before(bill);
    const note=detail.nextElementSibling;
    detail.after(status);
    if(note?.matches('p.muted'))note.hidden=true;
    detail.querySelector('h2').after(descriptionLine);
  }
  page.addEventListener('order-app-operation-end',()=>{
    if(form)paintAmount();
    if(pay)pay.disabled=order?.status!=='AWAITING_CARD';
  },{signal});
  const dispose=()=>{life.abort();observer.disconnect();disposeOffer?.();disposeOrder?.();};
  return Object.assign(dispose,{
    loading(){if(!signal.aborted)setPhase('loading');},
    offers(offers,capabilities){
      if(signal.aborted)return;
      setPhase(capabilities?.create===false?'denied':offers.length?'ready':'empty');
      if(phase!=='ready')return;
      queueMicrotask(()=>{
        if(signal.aborted)return;
        select.setAttribute('aria-label','상품 선택');
        disposeOffer?.();disposeOffer=mountToolbarSelect(select,bindToolbarMenu,'sale-offer');
        paintAmount();
      });
    },
    select(offer){
      activeOffer=offer;confirmed=null;
      if(!offer)return;
      product.textContent='한 판 가격';unit.textContent=money(offer.unitPrice);
      queueMicrotask(paintAmount);
    },
    confirm(value){confirmed=value;paintAmount();},
    order(item){
      if(signal.aborted)return;
      order=item;
      if(!item){setPhase('missing');return;}
      setPhase('ready');
      const messages={
        AWAITING_CASH:['입금 확인을 기다리고 있어요','담당자가 입금을 확인하면 출고를 준비해요.'],
        AWAITING_CARD:['카드 결제를 진행해 주세요','결제 전 상품과 주문 금액을 확인해 주세요.'],
        PAID:['결제가 완료됐어요','주문 내역에서 이후 진행 상황을 확인할 수 있어요.'],
        DISPATCHED:['배송 중이에요','주문 내역에서 배송 상태를 확인할 수 있어요.'],
        RECEIVED:['납품이 완료됐어요','주문 내역에서 거래 문서를 확인할 수 있어요.'],
        CANCELLED:['주문이 취소됐어요','상품 선택에서 새로 주문할 수 있어요.']
      };
      const [name,note]=messages[item.status]||['주문 상태를 확인해 주세요','주문 내역에서 자세히 볼 수 있어요.'];
      billTitle.textContent=name;billNote.textContent=note;bill.dataset.state=item.status;
      descriptionLine.textContent=Number.isFinite(item.unitPrice)&&Number.isFinite(item.quantity)?money(item.unitPrice)+' × '+count(item.quantity):'';
      if(pay)pay.hidden=item.status!=='AWAITING_CARD';
    }
  });
}

const sale='#order-app-page .store-sale';
export const purchaseCss=`
${sale}{width:100%;max-width:560px;margin:0 auto;padding:16px 24px 64px;box-sizing:border-box;color:#192332;word-break:keep-all;overflow-wrap:anywhere}
${sale} [hidden]{display:none!important}
${sale} :is(h1,h2,p,dl,dd){margin:0}
${sale} .page-title{display:flex;justify-content:space-between;align-items:center;gap:8px;min-height:48px;margin:0 0 16px}
${sale} .page-title h1{font-size:28px;line-height:36px;font-weight:750;letter-spacing:-.04em}
${sale} .page-title button{color:#315de6;font-size:14px;padding:0 4px;min-height:44px}
${sale} [data-purchase-form],${sale} .sale-content{display:flex;flex-direction:column;gap:16px;margin:0}
${sale} .ops-select-field{display:grid;gap:8px;margin:0}
${sale} :is(.ops-select-field>span:first-child,[role=radiogroup] h2){font-size:16px;line-height:24px;color:inherit;font-weight:650}
${sale} .order-toolbar-trigger{min-height:48px;border-radius:12px;width:100%;padding:12px 16px;gap:8px}
${sale} .ui-quantity-label{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
${sale} .sale-preview{display:flex;align-items:center;justify-content:space-between;gap:12px;border-radius:16px;background:#f2f6fe;padding:20px}
${sale} .sale-preview h2{font-size:14px;line-height:20px;font-weight:600}
${sale} [data-purchase-status][role=alert]:not(.sr-only){padding:12px 16px;background:#fff3f3;color:#b4253c;border-radius:12px;font-size:14px;line-height:20px;margin-bottom:12px}
${sale} .sale-content [data-purchase-status][role=alert]{margin-bottom:0}
${sale} .sale-unit{display:block;font-weight:750;letter-spacing:-.04em;font-size:24px;line-height:32px;margin:4px 0}
${sale} :is(.sale-preview p,.sale-minimum,[role=radiogroup]+p,.sale-summary>span:last-child,.sale-bill p,[data-purchase-detail]>span){color:#59687d;font-size:14px;line-height:20px}
${sale} .sale-tray{display:grid;flex:0 0 auto;grid-template-columns:repeat(3,24px);grid-template-rows:repeat(2,24px);position:relative;isolation:isolate;transform:rotate(-8deg);margin:4px 4px 8px 0}
${sale} .sale-tray i{display:block;width:24px;height:32px;background:radial-gradient(ellipse at 32% 28%,#ffefd3 4%,#f4bb79 52%,#cc7a43 90%);border-radius:52% 52% 48% 48% / 64% 64% 36% 36%;box-shadow:0 4px 8px #71310024}
${sale} .sale-tray:after{content:"";position:absolute;inset:80% -4px -12px;border-radius:4px 4px 12px 12px;background:linear-gradient(#9aafe2,#728ac1);box-shadow:0 8px 12px #2339731f}
${sale} .sale-count{display:grid;gap:8px;grid-template-columns:1fr}
${sale} .sale-quantity{display:grid;grid-template-columns:48px minmax(0,1fr) 48px;align-items:center;gap:8px}
${sale} .sale-quantity .field{margin:0;min-width:0}
${sale} .sale-quantity>.btn{font-size:24px;border-radius:12px;min-height:48px;padding:0;font-weight:500}
${sale} .sale-quantity input{appearance:textfield}
${sale} .sale-quantity input::-webkit-inner-spin-button{appearance:none}
${sale} .sale-invalid{color:#c73240}
${sale} [role=radiogroup]{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:4px 0 0}
${sale} [role=radiogroup] h2{grid-column:1/-1}
${sale} .check-row{display:flex;align-items:center;justify-content:center;min-height:52px;border:1px solid #d9dfe8;border-radius:12px;margin:0;gap:8px;padding:8px;cursor:pointer;font-size:15px;font-weight:600}
${sale} .check-row:has(input:checked){background:#f1f5ff;color:#2854dc;border-color:#315de6;box-shadow:inset 0 0 0 1px #315de6}
${sale} [role=radiogroup]+p{margin-top:-8px}
${sale} .sale-summary{display:grid;grid-template-columns:1fr auto;gap:4px;align-items:center;border-top:1px solid #e3e8ef;padding-top:16px;font-weight:650;font-size:16px}
${sale} .sale-summary strong{font-size:24px;line-height:32px;letter-spacing:-.04em;font-weight:750;font-variant-numeric:tabular-nums}
${sale} .sale-confirmed strong{color:#2854dc}
${sale} .sale-summary>span:last-child{grid-column:1/-1;text-align:right;font-weight:500}
${sale} :is(.mf-actions,.sale-content>.btn){margin:0;display:flex;gap:8px;flex-wrap:wrap}
${sale} .mf-actions .btn{flex:1;min-width:112px}
${sale} :is([data-purchase-confirm],[data-purchase-card]){width:100%;min-height:56px;border-radius:16px;font-size:17px}
${sale} .sale-checkout{padding-top:0;margin:0}
${sale} .sale-history{margin-top:8px;border-top:1px solid #e3e8ef;padding-top:12px}
${sale} summary{padding:12px 0;cursor:pointer;color:#52637b;font-weight:600}
${sale} .sale-bill{padding:24px 20px;background:#eff5ff;border-radius:16px}
${sale} .sale-bill>span{display:block;font-weight:700;color:#284fc5;font-size:20px;line-height:28px;letter-spacing:-.04em;margin-bottom:8px}
${sale} .sale-bill[data-state=PAID]{background:#eaf9f4}
${sale} .sale-bill[data-state=PAID]>span{color:#117258}
${sale} [data-purchase-detail]{border:1px solid #e2e8ed;border-radius:16px;padding:20px;margin:0;box-shadow:none}
${sale} [data-purchase-detail] h2{font-size:18px;line-height:28px;margin-bottom:4px}
${sale} [data-purchase-detail] dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:16px;margin-top:16px;border-top:1px solid #edf0f4;padding-top:16px;font-size:15px}
${sale} [data-purchase-detail] dt{color:#617387}
${sale} [data-purchase-detail] dd{font-weight:600;text-align:right;overflow-wrap:anywhere}
${sale} .sale-empty{display:flex;flex-direction:column;text-align:center;align-items:center;margin-top:48px}
${sale} .sale-empty h2{font-size:22px;line-height:32px;font-weight:700;margin:20px 0 8px}
${sale} .sale-empty p{font-size:15px;line-height:24px;color:#617387;margin:0 0 24px;max-width:240px}
${sale} .sale-empty .btn{width:min(280px,100%);margin-top:8px;min-height:48px}
${sale} .sale-glyph{display:grid;place-items:center;width:64px;height:64px;border-radius:50%;color:#315de6;background:#edf3ff;font-size:36px;font-weight:700}
${sale} .sale-skeleton{display:grid;gap:16px}
${sale} .sale-skeleton>div{border-radius:12px;background:#edf1f7;height:56px}
${sale} .sale-skeleton>div:nth-child(2){height:120px}
${sale} .sale-skeleton>div:nth-child(4){height:80px}
@media(prefers-reduced-motion:no-preference){${sale} .sale-skeleton{animation:sale-pulse 1s ease-in-out infinite alternate}}
@keyframes sale-pulse{to{opacity:.52}}
@media(max-width:360px){${sale}{padding-inline:16px}${sale} .sale-preview{padding:16px}${sale} .sale-tray{transform:scale(.84) rotate(-8deg)}}
`;
