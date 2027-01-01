import {browserFunction} from './browser-source.mjs';
import {digest,readVerifiedPart} from './private-review-part.mjs';
import {catalog,frames,cssGzip,cssHash} from './product-ui/catalog.gen.mjs';
import {activeCatalogFocusCss,selectionControlsCss,directionalControlsCss} from './product-ui/selection-controls.mjs';
import {orderToolbarFocusCss} from './research-app/order-menu.mjs';
import {drawerLayoutCss,researchInteractionCss} from './research-app/interaction-polish.mjs';
import {createCommonMotion} from './r3-common-motion.mjs';
import {managementCss} from './research-app/management.mjs';
import {businessClassPath,businessChoices,readBusinessCatalogue} from './research-app/business-picker.mjs';
import {memberReview} from './r3-ui/member-review.gen.mjs';
import {installQaFixtureAdapter} from './r3-ui/qa-fixture-adapter.mjs';
import {reviewMarketSource} from './research-app/price-source-adapter.mjs';
import {reviewBuyerExamples} from './research-app/environment.mjs';
import {reviewDeliveries} from './research-app/customer-fixture.mjs';
import {contactHistory} from './research-app/service-center.mjs';
import {ordersForDelivery} from './research-app/management.mjs';
import {today} from './research-app/customer-core.mjs';
import {reviewFixtureLabels,reviewInboxes} from './research-app/notification-fixture-source.mjs';
import {defaultNotificationPreferences} from './research-app/notification-preferences-contract.mjs';

const type='ORDER_MEMBER_REVIEW_V1';

export function memberReviewRequest(request,env,url){
  const local=url.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  if(env.IA_MEMBER_REVIEW==='off'||url.pathname!=='/ia'||(!local&&url.origin!=='https://order-ia-portal.pages.dev'))return false;
  const params=url.searchParams;
  if(params.get('view')!=='member-review'||params.size!==new Set(params.keys()).size)return false;
  if(params.has('frame')){
    return request.headers.get('Sec-Fetch-Dest')==='iframe'&&params.get('frame')==='1'&&
      (params.size===2||params.size===3&&params.get('mode')==='simple');
  }
  return params.size===1||params.size===2&&['320','390','1440'].includes(params.get('width'));
}

// Reuse only the buyer projections behind the existing fixed review scenes.
// No account, authority, transport or storage object crosses the frame boundary.
function buyerExamples(){
  const now=Date.now();
  const wallet=JSON.parse(reviewFixtureLabels(JSON.stringify(installQaFixtureAdapter(undefined,undefined,'buyer-wallet'))));
  // Normal navigation keeps the same orders as the wallet. Only an explicit
  // summary or calendar scene gets the corresponding research projection.
  const purchases=wallet.purchases.items;
  const summary=reviewBuyerExamples({screen:'profile',state:'payment-summary'},now,purchases);
  const {rows,initial,changeDates}=reviewDeliveries(ordersForDelivery(purchases),today());
  const calendar={initial:initial?.key,rows:rows.map(entry=>({key:entry.key,day:entry.day,choices:changeDates(entry)}))};
  const passOrderOptions=installQaFixtureAdapter(undefined,undefined,'buyer-pass-order-options');
  for(const pass of passOrderOptions.passes){
    pass.site=reviewFixtureLabels(pass.site);
    for(const offer of pass.offers)offer.label=reviewFixtureLabels(offer.label);
  }
  const {quotes}=reviewBuyerExamples({screen:'saved-quote',state:'list'},now);
  const businesses=reviewBuyerExamples({screen:'store-settings',state:'list'},now);
  const notifications=reviewInboxes(purchases[0].createdAt).buyer;
  return {quotes,businesses,purchases,wallet,passOrderOptions,cases:[],contactHistory,notifications,preferences:defaultNotificationPreferences(),summary,calendar};
}

