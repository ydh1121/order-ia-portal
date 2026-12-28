import {resolveSiteRegion} from '../order-engine/browser/business-directory.mjs';
import {ianaTransportExpression} from './regular-iana-reference.mjs';
import {quoteInput} from '#order/research-inputs';
import {quoteInputSource} from '../quote-input-flow.mjs';
import {researchCustomerUI} from './assets.gen.mjs';
import {quoteDraftContext} from '../r3-product-extensions.mjs';
import {calculatorPeriods} from '../product-ui/calculator-period.mjs';
import {mountIssuedPass} from './issued-pass.mjs';
import {browserFunction} from '../browser-source.mjs';
import {mountQuoteLock,quoteLockMarkup,quoteLockCss} from './quote-preview.mjs';
import {savedBusinessPickerSource} from '../r3-saved-business-client.mjs';
import {createQuoteDraftSync,mountQuoteDraftSync} from '../r3-quote-draft-client.mjs';
import {mountResearchClosedQuoteRows} from './quote-row-swipe.mjs';

// Only the research asset endpoint applies these adapters. The sealed source,
// current regular endpoint, business calculations and validation remain intact.
export const researchQuoteSourceVersion='product-entry-v1';
export const researchQuoteOrigin=researchCustomerUI.commit;
const once=(source,marker,replacement)=>{
  if(source.split(marker).length!==2)throw Error('RESEARCH_QUOTE_SOURCE_MISMATCH: '+marker.slice(0,100));
  return source.replace(marker,replacement);
};

export {resolveSiteRegion};

// A fresh form has one empty slot. Further additions retain existing selections
// and convert a scalar count to individual rows only within the existing limit.
export function appendSimpleSite(value,site,selection,makeId){
  const count=Number(value.siteCount);
  const empty=count===1&&!value.sites.length&&!value.sharedRegion&&!value.sharedRegionSelection;
  if(!empty&&count>=500)return null;
  const sites=[];
  for(let i=0;!empty&&i<count;i++){
    const row=value.sites[i];
    sites.push(value.regionsDiffer&&row?row:{id:row?.id||makeId(),region:value.sharedRegion,regionSelection:value.sharedRegionSelection});
  }
  const region=selection?[selection.rootLabel,selection.leafLabel].filter(Boolean).join(' '):'';
  sites.push({id:site.id,region,regionSelection:selection});
  return {...value,siteCount:String(sites.length),siteCountConfirmed:true,legacySiteCount:null,regionsDiffer:sites.length>1,
    sharedRegion:sites[0].region,sharedRegionSelection:sites[0].regionSelection,sites};
}

// Only the original, authorized quote supplies historical chart values.
const expiredResultDetailsSource=String.raw`
  function showResearchDialog(own){
    own.addEventListener('click',event=>{
      if(event.target!==own)return;
      const rect=own.getBoundingClientRect();
      if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)own.close();
    });
    if(doc.hasFocus()||doc.defaultView.navigator.userActivation?.isActive===true)own.showModal();
    else{
      const inert=own.getAttribute('inert');own.setAttribute('inert','');
      try{own.showModal();}
      finally{if(inert===null)own.removeAttribute('inert');else own.setAttribute('inert',inert);}
    }
  }
  function showExpiredDetails(){
    if(model?.state!=='expired'||dialog?.open)return;
    dialog=node('dialog','dialog',stage);
    dialog.setAttribute('aria-label','견적 상세보기');
    dialog.dataset.kind='previous';
    const ticket=node('article','previous-pass',dialog);
    const own=dialog,amounts=[];
    // Reuse only what the authorized history graph has already disclosed.
    for(const {button,name,priceValue} of Object.values(series)){
      if(!button.hidden&&priceValue.textContent)amounts.push({label:name.textContent,value:priceValue.textContent});
    }
    (${browserFunction(mountIssuedPass)})(doc,ticket,{amounts,validity:note.textContent,
      onClose:()=>own.close(),onConsult:()=>{own.close();options.onAction?.('consult');},
      onSame:()=>{own.close();options.onAction?.('same');}});
    own.addEventListener('close',()=>{ticket.textContent='';own.remove();if(dialog===own)dialog=null;},{once:true});
    showResearchDialog(own);
  }
  function clearExpiredDetails(){
    if(dialog?.dataset.kind!=='previous')return;
    dialog.querySelector('.oq-previous-pass').textContent='';
    dialog.close();
  }
`;

const environmentBindings=`
const document=researchEnvironment?.document??globalThis.document;
const window=researchEnvironment?.window??globalThis.window;
const history=researchEnvironment?.history??globalThis.history;
const location=researchEnvironment?.location??globalThis.location;
const localStorage=researchEnvironment?.localStorage??globalThis.localStorage;
const sessionStorage=researchEnvironment?.sessionStorage??globalThis.sessionStorage;
const fetch=researchEnvironment?.fetch??globalThis.fetch.bind(globalThis);
const setTimeout=researchEnvironment?.setTimeout??globalThis.setTimeout.bind(globalThis);
const clearTimeout=researchEnvironment?.clearTimeout??globalThis.clearTimeout.bind(globalThis);
const requestAnimationFrame=researchEnvironment?.requestAnimationFrame??globalThis.requestAnimationFrame.bind(globalThis);
const cancelAnimationFrame=researchEnvironment?.cancelAnimationFrame??globalThis.cancelAnimationFrame.bind(globalThis);
const queueMicrotask=researchEnvironment?.queueMicrotask??globalThis.queueMicrotask.bind(globalThis);
const ResizeObserver=researchEnvironment?.ResizeObserver??globalThis.ResizeObserver;
const IntersectionObserver=researchEnvironment?.IntersectionObserver??globalThis.IntersectionObserver;
const MutationObserver=researchEnvironment?.MutationObserver??globalThis.MutationObserver;
const matchMedia=researchEnvironment?.matchMedia??globalThis.matchMedia.bind(globalThis);
`;

