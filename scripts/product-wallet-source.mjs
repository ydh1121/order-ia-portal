import {runtimes} from '../src/server/product-ui/runtime.gen.mjs';
import {researchPassesSource} from '../src/server/research-app/passes-source.mjs';

// Keep the released wallet gestures, search and ticket markup. Extract only the
// pass module and its helpers, and start with an empty server-owned collection.
export function customerPassRendererSource() {
  const source=researchPassesSource(runtimes.navigation);
  function point(text,after=0) {
    const found=source.indexOf(text,after);
    if(found<0||source.indexOf(text,found+text.length)>=0)throw Error('PRODUCT_WALLET_SOURCE_CHANGED: '+text.slice(0,60));
    return found;
  }
  const data=point('let passes=['),start=point('const keyForSite=pass=>',data),end=point("R.push({id:'search',group:",start);
  let body=source.slice(start,end);
  const sample=/const sample='[^'\n]*';/g;
  if([...body.matchAll(sample)].length!==1)throw Error('PRODUCT_WALLET_SAMPLE_BOUNDARY');
  body=body.replace(sample,"const sample='';");
  const before=body.indexOf("      received.add(selected);current=0;renderStage(true);close();");
  const until=body.indexOf("\n    }\n    if(b.dataset.view",before);
  if(before<0||until<before)throw Error('PRODUCT_WALLET_CONFIRM_BOUNDARY');
  body=body.slice(0,before)+body.slice(until);
  if(/샘플|reviewPasses|\.fixture\b|reviewConsultationPass|R\.push\(\{id:'(?:search|drawer|profile)'/.test(body))throw Error('NON_CUSTOMER_WALLET_SOURCE');
  return 'function createWalletRenderer(w){const U=w.QAUI,{esc,icon,button,head,states}=U,R=[];let passes=[];\n'+body+
    '\nconst module=R[0];return {screen:"passes",render:state=>module.render(state,{variant:"email"}),mount:(root,state,api)=>module.mount(root,state,api),'+
    'setRows:rows=>{passes=rows;sites=siteChoices();dictionary=[...new Set(passes.flatMap(p=>[p.site,p.date,p.status,...p.lines.flatMap(([sku,,mode])=>[sku,mode])]))];}};\n}';
}
