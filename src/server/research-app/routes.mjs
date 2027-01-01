import {accountPanelStates,accountRecoveryReview} from './account-panel-states.mjs';
/** Application routes are independent of the review catalogue and its state chips. */
export const AUTH_ROUTES = new Set(['login','signup','otp','password','terms']);
export const QUOTE_ROUTES = new Set(['q1','q2','q3','q4']);
export const ACCOUNT_PANELS = Object.freeze({
  profile:'profile.personal', 'account-settings':'profile.account', 'store-settings':'manage.business',
  'saved-quote':'manage.quotes', 'delivery-schedule':'manage.delivery',
});
// Returning buyers start at the estimate mode chooser, irrespective of
// which introduction card opened sign-in. Separate signup and cancel flows
// keep their own origin. A route alone never authenticates the account.
export const BUYER_HOME_STATE='member-4';
// Fresh entries and in-app home links use the same customer rule. Only
// server-issued sessions are supplied to the fresh entry point.
export function initialResearchRoute(input,accountRun){
  return researchRoute(input,{},accountRun);
}
export function researchRoute(input={}, previous={},accountRun) {
  if (typeof input==='string') input={screen:input};
  let screen=input.screen||'onboarding', state=input.state||'default';
  const mode=input.mode==='detailed'||screen==='detailed-r3'?'detailed':input.mode==='simple'||screen==='simple-r3'?'simple':previous.mode||'simple';
  // Retired review/no-current pages never become a second product flow. An old
  // link returns to its existing input stage; published historical packs remain
  // immutable and keep their original route implementation.
  if(screen==='quote-review'){screen=mode==='detailed'?'q4':'q2';state=mode==='detailed'?'closed':'filled';}
  if(screen==='quote-result'&&['no-current','new-only-detail'].includes(state)){screen='q2';state='empty';}
  if(screen==='simple-r3'||screen==='detailed-r3'){screen='q1';state='default';}
  if(screen==='business-manage')screen='store-settings';
  if(screen==='pricing-r3')screen='price-workspace';
  if(screen==='quote-history')screen='saved-quote';
  // Older unpinned links return to the wallet. Sealed releases still use
  // their original route, state and pin coordinates.
  if(screen==='saved-quote'&&['detail','previous'].includes(state))state='list';
  if(screen==='role-work'){screen=state==='consult'?'drawer':state==='delivery'?'delivery-request':state==='business'?'business':state==='case'?'proof':'saved-quote';state='default';}
  if(screen==='role-consult'){screen='drawer';state='info';}
  if(screen==='role-delivery'){screen='delivery-request';state='ready';}
  if(screen==='role-case'){screen='proof';state='empty';}
  if(state==='default')state=({q1:'before',q2:'empty',q3:'open',q4:'open','quote-review':'normal','account-settings':'normal','quote-result':'saving','quote-wait':'entry','saved-quote':'list','store-settings':'list','delivery-schedule':'calendar','delivery-request':'ready','admin-campaigns':'normal','admin-icon-library':'list','price-workspace':'costs',passes:'grid',drawer:'info',business:'empty',proof:'empty',notifications:'list'})[screen]||state;
  if(screen==='onboarding'&&state==='default'){
    const buyer=accountRun?.persona==='buyer'&&accountRun.actor?.authenticated===true;
    state=buyer?BUYER_HOME_STATE:'guest-1';
  }
  const variant=/^[\w-]{1,100}$/.test(input.variant||'')?input.variant:'email';
  if(!/^[\w-]{1,100}$/.test(screen)||!/^[\w-]{1,100}$/.test(state))throw TypeError('INVALID_RESEARCH_ROUTE');
  // The Gooey action opens passes in the existing account stack. A direct
  // passes route still owns a full page; its prior route never implies a panel.
  const scenePanel=screen==='passes'&&input.panel==='manage.research.passes.'+state?input.panel:null;
  const consultationSheet=screen==='drawer'||screen==='consultation'&&state==='choose';
  const managementPage=Boolean(accountRecoveryReview({screen,state}))||screen==='profile'&&state==='notification-detail'||screen==='account-settings'&&['withdraw','closed'].includes(state) || screen==='delivery-schedule'&&(state==='detail'||!input.parent&&!input.panel) || screen==='payment-settlements'&&state==='list' || screen==='store-settings'&&state!=='members';
  const kind=managementPage?'page':AUTH_ROUTES.has(screen)?'auth':QUOTE_ROUTES.has(screen)?'quote':screen==='price-workspace'?'pricing':ACCOUNT_PANELS[screen]||scenePanel?'account':consultationSheet?'sheet':'page';
  const parent=kind==='auth'||kind==='account'||kind==='sheet'?(input.parent||previous.parent||(!['auth','account','sheet'].includes(previous.kind)&&previous.screen?{screen:previous.screen,state:previous.state,variant:previous.variant,mode:previous.mode}:kind==='sheet'?{screen:'passes',state:'grid',variant:'email',mode}:{screen:'onboarding',state:kind==='account'?'member-4':'guest-4',variant:'email',mode})):null;
  let panel=managementPage?null:scenePanel||ACCOUNT_PANELS[screen]||null;
  // Initial URLs and history already carry a normalized panel ID. Keep the
  // selected state through the account stack instead of reopening its list.
  if(screen==='saved-quote')panel='manage.research.saved-quote.'+state;
  if(screen==='profile'){
    if(state==='menu')panel=null;
    if(state==='empty'||state==='notification')panel='notifications';
    if(state==='restricted')panel='profile.account';
  }
  if(screen==='profile'&&Object.hasOwn(accountPanelStates,state))panel=accountPanelStates[state][0];
  if(screen==='profile'&&state==='connections')panel='profile.account';
  if(screen==='profile'&&state==='device')panel='notifications';
  if(screen==='account-settings'){
    if(state==='sessions')panel='profile.sessions';
    if(state==='edit')panel='profile.personal';
    if(state==='notifications')panel='notifications';
  }
  if(managementPage)panel=null;
  return {screen,state,variant,mode,kind,parent,panel};
}
export function researchRouteUrl(route, base, {replace=false}={}) {
  const url=new URL(base);url.searchParams.set('view','research-r3');
  for(const key of ['screen','state','variant','mode'])url.searchParams.set(key,route[key]);
  for(const key of ['channel','artifact','version','width','inspect'])url.searchParams.delete(key);
  url.hash='';return url;
}
