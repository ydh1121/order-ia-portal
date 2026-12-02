import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mountGuestQuoteDesk} from '../src/server/r3-guest-quote-desk.mjs';
const require=createRequire(new URL('./build-tools/package.json',import.meta.url));
const {JSDOM}=require('jsdom');
const queue={requests:[{reference:'review-example',issued:false,lines:[{housing:'2',size:'대란',pack:'30',qty:55,qtyUnit:'판'}]}],
  offers:[{id:'v1',label:'승인판',packSize:30,shell:'2',grades:[{id:'large',name:'대란'}]}]};
const tick=()=>new Promise(done=>setImmediate(done));
function setup(handler){
  const dom=new JSDOM('<details hidden><summary>비회원 견적 발행</summary><p role="status"></p><div data-guest-quote-list></div></details>');
  const panel=dom.window.document.querySelector('details'),calls=[];
  const access=mountGuestQuoteDesk(panel,async(path,body)=>{calls.push({path,body});return handler(body);});
  return {panel,calls,access,window:dom.window};
}
test('only authorized operators see the issuance form and a revoked read cannot repaint it',async()=>{
  let finish;const result=setup(()=>new Promise(done=>{finish=done;}));
  await result.access(false);assert.equal(result.calls.length,0);
  const read=result.access(true);await result.access(false);finish(queue);await read;
  assert.equal(result.panel.hidden,true);assert.equal(result.panel.querySelector('form'),null);
  const blocked=setup(()=>{throw Object.assign(Error('not allowed'),{status:403});});
  await blocked.access(true);assert.equal(blocked.panel.hidden,true);
});
for(const evidence of [false,true])test('actual delivery input and optional comparable total '+evidence,async()=>{
  const result=setup(body=>body?{issued:true}:queue);
  await result.access(true);assert.equal(result.panel.hidden,false);
  const form=result.panel.querySelector('form'),inputs=form.elements;
  assert.equal(inputs.deliveryQty.value,'');assert.equal(inputs.comparisonTotal.disabled,true);
  Object.assign(inputs.serviceDate,{value:'2026-12-15'});inputs.region.value='1168010100';inputs.zip.value='01234';
  inputs.versionId.value='v1';inputs.packing.value='packed';inputs.deliveryQty.value='5';
  if(evidence){
    inputs.confirmed.click();assert.equal(form.checkValidity(),false);
    inputs.comparisonTotal.value='20000';inputs.comparisonSource.value='receipt-7';
  }
  assert.equal(form.checkValidity(),true);form.dispatchEvent(new result.window.Event('submit',{bubbles:true,cancelable:true}));
  form.dispatchEvent(new result.window.Event('submit',{bubbles:true,cancelable:true}));await tick();
  assert.equal(result.calls.length,2);assert.deepEqual(result.calls[1].body,{reference:'review-example',
    serviceDate:'2026-12-15',region:'1168010100',zip:'01234',lines:[{versionId:'v1',deliveryQty:5,packing:'packed'}],
    ...(evidence?{comparison:{confirmed:true,total:'20000',sourceRef:'receipt-7'}}:{})});
  assert.equal(result.panel.querySelector('form'),null);assert.match(result.panel.textContent,/발행 완료/);
});
