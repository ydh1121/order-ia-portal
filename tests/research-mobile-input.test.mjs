import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {createCommonMotion,createCommonControlPaint} from '../src/server/r3-common-motion.mjs';
import {researchInputMotionSource} from '../src/server/research-app/input-polish-source.mjs';

const {JSDOM}=createRequire(new URL('./build-tools/package.json',import.meta.url))('jsdom');

function field(t,markup,{touch=true}={}){
  const dom=new JSDOM(markup,{pretendToBeVisual:true,runScripts:'outside-only'});
  const w=dom.window,d=w.document,input=d.querySelector('input,textarea');
  w.matchMedia=q=>({matches:touch&&q==='(any-pointer:coarse)',addEventListener(){}});
  w.visualViewport=new w.EventTarget();
  w.HTMLElement.prototype.animate=()=>({finished:new Promise(()=>{}),cancel(){}});
  w.HTMLElement.prototype.getBoundingClientRect=()=>({left:0,top:0,width:100,height:40});
  Object.defineProperty(input,'offsetParent',{get:()=>input.parentElement});
  const motion=w.eval('('+researchInputMotionSource(String(createCommonMotion))+')')(w,createCommonControlPaint(d));
  t.after(()=>{motion.destroy();w.close();});
  input.style.webkitTextFillColor='navy';input.focus();
  async function edit(value,composing=false){
    const inputType=composing?'insertCompositionText':'insertText';
    const options={bubbles:true,data:value,isComposing:composing,inputType};
    input.dispatchEvent(new w.InputEvent('beforeinput',options));
    input.value=value;
    input.dispatchEvent(new w.InputEvent('input',options));
    await Promise.resolve();
  }
  return {w,input,edit,mirror:()=>d.querySelector('.r3-input-mirror')};
}

test('touch IME and direct Korean text keep native glyphs and selection through commit',async t=>{
  const {w,input,edit,mirror}=field(t,'<div class="qa-combo"><input></div>');
  await edit('x');
  assert.equal(mirror().parentElement,input.parentElement);
  input.dispatchEvent(new w.CompositionEvent('compositionstart',{bubbles:true}));
  await edit('ㅎ',true);
  assert.equal(mirror(),null);
  await edit('한',true);
  input.dispatchEvent(new w.CompositionEvent('compositionend',{data:'한',bubbles:true}));
  await Promise.resolve();
  assert.equal(mirror(),null);
  assert.equal(input.style.webkitTextFillColor,'navy');
  assert.equal(input.selectionStart,1);
  await edit('한글');
  assert.equal(input.value,'한글');
  assert.equal(mirror(),null);
  assert.equal(input.selectionStart,2);
  await edit('');
  assert.equal(mirror(),null);
});

test('a keyboard pan or resize releases the touch mirror without changing text',async t=>{
  const {w,input,edit,mirror}=field(t,'<div class="ui-email-field"><input></div>');
  for(const name of ['scroll','resize']){
    const value=input.value+'a';
    await edit(value);
    assert.equal(mirror().parentElement,input.parentElement);
    assert.equal(mirror().getAttribute('aria-hidden'),'true');
    w.visualViewport.dispatchEvent(new w.Event(name));
    assert.equal(mirror(),null);
    assert.equal(input.value,value);
    assert.equal(input.style.webkitTextFillColor,'navy');
    assert.notEqual(input.style.caretColor,'transparent');
  }
});

test('nested touch scrollers and multiline editors never paint copies on the page or dialog',async t=>{
  for(const markup of ['<dialog open><input type="tel"></dialog>','<div class="ui-input-field"><textarea></textarea></div>']){
    const {edit,input,mirror}=field(t,markup);
    await edit('012');
    assert.equal(mirror(),null);
    assert.equal(input.style.webkitTextFillColor,'navy');
  }
});

test('Korean input on desktop retains the existing motion after commit',async t=>{
  const {edit,mirror}=field(t,'<input>',{touch:false});
  await edit('서울');
  assert.equal(mirror().textContent,'서울');
});
