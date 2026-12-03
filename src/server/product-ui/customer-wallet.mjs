import {createOrderBrand,mountOrderBrandElement} from '../order-engine/browser/brand.mjs';
import {mountResearchArrowMotion} from '../research-app/interaction-polish.mjs';
import {mountResearchOrderMenu} from '../research-app/order-menu.mjs';
import {installPassCollection} from '../research-app/passes.mjs';

export function mountCustomerWallet(state,createRenderer,bindMenu){
 const adapter=window.ORDER_APP_ADAPTER,root=document.getElementById('order-app-page'),header=document.getElementById('order-app-header');
 const life=new AbortController(),signal=life.signal;
 const navigate=(screen,nextState)=>{
   const url=new URL(location.href);
   if(screen==='q1'||screen==='simple-r3'||screen==='detailed-r3'){url.searchParams.set('view',screen==='detailed-r3'?screen:'simple-r3');url.searchParams.delete('screen');url.searchParams.delete('state');}
   else {url.searchParams.set('view','product-r3');url.searchParams.set('screen',screen);url.searchParams.set('state',nextState||'default');}
   url.searchParams.delete('componentVariant');location.assign(url);
 };
 const brand=createOrderBrand(document);header.querySelector('[data-app-brand]').append(brand);
 const panel=mountOrderBrandElement(brand);
 const selector=mountResearchOrderMenu({brand,adapter,signal,getRoute:()=>({screen:'passes'}),onChoose:mode=>navigate(mode+'-r3'),beforeOpen:()=>panel.requestClose()});
 header.querySelector('[data-app-back]').addEventListener('click',()=>{
   let previous;try{previous=new URL(document.referrer);}catch{}
   if(history.length>1&&previous?.origin===location.origin&&previous.pathname===location.pathname){history.back();return;}
   navigate('onboarding','member-4');
 },{signal});
 const arrows=mountResearchArrowMotion(document,{signal});
 const runtime=installPassCollection(window,bindMenu);
 const select=(screen,value)=>{
   if(screen==='role-work')return value==='delivery'?navigate('delivery-schedule','detail'):navigate('passes','grid');
   navigate(screen,value);
 };
 const api={mode:'product',screen:'passes',variant:'email',adapter,signal,select,reduced:()=>matchMedia('(prefers-reduced-motion:reduce)').matches,
   toast(message){const status=document.getElementById('order-app-status');status.hidden=false;status.textContent=message;}};
 const view=runtime.mount(root,state,api,createRenderer(window));
 window.addEventListener('pagehide',()=>{life.abort();view();runtime.destroy();arrows?.();selector.destroy();panel.destroy();},{once:true});
 return view;
}
