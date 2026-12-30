import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash,webcrypto} from 'node:crypto';
import {signatureReceiptSvg} from '../src/server/research-app/signature-receipt.mjs';
import {installProductWorkflowMotion,productWorkflowMotionCss} from '../src/server/product-workflow-motion.mjs';
import {mountSelectionControls} from '../src/server/product-ui/selection-controls.mjs';
import {createEvidenceEditor} from '../src/server/r3-evidence-client.mjs';
import {researchEvidencePageSource} from '../src/server/research-app/evidence-fixture-source.mjs';
import {installResearchWorkflowPolish} from '../src/server/research-app/workflow-polish.mjs';
import {quoteInput} from '#order/research-inputs';
import {installQaFixtureAdapter} from '../src/server/r3-ui/qa-fixture-adapter.mjs';
import {installProductAdapter} from '../src/server/product-app-adapter.mjs';
import {mountAsyncMotion} from '../src/server/r3-async-motion.mjs';
import {createCommonMotion} from '../src/server/r3-common-motion.mjs';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {cssGzip} from '../src/server/product-ui/catalog.gen.mjs';
import {sharedCoreScript} from '../src/server/product-ui/assets.gen.mjs';
import {researchScene,listResearchRows} from '../src/server/research-app/page.mjs';
import {mountResearchDrawer,mountConsultationPassDetail} from '../src/server/research-app/drawer.mjs';
const {JSDOM,VirtualConsole}=createRequire(new URL('./build-tools/package.json',import.meta.url))('jsdom');
// Resolve the browser dependencies of the sealed registration module in a data URL.
const businessSource=quoteInput('web/business-verification.mjs').replace(
  /'\.\/(bottom-sheet|quote-controls|account-panels|notification-preferences-ui)\.mjs'/g,
  (_,name)=>JSON.stringify(new URL('../src/server/order-engine/browser/'+name+'.mjs',import.meta.url).href));
