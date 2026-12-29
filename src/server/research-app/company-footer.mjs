import {mountQuoteCompany as mountCompany} from '../order-engine/browser/bottom-sheet.mjs';

export function mountQuoteCompany(root,stage,template,api){
  if(api)return mountCompany(root,stage,template,{...api,leaveEvent:'order:research-leave'});
}
