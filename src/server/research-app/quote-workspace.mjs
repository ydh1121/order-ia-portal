import {mountSiteDirectoryChoice as mountChoice,sameQuoteBusiness} from '../order-engine/browser/business-directory.mjs';
import {calculatorPeriods} from '../order-engine/browser/calculator-period.mjs';
import {mountQuoteCompany} from './company-footer.mjs';
import {mountToolbarSelect} from './toolbar-select.mjs';
import {readQuotePreview} from './quote-preview-client.mjs';
/**
 * One regular quote workspace inside the application document. The original
 * createOrderApp owns all Q1–Q4 validation, edits, save gates and calculations.
 * This module owns only the host boundary, lifetime and application navigation.
 */
import {createResearchQuoteRepository} from './quote-repository.mjs';
const ASSET_BASE='/ia/research-assets/';
const ownedRoots=new WeakMap();
const pendingRoots=new WeakMap();
const validMode=mode=>['simple','detailed'].includes(mode);
const nativeOptions=options=>typeof options==='boolean'?{capture:options}:{...(options||{})};

function scopedStorage(storage,prefix){
  return Object.freeze({
    getItem:key=>storage.getItem(prefix+key),setItem:(key,value)=>storage.setItem(prefix+key,String(value)),
    removeItem:key=>storage.removeItem(prefix+key),
  });
}

export {sameQuoteBusiness};

function mountSiteDirectoryChoice(root,{mode,context,adapter,signal}){
  const account=context.actor?.id;
  const active=()=>!signal.aborted&&mode==='detailed'&&['qa-fixture','lab'].includes(context.mode)&&
    context.actor?.authenticated===true&&context.actor.id===account&&typeof adapter?.roleRequest==='function';
  const choice=mountChoice(root,{active,adapter,signal,lockName:'order.businesses.'+(context.runId||context.mode)+'.'+account});
  if(!choice)return null;
  choice.example=async duplicateEntry=>{
    const record=(await choice.directory())[0];
    if(!record?.profile)return null;
    root.querySelector('#site-save-directory').checked=true;
    const profile={...record.profile,...(duplicateEntry?{}:{name:'오더 종로 2호점',detail:'별관 2층'}),email:'example+order-qa@gmail.com'};
    if(sameQuoteBusiness(profile,record.profile))choice.duplicate();
    return profile;
  };
  return choice;
}

/** Legacy quote clients receive only asset reads and their injected domain
 * adapter. A generic browser fetch must never carry an app mutation. */
export function createResearchQuoteTransport(window,services={}){
  const adapter=services.adapter,context=services.context||adapter?.context||{};
  const assets=services.fetcher||services.fetch||window.fetch.bind(window);
  const response=(value,status=200)=>new window.Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json'}});
  return async(input,settings={})=>{
    const url=new URL(typeof input?.url==='string'?input.url:String(input),window.location.href),method=String(settings.method||input?.method||'GET').toUpperCase();
    if(url.username||url.password)throw Error('APPLICATION_TRANSPORT_REQUIRED');
    if(url.origin===window.location.origin&&url.pathname.startsWith(ASSET_BASE)&&['GET','HEAD'].includes(method))return assets(input,settings);
    const match=(family,path)=>{const endpoint=context.endpoints?.[family];if(typeof endpoint!=='string')return false;const base=new URL(endpoint,window.location.href);return url.origin===base.origin&&url.pathname===base.pathname.replace(/\/$/,'')+path;};
    let request;
    if(method==='GET'&&match('role','/businesses')&&!url.search&&typeof adapter?.roleRequest==='function')request=()=>adapter.roleRequest('/businesses',null,settings.signal);
    else if(method==='GET'&&match('price','/quote')&&[...url.searchParams].every(([key,value])=>key==='id'||key==='history'&&value==='graph')&&url.searchParams.get('id')&&typeof adapter?.priceRequest==='function')request=()=>adapter.priceRequest('/quote'+url.search,null,settings.signal);
    if(!request)throw Error('APPLICATION_TRANSPORT_REQUIRED');
    try{await adapter.ready;if(settings.signal?.aborted)throw new window.DOMException('Aborted','AbortError');const value=await request();if(settings.signal?.aborted)throw new window.DOMException('Aborted','AbortError');return response(value);}
    catch(error){if(error.name==='AbortError')throw error;return response({error:error.code||error.message||'APPLICATION_SERVICE_UNAVAILABLE'},Number.isInteger(error.status)&&error.status>=400&&error.status<=599?error.status:503);}
  };
}