const appBridge=`
let researchDisposed=false;
const sampleRoad='서울 종로구 세종대로 175';
// Project the two QA examples as filled drafts only while their values match.
// No provider selection, mail proof or submission permission is fabricated.
const exampleSites=new Map();
function exampleFields(s){
  return JSON.stringify([s.name,s.contactPhone,s.storePhone,s.email,addressFields(s)]);
}
function isExampleSite(s){
  return researchEnvironment?.fixtureScope&&exampleSites.has(s.id)&&exampleSites.get(s.id)===exampleFields(s);
}
const researchModalShell=window.OrderModalShell;
function prepareResearchNavigation(){
  return !researchDisposed&&!storagePending&&!document.querySelector('dialog[open]');
}
// A user checkpoint must pass the same checks as a new comparison. Draft
// synchronization and mode changes still retain partial, recoverable input.
function allowResearchCheckpoint(){
  if(!simpleMode||complete())return true;
  if(guardPendingEdits('save-checkpoint'))requestValidationFeedback('save-checkpoint');
  return false;
}
async function flushResearchDraft(){
  if(researchDisposed||!storageReady||!guardPendingEdits('research-save'))return {ok:false,status:'EDIT_PENDING'};
  return save(bodyCheckpoint(),{errorId:'form-error',canCommit:()=>!researchDisposed});
}
const researchBridge=Object.freeze({
  snapshot:()=>projectStoredPayload(bodyCheckpoint()),
  inspect:()=>researchDisposed?{mode:quoteMode,disposed:true}:({mode:quoteMode,page:current,step:S.open,ready:storageReady,pending:storagePending,
    storageStatus:storageFailure?.status??'READY',validation:orderValidationProjection()}),
  canLeave:()=>!researchDisposed&&guardPendingEdits('research-route'),
  prepareNavigation:prepareResearchNavigation,
  async save(){
    if(researchDisposed||!storageReady)return {ok:false,status:'EDIT_PENDING'};
    if(!allowResearchCheckpoint())return {ok:false,status:'INCOMPLETE_QUOTE'};
    return flushResearchDraft();
  },
  flushDraft:flushResearchDraft,
  async applyScenario({screen='q1',state='before',payload=null}={}){
    if(!researchEnvironment?.fixtureScope)throw Error('QUOTE_SCENARIO_SCOPE_REQUIRED');
    if(researchDisposed)return {ok:false,status:'DISPOSED'};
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
          if(screen==='q4'){candidate.simpleQuote.orderKind=state==='missing'?'':'FLEX';candidate.simpleQuote.flexBasis=state==='missing'?'':'DAILY';}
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
    const previousExamples=new Map(exampleSites);
    exampleSites.clear();
    if(useExamples)for(const row of candidate.locations)exampleSites.set(row.id,exampleFields(row));
    const restored=await quoteDraftBridge.restore(candidate,{isCurrent:()=>!researchDisposed});
    if(!restored.ok){exampleSites.clear();for(const [id,value]of previousExamples)exampleSites.set(id,value);}
    if(!restored.ok||researchDisposed)return restored;
    if(!show('form',false))return {ok:false,status:'SCENARIO_NAVIGATION_BLOCKED'};
    // Expand the saved row and expose only its real Q4 verdict. Do not
    // simulate submitting the entire quote or promote the Q3 address draft.
    researchQ4Missing=missingOrder;
    if(missingOrder&&S.lines[0])q4BodyExpanded.set(S.lines[0].id,true);
    changeOpen(screen);
    if(screen==='q2')err('err-q2','');
    if(screen==='q3'&&simpleMode&&state==='incomplete')simpleUI.revealRegions(false);
    if(screen==='q3'&&['new-site','new-site-save','duplicate-site'].includes(state)&&!$('add-site').hidden){
      $('add-site').click();
      if(state!=='new-site'){
        const profile=await researchEnvironment.siteDirectory?.example(state==='duplicate-site');
        if(!profile||researchDisposed||!siteEditing)return {ok:false,status:'DIRECTORY_EXAMPLE_UNAVAILABLE'};
        Object.assign(siteEditing,addressFields(profile));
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
      if(state==='incomplete')q3PaintErrors(OrderSiteContract.issues(siteEditing),{focus:false});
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
    researchEnvironment.notify({mode:quoteMode,page:current,step:S.open,scenario:{screen,state}});
    return {ok:true,status:'SCENARIO_READY',screen,state};
  },
  navigate({step=null,page='form'}={}){
    if(researchDisposed||!['home','form','result'].includes(page))return false;
    if(!prepareResearchNavigation())return false;
    if(step==='review')step=simpleMode?'q2':'q4';
    if(!show(page,false))return false;
    if(page==='form'&&['q1','q2','q3','q4'].includes(step)){
      if(!changeOpen(step))return false;navigateRegularStage(step);
    }
    researchEnvironment?.notify?.({mode:quoteMode,page:current,step:S.open});return true;
  },
  dispose(){
    if(researchDisposed)return;researchDisposed=true;
    releaseResearchClosedQuoteRows();
    pageSeq++;regularStageEpoch++;storageEpoch++;siteEditGeneration++;q3SaveRevision++;skuSaveRevision++;
    routeAnimation?.cancel();routeAnimation=null;
    issuedRequest?.abort();emailGateAttempt?.controller.abort();quoteService.detach();
    addressEditor.invalidate();simpleUI?.destroy?.();q2Numeric.destroy();q2UnitMenu.close();
    for(const counter of q2CostCounters.values())counter.destroy();q2CostCounters.clear();
    q4ReviewUI?.destroy?.();resultScreen.clear();resultStyle.remove();
    researchModalShell.destroy();
    researchEnvironment?.dispose?.();
  }
});
`;