// The existing OWNER channel carries only the reviewed pages, never a URL or a runtime.
let guide;
async function buyerPriceGuide(){
  async function verified(encoded,hash){
    const stream=new Blob([Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))]).stream();
    const bytes=await new Response(stream.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    if(await digest(bytes)!==hash)throw Error('Unverified catalogue entry');
    return new TextDecoder().decode(bytes);
  }
  const pages={};
  for(const state of ['overview','validity','conditions']){
    const {current}=catalog.find(row=>row.id==='price-policy/'+state+'/email');
    const html=await verified(frames[current],current);
    // The parent view owns the header, as in research-app/application.mjs.
    pages[state]=html.replace(' id="order-single"','').replace(/<header class="page-head">[^]*?<\/header>/,'');
  }
  const css=await verified(cssGzip,cssHash);
  const rules=(start,end,source=css)=>{
    const i=source.indexOf(start),j=source.indexOf(end,i);
    if(i<0||j<=i)throw Error('Missing catalogue style');
    return source.slice(i,j);
  };
  const base=activeCatalogFocusCss(rules(':root{--ink:','.ds .page-head{').replace(':root',':scope'))+
    rules('.ds .page-title{','.ds .brand{')+rules('.ds .btn{display','.ds .btn.wide{')+
    rules('@media(prefers-reduced-motion:reduce){.ds *', '@supports(height:1cap)');
  const titleWeight=':scope{--type-weight-title:700}';
  const style='@scope (#member-view > [data-price-guide]){'+base+titleWeight+
    rules('.ds .mf-page{width','.ds .mf-sr{')+rules('.ds .mf-actions{','.ds .mf-tag{')+
    rules('.ds .mf-kv{','.ds .mf-status{')+rules('.ds .mf-inline-tabs{','.ds .mf-time-grid')+
    ':scope '+managementCss.match(/\.mf-inline-tabs \[aria-current=page\]\{[^}]+\}/)[0]+'}';
  const result={priceGuide:JSON.stringify({pages,style})};
  // Only the fixed display catalogue enters the isolated buyer frame. No
  // booking client, live identity, form state or request is part of this view.
  const drawer=async state=>{
    const {current}=catalog.find(row=>row.id==='drawer/'+state+'/email');
    const raw=await verified(frames[current],current);
    return raw.replace(/<style id="r3-brand-account-menu">[^]*?<\/style>/,'');
  };
  const booking=await drawer('booking'),original=await drawer('info');
  const day=booking.match(/<button class="booking-day"[^>]*data-action="choose-consult-date"[^]*?<\/section>/)?.[0];
  if(!day||!original.includes('<label class="consult-memo">'))throw Error('Missing consultation calendar');
  const info=original.replace('<label class="consult-memo">',day+'<label class="consult-memo">');
  const motion=rules('.r3-wheel{position:relative','@media(prefers-reduced-motion:reduce){.r3-geometry',browserFunction(createCommonMotion));
  const panel=rules('#order-single .functional-drawer{box-shadow:', '#order-single [data-withdraw-dialog] .auth-sheet>.sheet-handle',researchInteractionCss);
  const surface='@scope (.research-drawer){'+activeCatalogFocusCss(rules(':root{--ink:','.ds .btn.is-loading{').replace(':root',':scope'))+
    rules('.ds .row{','.ds .stack{')+rules('.ds .check-row{','.ds .segmented{')+
    rules('.ds textarea{border:', '.ds .signature-label{')+rules('.ds .sr-only,.ds .notice.error.sr-only,','.ds .field.is-floating{')+
    rules('.ds,.ds *{scrollbar-width:none;', '.ds .scrollbar-select{')+
    rules('.t-panel-slide {','.t-page-slide {')+
    selectionControlsCss.replace(':root',':scope')+directionalControlsCss+motion+
    // This frame mounts the sheet beside the product column, not inside it.
    titleWeight+':scope{'+rules('--panel-open-dur:', '/* Page side-by-side */')+
    'max-width:var(--customer-width);margin-inline:auto;letter-spacing:normal;-webkit-font-smoothing:initial}:scope small{font-size:revert}}'+drawerLayoutCss+
    panel.replaceAll('#order-single',':is(#order-single,body[data-member-tools])');
  result.consultation=JSON.stringify({info,booking,style:surface});
  // The grid and deck share the same sealed navigation sheet. Never send the scene's HTML.
  try{
    const {passSearchTagCss}=await import('./product-ui/pass-search-tag.mjs');
    const {productPanelCss}=await import('./product-account-panels.mjs');
    const {mountResearchScenePanel}=await import('./research-app/scene-panels.mjs');
    const {current}=catalog.find(row=>row.id==='passes/grid/email');
    const html=await verified(frames[current],current);
    const nav=html.match(/<style id="r3-navigation">([^]*?)<\/style>/)[1];
    const panel=String(mountResearchScenePanel).match(/\.research-scene-panel>\.page\{[a-z0-9%;:-]+\}/)[0];
    // The toolbar's .obm-panel ancestor sits above this sheet's @scope root.
    // Inherit the menu's existing theme. Only the catalogue document owns :root.
    result.passStyle=orderToolbarFocusCss+
      rules('.obm-panel .product-panel-body{','.obm-panel .product-panel-body .ops-form-grid',productPanelCss)+
      rules('.obm-panel .product-panel-body .btn{','.obm-panel .product-panel-body :is(.ops-table-wrap',productPanelCss)+
      rules('.obm-panel .product-panel-body h1,','.obm-panel .product-panel-body .note{',productPanelCss)+
      '@scope (.obm-panel .obm-panel-content:has(>.research-scene-panel[data-app-screen=passes])){'+panel+base.slice(base.indexOf('.ds{'))+
      titleWeight+':scope{'+rules('--duration-quick:', ';',base)+'}:scope .pass-search [data-search-detail] .ticket-item small{font-size:revert}'+
      rules('.ds .icon-btn{','.ds .btn{display')+rules('.ds .btn.wide{','.ds .btn.is-loading{')+
      rules('.ds .row{','.ds .stack{')+rules('.ds .empty{','.ds .check-row{')+
      rules('.ds .segmented{','.ds .spinner{')+passSearchTagCss+
      '.order-toolbar-choice{--ink:var(--text-primary)}'+
      rules(':root{','label.order-choice-row',selectionControlsCss).replace(':root',':scope')+directionalControlsCss+
      rules('.ds input::placeholder{','.ds .field-icon{')+rules('.ds .row-copy small{','.ds .avatar{')+
      rules('.ds .row>*,.ds .split>*','.ds .chip{flex-shrink:0')+
      rules('.ds .sr-only{','.ds .profile-trigger{',nav)+
      rules('.ds .search-input-wrap,','.ds .profile-trigger .avatar{',nav)+
      rules('.ds .quote-search-row .row-copy{min-width:', '.ds .menu-line[aria-disabled',nav)+
      rules('@container(max-width:350px){.ds .order-pass{','.ds .nav-sample{',nav)+
      rules('.ds .pass-toolbar,.ds .site-chips', '.ds .account-trigger{',nav)+
      rules('@keyframes pass-detail-enter','.ds .consult-ticket{',nav)+
      rules('@media(prefers-reduced-motion:reduce){.ds .expanded-pass:not([hidden]),.ds .consult-ticket-detail','.ds .customer-panel-page',nav)+'}';
  }catch{ /* A missing pass sheet must not affect the verified price guide. */ }
  return result;
}

