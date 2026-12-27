import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {labWorkspace} from './product-lab.test.mjs';
import {namespaceDb} from '../src/server/product-lab.mjs';
import {compareApprovedPolicies} from '../src/server/lab-approved-comparison.mjs';
import {createAdminWorkspace} from '../src/server/research-app/admin-workspace.mjs';

const date=new Date(Date.now()+3*86400000).toISOString().slice(0,10);
const {JSDOM}=createRequire(new URL('./build-tools/package.json',import.meta.url))('jsdom');
const input=meta=>({sku:meta.products[0].key,site:meta.sites[0].key,date,quantity:45});

test('only an operator in an isolated run can calculate approved prices without writes',async()=>{
 const w=labWorkspace(),run=await w.create();
 const endpoint=role=>'/runs/'+run+'/as/'+role+'/price/approved-comparison';
 for(const role of ['buyer','guest','supplier'])assert.equal((await w.api(endpoint(role))).status,403);
 const path=endpoint('operator'),meta=await w.api(path);
 assert.equal(meta.status,200);assert.equal(meta.body.products.length,8);
 const b=input(meta.body),before=w.sqlite.prepare('SELECT total_changes() AS n').get().n;
 const result=await w.api(path,b);assert.equal(result.status,200);
 assert.equal(result.body.suppliers,1);assert.equal(result.body.eligible[0].lowest,false);
 assert.equal(result.body.eligible[0].total,String(Number(result.body.eligible[0].unit)*45));
 assert.equal((await w.api(path,{...b,quantity:9})).body.excluded[0].reason,'ORDER_MINIMUM_NOT_MET');
 assert.equal((await w.api(path,{...b,unitPrice:1})).status,400);
 assert.equal((await w.api(path,{...b,site:'other'})).status,409);
 assert.equal(w.sqlite.prepare('SELECT total_changes() AS n').get().n,before);
 assert.equal(w.productionTouches(),0);
});

test('rank by delivered total, preserve ties, ignore unapproved and expired prices',async()=>{
 const w=labWorkspace(),run=await w.create(),db=namespaceDb(w.env.ORDER_LAB_DB,run);
 const policy=JSON.parse((await db.prepare('SELECT policy_json FROM r3_price_version').first()).policy_json);
 const now=new Date().toISOString(),sites=(await db.prepare('SELECT * FROM r3_price_destination').all()).results;
 const offer=id=>({id,policy:{...structuredClone(policy),supplierId:id},status:'APPROVED',approvedBy:'operator',approvedAt:now});
 const a=offer('a'),b=offer('b'),c=offer('c'),d=offer('d'),e=offer('e');
 Object.assign(c.policy.delivery.regions[0],{status:'FEE',fee:'2000'});
 d.status='DRAFT';e.policy.effectiveTo=now;
 const meta=compareApprovedPolicies([a],sites,null,now);
 const result=compareApprovedPolicies([c,d,a,b,e],sites,input(meta),now);
 assert.deepEqual(result.eligible.map(o=>[o.supplierId,o.lowest]),[['a',true],['b',true],['c',false]]);
 assert.equal(Number(result.eligible[2].total)-Number(result.eligible[1].total),2000);
});

test('comparison hides example ranks, links to price workspace and clears stale results on edit',async()=>{
 const w=labWorkspace(),runId=await w.create(),path='/runs/'+runId+'/as/operator/price';
 const dom=new JSDOM('<main><section class="ops-workspace"><section class="ops-content"><section class="ops-panel"><h2>비교 조건</h2><form><select name="sku"></select><select name="region"></select><input name="quantity"><button type="button" data-action="run-simulation">비교 실행</button></form></section><section>placeholder</section></section></section></main>');
 const page=dom.window.document.querySelector('main'),mount=createAdminWorkspace(),requests=[];
 const route={screen:'admin-simulation',state:'normal'};
 const start=adapter=>mount(page,route,{adapter,navigate:next=>requests.push(next)});
 let release=start({fixture:{}});assert.doesNotMatch(page.textContent,/placeholder/);
 assert.equal(page.querySelectorAll('select[name=sku]').length,1);
 assert.equal(page.querySelectorAll('[data-list-filter],[id^=order-list-filter-]').length,0);
 page.querySelector('[data-action=run-simulation]').click();
 assert.match(page.textContent,/승인 단가와 확인된 납품처/);
 page.querySelector('.ops-heading button').click();
 assert.deepEqual(requests,[{screen:'price-workspace',state:'costs'}]);release();
 const adapter={context:{runId,persona:'operator',mode:'lab',actor:{authenticated:true},endpoints:{price:'/api/ia/lab'+path}},
  priceRequest:async(suffix,body)=>(await w.api(path+suffix,body)).body};
 release=start(adapter);
 await new Promise(resolve=>setImmediate(resolve));
 const qty=page.querySelector('[name=quantity]');qty.value='45';
 page.querySelector('[name=date]').value=date;
 page.querySelector('[data-approved-compare]').click();
 await new Promise(resolve=>setImmediate(resolve));
 assert.match(page.textContent,/납품 가능 공급처 1곳/);assert.doesNotMatch(page.textContent,/최저 납품비/);
 qty.value='70';qty.dispatchEvent(new dom.window.Event('input',{bubbles:true}));
 assert.doesNotMatch(page.textContent,/납품 가능 공급처 1곳/);release();dom.window.close();
});
