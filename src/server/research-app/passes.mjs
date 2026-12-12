import {mountToolbarSelect} from './toolbar-select.mjs';
const units={tray:'판',pack:'팩',box:'상자',piece:'개'};
const statuses={AWAITING_CASH:['입금 대기','review'],AWAITING_CARD:['결제 대기','review'],PAID:['결제 완료','active'],DISPATCHED:['배송 중','active'],RECEIVED:['수령 확인','active'],CANCELLED:['취소','expired']};
const quantity=(value,unit)=>Number.isFinite(Number(value))?Number(value).toLocaleString('ko-KR')+(units[unit]||'판'):'수량 확인';
const day=value=>String(value||'').slice(0,10).replaceAll('-','.');

/** Public display fields only. Neither an expired quote nor a role label can
 * grant receipt rights; those come from the current purchase actions. */
export function researchPassRows(purchases={},workspace={},now=Date.now()){
  const rows=[],ordered=new Set(),businesses=workspace.businesses||[];
  const quotesById=new Map((workspace.quotes||[]).map(quote=>[quote.id,quote]));
  const siteFields=(org,site,label,business)=>({
    site:String(label),
    siteKey:site?JSON.stringify([org||null,site]):JSON.stringify([null,null,label]),
    siteHint:[business?.branchName,business?.siteName,business?.district,business?.region,business?.road,business?.address]
      .find(text=>typeof text==='string'&&text.trim()&&text.trim()!==label)?.trim()||''
  });
  for(const item of purchases.items||[]){
    if(!item?.id)continue;const [status,tone]=statuses[item.status]||['상태 확인','review'];ordered.add(item.quoteId);
    // Older receipts may have only a local site key. Prefer their linked quote
    // and only infer an organization from membership when the site is unique.
    const quote=quotesById.get(item.quoteId);
    const site=item.targetId||quote?.site_id;
    const org=item.buyerOrgId||(quote?.site_id===site?quote?.org_id:null);
    const candidates=businesses.filter(b=>b.site_id===site&&(!org||org===b.org_id));
    const business=candidates.length===1?candidates[0]:null;
    const location=siteFields(org||business?.org_id,site,business?.businessName||item.target||site||'내 사업장',business);
    const lines=(Array.isArray(item.lines)&&item.lines.length?item.lines:[{productName:item.product,quantity:item.quantity,unit:item.unit||'tray',serviceDate:item.serviceDate}]).map(line=>[String(line.productName||line.product||'주문 품목'),quantity(line.quantity,line.unit),line.serviceDate?'납품 '+day(line.serviceDate):'주문 내역']);
    rows.push({id:String(item.id),purchaseId:String(item.id),revision:item.revision,date:day(item.date||item.createdAt),...location,status,tone,lines,received:item.status==='RECEIVED',canReceive:item.status==='DISPATCHED'&&Array.isArray(item.actions)&&item.actions.includes('receive'),quoteId:item.quoteId||null});
  }
  for(const quote of workspace.quotes||[]){
    if(!quote?.id||ordered.has(quote.id))continue;
    const expired=Boolean(quote.expires_at)&&Date.parse(quote.expires_at)<=now,business=businesses.find(b=>b.org_id===quote.org_id&&b.site_id===quote.site_id);
    const lines=(Array.isArray(quote.lines)&&quote.lines.length?quote.lines:[{productName:quote.productName,quantity:quote.deliveryQty,unit:quote.unit,serviceDate:quote.serviceDate}]).map(line=>[String(line.productName||'발급 견적'),quantity(line.quantity,line.unit),line.serviceDate?'납품 '+day(line.serviceDate):'발급 견적']);
    rows.push({id:'quote:'+quote.id,quoteId:quote.id,date:day(quote.issued_at||quote.serviceDate),...siteFields(quote.org_id,quote.site_id,business?.businessName||quote.businessName||quote.site_id||'내 사업장',business),status:expired?'지난 견적':quote.deliveryState?'납품 요청':'발급 견적',tone:expired?'expired':quote.deliveryState?'booked':'review',lines,received:false,canReceive:false});
  }
  return rows;
}