// The owner session stays on the server. This tab remembers only synthetic
// sign-in time and read state for this exact product commit.
function runMemberReview(commit,protocol,examples,createResearchPriceStore){
  let market;
  const key='order.member-review.v1.'+commit,ttl=30*60*1000;
  const stage=document.querySelector('main'),status=document.getElementById('status');
  const fill=document.getElementById('fill'),hint=document.getElementById('hint');
  let frame,port,timer,member=null,ready=false,examplesSent=false;
  function valid(value){
    const now=Date.now();
    return Number.isSafeInteger(value?.at)&&value.at<=now&&now-value.at<ttl&&typeof value.unread==='boolean';
  }
  function save(){
    try{
      if(member)sessionStorage.setItem(key,JSON.stringify({at:member.at,unread:member.unread}));
      else sessionStorage.removeItem(key);
    }catch{/* Storage can be unavailable. Keep the state in this document only. */}
  }
  function render(){
    status.textContent=member?'구매 회원':'비회원';
    hint.hidden=!member;fill.hidden=!!member;fill.disabled=!ready||!!member;
    clearTimeout(timer);
    if(member)timer=setTimeout(()=>{if(!expire())render();},Math.max(0,member.at+ttl-Date.now()));
  }
  function dispose(){
    market?.destroy();market=null;
    clearTimeout(timer);ready=false;examplesSent=false;
    port?.close();port=null;frame?.remove();frame=null;
  }
  function mount(mode){
    const restoreFocus=mode&&document.hasFocus()&&document.activeElement===frame;
    dispose();
    frame=document.createElement('iframe');
    frame.title='합성 계정으로 정규본 검수';
    frame.setAttribute('sandbox','allow-scripts');
    frame.src='/ia?view=member-review&frame=1'+(mode==='simple'?'&mode=simple':'')+(mode?'#/form':'');
    stage.append(frame);
    if(restoreFocus)frame.focus({preventScroll:true});
    render();
  }
  function reset(){member=null;save();mount();}
  function expire(){
    if(member&&!valid(member)){reset();return true;}
    return false;
  }
  function restore(){
    try{member=JSON.parse(sessionStorage.getItem(key));}catch{/* Remain in memory. */}
    if(!valid(member)){member=null;save();}
    mount();
  }
  window.addEventListener('message',event=>{
    if(!frame||event.source!==frame.contentWindow||event.origin!=='null'||event.data!==protocol||event.ports.length!==1||expire())return;
    port?.close();ready=false;
    const channel=port=event.ports[0];
    channel.onmessage=async({data})=>{
      if(port!==channel||expire())return;
      if(data==='signed-out'){reset();return;}
      if(data?.chart&&member&&examplesSent&&Number.isSafeInteger(data.id)){
        const params=new URLSearchParams();
        for(const key of ['shell','grade','from','to']){
          const value=data.chart[key];
          if(typeof value==='string'&&value&&value.length<=64)params.set(key,value);
        }
        let chart=null;
        try{
          market??=createResearchPriceStore({scenario:'normal',now:new Date().toISOString()});
          chart=await market.request('/workspace/chart?'+params);
        }catch{ /* Use the retained error and retry state. */ }
        if(port===channel&&member&&!expire())channel.postMessage({chart,id:data.id});
        return;
      }
      if(data==='examples'){
        if(!member||examplesSent)return;
        examplesSent=true;
        const {summary,calendar,...sample}=examples;
        if(location.hash==='#saved-quote/empty/email')sample.quotes=[];
        if(['#profile/delivery-summary/email','#profile/payment-summary/email'].includes(location.hash))Object.assign(sample,summary);
        if(['#delivery-schedule/calendar/email','#delivery-schedule/detail/email'].includes(location.hash))sample.calendar=calendar;
        channel.postMessage({examples:sample});
        return;
      }
      if(ready&&(data==='simple'||data==='detailed'&&member)){mount(data);return;}
      if(data==='ready')ready=true;
      else if(data==='signed-in'&&!member){member={at:Date.now(),unread:true};save();}
      else if(data==='read'&&member){member.unread=false;save();}
      else return;
      render();
    };
    render();
    channel.postMessage({active:!!member,unread:member?.unread===true});
  });
  fill.onclick=()=>{if(!expire()&&!member&&ready)port?.postMessage('fill');};
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)expire();});
  window.addEventListener('pagehide',dispose);
  window.addEventListener('pageshow',event=>{if(event.persisted)restore();});
  restore();
}