const {createBusinessClassification}=await import('data:text/javascript;base64,'+Buffer.from(businessSource).toString('base64'));
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
async function until(check,label='response'){const end=Date.now()+3000;while(!check()&&Date.now()<end)await tick();assert.ok(check(),label);}
const button=(root,text)=>[...root.querySelectorAll('button')].find(node=>node.textContent===text);
function drawSignature(w,canvas){
  canvas.getBoundingClientRect=()=>({left:0,top:0,width:342,height:190});
  for(const [type,x] of [['pointerdown',40],['pointermove',118],['pointerup',174]]){
    canvas.dispatchEvent(Object.assign(new w.MouseEvent(type,{bubbles:true,clientX:x,clientY:64,button:0}),{pointerId:2}));
  }
}
async function setup(t){
  const errors=[],vc=new VirtualConsole();vc.on('jsdomError',error=>{if(error.type!=='css parsing')errors.push(error.message);});
  const dom=new JSDOM('<main id="app"></main>',{url:'https://research.test/ia',runScripts:'outside-only',pretendToBeVisual:true,virtualConsole:vc}),w=dom.window,root=w.document.querySelector('main');
  w.matchMedia=()=>({matches:true,addEventListener(){},removeEventListener(){}});Object.defineProperty(w,'crypto',{value:webcrypto});w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.fetch=()=>assert.fail('no network');
  w.HTMLElement.prototype.setPointerCapture=()=>{};w.HTMLElement.prototype.animate=()=>({finished:Promise.resolve(),cancel(){}});w.HTMLElement.prototype.getAnimations=()=>[];w.HTMLElement.prototype.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};w.HTMLDialogElement.prototype.close=function(){this.open=false;};
  const contexts=new WeakMap();w.HTMLCanvasElement.prototype.getContext=function(){if(!contexts.has(this)){let ink=false;contexts.set(this,{fillStyle:'white',fillRect(){ink=false;},drawImage(source,...rect){this.draw={source,rect};ink=source?.getContext?.('2d')?.getImageData?.().data?.some(value=>value<180)||false;},beginPath(){},moveTo(){},lineTo(){},quadraticCurveTo(){},stroke(){ink=true;},fillText(){ink=true;},getImageData:()=>({data:new Uint8Array(this.width*this.height*4).fill(ink?64:255)}),createImageData:(a,b)=>({data:new Uint8ClampedArray(a*b*4)}),putImageData(){}});}return contexts.get(this);};
  w.createImageBitmap=async()=>({width:4,height:4,close(){}});
  w.eval(sharedCoreScript);w.eval('('+installProductWorkflowMotion.toString()+')(window);window.ORDER_EVIDENCE_EDITOR='+createEvidenceEditor.toString()+';');
  w.eval('window.__adapter=('+installQaFixtureAdapter.toString()+')({screen:"signature",state:"empty",fixture:{persona:"buyer"}},'+installProductAdapter.toString()+')');const adapter=w.__adapter;await adapter.ready;
  const installed=installResearchWorkflowPolish(w,{createBusinessClassification}),motion=mountAsyncMotion(root),owned=[];
  t.after(()=>{for(const dispose of owned.reverse())dispose();installed.destroy();motion.destroy();adapter.fixture.dispose();w.close();assert.deepEqual(errors,[]);});
  return {w,root,adapter,motion,owned,workflow:w.ORDER_WORKFLOW_MOTION};
}
function business(root){root.innerHTML='<section class="business-fields">'+[['business-number','123-45-67890'],['business-name','테스트 사업장'],['owner-name','검수'],['business-sector','음식점업'],['business-type','제과점업']].map(([name,value])=>'<label class="field"><input name="'+name+'" value="'+value+'"></label>').join('')+'<div class="opening-date"><button>개업일</button><output>2020/01/01</output></div></section><button data-action="verify-business">인증하기</button><button data-action="business-next">다음</button>';}
test('business field errors stop requests; a real verification acknowledgement locks the retained fields',async t=>{
  const v=await setup(t);business(v.root);const c=v.workflow.mountBusiness(v.root,{api:{adapter:v.adapter,motion:v.motion}});v.owned.push(c.destroy);
  const number=v.root.querySelector('[name=business-number]');number.value='123';v.root.querySelector('[data-action=verify-business]').click();await tick();assert.equal(number.getAttribute('aria-invalid'),'true');assert.ok(v.root.querySelector('[data-workflow-error] svg'));assert.equal(v.adapter.fixture.inspect().calls.filter(call=>call.path==='/business-verifications').length,0);
  number.value='1234567890';v.root.querySelector('[data-action=verify-business]').click();await until(()=>v.root.dataset.businessVerificationId);await tick();assert.equal(v.root.querySelector('[name=business-name]').disabled,true);assert.equal(v.root.querySelector('.opening-date button').disabled,true);assert.equal(v.root.querySelector('.business-fields').inert,true);assert.match(v.root.textContent,/검토용 인증/);assert.doesNotMatch(v.root.textContent,/정보 일치/);
});
test('provider failure offers manual evidence and permits retry without losing submitted business values',async t=>{
  const v=await setup(t);business(v.root);v.adapter.fixture.configure({requests:{'product POST /business-verifications':{scenario:'error',errorCode:'BUSINESS_PROVIDER_UNAVAILABLE',status:503}}});const c=v.workflow.mountBusiness(v.root,{api:{adapter:v.adapter,motion:v.motion}});v.owned.push(c.destroy);const verify=v.root.querySelector('[data-action=verify-business]');verify.click();await until(()=>v.root.querySelector('.research-business-manual'));assert.equal(v.root.querySelector('[name=business-name]').value,'테스트 사업장');assert.equal(v.root.querySelector('.business-fields').hidden,true);assert.equal(verify.disabled,false);
  v.adapter.fixture.configure({requests:{}});verify.click();await until(()=>v.root.dataset.businessVerificationId);assert.equal(v.root.querySelector('.business-fields').hidden,true);assert.equal(v.root.querySelector('.research-business-manual'),null);assert.equal(v.root.querySelector('[name=business-name]').disabled,true);
});
test('completed business form gives the evidence editor sole ownership of its status', async t => {
  const v = await setup(t);
  business(v.root);
  const controller = v.workflow.mountBusiness(v.root, {api: {adapter: v.adapter, motion: v.motion}});
  v.owned.push(controller.destroy);
  v.root.querySelector('[data-action=verify-business]').click();
  await until(() => v.root.querySelector('[data-business-confirmed]'));
  v.root.querySelector('[data-action=business-next]').click();
  const editor = v.root.querySelector('.wf-panel');
  assert.ok(editor);
  const status = editor.querySelector('.wf-status');
  const previousScreenMessage = '검토용 인증 응답입니다. 실제 국세청 인증이 아닙니다.';
  let overwritten = false;

  // Stop a regressed observer before its microtasks can starve the test runner.
  const guard = new v.w.MutationObserver(() => {
    if (status.textContent === previousScreenMessage) {
      overwritten = true;
      controller.destroy();
    }
  });
  guard.observe(status, {childList: true});
  t.after(() => guard.disconnect());
  await tick();
  assert.equal(overwritten, false, 'business observer rewrote the evidence editor status');
  assert.notEqual(status.textContent, previousScreenMessage);
  await until(() => editor.querySelector('[data-evidence-submit]'));
  assert.match(editor.querySelector('.research-evidence-settings > p').textContent, /자료를 눌러 제3자의 개인정보를 가려/);
  editor.querySelector('[data-evidence-submit]').click();
  assert.match(status.textContent, /사업자등록증을 첨부/);
  assert.equal(editor.querySelector('input[type=file]').getAttribute('aria-invalid'), 'true');
  assert.equal(v.root.querySelector('[data-business-confirmed]'), null);
});
test('an invalid provider response retains the manual business evidence path',async t=>{
  const v=await setup(t);business(v.root);v.adapter.fixture.configure({requests:{'product POST /business-verifications':{scenario:'error',errorCode:'BUSINESS_PROVIDER_RESPONSE_INVALID',status:502}}});const c=v.workflow.mountBusiness(v.root,{api:{adapter:v.adapter,motion:v.motion}});v.owned.push(c.destroy);
  v.root.querySelector('[data-action=verify-business]').click();await until(()=>v.root.querySelector('.research-business-manual'));assert.equal(v.root.dataset.businessVerificationId,undefined);assert.equal(v.root.querySelector('[name=business-name]').value,'테스트 사업장');
  v.root.querySelector('[data-action=business-next]').click();await until(()=>v.root.querySelector('.wf-panel'));
  assert.match(v.root.querySelector('.wf-panel').textContent,/사업자등록증/);assert.equal(v.root.querySelector('.research-workflow-receipt'),null,'manual upload still requires its own saved acknowledgement');
});
test('missing signatures use the shared CircleAlert and shake without changing the base pad or allowing export',async t=>{
  const v=await setup(t),sharedIcon=v.w.QAUI.icon,iconCalls=[];v.w.QAUI.icon=(...args)=>{iconCalls.push(args);return sharedIcon(...args);};
  const pad=v.workflow.signaturePad();v.root.append(pad.element);v.owned.push(pad.destroy);assert.throws(()=>pad.page(),/서명/);assert.equal(pad.element.getAttribute('aria-invalid'),'true');assert.equal(pad.element.querySelectorAll('[data-workflow-error] svg').length,1);assert.deepEqual(iconCalls,[['alert',18]]);const expectedIcon=v.w.document.createElement('span');expectedIcon.innerHTML=sharedIcon('alert',18);assert.equal(pad.element.querySelector('[data-workflow-error] svg').outerHTML,expectedIcon.firstElementChild.outerHTML);assert.ok(pad.element.classList.contains('is-shaking'));
  assert.equal(pad.element.querySelector('details,input'),null);
  drawSignature(v.w,pad.element.querySelector('canvas'));assert.equal(pad.element.hasAttribute('aria-invalid'),false);const submission=pad.page(),canvas=pad.element.querySelector('canvas');assert.notEqual(submission,canvas);assert.deepEqual([submission.width,submission.height],[360,100]);assert.deepEqual([canvas.width,canvas.height],[342,190]);assert.equal(submission.isConnected,false);const drawing=submission.getContext('2d').draw;assert.equal(drawing.source,canvas);assert.equal(drawing.rect[6]/drawing.rect[2],drawing.rect[7]/drawing.rect[3],'the server export must preserve the displayed strokes’ aspect ratio');assert.equal(pad.page(),submission,'the same export canvas is retained');assert.ok(button(pad.element,'다시 하기'));
});
test('the immutable official catalogue populates the original Korean consonant picker only after integrity verification',async t=>{
  const v=await setup(t),bytes=readFileSync(new URL('../public/vendor/research/nts-industry-2025-edfa839b2a2d90fc.json',import.meta.url));let reads=0;
  v.w.fetch=async url=>{assert.equal(url,'/vendor/research/nts-industry-2025-edfa839b2a2d90fc.json');reads++;return {ok:true,arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};};
  const source=await researchScene('business','empty','email');v.w.ORDER_DESIGN_MODULES=[];v.w.eval(source.mount);const module=v.w.ORDER_DESIGN_MODULES.find(row=>row.id==='business');v.root.innerHTML=source.html;v.owned.push(module.mount(v.root,'empty',{adapter:v.adapter,motion:v.motion,reduced:()=>true,toast(){},select(){}}));
  const input=v.root.querySelector('[name=business-type]');input.focus();await until(()=>v.w.ORDER_RESEARCH_WORKFLOW_POLISH.businessClasses.rows.length===1542);input.value='ㄱㅁ';input.dispatchEvent(new v.w.Event('input',{bubbles:true}));assert.ok([...v.root.querySelectorAll('.business-options button')].some(button=>button.textContent==='곡물 및 기타 식량작물 재배업'));assert.equal(v.w.ORDER_RESEARCH_WORKFLOW_POLISH.businessClasses.sectors.length,20);assert.equal(reads,1);
  const sector=v.root.querySelector('[name=business-sector]');sector.focus();
  const options=()=>Array.from(sector.closest('.business-combobox').querySelectorAll('[role=option]'),el=>el.textContent);
  assert.deepEqual(options(),['숙박 및 음식점업','제조업','도매 및 소매업','농업, 임업 및 어업','교육서비스업','보건업 및 사회복지 서비스업']);
  sector.value='광업';sector.dispatchEvent(new v.w.Event('input',{bubbles:true}));
  assert.deepEqual(options(),['광업']);
  sector.value='빵집';
  sector.dispatchEvent(new v.w.Event('input',{bubbles:true}));
  assert.equal(options()[0],'숙박 및 음식점업');
  sector.dispatchEvent(new v.w.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true}));
  assert.equal(v.w.document.getElementById(sector.getAttribute('aria-activedescendant')).textContent,'숙박 및 음식점업');
  sector.dispatchEvent(new v.w.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
  assert.equal(sector.value,'숙박 및 음식점업');
  assert.equal(sector.getAttribute('aria-expanded'),'false');
  assert.equal(v.w.document.activeElement,sector);
  assert.equal(reads,1);
});
test('business entry keeps native values and selection while focused prompts and digit slots lead to a separate verified upload step',async t=>{
  const v=await setup(t),bytes=readFileSync(new URL('../public/vendor/research/nts-industry-2025-edfa839b2a2d90fc.json',import.meta.url));
  v.w.fetch=async()=>({ok:true,arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)});
  const source=await researchScene('business','empty','email');v.w.ORDER_DESIGN_MODULES=[];v.w.eval(source.mount);const module=v.w.ORDER_DESIGN_MODULES.find(row=>row.id==='business');v.root.innerHTML=source.html;v.owned.push(module.mount(v.root,'empty',{adapter:v.adapter,motion:v.motion,reduced:()=>true,toast(){},select(){}}));
  const originalUpload=v.root.querySelector('.document-section'),file=originalUpload.querySelector('input[type=file]'),number=v.root.querySelector('[name=business-number]');
  assert.equal(originalUpload.hidden,true);assert.equal(file.disabled,true);assert.equal(v.root.querySelectorAll('.required-star').length,0);
  number.focus();number.value='1234';number.dispatchEvent(new v.w.Event('input',{bubbles:true}));assert.equal(number.value,'123-4');
  const mask=v.root.querySelector('.research-business-number-mask');assert.equal(mask.hidden,false);assert.equal(mask.textContent,'123-40-00000');assert.equal(mask.getAttribute('aria-hidden'),'true');
  number.setSelectionRange(2,2);v.w.dispatchEvent(new v.w.Event('resize'));assert.equal(number.selectionStart,2);assert.equal(number.selectionEnd,2);assert.equal(number.value,'123-4');
  const fields=[['business-name','상호명을 입력해주세요'],['owner-name','대표자명을 입력해주세요'],['business-sector','업태를 입력해주세요'],['business-type','업종을 입력해주세요']];
  for(const [name,prompt]of fields){const input=v.root.querySelector('[name="'+name+'"]'),before=input.placeholder;input.focus();assert.equal(input.placeholder,prompt);input.blur();assert.equal(input.placeholder,before);}
  assert.equal(mask.hidden,true);await until(()=>v.w.ORDER_RESEARCH_WORKFLOW_POLISH.businessClasses.rows.length===1542);
  assert.equal(v.w.ORDER_RESEARCH_WORKFLOW_POLISH.businessClasses.sectors[0],'숙박 및 음식점업');assert.equal(v.w.ORDER_RESEARCH_WORKFLOW_POLISH.businessClasses.industries[0],'제과점업');assert.equal(v.root.querySelector('[data-business-classification]'),null);
  for(const [name,value]of [['business-number','123-45-67890'],['business-name','테스트 사업장'],['owner-name','검수'],['business-sector','음식점업'],['business-type','제과점업']])v.root.querySelector('[name="'+name+'"]').value=value;
  const next=v.root.querySelector('[data-action=business-next]');assert.equal(next.hidden,true);v.root.querySelector('[data-action=verify-business]').click();await until(()=>v.root.dataset.businessVerificationId);await tick();assert.equal(next.hidden,false);assert.equal(next.textContent,'사업자등록증 제출');assert.equal(originalUpload.hidden,true);
  next.click();await until(()=>v.root.querySelector('.research-evidence-settings'));assert.equal(originalUpload.isConnected,false);assert.ok(v.root.querySelector('.research-evidence-page.business-page'));assert.equal(v.root.querySelector('input[type=file]').multiple,true);assert.equal(v.root.querySelector('.wf-signature'),null);
});
test('document previews use distinct review URLs and retain the business document editor',async()=>{
  const rows=await listResearchRows();
  for(const state of ['document-upload','document-mask','document-sites']){
    const id='business/'+state+'/email',scene=await researchScene('business',state);
    assert.equal(rows.filter(row=>row.id===id).length,1);
    assert.equal(scene.row.id,id);assert.equal(scene.row.state,state);
    assert.equal(scene.mount,(await researchScene('business','document')).mount);
  }
});
for(const state of ['document','verified','document-sites'])test('business/'+state+' preview separates verification from working document upload',async t=>{
  const v=await setup(t),source=await researchScene('business',state,'email');v.owned.push(mountSelectionControls(v.w.document));v.w.ORDER_DESIGN_MODULES=[];v.w.eval(source.mount);
  const module=v.w.ORDER_DESIGN_MODULES.find(row=>row.id==='business');v.root.innerHTML=source.html;
  const before=v.adapter.fixture.inspect().data.cases,dispose=module.mount(v.root,state,{screen:'business',reviewScenario:true,adapter:v.adapter,motion:v.motion,reduced:()=>true,toast(){},select(){}});
  if(state==='document-sites'){
    assert.equal(v.root.querySelector('input[type=file]'),null);
    assert.ok(button(v.root,'오더 종로점'));button(v.root,'오더 성수점').click();
    await until(()=>v.root.querySelector('.research-evidence-settings'));
    assert.match(v.root.textContent,/오더 성수점/);
    assert.ok(v.adapter.fixture.inspect().data.cases.some(row=>row.site_id==='qa-site-seongsu'&&row.context.businessName==='오더 성수점'));
  }
  if(state==='verified'){assert.equal(v.root.querySelector('.business-fields').hidden,true);assert.equal(v.root.querySelector('.document-section').hidden,true);assert.ok(v.root.querySelector('[data-business-confirmed]'));button(v.root,'사업자등록증 제출').click();}
  await until(()=>v.root.querySelector('.research-evidence-settings .check-row.order-choice-row input[type=checkbox]+.order-choice-mark svg'));
  assert.equal(v.root.querySelector('.business-fields'),null);assert.equal(v.root.querySelector('[data-action=verify-business]'),null);assert.equal(v.root.querySelector('input[type=file]').multiple,true);assert.equal(v.adapter.fixture.inspect().calls.filter(call=>call.method==='POST').length,0);dispose();assert.deepEqual(v.adapter.fixture.inspect().data.cases,before);
});
test('unavailable business inspection has two-line guidance and retries entry without the unrelated case link or premature upload',async t=>{
  const v=await setup(t),source=await researchScene('business','unavailable','email'),navigation=[];v.w.ORDER_DESIGN_MODULES=[];v.w.eval(source.mount);const module=v.w.ORDER_DESIGN_MODULES.find(row=>row.id==='business');v.root.innerHTML=source.html;v.owned.push(module.mount(v.root,'unavailable',{adapter:v.adapter,motion:v.motion,reduced:()=>true,toast(){},select:(...args)=>navigation.push(args)}));
  assert.equal(v.root.querySelector('[data-action=open-case-business]'),null);assert.equal(v.root.querySelector('.document-section').hidden,true);assert.equal(v.root.querySelector('.business-message.info>span').textContent,'사업자 정보를 조회할 수 없어요.\n입력한 내용은 유지돼요. 잠시 후 다시 시도해 주세요.');button(v.root,'다시 시도').click();assert.deepEqual(navigation,[['business','empty']]);assert.equal(v.adapter.fixture.inspect().calls.filter(call=>call.path==='/business-verifications').length,0);
});
test('one existing evidence case opens its real editor in document-preview-signature-consent order without a submission',async t=>{
  const v=await setup(t),before=JSON.stringify(v.adapter.fixture.inspect().data.cases),c=v.workflow.mountEvidence(v.root,{api:{screen:'proof',adapter:v.adapter,motion:v.motion},kind:'reprice'});v.owned.push(c.destroy);await until(()=>v.root.querySelector('.research-evidence-settings'));
  const panel=v.root.querySelector('.research-evidence-page.proof-page'),settings=panel.querySelector('.research-evidence-settings'),children=[...settings.children],upload=settings.querySelector('.research-file-drop'),pages=settings.querySelector('.research-evidence-pages'),signature=settings.querySelector('.wf-signature'),consent=settings.querySelector(':scope > label>input[type=checkbox]').parentElement,save=settings.querySelector('[data-evidence-submit]');
  assert.ok(children.indexOf(upload)<children.indexOf(pages));assert.ok(children.indexOf(pages)<children.indexOf(signature));assert.ok(children.indexOf(signature)<children.indexOf(consent));assert.ok(children.indexOf(consent)<children.indexOf(save));assert.equal(panel.querySelector('select').closest('.wf-field').hidden,true);assert.equal(button(panel,'자료와 서명 준비').hidden,true);assert.equal(JSON.stringify(v.adapter.fixture.inspect().data.cases),before);assert.equal(v.adapter.fixture.inspect().calls.filter(call=>call.path==='/evidence').length,0);
});
test('live evidence controls reuse shared button paint while memo count, preview and signature reset keep their original actions',async t=>{
  const v=await setup(t);v.root.classList.add('ds');
  const core=v.w.document.createElement('style');core.textContent=gunzipSync(Buffer.from(cssGzip,'base64')).toString()+productWorkflowMotionCss;v.w.document.head.prepend(core);
  const source=await researchScene('proof','selected','email');v.w.ORDER_DESIGN_MODULES=[];v.w.eval(source.mount);
  const module=v.w.ORDER_DESIGN_MODULES.find(row=>row.id==='proof');v.root.innerHTML=source.html;
  v.owned.push(module.mount(v.root,'selected',{screen:'proof',reviewScenario:true,adapter:v.adapter,motion:v.motion,reduced:()=>true,toast(){},select(){}}));
  const originalMemo=v.root.querySelector('[name=document-memo]');
  await until(()=>v.root.querySelector('.research-evidence-page')?.dataset.reviewReady==='true');
  const memo=v.root.querySelector('[name=document-memo]'),meter=v.root.querySelector('.memo-meter'),progress=meter.querySelector('progress');
  assert.equal(memo,originalMemo);assert.equal(memo.hasAttribute('maxlength'),false);assert.equal(memo.closest('.field.is-floating').htmlFor,memo.id);assert.equal(memo.closest('.input-shell.is-multiline').querySelector('textarea'),memo);assert.equal(v.w.document.getElementById(memo.getAttribute('aria-labelledby')).textContent,'추가 요청 · 선택');assert.ok(v.w.document.getElementById(memo.getAttribute('aria-describedby')));
  const meterStyle=v.w.getComputedStyle(meter),progressStyle=v.w.getComputedStyle(progress);
  assert.equal(meterStyle.display,'flex');assert.equal(meterStyle.justifyContent,'flex-end');assert.equal(meterStyle.gap,'12px');
  assert.equal(progressStyle.width,'80px');assert.equal(progressStyle.height,'6px');
  memo.value='계란 🥚';memo.dispatchEvent(new v.w.Event('input',{bubbles:true}));
  assert.equal(progress.value,3);assert.equal(meter.querySelector('output').textContent,'497자 남음');
  const preview=v.root.querySelector('canvas[data-research-preview]'),pad=v.root.querySelector('.wf-signature'),clear=button(pad,'다시 하기'),typed=pad.querySelector('input'),canvas=pad.querySelector('canvas');
  for(const control of [clear]){
    const paint=v.w.getComputedStyle(control);assert.equal(paint.minHeight,'44px');assert.equal(paint.borderTopWidth,'0px');assert.equal(paint.display,'inline-flex');
  }
  assert.equal(typed,null);assert.equal(button(v.root,'크게 보기'),undefined);assert.equal(clear.parentElement.classList.contains('signature-label'),true);assert.equal(canvas.width,342);assert.equal(canvas.height,190);
  preview.click();assert.equal(v.root.querySelector('.research-evidence-viewer').open,true);
  v.root.querySelector('.document-guide button').click();v.root.querySelector('.document-viewer [aria-label="닫기"]').click();assert.equal(v.root.querySelector('.research-evidence-viewer').open,false);
  assert.equal(pad.hidden,true);button(v.root,'다음').click();assert.equal(pad.hidden,false);assert.equal(v.root.querySelector('.research-evidence-page').dataset.evidenceStep,'signature');
  v.root.querySelector('[data-evidence-submit]').click();assert.equal(pad.getAttribute('aria-invalid'),'true');assert.match(pad.querySelector('[data-workflow-error]').textContent,/서명/);assert.equal(v.adapter.fixture.inspect().calls.filter(call=>call.method==='POST').length,0);
  drawSignature(v.w,canvas);assert.equal(pad.dataset.ink,'true');clear.click();
  assert.equal(pad.dataset.ink,'false');assert.equal(pad.querySelector('canvas'),canvas);
  assert.equal(button(v.root,'자료 수정'),undefined);preview.click();v.root.querySelector('.document-viewer [aria-label="파일 변경"]').click();assert.equal(v.root.querySelector('.research-evidence-page').dataset.evidenceStep,'proof');assert.equal(pad.hidden,true);assert.equal(v.root.querySelector('[name=document-memo]'),memo);assert.equal(memo.value,'계란 🥚');assert.equal(progress.value,3);
  assert.equal(v.root.querySelector('.research-evidence-pages canvas'),preview.parentElement.querySelector('canvas'));assert.equal(v.root.querySelector('.wf-signature canvas'),canvas);
  assert.equal(v.adapter.fixture.inspect().calls.filter(call=>call.method==='POST').length,0);
});
test('proof waits for every selected file and keeps a failed replacement on the upload step',async t=>{
  const v=await setup(t);
  const editor=v.workflow.mountEvidence(v.root,{api:{screen:'proof',adapter:v.adapter,motion:v.motion},kind:'reprice'});
  v.owned.push(editor.destroy);
  await until(()=>v.root.querySelector('.research-proof-next'));
  const panel=v.root.querySelector('.research-evidence-page');
  const file=panel.querySelector('input[type=file]');
  const png=Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,4,0,0,0,4]);
  let finishSecond;
  const second=new Promise(resolve=>{finishSecond=resolve;});
  const inputs=[
    {size:png.length,type:'image/png',name:'first.png',arrayBuffer:async()=>png.buffer},
    {size:1,type:'image/png',name:'broken.png',arrayBuffer:()=>second},
  ];
  Object.defineProperty(file,'files',{value:inputs,configurable:true});
  file.dispatchEvent(new v.w.Event('change',{bubbles:true}));
  await until(()=>panel.querySelector('.research-evidence-pages canvas'));
  const next=panel.querySelector('.research-proof-next');
  next.click();
  assert.equal(panel.dataset.evidenceStep,'proof');
  finishSecond(new Uint8Array([0]).buffer);
  const status=panel.querySelector('.wf-status');
  await until(()=>status.dataset.error==='true'&&!panel.querySelector('.research-evidence-pages canvas'));
  const reason=status.textContent;
  next.click();
  assert.equal(panel.dataset.evidenceStep,'proof');
  assert.equal(status.textContent,reason);
});

