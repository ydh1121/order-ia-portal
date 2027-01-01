import {isServiceCenter,mountServiceCenter} from './service-center.mjs';
import {createAdminWorkspace} from './admin-workspace.mjs';
import {installReview,mountReview} from './review-workspace.mjs';
import {installAvatar} from './avatar-picker.mjs';
import {mountQuoteCompany} from './company-footer.mjs';
import {mountQuickPin} from './quick-pin.mjs';
import {isCustomerSurface,mountCustomerOperations} from './customer-operations.mjs';
import {orderDetailRoute} from './customer-core.mjs';
import {mountResearchManagement} from './management.mjs';
import {readQuotePreview} from './quote-preview-client.mjs';
import {skeletonReadyState,mountSceneSkeleton} from './scene-skeleton.mjs';
import {mountMerchantEntry,mountReadOnlyLinks,usesPurchaseOperations} from './merchant-entrypoints.mjs';
import {researchBrandContext} from './brand-source-adapter.mjs';
import {createOrderBrand,mountOrderBrandElement} from '../order-engine/browser/brand.mjs';
import {createRegularServices} from './regular-services.mjs';
import {mountResearchQuote} from './quote-workspace.mjs';
import {mountResearchPriceWorkspace} from './price-workspace.mjs';
import {researchRoute,researchRouteUrl,AUTH_ROUTES,QUOTE_ROUTES,BUYER_HOME_STATE} from './routes.mjs';
import {accountPanelStates,accountPanelState,accountRecoveryReview} from './account-panel-states.mjs';
import {accountWorkspace,mountSessionMessage,prepareWithdrawal} from './account-workspace.mjs';
import {mountResearchAccountPanel,researchAccountPanelIds} from './account-panels.mjs';
import {mountResearchBusinessPanel} from './business-panel.mjs';
import {mountResearchScenePanel} from './scene-panels.mjs';
import {mountResearchDrawer} from './drawer.mjs';
import {createResearchQuoteRepository} from './quote-repository.mjs';
import {mountResearchSavedQuotePanel} from './saved-quote-panel.mjs';
import {mountResearchArrowMotion,mountResearchTouchPress,mountResearchSheetViewport} from './interaction-polish.mjs';
import {mountResearchNotifications} from './notifications.mjs';
import {installResearchWorkflowPolish} from './workflow-polish.mjs';
import {createBusinessClassification} from '../web/business-verification.mjs';
import {mountResearchListFilter} from './toolbar-select.mjs';
import {installResearchPasses} from './passes.mjs';
import {createProviderIncidents} from './provider-incidents.mjs';
import {positionQuickTools} from './quick-tools.mjs';
import {mountResearchPurchase} from './store-purchase.mjs';
import {mountResearchOrderMenu} from './order-menu.mjs';

/** One document, one application session and one header. The review tool is an
 * optional observer; this application also runs without any parent frame. */
