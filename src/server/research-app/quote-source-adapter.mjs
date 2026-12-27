import {ianaTransportExpression} from './regular-iana-reference.mjs';
import {quoteInputMarkup} from '../quote-input-flow.mjs';
import {quoteTemplate,quoteCommit} from '../r3-product-sources.mjs';
import {mountIssuedPass} from './issued-pass.mjs';
import {browserFunction} from '../browser-source.mjs';
import {mountQuoteLock,quoteLockMarkup,quoteLockCss} from './quote-preview.mjs';
import {mountSavedBusinessPicker} from '../r3-saved-business-client.mjs';
import {createQuoteDraftSync,mountQuoteDraftSync} from '../r3-quote-draft-client.mjs';
import {mountResearchClosedQuoteRows} from './quote-row-swipe.mjs';

// Only the research asset endpoint applies these adapters. The sealed source,
// current regular endpoint, business calculations and validation remain intact.
export const researchQuoteSourceVersion='regular-workspace-20261123-1';
export const researchQuoteOrigin=quoteCommit;
const once=(source,marker,replacement)=>{
  if(source.split(marker).length!==2)throw Error('RESEARCH_QUOTE_SOURCE_MISMATCH: '+marker.slice(0,100));
  return source.replace(marker,replacement);
};

// Resolve text-only directory entries against the original legal-area catalog.
// Never infer a district from its name alone, or upgrade a road to address proof.
export function resolveSiteRegion(profile,roots,leaves,select){
  const aliases={'서울시':'서울','부산시':'부산','대구시':'대구','인천시':'인천','대전시':'대전','울산시':'울산','세종시':'세종','경상남도':'경남','경상북도':'경북','충청남도':'충남','충청북도':'충북','전라북도':'전북','강원도':'강원','제주도':'제주'};
  const short=label=>aliases[label]||label.replace(/(특별자치시|특별자치도|특별시|광역시|도)$/,'');
  for(const raw of [profile.region,profile.road,profile.jibun]){
    const [prefix,...rest]=String(raw||'').trim().split(/\s+/);
    const root=roots().find(row=>row.label===prefix||short(row.label)===short(prefix));
    if(!root)continue;
    const direct=select(root.code,root.code);if(direct)return direct;
    const district=leaves(root.code).find(row=>row.label===rest[0]||row.label===rest.slice(0,2).join(' '));
    if(district)return select(root.code,district.code);
  }
  return null;
}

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
    if(screen==='q3'&&simpleMode&&state==='incomplete')simpleUI.revealRegions();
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

// Keep the real editor's combobox, row IDs and click/keyboard handlers. Its
// suggestions sit in the top layer so neither parent dialog is remeasured
// around the results and the editor's scroll area cannot clip the menu.
function addressSuggestions(dialog,query,view,dismiss){
  const menu=dialog.querySelector('#address-dropdown');
  if(!menu)return {sync(){},close(){},get open(){return false;}};
  const field=query.closest('.ui-search-field'),scroll=dialog.querySelector('#address-scroll');
  const viewport=view.visualViewport,native=typeof menu.showPopover==='function';
  const touch=view.matchMedia?.('(any-pointer:coarse)')?.matches;
  if(native)menu.setAttribute('popover','manual');
  let listening=null;
  function position(){
    if(menu.hidden||!native)return;
    const box=field.getBoundingClientRect(),top=viewport?.offsetTop||0;
    const below=top+(viewport?.height||view.innerHeight)-box.bottom-14,above=box.top-top-14;
    const up=!touch&&below<175&&above>below;
    menu.dataset.side=up?'above':'below';
    Object.assign(menu.style,{left:box.left+'px',width:box.width+'px',
      top:(up?box.top-6:box.bottom+6)+'px',maxHeight:Math.max(0,Math.min(320,up?above:below))+'px'});
  }
  function close(){
    listening?.abort();listening=null;
    if(native&&menu.matches(':popover-open'))menu.hidePopover();
    menu.hidden=true;
  }
  function sync(){
    if(!dialog.isConnected||!dialog.open||dialog.classList.contains('is-closing')||
        !menu.querySelector(':scope > :not([hidden])')){close();return;}
    if(menu.hidden){
      menu.hidden=false;menu.scrollTop=0;
      if(native)menu.showPopover();
      listening=new AbortController();
      const on={signal:listening.signal,passive:true};
      // The modal owner first sizes and pans the editor in its animation
      // frame. Position against that final field, not the pre-keyboard box.
      scroll?.addEventListener('scroll',position,on);
      dialog.addEventListener('order-modal-viewport',position,on);
      dialog.addEventListener('transitionend',position,on);
      dialog.addEventListener('animationend',position,on);
    }
    position();
  }
  function outside(event){
    if(!menu.contains(event.target)&&!field.contains(event.target))dismiss();
  }
  dialog.addEventListener('focusin',outside);
  dialog.addEventListener('pointerdown',outside);
  dialog.addEventListener('close',close);
  return {sync,close,get open(){return !menu.hidden;}};
}

