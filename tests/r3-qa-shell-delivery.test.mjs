import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {registerHooks} from 'node:module';
import {createPrivateResearchAssets} from './helpers/private-research-assets.mjs';

test('the approved QA shell renders its original HTML without loading the catalog or historical artifacts',async()=>{
  const loaded=[];
  const observer=registerHooks({load(url,context,nextLoad){
    loaded.push(url);
    return nextLoad(url,context);
  }});
  const nonce='a'.repeat(36);
  let html;
  try{
    const {renderR3Qa}=await import('../src/server/r3-qa-shell.mjs');
    html=renderR3Qa(nonce);
  }finally{observer.deregister();}
  const heavy=loaded.filter(url=>url.endsWith('/r3-qa-page.mjs')||url.includes('-history.gen.mjs')||/\/product-ui\/(catalog|runtime)\.gen\.mjs$/.test(url));
  assert.deepEqual(heavy,[]);
  // The host embeds the shared server-backed quote silhouette and lock controller.
  // Its navigation, feedback controls and rendered shell markup stay byte-pinned.
  const markup=html.slice(0,html.indexOf('<script')).replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'');
  assert.equal(createHash('sha256').update(markup).digest('hex'),'5da77037752eb4988dcba6ad34c9f5763aabb440548e227b85cdaa0eb2855ecd');
  // Preserve the exact issued QA39 shell as the current script gains calculator-mode navigation.
  const {readVerifiedPart}=await import('../src/server/private-review-part.mjs');
  const priorParts=await readVerifiedPart(createPrivateResearchAssets(),'https://qa.example','qa-shell','a150b80c5fd80e701028b53fcdb2d944123ddcc4ecb3c7004947adfdd8237164');
  assert.equal(createHash('sha256').update(priorParts.join(nonce)).digest('hex'),'1d9e279891ed99469612f71a27df4ad9d5c2d143dcbf8d398291a78dd0eae3d6');
  assert.equal(createHash('sha256').update(html).digest('hex'),'2708549c38339ab65a0a0c99cb153b4eca19a4428f0cf8a64d4ac8ae771d08e5');
  const {renderR3Qa:legacyEntry}=await import('../src/server/r3-qa-page.mjs');
  assert.equal(legacyEntry(nonce),html);
});

test('the compressed production shell preserves every reviewed byte and binds the request nonce',async()=>{
  const {renderPackedQaShell}=await import('../src/server/r3-qa-packed-shell.mjs');
  const {renderR3Qa}=await import('../src/server/r3-qa-shell.mjs');
  const binding=createPrivateResearchAssets(),origin='https://qa.example';
  for(const nonce of ['a'.repeat(36),'9e'.repeat(18)])assert.equal(await renderPackedQaShell(nonce,binding,origin),renderR3Qa(nonce));
  await assert.rejects(renderPackedQaShell('bad"nonce'),/Invalid QA shell nonce/);
});

test('unavailable and invalid shell deliveries fail closed and can be retried',async()=>{
  const {renderPackedQaShell}=await import('../src/server/r3-qa-packed-shell.mjs');
  const {qaShellDigest}=await import('../src/server/r3-ui/qa-shell-pack.gen.mjs');
  const {onRequest}=await import('../functions/ia/[[path]].js');
  const origin='https://qa.example',nonce='a'.repeat(36);
  const path='/ia/research-releases/qa-shell/'+qaShellDigest+'.json.gz';
  const response=await onRequest({request:new Request(origin+path),env:{}});
  assert.equal(response.status,404);
  await assert.rejects(renderPackedQaShell(nonce,null,origin),/unavailable/);
  let calls=0;
  const assets=createPrivateResearchAssets();
  const binding={fetch(request){
    assert.equal(new URL(request.url).pathname,path);
    if(++calls===1)return new Response(null,{status:404});
    if(calls===2)return new Response('broken bytes');
    return assets.fetch(request);
  }};
  await assert.rejects(renderPackedQaShell(nonce,binding,origin),/Missing immutable/);
  await assert.rejects(renderPackedQaShell(nonce,binding,origin),/integrity mismatch/);
  const [first,second]=await Promise.all([renderPackedQaShell(nonce,binding,origin),renderPackedQaShell('b'.repeat(36),binding,origin)]);
  assert.equal(first.split(nonce).length,3);
  assert.equal(second.split('b'.repeat(36)).length,3);
  assert.equal(calls,4);
  assert.equal(await renderPackedQaShell(nonce,binding,origin),first);
  assert.equal(calls,4);
});