async function parentPage(nonce,width,assets,origin){
  // Use the same pinned local asset as the application. Only signed-in
  // examples receive ordered choices, never tax codes or a transport handle.
  const sample=buyerExamples();
  const approved=await (guide??=buyerPriceGuide().catch(()=>null));
  sample.priceGuide=approved?.priceGuide||null;
  sample.passStyle=approved?.passStyle||'';
  sample.consultation=approved?.consultation||null;
  try {
    const request=new Request(new URL(businessClassPath,origin),{redirect:'manual',headers:{'Accept-Encoding':'identity'}});
    const data=await readBusinessCatalogue(await assets.fetch(request));
    sample.businessClasses=businessChoices(data).options;
  } catch { /* Registration permits manual input if the catalogue is unavailable. */ }
  const examples=JSON.stringify(sample).replaceAll('<','\\u003c');
  return `<!doctype html><html lang="ko"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>오더 · 합성 회원 검수</title>
<style>
*{box-sizing:border-box}body{margin:0;height:100vh;height:100dvh;display:grid;grid-template-rows:auto minmax(0,1fr);font:14px/1.4 Pretendard,system-ui,sans-serif;color:#191f28;background:#f2f4f6}
header{display:flex;align-items:center;justify-content:center;gap:16px;min-height:48px;padding:0 12px;background:#fff;border-bottom:1px solid #e5e8eb;word-break:keep-all}
strong,button,#hint{white-space:nowrap}span{color:#4e5968}
button{font:inherit;font-weight:600;min-height:40px;padding:4px 12px;border:0;border-radius:8px;background:#315de6;color:#fff;cursor:pointer}
button:disabled{background:#e5e8eb;color:#4e5968;cursor:default}
main{display:flex;min-width:0;overflow:auto}
iframe{flex:none;margin-inline:auto;border:0;width:${width?width+'px':'100%'};height:100%;background:#fff}
@media(max-width:480px){header{font-size:13px;gap:8px;padding-inline:8px}button{padding-inline:8px}span{text-align:center}}
</style>
<header><strong id="status" role="status">비회원</strong><span>합성 검수 · 실제 정보 입력 금지</span><button type="button" id="fill" disabled>테스트 계정 입력</button><span id="hint" hidden>프로필 → 로그아웃</span></header>
<main></main><script nonce="${nonce}">(${browserFunction(runMemberReview)})('${memberReview.commit}','${type}',${examples},${reviewMarketSource()})</script></html>`;
}