/** The regular and review routes render the same expiry note from disclosed dates. */
export function researchQuoteResultSource(source){
  // All result states share the same two footer slots. Keep the label in
  // the native button and leave press feedback to the common .oq-actions rule.
  source=once(source,"      const action=bindAction(b,i?'var(--blue)':'#f1f3f6');\n      if(action)action.setLabel(choice[1]);else text(b,choice[1]);",
    "      text(b,choice[1]);");
  const expiryGraph="function asExpired(m){return {state:'expired',issued:m.issued,end:m.end,historyGraph:{state:m.state,current:m.current,proposed:m.proposed}};}";
  source=once(source,"  function tick() {",expiryGraph+"\n  function tick() {");
  source=once(source,"show({state:'expired',issued:model.issued,end:model.end});","show(asExpired(model));");
  source=once(source,"m={state:'expired',end:m.end,issued:m.issued}","m=asExpired(m)");
  source=once(source,"    const currentMoney=Number(m.current), proposedMoney=Number(m.proposed);",`    const graph=active?m:m.state==='expired'&&available.includes(m.historyGraph?.state)?m.historyGraph:null;
    const currentMoney=Number(graph?.current), proposedMoney=Number(graph?.proposed);`);
  source=once(source,"const rawValue=active ? m[kind] : undefined;","const rawValue=graph?.[kind];");
  source=once(source,"s.button.hidden=!active || !formatted;",`s.button.hidden=!formatted;s.button.disabled=!active;
      if(!active && formatted)s.button.setAttribute('tabindex','-1');else s.button.removeAttribute('tabindex');`);
  source=once(source,"?'현재 납품가':saving?'최저가':m.state==='offer'","?'현재 납품가':graph?.state==='saving'?'최저가':graph?.state==='offer'");
  source=once(source,"kind===(m.state==='current-lower'?'current':'proposed')","kind===(graph?.state==='current-lower'?'current':'proposed')");
  source=once(source,"const high=m.state==='offer'||m.state==='equal'||(kind==='current'?saving:m.state==='current-lower');",
    "const high=graph?.state==='offer'||graph?.state==='equal'||(kind==='current'?graph?.state==='saving':graph?.state==='current-lower');");
  source=once(source,"(selection===kind?' 요약 보기':' 상세 보기')","(!active?'':selection===kind?' 요약 보기':' 상세 보기')");
  source=once(source,"거래 변경 혜택을 확인해보세요","거래 변경 혜택을 확인해 보세요");
  source=once(source,"amount(value) + '원'","amount(value) + ' 원'");
  source=once(source,"unit = node('span','unit',heading)","unitSpace = node('span','unit-space',heading), unit = node('span','unit',heading)");
  source=once(source,"text(unit,numeric?'원':'')","text(unitSpace,numeric?' ':''); text(unit,numeric?'원':'')");
  source=once(source,"[number,lead,ending,sub,...dates","[number,unitSpace,unit,lead,ending,sub,...dates");
  // A buyer's own price has a delivery quantity, not an offer deadline.
  // Reuse the cleared bottom slot without exposing a second live timer.
  source=once(source,"expiry = node('span','clock',details);",
    "expiry = node('span',kind==='current'?'volume':'clock',details);\n    if(kind==='proposed'){expiry.setAttribute('role','timer');expiry.setAttribute('aria-live','off');}");
  source=once(source,"text(s.expiry,'');",
    "text(s.expiry,kind==='current'&&active&&formatted&&m.quantityLabel?'1회 납품 '+m.quantityLabel:'');");
  source=once(source,"text(s.priceUnit,formatted?'원':''); text(s.detailUnit,formatted?'원':'');","text(s.priceUnit,formatted?' 원':''); text(s.detailUnit,formatted?' 원':'');");
  // Keep the graph and the exact money reel on one decelerating timeline.
  source=once(source,"const fractionDone=Math.min(1000000,Math.max(0,Math.round((t-start)*1000000/460)));",
    `const elapsed=Math.min(1,Math.max(0,(t-start)/1200));
      const fractionDone=Math.round((1-(1-elapsed)**2)*1000000);`);
  source=once(source,"  text(guide,'그래프를 눌러 상세 가격을 확인하세요');",`  text(guide,'눌러서 상세 가격 보기');
  guide.setAttribute('aria-label','그래프를 눌러 상세 가격을 확인하세요');`);
  source=once(source,"    const freshGraph=",`    guide.style.setProperty('--offer-level',series.proposed.button.style.getPropertyValue('--level'));
    const freshGraph=`);
  // Count the first presentation, including visitors who leave without
  // touching the guide. A repeat render must not dismiss a visible guide.
  source=once(source,"    guide.hidden=!(active && !detail && !guideSeen && (options.guide===true || m.guide===true));",
    `    const keepGuide=same && !guide.hidden;
    guide.hidden=!(active && !detail && !guideSeen && (keepGuide || options.guide===true || m.guide===true));
    if(!guide.hidden&&!keepGuide)options.onGuideSeen?.();`);
  source=once(source,'guideSeen = true; guide.hidden = true; options.onGuideSeen?.();','guideSeen = true; guide.hidden = true;');
  // A route echo can render exactly the same selection during the exit phase.
  // Reuse the in-flight transition, but cancel it on reversal or disposal.
  source=once(source,"  const meta = node('div','meta',stage);",`  const swaps=new Map();
  function cancelSwap(line){
    const pending=swaps.get(line);
    if(!pending)return;
    swaps.delete(line);
    pending.animation.cancel();
  }
  function swapLine(line,next,animate,echo){
    if(echo&&swaps.get(line)?.value===next)return;
    cancelSwap(line);
    if(!animate||!line.animate||!line.textContent||!next||line.textContent===next){
      text(line,next);return;
    }
    const rest={opacity:1,transform:'translateY(0)',filter:'blur(0px)'};
    const off=y=>({opacity:0,transform:'translateY('+y+'px)',filter:'blur(2px)'});
    const timing={duration:150,easing:'ease-in-out'};
    const pending={value:next,animation:line.animate([rest,off(-4)],{...timing,fill:'forwards'})};
    swaps.set(line,pending);
    pending.animation.onfinish=()=>{
      if(swaps.get(line)!==pending)return;
      pending.animation.cancel();
      text(line,next);
      pending.animation=line.animate([off(4),rest],timing);
      pending.animation.onfinish=()=>{if(swaps.get(line)===pending)swaps.delete(line);};
    };
  }
  const meta = node('div','meta',stage);`);
  source=once(source,"    detailRequest++; stop(); for(const action","    clearExpiredDetails();detailRequest++; stop(); for(const action");
  source=once(source,"    model=m;","    clearExpiredDetails();model=m;");
  source=once(source,"    host.replaceChildren(); delete host.dataset.state;","    cancelSwap(lead);cancelSwap(ending);host.replaceChildren(); delete host.dataset.state;");
  source=once(source,"    const currentSelected=selection==='current';",`    const currentSelected=selection==='current';
    const setHeading=(line,next)=>swapLine(line,next,switched&&!reduced,same&&selection===lastSelected&&!reduced);`);
  source=once(source,"    text(lead,numeric ?", "    setHeading(lead,numeric ?");
  source=once(source,"    text(ending,numeric?", "    setHeading(ending,numeric?");
  source=once(source,"    if (switched && !reduced && heading.animate) heading.animate([{opacity:0,transform:'translateY(.3em)'},{opacity:1,transform:'translateY(0)'}],{duration:210,easing:'ease-out'});","");
  source=once(source,"  function tick() {",`  stage.addEventListener('click',event=>{
    if(selection && !event.target.closest('button, a, input, select, textarea, dialog, [role="button"]'))select(null);
  });
  function tick() {`);
  source=once(source,"    dialog.setAttribute('aria-label','동일한 조건으로 다시 비교하겠어요?');","    dialog.dataset.kind='recompare';dialog.setAttribute('aria-label','동일한 조건으로 다시 비교하겠어요?');");
  source=source.replaceAll('동일한 조건으로 다시 비교하겠어요?','어떤 조건으로 다시 비교할까요?').replaceAll('절감율 약 ','절감률 약 ');
  if(source.includes("if(state==='expired'||state==='recompare')return {now:end,model:{state:'expired',end,issued}};")){
    source=once(source,"      guide:false,","      get guide(){return currentState==='saving';},");
    source=once(source,"if(state==='expired'||state==='recompare')return {now:end,model:{state:'expired',end,issued}};","");
    source=once(source,"  return {now,model,selected:state==='current-detail'",`  if(state==='expired'||state==='recompare')return {now:end,model:{state:'expired',end,issued,historyGraph:{state:model.state,proposed:model.proposed,current:model.current}}};
  return {now,model,selected:state==='current-detail'`);
  }
  const denied="      if (generation === detailRequest) show({state:[401,403].includes(err?.status) || err?.message==='ACCESS_REQUIRED' ? 'unverified' : 'unavailable'});";
  source=once(source,denied,"      if(generation===detailRequest && options.onLock && ([401,403].includes(err?.status)||err?.message==='ACCESS_REQUIRED'))options.onLock(err?.status);else "+denied.trim());
  const expiry="m.state==='expired'&&dated(m.end)?'견적 만료일 '+dated(m.end):''";
  source=once(source,expiry,`m.state==='expired'&&dated(m.end)?(
    Number.isFinite(m.issued)&&m.issued>=-8640000000000000&&m.issued<m.end
      ? '견적 유효기간\\n'+dated(m.issued)+' ~ '+dated(m.end)
      : '견적 만료일 '+dated(m.end)):''`);
  // A graph click first updates the retained renderer, then the application
  // echoes the selected route. That identical echo must not remove the CSS
  // transition halfway through the graph-to-detail morph.
  source=once(source,"stage.toggleAttribute('data-morph',Boolean(prior && same && selection!==lastSelected));",
    "if(prior && same && selection!==lastSelected)stage.setAttribute('data-morph','');else if(!prior || !same)stage.removeAttribute('data-morph');");
  source=once(source,"  const note = node('p','note',notice), basis = node('p','basis',notice);",`  const note = node('p','note',notice), basis = node('p','basis',notice);
  const expiredDetails=node('button','expired-details',stage);expiredDetails.type='button';expiredDetails.hidden=true;
  text(expiredDetails,'견적 상세보기');expiredDetails.onclick=showExpiredDetails;`);
  source=once(source,"    stage.dataset.state=host.dataset.state=m.state;","    stage.dataset.state=host.dataset.state=m.state;\n    expiredDetails.hidden=m.state!=='expired';\n    plot.setAttribute('aria-label',m.state==='expired'?'만료된 견적의 발급 당시 납품가 비교':'1회 납품가 비교');");
  source=once(source,"[['new','새로운 견적'],['same','동일한 조건'],['close','닫기']]","[['new','새로운 견적'],['same','동일한 조건']]");
  source=once(source,"  function chooseConditions() {",expiredResultDetailsSource+"\n  function chooseConditions() {");
  // Preserve the native modal top layer while an inactive review frame skips
  // only showModal's synchronous focus step; restore interaction before paint.
  source=once(source,'    own.showModal();','    showResearchDialog(own);');
  // This branch exists only in the review fixture wrapper. The regular quote
  // controller keeps its verified recompare/persistence implementation.
  if(source.includes("same:['quote-review','normal']")){
    source=once(source,"same:['quote-review','normal'],back:['quote-review','normal']","same:['quote-wait','entry'],back:['q2','filled']");

  }
  return source;
}

