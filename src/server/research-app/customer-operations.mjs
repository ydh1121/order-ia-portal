import {ordersForDelivery} from './management.mjs';
import {mountToolbarSelect} from './toolbar-select.mjs';
import {ui,labels,dayLabel,today,isCustomerSurface as matches,mountDocumentList as mountList,mountCustomerOperations as mountOperations} from '../order-engine/browser/customer-operations.mjs';
import {customerOrderExample,consultationExample,reviewDeliveries,shiftDay,readRecurringRequest,rememberRecurringRequest} from './customer-fixture.mjs';

// Direct inspection may select a delivery instead of the account summary.
export function isCustomerSurface(route,inspection){
  return matches(route)||Boolean(inspection&&route.screen==='delivery-schedule'&&route.state==='detail');
}

export function mountDocumentList(shell,options){
  const orders=mountList(shell,{...options,mountToolbarSelect});
  if(options.review){
    const {navigate}=options,{el,box,btn}=ui(shell.ownerDocument);
    const receipt=shell.querySelector('[data-order-documents]');
    const display=state=>()=>navigate({screen:'trade-documents',state});
    receipt.append(box('cu-group',el('p','cu-note','열람용 예시 · 증빙으로 사용할 수 없어요.'),box('cu-actions',btn('거래명세서',display('statement')),btn('계산서',display('tax')))));
  }
  return orders;
}

// Only the isolated workspace can supply historical scenarios or example contacts.
// The customer page owns the lifecycle, field rendering and request confirmation.
export function mountCustomerOperations(page,route,options){
  const {adapter,navigate,review=false,inspect=review}=options;
  if(!review||adapter.fixture?.inspect().source.kind!=='dummy')return mountOperations(page,route,options);
  const {screen,state}=route;
  return mountOperations(page,route,{...options,renderContent:async ({
    items,btn,box,facts,action,note,group,row,heading,render,hero,result,request,
    empty,denied,home,orders,booking,alive,signal,orderView,deliveryView,documentView,consultationForm
  })=>{
    if(screen==='consultation')return consultationView();
    if(screen==='customer-orders')return recurringView(items);
    if(screen==='delivery-schedule'){
      const dated=ordersForDelivery(items).filter(entry=>/^\d{4}-\d{2}-\d{2}$/.test(entry.day));
      if(!dated.length)return empty();
      const rows=inspect?reviewDeliveries(dated,today()):dated;
      const initial=inspect&&(rows.find(r=>r.order.status==='PAID'&&r.order.channel!=='campaign')||
        rows.find(r=>!['DISPATCHED','RECEIVED'].includes(r.order.status)));
      return deliveryView(rows,{initial,changeDates:entry=>{
        const days=[];
        for(let n=1;days.length<3;n++){
          const day=shiftDay(entry.day,n);
          if(new Date(day+'T00:00:00Z').getUTCDay()%6)days.push(day);
        }
        return days;
      }});
    }
    const selected=items.find(item=>item.id===adapter.selectedPurchaseId);
    if(screen==='order-detail'){
      const item=inspect?customerOrderExample(items,state):selected;
      return item?orderView(item,inspect&&Object.hasOwn(labels,state)?state:undefined,
        inspect?'환불 예시예요. 주문 내역에는 원래 결제 상태가 표시돼요.':undefined):empty();
    }
    const item=selected||(!adapter.selectedPurchaseId&&items[0]);
    if(!item)return empty();
    if(Array.isArray(item.actions)&&!item.actions.includes('documents'))return denied();
    const record=await adapter.request('/documents/'+encodeURIComponent(item.id),null,signal);
    if(alive())documentView(item,record,{
      kind:state==='tax'?'계산서':'거래명세서',label:'열람용 예시',printLabel:'예시 인쇄',
      notice:'주문 내역으로 만든 예시예요. 인쇄해도 증빙으로 사용할 수 없어요.',reissue:state==='reissue'
    });

    function recurringView(items){
      const item=items.find(row=>row.recurring&&row.status!=='CANCELLED')||
        items.find(row=>row.status==='PAID'&&row.channel!=='campaign');
      if(!item)return result('calendar','정기발주가 없어요','정기 납품을 원하시면 상담으로 일정을 조율해 주세요.',action('상담 예약',booking),btn('주문 내역',orders));
      const next=shiftDay(today(),7);
      const saved=readRecurringRequest(adapter,item);
      let desired=saved?.day||shiftDay(next,14);
      const name=item.product+' · '+item.quantity+'판';
      const schedule=()=>{adapter.selectedPurchaseId=item.id;navigate({screen:'delivery-schedule',state:'calendar'},{scenario:true});};
      const store=(status,day)=>{desired=day;rememberRecurringRequest(adapter,item,{status,day});};
      function show(mode){
        const paused=mode==='paused',pausePending=mode==='pausing',resumePending=mode==='resuming';
        const main=pausePending?hero('clock','중단 요청 확인 중','다음 납품 '+dayLabel(next),'판매자가 확인하기 전까지 기존 일정이 유지돼요.'):
          paused?hero('calendar','일시 중단 중',dayLabel(desired),'다시 받고 싶은 날짜예요.'):
          resumePending?hero('clock','재개 요청 확인 중',dayLabel(desired),'재개 희망일이에요. 판매자 확인 후 일정이 확정돼요.'):
          hero('calendar','다음 납품일',dayLabel(next),name);
        const info=group(heading('정기발주 정보'),facts([['상품',name],['납품처',item.target],['출고처',item.shipmentOrigin],['배송 주기','매주 '+dayLabel(next,true).slice(-1)+'요일']]));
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

    function consultationView(){
      const {days,slots,phone,email}=consultationExample(today());
      const date=days[0],time=slots[2];
      function appointment(cancel){
        const summary=hero(cancel?'clock':'check','전화 상담',dayLabel(date)+' '+time,cancel?'취소를 요청해도 담당자가 확인하기 전까지 예약은 유지돼요.':'예약한 시간에 담당자가 전화드려요.',cancel?'cu-muted':'cu-done');
        const info=facts([['상담 방식','전화'],['연락처',phone]]);
        const cancelAction=cancel?request('취소 요청하기',()=>({subject:'상담 예약 취소 요청',desiredDate:date,desiredTime:time}),
          '취소를 요청했어요','담당자가 예약을 확인한 뒤 취소 결과를 알려 드려요.',['내 사업장',home]).form:null;
        const buttons=cancel?group(btn('예약 유지',()=>appointment(false)),cancelAction):group(action('내 사업장',home),btn('예약 취소',()=>appointment(true)));
        render(cancel?'예약을 취소할까요?':'상담을 예약했어요',box('cu-columns',summary,box('cu-stack',info,buttons)));
      }
      if(state==='confirmed'||state==='cancel')return appointment(state==='cancel');
      return consultationForm({days,slots,phone,email,
        unavailableDay:state==='unavailable'?days[0]:undefined,
        chosenTime:state==='filled'?time:undefined,
        bindEmail:(mail,sync)=>mail.addEventListener('research-field-state',sync)});
    }
  }});
}