export async function serveMemberReview(request,env,url,base,nonce){
  const frame=url.searchParams.has('frame');
  const policy="default-src 'none'; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; worker-src 'none'; style-src 'unsafe-inline'; ";
  const headers={...base,'Content-Type':'text/html; charset=utf-8',
    'X-Frame-Options':frame?'SAMEORIGIN':'DENY',
    'Content-Security-Policy':policy+(frame?
      `sandbox allow-scripts; frame-ancestors 'self'; script-src 'nonce-${nonce}' data:; img-src data:; font-src data:`:
      `frame-src 'self'; frame-ancestors 'none'; script-src 'nonce-${nonce}'`)};
  try{
    const {commit,digest}=memberReview;
    if(!/^[a-f0-9]{40}$/.test(commit)||!/^[a-f0-9]{64}$/.test(digest)||!env.ASSETS?.fetch)throw Error('Review unavailable');
    let html;
    if(frame){
      const pack=await readVerifiedPart(env.ASSETS,url.origin,'qa-shell',digest);
      if(pack.type!==type||pack.commit!==commit||typeof pack.html!=='string')throw Error('Invalid review');
      let count=0;
      html=pack.html.replace(/<script(?=>| type="(?:application\/json" id="qa-lab-identity|importmap|module)">)/g,()=>{
        count++;
        return '<script nonce="'+nonce+'"';
      });
      if(count!==4)throw Error('Unexpected review script set');
    }else html=await parentPage(nonce,url.searchParams.get('width'),env.ASSETS,url.origin);
    return new Response(request.method==='HEAD'?null:html,{headers});
  }catch{
    return new Response(request.method==='HEAD'?null:'합성 회원 검수 화면을 불러올 수 없습니다.',{status:503,headers:{...base,'Content-Type':'text/plain; charset=utf-8'}});
  }
}
