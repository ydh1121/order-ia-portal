// Isolated mobile browser check. Provide a playwright-core entry and a local Chrome executable.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {once} from 'node:events';
import {pathToFileURL} from 'node:url';
import {signedWorkspace} from './r3-business-identities.fixture.mjs';
import {renderBusinessDirectory} from '../src/server/r3-business-directory-page.mjs';
import {r3ProductAsset} from '../src/server/r3-product-page.mjs';
import {managementCss} from '../src/server/research-app/management.mjs';

test('390px real browser reads signed ledgers and saves multi-site changes on loopback', {skip:!process.env.ORDER_MGMT_PLAYWRIGHT,timeout:60000}, async t=>{
 const {chromium}=await import(pathToFileURL(process.env.ORDER_MGMT_PLAYWRIGHT));
 const f=signedWorkspace(),now=new Date().toISOString(),writes=[];
 const insert=f.db.prepare("INSERT INTO order_operation VALUES('purchase',?,?,'site',?,1,'PAID',?,?,?)");
 const due=new Date(Date.now()+86400000).toISOString().slice(0,10);
 for(const [org,id,product] of [['store','buyer','테스트 품목'],['other','buyer2','외부 품목']])insert.run('order-'+id,org,id,JSON.stringify({product,quantity:40,paid:240000,total:240000,paymentMethod:'cash',supplierId:'farm',serviceDate:due}),now,now);
 f.db.prepare("INSERT INTO r3_case(id,kind,org_id,site_id,state,revision,created_by,updated_at) VALUES('review','delivery','store','site','SETTLEMENT_REVIEW',1,'test',?)").run(now);
 const server=createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://127.0.0.1');
   let out;
   if(url.pathname.startsWith('/api/ia/')){
    const chunks=[];for await(const c of req)chunks.push(c);
    const json=chunks.length?JSON.parse(Buffer.concat(chunks).toString()):undefined;
    if(json)writes.push(url.pathname);
    out=await f.request('buyer',url.pathname+url.search,json,json?{csrf:req.headers['x-ia-csrf'] || 'missing'}:{});
   } else if(url.pathname.startsWith('/ia/r3-product/'))out=r3ProductAsset(url.pathname);
   else if(url.pathname==='/sites')out=new Response(renderBusinessDirectory('0123456789abcdef'),{headers:{'Content-Type':'text/html'}});
   else if(url.pathname==='/management.mjs'||url.pathname==='/adapter.mjs'){
    const file=url.pathname==='/management.mjs'?'../src/server/research-app/management.mjs':'../src/server/product-app-adapter.mjs';
    out=new Response(await readFile(new URL(file,import.meta.url)),{headers:{'Content-Type':'text/javascript'}});
   }else if(['/delivery-schedule','/payment-settlements'].includes(url.pathname)){
    const html='<!doctype html><meta name="viewport" content="width=device-width"><style>body{margin:0}'+managementCss+'</style><main></main><script type="module">import {mountResearchManagement} from "/management.mjs";import {installProductAdapter} from "/adapter.mjs";const adapter=installProductAdapter({actor:{id:"buyer",authenticated:true}});mountResearchManagement({container:document.querySelector("main"),adapter,screen:'+JSON.stringify(url.pathname.slice(1))+',navigate:route=>{document.querySelector("main").dataset.order=adapter.selectedPurchaseId;}});</script>';
    out=new Response(html,{headers:{'Content-Type':'text/html'}});
   }else out=new Response(null,{status:404});
   res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()));
  }catch(e){res.writeHead(500);res.end(String(e.message));}
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>{server.closeAllConnections();server.close();});
 const base='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch({executablePath:process.env.ORDER_MGMT_CHROME||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:390,height:844}});
 await page.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const screen of ['delivery-schedule','payment-settlements']){
  await page.goto(base+'/'+screen);await page.getByText('테스트 품목',{exact:true}).waitFor();assert.equal(await page.getByText('외부 품목',{exact:true}).count(),0);
  if(screen==='payment-settlements')await page.getByText('정산 검토 대기',{exact:true}).waitFor();
  await page.getByRole('button',{name:'주문 상세'}).click();assert.equal(await page.locator('main').getAttribute('data-order'),'order-buyer');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=390));
 }
 assert.deepEqual(writes,[]);
 await page.goto(base+'/sites');await page.getByText('등록된 사업장이 없습니다.').waitFor();
 await page.getByRole('button',{name:'사업장 추가'}).click();await page.locator('#business-name').fill('마포 매장');
 await page.getByRole('button',{name:'저장',exact:true}).click();await page.getByRole('button',{name:/마포 매장/}).waitFor();
 await page.getByRole('button',{name:/마포 매장/}).click();await page.locator('#business-name').fill('저장 전 이름');
 await page.locator('#business-form [data-action="business-body-cancel"]').click();
 await page.getByRole('dialog').getByRole('button',{name:'취소',exact:true}).click();
 assert.equal(await page.locator('#business-name').inputValue(),'저장 전 이름');
 await page.locator('#business-form [data-action="business-body-cancel"]').click();
 await page.getByRole('dialog').getByRole('button',{name:'확인',exact:true}).click();await page.getByRole('button',{name:/마포 매장/}).waitFor();
 const actual=await (await f.request('buyer','/api/ia/r3-role/businesses')).json();assert.deepEqual(actual.businesses.map(b=>b.profile.name),['마포 매장']);
 assert.equal((await (await f.request('buyer2','/api/ia/r3-role/businesses')).json()).businesses.length,0);
 assert.deepEqual(writes,['/api/ia/r3-role/businesses']);assert.deepEqual(errors,[]);
});
