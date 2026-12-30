// Seal the approved product build into server-private assets. Never copy dist
// into public: every resource is returned by the existing OWNER gate.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {gzipSync} from 'node:zlib';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';

const productRoot=process.argv[2]&&resolve(process.argv[2]);
if(!productRoot)throw Error('Usage: node scripts/seal-r3-product.mjs /path/to/verified/order');
const config=JSON.parse(await readFile(resolve(productRoot,'config/pages-build.json')));
const identity=JSON.parse(await readFile(resolve(productRoot,'dist/build-identity.json')));
const git=(...args)=>execFileSync('git',args,{cwd:productRoot,maxBuffer:8*1024*1024});
const commit=git('rev-parse','HEAD').toString().trim();
if(!/^[0-9a-f]{40}$/.test(commit)||identity.scope!=='INTEGRATED_PRODUCT'||identity.repository!=='ydh1121/order'||identity.commitSha!==commit)throw Error('Rebuild order at the selected Git commit');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
// Update only the product UI that the review shell can mount verbatim.
// The older, independently pinned quote engine stays replayable.
if(process.argv.includes('--customer-ui')){
 const {quoteSourceHashes}=await import('../src/server/r3-product-sources.mjs');
 const manifestPath=new URL('../src/server/order-engine/SOURCE.json',import.meta.url);
 const manifest=JSON.parse(await readFile(manifestPath,'utf8'));
 if(!process.argv.includes('--member-review'))throw Error('Seal the quote inputs and member review together');
 const customerUI={commit,files:[],inputs:[]},verified=new Map(),inputs={};
 const {quoteEntries,browserEntries:names}=await import('./r3/intro-art.mjs');
 const sourceConfig=JSON.parse(git('show',commit+':config/pages-build.json'));
 const unpinned=sourceConfig.frontendFiles.filter(item=>!item.output.startsWith('assets/')&&![...names,...quoteEntries].includes(item.output));
 if(unpinned.length)throw Error('Unpinned customer file: '+unpinned[0].source);
 for(const name of [...names,...quoteEntries]){
  const source='web/'+name,original=git('show',commit+':'+source),sha256=hash(original);
  const entry=sourceConfig.frontendFiles.find(item=>item.output===name&&item.source===source);
  const built=identity.files.find(item=>item.path===name);
  if(entry?.sha256!==sha256||built?.sha256!==sha256||hash(await readFile(resolve(productRoot,'dist',name)))!==sha256)
   throw Error('Unverified customer UI file: '+source);
  if(['address-contract.mjs','address-service.mjs'].includes(name)&&sha256!==quoteSourceHashes[source])
   throw Error('Review service contract changed: '+source);
  if(quoteEntries.includes(name)){
   // Retain source bytes for the same entry without adding them to Worker code.
   customerUI.inputs.push({source,sha256});inputs[source]=original.toString('utf8');
   continue;
  }
  // Preserve the historical engine's menu for its own replay only.
  const path='browser/'+(name==='brand-account-menu.mjs'?'customer-':'')+name;
  customerUI.files.push({path,source,sha256});verified.set(path,original);
 }
 // Transport paths differ, but neither reference assets nor the calculation
 // engine may drift from the bytes checked for the product being reviewed.
 customerUI.dependencies=[];
 for(const file of identity.files.filter(x=>x.path.startsWith('src/')||x.path.startsWith('assets/')&&x.path!=='assets/iana-reference.json')){
  const source=file.path.startsWith('src/')?file.path:'web/'+file.path;
  const bytes=git('show',commit+':'+source),sha256=hash(bytes);
  if(file.sha256!==sha256||hash(await readFile(resolve(productRoot,'dist',file.path)))!==sha256)throw Error('Customer dependency mismatch: '+source);
  if(source.startsWith('src/')&&sha256!==quoteSourceHashes[source])throw Error('Review engine contract changed: '+source);
  customerUI.dependencies.push({source,sha256});
 }
 {
  // Only the exact, reviewed product tree may provide a private offline build.
  const builder='scripts/build-qa-lab.mjs',file=resolve(productRoot,builder);
  if(hash(await readFile(file))!==hash(git('show',commit+':'+builder))||git('status','--porcelain','--','web','test/fixtures','src','scripts','config').length)
   throw Error('Member review requires an unmodified product source');
  const {buildQaLab}=await import(pathToFileURL(file));
  const now=Number(git('show','-s','--format=%ct',commit).toString().trim())*1000;
  const qaEntry='test/fixtures/buyer-review.mjs';
  const {html,identity:review}=await buildQaLab({root:productRoot,write:false,now,qaEntry});
  if(review.commitSha!==commit||review.sourceState!=='EXACT_GIT_COMMIT'||review.extraQaEntry!==qaEntry||
     review.storage!=='ISOLATED_MEMORY_ONLY'||!html.includes("connect-src 'none'"))throw Error('Unexpected review boundary');
  // Keep sample documents with the protected review, separate from the product UI.
  const policyPath='test/fixtures/service-policies.mjs',policy=git('show',commit+':'+policyPath);
  if(hash(policy)!==sourceConfig.developmentPolicySha256||
     !review.sourceFiles.some(row=>row.path===policyPath&&row.sha256===hash(policy)))
    throw Error('Review policy source mismatch');
  verified.set('../research-app/service-policies.mjs',policy);
  const web=review.sourceFiles.filter(row=>row.path.startsWith('web/'));
  for(const row of web)if(!identity.files.some(file=>file.path===row.path.slice(4)&&file.sha256===row.sha256))
    throw Error('Different product UI: '+row.path);
  // These customer controls belong to the authenticated UI. Verify the
  // buyer bundle's imports, then pin the same files for the research shell.
  for(const target of ['product-ui/pass-order.mjs','product-ui/egg-market-chart.mjs',
    'product-ui/egg-market-chart-style.mjs','r3-customer-controls.mjs','research-app/quick-tools.mjs',
    'research-app/drawer.mjs','research-app/consultation-calendar.mjs']){
   const source='src/browser/'+target.split('/').at(-1),bytes=git('show',commit+':'+source);
   if(!review.sourceFiles.some(row=>row.path===source&&row.sha256===hash(bytes))||
      identity.files.some(row=>row.path===source||row.sha256===hash(bytes)))
    throw Error('Unexpected buyer-only UI: '+source);
   if(target==='product-ui/pass-order.mjs'){
    const motion=await readFile(new URL('../src/server/r3-common-motion.mjs',import.meta.url),'utf8');
    const css=motion.slice(motion.indexOf('@supports(appearance:base-select)'),motion.indexOf('.r3-tag-removing{'));
    if(!css.startsWith('@supports(')||!bytes.includes(css))throw Error('Native select source changed');
   }
   if(target==='research-app/drawer.mjs'){
    const from="from '../../web/passes.mjs'",text=bytes.toString('utf8');
    if(text.split(from).length!==2)throw Error('Unexpected drawer dependency');
    verified.set('../'+target,Buffer.from(text.replace(from,"from '../order-engine/browser/passes.mjs'")));
   }else verified.set('../'+target,bytes);
  }
  const pack=gzipSync(JSON.stringify({type:'ORDER_MEMBER_REVIEW_V1',commit,html,inputs}),{level:9});
  const digest=hash(pack),name=new URL('../public/ia/research-releases/qa-shell/'+digest+'.json.gz',import.meta.url);
  const old=await readFile(name).catch(error=>{if(error.code!=='ENOENT')throw error;});
  if(old&&!old.equals(pack))throw Error('Invalid private pack');
  if(!old)await writeFile(name,pack,{flag:'wx'});
  await writeFile(new URL('../src/server/r3-ui/member-review.gen.mjs',import.meta.url),
    '// Generated with seal-r3-product.mjs --customer-ui --member-review.\nexport const memberReview='+JSON.stringify({commit,digest})+';\n');
  console.log('Private buyer review',commit,digest,web.length,pack.length);
 }
 for(const [path,bytes]of verified)await writeFile(new URL(path,manifestPath),bytes);
 manifest.customerUI=customerUI;
 await writeFile(manifestPath,JSON.stringify(manifest,null,2)+'\n');
 console.log(JSON.stringify(customerUI));
 process.exit(0);
}
const files={},sourceHashes={};
let html,quoteJellyRuntime;
function once(text,from,to){
 if(text.split(from).length!==2)throw Error('Private mount adapter no longer matches its pinned source: '+from);
 return text.replace(from,to);
}

