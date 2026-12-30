import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {resolve,join,posix} from 'node:path';
import {webcrypto,createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {quoteFiles} from '../src/server/r3-product-sources.mjs';
import {researchAssets,researchCustomerUI} from '../src/server/research-app/assets.gen.mjs';
import {quoteInput} from '#order/research-inputs';
import {extendQuoteSource} from '../src/server/r3-product-extensions.mjs';
import {getResearchQuoteSource,getResearchQuoteMarkup,getResearchQuoteStyleSource,getResearchQuoteIntegrationSource} from '../src/server/research-app/quote-source-adapter.mjs';
import {regularContactModuleSource} from '../src/server/research-app/regular-service-assets.mjs';
import {researchInputMotionSource} from '../src/server/research-app/input-polish-source.mjs';
import {getProductUiBootstrap} from '../src/server/product-ui/bootstrap.gen.mjs';
const require=createRequire(join(resolve(process.env.R3_BUILD_TEST_TOOLS||'tests/build-tools'),'package.json'));
const {build}=require('esbuild'),{JSDOM}=require('jsdom');
const text=path=>gunzipSync(Buffer.from(quoteFiles[path],'base64')).toString();
const served=path=>researchCustomerUI.inputs.some(item=>item.source===path)?quoteInput(path):
  !Object.hasOwn(researchAssets,path)&&researchCustomerUI.files.some(row=>row.source===path)
  ?served('order-engine/'+researchCustomerUI.files.find(row=>row.source===path).path):Object.hasOwn(researchAssets,path)
  ?gunzipSync(Buffer.from(researchAssets[path],'base64')).toString():extendQuoteSource(path,text(path));
const digest=value=>createHash('sha256').update(value).digest('hex');
const sealedBefore=digest(JSON.stringify(quoteFiles));
const parentSources=['bridge/contact-ui.mjs','web/address-contract.mjs','web/address-service.mjs','web/address-ui.mjs','src/engine/validation/email.mjs','src/engine/validation/phone.mjs'];
const harness="export * from './src/server/research-app/quote-workspace.mjs';\nimport {createRegularServices} from './src/server/research-app/regular-services.mjs';\n"+parentSources.map((path,i)=>`import * as source${i} from '/ia/research-assets/${path}';`).join('\n')+`\nexport const createParentServices=environment=>createRegularServices({...environment,loadModule:path=>Promise.resolve({${parentSources.map((path,i)=>JSON.stringify(path)+':source'+i).join(',')}}[path])});`;
const bundle=await build({stdin:{contents:harness,resolveDir:process.cwd()},bundle:true,write:false,platform:'browser',format:'iife',globalName:'QuoteWorkspaceTest',target:'es2022',logLevel:'silent',plugins:[{
  name:'actual-sealed-regular-quote',setup(builder){
    builder.onResolve({filter:/^\/ia\/research-assets\//},args=>({path:args.path.replace('/ia/research-assets/',''),namespace:'sealed'}));
    builder.onResolve({filter:/^\./,namespace:'sealed'},args=>({path:posix.normalize(posix.join(posix.dirname(args.importer),args.path)),namespace:'sealed'}));
    builder.onLoad({filter:/.*/,namespace:'sealed'},async args=>({contents:args.path==='bridge/contact-ui.mjs'?await regularContactModuleSource():args.path==='research/quote-integrations.mjs'?getResearchQuoteIntegrationSource():getResearchQuoteSource(args.path,served(args.path)),loader:'js'}));
  }
}]});

function setup(){
  const dom=new JSDOM('<!doctype html><html><head></head><body><header id="application-header"><span>Order.</span></header><div id="quote-workspace"></div><button id="outside">Outside</button></body></html>',{url:'https://research.example/ia/research?screen=quote-simple',runScripts:'outside-only',pretendToBeVisual:true});
  const win=dom.window,failures=[],calls=[];
  win.addEventListener('error',event=>{failures.push(event.error||event.message);event.preventDefault();});
  Object.defineProperty(win,'crypto',{value:webcrypto});
  win.structuredClone=value=>win.JSON.parse(win.JSON.stringify(value));win.TextEncoder=TextEncoder;win.TextDecoder=TextDecoder;
  win.Request=Request;win.Response=Response;win.Headers=Headers;
  win.fetch=async (url,init)=>{calls.push({url:String(url),init});return new Response('{}',{status:503,headers:{'content-type':'application/json'}});};
  win.navigator.locks={request:async (name,_opts,callback)=>callback({name,mode:'exclusive'})};
  win.CSS={escape:value=>String(value).replace(/["\\]/g,'\\$&')};
  win.matchMedia=()=>Object.assign(new win.EventTarget(),{matches:true,media:'(prefers-reduced-motion: reduce)'});
  win.ResizeObserver=class{observe(){}unobserve(){}disconnect(){}};
  win.IntersectionObserver=class{observe(){}unobserve(){}disconnect(){}};
  win.scrollTo=()=>{};win.HTMLElement.prototype.scrollIntoView=()=>{};win.HTMLElement.prototype.scrollTo=()=>{};
  win.Element.prototype.getAnimations=()=>[];
  win.Element.prototype.animate=()=>({finished:Promise.resolve(),cancel(){},pause(){},play(){},finish(){},currentTime:0,startTime:0});
  win.HTMLCanvasElement.prototype.getContext=()=>({font:'16px sans-serif',measureText:value=>({width:String(value).length*8,actualBoundingBoxLeft:0,actualBoundingBoxRight:String(value).length*8})});
  win.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  win.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new win.Event('close'));};
  win.eval(bundle.outputFiles[0].text);
  const root=win.document.getElementById('quote-workspace'),navigate=[];
  const services={storage:{crypto:webcrypto,locks:win.navigator.locks},context:{actor:{authenticated:true},authenticated:false},fetcher:win.fetch};
  return {dom,win,root,failures,calls,navigate,services,
    mount:(mode='simple',extra={})=>win.QuoteWorkspaceTest.mountResearchQuote(root,{mode,template:getResearchQuoteMarkup(),styles:false,partition:'a'.repeat(64),namespace:'test-account',services,onNavigate:value=>navigate.push(value),...extra}),
    close(){dom.window.close();}
  };
}
const settle=async()=>{for(let i=0;i<8;i++)await new Promise(resolve=>setImmediate(resolve));};
const idle=async workspace=>{for(let i=0;i<100&&workspace.inspect().pending;i++)await new Promise(resolve=>setTimeout(resolve,5));assert.equal(workspace.inspect().pending,0);};
const until=async predicate=>{for(let i=0;i<100&&!predicate();i++)await new Promise(resolve=>setTimeout(resolve,5));assert.ok(predicate());};

test('a delayed or failed stylesheet never exposes a partial quote; retry uses the same form',async()=>{
  const f=setup();try{
    for(const fail of [true,false]){
      const mounting=f.mount('simple',{styles:true});
      const styles=()=>[...f.win.document.querySelectorAll('link[data-research-quote-style]')];
      await until(()=>styles().length===5);
      const links=styles(),last=links.pop();
      for(const link of links)link.dispatchEvent(new f.win.Event('load'));
      await settle();
      assert.equal(f.root.querySelector('[data-research-quote]'),null);
      last.dispatchEvent(new f.win.Event(fail?'error':'load'));
      if(fail)await assert.rejects(mounting,/QUOTE_STYLE_UNAVAILABLE/);
      else{
        const workspace=await mounting;
        assert.ok(f.root.querySelector('#section-q1'));
        workspace.dispose();
      }
      assert.equal(styles().length,0);
    }
  }finally{f.close();}
});

test('research endpoint keeps sealed business modules exact and fails closed on changed integration seams',()=>{
  const file='web/simple-quote-contract.mjs',originalContract=served(file);
  const projected=getResearchQuoteSource(file,originalContract);
  assert.equal(projected,originalContract,'quantity and cadence use the unmodified product contract');
  assert.equal(digest(projected),researchCustomerUI.inputs.find(item=>item.source===file).sha256);
  for(const path of ['web/quantity-contract.mjs','web/cadence-contract.mjs','web/q4-validation.mjs','web/address-contract.mjs','web/quote-result.mjs'])assert.equal(getResearchQuoteSource(path,served(path)),served(path),path);
  const original=served('web/app.mjs'),adapted=getResearchQuoteSource('web/app.mjs',original);
  // The active quote uses the product templates, numeric and cadence UI.
  assert.ok(getResearchQuoteMarkup().includes(quoteInput('web/index.html').split('<section id="page-form"')[1].split('<div id="order-app-quote">')[0]));
  for(const name of ['numeric-input','simple-quote-ui','simple-region-ui','quote-mode-switch']){
    const file='web/'+name+'.mjs';
    assert.equal(getResearchQuoteSource(file,served(file)),quoteInput(file));
  }
  assert.equal(adapted,original,'no product editor source transformation');
  for(const name of ['main','q4-review','common-ui','quote-result-screen','date-field','storage','brand','order-menu','introduction']){
    const path='web/'+name+'.mjs';
    const file=researchCustomerUI.files.find(item=>item.source===path);
    if(file)assert.equal(digest(getResearchQuoteSource(path,served(path))),file.sha256,path);
    else assert.equal(getResearchQuoteSource(path,served(path)),quoteInput(path),path);
  }
  assert.equal((projected.match(/missingCurrentPrice\(simple,line,/g)||[]).length,1);
  assert.ok(!adapted.includes('missingCurrentPrice('));
  assert.doesNotMatch(adapted,/applyScenario|isExampleSite|order-qa\d|__qa_fixture/);
  assert.ok(quoteInput('web/main.mjs').includes('mountOrderEditor'));
  assert.equal(digest(JSON.stringify(quoteFiles)),sealedBefore);
  assert.doesNotMatch(getResearchQuoteMarkup(),/<header class="header"|<script|<iframe/);
  assert.match(getResearchQuoteStyleSource('web/styles.css',served('web/styles.css')),/^@scope \(\[data-research-quote\], \[data-consult-calendar-scope\]\)/);
});

test('actual simple/detailed factories boot one header with Q1–Q4 and dispose every owned lifetime',async()=>{
  const f=setup();try{
    for(const mode of ['simple','detailed','simple']){
      const workspace=await f.mount(mode);await settle();
      assert.equal(workspace.inspect().mode,mode);assert.equal(workspace.inspect().ready,true);assert.equal(workspace.inspect().step,'q1');
      assert.equal(f.win.document.querySelectorAll('#application-header').length,1);assert.equal(f.root.querySelectorAll('header.header,iframe').length,0);
      for(const step of ['q1','q2','q3','q4'])assert.ok(f.root.querySelector('[data-open="'+step+'"]'),step);
      assert.equal(f.win.document.documentElement.dataset.r3QuoteMode,undefined,'quote tokens stay inside the workspace');
      workspace.dispose();await settle();assert.equal(f.root.childElementCount,0);assert.equal(f.win.OrderQ4Review,undefined);assert.equal(f.win.OrderModalShell,undefined);
      const lifetime=workspace.inspect().lifecycle;assert.equal(lifetime.disposed,true);for(const field of ['timers','frames','observers','listeners','globals'])assert.equal(lifetime[field],0,field);
    }
    assert.deepEqual(f.failures,[]);assert.equal(f.calls.some(call=>call.url.includes('/api/order/features')),false,'regular header menu never mounts');
  }finally{f.close();}
});

test('regular Q1→Q2 input and atomic mode copy survive remount without regular navigation or storage keys',async()=>{
  const f=setup();try{
    const initialURL=f.win.location.href,workspace=await f.mount();
    for(const [field,value]of [['housing','1'],['size','대란'],['pack','30']])f.root.querySelector('[data-pick="'+field+'"][data-value="'+value+'"]').click();
    await idle(workspace);assert.equal(workspace.snapshot().lines.length,1,JSON.stringify({inspect:workspace.inspect(),errors:f.failures.map(e=>e.message),feedback:f.root.querySelector('#form-error').textContent}));assert.equal(workspace.snapshot().lines[0].pack,'30');
    assert.equal(workspace.navigate({step:'q2'}),true);const field=f.root.querySelector('[data-line-qty]');assert.ok(field);
    field.value='10';field.dispatchEvent(new f.win.InputEvent('input',{bubbles:true,inputType:'insertText',data:'10'}));await idle(workspace);
    assert.equal(workspace.snapshot().lines[0].qty,'10');assert.equal((await workspace.flush()).ok,true);
    f.root.querySelector('#quote-mode-switch').click();await settle();const dialog=f.root.querySelector('#quote-mode-dialog');assert.equal(dialog.open,true);
    const copy=dialog.querySelector('[data-mode-option]');assert.equal(copy.closest('label').hidden,false);assert.equal(copy.checked,false,'copying simple data is opt-in on every opening');assert.match(dialog.querySelector('#quote-mode-description').textContent,/간편 견적과 상세 견적은 각각 마지막으로 작성한 내용만 저장돼요/);copy.checked=true;dialog.querySelector('[data-mode-confirm]').click();await until(()=>f.navigate.some(value=>value.type==='mode'));
    assert.equal(f.navigate.at(-1)?.type,'mode');assert.equal(f.navigate.at(-1)?.mode,'detailed');assert.equal(f.win.location.href,initialURL);
    workspace.dispose();const detailed=await f.mount('detailed');assert.equal(detailed.snapshot().lines.length,1);assert.equal(detailed.snapshot().lines[0].qty,'10');
    f.root.querySelector('#quote-mode-switch').click();await settle();const returnDialog=f.root.querySelector('#quote-mode-dialog');assert.equal(returnDialog.open,true);assert.equal(returnDialog.querySelector('[data-mode-option]').checked,false,'the save notice is shown by default');assert.equal(returnDialog.querySelector('[data-mode-option-label]').textContent,'다시 표시하지 않기');returnDialog.querySelector('[data-mode-cancel]').click();await until(()=>!returnDialog.open);detailed.dispose();
    const restored=await f.mount('simple');assert.equal(restored.snapshot().lines[0].qty,'10');restored.dispose();
    const keys=Object.keys(f.win.localStorage);assert.ok(keys.some(key=>key.endsWith('_simple')));assert.ok(keys.some(key=>key.endsWith('_detailed')));assert.ok(keys.every(key=>key.startsWith('order.app.test-account:')));
    assert.deepEqual(f.failures,[]);assert.equal(digest(JSON.stringify(quoteFiles)),sealedBefore);
  }finally{f.close();}
});

test('concurrent mount is one owner and modal back stays inside the quote workspace',async()=>{
  const f=setup();try{
    const [a,b]=await Promise.all([f.mount(),f.mount()]);assert.equal(a,b);assert.equal(f.root.querySelectorAll('#app').length,1);
    f.root.querySelector('#quote-mode-switch').click();await settle();assert.equal(f.root.querySelector('#quote-mode-dialog').open,true,JSON.stringify({inspect:a.inspect(),errors:f.failures.map(e=>e.message),feedback:f.root.querySelector('#form-error').textContent}));
    assert.equal(a.back(),true);await settle();assert.equal(f.root.querySelector('#quote-mode-dialog').open,false);assert.equal(a.back(),false);assert.equal(f.navigate.length,0);
    a.dispose();assert.deepEqual(f.failures,[]);
  }finally{f.close();}
});

for(const [mode,helper] of [['simple','계란 규격을 선택해 주세요.'],['detailed','계란 제품을 한 개 이상 선택해 주세요.']]){
  for(const source of ['completion','error fixture']){
    test(mode+' Q1 '+source+' exposes individual missing choices and clears each repaired group',async()=>{
      const f=setup();try{
        const workspace=await f.mount(mode,{fixtureScope:source==='error fixture'});await settle();
        const groups=()=>['housing','size','pack'].map(name=>f.root.querySelector('#picks-'+name));
        if(source==='completion')f.root.querySelector('#to-result').click();
        else assert.equal((await workspace.applyScenario({screen:'q1',state:'error'})).ok,true);
        await settle();
        assert.equal(f.root.querySelector('#err-q1').textContent,helper);
        const shapes=[...f.root.querySelectorAll('#picks-size .q1-egg .egg-shape')];
        assert.equal(shapes.length,5);
        assert.equal(new Set(shapes.map(path=>path.getAttribute('clip-path'))).size,5);
        for(const path of shapes){
          const clip=path.parentElement.querySelector('clipPath');
          assert.equal(path.getAttribute('clip-path'),'url(#'+clip.id+')');
          assert.equal(path.getAttribute('vector-effect'),'non-scaling-stroke');
          assert.equal(path.getAttribute('d'),clip.firstElementChild.getAttribute('d'));
        }
        for(const group of groups())assert.ok([...group.querySelectorAll('[data-pick]')].every(button=>button.getAttribute('aria-invalid')==='true'),group.id+' must use the existing missing-choice verdict');
        f.root.querySelector('[data-pick="housing"][data-value="1"]').click();await settle();
        assert.ok([...groups()[0].querySelectorAll('[data-pick]')].every(button=>!button.hasAttribute('aria-invalid')),'a selected field is no longer an error');
        for(const group of groups().slice(1))assert.ok([...group.querySelectorAll('[data-pick]')].every(button=>button.getAttribute('aria-invalid')==='true'),group.id);
        for(const [field,value]of [['size','대란'],['pack','30']])f.root.querySelector('[data-pick="'+field+'"][data-value="'+value+'"]').click();
        await idle(workspace);assert.equal(workspace.snapshot().lines.length,1);assert.equal(f.root.querySelector('#err-q1').hidden,true);
        const savedSku=f.root.querySelector('#added-lines [data-line-id]');
        assert.ok(savedSku.querySelector('[data-edit]'));
        assert.equal(Boolean(savedSku.querySelector('[data-remove]')),mode==='detailed');
        assert.ok(groups().every(group=>!group.querySelector('[aria-invalid=true]')));
        assert.equal(workspace.snapshot().lines[0].qty,'','selection must not invent the later purchase data');
        assert.equal(f.root.querySelector('#q1-step-actions').hidden,mode==='simple');
        workspace.dispose();assert.deepEqual(f.failures,[]);
      }finally{f.close();}
    });
  }
}

for(const mode of ['simple','detailed']){
  test(mode+' Q2 keeps its own invalid fields exposed through saves and clears each repaired input',async()=>{
    const f=setup();try{
      const workspace=await f.mount(mode,{fixtureScope:true});
      assert.equal((await workspace.applyScenario({screen:'q2',state:'error'})).ok,true);await idle(workspace);
      const qty=f.root.querySelector('[data-line-qty]'),price=f.root.querySelector('[data-line-price]');
      const stage=f.root.querySelector('#section-q2'),helper=f.root.querySelector('#err-q2');
      assert.equal(stage.dataset.orderErrorStage,'true');
      assert.equal(f.root.querySelector('#section-q3').dataset.orderErrorStage,'false');
      assert.equal(qty.getAttribute('aria-invalid'),'true');
      assert.equal(price.getAttribute('aria-invalid')==='true',mode==='detailed');
      assert.equal(helper.classList.contains('ui-feedback-sr'),mode==='detailed');
      assert.equal(qty.closest('[data-no-input-motion]'),null);
      const input=async (node,value)=>{
        node.value=value;node.dispatchEvent(new f.win.InputEvent('input',{bubbles:true,inputType:'insertText',data:value}));
        await idle(workspace);await settle();
      };
      await input(qty,'12345');assert.equal(qty.hasAttribute('aria-invalid'),false);
      assert.equal(stage.dataset.orderErrorStage,'true');
      assert.equal(price.getAttribute('aria-invalid'),'true');
      if(mode==='simple')assert.equal(helper.textContent,'현재 구매가격을 확인해 주세요.');
      await input(price,'5000');
      assert.equal(stage.dataset.orderErrorStage,'false');assert.equal(helper.hidden,true);
      assert.equal(qty,f.root.querySelector('[data-line-qty]'));assert.equal(qty.value,'12,345');
      assert.equal(workspace.snapshot().lines[0].qty,'12345');
      workspace.dispose();assert.deepEqual(f.failures,[]);
    }finally{f.close();}
  });
}

for(const mode of ['simple','detailed']){
  test(mode+' Q2 steps immediately without an empty check, old digit or delayed total',async()=>{
    const f=setup();try{
      const workspace=await f.mount(mode,{fixtureScope:true});
      assert.equal((await workspace.applyScenario({screen:'q2',state:'filled'})).ok,true);await idle(workspace);
      const qty=f.root.querySelector('[data-line-qty]'),icons=['q1','q2'].map(id=>f.root.querySelector('#section-'+id+' .stage-check'));
      const states=()=>icons.map(icon=>icon.dataset.state);
      assert.deepEqual(states(),['saved-valid','saved-valid']);
      const animations=[];
      f.win.matchMedia=()=>Object.assign(new f.win.EventTarget(),{matches:false});
      f.win.Element.prototype.animate=function(frames,options){
        if(this.closest('.r3-input-glyphs'))animations.push({frames,options});
        return {finished:Promise.resolve(),cancel(){},pause(){},play(){}};
      };
      f.win.eval(researchInputMotionSource(getProductUiBootstrap().script));
      // JSDOM has no layout. Give the number field its real containing block.
      const field=qty.closest('.ui-egg-number');
      assert.ok(field);
      Object.defineProperty(qty,'offsetParent',{get:()=>field});
      qty.getBoundingClientRect=()=>({left:0,top:0,right:128,bottom:44,width:128,height:44});
      qty.focus();
      qty.value='999';qty.dispatchEvent(new f.win.InputEvent('input',{bubbles:true,inputType:'insertText',data:'999'}));
      await Promise.resolve();
      for(const value of ['1,000','1,001']){
        qty.dispatchEvent(new f.win.WheelEvent('wheel',{bubbles:true,cancelable:true,clientX:30,clientY:12,deltaY:-1}));
        assert.equal(qty.value,value);
        assert.deepEqual(states(),['draft-valid','draft-valid']);
        assert.equal(f.root.querySelector('#section-q2').dataset.complete,'false','pending save still blocks completion');
        await Promise.resolve();
        const line=field.querySelector('.r3-input-glyphs');
        assert.ok(line,'stepped values should animate inside their own number field');
        assert.equal(line.textContent,value);assert.equal(line.querySelector('[data-input-exit]'),null);
        assert.equal(line.querySelector('.r3-input-caret'),null);
        assert.notEqual(qty.style.caretColor,'transparent');
        assert.deepEqual([qty.selectionStart,qty.selectionEnd],[value.length,value.length]);
      }
      assert.ok(animations.length>0);
      for(const {frames,options} of animations){
        assert.equal(options.delay||0,0);
        assert.ok(frames.every(frame=>!frame.translate&&frame.opacity===undefined&&!frame.filter));
        assert.match(frames[0].transform,/translateY/);
      }
      const output=f.root.querySelector('[data-line-subtotal]');
      assert.equal(output.dataset.counterState,'settled');
      assert.equal(output.querySelector('.order-counter-value').textContent,'5,005,000원');
      const reel=output.querySelector('.t-reel');
      assert.equal(reel.textContent,'5,005,000원');
      assert.equal(reel.childElementCount,0,'typeset the settled amount as one native run');
      await idle(workspace);assert.deepEqual(states(),['saved-valid','saved-valid']);
      assert.equal(workspace.snapshot().lines[0].qty,'1001');
      qty.value='';qty.dispatchEvent(new f.win.InputEvent('input',{bubbles:true,inputType:'deleteContentBackward'}));
      assert.equal(icons[1].dataset.state,'empty','missing quantity cannot retain a saved badge');
      await idle(workspace);assert.equal(icons[1].dataset.state,'empty');
      f.win.ORDER_COMMON_MOTION.destroy();workspace.dispose();assert.deepEqual(f.failures,[]);
    }finally{f.close();}
  });
}

test('Q2 cost changes count up and down on one text node with an exact target and no stale frames',async()=>{
  const path='web/spinning-counter.mjs',source=getResearchQuoteSource(path,served(path));
  const {createSpinningCounter}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
  const {window}=new JSDOM('<output></output>');
  try{
    const output=window.document.querySelector('output'),frames=new Map();
    const motion=Object.assign(new window.EventTarget(),{matches:true});
    let now=0,id=0;
    const view={matchMedia:()=>motion,performance:{now:()=>now},
      requestAnimationFrame:fn=>{frames.set(++id,fn);return id;},cancelAnimationFrame:key=>frames.delete(key)};
    const advance=ms=>{now+=ms;for(const [key,fn] of [...frames]){frames.delete(key);fn(now);}};
    const owner=createSpinningCounter(output,{view}),edit=value=>owner.set(value,{editing:true});
    edit('500,000원');assert.equal(frames.size,0);
    const reel=output.querySelector('.t-reel'),node=reel.firstChild;
    assert.equal(node.data,'500,000원');
    motion.matches=false;edit('1,000,000원');
    assert.equal(output.querySelector('.order-counter-value').textContent,'1,000,000원');
    assert.equal(output.dataset.counterState,'rolling');advance(100);
    const read=()=>Number(node.data.replace(/\D/g,''));
    const mid=read();assert.ok(mid>500000&&mid<1000000);
    edit('350,000원');assert.equal(read(),mid);assert.equal(frames.size,1);
    advance(65);assert.ok(read()<mid&&read()>350000);
    advance(250);assert.equal(node.data,'350,000원');assert.equal(reel.firstChild,node);
    assert.equal(reel.childElementCount,0);assert.equal(output.dataset.counterState,'settled');
    edit('9,007,199,254,740,993원');advance(120);
    assert.equal(output.dataset.counterTarget,'9,007,199,254,740,993원');
    motion.matches=true;motion.dispatchEvent(new window.Event('change'));
    assert.equal(node.data,'9,007,199,254,740,993원');assert.equal(frames.size,0);
    motion.matches=false;edit('123원');owner.hide();advance(250);
    assert.equal(output.hidden,true);assert.equal(reel.textContent,'');
    edit('900원');owner.destroy();assert.equal(frames.size,0);
  }finally{window.close();}
});

test('Q2 old simple mixed link keeps one item, detailed single opens a real one-time order',async()=>{
  const f=setup();try{
    const simple=await f.mount('simple',{fixtureScope:true});
    assert.equal((await simple.applyScenario({screen:'q2',state:'mixed'})).ok,true);
    assert.equal(simple.snapshot().lines.length,1);assert.equal(f.root.querySelector('#err-q2').hidden,true);
    assert.equal(f.root.querySelectorAll('#q2-lines fieldset').length,1);simple.dispose();
    const detailed=await f.mount('detailed',{fixtureScope:true});
    assert.equal((await detailed.applyScenario({screen:'q2',state:'single'})).ok,true);
    const {lines,allocations,locations}=detailed.snapshot();
    assert.equal(allocations.length,1);assert.equal(allocations[0].mode,'ONCE');assert.equal(allocations[0].modeExplicit,true);
    assert.equal(allocations[0].lineId,lines[0].id);assert.equal(allocations[0].locationId,locations[0].id);
    assert.equal(f.root.querySelector('[data-q2-once]').textContent,'1회 주문');
    assert.equal((await detailed.applyScenario({screen:'q2',state:'mixed'})).ok,true);
    assert.equal(detailed.snapshot().lines.length,2);assert.equal(f.root.querySelector('[data-q2-once]'),null);
    detailed.dispose();assert.deepEqual(f.failures,[]);
  }finally{f.close();}
});

test('Q1 summary tags come from actual Q2 data, and stack edit plus swipe cancel retain the original quote transaction',async()=>{
  const f=setup();try{
    const workspace=await f.mount('detailed');
    for(const [field,value]of [['housing','1'],['size','대란'],['pack','30']])f.root.querySelector('[data-pick="'+field+'"][data-value="'+value+'"]').click();
    await idle(workspace);workspace.navigate({step:'q1'});await settle();
    let row=f.root.querySelector('#added-lines [data-saved-row]');assert.ok(row);assert.equal(row.querySelector('.saved-quantity-tags'),null,'title alone before Q2 input');
    row.querySelector('[data-edit]').click();await settle();assert.equal(f.root.querySelector('#sku-dialog').open,true);
    f.root.querySelector('#cancel-sku').click();await until(()=>!f.root.querySelector('#sku-dialog').open);
    workspace.navigate({step:'q2'});await settle();
    for(const [selector,value]of [['[data-line-qty]','100'],['[data-line-price]','5000']]){const input=f.root.querySelector(selector);input.value=value;input.dispatchEvent(new f.win.InputEvent('input',{bubbles:true,inputType:'insertText',data:value}));await idle(workspace);}
    assert.equal((await workspace.save()).ok,true);workspace.navigate({step:'q1'});await settle();
    row=f.root.querySelector('#added-lines [data-saved-row]');const tags=[...row.querySelectorAll('.saved-quantity-tags>span')].map(span=>span.textContent);
    assert.deepEqual(tags,['월 100판','월 구매액 500,000원']);assert.equal(row.querySelector('.saved-quantity-tags button'),null);
    const before=JSON.stringify(workspace.snapshot()),pointer=(type,x,y=10)=>{const event=new f.win.MouseEvent(type,{bubbles:true,cancelable:true,button:0,clientX:x,clientY:y});Object.defineProperties(event,{pointerId:{value:1},isPrimary:{value:true}});row.dispatchEvent(event);};
    pointer('pointerdown',150);pointer('pointermove',70);pointer('pointerup',50);assert.equal(row.dataset.savedOpen,'true');assert.equal(JSON.stringify(workspace.snapshot()),before);
    row.querySelector('[data-remove]').click();await settle();assert.equal(f.root.querySelector('#sku-delete-dialog').open,true);
    f.root.querySelector('#sku-delete-cancel').click();await until(()=>!f.root.querySelector('#sku-delete-dialog').open);assert.equal(JSON.stringify(workspace.snapshot()),before);
    workspace.dispose();assert.deepEqual(f.failures,[]);
  }finally{f.close();}
});

test('mode popup content follows the real modal lifecycle, honors reduced motion and returns to the retained header after cancel or copy failure',async()=>{
  const f=setup();try{
    const header=f.win.document.createElement('button');header.id='research-order-trigger';header.textContent='Order';f.win.document.querySelector('#application-header').append(header);
    const preference=Object.assign(new f.win.EventTarget(),{matches:false,media:'(prefers-reduced-motion: reduce)'}),motions=[],focusCalls=[];
    const focus=f.win.HTMLElement.prototype.focus;f.win.HTMLElement.prototype.focus=function(...args){focusCalls.push({id:this.id,step:this.dataset.open,stack:new Error().stack.split('\n').slice(1,4)});return focus.apply(this,args);};
    f.win.matchMedia=query=>query.includes('prefers-reduced-motion')?preference:Object.assign(new f.win.EventTarget(),{matches:false,media:query});
    const animate=f.win.Element.prototype.animate;
    f.win.Element.prototype.animate=function(frames,options){if(this.matches('#quote-mode-dialog>.q1-confirm'))motions.push({frames,options});return animate.call(this,frames,options);};
    const workspace=await f.mount('simple');
    for(const [field,value]of [['housing','1'],['size','대란'],['pack','30']])f.root.querySelector('[data-pick="'+field+'"][data-value="'+value+'"]').click();
    await idle(workspace);
    const trigger=f.root.querySelector('#quote-mode-switch'),dialog=f.root.querySelector('#quote-mode-dialog');
    header.focus();trigger.click();await settle();assert.equal(dialog.open,true);assert.equal(motions.length,1);assert.equal(motions[0].frames.length,5);assert.match(motions[0].frames[1].transform,/1\.04,\.96/);
    dialog.querySelector('[data-mode-cancel]').click();await until(()=>!dialog.open);await until(()=>f.win.document.activeElement===header).catch(error=>{throw Error(JSON.stringify({active:f.win.document.activeElement?.outerHTML,focusCalls,shell:f.win.OrderModalShell.inspect()}),{cause:error});});assert.equal(motions.length,2);assert.equal(motions[1].frames.at(-1).transform,'scale(.82,.12)');
    const setItem=f.win.Storage.prototype.setItem;
    f.win.Storage.prototype.setItem=function(key,value){if(String(key).endsWith('_detailed'))throw new f.win.DOMException('Unavailable storage','QuotaExceededError');return setItem.call(this,key,value);};
    header.focus();trigger.click();await settle();dialog.querySelector('[data-mode-option]').checked=true;dialog.querySelector('[data-mode-confirm]').click();
    await until(()=>!dialog.querySelector('[data-mode-error]').hidden);assert.equal(dialog.open,true);assert.equal(f.navigate.length,0,'a failed atomic copy cannot navigate or simulate success');assert.equal(workspace.snapshot().lines.length,1);
    dialog.querySelector('[data-mode-cancel]').click();await until(()=>!dialog.open);await until(()=>f.win.document.activeElement===header);
    f.win.Storage.prototype.setItem=setItem;
    preference.matches=true;preference.dispatchEvent(new f.win.Event('change'));const before=motions.length;trigger.click();await settle();assert.equal(dialog.open,true);assert.equal(motions.length,before,'reduced motion skips the added wobble while retaining the native dialog');
    workspace.dispose();await settle();assert.equal(workspace.inspect().lifecycle.observers,0);assert.deepEqual(f.failures,[]);
  }finally{f.close();}
});

test('QA scenarios hydrate the regular model in a distinct scope and open its actual editors',async()=>{
  const f=setup();try{
    let workspace=await f.mount('detailed');
    await assert.rejects(workspace.applyScenario({screen:'q2',state:'filled'}),/SCOPE_REQUIRED/);
    for(const [field,value]of [['housing','2'],['size','특란'],['pack','10']])f.root.querySelector('[data-pick="'+field+'"][data-value="'+value+'"]').click();
    await idle(workspace);const user=workspace.snapshot().lines[0];workspace.dispose();
    for(const [screen,state,dialog]of [['q2','filled',null],['q1','edit','sku-dialog'],['q3','open','site-editor-dialog'],['q4','open','q4-regular-dialog'],['quote-review','filled',null]]){
      workspace=await f.mount('detailed',{fixtureScope:true});const result=await workspace.applyScenario({screen,state});assert.equal(result.ok,true,JSON.stringify(result));await settle();
      assert.equal(workspace.snapshot().lines[0].housing,'1');if(dialog)assert.equal(f.root.querySelector('#'+dialog).open,true,dialog);
      workspace.dispose();
    }
    workspace=await f.mount('simple',{fixtureScope:true});assert.equal((await workspace.applyScenario({screen:'q2',state:'unknown'})).ok,true);assert.equal(workspace.snapshot().simpleQuote.specUnknown,true);workspace.dispose();
    workspace=await f.mount('detailed');assert.equal(workspace.snapshot().lines[0].id,user.id);assert.equal(workspace.snapshot().lines[0].housing,'2');assert.equal(workspace.snapshot().lines[0].qty,'');workspace.dispose();
    assert.ok(Object.keys(f.win.localStorage).some(key=>key.startsWith('order.app.test-account:fixtures:')));assert.deepEqual(f.failures,[]);
  }finally{f.close();}
});

test('research saved-row actions follow actual Q1/Q3/Q4 data without changing validation or creating rows',async()=>{
  const f=setup();try{
    const workspace=await f.mount('detailed',{fixtureScope:true});await settle();
    assert.equal(workspace.snapshot().lines.length,0);assert.equal(f.root.querySelector('#q1-step-actions').hidden,true);
    assert.equal(f.root.querySelector('#q3-next').hidden,true);assert.equal(f.root.querySelector('#q4-next:not(.accordion-trigger[data-open=q4])'),null);
    assert.equal(f.root.querySelector('#add-line').textContent,'계란 추가');assert.equal(f.root.querySelector('#add-line .ui-text-plus'),null);
    assert.equal((await workspace.applyScenario({screen:'q3',state:'closed'})).ok,true);await settle();
    assert.equal(workspace.snapshot().locations.length,1);assert.equal(f.root.querySelector('#q3-next').hidden,false);
    assert.equal(workspace.snapshot().allocations.length,0);assert.equal(f.root.querySelector('#q4-next:not(.accordion-trigger[data-open=q4])'),null);
    assert.equal((await workspace.applyScenario({screen:'q4',state:'closed'})).ok,true);await settle();
    assert.equal(workspace.snapshot().allocations.length,2);assert.equal(f.root.querySelector('#q4-next:not(.accordion-trigger[data-open=q4])'),null);
    assert.equal(new Set(workspace.snapshot().allocations.map(row=>row.mode)).size,2);
    assert.equal(f.root.querySelectorAll('#section-q4 [data-allocation]').length,2);
    assert.equal(f.root.querySelector('.q4-summary-tag[data-kind=method]').textContent,'혼합 주문');
    const methods=[...f.root.querySelectorAll('.q4-body-site [data-q4-summary-fields="mode repeat"] > .q4-summary-tag[data-kind=method]')];
    assert.deepEqual(methods.map(node=>node.textContent),['소진 시 주문','1회 주문']);
    assert.ok(methods.every(node=>!node.hasAttribute('data-unset')));
    const before=workspace.snapshot(),empty=f.win.JSON.parse(JSON.stringify({...before,locations:[],allocations:[]}));
    assert.equal((await workspace.applyScenario({screen:'q3',state:'closed',payload:empty})).ok,true);await settle();
    assert.equal(f.root.querySelector('#q3-next').hidden,true);assert.equal(f.root.querySelector('#q4-next:not(.accordion-trigger[data-open=q4])'),null);
    assert.equal(workspace.snapshot().lines[0].id,before.lines[0].id);assert.equal(workspace.snapshot().lines[0].qty,before.lines[0].qty);
    assert.equal(workspace.inspect().validation.valid,false,'hiding completion buttons cannot validate missing business/allocation data');
    workspace.dispose();assert.deepEqual(f.failures,[]);
  }finally{f.close();}
});

test('simple checkpoints require the same completed fields as comparison while partial drafts remain recoverable',async()=>{
  const f=setup(),workspace=await f.mount('simple',{fixtureScope:true});
  try{
    const by=selector=>f.root.querySelector(selector),save=by('#save-checkpoint'),review=by('#to-result');
    const expectMissing=count=>{
      assert.equal(save.disabled,true);assert.equal(save.dataset.state,'idle');
      assert.equal(review.disabled,false);assert.equal(review.textContent,'미완료 항목 '+count+'개 확인');
    };
    await idle(workspace);expectMissing(4);
    const before=await workspace.repository.read('simple');
    save.click();await save.onclick();await idle(workspace);
    assert.equal((await workspace.save()).status,'INCOMPLETE_QUOTE');
    assert.deepEqual(await workspace.repository.read('simple'),before);
    assert.equal(by('#checkpoint-status').hidden,true);
    assert.equal(workspace.inspect().page,'form');
    assert.equal(by('[data-incomplete-count=q1]').hidden,false);
    assert.ok((await workspace.applyScenario({screen:'q4',state:'open'})).ok);
    const draft=workspace.snapshot();draft.lines[0].qty='';draft.lines[0].price='';
    assert.ok((await workspace.applyScenario({screen:'q4',state:'open',payload:draft})).ok);
    await idle(workspace);expectMissing(2);
    assert.ok((await workspace.flush()).ok);
    review.click();await settle();
    assert.equal(workspace.inspect().step,'q2');
    assert.equal(by('[data-incomplete-count=q2]').textContent,'2');
    assert.equal(f.win.document.activeElement,by('[data-line-qty]'));
    for(const [selector,value] of [['[data-line-qty]','10'],['[data-line-price]','5200']]){
      const field=by(selector);field.focus();field.value=value;
      field.dispatchEvent(new f.win.InputEvent('input',{bubbles:true,inputType:'insertText',data:value}));
      field.blur();await idle(workspace);await settle();
      if(value==='10')expectMissing(1);
    }
    assert.equal(save.disabled,false);assert.equal(review.dataset.actionState,'result');
    save.click();await idle(workspace);await settle();
    assert.equal(save.dataset.state,'saved');assert.equal(by('#checkpoint-status').textContent,'저장됨');
    assert.equal((await workspace.save()).ok,true);
    assert.deepEqual(f.failures,[]);
  }finally{workspace.dispose();f.close();}
});

test('simple comparison rejects an empty or zero current price after restoring an otherwise complete draft',async()=>{
  const f=setup();let workspace;
  try{
    const by=selector=>f.root.querySelector(selector),submit=()=>by('#to-result');
    const edit=async(field,value)=>{
      field.focus();field.value=value;
      field.dispatchEvent(new f.win.InputEvent('input',{bubbles:true,inputType:value?'insertText':'deleteContentBackward',data:value}));
      field.blur();await idle(workspace);await settle();
    };
    workspace=await f.mount('simple',{fixtureScope:true});
    assert.ok((await workspace.applyScenario({screen:'q4',state:'open'})).ok);
    const draft=workspace.snapshot();workspace.dispose();
    draft.lines[0].price='';
    workspace=await f.mount('simple');
    assert.ok((await workspace.app.quoteDraftBridge.restore(draft)).ok);
    await idle(workspace);workspace.dispose();
    workspace=await f.mount('simple',{step:'q4'});
    assert.equal(submit().dataset.actionState,'review');
    assert.equal(workspace.navigate({page:'result'}),false);
    assert.equal(workspace.inspect().page,'form');assert.equal(workspace.inspect().step,'q2');
    const price=by('#q2-lines [data-line-price]');
    assert.equal(f.win.document.activeElement,price);
    assert.equal(by('#err-q2').textContent,'현재 구매가격을 확인해 주세요.');
    for(const value of ['0','5500','']){
      await edit(price,value);const ready=value==='5500';
      assert.equal(submit().dataset.actionState,ready?'result':'review');
      if(!ready){
        submit().click();await settle();
        assert.equal(price.getAttribute('aria-invalid'),'true');
        assert.equal(workspace.inspect().page,'form');
        assert.equal(f.navigate.length,0);
      }
    }
    await edit(price,'5500');
    submit().click();await settle();
    assert.equal(workspace.inspect().page,'result');
    assert.equal(f.navigate.at(-1)?.page,'result');
    assert.deepEqual(f.failures,[]);
  }finally{workspace?.dispose();f.close();}
});

test('simple comparison preserves an empty count draft through blur and a submission, then accepts a repaired count',async()=>{
  const f=setup(),workspace=await f.mount('simple',{fixtureScope:true});
  try{
    assert.ok((await workspace.applyScenario({screen:'q4',state:'open'})).ok);
    assert.ok(workspace.navigate({step:'q3'}));await settle();
    const by=selector=>f.root.querySelector(selector),field=by('#simple-site-count'),submit=by('#to-result');
    const enter=value=>{
      field.focus();field.value=value;
      field.dispatchEvent(new f.win.InputEvent('input',{bubbles:true,inputType:value?'insertText':'deleteContentBackward',data:value}));
      field.blur();
    };
    enter('');await idle(workspace);submit.click();await settle();
    assert.equal(workspace.inspect().page,'form');assert.equal(field.value,'');
    assert.equal(f.win.document.activeElement,field);
    assert.equal(field.getAttribute('aria-invalid'),'true');
    assert.equal(submit.dataset.actionState,'review');
    assert.equal(submit.textContent,'미완료 항목 1개 확인');
    assert.equal(by('[data-incomplete-count=q3]').hidden,false);
    assert.equal(by('#save-checkpoint').disabled,true);
    by('#simple-regions-differ').click();
    assert.equal(by('#simple-regions-differ').checked,false);
    assert.equal(field.value,'');assert.equal(workspace.snapshot().simpleQuote.siteCount,'1');
    enter('2');await idle(workspace);await settle();
    assert.equal(field.getAttribute('aria-invalid'),'false');assert.equal(submit.dataset.actionState,'result');
    assert.equal(by('#save-checkpoint').disabled,false);
    assert.deepEqual(f.failures,[]);
  }finally{workspace.dispose();f.close();}
});

test('simple comparison validates a restored date without requiring a preferred date or unknown-spec budget',async()=>{
  const f=setup(),workspace=await f.mount('simple',{fixtureScope:true});
  try{
    assert.ok((await workspace.applyScenario({screen:'q4',state:'open'})).ok);
    const input=workspace.snapshot(),simple=input.simpleQuote;
    const load=async()=>{assert.ok((await workspace.applyScenario({screen:'q4',state:'open',payload:input})).ok);await idle(workspace);};
    const action=()=>f.root.querySelector('#to-result').dataset.actionState;
    simple.preferredDate='2001-01-01';await load();assert.equal(action(),'review');
    assert.equal(f.root.querySelector('#save-checkpoint').disabled,true);
    assert.equal(workspace.navigate({page:'result'}),false);
    assert.equal(f.win.document.activeElement.dataset.orderDatePart,'day');
    simple.preferredDate='';await load();assert.equal(action(),'result');
    simple.specUnknown=true;Object.assign(simple.unknownMonthly,{qty:'',unit:'each',budget:''});
    await load();assert.equal(action(),'review');
    input.lines[0].price='';simple.unknownMonthly.qty='90';await load();
    assert.equal(action(),'result');
    assert.equal(f.root.querySelector('#save-checkpoint').disabled,false);
    assert.deepEqual(f.failures,[]);
  }finally{workspace.dispose();f.close();}
});

test('simple Q4 exposes missing fields and commits only periods for the selected order kind',async()=>{
  const f=setup();try{
    const workspace=await f.mount('simple',{fixtureScope:true});
    await workspace.applyScenario({screen:'q4',state:'missing'});await settle();
    const all=selector=>[...f.root.querySelectorAll(selector)],one=selector=>f.root.querySelector(selector);
    const methods=one('#simple-order-kinds [role=listbox]'),list=one('#simple-flex-basis [role=listbox]');
    assert.equal(methods.getAttribute('aria-invalid'),'true');
    assert.equal(methods.querySelector('.period-placeholder').textContent,'주문 유형을 선택해주세요');
    assert.equal(one('#err-q4').textContent,'주문 유형을 선택해주세요');
    assert.equal(list.textContent,'');
    assert.deepEqual(all('#simple-preferred-date input[aria-invalid=true]').map(input=>input.dataset.orderDatePart),['day']);
    assert.ok(all('#simple-preferred-date input[aria-invalid=false]').every(input=>input.value));
    assert.equal(one('#simple-date-clear'),null);
    assert.equal(list.getAttribute('aria-disabled'),'true');assert.equal(list.tabIndex,-1);
    assert.equal(all('.simple-order-picker button').length,0);
    assert.equal(all('.simple-order-picker [aria-orientation=vertical]').length,2);
    assert.equal(methods.getAttribute('aria-label'),'주문 방식');
    assert.equal(one('.simple-order-picker .period-label'),null);
    assert.deepEqual(all('#simple-order-kinds [role=option]').map(el=>el.textContent),['소진 시 주문','정기 주문','1회 주문']);
    const method=async kind=>{one('[data-simple-kind='+kind+']').click();await idle(workspace);};
    const key=async (field,key)=>{field.dispatchEvent(new f.win.KeyboardEvent('keydown',{key,bubbles:true}));await idle(workspace);};
    const periods=()=>all('#simple-flex-basis [role=option]').map(el=>el.textContent);
    const basis=()=>workspace.snapshot().simpleQuote.flexBasis;
    await method('FLEX');
    assert.equal(methods.getAttribute('aria-invalid'),'false');assert.equal(list.tabIndex,0);
    assert.deepEqual(periods(),['매일','2 ~ 3일','1주 단위','2주 단위','월 단위']);
    assert.equal(list.getAttribute('aria-disabled'),'false');
    assert.equal(basis(),'DAILY');
    assert.equal(list.querySelector('[aria-selected=true]').dataset.simpleBasis,'DAILY');
    await key(list,'ArrowDown');assert.equal(basis(),'TWO_THREE_DAYS');
    assert.equal(one('[data-simple-basis=TWO_THREE_DAYS]').getAttribute('aria-selected'),'true');
    Object.defineProperty(list,'clientHeight',{value:132});
    list.scrollTop=176;list.dispatchEvent(new f.win.Event('scroll'));
    await until(()=>basis()==='MONTH');await idle(workspace);
    assert.equal(one('[data-simple-basis=MONTH]').getAttribute('aria-selected'),'true');
    assert.equal(list.getAttribute('aria-activedescendant'),one('[data-simple-basis=MONTH]').id);
    assert.doesNotMatch(one('.simple-order-picker').textContent,/기간 단위|\d+\s*\/\s*\d+/);
    await key(list,'ArrowUp');assert.equal(basis(),'FORTNIGHT');
    await key(list,'ArrowLeft');assert.equal(f.win.document.activeElement,methods);
    await key(methods,'ArrowDown');assert.equal(basis(),'FORTNIGHT');
    assert.deepEqual(periods(),['1주 단위','2주 단위','월 단위']);
    assert.equal(list.getAttribute('aria-label'),'정기 주문 주기');
    assert.equal(list.getAttribute('aria-activedescendant'),one('[data-simple-basis=FORTNIGHT]').id);
    await method('FLEX');one('[data-simple-basis=DAILY]').click();await idle(workspace);
    list.scrollTop=44;list.dispatchEvent(new f.win.Event('scroll'));
    await method('FIXED');assert.equal(basis(),'WEEK');
    assert.deepEqual(periods(),['1주 단위','2주 단위','월 단위']);
    assert.equal(list.getAttribute('aria-activedescendant'),one('[data-simple-basis=WEEK]').id);
    assert.doesNotMatch(one('.simple-order-picker').textContent,/기간 단위|\d+개|\d+\s*\/\s*\d+/);
    assert.equal(one('#simple-flex-basis .period-placeholder').textContent,'');
    await key(list,'Home');assert.equal(basis(),'WEEK');
    one('[data-simple-basis=FORTNIGHT] span').click();await idle(workspace);assert.equal(basis(),'FORTNIGHT');
    await method('ONCE');assert.equal(basis(),'');assert.equal(list.getAttribute('aria-disabled'),'true');
    assert.equal(list.tabIndex,-1);assert.equal(list.textContent,'');
    assert.deepEqual(periods(),[]);
    await method('FIXED');assert.equal(basis(),'WEEK');
    await method('ONCE');await method('FLEX');assert.equal(basis(),'DAILY');
    await key(list,'End');assert.equal(basis(),'MONTH');
    const saved=workspace.snapshot();
    assert.ok((await workspace.applyScenario({screen:'q4',state:'open',payload:saved})).ok);
    await settle();assert.equal(basis(),'MONTH');
    assert.equal(one('[data-simple-basis=MONTH]').getAttribute('aria-selected'),'true');
    const partial=f.win.JSON.parse(JSON.stringify(saved));partial.simpleQuote.flexBasis='';
    assert.ok((await workspace.applyScenario({screen:'q4',state:'open',payload:partial})).ok);
    await settle();assert.equal(basis(),'DAILY');
    assert.equal(one('[data-simple-basis=DAILY]').getAttribute('aria-selected'),'true');
    assert.equal(partial.simpleQuote.flexBasis,'');assert.equal(saved.simpleQuote.flexBasis,'MONTH');
    assert.deepEqual(f.failures,[]);workspace.dispose();
  }finally{f.close();}
});

test('detailed Q4 missing dialog exposes real editable errors without saving its provisional mode',async()=>{
  const f=setup();try{
    const workspace=await f.mount('detailed',{fixtureScope:true});
    assert.equal((await workspace.applyScenario({screen:'q4',state:'missing-dialog'})).ok,true);await settle();
    const dialog=f.root.querySelector('#q4-regular-dialog'),before=workspace.snapshot();
    assert.equal(dialog.open,true);
    assert.equal(dialog.querySelectorAll('[data-choice=delivery][aria-pressed=false][aria-invalid=true]').length,3);
    assert.equal(dialog.querySelectorAll('[data-qty][aria-invalid=true]').length,2);
    const contacts=dialog.querySelector('#q4-contact-global');
    assert.equal(contacts.getAttribute('role'),'group');
    assert.equal(contacts.hasAttribute('aria-required'),false);
    assert.match(dialog.querySelector('#'+contacts.getAttribute('aria-labelledby')).textContent,/한 가지 이상 필수/);
    assert.equal(contacts.querySelectorAll('input[type=checkbox]').length,4);
    assert.equal(contacts.querySelector('input:required,input[aria-required=true]'),null);
    assert.doesNotMatch(dialog.textContent,/주문 방식을 선택해 주세요/);
    assert.match(dialog.textContent,/월 주문 수량을 입력해 주세요/);
    dialog.querySelector('#q4-regular-save').click();await settle();
    assert.equal(dialog.open,true);
    dialog.querySelector('[data-choice=delivery][data-value=FLEX]').click();await settle();
    assert.equal(dialog.querySelector('[data-choice=delivery][aria-pressed=true]').dataset.value,'FLEX');
    assert.equal(dialog.querySelector('[data-choice=delivery][aria-invalid=true]'),null);
    assert.deepEqual(workspace.snapshot().allocations,before.allocations);
    assert.deepEqual(f.failures,[]);workspace.dispose();
  }finally{f.close();}
});

test('Q4 closure errors are visible and reversible. Only one-time summaries survive method switches',async()=>{
  const f=setup();try{
    const workspace=await f.mount('detailed',{fixtureScope:true});
    assert.ok((await workspace.applyScenario({screen:'q4',state:'missing-dialog'})).ok);await settle();
    const dialog=f.root.querySelector('#q4-regular-dialog'),before=workspace.snapshot();
    const closure=()=>dialog.querySelector('.qa-closure-field');
    function checkError(bad){
      const field=closure(),group=field.querySelector('.qa-holiday-days');
      const note=dialog.querySelector('#'+group.getAttribute('aria-describedby'));
      assert.equal(field.dataset.error,String(bad));
      assert.equal(group.getAttribute('aria-invalid'),String(bad));
      assert.equal(group.querySelectorAll('[data-day][aria-invalid="'+bad+'"]').length,7);
      assert.equal(note.classList.contains('ui-feedback-sr'),false);
      assert.equal(note.hidden,!bad);
      if(bad)assert.match(note.textContent,/매장 정기 휴무일을 선택해 주세요/);
    }
    checkError(true);
    for(const selector of ['[data-day="화"]','[data-no-closure]','[data-irregular-closure]']){
      const input=closure().querySelector(selector);
      input.click();checkError(false);
      input.click();checkError(true);
      assert.equal(closure().classList.contains('qa-shake'),false,'reduced motion');
    }
    for(const mode of ['FLEX','FIXED','ONCE','FLEX']){
      dialog.querySelector('[data-choice=delivery][data-value="'+mode+'"]').click();await settle();
      assert.equal(dialog.querySelector('[data-card-kind=monthly],[data-card-kind=usage],[data-result-status]'),null);
      assert.equal(!!dialog.querySelector('[data-section=results]'),mode==='ONCE');
      if(mode==='ONCE'){
        assert.equal(closure(),null);assert.ok(dialog.querySelector('[data-card-kind=once]'));
      }else checkError(true);
    }
    assert.deepEqual(workspace.snapshot().allocations,before.allocations);
    assert.deepEqual(f.failures,[]);workspace.dispose();
  }finally{f.close();}
});

test('Q4 save reaches the closure field when it is the only unresolved input',async()=>{
  const f=setup();try{
    const workspace=await f.mount('detailed',{fixtureScope:true});
    assert.ok((await workspace.applyScenario({screen:'q4',state:'open'})).ok);await settle();
    const dialog=f.root.querySelector('#q4-regular-dialog');
    dialog.querySelector('#q4-regular-save').click();
    await until(()=>f.win.document.activeElement===dialog.querySelector('.qa-holiday-days'));
    assert.equal(f.win.document.activeElement.getAttribute('aria-invalid'),'true');
    assert.deepEqual(f.failures,[]);workspace.dispose();
  }finally{f.close();}
});

test('Q4 mixed QA has two filled, editable site drafts without claiming provider or email evidence',async()=>{
  const f=setup();try{
    const workspace=await f.mount('detailed',{fixtureScope:true});
    assert.ok((await workspace.applyScenario({screen:'q4',state:'mixed'})).ok);await settle();
    assert.equal(workspace.snapshot().lines[0].id,"sku-review-mixed-large-30");
    const snapshot=workspace.snapshot(),sites=snapshot.locations;
    assert.equal(new Set(sites.map(row=>row.road)).size,2);
    for(const site of sites){
      for(const key of ['name','road','detail','postal','email','contactPhone','storePhone'])assert.ok(site[key],key);
      assert.equal(site.addressState,'UNVERIFIED');assert.equal(site.providerId,'');
      assert.equal(site.basicInfoDraft,true);
    }
    const state=()=>f.root.querySelector('#section-q3>.accordion-trigger>.stage-check').dataset.state;
    assert.equal(state(),'draft-valid');
    assert.equal(f.root.querySelectorAll('#q3-sites .ui-completion[data-state=draft-valid]').length,2);
    assert.equal(workspace.inspect().validation.stageStates.q3.valid,false);
    assert.equal(workspace.inspect().validation.valid,false);
    assert.ok((await workspace.applyScenario({screen:'q4',state:'mixed',payload:snapshot})).ok);await settle();
    assert.equal(state(),'empty','restored data never inherits a sample indicator');
    assert.deepEqual(f.failures,[]);workspace.dispose();
  }finally{f.close();}
});

test('detailed Q4 groups saved site badges above only applicable missing fields',async()=>{
  const f=setup();try{
    const workspace=await f.mount('detailed',{fixtureScope:true});
    await workspace.applyScenario({screen:'q4',state:'mixed'});workspace.navigate({step:'q4'});await settle();
    const rows=()=>[...f.root.querySelectorAll('.q4-body-site')].map(site=>
      [...site.querySelectorAll('.q4-summary-line')].map(row=>
        [...row.querySelectorAll('.q4-summary-tag,.saved-quantity-tag')].map(tag=>tag.textContent)));
    assert.deepEqual(rows(),[[['소진 시 주문','1회 10판'],['월 수량 : 미설정']],[['1회 주문','1회 20판']]]);
    const fields=f.root.querySelectorAll('.q4-body-site:first-child .q4-summary-line .allocation-quantity');
    assert.deepEqual([...fields].map(group=>group.dataset.q4SummaryFields),['qty min max','monthly']);
    const payload=f.win.JSON.parse(JSON.stringify(workspace.snapshot()));
    payload.lines[0].qty='8000';
    Object.assign(payload.allocations[0],{monthlyPlanQty:'8000',monthlyPlanSource:'manual',monthlyPlanUnit:'tray',
      monthlyDemandBasis:'package-plan',monthlyDemandQty:'',monthlyAllocationContract:'2.0.0'});
    payload.allocations[1].oneTimeDeliveryQty='';
    assert.ok((await workspace.applyScenario({screen:'q4',state:'mixed',payload})).ok);await settle();
    assert.deepEqual(rows(),[[['소진 시 주문','월 8,000판','1회 10판']],[['1회 주문'],['회당 수량 : 미설정']]]);
    workspace.dispose();assert.deepEqual(f.failures,[]);
  }finally{f.close();}
});

test('detailed Q4 shows unset methods and retains an oversized monthly draft without saving it',async()=>{
  const f=setup();try{
    const workspace=await f.mount('detailed',{fixtureScope:true});
    await workspace.applyScenario({screen:'q4',state:'missing'});workspace.navigate({step:'q4'});await settle();
    const row=f.root.querySelector('.q4-body-item');
    assert.match(row.querySelector('.q4-summary-tag:last-child').textContent,/주문 방식 미설정/);
    assert.equal(row.dataset.error,'true');
    assert.equal(row.dataset.expanded,'true');
    assert.equal(row.querySelector('[data-allocation]').getAttribute('aria-invalid'),'true');
    assert.deepEqual([...row.querySelectorAll('[data-q4-summary-fields]')].map(group=>[...group.querySelectorAll('[data-unset]')].map(badge=>badge.textContent)),
      [['주문 방식 : 미설정'],['월 수량 : 미설정','회당 수량 : 미설정']]);
    assert.ok(workspace.inspect().validation.exposedErrors.every(issue=>issue.stage==='q4'));
    await workspace.applyScenario({screen:'q4',state:'open'});await settle();
    const dialog=f.root.querySelector('#q4-regular-dialog'),before=workspace.snapshot();
    assert.equal(dialog.open,true);assert.equal(String(before.lines[0].qty),'100');
    const enter=value=>{
      const input=dialog.querySelector('[data-qty="0:monthly"]');
      input.focus();input.value=value;input.dispatchEvent(new f.win.InputEvent('input',{bubbles:true,inputType:'insertText',data:value}));
    };
    enter('12345');await settle();
    dialog.querySelector('#q4-regular-save').click();await settle();
    assert.equal(dialog.open,true);
    const current=()=>dialog.querySelector('[data-qty="0:monthly"]');
    assert.equal(current().value,'12,345');assert.equal(current().getAttribute('aria-invalid'),'true');
    const error=dialog.querySelector('#'+current().id+'-error');
    assert.equal(error.hidden,false);assert.equal(error.classList.contains('ui-feedback-sr'),false);
    assert.match(error.textContent,/100판/);
    assert.deepEqual(workspace.snapshot().allocations,before.allocations);
    enter('100');await settle();
    assert.equal(current().getAttribute('aria-invalid'),'false');
    assert.deepEqual(workspace.snapshot().allocations,before.allocations);
    workspace.dispose();assert.deepEqual(f.failures,[]);
  }finally{f.close();}
});

test('closed business and delivery headers accept horizontal swipes, preserve scrolling, and retain their original confirmation transactions',async()=>{
  const f=setup();try{
    const workspace=await f.mount('detailed',{fixtureScope:true});
    const pointer=(element,type,x,y=12)=>{const event=new f.win.MouseEvent(type,{bubbles:true,cancelable:true,button:0,clientX:x,clientY:y});Object.defineProperties(event,{pointerId:{value:1},isPrimary:{value:true}});element.dispatchEvent(event);};
    const swipe=(element,{vertical=false,cancel=false}={})=>{pointer(element,'pointerdown',160);pointer(element,'pointermove',vertical?157:70,vertical?80:14);pointer(element,cancel?'pointercancel':'pointerup',vertical?155:50,vertical?110:15);};
    assert.equal((await workspace.applyScenario({screen:'q3',state:'closed'})).ok,true);workspace.navigate({step:'q3'});await settle();
    const siteHeader=f.root.querySelector('.q3-site-accordion>.accordion-trigger'),siteBefore=JSON.stringify(workspace.snapshot());
    swipe(siteHeader,{vertical:true});assert.equal(siteHeader.getAttribute('aria-expanded'),'false','a vertical scroll must not open actions');
    swipe(siteHeader,{cancel:true});assert.equal(siteHeader.getAttribute('aria-expanded'),'false','canceled pointer gestures do not open actions');
    swipe(siteHeader);assert.equal(siteHeader.getAttribute('aria-expanded'),'true');
    const siteAction=f.root.querySelector('[data-site-delete]');assert.equal(siteAction.closest('[data-saved-row]').dataset.savedOpen,'true');
    assert.equal(JSON.stringify(workspace.snapshot()),siteBefore,'revealing actions changes no stored model');
    siteAction.click();const siteDialog=f.root.querySelector('#q3-action-confirm');assert.equal(siteDialog.open,true);
    siteDialog.querySelector('[data-q3-confirm-cancel]').click();await until(()=>!siteDialog.open);assert.equal(JSON.stringify(workspace.snapshot()),siteBefore,'cancel preserves business and allocation records');
    assert.equal((await workspace.applyScenario({screen:'q4',state:'mixed'})).ok,true);workspace.navigate({step:'q4'});await settle();
    const deliveryHeader=f.root.querySelector('.q4-body-toggle'),before=workspace.snapshot();assert.equal(before.allocations.length,2);
    assert.deepEqual([...deliveryHeader.querySelectorAll('.q4-summary-tag')].map(tag=>tag.textContent),['2개 사업장','혼합 주문']);
    swipe(deliveryHeader);assert.equal(deliveryHeader.getAttribute('aria-expanded'),'true');
    const controls=f.root.querySelector('.q4-item-controls');
    assert.deepEqual([...controls.querySelectorAll('button')].map(button=>button.textContent),['수정하기','납품 사업장 변경']);
    assert.equal(f.root.querySelector('.q4-body-site [data-edit-allocation]'),null);
    const actions=[...f.root.querySelectorAll('.q4-body-item [data-delete-allocation]')];assert.equal(actions.length,2);
    assert.ok(actions.every(action=>action.textContent==='해제'&&action.closest('[data-saved-row]').dataset.savedOpen==='true'));
    actions[0].click();const confirmation=f.root.querySelector('#q4-delete-confirm');assert.equal(confirmation.open,true);
    assert.match(confirmation.querySelector('h2').textContent,/연결을 해제/);assert.equal(f.root.querySelector('#q4-delete-commit').textContent,'해제');
    f.root.querySelector('#q4-delete-cancel').click();await until(()=>!confirmation.open);assert.equal(workspace.snapshot().allocations.length,2);
    actions[0].click();const removed=actions[0].dataset.deleteAllocation;f.root.querySelector('#q4-delete-commit').click();await until(()=>workspace.snapshot().allocations.length===1);await until(()=>!confirmation.open);
    assert.equal(workspace.snapshot().allocations[0].id,before.allocations.find(row=>row.id!==removed).id,'the existing transaction removes only the selected allocation');
    assert.equal(workspace.snapshot().locations.length,2);assert.equal(workspace.snapshot().lines[0].id,before.lines[0].id);
    workspace.dispose();assert.deepEqual(f.failures,[]);
  }finally{f.close();}
});

test('a delayed stage focus cannot leave a visible application control for a hidden, inert or non-form quote workspace',async()=>{
  const f=setup();try{
    const workspace=await f.mount('detailed'),outside=f.win.document.getElementById('outside');
    for(const state of ['hidden','inert','home']){
      f.root.hidden=false;f.root.inert=false;assert.equal(workspace.navigate({step:'q1'}),true);
      if(state==='home')assert.equal(workspace.navigate({page:'home'}),true);else f.root[state]=true;
      outside.focus();await new Promise(resolve=>setTimeout(resolve,90));assert.equal(f.win.document.activeElement,outside,state);
    }
    workspace.dispose();assert.deepEqual(f.failures,[]);
  }finally{f.close();}
});

test('inactive preview initialization and Q1 scenario keep the native modal without requesting focus, while user entry retains editor focus',async()=>{
  const f=setup();let focused=false,activated=false;const attempts=[],nativeOpens=[];
  try{
    Object.defineProperty(f.win.document,'hasFocus',{value:()=>focused});
    Object.defineProperty(f.win.navigator,'userActivation',{value:{get isActive(){return activated;}}});
    const focus=f.win.HTMLElement.prototype.focus;
    f.win.HTMLElement.prototype.focus=function(options){
      attempts.push({id:this.id,allowed:focused||activated});
      assert.ok(focused||activated,'an inactive preview must not attempt programmatic focus');
      return focus.call(this,options);
    };
    // Model the native dialog focus eligibility separately from the explicit
    // application focus calls. Chromium skips this step for an inert dialog.
    f.win.HTMLDialogElement.prototype.showModal=function(){
      nativeOpens.push({id:this.id,inert:this.hasAttribute('inert')});this.open=true;
      if(!this.hasAttribute('inert'))(this.querySelector('button,input')||this).focus();
    };
    for(const mode of ['simple','detailed']){
      focused=false;activated=false;const beforeAttempts=attempts.length;
      const workspace=await f.mount(mode,{fixtureScope:true});
      assert.equal(workspace.navigate({step:'q2'}),true);
      assert.equal((await workspace.applyScenario({screen:'q1',state:'edit'})).ok,true);
      await new Promise(resolve=>setTimeout(resolve,90));
      const dialog=f.root.querySelector('#sku-dialog');
      assert.equal(dialog.open,true);assert.equal(dialog.hasAttribute('inert'),false);
      assert.deepEqual(nativeOpens.at(-1),{id:'sku-dialog',inert:true});
      assert.equal(attempts.length,beforeAttempts,'initial stages and scenario editor preserve the parent focus');
      const before=JSON.stringify(workspace.snapshot());
      activated=true;f.root.querySelector('#cancel-sku').click();await until(()=>!dialog.open);
      assert.equal(JSON.stringify(workspace.snapshot()),before,'cancel retains saved Q1/Q2 values');
      const opener=f.root.querySelector('[data-edit]');opener.focus();focused=true;activated=false;opener.click();
      await until(()=>dialog.contains(f.win.document.activeElement));
      await new Promise(resolve=>setTimeout(resolve,40));
      assert.deepEqual(nativeOpens.at(-1),{id:'sku-dialog',inert:false});
      assert.equal(f.win.document.activeElement,f.root.querySelector('#picks-housing button[aria-pressed="true"]'));
      f.root.querySelector('#cancel-sku').click();await until(()=>!dialog.open);
      await until(()=>f.win.document.activeElement===f.root.querySelector('[data-edit]'));
      assert.equal(JSON.stringify(workspace.snapshot()),before);
      workspace.navigate({step:'q2'});await until(()=>f.win.document.activeElement===f.root.querySelector('#section-q2>.accordion-trigger'));
      assert.equal(f.root.querySelector('[data-line-qty]').value,'100');
      assert.equal(f.root.querySelector('[data-line-price]').value.replaceAll(',',''),'5000');
      workspace.dispose();
    }
    assert.ok(attempts.length>0);assert.ok(attempts.every(row=>row.allowed));assert.deepEqual(f.failures,[]);
  }finally{f.close();}
});

test('inactive stage navigation preserves scroll without focus, rechecks document ownership and restores inert attributes on errors',async()=>{
  const f=setup();let focused=false;const attempts=[],scrolls=[];
  try{
    Object.defineProperty(f.win.document,'hasFocus',{value:()=>focused});
    Object.defineProperty(f.win.navigator,'userActivation',{value:{isActive:false}});
    const focus=f.win.HTMLElement.prototype.focus;
    f.win.HTMLElement.prototype.focus=function(options){attempts.push(this);return focus.call(this,options);};
    f.win.HTMLElement.prototype.scrollIntoView=function(options){scrolls.push({target:this,options});};
    const workspace=await f.mount('detailed');
    await until(()=>scrolls.at(-1)?.target===f.root.querySelector('#section-q1>.accordion-trigger'));
    assert.equal(attempts.length,0,'inactive initial mount scrolls to Q1 without taking parent focus');
    assert.equal(workspace.navigate({step:'q2'}),true);
    await until(()=>scrolls.at(-1)?.target===f.root.querySelector('#section-q2>.accordion-trigger'));
    assert.deepEqual({...scrolls.at(-1).options},{block:'nearest',behavior:'instant'});
    assert.equal(attempts.length,0,'an inactive stage change retains its original scroll and skips only focus');
    focused=true;assert.equal(workspace.navigate({step:'q1'}),true);focused=false;
    await until(()=>scrolls.at(-1)?.target===f.root.querySelector('#section-q1>.accordion-trigger'));
    assert.equal(attempts.length,0,'a later loss of document focus skips focus while preserving stage scroll');
    const environment=f.win.QuoteWorkspaceTest.createResearchQuoteEnvironment(f.root,{mode:'detailed',partition:'a'.repeat(64),services:f.services});
    const dialog=f.win.document.createElement('dialog');dialog.setAttribute('inert','preserved');f.root.append(dialog);
    dialog.showModal=()=>{assert.equal(dialog.hasAttribute('inert'),true);throw Error('native-open-failed');};
    assert.throws(()=>environment.showModal(dialog),/native-open-failed/);assert.equal(dialog.getAttribute('inert'),'preserved');
    dialog.removeAttribute('inert');assert.throws(()=>environment.showModal(dialog),/native-open-failed/);assert.equal(dialog.hasAttribute('inert'),false);
    environment.dispose();workspace.dispose();
    focused=true;const entered=await f.mount('detailed',{step:'q2'});
    await until(()=>f.win.document.activeElement===f.root.querySelector('#section-q2>.accordion-trigger'));
    assert.ok(attempts.length>0,'first entry from the focused application retains the regular accordion focus');
    entered.dispose();assert.deepEqual(f.failures,[]);
  }finally{f.close();}
});

test('saved-site availability follows the active workspace and ignores late data after disposal',async()=>{
  const f=setup(),requests=[];
  try{
    const adapter={ready:Promise.resolve(),roleRequest:(path,body,signal)=>new Promise(resolve=>requests.push({path,signal,resolve}))};
    const services={...f.services,adapter,context:{actor:{authenticated:true},endpoints:{role:'/__qa_fixture/role'}}};
    const open=()=>f.mount('detailed',{step:'q3',fixtureScope:true,services});
    const original=await open();
    await until(()=>requests.length===1);
    const old=f.root.querySelector('[data-order-saved-business-open]');
    assert.equal(old.hidden,true);
    original.dispose();
    assert.equal(requests[0].signal.aborted,true);
    const current=await open();
    await until(()=>requests.length===2);
    const trigger=f.root.querySelector('[data-order-saved-business-open]');
    requests[0].resolve({businesses:[{id:'former',profile:{name:'이전 주소록'}}]});
    requests[1].resolve({businesses:[]});
    await settle();
    assert.equal(trigger.hidden,true);
    f.win.dispatchEvent(new f.win.Event('focus'));
    await until(()=>requests.length===3);
    requests[2].resolve({businesses:[{id:'current',profile:{name:'현재 주소록'}}]});
    await until(()=>!trigger.hidden);
    current.dispose();
    f.win.dispatchEvent(new f.win.Event('focus'));
    await settle();
    assert.equal(requests.length,3);
    assert.deepEqual(f.failures,[]);
  }finally{f.close();}
});

test('quote import and disposal preserve the already installed application contact owner',async()=>{
  const f=setup();let regular,release;try{
    regular=await f.win.QuoteWorkspaceTest.createParentServices({document:f.win.document,origin:f.win.location.origin,crypto:webcrypto,fetcher:f.win.fetch});
    release=regular.installRegularGlobals(f.win);const owner=f.win.OrderPhone,mail=f.win.OrderEmailUI;
    const input=f.win.document.createElement('input');input.type='tel';f.win.document.body.append(input);const phone=regular.mountPhone(input);phone.set('02-1234-5678');
    const workspace=await f.mount('detailed',{fixtureScope:true,services:{...f.services,regular}});
    assert.equal(f.win.OrderPhone,owner);assert.equal(f.win.OrderEmailUI,mail);assert.equal(regular.hasRegularGlobals(f.win),true);
    assert.equal((await workspace.applyScenario({screen:'q3',state:'open'})).ok,true);
    const inside=f.root.querySelector('#site-contact-phone'),insideEmail=f.root.querySelector('#site-email'),original=f.win.OrderPhone.instance(inside),bound=regular.mountPhone(inside);
    assert.ok(original);assert.equal(bound.get(),original.get());assert.equal(f.root.querySelectorAll('#site-contact-phone').length,1);
    workspace.dispose();await settle();assert.equal(f.win.OrderPhone,owner);assert.equal(f.win.OrderEmailUI,mail);assert.equal(regular.hasRegularGlobals(f.win),true);assert.equal(phone.get(),'02-1234-5678');
    assert.equal(mail.instance(insideEmail),undefined);assert.equal(owner.instance(inside),undefined);assert.equal(regular.inspect().mountedFields,1,'only the parent form owner remains');
    phone.dispose();assert.deepEqual(f.failures,[]);
  }finally{release?.();regular?.dispose();f.close();}
});

for(const mode of ['simple','detailed']){
  test(mode+' changing only the expanded step never advances the mirror revision',async()=>{
    const f=setup();try{
      const workspace=await f.mount(mode,{services:{...f.services,context:{actor:{authenticated:true},authenticated:true}}});
      for(const [field,value]of [['housing','1'],['size','대란'],['pack','30']])f.root.querySelector('[data-pick="'+field+'"][data-value="'+value+'"]').click();
      await idle(workspace);workspace.navigate({step:'q2'});
      const qty=f.root.querySelector('[data-line-qty]');qty.value='100';qty.dispatchEvent(new f.win.InputEvent('input',{bubbles:true,inputType:'insertText',data:'100'}));await idle(workspace);
      assert.equal((await workspace.flush()).ok,true);
      const read=()=>workspace.repository.request('/drafts/'+mode),before=await read();
      assert.equal(before.data.open,'q2');assert.equal(before.data.lines[0].qty,'100');
      workspace.navigate({step:'q3'});assert.equal(workspace.inspect().step,'q3');
      assert.equal(workspace.sync.inspect().dirty,false);assert.equal((await workspace.sync.flush()).ok,true);
      const after=await read();assert.equal(after.revision,before.revision);assert.equal(after.data.open,'q2');
      workspace.dispose();assert.deepEqual(f.failures,[]);
    }finally{f.close();}
  });

  test(mode+' Q2 keeps both copies on conflict and never offers internal draft actions',async()=>{
    const f=setup();try{
      const writes=[];
      const services={...f.services,context:{actor:{authenticated:true},authenticated:true},draftRequest:async(path,body)=>{
        if(!body)return {revision:0,data:null};
        writes.push(body);throw Object.assign(Error('changed'),{status:409});
      }};
      const workspace=await f.mount(mode,{services});
      const status=f.root.querySelector('.r3-draft-status');
      assert.equal(status.hidden,true);assert.equal(status.childElementCount,0);
      for(const [field,value]of [['housing','1'],['size','대란'],['pack','30']])f.root.querySelector('[data-pick="'+field+'"][data-value="'+value+'"]').click();
      await idle(workspace);workspace.navigate({step:'q2'});
      const qty=f.root.querySelector('[data-line-qty]');qty.value='100';qty.dispatchEvent(new f.win.InputEvent('input',{bubbles:true,inputType:'insertText',data:'100'}));await idle(workspace);
      assert.equal((await workspace.flush()).status,'CONFLICT');assert.equal(status.dataset.state,'conflict');
      assert.equal(status.hidden,true);assert.equal(status.childElementCount,0);assert.equal(status.textContent,'');
      assert.equal(workspace.sync.inspect().blocked,true);assert.equal((await workspace.sync.flush()).status,'CONFLICT');
      assert.equal(writes.length,1);assert.equal(workspace.snapshot().lines[0].qty,'100');
      assert.equal((await workspace.repository.read(mode)).data.lines[0].qty,'100');
      assert.doesNotMatch(f.root.textContent,/서버 초안|다른 창|다른 탭|모드별 최근 작성/);
      workspace.dispose();assert.deepEqual(f.failures,[]);
    }finally{f.close();}
  });
}

test('research save failures allow a plain retry and remove the entire notice on success',async()=>{
  const f=setup();try{
    const writes=[];let unavailable=true;
    const services={...f.services,context:{actor:{authenticated:true},authenticated:true},draftRequest:async(path,body)=>{
      if(!body)return {revision:0,data:null};
      writes.push(body);
      if(unavailable)throw Object.assign(Error('unavailable'),{status:503});
      return {revision:body.expectedRevision+1,data:body.data};
    }};
    const workspace=await f.mount('simple',{services});
    for(const [field,value]of [['housing','1'],['size','대란'],['pack','30']])f.root.querySelector('[data-pick="'+field+'"][data-value="'+value+'"]').click();
    await idle(workspace);assert.equal((await workspace.flush()).status,'UNAVAILABLE');
    const status=f.root.querySelector('.r3-draft-status');
    assert.equal(status.hidden,false);assert.equal(status.querySelector('[role=status]').textContent,'저장 여부를 확인할 수 없어요.');
    assert.equal(status.querySelectorAll('button').length,1);assert.equal(status.querySelector('button').textContent,'다시 시도');
    unavailable=false;status.querySelector('button').click();await until(()=>status.dataset.state==='saved');
    assert.equal(status.hidden,true);assert.equal(status.childElementCount,0);
    assert.ok(writes.length>=2);assert.equal(writes[0].requestKey,writes[1].requestKey);assert.equal(writes.at(-1).data.lines.length,1);
    assert.doesNotMatch(getResearchQuoteIntegrationSource(),/서버 초안|다른 창|모드별 최근 작성/);
    workspace.dispose();assert.deepEqual(f.failures,[]);
  }finally{f.close();}
});

test('authenticated research sync and mode copy use regular storage only, picker uses the fixture adapter, and original restore rejects a stale record',async()=>{
  const f=setup();try{
    const domain=[],context={actor:{authenticated:true},endpoints:{role:'/__qa_fixture/role',price:'/__qa_fixture/price'}};
    const adapter={context,ready:Promise.resolve(),request(){throw Error('REGULAR_PRODUCT_REQUEST_MUST_NOT_RUN');},async roleRequest(path){domain.push(path);return {businesses:[{id:'research-only',profile:{name:'연구 사업장',region:'서울특별시 종로구'}}]};}};
    const otherSync={flush(){throw Error('OTHER_APPLICATION_SYNC_MUST_NOT_RUN');}};
    f.win.ORDER_APP_ADAPTER=adapter;f.win.ORDER_APP_CONTEXT=context;f.win.ORDER_QUOTE_DRAFT_SYNC=otherSync;const services={...f.services,adapter,context};
    let workspace=await f.mount('simple',{services});await workspace.sync.start();
    assert.equal(f.win.ORDER_APP_ADAPTER,adapter,'workspace adapter is virtual and preserves the application owner');
    assert.equal(f.win.ORDER_QUOTE_DRAFT_SYNC,otherSync,'mode copying must use this workspace sync, never a foreign global owner');
    for(const [field,value]of [['housing','1'],['size','대란'],['pack','30']])f.root.querySelector('[data-pick="'+field+'"][data-value="'+value+'"]').click();
    await idle(workspace);workspace.navigate({step:'q2'});const quantity=f.root.querySelector('[data-line-qty]');quantity.value='10';quantity.dispatchEvent(new f.win.InputEvent('input',{bubbles:true,inputType:'insertText',data:'10'}));await idle(workspace);
    assert.equal((await workspace.flush()).ok,true);assert.equal((await workspace.repository.request('/drafts/simple')).data.lines[0].qty,'10');
    const saved=await workspace.repository.read('simple');quantity.value='12';quantity.dispatchEvent(new f.win.InputEvent('input',{bubbles:true,inputType:'insertText',data:'12'}));await idle(workspace);
    assert.equal((await workspace.restoreDraft(saved)).status,'CONFLICT');assert.equal(workspace.snapshot().lines[0].qty,'12');
    const current=await workspace.repository.read('simple');assert.equal((await workspace.restoreDraft(current)).ok,true);
    workspace.navigate({step:'q3'});const trigger=f.root.querySelector('[data-order-saved-business-open]');await until(()=>!trigger.hidden);trigger.click();await until(()=>f.root.querySelector('#saved-business-picker input[type=checkbox]'));
    assert.deepEqual(domain,['/businesses','/businesses']);assert.equal(f.root.querySelector('#saved-business-picker input').value,'research-only');
    f.root.querySelector('#saved-business-picker [data-copy-cancel]').click();await settle();
    f.root.querySelector('#quote-mode-switch').click();await settle();const dialog=f.root.querySelector('#quote-mode-dialog');dialog.querySelector('[data-mode-option]').checked=true;dialog.querySelector('[data-mode-confirm]').click();await until(()=>f.navigate.some(value=>value.type==='mode'));
    workspace.dispose();workspace=await f.mount('detailed',{services});assert.equal(workspace.snapshot().lines[0].qty,'12');assert.equal((await workspace.repository.request('/drafts/detailed')).data.lines[0].qty,'12');
    workspace.dispose();assert.equal(f.win.ORDER_APP_ADAPTER,adapter);assert.equal(f.win.ORDER_QUOTE_DRAFT_SYNC,otherSync);assert.equal(f.calls.length,0,'no regular API or undeclared native fetch can escape the quote environment');
    assert.ok(Object.keys(f.win.localStorage).every(key=>key.startsWith('order.app.test-account:')));assert.deepEqual(f.failures,[]);
  }finally{f.close();}
});

// Exercise the two served ESM entries in each isolated DOM, including their
// shared lock and issued-pass imports. Archived scene scripts are not the entry.
let resultBundle;
async function resultEntries(win){
 const {serveResearchAsset,researchAssetBase}=await import('../src/server/research-app/page.mjs');
 resultBundle??=build({
  stdin:{contents:"export {mountQuoteResult} from './web/quote-result-screen.mjs'; export {modules} from './runtime/sharedQuoteResult.mjs';"},
  bundle:true,write:false,platform:'browser',format:'iife',globalName:'ResultEntries',target:'es2022',logLevel:'silent',
  plugins:[{name:'served-result',setup(builder){
   builder.onResolve({filter:/^\./},args=>({path:posix.normalize(posix.join(posix.dirname(args.importer),args.path)),namespace:'result'}));
   builder.onLoad({filter:/.*/,namespace:'result'},async({path})=>{
    const response=await serveResearchAsset(researchAssetBase+path);
    assert.equal(response.status,200,path);
    return {contents:await response.text(),loader:'js'};
   });
  }}]
 });
 const {mountQuoteResult,modules}=win.eval((await resultBundle).outputFiles[0].text+'\nResultEntries');
 return {mount:mountQuoteResult,review:modules.find(row=>row.id==='quote-result')};
}

test('result recompare keeps the native modal and gives initial focus only to an active document or user activation',async()=>{
 const {researchScene}=await import('../src/server/research-app/page.mjs');
 const scene=await researchScene('quote-result','recompare');
 assert.equal(scene.family,'sharedQuoteResult');
 for(const entry of ['quote','review'])for(const [focused,activated] of [[false,false],[true,false],[false,true]]){
  const dom=new JSDOM('<main><div data-review-result></div></main>',{runScripts:'outside-only',pretendToBeVisual:true});
  const w=dom.window,doc=w.document,root=doc.querySelector('main'),host=root.querySelector('[data-review-result]');
  const attempts=[],opens=[];let dispose;
  w.matchMedia=()=>({matches:true});
  Object.defineProperty(doc,'hasFocus',{value:()=>focused});Object.defineProperty(w.navigator,'userActivation',{value:{isActive:activated}});
  const focus=w.HTMLElement.prototype.focus;w.HTMLElement.prototype.focus=function(options){attempts.push(this);return focus.call(this,options);};
  w.HTMLDialogElement.prototype.showModal=function(){opens.push({dialog:this,inert:this.hasAttribute('inert')});this.open=true;if(!this.hasAttribute('inert'))this.querySelector('button').focus();};
  w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
  try{
   const {mount,review}=await resultEntries(w);
   if(entry==='quote'){
    const view=mount(host,{brand:false,reducedMotion:()=>true});
    dispose=()=>view.clear();view.show({state:'expired',issued:Date.parse('2026-11-14T00:00:00+09:00'),end:Date.parse('2026-11-21T00:00:00+09:00')});view.chooseConditions();
   }else{
    dispose=review.mount(root,'recompare',{select(){}});
   }
   const dialog=doc.querySelector('dialog');assert.ok(dialog?.open,entry);
   assert.equal(dialog.getAttribute('aria-label'),'어떤 조건으로 다시 비교할까요?');
   assert.equal(opens.length,1);assert.equal(opens[0].dialog,dialog);assert.equal(opens[0].inert,!(focused||activated));
   assert.equal(attempts.length,focused||activated?1:0,entry+' must preserve inactive parent focus');
   assert.equal(dialog.hasAttribute('inert'),false,'native modal remains interactive after its synchronous open');
   assert.deepEqual([...dialog.querySelectorAll('button')].map(button=>button.textContent),['새로운 견적','동일한 조건']);
   dialog.close();assert.equal(doc.querySelector('dialog'),null);
  }finally{dispose?.();dom.window.close();}
 }
});

test('result footer keeps native labels for every action, including both delivery detail views',async()=>{
 const {researchScene}=await import('../src/server/research-app/page.mjs');
 const dom=new JSDOM('<main><div data-review-result></div></main>',{runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window,root=w.document.querySelector('main'),actions=[];
 w.matchMedia=()=>({matches:true});
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
 w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
 try{
   const scene=await researchScene('quote-result','saving');
   assert.equal(scene.family,'sharedQuoteResult');
   const {review}=await resultEntries(w);
   const dispose=review.mount(root,'saving',{select:(...args)=>actions.push(args)});
   const button=name=>root.querySelector('.oq-actions [data-action='+name+']');
   const select=state=>root.dispatchEvent(new w.CustomEvent('r3-result-state',{detail:{state}}));
   const slot=button('recompare');
   const plain=()=>assert.equal(root.querySelector('.oq-actions :is([data-magnetic-action],[data-magnetic-label],[data-magnetic-material])'),null);
   plain();
   for(const state of ['new-detail','current-detail']){
     select(state);plain();
     assert.equal(button('delivery'),slot);
     assert.equal(slot.textContent,'납품 요청');
     slot.click();
     assert.deepEqual(actions.pop(),['role-delivery','']);
   }
   select('no-result');plain();
   button('back').click();
   assert.deepEqual(actions.pop(),['q2','filled']);
   select('saving');plain();
   assert.equal(button('recompare'),slot);
   button('consult').click();
   assert.deepEqual(actions,[['role-consult','']]);
   slot.click();
   assert.equal(root.querySelectorAll('.oq-dialog[open]').length,1);
   dispose();
 }finally{dom.window.close();}
});

test('wait completion shares the BLOUB fade cursor and ignores paused, disposed or reduced-motion frames',async()=>{
 const {playQuoteCompletion}=await import('../src/server/research-app/quote-completion.mjs');
 const dom=new JSDOM('<main><section><h1>비교 중</h1><div class="mf-wait-avatar"><svg></svg></div></section></main>',{pretendToBeVisual:true});
 const w=dom.window,root=w.document.querySelector('main'),host=root.querySelector('section'),title=host.querySelector('h1');
 let frame,position=0,completed=0,destroyed=0,reduced=false;
 w.requestAnimationFrame=callback=>{frame=callback;return 1;};
 w.cancelAnimationFrame=()=>{frame=null;};
 w.matchMedia=()=>({matches:reduced});
 w.BloubR4={async mountBloub(){return {seek(time){position=time;},destroy(){destroyed++;}};}};
 const start=()=>playQuoteCompletion(root,host,{},()=>completed++);
 try{
  const first=start();await Promise.resolve();
  frame(0);frame(1650);
  assert.equal(title.style.opacity,'1');
  frame(1800);assert.ok(Math.abs(Number(title.style.opacity)-.5)<.001);
  assert.ok(Math.abs(position-1.8)<.001);
  root.dispatchEvent(new w.Event('r3-wait-pause'));assert.equal(frame,null);
  root.dispatchEvent(new w.Event('r3-wait-resume'));frame(5000);
  assert.equal(completed,0,'paused time cannot skip the last frame');
  frame(5151);assert.equal(title.style.opacity,'0');assert.equal(position,1.95);assert.equal(completed,1);
  first.destroy();assert.equal(title.style.opacity,'');
  const abandoned=start();abandoned.destroy();await Promise.resolve();
  assert.equal(destroyed,2);assert.equal(completed,1);
  reduced=true;const immediate=start();assert.equal(completed,2);immediate.destroy();
 }finally{dom.window.close();}
});

test('result graph and exact amount use one decelerating 1.2 second animation',async()=>{
 const dom=new JSDOM('<main></main>',{runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window,host=w.document.querySelector('main');
 let frame;
 w.requestAnimationFrame=fn=>{frame=fn;return 1;};
 w.matchMedia=()=>({matches:false});
 w.performance.now=()=>0;
 try{
  const {mount}=await resultEntries(w);
  const view=mount(host,{brand:false});
  view.show({state:'saving',current:'12000',proposed:'10000',difference:'2000'});
  const bar=host.querySelector('[data-kind=proposed]');
  for(const [t,price] of [[300,4375],[600,7500],[900,9375],[1200,10000]]){
   frame(t);
   assert.equal(Number(bar.style.getPropertyValue('--grow')),price/10000);
   assert.equal(Number(bar.querySelector('.oq-price-value').textContent.replaceAll(',','')),price);
  }
  assert.equal(bar.querySelector('.oq-price-reel'),null);
  view.clear();
 }finally{dom.window.close();}
});

test('result guide counts its first view even if the user leaves without tapping',async()=>{
 const dom=new JSDOM('<main></main>',{runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window,host=w.document.querySelector('main');
 w.matchMedia=()=>({matches:true});
 try{
  const {mount}=await resultEntries(w);
  let impressions=0;
  const options={brand:false,reducedMotion:()=>true,get guide(){return !impressions;},onGuideSeen(){impressions++;}};
  const model={state:'saving',current:'1200',proposed:'1100',difference:'100'};
  const first=mount(host,options);
  first.show(model);first.show(model);
  assert.equal(host.querySelector('.oq-guide').hidden,false);
  assert.equal(impressions,1);
  first.clear();
  const returning=mount(host,options);
  returning.show(model);
  assert.equal(host.querySelector('.oq-guide').hidden,true);
  returning.clear();
 }finally{dom.window.close();}
});

test('issued and expiry dates appear together only when disclosed on the regular and review result screens',async()=>{
 const {researchScene}=await import('../src/server/research-app/page.mjs');
 const dom=new JSDOM('<main><div data-review-result></div></main>',{runScripts:'outside-only',pretendToBeVisual:true});
 const w=dom.window,root=w.document.querySelector('main'),host=root.querySelector('[data-review-result]');
 w.matchMedia=()=>({matches:true});
 w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
 w.HTMLDialogElement.prototype.close=function(){this.open=false;this.dispatchEvent(new w.Event('close'));};
 try{
  const {mount,review}=await resultEntries(w);
  const actions=[],view=mount(host,{brand:false,reducedMotion:()=>true,onAction:action=>actions.push(action)});
  const issued=Date.parse('2026-11-14T00:00:00+09:00'),end=Date.parse('2026-11-21T00:00:00+09:00');
  for(const start of [undefined,NaN,end,end+1,issued]){
   view.show({state:'expired',issued:start,end,proposed:'11940000'});
   assert.equal(host.querySelector('.oq-note').textContent,start===issued?'견적 유효기간\n2026.11.14 ~ 2026.11.21':'견적 만료일 2026.11.21');
   assert.equal(host.querySelectorAll('.oq-series:not([hidden])').length,0);
   const details=host.querySelector('.oq-expired-details');assert.equal(details.hidden,false);details.click();
   const dialog=host.querySelector('dialog');assert.ok(dialog.open);
   assert.equal(dialog.getAttribute('aria-label'),'견적 상세보기');
   assert.ok(dialog.textContent.includes(host.querySelector('.oq-note').textContent));
   assert.doesNotMatch(host.textContent,/11,?940,?000/,'expired prices stay absent even when supplied to the renderer');
   assert.deepEqual([...dialog.querySelectorAll('button')].map(button=>button.getAttribute('aria-label')||button.textContent),['닫기','상담 예약','동일한 견적 재검색']);
   assert.equal(dialog.querySelector('.oq-pass-flip'),null);
   assert.equal(dialog.querySelectorAll('.oq-pass-face').length,1);
   dialog.querySelector('.oq-pass-cta').click();assert.equal(host.querySelector('dialog'),null);
  }
  assert.deepEqual(actions,Array(5).fill('same'),'the previous quote action retains the caller’s conditions handler');
  host.querySelector('.oq-expired-details').click();
  host.querySelector('.oq-pass-consult').click();
  assert.equal(actions.at(-1),'consult');assert.equal(host.querySelector('dialog'),null);
  view.show({state:'expired',issued,end,historyGraph:{state:'offer',proposed:'11940000'}});
  host.querySelector('.oq-expired-details').click();
  const ticket=host.querySelector('.oq-previous-pass');
  assert.match(ticket.textContent,/11,940,000 원/);
  view.show({state:'unverified'});
  assert.ok(host.querySelector('.oq-lock'));
  assert.equal(host.querySelector('.oq-expired-details'),null,'relocking removes the previous-quote action');
  assert.doesNotMatch(host.innerHTML,/11,?940,?000/);
  assert.equal(ticket.textContent,'','a detached ticket retains no historical prices after relocking');
  view.clear();const scene=await researchScene('quote-result','expired');
  assert.equal(scene.family,'sharedQuoteResult');
  const dispose=review.mount(root,'expired',{select(){}});
  assert.equal(host.querySelector('.oq-note').textContent,'견적 유효기간\n2026.11.14 ~ 2026.11.21');
  const bars=[...host.querySelectorAll('.oq-series:not([hidden])')];assert.equal(bars.length,2);
  assert.deepEqual(bars.map(bar=>bar.querySelector('.oq-price').textContent),['12,540,000 원','11,940,000 원']);
  assert.ok(bars.every(bar=>bar.disabled));assert.equal(bars[1].dataset.accent,'true');
  dispose?.();
 }finally{dom.window.close();}
});

test('issued result gate uses the live actor and re-reads the same quote after verification',async()=>{
  const f=setup(),id='qa-access-case',requests=[],actions=[];
  try{
    f.dom.reconfigure({url:'https://research.example/ia?view=research-r3&quote='+id});
    const actor={authenticated:false};
    let status=401;
    f.services.context={actor,endpoints:{price:'/api/ia/r3-price',role:'/api/ia/r3-role'}};
    f.services.adapter={ready:Promise.resolve(),async priceRequest(path){
      requests.push(path);
      if(path.startsWith('/quote-preview?'))return {preview:{band:'neutral',direction:'unknown'}};
      if(status!==200)throw Object.assign(Error('ACCESS_REQUIRED'),{status});
      return {id,status:'ISSUED',expiresAt:new Date(Date.now()+86400000).toISOString(),issuedAt:new Date().toISOString(),
        response:{status:'OK',completion:'COMPLETE',quotes:[{currency:'KRW',total:{minorUnits:'738241',decimal:'738241',scale:0},comparisonEligibility:'INELIGIBLE'}]}};
    }};
    f.services.onAuthRequest=action=>actions.push(action);
    const workspace=await f.mount();
    const result=()=>f.root.querySelector('#receipt');
    const open=async()=>{await workspace.navigate({page:'result'});await settle();};
    await open();
    const guest=result().querySelector('.oq-lock');
    assert.equal(guest.dataset.state,'guest');assert.doesNotMatch(result().innerHTML,/738,?241|최저가를 찾았어요!/);
    const preview='/quote-preview?id='+id,detail='/quote?id='+id+'&history=graph';
    assert.deepEqual(requests,[preview]);
    guest.querySelector('[data-action=signup]').click();assert.deepEqual(actions,['signup']);
    guest.querySelector('[data-action=consult]').click();assert.equal(f.navigate.at(-1).screen,'role-consult');
    actor.authenticated=true;status=403;await open();
    assert.equal(result().querySelector('.oq-lock').dataset.state,'unverified');
    result().querySelector('[data-action=verify]').click();assert.deepEqual(actions,['signup','verify']);
    status=200;await open();assert.equal(result().querySelector('.oq-lock'),null);
    assert.equal(result().querySelector('[data-order-result]').dataset.state,'offer');
    assert.match(result().textContent,/738,241/);
    status=403;await open();assert.doesNotMatch(result().innerHTML,/738,?241/);
    assert.deepEqual(requests,[preview,detail,preview,detail,detail,preview]);
    workspace.dispose();
  }finally{f.close();}
});

test('simple Q3 keeps the shared district as site 1 across edits, count changes and remount',async()=>{
  const f=setup();let w;
  try{
    w=await f.mount('simple',{step:'q3'});
    const find=selector=>f.root.querySelector(selector),count=find('#simple-site-count'),multi=find('#simple-regions-differ');
    const first=find('#simple-region-leaf'),state=()=>w.snapshot().simpleQuote;
    const choose=async (index,root,district)=>{
      const host=f.root.querySelectorAll('[data-simple-region]')[index];
      for(const field of host.querySelectorAll('input'))field.parentElement.getBoundingClientRect=()=>({left:10,right:150,top:10,bottom:54,width:140,height:44});
      host.querySelector('[data-region-toggle='+(root?'root':'leaf')+']').click();
      for(const code of [root,district].filter(Boolean))host.querySelector('[data-region-option="'+code+'"]').click();
      await idle(w);
    };
    const toggle=async()=>{multi.click();await idle(w);assert.equal(find('#simple-region-leaf'),first);};
    const resize=async value=>{
      count.focus();count.value=value;
      count.dispatchEvent(new f.win.InputEvent('input',{bubbles:true,inputType:'insertText',data:value}));
      count.blur();await idle(w);
    };
    await resize('2');await choose(0,'1100000000','1111000000');await toggle();
    assert.equal(first.value,'종로구');
    assert.equal(state().sites[0].regionSelection.leafCode,'1111000000');
    assert.equal(state().sites[1].regionSelection,null);
    find('#q3-next').click();await settle();assert.equal(w.inspect().step,'q3');
    await choose(1,'1100000000','1114000000');await toggle();await choose(0,null,'1117000000');await toggle();
    const rows=()=>Array.from(state().sites,site=>site.regionSelection?.leafLabel);
    assert.deepEqual(rows(),['용산구','중구']);
    await choose(0,null,'1111000000');await toggle();
    assert.equal(state().sharedRegion,'서울특별시 종로구');
    first.value='강';first.dispatchEvent(new f.win.InputEvent('input',{bubbles:true,data:'강'}));
    await toggle();await resize('3');await resize('2');
    assert.equal(first.value,'강');assert.deepEqual(rows(),['종로구','중구']);
    find('#q3-next').click();await settle();assert.equal(w.inspect().step,'q3','unconfirmed query blocks the previous selection');
    first.dispatchEvent(new f.win.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    await choose(0,null,'1168000000');find('#q3-next').click();await until(()=>w.inspect().step==='q4');
    await idle(w);w.dispose();w=await f.mount('simple',{step:'q3'});
    assert.deepEqual(rows(),['강남구','중구']);
    assert.deepEqual(Array.from(f.root.querySelectorAll('[data-region-query=leaf]'),el=>el.value),rows());
    assert.deepEqual(f.failures,[]);
  }finally{w?.dispose();f.close();}
});

test('simple Q3 expands an untouched directory without overriding a typed or chosen shared location',async()=>{
  const f=setup();let w;
  try{
    const records=['부산 해운대구','서울 중구'].map((region,i)=>({id:'store-'+i,profile:{name:'가게 '+i,region}}));
    const toggle=async()=>{f.root.querySelector('#simple-regions-differ').click();await idle(w);};
    const state=()=>w.snapshot().simpleQuote;
    for(const kind of ['empty','typed','selected']){
      w=await f.mount('simple',{fixtureScope:true,namespace:'region-'+kind});
      const result=await w.applyScenario({screen:kind==='selected'?'q4':'q3',state:'open'});
      assert.ok(result.ok,kind+' '+result.status);
      await w.app.savedBusinessBridge.registerDirectory(records,()=>true);
      const city=f.root.querySelector('#simple-region-root');
      if(kind==='typed'){
        city.dispatchEvent(new f.win.CompositionEvent('compositionstart',{bubbles:true}));
        city.value='서';city.dispatchEvent(new f.win.InputEvent('input',{bubbles:true,data:'서',isComposing:true}));
      }
      await toggle();
      if(kind==='empty'){
        assert.deepEqual(Array.from(state().sites,s=>s.regionSelection.leafLabel),['해운대구','중구']);
        assert.equal(state().sharedRegionSelection.leafLabel,'해운대구');
        await toggle();await toggle();
        assert.deepEqual(Array.from(state().sites,s=>s.id),['saved-store-0','saved-store-1']);
      }else{
        assert.equal(state().siteCount,'1');
        assert.equal(city.value,kind==='typed'?'서':'서울특별시');
        assert.equal(state().sites[0].regionSelection?.leafLabel,kind==='typed'?undefined:'종로구');
        if(kind==='typed')city.dispatchEvent(new f.win.CompositionEvent('compositionend',{bubbles:true}));
      }
      w.dispose();
    }
    assert.deepEqual(f.failures,[]);
  }finally{w?.dispose();f.close();}
});

test('shared-region site counts accept five digits without creating unbounded address rows',async()=>{
  const f=setup();
  try{
    const workspace=await f.mount('simple',{step:'q3'});
    const input=f.root.querySelector('#simple-site-count'),different=f.root.querySelector('#simple-regions-differ');
    input.focus();
    for(const value of ['1','10','100','1000','10000']){
      input.value=value;
      input.dispatchEvent(new f.win.InputEvent('input',{bubbles:true,inputType:'insertText',data:'0'}));
      await idle(workspace);
    }
    input.blur();await idle(workspace);
    assert.equal(input.value,'10,000');
    assert.equal(input.getAttribute('aria-invalid'),'false');
    assert.equal(f.root.querySelectorAll('[data-simple-site-region-host]').length,0);
    different.click();
    assert.equal(different.checked,false);
    assert.match(f.root.querySelector('#err-q3').textContent,/500/);
    assert.equal(input.value,'10,000');
    input.focus();input.dispatchEvent(new f.win.KeyboardEvent('keydown',{key:'ArrowUp',bubbles:true,cancelable:true}));await idle(workspace);
    assert.equal(input.value,'10,001');
    assert.deepEqual(f.failures,[]);
    workspace.dispose();
  }finally{f.close();}
});
test('disposing a focused simple Q3 site count releases its blur validator before a detailed remount',async()=>{
  const f=setup();
  try{
    const simple=await f.mount('simple',{step:'q3'});
    const count=f.root.querySelector('#simple-site-count');
    count.focus();count.dispatchEvent(new f.win.KeyboardEvent('keydown',{key:'ArrowUp',bubbles:true,cancelable:true}));await idle(simple);
    assert.equal(count.value,'2');
    assert.equal(f.win.document.activeElement,count);
    // Chromium fires blur on removal of the focused input. JSDOM retains the
    // detached node without firing that event, so deliver it at the same boundary.
    simple.dispose();
    count.dispatchEvent(new f.win.FocusEvent('blur'));
    const detailed=await f.mount('detailed',{step:'q3',services:{...f.services,context:{actor:{authenticated:true},authenticated:true}}});
    f.root.querySelector('#add-site').click();
    assert.equal(f.root.querySelector('#site-editor-dialog').open,true);
    detailed.dispose();
    assert.deepEqual(f.failures,[]);
  }finally{f.close();}
});

test('New from an issued receipt asks before resetting a saved draft and Cancel preserves it',async()=>{
  const f=setup();
  try{
    f.services.context={actor:{authenticated:true},endpoints:{price:'/api/ia/r3-price'}};
    f.services.adapter={ready:Promise.resolve(),async priceRequest(){
      return {id:'repeat-example',status:'EXPIRED',expiresAt:'2024-01-01T00:00:00.000Z'};
    }};
    const workspace=await f.mount();
    for(const [field,value] of [['housing','1'],['size','대란'],['pack','30']])f.root.querySelector('[data-pick="'+field+'"][data-value="'+value+'"]').click();
    await idle(workspace);assert.equal((await workspace.flush()).ok,true);
    const draft=JSON.stringify(workspace.snapshot().lines);
    assert.equal(workspace.snapshot().lines.length,1);
    for(const action of ['cancel','confirm']){
      f.dom.reconfigure({url:'https://research.example/ia?view=research-r3&quote=repeat-example'});
      await workspace.navigate({page:'result'});await settle();
      f.root.querySelector('#receipt .oq-primary').click();
      f.root.querySelector('#receipt .oq-dialog[open] .oq-choice').click();
      await settle();
      const dialog=f.root.querySelector('#reset-input-confirm');
      assert.equal(dialog.open,true);
      assert.equal(JSON.stringify(workspace.snapshot().lines),draft);
      dialog.querySelector('[data-reset-'+action+']').click();
      await idle(workspace);await until(()=>!dialog.open);
      assert.equal(workspace.inspect().step,'q1');
      assert.equal(JSON.stringify(workspace.snapshot().lines),action==='cancel'?draft:'[]');
    }
    workspace.dispose();
  }finally{f.close();}
});

test('Q3 guest and empty directory use the same real editor only where available',async()=>{
 for(const mode of ['simple','detailed'])for(const authenticated of [false,true]){
  const f=setup();try{
   const requests=[],context={actor:{authenticated},authenticated,endpoints:{role:'/__qa_fixture/role'}};
   const adapter={context,ready:Promise.resolve(),async roleRequest(path){requests.push(path);return {businesses:[]};}};
   const workspace=await f.mount(mode,{fixtureScope:true,services:{...f.services,adapter,context}});
   if(mode==='detailed'&&!authenticated){
    assert.equal(workspace.navigate({step:'q3'}),false,'a guest cannot enter the detailed editor');
    assert.equal(f.root.querySelector('#site-editor-dialog').open,false);
    assert.deepEqual(requests,[]);workspace.dispose();continue;
   }
   const result=await workspace.applyScenario({screen:'q3',state:authenticated?'member-empty':'guest'});
   assert.equal(result.ok,true);await settle();
   const add=f.root.querySelector('#add-site'),picker=f.root.querySelector('[data-order-saved-business-open]');
   assert.equal(add.hidden,!authenticated);
   assert.equal(add.closest('.add-row').hidden,!authenticated);
   if(!authenticated){assert.equal(picker,null);assert.deepEqual(requests,[]);}
   else{
    assert.ok(picker.hidden);
    if(mode==='detailed'){
     assert.equal(workspace.snapshot().locations.length,0);
     assert.equal(f.root.querySelector('#q3-next').hidden,true);
    }
    const before=JSON.stringify(workspace.snapshot());
    add.click();const dialog=f.root.querySelector('#site-editor-dialog');
    assert.equal(dialog.open,true);assert.equal(dialog.querySelector('#site-email').placeholder,'example@order.ooo');
    assert.equal(dialog.querySelector('#site-editor-title').textContent,'사업장 추가');
    f.root.querySelector('#q3-address-slot').click();
    const address=f.root.querySelector('#address-editor-dialog');
    assert.ok(address.open&&dialog.open);
    assert.equal(JSON.stringify(workspace.snapshot()),before);
   }
   assert.deepEqual(f.failures,[]);workspace.dispose();
  }finally{f.close();}
 }
});

test('simple Q3 uses the regular filter inside the picker and preserves hidden checked sites',async()=>{
 const f=setup();let workspace;
 try{
  const context={authenticated:true,endpoints:{role:'/__qa_fixture/role'}};
  const businesses=['직영점','가맹점',''].map((folder,i)=>({id:'saved-'+i,profile:{name:'매장 '+i,folder,road:'서울특별시 종로구 세종대로 175'}}));
  const adapter={context,ready:Promise.resolve(),async roleRequest(){return {businesses};}};
  workspace=await f.mount('simple',{fixtureScope:true,services:{...f.services,adapter,context}});
  assert.ok((await workspace.applyScenario({screen:'q3',state:'saved-picker'})).ok);
  const modal=f.root.querySelector('#saved-business-picker'),find=selector=>modal.querySelector(selector);
  assert.equal(find('.directory-next'),null);
  assert.equal(find('[role=status]').textContent,'');
  assert.equal(find('.directory-link').textContent,'사업장 관리');
  assert.equal(find('.directory-scope select').hidden,true);
  const button=find('.directory-scope [role=combobox]'),menu=find('#'+button.getAttribute('aria-controls'));
  const press=key=>button.dispatchEvent(new f.win.KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
  button.click();
  assert.equal(menu.getAttribute('role'),'listbox');
  assert.deepEqual([...menu.children].map(row=>row.textContent),['전체 (3)','직영점 (1)','가맹점 (1)','미분류 (1)']);
  press('Escape');assert.ok(modal.open&&menu.hidden);
  assert.equal(f.win.document.activeElement,button);
  for(const folder of ['직영점','가맹점']){
   press('Enter');press('ArrowDown');press('Enter');
   assert.equal(button.textContent,folder+' (1)');
   const visible=modal.querySelectorAll('.q4-check-row:not([hidden]) input');
   assert.equal(visible.length,1);visible[0].click();
  }
  assert.equal(find('.directory-count').textContent,'2개 선택');
  find('[data-copy-apply]').click();await until(()=>!modal.open);
  assert.equal(workspace.snapshot().simpleQuote.siteCount,'2');
  assert.equal(find('#saved-business-filter'),null);
  assert.deepEqual(f.failures,[]);
 }finally{workspace?.dispose();f.close();}
});

test('Q3 saved picker reads district names from real addresses, without assuming a region',async()=>{
 const f=setup();try{
  const context={authenticated:true,endpoints:{role:'/__qa_fixture/role'}};
  const businesses=[{id:'aa',profile:{name:'첫 사업장',road:'부산 해운대구 해운대로 1'}},{id:'bb',profile:{name:'다음 사업장',region:'경기도 수원시 영통구'}},{id:'cc',profile:{name:'미정',region:'중구'}}];
  const adapter={context,ready:Promise.resolve(),async roleRequest(){return {businesses};}};
  const workspace=await f.mount('simple',{fixtureScope:true,services:{...f.services,adapter,context}});
  const result=await workspace.applyScenario({screen:'q3',state:'saved-picker'});
  assert.ok(result.ok,result.status);
  const dialog=f.root.querySelector('#saved-business-picker');assert.ok(dialog.open);
  for(const check of dialog.querySelectorAll('input[type=checkbox]'))check.click();
  dialog.querySelector('[data-copy-apply]').click();await until(()=>!dialog.open);
  const value=workspace.snapshot().simpleQuote;
  assert.equal(value.siteCount,'3');assert.equal(value.sites[0].regionSelection.rootLabel,'부산광역시');
  assert.equal(value.sites[0].regionSelection.leafLabel,'해운대구');
  assert.equal(value.sites[1].regionSelection.leafLabel,'수원시 영통구');assert.equal(value.sites[2].regionSelection,null);
  assert.equal(f.root.querySelector('#simple-site-saved-aa-leaf').value,'해운대구');
  assert.deepEqual(f.failures,[]);workspace.dispose();
 }finally{f.close();}
});

test('Q3 sample is editable and becomes a Kakao selection only after an explicit search and confirmation',async()=>{
 const f=setup(),calls=[],road='서울 종로구 세종대로 175';
 let regular,workspace;
 try{
  const fetcher=async (_url,init)=>{
   calls.push(JSON.parse(init.body));
   return Response.json({version:3,status:'OK',reason:'RESULTS',page:1,total:1,hasMore:false,
    items:[{kind:'ADDRESS',addressProvider:'KAKAO',providerId:'KAKAO:v1:'+'a'.repeat(64),road,postal:'03172',region:'서울 종로구',jibun:''}],
    sources:{place:{total:0,pageable:0,hasMore:false},address:{total:1,pageable:1,hasMore:false}}});
  };
  regular=await f.win.QuoteWorkspaceTest.createParentServices({document:f.win.document,origin:f.win.location.origin,crypto:webcrypto,
    fetcher:f.win.fetch,address:{configured:true,fetcher}});
  workspace=await f.mount('detailed',{fixtureScope:true,services:{...f.services,regular}});
  assert.ok((await workspace.applyScenario({screen:'q3',state:'open'})).ok);
  const get=id=>f.root.querySelector('#'+id),initial=workspace.snapshot().locations[0];
  assert.equal(initial.road,road);assert.equal(initial.providerId,'');assert.equal(initial.addressProvider,'');
  assert.equal(calls.length,0);
  assert.equal(get('q3-view-map').href,'https://map.kakao.com/link/search/'+encodeURIComponent(road));
  get('q3-address-slot').click();
  assert.equal(get('address-query').value,road);
  assert.equal(get('address-query').getAttribute('aria-label'),'소재지 검색');
  assert.equal(f.root.querySelector('label[for=address-query]'),null);
  await until(()=>get('address-option-0'));
  assert.deepEqual(calls,[{query:road,page:1}]);
  const query=get('address-query'),menu=get('address-dropdown');
  const press=key=>query.dispatchEvent(new f.win.KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
  assert.ok(!menu.hidden&&menu.contains(get('address-option-0')));
  assert.equal(query.getAttribute('aria-expanded'),'true');
  press('ArrowDown');assert.equal(query.getAttribute('aria-activedescendant'),'address-option-0');
  press('Escape');assert.equal(query.getAttribute('aria-expanded'),'false');
  assert.ok(menu.hidden&&get('address-editor-dialog').open);
  press('ArrowUp');assert.equal(query.getAttribute('aria-expanded'),'true');
  assert.equal(query.getAttribute('aria-activedescendant'),'address-option-0');
  assert.ok(!menu.hidden);
  assert.equal(calls.length,1,'keyboard reopening must reuse the same result');
  get('address-confirm').click();
  assert.equal(get('address-query').getAttribute('aria-invalid'),'true');
  get('address-option-0').click();get('address-detail').value='검토용 상세 주소';
  get('address-confirm').click();
  await until(()=>!get('address-editor-dialog').open);
  assert.ok(get('q3-address-slot').textContent.includes('검토용 상세 주소'));
  assert.equal(get('q3-view-map').href,'https://map.kakao.com/link/search/'+encodeURIComponent(road));
  assert.equal(workspace.snapshot().locations[0].providerId,'','parent still has to save the site');
  assert.deepEqual(f.failures,[]);
 }finally{workspace?.dispose();regular?.dispose();f.close();}
});

test('Q3 incomplete highlights empty dropdowns or real editor issues without changing the draft',async()=>{
 for(const mode of ['simple','detailed']){
  const f=setup();try{
   const workspace=await f.mount(mode,{fixtureScope:true});
   assert.equal((await workspace.applyScenario({screen:'q3',state:'incomplete'})).ok,true);
   if(mode==='simple'){
    const root=f.root.querySelector('#simple-region-root'),leaf=f.root.querySelector('#simple-region-leaf');
    assert.equal(root.getAttribute('aria-invalid'),'true');assert.equal(leaf.getAttribute('aria-invalid'),'true');
    const error=f.root.querySelector('#err-q3');
    assert.ok(!error.textContent);
    for(const field of [root,leaf])assert.equal(field.hasAttribute('aria-describedby'),false);
    for(const field of [root,leaf])field.parentElement.getBoundingClientRect=()=>({left:10,right:150,top:10,bottom:54,width:140,height:44});
    const red=field=>field.parentElement.dataset.error;
    root.focus();root.click();assert.equal(red(root),'false');assert.equal(red(leaf),'true');
    assert.equal(root.getAttribute('aria-invalid'),'true','editing is not an accepted region');
    root.blur();assert.equal(red(root),'true');
    root.focus();root.click();f.root.querySelector('#q3-next').click();
    await until(()=>red(root)==='true');assert.equal(f.win.document.activeElement,root);
    assert.equal(error.textContent,'납품받을 지역을 선택해 주세요.');assert.equal(error.hidden,false);
    assert.equal(root.getAttribute('aria-describedby'),'err-q3');
    f.root.querySelector('[data-region-toggle=root]').click();
    assert.equal(red(root),'false');assert.equal(red(leaf),'true');
    f.win.document.querySelector('[data-region-option="1100000000"]').click();
    assert.equal(root.getAttribute('aria-invalid'),'false');assert.equal(leaf.getAttribute('aria-invalid'),'true');
    assert.equal(root.hasAttribute('aria-describedby'),false);
    assert.equal(leaf.getAttribute('aria-describedby'),'err-q3');
    assert.equal(red(leaf),'false','choosing a city starts editing its district');
    leaf.dispatchEvent(new f.win.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
    assert.equal(red(leaf),'true');
    f.root.querySelector('#q3-next').click();
    await until(()=>!error.hidden&&f.win.document.activeElement===leaf);
    assert.equal(leaf.getAttribute('aria-describedby'),'err-q3');
    assert.equal(root.value,'서울특별시');
    leaf.dispatchEvent(new f.win.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));
    assert.equal(red(leaf),'false');
    f.win.document.querySelector('[data-region-option="1111000000"]').click();await idle(workspace);
    assert.equal(leaf.getAttribute('aria-invalid'),'false');
    assert.equal(leaf.hasAttribute('aria-describedby'),false);
    assert.equal(error.textContent,'');assert.equal(error.hidden,true);
   }else{
    assert.ok(f.root.querySelector('#site-editor-dialog').open);
    assert.equal(f.root.querySelector('#q3-address-slot').getAttribute('aria-invalid'),'true');
    assert.equal(f.root.querySelector('#site-email').getAttribute('aria-invalid'),'true');
    const control=f.win.OrderPhone.instance(f.root.querySelector('#site-store-phone'));
    for(const n of ['1588','1644','1800']){
     control.set(n+'1234');assert.equal(control.get(),n+'-1234');assert.equal(control.commit(),true);
     assert.equal(control.parts[2].hidden,true);assert.equal(control.shell.dataset.phoneKind,'national');
    }
   }
   assert.deepEqual(f.failures,[]);workspace.dispose();
  }finally{f.close();}
 }
});

test('Q3 member long name, nested address search and new-site scenarios keep the real editor',async()=>{
 for(const [mode,state] of [['simple','long-name'],['simple','new-site'],['detailed','address-search']]){
  const f=setup();try{
   const context={actor:{authenticated:true},authenticated:true,endpoints:{role:'/__qa_fixture/role'}},name='오더 연구 매장 서울 종로구 중앙시장 본점 별관 2층 식자재 입고 담당 사업장';
   const adapter={context,ready:Promise.resolve(),async roleRequest(){return {businesses:state==='long-name'?[{id:'qa-review-jongno',profile:{name,region:'서울 종로구'}}]:[]};}};
   const workspace=await f.mount(mode,{fixtureScope:true,services:{...f.services,adapter,context}});
   const result=await workspace.applyScenario({screen:'q3',state});assert.ok(result.ok,result.status);
   if(state==='long-name'){
    assert.equal(f.root.querySelector('#simple-shared-region-host label').textContent,name);
    assert.equal(f.root.querySelector('#simple-region-leaf').value,'종로구');
   }else{
    const editor=f.root.querySelector('#site-editor-dialog');assert.ok(editor.open);
    assert.equal(f.root.querySelector('#address-editor-dialog').open,state==='address-search');
    if(state==='new-site'){
     const input=editor.querySelector('#site-name');input.value=name;input.dispatchEvent(new f.win.Event('input',{bubbles:true}));
     f.win.OrderPhone.instance(editor.querySelector('#site-contact-phone')).set('15881234');
     f.win.OrderEmailUI.instance(editor.querySelector('#site-email')).reset('test@order.ooo');
     editor.querySelector('#save-site').click();await until(()=>!editor.open);
     assert.equal(workspace.snapshot().simpleQuote.siteCount,'1');
     assert.equal(workspace.snapshot().locations[0].name,name);
     assert.equal(f.root.querySelector('#simple-shared-region-host label').textContent,name);
     assert.equal(f.root.querySelector('#simple-region-root').value,'');
    }
   }
   assert.deepEqual(f.failures,[]);workspace.dispose();
  }finally{f.close();}
 }
});

test('detailed Q3 saves the selected business once and reuses the directory identity on reload',async()=>{
 const f=setup();try{
  const context={mode:'qa-fixture',actor:{id:'test-buyer',authenticated:true},endpoints:{role:'/__qa_fixture/role'}};
  const writes=[],businesses=[{id:'qa-review-jongno',revision:1,profile:{name:'오더 종로점',road:'서울특별시 종로구 세종대로 175',detail:'검토용 매장',contactPhone:'010-1234-5678'}}];
  const adapter={context,ready:Promise.resolve(),async roleRequest(path,body){
   assert.equal(path,'/businesses');
   if(!body)return {businesses};
   writes.push(body);
   const record={id:body.id,revision:1,profile:body.profile};
   businesses.push(record);return record;
  }};
  const mount=()=>f.mount('detailed',{fixtureScope:true,services:{...f.services,adapter,context}});
  const $=id=>f.root.querySelector('#'+id);
  let workspace=await mount();
  assert.ok((await workspace.applyScenario({screen:'q3',state:'no-sites'})).ok);
  assert.equal(workspace.snapshot().locations.length,0);
  assert.equal($('q3-next').hidden,true);
  assert.equal(f.root.querySelector('[data-order-saved-business-open]').hidden,false);
  $('add-site').click();assert.equal($('site-directory-choice').hidden,false);
  assert.equal($('site-save-directory').checked,false);
  workspace.dispose();
  workspace=await mount();
  assert.ok((await workspace.applyScenario({screen:'q3',state:'duplicate-site'})).ok);
  assert.equal($('site-save-directory').checked,true);
  assert.match($('site-directory-error').textContent,/이미 저장된 사업장/);
  const before=JSON.stringify(workspace.snapshot());
  $('site-name').value=' 오더  종로점 ';$('site-name').dispatchEvent(new f.win.Event('input',{bubbles:true}));
  assert.equal($('site-directory-error').hidden,true);
  await $('save-site').onclick();
  assert.equal($('site-editor-dialog').open,true);
  assert.equal(writes.length,0);assert.equal(JSON.stringify(workspace.snapshot()),before);
  assert.match($('site-directory-error').textContent,/이미 저장된 사업장/);
  workspace.dispose();
  workspace=await mount();
  assert.ok((await workspace.applyScenario({screen:'q3',state:'new-site-save'})).ok);
  assert.equal($('site-save-directory').checked,true);
  const first=$('save-site').onclick(),second=$('save-site').onclick();await Promise.all([first,second]);await settle();
  assert.equal(writes.length,1);assert.equal(writes[0].expectedRevision,0);
  assert.equal(writes[0].profile.name,'오더 종로 2호점');
  assert.equal(writes[0].profile.regionSelection.leafLabel,'종로구');
  assert.equal(writes[0].profile.addressProvider,'');
  assert.equal('basicInfoDraft' in writes[0].profile,false);
  const count=workspace.snapshot().locations.length;
  assert.equal(count,2);assert.equal(workspace.snapshot().locations[1].id,'saved-'+writes[0].id);
  const picker=f.root.querySelector('[data-order-saved-business-open]');await picker.onclick();
  const modal=$('saved-business-picker');
  assert.equal(modal.querySelector('[role=status]').textContent,'견적에 사용할 사업장을 선택해 주세요.\n이미 불러온 사업장은 최신 정보로 갱신하며,\n납품 수량과 일정은 유지됩니다.');
  assert.ok(modal.querySelector('[data-directory-guide]'));
  modal.querySelector('input[value="'+writes[0].id+'"]').click();
  await modal.querySelector('[data-copy-apply]').onclick();
  assert.equal(workspace.snapshot().locations.length,count);
  assert.deepEqual(f.failures,[]);workspace.dispose();
 }finally{f.close();}
});

test('Q3 unchecked and failed saves leave the directory untouched and keep failed input available',async()=>{
 const f=setup();try{
  const context={mode:'lab',runId:'test',actor:{id:'test-buyer',authenticated:true},endpoints:{role:'/__qa_fixture/role'}};
  const writes=[],adapter={context,ready:Promise.resolve(),async roleRequest(path,body){
   if(!body)return {businesses:[]};
   writes.push(body);throw Error('UNAVAILABLE');
  }};
  const workspace=await f.mount('detailed',{fixtureScope:true,services:{...f.services,adapter,context}});
  assert.ok((await workspace.applyScenario({screen:'q3',state:'new-site'})).ok);
  const editor=f.root.querySelector('#site-editor-dialog'),name=editor.querySelector('#site-name');
  name.value='입력 유지';name.dispatchEvent(new f.win.Event('input',{bubbles:true}));
  f.win.OrderPhone.instance(editor.querySelector('#site-contact-phone')).set('15881234');
  f.win.OrderEmailUI.instance(editor.querySelector('#site-email')).reset('test@order.ooo');
  const save=editor.querySelector('#save-site'),check=editor.querySelector('#site-save-directory');
  check.click();await save.onclick();await save.onclick();
  assert.equal(writes.length,2);assert.equal(writes[0].requestKey,writes[1].requestKey);
  assert.equal(editor.open,true);assert.equal(name.value,'입력 유지');
  assert.equal(workspace.snapshot().locations.length,1);
  check.click();await save.onclick();await settle();
  assert.equal(writes.length,2);assert.equal(editor.open,false);
  assert.equal(workspace.snapshot().locations.length,2);
  assert.deepEqual(f.failures,[]);workspace.dispose();
 }finally{f.close();}
});
