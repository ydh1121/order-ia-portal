import {customerCss} from './customer-operations-style.mjs';
export const orderStates={AWAITING_CASH:'payment',AWAITING_CARD:'card',PAID:'confirmed',DISPATCHED:'shipping',RECEIVED:'delivered',CANCELLED:'cancelled'};
export function orderDetailRoute(item){
  const key=orderStates[item.status];
  return {screen:'order-detail',state:key==='card'?'payment':key==='cancelled'?'cancel':key||'payment'};
}
export const labels={
  payment:'입금 대기',card:'결제 대기',partial:'일부 입금',checking:'입금 확인 요청',confirmed:'입금 확인 완료',
  shipping:'배송 중',delivered:'납품 완료',cancel:'취소 요청',cancelled:'주문 취소',refunded:'환불 완료'
};
export const money=n=>Number.isSafeInteger(n)?n.toLocaleString('ko-KR')+'원':'금액 확인 중';
export const today=()=>new Date(Date.now()+32400000).toISOString().slice(0,10);
export const openDeliveryOrders=items=>items.filter(row=>['AWAITING_CASH','AWAITING_CARD','PAID','DISPATCHED'].includes(row.status));
export function nextDeliveryItem(open,from=today()){
  return open.flatMap(row=>(row.lines?.length?row.lines:[row]).map(line=>({
    date:line.serviceDate||row.serviceDate,product:line.productName||row.product
  }))).filter(line=>/^\d{4}-\d{2}-\d{2}$/.test(line.date)&&line.date>=from)
    .sort((a,b)=>a.date.localeCompare(b.date))[0];
}
export const dayLabel=(day,short=false)=>{
  if(!day)return '일정 미정';
  const d=new Date(day.slice(0,10)+'T00:00:00Z');
  if(!Number.isFinite(d.valueOf()))return '일정 미정';
  const month=d.getUTCMonth()+1,date=d.getUTCDate(),weekday='일월화수목금토'[d.getUTCDay()];
  return short?month+'.'+date+' '+weekday:month+'월 '+date+'일 ('+weekday+')';
};
export const icons={
  wallet:'M3 6h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h13 M21 11h-5a2 2 0 0 0 0 4h5',
  van:'M2 17V5h12v12H8m6-9h4l4 5v4h-2m-6 0h2M8 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0m12 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0M4 9h5',
  doc:'M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm7 0v6h6M8 12h7m-7 4h5',
  calendar:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM8 3v4m8-4v4M3 10h18M8 14h1m3 0h1m3 0h1m-9 3h1m3 0h1',
  check:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0ZM7.5 12l3 3 6-6',
  clock:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0ZM12 6v6l4 2',
  lock:'M7 10V7a5 5 0 0 1 10 0v3m-12 0h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1ZM12 14v3',
  copy:'M8 8h11v13H8zM4 16H3V3h11v1'
};
export function ui(doc){
  const el=(name,cls='',text)=>{
    const item=doc.createElement(name);
    if(cls)item.className=cls;
    if(text!=null)item.textContent=text;
    return item;
  };
  const icon=key=>{
    const mark=el('span','cu-icon');
    mark.setAttribute('aria-hidden','true');
    mark.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[key]+'"/></svg>';
    return mark;
  };
  const btn=(text,run,kind='secondary')=>{
    const b=el('button',kind==='plain'?'cu-plain':'btn '+kind,text);b.type='button';b.onclick=run;return b;
  };
  const box=(cls,...children)=>{const div=el('div',cls);div.append(...children.filter(Boolean));return div;};
  const facts=entries=>{
    const list=el('dl','cu-facts');
    for(const [k,v] of entries)if(v!=null&&v!=='')list.append(el('dt','',k),el('dd','',v));
    return list;
  };
  const style=()=>el('style','',customerCss);
  return {el,icon,btn,box,facts,style};
}

// Share only the fields already visible in the selected document. No
// internal URL, access token, business contact or undisplayed record travels.
export function enableSharing(receipt){
  const win=receipt.ownerDocument.defaultView,{el,btn}=ui(receipt.ownerDocument);
  const notice=el('p','cu-note');notice.setAttribute('role','status');notice.hidden=true;
  const fallback=el('textarea','cu-field');fallback.readOnly=true;fallback.hidden=true;
  fallback.setAttribute('aria-label','공유할 문서 내용');
  receipt.append(notice,fallback);
  const clear=()=>{notice.hidden=fallback.hidden=true;notice.textContent='';fallback.value='';};
  const button=btn('문서 공유',async()=>{
    clear();
    const fields=[...receipt.querySelectorAll('dl dd')].filter(el=>!el.hasAttribute('data-document-id'));
    const text=['Order · '+receipt.querySelector('h2').textContent,...fields.map(el=>el.previousElementSibling.textContent+' '+el.textContent)].join('\n');
    const current=receipt.querySelector('[data-document-id]').textContent;
    const same=()=>receipt.isConnected&&!receipt.hidden&&receipt.querySelector('[data-document-id]').textContent===current;
    try{
      if(win.navigator.share){await win.navigator.share({title:'Order 거래 문서',text});return;}
      await win.navigator.clipboard.writeText(text);
      if(same()){notice.hidden=false;notice.textContent='문서 내용을 복사했어요.';}
    }catch(error){
      if(error.name==='AbortError'||!same())return;
      fallback.value=text;notice.hidden=fallback.hidden=false;
      notice.textContent='아래 내용을 복사해 공유해 주세요.';fallback.select();
    }
  });
  button.clear=clear;
  return button;
}
