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
  // Keep every other control byte-identical when adding the isolated preview.
  const {previewLink,previewLinkCss}=await import('../src/server/r3-ui/approved-shell.mjs');
  assert.ok(markup.includes('<h2>검토 기록</h2>'+previewLink+'<button id="close-drawer"'));
  assert.match(previewLink,/href="\/multi-quote\/" target="_blank" rel="noopener noreferrer"[^>]*>다품목 견적\(미리보기\)/);
  assert.equal(markup.split('/multi-quote/').length,2);
  assert.match(markup,/maximum-scale=1,viewport-fit=cover"/);
  assert.equal(createHash('sha256').update(markup.replace(previewLink,'').replace(',viewport-fit=cover','')).digest('hex'),'79f73b27dc9518fcb796c6d89e2dd9b2ea0a37b73f0f0f2e1827cbcd2bae0cb1');
  // Preserve the exact issued QA39 shell as the current script gains calculator-mode navigation.
  const {readVerifiedPart}=await import('../src/server/private-review-part.mjs');
  // Preserve R15 in full. Only the shared lock stylesheet and its public
  // markup function may differ, including in the embedded review client.
  const {quoteLockCss,quoteLockMarkup,mountQuoteLock}=await import('../src/server/research-app/quote-preview.mjs');
  const {browserFunction}=await import('../src/server/browser-source.mjs');
  const beforeVeil=(await readVerifiedPart(createPrivateResearchAssets(),'https://qa.example','qa-shell',
    'c57276fc4a9d76a6440c791985aa7ad66372d1bd73462a70c9b58d10719fdfab')).join(nonce);
  assert.equal(createHash('sha256').update(beforeVeil).digest('hex'),'4e78d5baa9e2f502b9bfd722b6b679d7483f6aea3068a796680460442b40dd39');
  const oldStyle=beforeVeil.slice(beforeVeil.indexOf('\n[data-order-result].oq-lock{'),beforeVeil.indexOf('</style>'));
  const oldRenderer=beforeVeil.slice(beforeVeil.indexOf('((__name)=>(function quoteLockMarkup('),beforeVeil.indexOf(','+browserFunction(mountQuoteLock)));
  assert.ok(oldStyle && oldRenderer);
  // R17 is still executable byte-for-byte. The only live changes are the
  // recorded-pin guard and the build-independent current address.
  const beforeStableAddress=(await readVerifiedPart(createPrivateResearchAssets(),'https://qa.example','qa-shell',
    '91584a2d0b641a50915464c85effcbefe2d1e5cb7594ed663df75b563a24e7a8')).join(nonce);
  assert.equal(createHash('sha256').update(beforeStableAddress).digest('hex'),'6afafe627fb91a7d3f21996c02bb514d1215446d094c11fb9e7031c148c3bab5');
  // Published screens retain their exact stylesheet. Only the live product
  // no longer suppresses the browser's native keyboard focus indicator.
  const suppression='[data-order-result] button:focus-visible{outline:0}';
  const publishedStyle=beforeStableAddress.slice(beforeStableAddress.indexOf('\n[data-order-result].oq-lock{'),beforeStableAddress.indexOf('</style>'));
  assert.equal(publishedStyle.split(suppression).length,2);
  assert.equal(publishedStyle.replace(suppression,''),quoteLockCss);
  assert.equal(beforeStableAddress,beforeVeil.replace(oldStyle,()=>publishedStyle).replace(oldRenderer,()=>browserFunction(quoteLockMarkup)));
  const current=beforeStableAddress
    .replace('const address=researchExports.address(context);',`// A recorded pin can still match the current build until the next release.
        const pinned=sameOriginUrl(location.href).searchParams.get('artifactHash')===item.hash;
        const address=researchExports.address({...context,pinned});`)
    .replace('function address(arguments_){\n    const {url}=executionRoute(arguments_);',`function address(arguments_){
    const {url,data}=executionRoute(arguments_);
    // Only the current mobile shortcut follows deployments. Recorded previews
    // and downloaded execution links retain their verified release.
    if(data.version==='current'&&!arguments_.pinned)url.searchParams.delete('build');`);
  // Keep R21 byte-exact for recorded reviews. Only bootQaHost can differ
  // in R22. Its source and every byte outside the function are pinned.
  const issued=(await readVerifiedPart(createPrivateResearchAssets(),'https://qa.example','qa-shell',
    '5166bcfdae7bd41bb8ff562dc3a7dd5a40de68a3455602018f97841e23fa3aa2')).join(nonce);
  assert.equal(issued,current);
  const begin=issued.indexOf('((__name)=>(function bootQaHost(');
  const end=issued.indexOf(')('+JSON.stringify(nonce),begin);
  assert.ok(begin>0&&end>begin);
  const oldHost=issued.slice(begin,end);
  assert.equal(createHash('sha256').update(oldHost).digest('hex'),'6b3fb40748496b54bb5a46faefa4fcc76c1b6ff6e5652e7444f9914c66421c91');
  const {bootQaHost}=await import('../src/server/r3-ui/host.mjs');
  const synchronized=(await readVerifiedPart(createPrivateResearchAssets(),'https://qa.example','qa-shell',
    '6681ed271944cd15841e0ae0ee150e9dfc5dc5eafca7f414fcae53921c208819')).join(nonce);
  assert.equal(synchronized,issued.replace(oldHost,()=>browserFunction(bootQaHost)));
  // R23 removes the asset galleries from navigation only.
  const {bootApprovedShell}=await import('../src/server/r3-ui/approved-controller.mjs');
  const startController=synchronized.indexOf('((__name)=>(function bootApprovedShell(');
  const endController=synchronized.indexOf('),(((__name)=>(function mountReviewDownloads(',startController);
  assert.ok(startController>0&&endController>startController);
  const controller=synchronized.slice(startController,endController);
  assert.equal(createHash('sha256').update(controller).digest('hex'),'3909c22d7326ebf26c1f28c1f753539b449874c57555251da64ce84361750182');
  const pr76=(await readVerifiedPart(createPrivateResearchAssets(),'https://qa.example','qa-shell',
    'e91cb7476fbac6de2144347460c033e68f9d20bd82e8bbae0806066fe2da71d2')).join(nonce);
  assert.equal(createHash('sha256').update(pr76).digest('hex'),'84e9c056a40e5f976582265f0195648e0ef6dfb5f3aff95ded6e529c47482309');
  assert.equal(pr76.replace(previewLink,'').replace(previewLinkCss,''),synchronized.replace(controller,()=>browserFunction(bootApprovedShell)));
  const pr84=(await readVerifiedPart(createPrivateResearchAssets(),'https://qa.example','qa-shell',
    '0618556065aa598bcf700b3735ecae54a9235d86af32128aadf4bd0852eaf19b')).join(nonce);
  assert.equal(pr84,pr76.replace(suppression,''));
  // The same coarse-pointer declaration now comes from the product stylesheet.
  // Pin its exact content, destination and every other byte of the host.
  const {touchFieldCss,tapHighlightCss}=await import('../src/server/order-engine/browser/business-directory.mjs');
  const tap='html,body,body *{-webkit-tap-highlight-color:transparent}';
  assert.equal(tapHighlightCss,'@media (any-pointer:coarse){'+tap+'}');
  const fields=touchFieldCss+'\n}';
  const earlierTouch='  '+tap+'\n'+fields;
  const sharedTouch=fields+'\n'+tapHighlightCss;
  assert.ok(pr84.includes(earlierTouch));
  assert.equal(html,pr84.replace(earlierTouch,()=>sharedTouch));
  assert.ok(!html.includes(suppression));
  const pr54=(await readVerifiedPart(createPrivateResearchAssets(),'https://qa.example','qa-shell',
    'c3a42b90ad6f2e8381fac752caf09faf9669c1e361d0941133e36c16e4984c9a')).join(nonce);
  assert.equal(createHash('sha256').update(pr54).digest('hex'),'3afd9f37988d08c4e597980e877717125b317527304a032dedce9880bcc6046d');
  const previousMarkup=pr54.slice(0,pr54.indexOf('<script'));
  const {reviewDialogScrollCss}=await import('../src/server/r3-ui/approved-shell.mjs');
  const beforeDialogScroll=(await readVerifiedPart(createPrivateResearchAssets(),'https://qa.example','qa-shell',
    'ecd0f808824e4c251863ff3ff9eeb0394fdb4ca4583a4f7eaf62b961b7f87f91')).join(nonce);
  assert.equal(createHash('sha256').update(beforeDialogScroll).digest('hex'),'ae2c56d3f5724f7edfcba5706d5647f8362647e620ac21ddd1f4bdb75b04234f');
  const beforeClipboard=(await readVerifiedPart(createPrivateResearchAssets(),'https://qa.example','qa-shell',
    'b7f05796e0ec7cc8977fd46255bb247df09a70205e83fb6a963ac2816be361b3')).join(nonce);
  assert.equal(createHash('sha256').update(beforeClipboard).digest('hex'),'46a2972c6a77fcda384525d8921fcc443675e358bdb1d1a53146acf9cdb03f70');
  assert.equal(beforeClipboard.replace(reviewDialogScrollCss,''),beforeDialogScroll);
  assert.match(markup,/id="copy-address"/);
  assert.match(html,/navigator\.clipboard\.writeText/);
  const liveMarkup=beforeDialogScroll.slice(0,beforeDialogScroll.indexOf('<script'));
  const [prefix,suffix,...more]=liveMarkup.split(oldStyle);
  assert.equal(more.length,0);assert.ok(prefix&&suffix);
  assert.ok(previousMarkup.startsWith(prefix)&&previousMarkup.endsWith(suffix));
  const oldLock=previousMarkup.slice(prefix.length,-suffix.length);
  assert.equal(createHash('sha256').update(oldLock).digest('hex'),'51220cfee972c7288ec0513b11d58663985eef46e886484a324159cea5635362');
  const priorParts=await readVerifiedPart(createPrivateResearchAssets(),'https://qa.example','qa-shell','a150b80c5fd80e701028b53fcdb2d944123ddcc4ecb3c7004947adfdd8237164');
  assert.equal(createHash('sha256').update(priorParts.join(nonce)).digest('hex'),'1d9e279891ed99469612f71a27df4ad9d5c2d143dcbf8d398291a78dd0eae3d6');
  // The independently audited PR40 shell remains byte-exact as live keyboard and reply behavior changes.
  const audited=await readVerifiedPart(createPrivateResearchAssets(),'https://qa.example','qa-shell','60ef5373ff49acb2c5504e648a00257edf9d9f3d9cfb3f549199b632fed729d5');
  assert.equal(createHash('sha256').update(audited.join(nonce)).digest('hex'),'3f7db6ac020c8f54d0b3f8f3f56863cdb3782a29311b81e39440e578facb8f55');
  // PR42's shell stays available byte-for-byte. Only the live host script
  // changes to recover concurrent stale thread and pin reads after a save.
  const beforeRetry=await readVerifiedPart(createPrivateResearchAssets(),'https://qa.example','qa-shell','1f052674e8601ba175caf677fdcd69b6d1e442a49224bd2ef6664e2af47dea68');
  const previous=beforeRetry.join(nonce);
  assert.equal(createHash('sha256').update(previous).digest('hex'),'bfbb8fecf4b26d802b883eef7d79b26003d2942cc300261ad13451616163e0a8');
  assert.equal(previousMarkup,previous.slice(0,previous.indexOf('<script')));
  const beforeBoardFocus=await readVerifiedPart(createPrivateResearchAssets(),'https://qa.example','qa-shell','ce53fd4cf5ca12ff916cb5a78964a8fd7a32ef11fcdfc11b7248bfd268a3437e');
  const priorHtml=beforeBoardFocus.join(nonce);
  assert.equal(createHash('sha256').update(priorHtml).digest('hex'),'07d8c0e042ab4ce036ce4fe3f4f0906a14f1e087655dac56b2f48917e80cfe72');
  assert.equal(previousMarkup,priorHtml.slice(0,priorHtml.indexOf('<script')));
  const beforeCarry=await readVerifiedPart(createPrivateResearchAssets(),'https://qa.example','qa-shell','bd38a561439a2ab76d3185cadd86fe27d9ec9e1a67908d50a03db5712167d4bb');
  assert.equal(createHash('sha256').update(beforeCarry.join(nonce)).digest('hex'),'6232783f36f097c426ddde5cd0f019afb5f8e94876c749a4becabb7589eaa569');
  // Keep the exact PR47 shell. The live script now filters both the example
  // list and its counts by quote mode without changing the surrounding markup.
  const beforeModes=await readVerifiedPart(createPrivateResearchAssets(),'https://qa.example','qa-shell','2c638f97084605b7025588af5c7f4f8c07f3afda788817288f9ea9183c00b52b');
  const previousModes=beforeModes.join(nonce);
  assert.equal(previousMarkup,previousModes.slice(0,previousModes.indexOf('<script')));
  // The Q3 map link is delegated to the host. PR49's shell, its markup
  // and the existing sandbox policy are preserved.
  const beforeMap=(await readVerifiedPart(createPrivateResearchAssets(),'https://qa.example','qa-shell','47ac69068b793a6af916f472ed8855230917df3453283501d1abdf7376f1d9bb')).join(nonce);
  assert.equal(createHash('sha256').update(beforeMap).digest('hex'),'cb8c5a8b01d3d2f07655f75dea3422b5a2a21f6df0cbb06730a78cf3dfdd31e7');
  assert.equal(previousMarkup,beforeMap.slice(0,beforeMap.indexOf('<script')));
  // The previous shell must continue to serve every recorded review.
  const beforeHiddenStates=(await readVerifiedPart(createPrivateResearchAssets(),'https://qa.example','qa-shell','52a9d23ba6b876fe9bd952053a21c571ba2592be62e278b902b8ea286a3a0432')).join(nonce);
  assert.equal(createHash('sha256').update(beforeHiddenStates).digest('hex'),'da7f431ae018cbbb7cff155f1b817d2de7b803453915a0478afc746f512760fc');
  assert.equal(previousMarkup,beforeHiddenStates.slice(0,beforeHiddenStates.indexOf('<script')));
  const beforeLogin=(await readVerifiedPart(createPrivateResearchAssets(),'https://qa.example','qa-shell','1ec2797c1a1c59e8893d6f7ce587304cb37b0f5f97e953a982d5cc9419d0fe21')).join(nonce);
  assert.equal(createHash('sha256').update(beforeLogin).digest('hex'),'b86a8f9d1b9bceee20ddbcdefde7dc7d434e9592ee44ac0451dd580c6dfb4391');
  // Only the viewport, mobile styling and WebKit gesture guard change in the host.
  const beforeTouch=(await readVerifiedPart(createPrivateResearchAssets(),'https://qa.example','qa-shell','276d9348fba6a3719a10141a3181c410845ff722d4a8867305da8e3dbb733b3e')).join(nonce);
  assert.equal(createHash('sha256').update(beforeTouch).digest('hex'),'a4e3ce6d823472128c7d8c867e2c71d1b9f9a2b2d69154829cbf07ca2c93c0f7');
  const {touchViewport,touchCss,installTouchViewport}=await import('../src/server/mobile-interaction.mjs');
  assert.ok(touchCss.includes(sharedTouch));
  const earlierCss=touchCss.replace(sharedTouch,()=>earlierTouch);
  assert.equal(beforeVeil.replace(touchViewport,'width=device-width,initial-scale=1').replace(earlierCss,'')
    .replace('('+browserFunction(installTouchViewport)+')();',''),beforeTouch);
  const beforeInsets=(await readVerifiedPart(createPrivateResearchAssets(),'https://qa.example','qa-shell',
    '7bb2dccd4ce609c0947e1e5e20ca3df9f33e2b7ea2e9a76f6737fa93578c5ac7')).join(nonce);
  assert.equal(createHash('sha256').update(beforeInsets).digest('hex'),'fe30b7515183e3bbe58e7e322854b1dc091f9f46cf962e808a94fd0adb5f365d');
  assert.equal(createHash('sha256').update(previousModes).digest('hex'),'e1c6ef4e0b23a9fab2c9951554babab2bff280086b7224686d98e60e4a0986d0');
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
