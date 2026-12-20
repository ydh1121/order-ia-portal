import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {installModalScroll} from '../src/server/product-ui/modal-scroll.mjs';

const {JSDOM}=createRequire(new URL('./build-tools/package.json',import.meta.url))('jsdom');

test('only the top modal scrolls, and the final close releases the document',async t=>{
  const {window:w}=new JSDOM(`<!doctype html><html style="overflow:auto"><body>
    <aside role="dialog" class="obm-panel"></aside>
    <section aria-modal="true" hidden><article style="overflow-y:auto"></article>
    <div role="alertdialog" hidden></div></section><dialog></dialog></body></html>`);
  t.after(()=>w.close());
  const doc=w.document,html=doc.documentElement,one=s=>doc.querySelector(s);
  w.Element.prototype.checkVisibility=()=>true;
  const sheet=one('section'),inside=one('article'),alert=one('div'),popup=one('dialog');
  Object.defineProperties(inside,{scrollHeight:{value:500},clientHeight:{value:100}});
  const wheel=(el,y)=>el.dispatchEvent(new w.WheelEvent('wheel',{cancelable:true,bubbles:true,deltaY:y}));
  const key=()=>doc.body.dispatchEvent(new w.KeyboardEvent('keydown',{cancelable:true,bubbles:true,key:'PageDown'}));
  const dispose=installModalScroll(doc);
  assert.ok(wheel(doc.body,100)&&key(),'a non-modal menu must not block the document');
  sheet.hidden=false;await Promise.resolve();
  assert.ok(!wheel(doc.body,100)&&!key());
  assert.ok(wheel(inside,100));
  inside.scrollTop=400;
  assert.ok(!wheel(inside,100)&&wheel(inside,-100));
  alert.hidden=false;await Promise.resolve();
  assert.ok(!wheel(inside,-100));
  alert.remove();await Promise.resolve();
  assert.ok(wheel(inside,-100));
  popup.open=true;await Promise.resolve();
  sheet.hidden=true;await Promise.resolve();
  assert.ok(!wheel(doc.body,-100));
  popup.open=false;await Promise.resolve();
  assert.ok(wheel(doc.body,-100)&&key());
  assert.equal(html.hasAttribute('data-order-modal-scroll'),false);
  assert.equal(html.style.overflow,'auto');
  sheet.hidden=false;await Promise.resolve();
  dispose();
  assert.ok(wheel(doc.body,100)&&key());
});
