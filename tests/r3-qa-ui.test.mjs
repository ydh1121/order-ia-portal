import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Script} from 'node:vm';
import {serveR3Artifact,isR3ReviewTarget,renderR3Qa} from '../src/server/r3-qa-page.mjs';
import {frameCode,hostCode,runtimes} from '../src/server/r3-ui/runtime.gen.mjs';
import {researchScene} from '../src/server/research-app/page.mjs';
import {preservedReviewArtifact} from './helpers/preserved-review-artifact.mjs';
const url='https://private.invalid/api/ia/r3-qa/artifact';
const read=async(q='')=>await(await serveR3Artifact(new Request(url+q))).json();
const row=(id,width=390,version='current')=>read('?'+new URLSearchParams({id,width:String(width),version}));
test('the QA menu covers the complete pinned state inventory without copying review decisions',async()=>{
  const list=await read(),original=list.items.filter(row=>!row.supplemental);
  // Six review states, two results and two duplicate wallet states are archived.
  assert.equal(original.length,488);assert.equal(new Set(original.map(r=>r.screen+'/'+r.state)).size,486);
  assert.deepEqual(original.filter(r=>r.screen==='saved-quote').map(r=>r.state).sort(),['denied','empty','expired','list']);
  for(const state of ['detail','previous']){
    const id='saved-quote/'+state+'/email';
    assert.equal((await row(id)).error,'RETIRED_REVIEW_TARGET');
    assert.match((await preservedReviewArtifact(id)).source.contentHash,/^[a-f0-9]{64}$/);
  }
  assert.equal(new Set(original.map(r=>r.screen)).size,96);
  assert.equal(original.some(row=>row.screen==='quote-review'||row.screen==='quote-result'&&['new-only-detail','no-current'].includes(row.state)),false);
  assert.ok(original.filter(row=>['q1','q2'].includes(row.screen)).every(row=>row.reviewHold==='hi-fi-simple-and-detailed'));
  const {getQaSupplemental}=await import('../src/server/r3-qa-assets.mjs');
  const pinnedSupplemental=(await getQaSupplemental()).rows.filter(row=>row.supplemental).map(row=>row.id);
  const panelIds=['profile-menu','account','personal','connections','notification-detail','device','manage','delivery-summary','payment-summary',
    ...['entry','confirm','mismatch','change','delete','ready','pending','registered','failed','unavailable'].map(s=>'recovery-register-'+s)].map(state=>'profile/'+state+'/email');
  const signupIds=['otp/resent/email','signup/notices/email','terms/required/signup-consent','terms/privacy/signup-consent','terms/optional/signup-consent'];
  const documentIds=['document-upload','document-mask','document-sites'].map(state=>'business/'+state+'/email');
  const nativeIds=[...documentIds,'proof/blocked-single/email','proof/blocked-multiple/email',...signupIds,...panelIds,
    'notifications/list/email','payment-settlements/list/email','store-settings/modify/email','admin-evidence/list/email',
    'quote-result/locked-guest/email','admin-icon-library/list/email','otp/empty/login-code','q1/guest/email',
    ...['guest','member-empty','member-saved','saved-picker','new-site','address-search','new-site-save','duplicate-site','no-sites'].map(state=>'q3/'+state+'/email'),
    'q4/missing-dialog/email','password/lookup/email','password/sent-code/email','password/sent-temporary/email',
    'password/lookup-passkey/email','password/lookup-passkey-success/email','password/lookup-passkey-failed/email','password/lookup-social/email','password/lookup-document/email','otp/motion/email','login/unregistered/email'];
  assert.equal(new Set(list.items.map(row=>row.id)).size,list.items.length,'each destination appears only once');
  assert.deepEqual(list.items.slice(-nativeIds.length).map(row=>row.id),nativeIds);
  assert.deepEqual(list.items.filter(row=>row.supplemental).map(row=>row.id).sort(),[...pinnedSupplemental,...nativeIds].sort());
  for(const id of ['profile/notification/email','delivery-schedule/detail/email','store-settings/list/email']){
    assert.ok(original.some(row=>row.id===id),'retain the authored catalog entry for '+id);
  }
  for(const entry of list.items){assert.equal('approved' in entry,false);assert.equal(typeof entry.hashes['390'],'string');}
  for(const [id,allowed] of [['q1/guest/email','simple'],['q2/unknown/email','simple'],['q2/single/email','detailed'],['q2/mixed/email','detailed'],
      ['q3/guest/email','simple'],['q3/new-site-save/email','detailed'],['q3/duplicate-site/email','detailed'],['q3/no-sites/email','detailed'],
      ['q4/mixed/email','detailed'],['q4/missing-dialog/email','detailed']]){
    assert.deepEqual(list.items.find(entry=>entry.id===id).qaModes,[allowed]);
  }
  for(const [mode,counts] of [['simple',[4,10,3]],['detailed',[5,12,5]]]){
    const menu=mode==='simple'?list:await read('?mode=detailed');
    assert.equal(menu.items.length,mode==='simple'?597:484);
    const visible=menu.items.filter(r=>!r.qaModes||r.qaModes.includes(mode));
    assert.equal(visible.find(r=>r.screen==='profile').id,'profile/menu/email');
    assert.deepEqual(visible.filter(r=>r.screen==='account-settings').map(r=>r.state),['sessions','withdraw','closed']);
    assert.deepEqual(visible.filter(r=>r.screen==='session-access').map(r=>r.state),['expired','signed-out','oauth-cancel']);
    assert.deepEqual(['q2','q3','q4'].map(key=>visible.filter(r=>r.screen===key).length),counts);
  }
  for(const id of nativeIds.filter(id=>id.startsWith('q3/')||id.startsWith('q4/'))){
    const source=list.items.find(entry=>entry.id===id);
    assert.equal(source.application,true);
    assert.equal((await row(id)).hash,source.hashes['390']);
    assert.notEqual(source.hashes['390'],list.items.find(entry=>entry.id===(source.screen==='q3'?'q3/open/email':'q4/missing/email')).hashes['390']);
  }
});
test('OTP motion has its own guest QA route in both modes and keeps the original six-digit input source',async()=>{
  const {qaFixtureForRow}=await import('../src/server/r3-qa-review-runtime.mjs');
  for(const mode of ['simple','detailed']){
    const menu=await read('?mode='+mode),entry=menu.items.find(item=>item.id==='otp/motion/email');
    const empty=menu.items.find(item=>item.id==='otp/empty/email');
    assert.equal(entry.stateLabel,'인증 완료 애니메이션');
    assert.equal(qaFixtureForRow(entry).authenticated,false);
    assert.equal(qaFixtureForRow(entry).arrival,false);
    assert.deepEqual(entry.contentHashes,empty.contentHashes);
    assert.notEqual(entry.hashes['390'],empty.hashes['390']);
    const artifact=await read('?'+new URLSearchParams({id:entry.id,width:'390',version:'current',mode}));
    assert.equal(artifact.hash,entry.hashes['390']);
  }
});
test('stable target is bound to width, variant, release and generated artifact',async()=>{
  const id='login/empty/email'; const target={screen:'login',state:'empty',variant:'email',viewport:390,artifactHash:(await row(id)).hash};
  assert.equal(await isR3ReviewTarget(target,'MSG0585-R3'),true);
  assert.equal(await isR3ReviewTarget({...target,viewport:1440},'MSG0585-R3'),false);
  assert.equal(await isR3ReviewTarget(target,'legacy'),false);
  assert.notEqual(target.artifactHash,(await row(id,390,'previous')).hash);
});
test('current review exports identify one selected application route and use only its versioned same-origin assets',async()=>{
  const result=await row('login/empty/email',1440);
  assert.equal(createHash('sha256').update(result.editable).digest('hex'),result.exportHash);
  const metadata=JSON.parse(result.editable.match(/<script type="application\/json" id="frame-meta">([\s\S]*?)<\/script>/)[1]);
  assert.deepEqual(metadata.route,{screen:'login',state:'empty',variant:'email'});assert.equal(metadata.viewport,1440);assert.equal(metadata.hash,result.hash);
  assert.equal(metadata.source.build,result.application.build);
  const config=JSON.parse(result.editable.match(/<script type="application\/json" id="order-app-config">([\s\S]*?)<\/script>/)[1]);
  assert.equal(config.build,result.application.build);assert.equal(config.inspect,false);
  const assets=[...result.editable.matchAll(/<(?:script|link)\b[^>]*(?:src|href)="([^"]+)"/g)].map(match=>match[1]);
  assert.ok(assets.length>=2);for(const asset of assets)assert.ok(asset.startsWith('/ia/research-assets/'+result.application.build+'/'),asset);
  assert.match(result.editable,/<script type="module"[^>]*>import \{mountResearchApplication\}/);
  assert.doesNotMatch(result.editable,/<iframe\b|example-only-pass|<form[^>]+ action=/i);
  assert.equal((await serveR3Artifact(new Request(url+'?id=https://example.org&width=390&version=current'))).status,404);
});
test('current result scenes redact locked values and identify visual comparison prices as the protected design fixture',async()=>{
  const hidden=await researchScene('quote-result','locked','email'),detail=await researchScene('quote-result','new-detail','email');
  assert.doesNotMatch(hidden.html,/12,540,000|11,940,000|600,000/);
  assert.match(hidden.html,/data-state="unverified"/);
  assert.match(detail.html,/data-quote-fixture="figma-20261118"/);
  assert.match(detail.html,/11,940,000/);
  for(const doc of [hidden,detail]){
    assert.match(doc.mount,/installReviewQuote/);
    assert.doesNotMatch(doc.html,/data-price=|compareData=|minorUnits|issuerDiagnostics/);
    assert.doesNotMatch(doc.mount,/r3-price\/quote|r3-role|X-IA-CSRF|localStorage|sessionStorage|\bfetch\s*\(/);
  }
  assert.match(hostCode,/r3-price\/quote/);assert.doesNotMatch(frameCode,/r3-price|r3-role|X-IA-CSRF/);
});
test('review source parses and separates the same-origin current application from opaque historical frames',()=>{
  for(const f of [frameCode,hostCode])new Script('('+f+')');
  for(const s of Object.values(runtimes)){new Script(s);assert.doesNotMatch(s,/example-only-pass|12540000|11940000|r3-qa\/records|__Host-ia_session/i);}
  const page=renderR3Qa('012345');assert.match(page,/sandbox="allow-scripts"/);assert.doesNotMatch(page,/13,140,000|<iframe[^>]*src="https?:/);
  assert.match(hostCode,/INVALID_RESEARCH_APPLICATION_URL/);assert.match(hostCode,/allow-scripts allow-same-origin allow-forms/);
  assert.match(hostCode.replaceAll("\\'","'"),/connect-src 'none'/,'the pinned document path retains the opaque replay policy');
});

test('current and comparison catalog documents omit fixture prices split across child tags',async()=>{
  const catalog=await read();
  for(const screen of ['admin-overview','admin-price-approval','admin-offers','partner-storefront','consumer-product']){
    const selected=catalog.items.filter(item=>item.screen===screen);
    assert.ok(selected.length,screen);
    for(const item of selected)for(const version of ['current','previous']){
      const result=await row(item.id,390,version);
      const rendered=result.application?(await researchScene(item.screen,item.state,item.variant)).html:result.editable;
      assert.ok(rendered.includes('order-single'),'price redaction must inspect the selected scene, not an empty bootstrap');
      assert.doesNotMatch(rendered,/(?:1,284,000|5,970|7,900)\s*(?:<[^>]+>\s*)*원/);
      assert.equal(createHash('sha256').update(result.editable).digest('hex'),result.exportHash);
    }
  }
});

test('published family runtimes and frame identities agree with the reviewed source', async () => {
  const {readFile} = await import('node:fs/promises');
  const {catalog,cssHash} = await import('../src/server/r3-ui/catalog.gen.mjs');
  const hash = value => createHash('sha256').update(value).digest('hex');
  for (const family of ['business','navigation','account']) {
    const source = await readFile(new URL('../scripts/r3/authored/'+family+'.js',import.meta.url),'utf8');
    const runtime = family === 'account' ? runtimes.accountFeedback : runtimes[family];
    assert.ok(runtime.endsWith(source),family+' runtime must include current authored source');
  }
  const {signatureLibraryCss,signatureLibraryRuntime}=await import('../src/server/signature-library.mjs');
  const {gunzipSync}=await import('node:zlib');
  const {cssGzip}=await import('../src/server/r3-ui/catalog.gen.mjs');
  for (const item of catalog.filter(item=>item.runtimeFamily)) {
    const runtime = runtimes[item.runtimeFamily];
    assert.equal(typeof runtime,'string');
    const library=item.id==='common/default/email';
    const styleHash=library?hash(gunzipSync(Buffer.from(cssGzip,'base64')).toString()+signatureLibraryCss):cssHash;
    if(library)assert.equal(item.currentStyleHash,styleHash);
    const scriptHash = hash(frameCode.replace(/^function /,'') + runtime+(library?'\n'+signatureLibraryRuntime:''));
    for (const [width,stored] of Object.entries(item.hashes)) {
      assert.equal(hash([item.id,'current',item.current,styleHash,width,scriptHash].join('|')),stored,item.id);
    }
  }
});

test('all issued component library recording pins replay the source responses for PR30 and the first PR31 build',async()=>{
  const {readFile}=await import('node:fs/promises');
  const {gunzipSync}=await import('node:zlib');
  const fixture=JSON.parse(gunzipSync(await readFile(new URL('./fixtures/reviewed-component-libraries.json.gz',import.meta.url))));
  assert.equal(Object.keys(fixture.records).length,60);
  for(const [artifactHash,{id,width,digest}] of Object.entries(fixture.records)){
    const [screen,state,variant]=id.split('/');
    assert.ok(await isR3ReviewTarget({screen,state,variant,viewport:width,artifactHash},'MSG0585-R3'));
    const replay=await read('?'+new URLSearchParams({id,width,version:'recorded',artifactHash}));
    const bytes=JSON.stringify(fixture.fields.map(key=>replay[key]??null));
    assert.equal(createHash('sha256').update(bytes).digest('hex'),digest,id+' '+width+' '+artifactHash);
  }
});

test('account feedback keeps explicit R1 login replay and masked loading fixtures alongside the current application', async () => {
  const pinned = await row('login/empty/email',390,'prior-r3');
  assert.equal(pinned.hash,'3ce1e61428ca87c7202fe73272ad0234f0d492cd15bdb81cafaca3b409354f36');
  assert.equal(pinned.mount,runtimes.account);
  const live=await row('login/empty/email',390);
  assert.notEqual(live.hash,pinned.hash);assert.ok(live.application);
  const authored=await preservedReviewArtifact('login/empty/email');assert.notEqual(authored.hash,live.hash);
  assert.match(authored.html,/integrated-providers/);
  for (const screen of ['login','signup']) {
    const loading = await preservedReviewArtifact(screen+'/loading/email');
    const body = loading.editable.split('<body>')[1].split('<script')[0];
    assert.match(body,/placeholder="my@order.ooo"/);
    assert.match(body,/placeholder="•+"/);
    assert.doesNotMatch(body,/data-action="password-visibility"|value="[^"]+"/);
    assert.equal(loading.mount,screen==='login'?runtimes.integratedLogin:runtimes.accountFeedback);
  }
  const signup = await preservedReviewArtifact('signup/terms/email');
  assert.match(signup.html,/data-opt-choice/);
  assert.match(signup.html,/받지 않고 계속/);
  const otp = await preservedReviewArtifact('otp/expired/email');
  const disabled = (otp.html.match(/<input[^>]+class="otp-digit"[^>]*disabled[^>]*>/g)||[]).length;
  assert.equal(disabled,6);
  const complete = await preservedReviewArtifact('otp/verified/email');
  assert.doesNotMatch(complete.html,/data-action="login"/);
});

test('a PR54 pin retains its exact shared renderer while the unpinned screen moves forward',async()=>{
  const target={screen:'common',state:'default',variant:'email',viewport:320,
    artifactHash:'af0b934bc8289e574e3e88f5ea0c06835b16141cf8f005921c32adbd64883dff'};
  const id='common/default/email';
  assert.equal(await isR3ReviewTarget(target,'MSG0585-R3'),true);
  const response=await serveR3Artifact(new Request(url+'?'+new URLSearchParams({
    id,width:'320',version:'recorded',artifactHash:target.artifactHash})));
  assert.equal(response.status,200);
  assert.equal(createHash('sha256').update(await response.text()).digest('hex'),
    '88d93a817befbe526a56f5111a23268fa2918cb4e7757b6fb1f6d48a8b6a9f34');
  assert.notEqual((await row(id,320)).hash,target.artifactHash);
  assert.equal(await isR3ReviewTarget({...target,viewport:390},'MSG0585-R3'),false);
});

test('PR72 and PR73 signature examples and later releases replay their original 390px bytes only at the pinned width',async()=>{
  const examples=[
    // PR85 deployment cd296c89. Both issued pin and recorded bytes must survive.
    {id:'common/default/email',pin:'b293e01b3ee0b85bc3b0c63336b4acd2f9cd3b56393cda36370b3f086ed53b5e',
     response:'f99b75a2f4a1638101cd6655f6506630cdeb3892091a6e68afbb6416a0698d11'},
    {id:'component-library/components/email',pin:'5026fa9e0b26632d15d14708535aebe8dc9f0bb71d94db34fe378fb13a5187fa',
     response:'17cc2eaa21daa9ae57d71db78c1a980dc3f2046a526c4dfa7222c174b2a010af'},
    // PR81 deployment c8f4250c, prior to the billing and navigation changes.
    {id:'common/default/email',pin:'218318dd1397bd4d0d82cd0c4131587c7f0a82535b8dd70ecc2a335ab049106a',
     response:'6091469993569d18c52970a49be21e5f92f1d1f8288528acf22b2cc19312e458'},
    {id:'component-library/components/email',pin:'0b21496a8fb9343ca7be2230d536eaae24b9a1d9cfda9f6b1934a7bf5113bbc9',
     response:'38010660861a53737412ed379cb8ff91f384bce88a85c778a18ef039e5de517d'},
    // Final PR73 publication (7ecf4314), before the shared input controls changed.
    {id:'common/default/email',pin:'af914d8fc25a28105da386c58c4bf698617c2c8451fa524f035a523b046f75a6',
     response:'ab5108c77ec6a13bd040863aaec01035de14698acada0f25fb0c24f1c33a10bd'},
    {id:'component-library/components/email',pin:'811e86540aa05603e96d710b14d2fab7d02a4001a2a394f8cf0269c432bc679c',
     response:'c77e162797ec483521f4d969530155d5c5ce5c8e11bcc575f0108f2eaa1f4ef7'},
    {id:'common/default/email',pin:'3d23c8f8682eb9e9e3624ccb9b2401afeabcd16034634ec99130be695e876530',
     response:'f342f8726350a7bb8ba35f23b1109f8427f4c5e54f5260aed124f69c77f13581'},
    {id:'component-library/components/email',pin:'37414e5945473d3513e0326d19b6233d13e39d1007d50409e2e5a042f728aeb3',
     response:'87164b9c43a46d9bdbdbc1ba63027cdc5afbe4e311bf2eb3428c360a0796ab40'},
    {id:'common/default/email',pin:'42ec19b1efcfa272d99fcb98b49a1a5fa3c52cab8eb42705b423592e88ad0974',
     response:'4573fff1783ac9768791ea047ec9ee60b9d9d7eb9f5b57a650e5feb7b5fd011f'},
    {id:'component-library/components/email',pin:'b1e598f9747e90ea904e416d12bd22fd972d51e197802bca2869653df97ff311',
     response:'c21a69464c0075cb45a4c929bfbec5b3a812139ae7b95a98d539759c200a9feb'}
  ];
  for(const {id,pin,response} of examples){
    const [screen,state,variant]=id.split('/');
    const target={screen,state,variant,viewport:390,artifactHash:pin};
    assert.equal(await isR3ReviewTarget(target),true);
    const recorded=width=>serveR3Artifact(new Request(url+'?'+new URLSearchParams({
      id,width:String(width),version:'recorded',artifactHash:pin})));
    assert.equal(createHash('sha256').update(await (await recorded(390)).text()).digest('hex'),response);
    assert.notEqual((await row(id)).hash,pin);
    assert.equal(await isR3ReviewTarget({...target,viewport:320}),false);
    assert.equal((await recorded(320)).status,404);
  }
});

test('the four historical component epochs replay byte-identical archived styles', async()=>{
  const legacy=await import('../src/server/r3-ui/motion-history.gen.mjs');
  for(const epoch of ['interaction','brand','logo-correction']){
    const source=await import('../src/server/r3-ui/'+epoch+'-history.gen.mjs');
    assert.equal(source.cssHash,legacy.cssHash);
    assert.equal(source.cssGzip,legacy.cssGzip);
  }
});
