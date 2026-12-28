import {businessDirectorySource, businessDirectoryPanelMarkup, prepareBusinessBody} from '../product-ui/business-directory.mjs';
import {browserFunction} from '../browser-source.mjs';

import {bootBusinessDirectory as productController} from '../order-engine/browser/business-directory.mjs';
const hash = async value => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))), byte => byte.toString(16).padStart(2, '0')).join('');
export const getResearchBusinessPanelMarkup = () => businessDirectoryPanelMarkup();
let cached;

// Research provides an isolated role adapter. The controller is serialized unchanged.
export function getResearchBusinessPanelSource() {
  return cached ??= (async () => {
    const original = businessDirectorySource(), markup = businessDirectoryPanelMarkup();
    const source = browserFunction(productController);
    const identity = {source: 'web/business-directory.mjs',
      originalControllerSha256: await hash(original), researchControllerSha256: await hash(source), markupSha256: await hash(markup),
      mutations: [],
      storageContract: 'actor-private saved-business revision; no membership or commercial grants'};
    return `export const prepareBusinessBody=${browserFunction(prepareBusinessBody)};
export const BUSINESS_PANEL_MARKUP=${JSON.stringify(markup)};
export const BUSINESS_SOURCE_IDENTITY=${JSON.stringify(identity)};
export function bootResearchBusinessDirectory(installSession,regions,options={}){
 if(typeof options.adapter?.roleRequest!=='function'||!['restore','get','reconcileAddress','dirty','validating','validate'].every(key=>typeof options.fieldBridge?.[key]==='function'))throw TypeError('RESEARCH_BUSINESS_ADAPTER_REQUIRED');
 const document=options.root?.ownerDocument??globalThis.document,window=document.defaultView??globalThis.window;
 const AbortController=window.AbortController,CustomEvent=window.CustomEvent,crypto=window.crypto;
 const confirm=message=>window.confirm(message);
 return (${source})(null,regions,options);
}
`;
  })();
}
