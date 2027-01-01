import {adminSections,mountAdminNavigation} from './research-app/admin-workspace.mjs';
import {createAdminControls} from './research-app/admin-records.mjs';
import {adminStyle} from './research-app/admin-style.mjs';
import {adminControlsCss,adminSummaryRuntime} from './product-ui/admin-controls.mjs';
import {activeCatalogFocusCss,scopeCatalogCss} from './product-ui/selection-controls.mjs';
import {recoveryBootstrap,accountRecoveryCss} from './account-recovery-bootstrap.mjs';
import {installAccountFeedback,accountFeedbackCss,accountFeedbackRuntime} from './product-ui/auth-feedback.mjs';
import {accountPanelStates} from './research-app/account-panel-states.mjs';
import {mountBrandAccountMenu} from './order-engine/browser/brand-account-menu.mjs';
import {openPassOrder,passOrderCss} from './product-ui/pass-order.mjs';
import {openEggMarketChart} from './product-ui/egg-market-chart.mjs';
import {eggMarketChartCss} from './product-ui/egg-market-chart-style.mjs';
import {onboardingMarketChartSource} from './product-ui/onboarding-market-chart.mjs';
import {onboardingCardResizeSource} from './product-ui/onboarding-card-resize.mjs';
import {catalog,frames,cssGzip} from './product-ui/catalog.gen.mjs';
import {productFontCss} from './product-fonts.mjs';
import {onboardingGooeyCss} from './product-ui/onboarding-gooey-style.mjs';
import {runtimes} from './product-ui/runtime.gen.mjs';
import {getProductApplicationDocument} from './product-ui/documents.mjs';
import {getProductUiBootstrap,buttonCss} from './product-ui/bootstrap.gen.mjs';
import {browserFunction} from './browser-source.mjs';
import {installProductAdapter} from './product-app-adapter.mjs';
import {brandMotionScript,brandAccountCss,sharedCoreScript,commonMotionScript,sharedTemplates} from './product-ui/assets.gen.mjs';
import {brandPanelUiCss as retainedPanelCss} from './order-engine/browser/brand-panel-ui.gen.mjs';
import {getProductPanelBootstrap} from './product-account-panels.mjs';
import {getProductAuthSheetBootstrap} from './product-auth-sheet.mjs';
import {notificationSettingsBootstrap,notificationSettingsCss} from './notification-settings-bootstrap.mjs';
const brandPanelUiCss=activeCatalogFocusCss(retainedPanelCss);

