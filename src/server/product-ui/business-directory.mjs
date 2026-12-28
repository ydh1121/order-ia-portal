import {bootBusinessDirectory as mountDirectory} from '../order-engine/browser/business-directory.mjs';
import {browserFunction} from '../browser-source.mjs';
export {businessDirectoryPanelMarkup,prepareBusinessBody} from '../order-engine/browser/business-directory.mjs';

// Only the IA host may supply its authenticated transport. An injected
// role adapter owns all requests in a review context.
function withDirectoryTransport(mount) {
 return function bootBusinessDirectory(installSession,regions,options={}){
  const endpoint=window.ORDER_APP_CONTEXT?.endpoints?.role||'/api/ia/r3-role';
  let csrf='';
  const request=(path,signal,settings)=>fetch(endpoint+path,{credentials:'same-origin',redirect:'manual',signal,...settings});
  const connect=async(signal,status)=>{
   document.addEventListener('ia-session-restored',event=>{if(typeof event.detail?.csrf==='string')csrf=event.detail.csrf;},{signal});
   document.addEventListener('ia-session-expired',()=>{status.textContent='로그인이 만료되었습니다. 작성한 내용은 이 화면에 남아 있습니다.';},{signal});
   if(options.adapter)return;
   const response=await request('/session',signal,{cache:'no-store'});
   if(!response.ok)throw Error('AUTH');
   const identity=await response.json();if(signal.aborted)return;
   csrf=identity.csrf;if(identity.practiceAllowed)installSession();
   document.dispatchEvent(new CustomEvent('ia-session-ready',{detail:identity}));
  };
  const adapter=options.adapter??{async roleRequest(path,body,signal){
   const response=await request(path,signal,body?{method:'POST',headers:{'Content-Type':'application/json','X-IA-CSRF':csrf},body:JSON.stringify(body)}:{cache:'no-store'});
   if(!response.ok)throw Error(response.status===409?'CONFLICT':response.status===401||response.status===403?'AUTH':'SAVE');
   return response.json();
  }};
  return mount(connect,regions,{...options,adapter});
 };
}

export const bootBusinessDirectory=withDirectoryTransport(mountDirectory);
export const businessDirectorySource=()=>`(${browserFunction(withDirectoryTransport)})(${browserFunction(mountDirectory)})`;
