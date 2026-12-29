const once=(source,before,after)=>{if(source.split(before).length!==2)throw Error('RESEARCH_BUSINESS_CLASSIFICATION_SOURCE_CHANGED');return source.replace(before,after);};
// The archived scenes still own evidence and verification. The active fields
// use the approved product control, with no example arrays or second listeners.
export function researchBusinessClassificationSource(source){
  function without(start,end) {
    const from=source.indexOf(start),to=source.indexOf(end,from);
    if(from<0||to<=from||from!==source.lastIndexOf(start)||to!==source.lastIndexOf(end))throw Error('RESEARCH_BUSINESS_CLASSIFICATION_SOURCE_CHANGED');
    source=once(source,source.slice(from,to),'');
  }
  without('const sectors=[','const busy=(label,action)=>');
  without('function bindSuggest(input,list,c){','const bStates=states(');
  source=once(source,'w.QA_BUSINESS={docRow,uploadBox,suggested,limitMemo};','w.QA_BUSINESS={docRow,uploadBox,limitMemo};');
  source=once(source,"if(!locked){bindSuggest(root.querySelector('[name=business-sector]'),sectors,c);bindSuggest(root.querySelector('[name=business-type]'),industries,c);}",'');
  source=once(source,'mountBusiness(root,{api,signal:c.signal})','mountBusiness(root,{api,state:s,signal:c.signal})');
  const evidence="mountEvidence(root,{api,kind:'reprice',signal:c.signal})";
  if(source.split(evidence).length!==3)throw Error('RESEARCH_WORKFLOW_REVIEW_STATE_SOURCE_CHANGED');
  source=source.replaceAll(evidence,"mountEvidence(root,{api,kind:'reprice',state:s,signal:c.signal})");
  return once(source,"c.signal.addEventListener('abort',()=>{gen++;accepted=[];root.__orderSelectedFiles=[];input.value='';},{once:true});", "on(root,'research-evidence-loaded',()=>{gen++;accepted=[];root.__orderSelectedFiles=[];input.value='';});c.signal.addEventListener('abort',()=>{gen++;accepted=[];root.__orderSelectedFiles=[];input.value='';},{once:true});");
}

// Only replace the four embedded picker rules. Other authored styles,
// including the opening-date and evidence controls, remain byte-for-byte.
export function researchBusinessClassificationCss(html,product){
  const block=product.split('/* Business classification */')[1]?.split('/* End business classification */');
  const rules=html.split('\n').filter(line=>/^\.ds \.business-(?:options|combobox)\b/.test(line));
  if(block?.length!==2||!block[0].includes('.business-options')||rules.length!==4)throw Error('RESEARCH_BUSINESS_CLASSIFICATION_STYLES_CHANGED');
  for(const [index,rule]of rules.entries())html=once(html,rule,index===0?block[0]:'');
  return html;
}
