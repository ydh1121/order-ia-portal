import {mountIntroScene} from '../src/server/order-engine/browser/intro-pagination.mjs';
import {createCompanySheet} from '../src/server/order-engine/browser/bottom-sheet.mjs';
import {captureIntroductionMode,morphIntroductionModes,onboardingCardResizeSource} from '../src/server/product-ui/onboarding-card-resize.mjs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {gunzipSync} from 'node:zlib';
import {catalog,frames} from '../src/server/product-ui/catalog.gen.mjs';
import {mountResearchArrowMotion,mountResearchTouchPress} from '../src/server/research-app/interaction-polish.mjs';
import {researchSceneSource} from '../src/server/research-app/scene-source-adapter.mjs';
import {simpleBoltPath} from '../src/server/research-app/order-menu.mjs';
import {researchOnboardingMarkup} from '../src/server/research-app/onboarding-polish.mjs';
import {runtimes} from '../src/server/product-ui/runtime.gen.mjs';
const {JSDOM}=createRequire(new URL('./build-tools/package.json',import.meta.url))('jsdom');
const settle=()=>new Promise(resolve=>setImmediate(resolve));

test('directional motion reaches dynamic product controls while preserving listeners and review controls',async()=>{
  const dom=new JSDOM('<main id="order-single"><button data-app-back aria-label="이전 화면">‹</button><button id="next">다음<svg><path d="M9 5l7 7-7 7"/></svg></button><div data-research-annotation><button class="obm-back">‹</button></div></main><button id="outside">외부<svg><path d="M9 5l7 7-7 7"/></svg></button>');
  const {document}=dom.window,controller=new dom.window.AbortController(),next=document.getElementById('next');let clicks=0;next.onclick=()=>clicks++;
  const dispose=mountResearchArrowMotion(document,{signal:controller.signal});
  try{
    assert.equal(document.querySelector('[data-app-back] .order-arrow-direction').dataset.direction,'left');
    assert.equal(next.querySelectorAll('.t-learn-arm').length,2);next.click();assert.equal(clicks,1);
    assert.equal(document.querySelector('[data-research-annotation] .order-arrow-direction'),null);
    assert.equal(document.querySelector('#outside .order-arrow-direction'),null);
    const menu=document.createElement('div');menu.innerHTML='<button class="obm-row">관리<span class="obm-chevron">›</span></button>';
    document.getElementById('order-single').append(menu);await settle();
    assert.equal(menu.querySelectorAll('.t-learn-arm').length,2);
    menu.append(document.createElement('span'));await settle();assert.equal(menu.querySelectorAll('.t-learn-arm').length,2,'subsequent mutations cannot nest duplicate glyphs');
    controller.abort();const stopped=document.createElement('button');stopped.className='obm-back';stopped.textContent='‹';menu.append(stopped);await settle();assert.equal(stopped.textContent,'‹');
  }finally{dispose();dom.window.close();}
});

test('live intro controls resize and keep their clickable contents through scroll, resize, and cancellation',async()=>{
  for(const ending of ['complete','abort','resize']){
    const dom=new JSDOM('<section><div><button style="border:2px solid blue;border-radius:12px"><span>간편 견적</span></button></div></section>');
    const {window:w}=dom,button=w.document.querySelector('button'),label=button.firstElementChild,animations=[];
    const box=(x,y,width,height)=>({x,y,width,height});
    button.getBoundingClientRect=()=>box(20,640,170,54);label.getBoundingClientRect=()=>box(55,655,100,24);
    const from=captureIntroductionMode(button);
    button.getBoundingClientRect=()=>box(20,300,160,160);label.getBoundingClientRect=()=>box(50,390,100,24);
    button.style.borderRadius='16px';button.prepend(w.document.createElementNS('http://www.w3.org/2000/svg','svg'));
    w.Element.prototype.animate=function(frames,options){
      let resolve,reject;const finished=new Promise((yes,no)=>{resolve=yes;reject=no;});
      const animation={element:this,frames,options,finished,resolve,cancel:()=>reject(Error('cancelled'))};
      animations.push(animation);return animation;
    };
    const controller=new w.AbortController();let finished=0,clicks=0;button.onclick=()=>clicks++;
    const transition=morphIntroductionModes({shell:w.document.querySelector('section'),from:[from],cards:[button],capture:captureIntroductionMode,signal:controller.signal,onFinish:()=>finished++});
    assert.deepEqual(animations.map(a=>a.element),[button,label,button.firstElementChild]);
    assert.deepEqual(animations[0].frames.map(({width,height,transform,borderRadius})=>[width,height,transform,borderRadius]),
      [['170px','54px','translate(0px,340px)','12px'],['160px','160px','translate(0px,0px)','16px']]);
    assert.deepEqual(animations[1].frames.map(f=>f.transform),['translate(0px,-22px)','translate(0px,0px)']);
    assert.deepEqual(animations[2].frames.map(f=>Number(f.opacity)),[0,1]);
    assert.equal(new Set(animations.map(a=>a.options)).size,1);
    assert.equal(button.style.visibility,'');button.click();assert.equal(clicks,1);
    w.document.dispatchEvent(new w.Event('scroll'));assert.ok(button.hasAttribute('data-mode-resizing'));
    if(ending==='resize'){w.dispatchEvent(new w.Event('resize'));assert.equal(animations.length,6);}
    if(ending==='abort')controller.abort();else for(const a of animations)a.resolve();
    await settle();transition.cancel();assert.equal(finished,ending==='abort'?0:1);
    assert.equal(button.hasAttribute('data-mode-resizing'),false);assert.equal(button.style.position,'');assert.equal(label.parentElement,button);
    dom.window.close();
  }
});

