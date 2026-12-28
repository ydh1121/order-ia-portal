import {browserFunction} from './browser-source.mjs';
import {bindCalculatorPeriod} from './order-engine/browser/calculator-period.mjs';
import {calculatorPeriods} from './product-ui/calculator-period.mjs';
import {calculatorHeadingMarkup, calculatorControlsCss} from './product-ui/calculator-controls.mjs';

/** Live calculator adaptations of the pinned regular form. The same inputs and
 * engine render in the standalone calculator and the embedded workspace. */
function replace(source, from, to) {
  const matches = typeof from === 'string' ? source.split(from).length - 1
    : [...source.matchAll(new RegExp(from.source, 'g'))].length;
  if (matches !== 1) throw Error('QUOTE_INPUT_SOURCE_MISMATCH: ' + String(from).slice(0, 100));
  return source.replace(from, () => to);
}

export function quoteInputMarkup(source) {
  source = calculatorHeadingMarkup(source);
  const gate = `<div id="q2-prerequisite" hidden>
    <div class="q2-preview-fields" inert aria-hidden="true"></div>
    <div class="q2-preview-overlay"><p id="q2-prerequisite-label">계란 규격을 선택해주세요</p>
    <button type="button" id="q2-back" aria-describedby="q2-prerequisite-label">입력하기</button></div>
  </div>`;
  source = replace(source, '<button type="button" class="ui-copy-action" id="q2-back">계란 규격으로 돌아가기</button>', '');
  source = replace(source, '<p id="q2-purpose"></p>', gate);
  for (const id of ['q2-next', 'q4-next', 'input-review-open']) {
    source = replace(source, new RegExp('<button [^>]*id="' + id + '"[^>]*>[^<]*</button>'), '');
  }
  return replace(source, /<dialog id="input-review-dialog"[\s\S]*?<\/dialog>/, '');
}

// Only the historical standalone route lacks the pinned quote-controls stylesheet.
const standaloneControls = `
/* Both simple order wheels share a single fixed selection row. */
#page-form .simple-order-picker{
  --period-row:max(44px,2.75rem);
  display:grid;grid-template-columns:repeat(2,minmax(0,1fr));width:100%;min-width:0;
}
#page-form .simple-order-picker :is(#simple-order-kinds,#simple-flex-basis){min-width:0}
#page-form .period-track{position:relative;isolation:isolate}
#page-form .period-track::before{
  content:'';position:absolute;z-index:-1;inset:var(--period-row) 0;
  border-block:1px solid #dce3eb;pointer-events:none;
}
#page-form .period-track:has([aria-invalid=true])::before{border-color:#efabb5;background:#fff0f2}
#page-form #simple-flex-basis .period-track::after{
  content:'';position:absolute;top:50%;left:0;height:16px;width:1px;background:#dce3eb;
  transform:translateY(-50%);pointer-events:none;
}
#page-form .period-wheel{
  position:relative;height:calc(3 * var(--period-row));box-sizing:border-box;overflow-y:auto;overscroll-behavior-y:contain;
  scroll-snap-type:y mandatory;scrollbar-width:none;touch-action:pan-y pinch-zoom;user-select:none;-webkit-user-select:none;
  mask-image:linear-gradient(transparent,#000 20%,#000 80%,transparent);font-variant-numeric:tabular-nums;cursor:grab;
}
/* Native mouse scrolling would otherwise commit an unintentional selection on scrollend. */
#page-form .period-wheel[data-mouse]{overflow-y:hidden;overscroll-behavior-y:auto}
#page-form .period-wheel::-webkit-scrollbar{display:none}
#page-form .period-wheel::before,#page-form .period-wheel::after{content:'';display:block;height:var(--period-row)}
#page-form .period-wheel[data-dragging]{cursor:grabbing;scroll-snap-type:none}
#page-form .period-wheel[aria-disabled=true]{overflow:hidden;cursor:default;touch-action:auto}
#page-form .period-wheel :is(.period-option,.period-placeholder){
  display:grid;place-items:center;height:var(--period-row);scroll-snap-align:center;
  font-size:1rem;line-height:1.35;white-space:nowrap;color:#617387;font-weight:500;
}
#page-form .period-option>span{display:grid;place-items:center;height:100%;transform:scale(.9)}
#page-form .period-option[aria-selected=true]>span{transform:none;color:#264fce;font-weight:700}
#page-form .period-placeholder[hidden]{display:none!important}
#page-form .period-wheel .period-placeholder{font-size:var(--type-small,.875rem);font-weight:600}
#page-form #simple-order-kinds .period-placeholder{white-space:normal;word-break:keep-all;overflow-wrap:anywhere;text-align:center;text-wrap:balance}
#page-form .period-wheel[aria-invalid=true] .period-placeholder{color:#b42332}
@media(hover:hover){
  #page-form .period-wheel:not([data-dragging]) [aria-selected=false]:hover{color:#264fce;cursor:pointer}
}
/* Move the emphasis with the text, including during native touch inertia.
 * The middle of three rows covers 50% of each caption's view timeline. */
@media(prefers-reduced-motion:no-preference) and (forced-colors:none){
  @supports(animation-timeline:view()){
    @keyframes order-period-roll{
      0%,25%,75%,100%{transform:scale(.9);color:inherit;font-weight:500}
      47%,53%{transform:scale(1);color:#264fce;font-weight:700}
    }
    #page-form .period-option>span{animation:order-period-roll auto linear both;animation-timeline:view(block)}
  }
}
@media(forced-colors:none){#page-form .period-wheel:focus-visible{outline:0;box-shadow:none}}
@media(forced-colors:active){#page-form .period-wheel{mask-image:none}#page-form .period-wheel [aria-selected=true]{outline:2px solid SelectedItem;outline-offset:-2px}}
#q2-prerequisite:not([hidden]){position:relative;display:grid;min-block-size:168px;align-items:center;isolation:isolate}
#q2-prerequisite .q2-preview-fields{padding-block:16px;pointer-events:none}
#q2-prerequisite .q2-preview-overlay{position:absolute;inset:0;display:grid;align-content:center;justify-items:center;gap:12px;padding:16px;background:rgb(255 255 255 / 85%);text-align:center}
#q2-prerequisite-label{margin:0;color:var(--text-primary,#20272b);font-size:var(--type-label,.9375rem);font-weight:600;line-height:1.5}
#q2-prerequisite #q2-back{min-width:96px;min-height:44px;padding:10px 20px;border:0;border-radius:10px;background:#315de6;color:#fff;font:inherit;font-weight:600;cursor:pointer}
#q2-prerequisite #q2-back:focus-visible{outline:0}@media(forced-colors:active){#q2-prerequisite #q2-back:focus-visible{outline:2px solid Highlight;outline-offset:2px}}
`;
const prerequisiteStyle = `
#body-q2 .stage-footer:has(>.ui-feedback-sr:only-child),#body-q4 .stage-footer:has(>.ui-feedback-sr:only-child){margin-block:0}
#body-q2 .stage-footer:has(>p[hidden]:only-child),#body-q4 .stage-footer:has(>p[hidden]:only-child){display:none}
`;

