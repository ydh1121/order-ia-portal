import {test} from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto,generateKeyPairSync,createHash} from 'node:crypto';
import {handleIaRequest} from '../src/server/router.mjs';
import {permit,requireActor} from '../src/server/auth.mjs';
import {fetchTab} from '../src/server/google.mjs';
import {project,CANONICAL_SCREEN_IDS} from '../src/server/projection.mjs';
import {readFileSync, readdirSync} from 'node:fs';
import {join,dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {researchReleases} from '../src/server/research-app/releases.gen.mjs';
import {gunzipSync} from 'node:zlib';
import {deliveryBuild,deliveryManifest} from '../src/server/research-delivery-identity.gen.mjs';
import {qaShellDigest} from '../src/server/r3-ui/qa-shell-pack.gen.mjs';
import {qaCatalogIdentity} from '../src/server/r3-qa-catalog-identity.gen.mjs';
import {qaFixtureForRow,qaReviewRuntimeDigest} from '../src/server/r3-qa-review-runtime.mjs';
import {reviewedDelivery,retainedReviewedParts} from '../src/server/reviewed-delivery-index.gen.mjs';
import {r1Recorded} from '../src/server/r1-recorded-index.gen.mjs';
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const domain='https://ia-testing.cloudflareaccess.com',audience='R0PLACEHOLDER_1234567890';
const kp=generateKeyPairSync('rsa',{modulusLength:2048});
const pub=kp.publicKey.export({format:'jwk'});pub.kid='test-key';pub.alg='RS256';
const privatePk=kp.privateKey.export({format:'pem',type:'pkcs8'});
const b64=v=>Buffer.from(typeof v==='string'?v:JSON.stringify(v)).toString('base64url');
const jwt=async ({email='owner@example.invalid',exp=Math.floor(Date.now()/1000)+1000,iat=Math.floor(Date.now()/1000)-10,iss=domain,aud=[audience]}={})=>{
 const h=b64({alg:'RS256',kid:'test-key'}),p=b64({sub:'test-user',email,exp,iat,iss,aud});
 const key=await crypto.subtle.importKey('pkcs8',kp.privateKey.export({format:'der',type:'pkcs8'}),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
 const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,new TextEncoder().encode(h+'.'+p));
 return h+'.'+p+'.'+Buffer.from(sig).toString('base64url');
};
const env={IA_ACCESS_TEAM_DOMAIN:domain,IA_ACCESS_AUD:audience,IA_ROLE_BINDINGS_JSON:JSON.stringify({'owner@example.invalid':'OWNER','reviewer@example.invalid':'REVIEWER'}),IA_GOOGLE_READ_ENABLED:'false'};
const fakeJwks=async url=>{if(url===domain+'/cdn-cgi/access/certs')return Response.json({keys:[pub]});throw new Error('UNEXPECTED_FETCH '+url)};
const req=(path,token,method='GET')=>new Request('https://order-ia-portal.pages.dev'+path,{method,headers:token?{'Cf-Access-Jwt-Assertion':token}:{}});
const screenRows=[['화면 ID','화면명','이용자 그룹'],...CANONICAL_SCREEN_IDS.map((id,i)=>[id,'화면'+i,'고객'])];
const policyRows=[['검토 ID','제목','내용','현재 상태'],...Array.from({length:25},(_,i)=>['PENDING-'+String(i+1).padStart(2,'0'),'정책'+i,'계획',i===0?'승인 완료':i===18?'핵심 공개요건 승인·운영세부 검토':'검토 필요'])];
const projectedMocks={screens:screenRows,decisions:policyRows,roadmap:[['단계'],...Array.from({length:7},(_,i)=>[i+'단계','기획','계획','설명','예정','R'+i])],guide:[['순서'],['1','화면별 의견','M열']]};
const dependencies={fetcher:fakeJwks,fetchTab:async(_e,t)=>projectedMocks[t]};

test('anonymous no Access JWT is 403 and no data reaches response',async()=>{const r=await handleIaRequest(req('/api/ia/screens'),env,dependencies);assert.equal(r.status,403);assert.equal(r.headers.get('cache-control'),'private, no-store, max-age=0');});
test('missing Access config fails closed',async()=>{const r=await handleIaRequest(req('/api/ia/screens',await jwt()),{},dependencies);assert.equal(r.status,403)});
test('expired and spoofed JWT cannot bypass crypto',async()=>{for(const token of [await jwt({exp:1}),await jwt({iss:'https://evil.cloudflareaccess.com'}),await (async()=>{const parts=(await jwt()).split('.');parts[1]=b64({sub:'forged',email:'owner@example.invalid',exp:Math.floor(Date.now()/1000)+900,iat:Math.floor(Date.now()/1000),iss:domain,aud:[audience]});return parts.join('.')})()]){const r=await handleIaRequest(req('/api/ia/screens',token),env,dependencies);assert.equal(r.status,403)}});
test('unmapped role denied after valid signature',async()=>{const r=await handleIaRequest(req('/api/ia/notes',await jwt({email:'unmapped@example.invalid'})),env,dependencies);assert.equal(r.status,403)});
test('owner screen list is 76 source-projected, no user memo fields',async()=>{const r=await handleIaRequest(req('/api/ia/screens',await jwt()),env,dependencies);assert.equal(r.status,200);const data=await r.json();assert.equal(data.total,76);assert.equal(data.items.length,76);assert.ok(!JSON.stringify(data).includes('userMemo'));});
test('reviewer cannot read A00 deep link or private memo, gets filtered list',async()=>{const t=await jwt({email:'reviewer@example.invalid'});const denied=await handleIaRequest(req('/api/ia/screens?screenId=A00',t),env,dependencies);assert.equal(denied.status,403);const notes=await handleIaRequest(req('/api/ia/notes',t),env,dependencies);assert.equal(notes.status,403)});
test('invalid screenId assets and writable notes are not accessible',async()=>{const t=await jwt();assert.equal((await handleIaRequest(req('/api/ia/assets?screenId=bad',t),env,dependencies)).status,403);assert.equal((await handleIaRequest(req('/api/ia/assets?screenId=F99',t),env,dependencies)).status,403);assert.equal((await handleIaRequest(req('/api/ia/notes',t,'POST'),env,dependencies)).status,405);});
test('authenticated READ without Google credentials remains 503 not mocked production success',async()=>{const r=await handleIaRequest(req('/api/ia/screens',await jwt()),env,{fetcher:fakeJwks});assert.equal(r.status,503);assert.deepEqual(await r.json(),{error:'IA_DATA_UNAVAILABLE'});});
test('25 decisions / 24 active / 1 fully approved, PENDING-19 not fully approved',()=>{const d=project('decisions',policyRows);assert.equal(d.total,25);assert.equal(d.active,24);assert.equal(d.fullyApproved,1);assert.equal(d.items.find(x=>x.id==='PENDING-19').isFullyApproved,false);});
test('seven business stages and unknown source failures',()=>{const road=project('roadmap',projectedMocks.roadmap);assert.equal(road.total,7);assert.throws(()=>project('decisions',policyRows.slice(0,-1)),/PARITY/);});
test('Sheets adapter denies disabled reads and arbitrary table injection',async()=>{await assert.rejects(()=>fetchTab({IA_GOOGLE_READ_ENABLED:'false'},'screens'),/DISABLED/);await assert.rejects(()=>fetchTab({IA_GOOGLE_READ_ENABLED:'true'},"'화면_관리'!A:Z"),/UNKNOWN_TAB/)});
test('service account OAuth + fixed Google batchGet uses readonly scope',async()=>{
 const account={type:'service_account',client_email:'test@example.invalid',private_key:privatePk,token_uri:'https://oauth2.googleapis.com/token'};
 let urls=[];const fetcher=async(url,opt)=>{urls.push(url);if(url.includes('oauth2.googleapis.com')){const assertion=new URLSearchParams(opt.body).get('assertion');const [,body]=assertion.split('.');assert.equal(JSON.parse(Buffer.from(body,'base64url').toString()).scope,'https://www.googleapis.com/auth/spreadsheets.readonly');return Response.json({access_token:'fake-access',token_type:'Bearer'})}assert.ok(url.includes('%27')||url.includes('ranges='));assert.equal(opt.headers.Authorization,'Bearer fake-access');return Response.json({valueRanges:[{values:screenRows}]})};
 const d=await fetchTab({IA_GOOGLE_READ_ENABLED:'true',IA_GOOGLE_SERVICE_ACCOUNT_JSON:JSON.stringify(account),IA_GOOGLE_SHEET_ID:'abc_12345678901234567890'},'screens',fetcher);assert.equal(d.length,77);assert.equal(urls.length,2);
});
test('public entry remains nonconfidential and private releases are confined to indexed pack paths',async()=>{
 const publicRoot=resolve(dirname(fileURLToPath(import.meta.url)),'../public');
 // Inspect the packaged public/index.html relative to this test file.
 const entry=readFileSync(join(publicRoot,'index.html'),'utf8');assert.match(entry,/url=\/login/);assert.deepEqual(readdirSync(publicRoot).sort(),['_headers','ia','ia-map.css','ia-map.js','index.html','login.css','login.html','login.js','multi-quote','order-notifications-sw.js','owner.css','owner.js','price-template.xlsx','vendor']);
 const previewRoot=join(publicRoot,'multi-quote');
 assert.deepEqual(readdirSync(previewRoot).sort(),['index.html','preview.css','preview.js']);
 const preview=readFileSync(join(previewRoot,'index.html'),'utf8');
 assert.match(preview,/connect-src 'none'/);
 assert.match(preview,/AI · 상품 · 견적 모두 예시/);
 assert.doesNotMatch(readFileSync(join(previewRoot,'preview.js'),'utf8'),/\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|localStorage|sessionStorage|indexedDB|cookie)\b|\/api\//);
 const pushWorker=readFileSync(join(publicRoot,'order-notifications-sw.js'),'utf8');
 assert.match(pushWorker,/self\.addEventListener\('push'/);
 assert.doesNotMatch(pushWorker,/ORDER_WEB_PUSH_|PRIVATE KEY|privateJwk|Cf-Access-Jwt-Assertion|self\.addEventListener\(['"]fetch['"]/,'the public notification worker must not carry server credentials or intercept app requests');
 assert.deepEqual(readdirSync(join(publicRoot,'ia')),['research-releases']);
 const releasesRoot=join(publicRoot,'ia','research-releases');
 const packs=Object.keys(researchReleases).map(build=>build+'.json.gz');
 const releaseEntries=readdirSync(releasesRoot,{withFileTypes:true});
 // Retain prior delivery projections only for builds in the sealed release index.
 const deliveryBuilds=releaseEntries.filter(entry=>entry.isDirectory()&&Object.hasOwn(researchReleases,entry.name)).map(entry=>entry.name);
 const baselineBuild='66cd084a9ab54c49a7921310b32a73c7d53a3d3d4ce3bb94d5fc656c97cabc30';
 assert.ok(deliveryBuilds.includes(deliveryBuild),'the current indexed delivery is required');
 assert.ok(deliveryBuilds.includes(baselineBuild),'the previously published baseline delivery URLs must be retained');
 assert.deepEqual(releaseEntries.map(entry=>entry.name).sort(),[...packs,...deliveryBuilds,'qa-catalog','qa-shell','r1-recorded','reviewed-recorded'].sort());
 const sha=bytes=>createHash('sha256').update(bytes).digest('hex'),sealedRowsByBuild=new Map(),sealedBootstrapByBuild=new Map(),sealedSourcesByBuild=new Map();
 const shellRoot=join(releasesRoot,'qa-shell'),shellPacks=readdirSync(shellRoot);
 assert.ok(shellPacks.includes(qaShellDigest+'.json.gz'));
 for(const file of shellPacks){
  assert.match(file,/^[0-9a-f]{64}\.json\.gz$/);
  assert.equal(sha(readFileSync(join(shellRoot,file))),file.slice(0,64));
 }
 for(const build of deliveryBuilds){
  const sealed=researchReleases[build],packBytes=readFileSync(join(releasesRoot,build+'.json.gz'));
  assert.equal(packBytes.length,sealed.bytes);assert.equal(sha(packBytes),sealed.packSha256);
  const pack=JSON.parse(gunzipSync(packBytes));
  assert.equal(pack.build.digest,build);assert.equal(sha(JSON.stringify(pack.build.sources)),build);
  sealedRowsByBuild.set(build,new Set(pack.rows.map(row=>row.id)));
  sealedBootstrapByBuild.set(build,pack.build.sources['src/server/product-ui/bootstrap.gen.mjs']);
  sealedSourcesByBuild.set(build,pack.build.sources);
  const deliveryRoot=join(releasesRoot,build),indexBytes=readFileSync(join(deliveryRoot,'index.bin'));
  if(build===deliveryBuild)assert.equal(sha(indexBytes),deliveryManifest[2]);
  if(build===baselineBuild)assert.equal(sha(indexBytes),'559e0d5887646dbe58c5bfc13f4173c927f62cfabd1d0d82f12ed1c877876219','the published baseline index bytes must remain intact');
  const index=JSON.parse(gunzipSync(indexBytes));
  assert.deepEqual(Object.keys(index).sort(),['assets','build','parts','rows','shell','source','types']);
  assert.equal(index.build,build);assert.equal(index.source,sealed.packSha256);
  const privateFiles=['index.bin','shell.bin',...index.parts.map((_,i)=>i+'.bin')];
  if(build===deliveryBuild){assert.deepEqual(Object.keys(index.assets).sort(),Object.keys(pack.assets).sort());assert.equal(privateFiles.length,index.parts.length+2);}
  const privateEntries=readdirSync(deliveryRoot,{withFileTypes:true});
  assert.deepEqual(privateEntries.map(entry=>entry.name).sort(),privateFiles.sort());
  assert.ok(privateEntries.every(entry=>entry.isFile()),'private delivery paths must be regular files');
  const readPrivate=(name,manifest)=>{
   const bytes=readFileSync(join(deliveryRoot,name));
   assert.equal(manifest.length,3);assert.equal(bytes.length,manifest[0]);assert.equal(sha(bytes),manifest[2]);
   const raw=gunzipSync(bytes);assert.equal(raw.length,manifest[1]);return raw;
  };
  const parts=index.parts.map((manifest,i)=>readPrivate(i+'.bin',manifest)),ranges=parts.map(()=>[]);
  const originalSlice=(entry,original)=>{
   const [part,offset,length,digest]=entry;
   assert.ok([part,offset,length].every(value=>Number.isSafeInteger(value)&&value>=0));
   assert.ok(part<parts.length&&offset+length<=parts[part].length);
   const body=parts[part].subarray(offset,offset+length);
   assert.equal(sha(body),digest);assert.deepEqual(body,Buffer.from(original));ranges[part].push([offset,length]);
  };
  assert.deepEqual(Object.keys(index.assets).sort(),Object.keys(pack.assets).sort());
  assert.deepEqual([...index.types].sort(),[...new Set(Object.values(pack.assets).map(asset=>asset.type))].sort());
  for(const [name,asset]of Object.entries(pack.assets)){
   const entry=index.assets[name];assert.equal(entry.length,5);assert.equal(index.types[entry[4]],asset.type);originalSlice(entry,asset.body);
  }
  assert.deepEqual(Object.keys(index.rows).sort(),pack.rows.map(row=>row.id).sort());
  for(const row of pack.rows){const entry=index.rows[row.id];assert.equal(entry.length,4);originalSlice(entry,JSON.stringify(row));}
  for(const [part,entries]of ranges.entries()){
   let end=0;for(const [offset,length]of entries.sort((a,b)=>a[0]-b[0])){assert.equal(offset,end);end+=length;}
   assert.equal(end,parts[part].length,'every private payload byte must belong to the sealed pack');
  }
  const provenance=/^export const REGULAR_SOURCE_PROVENANCE=(.+);$/m.exec(pack.assets['bridge/contact-ui.mjs'].body);
  assert.ok(provenance);
  assert.deepEqual(JSON.parse(readPrivate('shell.bin',index.shell)),{build:pack.build,shell:pack.shell,regular:JSON.parse(provenance[1])});
 }
 const catalogs=Object.values(qaCatalogIdentity.modes).map(mode=>mode.sha256+'.json');
 assert.equal(catalogs.length,2);
 const catalogRoot=join(releasesRoot,'qa-catalog'),currentCatalogs={};
 const catalogEntries=readdirSync(catalogRoot,{withFileTypes:true});
 for(const name of ['bcf6b14f638157b31c8c270d33133daacd02f015d18e749bcbfec9434b60a79f.json','6027fd3141758ad1129e8c88a8f417c674486d3c9a2c83e30f8687b5ed4bb406.json'])assert.ok(catalogEntries.some(entry=>entry.isFile()&&entry.name===name),'the previously published baseline catalog URL must be retained: '+name);
 for(const [mode,identity]of Object.entries(qaCatalogIdentity.modes)){
  const bytes=readFileSync(join(catalogRoot,identity.sha256+'.json'));
  assert.equal(bytes.length,identity.bytes);assert.equal(sha(bytes),identity.sha256);currentCatalogs[mode]=JSON.parse(bytes);
 }
 const reviewHash=(build,id,width,mode)=>sha(JSON.stringify(['order-research-application/v1',build,id,Number(width),...(mode==='detailed'?['detailed']:[])]));
 // PR30 precedes the two native screens and the dedicated email login-code route.
 // Old catalogs keep their exact reference even when current renderers change.
 const pr30Build='617fee8a3ac9f299b3e87515cdc9816aa5c2e51c42afa89b52effbeb4987b8ee';
 assert.ok(deliveryBuilds.includes(pr30Build));
 assert.equal(researchReleases[pr30Build].packSha256,'27335bb79baf0058494552ebd8283fef9f87c3581eab4c6ad1571a9db5540c65');
 const pr30CatalogDigests={simple:'f3c47f45fd2e880e1735b6288e04658317a4201d4f83c966973aa84ceb4b1adc',detailed:'bb4098090189c877ba18921507ffe92d948b5a7ed2ccd14bbd76976a65598968'};
 const {catalog:authoredCatalog}=await import('../src/server/r3-ui/catalog.gen.mjs');
 const {getQaSupplemental}=await import('../src/server/r3-qa-assets.mjs');
 const {reviewHashes}=await import('../src/server/r3-ui/approved-width.mjs');
 const supplementalRows=(await getQaSupplemental()).rows;
 // The regenerated usage boards include their source component and all use sites.
 // The shared product bootstrap also changes these 22 existing document sources.
 const productIds=new Set(Object.entries({
  'delivery-request':['ready','documents','missing','expired','submitting','submitted'],
  'account-settings':['withdraw'],'supplier-shipments':['packing'],'admin-shipments':['packing'],
  'admin-analytics':['business-sales','campaign-sales'],'admin-revenue-rules':['settings'],
  'member-email-templates':['welcome','verification','withdrawal'],
  'store-purchase':['select','cash','card','qa-loading','qa-error','qa-empty','qa-guest']
 }).flatMap(([screen,states])=>states.map(state=>screen+'/'+state+'/email')));
 const boards=supplementalRows.filter(row=>row.screen==='component-library');
 const productRows=supplementalRows.filter(row=>productIds.has(row.id));
 assert.equal(boards.length,30);
 assert.deepEqual(new Set(productRows.map(row=>row.id)),productIds);
 // OTP and integrated login share the updated account source. Their
 // scenario aliases carry the parent's content identity and their own route hash.
 const accountSources=authoredCatalog.filter(row=>['accountFeedback','integratedLogin','termsNotice'].includes(row.runtimeFamily));
 assert.equal(accountSources.length,34);
 const refreshedAuthoredRows=[authoredCatalog.find(row=>row.id==='common/default/email'),...accountSources,...boards,...productRows];
 const refreshedHashes=new Map(await Promise.all(refreshedAuthoredRows.map(async row=>[row.id,await reviewHashes(row)])));
 for(const [alias,parent] of [
  ['otp/empty/login-code','otp/empty/email'],['otp/resent/email','otp/empty/email'],['otp/motion/email','otp/empty/email'],
  ['signup/notices/email','signup/filled/email'],['login/unregistered/email','login/error/email'],
  ['password/lookup/email','password/request/email'],
  ...['lookup-passkey','lookup-passkey-success','lookup-passkey-failed','lookup-social','lookup-document'].map(state=>['password/'+state+'/email','password/request/email']),
  ['password/sent-code/email','password/sent/email'],['password/sent-temporary/email','password/sent/email'],
  ...['required','privacy','optional'].map(state=>['terms/'+state+'/signup-consent','terms/'+state+'/email'])
 ]){
  assert.ok(refreshedHashes.has(parent));
  refreshedHashes.set(alias,refreshedHashes.get(parent));
 }
 const priceSourceHashes=new Map(await Promise.all(supplementalRows.filter(row=>row.screen==='price-workspace').map(async row=>[row.id,await reviewHashes(row)])));
 assert.equal(priceSourceHashes.size,9);
 const pr30Catalogs={};
 for(const [mode,digest]of Object.entries(pr30CatalogDigests)){
  const bytes=readFileSync(join(catalogRoot,digest+'.json'));assert.equal(sha(bytes),digest);
  const previous=pr30Catalogs[mode]=JSON.parse(bytes),current=currentCatalogs[mode];
  assert.equal(previous.items.length,mode==='simple'?543:430);
  const expected=structuredClone(previous);
  // Only the live wallet retires the two duplicated screens. Historical
  // inventories and their hashes must retain both of their original entries.
  expected.items=expected.items.filter(row=>row.id!=='saved-quote/detail/email'&&row.id!=='saved-quote/previous/email');
  expected.navigationDefaults.assignments['admin-icon-library']='future';
  expected.navigationDefaults.assignments['payment-settlements']='mvp';
  expected.navigationDefaults.assignments['admin-evidence']='mvp';
  const member=previous.items.find(row=>row.id==='quote-result/locked/email');
  const guest={...member,id:'quote-result/locked-guest/email',state:'locked-guest',stateLabel:'비회원 잠금',authoredChange:false,supplemental:true};
  const iconLibrary={...guest,id:'admin-icon-library/list/email',screen:'admin-icon-library',state:'list',group:'관리자 · 공통 자산',label:'아이콘 라이브러리',stateLabel:'사용처',role:'admin',description:'',routeIds:[]};
  const prices=current.items.filter(row=>row.screen==='price-workspace').map(row=>[row.id,row.contentHashes]).sort(([a],[b])=>a<b?-1:a>b?1:0);
  assert.equal(prices.length,9);
  for(const [id,hashes] of prices)assert.deepEqual(hashes,priceSourceHashes.get(id),'current price catalog must match its authored renderer at every width');
  const retainedPriceCatalog=mode==='simple'?'081b32ec2e8726bdb5da1beaa27e455e05dcd63f6f338f22ed41af7b05ad4a8e':'49e14a17c22e78cac1eac81cc58e1f1f8e9a866a1f5f9b593edaf115cc980da9';
  const lastPrices=JSON.parse(readFileSync(join(catalogRoot,retainedPriceCatalog+'.json'))).items.filter(row=>row.screen==='price-workspace').map(row=>[row.id,row.contentHashes]).sort(([a],[b])=>a<b?-1:a>b?1:0);
  assert.equal(sha(JSON.stringify(lastPrices)),'6a0dda1814ae28459452996ab390bd9fe98d7347e62c7321c874d182bc8526e5','PR33 price content retains its original renderer');
  // The login-code variant reuses the approved empty OTP source, while its
  // route-specific review identity must come from the sealed application build.
  const signupOtp=previous.items.find(row=>row.id==='otp/empty/email');
  const loginCode={...signupOtp,id:'otp/empty/login-code',variant:'login-code',variantLabel:'login-code',stateLabel:'이메일 로그인 코드 입력',supplemental:true};
  const notificationIndex=expected.items.findIndex(row=>row.id==='notifications/list/email');
  assert.equal(notificationIndex,expected.items.length-1);
  const notifications=expected.items[notificationIndex];
  const profile=previous.items.find(row=>row.id==='profile/notification/email');
  const panelStates=[
   ['profile-menu','프로필'],['account','계정'],['personal','개인정보'],['connections','연결된 계정'],
   ['notification-detail','알림 상세'],['device','이 기기 알림'],['manage','관리'],
   ['delivery-summary','납품일정'],['payment-summary','결제 및 정산'],
   ['recovery-register-entry','간편 비밀번호 입력'],['recovery-register-confirm','간편 비밀번호 재입력'],
   ['recovery-register-mismatch','간편 비밀번호 불일치'],['recovery-register-change','간편 비밀번호 변경'],
   ['recovery-register-delete','간편 비밀번호 삭제'],['recovery-register-ready','간편 비밀번호 설정'],
   ['recovery-register-pending','버튼 처리 중'],['recovery-register-registered','간편 비밀번호 등록 완료'],
   ['recovery-register-failed','간편 비밀번호 확인 실패'],['recovery-register-unavailable','간편 비밀번호 재시도']
  ];
  const accountRows=panelStates.map(([state,stateLabel])=>({...notifications,id:'profile/'+state+'/email',
   screen:'profile',state,label:'프로필·알림·관리',stateLabel,description:profile.description,routeIds:profile.routeIds}));
  const settlements={...notifications,id:'payment-settlements/list/email',screen:'payment-settlements',label:'결제 및 정산',stateLabel:'결제 내역'};
  const store=previous.items.find(row=>row.id==='store-settings/list/email');
  const modifyStore={...notifications,id:'store-settings/modify/email',screen:'store-settings',state:'modify',
    label:'사업장 정보',stateLabel:'매장 정보 수정',description:store.description,routeIds:store.routeIds};
  const evidence={...iconLibrary,id:'admin-evidence/list/email',screen:'admin-evidence',group:'관리자 · 사업장',
    label:'사업장 서류 검토',stateLabel:'검토 및 사용량'};
  const nativeIds=new Set([guest.id,iconLibrary.id,evidence.id]);
  const guestSpec={...previous.items.find(row=>row.id==='q1/before/email'),id:'q1/guest/email',state:'guest',
    stateLabel:'비회원 · 선택 전',supplemental:true};
  const signupFilled=previous.items.find(row=>row.id==='signup/filled/email');
  const notices={...signupFilled,id:'signup/notices/email',state:'notices',stateLabel:'선택 소식 안내',supplemental:true};
  const resent={...signupOtp,id:'otp/resent/email',state:'resent',stateLabel:'재전송 완료',supplemental:true};
  const consents=[['required','가입 · 이용약관'],['privacy','가입 · 개인정보'],['optional','가입 · 선택 동의']].map(([state,stateLabel])=>{
   const terms=previous.items.find(row=>row.id==='terms/'+state+'/email');
   return {...terms,id:'terms/'+state+'/signup-consent',variant:'signup-consent',variantLabel:'signup-consent',stateLabel,supplemental:true};
  });
  // These three previews use the authored business/document content. Each
  // state must still resolve a different sealed review URL at every width.
  const documentSource=previous.items.find(row=>row.id==='business/document/email');
  const documentPreviews=[['document-upload','등록증 첨부'],['document-mask','등록증 가림 편집'],['document-sites','사업장별 등록증']].map(([state,stateLabel])=>({
   ...documentSource,id:'business/'+state+'/email',state,stateLabel,supplemental:true
  }));
  const proofSource=previous.items.find(row=>row.id==='proof/blocked/email');
  const blockedProofs=[['blocked-single','파일 1개 차단'],['blocked-multiple','파일 2개 차단']].map(([state,stateLabel])=>({
   ...proofSource,id:'proof/'+state+'/email',state,stateLabel,supplemental:true
  }));
  expected.items.splice(notificationIndex,0,...documentPreviews,...blockedProofs,resent,notices,...consents,...accountRows);
  // Q3 previews reuse the open site's authored source, but each mode and
  // viewport gets a distinct review identity. Earlier catalogs stay byte-exact.
  const siteSource=previous.items.find(row=>row.id==='q3/open/email');
  const sitePreviews=[
   ['guest','비회원'],['member-empty','회원 · 저장된 사업장 없음'],['member-saved','회원 · 저장된 사업장 있음'],
   ['saved-picker','저장된 사업장 추가'],['new-site','신규 사업장 추가'],['address-search','소재지 검색'],
   ['new-site-save','내 사업장에 저장'],['duplicate-site','중복 사업장'],['no-sites','사업장 미추가']
  ].map(([state,stateLabel])=>({...siteSource,id:'q3/'+state+'/email',state,stateLabel,supplemental:true}));
  const orderDialog={...previous.items.find(row=>row.id==='q4/missing/email'),
   id:'q4/missing-dialog/email',state:'missing-dialog',stateLabel:'미설정 팝업',supplemental:true};
  const recovery=[['lookup','가입 이메일 찾기 팝업'],['sent-code','로그인 코드 발송 안내'],['sent-temporary','임시 비밀번호 발송 안내'],
  ['lookup-passkey','간편 비밀번호 및 기기 인증'],['lookup-passkey-success','본인 확인 성공'],['lookup-passkey-failed','본인 확인 실패'],['lookup-social','소셜 로그인으로 찾기'],['lookup-document','사업자등록증으로 찾기']].map(([state,stateLabel])=>({
    ...previous.items.find(row=>row.id===(state.startsWith('lookup')?'password/request/email':'password/sent/email')),
    id:'password/'+state+'/email',state,stateLabel,supplemental:true
  }));
  const otpMotion={...resent,id:'otp/motion/email',state:'motion',stateLabel:'인증 완료 애니메이션'};
  expected.items.push(settlements,modifyStore,evidence,guest,iconLibrary,loginCode,guestSpec,...sitePreviews,orderDialog,...recovery,otpMotion,
    {...previous.items.find(row=>row.id==='login/error/email'),id:'login/unregistered/email',state:'unregistered',stateLabel:'미등록 이메일',supplemental:true});
  // Retain prior review IDs and hashes while offering one active owner.
  const accountMenu=expected.items.findIndex(r=>r.id==='profile/menu/email');
  expected.items.splice(expected.items.findIndex(r=>r.screen==='profile'),0,...expected.items.splice(accountMenu,1));
  for(const item of expected.items){
    if(item.screen==='profile')item.label='프로필·알림 설정';
    const pair=item.screen+'/'+item.state;
    if(['store-settings/detail','profile/recovery-register-pending','profile/recovery-register-unavailable',
      'profile/restricted','profile/connections','profile/device','profile/personal','account-settings/normal',
      'account-settings/edit','account-settings/notifications','session-access/denied','session-access/unverified',
      'session-access/draft'].includes(pair))item.qaModes=[];
    item.stateLabel=({'profile/menu':'기본','profile/default':'개인정보','profile/profile-menu':'프로필 메뉴',
      'profile/notification':'알림','profile/notification-detail':'알림 게시물','account-settings/sessions':'연결된 기기',
      'account-settings/withdraw':'회원탈퇴'})[pair]||item.stateLabel;
  }
  // Mode-specific menu visibility must not remove or rename any old pin route.
  for(const [id,allowed] of [
   ['q1/guest/email','simple'],['q2/unknown/email','simple'],['q2/single/email','detailed'],
   ['q2/mixed/email','detailed'],['q3/guest/email','simple'],
   ['q3/new-site-save/email','detailed'],['q3/duplicate-site/email','detailed'],['q3/no-sites/email','detailed'],
   ['q4/mixed/email','detailed'],['q4/missing-dialog/email','detailed']
  ])expected.items.find(row=>row.id===id).qaModes=[allowed];
  for(const row of expected.items){
   if(row.id==='store-settings/edit/email')row.stateLabel='사업장 정보 입력됨';
   if(row.id==='store-settings/detail/email')row.stateLabel='사업장 목록';
   if(row.id==='store-settings/add/email')row.stateLabel='사업장 추가';
   if(row.id==='proof/checking/email')row.stateLabel='업로드 중';
   if(row.id==='proof/ready/email')row.stateLabel='업로드 완료 · 서명';
   if(row.screen==='login')row.description='이메일과 비밀번호 입력, 간편 로그인, 오류와 시도 제한을 확인합니다.';
   if(row.screen==='signup'&&row.state==='mismatch')row.stateLabel='비밀번호 길이 오류';
   if(row.screen==='login'&&row.state==='error')row.stateLabel='비밀번호 오류';
   if(row.screen==='login'&&row.state==='email-error')row.stateLabel='이메일 형식 오류';
   if(row.screen==='password'&&row.state==='sent')row.stateLabel='재설정 링크 발송 안내';
   if(row.screen==='otp'&&row.state==='sending')row.stateLabel='재전송 대기';
   const widths=Object.keys(row.hashes);
   if(row.application){
    assert.ok(sealedRowsByBuild.get(deliveryBuild).has(row.id));
    const native=nativeIds.has(row.id)||JSON.stringify(row.contentHashes)===JSON.stringify(row.hashes);
    row.hashes=Object.fromEntries(widths.map(width=>[width,reviewHash(deliveryBuild,row.id,width,mode)]));
    if(native)row.contentHashes=row.hashes;
    else if(row.screen==='price-workspace')row.contentHashes=priceSourceHashes.get(row.id);
    else if(refreshedHashes.has(row.id))row.contentHashes=refreshedHashes.get(row.id);
   }else{
    if(refreshedHashes.has(row.id))row.contentHashes=refreshedHashes.get(row.id);
    row.hashes=Object.fromEntries(widths.map(width=>[width,sha(JSON.stringify(['order-r1-review-runtime/v1',row.contentHashes[width],qaReviewRuntimeDigest,qaFixtureForRow(row)]))]));
   }
  }
  assert.deepEqual(current,expected,'preserve the complete ordered catalog, metadata, widths, native routes and review holds');
 }
 // Baseline 69779 retains twelve catalog files from this exact bootstrap epoch.
 // The common paint refactor changes current pricing content and QA wrapper
 // fingerprints. Verify the old epoch before normalizing comparison objects.
 const priorSourceBuilds=new Set([
  '2ac2efb1ca970fe1ecb868251fda0bc2cd96d5c8324e38af699f470f1f8e74a4',
  '30b2b4a5f5ba187cc34f3db400901a85f2395c8a40f315f960c553cdb525d03d',
  '66cd084a9ab54c49a7921310b32a73c7d53a3d3d4ce3bb94d5fc656c97cabc30',
  '97b6bc594b9993b1438050d78bf20f43c736698eed1787d03b42006aca16ed0c',
  '9f7f83753ad7245b1e6a0f7dc55f905093c2a2dfa8d0aa8f057d9f18e125f092',
  'c3e50d9358887774cd87f39829c496443f589d3b404cc99db6fe618298df0eb2'
 ]);
 // R4 glyph restoration and the refreshed shared asset export change only
 // these authored content families. Their earlier source/content identities
 // remain sealed; they must not be compared with today's generated bytes.
 const priorPresentationRows=new Set([
  'account-settings/withdraw/email','admin-analytics/business-sales/email','admin-analytics/campaign-sales/email',
  'admin-revenue-rules/settings/email','admin-shipments/packing/email',
  ...['documents','expired','missing','ready','submitted','submitting'].map(state=>'delivery-request/'+state+'/email'),
  ...['verification','welcome','withdrawal'].map(state=>'member-email-templates/'+state+'/email'),
  ...['comparing','complete','delayed','entry','fast-response','offline','server-error','slow-response'].map(state=>'quote-wait/'+state+'/email'),
  ...['card','cash','qa-empty','qa-error','qa-guest','qa-loading','select'].map(state=>'store-purchase/'+state+'/email'),
  'supplier-shipments/packing/email'
 ]);
 const priorPresentationItem=item=>item.screen==='component-library'||priorPresentationRows.has(item.id);
 // These releases were published for review. Their complete packs and
 // ordered catalogs remain addressable after the next research build is sealed.
 // Keep both deployed releases and the exact PR40 source used in the independent audit.
 const pinnedResearch=new Map([
  // Preserve the published account and policy release before sharing the field motion.
  ['70f50d3380e43417c6949774b275ec05396da21f491e8337e5f37077cd2253fe',{
   pack:'dc2e60153b2a716f2179a09a7fe7de6b824cb9c1514fbae168fe1d417cd6e6cd',
   simple:'8af369e88f4db98a36fc4100ec62d913753760ba642f0f5dd280269574fab207',detailed:'1cd396979079003bef110c5ccfa086b89ee52f8e9aef1e1f817e327a1b4f13aa'
  }],
  // Keep the verified account-return build and its two catalog identities.
  ['649a5df8ac4aa2c49b755dd27149435d8458792ee91eee3e372d61c2e072ffa1',{
   pack:'0c6f5f7e1dbc41a2cb1e1d6c002d0a41f4d2528807a6b5aa687b4033ccaede48',
   simple:'ceb4ea47416b998c33ee6c8f8168865c5dc0acb60bb4a56afb3b327c284c5ee2',detailed:'3e8f8818cbf931daf4f82d1a00246b234575aa0830926fc8ac05fc858f8f3127'
  }],
  // Retain the pre-correction account return build and both catalogs.
  ['7e97af61ecba6b671bb21e11a4538dda6c9803e111a7b2285b11d865fb2bfa35',{
   pack:'d432f10656c1fc498d565b8b0f170a16c968db0252888c8e79fe5c504d49edb3',
   simple:'72fa2777e6b859be5e49bc79394b6c25bfe1565ed343b3a845196a39329b43d9',detailed:'a73dfcd59585bf863bb86774218a2a4e0c5cc059f17988ef0f3166a8c3430cc9'
  }],
  // Preserve the first PR83 verification build and both catalogs.
  ['c6520953d74363cc8831b9d5d9ade1db396dcaeb87f6067a6fa601804c4ec728',{
   pack:'d33fd18f0694c78d33e21932f6dab63592367fcb8faf236bdf75748eb93af0ec',
   simple:'1dec8081af9a0e6f3d561460ea471079814be6f6488ffa69dd5909b211776f62',detailed:'7fc50dcd550419f0cc64d85d658c1a50007bb7eba1e491a89e219aec37113fdd'
  }],
  // Retain both original catalogs and the sealed PR82 deployment.
  ['75d841aa78c00d4c1c24950592575b40430f13dd75cee5dfadbc9960490853c6',{
   pack:'02d9d3e929b0049857c7281a19b411ec961ba78fe18ad18d8c7c0074c62221a1',
   simple:'1aed12abd57b1211205efcf4992512e67915fa3e601ba6cb35ebc18146948495',detailed:'cbc1ea9faebc50f17e19306595a47afc7e3c2573f652aac8c768047ca4ec6240'
  }],
  // Preserve PR82's registration and error-recovery review.
  ['eb799912c986b36aad5b23a02b4538005ba1ce3e3bfb5fc5b9412ff13ef1a9c2',{
   pack:'1d47bc62da2832f097dd1ec147bbd73721a8e05003de5e8c4a38cd24d481ca79',
   simple:'9f40d8cdf7c9d731ddbcb0e7913d81d25d2ad5f5a4f22ee36d133198f2ef79ef',detailed:'e37cfbc57a2b075ec5e47146e182af0055b9108ba9e522e2219519772ebb8bc6'
  }],
  // Retain both original catalogs and the sealed PR82 operator review pack.
  ['29f3da2504f6fb64c60caf682b218c62c3e3e3ea6f1379529d93d91afa46056d',{
   pack:'dbb6c0363bd54994fa90a87e18d1448e0cbd47bdb598952ab6584660209a69ae',
   simple:'d90a155df1c52cd7e8dc147be3ea21268eb4d57ff44a32d231d21324c3ec09c6',detailed:'d25b1c2e131a666df4371e9cb01828b01a6ec9c7fd2d17e7d1538f7b808a218a'
  }],
  // Retain both original catalogs and the sealed PR82 second candidate pack.
  ['36048f8d58699c832056e7602e948abcfe6a930a97fc3cea09c56745e52ccfbe',{
   pack:'0613318c70105f1b2bbee2c3c79a637028b01a14e2080e01578f05f2052df39e',
   simple:'7368957bbc3d17684ef93216087ebf93b016e078b796218bce9f304949e30566',detailed:'ecde5ae040fb6f145f050a883a33c40e650fe6d2ed1a62853bcd24a14a476683'
  }],
  // Retain both original catalogs and the sealed PR82 first candidate pack.
  ['ad642ddfb4db08d9ddc3342f0fbc1518838c71a80f04f05045ed8f99bd767496',{
   pack:'42e38bd765ebe4ecbd836b78ed5e216a8929efe7daabbf77684e3aef51b21c2e',
   simple:'f6b544fa9b5961e0e59925c6539185ea2a7143a9a9d6a6efd45a5934ece00540',detailed:'3fdd8da77be725ac9c68234f2491d473375dc8fcdd0b5f4142c7e1d1c37abddb'
  }],
  // Retain both original catalogs and the sealed deployed PR81 pack.
  ['cbaad4fecbcf3e777bf5e2647f8c17553900d153e41c1c6a67ec455f4c9faeca',{
   pack:'7ace39db7765cb670cfed4c2dc06190a79630012b48406eb2e65777609597164',
   simple:'39171c4d735e7021bb07a3f60f69555ad0530fcba90a27d5eafee198fea884d2',detailed:'c3d6dc3199e153847fd106ba3973a7afd95560e6cd1a5b3a67670d8a26b38ce3'
  }],
  // Retain the deployed PR80 review and both catalogs before the compact sheet adjustment.
  ['4c82679798d1579b5b7eae1c62bcc98c6742b45a98519429a9506fd958fdd039',{
   pack:'0a74419e5bdfcaffaa9dafd161ad8d129dcc6ad9b7960d269222485b9a74e30c',
   simple:'df9f4127ada1dbd7148ed29ab72efae6593cdbc9187c6c63e3c0ceb69baf1760',detailed:'bd0a42bb30ade6ada865d3638b60b9de8ce35520c0f629a499667db7e62771a4'
  }],
  // Preserve the PR80 interaction evidence before the desktop inbox inset moved.
  ['72a965ffcb22640244efd803891f1c91840bc4fe06ebc7076d713c15f503816e',{
   pack:'6c5d0f17998ebfe9f0817e4cebbdd563cdcbd28c4b3175998a9b0b9968f55fb1',
   simple:'cbdf0b87dd266d9162d8185e152a5cf25761b1696d17e240023c48a8eda2ada4',detailed:'f285ac0adb85ecf49434329b07fc5e6ca601e038a1a64a377a379f02a0694920'
  }],
  // Retain the deployed PR79 customer release and its complete approved catalogs.
  ['fc2c898cd44351a0835cb20869e78ba2e65acf1f79660332524b652f6a8b6d91',{
   pack:'3425888f45756031ab2dc4fb8a640b77413d2723cb0124b2395a4f6093ba5d6c',
   simple:'300873cbc0e6fd27ad55a014130e22e97607d6be589409c91c5cf73d7fd1b9dd',detailed:'4057174fda5ba9b1609faea6e7d4c93ba9c815ba536d162ff853c3ccd54b252d'
  }],
  // Keep the deployed PR78 customer release and both catalogs byte for byte.
  ['12945254ecbdf698c1e6337df064c33fddbfda0b15f8dcae3587bc7cbffab8b8',{
   pack:'15a0d2abaf8f30caf66261829f7a66173d9d1903b581b67b9d8e3a5b834d704a',
   simple:'ab3825a3d0ebe95450e9f26ddc7f9590f6e024dea28c7de2aae338b867b76dc4',detailed:'d73439559d09e006358f11f1cee3971ebcbbc29f5ab3751b427598cb676a831c'
  }],
  // Retain the deployed PR77 customer release and both original catalogs.
  ['a89f5dc3896686ecf3d1974a9be2fa0b09cb9ca3816420791ab424dd15c7b445',{
   pack:'4b781817d9cacd2f32d9e97643b3b7f82c13c9bcc5fdd11a584aef5884f4dd81',
   simple:'44412b4b920150c2b3048dbec16268540387e00537023146ff1e0f8be9937516',detailed:'bb2a69af1f4fc7ce4c1f18dc58b317d61e6f3adc6fcab38b785b9fd6728a480b'
  }],
  // Keep the deployed PR76 guest/member UI available for comparison and rollback.
  ['ccc9407adc5d1c6ca9c510d2af2cef72f5b4225d63756ee74c9f42b85daf3f85',{
   pack:'73856614786ea656e992741d79f9866ee35b425fd150a88c836cb204ce549aa0',
   simple:'c304bb39d24e15c1b6137153bef97a6de00449bff8ecc2655107355e3ffaef56',detailed:'0ab0646dc6ef4e0f3a9f47927b97997d52b88aa2b2d61687369a7a5110bdaa1e'
  }],
  // Preserve the exact deployed PR75 release before the shared quote prerequisites.
  ['dbd15868c532aa8f60091e5d3af8bb4602574059890927e02eec69679964ed09',{
   pack:'5ac797ad149524420cf9c3801a54e75a88b1275c03947a151f7b62141e463011',
   simple:'ae974b12a3229e61b84046f4aad5140066badad49d9f973b7539d4daad9421b7',detailed:'ff6cea329023fd3c8dc625eff43cc5401ce3e75b6f1f58245bbe131ad0f98d17'
  }],
  // Retain the deployed R23 buyer pack and exact catalogs preceding the shared account panels.
  ['3a85baa90aec2e7729cfed66fdb799d6211f7e79b2e6bce13580b77f7cead89e',{
   pack:'291783826b24590253e8decd36cbfaa1e0c995e15b0cf66e6b41d4eeeec49876',
   simple:'6de96506a2753c0446e1edc9b3b32fa7ac2e6a17a78845c86a998c3f5a6c8a9a',detailed:'59f960484970676a1ac99fb0174db7a3860b512624b6a342401205430d534f42'
  }],
  // Keep the two buyer-review catalogs and the pack from before the quote labels.
  ['5d912ae573d702e61c874b0781def36424a284901f319a7cfe3f8ff37a871439',{
   pack:'f1bd619022d7f4f482bc6d2f3f5a176878e1672c7e7006da0b2c6a295b109cf4',
   simple:'64199aa7b112f1936316aa32bbb7da0216c277f4b88c390f979c7dc3697b7bb5',detailed:'1cad5784f2411d31066a627845ae079abaf09d2a56d389921bbb2fe0a4fae8fc'
  }],
  // Retain the exact pack and catalogs preceding the private buyer fixture change.
  ['fa62e26a18256115b7ccfa61ce950cc8a385f34c6b813bc7ef0a94fb2720f855',{
   pack:'f0cd429e050e3cf51c09a35e305cfc93fce1258a48add525ab2044e28f9fcfc7',
   simple:'dbddeb16cc15968bdb65b89d7010dd1993161a1d17986374bdda687330364e32',detailed:'9df750b2d5c58ec82dc7b5ec4f255dab7afdb405c4c2323ce68868748e53315c'
  }],
  // PR74's first pinned customer UI. Verify both original catalogs and the exact pack.
  ['2c361f772d4131c13f03bdf6132141871922671d7c2cfa0d8ff18657b4cdacfa',{
   pack:'7418923eac05e796cfff9ba97b933ab312519586dcf553426269e4f866c0bb41',
   simple:'4dbbbee07dee32b2957b14f399f6737e9365f2bf164389f245ed06082ecf2e21',detailed:'f33ff96a03aa2a6519299bdc489894b8d84ff35e0e830fd8045eabcf9eda7c9b'
  }],
  // Preserve the last deployed R23 review and both role catalogs verbatim.
  ['57207f292c0803d3edb2db26fee7aa2ef147357fd822218b157ff86fb3a0fb8e',{
   pack:'c7a1979b41774b3c97e67bad9f56bbbc2baa6bf3d63152c8245e3bddb97a4bd4',
   simple:'0724778b7b34d65ab50eaea72cc071d3056a29a9f2affb00a8d1ccab4ecd6720',detailed:'8e60499c563c97872a9ea6b8b0b1f97c4023a4a8d6956f5834da5079720167ae'
  }],
  // Preserve the R23 review pack and both catalogs before the administrator follow-up.
  ['9abe6dbf583475d4dccda6a266e1547b4f5b9a08b6263594fdcdcdbeaa6a4ad5',{
   pack:'82d3bb210c6be0020b6e381bf10ab69feba6c95311b0d633b937f2a64e803511',
   simple:'bd9bde87fcbabd55a37b7d8c0c274d5d3a4aa87cc8fa19c2bcc0fe28fbff9a24',detailed:'7693be61be53138d35d25904dd8108002c02ed6785a48c5fbb7071a2e63eba2e'
  }],
  // Earlier R23 review pack with the original catalog detail and receipt preview.
  ['efcceaf9490b4bae981ca3eb84184f56fe43e202815d2898de1dffd3b0085be0',{
   pack:'5eb748893d24b4d31123c0cee23061bcbffcb679308daab2216b320bf653a3d1',
   simple:'301fc80e5628587d12a6fbcd83c17dbeb2b2238b84047a4df576ec4f0d0fc076',detailed:'b5785b4e5edf2c9cc9bd9f9d8062e4ad568ef987f2e8328a1b015768925da3a8'
  }],
  // Preserve the R23 pack that precedes the signature refresh and stable loading layout.
  ['7fa1f5ca41c1036405f8622d296a552b6a60bb3abb54f6fcea1f8a87437d65de',{
   pack:'a51fb8ac76f699a641f29d4f2e62c1eec4bfeeac3fa77f5f8b8459a456f343be',
   simple:'db70312c2b12d59f05771b567a52c943573ba0011d376bc50cd1df56ec7fdf9e',detailed:'ea118215e97449598849a4c0ca837b3f6f6e2061d8154a30d2fa401c8c59ce97'
  }],
  // Keep the reviewed R23 customer and admin pack before the wheel input guard.
  ['3d926a590cf31a838672abbf59fc3abd10232cdf93cca359616fd03d1346bb5a',{
   pack:'9d26ceb828cf61cd0b80a42cefc2cb0168141217c42ad0b8b823691f2443d122',
   simple:'fda200312431276c9bf613359d18a8f3a6a6f16a4ded801b7850a196d720ea60',detailed:'a3f6b1c2db06af8388cdd6308ff881d719dcad11171c6d5adb77fb5ff8280080'
  }],
  // Preserve the original PR73 R23 pack and both catalogs byte for byte.
  ['6384a51052bb380263d257231f0d8c8e0478d2c27a9caafbb241d9403d074e4e',{
   pack:'7a1c008ddb7673aea51a5844091bdbc0ae005d249df4d9a6834eae06691dc303',
   simple:'36be26f154204d2207b32ceede60a85048b0096ba7fd66cef5bb5d6ab6e5bc68',detailed:'9dcbd98c32780228e76b5f9ca7be012fd7dad1090a0f2fb496344868196aaf92'
  }],
  // The final R22 main release retains the full history, including design galleries.
  ['feaf02771d552f09fd73f0f6ce08f97e2ac0e252f0c894adcffe045704de6b16',{
   pack:'688038478770b6318ed73da6962dc63b494591f01504d2846f56a07ba551d02c',
   simple:'9e13f59e30b5922d436fa7824dce4f39462387e377e2aecc42b56ebda9cf8e59',detailed:'d6ea8b2f1784f172c94407853ec702764228222bb57c53fb706387be5de5d1f3'
  }],
  // Keep the approved PR70 pack and catalogs before the document and authentication changes.
  ['50539fd3f0f918f49435cf7023baae2c7ced0e65b931fa179e5d0704557a4302',{
   pack:'0b8c7ef8af5249da813cf509344f04a382f9a37531bd3b958fb0befe3e2ebfb8',
   simple:'96a9f42207e690f49fa96aa6f45d2ad56e589e677f8a3f55393fbf2d8874d448',detailed:'f4888f5ef36be55a4597c80ed1199597e8290230c34ab3565fc8d3a49d0da8f6'
  }],
  // Retain the approved PR69 pack and catalogs before pinning the quick menu.
  ['18e596140b79f496ad1bea196bd0a54f80d61cb9c6cc8b9623bd1007cd45d6bf',{
   pack:'181d5ab14d8b76116cc69bb50b6cd2b19e4336d38d3996bb5829f43cb1fc27ad',
   simple:'d71059f43d5468c3ec38ef6dd32c242f2b886436f7943c0557889d85381e943e',detailed:'e71c0071765b6154570a8394537066141b57235ada27ae555b84a0ab26042432'
  }],
  // Preserve PR68 before the account and business review.
  ['d1e9ce1afdb67440a2ab647b2823af7ba96caf7ea3553da0c273e977487c26ba',{
   pack:'ebf428c50614cfa78b2c5f4c7db5bfa2299b87f294d3709ea586d4e7d3545a90',
   simple:'edff9ec3ab11fe379bbea27c1d880b27069eab49729f5ba378967938335e7306',detailed:'679b484f97d9c1a87f4435cd68df54fad7d16bc040101118f222f51255a1fab3'
  }],
  // Preserve PR67 before the QA enrollment and bottom sheet update.
  ['454bfce0f347ef669203ee6b244ff9358f89a7b9265fafd80858d500d8f4908a',{
   pack:'0bd63cd0126b1d3279206383ad810ecaeea72c86d5763e316fd8e2ec113666ee',
   simple:'b16ce5ebbb0dfeea8dcaecabcef3fc83220580c5f025537040cedfa7d6fdb0cf',detailed:'e1c898f32152994be8019c33c99eab3e4b176679412cc46a8e0be24d27ab0bf1'
  }],
  // Preserve PR66 before changing the shared account UI and adding device registration.
  ['177c7f6ee45cd6105dfbc0ae20d229ae3d8db020089039bcae004242db3b5623',{
   pack:'8b63e263abb74b3dd264d41a0c558b92f0e7885fd5fd454f9d03095679785a1b',
   simple:'66eec4428658da882e74f3ccf8d76c5f4d3b1253945fa32cea2fcc9a5e7ebddd',detailed:'154c3bacd6eca73a952cca110fad5de979fa2a3998ecccea5d30e115ee9f06fc'
  }],
  // Preserve PR65 before changing validation, sheets and result silhouettes.
  ['683765170ce5927d30c5849ad5e965c1f27c2578e2760b454554e7b2bd939cc3',{
   pack:'5599563c398c2a18a95f1d0e273456a8f8c16f044ed8c1457a77383bb4f05eeb',
   simple:'919b0fb115f010716d1709e62d720806e05913fb8e38c2a3d5e3f3a7e49d6dda',detailed:'982aaa457ea2451d76936c8856a7efafd123a89f98c4f728c73ce5bc6eeee8a9'
  }],
  // Preserve PR64 before revising sheet behavior and the regional picker.
  ['2b288a2c9df720de820c727b9cfe51311463dec157c9b538408b865853d1e28a',{
   pack:'976a392f404c402b92dcbfc76addaa2ea2b97dd3ad1d9882df19cce405c68504',
   simple:'324d18b7dfa16e3caef26b38e6e502dd40708666b04351232df83ffdffd5a127',detailed:'8c5495c6cd0692ecba5344aaa17b62df9082635a2b652869b843c41d4565dbb3'
  }],
  // Preserve PR63 before revising the signup disclosure and iPhone input layout.
  ['0e5d3aed388d0effed92ae4e946e697a12529d8dc6b476bf8a6fc4771d9bc4cb',{
   pack:'07d0984957dc3ae07c63b6816a43de079856407c20bb23fd2bafa6389ad63c05',
   simple:'61e160a5db051d2d3b47b282bca3669924241afd2fba000159d84658657d196c',detailed:'2a1c590d02025a6d6fd7caad020f8e51e897cda806f7ecd98bbb258e6d544403'
  }],
  // Preserve PR62 with its original signup, policy and price review targets.
  ['b12c9f9d5d5e6a0e646ec1c809ee1db96b09c294e77222ce56d6770301017f8e',{
   pack:'604fd83f5fcc05216154e60746b75a9817e99fc8965d01f893b926c1d09cfcc1',
   simple:'b33fd108ab5e8bfe13674c48b7ce4daa9cc4604ea1bc69fe53f184e528c16398',detailed:'72de0a2b9a750af109452d62c1b36110c25ff19c42533bb8ed2c5977f1a61457'
  }],
  // Preserve PR61's published screens and their original review coordinates.
  ['8882393e37b4e44444a0f2ec9ed18166084cd751134a7950c6a1f6c885185f0d',{
   pack:'e2900b54a1758e1bc2d747a7c5b0d079eb893b4a8675eb77f88ad34f95bd3a33',
   simple:'babd7fd99dfb6a94414e86f918e0611caefee420547973b264070defa8ae3854',detailed:'24205becabb1e0977a32c02b8faeb8556a655bb97d4306a39758cc1618f826ff'
  }],
  // PR60 remains available with its own terms, overlay behavior and review targets.
  ['840963c6abdcd236c589128f8f75d1b83b4714b47aa653d315c7a0f279343ebc',{
   pack:'56f64455883f8f70519daa4d40b9df206498a55840fd8457aa84f15f20500738',
   simple:'11bec02b1505012e9a97878531c064f04a0e7ccc3b11a535b0ea9d07d2e91afd',detailed:'210314d1759c838766ca4f23653676edeeb2f3c66ea1e2a3e22be3a44b33f86b'
  }],
  // Preserve both PR59 catalogs and the published pack with the approved intro illustrations.
  ['cb640f248b9a6432eaed423214cd7840a4edf6d4354784b83a185e28fb02ca49',{
   pack:'de7c62b9b13a1b265b96bccb4958190f4e42d64638ac6f8567cb0be3656e0659',
   simple:'1dd731e00112cde5e0e8c13ec9753bc50e1f01b281fa47b8293e31fe4bcee8a1',detailed:'82d1cd58b14084381184d59f76ccd1e059884b3c75f41d258d84f006696ff85e'
  }],
  // PR58 retains the original intro placeholders as well as its terms and recovery routes.
  ['08bbc8ebcde942281aae6ab27e95ff3367654f3cf2442a66905564e470ad7896',{
   pack:'feb274499d939c79af5e8e5ff95a8f0225d71f994db6696a2b5f211e194a791a',
   simple:'e57c9910997599e0147155316ad84c92e7e1d96d53922364171e88d941e136f5',detailed:'46982f260f2ad65ec3a0891b6065793958f8a94bbda9d146a2468ed11253199a'
  }],
  // Preserve the last published comparison, account and consent screens (PR57).
  ['d771f9d1c8d9be3fcdc495c4b31709ab67866ceb08e61305061a8362a7adc741',{
   pack:'7cf0fc714ff5df6cbbde32dbeaa927d96c924bebf04446b8c6321005ed1c6829',
   simple:'d0b45522a3530c61a4760b06b243bb4b8a2b9f687e8cc2427377d98ebf84bbe6',detailed:'c983c9b7b01d9037040ff8bea791669aab8a105106355a871c374e9eb5a9c6b9'
  }],
  // Published PR56 contains the new OTP and recovery routes in both modes.
  ['586c9d38a02e497df556513022dd4eb58ff5265788cd231bb4eff698696bc5ef',{
   pack:'e04a44f691a499c608e25244d0221ae981bb7661acea5f7ccc3321990b809776',
   simple:'5a7333773317a629c1a8b7c488eb2955930e44e06cca3ece8b70577e68ffc995',detailed:'a1172927646f86d330764d61392b6b4ece8bd4c0c4faafb6870e6f75e25baa51'
  }],
  // PR55 remains recoverable including the original login layouts and account review pins.
  ['3c3746d540e2b85eb142a444f2987300b3d336b54b8322e8d2c417e52a73301e',{
   pack:'4da6ddc4c70af20fbf742f518ab9d56c15a181b26915e07f3f76b174e620446a',
   simple:'a8a884dbe5553144df5e6fc5e8069f1069f1985b957ca268d8a3733c57d6cdd1',detailed:'b9550104678a00ed60735aabba84e402d7a3c8aebb8638d4ed05acf856f311d7'
  }],
  // PR54 remains addressable after introducing new account and pass review states.
  ['006f02258c2eff6c2e8fa0e0f44589b5ab6cd53ccf004eefb9d058ca4b562dd2',{
   pack:'6cd599d72840832582b8f6c42375326ccf11b3d8051390a19e9bbe908a7b9257',
   simple:'80f06ab26621713a666b173b0984b63a55efd6f6023ee616049d234317a9b798',detailed:'a6257d6177acab1d914bd311657031aa28e52a5d507563fb0ac95f77bc37d785'
  }],
  // Keep the PR53 review pack and both catalogs, including the hidden-pin fallback.
  ['2ce67dbb94440a095e4f904fca30331e1ddb679ea4598c0cec68e9131ef0fd43',{
   pack:'dd55f5f229e348642b8a148de78487611e5d02b2037f7e7df18ed1b2c591b163',
   simple:'e2fcb60f23dc3ae352b22289d5b43bf54c0aa320bc4377c0e55429d313d0f808',detailed:'6d4dca9afc746b05c54fedaa79ba7ef95ce7577ef86c0627cd30d8959523e4f8'
  }],
  // Preserve the PR52 review targets before updating the optional pin inspector.
  ['29c615774e2353e03801e64156d085dce6fd3f42032e9cd19355863a3566af58',{
   pack:'030e700e20c42a03d95bbe558b3da88c653b2b7541ab4887e25040fa4e5a62cf',
   simple:'d6e5c670a00f7f66580b5d60c354cbbda5e432ca7fbf7d7fc9838d9d2851839a',detailed:'065c804e95695f4315be0155fe58eca69a8023398bab8944dffb25f6f8a16371'
  }],
  // Pin PR51 and its two published catalogs, including the original saved-site and order fixtures.
  ['89be11aa6627372ba24815dfffaf9f2317b2d7388f0b712f888be085feeb6621',{
   pack:'0977063d2d17678c6b7044c7ce6b6b8f005664cd39591a2fb1bf8230f10548a6',
   simple:'33d8258832fb620afa47e9bf0d53aedc2f75a2ece450e27d489deedd41045696',detailed:'01c5bcf0029667aeea271a6a4dec2bd19cdd4800774201e0736d89d977c776ab'
  }],
  // Keep the original PR50 quotation fixtures and all links to their pins.
  ['384d3677d8446662550956b5cb38f9a7d44af8e11dfb6b2dcf7979b72acdc3ad',{
   pack:'711dc8b0e322ab53a0d541f3dbdc8f1c73e37de233641482d2bd7fd51cd354ce',
   simple:'4ed1df3c221c92a4a01821a18fa5f6fbd43ddfbfa0ff99249b671ed45b70b46b',detailed:'8a0c254ec6dacae2c4be6deb8cd5935e2c9d32e8eb57115024432b10b61e70fa'
  }],
  // Keep the PR49 address search and both published quotation catalogs byte-exact.
  ['433b37cbbb42ec12d9572c6a783be5d76054cf3dc093a60d03325e6062820348',{
   pack:'b4a522ee06ea93199a52751ff61ac161539ba90643a49b631fa9940717bae464',
   simple:'94925f45199741e5da5736ddb3d16f4f02904d9cb842335306b4e87d292f7f06',detailed:'5df7181b9ca8e39a51369336ad2bfa9049dc6e057cda032d37e50c9373c3254a'
  }],
  // Preserve the PR48 site previews and both sets of existing quotation pins.
  ['ce6067f35563b204560ea2daae709a4cd10fec502cb851743cef157b8dd1af62',{
   pack:'3c460aa84bc2db172a49e1ec6c50762f0e9fb4da23a5119592013f22b6c14190',
   simple:'d610f03491a7dab46b468737480625fd2bddd6a408358775ff7e5e42df9dce0a',detailed:'eb73af5257ffebcf6f8e1c415a5708e3f6f47fa82973b865116a6a660aee427a'
  }],
  // Retain the PR47 review package and the two catalogs used by existing pins.
  ['0422ed244cae809e04c12aa273f66c935c94632709ab5dcb9b3608d1237f6b4c',{
   pack:'34ae6783790f7482898fb4c838d283d4e76cb74c0da59c2f9401cfd8016b8fa1',
   simple:'220c3503d9f631806fd5fdd7c4c69fde455c8a145cb336041d0a83302e163c90',detailed:'029c7c96adf519cb49eca26ea90a1eb0904ce574ba52758058c8689eb30c7a60'
  }],
  // Keep the deployed PR46 catalogs and evidence preview addressable by old pins.
  ['351ae9ef43d02aa5f65bf2c5f01f8bc27570ee0077c22d351e6e4e8777b6d94f',{
   pack:'79d42bdb1df4e39773a101433e8c3e8584f98fd81bd03cfd58acb7058b0e2c7b',
   simple:'41a48282072dfc059d195f932101e7ffb51e4c571ac78df2a0a82d0042caa587',detailed:'c02d09d0b384cd1277bb7bdf0366852872e3f970248bf241577abb75284a35ce'
  }],
  // Preserve PR45 before isolating the evidence views and floating introduction menu.
  ['ec3dd367573b843e0f204f8ddcea11a07033a765b25193d5952132b6f70905d2',{
   pack:'4202b3d66bb798448648b76c54acd72ec3d7a603bc9549121139731c44091390',
   simple:'b99867ab47bf4928b1e720bc7b2b30437693f4070da8a90f3f0f628eced02ff6',detailed:'7d99fa5bb22add9af076a01f59417c511c71799bb7764adbc54a9f59c5f362c3'
  }],
  // PR44's original introduction and two-row notification view remain reviewable.
  ['dced159b010e027e0523f81e9b7e81676015aa9856c83ec5ca01973ee57d8a8a',{
   pack:'31c0b90b1fc061b22955569d977ff70ccddc8a0fc7f614ba68d32863b8a9d026',
   simple:'66bfbac1b89676768e67d2187eb69f1353468124b665e2464b11ed1ee0bd74cb',detailed:'5421eeda6caba1a924edfa86dfc1acc33d4875c163cbb60b5526a01e44e27d3d'
  }],
  // Deployed QA44 reference, both review modes before the fan and input revisions.
  ['ac3b7433524b0226ae64457485e7e86c9952a2e775ceee0923e3d3f58c1d8a70',{
   pack:'576d4fb9eeb48c2f278ac432aa8767613d3d8409a11954fe2c3823f881e5b268',
   simple:'76ea6e0fb0b35043872edabfb4c4b189df19444f27ab4fd172d6aa43be5e48a2',detailed:'83b8716a55bd4b6b65d10b99f0bbe850a39fe6e8d05f92769fb9c35f460373f5'
  }],
  // QA44 before the calculator button focus fix, including both Q2 modes.
  ['06054babe5b44dede0f32d5fc96851c43c939f8cef719ca7b1cd075eafe9f4cf',{
   pack:'d0ea26a322bb37fe17ed40b428af363b47140657ef93de34a27c568b68f59691',
   simple:'8b3f97efa27e012d376cfe783b29bad0adff3e96abac069df313c01578826795',detailed:'152d52c9b25651051e1d5e038e54022047a60be97c8db53dedd50a4fe79d84b5'
  }],
  ['e9de8f0b64096004138a0675b1a9ea7591aee3b09f1c3a345b98f6d6491e7e48',{
   pack:'cedb66b9a7660e5f47727047281e0fbbc5f790062b6464229540f49a2cf0a1f3',
   simple:'87dad1299dae21d7db03ce15e36d198c3681ca3fac43ecd7489d1fe168b6c11a',detailed:'b3b03fd81194d932f3dce9049159f420e3283c063d3d9a9f9c505656aab3b6a8'
  }],
  ['090bf63c79fb9720c829dcb322ec27b3e9261fd13feff9764df8312160612830',{
   pack:'5b0a814f2b779eb0e7602c41c3d3b6b677fc62a99edafc6b9b182c6df2a7fc56',
   simple:'79f82c04c0fb6e922c18e5597b744ae7bdb5d0b8dc38556fce6e98d241c4742a',detailed:'399589003d1634c45c0679cc31480788c195f1be41a0a5f645dace9acbc4e847'
  }],
  ['3a12e06a85e08933b59fc281979c79827ae08a84e9398d0aa6c9477c249fd694',{
   pack:'8e8e5dc57aeb5e85b2d0fe742d410dcefca5b326ff30fdc4687172a054e56f46',
   simple:'40368fe28edb26225fcea014b97ef27ed3699f5ba4cb0fee904c0ee646766040',detailed:'39a242f4b629051ce8eb926f0e6cb509ee62464ceab2aa1c7bacdc4c0dbc5cfa'
  }],
  ['b4e938cfe5b7731534bdd523705d9ab78c07d5b2101471f217c1b3a62155c885',{
   pack:'dc784002ddcc499538178e8b055101299230776c64e3e384f403bc39551c690d',
   simple:'dc7457504c74d5beda67fd647a61adc17ecc9a16d910fb3a38388c5f6b8c9187',detailed:'2d5ef2551433f233eb58bc5520c47cec96e2d3722d8adb64a6090a029bec97c1'
  }],
  ['227aa0ae7dc1296ef5086efcaee1df89000fc10a81b833bf3f6782e226543539',{
   pack:'57be6fc90bc8058348da6d3e5e495896c636e833d14a36c31edf333116a66835',
   simple:'6287be04f5b0e734c8d93dd8de3085927a404d59d365b2cfb85f99adddcdf914',detailed:'f16147bbcd6e9fd0fa1733beb019444126e592d64c80c9e75e22320c8773e776'
  }],
  ['498b585df8f07e80c1d8909b14d87ead98b69e60629b3032b2cc1609850959a4',{
   pack:'434d022853c0ddb7e71fdb4ce678514eaafaf8fabd30bff71b42a350508b3b31',
   simple:'bea1f00c2aaea30ec9f3ff014f1c02b8e276e04dd5ac96a3e2f3d1906159838c',detailed:'a18453bc90364b27addee863a4a3118177dece744464cea44816bb12784c0072'
  }],
  ['9b28d4a82aed618b3a01ef6bfe568dc2c74eb2b06738a2a1b59a49a9e142cf8f',{
   pack:'8febfeefac3387923913aa900c2133d0b36c14be609312b9b17e948022e26563',
   simple:'065fdd110cd17b9b79c5c208b296c7458f319a2c871bdff01279bde604c9f259',detailed:'e4072bfbcb3b0c0517fe338324433f300d14fad749a86d5e800384de4809f5b7'
  }],
  ['bed739957d9416e13c2560d354011430ca99d4db7481027afd6a72c74d865b79',{
   pack:'07554aa3f1f1c1a4101d9d1a520bfbc3cab4bc9b82c6dc612716e24fcede4b91',
   simple:'081b32ec2e8726bdb5da1beaa27e455e05dcd63f6f338f22ed41af7b05ad4a8e',detailed:'49e14a17c22e78cac1eac81cc58e1f1f8e9a866a1f5f9b593edaf115cc980da9'
  }],
  // The first PR33 review build remains addressable by its original pack and mode URLs.
  ['f94f6ee900426b518468c58168f15cfb2b94fabf55339335505ad573cbe5baae',{
   pack:'bb68b460e7cc676e6479e4422f42fc00ce2fc7b08ef56647ee59eaf27a4491e8',
   simple:'61431daffd3222f26b37860f3e542635e71968b81e03f756d042d3dc6976233d',detailed:'135d6948c2a9ec44971413afe13e3ec5559af0bb56a889bb3a454ffec96be9b0'
  }],
  // PR34 is the last published 545/432 inventory before the login-code variant.
  ['72ed879388a70e26ba1fa19a1599e2fb18f97279e869aa60310d1852dc5e9c0c',{
   pack:'1a4c2045cf87a6e446a275f16244b5d9e277f9e0890308a8e39baee848d042bb',
   simple:'0f609d5c2cd0701ebc198d3df48939c005abdc6bb3077a1a77156079d437dc36',detailed:'fdbe7ca11b7316be958a936013f2c956a744792d833007fa6ee18c7c4b5c413d'
  }],
  // Preserve the PR35 review checkpoint with its dedicated login-code row.
  ['e71d75ac3e539ee780cb99a663ee0023543483ba9f3cb084186d530ccca40772',{
   pack:'f54c109aa234d032248000224ea08eb092b3c44eb917e6430d2924cf167e332f',
   simple:'576b147e70f2b0e0df5873349321916bf3104fadcd2a73524e86f0e371d6d8ce',detailed:'7de2eb96f9c2148102fd3ac0a70aa58bf36931c919176e7239793f12c7a0fdcd'
  }],
  // Preserve the first remotely reviewed PR36 bundle and both immutable catalogs.
  ['4c644efb57ac8902e6281772d65e1bcace6e3ec0f0ba0de93503587f79d34118',{
   pack:'56bbf486dccc3a2b1399ccd521a17946050d90d0d6fa20cd2fefa9672063945c',
   simple:'2b479b55c0888e5c42ae0f1aa9d9b113eb29aa83601fd05168694ae26224cd79',detailed:'97263edaaf55cf6fb0b5138b0d85249e20cfb6ff079c83a2c8d0b3a9680f7f97'
  }],
  // Preserve QA44's original Q2 mode restrictions on recorded artifact identities.
  ['7921420bebfaec63ec717048b77e653a9489fe82a1836af868aaa83d7a1584fd',{
   pack:'dfa4779cf516d8dd0d62c1945c14f91d811d6fcefd72629fca35add547f69ab4',
   simple:'8501e46de5f533fa60d71e590da313289b63d90ee5032f6b6d4004c766a06660',detailed:'0bc97059232a97ef7bda85a570f70250305a8669b88208c9b63066a8a9c25489'
  }],
  // QA39 introduced native account panels and preserved the original management routes.
  ['73c526d7b6b8d404f77079e0e6aa5ff728c6016041ca042401753514a7d11038',{
   pack:'22de291f44720a0cb21beb9c74fc78b09562598918b1edffdd39f579eb3e4650',
   simple:'e82264284c3bea16bbb075b0571df29203146c5de0c9c856350b693a246b0b8d',detailed:'a12b3abf124f402e1c69fe50ecf9c0a013a2c1ffd67fe39675d194ab5e21c0ee'
  }],
  // The deployed PR38 pack and both catalog modes retain the exact notification release.
  ['ff6bcb2d2ec0ab5562746c3773e0ada211006c0e4ca294de44d56c6a82a2abc5',{
   pack:'417fefde31fc6b2b9cf1165ca2ca7b0d40ddf397366454e9028c27874672cf72',
   simple:'a3185ca625f799044b87a32019b3e51042db92cd6f892e69a101899407956d68',detailed:'f1b73a28ff7ccebc2a7a3232fd577cfc85ae493eed07b8f3c25786a07fa0d084'
  }],
  // PR35 on the canonical research host, including the corrected Q1 error paint.
  ['4d112a6f1ad41e031c50a90d5272197e08b12dad57dc803c22efe777aad12bc5',{
   pack:'0e4dbe3ef967e22b7555bd07c50441d3622bbc4547b4df4b4b7222bbc5902dd1',
   simple:'9e16aa66e0e0bfd198b4434707c4b9e3cccbaf64fc238e26b4a31e31509435b2',detailed:'3e172ca8232e7abb0e7c789fad481b413bda064eb4b9fda73321dd8b44ba6e73'
  }],
  // Keep the published PR84 application and both review projections addressable.
  ['b07d2f83e9d8701daf3457532eba9aba7a7ed607857540e658ee78cc9cd2f352',{
   pack:'705854528d8f1558e9602c8ac41f54cfc1914dd9ec10353359052856869740de',
   simple:'f28d6d2e2b61954ca3742443949f1eb26355908ca2236bde75ccde1c789f9412',detailed:'8bdf58823c9cd82c0b5bd095b2726a4d10d12c7a12406ec9f75e65551be7df10'
  }],
  // Keep the first PR85 preview verifiable after the account focus correction.
  ['c89166c16465d155487c403cda0c50ad3d7b8db786ae240771b94bcd87e3f04a',{
   pack:'ea6a512b9a9f1d917d3f33aadbf7fe5ccc11dafdc4cd14d0aaa12e41e34b12b7',
   simple:'6b6109bf42c224b4aff6bc45753b087bdc1376023b797560c4f62c477ecb7d5b',detailed:'aec3af65376ff3f73cc7fb41f5d09ad32ac68db61df05e05f2abd8a7455b72d9'
  }],
  // Keep the prior PR85 menu preview and both review projections.
  ['62f9ddbe847e042105ffd76f8c76664e8269b594cca98ebdfd0fa5bb2abf82ab',{
   pack:'567c70f18eb201e5c68bec218cabf1a0967064fa37eaf8561de8a368f9707eba',
   simple:'a890b3192ee45999937048012225bc40ed0a2d20c27e9c0340cf7b574c58f321',detailed:'290fe4dda97d1e9d1aaee3d9a5dbaaafcb272eb9a19ca37f4e404db67e10e0be'
  }],
  // Verify the preserved PR85 introduction and quote preview.
  ['5dae3d35367f761c9fda7530e52e87ca294365f5ce47427570247445ec4bde67',{
   pack:'58700865831bee92048cd49d91f2c9e784214cfa0187b968fc855a897f67ef98',
   simple:'010621ea2c67821c510458d1357d80de55df0feb2f671d35ca0438976789b751',detailed:'dfbfb71e4a41453d54cf4fdcf9eba924753e009c8d3a743ec5cbecacbf94c7d2'
  }],
  // Keep the reviewed quote positioning candidate and both catalogs immutable.
  ['b90db7e15808f8c921e1879ab51c886d28d440db323919e4a88430119e37f089',{
   pack:'6f21308497aaac74a43c0367187da296822fda19211ad4e81497f7ff1b50775a',
   simple:'1516889d5684607adb0f22fadb2b2b6dd8c4820dc851ac781a987305eae6b43a',detailed:'46b74ac80f347595a8bc08367f9a7ded72e0a3d05375e0675e47f790c724be02'
  }],
  // PR85: keep the deployed release and its two immutable catalog identities.
  ['84de80abf4d2c74d9f62c8fe1c796955a601ace233ada5158af586e334fd38db',{
   pack:'26d97e7687df6dc97eac3fcae5a634569b815185070a219d912bb584e2d1ef4d',
   simple:'ece9c0ef4842ea713ee0cba548aefa1c0132b9b3a55e54396db755336b7ae781',detailed:'06caf5127e8174fa4f547bbf4163621cf5bd9e3e59432931251adaa51ca43107'
  }],
  // The two retained PR86 review builds use the PR85 inventory, not PR30's.
  ['6e0eba9b1c84bf6db9feb7fca2960a0f9b6002a2de8c27e3178ab289a2fd4c87',{
   pack:'023f34e60c35a2af0e92067b857afc733a2f0511b4d102cbc6756ac24fe5fcbf',
   simple:'286107a2d9af1c8c1304fde987dd68045591920b593f14515a9feae94e754ae2',detailed:'7ce25e07c634b773b09e8c1a8c7af7f570a89b96bf2f9a1cbf8f09a2c54a8026'
  }],
  ['3d0fc68e446acca001a336d39c2ce975a7ec63c70aecf410b7154343ce4ec6c7',{
   pack:'b7dc4700f8138bd51eb2bd064fdeb3363c8146d8bac04d54d0095078b8deabac',
   simple:'4d672249c4d988781a91cf232605e9d816d338b0da513882e5ef4fc0e5fe64d0',detailed:'f7208430e565dea185bf8436a045abaf90a8f436f1fba398a46b47aa5d4c1875'
  }],
  ['92e2d04f745a96f1648c6740c2dc89c475b4400c8c01b868aa3a201c12b56773',{
   pack:'4d806d392dcf65cdd4ea67fd2be0b4cbbcf268702e42a6e5f69f7273b4ad267d',
   simple:'10d122fbad7a2ab92dfc1d7ad1505e943f6e02bcdab8f92bef3929f6ae630446',detailed:'0b6907d802611e27024cc708949925d522af904a97904234bbe2e663e408b5aa'
  }]
 ]);
 for(const [build,identity]of pinnedResearch){
  assert.ok(deliveryBuilds.includes(build),'retain published research build '+build);
  assert.equal(researchReleases[build].packSha256,identity.pack);
 }
 const catalogBuildModes=new Set();
 for(const entry of catalogEntries){
  assert.ok(entry.isFile());
  const bytes=readFileSync(join(catalogRoot,entry.name));assert.equal(entry.name,sha(bytes)+'.json');
  const catalog=JSON.parse(bytes),mode=catalog.mode??'simple',reference=pr30Catalogs[mode];
  assert.ok(reference);const first=catalog.items.find(item=>item.application);assert.ok(first);
  const width=Object.keys(first.hashes)[0],builds=deliveryBuilds.filter(build=>reviewHash(build,first.id,width,mode)===first.hashes[width]);
  assert.equal(builds.length,1,'a retained catalog must identify one indexed delivery build');
  const build=builds[0],key=build+'/'+mode;assert.ok(!catalogBuildModes.has(key));catalogBuildModes.add(key);
  const published=pinnedResearch.get(build);
  if(published)assert.equal(entry.name,published[mode]+'.json');
  if(build===deliveryBuild){
   assert.equal(entry.name,qaCatalogIdentity.modes[mode].sha256+'.json');assert.deepEqual(catalog,currentCatalogs[mode]);
   continue;
  }
  if(published)continue;
  const priorSourceEpoch=build!==deliveryBuild&&priorSourceBuilds.has(build);
  // Retain the separately sealed main3391 module-cleanup epoch. Its static
  // component contents are unchanged, but the QA wrapper has its own runtime.
  const moduleCleanupPacks={
   '36a69ac57845f926e0bb9665300eef7f247e6b410b7ffa97caa70a431dff51e9':'415eace592e8f8f7d5a067a1044349a340ac1d0be8b4201e25501b5c8bef929a',
   '42f484c16e8a3a1882ed93e5f137f0c688bbe80b92bc7ff5bf2e123a0f51571e':'f2190e0ff02e7f79645b2481ea0a4d784ed0b44f0e230407bd3b76435768bda2'
  };
  const moduleCleanupEpoch=Object.hasOwn(moduleCleanupPacks,build);
  // Signature pad rendering changes the shared bootstrap and therefore the
  // pricing wrapper content identity. Retain the exact prior source epoch,
  // including the later PR29 releases with their separately sealed QA runtime.
  const priorSharedUiEpoch=build!==deliveryBuild&&sealedBootstrapByBuild.get(build)==='807ee8843806f8ed7e4a49b4b6d7487ce1784e8cd844d1cf82af6cfae5036887';
  // PR30's first remote publication is already a historical review target.
  // Pin its entire original pack/catalogs as well as its bootstrap and runtime.
  const firstFeedbackEpoch=build==='16a89f9096714904f34fac6828c8c9af3e5f73ec689d2091bc48fa0e246a7301';
  if(firstFeedbackEpoch){
   assert.equal(researchReleases[build].packSha256,'5eee66bd973abc00f996dc2752e4ba487d7ce1bb3dbb103bf0909b986a9004f3');
   assert.equal(sealedBootstrapByBuild.get(build),'4b54aa33151fa37f485c682988ea1537ca2046d5bb72469cf01a6906597e9e9f');
   assert.equal(entry.name,({simple:'380b62d82cfd47daccfca7388696492c246ac4b6db505af5245f595afbd45087',detailed:'2dc72dfc9c7efa0d9aa1f40c8fd6395bcff4765bd219123df6d073ef6b75f7d2'})[mode]+'.json');
  }
  const oldSources=sealedSourcesByBuild.get(build);
  // The second remote PR30 publication predates the shared signature binding
  // correction. Its pricing content and QA wrapper retain that exact bootstrap;
  // the already refreshed R4/shared presentation bytes remain unchanged.
  const secondFeedbackEpoch=build==='ccb6fecfc3c93008fe324353644ea18140220f28a7d2d2c68e49b0403d6b4762';
  const feedbackSignatureEpoch=firstFeedbackEpoch||secondFeedbackEpoch;
  if(secondFeedbackEpoch){
   assert.equal(researchReleases[build].packSha256,'2c70a06a14d5dbb0f13f8b6d39ee55172422ccfa05a40e4e70aaec1a131eecfa');
   assert.equal(sealedBootstrapByBuild.get(build),'4b54aa33151fa37f485c682988ea1537ca2046d5bb72469cf01a6906597e9e9f');
   assert.equal(oldSources['src/server/product-ui/assets.gen.mjs'],'5823ef36ce55fb3a855695f59c0be387ba58f392300b268a06c992a652e6d39d');
   assert.equal(oldSources['src/server/product-ui/catalog.gen.mjs'],'deb0aeee20b27290e55e913edf5b46e8fe475315d73e2bceeed38e1ee31427b9');
   assert.equal(oldSources['src/server/product-ui/runtime.gen.mjs'],'ce5ca420372a644afdd8853760c74ad7f094e05bbbe58da199e74845687c0f5f');
   assert.equal(entry.name,({simple:'de2e9aa7cb70d134e02376ecc6fce996090b9170fd447a04eb2c7341e42cde7d',detailed:'5a496ebe0ab2a442708bae91fd6d69c5d307fa392538b3862f50b23bb72ed443'})[mode]+'.json');
  }
  const priorPresentationEpoch=build!==deliveryBuild&&oldSources['src/server/product-ui/assets.gen.mjs']==='9b9a61cf610e86e2bdc76e7de89a08124d94fffad2bacd510fdee97f281df5b9';
  if(priorPresentationEpoch){
   assert.ok(priorSourceEpoch||priorSharedUiEpoch||firstFeedbackEpoch,'only the identified published epochs may retain old presentation content');
   assert.equal(oldSources['src/server/product-ui/catalog.gen.mjs'],'29aec470ceb0d661b7c3ceb85c4a205a870e0a888225dca176f8971da6fb7ab9');
   assert.ok(['2b4735f54de92f2bdd9a9da490a56f9f1df9203f087680e5c4ff162d51e0d796','ab2984c906d42c12b4fc2e9a9f03afc3d716239703df8ddc798d77244e723105'].includes(oldSources['src/server/product-ui/runtime.gen.mjs']));
   const contents=catalog.items.filter(priorPresentationItem).map(item=>[item.id,item.contentHashes]).sort(([a],[b])=>a<b?-1:a>b?1:0);
   assert.equal(contents.length,mode==='simple'?60:30);
   assert.equal(sha(JSON.stringify(contents)),mode==='simple'?'f6abf27eddd20da927f5ba7cf42968c1ad5f95152b760ae676622b1fd14d93ee':'ba0c9ba45a87251a2d434541680f91e31710239ee6d602bc99ee71d74c38f987','retained presentation content must match its exact original source epoch');
  }
  if(moduleCleanupEpoch){
   assert.equal(sealedBootstrapByBuild.get(build),'807ee8843806f8ed7e4a49b4b6d7487ce1784e8cd844d1cf82af6cfae5036887');
   assert.equal(researchReleases[build].packSha256,moduleCleanupPacks[build]);
  }
  if(priorSourceEpoch){
   assert.equal(sealedBootstrapByBuild.get(build),'d757da165e7a2a60e21720c1bd4dd8c262e587cdbfc990e2c5a23ba482a00b8b');
  }
  if(priorSourceEpoch||priorSharedUiEpoch||feedbackSignatureEpoch){
   const prices=catalog.items.filter(item=>item.screen==='price-workspace').map(item=>[item.id,item.contentHashes]).sort(([a],[b])=>a<b?-1:a>b?1:0);
   assert.equal(prices.length,9);
   const priceDigest=feedbackSignatureEpoch?'a0512e8e624d66fbfce975c063c0ab1832183c7401ee8189bbaab26c6fc44e1c':priorSourceEpoch?'1a1b61b037780a7ce4e877c1e6c7d700efa97e59aaf84411ee2f2665fe592e1b':'994de4c7ac1cdf88f30f2e71a1c2eea6303ab96b708c72f7b7dd975b41b61328';
   assert.equal(sha(JSON.stringify(prices)),priceDigest,'historical pricing content hashes must remain exact for their sealed bootstrap epoch');
  }
  // A historical catalogue retains its own approved inventory. Nov 25 removes
  // eight current targets and adds a review hold without rewriting old files.
  const retired=item=>item.screen==='quote-review'||item.screen==='quote-result'&&['new-only-detail','no-current'].includes(item.state);
  assert.equal(catalog.items.filter(item=>!retired(item)).length,reference.items.length);
  const byId=new Map(reference.items.map(item=>[item.id,item]));
  for(const item of catalog.items){
   const original=byId.get(item.id);
   if(!original){assert.ok(retired(item));assert.notEqual(build,deliveryBuild);}
   if(!item.application){
    if(priorSourceEpoch||priorSharedUiEpoch||feedbackSignatureEpoch){
     assert.ok(original);if(!(priorPresentationEpoch&&priorPresentationItem(item)))assert.deepEqual(item.contentHashes,original.contentHashes);
     const runtime=feedbackSignatureEpoch?'e3e5f90a750f78396ec3dae057f68c8e277ffe0f2aa48faccf1e0ea0bb091ed6':moduleCleanupEpoch?'e2571d4d977451fe43e6361148803a43fb15cf6c3fe0e3f6c8ebc38518dabfb5':priorSharedUiEpoch?'ebd5af4061daab00f35a5efa117dd1dfbabd5718748657f85b54b5fb080147e3':'47661fb4fd590cddba55025d8fb992748451f28683b262429e82a42137df0e40';
     const hashes=Object.fromEntries(Object.entries(item.contentHashes).map(([width,contentHash])=>[width,sha(JSON.stringify(['order-r1-review-runtime/v1',contentHash,runtime,qaFixtureForRow(item)]))]));
     assert.deepEqual(item.hashes,hashes,'historical QA wrapper hashes must retain their original runtime identity');
     item.hashes=original.hashes;
     if(priorPresentationEpoch&&priorPresentationItem(item))item.contentHashes=original.contentHashes;
    }
    continue;
   }
   assert.ok(sealedRowsByBuild.get(build).has(item.id));
   const hashes=Object.fromEntries(Object.keys(item.hashes).map(width=>[width,reviewHash(build,item.id,width,mode)]));
   assert.deepEqual(item.hashes,hashes);
   if(!original)continue;
   const native=JSON.stringify(original.contentHashes)===JSON.stringify(original.hashes);
   if(!((priorSourceEpoch||priorSharedUiEpoch||feedbackSignatureEpoch)&&item.screen==='price-workspace')&&!(priorPresentationEpoch&&priorPresentationItem(item)))assert.deepEqual(item.contentHashes,native?hashes:original.contentHashes);
   item.hashes=original.hashes;item.contentHashes=original.contentHashes;
   if(original.reviewHold)item.reviewHold=original.reviewHold;
   assert.deepEqual(item,original);
  }
  catalog.items=catalog.items.filter(item=>!retired(item));
  delete catalog.navigationDefaults.assignments['quote-review'];
  assert.deepEqual(catalog,reference);
 }
 assert.deepEqual([...catalogBuildModes].sort(),deliveryBuilds.flatMap(build=>Object.keys(currentCatalogs).map(mode=>build+'/'+mode)).sort());
 const recorded=[r1Recorded.shared,...r1Recorded.buckets].map(hash=>hash+'.json.gz');
 assert.equal(recorded.length,17);
 assert.deepEqual(readdirSync(join(releasesRoot,'r1-recorded')).sort(),recorded.sort());
 const reviewed=[...new Set([...reviewedDelivery.records,...reviewedDelivery.additionalRecords,...Object.values(reviewedDelivery.exactRecords),...reviewedDelivery.fragments,...retainedReviewedParts])].map(hash=>hash+'.json.gz');
 assert.deepEqual(readdirSync(join(releasesRoot,'reviewed-recorded')).sort(),reviewed.sort());
 for(const name of reviewed)assert.equal(sha(readFileSync(join(releasesRoot,'reviewed-recorded',name))),name.slice(0,-8),'reviewed parts remain content addressed');
 // The HTTP-denial and exact internal binding bytes are independently exercised
 // in research-browser-assets.test.mjs; no public index links to these packs.
 assert.deepEqual(readdirSync(join(publicRoot,'vendor')).sort(),['fonts','r3-pdf','research']);
 const fontRoot=join(publicRoot,'vendor','fonts');
 assert.deepEqual(readdirSync(fontRoot).sort(),['Pretendard-LICENSE.txt','README.md','pretendard-variable-9599f12fd42f.woff2']);
 assert.equal(sha(readFileSync(join(fontRoot,'pretendard-variable-9599f12fd42f.woff2'))),'9599f12fd42fc0bce1cd50b47a0c022e108d7aa64dd0d1bb0ed44f3282d900b4','the public font must remain the exact official Pretendard bytes');
 assert.deepEqual(readdirSync(join(publicRoot,'vendor','r3-pdf')).sort(),['LICENSE.txt','SOURCE.txt','pdf.min.mjs','pdf.worker.min.mjs']);
 const industry='nts-industry-2025-edfa839b2a2d90fc.json';
 assert.deepEqual(readdirSync(join(publicRoot,'vendor','research')),[industry]);
 const classification=readFileSync(join(publicRoot,'vendor','research',industry));
 assert.equal(createHash('sha256').update(classification).digest('hex'),'edfa839b2a2d90fc279aea102b447beccf1623dd04a440aaa3fa5381303fc1b4','the only added public file is the exact official classification reference');
 const reference=JSON.parse(classification);assert.equal(new URL(reference.source).hostname,'www.nts.go.kr');assert.equal(reference.format,'order-business-classification/v1');
 for(const term of ['PENDING-','/src/internal','docs.google.com','drive.google.com','F17','사업자등록증','sk_live_'])assert.ok(!entry.includes(term));
});
