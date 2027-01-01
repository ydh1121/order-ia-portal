import {createSavedBusinessBridge,mountBusinessSelection,attachSavedFolderView} from './order-engine/browser/business-directory.mjs';
import {browserFunction} from './browser-source.mjs';

export {createSavedBusinessBridge};

export function mountSavedBusinessPicker(app,environment,mountFilter,render=mountBusinessSelection,folders=attachSavedFolderView){
 const member=window.ORDER_APP_CONTEXT?.authenticated??window.ORDER_APP_CONTEXT?.actor?.authenticated??!document.documentElement.hasAttribute('data-research-quote');
 const endpoint=(window.ORDER_APP_CONTEXT?.endpoints?.role||'/api/ia/r3-role')+'/businesses';
 async function readBusinesses(){
  const response=await fetch(endpoint,{credentials:'same-origin',cache:'no-store',redirect:'manual'});
  if(!response.ok)throw Error(response.status===401||response.status===403||response.type==='opaqueredirect'?'AUTH':'LOAD');
  const data=await response.json();
  if(!Array.isArray(data.businesses))throw Error('LOAD');
  return data.businesses;
 }
 const manageHref=environment?'/ia?view=research-r3&screen=store-settings&state=list':window.ORDER_APP_CONTEXT?.pages?.businesses||'/ia?view=businesses-r3';
 return render(app,{document,window,member,readBusinesses,manageHref,mountFilter,
  simple:document.documentElement.dataset.r3QuoteMode==='simple',
  openBusinessDirectory:environment&&((opener)=>environment.openBusinessDirectory(opener)),
  requestAnimationFrame:fn=>environment.requestAnimationFrame(fn)},folders);
}

export function savedBusinessPickerSource(){
 return '(app,environment,filter)=>('+browserFunction(mountSavedBusinessPicker)+')(app,environment,filter,'+
  browserFunction(mountBusinessSelection)+','+browserFunction(attachSavedFolderView)+')';
}