/** Exported separately to test cleanup/navigation without replacing the app. */
export function createResearchQuoteEnvironment(root,{mode,services={},onNavigate=()=>{},onState=()=>{},partition,namespace='application',externalHeader=true,fixtureScope=false}={}){
  if(!root?.ownerDocument||!validMode(mode)||!/^[a-f0-9]{64}$/.test(partition||'')||!/^[-\w.:]{1,128}$/.test(namespace))throw TypeError('RESEARCH_QUOTE_CONTEXT');
  const document=root.ownerDocument,window=document.defaultView;
  const controller=new window.AbortController(),cleanups=[],listeners=[],timers=new Set(),frames=new Set(),observers=new Set(),globals=new Map(),pagehide=new Set();
  const navigationEvents=new window.EventTarget(),historyEntries=[{state:null,hash:'#/form'}];
  let disposed=false,hash='#/form',historyState=null,quoteSync=null;
  // A retained review iframe may be displayed before the user enters it.
  // Only move focus while this document already owns it or during an actual
  // user activation; neither condition changes the embedder's focus policy.
  const canFocus=()=>!disposed&&(document.hasFocus()||window.navigator.userActivation?.isActive===true);
  const showModal=dialog=>{
    if(canFocus())return dialog.showModal();
    // showModal() otherwise attempts its own initial focus. Keep the native
    // top layer, but make that synchronous focus step ineligible and restore
    // the exact inert attribute before any user interaction or next paint.
    const inert=dialog.getAttribute('inert');dialog.setAttribute('inert','');
    try{return dialog.showModal();}
    finally{if(inert===null)dialog.removeAttribute('inert');else dialog.setAttribute('inert',inert);}
  };
  const alive=fn=>(...args)=>{if(!disposed)return fn(...args);};
  const add=(target,type,listener,options)=>{
    if(!listener||disposed)return;
    const fn=alive(typeof listener==='function'?listener.bind(target):event=>listener.handleEvent(event));
    const opts=nativeOptions(options);
    target.addEventListener(type,fn,opts);listeners.push({target,type,listener,fn,opts});cleanups.push(()=>target.removeEventListener(type,fn,opts));
    if(target===window&&type==='pagehide')pagehide.add(fn);
  };
  const remove=(target,type,listener,options)=>{const capture=!!nativeOptions(options).capture;for(const entry of listeners)if(entry.target===target&&entry.type===type&&entry.listener===listener&&!!entry.opts.capture===capture)target.removeEventListener(type,entry.fn,entry.opts);};
  const ownedNode=node=>{cleanups.push(()=>node.remove());return node;};
  const transport=createResearchQuoteTransport(window,services);
  const context=services.context||services.adapter?.context||{authenticated:false};
  const draftRequest=services.draftRequest||services.repository?.request;
  const quoteAdapter=typeof draftRequest==='function'?{ready:services.adapter?.ready||Promise.resolve(),request:(path,body,signal)=>{
    if(disposed)return Promise.reject(new window.DOMException('Aborted','AbortError'));
    return draftRequest(path,body,signal&&window.AbortSignal.any?window.AbortSignal.any([signal,controller.signal]):controller.signal);
  }}:null;
  const fetcher=(input,init={})=>{
    if(disposed)return Promise.reject(new window.DOMException('Aborted','AbortError'));
    const signal=init.signal&&window.AbortSignal.any?window.AbortSignal.any([init.signal,controller.signal]):init.signal||controller.signal;
    return transport(input,{...init,signal});
  };
  const navigation=url=>{
    const target=new URL(String(url),window.location.href),page=target.hash.replace(/^#\//,'');
    const view=target.searchParams.get('view');
    if(['simple-r3','detailed-r3'].includes(view))return onNavigate({type:'mode',mode:view==='simple-r3'?'simple':'detailed',page:page||'form'});
    if(view==='roles-r3')return onNavigate({type:'application',screen:target.searchParams.get('menu')==='delivery'?'delivery-request':target.searchParams.get('menu')==='business'?'business':'role-consult',quote:target.searchParams.get('quote')});
    if(view==='pricing-r3'){
      // A signed lab receipt has a real repeat-input endpoint. Preserve its
      // run and persona instead of routing the buyer back to the same result.
      const current=new URL(window.location.href),id=current.searchParams.get('quote');
      if(!fixtureScope&&context.mode==='lab'&&current.searchParams.has('labRun')&&id&&target.searchParams.get('quote')===id){
        current.searchParams.set('view','pricing-r3');
        for(const name of ['screen','state','variant','mode','build','inspect'])current.searchParams.delete(name);
        current.hash='quote';return window.location.assign(current.href);
      }
      return onNavigate({type:'application',screen:'quote-result',quote:target.searchParams.get('quote')});
    }
    if(['home','form','result'].includes(page)){hash='#/'+page;return onNavigate({type:'quote',mode,page});}
    throw new Error('APPLICATION_NAVIGATION_UNHANDLED');
  };
  // Location is a value facade, never a Proxy over the browser's unforgeable
  // Location methods. Modal tokens remain local to this workspace document.
  const location={get hash(){return hash;},set hash(value){navigation(value);},get href(){const u=new URL(window.location.href);u.hash=hash;return u.href;},get origin(){return window.location.origin;},get protocol(){return window.location.protocol;},get search(){return window.location.search;},get pathname(){return window.location.pathname;},assign:navigation,replace:navigation,toString(){return this.href;}};
  const modalState=value=>!!value?.__orderModal0519;
  const history={get state(){return historyState;},
    pushState(value,_title,url){const next=url?new URL(String(url),location.href).hash:hash;historyEntries.push({state:value,hash:next});historyState=value;hash=next;if(!modalState(value)&&url)navigation(url);},
    replaceState(value,_title,url){historyState=value;if(url)hash=new URL(String(url),location.href).hash||hash;historyEntries[historyEntries.length-1]={state:value,hash};},
    back(){if(historyEntries.length>1){historyEntries.pop();const entry=historyEntries.at(-1);historyState=entry.state;hash=entry.hash;window.queueMicrotask(()=>{if(!disposed)navigationEvents.dispatchEvent(new window.PopStateEvent('popstate',{state:historyState}));});}else onNavigate({type:'back',mode});}
  };
  root.dataset.r3QuoteMode=mode;root.dataset.r3QuotePartition=partition;
  const eventSurface=target=>target&&new Proxy(target,{get(object,key){if(key==='addEventListener')return (type,fn,opts)=>add(object,type,fn,opts);if(key==='removeEventListener')return (type,fn,opts)=>remove(object,type,fn,opts);const value=Reflect.get(object,key,object);return typeof value==='function'?value.bind(object):value;}});
  const fonts=document.fonts&&new Proxy(document.fonts,{get(target,key){
    if(key==='ready')return {then:fn=>target.ready.then(alive(fn))};
    if(key==='addEventListener')return (type,fn,opts)=>add(target,type,fn,opts);
    const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value;
  }});
  const head=new Proxy(document.head,{get(target,key){if(key==='append')return (...nodes)=>nodes.forEach(node=>target.append(ownedNode(node)));if(key==='appendChild')return node=>target.appendChild(ownedNode(node));const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value;}});
  const scopedDocument=new Proxy(document,{get(target,key){
    if(key==='getElementById')return id=>root.id===id?root:root.querySelector('[id="'+String(id).replace(/["\\]/g,'\\$&')+'"]');
    if(key==='querySelector'||key==='querySelectorAll')return root[key].bind(root);
    if(key==='body')return root;if(key==='head')return head;if(key==='documentElement')return root;if(key==='fonts')return fonts;if(key==='defaultView')return scopedWindow;
    if(key==='addEventListener')return (type,fn,opts)=>add(type==='visibilitychange'?target:root,type,fn,opts);
    if(key==='removeEventListener')return (type,fn,opts)=>remove(type==='visibilitychange'?target:root,type,fn,opts);
    if(key==='dispatchEvent')return root.dispatchEvent.bind(root);
    const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value;
  }});
  const scopedWindow=new Proxy(window,{get(target,key){
    if(key==='document')return scopedDocument;if(key==='location')return location;if(key==='history')return history;
    if(key==='fetch')return fetcher;if(key==='ORDER_APP_ADAPTER')return quoteAdapter;if(key==='ORDER_APP_CONTEXT')return context;if(key==='ORDER_QUOTE_DRAFT_SYNC')return quoteSync;
    if(key==='addEventListener')return (type,fn,opts)=>add(type==='popstate'?navigationEvents:target,type,fn,opts);
    if(key==='removeEventListener')return (type,fn,opts)=>remove(type==='popstate'?navigationEvents:target,type,fn,opts);
    if(key==='visualViewport')return eventSurface(target.visualViewport);
    if(key==='matchMedia')return query=>eventSurface(target.matchMedia(query));
    const value=Reflect.get(target,key,target);return typeof value==='function'&&!/^[A-Z]/.test(String(key))?value.bind(target):value;
  },set(target,key,value){if(key==='ORDER_QUOTE_DRAFT_SYNC'){quoteSync=value;return true;}if(!globals.has(key))globals.set(key,{before:Object.getOwnPropertyDescriptor(target,key),value});else globals.get(key).value=value;return Reflect.set(target,key,value,target);}});
  const observer=Original=>Original&&class extends Original{constructor(callback,options){super(alive(callback),options);observers.add(this);}disconnect(){observers.delete(this);super.disconnect();}};
  const local=services.repository?.storageOptions.localStorage||scopedStorage(services.storage?.localStorage||window.localStorage,'order.app.'+namespace+':');
  const session=services.repository?.storageOptions.sessionStorage||scopedStorage(services.storage?.sessionStorage||window.sessionStorage,'order.app.'+namespace+':');
  let surface;
const sampleRoad='서울 종로구 세종대로 175';
// Project the two QA examples as filled drafts only while their values match.
// No provider selection, mail proof or submission permission is fabricated.
const exampleSites=new Map();
function exampleFields(s){
  return JSON.stringify([s.name,s.contactPhone,s.storePhone,s.email,surface.addressFields(s)]);
}
function isExampleSite(s){
  return environment.fixtureScope&&exampleSites.has(s.id)&&exampleSites.get(s.id)===exampleFields(s);
}
  const environment={document:scopedDocument,
    isMember:()=>context.actor?.authenticated===true,
    menuTrigger:()=>document.getElementById('research-order-trigger'),handlesEntryMotion:true,
    modeNoticeKey:'order_ia_r3_notice_'+partition,
    get draftSync(){return quoteSync;},
    connectEditor(value){if(fixtureScope)surface=value;},
    unverifiedDraft:fixtureScope?isExampleSite:null,
    onAddressOpen(site,status){
      if(!fixtureScope||site.road!==sampleRoad||status.state!=='UNVERIFIED')return;
      const query=scopedDocument.getElementById('address-query');
      query.focus({preventScroll:true});
      query.dispatchEvent(new window.Event('input',{bubbles:true}));
      scopedDocument.getElementById('address-selected-title').textContent='예시 주소';
    },
    async applyScenario({screen='q1',state='before',payload=null}={}){
    if(!environment.fixtureScope)throw Error('QUOTE_SCENARIO_SCOPE_REQUIRED');
    const {document,quoteMode,simpleMode,guardPendingEdits,blank,empty,blankSite,blankAllocation,regionSelection,
      addressFields,quoteDraftBridge,show,q4BodyExpanded,changeOpen,err,$,q3ReadInputs,q3PaintAddress,q3SyncSaveAction,
      addSite,editSite,q3PaintErrors,openRegularQ4,simpleVerdict,orderVerdict,errorAt}=surface;
    if(environment.disposed)return {ok:false,status:'DISPOSED'};
    if(screen==='quote-review'||screen==='review')screen=simpleMode?'q2':'q4';
    if(!['q1','q2','q3','q4'].includes(screen))throw Error('QUOTE_SCENARIO_SCREEN');
    if(document.querySelector('dialog[open]')||!guardPendingEdits('scenario'))return {ok:false,status:'SCENARIO_REMOUNT_REQUIRED'};
    const missingOrder=!simpleMode&&screen==='q4'&&['missing','missing-dialog'].includes(state);
    let candidate=payload;
    const useExamples=!payload&&!simpleMode&&screen==='q4';
    if(!candidate){
      candidate={...blank(),allocationRevision:0,open:screen};
      const noSpec=screen==='q1'&&['before','guest','error'].includes(state)||screen==='q2'&&state==='empty';
      if(!noSpec){
        const line={...empty(),housing:'1',size:'대란',pack:'30',qty:screen==='q2'&&state==='error'?'':'100',price:screen==='q2'&&state==='error'?'':'5000',qtyUnit:'tray'};
        // The mixed review example is one known SKU. A fresh UUID on each
        // mount breaks the aria-controls path for every saved position inside
        // its order panel. Real drafts and supplied payloads keep their IDs.
        if(useExamples&&state==='mixed')line.id='sku-review-mixed-large-30';
        candidate.lines=[line];candidate.current=line.id;
        if(screen==='q2'&&state==='mixed'&&!simpleMode){
          candidate.lines.push({...empty(),housing:'2',size:'특란',pack:'10',qty:'',price:'',qtyUnit:'pack'});
        }
        if(screen==='q2'&&state==='single'&&!simpleMode){
          const site={...blankSite(),name:'연구 매장 1',contactPhone:'010-1234-5678'};
          candidate.locations=[site];
          candidate.allocations=[{...blankAllocation(line.id,site.id),mode:'ONCE',modeExplicit:true,
            oneTimeDeliveryQty:line.qty,qty:line.qty,qtySource:'user'}];
        }
        if(screen==='q2'&&state==='unknown'&&!simpleMode)line.price='';
        if(simpleMode){
          if(screen==='q2'&&state==='single'){line.qty='1';candidate.simpleQuote.orderKind='ONCE';}
          if(screen!=='q3'){
            candidate.simpleQuote.sharedRegionSelection=regionSelection('1100000000','1111000000');
            candidate.simpleQuote.sharedRegion='서울특별시 종로구';
          }
          if(screen==='q2'&&state==='unknown'){candidate.simpleQuote.specUnknown=true;candidate.simpleQuote.unknownMonthly={qty:'100',unit:'tray',budget:''};}
          if(screen==='q4')candidate.simpleQuote.orderKind=state==='missing'?'':'FLEX';
        }else if(screen==='q4'||screen==='q3'&&!['no-sites','member-empty'].includes(state)){
          // These are editable model fixtures, never asserted address/DNS proof.
          const site={...blankSite(),name:state==='long-name'?'오더 연구 매장 서울 종로구 중앙시장 본점 별관 2층 식자재 입고 담당 사업장':'연구 매장 1',contactPhone:'010-1234-5678',email:'',basicInfoDraft:true};
          if(screen==='q3'&&state==='open')Object.assign(site,{road:sampleRoad,postal:'03172',addressState:'UNVERIFIED'});
          candidate.locations=[site];
          if(screen!=='q3')candidate.allocations=[{...blankAllocation(line.id,site.id),modeExplicit:!missingOrder,qty:missingOrder?'':'10',qtySource:'user'}];
          if(screen==='q4'&&['mixed','closed'].includes(state)){
            const second={...blankSite(),name:'연구 매장 2',contactPhone:'010-2345-6789'};candidate.locations.push(second);
            candidate.allocations.push({...blankAllocation(line.id,second.id),mode:'ONCE',modeExplicit:true,oneTimeDeliveryQty:'20',qty:'20',qtySource:'user'});
          }
          if(useExamples)candidate.locations.forEach((row,i)=>Object.assign(row,{
            road:i?'서울 중구 세종대로 110':sampleRoad,postal:i?'04524':'03172',
            region:i?'서울특별시 중구':'서울특별시 종로구',detail:'검토용 매장 '+(i+1)+'호',
            dropoff:'매장 입구',storePhone:'02-0000-000'+(i+1),email:'order-qa'+(i+1)+'@example.com',
            addressState:'UNVERIFIED',basicInfoDraft:true
          }));
        }
      }
    }
    // Only a preset scenario simulates choosing a method. Never fill in a saved buyer draft.
    if(simpleMode&&screen==='q4'&&candidate.simpleQuote?.orderKind&&candidate.simpleQuote.flexBasis===''){
      const {orderKind}=candidate.simpleQuote;
      candidate={...candidate,simpleQuote:{...candidate.simpleQuote,flexBasis:calculatorPeriods.defaults[orderKind]??''}};
    }
    const previousExamples=new Map(exampleSites);
    exampleSites.clear();
    if(useExamples)for(const row of candidate.locations)exampleSites.set(row.id,exampleFields(row));
    const restored=await quoteDraftBridge.restore(candidate,{isCurrent:()=>!environment.disposed});
    if(!restored.ok){exampleSites.clear();for(const [id,value]of previousExamples)exampleSites.set(id,value);}
    if(!restored.ok||environment.disposed)return restored;
    if(!show('form',false))return {ok:false,status:'SCENARIO_NAVIGATION_BLOCKED'};
    // Expand the saved row and expose only its real Q4 verdict. Do not
    // simulate submitting the entire quote or promote the Q3 address draft.
    environment.showMissingOrder=missingOrder;
    const {state:S,simpleUI}=surface;
    if(missingOrder&&S.lines[0])q4BodyExpanded.set(S.lines[0].id,true);
    changeOpen(screen);
    if(screen==='q2')err('err-q2','');
    if(screen==='q3'&&simpleMode&&state==='incomplete')simpleUI.revealRegions(false);
    if(screen==='q3'&&['new-site','new-site-save','duplicate-site'].includes(state)&&!$('add-site').hidden){
      $('add-site').click();
      if(state!=='new-site'){
        const profile=await environment.siteDirectory?.example(state==='duplicate-site');
        if(!profile||environment.disposed||!surface.siteEditing)return {ok:false,status:'DIRECTORY_EXAMPLE_UNAVAILABLE'};
        Object.assign(surface.siteEditing,addressFields(profile));
        $('site-name').value=profile.name;OrderPhone.set($('site-contact-phone'),profile.contactPhone);
        OrderEmailUI.instance($('site-email')).reset(profile.email);
        q3ReadInputs();q3PaintAddress();q3SyncSaveAction();
      }
    }
    if(screen==='q3'&&state==='address-search'){
      if(simpleMode)addSite();else editSite(S.locations[0]?.id);
      $('q3-address-slot').click();
    }
    if(screen==='q1'&&state==='edit')document.querySelector('[data-edit]')?.click();
    if(screen==='q3'&&['open','incomplete','long-name'].includes(state)&&!simpleMode){
      editSite(S.locations[0]?.id);
      if(state==='incomplete')q3PaintErrors(OrderSiteContract.issues(surface.siteEditing),{focus:false});
    }
    if(screen==='q4'&&['open','missing-dialog'].includes(state)&&!simpleMode&&S.allocations[0])openRegularQ4(S.allocations[0].id,document.querySelector('[data-edit-allocation]'));
    if(['q3','q4'].includes(screen)&&state==='closed')changeOpen('');
    if(!missingOrder&&(state==='error'||state==='missing')){
      const issue=(simpleMode?simpleVerdict():orderVerdict('full')).fieldErrors.find(value=>value.stage===screen);
      if(issue)errorAt(screen,issue.message);
      // Show a missing day in this review fixture without making preferred
      // dates mandatory for live quotes.
      if(screen==='q4'&&state==='missing'&&simpleMode)simpleUI.showDateError();
    }
    environment.notify({mode:quoteMode,page:surface.page,step:surface.state.open,scenario:{screen,state}});
    return {ok:true,status:'SCENARIO_READY',screen,state};
  },
window:scopedWindow,location,history,localStorage:local,sessionStorage:session,fetch:fetcher,
    siteDirectory:mountSiteDirectoryChoice(root,{mode,context,adapter:services.adapter,signal:controller.signal}),
    openBusinessDirectory:opener=>onNavigate({type:'application',screen:'store-settings',state:'list',opener}),
    requestDetailedLogin:()=>onNavigate({type:'mode',mode:'detailed'}),
    issuedQuotes:{
      read(id,{signal}){
        return fetcher((context.endpoints?.price||'/api/ia/r3-price')+'/quote?id='+encodeURIComponent(id)+'&history=graph',
          {method:'GET',credentials:'same-origin',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',headers:{Accept:'application/json'},signal});
      },
      navigate(action,id){
        const target=new URL('/ia',window.location.origin);
        if(context.mode==='lab'&&context.runId){
          target.searchParams.set('labRun',context.runId);
          target.searchParams.set('persona',context.persona);
          if(context.documentId)target.searchParams.set('qaDocument',context.documentId);
        }
        if(action==='same'){target.searchParams.set('view','pricing-r3');target.hash='quote';}
        else{
          target.searchParams.set('view','roles-r3');
          target.searchParams.set('menu',action==='verify'?'business':action==='delivery'?'delivery':'consult');
        }
        if(id)target.searchParams.set('quote',id);
        navigation(target);
      }
    },
    readQuotePreview:fixtureScope?null:options=>readQuotePreview(services.adapter,{...options,storage:local,crypto:window.crypto,mode}),
    externalHeader,fixtureScope,canFocus,showModal,addressService:services.addressService||services.regular?.addressService||services.address,
    storageOptions:{...services.storage,localStorage:local,sessionStorage:session,locks:services.storage?.locks||window.navigator.locks,crypto:services.storage?.crypto||window.crypto,now:services.now||Date.now,...services.repository?.storageOptions,partition,keyPrefix:'order_application_quote_v1_'},
    setTimeout(fn,ms,...args){let id;id=window.setTimeout(()=>{timers.delete(id);if(!disposed)fn(...args);},ms);timers.add(id);return id;},
    clearTimeout(id){timers.delete(id);window.clearTimeout(id);},
    requestAnimationFrame(fn){let id;id=window.requestAnimationFrame(time=>{frames.delete(id);if(!disposed)fn(time);});frames.add(id);return id;},
    cancelAnimationFrame(id){frames.delete(id);window.cancelAnimationFrame(id);},
    queueMicrotask:fn=>window.queueMicrotask(alive(fn)),ResizeObserver:observer(window.ResizeObserver),IntersectionObserver:observer(window.IntersectionObserver),MutationObserver:observer(window.MutationObserver),matchMedia:scopedWindow.matchMedia,
    notify:value=>{if(!disposed)onState(value);},
    dispose(){
      if(disposed)return;for(const listener of pagehide)listener(new window.Event('pagehide'));disposed=true;controller.abort();
      for(const id of timers)window.clearTimeout(id);for(const id of frames)window.cancelAnimationFrame(id);for(const item of observers)item.disconnect();
      timers.clear();frames.clear();observers.clear();for(const cleanup of cleanups.reverse())cleanup();listeners.length=0;
      for(const [key,{before,value}]of globals)if(window[key]===value){if(before)Object.defineProperty(window,key,before);else delete window[key];}
      globals.clear();pagehide.clear();cleanups.length=0;quoteSync=null;surface=null;exampleSites.clear();
    },
    get disposed(){return disposed;},
    inspect:()=>({disposed,timers:timers.size,frames:frames.size,observers:observers.size,listeners:listeners.length,globals:globals.size,modalHistory:modalState(historyState)}),
  };
  return environment;
}

const defaultModules=async()=>{
  const [entry,integrations,menu,controls]=await Promise.all([
    import('/ia/research-assets/web/main.mjs'),
    import('/ia/research-assets/research/quote-integrations.mjs'),
    import('/ia/research-assets/web/quantity-menu.mjs'),
    import('/ia/research-assets/web/quote-controls.mjs'),
  ]);
  return {...entry,...integrations,bindQuantityMenu:menu.bindQuantityMenu,mountQuoteModePresentation:controls.mountQuoteModePresentation};
};

export async function mountResearchQuote(root,options={}){
  const mode=options.mode||'simple',pending=pendingRoots.get(root);
  if(pending){if(pending.mode!==mode||pending.fixtureScope!==!!options.fixtureScope)throw Error('QUOTE_SCOPE_MOUNT_IN_PROGRESS');const mounted=await pending.promise;mounted.navigate({step:options.step||'q1'});return mounted;}
  const promise=mountWorkspace(root,options);pendingRoots.set(root,{mode,fixtureScope:!!options.fixtureScope,promise});
  try{return await promise;}finally{if(pendingRoots.get(root)?.promise===promise)pendingRoots.delete(root);}
}

async function mountWorkspace(root,{mode='simple',step='q1',services={},onNavigate=()=>{},onState=()=>{},signal,namespace='application',partition,template,loadModules=defaultModules,styles=true,fixtureScope=false}={}){
  if(!root?.ownerDocument||!validMode(mode))throw TypeError('RESEARCH_QUOTE_ROOT');
  const previous=ownedRoots.get(root);if(previous){if(previous.mode!==mode)throw Error('QUOTE_MODE_REQUIRES_DISPOSE');if(previous.fixtureScope!==fixtureScope)throw Error('QUOTE_SCOPE_REQUIRES_DISPOSE');previous.navigate({step});return previous;}
  if(fixtureScope)namespace+=':fixtures';
  const doc=root.ownerDocument,win=doc.defaultView;
  if(signal?.aborted)throw new win.DOMException('Aborted','AbortError');
  const fetcher=createResearchQuoteTransport(win,services);
  const markup=typeof template==='string'?template:await fetcher(ASSET_BASE+'research/quote-document.html',{credentials:'same-origin',cache:'no-store',signal}).then(r=>{if(!r.ok)throw Error('QUOTE_TEMPLATE_UNAVAILABLE');return r.text();});
  if(signal?.aborted)throw new win.DOMException('Aborted','AbortError');
  const layout=doc.createElement('template');layout.innerHTML=markup;
  if(layout.content.querySelector('script,iframe,header.header'))throw Error('QUOTE_TEMPLATE_OWNS_APPLICATION_SHELL');
  const footer=layout.content.querySelector('template[data-quote-company]');footer?.remove();
  const content=doc.createElement('div');content.dataset.researchQuote=mode;content.dataset.quoteScope='';content.append(layout.content.cloneNode(true));
  const links=[],stylesReady=[];
  if(styles)for(const name of ['styles.css','date-field.css','spinning-counter.css','quote-form.css','quote-controls.css']){
    const link=doc.createElement('link');link.rel='stylesheet';link.href=ASSET_BASE+'web/'+name;link.dataset.researchQuoteStyle=name;
    stylesReady.push(new Promise((resolve,reject)=>{
      link.onload=resolve;link.onerror=()=>reject(Error('QUOTE_STYLE_UNAVAILABLE: '+name));
    }));
    links.push(link);doc.head.append(link);
  }
  let environment,app,releaseGlobals,releaseCompany,releaseModePresentation,controller,regular,repository,ownsRepository=false;
  try{
    // The editor measures the form on mount. Never attach an unstyled form.
    const [modules]=await Promise.all([loadModules(),...stylesReady]);
    if(signal?.aborted)throw new win.DOMException('Aborted','AbortError');
    root.replaceChildren(content);
    repository=!fixtureScope&&services.repository;
    if(!repository){repository=await createResearchQuoteRepository({window:win,namespace,partition,storage:services.storage,now:services.now});ownsRepository=true;}
    if(repository.namespace!==namespace||partition&&repository.partition!==partition)throw Error('QUOTE_REPOSITORY_SCOPE_MISMATCH');
    if(signal?.aborted)throw new win.DOMException('Aborted','AbortError');
    regular=services.installRegularGlobals?services:services.regular;
    if(!regular?.hasRegularGlobals?.(win))releaseGlobals=regular?.installRegularGlobals?.(win);
    environment=createResearchQuoteEnvironment(content,{mode,services:{...services,repository},onNavigate,onState,namespace,fixtureScope,partition:repository.partition});
    await modules.mountOrderEditor({environment,quoteMode:mode,issuedQuotes:environment.issuedQuotes,
      onModeRequest:toSimple=>onNavigate({type:'mode',mode:toSimple?'simple':'detailed',page:'form'}),quoteProvider:services.quoteProvider||null,onAuthRequest:services.onAuthRequest||null},editor=>{app=editor;});
    if(signal?.aborted)throw new win.DOMException('Aborted','AbortError');
    releaseCompany=mountQuoteCompany(root,content,footer,services.companyApi);
    releaseModePresentation=modules.mountQuoteModePresentation(content,environment);
    // Mount only after the picker opens, so the shared listbox belongs to the native modal.
    const businessPicker=modules.mountSavedBusinessPicker?.(app,environment,
      select=>mountToolbarSelect(select,modules.bindQuantityMenu,'saved-business-filter'));
    // Reload expands omitted quantity units. Compare the same default on
    // both sides of the research mirror without altering stored records.
    const bridge=app.quoteDraftBridge;
    const sync=fixtureScope?null:modules.mountQuoteDraftSync?.({quoteDraftBridge:{...bridge,project(value){
      const draft=bridge.project(value);
      return {...draft,lines:draft.lines.map(line=>line.qtyUnit==null&&['10','20','30'].includes(line.pack)
        ?{...line,qtyUnit:line.pack==='30'?'tray':'pack'}:line)};
    }}},environment);
    // Compare the saved local and mirror checkpoints before the requested
    // accordion changes "open". A copied member draft may resume Q2 while
    // the mode switch enters Q1. Opening Q1 is not a second writer.
    if(sync){
      await sync.start();
      if(signal?.aborted)throw new win.DOMException('Aborted','AbortError');
    }
    let disposed=false;
    const notify=()=>{if(!disposed)onState({...app.editor.inspect(),snapshot:app.editor.snapshot()});};
    const navigate=options=>{const result=app.editor.navigate(options);notify();return result;};
    const abort=()=>controller.dispose();
    controller={mode,fixtureScope,app,sync,repository,ready:Promise.resolve(app),navigate,
      snapshot:()=>app.editor.snapshot(),inspect:()=>({...app.editor.inspect(),lifecycle:environment.inspect()}),
      canLeave:()=>app.editor.canLeave(),prepareNavigation:()=>app.editor.prepareNavigation(),save:()=>app.editor.save(),
      async restoreDraft(record){if(record?.mode!==mode)return {ok:false,status:'MODE_MISMATCH'};const result=await repository.restore(mode,app.quoteDraftBridge,{expectedRevision:record.revision,expectedToken:record.versionToken,signal,isCurrent:()=>!disposed});notify();return result;},
      async applyScenario(value){
        const result=await environment.applyScenario(value);
        if(fixtureScope&&result.ok&&value.screen==='q3'&&businessPicker&&
            ['open','long-name','member-saved','member-empty','saved-picker','no-sites'].includes(value.state)){
          await businessPicker.refreshAvailability();
          if(disposed)return {ok:false,status:'DISPOSED'};
          if(value.state==='saved-picker'){
            if(businessPicker.trigger.hidden)return {ok:false,status:'SAVED_SITE_REQUIRED'};
            await businessPicker.trigger.onclick();
            if(!businessPicker.dialog.open)return {ok:false,status:'SAVED_PICKER_UNAVAILABLE'};
          }
        }
        notify();return result;
      },
      back(){if(!environment.inspect().modalHistory)return false;environment.history.back();return true;},
      async flush(){const saved=await app.editor.flushDraft();return saved.ok&&sync?sync.flush():saved;},
      dispose(){if(disposed)return;disposed=true;signal?.removeEventListener('abort',abort);content.removeEventListener('order-quote-committed',notify);content.removeEventListener('change',notify);releaseCompany?.();releaseModePresentation?.();app.editor.dispose();regular?.releaseWithin?.(content);releaseGlobals?.();if(ownsRepository)repository.dispose();for(const link of links)link.remove();content.remove();ownedRoots.delete(root);},
    };
    ownedRoots.set(root,controller);content.addEventListener('order-quote-committed',notify);content.addEventListener('change',notify);signal?.addEventListener('abort',abort,{once:true});
    navigate({step,page:'form'});return controller;
  }catch(error){releaseCompany?.();releaseModePresentation?.();app?.editor?.dispose();environment?.dispose();regular?.releaseWithin?.(content);releaseGlobals?.();if(ownsRepository)repository?.dispose();for(const link of links)link.remove();content.remove();throw error;}
}

export {researchQuoteCss} from './quote-style.mjs';