test('a new file selection preserves synchronous count and aggregate-size errors from the evidence editor',async t=>{
  const v=await setup(t);
  const editor=v.w.ORDER_WORKFLOW_MOTION.mountEvidence(v.root,{api:{screen:'proof',adapter:v.adapter,motion:v.motion},kind:'reprice'});
  v.owned.push(editor.destroy);
  await until(()=>v.root.querySelector('.research-proof-next'));
  const input=v.root.querySelector('input[type=file]'),status=v.root.querySelector('.wf-status');
  for(const [count,size] of [[9,100],[3,8_000_000]]){
    const files=Array.from({length:count},()=>({size,type:'image/png'}));
    Object.defineProperty(input,'files',{value:files,configurable:true});
    input.dispatchEvent(new v.w.Event('change',{bubbles:true}));
    assert.equal(status.dataset.error,'true');
    assert.match(status.textContent,/파일 수 또는 전체 크기를 줄여/);
    assert.equal(v.root.querySelectorAll('.research-evidence-pages canvas').length,0);
    assert.equal(v.adapter.fixture.inspect().calls.filter(call=>call.method==='POST').length,0);
  }
});

for(const [screen,states]of [['proof',['empty','selected','oversize','format','checking','blocked','blocked-single','blocked-multiple','error','ready']],['signature',['empty','drawn','missing','processing','done']]])for(const state of states)test('explicit '+screen+'/'+state+' review uses the real editor without a submission or changed case',async t=>{
  const v=await setup(t),before=JSON.stringify(v.adapter.fixture.inspect().data.cases),source=await researchScene(screen,state,'email');v.w.ORDER_DESIGN_MODULES=[];v.w.eval(source.mount);const module=v.w.ORDER_DESIGN_MODULES.find(row=>row.id===screen);v.owned.push(mountSelectionControls(v.w.document));v.root.innerHTML=source.html;v.owned.push(module.mount(v.root,state,{screen,reviewScenario:true,adapter:v.adapter,motion:v.motion,reduced:()=>true,toast(){},select(){}}));
  await until(()=>v.root.querySelector('.research-evidence-page')?.dataset.reviewReady==='true',screen+'/'+state+' review ready');
  const panel=v.root.querySelector('.research-evidence-page'),settings=panel.querySelector('.research-evidence-settings');assert.equal(panel.dataset.reviewScenario,screen+'/'+state);assert.equal(panel.dataset.success,undefined);assert.equal(panel.dataset.reviewOnly,'true');assert.ok(settings);
  if(screen==='proof')assert.match(panel.querySelector('[name=document-memo]').closest('.wf-field').textContent,/추가 요청 · 선택/);
  if(screen==='proof'&&['oversize','format','blocked','blocked-single','blocked-multiple','error'].includes(state)){
    const status=panel.querySelector('.wf-status');
    assert.equal(status.dataset.error,'true');assert.match(status.textContent,/다시/);
    assert.equal(status.querySelectorAll('svg').length,1);
    assert.equal(settings.querySelector('input[type=file]').getAttribute('aria-invalid'),'true');
  }
  if(state.startsWith('blocked')){
    assert.match(panel.textContent,/거래명세서.pdf/);assert.equal(panel.textContent.includes('매입내역.png'),state==='blocked-multiple');
  }
  if(state==='ready')assert.equal(panel.dataset.evidenceStep,'signature');
  if(state==='processing'){
    assert.equal(settings.querySelector('.research-evidence-pages').inert,true);
    assert.equal(settings.querySelector('.wf-signature').disabled,true);
    assert.equal(settings.querySelector('.wf-signature button').disabled,true);
    assert.equal(settings.querySelector('.wf-signature canvas').getAttribute('aria-disabled'),'true');
    settings.querySelector('.research-evidence-pages canvas').click();assert.equal(panel.querySelector('dialog').open,false);
  }
  if(screen==='proof'&&['selected','checking','ready'].includes(state))assert.equal(settings.querySelectorAll('.research-evidence-pages canvas').length,1);
  if(screen==='signature'&&state!=='done'){
    const input=settings.querySelector('.check-row.order-choice-row input[type=checkbox]');
    assert.ok(input.nextElementSibling.matches('.order-choice-mark'));
    assert.equal(input.disabled,state==='processing');
    if(state==='processing')assert.equal(input.checked,true);
    else if(state!=='missing'){const initial=input.checked;input.click();assert.equal(input.checked,!initial);input.click();assert.equal(input.checked,initial);}
  }
  if(screen==='signature'&&state==='missing'){assert.equal(settings.querySelector('.wf-signature').getAttribute('aria-invalid'),'true');assert.ok(settings.querySelector('[data-workflow-error] svg'));}
  if(screen==='signature'&&['drawn','processing'].includes(state))assert.equal(settings.querySelector('.wf-signature').dataset.ink,'true');
  if(state==='processing'||state==='checking')assert.equal(button(settings,'가림 처리본 제출')?.getAttribute('aria-busy')||settings.querySelector('button[aria-busy=true]')?.getAttribute('aria-busy'),'true');
  const receipt=panel.querySelector('.research-workflow-receipt');
  assert.equal(Boolean(receipt),screen==='signature'&&state==='done');
  if(receipt){
    assert.equal(receipt.dataset.reviewOnly,'true');
    assert.equal(receipt.getAttribute('aria-label'),'검토용 접수 예시');
    assert.match(receipt.textContent,/최대 2영업일/);
    const glyph=receipt.querySelector('[data-signature-receipt]');
    assert.equal(createHash('sha256').update(signatureReceiptSvg).digest('hex'),'f7a27915bd2d8cb11e2ebbfc22fe055c849c02e629914ec43b8bb8d12465156d');
    assert.equal(glyph.getAttribute('viewBox'),'0 0 64 64');
    const paths=[...glyph.children].map(path=>['d','stroke','stroke-width','stroke-linecap','stroke-linejoin'].map(attr=>path.getAttribute(attr)));
    assert.equal(createHash('sha256').update(JSON.stringify(paths)).digest('hex'),'0c14e8f261d4e406dceef9bdc3858a23347395fde7a48b489cc5b497e25b18a3');
  }
  assert.equal(JSON.stringify(v.adapter.fixture.inspect().data.cases),before);assert.equal(v.adapter.fixture.inspect().calls.filter(call=>call.method==='POST').length,0);
});
test('a done route cannot create a receipt without an explicit dummy review scenario',async t=>{
  const v=await setup(t),c=v.workflow.mountEvidence(v.root,{api:{screen:'signature',reviewScenario:false,adapter:v.adapter,motion:v.motion},state:'done',kind:'reprice'});v.owned.push(c.destroy);await until(()=>v.root.querySelector('.research-evidence-settings'));assert.equal(v.root.querySelector('.research-workflow-receipt'),null);assert.equal(v.root.querySelector('.wf-panel').dataset.reviewOnly,undefined);assert.equal(v.root.querySelector('.wf-panel').dataset.success,undefined);
});
test('research PDF preflight blocks covering annotations on page two before rendering page one and permits plain links',async t=>{
  const {w,root,owned}=await setup(t),errors=[],renders=[];
  let annotation,disposed=0;
  w.testPdf={GlobalWorkerOptions:{},getDocument:()=>({promise:Promise.resolve({
    numPages:2,async destroy(){disposed++;},
    async getPage(n){return {
      async getAnnotations({intent}){assert.equal(intent,'any');return n===2&&annotation?[annotation]:[];},
      getViewport(){return {width:12,height:16};},cleanup(){},
      render(){renders.push(n);return {promise:Promise.resolve()};}
    };}
  })})};
  const source=researchEvidencePageSource(createEvidenceEditor.toString())
    .replace("import(new URL('/vendor/r3-pdf/pdf.min.mjs',document.baseURI).href)",'window.testPdf');
  const editor=w.eval('('+source+')');
  owned.push(editor({container:root,caseId:'pdf-check',kind:'business',onError:message=>errors.push(message),fetcher:()=>assert.fail('no upload')}));
  const file=root.querySelector('input[type=file]'),bytes=new TextEncoder().encode('%PDF-1.7');
  Object.defineProperty(file,'files',{value:[{type:'application/pdf',size:bytes.length,arrayBuffer:async()=>bytes.buffer}]});
  for(annotation of [{subtype:'Square'},{subtype:'Redact'},{subtype:'Ink'},{subtype:'Link',hasAppearance:true}]){
    await file.onchange();
    assert.match(errors.pop(),/PDF 주석.*JPG.*PNG/);
    assert.deepEqual(renders,[]);assert.equal(root.querySelector('canvas'),null);
  }
  for(annotation of [null,{subtype:'Link',hasAppearance:false}]){
    await file.onchange();
    assert.deepEqual(renders.splice(0),[1,2]);assert.equal(root.querySelectorAll('canvas').length,2);
  }
  assert.equal(disposed,6);assert.deepEqual(errors,[]);
});
test('real evidence canvases become editable gallery pages and are zeroed on disposal without copying originals',async t=>{
  const v=await setup(t),errors=[];let uploads=0;const dispose=v.w.ORDER_EVIDENCE_EDITOR({container:v.root,caseId:'qa-reprice-case',kind:'reprice',csrf:'qa',onError:message=>errors.push(message),onReceipt:()=>true,fetcher:()=>{uploads++;assert.fail('preview does not upload');}});v.owned.push(dispose);
  const file=v.root.querySelector('input[type=file]'),bytes=Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,4,0,0,0,4]);
  Object.defineProperty(file,'files',{value:[{size:24,type:'image/png',name:'safe.png',arrayBuffer:async()=>bytes.buffer}],configurable:true});file.dispatchEvent(new v.w.Event('change',{bubbles:true}));await until(()=>v.root.querySelector('.research-evidence-pages canvas'));
  const canvas=v.root.querySelector('.research-evidence-pages canvas'),section=canvas.parentElement;assert.equal(v.root.querySelectorAll('canvas').length,2,'one document canvas and one signature canvas only');canvas.click();const dialog=v.root.querySelector('dialog');assert.equal(dialog.open,true);assert.equal(dialog.querySelector('canvas'),canvas);
  assert.ok(dialog.matches('.document-viewer'));assert.equal(dialog.querySelector('.document-title').textContent,'거래 증빙');
  const control=name=>dialog.querySelector('[aria-label="'+name+'"]');
  dialog.querySelector('.document-guide button').click();
  control('가림 편집').click();assert.equal(dialog.dataset.editing,'true');
  assert.equal(dialog.querySelector('input[type=number]'),null);assert.match(dialog.querySelector('.document-mode').textContent,/드래그/);
  control('가림 편집 완료').click();assert.equal(dialog.dataset.editing,'false');
  control('확대').click();assert.match(canvas.style.transform,/scale\(1.5\)/);
  control('닫기').click();assert.equal(canvas.parentElement,section);assert.equal(dialog.open,false);
  canvas.click();dispose();assert.equal(canvas.width,0);assert.equal(canvas.height,0);assert.equal(v.root.querySelector('dialog'),null);assert.equal(uploads,0);assert.deepEqual(errors,[]);
});
test('evidence headings and completion text follow the actual attach acknowledgement, with preserved upload retry',async t=>{
  const v=await setup(t),c=v.workflow.mountEvidence(v.root,{api:{screen:'signature',adapter:v.adapter,motion:v.motion},kind:'reprice'});v.owned.push(c.destroy);assert.equal(v.root.querySelector('h2').textContent,'서명이 필요해요');await until(()=>v.root.querySelector('select').options.length);button(v.root,'자료와 서명 준비').click();await until(()=>v.root.querySelector('input[type=file]'));
  const file=v.root.querySelector('input[type=file]'),bytes=Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,4,0,0,0,4]);Object.defineProperty(file,'files',{value:[{size:24,type:'image/png',name:'safe.png',arrayBuffer:async()=>bytes.buffer}],configurable:true});file.dispatchEvent(new v.w.Event('change',{bubbles:true}));await until(()=>v.root.querySelector('.research-evidence-pages canvas'));
  drawSignature(v.w,v.root.querySelector('.wf-signature canvas'));v.root.querySelector('input[type=checkbox]').checked=true;
  v.adapter.fixture.configure({requests:{'role POST /evidence':{scenario:'error',status:503}}});const save=v.root.querySelector('[data-evidence-submit]');save.click();await until(()=>/다시 시도/.test(v.root.querySelector('.wf-status').textContent));assert.equal(v.root.querySelector('.research-workflow-receipt'),null);assert.equal(v.root.querySelectorAll('.research-evidence-pages canvas').length,0);
  v.adapter.fixture.configure({requests:{}});save.click();await until(()=>v.root.querySelector('.research-workflow-receipt'));assert.equal(v.root.querySelector('.wf-panel').dataset.success,'true');assert.match(v.root.querySelector('.research-workflow-receipt').textContent,/최대 2영업일 이내/);assert.equal(v.root.querySelector('h2').hidden,true);assert.equal(v.adapter.fixture.inspect().data.cases.find(row=>row.id==='qa-reprice-case').state,'REVIEW');
});

