import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {posix} from 'node:path';
import {createHash,webcrypto} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {renderResearchApplication,researchScene,serveResearchAsset,researchAssetBase,researchArtifact,researchArtifactHash,listResearchRows,isResearchRow} from '../src/server/research-app/page.mjs';
import {regularIanaReference} from '../src/server/research-app/regular-iana-reference.mjs';
import {catalog} from '../src/server/product-ui/catalog.gen.mjs';
import {mvpScreens} from '../src/server/r3-qa-navigation.mjs';
import {initialResearchRoute,researchRoute} from '../src/server/research-app/routes.mjs';
import {browserFunction} from '../src/server/browser-source.mjs';
import {installResearchInspector} from '../src/server/research-app/review-inspector.mjs';
import {installPinProjection} from '../src/server/r3-ui/pin-projection.mjs';
import {getResearchInspectorPanelsModule} from '../src/server/research-app/inspector-panels-source.mjs';
import {getProductAuthSheetBootstrap} from '../src/server/product-auth-sheet.mjs';
import {researchAuthSheetSource} from '../src/server/research-app/auth-sheet-source.mjs';
const require=createRequire(new URL('./build-tools/package.json',import.meta.url));
const {build}=require('esbuild'),{JSDOM,VirtualConsole}=require('jsdom');
const paths=['runtime/onboarding.mjs','runtime/sharedQuoteResult.mjs','bridge/contact-ui.mjs','bridge/business-directory.mjs','web/region-reference.mjs','web/address-contract.mjs','web/address-service.mjs','web/address-ui.mjs','src/engine/validation/email.mjs','src/engine/validation/phone.mjs','research/price-integrations.mjs'];
const contents=`export {mountResearchApplication} from '${researchAssetBase}research/application.mjs';\n`+paths.map((path,i)=>`import * as service${i} from '${researchAssetBase+path}';`).join('\n')+'\nexport const serviceModules={'+paths.map((path,i)=>JSON.stringify(path)+':service'+i).join(',')+'};';
const compiled=await build({stdin:{contents,resolveDir:process.cwd()},bundle:true,write:false,platform:'browser',format:'iife',globalName:'ResearchTest',target:'es2022',logLevel:'silent',plugins:[{
 name:'served-research-application',setup(builder){
  builder.onResolve({filter:/^\/ia\/research-assets\//},args=>({path:args.path.startsWith(researchAssetBase)?args.path.slice(researchAssetBase.length):args.path.slice('/ia/research-assets/'.length),namespace:'research'}));
  builder.onResolve({filter:/^\./,namespace:'research'},args=>({path:posix.normalize(posix.join(posix.dirname(args.importer),args.path)),namespace:'research'}));
  builder.onLoad({filter:/.*/,namespace:'research'},async args=>{const r=await serveResearchAsset(researchAssetBase+args.path);assert.equal(r.status,200,args.path);return {contents:await r.text(),loader:'js'};});
 }
}]});
const settle=async()=>{for(let i=0;i<10;i++)await new Promise(resolve=>setImmediate(resolve));};
const waitFor=async predicate=>{const end=Date.now()+3000;while(!predicate()){if(Date.now()>end)assert.fail('Application state did not settle');await new Promise(resolve=>setTimeout(resolve,15));}};
async function setup(initial={screen:'onboarding',state:'guest-2'},prepareEnvironment=()=>{}){
 const html=await renderResearchApplication('a'.repeat(36),new URLSearchParams(initial)),failures=[];
 const vc=new VirtualConsole();vc.on('jsdomError',error=>{if(!/Could not parse CSS|Not implemented: navigation/.test(error.message))failures.push(error.message);});
 const dom=new JSDOM(html.replace(/<style>[\s\S]*?<\/style>/g,''),{url:'https://research.example/ia?view=research-r3',pretendToBeVisual:true,runScripts:'outside-only',virtualConsole:vc});
 const win=dom.window,doc=win.document;
 // jsdom does not request the editor's external stylesheets.
 const append=doc.head.append.bind(doc.head);
 doc.head.append=(...nodes)=>{append(...nodes);for(const node of nodes)if(node.dataset?.researchQuoteStyle)node.dispatchEvent(new win.Event('load'));};
 Object.defineProperty(win,'crypto',{value:webcrypto});win.TextEncoder=TextEncoder;win.TextDecoder=TextDecoder;win.Request=Request;win.Response=Response;win.Headers=Headers;
 win.structuredClone=value=>win.JSON.parse(win.JSON.stringify(value));win.CSS={escape:value=>String(value).replace(/["\\]/g,'\\$&')};
 win.matchMedia=()=>Object.assign(new win.EventTarget(),{matches:true,media:'(prefers-reduced-motion: reduce)'});
 win.ResizeObserver=class{observe(){}unobserve(){}disconnect(){}};win.IntersectionObserver=class{observe(){}unobserve(){}disconnect(){}};
 win.scrollTo=()=>{};win.HTMLElement.prototype.scrollIntoView=()=>{};win.HTMLElement.prototype.scrollTo=()=>{};win.Element.prototype.getAnimations=()=>[];
 win.Element.prototype.animate=()=>({finished:Promise.resolve(),cancel(){},pause(){},play(){},finish(){},currentTime:0,startTime:0});
 win.HTMLCanvasElement.prototype.getContext=()=>({font:'16px sans-serif',measureText:value=>({width:String(value).length*8,actualBoundingBoxLeft:0,actualBoundingBoxRight:String(value).length*8})});
 win.HTMLDialogElement.prototype.showModal=function(){this.open=true;};win.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new win.Event('close'));};
 win.navigator.locks={request:async(name,_opts,callback)=>callback({name,mode:'exclusive'})};
 win.fetch=async input=>{const path=new URL(String(input),win.location.href).pathname;return path.startsWith('/ia/research-assets/')?serveResearchAsset(path.startsWith(researchAssetBase)?path:path.replace('/ia/research-assets/',researchAssetBase)):new Response('{}',{status:503});};
 for(const script of doc.querySelectorAll('script[nonce]:not([type])'))win.eval(script.src?await (await serveResearchAsset(new URL(script.src).pathname)).text():script.textContent);
 win.eval(compiled.outputFiles[0].text);
 const config=JSON.parse(doc.getElementById('order-app-config').textContent),environment=win.ORDER_CREATE_RESEARCH_ENV(config);
 environment.regular={loadModule:path=>Promise.resolve(win.ResearchTest.serviceModules[path]),crypto:webcrypto};
 environment.loadBusinessModule=path=>Promise.resolve(win.ResearchTest.serviceModules[path]);
 environment.priceWorkspace={loadModule:path=>Promise.resolve(win.ResearchTest.serviceModules[path.startsWith(researchAssetBase)?path.slice(researchAssetBase.length):path])};
 environment.loadScene=async route=>{const source=await researchScene(route.screen,route.state,route.variant);assert.ok(source,route.screen);const previous=win.ORDER_DESIGN_MODULES;win.ORDER_DESIGN_MODULES=[];try{
   const module=win.ResearchTest.serviceModules['runtime/'+source.family+'.mjs'];
   if(!module)win.eval(source.mount);
   return {modules:module?.modules||win.ORDER_DESIGN_MODULES.slice(),scene:{screen:source.row.screen,state:source.row.state,html:source.html,styles:[]}};}finally{win.ORDER_DESIGN_MODULES=previous;}};
 prepareEnvironment(environment,win);
 const app=await win.ResearchTest.mountResearchApplication(config,environment);await settle();
 return {win,doc,app,environment,failures,async close(){app.dispose();await settle();dom.window.close();}};
}

test('changing a catalog row refreshes detail and edit together without stacking the same address',async()=>{
  const f=await setup({screen:'admin-catalog',state:'list'});
  try{
    const page=f.doc.getElementById('order-app-page');
    const open=n=>page.querySelector('tbody tr:nth-child('+n+') [data-action=detail]').click();
    const facts=()=>page.querySelector('.ops-facts')?.textContent||'';
    open(1);
    await waitFor(()=>facts().includes('특란')&&facts().includes('마포구'));
    const length=f.win.history.length;
    open(3);
    await waitFor(()=>facts().includes('왕란')&&facts().includes('고운선별장'));
    assert.doesNotMatch(facts(),/마포구|송파구|해온농장/);
    assert.equal(f.win.history.length,length);
    page.querySelector('[data-action=edit]').click();
    await waitFor(()=>page.querySelector('input[name=name]')?.value.includes('왕란'));
    assert.equal(page.querySelector('[name=entityStatus]').value,'판매 중지');
    open(2);
    await waitFor(()=>facts().includes('대란')&&facts().includes('해온농장'));
    assert.doesNotMatch(facts(),/마포구|송파구|고운선별장/);
    open(1);
    await waitFor(()=>facts().includes('특란')&&facts().includes('마포구'));
    assert.equal(page.querySelectorAll('.aw-bar').length,1);
    assert.doesNotMatch(JSON.stringify(f.win.history.state),/특란|왕란|해온농장|고운선별장/);
    f.win.history.back();
    await waitFor(()=>page.querySelector('input[name=name]')?.value.includes('왕란'));
    assert.equal(page.querySelector('[name=entityStatus]').value,'판매 중지');
    f.win.history.back();
    await waitFor(()=>facts().includes('왕란')&&facts().includes('고운선별장'));
    assert.doesNotMatch(facts(),/마포구|송파구/);
    f.win.history.forward();
    await waitFor(()=>page.querySelector('input[name=name]')?.value.includes('왕란'));
    f.win.history.forward();
    await waitFor(()=>facts().includes('특란')&&facts().includes('마포구'));
    assert.deepEqual(f.failures,[]);
  }finally{await f.close();}
});

test('initial HTML and pending navigation never paint the guest action alone',async()=>{
  for(const state of ['guest-1','member-1']){
    const initial={screen:'onboarding',state};
    const pending=doc=>{
      const action=doc.querySelector('#order-app-header [data-app-auth]');
      assert.equal(action.hidden,true);
      assert.equal(action.textContent,'');
      assert.ok(action.closest('[data-app-pending]'));
    };
    let inspected=false;
    const f=await setup(initial,(env,win)=>{
      pending(win.document);
      const load=env.loadScene;
      env.loadScene=async next=>{
        const scene=await load(next);
        if(!inspected){pending(win.document);inspected=true;}
        return scene;
      };
    });
    try{
      assert.equal(inspected,true);
      assert.ok(f.doc.querySelector('#order-app-page .ob'));
      assert.equal(f.doc.querySelector('[data-app-pending]'),null);
      const action=f.doc.querySelector('#order-app-header [data-app-auth]');
      assert.equal(action.hidden,state==='member-1');
      if(!action.hidden)assert.equal(action.textContent,'회원가입');
    }finally{await f.close();}
  }
});

async function attachTestReview(f,{version='current',standalone=false}={}){
 const w=f.win,messages=[],parent={postMessage(message,targetOrigin){messages.push({message,targetOrigin});}};
 if(!standalone)Object.defineProperty(w,'parent',{value:parent,configurable:true});
 w.eval('var installPinProjection='+browserFunction(installPinProjection)+';');
 w.eval('var installResearchInspector='+browserFunction(installResearchInspector)+';');
 w.eval(getResearchInspectorPanelsModule().replace('export const installResearchReviewPanels =','var installResearchReviewPanels ='));
 const bridgeSource=readFileSync(new URL('../src/server/research-app/review-bridge.mjs',import.meta.url),'utf8').replace(/^import .*;\n/gm,'').replace('export async function attachResearchReview','async function attachResearchReview');
 w.eval(bridgeSource+'\nwindow.attachResearchReview=attachResearchReview;');
 const route=f.app.snapshot().route,session={channel:'11111111-1111-4111-8111-111111111111',artifact:'a'.repeat(64),screen:route.screen,state:route.state,variant:route.variant,viewport:390,version,...route.mode==='detailed'?{mode:'detailed'}:{}};
 const bridge=await w.attachResearchReview(f.app,{inspection:session});
 await waitFor(()=>messages.some(entry=>entry.message.type==='ready'));
 const inspector=()=>f.doc.getElementById('order-single').__orderResearchInspector;
 const send=(type,payload,overrides={})=>{const current=inspector().inspect().session;w.dispatchEvent(new w.MessageEvent('message',{origin:overrides.origin??w.location.origin,source:overrides.source??parent,data:{scope:'ORDER_R3_HOST',channel:current.channel,artifact:current.artifact,type,payload,...overrides.data}}));};
 return {bridge,inspector,send,messages,parent,session};
}

test('review motion commands reach the actual admin loading owner and its normal/error navigation',async()=>{
 for(const [mode,state,selector] of [['complete','normal','.qa-widget-grid'],['offline','error','[data-qa-action="retry-overview"]']]){
  const f=await setup({screen:'admin-overview',state:'loading'});let review;
  try{
   const owner=f.doc.getElementById('order-app-page'),header=f.doc.getElementById('order-app-header');
   await waitFor(()=>owner.querySelector('[data-async-region="pending"]'));
   review=await attachTestReview(f);const received=[];owner.addEventListener('r3-motion-scenario',event=>received.push(event.detail.mode));
   for(const overrides of [{origin:'null'},{origin:'https://foreign.invalid'},{source:{}},{data:{scope:'foreign'}},{data:{channel:'foreign'}},{data:{artifact:'b'.repeat(64)}}])review.send('motionScenario',{mode},overrides);
   review.send('motionScenario',{mode:'unknown'});await settle();
   assert.deepEqual(received,[]);assert.equal(f.app.snapshot().route.state,'loading');
   review.send('motionScenario',{mode});await waitFor(()=>f.app.snapshot().route.state===state&&owner.querySelector(selector)&&new URL(f.win.location.href).searchParams.get('state')===state);
   assert.deepEqual(received,[mode]);assert.equal(new URL(f.win.location.href).searchParams.get('state'),state);
   assert.equal(f.doc.getElementById('order-app-page'),owner);assert.equal(f.doc.getElementById('order-app-header'),header);assert.deepEqual(f.failures,[]);
  }finally{review?.bridge.dispose();await f.close();}
 }
});

test('review wait responses use the active scene request and result replay uses the retained result owner',async()=>{
 const f=await setup({screen:'quote-wait',state:'entry'});let review;
 try{
  const owner=f.doc.getElementById('order-app-page'),root=f.doc.getElementById('order-single');await waitFor(()=>owner.dataset.waitRequest);
  const waitScene=owner.querySelector('[data-wait-scene]');assert.ok(waitScene);
  review=await attachTestReview(f);const responses=[];owner.addEventListener('order:quote-response',event=>responses.push({...event.detail}));
  const first=owner.dataset.waitRequest;review.send('motionScenario',{mode:'offline'});await waitFor(()=>owner.querySelector('[data-wait-scene]').dataset.phase==='offline');
  assert.equal(responses.at(-1).requestId,first);assert.equal(root.dataset.waitRequest,undefined);
  review.send('motionScenario',{mode:'replay'});await waitFor(()=>owner.dataset.waitRequest!==first&&owner.querySelector('[data-wait-scene]').dataset.phase==='entry');
  const second=owner.dataset.waitRequest;review.send('motionScenario',{mode:'complete',requestId:first});
  // The route changes before its async scene load finishes. Observe the actual
  // result controller mount before checking the old wait controller's teardown.
  await waitFor(()=>f.app.snapshot().route.screen==='quote-result'&&f.app.snapshot().pageRoute.screen==='quote-result'&&owner.querySelector('[data-review-result] .oq-plot'));
  assert.equal(responses.at(-1).requestId,second,'the optional bridge never forwards a caller-supplied stale request id');
  assert.equal(responses.at(-1).status,'success');assert.equal(waitScene.isConnected,false);assert.equal(owner.dataset.waitRequest,undefined);assert.equal(f.doc.getElementById('order-app-page'),owner);assert.deepEqual(f.failures,[]);
 }finally{review?.bridge.dispose();await f.close();}
 const result=await setup({screen:'quote-result',state:'equal'});let replay;
 try{
  const owner=result.doc.getElementById('order-app-page'),plot=owner.querySelector('.oq-plot');assert.ok(plot);
  replay=await attachTestReview(result);const events=[];owner.addEventListener('r3-result-state',event=>events.push({...event.detail}));
  replay.send('motionScenario',{mode:'replay'});await settle();
  assert.deepEqual(events,[{state:'equal',replay:true}]);assert.equal(owner.querySelector('.oq-plot'),plot);assert.equal(result.app.snapshot().route.state,'equal');assert.deepEqual(result.failures,[]);
 }finally{replay?.bridge.dispose();await result.close();}
});

test('review motion rejects hidden, recorded, standalone and pending-selection owners',async()=>{
 const f=await setup({screen:'admin-overview',state:'loading'});let review,release;
 try{
  review=await attachTestReview(f);const owner=f.doc.getElementById('order-app-page'),received=[];owner.addEventListener('r3-motion-scenario',event=>received.push(event.detail.mode));
  for(const [set,reset] of [[()=>owner.hidden=true,()=>owner.hidden=false],[()=>owner.inert=true,()=>owner.inert=false],[()=>owner.style.visibility='hidden',()=>owner.style.visibility=''],[()=>owner.setAttribute('aria-hidden','true'),()=>owner.removeAttribute('aria-hidden')]]){
   set();review.send('motionScenario',{mode:'complete'});await settle();reset();
  }
  assert.deepEqual(received,[]);assert.equal(f.app.snapshot().route.state,'loading');
  const inspect=f.app.inspectRoute.bind(f.app);let started=false;const hold=new Promise(resolve=>{release=resolve;});f.app.inspectRoute=async next=>{started=true;await hold;return inspect(next);};
  review.send('researchSelect',{channel:'22222222-2222-4222-8222-222222222222',artifact:'b'.repeat(64),screen:'admin-overview',state:'normal',variant:'email',viewport:390,version:'current',route:{screen:'admin-overview',state:'normal',variant:'email',mode:'simple',kind:'page'}});
  await waitFor(()=>started);review.send('motionScenario',{mode:'complete'});await settle();assert.deepEqual(received,[]);assert.equal(f.app.snapshot().route.state,'loading');
  release();await waitFor(()=>review.inspector().inspect().session.artifact==='b'.repeat(64));
  review.send('motionScenario',{mode:'complete'},{data:{channel:review.session.channel,artifact:review.session.artifact}});await settle();assert.deepEqual(received,[]);
  await f.app.navigate({screen:'admin-overview',state:'loading'});assert.equal(review.inspector().inspect().active,false);
  review.send('motionScenario',{mode:'complete'});await settle();assert.equal(f.app.snapshot().route.state,'loading');assert.deepEqual(received,[],'an app route awaiting host acknowledgement cannot accept a QA motion command');
 }finally{release?.();review?.bridge.dispose();await f.close();}
 const recorded=await setup({screen:'admin-overview',state:'loading'});let past;
 try{past=await attachTestReview(recorded,{version:'recorded'});past.send('motionScenario',{mode:'complete'});await settle();assert.equal(recorded.app.snapshot().route.state,'loading');}finally{past?.bridge.dispose();await recorded.close();}
 const standalone=await setup({screen:'admin-overview',state:'loading'});
 try{await assert.rejects(()=>attachTestReview(standalone,{standalone:true}),/INSPECTION_UNAVAILABLE/);assert.equal(standalone.app.snapshot().route.state,'loading');}finally{await standalone.close();}
});

test('standalone research application retains the common header, parent and session through intro/auth/quote routes',async()=>{
 const f=await setup();try{
  const header=f.doc.getElementById('order-app-header'),brand=header.querySelector('svg'),instance=f.app.instance;
  assert.equal(header.querySelectorAll('[data-order-brand-source="canonical"]').length,1);
  assert.ok(f.doc.querySelector('#order-app-page .ob'));
  await f.app.navigate({screen:'onboarding',state:'guest-3'});assert.equal(f.doc.getElementById('order-app-header'),header);assert.equal(header.querySelector('svg'),brand);
  const parent=f.doc.getElementById('order-app-page');await f.app.navigate({screen:'signup',state:'empty'});await settle();
  assert.ok(f.doc.querySelector('.product-auth-sheet .auth-sheet'));assert.equal(f.doc.getElementById('order-app-page'),parent);assert.ok(parent.querySelector('.ob'));
  await f.app.navigate({screen:'q1',mode:'simple'});await settle();
  assert.ok(f.doc.querySelector('#order-app-quote #app'));assert.equal(f.doc.querySelectorAll('iframe').length,0);assert.equal(f.app.instance,instance);assert.equal(header.querySelector('svg'),brand);
  assert.equal(f.win.location.search.includes('view=research-r3'),true);assert.equal(f.doc.querySelectorAll('#order-single').length,1);assert.equal(f.doc.querySelectorAll('.order-product-brand').length,1);
  assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('a fresh customer enters quote mode without coercing QA or explicit introduction routes',()=>{
 const buyer={persona:'buyer',actor:{authenticated:true}};
 assert.equal(initialResearchRoute({},buyer).state,'member-4');
 assert.equal(initialResearchRoute({screen:'onboarding',state:'member-2'},buyer).state,'member-2');
 assert.equal(initialResearchRoute({screen:'onboarding'},null).state,'guest-1');
 assert.equal(initialResearchRoute({screen:'onboarding'},{...buyer,persona:'guest',actor:{authenticated:false}}).state,'guest-1');
 for(const persona of ['operator','supplier'])assert.equal(initialResearchRoute({screen:'onboarding'},{...buyer,persona}).state,'guest-1');
 assert.equal(initialResearchRoute({screen:'login',state:'empty'},buyer).state,'empty');
});

test('signup dispatches only the provider and signup intent, independent of the email draft',async()=>{
 const f=await setup(),calls=[];
 try{
  f.environment.auth={async perform(action,details){
   calls.push([action,details.provider,details.purpose,Object.keys(details).sort()]);
   return {started:true};
  }};
  f.doc.querySelector('#order-app-header [data-app-auth]').click();
  await waitFor(()=>f.app.snapshot().route.screen==='signup');await settle();
  const sheet=f.doc.querySelector('.product-auth-sheet');
  const email=sheet.querySelector('[name=email]');email.value='incomplete';
  for(const provider of ['naver','kakao','google']){
   const button=sheet.querySelector('[data-action=social-'+provider+']');
   assert.match(button.getAttribute('aria-label'),/회원가입/);
   assert.match(button.querySelector('img').src,/^data:image\/svg\+xml;base64,/);
   button.click();await settle();
   assert.deepEqual(calls.at(-1),['signup-provider',provider,'signup',['provider','purpose','signal']]);
   assert.equal(f.app.snapshot().route.screen,'signup');assert.equal(email.value,'incomplete');
   assert.equal(sheet.querySelector('[name=required-consent]').checked,false);
  }
  assert.equal(calls.length,3);
 }finally{await f.close();}
});

test('actual introduction and auth controls retain email focus through regular mounting and Escape resumes the same app',async()=>{
 const f=await setup();try{
  const header=f.doc.getElementById('order-app-header'),brand=header.querySelector('svg'),instance=f.app.instance;
  const click=selector=>{
   const element=f.doc.querySelector(selector);assert.ok(element,selector);assert.equal(element.disabled,false);
   for(let node=element;node;node=node.parentElement){assert.notEqual(node.inert,true,selector+' has an inert ancestor');assert.equal(node.hasAttribute('inert'),false);assert.notEqual(node.hidden,true);}
   element.focus();element.click();return element;
  };
  click('#order-app-page [data-mf-intro="3"]');await waitFor(()=>f.app.snapshot().route.state==='guest-3');
  const parent=f.doc.querySelector('#order-app-page .ob'),opener=click('#order-app-header [data-app-auth]');
  await waitFor(()=>f.doc.querySelector('.product-auth-sheet [name="email"]'));await settle();
  const email=f.doc.querySelector('.product-auth-sheet [name="email"]');
  assert.ok(f.win.OrderEmailUI.instance(email),'the original regular controller has mounted');
  assert.equal(f.doc.activeElement,email,'late contact mounting must retain the auth sheet focus');
  assert.equal(f.doc.querySelector('#order-app-page .ob'),parent);assert.equal(f.doc.querySelector('#order-app-page .auth-background'),null);
  f.doc.activeElement.dispatchEvent(new f.win.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  await waitFor(()=>!f.doc.querySelector('.product-auth-sheet')&&f.app.snapshot().route.screen==='onboarding');
  assert.equal(f.app.snapshot().route.state,'guest-3');assert.equal(f.doc.activeElement,opener);
  assert.equal(header.dataset.appRoute,'onboarding');assert.equal(header.querySelector('[data-app-back]').hidden,true);
  click('#order-app-page [data-mf-intro="4"]');await waitFor(()=>f.app.snapshot().route.state==='guest-4');
  click('#order-app-page [data-mf-go="simple-r3/"]');await waitFor(()=>f.app.snapshot().route.screen==='q1');
  await waitFor(()=>f.doc.querySelector('#order-app-quote #app'));
  assert.equal(f.app.snapshot().route.mode,'simple');assert.equal(f.app.instance,instance);
  assert.equal(f.doc.getElementById('order-app-header'),header);assert.equal(header.querySelector('svg'),brand);
  assert.equal(f.doc.querySelectorAll('#order-single').length,1);assert.equal(f.doc.querySelectorAll('iframe').length,0);assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('a successful sign-in from an intro opens buyer home except when resuming a requested task',async()=>{
 for(const requested of [null,'notifications']){
  const f=await setup({screen:'onboarding',state:'guest-1'});try{
   await f.app.navigate({screen:requested||'login',state:requested?'list':'empty'});
   assert.equal(f.app.snapshot().route.screen,'login');
   await f.app.inspectRoute({screen:'login',state:'success'});
   await waitFor(()=>f.app.snapshot().pageRoute?.screen===(requested||'onboarding')&&
     f.app.snapshot().pageRoute?.state===(requested?'list':'member-4'));
   assert.equal(f.doc.querySelector('.product-auth-sheet'),null);
   assert.equal(f.win.history.state.authReturn,undefined);
   if(!requested){
    await f.app.navigate({screen:'onboarding',state:'member-2'});
    assert.equal(f.app.snapshot().pageRoute.state,'member-2');
    await f.app.navigate('onboarding');
    assert.equal(f.app.snapshot().pageRoute.state,'member-4');
    await f.app.inspectRoute({screen:'onboarding',state:'guest-1'});
    assert.equal(f.app.snapshot().pageRoute.state,'guest-1');
   }
   assert.deepEqual(f.failures,[]);
  }finally{await f.close();}
 }
});

test('company sheet restores its retained header and lets signup open over the same parent when dismissed',async()=>{
 const f=await setup({screen:'onboarding',state:'company'});try{
  const header=f.doc.getElementById('order-app-header'),scene=f.doc.querySelector('.ob'),shade=scene.querySelector('.ob-shade');
  assert.equal(header.inert,true);assert.equal(shade.hidden,false);assert.equal(scene.querySelector('.ob-drawer h2'),null);
  const policy=shade.querySelector('[data-action=delivery-policy]');policy.click();
  for(const key of ['required','privacy']){
   const link=shade.querySelector('[data-mf-go="terms/'+key+'"]');link.focus();link.click();
   await waitFor(()=>f.doc.querySelector('.product-auth-sheet .terms-body'));
   f.doc.activeElement.dispatchEvent(new f.win.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
   await waitFor(()=>f.win.history.state?.route?.screen==='onboarding'&&f.app.snapshot().route.screen==='onboarding');
   await settle();
   assert.equal(shade.hidden,false);assert.equal(policy.getAttribute('aria-expanded'),'true');
   assert.equal(f.doc.activeElement,link);assert.equal(header.inert,true);
  }
  shade.click();await settle();assert.equal(header.inert,false);assert.equal(shade.hidden,true);assert.equal(f.doc.querySelector('.ob'),scene);
  assert.equal(header.querySelector('[data-app-auth]').hidden,false);assert.deepEqual(f.failures,[]);
  const opener=header.querySelector('[data-app-auth]');opener.focus();opener.click();
  await waitFor(()=>f.doc.querySelector('.product-auth-sheet input[name=email]'));
  f.doc.querySelector('.product-auth-sheet input[name=email]').dispatchEvent(new f.win.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  await waitFor(()=>!f.doc.querySelector('.product-auth-sheet')&&f.win.history.state?.route?.screen==='onboarding'&&f.app.snapshot().route.screen==='onboarding');
  assert.equal(header.inert,false);assert.equal(f.doc.activeElement,opener);assert.equal(f.doc.querySelector('#order-app-page .ob'),scene);
  assert.equal(header.querySelector('[data-app-auth]').hidden,false);
  await f.app.inspectRoute({screen:'signup',state:'empty'});await settle();
  assert.ok(f.doc.querySelector('.product-auth-sheet .auth-sheet'));assert.equal(f.app.snapshot().route.screen,'signup');
  assert.equal(f.doc.getElementById('order-app-header'),header);assert.equal(f.doc.querySelector('#order-app-page .ob'),scene);
  assert.equal(f.win.ORDER_QA_AUTH_RETURN.guestState,'guest-4');assert.equal(f.win.ORDER_QA_AUTH_RETURN.memberState,'member-4');
  assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('member account keeps settings in its panel and opens the selected full-board notification in the body',async()=>{
 const f=await setup();try{
  await f.app.inspectRoute({screen:'onboarding',state:'member-1'});await settle();
  const header=f.doc.getElementById('order-app-header');assert.equal(header.querySelector('[data-app-auth]').hidden,true);
  header.querySelector('[data-order-account-trigger]').click();await settle();f.doc.querySelector('[data-obm-item=notifications]').click();
  await waitFor(()=>f.doc.querySelector('[data-action=research-all-notifications]'));
  const preview=f.doc.querySelector('.research-notifications');assert.ok(preview);assert.equal(preview.dataset.notificationsMode,'preview');
  const messages=await f.app.adapter.request('/notifications');assert.equal(preview.querySelectorAll('[data-notification-id]').length,Math.min(3,messages.items.length));
  assert.ok([...preview.querySelectorAll('time')].every(time=>time.dateTime));
  assert.ok(preview.querySelector('[data-notification-preferences]'));
  assert.ok(preview.querySelector('[data-notification-device]'));
  f.doc.querySelector('[data-action=research-all-notifications]').click();await waitFor(()=>f.app.snapshot().route.screen==='notifications');await settle();
  const full=f.doc.querySelector('#order-app-page .research-notifications');assert.equal(full.dataset.notificationsMode,'full');assert.equal(full.querySelector('h1,select'),null);assert.equal(full.querySelectorAll('[data-notification-filter]').length,8);
  assert.equal(full.querySelector('[data-notification-preferences], [data-notification-push], [data-notification-device]'),null);
  assert.equal(f.doc.getElementById('order-app-header'),header);
  const entries=full.querySelectorAll('[data-notification-id]'), item=entries[1];
  assert.ok(item,'the fixture includes a separate second message');
  const selected=messages.items.find(value=>value.id===item.dataset.notificationId);
  const firstRead=entries[0].dataset.read;
  item.click();
  const detail=()=>f.doc.querySelector('#order-app-page [data-notification-detail]');
  await waitFor(()=>detail()?.dataset.notificationDetail===selected.id&&!detail().hasAttribute('aria-busy'));
  assert.equal(detail().querySelector('.research-notification-body').textContent,selected.body);
  assert.equal(f.doc.querySelector('.obm-panel [data-notification-detail]'),null);
  assert.equal(full.isConnected,false);
  assert.equal(header.querySelector('[data-app-back]').hidden,true);
  assert.equal(f.doc.querySelectorAll('[data-action=research-notification-back]').length,1);
  f.doc.querySelector('[data-action=research-notification-back]').click();await settle();
  assert.equal(f.app.snapshot().route.screen,'notifications');
  assert.equal(header.querySelector('[data-app-back]').hidden,false);
  assert.equal(f.doc.querySelector('[data-action=research-notification-back]'),null);
  const readState=f.doc.querySelectorAll('#order-app-page [data-notification-id]');
  assert.equal(readState[0].dataset.read,firstRead);assert.equal(readState[1].dataset.read,'true');
  assert.equal(f.doc.activeElement,readState[1]);
  header.querySelector('[data-app-back]').click();
  await waitFor(()=>f.doc.querySelector('[data-obm-page="notifications"] [data-action=research-all-notifications]'));
  assert.equal(f.app.snapshot().pageRoute.screen,'onboarding');
  assert.equal(f.app.snapshot().pageRoute.state,'member-1');
  assert.equal(f.doc.querySelector('#order-app-page [data-notifications-mode="full"]'),null);
  assert.equal(header.querySelector('[data-app-back]').hidden,true);
  assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('direct notification detail offers one exit to the full inbox',async()=>{
 const f=await setup({screen:'profile',state:'notification-detail'});try{
  await waitFor(()=>f.doc.querySelector('[data-notification-detail]'));
  assert.equal(f.doc.querySelector('[data-app-back]').hidden,true);
  const buttons=f.doc.querySelectorAll('[data-action=research-notification-back]');
  assert.equal(buttons.length,1);buttons[0].click();await settle();
  assert.equal(f.app.snapshot().route.screen,'notifications');
  assert.equal(f.app.snapshot().route.state,'list');
  assert.equal(f.doc.querySelector('[data-app-back]').hidden,false);
  assert.equal(f.doc.querySelector('[data-action=research-notification-back]'),null);
  assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('direct profile notification routes open the existing notification panel and keep its route when inspected again',async()=>{
 const f=await setup({screen:'profile',state:'notification'});try{
  assert.equal(f.app.snapshot().route.panel,'notifications');
  await waitFor(()=>f.doc.querySelector('[data-obm-page="notifications"] [data-action="research-all-notifications"]'));
  const header=f.doc.getElementById('order-app-header'),parent=f.doc.querySelector('#order-app-page .ob');
  const assertNotifications=()=>{
   const panel=f.doc.querySelector('[data-obm-page="notifications"]');assert.ok(panel);
   assert.equal(panel.querySelector('.research-notifications').dataset.notificationsMode,'preview');
   assert.equal(panel.querySelectorAll('[data-notification-preferences]').length,1);
   assert.equal(panel.querySelectorAll('[data-notification-preference]').length,3);
   assert.equal(f.doc.querySelector('[data-research-account-panel="profile.personal"]'),null);
   assert.equal(f.app.snapshot().route.screen,'profile');assert.equal(f.app.snapshot().route.state,'notification');assert.equal(f.app.snapshot().route.panel,'notifications');
  };
  assertNotifications();
  await f.app.inspectRoute({screen:'profile',state:'default'});await settle();
  assert.ok(f.doc.querySelector('[data-research-account-panel="profile.personal"]'));
  await f.app.inspectRoute({screen:'profile',state:'notification'});await settle();assertNotifications();
  assert.equal(f.doc.getElementById('order-app-header'),header);assert.equal(f.doc.querySelector('#order-app-page .ob'),parent);assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('global Order menu preserves the actual quote mode confirmation and quote draft on cancellation',async()=>{
 const f=await setup({screen:'onboarding',state:'member-1'});try{
  await f.app.navigate({screen:'q1',mode:'simple'});await settle();const quote=f.doc.querySelector('[data-research-quote]'),before=f.app.snapshot().quote;
  assert.equal(f.doc.querySelector('[data-app-back]').hidden,true);
  const trigger=f.doc.querySelector('.research-order-trigger');assert.equal(trigger.closest('.research-order-menu').hidden,false);trigger.click();await settle();
  f.doc.querySelector('[data-order-mode=detailed]').click();await settle();
  const dialog=quote.querySelector('#quote-mode-dialog');assert.equal(dialog.open,true);assert.equal(dialog.querySelector('[data-mode-option]').checked,false);
  dialog.querySelector('[data-mode-cancel]').click();await settle();assert.equal(f.app.snapshot().route.mode,'simple');assert.equal(f.doc.querySelector('[data-research-quote]'),quote);assert.deepEqual(f.app.snapshot().quote,before);assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('dismissing the sign-in sheet leaves exactly one guest contact entry',async()=>{
 const f=await setup({screen:'onboarding',state:'guest-1'});try{
  await f.app.navigate({screen:'help-center',state:'home'});
  await f.app.navigate({screen:'help-center',state:'contact'});
  const gate=f.doc.querySelector('.service-center [data-mf-go="login/empty"]');
  gate.click();await waitFor(()=>f.app.snapshot().route.screen==='login');
  f.doc.activeElement.dispatchEvent(new f.win.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  await waitFor(()=>f.win.history.state.route.state==='contact');
  assert.equal(f.doc.querySelector('.service-center [data-mf-go="login/empty"]'),gate);
  f.doc.querySelector('.service-center .cu-result button:last-of-type').click();
  await waitFor(()=>f.app.snapshot().route.state==='home');
  assert.equal(f.app.snapshot().route.screen,'help-center');
  assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('guest notification entry opens login and dismissal returns to the unchanged parent without private reads',async()=>{
 const f=await setup({screen:'onboarding',state:'guest-3'});try{
  const parent=f.doc.querySelector('#order-app-page .ob'),before=f.app.adapter.fixture.inspect().calls.length;
  await f.app.navigate({screen:'notifications'});await settle();assert.equal(f.app.snapshot().route.screen,'login');assert.equal(f.app.snapshot().route.parent.state,'guest-3');
  assert.equal(f.doc.querySelector('#order-app-page .research-notifications'),null);assert.equal(f.doc.querySelector('#order-app-page .ob'),parent);
  assert.equal(f.app.adapter.fixture.inspect().calls.slice(before).some(call=>call.path==='/notifications'||call.path==='/notification-preferences'),false);
  f.doc.activeElement.dispatchEvent(new f.win.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  await waitFor(()=>f.win.history.state?.route?.state==='guest-3'&&f.app.snapshot().route.state==='guest-3');
  assert.equal(f.app.snapshot().route.screen,'onboarding');assert.equal(f.app.snapshot().route.state,'guest-3');assert.equal(f.doc.querySelector('#order-app-page .ob'),parent);assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('guest order and evidence links share the existing sign-in return without opening an empty editor',async()=>{
 const f=await setup({screen:'onboarding',state:'guest-3'});try{
  const parent=f.doc.querySelector('#order-app-page .ob');
  for(const screen of ['proof','signature','delivery-request']){
   await f.app.navigate({screen,state:screen==='delivery-request'?'ready':'empty'});await settle();
   assert.equal(f.app.snapshot().route.screen,'login');
   assert.equal(f.win.history.state.authReturn.screen,screen);
   assert.equal(f.doc.querySelector('.research-evidence-page,[data-pass-card]'),null);
   f.doc.activeElement.dispatchEvent(new f.win.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
   await waitFor(()=>f.win.history.state?.route?.state==='guest-3'&&f.app.snapshot().route.state==='guest-3');
   assert.equal(f.app.snapshot().route.state,'guest-3');assert.equal(f.doc.querySelector('#order-app-page .ob'),parent);
  }
  assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('store home opens the current order and authorized document owners',async()=>{
 const f=await setup({screen:'store-home',state:'normal'});
 try{
  const page=f.doc.getElementById('order-app-page');
  assert.equal(page.querySelector('h1').textContent,'내 사업장');
  page.querySelector('[data-mf-go="trade-documents/list"]').click();
  await waitFor(()=>page.querySelector('[data-order-documents-open]')?.disabled===false);
  const select=page.querySelector('[data-order-select]');
  assert.ok(select.options.length>1);
  select.selectedIndex=1;
  select.dispatchEvent(new f.win.Event('change',{bubbles:true}));
  page.querySelector('[data-order-documents-open]').click();
  await waitFor(()=>page.querySelector('[data-order-documents]')?.hidden===false);
  assert.equal(page.querySelector('[data-document-id]').textContent,select.value);
  assert.equal(page.querySelector('[data-order-action]'),null);
  const upload=[...page.querySelectorAll('button')].find(button=>button.textContent==='거래증빙 업로드');
  upload.click();
  await waitFor(()=>f.app.snapshot().route.screen==='proof'&&page.querySelector('.research-evidence-page'));
  await f.app.inspectRoute({screen:'customer-orders',state:'list'});
  const passes=[...page.querySelectorAll('button')].find(button=>button.textContent==='내 오더 패스');
  passes.click();
  await waitFor(()=>f.app.snapshot().route.screen==='passes'&&page.querySelector('.pass-stage'));
  f.app.adapter.fixture.configure({data:{purchases:[]}});
  await f.app.inspectRoute({screen:'trade-documents',state:'list'});
  await waitFor(()=>page.querySelector('[data-order-status]')?.textContent==='저장된 주문이 없습니다.');
  assert.equal(page.querySelector('[data-purchase-operations]').hidden,true);
  assert.ok([...page.querySelectorAll('button')].some(item=>item.textContent==='거래증빙 업로드'));
 }finally{await f.close();}
});

test('empty notifications and account switching open their own profile panels',async()=>{
 const f=await setup({screen:'onboarding',state:'member-1'});
 try{
  await f.app.inspectRoute({screen:'profile',state:'empty'});await settle();
  assert.equal(f.app.snapshot().route.panel,'notifications');
  assert.ok(f.doc.querySelector('.research-notifications-panel,.research-notifications'));
  await f.app.inspectRoute({screen:'profile',state:'restricted'});await settle();
  assert.equal(f.app.snapshot().route.panel,'profile.account');
  assert.ok(f.doc.querySelector('[data-research-account-panel="profile.account"]'));
 }finally{await f.close();}
});

test('one Order-selector click closes the actual account stack and opens its own menu after that transition',async()=>{
 const f=await setup({screen:'onboarding',state:'member-1'});try{
  const header=f.doc.getElementById('order-app-header');header.querySelector('[data-order-account-trigger]').click();await settle();
  assert.equal(f.app.snapshot().route.kind,'account');assert.equal(f.doc.querySelector('.obm-panel').hidden,false);
  header.querySelector('.research-order-trigger').click();await waitFor(()=>!f.doc.querySelector('.research-order-stack').hidden);
  assert.equal(f.doc.querySelector('.obm-panel').hidden,true);assert.equal(f.app.snapshot().route.screen,'onboarding');assert.equal(header.querySelector('.research-order-trigger').getAttribute('aria-expanded'),'true');assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('leaving an open company sheet releases the shared account controller for quote and account navigation',async()=>{
 const f=await setup({screen:'onboarding',state:'member-1'});try{
  const header=f.doc.getElementById('order-app-header');f.doc.querySelector('[data-company-open]').click();assert.equal(header.inert,true);
  await f.app.navigate({screen:'q1',mode:'simple'});await settle();assert.equal(header.inert,false);assert.equal(f.doc.querySelector('.ob-shade'),null);
  header.querySelector('[data-order-account-trigger]').click();await settle();assert.equal(f.doc.querySelector('.obm-panel').hidden,false);assert.equal(f.app.snapshot().route.kind,'account');
  await f.app.navigate({screen:'onboarding',state:'member-1'});f.doc.querySelector('[data-company-open]').click();assert.equal(header.inert,true);
  const focused=[];f.doc.addEventListener('focusin',event=>focused.push({tag:event.target.tagName,id:event.target.id,class:event.target.className,text:event.target.textContent.slice(0,30)}));
  await f.app.navigate({screen:'profile',state:'menu'});await settle();assert.equal(header.inert,false,'company header restored');assert.equal(f.doc.querySelector('.ob-shade').hidden,true,'company shade closed');assert.equal(f.doc.querySelector('.obm-panel').hidden,false,JSON.stringify({focused,paused:header.querySelector('.brand').dataset.motionPaused,disabled:header.querySelector('[data-order-account-trigger]').disabled,route:f.app.snapshot().route,failures:f.failures}));assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('research auth source adapter rejects a missing or duplicated email validation seam',async()=>{
 const source=(await getProductAuthSheetBootstrap()).script,marker='input.validity.typeMismatch';
 assert.match(researchAuthSheetSource(source),/!w\.OrderEmail\.parse\(input\.value\)\.valid/);
 assert.throws(()=>researchAuthSheetSource(source.replace(marker,'false')),/RESEARCH_AUTH_EMAIL_SOURCE_CHANGED/);
 assert.throws(()=>researchAuthSheetSource(source+'\n'+marker),/RESEARCH_AUTH_EMAIL_SOURCE_CHANGED/);
});

test('auth sheets reuse the regular email parser and shared transient error without losing input or focus',async()=>{
 for(const [screen,state,action]of [['login','filled','submit-login'],['signup','filled','submit-signup'],['password','request','send-reset']]){
  const f=await setup({screen,state});try{
   let providerCalls=0;f.environment.auth={perform(){providerCalls++;throw Error('Invalid syntax reached the authentication provider');}};
   const input=f.doc.querySelector('[name=email]'),submit=f.doc.querySelector('[data-action="'+action+'"]');
   const editor=f.win.OrderEmailUI.instance(input),field=input.closest('.field'),display=field.querySelector('.inline-field-state');
   assert.ok(editor);assert.equal(input.type,'text');assert.equal(input.inputMode,'email');
   const type=(element,value)=>{element.focus();element.value=value;element.dispatchEvent(new f.win.InputEvent('input',{bubbles:true,inputType:'insertText',data:value}));};
   type(input,'invalid-email.order.ooo');input.setSelectionRange(3,9,'backward');
   for(const password of f.doc.querySelectorAll('input[name*=password]'))type(password,'NativeOnly!2026');
   const before={value:input.value,placeholder:input.placeholder,type:input.type,start:input.selectionStart,end:input.selectionEnd,direction:input.selectionDirection};
   const fixture=f.app.adapter.fixture,beforeData=JSON.stringify(fixture.inspect().data);
   const mutations=()=>fixture.inspect().calls.filter(call=>!['GET','HEAD','OPTIONS'].includes(call.method)).length,beforeMutations=mutations();
   assert.equal(input.validity.typeMismatch,false,'a text editor cannot supply native email validation');
   assert.equal(f.win.OrderEmail.parse(input.value).valid,false);assert.equal(f.win.OrderEmail.parse('buyer@example.com').valid,true);
   submit.focus();submit.click();await settle();
   assert.equal(display.textContent,'이메일 양식을 확인해 주세요');assert.equal(field.classList.contains('shows-message'),true);
   assert.equal(input.getAttribute('aria-invalid'),'true');assert.equal(f.doc.activeElement,input);
   assert.equal(submit.hasAttribute('aria-busy'),false,'syntax failure must remain in the authored field-error path');
   if(screen==='login'){
     await new Promise(resolve=>setTimeout(resolve,2500));assert.equal(field.classList.contains('shows-message'),true);
   }
   await waitFor(()=>!field.classList.contains('shows-message'));
   assert.equal(f.doc.querySelector('[name=email]'),input);assert.equal(f.win.OrderEmailUI.instance(input),editor);
   assert.equal(f.doc.activeElement,input);assert.equal(input.getAttribute('aria-invalid'),'true');
   assert.deepEqual({value:input.value,placeholder:input.placeholder,type:input.type,start:input.selectionStart,end:input.selectionEnd,direction:input.selectionDirection},before);
   for(const password of f.doc.querySelectorAll('input[name*=password]'))assert.equal(password.value,'NativeOnly!2026');
   assert.equal(field.querySelector('.research-field-error'),null,'auth email errors use the existing field message, never a second message inside the editor');assert.equal(providerCalls,0);
   type(input,'sample@na');
   assert.equal(input.getAttribute('aria-invalid'),'false');
   assert.deepEqual([...field.querySelectorAll('[role=option]')].map(node=>node.textContent),['sample@naver.com','sample@nate.com']);
   type(input,'review@example.com');
   assert.equal(input.dataset.domainState,'UNCHECKED');
   assert.equal(input.getAttribute('aria-busy'),'false');
   assert.equal(field.querySelector('.ui-email-field .ui-feedback-sr').textContent,'','waiting for validation is not a failure');
   type(input,'');assert.equal(input.getAttribute('aria-expanded'),'false');assert.equal(providerCalls,0);
   assert.equal(JSON.stringify(fixture.inspect().data),beforeData);assert.equal(mutations(),beforeMutations);assert.deepEqual(f.failures,[]);
  }finally{await f.close();}
 }
});

test('Back from the calculator restores only the actual introduction mode card',async()=>{
 const f=await setup({screen:'onboarding',state:'guest-4'});try{
  const intro=f.doc.querySelector('#order-app-page'),restored=[];
  intro.addEventListener('r3-return-to-mode',event=>restored.push(event.detail.mode));
  intro.querySelector('[data-mf-go="simple-r3/"]').click();
  await waitFor(()=>f.win.history.state?.route?.screen==='q1');
  f.win.history.back();
  await waitFor(()=>restored.length===1);
  assert.deepEqual(restored,['simple']);
  assert.equal(f.doc.activeElement.dataset.mfGo,'simple-r3/');
  await f.app.navigate({screen:'q1',mode:'simple'});
  f.win.history.back();
  await waitFor(()=>f.app.snapshot().pageRoute.screen==='onboarding');
  assert.deepEqual(restored,['simple']);
 }finally{await f.close();}
});

test('introduction transitions retain exact source artwork and existing shell, pagination and header owners',async()=>{
 const hashes=[
  'e04ba4e9bb9c5ff781c6f7943b7a90973634e12fe3e443d7e57365940da864f8',
  '9f6b4feceb860b7709a7d97e6f8c7134f0d6b0b0b9b566f8c304e71eba727432',
  'fb4f57a22102e95da64ce5e44cb13681daa29acd69a7eaa1ff73720273d59c2e'
 ];
 function checkArt(root,step){
  const images=root.querySelectorAll('[data-intro-art]');
  assert.equal(images.length,1);
  const art=images[0],src=art.getAttribute('src');
  assert.match(src,/^data:image\/webp;base64,/);
  assert.equal(createHash('sha256').update(Buffer.from(src.split(',')[1],'base64')).digest('hex'),hashes[step-1]);
  assert.equal(art.width,287);assert.equal(art.height,226);
  assert.equal(root.querySelectorAll('.ob-art-caption').length,step===3?0:1);
 }
 for(const prefix of ['guest','member']){
  const f=await setup({screen:'onboarding',state:prefix+'-3'});try{
   const shell=f.doc.querySelector('.ob'),pagination=shell.querySelector('.ob-pages'),header=f.doc.getElementById('order-app-header'),brand=header.querySelector('svg');
   checkArt(shell,3);
   for(const step of [1,2,3,2]){
    f.doc.querySelector('[data-mf-intro="'+step+'"]').click();await waitFor(()=>f.app.snapshot().route.state===prefix+'-'+step);
    assert.equal(f.doc.querySelector('.ob'),shell);assert.equal(shell.querySelector('.ob-pages'),pagination);
    assert.equal(f.doc.getElementById('order-app-header'),header);assert.equal(header.querySelector('svg'),brand);
    checkArt(shell,step);
   }
   assert.deepEqual(f.failures,[]);
  }finally{await f.close();}
 }
});

test('unavailable and stale introduction sources cannot retarget or replace the currently visible scene',async()=>{
 const f=await setup({screen:'onboarding',state:'guest-3'});try{
  const load=f.environment.loadScene,shell=f.doc.querySelector('.ob'),main=shell.querySelector('.ob-main'),url=f.win.location.href;
  f.environment.loadScene=async route=>{if(route.state==='guest-2')throw Error('SOURCE_UNAVAILABLE');return load(route);};
  assert.equal(await f.app.navigate({screen:'onboarding',state:'guest-2'}),false);
  assert.equal(f.app.snapshot().route.state,'guest-3');assert.equal(f.win.location.href,url);assert.equal(shell.querySelector('.ob-main'),main);
  assert.match(f.doc.getElementById('order-app-status').textContent,/불러오지 못/);
  let finish;
  f.environment.loadScene=route=>route.state==='guest-2'?new Promise(resolve=>{finish=()=>load(route).then(resolve);}):load(route);
  const pending=f.app.navigate({screen:'onboarding',state:'guest-2'});await waitFor(()=>finish);
  assert.equal(await f.app.navigate({screen:'onboarding',state:'guest-1'}),true);
  const newer=shell.querySelector('.ob-main'),art=newer.querySelector('[data-intro-art]').getAttribute('src');
  await finish();assert.equal(await pending,false);
  assert.equal(f.app.snapshot().route.state,'guest-1');assert.equal(f.doc.querySelector('.ob'),shell);
  assert.equal(shell.querySelector('.ob-main'),newer);assert.ok(newer.querySelector('[data-intro-art]').getAttribute('src')===art,'a stale source cannot replace the current artwork');
  assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('research assets and review target carry one immutable build and reject a different build URL',async()=>{
 const row=catalog.find(row=>row.id==='onboarding/guest-2/email'),artifact=await researchArtifact(row,390);
 assert.equal(artifact.application.url.includes('view=research-r3'),true);assert.equal(artifact.source.build,artifact.application.build);assert.match(artifact.editable,/<html/);
 const own=await serveResearchAsset(researchAssetBase+'research/application.mjs');assert.equal(own.status,200);assert.match(await own.text(),/mountResearchApplication/);
 const scene=await serveResearchAsset(researchAssetBase+'scene/'+row.id+'.mjs'),module=await scene.text(),runtime=module.match(/from "([^"]+)"/)[1];assert.equal((await serveResearchAsset(runtime)).status,200);assert.equal(runtime.split(artifact.application.build).length,2);
 assert.equal((await serveResearchAsset('/ia/research-assets/'+'f'.repeat(64)+'/research/application.mjs')).status,404);
});

test('the nested business date sheet keeps its own focusable branch active and restores the retained application background',async()=>{
 const f=await setup({screen:'business',state:'empty'});try{
  const header=f.doc.getElementById('order-app-header'),page=f.doc.querySelector('.business-page'),panel=f.doc.querySelector('.opening-wheels');
  const trigger=f.doc.querySelector('.opening-date>button'),year=panel.querySelector('[role="listbox"][aria-label="연도"]');
  assert.ok(page&&panel&&trigger&&year);
  header.inert=false;page.inert=false;
  const retained=f.doc.createElement('aside');retained.inert=true;f.doc.getElementById('order-single').append(retained);
  const checkOpen=()=>{
   trigger.click();assert.equal(panel.hidden,false);assert.equal(f.doc.activeElement,year);
   for(let element=year;element;element=element.parentElement)assert.notEqual(element.inert,true,'the active date sheet must not inherit an inert ancestor');
   assert.equal(page.inert,true);assert.equal(header.inert,true);assert.equal(retained.inert,true);
  };
  checkOpen();panel.querySelector('[data-action="opening-date-cancel"]').click();
  assert.equal(panel.hidden,true);assert.equal(f.doc.activeElement,trigger);
  assert.equal(header.inert,false);assert.equal(page.inert,false);assert.equal(retained.inert,true);
  checkOpen();await f.app.navigate({screen:'onboarding',state:'guest-2'});await settle();
  assert.equal(f.doc.getElementById('order-app-header'),header);assert.equal(header.inert,false);assert.equal(retained.inert,true);
  assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('controlled quote responses follow the real retained wait controller and preserve retry request ownership',async()=>{
 const f=await setup({screen:'quote-wait',state:'entry'});try{
  const appRoot=f.doc.getElementById('order-single'),owner=f.doc.getElementById('order-app-page');
  const scene=owner.querySelector('[data-wait-scene]');assert.ok(scene);
  await waitFor(()=>owner.dataset.waitRequest);
  assert.equal(appRoot.dataset.waitRequest,undefined,'the application does not impersonate a scene request owner');
  const respond=(status,requestId)=>owner.dispatchEvent(new f.win.CustomEvent('order:quote-response',{detail:{status,requestId,canView:true}}));
  const first=owner.dataset.waitRequest;respond('offline',first);await waitFor(()=>scene.dataset.phase==='offline');
  assert.equal(scene.querySelector('h1').textContent,'납품가를비교하지 못했어요');
  scene.querySelector('[data-wait-retry]').click();await waitFor(()=>scene.dataset.phase==='entry');
  assert.equal(scene.querySelector('h1').textContent,'납품가를비교하고 있어요');
  const second=owner.dataset.waitRequest;assert.notEqual(second,first);
  respond('success',first);await settle();assert.equal(f.app.snapshot().route.screen,'quote-wait');assert.equal(scene.dataset.phase,'entry');
  respond('success',second);await waitFor(()=>f.app.snapshot().route.screen==='quote-result');
  assert.equal(f.app.snapshot().route.state,'saving');assert.equal(f.doc.getElementById('order-app-page'),owner);
  assert.equal(owner.dataset.waitRequest,undefined,'leaving the wait page disposes its old request owner');
  assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('dashboard layout uses the original adapter revision and persists inside the research application without a QA host',async()=>{
 const f=await setup({screen:'admin-overview',state:'normal'});try{
  const owner=f.doc.getElementById('order-app-page'),grid=()=>owner.querySelector('.qa-widget-grid');
  const control=action=>owner.querySelector('[data-layout="'+action+'"]');
  await waitFor(()=>control('edit')&&!control('edit').disabled&&grid()?.children.length===3);
  const first=grid().firstElementChild.dataset.widgetId;
  control('edit').click();control('forward').click();control('size').click();
  const expected=[...grid().children].map(card=>({id:card.dataset.widgetId,wide:card.classList.contains('qa-widget-expanded')}));
  assert.equal(expected[1].id,first);assert.equal(expected.filter(item=>item.wide).length,1);
  control('save').click();await waitFor(()=>!control('edit').hidden);
  const state=f.app.adapter.fixture.inspect();
  assert.equal(state.calls.filter(call=>call.method==='POST'&&call.path==='/settings/dashboard-layout').length,1);
  assert.deepEqual(JSON.parse(JSON.stringify(state.data.dashboardLayout)),{revision:1,data:{layout:expected}});
  const saved=JSON.parse(f.win.sessionStorage.getItem('order-research-session-v1:research:v1'));
  assert.deepEqual(saved.data.dashboardLayout,{revision:1,data:{layout:expected}});
  await f.app.navigate({screen:'admin-buyers',state:'list'});await f.app.navigate({screen:'admin-overview',state:'normal'});
  await waitFor(()=>control('edit')&&!control('edit').disabled);
  assert.deepEqual([...grid().children].map(card=>({id:card.dataset.widgetId,wide:card.classList.contains('qa-widget-expanded')})),expected);
  assert.equal(f.doc.getElementById('order-app-page'),owner);assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('authored wait and result scenes use the same retained canonical application header',async()=>{
 const f=await setup();try{
  const header=f.doc.getElementById('order-app-header'),brand=header.querySelector('svg');
  for(const route of [{screen:'quote-wait',state:'entry'},{screen:'quote-result',state:'saving'},{screen:'onboarding',state:'member-2'}]){
   await f.app.inspectRoute(route);await settle();assert.equal(f.doc.getElementById('order-app-header'),header);assert.equal(header.querySelector('svg'),brand);assert.equal(f.doc.querySelectorAll('.brand').length,1,route.screen);assert.equal(f.doc.querySelectorAll('#order-single').length,1);
  }
  assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('the direct consultation entry retains its QA route while opening the existing booking owner',async()=>{
 const f=await setup({screen:'consultation',state:'choose'});
 try{
  await waitFor(()=>f.doc.querySelector('[data-research-drawer] [name="consult-pass"]'));
  assert.equal(f.app.snapshot().route.screen,'consultation');
  assert.equal(f.app.snapshot().route.state,'choose');
  assert.equal(f.app.snapshot().route.kind,'sheet');
  assert.equal(f.app.adapter.fixture.inspect().calls.some(call=>call.method==='POST'),false);
 }finally{await f.close();}
});

test('the real consultation drawer opens on the retained result and closes without replacing its parent',async()=>{
 const f=await setup();try{
  await f.app.inspectRoute({screen:'quote-result',state:'saving'});await settle();
  const parent=f.doc.getElementById('order-app-page').firstElementChild,header=f.doc.getElementById('order-app-header');
  f.doc.querySelector('[data-action="consult"]').click();await waitFor(()=>f.doc.querySelector('[data-research-drawer] .functional-drawer'));await settle();
  assert.equal(f.app.snapshot().route.screen,'drawer');
  assert.ok(f.doc.querySelector('[data-research-drawer] .functional-drawer'));
  assert.equal(f.doc.getElementById('order-app-page').firstElementChild,parent);
  assert.equal(f.doc.getElementById('order-app-header'),header);assert.equal(f.doc.querySelectorAll('.brand').length,1);
  await waitFor(()=>f.doc.querySelectorAll('[name="consult-pass"]').length===1);
  f.doc.querySelector('[data-research-drawer] [data-action="close-drawer"]').click();await waitFor(()=>!f.doc.querySelector('[data-research-drawer]'));await settle();
  assert.equal(f.doc.querySelector('[data-research-drawer]'),null);assert.equal(f.doc.getElementById('order-app-page').firstElementChild,parent);
  assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('the explicit pass loading target holds one read and leaves ordinary product navigation responsive',async()=>{
 const f=await setup({screen:'passes',state:'grid'});
 try{
  await f.app.inspectRoute({screen:'passes',state:'loading'});
  const fixture=f.app.adapter.fixture;
  await waitFor(()=>fixture.inspect().pending===1);
  assert.equal(f.doc.querySelector('.pass-stage').getAttribute('aria-busy'),'true');
  assert.equal(f.doc.querySelector('#order-app-page').dataset.passDataState,'loading');
  const other=await f.app.adapter.request('/purchases');
  assert.ok(other.items.length);
  assert.equal(fixture.inspect().pending,1);
  fixture.releasePending();
  await waitFor(()=>f.doc.querySelector('[data-pass-data-state="ready"]'));
  assert.equal(fixture.inspect().pending,0);
  await f.app.inspectRoute({screen:'passes',state:'grid'});
  await waitFor(()=>f.doc.querySelector('[data-pass-data-state="ready"]'));
  assert.equal(fixture.inspect().pending,0);
 }finally{await f.close();}
});

test('closed consultation owns selection and opener in the parent and retains the original form across Escape/reopen',async()=>{
 const f=await setup({screen:'passes',state:'loading'});try{
  const parent=f.doc.getElementById('order-app-page').firstElementChild,header=f.doc.getElementById('order-app-header'),adapter=f.app.adapter;
  await f.app.inspectRoute({screen:'drawer',state:'closed'});
  await waitFor(()=>f.doc.querySelector('[name="consult-pass"][data-id="qa-existing-quote"]'));await settle();
  const root=f.doc.querySelector('[data-research-consult-entry]'),sheet=root.querySelector('.functional-drawer');
  const choice=root.querySelector('[name="consult-pass"][data-id="qa-existing-quote"]'),compound=root.querySelector('[name="consult-pass"][data-id="b17"]'),opener=root.querySelector('[data-action="open-drawer"]');
  assert.equal(root.parentElement,f.doc.getElementById('order-app-page'));
  assert.equal(parent.isConnected,true);assert.equal(f.doc.getElementById('order-app-header'),header);assert.equal(f.app.adapter,adapter);
  assert.equal(opener.hidden,false);assert.equal(sheet.dataset.open,'false');assert.equal(root.querySelectorAll('[name="consult-pass"]').length,2);
  opener.click();await settle();assert.equal(sheet.dataset.open,'false');assert.match(root.querySelector('.consult-selection-message').textContent,/선택/);
  choice.click();compound.click();opener.focus();opener.click();await waitFor(()=>sheet.dataset.open==='true');
  const memo=sheet.querySelector('.consult-memo textarea');memo.value='같은 상담 메모';memo.focus();
  memo.dispatchEvent(new f.win.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));await waitFor(()=>sheet.dataset.open==='false');await settle();
  assert.equal(f.doc.activeElement,opener);assert.equal(memo.isConnected,true);assert.equal(choice.checked,true);assert.equal(compound.checked,true);
  opener.click();await waitFor(()=>sheet.dataset.open==='true');
  assert.equal(root.querySelector('.consult-memo textarea'),memo);assert.equal(memo.value,'같은 상담 메모');
  assert.equal(adapter.fixture.inspect().source.commercial,false);
  assert.equal(adapter.fixture.inspect().calls.some(call=>call.method==='POST'),false,'opening a consultation cannot manufacture an issued quote or request');
  await f.app.navigate({screen:'onboarding',state:'member-4'});assert.equal(root.isConnected,false);
  assert.deepEqual(Array.from((await adapter.roleRequest('/workspace')).quotes,quote=>quote.id),['qa-existing-quote'],'review passes leave the fixture workspace when the owning drawer closes');
  assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('the original consultation calendar keeps holiday rules and disposes its listeners before the same module mounts again',async()=>{
 const f=await setup({screen:'passes',state:'loading'});try{
  const OriginalDate=f.win.Date;
  f.win.Date=class extends OriginalDate{constructor(...args){super(...(args.length?args:['2026-12-15T05:00:00Z']));}static now(){return OriginalDate.parse('2026-12-15T05:00:00Z');}};
  const load=f.environment.loadScene;let cached,mounts=0,disposals=0;
  f.environment.loadScene=async route=>{
   if(route.screen!=='drawer')return load(route);
   if(!cached){cached=await load(route);const module=cached.modules.find(value=>value.id==='drawer'),mount=module.mount;
    module.mount=function(...args){mounts++;const dispose=mount.apply(this,args);return()=>{disposals++;dispose?.();};};
   }
   return cached;
  };
  const open=async()=>{
   await f.app.inspectRoute({screen:'drawer',state:'closed'});
   await waitFor(()=>f.doc.querySelector('[name="consult-pass"][data-id="qa-existing-quote"]'));
   const root=f.doc.querySelector('[data-research-consult-entry]');root.querySelector('[name="consult-pass"][data-id="qa-existing-quote"]').click();root.querySelector('[data-action="open-drawer"]').click();
   await waitFor(()=>root.querySelector('.functional-drawer').dataset.open==='true');
   const trigger=root.querySelector('[data-action="choose-consult-date"]'),dialog=root.querySelector('.consult-date-dialog');
   trigger.click();assert.equal(dialog.hidden,false);assert.equal(dialog.querySelectorAll('[data-day]').length,31);
   return {root,trigger,dialog,title:dialog.querySelector('h2'),next:dialog.querySelector('[data-action="next-month"]')};
  };
  const first=await open();assert.equal(first.title.textContent,'2026년 12월');
  for(const day of ['2026-12-25','2026-12-26','2026-12-14'])assert.equal(first.dialog.querySelector('[data-day="'+day+'"]').disabled,true,day);
  assert.equal(first.dialog.querySelector('[data-day="2026-12-17"]').disabled,false);
  first.next.click();assert.equal(first.title.textContent,'2027년 1월');
  first.dialog.querySelector('[data-action="previous-month"]').click();assert.equal(first.title.textContent,'2026년 12월');
  first.dialog.querySelector('[data-day="2026-12-17"]').click();
  assert.equal(first.dialog.hidden,true);assert.equal(first.trigger.querySelector('strong').textContent,'2026-12-17');assert.equal(f.doc.activeElement,first.trigger);
  const memo=first.root.querySelector('.consult-memo textarea'),submit=first.root.querySelector('[data-action="request-booking"]');
  memo.value='원본 상담 재시도 검사';first.root.querySelector('[name="topic"]').click();
  first.root.querySelector('[role="listbox"][aria-label="시"]').dispatchEvent(new f.win.KeyboardEvent('keydown',{key:'End',bubbles:true,cancelable:true}));
  assert.equal(first.root.querySelector('[data-hour][aria-selected="true"]').textContent,'18시');assert.equal(first.root.querySelector('[data-minute="10"]').disabled,true);
  const writes=[],send=f.app.adapter.roleRequest;
  f.app.adapter.roleRequest=(path,body,signal)=>{if(body)writes.push(JSON.parse(JSON.stringify(body)));return send(path,body,signal);};
  f.app.adapter.fixture.configure({requests:{'role POST ':{scenario:'error',status:503}}});submit.click();
  await waitFor(()=>submit.dataset.asyncPhase==='error');assert.equal(memo.value,'원본 상담 재시도 검사');
  assert.equal(f.app.adapter.fixture.inspect().data.cases.some(item=>item.kind==='consult'),false);
  f.app.adapter.fixture.configure({requests:{'role POST ':{scenario:'loading'}}});submit.click();
  await waitFor(()=>submit.dataset.asyncPhase==='pending');assert.equal(memo.disabled,true);
  f.app.adapter.fixture.releasePending({scenario:'normal',requests:{}});await waitFor(()=>submit.dataset.requestSaved==='true');
  const creates=writes.filter(item=>item.action==='create');assert.equal(creates.length,2);assert.deepEqual(creates[0],creates[1]);
  assert.deepEqual(creates[1].context.targets,['qa-existing-quote']);assert.equal(creates[1].context.desiredDate,'2026-12-17');
  assert.match(creates[1].context.memo,/원본 상담 재시도 검사/);assert.match(creates[1].context.memo,/희망 시간: 18:00/);
  assert.equal(f.app.adapter.fixture.inspect().data.cases.find(item=>item.kind==='consult').state,'OPEN');
  assert.equal(f.app.adapter.fixture.inspect().source.commercial,false);
  await f.app.navigate({screen:'onboarding',state:'member-4'});assert.equal(first.root.isConnected,false);assert.equal(disposals,1);
  first.next.click();first.trigger.click();
  assert.equal(first.title.textContent,'2026년 12월');assert.equal(first.dialog.hidden,true,'disposed original listeners cannot reopen or mutate a detached calendar');
  const second=await open();assert.notEqual(second.root,first.root);assert.equal(mounts,2);
  second.next.click();assert.equal(second.title.textContent,'2027년 1월','reusing the loaded module must add only one date listener');
  await f.app.navigate({screen:'onboarding',state:'member-4'});assert.equal(disposals,2);assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('quote result detail and QA state changes retain the original chart controller and DOM',async()=>{
 const f=await setup();try{
  await f.app.inspectRoute({screen:'quote-result',state:'saving'});await settle();
  const plot=f.doc.querySelector('.oq-plot');assert.ok(plot);
  f.doc.querySelector('.oq-series[data-kind="current"],.oq-series').click();await waitFor(()=>f.app.snapshot().route.state==='current-detail');
  assert.equal(f.doc.querySelector('.oq-plot'),plot);
  assert.equal(plot.closest('[data-order-result]').hasAttribute('data-morph'),true,'the identical route echo must not cancel the in-progress graph transition');
  f.doc.querySelector('.oq-series[data-kind="current"]').click();await waitFor(()=>f.app.snapshot().route.state==='saving');
  assert.equal(plot.closest('[data-order-result]').hasAttribute('data-morph'),true,'the return morph uses the same retained graph');
  await f.app.inspectRoute({screen:'quote-result',state:'equal'});await settle();
  assert.equal(f.doc.querySelector('.oq-plot'),plot);assert.equal(f.doc.querySelector('[data-review-result]').dataset.view,'equal');
  assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('locked QA examples and live previews never reuse each other’s price bands',async()=>{
 const f=await setup();try{
  const guest={screen:'quote-result',state:'locked-guest'},buyer={screen:'quote-result',state:'locked'};
  const heading=()=>f.doc.querySelector('.oq-lock-heading h2').textContent;
  await f.app.inspectRoute(guest);await settle();
  assert.equal(heading(),'최저가를 찾았어요!');
  await f.app.navigate(buyer);await settle();
  assert.equal(heading(),'납품가 비교 결과');
  await f.app.inspectRoute(buyer);await settle();
  assert.equal(heading(),'최저가를 찾았어요!');
  f.doc.dispatchEvent(new f.win.Event('visibilitychange'));await settle();
  assert.equal(heading(),'최저가를 찾았어요!');
  await f.app.navigate(buyer);await settle();
  assert.equal(heading(),'납품가 비교 결과');
  assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('locked research preview contains only public shapes and recompare has two choices',async()=>{
 const f=await setup({screen:'quote-result',state:'locked'});try{
  const lock=f.doc.querySelector('.oq-lock');
  assert.equal(lock.querySelector('.oq-lock-graph').children.length,4);
  assert.equal(lock.querySelector('[data-action=verify]').textContent,'사업장 인증하기');
  assert.equal(lock.querySelector('[data-action=consult]').textContent,'상담 예약');
  assert.equal(lock.querySelectorAll('.oq-number,.oq-price-value,.oq-card-value').length,0);
  await f.app.inspectRoute({screen:'quote-result',state:'recompare'});await settle();
  const dialog=f.doc.querySelector('.oq-dialog');assert.equal(dialog.open,true);
  assert.deepEqual([...dialog.querySelectorAll('button')].map(button=>button.textContent),['새로운 견적','동일한 조건']);
  dialog.querySelectorAll('button')[1].click();await waitFor(()=>f.app.snapshot().route.screen==='quote-wait');
  assert.equal(f.app.snapshot().route.state,'entry');assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

const reviewAccount=async(state='account')=>setup({screen:'profile',state,variant:'email',inspect:'1',
 channel:'11111111-1111-4111-8111-111111111111',artifact:await researchArtifactHash({id:'profile/'+state+'/email'},390)});
function startWithdrawal(f){
 const byName=name=>f.doc.querySelector('[name=withdraw-'+name+']');
 const fill=(name,value)=>{const field=byName(name);field.value=value;field.dispatchEvent(new f.win.Event('input',{bubbles:true}));};
 const start=f.doc.querySelector('#order-app-page [data-withdraw-start]');
 assert.ok(start);assert.equal(f.doc.querySelector('.obm-panel [data-withdraw-form]'),null);
 assert.deepEqual([...f.doc.querySelectorAll('.withdrawal-impact li strong')].map(el=>el.textContent),['저장한 견적과 주문 내역','진행 중인 주문']);
 const note=byName('note'),label=note.closest('label');
 assert.equal(note.required,false);assert.equal(label.querySelector('b'),null);
 assert.equal(label.querySelector('.sr-only').textContent,'남기실 의견 선택');
 assert.equal(byName('reason').required,true);assert.equal(byName('phrase').required,true);
 assert.equal(start.disabled,true);fill('reason','privacy');fill('phrase','회원탈퇴 ');assert.equal(start.disabled,true);
 fill('phrase','회원탈퇴');assert.equal(start.disabled,false);
 assert.equal(note.value,'');start.click();
 assert.equal(f.doc.querySelector('[data-withdraw-dialog]').hidden,false);
 const dialog=f.doc.querySelector('[data-withdraw-dialog] [role=dialog]');
 assert.equal(f.doc.getElementById(dialog.getAttribute('aria-labelledby')),dialog.querySelector('h2'));
 assert.equal(f.doc.getElementById(dialog.getAttribute('aria-describedby')).textContent,'탈퇴하면 이 계정으로 다시 로그인할 수 없어요.');
 assert.equal(dialog.querySelector('[data-withdraw-cancel]').textContent,'계정 유지');
}
test('email withdrawal runs on the main page, can be cancelled and waits for a confirmed operation',async()=>{
 const f=await reviewAccount();try{
  const open=async()=>{
   await waitFor(()=>f.doc.querySelector('[data-action=research-withdraw]'));
   f.doc.querySelector('[data-action=research-withdraw]').click();
   await waitFor(()=>f.doc.querySelector('#order-app-page [data-withdraw-form]'));await settle();
   assert.equal(f.app.snapshot().route.kind,'page');
  };
  const brand=f.doc.querySelector('#order-app-header svg');
  await open();startWithdrawal(f);
  f.doc.querySelector('[data-withdraw-cancel]').click();await settle();
  assert.equal(f.app.adapter.fixture.inspect().data.account.state,'ACTIVE');
  f.doc.querySelector('[data-qa-go="account-settings"]').click();
  await waitFor(()=>f.app.snapshot().route.state==='account');await settle();
  assert.equal(f.doc.querySelector('[data-withdraw-form]'),null);
  await open();startWithdrawal(f);f.doc.querySelector('[data-withdraw-confirm]').click();
  // The route changes before the async page and its guest action are mounted.
  await waitFor(()=>f.app.snapshot().route.state==='closed'&&f.app.snapshot().pageRoute?.state==='closed'&&
    f.doc.querySelector('#order-app-page [data-mf-go="onboarding/guest-1"]'));
  assert.equal(f.doc.querySelector('#order-app-header svg'),brand);
  assert.equal(f.app.adapter.fixture.inspect().data.account.state,'WITHDRAWN');
  assert.equal(f.app.adapter.context.actor.authenticated,false);
  const message=f.doc.querySelector('#order-app-page .account-message-illustrated');
  assert.equal(message.querySelector('h1').textContent,'회원탈퇴가 완료됐어요');
  assert.equal(message.querySelector('p').textContent,'그동안 오더를 이용해 주셔서 감사합니다.');
  assert.doesNotMatch(message.textContent,/로그아웃/);
  await waitFor(()=>message.querySelector('.account-message-art img'));
  const artwork=message.querySelector('img');assert.equal(artwork.alt,'');
  f.doc.querySelector('[data-mf-go="onboarding/guest-1"]').click();
  await waitFor(()=>f.app.snapshot().route.state==='guest-1');await settle();
  await waitFor(()=>f.doc.querySelector('#order-app-page img[data-intro-art]'));
  assert.equal(artwork.src,f.doc.querySelector('#order-app-page img[data-intro-art]').src);
  assert.equal(f.doc.querySelectorAll('#order-single').length,1);assert.equal(f.doc.querySelectorAll('.brand').length,1);
  await f.app.inspectRoute({screen:'onboarding',state:'member-4'});await settle();
  assert.equal(f.app.adapter.fixture.inspect().data.account.state,'ACTIVE');
  assert.ok(f.app.adapter.fixture.inspect().data.purchases.length);
  assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});
test('only the custom reason requires text and the optional feedback draft stays separate',async()=>{
 const f=await setup({screen:'account-settings',state:'withdraw',variant:'email',inspect:'1',
  channel:'11111111-1111-4111-8111-111111111111',artifact:await researchArtifactHash({id:'account-settings/withdraw/email'},390)});
 try{
  const field=name=>f.doc.querySelector('[name=withdraw-'+name+']');
  const fill=(name,value)=>{field(name).value=value;field(name).dispatchEvent(new f.win.Event('input',{bubbles:true}));};
  const start=f.doc.querySelector('[data-withdraw-start]'),note=field('note'),label=note.closest('label');
  fill('phrase','회원탈퇴');assert.equal(start.disabled,true);
  for(const reason of ['service','price','privacy']){
   fill('reason',reason);assert.equal(note.required,false);assert.equal(start.disabled,false);
  }
  fill('note','선택 의견');fill('reason','other');
  assert.equal(note.required,true);assert.equal(note.value,'');assert.equal(start.disabled,true);
  assert.equal(label.querySelector('.sr-only').textContent,'탈퇴 사유 직접 작성 필수');
  assert.equal(label.querySelectorAll('.float-caption b[aria-hidden=true]').length,2);
  fill('note','  ');assert.equal(start.disabled,true);
  fill('note','매장 이전');assert.equal(start.disabled,false);
  fill('reason','service');assert.equal(note.value,'선택 의견');assert.equal(note.required,false);
  assert.equal(label.querySelector('b'),null);assert.equal(label.querySelector('.sr-only').textContent,'남기실 의견 선택');
  fill('reason','other');assert.equal(note.value,'매장 이전');assert.equal(start.disabled,false);
  start.click();assert.equal(f.doc.querySelector('[data-withdraw-dialog]').hidden,false);
  f.doc.querySelector('[data-withdraw-confirm]').click();
  await waitFor(()=>f.app.snapshot().route.state==='closed');
  assert.equal(f.app.adapter.fixture.inspect().data.account.state,'WITHDRAWN');
  assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});
test('PIN management is a protected page and returns to the originating account panel',async()=>{
 const f=await setup({screen:'onboarding',state:'guest-3'});try{
   const query=selector=>f.doc.querySelector(selector);
   await f.app.navigate({screen:'profile',state:'recovery-register-entry'});await settle();
   assert.equal(f.app.snapshot().route.screen,'login');
   assert.equal(f.win.history.state.authReturn.state,'recovery-register-entry');
   assert.equal(query('.quick-pin'),null);
   await f.app.inspectRoute({screen:'profile',state:'account'});await settle();
   const button='[data-action=research-open-pin]';
   assert.equal(query('.quick-pin'),null);
   query(button).click();
   await waitFor(()=>query('#order-app-page .quick-pin'));
   assert.equal(f.app.snapshot().route.kind,'page');
   assert.equal(query('.obm-panel .quick-pin,.product-auth-sheet .quick-pin'),null);
   query('[data-app-back]').click();await waitFor(()=>query(button));await settle();
   assert.equal(f.app.snapshot().route.panel,'profile.account');
   assert.equal(query('.quick-pin'),null);
   for(const state of ['entry','confirm','mismatch','change','delete','ready','pending','registered','failed','unavailable']){
     await f.app.inspectRoute({screen:'profile',state:'recovery-register-'+state});await settle();
     assert.equal(f.app.snapshot().route.kind,'page',state);
     assert.equal(f.app.snapshot().route.panel,null);
     assert.equal(f.doc.querySelectorAll('#order-app-page .quick-pin').length,1);
     assert.equal(query('.obm-panel .quick-pin,.product-auth-sheet .quick-pin'),null);
   }
   assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('recovery returns to the password form without recording email or PIN in navigation',async()=>{
 const f=await setup({screen:'password',state:'request'});try{
   const query=selector=>f.doc.querySelector(selector);
   const address='return@example.invalid',input=query('.product-auth-sheet [name=email]');
   input.value=address;input.dispatchEvent(new f.win.Event('input',{bubbles:true}));
   query('input[value=send-login-code]').click();
   query('.lookup-link').click();query('[data-choose=passkey]').click();
   await waitFor(()=>query('#order-app-page .quick-pin'));await settle();
   assert.equal(f.app.snapshot().route.kind,'page');
   assert.equal(query('dialog[open],.product-auth-sheet .quick-pin'),null);
   assert.doesNotMatch(query('.quick-pin').textContent,/비밀번호 등록|변경|삭제/);
   assert.equal(JSON.stringify(f.win.history.state).includes(address),false);
   assert.equal(f.win.location.href.includes('return%40'),false);
   query('[data-app-back]').click();await waitFor(()=>query('.order-recovery[open]'));await settle();
   assert.equal(query('.quick-pin'),null);
   assert.equal(query('.product-auth-sheet [name=email]').value,address);
   assert.equal(query('input[value=send-login-code]').checked,true);
   assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('an active order blocks withdrawal and preserves the current account',async()=>{
 const f=await setup({screen:'profile',state:'account'});try{
  f.doc.querySelector('[data-action=research-withdraw]').click();await waitFor(()=>f.doc.querySelector('[data-withdraw-form]'));await settle();
  startWithdrawal(f);f.doc.querySelector('[data-withdraw-confirm]').click();
  await waitFor(()=>f.doc.querySelector('[data-withdraw-dialog-status]').textContent.includes('진행 중인 주문'));
  assert.equal(f.app.adapter.fixture.inspect().data.account.state,'ACTIVE');
  assert.equal(f.app.adapter.context.actor.authenticated,true);assert.equal(f.app.snapshot().route.state,'withdraw');
  assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});
test('logout is offered once on profile and returns to the guest home with the account intact',async()=>{
 const f=await reviewAccount('profile-menu');try{
   const before=f.app.adapter.fixture.inspect().data.account;
   assert.equal(f.doc.querySelector('[data-obm-item="profile.connections"]'),null);
   assert.ok(f.doc.querySelector('[data-obm-item="profile.logout"] .account-symbol'));
   f.doc.querySelector('[data-obm-item="profile.logout"]').click();
   await waitFor(()=>f.app.snapshot().route.state==='guest-1');await settle();
   assert.equal(f.app.adapter.context.actor.authenticated,false);
   assert.deepEqual(f.app.adapter.fixture.inspect().data.account,before);
   assert.equal(f.doc.querySelector('[data-app-auth]').hidden,false);
   await f.app.navigate({screen:'account-settings',state:'withdraw'});await settle();
   assert.equal(f.app.snapshot().route.screen,'login');assert.equal(f.doc.querySelector('[data-withdraw-form]'),null);
   assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});
test('simple sign-in removes only the confirmed method and protects the last login',async()=>{
 const f=await reviewAccount();try{
  const account=()=>f.app.adapter.fixture.inspect().data.account;
  assert.equal(f.doc.querySelector('[data-action=research-open-connections],[data-action=research-open-personal],[data-action=research-logout]'),null);
  assert.equal(f.doc.querySelectorAll('.account-provider time').length,3);
  await waitFor(()=>f.doc.querySelector('[data-action=research-disconnect]'));
  const click=selector=>f.doc.querySelector(selector).click();
  click('[data-action=research-disconnect]');click('[data-action=research-disconnect-cancel]');
  assert.equal(account().profile.connections.length,3);
  click('[data-action=research-disconnect]');click('[data-action=research-disconnect-confirm]');
  await waitFor(()=>f.doc.querySelector('.account-connections [role=status]')?.textContent.includes('해제했어요'));
  assert.equal(account().profile.connections.join(','),'naver,google');
  const last={...account(),profile:{...account().profile,emailLogin:false,connections:['google']}};
  await f.app.inspectRoute({screen:'profile',state:'connections',fixture:{data:{account:last}}});await settle();
  assert.equal(f.doc.querySelector('[data-action=research-disconnect]'),null);
  assert.match(f.doc.querySelector('.account-connections').textContent,/유일한 로그인 방법/);
  await assert.rejects(f.app.adapter.request('/account',{action:'disconnect',provider:'google',expectedRevision:last.revision,requestKey:webcrypto.randomUUID()}),/LAST_LOGIN_METHOD/);
  await f.app.navigate({screen:'profile',state:'account'});await settle();
  assert.equal(f.doc.querySelector('[data-action=research-withdraw]'),null);assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('the notification preview has no category picker and opens the exact post in the body',async()=>{
 const f=await reviewAccount('notification');try{
  const preview=f.doc.querySelector('.research-notifications');
  assert.equal(preview.querySelector('select,[role=combobox]'),null);
  const first=preview.querySelector('[data-notification-id]');first.click();
  await waitFor(()=>f.doc.querySelector('#order-app-page article[data-notification-detail]'));
  assert.equal(f.doc.querySelector('#order-app-page article').dataset.notificationDetail,first.dataset.notificationId);
  assert.equal(f.doc.querySelector('.obm-panel').hidden,true);
  assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});
test('an authenticated session shows the same current device from the account and the direct QA route',async()=>{
 for(const direct of [false,true]){
  const f=direct?await setup({screen:'account-settings',state:'sessions',variant:'email',inspect:'1',
   channel:'11111111-1111-4111-8111-111111111111',artifact:await researchArtifactHash({id:'account-settings/sessions/email'},390)}):await reviewAccount();
  try{
   if(!direct)f.doc.querySelector('[data-action=research-devices]').click();
   await waitFor(()=>f.doc.querySelector('.account-device'));
   assert.equal(f.app.snapshot().route.state,'sessions');
   assert.equal(f.doc.querySelector('.account-device span').textContent,'이 기기');
   assert.ok(f.doc.querySelector('.account-device strong').textContent);
   assert.ok(f.doc.querySelector('.account-device small').textContent);
   assert.equal(f.doc.querySelector('.account-devices p'),null);
   assert.deepEqual(f.failures,[]);
  }finally{await f.close();}
 }
});
test('management hides unavailable actions after a role switch, and opens business management in the body',async()=>{
 const f=await reviewAccount('manage');try{
  for(const persona of ['operator','supplier','buyer']){
   await f.app.inspectRoute({screen:'profile',state:'manage',fixture:{persona,authenticated:true}});await settle();
   const item=id=>f.doc.querySelector('[data-obm-item="manage.'+id+'"]');
   assert.equal(item('dashboard').hidden,persona!=='operator');
   assert.equal(item('quotes').hidden,persona!=='buyer');
   assert.equal(item('business').querySelector('.obm-chevron'),null);
   for(const key of ['delivery','payments','quotes','business'])assert.ok(item(key).querySelector('.account-symbol'));
  }
  f.doc.querySelector('[data-obm-item="manage.business"]').click();
  await waitFor(()=>f.doc.querySelector('#order-app-page .mgmt-business'));
  assert.equal(f.app.snapshot().route.kind,'page');assert.equal(f.app.snapshot().route.state,'list');
  assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});
test('management summaries distinguish scheduled and empty deliveries, limit previews and open the relevant body',async()=>{
 const f=await reviewAccount('payment-summary');try{
  const cards=f.doc.querySelectorAll('.account-preview');
  assert.equal(cards.length,2);
  for(const card of cards)assert.equal(card.querySelectorAll('article').length,2);
  assert.equal(cards[1].querySelector('button').textContent,'3건');
  cards[1].querySelector('button').click();await settle();
  assert.equal(f.app.snapshot().route.screen,'payment-settlements');
  assert.equal(f.doc.activeElement,f.doc.querySelectorAll('.mgmt-page>section')[1]);
  await f.app.inspectRoute({screen:'profile',state:'delivery-summary'});await settle();
  assert.equal(f.doc.querySelectorAll('.account-preview article').length,2);
  await f.app.inspectRoute({screen:'profile',state:'delivery-summary',fixture:{data:{purchases:[]}}});await settle();
  assert.match(f.doc.querySelector('.account-preview').textContent,/예정된 납품이 없어요/);
  assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});
test('guest access messages have one clear path back to login',async()=>{
 const f=await reviewAccount('menu');try{
  const markers=new Set();
  for(const [state,title,action] of [['expired','로그인 시간이 만료됐어요','다시 로그인'],['signed-out','로그아웃했어요','다시 로그인'],['oauth-cancel','간편 로그인을 취소했어요','로그인 방법 선택']]){
   await f.app.inspectRoute({screen:'session-access',state});await settle();
   assert.equal(f.doc.querySelector('[data-app-auth]').hidden,false);
   assert.ok(f.doc.querySelector('#order-app-page .account-message [data-mf-go="login/empty"]'));
   const message=f.doc.querySelector('.account-message');
   await waitFor(()=>message.querySelector('.account-message-art img'));
   assert.equal(message.querySelector('h1').textContent,title);
   if(state==='expired')assert.equal(message.querySelector('p').textContent,'계속하려면 다시 로그인해 주세요.');
   assert.equal(message.querySelector('.btn.primary').textContent,action);
   assert.equal(message.querySelector('.account-message-art').getAttribute('aria-hidden'),'true');
   markers.add(message.querySelector('.account-message-art svg path').getAttribute('d'));
  }
  assert.equal(markers.size,3);
  f.doc.querySelector('.account-message [data-mf-go="login/empty"]').click();await settle();
  assert.equal(f.app.snapshot().route.screen,'login');assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});
test('the actual Gooey pass action opens real passes over its parent and direct passes remains a page',async()=>{
 const f=await setup();try{
  await f.app.inspectRoute({screen:'onboarding',state:'member-1'});await settle();
  const parent=f.doc.querySelector('#order-app-page .ob'),header=f.doc.getElementById('order-app-header'),brand=header.querySelector('svg'),instance=f.app.instance;
  const bell=parent.querySelector('[data-action="quick"]');assert.ok(bell);bell.click();
  assert.equal(bell.getAttribute('aria-expanded'),'true');
  const action=parent.querySelector('.pm-gooey-action[aria-label="오더 패스"]');assert.ok(action);action.click();
  const selector='[data-obm-page="manage.research.passes.grid"]';
  await waitFor(()=>f.doc.querySelector(selector+' .research-scene-panel')?.dataset.researchSceneConnection==='connected');await settle();
  const panel=f.doc.querySelector(selector);assert.equal(panel.querySelector('.obm-heading').textContent,'오더 패스');
  assert.equal(f.app.snapshot().route.screen,'passes');assert.equal(f.app.snapshot().route.kind,'account');
  assert.equal(f.app.snapshot().route.panel,'manage.research.passes.grid');assert.equal(f.app.snapshot().route.parent.screen,'onboarding');
  assert.equal(f.app.snapshot().route.parent.state,'member-1');assert.equal(f.doc.querySelector('#order-app-page .ob'),parent);
  assert.equal(f.doc.getElementById('order-app-header'),header);assert.equal(header.querySelector('svg'),brand);assert.equal(f.app.instance,instance);
  assert.ok(panel.querySelector('.pass-stage [data-pass-id] .pass-marks [data-pass-barcode]'));assert.equal(panel.querySelector('[data-open-quote-draft]'),null);
  panel.querySelector('[data-view="deck"]').click();assert.equal(panel.querySelector('[data-view="deck"]').getAttribute('aria-pressed'),'true');
  const purchases=await f.app.adapter.request('/purchases'),roles=await f.app.adapter.roleRequest('/workspace');
  const passTotal=purchases.items.length+roles.quotes.filter(item=>!purchases.items.some(purchase=>purchase.quoteId===item.id)).length;
  assert.equal(passTotal,6,'the retained fixture owns five actual purchase records and one unpurchased quote');
  panel.querySelector('[data-action="deck-next"]').click();assert.equal(panel.querySelector('.deck-position').textContent,'2 / '+passTotal);
  const heading=panel.querySelector('.obm-heading');heading.focus();heading.dispatchEvent(new f.win.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
  await waitFor(()=>f.app.snapshot().route.screen==='onboarding');assert.equal(f.app.snapshot().route.state,'member-1');
  assert.equal(f.doc.querySelector('#order-app-page .ob'),parent);assert.equal(f.doc.getElementById('order-app-header'),header);
  assert.equal(f.doc.querySelector(selector),null);
  await f.app.navigate({screen:'passes',state:'grid'});await settle();
  assert.equal(f.app.snapshot().route.kind,'page');assert.equal(f.app.snapshot().route.parent,null);assert.equal(f.app.snapshot().route.panel,null);
  assert.ok(f.doc.querySelector('#order-app-page .pass-stage'));assert.equal(f.doc.querySelector(selector),null);
  assert.equal(f.doc.getElementById('order-app-header'),header);assert.equal(header.querySelector('svg'),brand);assert.equal(f.app.instance,instance);
  assert.equal(f.doc.querySelectorAll('#order-single').length,1);assert.equal(f.doc.querySelectorAll('.brand').length,1);assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('authentication keeps the quote parent while internal signup and dismissal update the actual app route',async()=>{
 const f=await setup();try{
  await f.app.navigate({screen:'q1',mode:'simple'});await settle();
  const parent=f.doc.querySelector('#order-app-quote #app');
  await f.app.navigate({screen:'login',state:'empty'});await settle();
  const overlay=f.doc.querySelector('[data-product-auth-sheet]'),dim=overlay.querySelector('.sheet-dim');
  const signup=[...overlay.querySelectorAll('button,a')].find(node=>node.textContent.trim()==='회원가입');assert.ok(signup);
  signup.click();await waitFor(()=>f.app.snapshot().route.screen==='signup');
  assert.equal(f.doc.querySelector('#order-app-quote #app'),parent);assert.equal(f.doc.querySelector('[data-product-auth-sheet] .sheet-dim'),dim);
  overlay.querySelector('input').focus();overlay.querySelector('input').dispatchEvent(new f.win.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
  await waitFor(()=>!f.doc.querySelector('[data-product-auth-sheet]'));
  assert.equal(f.app.snapshot().route.screen,'q1');assert.equal(f.doc.querySelector('#order-app-quote #app'),parent);
  assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('saved quote panel reuses the scoped buyer workspace and opens the selected pass over its original list',async()=>{
 const f=await setup();try{
  await f.app.inspectRoute({screen:'onboarding',state:'member-4'});
  const calls=[],read=f.app.adapter.roleRequest;
  f.app.adapter.roleRequest=async(...args)=>{
    calls.push(args.slice(0,2));
    const source=await read(...args);
    return {...source,quotes:[{...source.quotes[0],id:'scoped-quote',productName:'사업장별 견적',total:'13900',expires_at:'2099-01-01T00:00:00Z'}]};
  };
  await f.app.navigate({screen:'saved-quote',state:'list'});
  await waitFor(()=>f.doc.querySelector('[data-saved-pass=active]'));
  const instance=f.app.instance,header=f.doc.getElementById('order-app-header');
  assert.equal(f.doc.querySelector('[data-draft-source]').dataset.draftSource,'regular-stored-payload');
  assert.equal(f.doc.querySelectorAll('[data-open-quote-draft]').length,0);
  assert.deepEqual(calls,[['/workspace',null]]);
  const card=f.doc.querySelector('[data-saved-pass=active]');card.focus();card.click();
  const dialog=f.doc.querySelector('dialog[open]'),pass=dialog.querySelector('.oq-previous-pass');
  assert.equal(pass.dataset.side,'front');
  pass.querySelector('.oq-pass-flip').click();assert.equal(pass.dataset.side,'back');
  assert.match(pass.querySelector('.oq-pass-lines').textContent,/사업장별 견적/);
  assert.match(pass.querySelector('.oq-pass-value').textContent,/13,900/);
  assert.equal(await f.app.navigate({screen:'onboarding',state:'member-4'}),false);
  assert.ok(dialog.open);
  dialog.dispatchEvent(new f.win.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  assert.equal(f.doc.activeElement,card);
  assert.equal(f.app.snapshot().route.screen,'saved-quote');assert.equal(f.app.instance,instance);
  assert.equal(f.doc.getElementById('order-app-header'),header);assert.equal(f.doc.querySelectorAll('iframe').length,0);assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('direct saved quote URLs keep the selected panel through startup and history normalization',async()=>{
 for(const state of ['expired','empty','denied']){
  const f=await setup({screen:'saved-quote',state});try{
   await waitFor(()=>f.doc.querySelector('.research-saved-quote-panel')?.dataset.savedState===state);
   assert.equal(f.app.snapshot().route.state,state);
   assert.equal(f.doc.querySelector('[data-saved-pass=active],[data-open-quote-draft]'),null);
   assert.equal(f.doc.querySelectorAll('[data-saved-pass=expired]').length,state==='expired'?3:0);
   assert.equal(f.win.history.state.route.panel,'manage.research.saved-quote.'+state);
   assert.deepEqual(f.failures,[]);
  }finally{await f.close();}
 }
});

test('saved quotes present separate current and expired lists, no rows in empty or denied, and preserve previous URLs',async()=>{
 const f=await setup();try{
  const inspect=async state=>{await f.app.inspectRoute({screen:'saved-quote',state});await settle();};
  const panel=()=>f.doc.querySelector('.research-saved-quote-panel');
  for(const state of ['detail','previous']){
   await inspect(state);
   assert.equal(f.app.snapshot().route.state,'list');
   assert.equal(panel().querySelectorAll('[data-saved-pass=active]').length,2);
   assert.equal(panel().querySelector('[data-saved-pass=expired]'),null);
   assert.doesNotMatch(panel().textContent,/최근 작성 견적|마지막으로 저장한 내용|새로 시작하기/);
  }
  const sharedArrow=button=>assert.equal(button.querySelectorAll('.obm-chevron .order-arrow-direction[data-direction=right] .t-learn-arm').length,2);
  const origin=panel(),archive=origin.querySelector('[data-open-expired-passes]');
  sharedArrow(archive);sharedArrow(origin.querySelector('[data-saved-pass=active]'));
  archive.focus();archive.click();
  await waitFor(()=>panel()?.dataset.savedState==='expired');
  assert.equal(f.app.snapshot().route.state,'expired');assert.equal(new URL(f.win.location).searchParams.get('state'),'expired');
  assert.equal(panel().querySelectorAll('[data-saved-pass=expired]').length,3);
  assert.equal(panel().querySelector('.sq-number').textContent,'4개');
  const showAll=panel().querySelector('[data-open-all-passes=expired]');sharedArrow(showAll);
  showAll.focus();showAll.click();
  const all=panel().querySelector('.sq-all[open]');
  assert.equal(all.querySelectorAll('[data-saved-pass=expired]').length,4);
  const search=all.querySelector('.sq-search');search.value='왕란';search.dispatchEvent(new f.win.Event('input'));
  assert.equal(all.querySelectorAll('.sq-entry:not([hidden])').length,1);
  const found=all.querySelector('.sq-entry:not([hidden]) button');found.focus();found.click();
  assert.equal(panel().querySelector('.oq-pass-status').textContent,'만료');
  panel().querySelector('.oq-pass-close').click();
  assert.equal(f.doc.activeElement,found);assert.equal(search.value,'왕란');
  all.dispatchEvent(new f.win.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  assert.equal(f.doc.activeElement,showAll);assert.equal(panel().querySelector('dialog'),null);
  assert.equal(panel().querySelector('[data-saved-pass=active],.sq-total,[data-open-quote-draft]'),null);
  panel().querySelector('[data-saved-pass]').click();
  assert.equal(panel().querySelector('.oq-pass-status').textContent,'만료');
  panel().querySelector('.oq-pass-close').click();
  f.doc.querySelector('[data-obm-back]').click();await waitFor(()=>panel()===origin);
  assert.equal(f.app.snapshot().route.state,'list');
  for(const state of ['empty','denied']){
   await inspect(state);assert.equal(panel().dataset.savedState,state);
   assert.equal(panel().querySelector('[data-saved-pass],[data-open-quote-draft],[data-open-expired-passes],.sq-list'),null);
   assert.match(panel().textContent,state==='empty'?/아직 오더 패스가 없어요/:/권한이 없어요/);
   if(state==='empty')assert.equal(panel().querySelector('.sq-copy'),null);
   panel().querySelector('.sq-action').click();
   await waitFor(()=>f.app.snapshot().route.screen===(state==='empty'?'onboarding':'account-settings'));
  }
  assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('actual regular accordion controls update the app route without creating a new quote workspace',async()=>{
 const f=await setup();try{
  await f.app.navigate({screen:'q1',mode:'simple'});const parent=f.doc.querySelector('#order-app-quote #app');
  for(const [field,value] of [['housing','1'],['size','대란'],['pack','30']]){f.doc.querySelector(`[data-pick="${field}"][data-value="${value}"]`).click();await settle();}
  await waitFor(()=>f.app.snapshot().quote?.lines?.[0]?.pack==='30');
  f.doc.querySelector('.accordion-trigger[data-open="q2"]').click();await waitFor(()=>f.app.snapshot().route.screen==='q2');
  assert.equal(f.doc.querySelector('#order-app-quote #app'),parent);assert.equal(f.app.snapshot().quote.lines[0].pack,'30');assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('cancelled navigation preserves an unsaved business editor inside the actual app',async()=>{
 const f=await setup();try{
  await f.app.inspectRoute({screen:'store-settings',state:'add'});await waitFor(()=>f.doc.querySelector('[data-business-ref="business-name"]'));
  const name=f.doc.querySelector('[data-business-ref="business-name"]');name.value='입력 보존 검사';name.dispatchEvent(new f.win.Event('input',{bubbles:true}));
  const moving=f.app.navigate({screen:'passes',state:'grid'});await waitFor(()=>f.doc.querySelector('[data-action="research-business-cancel"]'));
  f.doc.querySelector('[data-action="research-business-cancel"]').click();await moving;
  assert.equal(f.doc.querySelector('[data-business-ref="business-name"]'),name);assert.equal(name.value,'입력 보존 검사');assert.equal(f.app.snapshot().route.screen,'store-settings');
  const approved=f.app.navigate({screen:'passes',state:'grid'});await waitFor(()=>f.doc.querySelector('[data-action="research-business-confirm"]'));
  f.doc.querySelector('[data-action="research-business-confirm"]').click();await approved;
  assert.equal(f.app.snapshot().route.screen,'passes');assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('QA empty and loading scenarios remain selectable without erasing the research session data',async()=>{
 const f=await setup();try{
  await f.app.inspectRoute({screen:'store-purchase',state:'select'});await settle();
  const offers=f.app.adapter.fixture.inspect().data.offers;
  await f.app.inspectRoute({screen:'store-purchase',state:'qa-empty'});await settle();
  assert.equal(f.app.adapter.fixture.inspect().data.offers.length,0);
  await f.app.inspectRoute({screen:'store-purchase',state:'qa-loading'});await settle();
  assert.equal(f.app.adapter.fixture.inspect().controls.scenario,'loading');
  await f.app.inspectRoute({screen:'store-purchase',state:'select'});await settle();
  assert.equal(f.app.adapter.fixture.inspect().controls.scenario,'normal');
  assert.deepEqual(f.app.adapter.fixture.inspect().data.offers,offers);
  assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('receipt inspection configures the real operator workflow after a buyer scene',async()=>{
 const f=await setup();try{
  await f.app.inspectRoute({screen:'store-purchase',state:'select'});await settle();
  assert.equal(f.app.adapter.fixture.inspect().controls.persona,'buyer');
  const header=f.doc.getElementById('order-app-header');
  await f.app.inspectRoute({screen:'receipt',state:'default'});await settle();
  const state=f.app.adapter.fixture.inspect();
  assert.equal(state.controls.persona,'operator');assert.equal(state.controls.authenticated,true);
  assert.ok(state.calls.some(call=>call.path==='/receipt-options'&&call.status===200));
  assert.equal(state.calls.some(call=>call.path==='/receipt-options'&&call.status===403),false);
  assert.equal(f.doc.querySelector('button[data-label="영수증 발급"]').disabled,false);
  assert.equal(f.doc.getElementById('order-app-header'),header);assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('every current page group composes under one retained application header',async()=>{
 const f=await setup(),rows=[...new Map(catalog.filter(row=>isResearchRow(row)&&researchRoute(row).kind==='page').map(row=>[row.screen,row])).values()];
 try{
  const header=f.doc.getElementById('order-app-header'),brand=header.querySelector('svg');
  for(const row of rows){
   try{await f.app.inspectRoute({screen:row.screen,state:row.state,variant:row.variant});await settle();}catch(error){throw new Error(row.id+': '+error.message,{cause:error});}
   assert.equal(f.doc.getElementById('order-app-header'),header,row.id);
   assert.equal(header.querySelector('svg'),brand,row.id);
   assert.equal(f.doc.querySelectorAll('#order-single').length,1,row.id);
   assert.equal(f.doc.querySelectorAll('.brand').length,1,row.id);
  }
  assert.deepEqual(f.failures,[]);assert.ok(rows.length>35);
 }finally{await f.close();}
});

test('every MVP product family has a route in the same app, including campaign and pricing state owners',async()=>{
 const rows=await listResearchRows(),families=new Set(rows.map(row=>row.screen));
 for(const screen of mvpScreens)if(!['common','component-library','quote-review'].includes(screen))assert.ok(families.has(screen),'Missing MVP product family: '+screen);
 assert.equal(families.has('quote-review'),false);assert.equal(researchRoute({screen:'quote-review'}).screen,'q2');
 assert.deepEqual(rows.filter(row=>row.screen==='admin-campaigns').map(row=>row.state).sort(),['approved','denied','more','normal','reviewing']);
 assert.deepEqual(rows.filter(row=>row.screen==='price-workspace').map(row=>row.state).sort(),['classification','consumer-products','costs','delivery','empty','error','guest','loading','store-products']);
 assert.equal(researchRoute({screen:'admin-campaigns'}).state,'normal');
 assert.equal(researchRoute({screen:'pricing-r3'}).kind,'pricing');
 assert.equal(researchRoute({screen:'pricing-r3'}).state,'costs');
 assert.equal(rows.filter(row=>['common','component-library'].includes(row.screen)).length,0);
 assert.equal(rows.filter(row=>row.phase==='future'&&row.screen!=='admin-campaigns').length,0);
});

test('the original price editor retains its draft, menu and common header through auth and campaign routes',async()=>{
 const f=await setup({screen:'price-workspace',state:'costs'});try{
  await waitFor(()=>f.app.priceWorkspace?.workspace?.read());
  const price=f.app.priceWorkspace,owner=f.doc.getElementById('price-workspace-app'),header=f.doc.getElementById('order-app-header'),brand=header.querySelector('svg'),transport=price.transport;
  const raw=owner.querySelector('[data-cost="raw"]');assert.ok(raw);raw.focus();raw.value='6132';raw.dispatchEvent(new f.win.InputEvent('input',{bubbles:true,inputType:'insertText',data:'6132'}));
  assert.equal(price.snapshot().model.dirty,true);
  owner.querySelector('[data-section="products"]').click();await waitFor(()=>f.app.snapshot().route.state==='store-products');
  owner.querySelector('[data-product-audience="consumer"]').click();await waitFor(()=>f.app.snapshot().route.state==='consumer-products');
  const document=JSON.stringify(price.workspace.read());
  await f.app.navigate({screen:'signup',state:'empty'});await settle();
  assert.equal(f.doc.getElementById('order-app-pricing').inert,true);assert.equal(f.doc.getElementById('price-workspace-app'),owner);
  f.doc.querySelector('.product-auth-sheet [name="email"]').dispatchEvent(new f.win.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  await waitFor(()=>f.app.snapshot().route.kind==='pricing');assert.equal(f.app.snapshot().route.state,'consumer-products');
  await f.app.navigate({screen:'admin-campaigns'});assert.equal(f.app.snapshot().route.state,'normal');assert.equal(f.doc.getElementById('order-app-pricing').hidden,true);
  const more=f.doc.querySelector('#order-app-page [data-action="more"]');assert.ok(more);more.click();await waitFor(()=>f.app.snapshot().route.state==='more');
  await f.app.navigate({screen:'pricing-r3'});
  assert.equal(f.app.snapshot().route.state,'consumer-products');assert.equal(f.app.priceWorkspace,price);assert.equal(price.transport,transport);
  assert.equal(f.doc.getElementById('price-workspace-app'),owner);assert.equal(JSON.stringify(price.workspace.read()),document);
  assert.equal(f.doc.getElementById('order-app-header'),header);assert.equal(header.querySelector('svg'),brand);assert.equal(f.doc.querySelectorAll('#order-app-header').length,1);
  assert.equal(f.doc.querySelectorAll('#order-single').length,1);assert.equal(f.doc.querySelectorAll('iframe').length,0);
  assert.equal(await f.app.inspectRoute({screen:'price-workspace',state:'empty'}),false,'a QA reset must not discard the original unsaved draft');
  assert.equal(f.app.snapshot().route.state,'consumer-products');assert.equal(JSON.stringify(price.workspace.read()),document);assert.equal(price.snapshot().model.dirty,true);
  assert.equal(await f.app.inspectRoute({screen:'admin-campaigns',state:'normal'}),false,'a QA family selection must preserve the active unsaved price draft');
  assert.equal(f.app.snapshot().route.screen,'price-workspace');assert.equal(f.app.snapshot().route.state,'consumer-products');
  assert.equal(f.doc.getElementById('order-app-pricing').hidden,false);assert.equal(f.doc.getElementById('price-workspace-app'),owner);assert.equal(JSON.stringify(price.workspace.read()),document);
  assert.match(f.doc.getElementById('order-app-status').textContent,/미저장 변경/);assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('price loading is a live app owner and QA completion reaches its canonical transport without blocking inspection',async()=>{
 const f=await setup({screen:'price-workspace',state:'loading'});let review;
 try{
  const price=f.app.priceWorkspace,owner=f.doc.getElementById('order-app-pricing'),header=f.doc.getElementById('order-app-header');
  assert.equal(price.workspace.read(),null);assert.ok(price.snapshot().pendingRequests>0);
  review=await attachTestReview(f);review.send('motionScenario',{mode:'complete'});
  await waitFor(()=>price.workspace.read()&&price.snapshot().pendingRequests===0);
  assert.equal(price.transport.inspect().mode,'qa-memory');assert.equal(f.app.priceWorkspace,price);assert.equal(f.doc.getElementById('order-app-pricing'),owner);assert.equal(f.doc.getElementById('order-app-header'),header);
  assert.equal(f.doc.querySelectorAll('#price-workspace-app').length,1);assert.deepEqual(f.failures,[]);
 }finally{review?.bridge.dispose();await f.close();}
});

test('a failed price module leaves the active page intact and a new request can mount the canonical editor',async()=>{
 const f=await setup();try{
  const before=f.app.snapshot().route,parent=f.doc.getElementById('order-app-page').firstElementChild,header=f.doc.getElementById('order-app-header'),load=f.environment.priceWorkspace.loadModule;
  f.environment.priceWorkspace.loadModule=async()=>{throw Error('CONTROLLED_ASSET_UNAVAILABLE');};
  assert.equal(await f.app.navigate({screen:'price-workspace'}),false);
  assert.deepEqual(f.app.snapshot().route,before);assert.deepEqual(f.app.snapshot().pageRoute,before);
  assert.equal(f.app.priceWorkspace,null);assert.equal(f.doc.getElementById('order-app-page').firstElementChild,parent);
  assert.equal(f.doc.getElementById('order-app-page').hidden,false);assert.equal(f.doc.getElementById('order-app-pricing').hidden,true);
  assert.equal(f.doc.querySelector('#price-workspace-app'),null);assert.match(f.doc.getElementById('order-app-status').textContent,/단가표를 불러오지 못했어요/);
  f.environment.priceWorkspace.loadModule=load;
  assert.equal(await f.app.navigate({screen:'price-workspace'}),true);await waitFor(()=>f.app.priceWorkspace.workspace.read());
  assert.equal(f.app.snapshot().route.kind,'pricing');assert.equal(f.doc.getElementById('order-app-header'),header);assert.equal(f.doc.querySelectorAll('#price-workspace-app').length,1);assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('QA cannot hide a live price editor dialog by selecting another product family',async()=>{
 const f=await setup({screen:'price-workspace',state:'costs'});try{
  await waitFor(()=>f.app.priceWorkspace.workspace.read());
  const control=f.app.priceWorkspace,document=JSON.stringify(control.workspace.read()),route=f.app.snapshot().route;
  f.doc.querySelector('#price-workspace-app [data-action="add-range"]').click();await settle();
  const modal=f.doc.querySelector('#pw-workspace-dialog');assert.ok(modal?.open);assert.ok(control.modal.activeIds.length);
  assert.equal(await f.app.inspectRoute({screen:'admin-campaigns',state:'normal'}),false);
  assert.deepEqual(f.app.snapshot().route,route);assert.equal(f.doc.getElementById('order-app-pricing').hidden,false);assert.equal(modal.open,true);
  assert.equal(JSON.stringify(control.workspace.read()),document);assert.match(f.doc.getElementById('order-app-status').textContent,/편집 창이나 저장 작업/);
  control.modal.close(modal,{immediate:true});await settle();
  assert.equal(await f.app.navigate({screen:'admin-campaigns'}),true);assert.equal(f.app.snapshot().route.screen,'admin-campaigns');assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('a closed Order menu preserves a live email pin across blur, outside pointerdown and location restore',async()=>{
 const f=await setup({screen:'login',state:'empty',variant:'email'});let review;
 try{
  const input=f.doc.querySelector('.product-auth-sheet input[name=email]'),menu=f.doc.getElementById('research-order-menu');
  assert.ok(input);assert.equal(menu.hidden,true);
  // JSDOM has no layout. Only the input hit/rect uses a fixed fixture; the
  // served product, focus handlers, point capture and inspector index are real.
  const rect=new f.win.DOMRect(f.win.innerWidth/2-100,f.win.innerHeight/2-30,200,60);
  input.getBoundingClientRect=()=>rect;input.getClientRects=()=>[rect];f.doc.elementFromPoint=()=>input;
  input.focus();review=await attachTestReview(f);
  const veil=f.doc.getElementById('r3-veil'),paint=()=>new Promise(resolve=>f.win.requestAnimationFrame(()=>f.win.requestAnimationFrame(resolve)));
  const capture=()=>{
    review.send('mode',true);
    const count=review.messages.filter(x=>x.message.type==='point').length;
    veil.dispatchEvent(new f.win.MouseEvent('click',{button:0,clientX:rect.x+rect.width/2,clientY:rect.y+rect.height/2,bubbles:true,cancelable:true}));
    const points=review.messages.filter(x=>x.message.type==='point');assert.equal(points.length,count+1);
    review.send('mode',false);return points.at(-1).message.payload;
  };
  const anchor=capture(),original=JSON.stringify(anchor),word=f.doc.querySelector('#order-app-header .brand-word'),text=word.firstChild;
  assert.notEqual(anchor.id,'screen');assert.equal(input.closest('.field').classList.contains('is-focused'),false);
  review.send('pins',[{id:'current-email',anchor,ordinal:1}]);await paint();
  assert.equal(f.doc.querySelectorAll('#r3-pins .r3-pin').length,1);
  // Closing the hidden selector must leave the retained label untouched,
  // so an unrelated pointer cannot reindex the blurred email's ancestors.
  f.doc.body.dispatchEvent(new f.win.MouseEvent('pointerdown',{bubbles:true,button:0}));await paint();
  assert.equal(f.doc.querySelectorAll('#r3-pins .r3-pin').length,1,'an outside pointer must retain the current email marker');
  assert.equal(word.firstChild,text,'closing an already closed selector preserves its original wordmark node');
  assert.equal(menu.hidden,true);assert.equal(f.doc.querySelector('#order-single input[name=email]'),input);
  assert.equal(capture().id,anchor.id,'the same element keeps its captured identity after an unrelated pointerdown');await paint();
  review.send('restore',anchor);await waitFor(()=>f.doc.activeElement===input);await paint();
  assert.equal(f.doc.querySelectorAll('#r3-pins .r3-pin').length,1);
  assert.deepEqual([...review.messages.filter(x=>x.message.type==='missing').at(-1).message.payload.ids],[]);
  assert.equal(JSON.stringify(anchor),original);assert.deepEqual(f.failures,[]);
 }finally{review?.bridge.dispose();await f.close();}
});


test('only the explicit closed-login review shows an authenticated return, while ordinary cancel stays guest',async()=>{
 const f=await setup({screen:'onboarding',state:'guest-3'});
 try{
  await f.app.navigate({screen:'login',state:'empty'});await settle();
  f.doc.querySelector('.product-auth-sheet .sheet-dim').click();
  await waitFor(()=>f.win.history.state?.route?.state==='guest-3'&&f.app.snapshot().route.state==='guest-3');
  assert.equal(f.app.snapshot().pageRoute.state,'guest-3');assert.ok(f.doc.querySelector('[data-action="open-login"],[data-mf-go="login/empty"]'));
  await f.app.inspectRoute({screen:'login',state:'closed'});await settle();
  assert.equal(f.app.snapshot().route.screen,'login',JSON.stringify(f.app.snapshot()));assert.equal(f.app.snapshot().route.state,'closed');
  assert.equal(f.app.snapshot().pageRoute.state,'member-4');assert.equal(f.doc.querySelector('.product-auth-sheet'),null);
  assert.equal(f.doc.querySelector('[data-action="open-login"],[data-mf-go="login/empty"]'),null);assert.equal(f.doc.querySelector('.research-order-trigger').disabled,false);assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('locked quote keeps the correct parent through signup cancellation and the business verification return',async()=>{
 const f=await setup({screen:'quote-result',state:'locked-guest'});
 try{
  const page=f.doc.getElementById('order-app-page');
  assert.equal(f.app.adapter.context.actor.authenticated,false);
  page.querySelector('.oq-lock-primary').click();await waitFor(()=>f.app.snapshot().route.screen==='signup');
  assert.equal(f.win.history.state.quoteVerification.source,'preview');
  f.doc.querySelector('.product-auth-sheet .sheet-dim').click();
  await waitFor(()=>f.app.snapshot().route.state==='locked-guest');
  assert.equal(page.querySelector('.oq-lock-primary').textContent,'사업장 회원가입');
  assert.equal(f.win.history.state.quoteVerification,undefined);
  page.querySelector('.oq-lock-consult').click();await waitFor(()=>f.app.snapshot().route.screen==='login');
  assert.equal(f.app.snapshot().route.parent.state,'locked-guest');
  assert.equal(f.doc.querySelector('.functional-drawer'),null);
  f.doc.querySelector('.product-auth-sheet .sheet-dim').click();
  await waitFor(()=>f.app.snapshot().route.state==='locked-guest');
  await f.app.inspectRoute({screen:'quote-result',state:'locked'});
  assert.equal(f.app.adapter.context.actor.authenticated,true);
  page.querySelector('.oq-lock-primary').click();await waitFor(()=>f.app.snapshot().pageRoute.screen==='business');
  f.win.history.back();await waitFor(()=>f.app.snapshot().pageRoute.screen==='quote-result');
  f.win.history.forward();await waitFor(()=>f.app.snapshot().pageRoute.screen==='business');
  f.doc.querySelector('[data-app-back]').click();await waitFor(()=>f.app.snapshot().pageRoute.screen==='quote-result');
  assert.equal(f.app.snapshot().route.state,'locked');
  assert.equal(page.querySelector('.oq-lock-primary').textContent,'사업장 인증하기');
  assert.ok(!page.querySelector('.oq-series,.oq-card-copy'));
  assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('confirmed signup from a locked guest quote continues to verification and returns to the locked member quote',async()=>{
 const f=await setup({screen:'quote-result',state:'locked-guest'},(environment,win)=>{
  // Exercise the frozen build's reference within its own verified lifetime.
  // Expiry and the current service transport are exercised separately.
  environment.regular.now=()=>Date.parse(regularIanaReference.manifest.collectedAt);
  // Resolve the test domain locally. Keep the real syntax, domain and form checks.
  environment.regular.fetcher=async(url,settings)=>{
   const request=new URL(url);
   if(request.pathname!=='/dns-query')return win.fetch(url,settings);
   const name=request.searchParams.get('name'),kind=request.searchParams.get('type'),type={MX:15,A:1,AAAA:28}[kind];
   const data={MX:'10 mail.example.com.',A:'192.0.2.10',AAAA:'2001:db8::10'}[kind];
   return Response.json({Status:0,Question:[{name,type}],Answer:[{name,type,data,TTL:60}]});
  };
  environment.regular.dns={provider:'cloudflare',retries:0};
 });try{
  const calls=[];
  f.environment.auth={async perform(action){
    calls.push(action);
    if(action==='verify-otp')f.app.adapter.fixture.releasePending({authenticated:true,persona:'buyer'});
    return {confirmed:true};
  }};
  f.doc.querySelector('.oq-lock-primary').click();
  await waitFor(()=>f.doc.querySelector('.product-auth-sheet [data-action=submit-signup]'));
  assert.equal(f.doc.querySelectorAll('.product-auth-sheet input[autocomplete=new-password]').length,1);
  assert.equal(f.doc.querySelector('.product-auth-sheet [name=password-confirm]'),null);
  for(const [name,value] of [['email','qa@example.com'],['password','ExampleOnly!2026']]){
    const input=f.doc.querySelector('.product-auth-sheet [name="'+name+'"]');
    input.value=value;input.dispatchEvent(new f.win.Event('input',{bubbles:true}));
  }
  f.doc.querySelector('[name=required-consent]').click();
  assert.equal(f.doc.querySelector('[name=privacy-ack]').checked,false);
  f.doc.querySelector('[name=privacy-ack]').click();
  f.doc.querySelector('[data-action=submit-signup]').click();
  f.doc.querySelector('[data-action=skip-notices]').click();
  await waitFor(()=>f.doc.querySelector('[data-action=open-otp]'));
  f.doc.querySelector('[data-action=open-otp]').click();
  await waitFor(()=>f.doc.querySelector('.otp-digit'));
  for(const input of f.doc.querySelectorAll('.otp-digit')){input.value='1';input.dispatchEvent(new f.win.Event('input',{bubbles:true}));}
  f.doc.querySelector('[data-action=verify-otp]').click();
  await waitFor(()=>f.app.snapshot().pageRoute.screen==='business');
  assert.deepEqual(calls,['submit-signup','verify-otp']);
  f.doc.querySelector('[data-app-back]').click();
  await waitFor(()=>f.app.snapshot().pageRoute.screen==='quote-result');
  assert.equal(f.app.snapshot().route.state,'locked');assert.equal(f.doc.querySelector('.oq-lock-primary').textContent,'사업장 인증하기');
 }finally{await f.close();}
});

test('an issued quote deep link and its verification return always read the same scoped snapshot',async()=>{
 const id='qa-issued-return',reads=[];let allowed=false;
 const f=await setup({screen:'quote-result',state:'saving'},(environment,win)=>{
   win.history.replaceState(null,'','/ia?view=research-r3&screen=quote-result&state=saving&quote='+id);
   const create=environment.createAdapter;
   environment.createAdapter=async options=>{
     const adapter=await create(options);
     adapter.priceRequest=async path=>{
       reads.push(path);
       if(path==='/quote-preview?id='+id)return {preview:{band:'wide',direction:'lower'}};
       if(!allowed)throw Object.assign(Error('ACCESS_REQUIRED'),{status:403});
       return {id,status:'ISSUED',expiresAt:new Date(Date.now()+86400000).toISOString(),issuedAt:new Date().toISOString(),
         response:{status:'OK',completion:'COMPLETE',quotes:[{currency:'KRW',total:{minorUnits:'738241',decimal:'738241',scale:0},comparisonEligibility:'INELIGIBLE'}]}};
     };
     return adapter;
   };
 });
 try{
   const receipt=f.doc.querySelector('#order-app-quote #receipt');
   await waitFor(()=>receipt.querySelector('.oq-lock-primary'));
   await waitFor(()=>receipt.querySelector('.oq-lock-heading h2')?.textContent==='최저가를 찾았어요!');
   assert.equal(receipt.innerHTML.includes('738241'),false);
   assert.equal(receipt.textContent.includes('738,241'),false);assert.equal(f.doc.querySelector('[data-review-result]'),null);
   receipt.querySelector('.oq-lock-primary').click();await waitFor(()=>f.app.snapshot().pageRoute.screen==='business');
   allowed=true;f.doc.querySelector('[data-app-back]').click();
   await waitFor(()=>receipt.textContent.includes('738,241'));
   assert.equal(f.app.snapshot().pageRoute.screen,'quote-result');assert.equal(new URL(f.win.location.href).searchParams.get('quote'),id);
   assert.ok(reads.filter(path=>path==='/quote?id='+id+'&history=graph').length>=2);
   assert.ok(reads.includes('/quote-preview?id='+id));
   assert.ok(reads.every(path=>path==='/quote?id='+id+'&history=graph'||path==='/quote-preview?id='+id));
   f.doc.querySelector('#order-app-quote #result-edit').click();
   await waitFor(()=>f.doc.querySelector('#page-form.active'));
   const editor=new URL(f.win.location.href);
   assert.equal(editor.searchParams.has('quote'),false);
   assert.equal(editor.searchParams.get('screen'),'q1');
   assert.equal(f.app.snapshot().pageRoute.screen,'q1');
   assert.equal(f.win.history.state.route.screen,'q1');
 }finally{await f.close();}
});

test('the admin navigation opens the icon index and its real usage-state links',async()=>{
  const f=await setup({screen:'admin-overview',state:'normal'});
  try{
    const nav=f.doc.querySelector('[aria-label="관리자 메뉴"] [data-op-route="admin-icon-library"]');
    assert.ok(nav);nav.click();
    await waitFor(()=>f.doc.querySelector('.admin-icon-usage select'));
    const owner=f.doc.querySelector('.admin-icon-usage'),select=owner.querySelector('select');
    assert.equal(f.app.snapshot().route.screen,'admin-icon-library');assert.equal(select.value,'empty-ticket');
    const empty=owner.querySelector('[data-icon-uses="empty-ticket"]');
    assert.match(empty.textContent,/최저가 알아보기/);assert.match(empty.textContent,/F06/);
    const link=empty.querySelector('a');assert.equal(link.textContent,'내역 없음');
    assert.equal(new URL(link.href).searchParams.get('screen'),'passes/empty/email');
    select.value='quote-lock';select.dispatchEvent(new f.win.Event('change'));
    assert.equal(empty.hidden,true);
    const lock=owner.querySelector('[data-icon-uses="quote-lock"]');assert.equal(lock.hidden,false);
    assert.deepEqual([...lock.querySelectorAll('a')].map(a=>new URL(a.href).searchParams.get('screen')),['quote-result/locked/email','quote-result/locked-guest/email']);
    assert.deepEqual(f.failures,[]);
  }finally{await f.close();}
});

test('a complete authorized zero-offer snapshot uses the recoverable error page, never the 403 lock',async()=>{
 const {signedWorkspace,issueExampleQuote}=await import('./r3-business-identities.fixture.mjs');
 const fixture=signedWorkspace(),id=await issueExampleQuote(fixture);
 // An immutable, isolated zero-offer record exercises the normal API reader.
 // This is not a claim that every current pricing policy can issue such a row.
 const row=fixture.db.prepare('SELECT * FROM r3_price_quote WHERE id=?').get(id);
 const result=JSON.parse(row.result_json);
 result.quotes=[];result.coverage.validQuoteCount=0;
 const fields=Object.keys(row);
 fixture.db.prepare('INSERT INTO r3_price_quote('+fields.join(',')+') VALUES('+fields.map(()=>'?').join(',')+')')
   .run(...Object.values({...row,id:'zero-result',request_key:'empty-result-key',result_json:JSON.stringify(result)}));
 const f=await setup({screen:'quote-result',state:'saving'},(environment,win)=>{
   win.history.replaceState(null,'','/ia?view=research-r3&screen=quote-result&state=saving&quote=zero-result');
   const create=environment.createAdapter;
   environment.createAdapter=async options=>{
     const adapter=await create(options);
     adapter.priceRequest=async path=>{
       assert.equal(path,'/quote?id=zero-result&history=graph');
       const response=await fixture.request('buyer','/api/ia/r3-price'+path);
       assert.equal(response.status,200);return response.json();
     };
     return adapter;
   };
 });
 try{
   const receipt=f.doc.querySelector('#order-app-quote #receipt');
   await waitFor(()=>receipt.querySelector('[data-state=no-offer]'));
   assert.match(receipt.textContent,/길을 잃으셨나요/);
   assert.equal(receipt.querySelectorAll('.oq-series:not([hidden])').length,0);
   receipt.querySelector('[data-action=back]').click();await settle();
   assert.equal(f.app.snapshot().route.screen,'q1');
   assert.equal(new URL(f.win.location.href).searchParams.has('quote'),false);
   assert.equal(f.doc.querySelector('#page-form').hidden,false);
 }finally{await f.close();fixture.db.close();}
});

test('retained Quick menu keeps the notification bell when switching between buyer, supplier and campaign',async()=>{
 const f=await setup();try{
  const inspect=async persona=>{await f.app.inspectRoute({screen:'onboarding',state:'member-3',fixture:{persona}});await settle();};
  const actions=()=>Array.from(f.doc.querySelectorAll('.pm-gooey-action'),b=>b.dataset.productGooeyAction);
  await inspect('buyer');const trigger=f.doc.querySelector('.pm-gooey-trigger');
  const bell=trigger.querySelector('svg.ob-notice-icon');
  assert.equal(bell.querySelector('path').getAttribute('d'),'M10.268 21a2 2 0 0 0 3.464 0');
  assert.equal(bell.getAttribute('aria-hidden'),'true');
  assert.match(trigger.getAttribute('aria-label'),/^알림/);
  assert.equal(trigger.querySelector('[data-order-pass-icon]'),null);
  assert.ok(f.doc.querySelector('[data-product-gooey-action=order-pass] [data-order-pass-icon]'));
  assert.deepEqual(actions(),['order-pass','market-price','pass-order']);
  await inspect('supplier');assert.equal(f.doc.querySelector('.pm-gooey-trigger'),trigger);
  assert.deepEqual(actions(),['delivery-request','market-price']);
  await inspect('campaign');assert.deepEqual(actions(),['delivery-request','market-price']);
  assert.equal(trigger.querySelector('svg'),bell);
  assert.equal(f.doc.querySelector('[data-order-pass-icon]'),null);
  trigger.click();f.doc.querySelector('[data-product-gooey-action=delivery-request]').click();
  await waitFor(()=>f.doc.querySelector('.qa-pass-back [data-pass-barcode]'));
  const flip=f.doc.querySelector('[data-pass-card]');
  assert.match(flip.querySelector('[data-pass-target]').textContent,/공동구매/);
  for(const selector of ['[data-pass-logo]','[data-pass-material=egg]','[data-pass-barcode]'])assert.equal(flip.querySelectorAll(selector).length,2);
  flip.querySelector('.qa-pass-front [data-qa-flip]').click();assert.equal(flip.dataset.face,'back');
  flip.querySelector('.qa-pass-back [data-qa-flip]').click();assert.equal(flip.dataset.face,'front');
  assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('resuming a same-tab saved quote preserves the selected stage and does not report an unrelated edit',async()=>{
 const f=await setup();try{
  await f.app.inspectRoute({screen:'onboarding',state:'member-4'});
  const open=async()=>{
   await f.app.navigate({screen:'saved-quote',state:'list'});
   const trigger='[data-open-quote-draft="simple"]';
   await waitFor(()=>f.doc.querySelector(trigger));
   const resume=f.doc.querySelector(trigger);
   assert.equal(resume.querySelector('.research-order-icon path').getAttribute('d'),f.doc.querySelector('[data-order-mode=simple] path').getAttribute('d'));
   assert.equal(resume.querySelectorAll('.obm-chevron .t-learn-arm').length,2);
   const previous=f.doc.querySelector('.r3-draft-status');
   f.doc.querySelector(trigger).click();
   await waitFor(()=>!previous?.isConnected&&f.doc.querySelector('.r3-draft-status[data-state="saved"]'));
  };
  // A blank mode is not an issued quote. Start in its existing editor.
  await f.app.navigate({screen:'q1',mode:'simple'});await settle();
  for(const [name,value] of [['housing','2'],['size','특란'],['pack','30']]){
   f.doc.querySelector('[data-pick="'+name+'"][data-value="'+value+'"]').click();await settle();
  }
  await waitFor(()=>f.app.snapshot().quote?.lines?.length===1);
  await waitFor(()=>Object.keys(f.win.localStorage).some(key=>key.includes('quote_sync')&&JSON.parse(f.win.localStorage.getItem(key)).data?.lines?.length));
  await f.app.navigate({screen:'store-home',state:'normal'});
  await open();await settle();
  assert.equal(f.app.snapshot().route.screen,'q2');
  assert.equal(f.app.snapshot().quote.lines[0].qtyUnit,'tray');
  assert.equal(f.doc.querySelector('.r3-draft-status').dataset.state,'saved');
  assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('detailed deep links and mode switches require login before a guest can mount or copy a draft',async()=>{
 const direct=await setup({screen:'q3',state:'guest',mode:'detailed'});
 try{
  assert.equal(direct.app.snapshot().route.screen,'login');
  assert.equal(direct.app.snapshot().quote,null);
  assert.equal(direct.doc.querySelector('#order-app-quote #app'),null);
  assert.equal(direct.app.adapter.fixture.inspect().calls.some(call=>call.path==='/businesses'),false);
  assert.deepEqual(direct.failures,[]);
 }finally{await direct.close();}
 const f=await setup({screen:'onboarding',state:'guest-4'});
 try{
  await f.app.navigate({screen:'q1',mode:'simple'});await settle();
  const workspace=f.doc.querySelector('[data-research-quote]');
  f.doc.querySelector('#quote-mode-switch').click();await settle();
  assert.equal(f.app.snapshot().route.screen,'login');
  assert.equal(f.app.snapshot().route.parent.mode,'simple');
  assert.equal(f.doc.querySelector('#quote-mode-dialog').open,false);
  assert.equal(f.doc.querySelector('[data-research-quote]'),workspace);
  assert.equal(f.doc.querySelector('[data-research-quote=detailed]'),null);
  assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});

test('the small company link follows each quote body and shares the introduction drawer without disturbing entries',async()=>{
 for(const mode of ['simple','detailed']){
  const f=await setup({screen:'onboarding',state:'member-4'});try{
   await f.app.inspectRoute({screen:'q2',state:'filled',mode});await settle();
   const root=f.doc.getElementById('order-app-quote'),stage=root.querySelector('[data-research-quote]');
   const opener=root.querySelector('footer [data-company-open]'),header=f.doc.getElementById('order-app-header');
   assert.equal(root.querySelectorAll('[data-company-open]').length,1);
   assert.ok(stage.nextElementSibling.contains(opener));
   assert.equal(root.querySelector('dialog [data-company-open]'),null);
   const values=()=>Array.from(stage.querySelectorAll('input'),input=>input.value),before=values();
   opener.click();
   const shade=root.querySelector('.ob-shade');
   assert.equal(shade.hidden,false);assert.equal(header.inert,true);assert.equal(stage.inert,true);
   assert.equal(f.doc.activeElement,shade.querySelector('[data-company-close]'));
   shade.querySelector('[data-action=delivery-policy]').click();
   assert.equal(shade.querySelector('.ob-policy').hidden,false);
   f.doc.activeElement.dispatchEvent(new f.win.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
   assert.equal(shade.hidden,true);assert.equal(header.inert,false);assert.equal(stage.inert,false);
   assert.equal(f.doc.activeElement,opener);assert.deepEqual(values(),before);
   opener.click();assert.equal(root.querySelectorAll('.ob-shade').length,1);
   await f.app.navigate({screen:'onboarding',state:'member-4'});await settle();
   assert.equal(header.inert,false);assert.equal(shade.hidden,true);
   assert.deepEqual(f.failures,[]);
  }finally{await f.close();}
 }
});

test('opening default profile with real motion preserves the requested route through parent construction',async()=>{
 const f=await setup({screen:'profile',state:'default'},(_env,win)=>{
  win.matchMedia=()=>Object.assign(new win.EventTarget(),{matches:false,media:'(prefers-reduced-motion: reduce)'});
 });try{
  const routes=[];f.win.addEventListener('order:research-route',e=>routes.push(e.detail.state));
  await waitFor(()=>f.doc.querySelector('[data-research-account-panel="profile.personal"] input'));
  await settle();
  assert.equal(f.app.snapshot().route.state,'default',routes.join(' → '));
  assert.ok(routes.every(state=>state==='default'));assert.deepEqual(f.failures,[]);
 }finally{await f.close();}
});