/** Applies explicit integration seams to the *served*, extended regular asset. */
/** Adapt only the current verified entry on the retained application's route. */
export function getResearchQuoteSource(path,source){
  if(path==='web/date-field.mjs'){
    // Native top-layer dialogs keep their DOM parent. Keep the calendar with
    // its quote instance so it inherits the same grid, tokens and focus styles.
    source=once(source,'function calendarFor(doc){','function calendarFor(host){const doc=host.ownerDocument||host;');
    source=once(source,'if(calendars.has(doc))return calendars.get(doc);','if(calendars.has(host))return calendars.get(host);');
    source=once(source,'doc.body.append(dialog);','(host.body||host).append(dialog);');
    source=once(source,'calendars.set(doc,api);','calendars.set(host,api);');
    const owner="root.closest('[data-research-quote]')||root.ownerDocument";
    source=once(source,'calendarFor(root.ownerDocument)','calendarFor('+owner+')');
    return source.replaceAll('calendars.get(root.ownerDocument)','calendars.get('+owner+')');
  }
  if(typeof source!=='string')throw TypeError('RESEARCH_QUOTE_SOURCE_REQUIRED');
  if(path==='web/quote-result-screen.mjs')return researchQuoteResultSource(source);
  if(path==='web/app.mjs'){
    // Lifecycle and private persistence. All form markup, stage actions and
    // error ownership still come from the same product entry.
    source=once(source,'onModeRequest=null}={}){','onModeRequest=null,researchEnvironment}={}){'+environmentBindings);
    source=once(source,"const member=()=>document.querySelector('header.header .brand')?.__orderAccountMenu?.inspect().authenticated===true;",
      "const member=()=>window.ORDER_APP_CONTEXT?.actor?.authenticated!==false;");
    source=once(source,"createBrowserStorage(simpleMode?","createBrowserStorage({...researchEnvironment.storageOptions,...(simpleMode?");
    source=once(source,"migrateLegacy:false}:{}),storageHydration=","migrateLegacy:false}:{})}),storageHydration=");
    source=once(source,'mountQuoteModePresentation(document.body,window);','');
    source=once(source,'bindQuoteModeSwitch({',`bindQuoteModeSwitch({
 menuTrigger:()=>document.body.ownerDocument.getElementById('research-order-trigger'),`);
    source=once(source,"onAuthRequest?.({opener,afterLogin:()=>$('quote-mode-switch').click()});",'researchEnvironment.requestDetailedLogin();');
    source=once(source,'detailedStore:()=>createBrowserStorage(),',`detailedStore:()=>{
  const local=createBrowserStorage(researchEnvironment.storageOptions);
  return window.ORDER_QUOTE_DRAFT_SYNC?.destinationStore(local)??local;
 },`);
    source=once(source,'saveCurrent:async canCommit=>{',`saveCurrent:async canCommit=>{
  async function checkpoint(){`);
    source=once(source,' },\n navigate:toSimple=>{',`  }
  const result=await checkpoint();
  if(!result.ok||!canCommit()||!window.ORDER_QUOTE_DRAFT_SYNC)return result;
  return window.ORDER_QUOTE_DRAFT_SYNC.flush({isCurrent:canCommit});
 },
 navigate:toSimple=>{`);
    source=source.replaceAll("'order_quote_mode_notice_v1'","'order_ia_r3_notice_'+document.documentElement.dataset.r3QuotePartition");
    source=once(source,'다른 탭에서 입력이 변경되었습니다. 새로고침 후 다시 확인해 주세요.','저장된 내용이 달라졌어요. 입력한 내용을 확인해 주세요.');
    // Keep the application's glyph animation. The old quote editor also
    // translated the input itself on every key, including masked fields.
    source=once(source,'function animateEntry(input,deleting){',`function animateEntry(input,deleting){
 if(input?.closest?.('[data-research-quote]'))return;`);
    // A missing/foreign ID is deliberately indistinguishable (403). Only a
    // successful, complete, authorized response can report zero offers.
    source=once(source," return projectIssuedQuoteResult(data);",` const view=projectIssuedQuoteResult(data);
 if(view.state==='unavailable'&&data.status==='ISSUED'&&Date.parse(data.issuedAt)<Date.parse(data.expiresAt)
    &&data.response?.status==='OK'&&data.response.completion==='COMPLETE'&&Array.isArray(data.response.quotes)&&!data.response.quotes.length)return {state:'no-offer'};
 return view.state==='expired'&&data.historyGraph?{...view,historyGraph:data.historyGraph}:view;`);
    // Leave the issued URL before editing. Never overwrite an unrelated draft
    // merely because the customer chose New from the comparison dialog.
    source=once(source,"   if(issuedId()){const url=new URL(location.href);url.searchParams.delete('quote');history.replaceState(history.state,'',url);}",`   const leaving=issuedId();
   if(leaving&&!researchEnvironment){const url=new URL(location.href);url.searchParams.delete('quote');history.replaceState(history.state,'',url);}`);
    source=once(source,"   if(action==='new')moveToInputStage('q1');",`   if(action==='new'){
     moveToInputStage('q1');
     const hasInput=S.lines.length||S.locations.length||S.allocations.length||editing.housing||editing.size||editing.pack
       ||(simpleMode&&JSON.stringify(S.simpleQuote)!==JSON.stringify(blankSimpleQuote()));
     if(hasInput)$('reset-input').click();
   }`);
    // The visible calculator owns this transition. An issued deep link can
    // already have the local form hash and emit no history event on Edit.
    source=once(source," if(page==='form')render();",` if(page==='form'){
   render();
   if(record&&prior==='result')researchEnvironment?.notify?.({page,step:S.open,resultReturn:true});
 }`);

    // A locked result receives only the server's coarse presentation model.
    source=once(source,"const resultScreen=mountQuoteResult($('receipt'),{",`const resultHost=$('receipt');
const resultScreen=mountQuoteResult(resultHost,{
 brand:!researchEnvironment?.externalHeader,onLock:status=>showLockedResult(status),`);
    source=once(source,"return privateProduct&&raw&&/^[a-z0-9_-]{1,128}$/i.test(raw)?raw:null;","return raw&&/^[a-z0-9_-]{1,128}$/i.test(raw)?raw:null;");
    source=once(source," resultScreen.show({state:'pending'});"," if(window.ORDER_APP_CONTEXT?.actor?.authenticated!==true){showLockedResult(401);return;}\n resultScreen.show({state:'pending'});");
    source=once(source,"function clearPrivateResult(){",`let lockedPreviewRequest=null;
function showLockedResult(status,submit=false){
 lockedPreviewRequest?.abort();
 const request=new AbortController();lockedPreviewRequest=request;
 resultScreen.clear();
 const guest=status===401||window.ORDER_APP_CONTEXT?.actor?.authenticated!==true;
 const render=preview=>(${browserFunction(quoteLockMarkup)})(guest?'guest':'unverified',preview);
 const update=(${browserFunction(mountQuoteLock)})(resultHost,render(null),action=>{
   if(action==='consult')location.assign('/ia?view=roles-r3&menu=consult');
   else onAuthRequest?.(action);
 });
 const read=researchEnvironment?.readQuotePreview;
 if(read)Promise.resolve(read({quoteId:issuedId(),state:S,submit,signal:request.signal})).then(preview=>{
   if(!request.signal.aborted&&current==='result'&&preview)update(render(preview));
 }).catch(()=>{});
}
function clearPrivateResult(){lockedPreviewRequest?.abort();lockedPreviewRequest=null;`);
    source=once(source,"if(current!=='result'||!issuedId())return;",
      "if(current!=='result')return;if(!issuedId()){if(!document.hidden&&!researchEnvironment?.fixtureScope)showLockedResult();return;}");
    source=once(source,"if([401,403].includes(error.status))resultScreen.gate();","if([401,403].includes(error.status))showLockedResult(error.status);");
    source=once(source," }else if(page==='result'){\n  $('result-details').hidden=false;",` }else if(page==='result' && !researchEnvironment?.fixtureScope){
  $('result-details').hidden=true;$('result-details').open=false;$('result-detail-content').replaceChildren();
  $('email-notice').hidden=true;showLockedResult(undefined,prior==='form');
 }else if(page==='result'){
  $('result-details').hidden=false;`);
    source=once(source," if(issuedId()||current!=='result')return;"," if(issuedId()||current!=='result'||!researchEnvironment?.fixtureScope)return;");
    source=once(source,"resultStyle.textContent=quoteResultScreenCss;","resultStyle.textContent=quoteResultScreenCss+"+JSON.stringify(quoteLockCss)+";");
    source=once(source,'function storagePaint(){','function storagePaint(){if(researchEnvironment?.disposed)return;');
    source=once(source,"function changeOpen(target,persist=true){if(target!==S.open&&!guardPendingEdits(target==='q2'?'q2-repair':'step'))return false;S.open=target;render();return true;}","function changeOpen(target,persist=true){if(target!==S.open&&!guardPendingEdits(target==='q2'?'q2-repair':'step'))return false;S.open=target;render();researchEnvironment?.notify?.({mode:quoteMode,page:current,step:S.open});return true;}");

    source=once(source,"bindQuantityMenu($('q2-lines'))","bindQuantityMenu($('q2-lines'),researchEnvironment)");
    source=once(source,'counter=createSpinningCounter(output);','counter=createSpinningCounter(output,{view:researchEnvironment?.window});');
    source=once(source,'const addressEditor=createAddressEditor({','const addressEditor=createAddressEditor({\n document,service:researchEnvironment?.addressService,');
    // The fixture is a starting query, never a fabricated provider result.
    // Opening it explicitly runs the normal editor's debounced search.
    source=once(source,"if(siteEditing&&!q3SaveBusy)addressEditor.open($('q3-address-slot'));",`
      if(!siteEditing||q3SaveBusy||!addressEditor.open($('q3-address-slot')))return;
      if(researchEnvironment?.fixtureScope&&siteEditing.road===sampleRoad&&addressStatus(siteEditing).state==='UNVERIFIED'){
        const query=$('address-query');
        query.focus({preventScroll:true});
        query.dispatchEvent(new Event('input',{bubbles:true}));
        $('address-selected-title').textContent='예시 주소';
      }`);

    // Use the same widgets. Only the accepted cadence and storage contracts
    // differ for existing private drafts.
    source=once(source,"let siteDirectory=null;","const siteDirectory=researchEnvironment.siteDirectory;");
    const account=source.indexOf(' const account=window.ORDER_BRAND_ACCOUNT_CONTEXT,adapter=account?.memberAdapter;');
    const end=source.indexOf('\n};\nreturn Object.freeze({regularBridge:',account);
    if(account<0||end<0)throw Error('RESEARCH_DIRECTORY_MOUNT_MISMATCH');
    source=source.slice(0,account)+source.slice(end);
    source=once(source,'simpleUI=createSimpleQuoteUI({onAuthRequest,bridge:{',`simpleUI=createSimpleQuoteUI({onAuthRequest,bridge:{
  document,periodOptions:${JSON.stringify(calculatorPeriods)},sharedCountLimit:99999,clearByDay:true,addSite,
  businessName:id=>locationById(id)?.name||savedBusinessBridge.nameFor(id),
  expandKnownSites:value=>savedBusinessBridge.expandKnownSites(value),`);
    source=once(source,'function renderAddress(){','function renderAddress(){if(simpleMode){simpleUI.render();return;}');
    source=once(source,'const result=await save(candidate,{errorId:\'site-editor-error\',',`if(simpleMode){
    const next=(${browserFunction(appendSimpleSite)})(S.simpleQuote,data,resolveSiteRegion(data,listRegionRoots,listRegionLeaves,regionSelection),()=>ident('simple-site'));
    if(!next){$('site-editor-error').textContent='지역별 입력은 500곳까지 가능해요.';return false;}
    candidate.simpleQuote=projectSimpleQuote(next);
  }
  const result=await save(candidate,{errorId:'site-editor-error',`);
    source=once(source,'closeSiteEditor();renderDelivery();return true;','closeSiteEditor();if(!simpleMode)renderDelivery();return true;');
    source=once(source,'renderAddress();renderDelivery();refreshCompletionBadges();if(q4AssignmentDraft)paintQ4Assignment();',
      'renderAddress();if(!simpleMode)renderDelivery();refreshCompletionBadges();if(q4AssignmentDraft)paintQ4Assignment();');

    // The current product contract owns price requirements, message and focus.
    // Only restored preferred dates need a current-day policy check here.
    source=once(source,"projectSimpleInput,inspectSimpleQuote} from './simple-quote-contract.mjs';",`
projectSimpleInput,inspectSimpleQuote as inspectSimpleDraft} from './simple-quote-contract.mjs';
import {evaluateDate} from './order-date.mjs';
import {dateModeOptions} from './q4-date.mjs';`);
    source=once(source,"function simpleVerdict(){",`function inspectSimpleQuote(state){
 const verdict=inspectSimpleDraft(state),{q4}=verdict.stages,simple=state.simpleQuote;
 // Empty is optional. An existing date can expire between save and restore.
 if(q4.ready&&simple.preferredDate){
  const mode=simple.orderKind==='ONCE'?'ONCE':'FIXED';
  if(!evaluateDate({date:simple.preferredDate,now:new Date(),...dateModeOptions(mode).policyOptions}).selectable){
   q4.issues.push('PREFERRED_DATE_INVALID');q4.ready=false;
  }
 }
 verdict.readyToAdvance=verdict.readyToAdvance&&q4.ready;
 return verdict;
}
function simpleVerdict(){`);

    source=once(source,"const details={CURRENT_PRICE_REQUIRED:", "const details={PREFERRED_DATE_INVALID:'납품 희망 시기를 확인해 주세요.',CURRENT_PRICE_REQUIRED:");
    source=once(source,":stage==='q2'?'qty':stage,issueId:",":code==='PREFERRED_DATE_INVALID'?'preferredDate':stage==='q2'?'qty':stage,issueId:");
    source=once(source,":issue.issueId==='simple:q4:FLEX_BASIS_REQUIRED'?",":issue.fieldKey==='preferredDate'?document.querySelector('#simple-preferred-date [data-order-date-part=day]'):issue.issueId==='simple:q4:FLEX_BASIS_REQUIRED'?");
    // Ensure a refused direct navigation cannot be reported as a successful
    // result route to the host. Already-issued receipts have their own reader.
    source=once(source,"if(page==='result'&&!issuedId()&&!complete(emailProofs)){page='form';",
      "if(page==='result'&&!issuedId()&&!complete(emailProofs)){if(simpleMode&&current==='form'){requestValidationFeedback('result');return false;}page='form';");

    // A retained or hidden frame must not take focus from the outer page.
    source=once(source,"if(document.activeElement===document.body&&!document.querySelector('dialog[open]'))","if(researchEnvironment.canFocus()&&document.activeElement===document.body&&!document.querySelector('dialog[open]'))");
    source=once(source,'function cancelRegularStageNavigation(){regularStageEpoch++;}',"function cancelRegularStageNavigation(){regularStageEpoch++;}if(researchEnvironment)window.addEventListener('focusin',cancelRegularStageNavigation,{capture:true});");
    source=once(source,'function navigateRegularStage(q){const seq=++regularStageEpoch;',"function navigateRegularStage(q){const seq=++regularStageEpoch,focusAtRequest=researchEnvironment?document.body.ownerDocument.activeElement:null;");
    source=once(source,"if(seq!==regularStageEpoch||$('q4-regular-dialog').open)return;const target=","if(seq!==regularStageEpoch||$('q4-regular-dialog').open)return;if(researchEnvironment){for(let boundary=document.body;boundary;boundary=boundary.parentElement)if(boundary.hidden||boundary.inert)return;const owner=document.body.ownerDocument;const collapsed=owner.activeElement===owner.body&&focusAtRequest?.closest('[inert]');if(current!=='form'||document.querySelector('dialog[open]')||owner.activeElement!==focusAtRequest&&!collapsed)return;}const target=");
    source=once(source,"target.scrollIntoView({block:'nearest',behavior:'instant'});focusQuoteStage(target);","target.scrollIntoView({block:'nearest',behavior:'instant'});if(researchEnvironment.canFocus())focusQuoteStage(target);");
    source=once(source," requestAnimationFrame(()=>{const target=simpleMode&&editing.specUnknown?$('simple-known-edit'):$('picks-housing').querySelector('button[aria-pressed=\"true\"]')||$('picks-housing').querySelector('button');target?.focus({preventScroll:true});});",
      " if(!researchEnvironment||researchEnvironment.canFocus())requestAnimationFrame(()=>{if(researchEnvironment&&!researchEnvironment.canFocus())return;const target=simpleMode&&editing.specUnknown?$('simple-known-edit'):$('picks-housing').querySelector('button[aria-pressed=\"true\"]')||$('picks-housing').querySelector('button');target?.focus({preventScroll:true});});");

    source=once(source,"$('add-line').innerHTML='<span class=\"ui-text-plus\" aria-hidden=\"true\">+</span><span>계란 추가</span>';", "$('add-line').textContent='계란 추가';");
    // Fixture projections can never validate contact data or authorize a result.
    // A pending autosave is not a failed check. Preserve the ink of an
    // already valid badge without marking a draft complete or enabling CTA.
    source=once(source,"icon.dataset.state=hasError?'invalid':isComplete?'saved-valid':'empty';",`
   const retaining=inlineDraft&&storagePending&&!storageFailure&&
     state.storedComplete&&state.valid&&!state.editing&&!state.awaiting&&!state.confirmation&&
     ['saved-valid','draft-valid'].includes(icon.dataset.state);
   const preview=q==='q3'&&!state.editing&&!orderErrorExposure&&projection.stageStates.q2.complete&&
     S.locations.length>0&&S.locations.every(isExampleSite);
   const ink=hasError?'invalid':isComplete?'saved-valid':(retaining||preview)?'draft-valid':'empty';
   if(icon.dataset.state!==ink)icon.dataset.state=ink;`);
    // Example contacts are display data. The regular editor and result CTA
    // still use the original provider and domain contracts on user input.
    source=once(source,'new Set(S.locations.map(site=>OrderEmail.parse(site.email))',
      'new Set(S.locations.filter(site=>!isExampleSite(site)).map(site=>OrderEmail.parse(site.email))');
    source=once(source,"if(check)check.dataset.state=bad?'invalid':complete?'saved-valid':'empty';",
      "if(check)check.dataset.state=bad?'invalid':complete?'saved-valid':!editing&&!orderErrorExposure&&isExampleSite(site)?'draft-valid':'empty';");
    source=once(source,'let orderPageIssues=[];','let orderPageIssues=[],researchQ4Missing=false;');

    source=once(source,"visibleErrors.filter(issue=>\n  issue.stage==='q2'", "visibleErrors.filter(issue=>\n  issue.stage==='q4'?researchQ4Missing:issue.stage==='q2'");
    source=once(source,"bindSavedRowActions($('page-form'));","bindSavedRowActions($('page-form'));const releaseResearchClosedQuoteRows=("+browserFunction(mountResearchClosedQuoteRows)+")($('page-form'));");
    source=once(source,"}).join('');$('q3-empty').hidden=S.locations.length>0;",`}).join('');$('q3-empty').hidden=S.locations.length>0;
 if(!orderErrorExposure&&exampleSites.size)for(const row of S.locations){
   if(!isExampleSite(row)||siteEditing?.id===row.id)continue;
   const check=$('q3-site-'+row.id)?.querySelector(':scope > .accordion-trigger > .ui-completion');
   if(check)check.dataset.state='draft-valid';
 }`);

    source=once(source,"q4ReviewUI.open({exposeMissing:orderErrorExposure,","q4ReviewUI.open({previewMissing:researchQ4Missing,exposeMissing:researchQ4Missing||orderErrorExposure,");
    source=once(source,"return Object.freeze({regularBridge:window.OrderRegularQ4Bridge,",quoteDraftContext+`
const savedBusinessBridge=createSavedBusinessBridge({
 getState:()=>S,guard:guardPendingEdits,save,render,blankSite,addressFields,addressStatus,projectSimpleQuote,
 resetSimple:()=>simpleUI?.resetLocal(),hasDraft:()=>simpleUI?.hasDraft()||simpleUI?.inspect().regions.some(r=>r.editing||r.composing),
 refreshLabels:()=>simpleUI?.refreshLabels(),simpleMode,regionSelection,
 resolveSiteRegion:profile=>resolveSiteRegion(profile,listRegionRoots,listRegionLeaves,regionSelection)
});
${appBridge}
return Object.freeze({researchBridge,quoteDraftBridge,savedBusinessBridge,regularBridge:window.OrderRegularQ4Bridge,`);
    return source;
  }
  if(path==='web/common-ui.mjs'){
    // Live exports keep the exact shared UI/validation implementations; their
    // installation and globals now belong to this application's mount lifetime.
    source=once(source,'window.OrderRepeatContract=','export let CODE1_UI,CODE1_ORDER_VALIDATION,CODE1_ORDER_ERRORS;\nexport function installRegularQuoteUI(researchEnvironment){'+environmentBindings+'\nwindow.OrderRepeatContract=');
    source=once(source,'const CODE1_UI =','CODE1_UI =');
    source=once(source,'const CODE1_ORDER_VALIDATION=','CODE1_ORDER_VALIDATION=');
    source=once(source,'const CODE1_ORDER_ERRORS=','CODE1_ORDER_ERRORS=');
    source=once(source,'if(!dialog.open)dialog.showModal();','if(!dialog.open){if(researchEnvironment)researchEnvironment.showModal(dialog);else dialog.showModal();}');
    source=once(source,'if(initialFocus){const t=','if(initialFocus&&(!researchEnvironment||researchEnvironment.canFocus())){const t=');
    source=once(source,"if(target?.isConnected&&(!parent||parent.contains(target)))target.focus({preventScroll:true});","if(target?.isConnected&&(!parent||parent.contains(target))&&(!researchEnvironment||researchEnvironment.canFocus()))target.focus({preventScroll:true});");
    source=once(source,'return {open,close,bind,requestClose,resize,sync:paintLock,','return {destroy(){version++;for(const dialog of [...entries.keys()].reverse())close(dialog,{immediate:true});cancelAnimationFrame(resizeFrame);},open,close,bind,requestClose,resize,sync:paintLock,');
    return once(source,'export {CODE1_UI,CODE1_ORDER_VALIDATION,CODE1_ORDER_ERRORS};','}\n');
  }
  if(path==='web/q4-review.mjs'){
    source=once(source,'export function createQ4Review({bridge}){','export function createQ4Review({bridge,researchEnvironment=null}){'+environmentBindings);
    // Preserve the order engine and the independent one-time summary. Do
    // not create a recurring estimate card or focus a removed summary.
    source=once(source,`function resultSection(){const hasRecurring=state.mode==='MIXED'?state.siteModes.some(m=>m!=='ONCE'):state.mode!=='ONCE';
 const hasOnce=state.mode==='MIXED'?state.siteModes.some(m=>m==='ONCE'):state.mode==='ONCE';
 if(!hasRecurring&&!hasOnce)return '';
 const mode=hasRecurring&&hasOnce?'both':hasRecurring?'monthly':'once';
 return Q4ResultSummary(mode,hasRecurring?monthlyResultData():null,hasOnce?onceQuantityData():null);`,
      `function resultSection(){
 const hasOnce=state.mode==='MIXED'?state.siteModes.some(m=>m==='ONCE'):state.mode==='ONCE';
 return hasOnce?Q4ResultSummary('once',null,onceQuantityData()):'';`);
    source=once(source,`document.querySelector('[data-section="results"]'),{result:true}`,
      `document.querySelector('[data-section="results"]')||$('q4-regular-save'),{result:true}`);

    source=once(source,'!bridge.committed.allocations.some(a=>a.id===first.id);',
      '(context.previewMissing||!bridge.committed.allocations.some(a=>a.id===first.id));');
    // In the missing-input preview only, start from the same draft as a
    // user who cleared the suggested single-site allocation. Never persist it.
    source=once(source,"bridge.allocationContext?.(context.line.id)||context});syncMonthlyFields();",
      "bridge.allocationContext?.(context.line.id)||context});if(context.previewMissing&&state.methodPending&&!first.monthlyPlanQty)monthlyEditor.set(first.locationId,'');syncMonthlyFields();");
    // A monthly quantity is an edit until Save. The previous handler committed
    // the allocation limit on every digit, silently replacing e.g. 12,345 with
    // 100. Keep the typed plan private and check the same engine limit when
    // presenting the field, computing completion and validating the save.
    source=once(source,'monthlyEditor?.set(monthlyLocation(i),value,{composing:false,complete:direct})',
      'monthlyEditor?.set(monthlyLocation(i),value,{composing:false,complete:false})');
    source=once(source,'function q4QuantityMessage(i,key){',`function monthlyOverflow(i){
 if(!monthlyEditor||siteMode(i)==='ONCE'||!state.quantityTouched?.has(i+':monthly'))return null;
 const raw=state.values[i]?.monthly;
 if(!raw||!/^\\d+$/.test(raw))return null;
 const limit=monthlyEditor.inputLimit(monthlyLocation(i));
 return limit.valid&&limit.max!==null&&BigInt(raw)>BigInt(limit.max)?limit.max:null;
}
function q4QuantityMessage(i,key){
 if(key==='monthly'){
  const max=monthlyOverflow(i);
  if(max!==null)return '이 사업장에는 월 '+formatNumericText(max,{grouped:true})+unit()+'까지 입력할 수 있어요. 전체 구매량은 현재 구매량과 가격에서 변경해 주세요.';
 }`);
    source=once(source,"if(key==='monthly'){const evaluation=monthlyEditor?.evaluate()", "if(key==='monthly'){if(monthlyOverflow(i)!==null)return true;const evaluation=monthlyEditor?.evaluate()");
    source=once(source,"const all=!numericComposing.size&&!", "const all=monthlyOverflow(i)===null&&!numericComposing.size&&!");
    source=once(source,'window.OrderQ4Review=Object.freeze({open:',`window.OrderQ4Review=Object.freeze({destroy(){
      commitEpoch++;commitAttempt++;q4ValidationEpoch++;q4CancelNavigation();
      destroyApprovedDateFields();q4Numeric.destroy();monthlyEditor?.cancel();monthlyEditor=null;
      resultObserver?.disconnect();cancelAnimationFrame(popupBadgeFrame);popupBadgeFrame=0;
      const dialog=$('q4-regular-dialog');if(dialog?.open)window.OrderModalShell.close(dialog,{immediate:true});
      regularContext=null;
    },open:`);
    return source;
  }
  if(path==='web/simple-quote-contract.mjs'){

    // Existing saved private orders also accept the historical non-weekly intervals.
    source=quoteInputSource(path,source);
    // A shared delivery region has a scalar count, not one record per
    // store. Preserve the per-address limit and legacy migration verbatim.
    return once(source,'if(!countValid(value.siteCount))fail(',
      String.raw`if(!countValid(value.siteCount)&&!(value.regionsDiffer===false&&typeof value.siteCount==='string'&&/^[1-9]\d{2,4}$/.test(value.siteCount)))fail(`);
  }
  if(path==='web/storage.mjs'){
    source=once(source,'const partition=document.documentElement.dataset.r3QuotePartition;','const partition=options.partition??document.documentElement.dataset.r3QuotePartition;');
    source=once(source,"const privateKey='order_ia_r3_quote_v1_'+partition+'_'+mode;","const privateKey=(options.keyPrefix??'order_application_quote_v1_')+partition+'_'+mode;");
    return source;
  }
  // Keep the exact contact modules, changing only the resource address of their
  // already-validated IANA reference. No validator or input behavior is replaced.
  if(path==='web/contact-ui.mjs'){
    source=once(source,'createBrowserIanaProvider({origin:location.origin,allowLocalOrigin:true})',
      `createBrowserIanaProvider({origin:location.origin,allowLocalOrigin:true,fetcher:(_url,init)=>fetch(${ianaTransportExpression},{...init,credentials:'same-origin'})})`);
    // A full application installs its reusable contact owner before importing
    // quote modules. Keep that owner and its active field/proof controllers.
    source=once(source,'window.OrderPhone=createOrderPhoneAdapter();','if(!(window.OrderPhone&&window.OrderEmail&&window.OrderEmailDomain&&window.OrderEmailUI)){\nwindow.OrderPhone=createOrderPhoneAdapter();');
    return source+'\n}\n';
  }
  return source;
}