for(const item of identity.files){
 const declared=config.frontendFiles.find(f=>f.output===item.path);
 const publicPath=declared?'web/'+declared.output:item.path;
 if(!/^(?:web\/[a-zA-Z0-9-]+\.(?:mjs|css)|src\/(?:engine|browser)\/[a-zA-Z0-9_./-]+\.mjs|web\/index\.html|assets\/iana-reference\.json)$/.test(publicPath))continue;
 const bytes=await readFile(resolve(productRoot,'dist',item.path));
 if(hash(bytes)!==item.sha256)throw Error('Changed dist file '+item.path);
 if(publicPath!=='assets/iana-reference.json'&&hash(git('show',commit+':'+(declared?.source||item.path)))!==item.sha256)throw Error('Uncommitted source '+item.path);
 sourceHashes[publicPath]=item.sha256;
 let text=bytes.toString('utf8');
 if(publicPath==='web/index.html'){html=text;continue;}
 if(publicPath==='web/code1-jelly.mjs'){
  const split=text.indexOf('\nexport const '),factory=text.slice(0,split);
  if(split<0||!factory.endsWith('globalThis);\n'))throw Error('Unexpected CODE1 module shape');
  quoteJellyRuntime='(()=>{'+factory+'window.Code1Jelly=Code1Jelly;})();\n';
 }
 if(publicPath==='web/main.mjs')text=once(text,"new URL(location.href).searchParams.get('mode')==='simple'","document.documentElement.dataset.r3QuoteMode==='simple'");
 // The private host's existing Access cookie is required even for its public boolean projection.
 if(publicPath==='web/order-menu.mjs')text=once(text,
  "fetch('/api/order/features',{credentials:'omit',redirect:'error'",
  "fetch('/api/order/features',{credentials:'same-origin',redirect:'error'");
 if(publicPath==='web/storage.mjs')text=once(text,'export function createBrowserStorage(options={}){',`export function createBrowserStorage(options={}){
 const partition=document.documentElement.dataset.r3QuotePartition;
 if(!/^[a-f0-9]{64}$/.test(partition))throw TypeError('Private quote scope unavailable');
 const mode=options.key==='order_simple_prework_0581'?'simple':'detailed';
 const privateKey='order_ia_r3_quote_v1_'+partition+'_'+mode;
 options={...options,key:privateKey,lockName:privateKey,migrateLegacy:false};`);
 if(publicPath==='web/app.mjs'){
  text=once(text,"if(toSimple)target.searchParams.set('mode','simple');else target.searchParams.delete('mode');","target.searchParams.set('view',toSimple?'simple-r3':'detailed-r3');target.searchParams.delete('mode');");
  text=once(text,"localStorage.getItem('order_quote_mode_notice_v1')","localStorage.getItem('order_ia_r3_notice_'+document.documentElement.dataset.r3QuotePartition)");
  text=once(text,"localStorage.setItem('order_quote_mode_notice_v1','dismissed')","localStorage.setItem('order_ia_r3_notice_'+document.documentElement.dataset.r3QuotePartition,'dismissed')");
 }
 if(publicPath==='web/contact-ui.mjs')text=once(text,'createBrowserIanaProvider({origin:location.origin,allowLocalOrigin:true})',"createBrowserIanaProvider({origin:location.origin,allowLocalOrigin:true,fetcher:(_url,init)=>fetch('/ia/r3-product/assets/iana-reference.json',{...init,credentials:'same-origin'})})");
 files[publicPath]=gzipSync(text,{level:9}).toString('base64');
}
if(!html||!quoteJellyRuntime||!files['web/main.mjs']||!files['assets/iana-reference.json'])throw Error('Incomplete product build');
const sharedBrowserFiles=['quote-result-screen.mjs','magnetic-action.mjs','brand.mjs','brand-account-menu.mjs','code1-jelly.mjs'];
for(const name of sharedBrowserFiles){
 const original=await readFile(resolve(productRoot,'web',name));
 if(hash(original)!==sourceHashes['web/'+name])throw Error('Uncommitted shared browser dependency '+name);
}
// Serialize the canonical ESM closure once for the non-module signed quote
// consumer. The normal product keeps importing these exact modules directly.
const {build}=createRequire(new URL('../tests/build-tools/package.json',import.meta.url))('esbuild');
const bundle=await build({entryPoints:[resolve(productRoot,'web/brand.mjs')],bundle:true,write:false,format:'iife',globalName:'OrderProductBrand',platform:'browser',target:'es2022',minify:false,legalComments:'inline'});
const productBrandRuntime=bundle.outputFiles[0].text;
const output=fileURLToPath(new URL('../src/server/r3-product-sources.mjs',import.meta.url));
const value='// Generated only by scripts/seal-r3-product.mjs from verified production assets.\n'+
 'export const quoteCommit='+JSON.stringify(commit)+';\nexport const quoteTemplate='+JSON.stringify(html)+';\n'+
 'export const quoteJellyRuntime='+JSON.stringify(quoteJellyRuntime)+';\n'+
 'export const productBrandRuntime='+JSON.stringify(productBrandRuntime)+';\n'+
 'export const quoteSourceHashes='+JSON.stringify(sourceHashes)+';\nexport const quoteFiles='+JSON.stringify(files)+';\n';
