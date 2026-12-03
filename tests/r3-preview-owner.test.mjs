import {createPrivateResearchAssets} from './helpers/private-research-assets.mjs';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,generateKeyPairSync,sign} from 'node:crypto';
import {handlePreview} from '../functions/_middleware.js';
import {onRequest as iaPage} from '../functions/ia/[[path]].js';
import {handleIaRequest} from '../src/server/router.mjs';
import {sameOrigin} from '../src/server/owner-session.mjs';

const authSql=new DatabaseSync(':memory:');authSql.exec(readFileSync(new URL('../migrations/0013_owner_session_revocations.sql',import.meta.url),'utf8'));
const authDb={prepare(sql){return {bind(...values){const stmt=authSql.prepare(sql);return {first:async()=>stmt.get(...values),run:async()=>stmt.run(...values)};}};}};
const origin='https://qa-test.order-ia-portal.pages.dev';
const team='https://qa-test.cloudflareaccess.com';
const owner='owner@example.invalid', reviewer='reviewer@example.invalid';
const audience='preview_test_1234567890';
const env={ASSETS:createPrivateResearchAssets(),ORDER_QA_DB:authDb,IA_PREVIEW_OWNER_ORIGIN:origin,IA_OWNER_EMAIL:owner,IA_OWNER_SESSION_KEY:randomBytes(32).toString('base64url'),
  IA_ACCESS_TEAM_DOMAIN:team,IA_ACCESS_AUD:audience,IA_ROLE_BINDINGS_JSON:JSON.stringify({[owner]:'OWNER',[reviewer]:'REVIEWER'})};
const keys=generateKeyPairSync('rsa',{modulusLength:2048});
const jwk={...keys.publicKey.export({format:'jwk'}),kid:'preview-key',alg:'RS256'};
const getKeys=async url=>{
  assert.equal(url,team+'/cdn-cgi/access/certs');
  return Response.json({keys:[jwk]});
};
function token(email) {
  const now=Math.floor(Date.now()/1000);
  const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
  const content=encode({alg:'RS256',kid:jwk.kid})+'.'+encode({iss:team,aud:[audience],sub:'owner-fixture',email,iat:now,exp:now+300});
  return content+'.'+sign('RSA-SHA256',Buffer.from(content),keys.privateKey).toString('base64url');
}
function visit(request,config=env){
  return handlePreview({request,env:config,next:(forwarded=request)=>iaPage({request:forwarded,env:config})},getKeys);
}
const entry=(email)=>new Request(origin+'/ia/',{headers:email?{'Cf-Access-Jwt-Assertion':token(email)}:{}});
test('preview document verifies assigned owner, creates host session, serves the original IA menu and an independent QA desk',async()=>{
  const page=await visit(entry(owner));assert.equal(page.status,200);
  assert.match(page.headers.get('Set-Cookie'),/^__Host-ia_session=.*; Path=\/; Max-Age=43200; Secure; HttpOnly; SameSite=Strict$/);
  assert.match(page.headers.get('X-Robots-Tag'),/noindex/);
  const html=await page.text();
  assert.match(html,/<nav id="nav">[\s\S]*?class="ia-tool-link" href="\/ia\?view=qa-lab" target="_blank" rel="noopener noreferrer"[\s\S]*?<\/nav>/);
  assert.match(html,/id="view-overview"/);
  assert.doesNotMatch(html,/<h1>Order\. 비공개 IA<\/h1>|class="ia-review-nav"/);
  const cookie=page.headers.get('Set-Cookie').split(';')[0];
  const desk=await visit(new Request(origin+'/ia?view=qa-lab',{headers:{Cookie:cookie}}));
  assert.equal(desk.status,200);assert.equal(desk.headers.get('Set-Cookie'),null);
  const unavailable=await visit(new Request(origin+'/ia?view=qa-lab',{headers:{Cookie:cookie}}),{...env,ASSETS:{fetch:async()=>new Response('corrupt')}});
  assert.equal(unavailable.status,503);assert.match(unavailable.headers.get('Cache-Control'),/no-store/);
  const reviewHtml=await desk.text();
  assert.match(reviewHtml,/<div class="lab-app" id="lab">/);
  assert.match(reviewHtml,/<iframe id="frame" sandbox="allow-scripts"/);
  for(const mode of ['focus','board','dual'])assert.ok(reviewHtml.includes('data-mode="'+mode+'"'),'the default QA desk retains '+mode+' review');
  assert.match(reviewHtml,/id="state-buttons"/);assert.match(reviewHtml,/id="new"[^>]*data-lab-action="pin-mode"/);
  assert.doesNotMatch(reviewHtml,/id="product-lab"|id="live-run"/);
  const me=await handleIaRequest(new Request(origin+'/api/ia/auth/me',{headers:{Cookie:cookie}}),env);
  const identity=await me.json();assert.equal(identity.role,'OWNER');assert.ok(identity.csrf);
  const endpoint=origin+'/api/ia/auth/logout';
  const authenticated={Origin:origin,Cookie:cookie,'X-IA-CSRF':identity.csrf};
  assert.equal((await handleIaRequest(new Request(endpoint,{method:'POST',headers:{...authenticated,'X-IA-CSRF':''}}),env)).status,403);
  assert.equal((await handleIaRequest(new Request(endpoint,{method:'POST',headers:authenticated}),env)).status,200);
});
test('new session requires the configured Access owner on the exact alias',async()=>{
  for(const request of [entry(),entry(reviewer),entry('unregistered@example.invalid')]){
    const response=await visit(request);assert.equal(response.status,403);assert.equal(response.headers.get('Set-Cookie'),null);
  }
  const different=new Request('https://another.order-ia-portal.pages.dev/ia/',{headers:{'Cf-Access-Jwt-Assertion':token(owner)}});
  assert.equal((await visit(different)).status,404);
  assert.equal((await visit(entry(owner),{...env,IA_PREVIEW_OWNER_ORIGIN:'https://order-ia-portal.pages.dev'})).status,404);
  const me=await handleIaRequest(new Request(origin+'/api/ia/auth/me',{headers:{'Cf-Access-Jwt-Assertion':token(owner)}}),env);
  assert.equal(me.status,401);
});
test('preview writes require exact origin, production origin is independently pinned',()=>{
  const req=site=>new Request(site+'/api/ia/auth/logout',{method:'POST',headers:{Origin:site}});
  assert.equal(sameOrigin(req(origin),env),true);
  assert.equal(sameOrigin(req(origin),{}),false);
  assert.equal(sameOrigin(req('https://order-ia-portal.pages.dev'),env),false);
  const foreign=new Request(origin+'/api/ia/auth/logout',{method:'POST',headers:{Origin:'https://other.example'}});
  assert.equal(sameOrigin(foreign,env),false);
});