for(const state of ['info','done'])test('consultation '+state+' uses the shared date field or a clearly labelled review example',async t=>{
  const v=await setup(t),source=await researchScene('drawer',state,'email');
  v.w.ORDER_DESIGN_MODULES=[];v.w.eval(source.mount);
  const module=v.w.ORDER_DESIGN_MODULES.find(item=>item.id==='drawer');
  v.owned.push(mountResearchDrawer({container:v.root,scene:{state,html:source.html,styles:[]},module,
    api:{mode:'product',reviewScenario:true,adapter:v.adapter,motion:v.motion,reduced:()=>true,select(){}}}));
  const sheet=v.root.querySelector('.functional-drawer');
  if(state==='info'){
    const dates=sheet.querySelectorAll('[data-action="choose-consult-date"]');
    assert.equal(dates.length,1);
    const field=v.w.getComputedStyle(dates[0]);
    assert.equal(field.width,'100%');assert.equal(field.marginTop,'16px');assert.equal(field.textAlign,'left');
  }else{
    const receipt=sheet.querySelector('.consult-complete'),title=receipt.querySelector('h2');
    assert.equal(receipt.getAttribute('aria-label'),'예약 완료 예시');
    assert.equal(title.previousElementSibling.textContent,'예약 접수 예시 · 시간 확정 전');
    assert.equal(title.textContent,'상담을 예약했어요');
    assert.equal(receipt.querySelector('p').textContent,'예약시간 확정 후 담당자가 연락드릴 예정이에요');
  }
  assert.equal(v.adapter.fixture.inspect().data.cases.some(item=>item.kind==='consult'),false);
});