export async function mountResearchApplication(config, environment) {
  const doc=environment.document||document, win=doc.defaultView, root=doc.getElementById('order-single');
  if(!root||root.__researchApplication)throw Error('RESEARCH_APPLICATION_ROOT');
  const controller=new win.AbortController(), signal=controller.signal, instance=win.crypto.randomUUID();
  const header=doc.getElementById('order-app-header'), page=doc.getElementById('order-app-page'), quote=doc.getElementById('order-app-quote'), pricing=doc.getElementById('order-app-pricing');
  const status=doc.getElementById('order-app-status'), modules=new Map(), scenePromises=new Map(), fields=new Map(), brandListeners=new Set();
  const mountAdmin=createAdminWorkspace();
  const providerIncidents=createProviderIncidents(win);
  const arrowMotion=mountResearchArrowMotion(doc,{signal});
  mountResearchTouchPress(doc,signal);
  mountResearchSheetViewport(root,signal);
  installReview(win,signal);installAvatar(win);
  const workflowPolish=installResearchWorkflowPolish(win,{createBusinessClassification}),releasePasses=installResearchPasses(win,environment.bindToolbarMenu);
  let route=researchRoute(config.initial), pageRoute=null, epoch=0, pageDispose=null, sharedDispose=null, workspace=null, priceWorkspace=null, brandMenu=null, authSheet=null, drawerDispose=null, disposed=false,started=false,reviewSelecting=false,fixtureSelecting=false,navigating=0,activeAccountPanel=null,authReturn=null;
  const isQuoteLock=state=>state==='locked'||state==='locked-guest';
  // The mounted preview retains its own scenario flag. Reusing its controller
  // across the review/live boundary would reuse the example saving too.
  let lockScenario=false;
  const switchesLockSource=next=>pageRoute?.kind==='page'&&pageRoute.screen==='quote-result'&&isQuoteLock(pageRoute.state)
    &&next.screen==='quote-result'&&isQuoteLock(next.state)&&lockScenario!==fixtureSelecting;
  // A guest following a saved link must sign in before the personal order
  // or evidence editor loads. The adapter still owns access decisions.
  const requiresSignIn=target=>Boolean(accountRecoveryReview(target))||target?.screen==='account-settings'&&target.state==='withdraw'||target?.screen==='profile'&&target.state==='notification-detail'||['notifications','drawer','proof','signature','delivery-request'].includes(target?.screen)||
    QUOTE_ROUTES.has(target?.screen)&&target.mode==='detailed';
  // History carries only navigation intent. Prices and authorization come from
  // the issued-quote service each time the customer reopens the result.
  let quoteVerification=null;
  function samePage(a,b){return a&&b&&['screen','state','variant','mode'].every(key=>a[key]===b[key]);}
  function restoreHistoryIntents(next,entry){
    const saved=entry?.quoteVerification;
    quoteVerification=(next.screen==='business'||next.kind==='auth')&&saved&&
      ['simple','detailed'].includes(saved.mode)&&['workspace','preview'].includes(saved.source)
      ?{mode:saved.mode,source:saved.source}:null;
    const target=entry?.authReturn;
    authReturn=next.kind==='auth'&&requiresSignIn(target)?researchRoute(target):null;
  }
  const entry=win.history.state;
  if(entry?.research&&entry.route?.screen===route.screen&&entry.route.state===route.state){
    // Catalog choices belong to the previous document's fixture session.
    route=entry.catalogEntry&&route.screen==='admin-catalog'
      ?researchRoute({screen:route.screen,state:'list'}):researchRoute(entry.route);
    restoreHistoryIntents(route,entry);
  }
  const notify=text=>{status.textContent=String(text||'');status.hidden=!text;};
  const assetUrl=path=>config.assetBase+path;
  const loadScene=async r=>{
    const key=[r.screen,r.state,r.variant].join('/');
    if(!scenePromises.has(key))scenePromises.set(key,(environment.loadScene?environment.loadScene(r):import(assetUrl('scene/'+key+'.mjs'))).then(source=>{
      for(const module of source.modules||[])modules.set(module.id,module);
      return {...source.scene,module:(source.modules||[]).find(module=>module.id===source.scene.screen)};
    }).catch(error=>{scenePromises.delete(key);throw error;}));
    return scenePromises.get(key);
  };
  const services=await createRegularServices({document:doc,origin:win.location.origin,fetcher:environment.fetcher||win.fetch.bind(win),...environment.regular});
  const releaseRegular=services.installRegularGlobals(win);
  const repository=await createResearchQuoteRepository({window:win,namespace:environment.namespace||'research',storage:environment.quoteStorage,loadModule:environment.loadQuoteStorageModule});
  const adapter=await environment.createAdapter({initial:route,navigate:destination=>navigatePanelDestination(destination),signal});
  const context=adapter.context||win.ORDER_APP_CONTEXT||{};
  const authenticated=()=>context.actor?.authenticated===true;
  const emit=()=>{
    doc.documentElement.dataset.productScreen=route.screen;doc.documentElement.dataset.productState=route.state;
    doc.documentElement.dataset.productBuild=config.build;root.dataset.applicationInstance=instance;
    win.dispatchEvent(new win.CustomEvent('order:research-route',{detail:{...route,build:config.build,instance,origin:reviewSelecting?'review':'application'}}));
  };
  function updateLocation(replace=false,modeChoice=null){
    const prior=win.history.state;
    // Keep the card origin on its own browser entry. Leaving the same intro
    // through a different control clears an earlier choice.
    if(!replace&&prior?.route?.screen==='onboarding'&&(modeChoice||prior.quoteReturnMode)){
      const entry={...prior};
      if(modeChoice)entry.quoteReturnMode=modeChoice;else delete entry.quoteReturnMode;
      win.history.replaceState(entry,'');
    }
    const url=researchRouteUrl(route,win.location.href);
    // The operator lab is a separate document. Consume its fragment once; no return URL or run travels with it.
    const fromOperator=win.location.hash==='#operator-preview'&&win.history.length>1&&url.searchParams.get('preview')==='single'&&
      ['admin-orders','admin-payments','admin-analytics','admin-quotes','admin-buyers','admin-negotiations','admin-campaigns','admin-settlements'].includes(route.screen);
    const hasAppPrevious=replace?(prior?.hasAppPrevious===true||fromOperator):prior?.research===true&&Boolean(prior.route);
    // A sheet pushed above the existing page owns one disposable history
    // entry. Direct review links and replaced pages have no such entry.
    const authOverlay=route.kind==='auth'&&(replace?prior?.authOverlay:
      prior?.research&&prior.route?.kind==='page'&&samePage(prior.route,route.parent));
    const catalogEntry=mountAdmin.catalogEntry(adapter,route);
    win.history[replace?'replaceState':'pushState']({research:true,hasAppPrevious,route,...(authOverlay?{authOverlay:true}:{}),...(catalogEntry?{catalogEntry}:{}),...(quoteVerification?{quoteVerification}:{}),...(authReturn?{authReturn}:{})},'',url);
  }
  function localState(state){if(typeof state!=='string'||state===route.state)return;route={...route,state};updateLocation(true);emit();}
  async function performAction(action,detail={}){
    const scope=detail.root||root, validations=[];
    // A sign-in checks existing credentials. A transient domain lookup cannot
    // decide whether an account is registered. The sheet already checks syntax.
    if(action==='submit-login'&&adapter.fixture&&!environment.auth?.perform&&environment.loginFixture){
      const result=await environment.loginFixture(scope,detail.signal||signal);
      if(result.confirmed===true)refreshBrand();
      return result;
    }
    for(const [input,field] of fields)if(action!=='submit-login'&&scope.contains(input)&&!input.disabled&&!input.readOnly)validations.push(field.validate());
    const checked=await Promise.all(validations);
    if(checked.some(result=>result?.valid===false||result?.ok===false))return {confirmed:false,error:'INVALID_CONTACT'};
    if(!environment.auth?.perform){if(!['verify-otp','verify-login-code','resend','resend-login-code'].includes(action))notify('요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.');return {confirmed:false,error:'AUTH_PROVIDER_UNAVAILABLE'};}
    const response=await environment.auth.perform(action,{...detail,signal:detail.signal||signal,services,adapter});
    if(response?.confirmed!==true)return {...response,confirmed:false};
    await adapter.refreshSession?.();refreshBrand();return response;
  }
  function startQuoteVerification(action,source){
    quoteVerification={source,mode:route.mode};
    const guest=action==='signup'||!authenticated();
    return navigate({screen:guest?'signup':'business',state:'empty',mode:route.mode});
  }
  async function returnToLockedQuote(){
    const destination=quoteVerification;
    if(!destination)return false;
    // A pending evidence receipt alone never grants access to a quote.
    try{await adapter.refreshSession?.();}catch{}
    if(destination!==quoteVerification||disposed)return false;
    refreshBrand();
    if(destination.source==='workspace'){
      return navigate({screen:'quote-result',state:'locked',mode:destination.mode},{replace:true,resumeIssued:true});
    }
    return navigate({screen:'quote-result',state:authenticated()?'locked':'locked-guest',mode:destination.mode},{replace:true});
  }
  async function readLockedResult(signal){
    const quoteId=new URL(win.location.href).searchParams.get('quote');
    const stored=quoteId?null:await repository.read(route.mode||'simple',{signal});
    return readQuotePreview(adapter,{quoteId,state:stored?.data,crypto:win.crypto,storage:repository.storageOptions.localStorage,mode:route.mode,signal});
  }
  const pinEnabled=Boolean(adapter.fixture||adapter.context?.mode==='lab');
  const pinLookup=target=>target?.screen==='password'&&target.kind==='page';
  const pinPage=target=>Boolean(accountRecoveryReview(target))||pinLookup(target);
  let pinParent=null,pinDraft=null;
  async function leavePin(methods=false){
    const parent=pinParent||{screen:'onboarding',state:authenticated()?BUYER_HOME_STATE:'guest-4'};
    const lookup=pinLookup(pageRoute);
    const left=await navigate(lookup?{screen:'password',state:'request',parent}:{screen:'profile',state:'account',parent},{replace:true});
    if(left&&lookup&&methods&&route.screen==='password'&&route.kind==='auth')root.querySelector('.auth-account-lookup .lookup-link')?.click();
    return left;
  }
  const api={
    ...(pinEnabled?{openPinLookup:()=>navigate({screen:'password',state:win.ORDER_RECOVERY_DEVICE().mobile?'lookup-pin':'lookup-passkey'})}:{}),
    // Only the isolated review adapter receives the draft. Real runs retain
    // the server's publication, version and failure checks.
    ...(adapter.fixture?{loadPolicy:async id=>(await import('./service-policies.mjs')).reviewPolicy(id)}:{}),
    readQuotePreview:readLockedResult,mode:'product',interactive:true,adapter,readMarketChart:(query,options)=>environment.priceWorkspace.readChart(query,options),variant:'email',get screen(){return route.screen;},get reviewScenario(){return fixtureSelecting;},get brandAccount(){return win.ORDER_BRAND_ACCOUNT_CONTEXT;},applicationHeader:{element:header,get menu(){return brandMenu;},subscribe(listener){brandListeners.add(listener);if(brandMenu)listener(brandMenu.inspect());return()=>brandListeners.delete(listener);}},signal,
    reduced:()=>win.matchMedia('(prefers-reduced-motion: reduce)').matches,select:(screen,state,options={})=>{
      if(route.screen==='account-settings'&&route.state==='withdraw'&&screen==='account-settings'){
        if(state==='closed')return navigate({screen,state},{replace:true,endSession:true});
        if(state==='normal')return returnToAccount();
      }
      // Only the isolated result examples seed calculator examples. A real
      // issued receipt returns through its own workspace and draft guard.
      if(route.screen==='quote-result'&&page.querySelector('[data-review-result]')&&
        (screen==='q1'&&state==='before'||screen==='q2'&&state==='filled')){
        return navigate({screen,state,mode:route.mode},{scenario:true});
      }
      if(route.screen==='quote-result'&&isQuoteLock(route.state)&&(screen==='signup'||screen==='business')){
        return startQuoteVerification(screen==='signup'?'signup':'verify','preview');
      }
      if(screen==='onboarding'&&route.kind==='auth'){
        // A requested task takes precedence over the ordinary customer home.
        if(authenticated()&&quoteVerification)return navigate({screen:'business',state:'empty',mode:quoteVerification.mode});
        if(authenticated()&&authReturn)return navigate(authReturn);
        if(route.parent&&route.parent.screen!=='onboarding')return navigate(route.parent);
        // Both password and email-code logins complete on login/success.
        // Signup finishes on otp/verified and keeps the original intro step.
        if(route.screen==='login'&&route.state==='success'&&/^member-[1-4]$/.test(state)&&
           !['operator','supplier'].includes(context.persona)){
          return navigate({screen,state:BUYER_HOME_STATE},{replace:true});
        }
      }
      return navigate({screen,state,...options});
    },
    reportProviderIssue:providerIncidents.report,
    beginProviderLogin(provider,signal){
      if(route.screen!=='login'||signal.aborted||!['naver','kakao','google'].includes(provider))return;
      return environment.auth?.perform?.('login-provider',{provider,purpose:'login',signal});
    },
    beginProviderSignup(provider,signal){
      // Provider entry precedes email signup. Neither form credentials nor a
      // positive entry acknowledgement may establish a local login session.
      if(route.screen!=='signup'||signal.aborted||!['naver','kakao','google'].includes(provider))return;
      return environment.auth?.perform?.('signup-provider',{provider,purpose:'signup',signal});
    },
    localState,toast:notify,performAction,demoSuccess(){notify('연결된 서비스의 응답을 확인하지 못했어요.');return Promise.resolve({confirmed:false,error:'SERVICE_UNCONNECTED'});}};
  let withdrawalParent=null;
  const returnToAccount=()=>navigate({screen:'profile',state:'account',parent:withdrawalParent||{screen:'onboarding',state:BUYER_HOME_STATE}},{replace:true});
  function logout(){
    if(!authenticated()||navigating)return false;
    if(priceWorkspace?.snapshot().model?.dirty){
      notify('로그아웃하기 전에 단가표 변경을 저장하거나 되돌려 주세요.');return false;
    }
    return navigate({screen:'onboarding',state:'guest-1'},{replace:true,endSession:true});
  }
  const originalBrandContext=win.ORDER_BRAND_ACCOUNT_CONTEXT||{};
  const panelTitles={'account-settings':'계정 설정','saved-quote':'오더 패스','delivery-schedule':'납품 일정',passes:'오더 패스'};
  function panelRoute(id){
    if(id==='profile.personal')return {screen:'profile',state:'default'};
    if(id==='profile.sessions')return {screen:'account-settings',state:'sessions'};
    const state=accountPanelState(id);if(state)return {screen:'profile',state};
    const match=/^(?:profile|manage)\.research\.([\w-]+)\.([\w-]+)$/.exec(id||'');
    if(match)return {screen:match[1],state:match[2],...(match[1]==='passes'?{panel:id}:{})};
    return ({'profile.personal':{screen:'profile',state:'default'},'profile.account':{screen:'account-settings',state:'normal'},'profile.connections':{screen:'profile',state:'menu'},notifications:{screen:'profile',state:'notification'},'manage.business':{screen:'store-settings',state:'list'},'manage.quotes':{screen:'saved-quote',state:'list'},'manage.delivery':{screen:'delivery-schedule',state:'calendar'}})[id]||null;
  }
  function accountState(state){
    orderMenu?.update(state);
    for(const listener of brandListeners)listener(state);
    if(state.phase==='open')orderMenu?.close();
    if(navigating||reviewSelecting||disposed||!pageRoute)return;
    if(state.phase==='closed'&&route.kind==='account'){activeAccountPanel=null;route=researchRoute(route.parent||pageRoute);updateLocation(true);emit();return;}
    if(state.phase!=='open'||state.page===activeAccountPanel)return;
    activeAccountPanel=state.page;
    const next=panelRoute(state.page)||{screen:'profile',state:'menu'};
    route=researchRoute({...next,parent:pageRoute},route);updateLocation(true);emit();
  }
  function renderScenePanel(args,target){
    return mountResearchScenePanel({...args,scene:loadScene({...researchRoute(target,route),variant:route.variant}),module:scene=>scene.module||modules.get(scene.screen),api:{...api,screen:target.screen},services});
  }
  const brandContext={...researchBrandContext(win,originalBrandContext,navigatePanelDestination),onStateChange:accountState,
    renderPanel(args){
      if(researchAccountPanelIds.includes(args.id)||args.id==='profile.sessions'){
        return mountResearchAccountPanel({...args,adapter,services,presentation:accountWorkspace,bindToolbarMenu:environment.bindToolbarMenu,beforeSwitch:()=>!doc.querySelector('dialog[open]')&&(!workspace||workspace.canLeave())&&(!priceWorkspace||priceWorkspace.canLeave()&&!priceWorkspace.snapshot().model?.dirty),onNavigate:navigate,onLogout:logout,setUnread:count=>brandMenu?.setUnread(count)});
      }
      if(args.id==='manage.business')return mountResearchBusinessPanel({...args,adapter,services,onNavigate:navigate,loadModule:environment.loadBusinessModule,initialState:route.screen==='store-settings'?route.state:'list',businessId:reviewSelecting||config.inspect?adapter.fixture?.inspect().data.businesses.find(item=>item.id==='qa-business-01')?.id:undefined});
      const target=panelRoute(args.id);
      if(target?.screen==='saved-quote')return mountResearchSavedQuotePanel({...args,repository,state:target.state,
        readIssued:signal=>environment.readSavedQuotes?.(target.state,signal)??adapter.roleRequest('/workspace',null,signal),
        onNavigate:navigate,onOpenDraft:async record=>{
        // Starting a saved Q2–Q4 at Q1 changes the checkpoint during initial sync.
        const screen=record.hasInput&&/^q[1-4]$/.test(record.data?.open)?record.data.open:'q1';
        if(!await navigate({screen,mode:record.mode},{restartQuote:true}))return {ok:false,status:'NAVIGATION_CANCELLED'};
        return record.hasInput?workspace.restoreDraft(record):{ok:true};
      }});
      if(target)return renderScenePanel(args,target);
      return originalBrandContext.renderPanel?.(args);
    }};
  win.ORDER_BRAND_ACCOUNT_CONTEXT=brandContext;
  mountResearchQuickTools({root,api,loadScene,authenticated,signal});
  const brand=createOrderBrand(doc);header.querySelector('[data-app-brand]').append(brand);
  let orderMenu=null,closedAuthReview=false;
  const signupAction=header.querySelector('[data-app-auth]');
  signupAction.onclick=()=>navigate({screen:'signup',state:'empty'});
  function syncSignup(){
    signupAction.hidden=!started||authenticated();
    signupAction.textContent=signupAction.hidden?'':'회원가입';
  }
  function refreshBrand(){brandContext.authenticated=authenticated();brandContext.unread=originalBrandContext.unread||0;brandMenu=mountOrderBrandElement(brand,{...brandContext,authenticated:authenticated()});syncSignup();}
  async function closeAccountForOrder(){
    if(!brandMenu||brandMenu.inspect().phase==='closed')return true;
    let finish;
    const completed=new Promise(resolve=>{
      const observe=state=>{if(state.phase==='closed')finish(true);},abort=()=>finish(false);
      finish=value=>{brandListeners.delete(observe);signal.removeEventListener('abort',abort);resolve(value);};
      brandListeners.add(observe);signal.addEventListener('abort',abort,{once:true});
    });
    if(await brandMenu.requestClose({focus:false})===false)finish(false);
    else if(brandMenu.inspect().phase==='closed')finish(true);
    return completed;
  }
  orderMenu=mountResearchOrderMenu({brand,adapter,signal,getAuthenticated:authenticated,getRoute:()=>route,beforeOpen:closeAccountForOrder,onChoose:mode=>{
    if(route.kind==='quote'&&workspace){quote.querySelector('#quote-mode-switch')?.click();return;}
    return navigate({screen:'q1',mode});
  }});
  // Start the selector's publication read before authentication arrival, but
  // never make a pending feature read block the application or QA loading state.
  refreshBrand();await adapter.ready;refreshBrand();
  const headerStyle=doc.createElement('style');headerStyle.dataset.researchBrandCss='';
  headerStyle.textContent=doc.querySelector('[data-order-brand-header-css]').textContent.replaceAll('.order-product-brand','#order-app-header .order-product-brand');doc.head.append(headerStyle);
  const back=header.querySelector('[data-app-back]');back.onclick=()=>{if(pinPage(route))return leavePin(pinLookup(route));if(route.screen==='account-settings'&&route.state==='withdraw')return returnToAccount();if(route.screen==='business'&&quoteVerification)return returnToLockedQuote();if(workspace&&route.kind==='quote'&&workspace.back())return;if(!route.parent&&win.history.state?.hasAppPrevious){win.history.back();return;}return route.kind==='quote'&&/^q[2-4]$/.test(route.screen)?navigate({screen:'q'+(Number(route.screen.slice(1))-1),mode:route.mode}):navigate(route.parent||{screen:'onboarding',state:authenticated()?'member-4':'guest-4'});};
  authSheet=win.ORDER_AUTH_SHEET?.attach(root,api,{getState:()=>pageRoute?.screen==='onboarding'&&/^(guest|member)-[1-4]$/.test(pageRoute.state)?pageRoute.state:authenticated()?'member-4':'guest-4'});
  function navigatePanelDestination(destination){
    if(destination==='profile.logout')return logout();
    if(typeof destination==='object')return navigate(destination);
    const scene=panelRoute(destination);if(scene?.screen==='passes'&&scene.panel)return navigate(scene);
    const map={'profile.personal':'profile','profile.account':'account-settings','profile.connections':'account-settings','manage.business':'store-settings','manage.quotes':'saved-quote','manage.delivery':'delivery-schedule','manage.payments':'store-purchase','manage.dashboard':'admin-analytics',notifications:'profile'};
    if(map[destination])return navigate({screen:map[destination],state:destination==='notifications'?'notification':'default',panel:destination});
    notify('연결할 화면을 찾지 못했어요.');
  }
  function clearPage(){
    pageDispose?.();sharedDispose?.();pageDispose=null;sharedDispose=null;
    win.ORDER_PRODUCT_UI?.dispose?.(page);page.replaceChildren();
    // Workflow scenes reuse the same container as onboarding and account
    // pages. A prior visit must not alter the next scene's style or pin path.
    page.classList.remove('research-workflow');
    delete page.dataset.appConnection;
    delete page.dataset.researchSceneConnection;
    delete page.dataset.businessVerificationId;
  }
  function removeDocumentChrome(scope){
    // The parent app alone owns the brand; remove the inherited page chrome at
    // this composition boundary, before mounting its original content module.
    for(const inherited of scope.querySelectorAll('.brand')){
      if(inherited.closest('template'))continue;
      const container=inherited.closest('header');
      if(container&&container.matches('.ob-header,.ob-head,.page-head,header')&&!container.querySelector('h1,h2,[data-step]'))container.remove();else inherited.remove();
    }
    for(const inner of scope.querySelectorAll('#order-single')){inner.removeAttribute('id');inner.dataset.applicationScene='';}
  }
  const retainsIntroduction=next=>pageRoute?.screen==='onboarding'&&next.screen==='onboarding'&&pageRoute.state.split('-')[0]===next.state.split('-')[0];
  async function preparePrice(next){
    if(priceWorkspace&&!priceWorkspace.snapshot().disposed)return priceWorkspace;
    priceWorkspace=null;
    const created=mountResearchPriceWorkspace(pricing,{assetBase:config.assetBase,state:next.state,environment:{...environment,priceWorkspace:{...environment.priceWorkspace,onNotice:message=>{notify(message);environment.priceWorkspace?.onNotice?.(message);}}},signal,
      onState:state=>{if(!navigating&&!disposed&&route.kind==='pricing'&&state.state&&state.state!==route.state){route=researchRoute({screen:'price-workspace',state:state.state},route);pageRoute=route;updateLocation(true);emit();}}});
    try{await created.ready;if(disposed)throw Error('RESEARCH_APPLICATION_DISPOSED');priceWorkspace=created;return created;}
    catch(error){created.dispose();throw error;}
  }
  function markWorkspaceResult(mode){
    const state=authenticated()?'locked':'locked-guest';
    route={...researchRoute({screen:'quote-result',state,mode},route),kind:'quote'};
    pageRoute=route;
  }
  let ledgerReturn=null,directoryReturn=null;
  async function mountPage(next,sequence,{restartQuote=false,introScene=null,priceSelected=false,quoteFixtureScope=false,resumeIssued=false}={}){
    const issuedId=new URL(win.location.href).searchParams.get('quote')||'';
    if(next.screen==='quote-result'&&!fixtureSelecting&&(resumeIssued||!config.inspect&&/^[a-z0-9_-]{1,128}$/i.test(issuedId))){
      // The isolated calculator's locked example has no receipt to reread.
      // Keep its locked controls and input focus without issuing another quote.
      if(resumeIssued&&!issuedId&&workspace?.fixtureScope&&workspace.mode===next.mode&&authenticated()&&
        quote.querySelector('#page-result.active [data-order-result][data-state=unverified] [data-action=verify]')){
        clearPage();page.hidden=true;quote.hidden=false;pricing.hidden=true;
        markWorkspaceResult(next.mode);
        return true;
      }
      // A reload or verification return with an issued ID must go through the
      // same scoped reader as the original calculator. The design scene owns
      // only its explicitly isolated examples.
      await mountPage(researchRoute({screen:'q1',mode:next.mode}),sequence);
      if(sequence!==epoch||disposed||!workspace.navigate({page:'result'}))return false;
      // The product keeps the result inert until the outgoing form has faded.
      const leaving=quote.querySelector('#page-form.leaving');
      if(leaving){
        await Promise.allSettled((leaving.getAnimations?.()||[]).map(animation=>animation.finished));
        if(sequence!==epoch||disposed)return false;
      }
      markWorkspaceResult(next.mode);
      return true;
    }
    // Keep the account summary's drill-down on its original record owner.
    // Direct state reviews can illustrate the additional schedule scenarios.
    const customerReview=Boolean(adapter.fixture&&(fixtureSelecting||config.inspect||environment.singlePreview));
    if(next.kind==='page'&&isCustomerSurface(next,customerReview&&fixtureSelecting)){
      clearPage();page.hidden=false;quote.hidden=true;pricing.hidden=true;
      pageDispose=mountCustomerOperations(page,next,{adapter,navigate,signal,review:customerReview,
        inspect:fixtureSelecting});
      page.dataset.researchSceneConnection='connected';pageRoute=next;return;
    }
    if(next.kind==='page' && (next.screen==='delivery-schedule'&&next.state==='detail' || next.screen==='payment-settlements'&&next.state==='list' || next.screen==='store-settings')){
      clearPage();page.hidden=false;quote.hidden=true;pricing.hidden=true;
      if(next.screen==='store-settings'){
        pageDispose=mountResearchBusinessPanel({container:page,adapter,services,signal,body:true,initialState:next.state,bindMenu:environment.bindToolbarMenu,
          businessId:fixtureSelecting||config.inspect||environment.singlePreview?adapter.fixture?.inspect().data.businesses[0]?.id:undefined,
          loadModule:environment.loadBusinessModule,push:(id,title)=>brandMenu?.open(id,{title})});
      }else{
        const resumeKey=pageRoute?.screen==='order-detail'&&!fixtureSelecting&&ledgerReturn?.screen===next.screen&&
          ledgerReturn.adapter===adapter&&ledgerReturn.id===adapter.selectedPurchaseId?ledgerReturn.key:null;
        ledgerReturn=null;
        pageDispose=mountResearchManagement({container:page,screen:next.screen,adapter,navigate,signal,resumeKey,
          orderDetail:adapter.context?.persona==='buyer'?(order,key)=>{
            ledgerReturn={adapter,screen:next.screen,id:order.id,key};
            return orderDetailRoute(order);
          }:null});
      }
      page.dataset.researchSceneConnection='connected';pageRoute=next;return;
    }
    if(pinPage(next)){
      clearPage();page.hidden=false;quote.hidden=true;pricing.hidden=true;
      const review=fixtureSelecting||config.inspect||environment.singlePreview;
      pageDispose=mountQuickPin(page,{lookup:pinLookup(next),onReturn:leavePin,
        reviewState:review?(pinLookup(next)?next.state:accountRecoveryReview(next)):undefined,offline:adapter.context?.mode==='lab'});
      page.dataset.researchSceneConnection='connected';pageRoute=next;return;
    }
    if(next.screen==='admin-evidence'){
      clearPage();page.hidden=false;quote.hidden=true;pricing.hidden=true;const releaseReview=mountReview(page);
      const releaseAdmin=mountAdmin(page,next,{adapter,navigate,notify,scenario:fixtureSelecting});
      pageDispose=()=>{releaseAdmin?.();releaseReview();};
      page.dataset.researchSceneConnection='connected';pageRoute=next;return;
    }
    if(next.screen==='session-access'||next.screen==='account-settings'&&next.state==='closed'){
      clearPage();page.hidden=false;quote.hidden=true;pricing.hidden=true;
      pageDispose=mountSessionMessage(page,next,navigate,()=>loadScene(researchRoute({screen:'onboarding',state:'guest-1'})));
      page.dataset.researchSceneConnection='connected';pageRoute=next;return;
    }
    if(next.screen==='notifications'||next.screen==='profile'&&next.state==='notification-detail'){
      clearPage();page.hidden=false;quote.hidden=true;pricing.hidden=true;
      pageDispose=mountResearchNotifications({container:page,adapter,signal,mode:'full',bindToolbarMenu:environment.bindToolbarMenu,
        ...accountWorkspace.notificationReader(adapter,next,navigate),
        setUnread:count=>brandMenu?.setUnread(count)});
      page.dataset.researchSceneConnection='connected';pageRoute=next;return;
    }
    if(next.kind==='pricing'){
      if(!priceWorkspace)await preparePrice(next);
      else if(!priceSelected&&await priceWorkspace.select({state:next.state,scenario:fixtureSelecting})===false)return false;
      if(sequence!==epoch||disposed)return false;
      clearPage();page.hidden=true;quote.hidden=true;pricing.hidden=false;pricing.dataset.researchSceneConnection='connected';pageRoute=next;return true;
    }
    pricing.hidden=true;
    if(QUOTE_ROUTES.has(next.screen)){
      clearPage();page.hidden=true;quote.hidden=false;
      const scenarioFixtureScope=!restartQuote&&(fixtureSelecting||Boolean(config.inspect&&!pageRoute));
      // A confirmed mode copy keeps its existing repository. Only an explicit
      // review selection applies fixture values over a freshly mounted draft.
      const fixtureScope=scenarioFixtureScope||(!restartQuote&&quoteFixtureScope===true);
      if(workspace&&(workspace.mode!==next.mode||fixtureSelecting||restartQuote||fixtureScope&&!workspace.fixtureScope)){workspace.dispose();workspace=null;quote.replaceChildren();}
      if(!workspace)workspace=await mountResearchQuote(quote,{mode:next.mode,step:next.screen==='quote-review'?'review':next.screen,namespace:environment.namespace||'research',fixtureScope,
        services:{companyApi:api,regular:services,adapter,context,repository,fetcher:environment.quoteFetch||environment.fetcher||win.fetch.bind(win),addressService:services.addressService,quoteProvider:environment.quoteProvider,onAuthRequest:action=>startQuoteVerification(action,'workspace')},
        onNavigate:change=>{
          if(change.type==='back')return back.click();
          if(change.type==='mode')return navigate({screen:'q1',mode:change.mode},{quoteFixtureScope:fixtureScope});
          if(change.type==='application'&&change.screen==='business'&&route.screen==='quote-result'&&route.kind==='quote'&&isQuoteLock(route.state))return startQuoteVerification('verify','workspace');
          if(change.type==='application'){
            if(change.screen==='store-settings'&&change.opener?.isConnected){
              directoryReturn={opener:change.opener,y:win.scrollY};
            }
            return navigate(change);
          }
          if(change.type!=='quote')return;
          if(change.page==='home')return navigate({screen:'onboarding',state:authenticated()?'member-4':'guest-4'});
          if(change.page==='result'){markWorkspaceResult(route.mode);updateLocation(true);emit();}
        },
        onState:state=>{
          if(state.resultReturn&&route.screen==='quote-result'&&route.kind==='quote'){
            const url=new URL(win.location.href);
            if(url.searchParams.has('quote')){
              url.searchParams.delete('quote');
              win.history.replaceState(win.history.state,'',url);
            }
            const screen=QUOTE_ROUTES.has(state.step)?state.step:'q1';
            pageRoute=route=researchRoute({screen,mode:route.mode},route);
            syncHeader(route);updateLocation(true);emit();
          }else if(!navigating&&QUOTE_ROUTES.has(route.screen)&&QUOTE_ROUTES.has(state.step)&&state.step!==route.screen){
            pageRoute=route=researchRoute({screen:state.step,mode:route.mode},route);syncHeader(route);updateLocation(true);emit();
          }
        },signal});
      else if(!(next.screen==='q3'&&directoryReturn?.opener.isConnected&&workspace.inspect().step==='q3')){
        await workspace.navigate({step:next.screen==='quote-review'?'review':next.screen});
      }
      if(scenarioFixtureScope&&workspace.applyScenario)await workspace.applyScenario({screen:next.screen,state:next.state});
      pageRoute=next;return;
    }
    quote.hidden=true;page.hidden=false;
    if(pageRoute?.screen==='quote-result'&&next.screen==='quote-result'&&isQuoteLock(pageRoute.state)===isQuoteLock(next.state)&&!switchesLockSource(next)&&page.querySelector('[data-review-result]')){
      page.dispatchEvent(new win.CustomEvent('r3-result-state',{detail:{state:next.state,replay:false}}));pageRoute=next;return;
    }
    if(retainsIntroduction(next)){
      const source=introScene||await loadScene(next);if(sequence!==epoch||disposed)return;
      const template=doc.createElement('template');template.innerHTML=source.html;removeDocumentChrome(template.content);
      const event=new win.CustomEvent('r3-onboarding-state',{cancelable:true,detail:{state:next.state,markup:template.innerHTML}});
      page.dispatchEvent(event);if(event.defaultPrevented){pageRoute=next;return;}
    }
    const readyState=skeletonReadyState(next.screen,next.state);
    const presentation=readyState?{...next,state:readyState}:next;
    const purchaseEntry=usesPurchaseOperations(presentation);
    const scene=introScene||await loadScene(purchaseEntry?{...next,screen:'store-purchase',state:'select'}:next);if(sequence!==epoch||disposed)return;
    if(next.state==='default'&&scene.state!==next.state){next={...next,state:scene.state};route=next;}
    clearPage();page.innerHTML=scene.html;removeDocumentChrome(page);
    // The opening wheel reads the retained date from this output at mount.
    if(fixtureSelecting && next.screen==='business' && next.state==='filled' && adapter.fixture?.inspect().source.kind==='dummy'){
      const date=page.querySelector('.business-fields .opening-date output');
      if(date)date.textContent='2022/04/18';
    }
    for(const style of scene.styles||[]){const node=doc.createElement('style');node.textContent=style;page.prepend(node);}
    if(isServiceCenter(next)){
      pageDispose=mountServiceCenter(page,next,{adapter,navigate,back,review:customerReview,bindToolbarMenu:environment.bindToolbarMenu});
      page.dataset.researchSceneConnection='connected';pageRoute=next;return;
    }
    const module=scene.module||modules.get(scene.screen)||modules.get(next.screen);
    const entryDispose=next.screen==='store-purchase'
      ?mountResearchPurchase(page,presentation,{adapter,navigate,bindToolbarMenu:environment.bindToolbarMenu})
      :mountMerchantEntry(page,presentation,{adapter,navigate,bindToolbarMenu:environment.bindToolbarMenu,review:customerReview});
    const linksDispose=!module&&!entryDispose&&mountReadOnlyLinks(page,presentation,{navigate});
    const inspectDocument=(fixtureSelecting||!pageRoute)&&environment.kind==='research-fixture'&&['admin-billing','receipt'].includes(next.screen);
    const mountedApi={...api,...(next.screen==='store-purchase'?{purchaseView:entryDispose}:purchaseEntry?{customerView:entryDispose}:{}),screen:purchaseEntry?'store-purchase':next.screen,variant:next.variant,module,...(inspectDocument?{reviewDocumentState:next.state}:{}),...(next.screen==='business'&&quoteVerification?{returnToLockedQuote}:{})};
    if(next.screen==='quote-result'&&isQuoteLock(next.state))lockScenario=mountedApi.reviewScenario;
    const disposeFilter=mountResearchListFilter(page,next.screen,environment.bindToolbarMenu);
    // The introduction carousel can paint an adjacent sealed scene while the
    // pointer is down. Only select() commits its route, history and controls.
    if(next.screen==='onboarding')mountedApi.introPreview=async step=>{
      if(![1,2,3,4].includes(step))return;
      return (await loadScene({...next,state:(next.state.startsWith('member-')?'member-':'guest-')+step})).html;
    };
    sharedDispose=win.QAUI?.sharedMount?.(page,mountedApi);
    const mountState=purchaseEntry?'select':presentation.state;
    const release=win.ORDER_PRODUCT_UI?.mount(module,page,mountState,mountedApi)||module?.mount?.(page,mountState,mountedApi);
    if(next.screen==='account-settings'&&next.state==='closed'){
      const home=page.querySelector('[data-mf-go="onboarding/guest-1"]');
      if(home)home.onclick=()=>navigate({screen:'onboarding',state:'guest-1'},{replace:true});
    }
    const disposeIncidents=presentation.screen==='admin-overview'&&presentation.state==='normal'
      ?providerIncidents.mount(page,Boolean(readyState)):null;
    const withdrawDialog=page.querySelector('[data-withdraw-dialog]');
    const releaseWithdrawal=withdrawDialog&&prepareWithdrawal(page,environment.bindToolbarMenu);
    const modalObserver=withdrawDialog&&new win.MutationObserver(()=>{header.inert=!withdrawDialog.hidden;});
    modalObserver?.observe(withdrawDialog,{attributes:true,attributeFilter:['hidden']});
    const releaseCompany=next.screen==='business'?mountQuoteCompany(page,page.querySelector('.business-page'),page.querySelector('template[data-quote-company]'),mountedApi):null;
    const disposeSkeleton=readyState?mountSceneSkeleton(page,next,api.select):null;
    const releaseAdmin=mountAdmin(page,next,{adapter,navigate,notify,scenario:fixtureSelecting});
    pageDispose=()=>{releaseAdmin?.();releaseCompany?.();releaseWithdrawal?.();disposeIncidents?.();if(modalObserver){modalObserver.disconnect();header.inert=false;}disposeSkeleton?.();disposeFilter?.();if(linksDispose)linksDispose();entryDispose?.();release?.();};
    page.dataset.researchSceneConnection=module||entryDispose?'connected':linksDispose?'navigation':'unconnected';
    pageRoute=next;
    if(!module&&!entryDispose&&!linksDispose)notify('이 화면의 동작은 아직 서비스에 연결되지 않았어요.');
  }
  async function navigate(input,{replace=false,history=true,scenario=false,reloadPage=false,restartQuote=false,quoteFixtureScope=false,resumeIssued=false,endSession=false}={}){
    const requested=typeof input==='string'?{screen:input}:input;
    // Returning to an existing workspace resumes its own menu and draft. A
    // review scenario remains an explicit, guarded request for another state.
    const resumePrice=!scenario&&priceWorkspace&&['price-workspace','pricing-r3'].includes(requested.screen)&&(!requested.state||requested.state==='default');
    let next=researchRoute(resumePrice?{...requested,state:priceWorkspace.snapshot().state}:requested,route,scenario?null:context);
    // Keep published review URLs. On mobile the primary lookup still uses
    // the OS prompt, with an explicit alternative for the account PIN.
    if(!pinEnabled&&accountRecoveryReview(next))next=researchRoute({screen:'profile',state:'account'},route,context);
    const lookupOutcome=(scenario||config.inspect||environment.singlePreview)&&['lookup-passkey-success','lookup-passkey-failed'].includes(next.state);
    if(pinEnabled&&next.screen==='password'&&(next.state==='lookup-pin'||(next.state==='lookup-passkey'||lookupOutcome)&&!win.ORDER_RECOVERY_DEVICE().mobile)){
      next={...next,kind:'page',parent:null};
    }
    if(pinPage(pageRoute)&&next.parent?.screen===pageRoute.screen&&next.parent.state===pageRoute.state){
      next.parent=pinParent||{screen:'onboarding',state:authenticated()?BUYER_HOME_STATE:'guest-4'};
    }
    const sequence=++epoch;notify('');
    if(next.screen==='onboarding'&&next.state==='member-3'){
      // Fetch the adjacent sealed scene with this page. A failed prefetch is
      // evicted by loadScene and can be retried by the actual navigation.
      void loadScene({...next,state:'member-4'}).catch(()=>{});
    }
    navigating++;
    const priorFixtureSelecting=fixtureSelecting;fixtureSelecting=scenario;
    try{
    // Retained introduction transitions still need their build's complete
    // authored HTML, including the original artwork. Resolve it before any
    // route, fixture or parent-overlay changes so a missing source fails closed.
    let introScene=null;
    if(retainsIntroduction(next)){
      try{introScene=await loadScene(next);if(typeof introScene.html!=='string'||!introScene.html)throw Error('INTRO_SOURCE_UNAVAILABLE');}
      catch{if(sequence===epoch&&!disposed)notify('화면을 불러오지 못했어요. 다시 시도해 주세요.');return false;}
      if(sequence!==epoch||disposed)return false;
    }
    // Back to an account panel restores the page that opened it. A reader
    // or management detail must not remain interactive behind the panel.
    const restoreAccountParent=!history&&next.kind==='account'&&pageRoute?.kind==='page'&&next.parent?.screen&&next.parent.screen!==pageRoute.screen;
    if(pageDispose?.beforeLeave && (restoreAccountParent || !['account','sheet','auth'].includes(next.kind) || scenario) && (scenario || next.screen!==pageRoute?.screen || next.state!==pageRoute?.state)){
      if(!await pageDispose.beforeLeave() || sequence!==epoch || disposed){if(!history)updateLocation(true);return false;}
    }
    const resetsQuote=next.kind==='quote'&&(restartQuote||scenario||workspace?.mode!==next.mode);
    if(workspace&&(resetsQuote||(route.kind==='quote'||pageRoute?.kind==='quote')&&!['quote','auth','account','sheet'].includes(next.kind))&&!workspace.canLeave()){if(!history)updateLocation(true);return false;}
    if(scenario&&priceWorkspace&&(route.kind==='pricing'||pageRoute?.kind==='pricing')&&next.kind!=='pricing'&&priceWorkspace.snapshot().model?.dirty){
      notify('단가표의 미저장 변경을 먼저 저장하거나 되돌려 주세요. 현재 입력은 유지됩니다.');if(!history)updateLocation(true);return false;
    }
    if(priceWorkspace&&(route.kind==='pricing'||pageRoute?.kind==='pricing')&&next.kind!=='pricing'&&!priceWorkspace.canLeave()){
      notify('단가표의 편집 창이나 저장 작업을 먼저 마쳐 주세요. 현재 입력은 유지됩니다.');if(!history)updateLocation(true);return false;
    }
    // A native modal blocks the whole document even when its retained quote
    // owner is hidden. Check the actual owner on every route, including quote
    // steps and account/auth overlays, before changing any page or fixture.
    if(workspace&&!await workspace.prepareNavigation()){
      notify('열려 있는 견적 창의 편집이나 확인을 먼저 마쳐 주세요. 현재 입력은 유지됩니다.');if(!history)updateLocation(true);return false;
    }
    if(sequence!==epoch||disposed)return false;
    let priceSelected=false;
    if(next.kind==='pricing'){
      const existing=priceWorkspace;
      try{
        const prepared=await preparePrice(next);if(sequence!==epoch||disposed)return false;
        if((existing||prepared.snapshot().state!==next.state)&&await prepared.select({state:next.state,scenario:scenario||!existing})===false){notify('단가표의 미저장 변경을 먼저 저장하거나 되돌려 주세요. 열려 있는 편집 창이나 저장 작업도 마쳐 주세요.');if(!history)updateLocation(true);return false;}
      }catch{if(!disposed&&sequence===epoch)notify('단가표를 불러오지 못했어요. 현재 화면과 입력은 유지됩니다. 다시 선택해 주세요.');if(!history)updateLocation(true);return false;}
      if(sequence!==epoch||disposed)return false;
      priceSelected=true;
    }
    if(brandMenu?.requestClose&&brandMenu.inspect().phase!=='closed'){
      const accepted=await brandMenu.requestClose({focus:false,immediate:true});
      if(!accepted||sequence!==epoch){if(!history)updateLocation(true);return false;}
    }
    if(endSession){
      const outcome=environment.endSession?.(next);
      if(outcome==='redirect')return true;
      if(outcome!=='guest'||authenticated()){notify('로그아웃하지 못했어요. 다시 시도해 주세요.');return false;}
      activeAccountPanel=authReturn=quoteVerification=withdrawalParent=pinParent=pinDraft=null;
      workspace?.dispose();workspace=null;priceWorkspace?.dispose();priceWorkspace=null;
      refreshBrand();
    }
    if(scenario)quoteVerification=null;
    if(scenario&&environment.configure){await environment.configure(next,adapter,input.fixture);refreshBrand();}
    if(scenario&&next.screen==='login'&&next.state==='closed'){
      // This review example represents the completed return, while ordinary
      // sheet cancellation continues to preserve the real session state.
      const target=researchRoute(next.parent||pageRoute||{screen:'onboarding',state:'member-4'},route);
      const returned=target.screen==='onboarding'?{...target,state:BUYER_HOME_STATE}:target;
      authSheet?.close?.({immediate:true});authReturn=null;closedAuthReview=true;route=next;
      await mountPage(returned,sequence);if(sequence!==epoch||disposed)return false;
      refreshBrand();syncHeader(returned);
      if(history)updateLocation(replace);emit();return true;
    }
    closedAuthReview=false;
    if(requiresSignIn(next)&&!authenticated()){
      authReturn=next;
      return await navigate({screen:'login',state:'empty',parent:pageRoute||{screen:'onboarding',state:'guest-4',variant:'email',mode:next.mode}},{replace,history});
    }
    // Keep only the unfinished recovery form in memory for one round trip.
    // The PIN, email and provider response never enter a URL or history entry.
    if(pinLookup(next)&&!scenario&&route.kind==='auth'&&route.screen==='password'){
      const sheet=root.querySelector('.product-auth-sheet');
      pinDraft={email:sheet?.querySelector('[name=email]')?.value,method:sheet?.querySelector('[name=recovery-method]:checked')?.value};
    }else if(!pinLookup(pageRoute)||scenario||next.kind!=='auth'||next.screen!=='password')pinDraft=null;
    // Returning from a sheet is not a page departure. Its original drawer
    // may already have restored focus to the link that opened the reader.
    const returningToPage=!history&&route.kind==='auth'&&next.kind==='page'&&samePage(next,pageRoute);
    if(!returningToPage){
      page.dispatchEvent(new win.CustomEvent('order:research-leave'));
      quote.dispatchEvent(new win.CustomEvent('order:research-leave'));
    }
    drawerDispose?.();drawerDispose=null;
    if(['auth','account','sheet'].includes(next.kind)){
      const parent=researchRoute(next.parent||{},route);
      if(!pageRoute||restoreAccountParent||pinPage(pageRoute)||pageRoute.screen==='account-settings'&&pageRoute.state==='withdraw'&&next.screen==='profile'){
        if(await mountPage(parent,sequence)===false)return false;
      }
      if(sequence!==epoch)return false;
      route=next;
      if(next.kind==='auth'){
        if(!authSheet?.select(next.screen,next.state,{variant:next.variant})){
          const state=next.screen==='password'?'request':next.screen==='terms'?'required':'empty';
          if(!authSheet?.select(next.screen,state))throw Error('AUTH_SHEET_MISSING');route={...next,state};
        }
        if(pinDraft){
          const sheet=root.querySelector('.product-auth-sheet'),email=sheet?.querySelector('[name=email]');
          if(email&&pinDraft.email){
            email.value=pinDraft.email;
            email.dispatchEvent(new win.Event('input',{bubbles:true}));
          }
          const method=[...sheet?.querySelectorAll('[name=recovery-method]')||[]].find(control=>control.value===pinDraft.method);
          if(method){method.checked=true;method.dispatchEvent(new win.Event('change',{bubbles:true}));}
          pinDraft=null;
        }
      }
      else if(next.kind==='account'){
        authSheet?.close?.({immediate:true});
        const workingAccount=config.accountRun&&(next.screen==='profile'&&next.state==='restricted'||next.screen==='account-settings'&&next.state==='normal');
        const panel=next.screen==='account-settings'&&['sessions','normal','notifications','edit'].includes(next.state)?next.panel:workingAccount?'profile.account':input.panel||(next.screen==='profile'?next.panel:['account-settings','saved-quote','delivery-schedule'].includes(next.screen)?(next.screen==='account-settings'?'profile':'manage')+'.research.'+next.screen+'.'+next.state:next.panel);
        if(!authenticated())return await navigate({screen:'login',state:'empty',parent});
        activeAccountPanel=panel||'root';brandMenu?.open?.(panel,{title:panel==='profile.sessions'?'연결된 기기':panel==='profile.connections'?'간편 로그인':next.screen==='saved-quote'&&next.state==='expired'?'만료된 오더 패스':accountPanelStates[next.state]?.[1]||panelTitles[next.screen]||null,parents:true});
      }else{
        authSheet?.close?.({immediate:true});brandMenu?.close?.({immediate:true});
        // Both entry paths open the same working booking controller. Keep the
        // named consultation route so existing review state links still match.
        // The connected consultation sheet replaces its own hidden trigger.
        // Only return focus to an actual result CTA on the retained parent.
        const opener=doc.activeElement?.closest(':is(.oq-actions,.oq-lock) [data-action="consult"]');
        const owner=next.screen==='consultation'?{...next,screen:'drawer',state:'booking'}:next;
        const scene=await loadScene(owner);if(sequence!==epoch)return false;
        drawerDispose=mountResearchDrawer({container:root,scene,module:scene.module||modules.get('drawer'),api,signal,
          onClose:async()=>{
            const closed=await navigate(parent,{replace:true});
            if(closed&&opener?.isConnected)opener.focus({preventScroll:true});
            return closed;
          }});
      }
    }else{
      authSheet?.close?.({immediate:true});brandMenu?.close?.({immediate:true});
      // A purchase retry or another record on the same admin detail route
      // needs fresh content without resetting the current session or filters.
      const retained=!(reloadPage&&next.screen===requested.screen)&&!resumeIssued&&!scenario&&!restartQuote&&samePage(pageRoute,next)
        &&!(route.screen==='quote-result'&&switchesLockSource(next));
      if(pinPage(next)&&!retained)pinParent=!scenario&&['account','auth'].includes(route.kind)&&!pinPage(route.parent)?route.parent:null;
      if(next.screen==='account-settings'&&next.state==='withdraw')withdrawalParent=route.kind==='account'?route.parent:null;
      const previousRoute=route;route=next;
      if((!retained||next.screen==='profile'&&next.state==='notification-detail')&&await mountPage(next,sequence,{restartQuote,introScene,priceSelected,quoteFixtureScope,resumeIssued})===false){route=previousRoute;if(!history)updateLocation(true);return false;}
      if(!scenario&&previousRoute.screen==='saved-quote'&&next.screen==='onboarding')page.querySelector('.ob-main')?.focus({preventScroll:true});
      // New documents must not inherit the list's scroll offset. Retained tabs,
      // dialogs, calculator panels and browser history keep their own position.
      if(history&&!retained&&sequence===epoch&&!disposed&&win.scrollY&&next.kind==='page'&&
        (page.hasAttribute('data-admin-workspace')||isCustomerSurface(next,true)||usesPurchaseOperations(next)||isServiceCenter(next))){
        win.scrollTo({top:0,behavior:'instant'});
      }
    }
    if(sequence!==epoch||disposed)return false;
    if(route.kind!=='auth'&&!pinLookup(route))authReturn=null;
    const verifying=route.screen==='business'&&quoteVerification;
    const returning=route.screen==='quote-result'&&(quoteVerification||resumeIssued);
    if(route.kind!=='auth'&&!pinLookup(route)&&route.screen!=='business')quoteVerification=null;
    syncHeader(route);
    if(directoryReturn&&route.screen==='store-settings'){
      win.scrollTo({top:0,behavior:'instant'});
      back.focus({preventScroll:true});
    }else if(directoryReturn){
      const restore=directoryReturn;directoryReturn=null;
      // The browser restores its own offset at the end of popstate.
      if(!history&&route.screen==='q3')win.requestAnimationFrame(()=>{
        if(disposed||sequence!==epoch||route.screen!=='q3'||!restore.opener.isConnected)return;
        win.scrollTo({top:restore.y,behavior:'instant'});
        restore.opener.focus({preventScroll:true});
      });
    }
    if(history&&!scenario&&route.screen==='notifications'&&doc.activeElement===doc.body)back.focus({preventScroll:true});
    if(verifying||returning){
      if(win.scrollY)win.scrollTo({top:0,behavior:'instant'});
      const control=verifying?back:(route.kind==='quote'?quote:page).querySelector('[data-order-result] [data-action=verify]');
      control?.focus({preventScroll:true});
    }
    if(history)updateLocation(replace,requested.screen==='simple-r3'?'simple':requested.screen==='detailed-r3'?'detailed':null);
    emit();return true;
    }finally{navigating--;fixtureSelecting=priorFixtureSelecting;}
  }
  function syncHeader(current){
    back.hidden=hideHeaderBack(current);header.dataset.appRoute=current.screen;
  }
  function hideHeaderBack(current){
    // The full notification reader owns its single return to the filtered inbox.
    if(pageRoute?.screen==='profile'&&pageRoute.state==='notification-detail')return true;
    if(pageRoute&&['auth','account','sheet'].includes(current.kind))current=pageRoute;
    return current.screen==='account-settings'&&current.state==='closed'||current.kind==='quote'||['onboarding','quote-result'].includes(current.screen)||
      current.screen==='quote-wait'&&['entry','comparing','delayed','fast-response','slow-response'].includes(current.state);
  }
  function mountFields(){
    for(const [input,field]of fields)if(!input.isConnected){field.dispose();fields.delete(input);}
    for(const input of root.querySelectorAll('input[type=email]'))if(!fields.has(input)&&!input.closest('[data-research-quote]')){
      const errorElement=input.closest('.product-auth-sheet .field')?.querySelector('[data-field-message]');
      const options=errorElement?{errorElement,onError:message=>win.QAUI?.setFieldError(input,message)}:undefined;
      fields.set(input,services.mountEmail(input,options));
    }
    // Account/business panels explicitly read phone controllers. Generic
    // legacy handlers still reading input.value must not receive a split DOM.
    if(started&&!navigating&&!disposed&&!closedAuthReview&&route.kind==='auth'){
      const current=authSheet?.inspect();
      if(current?.open&&current.screen===route.screen&&current.state===route.state)return;
      // The sheet can dismiss itself (gesture, Escape or backdrop) without navigate().
      if(current?.open)route={...route,screen:current.screen,state:current.state};
      else if(win.history.state?.authOverlay){win.history.back();return;}
      else {authReturn=null;quoteVerification=null;route=researchRoute(route.parent||pageRoute);}
      syncHeader(route);updateLocation(true);emit();
    }
  }
  const observer=new win.MutationObserver(mountFields);observer.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['data-auth-screen','data-auth-state']});mountFields();
  root.addEventListener('click',event=>{
    const navigation=event.target.closest('[data-mf-go],[data-mf-state]');
    if(navigation?.closest('[data-research-scene-connection="unconnected"]')){
      event.preventDefault();
      const [screen,state]=(navigation.dataset.mfGo||'').split('/');
      navigate({screen:screen||route.screen,state:navigation.dataset.mfState||state||'default'});
      return;
    }
    const anchor=event.target.closest('a[href]');if(!anchor||event.defaultPrevented)return;
    const href=new URL(anchor.href,win.location.href);if(href.origin!==win.location.origin)return;
    const view=href.searchParams.get('view');
    if(adapter.fixture&&route.kind==='pricing'&&pricing.contains(anchor)&&anchor.matches('.pw-text-link')&&view==='pricing-r3'&&href.searchParams.get('mode')==='contract'){
      event.preventDefault();navigate({screen:'admin-contracts',state:'list'});return;
    }
    if(['simple-r3','detailed-r3','product-r3','businesses-r3','roles-r3','pricing-r3'].includes(view)){event.preventDefault();navigate({screen:view==='product-r3'?href.searchParams.get('screen'):view==='businesses-r3'?'store-settings':view==='roles-r3'?'role-'+(href.searchParams.get('menu')||'consult'):view,state:href.searchParams.get('state')});}
  },{signal});
  win.addEventListener('popstate',async event=>{
    const viewer=root.querySelector('dialog.document-viewer[open]')||root.querySelector('dialog.document-viewer');
    if(viewer&&!viewer.dispatchEvent(new win.CustomEvent('r3-recovery-history',{cancelable:true,detail:event.state})))return;
    const p=new URL(win.location.href).searchParams;
    const target=researchRoute(event.state?.route||Object.fromEntries(['screen','state','variant','mode'].map(key=>[key,p.get(key)])));
    const returnMode=route.kind==='quote'&&target.screen==='onboarding'&&event.state?.quoteReturnMode;
    if(event.state?.catalogEntry&&target.screen==='admin-catalog'&&!mountAdmin.restoreCatalogEntry(adapter,target,event.state.catalogEntry)){
      await navigate({screen:target.screen,state:'list'},{replace:true});
      return;
    }
    const resumeIssued=quoteVerification?.source==='workspace'&&target.screen==='quote-result'&&event.state?.route?.kind==='quote';
    restoreHistoryIntents(target,event.state);
    if(!await navigate(target,{history:false,resumeIssued})||disposed||route.screen!==target.screen||route.state!==target.state)return;
    if(returnMode==='simple'||returnMode==='detailed'){
      page.dispatchEvent(new win.CustomEvent('r3-return-to-mode',{detail:{mode:returnMode}}));
    }
  },{signal});
  const app={instance,build:config.build,services,adapter,repository,navigate,
    get priceWorkspace(){return priceWorkspace;},
    snapshot:()=>({instance,build:config.build,route:{...route},pageRoute:{...pageRoute},quote:workspace?.snapshot?.()||null,price:priceWorkspace?.snapshot?.()||null,environment:environment.kind||'injected',headerOwners:header.querySelectorAll('[data-order-brand-source]').length}),
    async inspectRoute(next){reviewSelecting=true;try{return await navigate(next,{replace:true,scenario:true});}finally{reviewSelecting=false;}},
    dispose(){if(disposed)return;disposed=true;pinDraft=null;epoch++;controller.abort();observer.disconnect();arrowMotion();drawerDispose?.();authSheet?.dispose();brandMenu?.destroy();orderMenu?.destroy();brandListeners.clear();workspace?.dispose();priceWorkspace?.dispose();repository.dispose();clearPage();workflowPolish.destroy();releasePasses.destroy();for(const field of fields.values())field.dispose();fields.clear();headerStyle.remove();releaseRegular();services.dispose();environment.dispose?.();delete root.__researchApplication;}
  };
  root.__researchApplication=app;win.ORDER_RESEARCH_APP=app;
  win.addEventListener('pagehide',()=>app.dispose(),{once:true,signal});
  if(await navigate(route,{replace:true,scenario:Boolean(config.inspect||environment.singlePreview)})===false){app.dispose();throw Error('RESEARCH_INITIAL_ROUTE_UNAVAILABLE');}
  // Preserve header geometry, but publish no guest controls while the
  // session or initial scene is unresolved (including failed startup).
  started=true;mountFields();syncSignup();header.removeAttribute('data-app-pending');return app;
}