/** Applies explicit integration seams to the *served*, extended regular asset. */
export function getResearchQuoteSource(path,source){
  if(path==='web/address-ui.mjs'){
    // Input can be Korean IME composition. Preserve the ordinary cancellation,
    // paging, provider, validation and parent-generation checks.
    source=once(source,'  const counts = {opened:',`  function dismissSuggestions(){
    if (!session || composing || status === 'RESOLVING' || (!dropdown.open && timer === null)) return;
    abortSearch(); retryTask = null; status = options.length ? 'RESULTS' : 'EDITING';
    $('address-next-page').hidden = true; setList(false); showStatus();
  }
  const dropdown = (${browserFunction(addressSuggestions)})(dialog, query, doc.defaultView, dismissSuggestions);
  query.addEventListener('click', () => {
    if (session && !dropdown.open && !composing && status === 'RESULTS' && normalize(query.value) === requestQuery) setList(true);
  });
  const counts = {opened:`);
    source=once(source,'    list.hidden = !listOpen;',`    list.hidden = !listOpen;
    $('address-next-page').hidden = !listOpen || !hasMore;
    dropdown.sync();`);
    source=once(source,"    list.setAttribute('aria-busy', String(loading));","    list.setAttribute('aria-busy', String(loading)); dropdown.sync();");
    source=once(source,"    abortSearch(); status = 'CLOSED';","    abortSearch(); dropdown.close(); status = 'CLOSED';");
    source=once(source,"    if (listOpen) { abortSearch();","    if (dropdown.open || timer !== null) { abortSearch();");
    source=once(source,"if (listOpen && options.length) choose(active >= 0 ? active : 0);","if (listOpen && options.length) choose(active >= 0 ? active : 0); else if (status === 'EDITING') search();");
    source=once(source,"function queueSearch() {","function queueSearch(event) {");
    source=once(source,"timer = setTimeout(() => { timer = null; search(); }, 300);",
      "timer = setTimeout(() => { timer = null; search(); }, event?.inputType === 'insertFromPaste' ? 0 : 150);");
    // Rendering the detached list or moving its highlight does not change
    // dialog geometry. Only the selection can add or remove editor fields.
    source=once(source,"const mutate = fn => dialog.open &&","const mutate = fn => $('address-selected').hidden === !!draft.road && dialog.open &&");
    return source;
  }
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
  if(path==='web/spinning-counter.mjs'){
    // Keep the original entry roll. During edits update one decorative text
    // node per cost. The owner already publishes the exact semantic value and
    // cancels stale frames on retarget, hide, reduced motion and destruction.
    source=once(source,'const publishState=next=>{state=next;',`let displayed=null;
  function writeAmount(text){
    if(reel.childNodes.length===1&&reel.firstChild.nodeType===3){
      if(reel.firstChild.data!==text)reel.firstChild.data=text;
    }else reel.textContent=text;
  }
  const publishState=next=>{
    if(next!=='rolling')displayed=null;
    if(next==='settled'&&value!==null){columns=[];writeAmount(value);}
    state=next;`);
    source=once(source,'function set(next,{visible=true}={})','function set(next,{visible=true,editing=false}={})');
    // Use only the validated output strings. Interpolated frames never enter
    // the quote model, and even large currency amounts retain integer precision.
    return once(source,'const digits=next.replace(',String.raw`if(editing){
      columns=[];presented=visible;
      if(!visible||media?.matches||!view.requestAnimationFrame){settle();return true;}
      const from=displayed??BigInt(previous?.replace(/\D/g,'')||'0');
      const to=BigInt(next.replace(/\D/g,'')),token=generation;
      if(from===to){settle();return true;}
      const start=doc.timeline?.currentTime??view.performance.now();
      const paint=amount=>{displayed=amount;writeAmount(amount.toLocaleString('ko-KR')+'원');};
      const count=time=>{
        if(destroyed||generation!==token)return;
        const progress=Math.max(0,(time-start)/240);
        if(progress>=1||output.isConnected===false){raf=0;publishState('settled');return;}
        const fraction=BigInt(Math.floor((1-(1-progress)**3)*1000000));
        paint(from+(to-from)*fraction/1000000n);
        raf=view.requestAnimationFrame(count);
      };
      publishState('rolling');paint(from);raf=view.requestAnimationFrame(count);
      return true;
    }
    const digits=next.replace(`);
  }
  if(path==='web/quote-result-screen.mjs')return researchQuoteResultSource(source);
  if(path==='web/app.mjs'){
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
    source=once(source,"'/quote?id='+encodeURIComponent(id)","'/quote?id='+encodeURIComponent(id)+'&history=graph'");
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

    // Figma 1918:8204 / 1918:8870. Clip the 1px stroke at the original
    // silhouette to keep exactly the inner half across all five egg sizes.
    const eggPath=source.match(/<svg class="q1-egg"[^>]*><path d="([^"]+)"/)?.[1];
    if(!eggPath)throw Error('RESEARCH_EGG_GLYPH_MISSING');
    const clipId='order-egg-inner-${widths[t]}';
    source=once(source,'<path d="'+eggPath+'"/>',
      '<defs><clipPath id="'+clipId+'"><path d="'+eggPath+'"/></clipPath></defs>'+
      '<path class="egg-shape" d="'+eggPath+'" vector-effect="non-scaling-stroke" clip-path="url(#'+clipId+')"/>');
    source=once(source,"$('q1-step-actions').hidden=!S.lines.length||!!editorMode;",
      "$('q1-step-actions').hidden=simpleMode||!S.lines.length||!!editorMode;");
    // The unknown SKU is a heading and an editor shortcut, not a saved list row.
    // Retain the original controls and draft owner across edit, save and cancel.
    source=once(source,
      `selected.className='sku-entry';selected.innerHTML='<div class="sku-entry-copy"><div class="sku-name">계란 규격 미확인</div></div><button class="ui-copy-action" type="button" id="simple-known-edit">다시 선택</button>';`,
      `selected.innerHTML='<h2>계란 규격 미확인</h2><button class="ui-copy-action ui-copy-action--primary" data-copy-align="end" type="button" id="simple-known-edit">규격 선택</button>';`);
    // Switching back hides the picker that owned focus and its validation.
    source=once(source,"if(editorMode==='initial')void upsertSku();else render();",`if(editorMode==='initial')void upsertSku();
   else{
    if($('err-q1').hasAttribute('data-missing-choices'))err('err-q1','');
    render();
    if(!researchEnvironment||researchEnvironment.canFocus())$('simple-known-edit').focus({preventScroll:true});
   }`);
    // A one-time order belongs to the linked delivery rows. A quantity of
    // one alone says nothing about how often a customer will order.
    source=once(source," q2Numeric.refresh();q2UnitMenu.refresh();paintQ2Costs();syncQ2Tracks();",`
 if(!simpleMode)for(const row of rows){
  const linked=S.allocations.filter(a=>String(a.lineId)===row.dataset.lineId);
  const once=linked.length>0&&linked.every(a=>a.mode==='ONCE'&&a.modeExplicit);
  const label=row.querySelector('[data-q2-once]');
  if(once&&!label){
   const badge=document.createElement('span');badge.dataset.q2Once='';badge.textContent='1회 주문';
   row.querySelector('legend')?.append(badge);
  }else if(!once)label?.remove();
 }
 q2Numeric.refresh();q2UnitMenu.refresh();paintQ2Costs();syncQ2Tracks();`);
    // Carry the validation intent through the regular helper and pick handler.
    // Both verdicts own their copy, and unrelated SKU errors use the same helper.
    source=once(source,"const err=(id,message)=>{const node=$(id);if(!node)return;",`const err=(id,message,missingChoices=false)=>{
      const node=$(id);if(!node)return;
      if(id==='err-q1')node.toggleAttribute('data-missing-choices',Boolean(message&&missingChoices));
      if(id==='err-q2')node.classList.toggle('ui-feedback-sr',!simpleMode);
      if(id==='err-q3')node.classList.remove('ui-feedback-sr');`);
    // A Q2 keystroke already calls storagePaint synchronously through save.
    // Share its projection across the badge and CTA. Keep every commit and
    // validation in order, but measure the column layout at most once a frame.
    source=once(source,'function updateResultCTA(){','function updateResultCTA(projection){');
    source=once(source,'const p=orderValidationProjection();button.disabled=',`const p=projection??orderValidationProjection();
 if(simpleMode){
  const checkpoint=$('save-checkpoint');
  checkpoint.disabled=!storageReady||!!checkpointAttempt?.pending||!p.valid;
  if(!p.valid&&checkpoint.dataset.state==='saved')clearCheckpointStatus();
 }
 button.disabled=`);
    source=once(source,"if(simpleUI?.inspect().q3InputValid===false||simpleUI?.hasDraft())return;",
      "if(!allowResearchCheckpoint())return;");
    source=once(source,"if(checkpointSignature(bodyCheckpoint())===signature)showCheckpointReceipt(",
      "if((!simpleMode||complete())&&checkpointSignature(bodyCheckpoint())===signature)showCheckpointReceipt(");
    // A local edit can invalidate a previously complete stored value. Keep it
    // visible in the shared review count until its field controller accepts it.
    source=once(source,'const visibleErrors=actionableErrors.filter(i=>!orderIssueUnderEdit(i,editingScopes)),exposedErrors=',
      `const visibleErrors=simpleMode?[...actionableErrors]:actionableErrors.filter(i=>!orderIssueUnderEdit(i,editingScopes));
 if(simpleMode)for(const scope of editingScopes){
  if(!['numeric','simple-count','simple-order'].includes(scope.owner))continue;
  const stage=scope.stage,fieldKey=scope.owner==='simple-order'?'preferredDate':stage;
  if(visibleErrors.some(i=>i.stage===stage&&(stage!=='q4'||i.fieldKey===fieldKey)))continue;
  visibleErrors.push({stage,fieldKey,issueId:'simple:editing:'+stage,blocker:true});
 }
 const exposedErrors=`);
    source=once(source,"$('to-result').onclick=()=>{if(!guardPendingEdits('result'))return;",
      `$('to-result').onclick=()=>{
 if(!guardPendingEdits('result')){
  if(simpleMode){orderErrorExposure=true;refreshCompletionBadges();}
  return;
 }`);
    source=once(source,'function refreshCompletionBadges(){paintStageCompletion();updateResultCTA();}',
      'function refreshCompletionBadges(){const projection=orderValidationProjection();paintStageCompletion(projection);updateResultCTA(projection);}');
    source=once(source,'function syncQ2Tracks(){',`let q2TrackFrame=0;
function scheduleQ2Tracks(){
 if(!q2TrackFrame)q2TrackFrame=requestAnimationFrame(()=>{q2TrackFrame=0;syncQ2Tracks();});
}
function syncQ2Tracks(){`);
    source=once(source,'refreshCompletionBadges();if(orderErrorExposure)renderOrderPageFeedback();syncQ2Tracks();inlineDraft=true;void save(S,{publish:false});',
      'if(orderErrorExposure)renderOrderPageFeedback();scheduleQ2Tracks();inlineDraft=true;void save(S,{publish:false});');
    // Only the computed outputs count. Inputs retain their own spring motion.
    source=once(source,'function paintQ2Costs(){','function paintQ2Costs(editing=false){');
    source=once(source,'stampQ2Line(line);paintQ2Costs();','stampQ2Line(line);paintQ2Costs(true);');
    source=once(source,'counter.set(w(cost),{visible:current===','counter.set(w(cost),{editing,visible:current===');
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
    // A local error exposes only its own stage. Save/repaint must not clear
    // the field or header until corrected, or expose the remaining sections.
    source=once(source,"exposedErrors=orderErrorExposure?visibleErrors:[];",
      "exposedErrors=orderErrorExposure?visibleErrors:visibleErrors.filter(i=>i.stage==='q4'?researchQ4Missing:i.stage==='q2'&&!!$('err-q2')&&!$('err-q2').hidden&&(!simpleMode||i.message===$('err-q2').textContent));");
    source=once(source,"node.hidden=!message;legacyErrorState(id,message)};",
      "node.hidden=!message;legacyErrorState(id,message);if(id==='err-q2')refreshCompletionBadges();};");
    // The original draft permits a missing price. Comparing a known SKU
    // requires a computable current cost. Never price an unknown SKU from
    // its optional monthly budget or the dormant known line.
    source=once(source,"projectSimpleInput,inspectSimpleQuote} from './simple-quote-contract.mjs';",`
projectSimpleInput,inspectSimpleQuote as inspectSimpleDraft} from './simple-quote-contract.mjs';
import {evaluateDate} from './order-date.mjs';
import {dateModeOptions} from './q4-date.mjs';`);
    source=once(source,"function simpleVerdict(){",`function inspectSimpleQuote(state){
 const verdict=inspectSimpleDraft(state),{q2,q4}=verdict.stages,simple=state.simpleQuote;
 if(!simple.specUnknown&&(q2.ready||state.lines[0]&&!valid(state.lines[0].price))&&verdict.proofBlockers.includes('CURRENT_PRICE_OR_PACKAGE_REQUIRED')){
  q2.issues.push('CURRENT_PRICE_REQUIRED');q2.ready=false;
 }
 // Empty is optional. An existing date can expire between save and restore.
 if(q4.ready&&simple.preferredDate){
  const mode=simple.orderKind==='ONCE'?'ONCE':'FIXED';
  if(!evaluateDate({date:simple.preferredDate,now:new Date(),...dateModeOptions(mode).policyOptions}).selectable){
   q4.issues.push('PREFERRED_DATE_INVALID');q4.ready=false;
  }
 }
 verdict.readyToAdvance=verdict.readyToAdvance&&q2.ready&&q4.ready;
 return verdict;
}
function simpleVerdict(){`);
    source=once(source,"fieldKey:stage==='q2'?'qty':stage,issueId:",
      "fieldKey:code==='CURRENT_PRICE_REQUIRED'?'price':code==='PREFERRED_DATE_INVALID'?'preferredDate':stage==='q2'?'qty':stage,issueId:");
    source=once(source,'message:messages[stage]',"message:code==='CURRENT_PRICE_REQUIRED'?'현재 구매가격을 확인해 주세요.':code==='PREFERRED_DATE_INVALID'?'납품 희망 시기를 확인해 주세요.':messages[stage]");
    source=once(source,"issue.stage==='q2'?$('qty-'+S.lines[0]?.id):",`issue.stage==='q2'?$(issue.fieldKey+'-'+S.lines[0]?.id):
    issue.fieldKey==='preferredDate'?document.querySelector('#simple-preferred-date [data-order-date-part=day]'):`);
    // Ensure a refused direct navigation cannot be reported as a successful
    // result route to the host. Already-issued receipts have their own reader.
    source=once(source,"if(page==='result'&&!issuedId()&&!complete(emailProofs)){page='form';",
      "if(page==='result'&&!issuedId()&&!complete(emailProofs)){if(simpleMode&&current==='form'){requestValidationFeedback('result');return false;}page='form';");
    source=once(source,"if(id==='err-q2')invalid=S.lines.flatMap(", "if(id==='err-q2'&&!simpleMode)invalid=S.lines.flatMap(");
    source=once(source,"if($('err-q2')&&!$('err-q2').hidden){legacyErrorState(",
      `if($('err-q2')&&!$('err-q2').hidden&&simpleMode){
  const issue=simpleVerdict().fieldErrors.find(i=>i.stage==='q2');
  if($('err-q2').textContent!==(issue?.message||''))err('err-q2',issue?.message);
 }else if($('err-q2')&&!$('err-q2').hidden){legacyErrorState(`);
    source=once(source,"if(!matchMedia('(prefers-reduced-motion: reduce)').matches){control.classList.remove('legacy-error-shake');",
      "if(id!=='err-q2'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){control.classList.remove('legacy-error-shake');");
    source=once(source,"if(id==='err-q1'&&message.includes('난각번호'))","if(id==='err-q1'&&$(id).hasAttribute('data-missing-choices'))");
    source=once(source,"!note.hidden&&note.textContent.includes('난각번호')","!note.hidden&&note.hasAttribute('data-missing-choices')");
    source=once(source,"err('err-q1','난각번호·계란 크기·포장을 모두 선택해 주세요.');","err('err-q1','난각번호·계란 크기·포장을 모두 선택해 주세요.',true);");
    source=once(source,"function errorAt(q,msg){changeOpen(q);err('err-'+q,msg)}","function isInitialQ1Issue(stage){return stage==='q1'&&editorMode==='initial'&&!S.lines.length;}\nfunction errorAt(q,msg){changeOpen(q);err('err-'+q,msg,isInitialQ1Issue(q));}");
    source=once(source," if(simpleMode){\n  if(S.open!==issue.stage", " if(simpleMode||(!issue.blocker&&isInitialQ1Issue(issue.stage))){\n  if(S.open!==issue.stage");
    source=once(source,"err('err-'+issue.stage,issue.message||'입력을 확인해 주세요.');","err('err-'+issue.stage,issue.message||'입력을 확인해 주세요.',isInitialQ1Issue(issue.stage));");
    source=once(source,
      "export function createOrderApp({quoteProvider=null,quoteMode='detailed',onAuthRequest=null}={}){",
      "export function createOrderApp({quoteProvider=null,quoteMode='detailed',onAuthRequest=null,researchEnvironment=null}={}){"+environmentBindings);
    source=once(source,
      "const storage=createBrowserStorage(simpleMode?{key:'order_simple_prework_0581',lockName:'order-simple-prework-0581',migrateLegacy:false}:{}),storageHydration=storage.load();",
      "const storage=createBrowserStorage({...researchEnvironment?.storageOptions,...(simpleMode?{key:'order_simple_prework_0581',lockName:'order-simple-prework-0581',migrateLegacy:false}:{})}),storageHydration=storage.load();");
    source=once(source,'function storagePaint(){','function storagePaint(){if(researchEnvironment?.disposed)return;');
    source=once(source,"function changeOpen(target,persist=true){if(target!==S.open&&!guardPendingEdits(target==='q2'?'q2-repair':'step'))return false;S.open=target;render();return true;}","function changeOpen(target,persist=true){if(target!==S.open&&!guardPendingEdits(target==='q2'?'q2-repair':'step'))return false;S.open=target;render();researchEnvironment?.notify?.({mode:quoteMode,page:current,step:S.open});return true;}");
    source=once(source,'detailedStore:()=>createBrowserStorage(),','detailedStore:()=>createBrowserStorage(researchEnvironment?.storageOptions),');
    source=once(source,'bindQuoteModeSwitch({','bindQuoteModeSwitch({researchEnvironment,');
    source=once(source,"const q2UnitMenu=bindQuantityMenu($('q2-lines'));","const q2UnitMenu=bindQuantityMenu($('q2-lines'),researchEnvironment);");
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
    // Send just the road to the public map, never contacts or delivery notes.
    source=once(source,'function q3PaintAddress(){',`function q3PaintAddress(){
 const map=$('q3-view-map'),road=siteEditing?.road?.trim();
 map.hidden=!road;
 if(road)map.href='https://map.kakao.com/link/search/'+encodeURIComponent(road);
 else map.removeAttribute('href');`);
    source=once(source,'simpleUI=createSimpleQuoteUI({onAuthRequest,bridge:{', 'simpleUI=createSimpleQuoteUI({researchEnvironment,onAuthRequest,bridge:{addSite,');
    source=once(source,"import {regionSelection} from './region-reference.mjs';",
      "import {regionSelection,listRegionRoots,listRegionLeaves} from './region-reference.mjs';\n"+
      "const resolveSiteRegion=profile=>("+browserFunction(resolveSiteRegion)+")(profile,listRegionRoots,listRegionLeaves,regionSelection);");
    source=once(source,'simpleMode,regionSelection});','simpleMode,regionSelection,resolveSiteRegion});');
    source=once(source,'businessName:id=>savedBusinessBridge.nameFor(id)','businessName:id=>locationById(id)?.name||savedBusinessBridge.nameFor(id)');
    // The shared editor retains its validation, draft save, focus and discard
    // behavior. A simple quote must never replace its region DOM with Q4 rows.
    source=once(source,'function q3MountEditor(trigger){',`function q3MountEditor(trigger){
      researchEnvironment?.siteDirectory?.reset(!siteEditOriginal);`);
    source=once(source,"button.dataset.saveIntent=draft?", "if(researchEnvironment?.siteDirectory)$('site-save-directory').disabled=q3SaveBusy;button.dataset.saveIntent=draft?");
    source=once(source,'const candidate={...S,locations:index<0?',`if(!siteEditOriginal&&researchEnvironment?.siteDirectory?.checked){
    const current=()=>revision===q3SaveRevision&&siteEditing?.id===id&&JSON.stringify(siteEditing)===fingerprint;
    const profile={name:data.name,...addressFields(data),regionSelection:resolveSiteRegion(data),
      contactName:'',contactPhone:data.contactPhone,storePhone:data.storePhone,email:data.email};
    const businessId=await researchEnvironment.siteDirectory.save(profile,current);
    if(!businessId||!current())return false;
    data.id='saved-'+businessId;
    $('section-q3').dispatchEvent(new window.Event('order-q3-account-ready'));
  }
  const candidate={...S,locations:index<0?`);
    source=once(source,'function renderAddress(){','function renderAddress(){if(simpleMode){simpleUI.render();return;}');
    source=once(source,'const result=await save(candidate,{errorId:\'site-editor-error\',',`if(simpleMode){
    const next=(${browserFunction(appendSimpleSite)})(S.simpleQuote,data,resolveSiteRegion(data),()=>ident('simple-site'));
    if(!next){$('site-editor-error').textContent='지역별 입력은 500곳까지 가능해요.';return false;}
    candidate.simpleQuote=projectSimpleQuote(next);
  }
  const result=await save(candidate,{errorId:'site-editor-error',`);
    source=once(source,'closeSiteEditor();renderDelivery();return true;','closeSiteEditor();if(!simpleMode)renderDelivery();return true;');
    source=once(source,'renderAddress();renderDelivery();refreshCompletionBadges();if(q4AssignmentDraft)paintQ4Assignment();',
      'renderAddress();if(!simpleMode)renderDelivery();refreshCompletionBadges();if(q4AssignmentDraft)paintQ4Assignment();');
    source=once(source,"issue.stage==='q3'?$('simple-site-count'):", "issue.stage==='q3'&&simpleMode?(simpleUI.revealRegions()||$('simple-site-count')):");
    source=once(source,"const err=(id,message,missingChoices=false)=>{",
      "const err=(id,message,missingChoices=false)=>{if(id==='err-q3'&&simpleMode&&message==='사업장 수와 지역을 확인해 주세요.'){simpleUI.revealRegions();message='';}");
    // A keyboard focus change or a mode dialog opened after this request owns
    // focus. Its close must not be overwritten by an older accordion RAF.
    source=once(source,'function cancelRegularStageNavigation(){regularStageEpoch++;}',"function cancelRegularStageNavigation(){regularStageEpoch++;}if(researchEnvironment)window.addEventListener('focusin',cancelRegularStageNavigation,{capture:true});");
    source=once(source,'function navigateRegularStage(q){const seq=++regularStageEpoch;',"function navigateRegularStage(q){const seq=++regularStageEpoch,focusAtRequest=researchEnvironment?document.body.ownerDocument.activeElement:null;");
    source=once(source,"if(seq!==regularStageEpoch||$('q4-regular-dialog').open)return;const target=","if(seq!==regularStageEpoch||$('q4-regular-dialog').open)return;if(researchEnvironment){for(let boundary=document.body;boundary;boundary=boundary.parentElement)if(boundary.hidden||boundary.inert)return;if(current!=='form'||document.querySelector('dialog[open]')||document.body.ownerDocument.activeElement!==focusAtRequest)return;}const target=");
    source=once(source,"target.scrollIntoView({block:'nearest',behavior:'instant'});target.focus({preventScroll:true});","target.scrollIntoView({block:'nearest',behavior:'instant'});if(!researchEnvironment||researchEnvironment.canFocus())target.focus({preventScroll:true});");
    source=once(source," requestAnimationFrame(()=>{const target=simpleMode&&editing.specUnknown?$('simple-known-edit'):$('picks-housing').querySelector('button[aria-pressed=\"true\"]')||$('picks-housing').querySelector('button');target?.focus({preventScroll:true});});",
      " if(!researchEnvironment||researchEnvironment.canFocus())requestAnimationFrame(()=>{if(researchEnvironment&&!researchEnvironment.canFocus())return;const target=simpleMode&&editing.specUnknown?$('simple-known-edit'):$('picks-housing').querySelector('button[aria-pressed=\"true\"]')||$('picks-housing').querySelector('button');target?.focus({preventScroll:true});});");
    // Presentation follows the regular saved model. These seams neither create
    // rows nor mark incomplete data valid; the original actions own all writes.
    source=once(source,"$('add-line').innerHTML='<span class=\"ui-text-plus\" aria-hidden=\"true\">+</span><span>계란 추가</span>';","$('add-line').textContent='계란 추가';");
    source=once(source,"bindSavedRowActions($('page-form'));","bindSavedRowActions($('page-form'));const releaseResearchClosedQuoteRows=("+browserFunction(mountResearchClosedQuoteRows)+")($('page-form'));");
    source=once(source,"savedRowActions(itemIdentity(line),'edit','remove',line.id,'수정','삭제','sku-entry-actions')",
      "simpleMode ? '<span class=\"code1-text-actions\">' + CODE1_UI.textAction('수정','edit',esc(line.id),false,esc(itemIdentity(line)+' 수정')) + '</span>' : savedRowActions(itemIdentity(line),'edit','remove',line.id,'수정','삭제','sku-entry-actions')");
    source=once(source,"label:esc(siteName(site)),content:","label:'<span class=\"research-site-name\">'+esc(siteName(site))+'</span>'+(!q3Expanded.get(site.id)&&itemCount?' <span class=\"research-q3-tags\">'+itemCount+'개 품목</span>':''),content:");
    // One explicit edit action opens the existing per-product allocation editor.
    // Each site's unlink action keeps its native scoped confirmation.
    source=once(source,"  const actions=saved?savedRowActions(name,'edit-allocation','delete-allocation',a.id,'수정','삭제','q4-allocation-item-actions'):`<div class=\"q4-allocation-item-actions code1-text-actions\">${CODE1_UI.textAction('설정하기','edit-allocation',esc(a.id))}${CODE1_UI.textAction('삭제','delete-allocation',esc(a.id),false)}</div>`;",
      "  const actions='<span class=\"q4-site-unlink code1-text-actions\">'+CODE1_UI.textAction('해제','delete-allocation',esc(a.id),saved,esc(name+' 연결 해제'))+'</span>';");
    source=once(source,"<button type=\"button\" class=\"q4-body-assignment-action ${rows.length?'':'ui-copy-action--primary'}\" data-q4-select-sites=\"${esc(key)}\">${OrderIcons.svg(rows.length?'swap':'link')}<span>${rows.length?'납품 사업장 변경':'납품 사업장 선택'}</span></button>",
      "<div class=\"q4-item-controls\">${rows.length?`<button type=\"button\" class=\"q4-item-edit\" data-q4-edit-line=\"${esc(key)}\" data-edit-allocation=\"${esc(rows[0].id)}\">${rows.some(a=>a.modeExplicit||a.q4Review?.version==='0460')?'수정하기':'설정하기'}</button>`:''}<button type=\"button\" class=\"q4-body-assignment-action\" data-q4-select-sites=\"${esc(key)}\">${rows.length?'납품 사업장 변경':'납품 사업장 선택'}</button></div>");
    source=once(source,"  const edit=document.querySelector(`[data-edit-allocation=\"${CSS.escape(saved.id)}\"]`);\n  if(!edit)return false;\n  edit.click();",
      "  const edit=document.querySelector(`[data-q4-edit-line=\"${CSS.escape(saved.lineId)}\"]`);\n  if(!edit)return false;\n  q4BodySetExpanded(edit.closest('.q4-body-item'),true);openRegularQ4(saved.id,edit);");
    source=once(source,"trigger?.dataset.q4SelectSites?`[data-q4-select-sites=\"${CSS.escape(lineId)}\"]`:",
      "trigger?.dataset.q4SelectSites?`[data-q4-select-sites=\"${CSS.escape(lineId)}\"]`:trigger?.dataset.q4EditLine?`[data-q4-edit-line=\"${CSS.escape(lineId)}\"]`:");
    // FLEX is the blank allocation's editor default, not a saved choice.
    source=once(source,'const modes=[...new Set(rows.map(a=>a.mode))];',`const selectedModes=rows.filter(a=>a.modeExplicit||a.q4Review?.version==='0460');
  const modes=[...new Set(selectedModes.map(a=>a.mode))];`);
    source=once(source,"const modeLabel=modes.length>1?'혼합 주문'", "const modeLabel=selectedModes.length&&selectedModes.length<rows.length?'일부 미설정':modes.length>1?'혼합 주문'");
    source=once(source,'q4ReviewUI.open({revision:', 'q4ReviewUI.open({previewMissing:researchQ4Missing,exposeMissing:researchQ4Missing||orderErrorExposure,revision:');
    // Keep Q3's quantity string and Q4's existing number and range formatting.
    // Missing values stay distinct from an ONCE order, which has no monthly badge.
    source=once(source,'function deliveryQuantityMarkup(line,allocation){',`function q4Unset(label){
 return '<span class="research-q4-tag" data-unset>'+esc(label)+' : 미설정</span>';
}
function q4SiteSummary(line,a,saved){
 const method='<span class="q4-body-site-detail" data-q4-summary-fields="mode repeat">'+
  (saved?'<span class="research-q4-tag" data-kind="method">'+esc(deliveryLabel(a))+'</span>':q4Unset('주문 방식'))+'</span>';
 const fields=saved?deliveryQuantityMarkup(line,a,true):{monthly:null,perDelivery:null};
 function row(complete){
  const mode=complete===Boolean(saved)?method:'';
  const keys=[],badges=[];
  function quantity(value,key,label){
   if(Boolean(value)!==complete)return;
   keys.push(key);badges.push(value||q4Unset(label));
  }
  if('monthly' in fields)quantity(fields.monthly,'monthly','월 수량');
  quantity(fields.perDelivery,'qty min max','회당 수량');
  if(!mode&&!badges.length)return '';
  const tags=badges.length?'<span class="allocation-quantity q4-body-site-detail" data-q4-summary-fields="'+keys.join(' ')+'">'+badges.join('')+'</span>':'';
  return '<span class="q4-summary-line">'+mode+tags+'</span>';
 }
 return '<div class="q4-summary-lines">'+row(true)+row(false)+'</div>';
}
function deliveryQuantityMarkup(line,allocation,review=false){`);
    source=once(source,"let perDelivery='회당 수량 미설정';","let perDelivery=review?null:'회당 수량 미설정';");
    source=once(source,'return valid(allocation.oneTimeDeliveryQty)?tag(quantity):esc(quantity);',
      'const onceQuantity=valid(allocation.oneTimeDeliveryQty)?tag(quantity):null;return review?{perDelivery:onceQuantity}:onceQuantity||esc(quantity);');
    source=once(source,"if(allocation.mode==='ONCE')return perDelivery;","if(allocation.mode==='ONCE')return review?{perDelivery}:perDelivery;");
    source=once(source,":'월 수량 —';",":review?null:'월 수량 —';");
    source=once(source,"return `${monthlyLabel} · ${perDelivery}`;","return review?{monthly:monthlyLabel,perDelivery}:`${monthlyLabel} · ${perDelivery}`;");
    source=once(source,'<span class="q4-body-site-detail" data-q4-summary-fields="mode repeat">${esc(deliveryLabel(a))}</span><span class="allocation-quantity q4-body-site-detail" data-q4-summary-fields="monthly qty min max">${deliveryQuantityMarkup(l,a)}</span></div>${actions}',
      '</div>${actions}${q4SiteSummary(l,a,saved)}');
    source=once(source,'<span class="q4-body-subtitle">${esc(summary)}</span>',
      '<span class="q4-body-subtitle"><span class="research-q4-tag">${new Set(rows.map(a=>a.locationId)).size}개 사업장</span><span class="research-q4-tag" data-kind="method"${selectedModes.length===rows.length&&rows.length?"":" data-unset"}>${esc(modeLabel)}</span></span>');
    source=once(source,"}).join('');$('q3-empty').hidden=S.locations.length>0;",`}).join('');$('q3-empty').hidden=S.locations.length>0;$('q3-next').hidden=!S.locations.length;
 if(!orderErrorExposure&&exampleSites.size)for(const row of S.locations){
   if(!isExampleSite(row)||siteEditing?.id===row.id)continue;
   const check=$('q3-site-'+row.id)?.querySelector(':scope > .accordion-trigger > .ui-completion');
   if(check)check.dataset.state='draft-valid';
 }`);
    source=once(source,'return Object.freeze({quoteDraftBridge,savedBusinessBridge,regularBridge:',appBridge+'\nreturn Object.freeze({researchBridge,quoteDraftBridge,savedBusinessBridge,regularBridge:');
    return source;
  }
  if(path==='web/common-ui.mjs'){
    // Live exports keep the exact shared UI/validation implementations; their
    // installation and globals now belong to this application's mount lifetime.
    source=once(source,'window.OrderRepeatContract=','export let CODE1_UI,CODE1_ORDER_VALIDATION,CODE1_ORDER_ERRORS;\nexport function installRegularQuoteUI(researchEnvironment){'+environmentBindings+'\nwindow.OrderRepeatContract=');
    source=once(source,'const CODE1_UI =','CODE1_UI =');
    // A top-layer list cannot inherit a keyboard-driven change of the
    // dialog's origin. Notify it only after the shared owner has resized.
    source=once(source,'else revealFocusedControl(d);','else revealFocusedControl(d);d.dispatchEvent(new window.Event("order-modal-viewport"));');
    source=once(source,'const CODE1_ORDER_VALIDATION=','CODE1_ORDER_VALIDATION=');
    source=once(source,'const CODE1_ORDER_ERRORS=','CODE1_ORDER_ERRORS=');
    source=once(source,'if(!dialog.open)dialog.showModal();','if(!dialog.open){if(researchEnvironment)researchEnvironment.showModal(dialog);else dialog.showModal();}');
    source=once(source,'if(initialFocus){const t=','if(initialFocus&&(!researchEnvironment||researchEnvironment.canFocus())){const t=');
    source=once(source,"if(target?.isConnected&&(!parent||parent.contains(target)))target.focus({preventScroll:true});","if(target?.isConnected&&(!parent||parent.contains(target))&&(!researchEnvironment||researchEnvironment.canFocus()))target.focus({preventScroll:true});");
    source=once(source,'return {open,close,bind,requestClose,resize,sync:paintLock,','return {destroy(){version++;for(const dialog of [...entries.keys()].reverse())close(dialog,{immediate:true});cancelAnimationFrame(resizeFrame);},open,close,bind,requestClose,resize,sync:paintLock,');
    return once(source,'export {CODE1_UI,CODE1_ORDER_VALIDATION,CODE1_ORDER_ERRORS};','}\n');
  }
  if(path==='web/quote-mode-switch.mjs'){
    source=once(source,'다른 탭에서 입력이 변경되었습니다.','입력한 내용을 저장하지 못했어요. 견적을 다시 확인해 주세요.');
    source=source.replaceAll('다른 탭에서 상세 견적이 변경되었습니다.','상세 견적이 변경됐어요. 내용을 다시 확인해 주세요.');
    source=once(source,'export function bindQuoteModeSwitch({simple,dialog,trigger,shell,source,guard,saveCurrent,detailedStore,navigate,preference}){','export function bindQuoteModeSwitch({simple,dialog,trigger,shell,source,guard,saveCurrent,detailedStore,navigate,preference,researchEnvironment}){'+environmentBindings);
    // Ask the application to sign in before the switch can even inspect or
    // copy a member-only detailed draft.
    source=once(source,"error.hidden=true;option.checked=false;",`if(simple&&window.ORDER_APP_CONTEXT?.actor?.authenticated===false){
   researchEnvironment.requestDetailedLogin();return;
  }
  error.hidden=true;option.checked=false;`);
    // The redundant body trigger is hidden; the header owns visible mode
    // navigation. Both cancellation and a failed save return focus there.
    if(source.split('returnFocus:trigger').length!==3)throw Error('RESEARCH_QUOTE_MODE_FOCUS_SOURCE_MISMATCH');
    source=source.replaceAll('returnFocus:trigger',"returnFocus:(researchEnvironment?.externalHeader?document.body.ownerDocument.getElementById('research-order-trigger'):null)||trigger");
    // The regular module navigates to another document after a confirmed save.
    // In the retained app, finish that successful confirmation before routing.
    source=once(source,'if(active())navigate(!simple);','if(active()){if(researchEnvironment&&dialog.open)shell.close(dialog,{immediate:true});navigate(!simple);}');
    return once(source,'mountOrderMenu({simple,switchMode:()=>trigger.click()});','if(!researchEnvironment?.externalHeader)mountOrderMenu({simple,switchMode:()=>trigger.click()});');
  }
  if(path==='web/quantity-menu.mjs'){
    source=once(source,'export function bindQuantityMenu(root){','export function bindQuantityMenu(root,researchEnvironment){');
    source=once(source,"const document=root.ownerDocument,view=document.defaultView,menu=document.createElement('div');",`const document=researchEnvironment?.document??root.ownerDocument,view=researchEnvironment?.window??document.defaultView,menu=document.createElement('div');
 const toolbar=researchEnvironment?.toolbar;
 const listen=(target,type,action,capture=false)=>target.addEventListener(type,action,toolbar?{capture,signal:toolbar.signal}:capture);`);
    // Keyboard dismissal can pan the viewport without a window resize.
    // Reanchor visible unit and toolbar menus in their own portal space.
    source=once(source,' function highlight(next){',` const updateMenu=()=>{if(owner)view.requestAnimationFrame(()=>{if(owner)position();});};
 if(view.visualViewport){
  listen(view.visualViewport,'resize',updateMenu);
  listen(view.visualViewport,'scroll',updateMenu);
 }
 function highlight(next){`);
    source=once(source,"menu.id='order-quantity-menu'","menu.id=toolbar?.id??'order-quantity-menu'");
    source=once(source,"menu.setAttribute('aria-label','월 구매량 단위')","menu.setAttribute('aria-label',toolbar?.label??'월 구매량 단위');if(toolbar)menu.dataset.orderToolbarMenu=toolbar.motion??''");
    source=once(source,"document.body.append(menu)","(toolbar?.portal??document.body).append(menu)");
    source=once(source,"document.body.append(origin)","(toolbar?.portal??document.body).append(origin)");
    source=once(source,"origin.className='ui-fixed-origin'","origin.className=toolbar?'ui-fixed-origin order-toolbar-origin':'ui-fixed-origin'");
    source=once(source,"const placement=getMenuPlacement(rect,","if(toolbar)menu.style.setProperty('--order-toolbar-width',rect.width+'px');\n  const placement=getMenuPlacement(rect,");
    source=once(source,"'월 구매량 단위: '+label","(toolbar?.label??'월 구매량 단위')+': '+label");
    source=once(source,"node.id='order-unit-option-'+i","node.id=(toolbar?toolbar.id+'-option-':'order-unit-option-')+i");
    source=once(source,"function close({focus=false}={})","function close({focus=false,immediate=false}={})");
    source=once(source,"owner=null;menu.hidden=true;menu.replaceChildren();","owner=null;if(toolbar?.dismiss)toolbar.dismiss(menu,immediate);else{menu.hidden=true;menu.replaceChildren();}");
    source=once(source,"function open(choice,next){close();","function open(choice,next){close({immediate:true});");
    source=source.replace(/\b(root|menu|document|view)\.addEventListener\(/g,'listen($1,');
    source=once(source,"return {close,refresh()", "toolbar?.signal.addEventListener('abort',()=>{close({immediate:true});menu.remove();origin.remove();},{once:true});\n return {close,refresh()");
    return source;
  }
  if(path==='web/q4-review.mjs'){
    source=once(source,"$('q4-regular-scroll')?.addEventListener('scroll',",`$('q4-regular-dialog')?.addEventListener('order-modal-viewport',()=>{
 if(state.drop)positionQ4Dropdown();
 if(state.calendarOpen)positionCalendar();
});
$('q4-regular-scroll')?.addEventListener('scroll',`);
    source=once(source,'export function createQ4Review({bridge}){','export function createQ4Review({bridge,researchEnvironment=null}){'+environmentBindings);
    // A checkbox group requires one or more choices. ARIA has no required
    // state for role=group, and requiring each checkbox would mean all four.
    source=once(source,'연락 수단 ${requiredStar}</div>',
      '연락 수단 ${requiredStar}<span class="ui-feedback-sr">한 가지 이상 필수</span></div>');
    source=once(source,'aria-labelledby="${id}-label" aria-required="true" aria-invalid="${bad}"',
      'aria-labelledby="${id}-label" aria-invalid="${bad}"');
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
    // Share the regular choice error tokens and shake motion across the
    // direct, per-site and fixed schedule versions of the closure field.
    source=once(source,'function siteHolidayMark(i){',`function paintClosure(days,bad,note){
 const field=days.closest('.qa-closure-field');
 const newlyInvalid=bad&&field.dataset.error==='false';
 field.dataset.error=String(bad);
 for(const button of days.querySelectorAll('[data-day]'))button.setAttribute('aria-invalid',String(bad));
 note.classList.remove('ui-feedback-sr');
 note.textContent=bad?'매장 정기 휴무일을 선택해 주세요.':'';
 note.hidden=!bad;
 if(!bad)field.classList.remove('qa-shake');
 else if(newlyInvalid)shakeClosure(field);
}
function shakeClosure(field){
 if(!field||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 field.classList.remove('qa-shake');void field.offsetWidth;field.classList.add('qa-shake');
 field.addEventListener('animationend',()=>field.classList.remove('qa-shake'),{once:true});
}
function siteHolidayMark(i){`);
    for(const node of ['msg','note'])source=once(source,
      node+".textContent=dayBad?'매장 정기 휴무일을 선택해주세요.':'';"+node+".hidden=!dayBad;",
      'paintClosure(days,dayBad,'+node+');');
    // A shared closure issue can fail the allocation check before the
    // normal global holiday check runs. Reveal its actual editor then.
    source=once(source,"if(!first){if(isIndividual()&&siteMode(i)==='FIXED'",
      "if(!first){if(!isIndividual()&&state.mode!=='ONCE'&&!holidayComplete()){exposeHolidayInvalid();return;}if(isIndividual()&&siteMode(i)==='FIXED'");
    // When another control wins focus, also animate a visible closure
    // error. The existing holiday reveal owns its own scroll and motion.
    source=once(source,'if(!validateForSave())return;',`if(!validateForSave()){
   const root=$('q4-regular-fields');
   if(state.methodPending||root.querySelector('[data-qty][aria-invalid=true],[data-contact-owner][data-error=true]')){
     for(const field of root.querySelectorAll('.qa-closure-field[data-error=true]')){
       if(field.getClientRects().length&&!field.closest('.qa-shake'))shakeClosure(field);
     }
   }
   return;
  }`);
    // Distinguish an editor's provisional FLEX branch from a user choice.
    // Selecting any method (including FLEX) resolves this error in the draft.
    source=once(source,'const first=context.allocations[0],count=context.allocations.length;',
      "const first=context.allocations[0],count=context.allocations.length;state.methodPending=count===1&&!first.modeExplicit&&first.q4Review?.version!=='0460';");
    source=once(source,"stage:'INPUT',attempted:false,parentOpen:true,siteOpen:Math.max", "stage:'INPUT',attempted:Boolean(context.exposeMissing),parentOpen:true,siteOpen:Math.max");
    // In the missing-input preview only, start from the same draft as a
    // user who cleared the suggested single-site allocation. Never persist it.
    source=once(source,"bridge.allocationContext?.(context.line.id)||context});syncMonthlyFields();",
      "bridge.allocationContext?.(context.line.id)||context});if(context.previewMissing&&state.methodPending&&!first.monthlyPlanQty)monthlyEditor.set(first.locationId,'');syncMonthlyFields();");
    source=once(source,"choice('주문 방식',modeChoices,state.mode,'delivery')","choice('주문 방식',modeChoices,state.methodPending?'':state.mode,'delivery')");
    source=once(source,"if(k==='delivery'){state.mode=v;", "if(k==='delivery'){state.methodPending=false;state.mode=v;");
    source=once(source,"if(scroller)scroller.scrollTop=sc;",`if(state.methodPending&&state.attempted){
   const group=$('q4-regular-fields').querySelector('[data-section="delivery"] .qa-mode-choices');
   for(const button of group.querySelectorAll('button'))button.setAttribute('aria-invalid','true');
 }
 if(scroller)scroller.scrollTop=sc;`);
    source=once(source,'function validateForSave(){',`function validateForSave(){
 if(state.methodPending){
   state.attempted=true;render();
   $('q4-regular-fields').querySelector('[data-choice="delivery"]')?.focus();
   return false;
 }`);
    source=once(source,'JSON.stringify({allocations:values,preferredDates:state.preferredDates})',
      'JSON.stringify({allocations:values,preferredDates:state.preferredDates,methodPending:state.methodPending})');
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
    source=once(source,'class="qa-inline-error qa-error ui-feedback-sr" id="${id}-error" data-quantity-error=', 'class="qa-inline-error qa-error" id="${id}-error" data-quantity-error=');
    source=once(source," $('q4-regular-title').textContent=regularContext.line.housing+'번 · '+regularContext.line.size+' · '+state.pack+'구';",
      " const spec=[regularContext.line.housing+'번',regularContext.line.size,state.pack+'구'];\n $('q4-regular-title').innerHTML=spec.map(value=>'<span class=\"q4-spec-badge\">'+escapeHTML(value)+'</span>').join(' ');");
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
    // A shared delivery region has a scalar count, not one record per
    // store. Preserve the per-address limit and legacy migration verbatim.
    return once(source,'if(!countValid(value.siteCount))fail(',
      String.raw`if(!countValid(value.siteCount)&&!(value.regionsDiffer===false&&typeof value.siteCount==='string'&&/^[1-9]\d{2,4}$/.test(value.siteCount)))fail(`);
  }
  if(path==='web/simple-region-ui.mjs'){
    // A fixed top-layer popover and a scrolling input move on different frames
    // during an iOS keyboard pan. Keep touch lists inside their own combobox.
    // Only the available height needs JS. Desktop keeps its top-layer menu.
    source=once(source,' function placeOpenMenu(f){',` const touch=view.matchMedia?.('(any-pointer:coarse)')?.matches;
 const form=host.closest('#order-app-quote');
 function clearRoom(){form?.style.removeProperty('--region-room');}
 on(host,'focusout',event=>{if(!host.contains(event.relatedTarget))clearRoom();});
 function placeOpenMenu(f){
  if(touch)f.popup.removeAttribute('popover');`);
    source=once(source,"const native=typeof popup.showPopover==='function';","const native=!touch&&typeof popup.showPopover==='function';");
    source=once(source,'if(native)popup.showPopover();else doc.body.append(popup);','if(native)popup.showPopover();else if(!touch)doc.body.append(popup);');
    source=once(source,'if(native)popup.hidePopover();else f.wrap.append(popup);','if(native)popup.hidePopover();else if(!touch)f.wrap.append(popup);');
    source=once(source,'if(destroyed)return;generation++;close','if(destroyed)return;generation++;clearRoom();close');
    source=once(source,'const position=()=>{\n   const rect=control.getBoundingClientRect(),viewport=menuViewport(view);',`const position=event=>{
   const viewport=menuViewport(view);
   if(event?.type==='resize'&&viewport.height>=view.innerHeight-1)clearRoom();
   let rect=control.getBoundingClientRect();
   if(touch&&(!event||event.type==='resize'||event.target===view.visualViewport)){
    const scroller=doc.scrollingElement;
    const delta=Math.min(rect.top-viewport.top-8,rect.bottom+116-viewport.top-viewport.height);
    if(scroller&&delta>0){
     const missing=delta+scroller.scrollTop+scroller.clientHeight-scroller.scrollHeight;
     if(form&&missing>0)form.style.setProperty('--region-room',Math.ceil(missing+(parseFloat(form.style.getPropertyValue('--region-room'))||0))+'px');
     scroller.scrollTop+=Math.ceil(delta);
     rect=control.getBoundingClientRect();
    }
   }`);
    source=once(source,'popup.style.width=Math.min(rect.width,viewport.width-16)',`if(touch){
    const room=viewport.top+viewport.height-rect.bottom-13;
    popup.style.maxHeight=Math.max(44,Math.min(190,Math.floor(room)))+'px';
    return;
   }
   popup.style.width=Math.min(rect.width,viewport.width-16)`);
    // A failed submit can focus the invalid field itself. Only a user edit or
    // list opening suspends the error paint. The missing value stays invalid.
    source=once(source,'function paint(){',`let exposed=false;
  for(const field of Object.values(fields)){
    const begin=()=>{field.control.dataset.error='false';};
    on(field.input,'pointerdown',begin);
    on(field.input,'click',begin);
    on(field.input,'blur',paint);
  }
  function paint(){`);
    source=once(source,'openLevel=level;', "openLevel=level;f.control.dataset.error='false';");
    source=once(source,'if(notifyChange)notify();','if(notifyChange){paint();notify();}');
    source=once(source,'host.dataset.editing=String(editing());',`for(const field of Object.values(fields)){
    const missing=exposed&&!field.wrap.hidden&&field.control.dataset.selected!=='true';
    field.control.dataset.error=String(missing&&!field.composing);
    field.input.setAttribute('aria-invalid',String(missing));
  }
  if(exposed&&fields.root.control.dataset.selected==='true'&&(direct||fields.leaf.control.dataset.selected==='true'))exposed=false;
  host.dataset.editing=String(editing());`);
    return once(source,'const api=Object.freeze({setValue,setLabel,close,inspect,destroy});',
      "const api=Object.freeze({reveal(){exposed=true;paint();return host.querySelector('input[aria-invalid=true]:not(:disabled)');},setValue,setLabel,close,inspect,destroy});");
  }
  if(path==='web/simple-quote-ui.mjs'){
    source=once(source,'max="500" step="1"','max="99999" step="1" aria-describedby="err-q3"');
    source=once(source,'maxDigits:3,min:1,max:500','maxDigits:5,min:1,max:get().regionsDiffer?500:99999');
    source=once(source,'function growSites(next,count){while',`function growSites(next,count){
   if(!next.regionsDiffer||count>500)return;
   while`);
    const increment=source.match(/\$\('add-site'\)\.onclick=\(\)=>\{[\s\S]*?\n  \};/);
    if(!increment||!increment[0].includes("bridge.guard('simple-site-add')"))throw Error('SIMPLE_SITE_ACTION_CHANGED');
    source=once(source,increment[0],"$('add-site').onclick=bridge.addSite;");
    source=once(source,'function activeRegions(){',`function revealRegions(){
   const missing=activeRegions().map(owner=>owner.reveal()).find(Boolean);return missing;
  }
  function activeRegions(){`);
    source=once(source,"bridge.error('err-q3','사업장 수와 지역을 확인해 주세요.');focusQ3();","revealRegions()?.focus({preventScroll:true});");
    // Blur precedes a pointer click. Restoring the saved count here would
    // turn a cleared field into a valid submission while the user is tapping.
    source=once(source,'function finishCount(){','function finishCount(event){');
    source=once(source,"if(parsed.value===''){numeric.replace(field,get().siteCount,{history:'append'});notify();",
      "if(parsed.value===''){field.setAttribute('aria-invalid','true');if(!event)focusQ3();notify();");
    source=once(source,"function focusQ3(){",`function focusQ3(){
  const count=$('simple-site-count');
  if(!numeric.inspect().valid||numeric.read(count).value!==get().siteCount){
   count.setAttribute('aria-invalid','true');bridge.error('err-q3','사업장 수를 확인해 주세요.');count.focus();return;
  }
  const missing=revealRegions();if(missing){missing.focus({preventScroll:true});return;}`);
    source=once(source,'focusDraft,focusQ3,hasDraft:', 'focusDraft,focusQ3,revealRegions,hasDraft:');
    source=once(source,"next.regionsDiffer=event.target.checked;if(next.regionsDiffer){",`next.regionsDiffer=event.target.checked;
   const countField=$('simple-site-count'),count=numeric.read(countField);
   if(!count.valid||!count.value||!numeric.inspect().valid){
    event.target.checked=get().regionsDiffer;finishCount();countField.focus();return;
   }
   if(next.regionsDiffer&&Number(count.value||next.siteCount)>500){
    event.target.checked=false;bridge.error('err-q3','지역별 입력은 500곳까지 가능해요.');countField.focus();return;
   }
   if(!next.regionsDiffer&&count.valid&&Number(count.value)>500)next.siteCount=count.value;
   bridge.error('err-q3','');countField.setAttribute('aria-invalid','false');
   if(next.regionsDiffer){`);
    // The shared field and site 1 represent one address. Keep its controller
    // alive across both layouts so partial queries and IME state stay local.
    source=once(source,'bridge.expandKnownSites(next);',`
    const view=regionOwners.get('shared').inspect();
    if(!view.editing&&!view.composing&&!next.sharedRegion&&!next.sharedRegionSelection&&!next.sites.length)bridge.expandKnownSites(next);
    `);
    source=once(source,'growSites(next,Number(next.siteCount));write(next);',`growSites(next,Number(next.siteCount));
   const first=next.sites[0];
   if(first){
    if(next.regionsDiffer&&(next.sharedRegion||next.sharedRegionSelection)){
     first.region=next.sharedRegion;first.regionSelection=next.sharedRegionSelection;
    }else{
     next.sharedRegion=first.region;next.sharedRegionSelection=first.regionSelection;
    }
   }
   write(next);`);
    source=once(source,'next.sharedRegion=selectionText(selection);',`next.sharedRegion=selectionText(selection);
     if(next.regionsDiffer&&next.sites[0]){
      next.sites[0].region=next.sharedRegion;next.sites[0].regionSelection=selection;
     }`);
    // Keep saved row IDs on a fresh multi-site mount. Toggling in place
    // retains the existing input, label and aria-controls relationships.
    source=once(source,"idPrefix:key==='shared'?'simple-region':'simple-site-'+key",
      "idPrefix:host.dataset.simpleSiteRegionHost?'simple-site-'+host.dataset.simpleSiteRegionHost:'simple-region'");
    source=once(source,'value.sites.map(site=>regionOwners.get(site.id))',"value.sites.map((site,index)=>regionOwners.get(index?site.id:'shared'))");
    source=once(source,`shared.hidden=value.regionsDiffer;regionOwner(shared,'shared',bridge.businessName(value.sites.length===1?value.sites[0].id:'')||'사업장 1',value.sharedRegionSelection,value.sharedRegion);
  const sites=$('simple-site-regions');sites.hidden=!value.regionsDiffer;const ids=new Set(value.sites.map(site=>site.id));`,`
  const first=value.regionsDiffer?value.sites[0]:null,others=value.sites.slice(1);
  if(first)shared.dataset.simpleSiteRegionHost=first.id;else delete shared.dataset.simpleSiteRegionHost;
  const label=bridge.businessName(first?.id||(value.sites.length===1?value.sites[0].id:''))||'사업장 1';
  regionOwner(shared,'shared',label,first?first.regionSelection:value.sharedRegionSelection,first?first.region:value.sharedRegion);
  const sites=$('simple-site-regions');sites.hidden=!value.regionsDiffer||!others.length;const ids=new Set(others.map(site=>site.id));`);
    source=once(source,'value.sites.forEach((site,index)=>{','others.forEach((site,index)=>{');
    source=once(source,"bridge.businessName(site.id)||'사업장 '+(index+1)","bridge.businessName(site.id)||'사업장 '+(index+2)");
    source=once(source,String.raw`if(!/^[1-9]\d{0,2}$/.test(value)||Number(value)>500){$('simple-site-count').setAttribute('aria-invalid','true');bridge.error('err-q3','사업장 수를 확인해 주세요.');`,
      String.raw`if(!/^[1-9]\d{0,4}$/.test(value)||(get().regionsDiffer&&Number(value)>500)){$('simple-site-count').setAttribute('aria-invalid','true');bridge.error('err-q3',get().regionsDiffer&&Number(value)>500?'지역별 입력은 500곳까지 가능해요.':'사업장 수를 확인해 주세요.');`);
    source=once(source,String.raw`/^[1-9]\d{0,2}$/.test(parsed.value)&&Number(parsed.value)<=500`,
      String.raw`/^[1-9]\d{0,4}$/.test(parsed.value)&&(!get().regionsDiffer||Number(parsed.value)<=500)`);
    source=once(source,'export function createSimpleQuoteUI({bridge}){','export function createSimpleQuoteUI({bridge,researchEnvironment=null}){'+environmentBindings);
    source=once(source,"dateLocalValue=value||'';if(result?.source==='calendar')",
      "dateLocalValue=value||'';if(value&&get().orderKind)bridge.error('err-q4','');if(result?.source==='calendar')");
    // Native removal blurs a focused site count after the workspace has released its validators.
    source=once(source,"$('simple-site-count').addEventListener('blur',()=>finishCount());","$('simple-site-count').addEventListener('blur',finishCount);");
    source=once(source,'return Object.freeze({render,resetLocal,',"return Object.freeze({destroy(){$('simple-site-count')?.removeEventListener('blur',finishCount);paintPeriod?.destroy();resetLocal();numeric?.destroy();},render,resetLocal,");
    return source;
  }
  if(path==='web/storage.mjs'){
    source=once(source,'const partition=document.documentElement.dataset.r3QuotePartition;','const partition=options.partition??document.documentElement.dataset.r3QuotePartition;');
    source=once(source,"const privateKey='order_ia_r3_quote_v1_'+partition+'_'+mode;","const privateKey=(options.keyPrefix??'order_application_quote_v1_')+partition+'_'+mode;");
    return source;
  }
  // Keep the exact contact modules, changing only the resource address of their
  // already-validated IANA reference. No validator or input behavior is replaced.
  if(path==='web/contact-ui.mjs'){
    source=once(source,"'/ia/r3-product/assets/iana-reference.json'",ianaTransportExpression);
    // A full application installs its reusable contact owner before importing
    // quote modules. Keep that owner and its active field/proof controllers.
    source=once(source,'window.OrderPhone=createOrderPhoneAdapter();','if(!(window.OrderPhone&&window.OrderEmail&&window.OrderEmailDomain&&window.OrderEmailUI)){\nwindow.OrderPhone=createOrderPhoneAdapter();');
    return source+'\n}\n';
  }
  return source;
}