test('connected consultation keeps actual compound cards and shows the requested receipt only after saving the case',async t=>{
  const v=await setup(t),send=v.adapter.roleRequest,common=createCommonMotion(v.w);
  v.owned.push(()=>common.destroy());
  v.adapter.roleRequest=async(...args)=>{const value=await send(...args);if(args[0]==='/workspace')return {...value,quotes:value.quotes.map(quote=>({...quote,lines:[{productName:'특란',quantity:20,unit:'tray',serviceDate:'2026-12-17'},{productName:'대란',quantity:5,unit:'box',serviceDate:'2026-12-18'}]}))};return value;};
  const source=await researchScene('drawer','closed','email');v.w.ORDER_DESIGN_MODULES=[];v.w.eval(source.mount);const module=v.w.ORDER_DESIGN_MODULES.find(module=>module.id==='drawer');const dispose=mountResearchDrawer({container:v.root,scene:{state:'closed',html:source.html,styles:[]},module,api:{mode:'product',adapter:v.adapter,motion:v.motion,reduced:()=>true,select(){}}});v.owned.push(dispose);
  await until(()=>v.root.querySelector('.consult-ticket-detail .ticket-item'));assert.equal(v.root.querySelectorAll('.consult-ticket-detail .ticket-item').length,2);assert.match(v.root.querySelector('.consult-ticket-detail').textContent,/5상자/);
  const opener=v.root.querySelector('[data-action=consult-ticket-detail]'),card=opener.closest('.consult-ticket'),detail=card.querySelector('.consult-ticket-detail');opener.click();
  const dialog=v.root.querySelector('.consult-pass-dialog');assert.equal(dialog.open,true);assert.equal(dialog.querySelector('.ticket-detail'),detail.querySelector('.ticket-detail'));assert.equal(detail.hidden,false);assert.equal(card.style.visibility,'hidden');assert.equal(dialog.dataset.motion,'open','reduced motion opens without a flight');
  dialog.querySelector('.consult-pass-close').click();assert.equal(dialog.open,false);assert.equal(detail.parentNode,card);assert.equal(detail.hidden,true);assert.equal(v.w.document.activeElement,opener);
  v.root.querySelector('[name=consult-pass]').click();v.root.querySelector('[data-action=open-drawer]').click();const memo=v.root.querySelector('.consult-memo textarea');memo.value='실제 상담 요청';v.root.querySelector('[name=topic]').checked=true;
  const picker=v.root.querySelector('[data-action=choose-consult-date]');if(picker){picker.click();const day=[...v.root.querySelectorAll('[data-day]')].find(button=>!button.disabled);assert.ok(day);day.click();}else v.root.querySelector('[name=desiredDate]').value='2026-12-17';
  // Scroll one row and submit in the same turn, before the wheel settles.
  const minutes=v.root.querySelector('.wheel-column[aria-label="분"]'),submit=v.root.querySelector('[data-action=request-booking]');
  minutes.dispatchEvent(new v.w.WheelEvent('wheel',{deltaY:74,cancelable:true}));
  assert.equal(minutes.querySelector('[aria-selected=true]').dataset.minute,'10');
  submit.click();submit.click();
  assert.match(v.root.querySelector('.selected-time').textContent,/11시 10분/);
  await until(()=>v.root.querySelector('.consult-complete'));
  const receipt=v.root.querySelector('.consult-complete');
  assert.equal(receipt.querySelector('h2').textContent,'상담을 요청했어요');
  assert.doesNotMatch(receipt.textContent,/예약 접수 예시/);
  assert.match(receipt.textContent,/상담 시간이 확정되면 담당자가 연락드려요/);
  assert.equal(receipt.querySelector('a').textContent,'접수한 상담 보기');
  const saved=v.adapter.fixture.inspect().data.cases.filter(row=>row.kind==='consult');
  assert.equal(submit.hidden,true);assert.equal(saved.length,1);assert.equal(saved[0].state,'OPEN');
  assert.match(saved[0].context.memo,/희망 시간: 11:10/);
});

