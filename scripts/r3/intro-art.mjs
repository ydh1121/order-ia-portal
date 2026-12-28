import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {memberReview} from '../../src/server/r3-ui/member-review.gen.mjs';

// Only the build reads raw product sources. The Worker serves the sealed scenes.
export const quoteEntries=['index.html','app.mjs','styles.css','quote-form.css','common-ui.mjs','numeric-input.mjs','quote-mode-switch.mjs','simple-quote-ui.mjs','simple-region-ui.mjs','simple-quote-contract.mjs','q4-review.mjs'];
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