export function quoteInputSource(path, source, sharedControls=false) {
  if (path === 'web/styles.css') return source + calculatorControlsCss + (sharedControls?'':standaloneControls) + prerequisiteStyle;
  if(path==='web/date-field.mjs'){
    // The simple editor pre-fills this month's year and month. Keep an
    // untouched automatic value out of error feedback, including on repaint.
    // Manually changed values and detailed-date validation stay under the
    // shared date policy.
    return replace(source,"fields.forEach(input=>input.setAttribute('aria-invalid',String(bad)));",`
      const automatic=root.id==='simple-preferred-date'&&!getDate()?partsOf(DatePolicy.todayKST(currentNow())):null;
      fields.forEach(input=>{
        const part=input.dataset.orderDatePart;
        const prefilled=automatic&&part!=='day'&&input.value===automatic[part];
        input.setAttribute('aria-invalid',String(bad&&!prefilled));
      });`);
  }
  if(path==='web/date-field.css'){
    return replace(source,'[data-date-error="true"] .qa-date-segments input[data-order-date-part]:enabled{',
      '[data-date-error="true"] .qa-date-segments input[data-order-date-part][aria-invalid=true]:enabled{');
  }
  if(path==='web/simple-region-ui.mjs'){
    return replace(source,'const api=Object.freeze({setValue,close,inspect,destroy});',`function setLabel(name){
      title.textContent=name;for(const [level,caption] of [['root','시·도'],['leaf','시·군·구']]){
        fields[level].input.setAttribute('aria-label',name+' '+caption);fields[level].list.setAttribute('aria-label',name+' '+caption);
        fields[level].toggle.setAttribute('aria-label',name+' '+caption+' 선택 목록');
      }
    }
    const api=Object.freeze({setValue,setLabel,close,inspect,destroy});`);
  }
  if (path === 'web/simple-quote-contract.mjs') {
    const marker="siteCount:value.siteCount,siteCountConfirmed:bool";
    const cut=source.indexOf(marker);
    if(cut<0)throw Error('SIMPLE_CURRENT_CONTRACT_MISSING');
    const tail=replace(source.slice(cut),"flexBasis:oneOf(value.flexBasis,path+'.flexBasis',['','WEEK','MONTH'])","flexBasis:oneOf(value.flexBasis,path+'.flexBasis',value.orderKind==='FLEX'?['','DAILY','TWO_THREE_DAYS','WEEK','FORTNIGHT','MONTH']:['','WEEK','FORTNIGHT','MONTH'])||(value.orderKind==='FLEX'?'DAILY':value.orderKind==='FIXED'?'WEEK':'')");
    return source.slice(0,cut)+tail;
  }
  if (path === 'web/simple-quote-ui.mjs') {
    source=replace(source,'next.regionsDiffer=event.target.checked;growSites', 'next.regionsDiffer=event.target.checked;if(next.regionsDiffer){bridge.expandKnownSites(next);numeric.replace($("simple-site-count"),next.siteCount,{history:"append"});}growSites');
    source=replace(source,"regionOwner(shared,'shared','사업장 1',","regionOwner(shared,'shared',bridge.businessName(value.sites.length===1?value.sites[0].id:'')||'사업장 1',");
    source=replace(source,"regionOwner(host,site.id,'사업장 '+(index+1),","regionOwner(host,site.id,bridge.businessName(site.id)||'사업장 '+(index+1),");
    source=replace(source,'}else controller.setValue(value,{legacyText:raw,force:forceSync});','}else {controller.setLabel(label);controller.setValue(value,{legacyText:raw,force:forceSync});}');
    source=replace(source,'return Object.freeze({render,resetLocal,focusDraft,focusQ3,','return Object.freeze({render,resetLocal,refreshLabels(){if(mounted)renderRegions(get());},focusDraft,focusQ3,');
    source=replace(source,'let date=null,dateMode=null','let paintPeriod;let date=null,dateMode=null');
    source=replace(source,/<div id="simple-shared-region-host"><\/div>(<label class="q4-check-row">[\s\S]*?<\/label>)/, '<label class="q4-check-row"><input id="simple-regions-differ" type="checkbox"><span class="q4-check-icon" aria-hidden="true">✓</span><span class="q4-check-copy">사업장 위치가 여러 곳이에요</span></label><div id="simple-shared-region-host"></div>');
    source=replace(source,/<div class="qa-mode-choices qa-three" id="simple-order-kinds"[^>]*><\/div><div class="qa-mode-choices qa-two" id="simple-flex-basis"[^>]*><\/div><p id="simple-consult-fixed" hidden>협의<\/p>/,
      '<div class="simple-order-picker"><div id="simple-order-kinds"></div><div id="simple-flex-basis"></div></div>');
    // The sealed /ia/r3-product/ route has no separate wheel asset. Inline the pinned product function.
    source=replace(source,/  \$\('simple-order-kinds'\)\.innerHTML=[^\n]+\n  \$\('simple-flex-basis'\)\.innerHTML=[^\n]+\n  \$\('simple-order-kinds'\)\.onclick=[^\n]+\n  \$\('simple-flex-basis'\)\.onclick=[^\n]+/,
      '  paintPeriod=('+browserFunction(bindCalculatorPeriod)+`)($('simple-order-kinds'),$('simple-flex-basis'),kinds,(orderKind,flexBasis)=>{
   write({...get(),orderKind,flexBasis});bridge.error('err-q4','');paintOrder();renderDate();notify();
  },${JSON.stringify(calculatorPeriods)});`);
    source=replace(source,/ function paintOrder\(\)\{const value=get\(\);[^\n]+/,` function paintOrder(){
  const value=get();paintPeriod(value.flexBasis,value.orderKind);paintOrderFeedback(!$('err-q4').hidden);
 }`);
    source=replace(source,' function disposeDate(){',` function paintOrderFeedback(show){
  if(!mounted)return;
  const value=get();
  for(const [id,missing] of [['simple-order-kinds',!value.orderKind],['simple-flex-basis',value.orderKind==='FLEX'&&!value.flexBasis]]){
   const field=$(id).querySelector('[role=listbox]');
   if(!field)continue;
   field.setAttribute('aria-invalid',String(!!show&&missing));
   if(show&&missing)field.setAttribute('aria-describedby','err-q4');else field.removeAttribute('aria-describedby');
  }
 }
 function disposeDate(){`);
    source=replace(source,'refreshLabels(){if(mounted)',"paintOrderFeedback,showDateError(){date?.setError('날짜를 확인해 주세요.');},refreshLabels(){if(mounted)");
    source=replace(source,'<button type="button" class="ui-copy-action" id="simple-date-clear">희망일 지우기</button>','');
    source=replace(source,/  \$\('simple-date-clear'\)\.onclick=[^\n]+/,'');
    source=replace(source,"event.relatedTarget?.id==='simple-date-clear'||",'');
    source=replace(source,"if(result?.source==='calendar'){dateDirty=false;","if(result?.source==='calendar'){date.setError('');dateDirty=false;");
    // Keep the date optional. Clearing its day after a prior selection
    // restores the default incomplete date without a separate reset action.
    source=replace(source,'   const incomplete=!value&&changed,invalid=',`   if(get().preferredDate&&changed&&!parts.day&&parts.year&&parts.month&&date.inspect().valid){
    date.sync('');date.setError('');dateLocalValue='';dateBaselineParts=JSON.stringify(date.parts());dateDirty=false;
    const saved=write({...get(),preferredDate:''});notify();return await saved;
   }
   const incomplete=!value&&changed,invalid=`);

    source = replace(source, ',q4Pending=false', '');
    source = replace(source, /  \$\('q4-next'\)\.onclick=async\(\)=>\{[\s\S]*?\n  \};\n/, '');
    source = replace(source, / function q4Intent\(\)\{[^\n]*\}\n/, '');
    return replace(source, '<div class="ui-field-title">주문 방식</div>', '');
  }
  if (path !== 'web/app.mjs') return source;
  source=replace(source,"q4:'주문 방식을 선택해 주세요.'","q4:'주문 유형을 선택해주세요'");
  source=replace(source,"document.querySelector('#simple-order-kinds [data-simple-kind]')", "document.querySelector(S.simpleQuote.orderKind==='FLEX'&&!S.simpleQuote.flexBasis?'#simple-flex-basis [role=listbox]':'#simple-order-kinds [role=listbox]')");
  source=replace(source,'function legacyErrorState(id,message){',`function legacyErrorState(id,message){
 if(id==='err-q4'&&simpleMode)simpleUI?.paintOrderFeedback(!!message);`);
  source=replace(source,"FIXED:'정기 주문 · 협의'","FIXED:'정기 주문'");
  source=replace(source,"order.kind==='FLEX'?`<span>${order.flexBasis==='WEEK'?'주 단위':'월 단위'}</span>`", "['FLEX','FIXED'].includes(order.kind)&&order.flexBasis?`<span>${{DAILY:'매일',TWO_THREE_DAYS:'2 ~ 3일',WEEK:'1주 단위',FORTNIGHT:'2주 단위',MONTH:'월 단위'}[order.flexBasis]}</span>`");
  source = replace(source, '미완료 ${p.visibleErrors.length}개 확인','미완료 항목 ${p.visibleErrors.length}개 확인');
  source = replace(source, "import {bindQuoteInputReview} from './quote-input-review.mjs';\n", '');
  source = replace(source, / \$\('q2-purpose'\)\.textContent=[^\n]+/, ` const prerequisite=$('q2-prerequisite');
 prerequisite.hidden=S.lines.length>0;
 const preview=prerequisite.querySelector('.q2-preview-fields');
 if(prerequisite.hidden)preview.replaceChildren();
 else if(!preview.firstElementChild){
  // Paint the real row outside the bound list. Its placeholder never enters
  // the quote model, numeric validation, draft storage or totals.
  preview.innerHTML=q2LineMarkup({id:'preview',pack:'30',qty:'',price:'',qtyUnit:'tray'});
  const fields=preview.querySelector('fieldset');fields.disabled=true;
  fields.querySelector('legend')?.remove();
 }`);
  source = replace(source, /function finishQty\(\)\{[^\n]*\}\n/, '');
  source = replace(source, /function finishMode\(\)\{[^\n]*\}\n/, '');
  source = replace(source, "$('q2-next').onclick=finishQty;\n", '');
  source = replace(source, "$('q4-next').onclick=()=>finishMode();\n", '');
  source = replace(source, /function canReviewInput\(\)\{[\s\S]*?\nconst inputReview=bindQuoteInputReview\([^\n]*\);\n/, '');
  return replace(source, " if(step==='review')inputReview.open();\n else if(canReviewInput())moveToInputStage('q2');",
    " moveToInputStage(step==='review'&&!simpleMode?'q4':'q2');");
}
