import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mountResearchManagement,mountManagementSummary} from '../src/server/research-app/management.mjs';
import {renderBusinessDirectory} from '../src/server/r3-business-directory-page.mjs';
import {researchRoute} from '../src/server/research-app/routes.mjs';
import {signedWorkspace,origin} from './r3-business-identities.fixture.mjs';
const {JSDOM}=createRequire(new URL('./build-tools/package.json',import.meta.url))('jsdom');

function transport(f,who) {
 async function read(path,body) {
   const r=await f.request(who,path,body),data=await r.json();
   if(!r.ok)throw Object.assign(new Error(data.error),{status:r.status});
   return data;
 }
 return {request:(path,body)=>read('/api/ia/product'+path,body),roleRequest:(path,body)=>read('/api/ia/r3-role'+path,body)};
}
function setupRecords(f){
 const order=f.db.prepare("INSERT INTO order_operation VALUES('purchase',?,?,?, ?,1,'PAID',?, ?,?)");
 const settled=f.db.prepare("INSERT INTO r3_case(id,kind,org_id,site_id,state,revision,created_by,updated_at) VALUES(?,'delivery',?,'site',?,1,'supplier',?)");
 const day=new Date(Date.now()+86400000).toISOString().slice(0,10),now=new Date().toISOString();
 for(const [who,org,tag] of [['buyer','store','OWN'],['buyer2','other','FOREIGN']]){
   order.run('order-'+tag,org,'site',who,JSON.stringify({product:tag+' eggs',supplierId:'farm',quantity:40,total:240000,paid:240000,serviceDate:day,shipmentOrigin:tag+' farm',paymentMethod:'cash'}),now,now);
   settled.run('settlement-'+tag,org,'SETTLEMENT_REVIEW',now);
 }
 settled.run('unrelated-state','store','SCHEDULED',now);
}
const flush=()=>new Promise(resolve=>setTimeout(resolve,0));
async function waitFor(check) {for(let i=0;i<80;i++){if(check())return;await flush();}assert.ok(check());}
test('scoped management panels and body show genuine purchases, dated deliveries and settlement reviews',async t=>{
 const f=signedWorkspace();setupRecords(f);
 const dom=new JSDOM('<main></main>',{url:origin});t.after(()=>dom.window.close());
 const container=dom.window.document.querySelector('main'),adapter=transport(f,'buyer');
 const transitions=[];const navigate=route=>transitions.push(route);
 const list=await adapter.roleRequest('?settlements=1&context=1');
 assert.deepEqual(list.cases.map(x=>x.id),['settlement-OWN']);
 const buy=await adapter.request('/purchases');
 assert.deepEqual(buy.items.map(x=>x.id),['order-OWN']);
 for(const screen of ['delivery-schedule','payment-settlements']){
   const handle=mountResearchManagement({container,screen,adapter,navigate});await handle.ready;
   assert.match(container.textContent,/OWN eggs/);assert.doesNotMatch(container.textContent,/FOREIGN/);
   const details=container.querySelector('details');assert.ok(details.open);
   if(screen==='delivery-schedule')assert.match(details.textContent,/40.*출고처.*OWN farm/);
   else {assert.match(details.textContent,/240,000원/);assert.match(container.textContent,/정산 검토 대기/);}
   container.querySelector('.mgmt-actions button').click();assert.equal(adapter.selectedPurchaseId,'order-OWN');assert.deepEqual(transitions.pop(),{screen:'store-purchase',state:'select'});
   handle();assert.equal(container.childElementCount,0);
   const summary=mountManagementSummary({container,screen,adapter});await summary.ready;
   assert.equal(container.querySelectorAll('button').length,0);assert.doesNotMatch(container.textContent,/FOREIGN/);
   assert.match(container.textContent,screen==='delivery-schedule'?/OWN eggs/:/정산 검토 대기1건/);summary();
 }
 const denied=mountResearchManagement({container,screen:'payment-settlements',adapter:transport(f,'no-membership')});await denied.ready;
 assert.match(container.textContent,/확인할 수 없어요/);assert.doesNotMatch(container.textContent,/240,000원|OWN eggs/);denied();
 assert.equal(researchRoute({screen:'delivery-schedule',state:'detail'}).kind,'page');assert.equal(researchRoute({screen:'store-settings',state:'list'}).kind,'page');
});
test('native regular multi-site body preserves cancellation and stores only the authenticated owner’s mutations',async t=>{
 const f=signedWorkspace(),path='/api/ia/r3-role/businesses';
 for(const [who,id,name] of [['buyer','business-a','마포점'],['buyer','business-b','서초점'],['buyer2','business-c','다른 계정 매장']]){
   const res=await f.request(who,path,{id,requestKey:crypto.randomUUID(),expectedRevision:0,deleted:false,profile:{name}});assert.equal(res.status,200,await res.text());
 }
 const dom=new JSDOM(renderBusinessDirectory('localTest'),{url:origin+'/ia?view=businesses-r3',runScripts:'outside-only'});t.after(()=>dom.window.close());
 const w=dom.window,d=w.document,$=id=>d.getElementById(id);
 const calls=[];w.structuredClone=structuredClone;let accept=false;
 w.confirm=()=>accept;
 w.regions={listRegionRoots:()=>[],listRegionLeaves:()=>[],regionSelection:()=>null};
 w.fetch=async (url,options={})=>{const body=options.body?JSON.parse(options.body):undefined;calls.push({url,body});return f.request('buyer',new URL(url,origin).pathname,body);};
 const code=d.querySelector('script[type="module"]').textContent.replace(/import\s+[^;]+;/g,'');
 w.eval(code);
 await waitFor(()=>$('business-count').textContent==='2개');
 assert.ok($('business-form').hidden);assert.doesNotMatch($('business-list').textContent,/다른 계정 매장/);
 $('business-add').click();assert.equal($('business-form').hidden,false);
 $('business-name').value='저장 전 수정';d.querySelector('[data-action="business-body-cancel"]').click();await flush();assert.equal($('business-name').value,'저장 전 수정');assert.equal($('business-form').hidden,false);
 accept=true;d.querySelector('[data-action="business-body-cancel"]').click();await waitFor(()=>$('business-form').hidden);
 assert.equal(calls.filter(c=>c.body).length,0);
 $('business-add').click();$('business-name').value='새 매장';$('business-form').dispatchEvent(new w.Event('submit',{cancelable:true}));
 await waitFor(()=>$('business-count').textContent==='3개' && $('business-form').hidden);
 [...d.querySelectorAll('.business-card')].find(b=>b.textContent.includes('새 매장')).click();
 $('business-name').value='수정한 매장';$('business-form').dispatchEvent(new w.Event('submit',{cancelable:true}));await waitFor(()=>$('business-form').hidden&&$('business-list').textContent.includes('수정한 매장'));
 [...d.querySelectorAll('.business-card')].find(b=>b.textContent.includes('수정한 매장')).click();$('business-delete').click();
 await waitFor(()=>$('business-count').textContent==='2개'&&$('business-form').hidden);
 const foreign=await (await f.request('buyer2',path)).json();assert.deepEqual(foreign.businesses.map(x=>x.profile.name),['다른 계정 매장']);
 assert.equal(calls.filter(c=>c.body).length,3);
});
