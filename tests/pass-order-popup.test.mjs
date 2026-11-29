import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {openPassOrder} from '../src/server/product-ui/pass-order.mjs';
const {JSDOM}=createRequire(new URL('./build-tools/package.json',import.meta.url))('jsdom');
const settle=()=>new Promise(resolve=>setImmediate(resolve));

function render(t,adapter){
  const dom=new JSDOM('<main><button id="bell">알림</button></main>'),win=dom.window;
  win.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  win.HTMLDialogElement.prototype.close=function(){this.open=false;};
  const root=win.document.querySelector('main'),trigger=root.querySelector('#bell'),owner=new win.AbortController();
  const open=()=>openPassOrder({root,trigger,adapter,signal:owner.signal});
  const get=field=>root.querySelector('[data-'+field+']');
  t.after(()=>{owner.abort();dom.window.close();});
  open();return {get,open,owner,root};
}
const pass={id:'active-pass',siteId:'shop',site:'내 사업장',issuedAt:'2026-11-25',offers:[{id:'a',label:'특란',minQuantity:1,unit:'tray'}]};

test('closing and reopening an uncertain pass order retries the exact purchase, without quoting or charging again',async t=>{
  const writes=[];let lost=true;
  const adapter={async request(path,body){
    if(path==='/pass-order-options')return {passes:[pass]};
    writes.push([path,{...body}]);
    if(path==='/purchase-quote')return {quoteId:'confirmed',quantity:body.quantity,offerId:body.offerId,serviceDate:'2026-12-01',total:9540};
    if(lost){lost=false;throw new TypeError('network');}
    return {item:{id:'single-order',sourcePassId:'active-pass',quoteId:'confirmed',quantity:1,status:'AWAITING_CASH',paymentMethod:'cash'}};
  }};
  const v=render(t,adapter);await settle();
  v.get('add').click();assert.equal(v.get('count').textContent,'1판');
  v.get('action').click();await settle();assert.equal(v.get('total').textContent,'9,540원');
  v.get('action').click();v.get('action').click();await settle();assert.equal(writes.length,2);
  v.get('close').click();v.open();assert.equal(v.get('action').textContent,'주문 결과 확인');
  v.get('action').click();await settle();
  assert.deepEqual(writes[2],writes[1]);assert.equal(adapter.selectedPurchaseId,'single-order');
  assert.match(v.get('status').textContent,/입금 대기/);
});

test('a pending price read and an empty eligible list cannot create a purchase',async t=>{
  let release;const writes=[];
  const v=render(t,{async request(path,body){if(body)writes.push(path);return new Promise(resolve=>{release=resolve;});}});
  const status=v.get('status');assert.match(status.textContent,/불러오는/);
  release({passes:[]});await settle();
  assert.equal(v.get('cart').hidden,true);assert.equal(v.get('action').hidden,true);assert.match(status.textContent,/없어요/);assert.deepEqual(writes,[]);
});