test('research onboarding adapts current behavior without mutating the frozen renderer',()=>{
  const original=runtimes.onboarding,adapted=researchSceneSource('onboarding',original);
  assert.ok(original.includes("'<h2>사업자 정보</h2><dl>'"));
  const {current}=catalog.find(row=>row.id==='onboarding/guest-1/email');
  const scene=JSDOM.fragment(researchOnboardingMarkup(gunzipSync(Buffer.from(frames[current],'base64')).toString()));
  assert.ok(scene.querySelector('.ob-drawer dl'));
  assert.equal(scene.querySelector('.ob-drawer h2'),null);
  assert.ok(adapted.includes("import {mountIntroScene} from '../web/intro-pagination.mjs'"));
  assert.ok(createCompanySheet.toString().includes('restoreCompanyHeader'));
  assert.ok(mountIntroScene.toString().includes('unsubscribeNotice?.()'));
  assert.ok(mountIntroScene.toString().includes('resizeModes({shell,from:fromTray'));
  assert.ok(onboardingCardResizeSource(original).includes('r3-return-to-mode'));
  assert.ok(!mountIntroScene.toString().includes('Promise.all(fades.map(a=>a.finished)).then(arrive'));
  assert.equal(runtimes.onboarding,original);
});

test('guest mode cards keep the member artwork and text with the original login gate',()=>{
  const read=state=>{
    const {current}=catalog.find(row=>row.id==='onboarding/'+state+'/email');
    const authored=gunzipSync(Buffer.from(frames[current],'base64')).toString();
    const scene=JSDOM.fragment(researchOnboardingMarkup(authored));
    assert.equal(scene.querySelectorAll('.ob-mode-cell small').length,0);
    return [...scene.querySelectorAll('.ob-mode.card')];
  };
  const guest=read('guest-4'),member=read('member-4');
  assert.deepEqual(guest.map(b=>b.dataset.mfGo),['simple-r3/','login/empty']);
  assert.deepEqual(member.map(b=>b.dataset.mfGo),['simple-r3/','detailed-r3/']);
  assert.deepEqual(guest.map(b=>b.innerHTML),member.map(b=>b.innerHTML));
  assert.deepEqual(guest.map(b=>b.querySelector('[data-intro-icon]').dataset.introIcon),['bolt','file-search']);
  assert.equal(guest[0].querySelector('[data-icon-bolt] path').getAttribute('d'),simpleBoltPath);
  assert.equal(guest[1].querySelector('[data-icon-page] [data-icon-lens] circle').getAttribute('cx'),'11.5');
  assert.doesNotMatch(researchSceneSource('onboarding',runtimes.onboarding),/비회원도 가능해요|회원만 가능해요/);
});

test('touch presses belong to a single dial hit target and clear on cancellation, blur or disposal',t=>{
  const dom=new JSDOM('<main id="order-single"><nav class="pm-gooey-menu"><button class="pm-gooey-trigger"><svg></svg></button><button class="pm-gooey-action"><span></span></button></nav></main>');
  const w=dom.window,doc=w.document,ctl=new w.AbortController();
  t.after(()=>w.close());
  const [trigger,action]=doc.querySelectorAll('button');
  const touch=(button,type)=>button.firstElementChild.dispatchEvent(Object.assign(
    new w.Event(type,{bubbles:true}),{pointerType:'touch',pointerId:5,button:0,isPrimary:true}));
  mountResearchTouchPress(doc,ctl.signal);
  const pressed=()=>doc.querySelector('[data-touch-pressed]');
  touch(trigger,'pointerdown');assert.equal(pressed(),trigger);
  touch(trigger,'pointercancel');assert.equal(pressed(),null);
  touch(action,'pointerdown');assert.equal(pressed(),action);
  w.dispatchEvent(new w.Event('blur'));assert.equal(pressed(),null);
  action.setAttribute('inert','');touch(action,'pointerdown');assert.equal(pressed(),null);
  touch(trigger,'pointerdown');ctl.abort();assert.equal(pressed(),null);
  touch(trigger,'pointerdown');assert.equal(pressed(),null);
});
