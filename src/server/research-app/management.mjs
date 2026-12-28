const screenTitles = {'delivery-schedule':'납품 일정','payment-settlements':'결제 및 정산'};
const purchaseStates = {AWAITING_CASH:'입금 대기',AWAITING_CARD:'결제 대기',PAID:'결제 완료',DISPATCHED:'배송 중',RECEIVED:'수령 완료',CANCELLED:'취소'};
const settlementStates = {SETTLEMENT_REVIEW:'정산 검토 대기',SETTLEMENT_REVIEWED:'정산 검토 완료'};
const methodName = method => ({cash:'계좌이체',card:'카드'}[method] || '미확인');
const money = amount => Number.isFinite(amount) ? new Intl.NumberFormat('ko-KR').format(amount)+'원' : '미확인';
const dayOf = raw => /^\d{4}-\d{2}-\d{2}/.test(raw || '') ? raw.slice(0,10) : '';
const dateLabel = date => date ? date.replaceAll('-','.') : '납품일 미정';
// A summary may only address records returned by its own account's body.
// Keep the selection out of the URL, browser history and HTML attributes.
const managementBodies=new WeakMap();

export function ordersForDelivery(purchases) {
  const appointments = [];
  for (const order of purchases) {
    if(order.status === 'CANCELLED') continue;
    const lines=order.lines?.length ? order.lines : [order];
    const occurrences=new Map();
    for(const line of lines){
      const product=line.productName || line.product || order.product;
      const quantity=line.quantity ?? line.deliveryQty ?? order.quantity,day=dayOf(line.serviceDate || order.serviceDate);
      const identity=JSON.stringify([order.id,day,line.lineId ?? line.id ?? [product,quantity]]);
      const index=occurrences.get(identity)||0;occurrences.set(identity,index+1);
      appointments.push({order,product,quantity,day,key:identity+':'+index});
    }
  }
  appointments.sort((a,b)=>(a.day || '9999').localeCompare(b.day || '9999') || a.order.id.localeCompare(b.order.id));
  return appointments;
}
function ui(doc) {
  const el=(tag,label,cls)=>{
    const node=doc.createElement(tag);if(label!==undefined)node.textContent=label;if(cls)node.className=cls;return node;
  };
  const button=(label,act)=>{const b=el('button',label,'btn secondary');b.type='button';b.addEventListener('click',act);return b;};
  const status=(text)=>{const p=el('p',text,'mgmt-status');p.setAttribute('role','status');return p;};
  const facts=entries=>{
    const dl=el('dl',undefined,'mgmt-facts');
    for(const [key,value] of entries){if(value===null||value===undefined||value==='')continue;const row=el('div');row.append(el('dt',key),el('dd',String(value)));dl.append(row);}
    return dl;
  };
  const record=(title,badge,expanded)=>{
    const item=el('details',undefined,'mgmt-row'),head=el('summary');
    head.append(el('strong',title),el('span',badge,'mgmt-badge'));item.append(head);item.open=expanded;return item;
  };
  return {el,button,status,facts,record};
}
function mount({container,screen,adapter,navigate,signal,preview},compact) {
  if(!screenTitles[screen] || !container?.ownerDocument || typeof adapter?.request!=='function')throw Error('MANAGEMENT_CONTEXT_REQUIRED');
  const doc=container.ownerDocument,life=new doc.defaultView.AbortController();
  const {el,button,status,facts,record}=ui(doc);
  const root=el('section',undefined,compact?'mgmt-summary':'mgmt-page');root.setAttribute('aria-label',screenTitles[screen]);container.replaceChildren(root);
  const isDelivery=screen==='delivery-schedule';
  const dispose=()=>{
    if(managementBodies.get(adapter)?.root===root)managementBodies.delete(adapter);
    life.abort();signal?.removeEventListener('abort',dispose);root.remove();
  };
  if(signal?.aborted){dispose();return dispose;}signal?.addEventListener('abort',dispose,{once:true});
  if(!compact)root.append(el('h1',screenTitles[screen]));
  const payments=el('section'),cases=el('section');
  root.append(payments);if(!isDelivery)root.append(cases);
  const alive=()=>!life.signal.aborted && root.parentNode===container;
  const recordKeys=new WeakMap();
  let nextCases=null,focusedKind=null;
  async function open(kind,key,depth=1){
    if(!alive()||!navigate)return;
    const prior=managementBodies.get(adapter);
    if(await navigate({screen,state:isDelivery?'detail':'list'})===false)return;
    const body=managementBodies.get(adapter);
    if(body?.screen===screen&&body.root.ownerDocument===doc)await body.reveal(kind,key,body===prior,depth);
  }
  async function reveal(kind,key,retained,depth){
    const section=kind==='settlements'?cases:payments;
    const active=()=>alive()&&managementBodies.get(adapter)?.root===root;
    if(!active())return;
    let target=section;
    if(key!=null){
      focusedKind=kind;
      await (section===cases?casesReady:ordersReady);
      if(!active())return;
      // A retained page may predate the panel. Re-read through the scoped
      // adapter before choosing a row, including after an account change.
      if(retained)await (section===cases?loadCases():loadPurchases());
      if(!active())return;
      const match=()=>[...section.querySelectorAll('details')].find(row=>recordKeys.get(row)===key);
      // A removed record should not force a scan of the whole account.
      for(let page=1;section===cases&&page<depth&&!match()&&nextCases;page++){
        await nextCases();
        if(!active())return;
      }
      const selected=match();
      for(const row of root.querySelectorAll('details'))row.open=row===selected;
      if(selected)target=selected.querySelector('summary');
      else if(!section.querySelector('[role=status]'))section.append(status('선택한 내역을 찾을 수 없어요.'));
    }
    if(target===section)target.tabIndex=-1;
    target.focus({preventScroll:true});
    target.scrollIntoView?.({block:'start',behavior:'instant'});
  }
  function addOrderLink(row,order) {
    if(!navigate)return;
    const actions=el('div',undefined,'mgmt-actions');
    actions.append(button('주문 상세',()=>{adapter.selectedPurchaseId=order.id;navigate({screen:'store-purchase',state:'select'});}));row.append(actions);
  }
  function failure(target,retry,error) {
    const text=error.status===403||error.status===401 ? (error.userMessage||'이 계정으로 확인할 수 없어요.') : '내역을 불러오지 못했어요.';
    const group=el('div');group.append(status(text));if(error.status!==403&&error.status!==401)group.append(button('다시 시도',()=>{group.remove();retry();}));target.append(group);
  }
  async function loadPurchases() {
    payments.replaceChildren();if(!compact)payments.append(el('h2',isDelivery?'주문별 납품일':'결제 내역'));
    const loading=status('불러오는 중이에요.');payments.append(loading);
    try{
      const result=await adapter.request('/purchases',null,life.signal);if(!alive())return;loading.remove();
      const orders=result.items || [];
      if(isDelivery) {
        const dated=ordersForDelivery(orders);
        if(compact){
          const today=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
          const upcoming=dated.filter(d=>d.day>=today && d.order.status!=='RECEIVED');
          if(preview)return preview({el,button,target:payments,open,kind:'delivery',count:upcoming.length,
            rows:upcoming.slice(0,2).map(d=>[dateLabel(d.day),d.product||'주문 상품',d.key])});
          if(upcoming.length){const next=upcoming[0];payments.append(el('strong',dateLabel(next.day)),el('p',next.product||'주문 상품'));}
          else payments.append(status('예정된 납품이 없어요.'));
          return;
        }
        let lastDay=null;
        for(const [index,entry] of dated.entries()){
          if(entry.day!==lastDay){payments.append(el('h3',dateLabel(entry.day),'mgmt-date'));lastDay=entry.day;}
          const row=record(entry.product||'주문 상품',purchaseStates[entry.order.status]||'상태 미확인',index===0);
          recordKeys.set(row,entry.key);
          row.append(facts([['주문 번호',entry.order.id],['수량',entry.quantity],['출고처',entry.order.shipmentOrigin],['운송장',entry.order.tracking]]));
          addOrderLink(row,entry.order);payments.append(row);
        }
        if(!dated.length)payments.append(status('등록된 납품 일정이 없어요.'));
      }else if(compact){
        const waiting=orders.filter(o=>['AWAITING_CASH','AWAITING_CARD'].includes(o.status));
        if(preview)return preview({el,button,target:payments,open,kind:'payments',count:waiting.length,
          rows:waiting.slice(0,2).map(o=>[o.product||'주문 상품',money(o.total),o.id])});
        payments.append(facts([['결제 대기',waiting.length+'건']]));
      }else{
        for(const [index,order] of orders.entries()){
          const row=record(order.product||'주문 상품',purchaseStates[order.status]||'상태 미확인',index===0&&focusedKind!=='settlements');
          recordKeys.set(row,order.id);
          row.append(facts([['주문 번호',order.id],['결제 수단',methodName(order.paymentMethod)],['주문 금액',money(order.total)],['결제 금액',money(order.paid)],...(order.refunded ? [['환불 금액',money(order.refunded)]] : [])]));
          addOrderLink(row,order);payments.append(row);
        }
        if(!orders.length)payments.append(status('결제 내역이 없어요.'));
      }
    }catch(error){if(alive()){loading.remove();failure(payments,loadPurchases,error);}}
  }
  async function loadCases(cursor='',seen=new Set()) {
    if(!cursor){nextCases=null;cases.replaceChildren();if(!compact)cases.append(el('h2','정산 검토'));}
    const loading=status('불러오는 중이에요.');cases.append(loading);
    try{
      if(compact){
        const data=await adapter.roleRequest('?settlements=summary',null,life.signal);
        if(!alive())return;loading.remove();
        const count=Number.isSafeInteger(data.pending)?data.pending:(data.cases || []).filter(item=>item.kind==='delivery' && item.state==='SETTLEMENT_REVIEW').length;
        if(preview){
          const rows=[],seen=new Set();let page=data,depth=1;
          // The summary endpoint owns the count. Pull only enough member-scoped
          // pages to show two pending items, never re-counting completed reviews.
          while(rows.length<Math.min(count,2)){
            if(!page.cases)page=await adapter.roleRequest('?settlements=1&context=1',null,life.signal);
            if(!alive())return;
            for(const entry of page.cases||[]){
              if(entry.kind!=='delivery'||entry.state!=='SETTLEMENT_REVIEW'||seen.has(entry.id))continue;
              seen.add(entry.id);rows.push([entry.businessName||entry.site_id||'정산 내역',dayOf(entry.updated_at)||entry.settlement_id||entry.id,entry.id,depth]);
              if(rows.length>=2)break;
            }
            if(!page.next||seen.has('after:'+page.next)||rows.length>=Math.min(count,2))break;
            seen.add('after:'+page.next);depth++;
            page=await adapter.roleRequest('?settlements=1&context=1&after='+encodeURIComponent(page.next),null,life.signal);
          }
          if(alive())return preview({el,button,target:cases,open,kind:'settlements',count,rows});
          return;
        }
        cases.append(facts([['정산 검토 대기',count+'건'+(!Number.isSafeInteger(data.pending)&&data.next?' 이상':'')]]));return;
      }
      const data=await adapter.roleRequest('?settlements=1&context=1'+(cursor?'&after='+encodeURIComponent(cursor):''),null,life.signal);
      if(!alive())return;loading.remove();
      for(const item of data.cases || []){
        if(item.kind!=='delivery' || !settlementStates[item.state] || seen.has(item.id))continue;
        seen.add(item.id);
        const row=record(item.businessName || item.site_id || '정산 내역',settlementStates[item.state],false);
        recordKeys.set(row,item.id);
        row.append(facts([['검토 번호',item.settlement_id || item.id],['주문 번호',item.order_id],['갱신일',dayOf(item.updated_at)]]));cases.append(row);
      }
      if(data.next && data.next>cursor){
        const more=button('정산 내역 더 보기',()=>nextCases?.());cases.append(more);
        nextCases=()=>{nextCases=null;more.remove();return loadCases(data.next,seen);};
      }else if(!seen.size)cases.append(status('정산 검토 내역이 없어요.'));
    }catch(error){if(alive()){loading.remove();failure(cases,()=>loadCases(cursor,seen),error);}}
  }
  const ordersReady=loadPurchases(),casesReady=isDelivery?null:loadCases();
  if(!compact)managementBodies.set(adapter,{root,screen,reveal});
  dispose.ready=Promise.all(isDelivery?[ordersReady]:[ordersReady,casesReady]);
  return dispose;
}
export function mountResearchManagement(options) {return mount(options,false);}
export function mountManagementSummary(options) {return mount(options,true);}

