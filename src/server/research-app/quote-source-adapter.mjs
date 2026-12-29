import {resolveSiteRegion} from '../order-engine/browser/business-directory.mjs';
import {quoteInput} from '#order/research-inputs';
import {quoteInputSource} from '../quote-input-flow.mjs';
import {researchCustomerUI} from './assets.gen.mjs';
import {calculatorPeriods} from '../product-ui/calculator-period.mjs';
import {browserFunction} from '../browser-source.mjs';
import {savedBusinessPickerSource} from '../r3-saved-business-client.mjs';
import {createQuoteDraftSync,mountQuoteDraftSync} from '../r3-quote-draft-client.mjs';

// The application consumes the pinned customer entry as ordinary ES modules.
// Older private drafts also contain intervals not enabled by the public engine.
export const researchQuoteSourceVersion='product-entry-v2';
export const researchQuoteOrigin=researchCustomerUI.commit;
const once=(source,marker,replacement)=>{
  if(source.split(marker).length!==2)throw Error('RESEARCH_QUOTE_SOURCE_MISMATCH: '+marker.slice(0,100));
  return source.replace(marker,replacement);
};

export {resolveSiteRegion};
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

export function getResearchQuoteSource(path,source){
  if(typeof source!=='string')throw TypeError('RESEARCH_QUOTE_SOURCE_REQUIRED');
  if(path==='web/simple-quote-contract.mjs'){

    // Existing saved private orders also accept the historical non-weekly intervals.
    source=quoteInputSource(path,source);
    // A shared delivery region has a scalar count, not one record per
    // store. Preserve the per-address limit and legacy migration verbatim.
    return once(source,'if(!countValid(value.siteCount))fail(',
      String.raw`if(!countValid(value.siteCount)&&!(value.regionsDiffer===false&&typeof value.siteCount==='string'&&/^[1-9]\d{2,4}$/.test(value.siteCount)))fail(`);
  }
  return source;
}

/** The regular app owns these view bodies/dialogs; the application owns header. */

export function getResearchQuoteMarkup(){
  // The application owns navigation, auth and the company sheet. Keep the
  // product form, result and editor dialogs verbatim, with no second entry.
  const input=quoteInput('web/index.html');
  const slice=(begin,end)=>{
    const from=input.indexOf(begin),to=input.indexOf(end,from);
    if(from<0||to<=from||input.lastIndexOf(begin)!==from)throw Error('RESEARCH_QUOTE_TEMPLATE_MISMATCH');
    return input.slice(from,to);
  };
  const main=slice('<main class="main t-page-slide" id="app"','<section id="page-home"');
  const form=slice('<section id="page-form"','<div id="order-app-quote">');
  const dialogs=slice('<dialog id="sku-dialog"','<dialog id="guest-access"');
  const home=slice('<section id="page-home"','<section id="page-form"').split('>')[0]+ '></section>';
  const body=main+home+form+
    once(dialogs,'<script type="module" src="/main.mjs"></script>','');
  if(/<script\b|<iframe\b/i.test(body))throw Error('RESEARCH_QUOTE_EXECUTABLE_TEMPLATE');
  return body;
}

export function getResearchQuoteStyleSource(path,source){
  if(!['web/styles.css','web/quote-form.css','web/date-field.css','web/spinning-counter.css'].includes(path))return source;
  // The outer page already supplies the same Pretendard file at its gated URL.
  if(path==='web/styles.css'){
    const font=source.match(/^@font-face\{font-family:Pretendard;src:url\("\/assets\/pretendard-variable-9599f12fd42f\.woff2"\)[^{}]*\}\n/);
    if(!font)throw Error('RESEARCH_QUOTE_FONT_CHANGED');
    source=source.slice(font[0].length);
  }
  // @scope preserves complex selectors, keyframes and media queries without a
  // lossy selector parser, and confines the regular form's tokens to its root.
  const css=source.replaceAll('[data-quote-mode=',':scope[data-quote-mode=').replace(/:root\b/g,':scope').replace(/(^|[},\s])(?:html|body)(?=[\s,.#[:{>+~])/g,'$1:scope');
  const calendarHeading=css.replaceAll('.qa-calendar-heading strong','.qa-calendar-heading :is(strong,h2)');
  const headingReset=path==='web/date-field.css'?'\n[data-consult-calendar-scope] .qa-calendar-heading h2{margin:0}':'';
  const scope=path==='web/spinning-counter.css'?'[data-research-quote]':'[data-research-quote], [data-consult-calendar-scope]';
  return '@scope ('+scope+'){\n'+calendarHeading+headingReset+'\n}\n';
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
  return `export const calculatorPeriods=${JSON.stringify(calculatorPeriods)};\nexport const createQuoteDraftSync=${browserFunction(createQuoteDraftSync)};
export function mountSavedBusinessPicker(app,researchEnvironment,mountFilter){${environmentBindings}
  return (${savedBusinessPickerSource()})(app,researchEnvironment,mountFilter);
}
export function mountQuoteDraftSync(app,researchEnvironment){${environmentBindings}
  return (${browserFunction(mountQuoteDraftSync)})(app,options=>createQuoteDraftSync({...options,syncAccordion:false}),${browserFunction(mountQuoteSaveNotice)});
}\n`;
}