const js=value=>JSON.stringify(value).replaceAll('<','\\u003c');
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const inflate=async value=>new Response(new Blob([Uint8Array.from(atob(value),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
let styles;
export function productBootstrap(nonce,context,panels,authSheet){return `<script nonce="${nonce}">(${browserFunction(installAccountFeedback)})(window);\n${recoveryBootstrap}\n${sharedCoreScript}\n${commonMotionScript}\n${getProductUiBootstrap().script}\n${notificationSettingsBootstrap()}\n(${browserFunction(installProductAdapter)})(${js(context)});\n${panels?.script||''}\n${authSheet?.script||''}</script>`;}
export function injectProductContext(html,nonce,context,panels){
 return html.replace('</head>',()=>'<style>'+productFontCss+brandPanelUiCss+getProductUiBootstrap().css+notificationSettingsCss+(panels?.css||'')+'</style>'+productBootstrap(nonce,context,panels)+'</head>');
}
function bootProductDocument(screen,state,introArtSource,reviewLibrary=false,panelState=null,operator=null,adminPreviews=null){
 const root=document.getElementById('order-single'),adapter=window.ORDER_APP_ADAPTER;
 let currentState=state,authSheet=null;
 const announce=()=>window.parent?.postMessage({scope:'ORDER_PRODUCT_RUNTIME',type:'ready',runId:adapter?.context.runId,persona:adapter?.context.persona,documentId:adapter?.context.documentId,screen,state:currentState,payload:{path:location.pathname+location.search},componentVariant:document.documentElement.dataset.productComponentVariant||null,source:adapter?.context.source},location.origin);
 const status=text=>{let output=document.querySelector('[data-product-status]');if(!output){output=document.createElement('p');output.dataset.productStatus='';output.className='muted';output.setAttribute('role','status');root.append(output);}output.textContent=text;};
 const api={mode:'product',interactive:true,readMarketChart:(query,{signal})=>adapter.priceRequest('/workspace/chart?'+new URLSearchParams(query),undefined,signal),screen,variant:'email',adapter,brandAccount:window.ORDER_BRAND_ACCOUNT_CONTEXT,
  reduced:()=>matchMedia('(prefers-reduced-motion: reduce)').matches,
  select(next,nextState,nextOptions={}){
   if(authSheet?.select(next,nextState,nextOptions))return;
   // Keep the current sales filters or email draft when reselecting the active tab.
   if(operator&&next===screen&&nextState===currentState&&(screen==='admin-analytics'||screen==='member-email-templates'))return;
   if(['simple-r3','detailed-r3'].includes(next)){
    const url=new URL(location.href);url.searchParams.set('view',next);url.searchParams.delete('screen');url.searchParams.delete('state');url.searchParams.delete('componentVariant');location.assign(url);return;
   }
   // Moving between the four introduction steps must keep the same header,
   // original CODE1 paths and account panel. Only the authored main/tray change.
   if(screen==='onboarding'&&next===screen&&/^(guest|member)-[1-4]$/.test(nextState||'')&&nextState.split('-')[0]===currentState.split('-')[0]){
    const module=window.ORDER_DESIGN_MODULES?.find(m=>m.id===screen);
    const next=document.createElement('template');next.innerHTML=module.render(nextState);
    const art=next.content.querySelector('[data-intro-art]');
    if(art&&typeof introArtSource==='string'&&introArtSource.startsWith('data:image/webp;base64,'))art.src=introArtSource;
    const event=new CustomEvent('r3-onboarding-state',{cancelable:true,detail:{state:nextState,markup:next.innerHTML}});
    root.dispatchEvent(event);
    if(event.defaultPrevented){currentState=nextState;api.localState(nextState);const url=new URL(location.href);url.searchParams.set('state',nextState);history.replaceState(null,'',url);announce();return;}
   }
   // A review opens the original isolated preview, never a run-backed order.
   if(adminPreviews&&Object.hasOwn(adminPreviews,next)&&(!nextState||nextState===adminPreviews[next])){
    location.assign('/ia?'+new URLSearchParams({view:'research-r3',screen:next,state:adminPreviews[next],variant:'email',mode:'simple',preview:'single'})+'#operator-preview');return;
   }
   if(['admin-orders','admin-payments','customer-orders','order-detail','trade-documents'].includes(next)){next='store-purchase';nextState='select';}
   if(!(reviewLibrary&&next==='component-library')&&!['onboarding','login','signup','otp','password','terms','profile','account-settings','store-purchase','delivery-request','admin-shipments','supplier-shipments','admin-analytics','admin-revenue-rules','member-email-templates','business','proof','signature','receipt','admin-billing','admin-overview','drawer','passes','delivery-schedule','payment-settlements'].includes(next)){status('이 화면은 아직 제품 기능에 연결되지 않았어요. 기존 기록에서 설계를 검토할 수 있습니다.');return;}
   const url=new URL(location.href);url.searchParams.set('screen',next);url.searchParams.set('state',nextState||'default');if(next==='component-library'&&typeof nextOptions?.componentVariant==='string'&&/^[-\w]{1,100}$/.test(nextOptions.componentVariant))url.searchParams.set('componentVariant',nextOptions.componentVariant);else url.searchParams.delete('componentVariant');location.assign(url);
  },
  localState(next){document.documentElement.dataset.productState=next;},toast:status,
  // The original authoring API name is retained for old source compatibility.
  // It cannot invoke the fixture's completion callback in a product runtime.
  demoSuccess(){status('이 동작은 연결된 서버 기능이 필요해요. 완료 처리하지 않았습니다.');return Promise.resolve({ok:false,error:'PRODUCT_ADAPTER_REQUIRED'});}
 };
 if(screen==='onboarding')authSheet=window.ORDER_AUTH_SHEET?.attach(root,api,{getState:()=>currentState});
 const accountController=new AbortController();
 if(operator)api.adminControls=operator.controls(root,accountController.signal,status);
 const disposeShared=window.QAUI?.sharedMount?.(root,api);
 const management=['delivery-schedule','payment-settlements'].includes(screen);
 const module=window.ORDER_DESIGN_MODULES?.find(m=>m.id===(management?'profile':screen));
 const fullInbox=screen==='profile'&&state==='notification'&&new URL(location.href).searchParams.get('inbox')==='all';
 const mountState=fullInbox||panelState||management?'default':state;
 if(screen==='otp')window.ORDER_ACCOUNT_FEEDBACK?.bindOtp(root,api);
 const dispose=window.ORDER_PRODUCT_UI?.mount(module,root,mountState,api)||module?.mount?.(root,mountState,api);
 if(operator)operator.mount(root,{screen,state,label:operator.label},operator.sections,api.adminControls,api.select);
 if(!module)status('이 화면의 동작 연결을 준비하고 있어요.');
 if(screen==='password')window.ORDER_ACCOUNT_LOOKUP?.(root,{...api,state:currentState},accountController.signal);
 if(['signup','otp','terms'].includes(screen))window.ORDER_ACCOUNT_FEEDBACK?.mount(root,api,{screen,state,signal:accountController.signal});
 if(panelState&&!fullInbox)root.querySelector('.obm-brand')?.__orderAccountMenu?.open(panelState[0],{title:panelState[1],parents:true});
 else if(management){
   const container=root.querySelector('[data-account-menu-host]');root.querySelector('.page-head h1')?.remove();
   if(container)window.ORDER_ACCOUNT_WORKFLOWS.management({container,screen,adapter,signal:accountController.signal,navigate:({screen,state})=>api.select(screen,state)});
 }else if(screen==='profile'){
  const container=root.querySelector('[data-account-menu-host]');
  if(container&&fullInbox){window.ORDER_BRAND_ACCOUNT_CONTEXT.renderPanel({id:'notifications',notificationMode:'full',container,signal:accountController.signal,
    openDetail:(id,title)=>root.querySelector('.obm-brand')?.__orderAccountMenu?.open(id,{title,parents:true})});}
  else if(container){window.ORDER_BRAND_ACCOUNT_CONTEXT.renderPanel({id:state==='notification'?'notifications':'profile.account',notificationMode:'full',container,signal:accountController.signal,
    push:(id,title)=>root.querySelector('.obm-brand')?.__orderAccountMenu?.open(id,{title,parents:true})});const actions=document.createElement('nav');actions.className='mf-actions';actions.innerHTML=window.QAUI.button('회원탈퇴','open-withdraw','secondary');actions.querySelector('button').onclick=()=>api.select('account-settings','withdraw');container.after(actions);}
 }
 window.addEventListener('pagehide',()=>{accountController.abort();authSheet?.dispose();dispose?.();disposeShared?.();},{once:true});
 announce();
}
export async function renderProductApplication(nonce,context,screen='store-purchase',state='default',variant='email',componentVariant=null){
 if(!/^[a-f0-9]{16,128}$/.test(nonce)||!/^[-\w]{1,100}$/.test(screen)||!/^[-\w]{1,100}$/.test(state))throw Error('INVALID_PRODUCT_ROUTE');
 if(context.actor?.authenticated===false&&!['onboarding','login','signup','otp','password','terms','common','drawer'].includes(screen)){screen='login';state='empty';}
 if(screen==='onboarding'){
   const firstCustomerStep=context.actor?.authenticated===true&&(!context.persona||context.persona==='buyer')?'4':'1';
   const step=/-([1-4])$/.exec(state)?.[1]||firstCustomerStep;
   state=(context.actor?.authenticated===false?'guest':'member')+'-'+step;
 }
 // Authentication completion is never selected by a URL or a historical state.
 if(['login','signup','otp'].includes(screen)&&!['empty','error','closed'].includes(state))state='empty';
 if(screen==='password'&&['success','done','sent','complete'].includes(state))state='request';
 if(screen==='account-settings'&&['default','normal'].includes(state)){screen='profile';state='default';}
 // Asset indexes and review-only component variants are served by the review adapter.
 if(componentVariant||screen==='component-library')return null;
 if(screen==='passes'){
  const {renderProductPassesPage}=await import('./product-passes-page.mjs');
  return renderProductPassesPage(nonce,context,state);
 }
 const requestedPanel=screen==='profile'&&Object.hasOwn(accountPanelStates,state);
 const management=screen==='delivery-schedule'&&state==='detail'||screen==='payment-settlements'&&state==='list';
 const requestedState=state;
 const workflowDefaults={business:'empty',proof:'empty',signature:'empty',receipt:'before','admin-billing':'draft','admin-overview':'normal',drawer:'info'};
 if(state==='default'&&workflowDefaults[screen])state=workflowDefaults[screen];
 let document=await getProductApplicationDocument(management?'profile':screen,requestedPanel||management?'default':state,variant);
 if(document)state=document.row.state;
 if(!document){
  // Authored entry surfaces below connect to the real workflow adapter at mount.
  // Orders, approvals, completed signatures and analytics require their own
  // product adapter; an authored example is never a fallback for a real URL.
  const pureStates={onboarding:/^(guest|member)-[1-4]$/,login:/^(empty|error|closed)$/,signup:/^(empty|error|closed)$/,otp:/^(empty|error|closed)$/,password:/^(request|empty|error|strong|weak|mismatch)$/,profile:/^(default|notification|empty|menu|restricted)$/,terms:/^(required|privacy|optional|missing|withdraw|default)$/,business:/^empty$/,proof:/^(empty|error|format|oversize|blocked)$/,signature:/^(empty|missing)$/,receipt:/^(before|error)$/,'admin-billing':/^(draft|error)$/,'admin-overview':/^(normal|empty|error)$/,drawer:/^(closed|info|booking)$/};
  if(!requestedPanel&&!management&&!pureStates[screen]?.test(state))return null;
  const alias=management?'profile':screen;
  const row=catalog.find(r=>r.screen===alias&&r.state===(requestedPanel||management?'default':state)&&r.variant===variant)||catalog.find(r=>r.screen===screen&&r.variant===variant)||catalog.find(r=>r.screen===screen);
  if(!row)return null;
  const fallback={login:'account',signup:'account',otp:'account',password:'account',terms:'account',business:'business',proof:'business',signature:'business',onboarding:'member','quote-wait':'member'};
  document={body:await inflate(frames[row.current]),mount:runtimes[row.runtimeFamily||fallback[row.screen]]||'',css:'',row};state=row.state;
 }
 if(requestedPanel||management)document={...document,row:{...document.row,screen,state:requestedState,label:requestedPanel?accountPanelStates[requestedState][1]:screen==='delivery-schedule'?'납품일정':'결제 및 정산'}};
 if(screen==='onboarding')document={...document,mount:onboardingMarketChartSource(onboardingCardResizeSource(document.mount))};
 return renderProductUiDocument(nonce,context,document);
}

// A caller can compose an independently owned document with the same product
// transport and UI lifetime. The product renderer never imports that caller.
export async function renderProductUiDocument(nonce,context,document,{reviewLibrary=false}={}){
 if(!document?.row||typeof document.body!=='string')return null;
 const {screen,state}=document.row;
 // Only the owner-validated operator lab may link to these preserved destinations.
 let adminPreviews=null,operator=null;
 if(context?.mode==='lab'&&context.persona==='operator'&&context.actor?.authenticated===true&&/^[a-f0-9]{32}$/.test(context.runId)){
  if(screen==='admin-overview'&&['normal','empty'].includes(state))adminPreviews={'admin-quotes':'list'};
  if(screen==='admin-revenue-rules'&&state==='settings')adminPreviews={'admin-settlements':'summary'};
  if(screen==='admin-analytics'||screen==='admin-shipments'){
   adminPreviews={'admin-orders':'list','admin-payments':'list','admin-analytics':'normal'};
   if(screen==='admin-analytics'){
    adminPreviews['admin-settlements']='summary';
    if(state==='business-sales')Object.assign(adminPreviews,{'admin-buyers':'list','admin-negotiations':'list'});
    if(state==='campaign-sales')adminPreviews['admin-campaigns']='normal';
   }
  }
  if(document.row.role==='admin'){
   const sections=adminSections.map(([name,items])=>[name,items.filter(([id,key])=>
    adminPreviews?.[id]===key||['admin-overview','admin-billing','admin-revenue-rules','member-email-templates'].includes(id)||
    id==='admin-analytics'&&['business-sales','campaign-sales'].includes(key)
   )]).filter(([,items])=>items.length);
   const label=adminSections.flatMap(([,items])=>items).find(([id])=>id===screen)?.[2];
   if(label)operator='{sections:'+js(sections)+',label:'+js(label)+',controls:'+browserFunction(createAdminControls)+',mount:'+browserFunction(mountAdminNavigation)+'}';
  }
 }
 if(operator){
  if(screen==='admin-overview'&&adminPreviews)document={...document,mount:adminSummaryRuntime(document.mount)};
  document={...document,css:(document.css||'')+adminControlsCss('#order-single[data-admin-workspace]')+adminStyle.replaceAll('#order-app-page','#order-single')};
 }else if(document.row.role==='admin')document={...document,css:(document.css||'')+adminControlsCss('#order-single[data-app-screen]')};
 if(['signup','otp','terms'].includes(screen))document={...document,mount:accountFeedbackRuntime(document.mount),css:(document.css||'')+accountFeedbackCss};
 if(!/^[a-f0-9]{16,128}$/.test(nonce)||!/^[-\w]{1,100}$/.test(screen)||!/^[-\w]{1,100}$/.test(state))throw Error('INVALID_PRODUCT_ROUTE');
 styles??=inflate(cssGzip).then(activeCatalogFocusCss);const [css,panels,authSheet]=await Promise.all([styles,getProductPanelBootstrap(),screen==='onboarding'?getProductAuthSheetBootstrap():null]);
 const sceneCss=document.row.role==='admin'?scopeCatalogCss(css)+buttonCss:css;
 // Authored families register their retained modules and may carry an earlier
 // global menu factory. Install the current common owner after registration,
 // before any consumer mounts, without rewriting those historical runtimes.
 return '<!doctype html><html lang="ko" data-product-runtime="canonical" data-product-screen="'+esc(screen)+'"'+(document.componentVariantId?' data-product-component-variant="'+esc(document.componentVariantId)+'"':'')+'><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>'+esc(document.row.label)+' · Order</title><style>'+productFontCss+sceneCss+(document.css||'')+brandPanelUiCss+brandAccountCss+getProductUiBootstrap().css+notificationSettingsCss+accountRecoveryCss+panels.css+(authSheet?.css||'')+(screen==='onboarding'?onboardingGooeyCss+eggMarketChartCss+passOrderCss:'')+'\nbody{margin:0;min-height:100dvh}#order-single{min-height:100dvh;max-width:100%;overflow-x:clip}</style>'+productBootstrap(nonce,context,panels,authSheet)+'</head><body>'+document.body+'<script nonce="'+nonce+'">'+brandMotionScript+'\n'+(screen==='onboarding'?'window.ORDER_OPEN_PASS_ORDER='+browserFunction(openPassOrder)+';\nwindow.ORDER_OPEN_EGG_MARKET='+browserFunction(openEggMarketChart)+';\n':'')+document.mount+'\n'+ 'window.mountBrandAccountMenu=('+browserFunction(mountBrandAccountMenu)+');'+'\n'+sharedCoreScript+'\n('+browserFunction(bootProductDocument)+')('+js(screen)+','+js(state)+','+js(screen==='onboarding'?sharedTemplates.introArtSource||null:null)+','+js(reviewLibrary)+','+js(screen==='profile'&&Object.hasOwn(accountPanelStates,state)?accountPanelStates[state]:null)+(operator||adminPreviews?','+(operator||'null'):'')+(adminPreviews?','+js(adminPreviews):'')+');</script></body></html>';
}
