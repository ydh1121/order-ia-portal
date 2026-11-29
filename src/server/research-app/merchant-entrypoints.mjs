// The existing purchase module owns order permissions, selected IDs, revision
// checks and document reads. These two entry points reuse its actual controls.
export function usesPurchaseOperations(route) {
  return route.state==='list'&&['customer-orders','trade-documents'].includes(route.screen);
}

export function mountMerchantEntry(page,route,{adapter,navigate}) {
  const purchaseEntry=usesPurchaseOperations(route);
  if(!purchaseEntry&&(route.screen!=='store-home'||route.state!=='normal'))return;
  const doc=page.ownerDocument,win=doc.defaultView;
  const life=new win.AbortController(),signal=life.signal;
  const dispose=()=>life.abort();
  if (purchaseEntry) {
    const documents=route.screen==='trade-documents';
    const ops=page.querySelector('[data-purchase-operations]'),shell=ops?.closest('.page');
    if (!shell) throw Error('PURCHASE_OPERATIONS_MISSING');
    const head=doc.createElement('div'),title=doc.createElement('h1');
    head.className='page-title';title.textContent=documents?'거래 문서':'주문 내역';head.append(title);
    const actions=doc.createElement('div');actions.className='research-merchant-actions';
    actions.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 20px';
    function button(label,run,primary=false) {
      const b=doc.createElement('button');b.type='button';b.className='btn '+(primary?'primary':'secondary');b.textContent=label;
      b.addEventListener('click',()=>run(b),{signal});actions.append(b);
    }
    if (documents) {
      button('거래증빙 업로드',()=>navigate({screen:'proof',state:'empty'}),true);
      // Reading order documents should not surface payment/receipt mutations.
      for (const b of ops.querySelectorAll('[data-order-action]')) b.remove();
      ops.querySelector('[data-cash-reference]').style.display='none';
    } else {
      button('오더 패스로 주문',b=>win.ORDER_OPEN_PASS_ORDER({root:page,trigger:b,adapter,signal,onPasses:()=>navigate({screen:'passes',state:'grid'})}),true);
      button('내 오더 패스',()=>navigate({screen:'passes',state:'grid'}));
    }
    const status=ops.querySelector('[data-order-status]');
    status.textContent='주문을 불러오는 중이에요.';
    // The owner hides its form when there are no orders. Its live status must
    // stay visible for that response, for initial loading, and for a retry.
    ops.querySelector('header').remove();
    shell.replaceChildren(head,actions,status,ops);
    return dispose;
  }

  const title=page.querySelector('.page-title h1'),next=page.querySelector('.mf-next-delivery');
  const orders=page.querySelector('.mf-metric-row [data-mf-go="customer-orders/list"] strong');
  const documents=page.querySelector('.mf-metric-row [data-mf-go="trade-documents/list"] strong');
  title.textContent='내 사업장';orders.textContent='—';documents.textContent='문서 보기';
  const date=next.querySelector('strong'),item=next.querySelector('div');
  date.textContent='일정을 확인하는 중이에요.';item.textContent='';
  for (const link of page.querySelectorAll('[data-mf-go]')) {
    const [screen,state]=link.dataset.mfGo.split('/');
    link.addEventListener('click',()=>navigate({screen,state}),{signal});
  }
  adapter.request('/purchases',null,signal).then(result=>{
    if (signal.aborted) return;
    const rows=result.items||[],open=rows.filter(row=>['AWAITING_CASH','AWAITING_CARD','PAID','DISPATCHED'].includes(row.status));
    orders.textContent=open.length+'건';
    const today=new Date(Date.now()+9*60*60*1000).toISOString().slice(0,10);
    const upcoming=open.flatMap(row=>(row.lines?.length?row.lines:[row]).map(line=>({day:line.serviceDate||row.serviceDate,product:line.productName||row.product})))
      .filter(line=>/^\d{4}-\d{2}-\d{2}$/.test(line.day)&&line.day>=today).sort((a,b)=>a.day.localeCompare(b.day))[0];
    date.textContent=upcoming?upcoming.day.replaceAll('-','.'):'예정된 납품이 없어요.';
    item.textContent=upcoming?.product||'';
  }).catch(error=>{if(!signal.aborted)date.textContent=adapter.message?.(error)||'납품 일정을 불러오지 못했어요.';});
  return dispose;
}