function reviewRows(rows,api,adapter,renderer,state){
        if(api.reviewScenario===true&&adapter.fixture?.inspect().source.kind==='dummy'){
          // Review the published examples without mutating a purchase, its
          // receipt permissions, or the session's ordinary order collection.
          if(renderer.screen==='passes'&&state==='empty')rows=[];
          if(renderer.screen==='passes'&&state==='expired'&&!rows.some(row=>row.tone==='expired')){
            const expired=renderer.reviewPasses.find(row=>row.tone==='expired');
            rows=[...rows,expired];
          }
          if(renderer.screen==='search'&&['empty','detail'].includes(state)){
            const compound=rows.find(row=>row.lines.length>1)||renderer.reviewPasses.find(row=>row.lines.length>1);
            rows=[compound,...rows.filter(row=>row.id!==compound.id)];
          }
        }
  return rows;
}
export function installResearchPasses(win=window,bindToolbarMenu){
  return installPassCollection(win,bindToolbarMenu,{adjustRows:reviewRows,sourceName:adapter=>adapter.fixture?'qa-fixture':'service'});
}
export function installPassCollection(win=window,bindToolbarMenu,{adjustRows,sourceName=()=>'service'}={}){
  if(win.ORDER_RESEARCH_PASSES)return win.ORDER_RESEARCH_PASSES;
  const active=new Set();
  function mount(root,state,api,renderer){
    const document=root.ownerDocument,controller=new win.AbortController(),signal=controller.signal,adapter=api.adapter,pending=new Map();let disposeRuntime,disposeSort,disposed=false,generation=0;
    const dispose=()=>{if(disposed)return;disposed=true;generation++;controller.abort();api.signal?.removeEventListener('abort',dispose);disposeSort?.();disposeRuntime?.();active.delete(dispose);};active.add(dispose);api.signal?.addEventListener('abort',dispose,{once:true});
    // Authored scene styles can live inside its original nested <main>. Keep
    // those same nodes across data paints, including loading and retry states.
    const sourceStyles=[...root.querySelectorAll('style')];
    const live=()=>!disposed&&!signal.aborted;
    const paint=(state,rows)=>{
      disposeSort?.();disposeRuntime?.();renderer.setRows(rows);root.innerHTML=renderer.render(state);root.prepend(...sourceStyles);
      // This application/panel has one retained header. Repainting data cannot
      // introduce a second brand or a static sample label.
      for(const element of root.querySelectorAll('.page-head,.brand,.nav-sample'))element.remove();
      if(renderer.screen==='passes'){
        const style=document.createElement('style');
        style.textContent=`
          .ds .passes-page .pass-stage{isolation:isolate}
          .ds .passes-page .pass-stage:not(.is-deck):not(.pass-loading):not([hidden]){
            display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;height:auto
          }
          .ds .passes-page .pass-stage:not(.is-deck):not(.pass-loading)>.order-pass{
            position:relative;inset:auto;width:100%
          }
          .ds .passes-page .expired-reminder{z-index:2}
          .ds .passes-page .pass-toolbar{
            display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin:12px 0
          }
          .ds .passes-page .pass-toolbar>.order-pass-sort{display:flex;flex:1 1 144px;align-items:center;gap:8px;min-width:0;white-space:nowrap}
          .ds .passes-page .order-toolbar-field{width:132px;max-width:100%}
          .ds .passes-page .pass-view{display:inline-flex;flex:none;width:auto;align-items:center}
          .ds .passes-page .pass-view button{width:44px;min-height:44px;padding:0}
          .ds .passes-page .pass-view button[aria-pressed=true]{background:var(--order-control-active,#315de6);color:#fff}
          .ds .passes-page .site-chips{
            flex-wrap:nowrap;align-items:center;gap:8px;max-width:100%;overflow-x:auto;
            margin:0 0 16px;padding:2px 0 4px;scrollbar-width:thin
          }
          .ds .passes-page .site-chips button{
            flex:0 0 auto;align-items:center;max-width:min(100%,240px);min-height:44px;
            padding:8px 14px;border-radius:999px;white-space:nowrap
          }
          #order-single .passes-page{padding:24px;box-sizing:border-box}
          #order-single .passes-page .page-title{margin:0 0 20px}
          #order-single .passes-page h1{margin:0;font-family:inherit;font-size:20px;font-weight:700;line-height:1.4;letter-spacing:-.035em}
          .ds .passes-page .collection-search{background:#f2f4f6;border-radius:12px;padding-inline:14px}
          .ds .passes-page .collection-search>summary{min-height:48px;font-size:14px;font-weight:600;gap:8px;color:#455362}
          /* The account panel already supplies a heading and horizontal inset. */
          #order-single .obm-panel .passes-page{padding:8px 0 16px}
          #order-single .obm-panel .passes-page .page-title:not(:has(button,a)){display:none}
          .ds .passes-page .order-pass-sort{font-size:13px;color:#52616f}
          .ds .passes-page .pass-view{border:0;border-radius:12px;padding:3px;background:#f2f4f6}
          .ds .passes-page .pass-view button{border:0;border-radius:9px;background:transparent;color:#576675}
          .ds .passes-page .site-chips button{border:0;background:#f2f4f6;color:#455362;font-size:13px;font-weight:600}
          .ds .passes-page .site-chips button[aria-pressed=true]{background:var(--order-control-active,#315de6);color:#fff}
          .ds .passes-page .order-pass{display:flex;flex-direction:column;align-items:stretch;box-sizing:border-box;min-width:0;mask-image:radial-gradient(circle 5px at 0 calc(100% - 44px),transparent 94%,black 100%),radial-gradient(circle 5px at 100% calc(100% - 44px),transparent 94%,black 100%);mask-composite:intersect;border:0;border-radius:16px;background:#f5f7fa;padding:14px 14px 0;color:#191f28}
          .ds .passes-page .pass-stage:not(.is-deck)>.order-pass{height:auto;min-height:208px}
          .ds .passes-page .order-pass>.row:first-child{display:flex;flex-wrap:wrap;justify-content:flex-start;gap:5px 8px;align-items:center}
          .ds .passes-page .order-pass .pass-state{font-size:11px;line-height:17px;font-weight:600;padding:2px 7px;border-radius:6px}
          .ds .passes-page .order-pass .pass-date{font-size:11px;line-height:17px;color:#52616f;white-space:nowrap}
          .ds .passes-page .order-pass h2{margin:14px 0 3px;font-size:16px;line-height:1.4;letter-spacing:-.035em;word-break:keep-all;overflow-wrap:anywhere}
          .ds .passes-page .order-pass>p{font-size:13px;line-height:1.45;margin:0;color:#52616f;word-break:keep-all;overflow-wrap:anywhere}
          .ds .passes-page .order-pass .pass-quantity{margin:5px 0 14px;font-size:21px;line-height:1.3;letter-spacing:-.035em}
          .ds .passes-page .order-pass .pass-perforation{position:static;inset:auto;margin:auto 0 0;border:0;border-top:1px dashed #ccd4de}
          .ds .passes-page .order-pass>.row:last-child{position:static;inset:auto}
          .ds .passes-page .pass-open{display:flex;justify-content:space-between;align-items:center;gap:4px;width:100%;min-height:44px;padding:0;border:0;background:transparent;color:#3159c8;font:inherit;font-size:13px;font-weight:700;text-align:start}
          .ds .passes-page .pass-stage.is-deck .order-pass{background:#f5f7fa;padding:22px 22px 0;box-shadow:0 5px 20px #191f2818}
          .ds .passes-page .pass-stage.is-deck .order-pass h2{margin-top:26px;font-size:23px}
          .ds .passes-page .pass-stage.is-deck .pass-quantity{font-size:30px}
          .ds .passes-page .expanded-pass .ticket-detail,.ds .passes-page .empty-ticket{background:#f5f7fa;border-radius:16px}
          .ds .passes-page .expanded-pass .ticket-item{padding:5px 0;gap:4px 10px}
          .ds .passes-page .empty-ticket .btn{background:var(--order-control-active,#315de6);color:white;border:0}
        `;
        root.prepend(style);
        const sort=root.querySelector('[data-sort]');
        if(sort){
          const label=sort.closest('label');
          if(label){const field=document.createElement('div');field.className='order-pass-sort';field.append(...label.childNodes);label.replaceWith(field);}
          disposeSort=mountToolbarSelect(sort,bindToolbarMenu,'order-pass-sort','spring');
        }
      }
      disposeRuntime=renderer.mount(root,state,{...api,signal,passReceipt:receive});
      root.dataset.passDataSource=sourceName(adapter);
    };
    async function receive(pass,button){
      if(!live()||!pass.canReceive||!pass.purchaseId||!Number.isSafeInteger(pass.revision))throw Error('수령 확인 가능한 주문을 다시 불러와 주세요.');
      const key=pass.purchaseId+':'+pass.revision;let command=pending.get(key);
      if(!command){command={action:'receive',id:pass.purchaseId,expectedRevision:pass.revision,requestKey:win.crypto.randomUUID()};pending.set(key,command);}
      const request=async({signal:motionSignal=signal}={})=>{
        const result=await adapter.request('/purchases',command,win.AbortSignal.any?win.AbortSignal.any([signal,motionSignal]):signal);
        if(!live()||motionSignal.aborted)throw new win.DOMException('Aborted','AbortError');
        const item=result?.item;
        if(item?.id!==command.id||item.status!=='RECEIVED'||!Number.isSafeInteger(item.revision)||item.revision!==command.expectedRevision+1)throw Error('수령 결과를 확인하지 못했어요. 다시 시도해 주세요.');
        return item;
      };
      const item=api.motion?.run?await api.motion.run(button,request,{labels:{pending:'수령 확인 중',success:'수령 확인',error:'다시 시도'}}):await request();
      if(!live())throw new win.DOMException('Aborted','AbortError');
      pending.delete(key);return item;
    }
    async function load(){
      const own=++generation;root.dataset.passDataState='loading';
      const placeholders=Array.from({length:3},(_,i)=>({id:'loading-'+i,date:'0000.00.00',site:'사업장 견적',status:'불러오는 중',tone:'review',lines:[['주문 품목','000판','납품일']]}));
      paint(renderer.screen==='passes'?'loading':'empty',placeholders);
      const stage=root.querySelector('.pass-stage,.pass-search');stage?.setAttribute('aria-busy','true');
      let loading;if(renderer.screen==='search')loading=win.ORDER_COMMON_MOTION?.skeleton(stage);
      try{
        const [purchases,workspace]=await Promise.all([adapter.request('/purchases',null,signal),typeof adapter.roleRequest==='function'?adapter.roleRequest('/workspace',null,signal):Promise.resolve({quotes:[],businesses:[]})]);
        if(!live()||own!==generation)return;
        loading?.destroy();
        let rows=researchPassRows(purchases,workspace);
        if(adjustRows)rows=adjustRows(rows,api,adapter,renderer,state);
        const actual=renderer.screen==='passes'?(rows.length?(state==='deck'?'deck':'grid'):'empty'):(state==='detail'&&!rows.length?'empty':state);
        paint(actual,rows);root.dataset.passDataState='ready';
      }catch(error){
        if(!live()||own!==generation)return;loading?.destroy();disposeSort?.();disposeRuntime?.();disposeRuntime=null;root.dataset.passDataState='error';
        const notice=document.createElement('p');notice.setAttribute('role','alert');notice.textContent=adapter.message?.(error)||'오더 패스를 불러오지 못했어요.';
        const retry=document.createElement('button');retry.type='button';retry.className='btn secondary';retry.textContent='다시 불러오기';retry.addEventListener('click',load,{signal});root.replaceChildren(...sourceStyles,notice,retry);
      }finally{loading?.destroy();}
    }
    if(api.signal?.aborted){dispose();return dispose;}const ready=load();dispose.ready=ready;return dispose;
  }
  const installed={mount,destroy(){for(const dispose of [...active])dispose();delete win.ORDER_RESEARCH_PASSES;}};win.ORDER_RESEARCH_PASSES=installed;return installed;
}
