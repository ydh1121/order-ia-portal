import test from 'node:test';
import assert from 'node:assert/strict';
import {injectProductContext,productBootstrap} from '../src/server/product-app-page.mjs';

test('embedding a product context preserves every JavaScript replacement token literally',()=>{
  const nonce='a'.repeat(36),context={mode:'lab',actor:{id:'test-buyer',authenticated:true}};
  const source="window.testReplacement=['$&', '$$', \"$'\", '$' + String.fromCharCode(96)];";
  const panels={script:source,css:'.account::after{content:"$&"}'};
  const original='<html><head><title>Order</title></head><body></body></html>';
  const html=injectProductContext(original,nonce,context,panels);
  assert.ok(html.includes(productBootstrap(nonce,context,panels)));
  assert.ok(html.includes(panels.css));
  assert.equal(html.match(/<\/head>/g).length,1);
});
