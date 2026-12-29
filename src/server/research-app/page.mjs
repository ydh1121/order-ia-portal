import {mountSheetGesture} from '../order-engine/browser/bottom-sheet.mjs';
import {adminControlsCss} from '../product-ui/admin-controls.mjs';
import {activeCatalogFocusCss} from '../product-ui/selection-controls.mjs';
import {accountWorkspaceCss} from './account-workspace-style.mjs';
import {authProviderVectors} from './auth-provider-assets.mjs';
import {purchaseCss} from './store-purchase.mjs';
import {managementCss} from './management.mjs';
import {researchAccountPanelStates as accountPanelStates} from './account-panel-states.mjs';
import {signatureReceiptMarkup} from './signature-receipt.mjs';
import {openPassOrder,passOrderCss} from '../product-ui/pass-order.mjs';
import {catalog,frames,cssGzip} from '../product-ui/catalog.gen.mjs';
import {productFontCss} from '../product-fonts.mjs';
import {openEggMarketChart} from '../product-ui/egg-market-chart.mjs';
import {passSearchTagCss} from '../product-ui/pass-search-tag.mjs';
import {eggMarketChartCss} from '../product-ui/egg-market-chart-style.mjs';
import {runtimes} from '../product-ui/runtime.gen.mjs';
import {installReviewQuote,reviewQuoteFixture} from '../../../scripts/r3/authored/quote-result-fixture.mjs';
import {getProductApplicationDocument,getProductDocuments} from '../product-ui/documents.mjs';
import {getProductUiBootstrap} from '../product-ui/bootstrap.gen.mjs';
import {getProductPanelBootstrap} from '../product-account-panels.mjs';
import {getProductAuthSheetBootstrap} from '../product-auth-sheet.mjs';
import {sharedCoreScript,commonMotionScript,brandMotionScript,brandAccountScript,brandAccountCss,sharedTemplates} from '../product-ui/assets.gen.mjs';
import {productAccountAdapterSource} from '../product-app-context-adapter.mjs';
import {installQaFixtureAdapter} from '../r3-ui/qa-fixture-adapter.mjs';
import {touchViewport,touchCss,installTouchViewport} from '../mobile-interaction.mjs';
import {browserFunction} from '../browser-source.mjs';
import {r3ProductAsset} from '../r3-product-page.mjs';
import {quoteFiles} from '../r3-product-sources.mjs';
import {regularContactModuleSource,regularServiceSourceIdentity,regularContactPresentationCss} from './regular-service-assets.mjs';
import {regularIanaReferenceJson} from './regular-iana-reference.mjs';
import {getResearchQuoteSource,getResearchQuoteMarkup,getResearchQuoteStyleSource,getResearchQuoteIntegrationSource} from './quote-source-adapter.mjs';
import {adminIconMenu,adminIconRow,adminIconMarkup,adminIconCss,installAdminIconUsage} from './admin-icon-usage.mjs';
import {installReviewQuoteLock,mountQuoteLock,quoteLockCss,quoteLockMarkup} from './quote-preview.mjs';
import {createResearchEnvironment,reviewBuyerExamples} from './environment.mjs';
import {initialResearchRoute} from './routes.mjs';
import {savedBusinessActionsCss} from '../order-engine/browser/business-directory.mjs';
import {calculatorButtonColors} from '../product-ui/calculator-controls.mjs';
import {researchQuoteCss,researchConfirmationCss} from './quote-style.mjs';
import {researchBuild,researchCustomerUI,reviewPolicies} from './assets.gen.mjs';
import {quoteInput,researchAssets} from '#order/research-inputs';
import {researchBusinessClassificationCss} from './business-classification-source.mjs';
import {getResearchInspectorPanelsModule,getResearchPinProjectionModule} from './inspector-panels-source.mjs';
import {skeletonReadyState} from './scene-skeleton.mjs';
import {usesPurchaseOperations} from './merchant-entrypoints.mjs';
import {researchBusinessFieldCopy,researchSceneSource} from './scene-source-adapter.mjs';
import {getResearchBusinessPanelSource} from './business-panel-source.mjs';
import {researchAuthSheetSource,researchLoginMessageSource} from './auth-sheet-source.mjs';
import {researchInputMotionSource} from './input-polish-source.mjs';
import {quoteCompanyTemplate,researchOnboardingMarkup,researchOnboardingCss,researchIntroLayout,researchGooeySource} from './onboarding-polish.mjs';
import {researchInteractionCss} from './interaction-polish.mjs';
import {researchAuthPolishCss} from './auth-polish.mjs';
import {researchNotificationsCss} from './notifications-style.mjs';
import {savedQuoteCss} from './saved-quote-style.mjs';
import {researchNotificationFixtureSource} from './notification-fixture-source.mjs';
import {researchAccountFixtureSource} from './account-fixture-source.mjs';
import {researchEvidenceFixtureSource} from './evidence-fixture-source.mjs';
import {researchOrderMenuCss} from './order-menu.mjs';
import {getPriceWorkspaceQaDocuments} from '../r3-price-workspace-qa.mjs';
import {getResearchPriceModuleSource} from './price-source-adapter.mjs';
import {RESEARCH_RELEASE_WIDTHS,readResearchRelease,serveResearchReleaseAsset,renderResearchReleaseApplication,findResearchReleaseTarget,hasResearchRelease,researchReviewIdentity,researchReviewMode} from './release-store.mjs';