/** The regular app owns these view bodies/dialogs; the application owns header. */
export function getResearchQuoteMarkup(){
  let body=quoteInputMarkup(quoteTemplate).split('<body>')[1]?.split('</body>')[0];
  if(!body||body.split('<header class="header">').length!==2)throw Error('RESEARCH_QUOTE_TEMPLATE_MISMATCH');
  const from=body.indexOf('<header class="header">'),to=body.indexOf('</header>',from);
  if(to<0)throw Error('RESEARCH_QUOTE_TEMPLATE_HEADER_MISMATCH');
  body=body.slice(0,from)+body.slice(to+'</header>'.length);
  body=once(body,'<label for="address-query" class="ui-field-title">소재지 검색</label>','');
  body=once(body,'<input id="address-query"','<input id="address-query" aria-label="소재지 검색"');
  body=once(body,'<div id="address-results"', '<div id="address-dropdown" hidden><div id="address-results"');
  body=once(body,'id="address-next-page" hidden>주소 더 보기</button>', 'id="address-next-page" hidden>주소 더 보기</button></div>');
  body=once(body,'<button id="q3-address-slot"', '<a id="q3-view-map" target="_blank" rel="noopener noreferrer" aria-label="카카오맵에서 보기 (새 창)" hidden>카카오맵에서 보기</a><button id="q3-address-slot"');
  body=once(body,'간편·상세 견적은 모드별로 최근 작성한 내용 하나씩 저장됩니다.','간편 견적과 상세 견적은 각각 마지막으로 작성한 내용만 저장돼요.');
  body=once(body,'<script type="module" src="/main.mjs"></script>','');
  body=once(body,'id="site-email" placeholder="my@order.ooo"','id="site-email" placeholder="example@order.ooo"');
  body=once(body,'<p id="site-editor-error"',`<label hidden class="q4-check-row" id="site-directory-choice"><input type="checkbox" id="site-save-directory" aria-describedby="site-directory-error"><span class="q4-check-icon" aria-hidden="true">✓</span><span class="q4-check-copy">내 사업장에 저장</span></label><p id="site-directory-error" class="ui-field-error" role="alert" hidden></p><p id="site-editor-error"`);
  body=once(body,'이 납품 조건을 삭제할까요?','이 납품 조건 연결을 해제할까요?');
  body=once(body,'해당 사업장의 납품 조건만 삭제됩니다.<br>삭제한 경우 다시 설정해야 합니다.','해당 사업장의 납품 조건 연결만 해제됩니다.<br>다시 연결하려면 납품 조건을 설정해 주세요.');
  body=once(body,'id="q4-delete-commit">삭제</button>','id="q4-delete-commit">해제</button>');
  if(/<script\b|<iframe\b/i.test(body))throw Error('RESEARCH_QUOTE_EXECUTABLE_TEMPLATE');
  return body;
}