test('consultation pass expands from the selected card and shrinks back without replacing the retained selection or booking draft',async t=>{
  const v=await setup(t);v.w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
  v.root.innerHTML='<article class="consult-ticket"><label><input name="consult-pass" type="checkbox" checked><span>사업장</span></label><button data-action="consult-ticket-detail" aria-expanded="false">패스 상세</button><section class="consult-ticket-detail" hidden><article class="nav-ticket ticket-detail"><h2>사업장</h2><div class="ticket-item">특란 · 20판</div><div class="ticket-item">대란 · 5상자</div></article></section></article><label><input name="topic" type="checkbox" checked>수량</label><textarea>유지할 상담 메모</textarea><input name="desiredDate" value="2026-12-17">';
  const card=v.root.querySelector('.consult-ticket'),opener=card.querySelector('button'),detail=card.querySelector('.consult-ticket-detail'),ticket=detail.querySelector('.ticket-detail'),memo=v.root.querySelector('textarea'),selection=card.querySelector('input'),topic=v.root.querySelector('[name=topic]');
  card.getBoundingClientRect=()=>({left:24,top:460,width:290,height:128});ticket.getBoundingClientRect=()=>({left:16,top:200,width:358,height:320});
  const flights=[];ticket.animate=(frames,timing)=>{let resolve;const job={frames,timing,cancelled:false,finished:new Promise(done=>{resolve=done;}),cancel(){job.cancelled=true;},finish(){resolve();}};flights.push(job);return job;};
  const controller=new v.w.AbortController(),viewer=mountConsultationPassDetail(v.root,{signal:controller.signal});v.owned.push(viewer.destroy);
  opener.click();const dialog=v.root.querySelector('dialog');assert.equal(dialog.open,true);assert.equal(dialog.dataset.motion,'opening');assert.equal(flights.length,1);
  assert.equal(flights[0].frames[0].transform,'translate(8px,260px) scale('+290/358+','+128/320+')');assert.equal(flights[0].frames[1].transform,'none');
  flights[0].finish();await tick();assert.equal(dialog.dataset.motion,'open');assert.equal(flights[0].cancelled,true);
  dialog.querySelector('button').click();assert.equal(dialog.dataset.motion,'closing');assert.equal(dialog.open,true);assert.equal(flights.length,2);assert.equal(flights[1].frames[1].transform,flights[0].frames[0].transform);
  flights[1].finish();await tick();assert.equal(dialog.open,false);assert.equal(card.style.visibility,'');assert.equal(detail.parentNode,card);assert.equal(detail.hidden,true);assert.equal(v.w.document.activeElement,opener);
  assert.equal(v.root.querySelector('textarea'),memo);assert.equal(memo.value,'유지할 상담 메모');assert.equal(selection.checked,true);assert.equal(topic.checked,true);assert.equal(v.root.querySelector('[name=desiredDate]').value,'2026-12-17');
  opener.click();const opening=flights.at(-1);dialog.dispatchEvent(new v.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));assert.equal(opening.cancelled,true);assert.equal(dialog.dataset.motion,'closing');flights.at(-1).finish();await tick();assert.equal(dialog.open,false);
  opener.click();controller.abort();assert.equal(v.root.querySelector('dialog'),null);assert.equal(card.style.visibility,'');assert.equal(detail.parentNode,card);assert.equal(memo.value,'유지할 상담 메모');assert.equal(v.adapter.fixture.inspect().calls.some(call=>call.method==='POST'),false);
});

