import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {memberReview} from '../../src/server/r3-ui/member-review.gen.mjs';

export {researchAssets} from '../../src/server/research-app/assets.gen.mjs';

// Only the build reads raw product sources. The Worker serves the sealed scenes.
// Only explicitly accepted customer files can enter the current release.
export const panelEntries=['business-directory.mjs','issued-pass.mjs','management.mjs','notification-preferences-ui.mjs','notifications.mjs','saved-quote-panel.mjs','customer-operations.mjs','service-center.mjs','passes.mjs','account-panels.mjs'];
export const browserEntries=[...panelEntries,...['account-controls.css','address-ui.mjs','bottom-sheet.mjs','brand-account-menu.mjs','calculator-period.mjs','intro-pagination.mjs','quantity-menu.mjs','spinning-counter.mjs','quote-controls.css','quote-controls.mjs','contact-ui.mjs','account-access.mjs','account-access.css','order-menu.mjs','magnetic-action.mjs']];
export const quoteEntries=['address-contract.mjs','address-service.mjs','allocation-ui.mjs','app.mjs','approved-schedule.mjs','brand.mjs','business-verification.css','business-verification.mjs','cadence-contract.mjs','code1-jelly.mjs','common-ui.mjs','date-field.css','date-field.mjs','index.html','introduction.css','introduction.mjs','main.mjs','numeric-input.mjs','order-date.mjs','q2-cost.mjs','q4-date.mjs','q4-planning.mjs','q4-review.mjs','q4-validation.mjs','quantity-contract.mjs','quote-document.mjs','quote-form.css','quote-mode-switch.mjs','quote-result-screen.mjs','quote-result.mjs','region-reference.mjs','simple-quote-contract.mjs','simple-quote-ui.mjs','simple-region-ui.mjs','spinning-counter.css','storage.mjs','styles.css'];
let originals;
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
export function quoteInput(source){
  if(!originals){
    const {commit,digest}=memberReview;
    const manifest=JSON.parse(readFileSync(new URL('../../src/server/order-engine/SOURCE.json',import.meta.url))).customerUI;
    if(commit!==manifest.commit||!/^[a-f0-9]{64}$/.test(digest))throw Error('QUOTE_INPUT_REVISION');
    const bytes=readFileSync(new URL('../../public/ia/research-releases/qa-shell/'+digest+'.json.gz',import.meta.url));
    if(hash(bytes)!==digest)throw Error('QUOTE_INPUT_ARCHIVE');
    const pack=JSON.parse(gunzipSync(bytes));
    if(pack.commit!==commit||pack.type!=='ORDER_MEMBER_REVIEW_V1')throw Error('QUOTE_INPUT_PACK');
    if(manifest.inputs?.length!==quoteEntries.length||Object.keys(pack.inputs??{}).length!==quoteEntries.length)throw Error('QUOTE_INPUT_COUNT');
    const selected=new Map();
    for(const item of manifest.inputs){
      const text=pack.inputs[item.source];
      if(typeof text!=='string'||hash(text)!==item.sha256)throw Error('QUOTE_INPUT_CHANGED: '+item.source);
      selected.set(item.source,text);
    }
    for(const name of quoteEntries)if(!selected.has('web/'+name))throw Error('QUOTE_INPUT_MISSING: '+name);
    originals=selected;
  }
  if(!originals.has(source))throw Error('QUOTE_INPUT_NOT_PINNED: '+source);
  return originals.get(source);
}

// Encode only when collecting the private scene. The browser receives the
// selected image inside the signed-in scene request, including on replay.
export function introArt(name){
  const file=new URL('./authored/intro/'+name+'.webp',import.meta.url);
  return 'data:image/webp;base64,'+readFileSync(file,'base64');
}