// The Worker and offline QA generator execute the very same reviewed presentation module.
const copyDir=new URL('../src/server/order-engine/browser/',import.meta.url);
await mkdir(copyDir,{recursive:true});
for(const name of sharedBrowserFiles){
 if(!sourceHashes['web/'+name])throw Error('Missing verified product module '+name);
}
const manifestPath=new URL('../src/server/order-engine/SOURCE.json',import.meta.url);
const manifest=JSON.parse(await readFile(manifestPath,'utf8'));
for(const file of manifest.files.filter(file=>!file.path.startsWith('browser/'))){
  const source=git('show',commit+':src/engine/'+file.path);
  if(hash(source)!==hash(await readFile(new URL('../src/server/order-engine/'+file.path,import.meta.url))))throw Error('Private engine copy differs from product: '+file.path);
  file.sha256=hash(source);
}
manifest.commit=commit;
manifest.files=manifest.files.filter(file=>!file.path.startsWith('browser/'));
for(const name of sharedBrowserFiles)manifest.files.push({path:'browser/'+name,source:'web/'+name,sha256:sourceHashes['web/'+name]});
// Validate every original source before replacing any of the generated copies.
await writeFile(output,value);
for(const name of sharedBrowserFiles)await writeFile(new URL(name,copyDir),git('show',commit+':web/'+name));
await writeFile(manifestPath,JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({commit,files:Object.keys(files).length,bytes:Buffer.byteLength(value),sha256:hash(value)}));