test('account recovery auto-opens one business raster, keeps masking separate from pan and pinch, and reuses its masked thumbnail',async t=>{
  const {root,w,owned}=await setup(t);
  const errors=[];
  const dispose=w.ORDER_EVIDENCE_EDITOR({container:root,kind:'business',recovery:true,caseId:'lookup-preview',
    onError:message=>errors.push(message),fetcher:async()=>assert.fail('local preview only')});
  owned.push(dispose);
  root.querySelector('[data-evidence-submit]').remove();
  const file=root.querySelector('input[type=file]'),viewer=root.querySelector('dialog'),stage=viewer.querySelector('.research-evidence-viewport');
  const guide=viewer.querySelector('.document-guide'),preview=()=>root.querySelector('.document-preview');
  const png=Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,4,0,0,0,4]);
  const image={size:24,type:'image/png',arrayBuffer:async()=>png.buffer};
  let files=[];
  Object.defineProperties(file,{files:{get:()=>files},value:{set:value=>{if(value==='')files=[];}}});
  const select=list=>{files=list;file.dispatchEvent(new w.Event('change',{bubbles:true}));};
  Object.defineProperties(stage,{clientWidth:{value:300},clientHeight:{value:300}});
  assert.equal(root.querySelector('.research-evidence-settings > p').textContent,'제3자의 개인정보는 범위를 지정해서 가려 주세요.');
  assert.equal(file.multiple,false);
  select([image,image]);await until(()=>errors.length);
  assert.match(errors.pop(),/한 장/);assert.equal(viewer.open,false);assert.equal(root.querySelector('canvas'),null);
  select([image]);await until(()=>viewer.open);
  const canvas=stage.querySelector('canvas'),ctx=canvas.getContext('2d'),marks=[];
  // jsdom 26 has no native onpointer* event-handler properties.
  for(const name of ['pointerdown','pointerup','pointercancel'])canvas.addEventListener(name,canvas['on'+name]);
  ctx.fillRect=(...bounds)=>marks.push(bounds);
  canvas.getBoundingClientRect=()=>({left:0,top:0,width:300,height:300});
  assert.equal(guide.hidden,false);assert.equal(root.querySelector('.research-evidence-pages h3'),null);
  guide.querySelector('button').click();assert.equal(guide.hidden,true);
  const pointer=(type,pointerId,x,y)=>canvas.dispatchEvent(Object.assign(new w.MouseEvent('pointer'+type,{clientX:x,clientY:y,bubbles:true}),{pointerId}));
  stage.dispatchEvent(new w.WheelEvent('wheel',{deltaY:-200,clientX:150,clientY:150,cancelable:true}));
  const zoomed=canvas.style.transform;assert.doesNotMatch(zoomed,/scale\(1\)$/);
  pointer('down',1,50,50);pointer('move',1,70,70);pointer('up',1,70,70);
  assert.notEqual(canvas.style.transform,zoomed);assert.deepEqual(marks,[]);
  viewer.querySelector('[aria-label="가림 편집"]').click();
  pointer('down',1,50,50);pointer('move',1,70,70);assert.ok(stage.querySelector('.research-mask-preview'));
  pointer('down',2,220,220);pointer('move',2,255,255);pointer('up',2,255,255);pointer('up',1,80,80);
  assert.equal(stage.querySelector('.research-mask-preview'),null);assert.deepEqual(marks,[]);
  pointer('down',3,35,35);pointer('up',3,144,144);assert.deepEqual(marks,[[0,0,2,2]]);
  viewer.querySelector('[aria-label="닫기"]').click();assert.equal(viewer.open,false);
  assert.equal(root.querySelector('.research-evidence-pages canvas'),canvas);assert.equal(w.document.activeElement,preview());
  preview().click();assert.equal(guide.hidden,true);assert.equal(stage.querySelector('canvas'),canvas);
  viewer.querySelector('[aria-label="사용법 보기"]').click();assert.equal(guide.hidden,false);
  viewer.dispatchEvent(new w.Event('cancel',{cancelable:true}));assert.ok(guide.hidden&&viewer.open);
  viewer.dispatchEvent(new w.Event('cancel',{cancelable:true}));assert.equal(viewer.open,false);
  assert.deepEqual(errors,[]);
  dispose();assert.equal(canvas.width,0);assert.equal(viewer.isConnected,false);
});