const js=value=>JSON.stringify(value).replaceAll('<','\\u003c');
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const inflate=async value=>new Response(new Blob([Uint8Array.from(atob(value),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
export const readReviewPolicies=()=>inflate(reviewPolicies);
const sha=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),x=>x.toString(16).padStart(2,'0')).join('');
export {researchBuild};
export const researchAssetBase='/ia/research-assets/'+researchBuild.digest+'/';
// The campaign family is explicitly part of the MVP navigation. Preserve its
// historical phase metadata while composing its actual product routes here.
// Removed on the current review request. The sealed earlier releases remain
// addressable so feedback can still reopen the exact document it was made on.
export const isRetiredResearchRow=row=>Boolean(row&&(row.screen==='quote-review'||
  row.screen==='saved-quote'&&['detail','previous'].includes(row.state)||
  row.screen==='quote-result'&&['new-only-detail','no-current'].includes(row.state)));
export const isResearchRow=row=>Boolean(row&&!isRetiredResearchRow(row)&&(row.phase!=='future'||row.screen==='admin-campaigns')&&!['component-library','common'].includes(row.screen));
const staticCache=new Map(),scenes=new Map();let styles;
const response=(body,type='text/javascript; charset=utf-8',status=200)=>new Response(body,{status,headers:{'Content-Type':type,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Order-Research-Build':researchBuild.digest}});
const fallbackFamily=screen=>['login','signup','otp','password','terms'].includes(screen)?'accountFeedback':['business','proof','signature'].includes(screen)?'business':screen.startsWith('admin-')||screen==='receipt'?'adminCommon':'member';
const notificationRow=Object.freeze({id:'notifications/list/email',screen:'notifications',state:'list',variant:'email',group:'내 견적·메뉴',label:'알림',stateLabel:'전체 알림',defaultWidth:390,role:'customer',phase:'current',runtimeFamily:'researchNotifications',supplemental:true});
const managementRows=[['delivery-schedule','detail','납품 일정','주문별 납품일'],['payment-settlements','list','결제 및 정산','결제 내역'],['store-settings','list','사업장 정보','사업장 목록'],['store-settings','modify','사업장 정보','매장 정보 수정']].map(([screen,state,label,stateLabel])=>Object.freeze({...notificationRow,id:[screen,state,'email'].join('/'),screen,state,label,stateLabel,runtimeFamily:'researchManagement'}));
managementRows.push(Object.freeze({...adminIconRow,id:'admin-evidence/list/email',screen:'admin-evidence',group:'관리자 · 사업장',label:'사업장 서류 검토',stateLabel:'검토 및 사용량',runtimeFamily:'researchManagement'}));
const memberLockRow=catalog.find(row=>row.id==='quote-result/locked/email');
const guestLockRow=Object.freeze({id:'quote-result/locked-guest/email',screen:'quote-result',state:'locked-guest',variant:'email',group:memberLockRow.group,label:memberLockRow.label,stateLabel:'비회원 잠금',defaultWidth:390,role:memberLockRow.role,phase:'current',runtimeFamily:'researchQuoteLock',supplemental:true});
const unregisteredLogin=Object.freeze({...catalog.find(row=>row.id==='login/error/email'),
  id:'login/unregistered/email',state:'unregistered',stateLabel:'미등록 이메일',supplemental:true});
const codeLoginRow=Object.freeze({...catalog.find(row=>row.screen==='otp'&&row.state==='empty'),id:'otp/empty/login-code',variant:'login-code',stateLabel:'이메일 로그인 코드 입력',supplemental:true});
const accountRows=Object.entries(accountPanelStates).filter(([state])=>!catalog.some(row=>row.screen==='profile'&&row.state===state&&row.variant==='email')).map(([state,[,title]])=>({...notificationRow,id:'profile/'+state+'/email',screen:'profile',state,label:'프로필·알림·관리',stateLabel:title,runtimeFamily:'researchAccount'}));
const consentTermsRows=['required','privacy','optional'].map(state=>({...catalog.find(r=>r.screen==='terms'&&r.state===state&&r.variant==='email'),id:'terms/'+state+'/signup-consent',variant:'signup-consent',stateLabel:({required:'가입 · 이용약관',privacy:'가입 · 개인정보',optional:'가입 · 선택 동의'})[state],supplemental:true}));
const recoveryRows=[['lookup','가입 이메일 찾기 팝업'],['sent-code','로그인 코드 발송 안내'],['sent-temporary','임시 비밀번호 발송 안내'],
  ['lookup-passkey','간편 비밀번호 및 기기 인증'],['lookup-passkey-success','본인 확인 성공'],['lookup-passkey-failed','본인 확인 실패'],['lookup-social','소셜 로그인으로 찾기'],['lookup-document','사업자등록증으로 찾기']].map(([state,stateLabel])=>({
  ...catalog.find(r=>r.id===(state.startsWith('lookup')?'password/request/email':'password/sent/email')),
  id:'password/'+state+'/email',state,stateLabel,supplemental:true
}));
const noticesRow={...catalog.find(r=>r.id==='signup/filled/email'),id:'signup/notices/email',state:'notices',stateLabel:'선택 소식 안내',supplemental:true};
const resentRow={...catalog.find(r=>r.id==='otp/empty/email'),id:'otp/resent/email',state:'resent',stateLabel:'재전송 완료',supplemental:true};
const otpMotionRow={...resentRow,id:'otp/motion/email',state:'motion',stateLabel:'인증 완료 애니메이션'};
// The same business document editor is reachable with and without an
// attachment. Only explicit QA inspection supplies a synthetic document.
const blockedProofRows=[['blocked-single','파일 1개 차단'],['blocked-multiple','파일 2개 차단']].map(([state,stateLabel])=>({
  ...catalog.find(row=>row.id==='proof/blocked/email'),id:'proof/'+state+'/email',state,stateLabel,supplemental:true
}));
const documentRows=[['document-upload','등록증 첨부'],['document-mask','등록증 가림 편집'],['document-sites','사업장별 등록증']].map(([state,stateLabel])=>({
  ...catalog.find(row=>row.id==='business/document/email'),id:'business/'+state+'/email',state,stateLabel,supplemental:true
}));
// Each inspection owns a stable route and pin identity. The form and dialogs
// still belong to the same quote workspace used through product navigation.
const guestSpecRow=Object.freeze({
  ...catalog.find(row=>row.id==='q1/before/email'),id:'q1/guest/email',
  state:'guest',stateLabel:'비회원 · 선택 전',supplemental:true,fixture:{authenticated:false,persona:'guest'}
});
const siteReviewRows=[
  ['guest','비회원'],['member-empty','회원 · 저장된 사업장 없음'],['member-saved','회원 · 저장된 사업장 있음'],
  ['saved-picker','저장된 사업장 추가'],['new-site','신규 사업장 추가'],['address-search','소재지 검색'],
  ['new-site-save','내 사업장에 저장'],['duplicate-site','중복 사업장'],['no-sites','사업장 미추가']
].map(([state,stateLabel])=>Object.freeze({
  ...catalog.find(row=>row.id==='q3/open/email'),id:'q3/'+state+'/email',state,stateLabel,supplemental:true
}));
const orderMissingDialog=Object.freeze({
  ...catalog.find(row=>row.id==='q4/missing/email'),id:'q4/missing-dialog/email',
  state:'missing-dialog',stateLabel:'미설정 팝업',supplemental:true
});
export const researchNativeRows=Object.freeze([...documentRows,...blockedProofRows,resentRow,noticesRow,...consentTermsRows,...accountRows,notificationRow,...managementRows,guestLockRow,adminIconRow,codeLoginRow,guestSpecRow,...siteReviewRows,orderMissingDialog,...recoveryRows,otpMotionRow,unregisteredLogin]);
let runtimeSources;
async function researchRuntime(family){
  if(family==='onboarding')return researchSceneSource('onboarding');
  if(family==='researchAdminIcons')return '('+browserFunction(installAdminIconUsage)+')();';
  if(family==='researchQuoteLock')return '('+browserFunction(installReviewQuoteLock)+')('+browserFunction(quoteLockMarkup)+','+browserFunction(mountQuoteLock)+');';
  if(!runtimeSources)runtimeSources=new Map();if(runtimeSources.has(family))return runtimeSources.get(family);
  const promise=(async()=>{
    const mount=family==='product'?(await getProductApplicationDocument('store-purchase','select')).mount:runtimes[family];
    if(typeof mount!=='string')return null;
    const screen=family==='sharedQuoteResult'?'quote-result':family;
    // Several preserved scene families carry their own copy of the shared
    // gesture. Keep a route switch from restoring its historical overshoot.
    return researchSceneSource(screen,mount.includes('window.ORDER_QA_SHEET=')?sheetGesture(mount):mount);
  })();runtimeSources.set(family,promise);return promise;
}
export async function listResearchRows(){
  const {rows}=await getProductDocuments(),pricing=await getPriceWorkspaceQaDocuments(),byId=new Map([...catalog,...rows,...pricing.map(document=>document.row)].map(row=>[row.id,row]));
  for(const [state,stateLabel] of [['checking','업로드 중'],['ready','업로드 완료 · 서명']]){
    const id='proof/'+state+'/email';
    if(byId.has(id))byId.set(id,{...byId.get(id),stateLabel});
  }
  for(const [state,stateLabel] of [['edit','사업장 정보 입력됨'],['detail','사업장 목록'],['add','사업장 추가']]){
    const id='store-settings/'+state+'/email';
    if(byId.has(id))byId.set(id,{...byId.get(id),stateLabel});
  }
  const purchase=byId.get('store-purchase/select/email');
  for(const row of researchNativeRows)if(!byId.has(row.id))byId.set(row.id,row);
  for(const [state,fixture]of [['qa-loading',{scenario:'loading'}],['qa-error',{scenario:'error'}],['qa-empty',{scenario:'empty'}],['qa-guest',{authenticated:false}]])byId.set('store-purchase/'+state+'/email',{...purchase,id:'store-purchase/'+state+'/email',state,fixture});
  return [...byId.values()].filter(isResearchRow);
}
export async function listResearchAssetPaths(){
  const rows=await listResearchRows();
  return [...new Set([...Object.keys(researchAssets),...Object.keys(quoteFiles),...researchCustomerUI.inputs.filter(row=>row.source!=='web/index.html').map(row=>row.source),...researchCustomerUI.files.map(row=>row.source),...['brand-account-menu','brand','bottom-sheet','calculator-period','order-menu','quantity-menu','quote-controls'].map(file=>'order-engine/browser/'+file+'.mjs'),'extension/brand-account-menu.mjs','bridge/contact-ui.mjs','bridge/business-directory.mjs','research/bootstrap.js','research/application.css','research/quote-document.html','research/quote-integrations.mjs','research/price-integrations.mjs','research/inspector-panels.mjs',...['product','researchQuoteLock','researchAdminIcons',...Object.keys(runtimes)].map(family=>'runtime/'+family+'.mjs'),...rows.filter(row=>row.screen!=='price-workspace').map(row=>'scene/'+row.id+'.mjs')])].sort();
}

// Tracking hints in shipment pages and account panels arrive as pre-rendered
// markup, before the research field renderer can format the input.
const shipmentHints=source=>source.replaceAll('직접 배송은 비워 둘 수 있어요.','직접 배송은 비워 둘 수 있어요');
export async function researchScene(screen,state='default',variant='email'){
  if(screen==='login'&&variant==='email'&&state==='unregistered')return {...await researchScene(screen,'error',variant),row:unregisteredLogin};
  if(screen==='q4'&&variant==='email'&&state===orderMissingDialog.state)return {...await researchScene('q4','missing',variant),row:orderMissingDialog};
  if(screen==='q1'&&variant==='email'&&state==='guest')return {...await researchScene('q1','before',variant),row:guestSpecRow};
  if(screen==='q3'&&variant==='email'){
    const row=siteReviewRows.find(item=>item.state===state);
    if(row)return {...await researchScene('q3','open',variant),row};
  }
  if(screen==='proof'&&variant==='email'){
    const row=blockedProofRows.find(item=>item.state===state);
    if(row)return {...await researchScene('proof','blocked',variant),row};
  }
  if(screen==='business'&&variant==='email'){
    const row=documentRows.find(item=>item.state===state);
    if(row)return {...await researchScene('business','document','email'),row};
  }
  if(screen==='password'&&variant==='email'){
    const row=recoveryRows.find(item=>item.state===state);
    if(row)return {...await researchScene(screen,state.startsWith('lookup')?'request':'sent',variant),row};
  }
  if(screen==='signup'&&state==='notices'&&variant==='email')return {...await researchScene('signup','filled','email'),row:noticesRow};
  if(screen==='otp'&&variant==='email'&&['resent','motion'].includes(state)){
    return {...await researchScene('otp','empty','email'),row:state==='motion'?otpMotionRow:resentRow};
  }
  if(screen==='terms'&&variant==='signup-consent'){const row=consentTermsRows.find(r=>r.state===state);if(row)return {...await researchScene('terms',state,'email'),row};}
  const management=managementRows.find(row=>row.screen===screen&&row.state===state&&row.variant===variant);
  if(management)return {row:management,html:'<section data-management-root></section>',family:'researchManagement',mount:'',css:managementCss};
  if(screen==='profile'&&variant==='email'){const row=accountRows.find(r=>r.state===state);if(row)return {row,html:'<section aria-label="'+row.stateLabel+'"></section>',family:'researchAccount',mount:'',css:''};}
  if(screen===adminIconRow.screen && ['default','list'].includes(state) && variant==='email')return {row:adminIconRow,html:await adminIconMarkup(row=>!isRetiredResearchRow(row)),family:adminIconRow.runtimeFamily,mount:await researchRuntime(adminIconRow.runtimeFamily),css:adminIconCss};
  if(screen==='notifications'&&['list','default'].includes(state)&&variant==='email')return {row:notificationRow,html:'<section class="research-notifications" aria-label="알림"></section>',family:'researchNotifications',mount:'',css:''};
  if(screen==='quote-result'&&['locked','locked-guest'].includes(state)&&variant==='email'){
    const guest=state==='locked-guest',row=guest?guestLockRow:memberLockRow,family='researchQuoteLock';
    return {row,html:'<div class="qa-screen"><div data-review-result>'+quoteLockMarkup(guest?'guest':'unverified')+'</div></div>',family,mount:await researchRuntime(family),css:''};
  }
  const key=[screen,state,variant].join('/');if(scenes.has(key))return scenes.get(key);
  const source=(async()=>{
    const ready=skeletonReadyState(screen,state);
    if(ready){
      const purchase=usesPurchaseOperations({screen,state:ready});
      const layout=await researchScene(purchase?'store-purchase':screen,purchase?'select':ready,variant);
      const row=catalog.find(entry=>entry.id===key);
      if(!layout||!row)throw Error('RESEARCH_LOADING_SCENE_MISSING');
      return {...layout,row};
    }
    let document=await getProductApplicationDocument(screen,state.startsWith('qa-')?'default':state,variant),family=document?'product':null;
    if(!document){
      const row=catalog.find(row=>row.screen===screen&&row.state===state&&row.variant===variant)||catalog.find(row=>row.screen===screen&&row.state===state)||catalog.find(row=>row.screen===screen);
      if(!row)return null;
      family=row.runtimeFamily||fallbackFamily(screen);document={row,body:await inflate(frames[row.current]),mount:runtimes[family]||'',css:''};
    }
    // The application mounts the current menu once. Omit only the exact catalogue copy.
    document={...document,body:document.body.replace('<style id="r3-brand-account-menu">'+brandAccountCss+'</style>',''),css:document.css?.replace(brandAccountCss,'')};
    if(screen==='business'){
      document={...document,body:researchBusinessClassificationCss(document.body,quoteInput('web/business-verification.css'))};
    }
    if(screen==='drawer'&&state==='info'&&!document.body.includes('data-action="choose-consult-date"')){
      const booking=await researchScene('drawer','booking',variant);
      family=booking.family;
      const calendar=booking.html.match(/<button class="booking-day"[^>]*data-action="choose-consult-date"[\s\S]*?<\/section>/)?.[0];
      if(!calendar||!document.body.includes('<label class="consult-memo">'))throw Error('CONSULTATION_DATE_MARKUP_CHANGED');
      document={...document,body:document.body.replace('<label class="consult-memo">',calendar+'<label class="consult-memo">')};
    }
    if(state==='packing'&&['admin-shipments','supplier-shipments'].includes(screen)){
      document={...document,body:shipmentHints(document.body)};
    }
    if(screen==='signature'&&state==='done'){
      // Keep the issued review scene and its hydrated receipt on the same asset.
      document={...document,body:document.body.replace(/<div class="success-mark"><svg\b[^>]*>[\s\S]*?<\/svg><\/div>/,signatureReceiptMarkup)};
    }
    return {row:document.row,html:screen==='business'?researchBusinessFieldCopy(document.body)+quoteCompanyTemplate((await researchScene('onboarding','member-4')).html):screen==='onboarding'?researchOnboardingMarkup(document.body):document.row.role==='admin'&&!['denied','restricted','loading','error'].includes(state)?adminIconMenu(document.body):document.body,family,mount:await researchRuntime(family),css:document.css||''};
  })();scenes.set(key,source);return source;
}
export async function serveResearchAsset(path,env,origin='https://order-ia-portal.pages.dev'){
  const match=/^\/ia\/research-assets\/([a-f0-9]{64})\/(.+)$/.exec(path);
  if(!match||match[2].includes('..')||match[2].includes('%'))return response('Research build not available.','text/plain; charset=utf-8',404);
  // Production and replay must read the same sealed bytes. In particular,
  // Worker bundling can change functions serialized by the raw generators.
  // The no-environment path is reserved for collecting those source bytes.
  if(!researchAssets||match[1]!==researchBuild.digest||env!==undefined&&hasResearchRelease(match[1])){const saved=hasResearchRelease(match[1])?await readResearchRelease(match[1],env,origin):null;return saved?serveResearchReleaseAsset(saved,match[2]):response('Research build not available.','text/plain; charset=utf-8',404);}
  const name=match[2];if(staticCache.has(name))return response(await staticCache.get(name));
  let body,type='text/javascript; charset=utf-8';
  if(name==='r3-ui/pin-projection.mjs')body=getResearchPinProjectionModule();
  else if(/^order-engine\/browser\/(?:brand|brand-account-menu|bottom-sheet|calculator-period|order-menu|quantity-menu|quote-controls)\.mjs$/.test(name)){
    body="export * from '../../web/"+name.split('/').pop()+"';";
  }
  else if(researchCustomerUI.files.some(item=>item.source===name)&&!Object.hasOwn(researchAssets,name)){
    const file=researchCustomerUI.files.find(item=>item.source===name);
    body="export * from '../order-engine/"+file.path+"';";
  }
  else if(name!=='web/index.html'&&researchCustomerUI.inputs.some(item=>item.source===name)){
    const original=quoteInput(name);
    if(name.endsWith('.css')){body=getResearchQuoteStyleSource(name,original);type='text/css; charset=utf-8';}
    else body=getResearchQuoteSource(name,original);
  }
  else if(Object.hasOwn(researchAssets,name)){body=await inflate(researchAssets[name]);if(name.endsWith('.css'))type='text/css; charset=utf-8';}
  else if(name==='extension/brand-account-menu.mjs')body="export * from '../web/brand-account-menu.mjs';";
  else if(name==='research/bootstrap.js')body=(await researchFoundation()).script;
  else if(name==='research/application.css'){body=(await researchFoundation()).css;type='text/css; charset=utf-8';}
  else if(name==='research/inspector-panels.mjs')body=getResearchInspectorPanelsModule();
  else if(name==='bridge/contact-ui.mjs')body=await regularContactModuleSource();
  else if(name==='bridge/business-directory.mjs')body=await getResearchBusinessPanelSource();
  else if(name==='assets/iana-reference.json'){body=regularIanaReferenceJson;type='application/json; charset=utf-8';}
  else if(name==='research/quote-document.html'){body=await getResearchQuoteMarkup()+quoteCompanyTemplate((await researchScene('onboarding','member-4','email')).html);type='text/html; charset=utf-8';}
  else if(name==='research/quote-integrations.mjs')body=getResearchQuoteIntegrationSource();
  else if(name==='research/price-integrations.mjs')body=await getResearchPriceModuleSource();
  else if(name==='runtime/onboarding.mjs')body=await researchRuntime('onboarding');
  else if(name==='runtime/sharedQuoteResult.mjs'){
    body="import {mountQuoteResult,quoteResultScreenCss} from '../web/quote-result-screen.mjs';\nexport const modules=[("+browserFunction(installReviewQuote)+")(mountQuoteResult,"+browserFunction(reviewQuoteFixture)+",quoteResultScreenCss)];";
  }
  else if(/^runtime\/[\w-]+\.mjs$/.test(name)){
    const mount=await researchRuntime(name.slice(8,-4));if(mount===null)return response('Unknown runtime.','text/plain; charset=utf-8',404);
    body='const previous=window.ORDER_DESIGN_MODULES;window.ORDER_DESIGN_MODULES=[];let registered;try{\n'+mount+'\nregistered=window.ORDER_DESIGN_MODULES.slice();}finally{window.ORDER_DESIGN_MODULES=previous;}\nexport const modules=registered;';
  }
  else if(/^scene\/[\w-]+\/[\w-]+\/[\w-]+\.mjs$/.test(name)){
    const [screen,state,variant]=name.slice(6,-4).split('/'),scene=await researchScene(screen,state,variant);if(!scene)return response('Unknown application route.','text/plain; charset=utf-8',404);
    body=(['researchNotifications','researchAccount','researchManagement'].includes(scene.family)?'export const modules=[];':'export {modules} from "'+researchAssetBase+'runtime/'+scene.family+'.mjs";')+'export const scene='+js({screen:scene.row.screen,state:scene.row.state,html:scene.html,styles:scene.css?[scene.css]:[]})+';';
  }else{
    const original=r3ProductAsset('/ia/r3-product/'+name,{sharedControls:true});if(!original.ok)return response('Unknown application asset.','text/plain; charset=utf-8',404);
    body=await original.text();type=original.headers.get('Content-Type')||type;
    if(name.endsWith('.mjs'))body=getResearchQuoteSource(name,body);
    else if(name.endsWith('.css'))body=getResearchQuoteStyleSource(name,body);
  }
  // Versioned URLs fail closed after a build changes. An old artifact never
  // silently downloads newer JavaScript under its original source identity.
  body=body.replace(/\/ia\/research-assets\/(?![a-f0-9]{64}\/)/g,researchAssetBase);
  if(type.startsWith('text/javascript'))staticCache.set(name,Promise.resolve(body));
  return response(body,type);
}

export const researchApplicationCss=String.raw`
/* Keep the two store metrics aligned when the document action is text. */
@media(max-width:359px){#order-app-page .mf-metric-row strong{font-size:22px;word-break:keep-all}}
/* The bitmap-free 78px brand row uses its existing member or guest layout. */
#order-single #order-app-header[data-app-pending]{visibility:hidden}
#order-single #order-app-header{--header-gutter:26px}
#order-single #order-app-header:has(>[data-app-back]:not([hidden])){height:122px;padding-bottom:44px}
#order-single #order-app-header>[data-app-back]:not([hidden]){position:absolute;bottom:0;inset-inline-start:calc(var(--header-gutter) - 8px);display:flex;align-items:center;justify-content:flex-start;margin:0;padding:0;width:44px;height:44px;color:#191f28}
@media(min-width:768px){#order-single #order-app-header{--header-gutter:max(28px,calc((100vw - 960px)/2))}}

/* Keep the retained design font across legacy component typography. These
   selectors only replace the family; each component owns its size and geometry. */
#order-single{--font:Pretendard,-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans KR',sans-serif}
#order-single #order-app-header .order-product-brand.obm-brand,#order-single [data-research-quote],#order-single [data-order-result],#order-single [data-order-result] .oq-actions button{font-family:var(--font)}
#order-single .ob .quick-unread .t-badge-dot{font-family:var(--font)}
html,body{margin:0;min-height:100%;background:#fff}body{overflow-x:clip}#order-single{min-height:100dvh;width:100%;max-width:none;overflow:visible}#order-app-header{height:78px;box-sizing:border-box;padding:0 26px;display:flex;align-items:center;gap:12px;position:relative;z-index:60;background:white}#order-app-header [data-app-brand]{flex:1;min-width:0}#order-app-header [data-app-auth]{flex:none;min-inline-size:48.40625px;background:transparent;border:0;font-family:inherit;font-size:14px;font-weight:500;line-height:1.5;min-height:44px;padding:0;color:inherit}#order-app-header [data-app-back]{height:44px;width:44px;flex-shrink:0;padding:0;border:0;background:transparent;font-size:24px}#order-app-header:not([data-app-route="notifications"]) [data-app-back]{margin-inline:-8px;padding-inline-start:8px}#order-app-header [hidden],#order-app-page[hidden],#order-app-quote[hidden],#order-app-pricing[hidden]{display:none!important}#order-app-status{margin:12px 26px;padding:12px;border-radius:12px;background:#f2f5fb;color:#415675;font-size:14px;line-height:1.5}#order-app-page{min-height:calc(100dvh - 78px)}#order-app-page>.qa-screen{min-height:calc(100dvh - 78px);max-width:100%;width:100%}#order-app-page .ob-main{padding-top:36px}#order-app-page .mf-wait{min-height:calc(100dvh - 78px)}#order-app-page [data-order-result] .oq-brand{display:none}#order-app-page .page-head:empty{display:none}#order-app-quote,#order-app-pricing{min-height:calc(100dvh - 78px)}.research-drawer{position:fixed;inset:0;z-index:90;pointer-events:none}.research-drawer .drawer-scene{position:static;min-height:0}.research-drawer .drawer-dim{position:fixed;inset:0;pointer-events:auto}.research-drawer .functional-drawer{position:fixed;inset:auto 0 0;max-height:85dvh;overflow:auto;pointer-events:auto}.research-drawer .consult-tickets{max-height:25dvh;overflow:auto}.research-drawer [hidden]{display:none!important}@media(min-width:768px){#order-app-header{padding-inline:max(28px,calc((100vw - 960px)/2))}#order-app-page>.qa-screen>.page:not(.ops-page){max-width:960px;margin-inline:auto}}
`;

// Keep consumer routes in one reading column. Overlay backdrops still cover
// the viewport and the staff, supplier and pricing workspaces keep their desks.
const customerColumnCss=String.raw`
@media(min-width:481px){
  @scope (html[data-product-screen]:not([data-product-screen^="admin-"],[data-product-screen^="supplier-"],[data-product-screen="price-workspace"],[data-product-screen="member-email-templates"],[data-product-screen="receipt"]:has(#order-app-page[data-admin-workspace="receipt"]))){
    #order-single{
      --customer-width:480px;
      --customer-inset:24px;
      --dial-right:max(env(safe-area-inset-right,0px),calc((100% - var(--customer-width))/2 + var(--customer-inset)));
      box-sizing:border-box;max-width:var(--customer-width);margin-inline:auto;
    }
    #order-single #order-app-header,
    #order-single:has(#order-app-quote:not([hidden])) #order-app-header{
      --header-gutter:var(--customer-inset);box-sizing:border-box;width:100%;padding-inline:var(--header-gutter);margin-inline:0
    }
    #order-single .research-notifications[data-notifications-mode="full"],
        #order-single #order-app-page>.qa-screen>.page:not(.ops-page){
      box-sizing:border-box;width:100%;max-width:100%;padding-inline:var(--customer-inset)
    }
    #order-single #order-app-quote [data-research-quote] .main{
      width:calc(100% - 2 * var(--customer-inset));max-width:none;margin-inline:auto
    }
    #order-single #order-app-page .customer.cu-page .cu-columns{display:flex;flex-direction:column;align-items:stretch;gap:20px}
    #order-single[data-member-tools] [data-order-result] .oq-actions{
      width:auto;inset-inline:var(--customer-inset) calc(var(--customer-inset) + 58px)
    }
    #order-single[data-member-tools] .oq-lock .oq-lock-consult{
      width:auto;margin-inline:var(--customer-inset) calc(var(--customer-inset) + 58px)
    }
  }
}
`;

// Limit upward motion at the source so the grip and its hit target never
// leave the open stop. The same controllers still own taps, peek and close.
// Keep physical movement separate from translation: an upward swipe ending
// at zero must consume the synthetic click instead of closing the panel.
function sheetMotion(source,from,to){
  if(source.split(from).length!==2)throw Error('RESEARCH_SHEET_MOTION_CHANGED');
  return source.replace(from,to);
}
// Replace the old serialized entry as one unit. Never rewrite statements
// inside the product gesture. Historical releases keep their sealed bytes.
const sheetEntry='window.ORDER_QA_SHEET=';
function sheetGesture(source){
  const legacy=commonMotionScript.slice(commonMotionScript.indexOf(sheetEntry));
  if(!legacy.startsWith(sheetEntry))throw Error('RESEARCH_SHEET_ENTRY_MISSING');
  return sheetMotion(source,legacy,sheetEntry+'('+browserFunction(mountSheetGesture)+');');
}
let foundation;
function researchFoundation(){return foundation??=(async()=>{
  styles??=inflate(cssGzip).then(activeCatalogFocusCss);const [css,panels,auth,contactCss,regularCss,accountControls,accountAccess]=await Promise.all([styles,getProductPanelBootstrap(),getProductAuthSheetBootstrap(),regularContactPresentationCss(),quoteInput('web/styles.css'),inflate(researchAssets['web/account-controls.css']),inflate(researchAssets['web/account-access.css'])]);
  const ui=sheetMotion(sheetMotion(getProductUiBootstrap().script,
    'drag.offset=raw<0?-Math.sqrt(-raw)*1.7:raw;',
    'drag.moved ||= Math.abs(e.clientY-drag.y)>=4;drag.offset=Math.max(0,raw);'),
    'if(Math.abs(d.offset-d.initial)<4)return;suppressClick=true;',
    'if(!d.moved)return;suppressClick=true;if(!d.offset)return;');
  // The retained screen catalogue uses generic .ds .page/button rules. Its
  // styles must stop at the regular calculator, which owns its page geometry
  // and controls. Inheritance still supplies the shared font; the calculator's
  // scoped tokens and original control styles remain its single owner.
  // Scoped selectors are relative to their root. Select the root explicitly so
  // shared color/motion tokens still inherit into every application screen.
  const sceneRules=css.replace(/:root(?=\s*\{)/g,':scope').replace(/(^|[{},\s])html(?=[\s,.#[:{>+~])/g,'$1:scope');
  const sceneCss='@scope (html) to ([data-research-quote]){\n'+sceneRules+'\n}\n';
  return {css:productFontCss+sceneCss+getProductUiBootstrap().css+panels.css.replace(brandAccountCss,'')+auth.css+adminControlsCss('#order-app-page[data-admin-workspace]')+researchApplicationCss+researchQuoteCss+savedBusinessActionsCss+quoteLockCss+researchOnboardingCss+researchIntroLayout()+researchInteractionCss+researchAuthPolishCss+accountAccess+accountControls+researchNotificationsCss+accountWorkspaceCss(authProviderVectors)+savedQuoteCss+managementCss+purchaseCss+passSearchTagCss+eggMarketChartCss+passOrderCss+researchOrderMenuCss(regularCss)+contactCss+researchConfirmationCss(regularCss,calculatorButtonColors,quoteInput('web/quote-form.css'))+touchCss+customerColumnCss,
    script:'('+browserFunction(installTouchViewport)+')();\nwindow.ORDER_OPEN_PASS_ORDER='+browserFunction(openPassOrder)+';\nwindow.ORDER_OPEN_EGG_MARKET='+browserFunction(openEggMarketChart)+';\n' +researchLoginMessageSource(sharedCoreScript)+'\n'+sheetGesture(commonMotionScript)+'\n'+brandMotionScript+'\n'+brandAccountScript+'\n'+researchGooeySource(researchInputMotionSource(ui))+'\n'+shipmentHints(panels.script)+'\n'+researchAuthSheetSource(auth.script)+'\nwindow.ORDER_CREATE_RESEARCH_ENV=config=>('+browserFunction(createResearchEnvironment)+')(config,('+researchEvidenceFixtureSource(researchNotificationFixtureSource(researchAccountFixtureSource(browserFunction(installQaFixtureAdapter))))+'),('+productAccountAdapterSource()+'),('+browserFunction(reviewBuyerExamples)+'));'};
})();}

export async function renderResearchApplication(nonce,parameters=new URLSearchParams(),env,origin='https://order-ia-portal.pages.dev',labContext=null){
  if(parameters.has('mode'))researchReviewMode(parameters.get('mode'));
  const build=parameters.get('build')||researchBuild.digest,current=build===researchBuild.digest;
  const accountRun=labContext&&current&&parameters.get('version')!=='recorded'&&parameters.get('inspect')!=='1'?labContext:null;
  if(!researchAssets||!current||env!==undefined&&hasResearchRelease(build)){
    const saved=hasResearchRelease(build)?await readResearchRelease(build,env,origin):null;if(!saved)throw Object.assign(Error('RESEARCH_BUILD_NOT_FOUND'),{status:404});
    const target=new URLSearchParams(parameters);
    if(current){const route=initialResearchRoute(Object.fromEntries(['screen','state','variant','mode'].map(key=>[key,parameters.get(key)])),accountRun);for(const key of ['screen','state','variant','mode'])target.set(key,route[key]);}
    return renderResearchReleaseApplication(saved,nonce,target,{inspectionVersion:current&&parameters.get('version')!=='recorded'?'current':'recorded',currentBuild:researchBuild.digest,accountRun});
  }
  const initial=initialResearchRoute(Object.fromEntries(['screen','state','variant','mode'].map(key=>[key,parameters.get(key)])),accountRun);
  const inspect=parameters.get('inspect')==='1',channel=parameters.get('channel'),artifact=parameters.get('artifact'),width=Number(parameters.get('width')||390);
  if(inspect){
    const id=[initial.screen,initial.state,initial.variant].join('/'),row=(await listResearchRows()).find(value=>value.id===id);
    if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(channel||'')||!RESEARCH_RELEASE_WIDTHS.includes(width)||!row||artifact!==await researchArtifactHash(row,width,initial.mode))throw TypeError('INVALID_RESEARCH_INSPECTION');
  }
  const config={...(accountRun?{accountRun}:{}),build:researchBuild.digest,assetBase:researchAssetBase,initial,inspect,inspection:inspect?{channel,artifact,screen:initial.screen,state:initial.state,variant:initial.variant,viewport:width,version:parameters.get('version')==='recorded'?'recorded':'current',...(initial.mode==='detailed'?{mode:'detailed'}:{})}:null};
  return '<!doctype html><html lang="ko" data-product-runtime="research-application" data-product-build="'+researchBuild.digest+'"><head><meta charset="utf-8"><meta name="viewport" content="'+touchViewport+'"><meta name="robots" content="noindex,nofollow"><title>Order · 연구본</title><link rel="stylesheet" href="'+researchAssetBase+'research/application.css"><link rel="modulepreload" href="'+researchAssetBase+'research/application.mjs"><script nonce="'+esc(nonce)+'" src="'+researchAssetBase+'research/bootstrap.js"></script></head><body><main id="order-single" class="ds" data-research-application><header id="order-app-header" data-app-pending><button data-app-back type="button" aria-label="이전 화면" hidden>‹</button><div data-app-brand></div><button data-app-auth type="button" hidden></button></header><p id="order-app-status" role="status" hidden></p><section id="order-app-page"></section><section id="order-app-quote" hidden></section><section id="order-app-pricing" hidden></section></main><script type="application/json" id="order-app-config">'+js(config)+'</script><script type="module" nonce="'+esc(nonce)+'">import {mountResearchApplication} from "'+researchAssetBase+'research/application.mjs";import {bindQuantityMenu} from "'+researchAssetBase+'web/quantity-menu.mjs";const config=JSON.parse(document.getElementById("order-app-config").textContent);try{const app=await mountResearchApplication(config,{...window.ORDER_CREATE_RESEARCH_ENV(config),bindToolbarMenu:bindQuantityMenu});if(config.inspect){const {attachResearchReview}=await import("'+researchAssetBase+'research/review-bridge.mjs");await attachResearchReview(app,config);}}catch(error){const status=document.getElementById("order-app-status");status.hidden=false;status.textContent="화면을 불러오지 못했어요. 새로고침 후 다시 확인해 주세요.";console.error(error);}</script></body></html>';
}

export async function researchArtifactHash(row,width,mode='simple'){return sha(JSON.stringify(researchReviewIdentity(researchBuild.digest,row.id,width,mode)));}
export async function researchArtifact(row,width,env,origin='https://order-ia-portal.pages.dev',mode='simple'){
  const hash=await researchArtifactHash(row,width,mode),url=new URL('/ia','https://order.invalid');url.search=new URLSearchParams({view:'research-r3',screen:row.screen,state:row.state,variant:row.variant,mode,build:researchBuild.digest});
  const provenance=await regularServiceSourceIdentity();
  const source={kind:'research-application',build:researchBuild.digest,productSource:researchBuild.sources,regular:provenance,environment:'research-fixture',ownership:'application',promotion:'same-build'};
  const html=await renderResearchApplication('0123456789abcdef0123456789abcdef',url.searchParams,env,origin);
  const editable=html.replace('</body>','<script type="application/json" id="frame-meta">'+js({format:'order-research-route/v1',source,route:{screen:row.screen,state:row.state,variant:row.variant,...(mode==='detailed'?{mode}:{})},viewport:width,hash})+'</script></body>');
  return {release:'MSG0585-R3',version:'current',hash,viewport:width,...(mode==='detailed'?{mode}:{}),...(row.fixture?{fixture:row.fixture}:{}),application:{url:url.pathname+url.search,build:researchBuild.digest},source,
    html,editable,exportHash:await sha(editable),file:'ORDER_research_'+row.id.replaceAll('/','_')+'_'+(mode==='detailed'?'detailed_':'')+width+'.html'};
}

export async function archivedResearchTarget(target){return findResearchReleaseTarget({rowId:[target.screen,target.state,target.variant].join('/'),width:target.viewport,hash:target.artifactHash,mode:target.mode});}
export async function archivedResearchArtifact(rowId,width,hash,env,origin,mode='simple'){
  const target=await findResearchReleaseTarget({rowId,width,hash,mode});if(!target)return null;
  const saved=await readResearchRelease(target.build,env,origin),row=saved.rows.find(value=>value.id===target.row.id);
  if(!row)throw Object.assign(Error('RESEARCH_RELEASE_ROW_NOT_FOUND'),{status:503});
  const parameters=new URLSearchParams({view:'research-r3',build:target.build,screen:row.screen,state:row.state,variant:row.variant,mode,version:'recorded'});
  const html=await renderResearchReleaseApplication(saved,'a'.repeat(36),parameters),source={kind:'research-application',build:target.build,productSource:saved.build.sources,environment:'research-fixture',archived:true};
  const editable=html.replace('</body>','<script type="application/json" id="frame-meta">'+js({source,hash,viewport:width,route:row.id,...(mode==='detailed'?{mode}:{})})+'</script></body>');
  return {release:'MSG0585-R3',version:'recorded',hash,viewport:width,...(mode==='detailed'?{mode}:{}),application:{url:'/ia?'+parameters,build:target.build},source,archivedSource:{epoch:'research-'+target.build},html,editable,exportHash:await sha(editable),file:'ORDER_research_'+row.id.replaceAll('/','_')+'_'+(mode==='detailed'?'detailed_':'')+width+'.html'};
}
