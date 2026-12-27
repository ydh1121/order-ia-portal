import {ordersForDelivery} from './management.mjs';
import {mountToolbarSelect} from './toolbar-select.mjs';
import {ui,orderStates,labels,money,today,dayLabel,enableSharing} from './customer-core.mjs';
import {customerOrderExample,consultationExample,reviewDeliveries,shiftDay,readRecurringRequest,rememberRecurringRequest} from './customer-fixture.mjs';

export function isCustomerSurface({screen,state},inspection){
  return screen==='customer-orders'&&!['list','loading'].includes(state)||screen==='order-detail'||screen==='delivery-schedule'&&(state!=='detail'||inspection)||
    screen==='trade-documents'&&state!=='list'||screen==='consultation'&&state!=='choose';
}

// The existing product owner's select and document reader stay authoritative.
// Mount the common menu after its options arrive. No duplicate account read.
export function mountDocumentList(shell,{bindToolbarMenu,signal,review,navigate}){
  const doc=shell.ownerDocument,win=doc.defaultView,{el,icon,box,style,btn}=ui(doc);
  const ops=shell.querySelector('[data-purchase-operations]'),select=ops.querySelector('[data-order-select]');
  const status=shell.querySelector('[data-order-status]'),open=ops.querySelector('[data-order-documents-open]');
  const receipt=ops.querySelector('[data-order-documents]');
  shell.classList.add('customer','cu-library');shell.prepend(style());
  const actions=shell.querySelector('.research-merchant-actions');
  actions.removeAttribute('style');
  const upload=actions.querySelector('button');upload.className='cu-plain';upload.prepend(icon('doc'));
  shell.querySelector('.page-title').append(actions);
  const title=el('h2','','주문별 문서');
  const count=el('span','cu-count');
  const heading=box('cu-bar',title,count);
  ops.before(heading);
  const hint=el('p','cu-note','주문을 선택해 견적서와 영수증 발급 상태를 확인하세요.');
  heading.before(hint);
  const issued=el('dd');
  issued.setAttribute('role','status');
  ops.querySelector('[data-order-form] dl').append(el('dt','','영수증'),issued);
  receipt.querySelector('h2').textContent='견적서';
  open.classList.replace('secondary','primary');
  const print=btn('인쇄하기',()=>win.print());
  const share=enableSharing(receipt);
  const controls=box('cu-actions',print,share);
  receipt.append(controls);
  if(review){
    const display=state=>()=>navigate({screen:'trade-documents',state});
    receipt.append(box('cu-group',el('p','cu-note','열람용 예시 · 증빙으로 사용할 수 없어요.'),box('cu-actions',btn('거래명세서',display('statement')),btn('계산서',display('tax')))));
  }
  let release,items=[];
  const sync=()=>{
    const loaded=!ops.hidden&&select.options.length>0&&!ops.querySelector('form').inert;
    const item=loaded&&items.find(order=>order.id===select.value);
    const allowed=item&&(!Array.isArray(item.actions)||item.actions.includes('documents'));
    // Only a receipt reference from the order owner confirms issuance.
    // The document reader remains authoritative for the payment details.
    const hasReceipt=allowed&&item.receiptId;
    const label=hasReceipt?'견적서와 영수증 보기':'견적서 보기';
    if(open.textContent!==label)open.textContent=label;
    if(!allowed&&!open.disabled)open.disabled=true;
    const state=!item?'':!allowed?'열람 권한 없음':hasReceipt?'발급 완료':
      ['AWAITING_CASH','AWAITING_CARD'].includes(item.status)?'결제 확인 후 열람 가능':'문서에서 확인';
    if(issued.textContent!==state)issued.textContent=state;
    count.textContent=loaded?select.options.length+'건':'';
    heading.hidden=hint.hidden=!loaded;
    status.classList.toggle('sr-only',loaded&&(!status.textContent||status.textContent==='저장된 주문 정보입니다.'));
    if(loaded&&!release){
      select.setAttribute('aria-label','주문 선택');
      release=mountToolbarSelect(select,bindToolbarMenu,'customer-order-documents');
    }
    // A slow response to the previous selection must never label this order.
    if(!receipt.hidden&&(!allowed||receipt.querySelector('[data-document-id]').textContent!==select.value))receipt.hidden=true;
    if(receipt.hidden)share.clear();
  };
  // A retry or a new selection must not retain the prior read's alert or paper.
  const resetRead=()=>{
    if(!receipt.hidden)receipt.hidden=true;
    if(status.getAttribute('role')==='alert'){
      status.textContent='';status.classList.remove('field-error');status.setAttribute('role','status');
    }
  };
  const observer=new win.MutationObserver(changes=>{
    sync();
    // The reader disables its button while loading. Never scroll a stale result or interrupt another field.
    if(!receipt.hidden&&changes.some(change=>change.target===receipt)&&
      (doc.activeElement===open||doc.activeElement===doc.body))receipt.scrollIntoView?.({block:'nearest'});
  });
  open.addEventListener('click',resetRead,{signal});
  ops.addEventListener('change',()=>{resetRead();sync();},{signal});
  observer.observe(open,{attributes:true,attributeFilter:['disabled']});
  observer.observe(ops,{attributes:true,attributeFilter:['hidden','inert']});
  observer.observe(select,{childList:true});observer.observe(receipt,{attributes:true,attributeFilter:['hidden']});
  observer.observe(status,{childList:true});sync();
  signal.addEventListener('abort',()=>{observer.disconnect();release?.();},{once:true});
  return orders=>{
    items=orders;
    const counts=new Map();
    const summaries=orders.map(item=>{
      const state=item.status==='PAID'?'결제 완료':labels[orderStates[item.status]];
      const label=[dayLabel(item.createdAt||item.serviceDate,true),(item.quantity??item.trays)+'판',money(item.total),state].filter(Boolean).join(' · ');
      counts.set(label,(counts.get(label)||0)+1);
      return label;
    });
    for(const [index,label] of summaries.entries()){
      const option=select.options[index];
      option.textContent=counts.get(label)>1?label+' · '+option.value:label;
    }
  };
}

