// Opt-in Chrome test. The host signs ephemeral Cloudflare Access identities and
// calls the actual Pages entry. Network traffic is restricted to this loopback.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {pathToFileURL} from 'node:url';
import {readFile} from 'node:fs/promises';
import {signedWorkspace,origin} from './r3-business-identities.fixture.mjs';
import {onRequest as pageHandler} from '../functions/ia/[[path]].js';
import {handleIaRequest} from '../src/server/router.mjs';

test('BUSINESS wallet only serves the two authorized customer sites and regular assets', {skip:!process.env.ORDER_WALLET_PLAYWRIGHT,timeout:65000},async t=>{
 const f=signedWorkspace(),at='2026-11-21T10:00:00Z';
 f.db.prepare("INSERT INTO r3_membership VALUES('buyer','BUYER','store','annex',1)").run();
 const add=f.db.prepare("INSERT INTO order_operation VALUES('purchase',?,?,?,?,1,'PAID',?,?,?)");
 for(const [id,org,site,owner,product,date] of [['w-new','store','site','buyer','새 특란','2026-11-21'],['w-old','store','annex','buyer','이전 대란','2026-10-15'],['w-foreign','other','site','buyer2','외부 고객 표시금지','2026-12-01']]){
   add.run(id,org,site,owner,JSON.stringify({product,quantity:20,serviceDate:date,date,total:180000,paid:180000,shipmentOrigin:'시험 출고처',supplierId:'farm',targetId:site,target:site==='annex'?'두 번째 사업장':'첫 사업장',paymentMethod:'cash'}),at,at);
 }
 const originalFetch=globalThis.fetch;
 globalThis.fetch=(input,...rest)=>String(input).startsWith(f.env.IA_ACCESS_TEAM_DOMAIN+'/')?f.certs(String(input)):originalFetch(input,...rest);
 t.after(()=>{globalThis.fetch=originalFetch;});
 async function routed(rel,authenticated=true,method='GET',headers={},body){
   const h=new Headers(headers);if(authenticated)h.set('Cf-Access-Jwt-Assertion',f.assertion('buyer'));
   const request=new Request(origin+rel,{method,headers:h,body});
   return rel.startsWith('/api/ia/')?handleIaRequest(request,f.env,{fetcher:f.certs}):pageHandler({request,env:f.env});
 }
 const customers=await routed('/ia?view=product-r3&screen=passes&state=grid');
 assert.equal(customers.status,200);
 const html=await customers.text();
 assert.match(html,/\/ia\/r3-product\/wallet\/collection\.mjs/);
 const asset=await routed('/ia/r3-product/wallet/collection.mjs');assert.equal(asset.status,200);
 const shipped=await asset.text();
 for(const text of [html,shipped])assert.doesNotMatch(text,/샘플(?:베이커리|카페|식당| 오더 패스)|reviewConsultationPass|\/ia\/research-assets\/|외부 고객 표시금지/);
 assert.doesNotMatch(shipped,/qa-fixture|reviewPasses|component-library/);
 assert.equal((await routed('/ia/r3-product/wallet/collection.mjs',false)).status,403);
 assert.equal((await routed('/ia/research-assets/example/scene/passes/grid/email.mjs')).status,403);
 assert.equal((await routed('/ia?view=product-r3&screen=component-library')).status,403);
 assert.equal((await routed('/ia/r3-product/wallet/extra.mjs')).status,404);
 const guest=await routed('/ia?view=product-r3&screen=passes&state=grid',false);
 assert.equal(guest.status,302);assert.match(guest.headers.get('location'),/^\/login\?.*returnView=product-r3/);
 const ledger=await (await routed('/api/ia/product/purchases')).json();assert.deepEqual(ledger.items.map(i=>i.id).sort(),['w-new','w-old']);
 const seen=[],errors=[];
 const server=createServer(async(req,res)=>{
   try {
     const path=req.url;
     seen.push([req.method,path]);
     let out;
     if(path.startsWith('/vendor/fonts/'))out=new Response(await readFile(new URL('../public/vendor/fonts/pretendard-variable-9599f12fd42f.woff2',import.meta.url)),{headers:{'Content-Type':'font/woff2'}});
     else if(path==='/favicon.ico')out=new Response(null,{status:204});
     else if(path.startsWith('/ia')||path.startsWith('/api/ia/')){
       const auth=/(?:^|;\s*)test_member=buyer(?:;|$)/.test(req.headers.cookie || '');
       const chunks=[];for await(const chunk of req)chunks.push(chunk);
       const headers={...req.headers};if(headers.origin)headers.origin=origin;
       out=await routed(path,auth,req.method,headers,chunks.length?Buffer.concat(chunks):undefined);
     } else out=new Response(null,{status:404});
     res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()));
   }catch(error){errors.push(error.message);res.writeHead(500);res.end('Local fixture error');}
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>{server.closeAllConnections();server.close();});
 const base='http://127.0.0.1:'+server.address().port;
 const {chromium}=await import(pathToFileURL(process.env.ORDER_WALLET_PLAYWRIGHT));
 const browser=await chromium.launch({executablePath:process.env.ORDER_WALLET_CHROME||'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']});t.after(()=>browser.close());
 const context=await browser.newContext({viewport:{width:390,height:844}});await context.addCookies([{name:'test_member',value:'buyer',url:base}]);const page=await context.newPage();
 await page.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/ia?view=product-r3&screen=passes&state=grid');
 try {await page.locator('[data-pass-data-state=ready]').waitFor({timeout:12000});}
 catch(error){throw Error('Wallet did not load: '+JSON.stringify({errors,seen,status:await page.locator('#order-app-status').textContent(),alert:await page.locator('[role=alert]').allTextContents()}));}
 const cards=page.locator('.pass-stage [data-pass-id]');
 const ids=()=>cards.evaluateAll(nodes=>nodes.map(n=>n.dataset.passId));
 assert.deepEqual((await ids()).sort(),['w-new','w-old']);
 assert.equal(await page.locator('body').getByText('외부 고객 표시금지').count(),0);
 await page.getByRole('combobox',{name:/오더 패스 정렬/}).click();
 await page.getByRole('option',{name:'이전 날짜순'}).click();
 await page.waitForFunction(()=>document.querySelector('.pass-stage [data-pass-id]')?.dataset.passId==='w-old');
 assert.deepEqual(await ids(),['w-old','w-new']);
 await page.locator('[data-pass-id=w-old] [data-action=pass-detail]').click();
 await page.locator('.expanded-pass:not([hidden])').waitFor();
 assert.match(await page.locator('.expanded-pass').innerText(),/이전 대란/);
 await page.locator('[data-action=close-ticket]').click();
 const chips=page.locator('.site-chips [data-site]');assert.equal(await chips.count(),3);
 await chips.nth(1).click();await page.waitForFunction(()=>document.querySelectorAll('.pass-stage [data-pass-id]').length===1);
 const header=await page.locator('#order-app-header').boundingBox(),back=await page.locator('[data-app-back]').boundingBox();
 assert.equal(Math.round(header.height),122);assert.equal(Math.round(back.y-header.y),78);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=390));
 assert.deepEqual(errors,[]);
 await page.route('**/ia/r3-product/wallet/collection.mjs',route=>route.abort());
 await page.reload();await page.getByRole('button',{name:'다시 불러오기'}).waitFor();
 await page.unroute('**/ia/r3-product/wallet/collection.mjs');
 await page.getByRole('button',{name:'다시 불러오기'}).click();await page.locator('[data-pass-data-state=ready]').waitFor();
 assert.ok(seen.every(([method,path])=>method==='GET'&&!path.startsWith('/ia/research-')));
});