// A document-level dial is only needed away from the introduction. Keep the
// retained intro's exact button and leave modal focus with its own owner.
function mountResearchQuickTools({root,api,loadScene,authenticated,signal}){
  const doc=root.ownerDocument,win=doc.defaultView;
  // Ended sessions keep the same dial geometry, without subscribing to the
  // previous account or exposing its unread count, role or destinations.
  const visitor={
    reduced:api.reduced,
    applicationHeader:{menu:{inspect:()=>({unread:0})}},
    loginRequired:()=>api.select('login','empty')
  };
  let life,menu,owner,key,epoch=0;
  function clear(){
    life?.abort();life=null;menu?.remove();menu=null;owner=null;key=null;
    root.removeAttribute('data-member-tools');
  }
  async function sync({detail:route}){
    const current=++epoch;
    const ended=route.screen==='session-access'||route.screen==='account-settings'&&route.state==='closed';
    const dialApi=ended?visitor:api;
    if(signal.aborted||(!ended&&!authenticated())||route.screen==='onboarding'||root.querySelector('#order-app-page .quick-pin')||route.screen==='account-settings'&&route.state==='withdraw'||root.querySelector('.ob .ob-quick')||
      ['auth','sheet','pricing'].includes(route.kind)||root.querySelector('#order-app-page:not([hidden])[data-admin-workspace]')||!win.ORDER_ADMIN_MOTION?.mountGooey){clear();return;}
    const next=dialApi.applicationHeader.menu;
    const nextKey=dialApi.adapter?.context?.persona;
    if(life&&owner===next&&key===nextKey)return;
    clear();
    if(!next)return;
    if(!win.ORDER_MOUNT_RESEARCH_DIAL){
      try{await loadScene({screen:'onboarding',state:'member-1',variant:'email'});}catch{return;}
    }
    if(current!==epoch||signal.aborted||(!ended&&!authenticated())||!win.ORDER_MOUNT_RESEARCH_DIAL||root.querySelector('[data-product-gooey]'))return;
    owner=next;key=nextKey;life=new win.AbortController();
    menu=doc.createElement('nav');menu.className='research-quick';menu.setAttribute('aria-label','빠른 메뉴');
    root.append(menu);root.dataset.memberTools='';
    win.ORDER_MOUNT_RESEARCH_DIAL(root,menu,dialApi,life);
    positionQuickTools(root,menu,life);
  }
  win.addEventListener('order:research-route',sync,{signal});
  signal.addEventListener('abort',clear,{once:true});
}
