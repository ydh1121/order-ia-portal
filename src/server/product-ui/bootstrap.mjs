import {installModalScroll,modalScrollCss} from './modal-scroll.mjs';
import {mountSelectionControls,selectionControlsCss,directionalControlsCss} from './selection-controls.mjs';
import {browserFunction} from '../browser-source.mjs';
import {createCommonMotion,createCommonControlPaint} from '../r3-common-motion.mjs';
import {createScrollMotion} from '../order-engine/browser/bottom-sheet.mjs';
import {installProductAdminMotion,productAdminMotionCss} from '../product-admin-motion.mjs';
import {installProductWorkflowMotion,productWorkflowMotionCss} from '../product-workflow-motion.mjs';
import {mountAsyncMotion,asyncMotionCss} from '../r3-async-motion.mjs';
import {createEvidenceEditor} from '../r3-evidence-client.mjs';

// Both real product documents and review artifact documents install this exact
// bundle. A review host never installs it or owns any application module.
let bootstrap;
export function productUiScriptParts(){
 const definitions=factories=>Object.entries(factories).map(([key,fn])=>key+':'+browserFunction(fn)).join(',');
 // The role page consumes the same serialized motion without installing the other factories.
 return [
  '('+browserFunction(installProductUiRegistry)+')(window,{'+definitions({modalScroll:installModalScroll,selections:mountSelectionControls,controlPaint:createCommonControlPaint})+',common:',
  browserFunction(createCommonMotion),
  ','+definitions({scroll:createScrollMotion,admin:installProductAdminMotion,workflow:installProductWorkflowMotion,async:mountAsyncMotion,evidence:createEvidenceEditor})+'});'
 ];
}
export function getProductUiBootstrap(){
 if(bootstrap)return bootstrap;
 return bootstrap={script:productUiScriptParts().join(''),css:selectionControlsCss+directionalControlsCss+asyncMotionCss+productAdminMotionCss+productWorkflowMotionCss+modalScrollCss};
}

export function installProductUiRegistry(win=window,factories={}){
 if(win.ORDER_PRODUCT_UI)return win.ORDER_PRODUCT_UI;
 // Installers are synchronous: authored modules can use all features during
 // their first mount, including inline account panels and authentication.
 const releaseModalScroll=factories.modalScroll?.(win.document);
 const disposeSelections=factories.selections?.(win.document);
 const controlPaint=factories.controlPaint?.(win.document);
 win.ORDER_COMMON_MOTION=factories.common?.(win,controlPaint)||win.ORDER_COMMON_MOTION;
 factories.admin?.(win,controlPaint,factories.scroll?.(win));
 win.ORDER_ASYNC_MOTION={mount:factories.async};
 win.ORDER_EVIDENCE_EDITOR=factories.evidence;
 factories.workflow?.(win);
 const roots=new WeakMap(),active=new Set();
 const disposeValue=value=>{if(typeof value==='function')value();else value?.destroy?.();};
 function mount(module,root,state,api={}){
  if(!root||typeof module?.mount!=='function')return null;
  const previous=roots.get(root);
  // A transport adapter can wrap a canonical module. Re-entering that wrapper
  // stays within the same lifetime instead of creating a second motion owner.
  if(previous?.mounting)return module.mount(root,state,{...api,signal:previous.controller.signal,motion:previous.motion,commonMotion:win.ORDER_COMMON_MOTION});
  if(previous&&previous.module===module&&previous.state===state&&previous.adapter===api.adapter)return previous.dispose;
  previous?.dispose();
  const controller=new win.AbortController();
  const motion=win.ORDER_ASYNC_MOTION.mount?.(root,{source:api.mode==='product'?'server':'qa-fixture'});
  const record={module,state,adapter:api.adapter,controller,motion,mounting:true,closed:false,canonical:null,workflow:null,dispose:null};
  const adapter=api.adapter||win.ORDER_APP_ADAPTER;
  const mountedApi={...api,adapter,consultation:api.consultation||adapter?.consultation,screen:api.screen||module.id,signal:controller.signal,motion,commonMotion:win.ORDER_COMMON_MOTION};
  const dispose=()=>{
   if(record.closed)return;record.closed=true;controller.abort();
   try{disposeValue(record.canonical);}finally{
    try{disposeValue(record.workflow);}finally{motion?.destroy?.();roots.delete(root);active.delete(record);api.signal?.removeEventListener('abort',dispose);}
   }
  };
  // Retained account-stack pages can invalidate their canonical data without
  // rebuilding the DOM or creating a second set of motion owners.
  dispose.refresh=()=>!record.closed&&record.canonical?.refresh?.()===true;
  record.dispose=dispose;roots.set(root,record);active.add(record);
  if(api.signal?.aborted){dispose();return dispose;}
  api.signal?.addEventListener('abort',dispose,{once:true});
  try{
   record.canonical=module.mount(root,state,mountedApi);
   record.mounting=false;
   // Admin helpers are owned by the authored admin module. Workflow.mount is
   // idempotent for a root, so its authored and registry entrypoints share one
   // controller. Common document listeners are never destroyed per root.
   record.workflow=win.ORDER_WORKFLOW_MOTION?.mount?.(root,{screen:mountedApi.screen,state,api:mountedApi,adapter:mountedApi.adapter,signal:controller.signal,reduced:mountedApi.reduced});
   // The authored page attaches Gooey to its existing notification button.
   // A registry or an embedded panel must never invent another floating owner.
  }catch(error){record.mounting=false;dispose();throw error;}
  return dispose;
 }
 const registry={mount,dispose(root){roots.get(root)?.dispose();},inspect(root){const value=roots.get(root);return value?{screen:value.module.id,state:value.state,active:!value.closed}:null;}};
 win.ORDER_PRODUCT_UI=registry;
 win.addEventListener('pagehide',()=>{for(const value of [...active])value.dispose();releaseModalScroll?.();disposeSelections?.();win.ORDER_COMMON_MOTION?.destroy?.();},{once:true});
 return registry;
}