/** The regular app owns these view bodies/dialogs; the application owns header. */

export function getResearchQuoteMarkup(){
  // The application owns navigation, auth and the company sheet. Keep the
  // product form, result and editor dialogs verbatim, with no second entry.
  const input=quoteInput('web/index.html');
  const slice=(begin,end)=>{
    const from=input.indexOf(begin),to=input.indexOf(end,from);
    if(from<0||to<=from||input.lastIndexOf(begin)!==from)throw Error('RESEARCH_QUOTE_TEMPLATE_MISMATCH');
    return input.slice(from,to);
  };
  const main=slice('<main class="main t-page-slide" id="app"','<section id="page-home"');
  const form=slice('<section id="page-form"','<footer class="quote-company">');
  const dialogs=slice('<dialog id="sku-dialog"','<dialog id="guest-access"');
  const home=slice('<section id="page-home"','<section id="page-form"').split('>')[0]+ '></section>';
  const body=main+home+form+
    once(dialogs,'<script type="module" src="/main.mjs"></script>','');
  if(/<script\b|<iframe\b/i.test(body))throw Error('RESEARCH_QUOTE_EXECUTABLE_TEMPLATE');
  return body;
}

export function getResearchQuoteStyleSource(path,source){
  if(!['web/styles.css','web/quote-form.css','web/date-field.css','web/spinning-counter.css'].includes(path))return source;
  // The outer page already supplies the same Pretendard file at its gated URL.
  if(path==='web/styles.css'){
    const font=source.match(/^@font-face\{font-family:Pretendard;src:url\("\/assets\/pretendard-variable-9599f12fd42f\.woff2"\)[^{}]*\}\n/);
    if(!font)throw Error('RESEARCH_QUOTE_FONT_CHANGED');
    source=source.slice(font[0].length);
  }
  // @scope preserves complex selectors, keyframes and media queries without a
  // lossy selector parser, and confines the regular form's tokens to its root.
  const css=source.replaceAll('[data-quote-mode=',':scope[data-quote-mode=').replace(/:root\b/g,':scope').replace(/(^|[},\s])(?:html|body)(?=[\s,.#[:{>+~])/g,'$1:scope');
  const calendarHeading=css.replaceAll('.qa-calendar-heading strong','.qa-calendar-heading :is(strong,h2)');
  const headingReset=path==='web/date-field.css'?'\n[data-consult-calendar-scope] .qa-calendar-heading h2{margin:0}':'';
  const scope=path==='web/spinning-counter.css'?'[data-research-quote]':'[data-research-quote], [data-consult-calendar-scope]';
  return '@scope ('+scope+'){\n'+calendarHeading+headingReset+'\n}\n';
}

// The editor owns input validation and saving. Never offer to replace either
// copy of an unresolved edit. Show only actionable, retryable save failures.
function mountQuoteSaveNotice(host,getSync){
  const doc=host.ownerDocument;
  host.hidden=true;
  return state=>{
    host.hidden=state!=='failed'&&state!=='invalid';
    host.replaceChildren();
    if(host.hidden)return;
    const message=doc.createElement('p'),retry=doc.createElement('button');
    message.className='ui-field-error';message.setAttribute('role','status');
    message.textContent=state==='invalid'?'입력한 내용을 확인해 주세요.':'저장 여부를 확인할 수 없어요.';
    retry.type='button';retry.className='ui-copy-action';retry.textContent='다시 시도';
    retry.onclick=()=>void getSync().retry();
    host.append(message,retry);
  };
}

/** Existing business/draft integrations, with the same scoped lifetime/IO. */
export function getResearchQuoteIntegrationSource(){
  return `export const createQuoteDraftSync=${browserFunction(createQuoteDraftSync)};
export function mountSavedBusinessPicker(app,researchEnvironment,mountFilter){${environmentBindings}
  return (${savedBusinessPickerSource()})(app,researchEnvironment,mountFilter);
}
export function mountQuoteDraftSync(app,researchEnvironment){${environmentBindings}
  return (${browserFunction(mountQuoteDraftSync)})(app,options=>createQuoteDraftSync({...options,syncAccordion:false}),${browserFunction(mountQuoteSaveNotice)});
}\n`;
}