// Scope support replies to the buyer and balance. Never write a payment marker into an order.
const paymentChecks=new WeakMap();

export function mountCustomerOperations(page,route,{adapter,navigate,signal,review=false,inspect=review}){
  const doc=page.ownerDocument,win=doc.defaultView,life=new win.AbortController();
  const {el,btn,box,facts,icon,style}=ui(doc);
  const {screen,state}=route;
  const sample=review&&adapter.fixture?.inspect().source.kind==='dummy';
  const root=el('section','customer cu-page');
  root.dataset.customerScreen=screen;root.dataset.customerState=state;
  page.replaceChildren(style(),root);
  const dispose=()=>{life.abort();root.remove();signal?.removeEventListener('abort',dispose);};
  if(signal?.aborted){dispose();return dispose;}
  signal?.addEventListener('abort',dispose,{once:true});
  const alive=()=>!life.signal.aborted&&root.parentNode===page;
  const go=(screen,state)=>()=>navigate({screen,state});
  const home=go('store-home','normal'),orders=go('customer-orders','list'),documents=go('trade-documents','list');
  const booking=go('consultation','choose');
  const action=(label,run)=>btn(label,run,'primary');
  const note=message=>el('p','cu-note',message);
  const group=(...children)=>box('cu-group',...children);
  const row=(...children)=>box('cu-actions',...children);
  const heading=text=>el('h2','',text);
  // Detail, change and request results can switch views within one route.
  const showPage=(...children)=>{
    const previous=root.querySelector('h1');
    root.replaceChildren(...children);
    if(!previous)return;
    const title=root.querySelector('h1');
    title.tabIndex=-1;
    title.focus({preventScroll:true});
    if(doc.scrollingElement)doc.scrollingElement.scrollTop=0;
  };
  const render=(title,...children)=>showPage(el('h1','',title),...children.filter(Boolean));
  const hero=(glyph,label,value,body,tone='')=>
    box('cu-hero '+tone,box('cu-hero-top',icon(glyph),el('span','',label)),el('strong','',value),body&&note(body));
  const result=(glyph,title,body,...actions)=>{
    const content=box('cu-result',icon(glyph),el('h1','',title),note(body),...actions);
    content.setAttribute('role','status');showPage(content);
  };
  const denied=()=>result('lock','문서를 볼 권한이 없어요','주문한 사업장으로 전환하거나 담당자에게 권한을 요청해 주세요.',action('내 문서로 돌아가기',documents));
  const empty=()=>screen==='trade-documents'
    ?result('doc','발급된 문서가 없어요','주문하면 견적서가 생기고 결제가 확인되면 영수증을 볼 수 있어요.',action('주문 내역 보기',orders))
    :screen==='delivery-schedule'
    ?result('calendar','예정된 납품이 없어요','납품일이 정해지면 달력에서 일정을 확인할 수 있어요.',action('주문 내역 보기',orders))
    :result('wallet','주문을 찾을 수 없어요','주문 내역에서 다시 선택해 주세요.',action('주문 내역 보기',orders));
  const failure=error=>{
    if(!alive())return;
    if([401,403].includes(error?.status)){
      if(screen==='trade-documents')return denied();
      return result('lock','계정을 확인해 주세요','주문한 계정으로 로그인하면 내역을 확인할 수 있어요.',action('내 사업장',home));
    }
    result('clock','불러오지 못했어요','연결 상태를 확인하고 다시 시도해 주세요.',action('다시 시도',load));
  };
  // A consultation writes a support request only. Never feed a payment,
  // delivery, cancellation or document result back into the account.
  function request(label,read,title,detail,after,onSaved,payment){
    const status=note('');status.setAttribute('role','alert');status.hidden=true;
    const form=el('form','cu-request');
    let busy=false;
    const submit=action(label,()=>{});submit.type='submit';
    const sync=()=>{submit.disabled=busy||!read();};
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      if(busy||!alive())return;
      const input=read();if(!input)return;
      busy=true;sync();submit.textContent='보내는 중…';status.hidden=true;
      const scope=form.closest('.cu-edit')||form;scope.inert=true;
      // Leaving the screen mid-request does not prove the request failed.
      payment?.checks.set(payment.key,'unknown');
      let saved;
      try{
        saved=await adapter.consultation.request(input,{signal:life.signal});
        if(!saved?.id||saved.status!=='OPEN')throw Error('UNCONFIRMED');
      }catch(error){
        const invalidScope=['BUSINESS_SELECTION_REQUIRED','CONSULTATION_TARGET_CHANGED'].includes(error?.message);
        const rejected=invalidScope||error?.status>=400&&error.status<500&&error.status!==408;
        if(payment&&rejected)payment.checks.delete(payment.key);
        if(!alive())return;
        if(payment&&!rejected)return orderView(payment.item);
        status.hidden=false;status.textContent=payment&&invalidScope&&error.userMessage?error.userMessage:
          payment?'입금 확인 요청을 보내지 못했어요. 주문 내역을 확인해 주세요.':
          screen==='delivery-schedule'?'변경 요청을 보내지 못했어요. 희망일을 유지했으니 다시 시도해 주세요.':
          screen==='trade-documents'?'접수 여부를 확인하지 못했어요. 재발급 사유는 유지했어요.':
          '요청을 보내지 못했어요. 입력한 내용을 확인하고 다시 시도해 주세요.';
        scope.inert=false;busy=false;submit.textContent=label;sync();
        if(payment||screen==='delivery-schedule'||screen==='trade-documents')submit.focus();
        return;
      }
      payment?.checks.set(payment.key,saved.status);
      if(!alive())return;
      const summary=onSaved?.(saved,input);
      result('check',title,detail,summary,action(after[0],after[1]));
    });
    form.append(status,submit);sync();return {form,sync};
  }
  function recurringView(items){
    const item=items.find(row=>row.recurring&&row.status!=='CANCELLED')||
      (sample&&items.find(row=>row.status==='PAID'&&row.channel!=='campaign'));
    if(!item)return result('calendar','정기발주가 없어요','정기 납품을 원하시면 상담으로 일정을 조율해 주세요.',action('상담 예약',booking),btn('주문 내역',orders));
    if(!sample)return result('calendar','정기발주 관리','담당자에게 납품 일정 변경을 요청해 주세요.',action('상담 예약',booking),btn('주문 내역',orders));
    const next=shiftDay(today(),7);
    const saved=readRecurringRequest(adapter,item);
    let desired=saved?.day||shiftDay(next,14);
    const name=item.product+' · '+item.quantity+'판';
    const schedule=()=>{adapter.selectedPurchaseId=item.id;navigate({screen:'delivery-schedule',state:'calendar'},{scenario:sample});};
    const store=(status,day)=>{desired=day;rememberRecurringRequest(adapter,item,{status,day});};
    function show(mode){
      const paused=mode==='paused',pausePending=mode==='pausing',resumePending=mode==='resuming';
      const main=pausePending?hero('clock','중단 요청 확인 중','다음 납품 '+dayLabel(next),'판매자가 확인하기 전까지 기존 일정이 유지돼요.'):
        paused?hero('calendar','일시 중단 중',dayLabel(desired),'다시 받고 싶은 날짜예요.'):
        resumePending?hero('clock','재개 요청 확인 중',dayLabel(desired),'재개 희망일이에요. 판매자 확인 후 일정이 확정돼요.'):
        hero('calendar','다음 납품일',dayLabel(next),name);
      const info=group(heading('정기발주 정보'),facts([['상품',name],['납품처',item.target],['출고처',item.shipmentOrigin],['배송 주기',sample?'매주 '+dayLabel(next,true).slice(-1)+'요일':null]]));
      if(pausePending)main.append(facts([['재개 희망일',dayLabel(desired)]]));
      let primary;
      if(paused)primary=request('재개 요청하기',()=>({subject:'정기발주 재개 요청',desiredDate:desired,memo:'주문 번호 '+item.id}),
        '재개를 요청했어요','판매자가 일정을 확정하면 다시 납품받을 수 있어요.',['정기발주 관리',()=>show('resuming')],
        ()=>{store('resuming',desired);return facts([['재개 희망일',dayLabel(desired)]]);}).form;
      else if(!pausePending&&!resumePending)primary=action('일시 중단 신청',pause);
      render('정기발주 관리',main,info,group(primary,row(btn('납품 일정',schedule),btn('전체 주문',orders))));
    }
    function pause(){
      const overview=hero('clock','다음 납품 '+dayLabel(next),name,'이미 출고된 상품은 중단할 수 없어요.');
      const picks=box('cu-picks'),hint=note('희망일을 선택해 주세요.');
      let day=null;
      const reply=request('중단 요청하기',()=>day&&{subject:'정기발주 일시 중단 요청',desiredDate:day,memo:item.id+' · 재개 희망일 '+day},
        '중단을 요청했어요','판매자가 확인하기 전까지 기존 납품 일정은 유지돼요.',['정기발주 관리',()=>show('pausing')],
        ()=>{store('pausing',day);return facts([['다음 납품일',dayLabel(next)],['재개 희망일',dayLabel(day)]]);});
      for(const offset of [7,14,21]){
        const value=shiftDay(next,offset);
        const button=btn(dayLabel(value,true),()=>{
          day=value;
          for(const node of picks.children)node.setAttribute('aria-pressed',String(button===node));
          hint.textContent=dayLabel(day)+'부터 다시 받고 싶어요.';
          reply.sync();
        });
        button.setAttribute('aria-pressed','false');picks.append(button);
      }
      render('정기발주를 잠시 멈출까요?',overview,box('cu-stack cu-edit',heading('다시 받을 날짜'),picks,hint,reply.form,btn('기존 일정 유지',()=>show('active'))));
    }
    if(!inspect&&saved)return show(saved.status);
    if(state==='pause')pause();
    else show(state==='paused'?'paused':'active');
  }

  const dateChoice=(day,choose)=>{
    const choice=btn(dayLabel(day,true).replace(/ (.)$/,' ($1)'),choose);
    choice.setAttribute('aria-label',dayLabel(day));
    return choice;
  };

  function orderView(item){
    const key=sample&&inspect&&Object.hasOwn(labels,state)?state:
      item.status==='AWAITING_CASH'&&item.paid>0?'partial':item.status==='CANCELLED'&&Number.isSafeInteger(item.refunded)&&item.refunded>0?'refunded':orderStates[item.status];
    const due=Number.isSafeInteger(item.total)&&Number.isSafeInteger(item.paid)?Math.max(0,item.total-item.paid):null;
    // The order owner records paid before refunds. An unknown amount is not zero.
    const net=key==='refunded'&&Number.isSafeInteger(item.paid)&&Number.isSafeInteger(item.refunded)&&item.refunded>0&&item.paid>=item.refunded?item.paid-item.refunded:null;
    const label=key==='refunded'&&net!==0?'환불 금액':key==='confirmed'&&item.paymentMethod==='card'?'결제 확인 완료':labels[key]||'상태 확인 중';
    const progress=['payment','confirmed','shipping','delivered'];
    const pending=key==='partial'||key==='checking';
    const stage=pending?1:Math.max(progress.indexOf(key),0),ended=['cancel','refunded','cancelled'].includes(key);
    const steps=el('ol','cu-progress');
    steps.setAttribute('aria-label','주문 진행 상태');
    const paymentStep=key==='partial'?'일부 입금':key==='checking'?'확인 중':'결제 확인';
    if(!ended)for(const [i,name] of ['주문 접수',paymentStep,'배송 중','납품 완료'].entries()){
      const step=el('li',i===stage&&pending?'pending':i<=stage?'passed':'',name);
      if(i===stage)step.setAttribute('aria-current','step');
      steps.append(step);
    }
    const [value,body]=({
      payment:[money(due),'입금 계좌는 판매자가 보낸 확정 명세에서 확인해 주세요.'],
      partial:[money(due),'총 '+money(item.total)+' 중 '+money(item.paid)+'을 확인했어요.'],
      checking:['입금을 확인하고 있어요','이미 입금하셨다면 다시 보내지 마세요.'],
      card:[money(due),'주문 내역에서 카드 결제를 이어갈 수 있어요.'],
      confirmed:['납품을 준비하고 있어요','납품 예정일은 '+dayLabel(item.serviceDate)+'이에요.'],
      shipping:[dayLabel(item.serviceDate)+' 도착 예정',item.tracking?'운송장 '+item.tracking:'출고처에서 납품처로 이동하고 있어요.'],
      delivered:['납품을 마쳤어요','상품에 문제가 있다면 상담을 신청해 주세요.'],
      cancel:['취소 요청을 확인하고 있어요','판매자 확인 전까지 주문은 유지돼요.'],
      cancelled:['주문이 취소됐어요','주문 내역에서 다른 주문을 확인할 수 있어요.'],
      refunded:[money(item.refunded),sample&&inspect?'환불 예시예요. 주문 내역에는 원래 결제 상태가 표시돼요.':'환불 내역은 결제 수단에서 확인해 주세요.']
    })[key]||[money(item.total),'주문 내역을 확인해 주세요.'];
    const info=hero(stage>=2?'van':ended?'clock':'wallet',
      label+(['payment','partial'].includes(key)?' · 남은 금액':''),value,body,key==='delivered'?'cu-done':'');
    if(!ended)info.append(steps);
    const select=run=>()=>{adapter.selectedPurchaseId=item.id;run();};
    const amount=facts([['주문 금액',money(item.total)],[key==='refunded'?'환불 전 결제액':'확인된 결제',money(item.paid)],
      ['환불 금액',item.refunded?money(item.refunded):null],['환불 후 결제액',key==='refunded'?money(net):null]]);
    const copy=btn('복사',async()=>{
      try{await win.navigator.clipboard.writeText(item.id);copy.textContent='복사됨';}
      catch{copy.textContent='번호를 길게 눌러 복사해 주세요';}
    },'plain');
    copy.prepend(icon('copy'));
    const id=box('cu-id',el('span','','주문 번호 '+item.id),copy);
    const product=group(heading(item.product||'주문 상품'),note((item.quantity??item.trays)+'판 · '+dayLabel(item.serviceDate)),amount);
    const shipping=facts([['납품처',item.target],['출고처',item.shipmentOrigin],['운송장',item.tracking],['결제 수단',({cash:'계좌이체',card:'카드'})[item.paymentMethod]]]);
    const buttons=row(btn('주문 내역',select(orders)),btn('거래 문서',select(documents)));
    let primary;
    if(['payment','partial'].includes(key)){
      const scope=JSON.stringify([adapter.context?.actor?.id,adapter.context?.persona,item.id,item.revision,item.total,item.paid]);
      if(!paymentChecks.has(adapter))paymentChecks.set(adapter,new Map());
      const checks=paymentChecks.get(adapter),prior=checks.get(scope);
      if(prior){
        const message=note(prior==='OPEN'?'입금 확인을 요청했어요. 판매자가 확인하기 전까지 결제 상태는 바뀌지 않아요.':
          '입금 확인 요청의 접수 여부를 확인하지 못했어요. 이미 입금한 금액은 다시 보내지 마세요.');
        message.setAttribute('role',prior==='OPEN'?'status':'alert');
        primary=group(message,action('문의 내역 확인',go('help-center','history')));
      }else{
        const reply=request('입금 확인 요청',()=>({subject:'입금 확인 요청',memo:'주문 번호 '+item.id}),
          '입금 확인을 요청했어요','판매자가 확인하기 전까지 결제 상태는 바뀌지 않아요.',['주문 내역',select(orders)],
          ()=>facts([['주문 번호',item.id],['확인된 결제',money(item.paid)],['남은 금액',money(due)]]),{checks,key:scope,item});
        primary=group(reply.form,note('입금액이 반영되지 않았다면 판매자에게 확인을 요청해 주세요.'));
      }
    }else if(key==='delivered')primary=action('납품 문제 상담',booking);
    else if(['shipping','confirmed'].includes(key))primary=action('납품 일정 보기',select(go('delivery-schedule','calendar')));
    render('주문 상세',id,box('cu-columns',box('cu-stack',info,primary),box('cu-stack',product,shipping,buttons)));
  }

  function documentView(item,record){
    if(record.purchaseId&&record.purchaseId!==item.id)return denied();
    const quote=record.quote||record.order;
    if(!quote)return empty();
    const kind=state==='tax'?'계산서':'거래명세서';
    const date=(quote.issuedAt||item.createdAt||'').slice(0,10);
    const receipt=group(box('cu-bar',icon('doc'),el('span','cu-count','열람용 예시')),
      heading(kind),note(date.replaceAll('-','.')+' · '+item.id),
      facts([['공급받는 자',item.target],['출고처',item.shipmentOrigin],['품목',quote.product||item.product],
        ['수량',(quote.quantity??item.quantity)+'판'],['판당 단가',money(quote.unitPrice??item.unitPrice)]]),
      box('cu-sum',el('span','','합계'),el('strong','',money(quote.total??item.total))),
      note('주문 내역으로 만든 예시예요. 인쇄해도 증빙으로 사용할 수 없어요.'));
    receipt.classList.add('cu-paper');
    const openReissue=()=>{
      const reason=el('textarea','cu-field');reason.required=true;reason.maxLength=300;reason.rows=4;
      reason.placeholder='재발급이 필요한 이유를 적어 주세요.';
      const field=el('label','cu-label','재발급 사유 (필수)');field.append(reason);
      const reply=request('문의 보내기',()=>reason.value.trim()&&{subject:kind+' 재발급 요청',memo:item.id+' · '+reason.value.trim()},
        '재발급 문의를 접수했어요','기존 발급 상태는 그대로예요. 담당자가 재발급 가능 여부를 확인한 뒤 연락드려요.',['문서 목록',documents],
        ()=>facts([['문서 종류',kind],['주문 번호',item.id],['문서 구분','열람용 예시']]));
      reason.oninput=reply.sync;
      render('재발급 문의',box('cu-columns',receipt,box('cu-stack cu-edit',field,reply.form,btn('문서 목록',documents))));
    };
    if(state==='reissue')return openReissue();
    render('거래 문서',box('cu-columns',receipt,box('cu-group cu-print-actions',row(action('예시 인쇄',()=>win.print()),btn('재발급 문의',openReissue)),btn('문서 목록',documents,'plain'))));
  }

  function deliveryView(items){
    const dated=ordersForDelivery(items).filter(entry=>/^\d{4}-\d{2}-\d{2}$/.test(entry.day));
    if(!dated.length)return empty();
    const rows=sample&&inspect?reviewDeliveries(dated,today()):dated;
    const reviewOrder=sample&&inspect&&(rows.find(r=>r.order.status==='PAID'&&r.order.channel!=='campaign')||
      rows.find(r=>!['DISPATCHED','RECEIVED'].includes(r.order.status)));
    const focused=reviewOrder||rows.find(r=>r.order.id===adapter.selectedPurchaseId)||rows.find(r=>r.day>=today())||rows[0];
    const detail=(entry,mode='detail')=>{
      const order=entry.order;
      const permitted=sample&&mode!=='paused'&&mode!=='cutoff'&&entry.day>today()&&!['DISPATCHED','RECEIVED'].includes(order.status);
      const status=mode==='change'&&permitted?'현재 납품일':mode==='paused'?'납품 일시 중단':mode==='cutoff'?'변경 마감':labels[orderStates[order.status]]||'일정 확인';
      const text=mode==='paused'?'중단한 일정에는 상품이 배송되지 않아요. 다시 받으려면 상담을 신청해 주세요.':
        mode==='cutoff'?'출고 준비가 시작돼 날짜를 바꿀 수 없어요. 긴급한 변경은 담당자와 상담해 주세요.':entry.product+' · '+entry.quantity+'판';
      const overview=hero(mode==='paused'?'clock':'van',status,dayLabel(entry.day),text,permitted?'':'cu-muted');
      const info=group(heading('납품 정보'),facts([['상품',entry.product],['수량',entry.quantity+'판'],['납품처',order.target],['출고처',order.shipmentOrigin],['주문 번호',order.id],['운송장',order.tracking]]));
      const list=()=>calendar(entry.day);
      const goOrder=()=>{
        adapter.selectedPurchaseId=order.id;
        const key=orderStates[order.status];
        navigate({screen:'order-detail',state:key==='card'?'payment':key||'payment'});
      };
      if(mode==='change'&&permitted){
        const identity=[['납품처',order.target],['주문 번호',order.id]];
        overview.append(facts(identity));
        const picks=box('cu-picks'),summary=note('변경을 원하는 날짜를 선택해 주세요.');
        summary.setAttribute('role','status');
        let chosen;
        const reply=request('변경 요청하기',()=>chosen&&{subject:'납품일 변경 요청',memo:order.id+' · '+entry.day+' → '+chosen,desiredDate:chosen},
          '납품일 변경을 요청했어요','판매자가 확정하기 전까지 기존 납품일이 유지돼요.',['기존 일정 보기',list],
          (saved,input)=>facts([...identity,['현재 납품일',dayLabel(entry.day)],['변경 희망일',dayLabel(input.desiredDate)]]));
        for(let n=1;picks.childElementCount<3;n++){
          const day=shiftDay(entry.day,n);
          if(new Date(day+'T00:00:00Z').getUTCDay()%6===0)continue;
          const pick=dateChoice(day,()=>{
            chosen=day;
            for(const item of picks.children)item.setAttribute('aria-pressed',String(item===pick));
            summary.textContent=dayLabel(day)+'로 변경을 요청할 수 있어요.';
            reply.sync();
          });
          pick.setAttribute('aria-pressed','false');picks.append(pick);
        }
        const edit=box('cu-stack cu-edit',heading('변경 희망일'),picks,
          group(summary,note('판매자가 확정하기 전까지 기존 납품일이 유지돼요.')),
          reply.form,btn('기존 일정 유지',()=>detail(entry),'plain'));
        return render('납품일 변경',box('cu-columns',overview,edit));
      }
      const actions=group(permitted?action('납품일 변경 요청',()=>detail(entry,'change')):action('납품 상담 신청',booking),row(btn('월간 일정',list),btn('주문 상세',goOrder)));
      render('납품 상세',box('cu-columns',overview,box('cu-stack',info,actions)));
    };
    function calendar(initial){
      const days=el('div','cu-days'),side=el('div','cu-stack'),title=heading(''),summary=el('span','cu-count');
      title.setAttribute('aria-live','polite');
      days.setAttribute('role','group');days.setAttribute('aria-label','날짜별 납품');
      let selected=initial;
      const refresh=(day,focus=false)=>{
        selected=day;
        const month=day.slice(0,7),first=month+'-01',offset=new Date(first+'T00:00:00Z').getUTCDay();
        const monthRows=rows.filter(row=>row.day.startsWith(month));
        title.textContent=month.slice(0,4)+'년 '+Number(month.slice(5))+'월';
        summary.textContent='납품 '+monthRows.length+'건';
        days.replaceChildren();
        for(const text of '일월화수목금토')days.append(el('span','cu-weekday',text));
        for(let i=0;i<offset;i++)days.append(el('span'));
        const scheduled=new Set(monthRows.map(row=>row.day));
        let active;
        for(let d=first;d.startsWith(month);d=shiftDay(d,1)){
          const date=d,button=btn(String(Number(date.slice(8))),()=>refresh(date,true),'plain');
          if(scheduled.has(date))button.classList.add('cu-scheduled');
          if(date===selected)active=button;
          button.setAttribute('aria-label',dayLabel(date)+(scheduled.has(date)?' 납품 일정 있음':''));
          button.setAttribute('aria-pressed',String(date===selected));
          button.tabIndex=date===selected?0:-1;
          days.append(button);
        }
        const found=monthRows.filter(entry=>entry.day===day);
        const line=heading(dayLabel(day)+(found.length?' · 납품 '+found.length+'건':''));
        line.setAttribute('aria-live','polite');side.replaceChildren(line);
        if(!found.length){
          const next=rows.find(row=>row.day>day)||rows.at(-1);
          side.append(note('이 날짜에는 납품 일정이 없어요.'),btn(dayLabel(next.day)+' 일정 보기',()=>refresh(next.day,true)));
        }
        for(const entry of found){
          const card=btn('',()=>detail(entry),'plain');card.classList.add('cu-shipment');
          card.append(box('cu-bar',el('strong','',entry.product||'주문 상품'),el('span','cu-count',entry.quantity+'판')),
            note([entry.order.target,labels[orderStates[entry.order.status]]].filter(Boolean).join(' · ')));
          if(found.length>1)card.append(note('주문 번호 '+entry.order.id));
          card.append(el('span','cu-link','납품 상세 보기 ›'));
          side.append(card);
        }
        if(focus){
          active?.focus({preventScroll:true});
          side.querySelector('.cu-shipment')?.scrollIntoView?.({block:'nearest',behavior:'instant'});
        }
      };
      const move=n=>{
        const d=new Date(selected.slice(0,7)+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+n);
        const first=d.toISOString().slice(0,10);
        refresh(rows.find(r=>r.day.startsWith(first.slice(0,7)))?.day||first);
      };
      const prev=btn('‹',()=>move(-1),'plain'),next=btn('›',()=>move(1),'plain');
      prev.setAttribute('aria-label','이전 달');next.setAttribute('aria-label','다음 달');
      days.onkeydown=event=>{
        const offset={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[event.key];
        if(!offset)return;
        event.preventDefault();refresh(shiftDay(selected,offset),true);
      };
      const calendar=box('cu-calendar',box('cu-month',prev,box('cu-bar',title,summary),next),days);
      showPage(box('cu-bar',el('h1','','납품 일정'),btn('주문 내역',orders,'plain')),box('cu-columns',calendar,side));
      refresh(initial);
    }
    if(state==='calendar'||state==='default')calendar(focused.day);
    else detail(focused,state);
  }

  function consultationView(){
    // Only isolated review routes supply contact examples. The ordinary
    // booking entry retains the canonical quote, calendar and availability.
    if(!sample)return result('calendar','상담을 예약해 주세요','상담할 견적과 희망 시간을 선택해 주세요.',action('상담 일정 선택',booking));
    const {days,slots,phone,email}=consultationExample(today());
    let date=days[0],time=slots[2];
    function appointment(cancel){
      const summary=hero(cancel?'clock':'check','전화 상담',dayLabel(date)+' '+time,cancel?'취소를 요청해도 담당자가 확인하기 전까지 예약은 유지돼요.':'예약한 시간에 담당자가 전화드려요.',cancel?'cu-muted':'cu-done');
      const info=facts([['상담 방식','전화'],['연락처',phone]]);
      const cancelAction=cancel?request('취소 요청하기',()=>({subject:'상담 예약 취소 요청',desiredDate:date,desiredTime:time}),
        '취소를 요청했어요','담당자가 예약을 확인한 뒤 취소 결과를 알려 드려요.',['내 사업장',home]).form:null;
      const buttons=cancel?group(btn('예약 유지',()=>appointment(false)),cancelAction):group(action('내 사업장',home),btn('예약 취소',()=>appointment(true)));
      render(cancel?'예약을 취소할까요?':'상담을 예약했어요',box('cu-columns',summary,box('cu-stack',info,buttons)));
    }
    if(state==='confirmed'||state==='cancel')return appointment(state==='cancel');
    const dateChoices=box('cu-picks'),timeChoices=box('cu-picks cu-slots'),summary=note('');
    timeChoices.setAttribute('aria-live','polite');summary.setAttribute('role','status');
    const number=el('input','cu-field'),mail=el('input','cu-field');
    number.type='tel';number.name='consult-phone';number.autocomplete='tel';number.required=true;number.maxLength=15;
    number.placeholder='010-0000-0000';mail.type='email';mail.name='consult-email';mail.autocomplete='email';mail.maxLength=120;
    number.value=phone;mail.value=email;
    const phoneField=el('label','cu-label','연락처 (필수)'),mailField=el('label','cu-label','이메일 (선택)');
    const phoneError=note('연락처를 확인해 주세요.'),emailError=note('이메일 주소를 확인해 주세요.');
    phoneError.classList.add('cu-error');emailError.classList.add('cu-error');
    phoneField.append(number,phoneError);mailField.append(mail,emailError);
    const validPhone=()=>/^0(?:10\d{8}|[2-6]\d{7,9}|70\d{8}|1[16789]\d{7,8})$/.test(number.value.replace(/[- ]/g,''));
    // The shared contact control changes type=email to text. Use its syntax
    // contract, not a domain proof, for this optional contact detail.
    const validEmail=()=>!mail.value||(win.OrderEmail?.parse(mail.value).valid??
      (mail.type==='email'&&mail.validity.valid&&/\..+$/.test(mail.value.split('@')[1]||'')));
    const reply=request('상담 예약 요청',()=>date&&time&&validPhone()&&validEmail()&&{
      subject:'전화 상담 예약',desiredDate:date,desiredTime:time,
      memo:['연락처 '+number.value,mail.value&&'이메일 '+mail.value].filter(Boolean).join('\n')
    },'상담을 요청했어요','상담 시간이 확정되면 담당자가 연락드려요.',['내 사업장',home]);
    const sync=()=>{
      phoneError.hidden=validPhone();emailError.hidden=validEmail();
      number.setAttribute('aria-invalid',String(!phoneError.hidden));
      mail.setAttribute('aria-invalid',String(!emailError.hidden));
      summary.textContent=!time?'상담할 시간을 선택해 주세요.':
        !validPhone()?'연락처를 입력하면 예약을 요청할 수 있어요.':
        !validEmail()?'이메일을 수정하거나 비워 주세요.':dayLabel(date)+' '+time+' · 전화 상담';
      reply.sync();
    };
    number.oninput=mail.oninput=sync;
    mail.addEventListener('research-field-state',sync);
    reply.form.prepend(phoneField,mailField,summary);
    const contact=box('cu-stack',reply.form);
    const choose=day=>{
      date=day;time=null;timeChoices.replaceChildren();
      const unavailable=state==='unavailable'&&day===days[0];
      for(const [index,button] of [...dateChoices.children].entries())button.setAttribute('aria-pressed',String(days[index]===day));
      contact.hidden=unavailable;
      if(unavailable)timeChoices.append(box('cu-group cu-none',note('예약 가능한 시간이 없어요.'),btn('다른 날짜 보기',()=>{choose(days[1]);dateChoices.children[1].focus();})));
      else for(const slot of slots){
        const button=btn(slot,()=>{
          time=slot;
          for(const item of timeChoices.children)item.setAttribute('aria-pressed',String(item===button));
          sync();
        });
        button.setAttribute('aria-pressed','false');timeChoices.append(button);
      }
      sync();
    };
    for(const day of days)dateChoices.append(dateChoice(day,()=>choose(day)));
    choose(date);
    if(state==='filled')timeChoices.children[2].click();
    render('상담 예약',box('cu-columns cu-edit',box('cu-stack',heading('상담 희망일'),dateChoices,heading('희망 시간'),timeChoices),contact));
  }

  async function load(){
    if(!alive())return;
    const loading=note('불러오는 중이에요.');loading.setAttribute('role','status');root.replaceChildren(loading);
    try{
      if(adapter.context?.actor?.authenticated===false)return failure({status:401});
      if(screen==='consultation')return consultationView();
      if(screen==='customer-orders'&&state==='error')return result('clock','주문 내역을 불러오지 못했어요','연결 상태를 확인한 뒤 다시 시도해 주세요.',action('다시 시도',orders),btn('내 사업장',home));
      if(screen==='customer-orders'&&state==='empty')return result('wallet','첫 주문을 시작해 보세요','견적을 받고 오더 패스로 주문하면 진행 상황을 여기서 확인할 수 있어요.',action('견적 받기',go('onboarding','member-4')),btn('내 오더 패스',go('passes','grid')));
      if(screen==='trade-documents'&&state==='denied')return denied();
      if(state==='empty')return empty();
      if(screen==='trade-documents'&&!sample)return result('doc','주문을 선택해 주세요','주문별로 발급된 문서를 확인할 수 있어요.',action('거래 문서 보기',documents));
      const {items=[]}=await adapter.request('/purchases',null,life.signal);
      if(!alive())return;
      if(screen==='customer-orders')return recurringView(items);
      if(!items.length)return empty();
      if(screen==='delivery-schedule')return deliveryView(items);
      const selected=items.find(item=>item.id===adapter.selectedPurchaseId);
      if(screen==='order-detail'){
        const item=sample&&inspect?customerOrderExample(items,state):selected;
        return item?orderView(item):empty();
      }
      const item=selected||(!adapter.selectedPurchaseId&&items[0]);
      if(!item)return empty();
      if(Array.isArray(item.actions)&&!item.actions.includes('documents'))return denied();
      const record=await adapter.request('/documents/'+encodeURIComponent(item.id),null,life.signal);
      if(alive())documentView(item,record);
    }catch(error){failure(error);}
  }
  dispose.ready=load();
  return dispose;
}