export const managementCss = `
.mgmt-page,.mgmt-summary{color:var(--text,#172433);min-width:0;font-family:inherit}
.mgmt-page{box-sizing:border-box;width:min(100%,680px);margin-inline:auto;padding:20px 20px 48px}
.mgmt-page h1{font-size:26px;font-weight:750;line-height:1.3;margin:0 0 4px}
.mgmt-page h2{font-size:19px;line-height:1.35;margin:0 0 4px}.mgmt-page>section+section{margin-top:24px}
.mgmt-date{margin:8px 0 0;font-size:15px;line-height:1.45}.mgmt-row{border-bottom:1px solid #e4e9ef}
.mgmt-row>summary{display:flex;gap:8px;align-items:center;min-height:64px;cursor:pointer;list-style:none}
.mgmt-row>summary::-webkit-details-marker{display:none}.mgmt-row>summary:after{content:'';flex:none;width:7px;height:7px;border-right:2px solid #66788c;border-bottom:2px solid #66788c;transform:rotate(45deg);margin:0 4px 4px}
.mgmt-row[open]>summary:after{transform:rotate(225deg);margin-bottom:-3px}
.mgmt-row>summary strong{margin-right:auto;overflow-wrap:anywhere;font-size:15px}.mgmt-badge{background:#edf2ff;color:#2c4fbb;border-radius:20px;padding:4px 9px;font-size:12px;white-space:nowrap}
.mgmt-facts{display:grid;gap:9px;padding:14px;margin:0;background:#f5f7fa;border-radius:12px;font-size:13px;line-height:1.45}
.mgmt-facts>div{display:flex;gap:12px;align-items:baseline;justify-content:space-between}.mgmt-facts dt{color:#526579}.mgmt-facts dd{margin:0;font-weight:650;text-align:right;overflow-wrap:anywhere;min-width:0}
.mgmt-page .mgmt-facts dt,.mgmt-summary .mgmt-facts dt{flex:none;white-space:nowrap}
.mgmt-page .mgmt-facts dd,.mgmt-summary .mgmt-facts dd{word-break:keep-all}
#order-single .mgmt-summary .mgmt-facts{display:grid;grid-template-columns:minmax(0,1fr);width:100%}
#order-single .mgmt-summary .mgmt-facts>div,#order-single .mgmt-page .mgmt-facts>div{min-width:0}
#order-single .mgmt-page .mgmt-facts{display:grid;grid-template-columns:minmax(0,1fr)}
#order-app-page .mf-inline-tabs [aria-current=page]{color:var(--blue,#315de6);font-weight:700;box-shadow:inset 0 -2px currentColor}
.mgmt-actions{display:flex;justify-content:flex-end;padding:8px 0 12px}.mgmt-actions button{min-height:44px}.mgmt-status{font-size:14px;color:#526579;margin:12px 0}
.mgmt-summary{display:grid;gap:6px}.mgmt-summary p{margin:4px 0}.mgmt-summary .mgmt-facts{background:none;padding:5px 0}
.mgmt-business.product-panel-body{display:block;width:min(100%,680px);box-sizing:border-box;margin-inline:auto;padding:20px 20px 48px;overflow:visible;color:var(--text,#172433)}
.mgmt-business .business-layout{display:block;padding:0;margin:0}.mgmt-business [hidden]{display:none!important}
.mgmt-business .business-layout>.ops-panel{margin:0;padding:0;border:0;box-shadow:none;background:transparent}
.mgmt-business h1,.mgmt-business h2{margin:0 0 18px;color:inherit;font-size:24px;line-height:1.3}.mgmt-business h1 small{font-size:13px;vertical-align:middle;color:#526579;font-weight:600}
.mgmt-business .business-tools{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:12px 0}
.mgmt-business .business-tools .btn{min-height:42px;font-size:14px;max-width:100%}.mgmt-business .business-card.btn{display:flex;flex-flow:column;align-items:flex-start;justify-content:center;gap:4px;text-align:left;white-space:normal;overflow-wrap:anywhere;width:100%;min-height:62px;margin-top:7px;padding:12px 15px;background:#f5f7fa;border:none;border-radius:12px}.mgmt-business .business-card strong{font-size:15px}.mgmt-business .business-card span,.mgmt-business-status{font-size:13px;color:#526579}
.mgmt-business .directory-bar,.mgmt-business .directory-item{display:flex;align-items:center;gap:8px;min-width:0}
.mgmt-business .directory-bar{margin:16px 0 12px}
.mgmt-business .directory-bar .btn{flex:none;min-height:42px;color:#315de6}
.mgmt-business .directory-field{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin-top:8px;margin-bottom:15px}
.mgmt-business .directory-field-label{font-weight:650;color:#1a2632;font-size:14px;margin-top:15px}
.mgmt-business :is(.directory-bar,.directory-field,.directory-move) :is(input,select){width:100%;min-width:0;max-width:100%;min-height:44px;box-sizing:border-box;padding:9px 10px;border:1px solid #ccd7e2;border-radius:10px;color:#243243;background:#fff;font:inherit;font-size:15px;text-overflow:ellipsis}
.mgmt-business .directory-item{border-radius:12px;background:#f5f7fa;padding-right:8px;margin:8px 0}
.mgmt-business .directory-item .business-card.btn{flex:1;min-width:0;margin:0;background:transparent;height:auto;overflow-wrap:anywhere}
.mgmt-business .directory-item .business-card :is(strong,span){max-width:100%;white-space:normal;overflow-wrap:anywhere;text-align:left}
.mgmt-business .directory-item .business-card .directory-location{font-size:12px;color:#315de6;font-weight:600}
.mgmt-business .directory-move-action{color:#315de6;background:#fff;min-height:40px;padding:0 12px;flex:none;border:0;border-radius:10px;font:inherit;font-size:14px;font-weight:650;cursor:pointer}
.mgmt-business .directory-hint{font-size:14px;line-height:1.5;margin:0 0 12px;color:#526579}
.mgmt-business .directory-move h2{font-size:19px;margin:24px 0 12px}
.mgmt-business .directory-move .business-tools{justify-content:flex-end;gap:10px;margin-top:22px}
.mgmt-business .directory-move .business-tools>.btn{flex:1}
.mgmt-business .directory-move .directory-field-label:has(+.directory-field select[hidden]){display:none}
.mgmt-business .directory-move .directory-field:has(select[hidden]){margin-top:14px}
@media(forced-colors:none){.mgmt-business :is(.directory-move-action,.directory-filter,.directory-field select,.directory-move select):focus-visible{outline:none}}
.mgmt-business .field{max-width:100%}.mgmt-business form .business-tools:last-of-type{justify-content:flex-end}
.ds .avatar-field{display:flex;gap:14px;align-items:center;flex-wrap:wrap;margin:18px 0}
.ds .avatar-field button{background:none;border:0;display:inline-flex;align-items:center;gap:12px;color:#345ce3;font:inherit;font-weight:650;font-size:14px;padding:0}
.ds .avatar-field button+button{color:#657188}.ds .avatar-field button[hidden],.ds .avatar-field small:empty{display:none}
.ds .avatar-field button span,.ds .mgmt-business .site-sign{width:58px;height:58px;background:#eef3ff;color:#345de1;display:grid;place-items:center;border-radius:18px;overflow:hidden}
.ds .avatar-field button img,.ds .mgmt-business .site-sign img{width:100%;height:100%;object-fit:cover}
.ds .mgmt-business .directory-item{padding:4px 10px 4px 2px;margin:12px 0;border:1px solid #e6eaf1;border-radius:20px;background:white;box-shadow:0 3px 14px #1e355307}
.ds .mgmt-business .directory-item .business-card.btn{display:grid;grid-template-columns:50px minmax(0,1fr);gap:3px 14px;padding:14px 10px;justify-items:start;text-align:left;line-height:1.35;border:0}
.ds .mgmt-business .business-card .site-sign{grid-area:1/1/4;align-self:center;width:50px;height:50px;font-size:21px;border-radius:15px}
.ds .mgmt-business .business-card>strong{font-size:17px;color:#1c263a;white-space:normal}
.ds .mgmt-business .business-card>span:last-child{color:#697389;font-size:13px;line-height:1.5}
.ds .mgmt-business .directory-move-action{font-size:13px;border-radius:10px;background:#f4f7fc;min-height:36px;padding:0 10px}
.ds .mgmt-business .order-toolbar-field{min-width:0;flex:1;width:100%}.ds .mgmt-business .order-toolbar-trigger{width:100%;background:#f6f8fb;display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:48px;border:0;padding:0 14px;border-radius:12px;font-size:15px}
.ds .mgmt-business .order-toolbar-trigger span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ds .mgmt-business .order-toolbar-trigger svg{flex:none}
.ds .mgmt-business form .field{margin:10px 0;width:100%;display:block}.ds .mgmt-business .business-tools{gap:8px}.ds .mgmt-business .business-tools .btn{border-radius:12px;font-weight:600}
.ds .store-empty{padding:52px 20px;text-align:center;background:#f6f8fc;border-radius:22px;margin-top:24px;word-break:keep-all}.ds .store-empty p{font-size:14px;line-height:1.6;color:#68758a}
/* The registration date uses the 180px picker. Keep the selected day inside its highlight. */
.ds .opening-date-sheet .wheel-column.r3-wheel{height:100%!important;min-height:0}
@media(forced-colors:none){.ds .opening-date-sheet .wheel-column.r3-wheel:focus-visible{outline:revert}}
.ds .business-page .business-fields{gap:12px}.ds .business-page .business-fields :is(.field,.business-combobox,.opening-date){margin:0;min-height:0}
.ds .business-page .business-fields .field-message:empty,.ds .business-page .business-fields .field-help:empty{display:none}
@media(max-height:808px){
  /* Keep the dial beside the title and its open actions clear of the brand. */
  #order-single:has(#order-app-page:not([hidden]) .business-page .business-fields) > .research-quick{
    position:absolute;top:144px;bottom:auto;right:calc(var(--dial-right) + 64px);z-index:61
  }
}
.ds .business-page.business-outcome :is(.verification-mark,.business-message.info){display:flex;align-items:center;justify-content:center;flex-direction:column;width:100%;height:auto;box-sizing:border-box;padding:36px 18px;gap:16px;background:#f2f6ff;color:#243963;font-size:17px;font-weight:650;word-break:keep-all;line-height:1.55;text-align:center;border-radius:22px;white-space:pre-line}
.ds .business-page.business-outcome :is(.verification-mark,.business-message.info) svg{display:block;width:48px;height:48px;color:#335fe9}
.ds .business-page.retry-outcome .business-message.info{background:#f6f8fc}
#order-app-page .quote-company{width:100%;height:auto;min-height:0;padding:12px 0 max(18px,env(safe-area-inset-bottom));display:block;overflow:visible}
#order-app-page .quote-company footer{text-align:center;display:block}
#order-app-page .quote-company footer button{border:0;background:transparent;color:#62708a;font-size:13px;display:inline-flex;align-items:center;gap:4px;height:40px}
#order-app-page .quote-company .ob-shade{position:fixed;inset:0;z-index:450}

.ds .mgmt-business form .ui-phone-shell{display:flex;align-items:center;gap:6px;max-width:100%;width:100%;padding:0 15px;box-sizing:border-box;border-radius:14px;background:#f2f4f7;min-height:56px}
.ds .mgmt-business form .ui-phone-shell input.ui-phone-part{flex:1;min-width:0;width:25%;padding:0;border:0;border-radius:0;background:transparent;text-align:center;box-shadow:none}
.ds .mgmt-business .ui-phone-shell :is([hidden],input[hidden]){display:none!important}
.ds .mgmt-business form .ui-phone-shell:focus-within{outline:2px solid #345ce4;background:white}
.ds .mgmt-business form .field>span:first-child{display:block;margin:0 0 6px;font-weight:600;font-size:14px;color:#354155}
.ds .mgmt-business form .field{margin:16px 0}
.ds .mgmt-business form :is(h2,[data-business-ref=business-title]){font-size:24px;margin:0 0 20px}
.review-workspace,.review-permission{padding:22px;margin:auto;max-width:780px;color:#1c2a41;word-break:keep-all;line-height:1.62;background:white;box-sizing:border-box}
.review-permission{width:min(92vw,420px);border:0;border-radius:20px;max-height:92dvh}
.review-permission::backdrop{background:#0e192776;backdrop-filter:blur(8px)}
.review-permission.image-view{width:min(94vw,980px)}.review-permission img{display:block;width:100%;margin-top:14px}
.review-permission form>div{display:flex;gap:10px}.review-permission form .btn{flex:1}
.review-workspace h1{font-size:25px}.review-workspace h2,.review-permission h2{font-size:19px}
.review-workspace p,.review-permission p{font-size:14px;margin:8px 0 14px;color:#5d6a7e;overflow-wrap:anywhere}
.review-workspace :is(button,select,textarea){background:#eef3ff;color:#254dd3;border:0;border-radius:12px;padding:11px 14px;font:inherit;font-size:14px;margin:4px 6px 4px 0}
.review-workspace textarea{width:100%;box-sizing:border-box;min-height:96px;resize:vertical;background:#f3f5f9;color:inherit}
.review-workspace .meter-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;margin-top:24px}
.review-workspace .meter-tiles section,.review-workspace article>div{background:#f5f7fa;padding:16px;border-radius:16px;margin:8px 0}
.review-workspace strong{display:block;font-size:17px;overflow-wrap:anywhere}.review-workspace article{padding:16px 0;border-top:1px solid #e3e7ed}

`;