export function getResearchQuoteStyleSource(path,source){
  if(!['web/styles.css','web/date-field.css','web/spinning-counter.css'].includes(path))return source;
  // @scope preserves complex selectors, keyframes and media queries without a
  // lossy selector parser, and confines the regular form's tokens to its root.
  const css=source.replace(/:root\b/g,':scope').replace(/(^|[},\s])(?:html|body)(?=[\s,.#[:{>+~])/g,'$1:scope');
  const calendarHeading=css.replaceAll('.qa-calendar-heading strong','.qa-calendar-heading :is(strong,h2)');
  const headingReset=path==='web/date-field.css'?'\n[data-consult-calendar-scope] .qa-calendar-heading h2{margin:0}':'';
  const scope=path==='web/spinning-counter.css'?'[data-research-quote]':'[data-research-quote], [data-consult-calendar-scope]';
  return '@scope ('+scope+'){\n'+calendarHeading+headingReset+'\n}\n';
}

// Filter in place. A checked site in another folder is still selected, and
// the existing bridge owns loading, revalidation and quantity preservation.
function attachSavedFolderView(picker,env,mountFilter){
  const {dialog}=picker,doc=dialog.ownerDocument;
  const list=dialog.querySelector('.qa-copy-targets'),manage=dialog.querySelector('a.ui-copy-action');
  const heading=dialog.querySelector('.qa-copy-target-heading');
  if(heading){heading.hidden=true;heading.textContent='';}
  list.setAttribute('role','group');list.setAttribute('aria-label','저장된 사업장 목록');
  list.classList.add('directory-sites');
  const svg=(path,size)=>{
    const el=doc.createElementNS('http://www.w3.org/2000/svg','svg');
    for(const [key,value] of Object.entries({viewBox:'0 0 20 20',width:size,height:size,fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))el.setAttribute(key,value);
    const line=doc.createElementNS(el.namespaceURI,'path');line.setAttribute('d',path);el.append(line);
    return el;
  };
  manage.className='directory-link';
  manage.append(svg('M4 16 16 4M5 4h11v11',14));
  manage.removeAttribute('target');
  manage.href='/ia?view=research-r3&screen=store-settings&state=list';
  manage.addEventListener('click',event=>{
    event.preventDefault();
    if(!dialog.open||picker.trigger.disabled||dialog.classList.contains('is-closing'))return;
    // Wait for the native modal to exit before entering the full page.
    dialog.addEventListener('close',()=>{
      if(picker.trigger.isConnected&&!dialog.open)env.openBusinessDirectory();
    },{once:true});
    dialog.querySelector('[data-copy-cancel]').click();
  });
  const simple=env.document.documentElement.dataset.r3QuoteMode==='simple';
  const header=doc.createElement('div'),box=doc.createElement(simple?'div':'label');
  header.className='directory-toolbar';box.className='directory-scope';
  const scope=doc.createElement('select');scope.setAttribute('aria-label',simple?'사업장 분류':'사업장 폴더');
  const counter=doc.createElement('span');counter.className='directory-count';counter.setAttribute('aria-live','polite');
  const advance=simple?null:doc.createElement('button');
  function scrollHint(){
    if(!advance)return;
    advance.hidden=list.scrollHeight<=list.clientHeight+1;
    const end=list.scrollTop+list.clientHeight>=list.scrollHeight-2;
    advance.setAttribute('aria-label',end?'처음 사업장 보기':'다음 사업장 보기');
    advance.dataset.end=String(end);
  }
  box.append(svg('M2 5a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5ZM2 8h16',18),scope);
  header.append(box,counter);list.before(header);
  if(advance){
    box.append(svg('m5 8 5 5 5-5',14));
    advance.type='button';advance.className='directory-next';
    advance.append(svg('m5 8 5 5 5-5',18));header.append(advance);
    list.addEventListener('scroll',scrollHint,{passive:true});
    advance.onclick=()=>{
      if(advance.dataset.end==='true')list.scrollTop=0;
      else list.scrollTop+=Math.max(50,list.clientHeight-58);
      scrollHint();
    };
  }
  let release;
  const unmount=()=>{release?.();release=null;};
  dialog.addEventListener('close',()=>{if(!dialog.open)unmount();});
  env.window.addEventListener('pagehide',unmount);
  const selected=()=>{counter.textContent=list.querySelectorAll('input:checked').length+'개 선택';};
  const option=(value,label)=>{
    const node=doc.createElement('option');node.value=value;node.textContent=label;scope.append(node);
  };
  const filter=()=>{
    for(const row of list.querySelectorAll('[data-directory-folder]'))
      row.hidden=scope.value!=='*'&&scope.value!=='f:'+row.dataset.directoryFolder;
    list.scrollTop=0;scrollHint();
  };
  scope.addEventListener('change',filter);list.addEventListener('change',selected);
  return {
    reset(){unmount();header.hidden=true;scope.replaceChildren();counter.textContent='';list.scrollTop=0;},
    refresh(){
      const rows=list.querySelectorAll('[data-directory-folder]'),folders=new Map();
      for(const row of rows){
        const path=row.dataset.directoryFolder;
        folders.set(path,(folders.get(path)||0)+1);
        if(path){
          const folder=doc.createElement('span');folder.className='directory-prefix';folder.textContent=path+' / ';
          row.querySelector('strong').prepend(folder);
        }
      }
      header.hidden=rows.length<2&&!rows[0]?.dataset.directoryFolder;
      option('*',(simple?'전체':'전체 폴더')+' ('+rows.length+')');
      for(const [folder,n]of folders)option('f:'+folder,(folder||'미분류')+' ('+n+')');
      if(simple&&!header.hidden)release=mountFilter(scope);
      selected();filter();
      if(advance)env.requestAnimationFrame(scrollHint);
    }
  };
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
  // Carry only the folder label into each existing checkbox. Keep the
  // same read, record IDs, selection and transactional draft owner.
  const rows=browserFunction(mountSavedBusinessPicker);
  const insertion=/list\s*\.\s*append\(\s*label\s*\)/g;
  if([...rows.matchAll(insertion)].length!==1)throw Error('RESEARCH_DIRECTORY_ROW_CHANGED');
  const selector=rows.replace(insertion,match=>"label.dataset.directoryFolder=record.profile.folder||'';"+match);
  return `export const createQuoteDraftSync=${browserFunction(createQuoteDraftSync)};
export function mountSavedBusinessPicker(app,researchEnvironment,mountFilter){${environmentBindings}
  const picker=(${selector})(app);
  if(!picker)return picker;
  const folderView=(${browserFunction(attachSavedFolderView)})(picker,researchEnvironment,mountFilter);
  const detailed=document.documentElement.dataset.r3QuoteMode==='detailed';
  const open=picker.trigger.onclick,status=picker.dialog.querySelector('[role=status]');
  const guide=['견적에 사용할 사업장을 선택해 주세요.','이미 불러온 사업장은 최신 정보로 갱신하며,','납품 수량과 일정은 유지됩니다.'];
  const clearGuide=()=>status.removeAttribute('data-directory-guide');
  picker.dialog.querySelector('[data-copy-apply]').addEventListener('click',clearGuide);
  picker.trigger.onclick=async()=>{
    clearGuide();folderView.reset();
    await open();
    if(!picker.dialog.open)return;
    folderView.refresh();
    if(!detailed&&picker.dialog.querySelector('[data-directory-folder]'))status.textContent='';
    if(detailed&&status.textContent===guide.join(' ')){
      status.dataset.directoryGuide='';status.textContent=guide.join('\\n');
    }
  };
  return picker;
}
export function mountQuoteDraftSync(app,researchEnvironment){${environmentBindings}
  return (${browserFunction(mountQuoteDraftSync)})(app,options=>createQuoteDraftSync({...options,syncAccordion:false}),${browserFunction(mountQuoteSaveNotice)});
}\n`;
}
