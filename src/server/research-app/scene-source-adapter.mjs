import {consultationDate} from './consultation-calendar.mjs';
import {browserFunction} from '../browser-source.mjs';
import {playQuoteCompletion} from './quote-completion.mjs';
import {researchOnboardingSource} from './onboarding-polish.mjs';
import {researchPassesSource,researchDeliveryPassSource} from './passes-source.mjs';
import {researchBusinessClassificationSource} from './business-classification-source.mjs';

/** Composition seams only. Released renderers, event bodies and motions stay
 * sealed; the single app header owns its brand controller for its whole life. */
const once=(source,before,after)=>{if(source.split(before).length!==2)throw Error('RESEARCH_SCENE_SOURCE_CHANGED:'+before.slice(0,80));return source.replace(before,after);};
export function researchBusinessFieldCopy(source){
  return source.replaceAll('사업자등록번호 10자리를 확인해 주세요.','사업자등록번호를 확인해 주세요')
    .replaceAll('사업자등록번호를 확인해 주세요.','사업자등록번호를 확인해 주세요')
    .replaceAll('사업자등록증의 상호를 확인해 주세요.','사업자등록증의 상호를 확인해 주세요');
}
export function researchSceneSource(screen,source){
  if(screen==='product'){
    source=researchDeliveryPassSource(source);
    // Project the committed product responses into the research sale surface.
    // The canonical owner keeps validation, quote revisions and retry keys.
    source=once(source,'observePurchases(result=>{offers=result.offers||[];', 'observePurchases(result=>{offers=result.offers||[];api.purchaseView?.offers(offers,result.capabilities);');
    source=once(source,"loaded=false;form.inert=true;recalc();", "loaded=false;form.inert=true;api.purchaseView?.loading();recalc();");
    source=once(source,"quote=result;unit.value=String(result.unitPrice);","quote=result;api.purchaseView?.confirm(result);unit.value=String(result.unitPrice);");
    source=once(source,"requestEpoch++;quote=null;const offer=selected();","requestEpoch++;quote=null;const offer=selected();api.purchaseView?.select(offer);");
    source=once(source,"order=result.items.find(item=>item.id===adapter.selectedPurchaseId);if(!order){setStatus(status,'주문을 먼저 선택해 주세요.');", "order=result.items.find(item=>item.id===adapter.selectedPurchaseId);api.purchaseView?.order(order);if(!order){setStatus(status,'주문을 먼저 선택해 주세요.');");
    source=once(source,"order=result.item;render();setStatus(status,'결제 결과를 확인했어요.');","order=result.item;render();api.purchaseView?.order(order);setStatus(status,'결제 결과를 확인했어요.');");
    // The owner's API, capabilities and mutation guards remain sealed. The
    // current order pages inject the same presentation used in the member UI.
    const controls=source.match(/      const sync=\(\)=>\{const item=current\(\),actions=allowed\(item\);section\.hidden=!orders\.length;[^]*?select\.value=selected;sync\(\);\};/g);
    if(controls?.length!==1)throw Error('RESEARCH_ORDER_CONTROLS_SOURCE_CHANGED');
    source=once(source,controls[0],
      '      const {sync,render}=api.customerView?.controls?.(()=>{const item=current();return {item,orders,actions:allowed(item)};})||(()=>{\n'+
      controls[0]+'\n        return {sync,render};\n      })();');
    source=once(source,"form.inert=true;select.value='';documents.hidden=true;","api.customerView?.loading?.();form.inert=true;select.value='';documents.hidden=true;");
    // For every product scene (including newly inserted controls) use the
    // shared centered press. Keep field sync and the form controllers intact.
    const binding=source.match(/    const magnetic=new WeakMap\(\);\n    const mountButtons=scope=>[^\n]+\n    const applyShared=scope=>\{mountButtons\(scope\);/g);
    if(binding?.length!==1||!binding[0].includes('window.OrderMagneticAction(button,'))throw Error('RESEARCH_PRODUCT_BUTTON_SOURCE_CHANGED');
    source=once(source,binding[0],'    const applyShared=scope=>{');
  }
  if(screen==='onboarding')return researchOnboardingSource();
  if(screen==='quoteWait'){
    const mount="    const runner=mountScene(host,montages,createWait,(phase,data)=>{";
    source=once(source,mount,`    const title=host.querySelector('h1'),pending=[...title.childNodes];
    let failed=false;
`+mount+`
      const stopped=phase==='offline'||phase==='error';
      if(failed!==stopped){
        failed=stopped;
        if(failed)title.replaceChildren('납품가를',host.ownerDocument.createElement('br'),'비교하지 못했어요');
        else title.replaceChildren(...pending);
      }`);
    const terminal=source.match(/    if\(state==='complete'\)\{\n      runner\.stop\('complete'\);[\s\S]*?\n    }\n    else \{start\(/g);
    if(terminal?.length!==1)throw Error('RESEARCH_WAIT_COMPLETION_SOURCE_CHANGED');
    source=once(source,terminal[0],`    function finish(target,preview=false){
      const id=serial;
      terminalPlayer=(${browserFunction(playQuoteCompletion)})(root,host,montages.complete,()=>{
        if(!ended&&serial===id)api.select?.('quote-result',target);
      },preview);
    }
    if(state==='complete'){runner.stop('complete');finish('saving',true);}
    else {start(`);
    source=once(source,"if(!ended && id===serial && result)api.select?.('quote-result',result.canView===true?'saving':'locked');",
      "if(!ended&&id===serial&&result)finish(result.canView===true?'saving':'locked');");
  }
  if(screen==='business'){
    source=researchBusinessFieldCopy(researchBusinessClassificationSource(source));
    source=once(source,
    "for(const element of root.children)if(element!==panel&&!['STYLE','SCRIPT'].includes(element.tagName)){background.set(element,element.inert);element.inert=true;}",
    // The authored sheet used to be a direct child. In the application it is
    // nested inside the retained scene. Lock sibling branches, never the
    // sheet's own ancestors, and restore every previous inert value on close.
    "for(let branch=panel,boundary=root.closest('#order-single')||root;branch&&branch!==boundary;branch=branch.parentElement)for(const element of branch.parentElement?.children||[])if(element!==branch&&!['STYLE','SCRIPT'].includes(element.tagName)){background.set(element,element.inert);element.inert=true;}");
  }
  if(['navigation','consultation','profileNotice'].includes(screen)){
    source=researchPassesSource(source);
    // Retain the original scene renderer and selection-only review wiring.
    // Both protected surfaces mount the same product-owned controller.
    const at=source.indexOf("R.push({id:'drawer',"),start=source.indexOf('mount(root,s,api){',at);
    const end=source.indexOf('\n}});\n})(window);',start);
    if(at<0||start<at||end<=start)throw Error('RESEARCH_SCENE_SOURCE_CHANGED:drawer');
    source=once(source,source.slice(start,end+2),`mount(root,s,api){
  roleLinks(root,api.signal,api);
  if(api.mode!=='product'&&typeof api.consultation?.load!=='function')consultationSelection(root,s,api.signal);
  return api.mountConsultation(root,s,api);
}`);
  }
  if(screen==='consultation'){
    const start=';(function consultationDate(env, root, source) {';
    const end='})(new AbortController().signal,document.querySelector("#order-single"),';
    if(source.split(start).length!==2||source.split(end).length!==2||source.indexOf(end)<source.indexOf(start))
      throw Error('RESEARCH_SCENE_SOURCE_CHANGED:consultationDate');
    // Keep the released holiday projection and the retained-page lifecycle.
    source=once(source,source.slice(source.indexOf(start),source.indexOf(end)+end.length),`;(function bindResearchConsultationDate(mountDate,source){
 const module=window.ORDER_DESIGN_MODULES.find(item=>item.id==='drawer');
 if(!module||typeof module.mount!=='function')throw Error('CONSULTATION_DATE_MODULE_MISSING');
 const mount=module.mount;
 module.mount=function(root,state,api){
  const controller=new AbortController();let dispose;
  try{dispose=mount.call(this,root,state,api);mountDate(controller.signal,root,source);}
  catch(error){controller.abort();dispose?.();throw error;}
  return()=>{controller.abort();dispose?.();};
 };
})(${browserFunction(consultationDate)},`);
  }
  if(['adminCommon','adminLoading'].includes(screen)){
    source=once(source,'const registry=window.ORDER_DESIGN_MODULES.find(item=>item.id===api.screen);','const registry=api.module||window.ORDER_DESIGN_MODULES.find(item=>item.id===api.screen);');
    // A research transport still implements the original product contracts.
    // Layout persistence belongs to that adapter, not the old QA host callback.
    source=once(source,"const review=Boolean(adapter?.fixture)||api.mode!=='product';","const review=api.mode!=='product';");
  }
  return source;
}