test('batch business registration requires an explicit owner for every page and only attaches that store’s masked pages',async t=>{
  const v=await setup(t),source=await researchScene('business','document-sites','email');
  v.w.ORDER_DESIGN_MODULES=[];v.w.eval(source.mount);v.root.innerHTML=source.html;
  const module=v.w.ORDER_DESIGN_MODULES.find(row=>row.id==='business');
  const before=v.adapter.fixture.inspect().data.cases;
  const review=[];
  v.w.ORDER_EVIDENCE_REVIEW=async input=>{review.push(input);return {status:'submitted'};};
  v.w.HTMLCanvasElement.prototype.toBlob=function(callback){callback(new v.w.Blob(['masked'],{type:'image/png'}));};
  const dispose=module.mount(v.root,'document-sites',{screen:'business',reviewScenario:true,adapter:v.adapter,motion:v.motion,reduced:()=>true,toast(){},select(){}});
  v.owned.push(dispose);
  v.root.querySelector('.site-batch').click();
  await until(()=>v.root.querySelector('.research-evidence-settings'));
  const packet=Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,4,0,0,0,4]);
  const files=['a','b','c'].map(name=>({name:name+'.png',size:packet.length,type:'image/png',arrayBuffer:async()=>packet.buffer}));
  const file=v.root.querySelector('input[type=file]');
  Object.defineProperty(file,'files',{value:files,configurable:true});file.dispatchEvent(new v.w.Event('change',{bubbles:true}));
  await until(()=>v.root.querySelectorAll('.site-match').length===3);
  const save=v.root.querySelector('[data-evidence-submit]'),matched=v.root.querySelectorAll('.site-match');
  const pick=(i,site)=>{
    matched[i].click();const choices=v.w.document.querySelectorAll('dialog[open] .site-card');
    assert.equal(choices.length,2);choices[site].click();
  };
  assert.equal(v.root.querySelectorAll('.research-evidence-pages details,.research-evidence-pages h3').length,0);
  assert.equal(v.root.querySelectorAll('.research-evidence-pages small').length,3);
  save.click();assert.match(v.root.querySelector('.wf-status').textContent,/각 등록증/);
  assert.equal(v.adapter.fixture.inspect().calls.filter(c=>c.method==='POST').length,0);
  pick(0,0);pick(1,1);pick(2,0);
  assert.equal(review.length,0);v.root.querySelector('.research-review-trigger').click();await until(()=>review.length===1);
  assert.equal(review[0].kind,'business');assert.deepEqual(review[0].sites.map(site=>site.pages),[[1,3],[2]]);
  assert.deepEqual(review[0].files.map(f=>f.name),['page-1.png','page-2.png','page-3.png']);
  assert.equal(v.adapter.fixture.inspect().calls.filter(c=>c.method==='POST').length,0);
  const check=v.root.querySelector('.check-row input');check.checked=true;save.click();
  await until(()=>v.root.querySelector('.research-workflow-receipt'));
  const records=v.adapter.fixture.inspect().data.cases.filter(row=>row.kind==='business');
  assert.equal(records.length,2);
  const {fetcher}=await v.adapter.workflows.evidenceOptions();
  for(const [index,record]of records.entries()){
    const result=await fetcher('/__qa_fixture/role/evidence?caseId='+record.id+'&id='+record.evidenceId,{method:'GET'});
    const bytes=new Uint8Array(await result.arrayBuffer());assert.equal(bytes[5],index===0?2:1);
  }
  dispose();assert.deepEqual(v.adapter.fixture.inspect().data.cases,before);
});

test('common long memo leaves no duplicate prompt, respects IME boundaries and counts graphemes at a different limit',async t=>{
  const v=await setup(t),{bindLongMemo}=await import('../src/server/research-app/evidence-presentation.mjs');
  v.root.innerHTML='<label class="field"><textarea placeholder="의견"></textarea></label>';
  const input=v.root.querySelector('textarea'),meter=bindLongMemo(input,{max:200});
  input.focus();assert.equal(input.placeholder,'');assert.equal(meter.querySelector('progress').max,200);
  const complete='가'.repeat(199)+' 👩‍🍳';input.value=complete+'과';
  input.dispatchEvent(new v.w.InputEvent('input',{isComposing:true}));assert.equal(input.value,complete+'과');
  input.dispatchEvent(new v.w.CompositionEvent('compositionend'));assert.equal(input.value,complete);
  assert.equal(meter.querySelector('output').textContent,'0자 남음');input.blur();assert.equal(input.placeholder,'의견');
});
