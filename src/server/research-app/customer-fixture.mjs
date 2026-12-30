// A review state is a projection of the scoped read. Never reconfigure the
// account, alter the order or post a payment to show a different stage.
export function customerOrderExample(orders,state) {
  const status={payment:'AWAITING_CASH',partial:'AWAITING_CASH',checking:'AWAITING_CASH',confirmed:'PAID',shipping:'DISPATCHED',delivered:'RECEIVED',cancel:'AWAITING_CASH',refunded:'CANCELLED'}[state];
  const row=orders.find(item=>item.status===status)||orders.find(item=>item.status==='PAID')||orders[0];
  if(!row||!Number.isSafeInteger(row.total)||!status)return null;
  const paid=state==='partial'?Math.floor(row.total/2):['confirmed','shipping','delivered','refunded'].includes(state)?row.total:0;
  return {...row,status,paid,refunded:state==='refunded'?paid:0};
}

// The account's historical fixture puts every delivery on the same day.
// Give the monthly review distinct days without changing stored records.
export function reviewDeliveries(dated,day,inspect=true) {
  const rows=inspect?dated.map((row,i)=>({...row,day:shiftDay(day,1+i*3)})):dated;
  const initial=inspect&&(rows.find(r=>r.order.status==='PAID'&&r.order.channel!=='campaign')||
    rows.find(r=>!['DISPATCHED','RECEIVED'].includes(r.order.status)));
  return {rows,initial,changeDates:entry=>{
    const days=[];
    for(let n=1;days.length<3;n++){
      const day=shiftDay(entry.day,n);
      if(new Date(day+'T00:00:00Z').getUTCDay()%6)days.push(day);
    }
    return days;
  }};
}
export function shiftDay(day,n) {
  return new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
}

export function consultationExample(today) {
  const days=[];
  for(let n=1;days.length<3;n++){
    const day=shiftDay(today,n);
    if(new Date(day+'T00:00:00Z').getUTCDay()%6)days.push(day);
  }
  return {days,slots:['오전 10시','오전 11시','오후 2시','오후 3시'],phone:'010-0000-0024',email:'store@example.invalid'};
}

// Only a submitted support case changes the in-memory request label. It
// cannot modify recurring deliveries or become another actor's request.
const recurringRequests=new WeakMap();
const requestScope=(adapter,item)=>[adapter.context?.actor?.id,adapter.context?.persona,item.id,item.revision].join('|');
export function readRecurringRequest(adapter,item){
  const prior=recurringRequests.get(adapter);
  return prior?.scope===requestScope(adapter,item)?prior:null;
}
export function rememberRecurringRequest(adapter,item,data){
  recurringRequests.set(adapter,{...data,scope:requestScope(adapter,item)});
}
