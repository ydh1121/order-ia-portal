import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {gunzipSync} from 'node:zlib';
import {getProductAuthSheetBootstrap} from '../src/server/product-auth-sheet.mjs';
import {getProductUiBootstrap} from '../src/server/product-ui/bootstrap.mjs';
import {sharedCoreScript,commonMotionScript} from '../src/server/product-ui/assets.gen.mjs';
import {cssGzip} from '../src/server/product-ui/catalog.gen.mjs';
import {researchAuthSheetSource,researchLoginMessageSource} from '../src/server/research-app/auth-sheet-source.mjs';
import {researchInputMotionSource} from '../src/server/research-app/input-polish-source.mjs';
import {researchAssets} from '../src/server/research-app/assets.gen.mjs';
import {researchAuthPolishCss} from '../src/server/research-app/auth-polish.mjs';
import {authProviderVectors} from '../src/server/research-app/auth-provider-assets.mjs';

const {JSDOM,VirtualConsole}=createRequire(new URL('./build-tools/package.json',import.meta.url))('jsdom');
const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
const canonical=await getProductAuthSheetBootstrap();

async function setup(t,{review=true,state='guest-2',authState,performAction=async()=>({confirmed:false}),reduced=true}={}){
  const errors=[],navigation=[],calls=[],animations=[];
  const virtualConsole=new VirtualConsole();
  virtualConsole.on('jsdomError',error=>{if(error.type!=='css parsing')errors.push(error.message);});
  const dom=new JSDOM('<!doctype html><main id="order-single" class="ds"><section id="parent"><button id="opener">시작하기</button></section></main>',{runScripts:'outside-only',url:'https://research.example/ia',pretendToBeVisual:true,virtualConsole});
  const w=dom.window,root=w.document.querySelector('main');
  let now=Date.parse('2026-11-23T00:00:00Z'),serial=0;
  const timers=new Map();
  w.Date.now=()=>now;
  const epoch=now;w.performance.now=()=>now-epoch;
  w.setTimeout=(callback,delay=0)=>{const id=++serial;timers.set(id,{at:now+Math.max(0,Number(delay)||0),callback});return id;};
  w.clearTimeout=id=>timers.delete(id);
  w.requestAnimationFrame=callback=>w.setTimeout(()=>callback(w.performance.now()),16);w.cancelAnimationFrame=id=>w.clearTimeout(id);
  const advance=async ms=>{const end=now+ms;let iterations=0;while(true){const next=[...timers].filter(([,timer])=>timer.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;assert.ok(++iterations<5000,'timers settle');now=next[1].at;timers.delete(next[0]);next[1].callback();await flush();}now=end;await flush();};
  w.matchMedia=()=>({matches:reduced,addEventListener(){},removeEventListener(){}});
  w.ResizeObserver=class{observe(){}unobserve(){}disconnect(){}};
  w.HTMLElement.prototype.animate=function(frames,options){animations.push({target:this,frames,options});return {finished:Promise.resolve(),cancel(){},pause(){},play(){}};};
  w.HTMLElement.prototype.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
  w.HTMLCanvasElement.prototype.getContext=()=>({font:'',measureText(value){return {width:Array.from(value).length*8};}});
  // Parser mechanics are exercised with the actual engine by research-application
  // and research-regular-services. Here its narrow interface isolates auth UI.
  w.OrderEmail={parse:value=>({valid:/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)})};
  const style=w.document.createElement('style');style.textContent=gunzipSync(Buffer.from(cssGzip,'base64')).toString()+getProductUiBootstrap().css+canonical.css+researchAuthPolishCss+gunzipSync(Buffer.from(researchAssets['web/account-controls.css'],'base64')).toString();w.document.head.append(style);
  w.eval(researchLoginMessageSource(sharedCoreScript));w.eval(commonMotionScript);w.eval(researchInputMotionSource(getProductUiBootstrap().script));w.eval(researchAuthSheetSource(canonical.script));
  const adapter={fixture:true};
  const api={mode:'product',interactive:true,reviewScenario:review,reduced:()=>reduced,authState,adapter,
    select(...args){navigation.push(args);},
    performAction(action,detail){calls.push({action,email:detail.root.querySelector('[name=email]')?.value,emailReadOnly:detail.root.querySelector('[name=email]')?.readOnly,password:detail.root.querySelector('[name=password]')?.value,adUse:detail.root.querySelector('[name=ad-use]')?.checked,marketing:detail.root.querySelector('[name=marketing-consent]')?.checked});return performAction(action,detail);},
    async loadPolicy(id){return {id,status:'fixture',fixture:{kind:'dummy',commercial:false},version:'review-v1',title:'검토용 약관',sections:Array.from({length:5},(_,i)=>({id:'section-'+i,title:'본문 '+(i+1),paragraphs:['검토용 본문입니다.']}))};}
  };
  const controller=w.ORDER_AUTH_SHEET.attach(root,api,{getState:()=>state});
  t.after(()=>{controller.dispose();assert.deepEqual(errors,[]);w.close();});
  return {w,root,api,calls,navigation,controller,advance,timers,animations,sheet:()=>root.querySelector('[data-product-auth-sheet]'),
    async open(screen='login',value='empty'){w.document.getElementById('opener').focus();assert.equal(controller.select(screen,value),true);await flush();return this.sheet();},
    type(selector,value){const input=this.sheet().querySelector(selector);input.focus();input.value=value;input.dispatchEvent(new w.InputEvent('input',{bubbles:true,inputType:'insertText',data:value}));return input;}
  };
}

test('research login uses the official vector set and the sealed canonical records remain addressable',async t=>{
  const f=await setup(t);await f.open();
  const records=f.w.ORDER_QA_PROVIDER_BUTTONS;
  const original=JSON.parse(canonical.script.match(/window\.ORDER_QA_PROVIDER_BUTTONS=([^\n]+);\n/)[1]);
  const expected={google:'01485c12740ba7b0eecb07f74a83d46d9e328d496c8e610640e6a705590ac325',kakao:'27ee345cc3b7e9a8cb569f163202e55e6dcc9779b0a18038a8b446561a085685',naver:'6f19c77d613aa31e247cbedd70daf418db02cfd57a3be1b3bc1d78b5cf214d8d'};
  assert.equal(f.sheet().querySelectorAll('.integrated-provider img').length,3);
  for(const provider of Object.keys(expected)){
    const image=f.sheet().querySelector('[data-action=social-'+provider+'] img');
    assert.equal(image.src,'data:image/svg+xml;base64,'+authProviderVectors[provider].svg);
    const bytes=Buffer.from(records[provider].svg,'base64');
    assert.equal(createHash('sha256').update(bytes).digest('hex'),expected[provider]);
    assert.match(bytes.toString(),/<path\s/);
    assert.doesNotMatch(bytes.toString(),/<image\b|data:image\/png/);
    assert.ok(original[provider].pngSha256);
  }
  assert.equal(original.google.pngSha256,'707f430da8d0de13091baa30729a49475cd84af6b1d849b2a76aeabe0c093397');
});

test('email precedes all three providers and every signup entry has one password editor',async t=>{
  const f=await setup(t);
  for(const screen of ['login','signup']){
    const sheet=await f.open(screen,'empty');
    const selectors=['.sheet-title h1','[name=email]','[name=password]','[data-action=submit-'+screen+']','.auth-separator','.integrated-providers'];
    const order=[...sheet.querySelectorAll(selectors.join(','))];
    assert.deepEqual(order.map(el=>selectors.find(selector=>el.matches(selector))),selectors);
    assert.equal(order[0].textContent,screen==='login'?'로그인':'Order 시작하기');
    assert.equal(order.at(-1).querySelectorAll('button[type=button][data-action^="social-"]').length,3);
    assert.equal(order[2].autocomplete,screen==='login'?'current-password':'new-password');
  }
  for(const state of ['empty','filled','email-error','mismatch','terms','notices','loading']){
    const sheet=await f.open('signup',state);
    assert.equal(sheet.querySelectorAll('input[type=password],input[autocomplete=new-password]').length,1,state);
    assert.equal(sheet.querySelectorAll('[data-action=password-visibility]').length,state==='loading'?0:1,state);
    if(state==='loading')assert.equal(sheet.querySelector('[name=password]').disabled,true);
    assert.equal(sheet.querySelector('[name=password-confirm]'),null,state);
    assert.doesNotMatch(sheet.textContent,/한 번 더 입력|비밀번호 확인|입력한 비밀번호가 달라요/);
  }
  assert.equal(f.calls.length,0);
});

test('auth fields share the current copy and short passwords receive their specific error',async t=>{
  const f=await setup(t);await f.open('login','empty');
  const login=f.sheet().querySelector('[data-action=submit-login]');
  assert.equal(f.w.getComputedStyle(login).borderRadius,'999px');
  assert.equal(f.sheet().querySelector('[name=email]').placeholder,'이메일');
  assert.equal(f.sheet().querySelector('[data-action=reset-password]').textContent,'비밀번호 찾기');
  f.controller.open('password','request');
  assert.equal(f.sheet().querySelector('.sheet-title h1').textContent,'비밀번호 재설정');
  assert.equal(f.sheet().querySelector('[role=dialog]').getAttribute('aria-label'),'비밀번호 재설정');
  const checked=f.sheet().querySelector('.recovery-methods input:checked').closest('label');
  assert.equal(f.w.getComputedStyle(checked).backgroundColor,'rgb(255, 255, 255)');
  f.controller.open('signup','empty');f.type('[name=email]','qa@example.com');
  f.type('[name=password]','Short!1');
  assert.match(f.sheet().querySelector('.meter-label').textContent,/영문, 숫자, 특수문자를 포함해 10자 이상 입력해 주세요\.$/);
  f.sheet().querySelector('[data-action=submit-signup]').click();await flush();
  assert.equal(f.calls.length,0);
  assert.match(f.sheet().querySelector('[name=password]').closest('.field').querySelector('.inline-field-state').textContent,/비밀번호는 10자 이상/);
});

test('research source adapter rejects drift at the presentation and provider seams',()=>{
  assert.throws(()=>researchAuthSheetSource(canonical.script.replace('namespace(scene,id);','namespaceChanged(scene,id);')),/RESEARCH_AUTH_PRESENTATION_SOURCE_CHANGED/);
  assert.throws(()=>researchAuthSheetSource(canonical.script.replace('707f430da8d0de13091baa30729a49475cd84af6b1d849b2a76aeabe0c093397','changed')),/RESEARCH_AUTH_PROVIDER_SOURCE_CHANGED/);
});

test('login and reset errors identify the actual invalid field, and the prior signup mismatch address shows a length error',async t=>{
  const f=await setup(t);await f.open('login','error');
  let password=f.sheet().querySelector('[name=password]');
  assert.match(password.closest('.field').querySelector('.inline-field-state').textContent,/비밀번호가 틀렸어요/);
  f.api.authState={reason:'email_unknown'};f.controller.open('signup','empty');f.controller.open('login','error');
  const email=f.sheet().querySelector('[name=email]');password=f.sheet().querySelector('[name=password]');
  assert.equal(password.getAttribute('aria-invalid'),'false');assert.equal(email.getAttribute('aria-invalid'),'true');
  assert.match(email.closest('.field').querySelector('.inline-field-state').textContent,/등록된 이메일 정보가 없어요/);
  f.controller.open('password','strong');
  f.type('[name=new-password]','One-pass-123!');
  const confirm=f.type('[name=password-confirm]','Two-pass-123!');
  f.sheet().querySelector('[data-action=submit-password]').click();await flush();
  assert.match(confirm.closest('.field').querySelector('.inline-field-state').textContent,/입력한 비밀번호가 달라요/);
  assert.equal(f.w.document.activeElement,confirm);
  f.controller.open('signup','mismatch');
  password=f.sheet().querySelector('[name=password]');
  assert.equal(password.getAttribute('aria-invalid'),'true');
  assert.match(password.closest('.field').querySelector('.inline-field-state').textContent,/비밀번호는 10자 이상/);
  password.click();await flush();
  assert.equal(password.closest('.field').classList.contains('shows-message'),false);
  assert.equal(f.calls.length,0);
});

test('the login review distinguishes missing accounts from bad passwords and holds messages for five seconds',async t=>{
  const f=await setup(t),sheet=await f.open('login','unregistered');
  const email=sheet.querySelector('[name=email]'),field=email.closest('.field');
  assert.equal(sheet.querySelector('.login-attempts').textContent,'');
  assert.ok(field.classList.contains('shows-message'));
  assert.match(field.textContent,/등록된 이메일 정보가 없어요/);
  await f.advance(4999);assert.ok(field.classList.contains('shows-message'));
  await f.advance(1);assert.ok(!field.classList.contains('shows-message'));
  await f.open('login','error');
  assert.match(sheet.querySelector('.login-attempts').textContent,/5회 중 4회/);
  assert.equal(sheet.querySelector('[name=password]').getAttribute('aria-invalid'),'true');
  f.type('[name=email]','buyer@example.com');
  assert.equal(sheet.querySelector('.login-attempts').textContent,'');
  assert.equal(sheet.querySelector('[name=password]').getAttribute('aria-invalid'),'false');
  assert.equal(f.calls.length,0);
});

test('a public provider cannot expose an unverified account or a per-user attempt count',async t=>{
  const f=await setup(t,{review:false,performAction:async()=>({confirmed:false,reason:'password_incorrect',failedAttempts:3,remainingAttempts:2})});
  f.api.adapter.fixture=false;
  const sheet=await f.open();
  f.type('[name=email]','unknown@example.com');f.type('[name=password]','synthetic');
  sheet.querySelector('[data-action=submit-login]').click();await flush();await f.advance(0);
  assert.match(sheet.querySelector('[data-auth-feedback]').textContent,/이메일 또는 비밀번호를 확인해 주세요/);
  assert.equal(sheet.querySelector('.login-attempts').textContent,'');assert.equal(sheet.querySelector('.shows-message'),null);
});

test('password visibility has a closed eye for visible text and an open eye for masked text',async t=>{
  const f=await setup(t);await f.open();
  const input=f.sheet().querySelector('[name=password]'),button=f.sheet().querySelector('[data-action=password-visibility]');
  assert.equal(input.type,'password');assert.equal(button.classList.contains('is-visible'),false);
  button.click();await flush();assert.equal(input.type,'text');assert.equal(button.classList.contains('is-visible'),true);
  button.click();await flush();assert.equal(input.type,'password');assert.equal(button.classList.contains('is-visible'),false);
});

test('new password visibility refreshes a retained AutoFill mask only on the requested native field',async t=>{
  const f=await setup(t),native=Object.getOwnPropertyDescriptor(f.w.HTMLInputElement.prototype,'value');
  for(const [screen,state] of [['signup','empty'],['password','weak']]){
    const sheet=await f.open(screen,state),fields=[...sheet.querySelectorAll('input[autocomplete=new-password]')];
    assert.deepEqual(fields.map(input=>input.name),screen==='signup'?['password']:['new-password','password-confirm']);
    const [first,confirm]=fields;
    if(confirm)f.w.QAUI.setFieldError(confirm,'입력한 비밀번호가 달라요');
    const sample='Local-test-only-14!';
    let refreshes=0;
    // Simulate the platform filling the native fields and retaining its own mask
    // across a type change until the native editor is refreshed.
    for(const input of fields){
      input.value=sample;
      input.style.webkitTextSecurity='disc';
      Object.defineProperty(input,'value',{get:native.get,set(value){
        native.set.call(this,value);refreshes++;
        this.style.removeProperty('-webkit-text-security');
      }});
    }
    first.dispatchEvent(new f.w.Event('change',{bubbles:true}));await flush();
    assert.equal(refreshes,0);
    if(confirm)assert.equal(confirm.getAttribute('aria-invalid'),'false');
    assert.ok(fields.every(input=>input.closest('.field').classList.contains('has-value')));
    for(const input of fields){
      const eye=input.closest('.input-shell').querySelector('[data-action=password-visibility]');
      const other=input===first?confirm:first,previous=refreshes;
      input.setSelectionRange(2,4);
      eye.click();await flush();
      assert.equal(refreshes,previous+1);
      assert.equal(input.type,'text');assert.equal(input.value,sample);
      if(other){assert.equal(other.type,'password');assert.equal(other.value,sample);}
      assert.equal(input.autocomplete,'new-password');
      assert.deepEqual([input.selectionStart,input.selectionEnd],[2,4]);
      assert.equal(eye.getAttribute('aria-pressed'),'true');
      assert.ok(!sheet.innerHTML.includes(sample));
      eye.click();await flush();
      assert.equal(input.type,'password');assert.equal(eye.getAttribute('aria-pressed'),'false');
      assert.equal(refreshes,previous+1);
      assert.equal(sheet.querySelector('[name="'+input.name+'"]'),input);
    }
  }
  assert.equal(f.calls.length,0);
});

test('explicit limited fixture counts down and releases the CTA without inventing a normal deadline',async t=>{
  const f=await setup(t);await f.open('login','limited');
  const submit=f.sheet().querySelector('[data-action=submit-login]');
  assert.equal(submit.disabled,true);assert.match(submit.textContent,/15분 00초/);assert.match(f.sheet().querySelector('.login-attempts').textContent,/5회 중 0회/);
  const controls=['[name=email]','[name=password]','input[type=checkbox]','[data-action=password-visibility]'].map(q=>f.sheet().querySelector(q));
  assert.ok(controls.every(input=>input.disabled));assert.equal(controls[0].value,'my@order.ooo');
  assert.equal(controls[1].type,'password');assert.ok(controls[1].value);assert.equal(controls[2].checked,true);
  assert.match(f.sheet().querySelector('.notice.error').textContent,/5회 연속/);
  await f.advance(899000);assert.match(submit.textContent,/00분 01초/);assert.equal(submit.disabled,true);
  await f.advance(1000);assert.equal(submit.disabled,false);assert.equal(submit.textContent,'로그인');
  assert.ok(controls.every(input=>!input.disabled));assert.equal(controls[1].value,'');assert.equal(controls[0].value,'');
  assert.equal(f.w.ORDER_RESEARCH_AUTH_POLISH.state({reviewScenario:false},'login','limited'),undefined);
  const supplied={retryAt:123456,failedAttempts:2};assert.equal(f.w.ORDER_RESEARCH_AUTH_POLISH.state({reviewScenario:true,authState:supplied},'login','limited'),supplied);
});

test('direct login loading uses populated QA fields without storing a password or issuing a request',async t=>{
  const f=await setup(t),sheet=await f.open('login','loading');
  const email=sheet.querySelector('[name=email]'),pass=sheet.querySelector('[name=password]'),remember=sheet.querySelector('input[type=checkbox]');
  assert.equal(email.value,'my@order.ooo');assert.equal(pass.type,'password');assert.ok(pass.value);
  assert.equal(remember.checked,true);assert.ok(email.disabled&&pass.disabled&&remember.disabled);
  assert.deepEqual([...sheet.querySelectorAll('.auth-pending-placeholder')].map(node=>node.textContent),[email.value,'•'.repeat(12)]);
  assert.equal(f.calls.length,0);assert.equal(f.w.localStorage.length,0);assert.equal(f.w.sessionStorage.length,0);
  assert.equal(sheet.querySelector('[data-action=submit-login]').getAttribute('aria-busy'),'true');
});

test('login retries keep one visible face for fast errors and do not duplicate pending requests',async t=>{
  const f=await setup(t,{review:false,reduced:false,performAction:async()=>({confirmed:false,error:'AUTH_PROVIDER_UNAVAILABLE'})});
  const sheet=await f.open(),submit=sheet.querySelector('[data-action=submit-login]'),remember=sheet.querySelector('input[type=checkbox]');
  f.type('[name=email]','case@example.com');f.type('[name=password]','simulated-password');remember.checked=true;
  for(let count=1;count<=3;count++){
    submit.click();submit.click();await flush();await f.advance(540);
    assert.equal(f.calls.length,count);assert.equal(submit.dataset.asyncPhase,'pending');assert.equal(submit.disabled,true);
    assert.equal(submit.querySelectorAll('.r3-motion-pill').length,1);assert.equal(remember.checked,true);assert.equal(remember.disabled,true);
    await f.advance(140);await new Promise(resolve=>setImmediate(resolve));
    assert.equal(submit.dataset.asyncPhase,'error');assert.equal(submit.disabled,false);assert.equal(remember.disabled,false);
    assert.match(sheet.querySelector('[data-auth-feedback]').textContent,/로그인하지 못했어요/);
  }
  await f.advance(1500);assert.equal(submit.textContent,'로그인');assert.equal(submit.dataset.asyncPhase,undefined);
});

test('an incomplete OTP gives a visible correction before any request and clears it on edit',async t=>{
  const f=await setup(t),sheet=await f.open('otp','partial'),status=sheet.querySelector('.otp-action-status');
  sheet.querySelector('[data-action=verify-otp]').click();
  assert.match(status.textContent,/6자리/);
  const box=sheet.querySelectorAll('.otp-digit')[3];
  assert.equal(f.w.document.activeElement,box);
  box.value='4';box.dispatchEvent(new f.w.InputEvent('input',{bubbles:true,inputType:'insertText',data:'4'}));
  assert.equal(status.textContent,'');assert.equal(f.calls.length,0);
});

test('OTP countdown expires all digits and verify while keeping resend available without a group border',async t=>{
  const f=await setup(t);await f.open('otp','error');
  const wrap=f.sheet().querySelector('.otp-wrap'),digits=[...f.sheet().querySelectorAll('.otp-digit')];
  assert.match(f.sheet().querySelector('[data-otp-clock]').textContent,/15분 00초/);
  assert.equal(f.w.getComputedStyle(wrap).outline,'none');assert.equal(f.w.getComputedStyle(wrap).boxShadow,'none');
  assert.equal(f.w.getComputedStyle(f.sheet().querySelector('.otp-meta')).fontSize,'15px');
  await f.advance(15*60*1000);
  assert.equal(f.sheet().querySelector('[data-otp-clock]').textContent,'인증번호가 만료됐어요');
  assert.equal(f.sheet().querySelector('.otp-action-status').textContent,'');
  assert.ok(digits.every(input=>input.disabled&&input.getAttribute('aria-invalid')==='true'));
  assert.equal(f.sheet().querySelector('[data-action=verify-otp]').disabled,true);assert.equal(f.sheet().querySelector('[data-action=resend]').disabled,false);
  assert.equal(f.calls.length,0);assert.equal(f.navigation.length,0);
});

test('signup success shows its response deadline and inbox advice, and cancels its timer on dismissal',async t=>{
  const f=await setup(t);await f.open('signup','success');
  const copy=f.sheet().querySelector('[data-auth-expiry]');
  assert.match(copy.querySelector('[role=timer]').textContent,/15분 00초/);
  assert.equal(f.w.getComputedStyle(copy.querySelector('[role=timer]')).borderRadius,'8px');
  assert.match(copy.textContent,/15분 00초/);assert.match(copy.querySelector('.signup-mail-help').textContent,/스팸메일함/);assert.equal(copy.querySelector('.signup-mail-resend').textContent,'인증번호 재전송');
  await f.advance(1000);assert.match(copy.textContent,/14분 59초/);
  f.controller.close({immediate:true});const last=copy.textContent;await f.advance(2000);assert.equal(copy.textContent,last);assert.equal(f.sheet(),null);
});

test('all input hints and live in-field errors share punctuation rules without changing entered text or addresses',async t=>{
  const f=await setup(t),root=f.w.document.createElement('div');
  root.innerHTML=f.w.QAUI.field('상호','business','상호를 입력해 주세요.',{value:'주식회사 오더.',error:'상호를 확인해 주세요.'})
    +f.w.QAUI.field('도메인','domain','example.co.kr')
    +f.w.QAUI.field('신청일','date-text','2026.12.21');
  f.root.append(root);
  const first=root.querySelector('input');
  assert.deepEqual([...root.querySelectorAll('input')].map(input=>input.placeholder),['상호를 입력해 주세요','example.co.kr','2026.12.21']);
  assert.equal(root.querySelector('.float-hint').textContent,first.placeholder);
  assert.equal(root.querySelector('.inline-field-state').textContent,'상호를 확인해 주세요');
  f.w.QAUI.setFieldError(first,'상호가 달라요.');
  assert.equal(root.querySelector('.inline-field-state').textContent,'상호가 달라요');
  assert.equal(first.value,'주식회사 오더.');
  for(const [screen,state] of [['login','error'],['login','unregistered'],['login','email-error'],['signup','mismatch'],['password','request-error']]){
    const sheet=await f.open(screen,state);
    for(const text of sheet.querySelectorAll('.float-hint,.inline-field-state'))assert.doesNotMatch(text.textContent,/\.$/u);
  }
  await f.open('login','empty');
  f.sheet().querySelector('[data-action=submit-login]').click();await flush();
  assert.deepEqual([...f.sheet().querySelectorAll('.inline-field-state')].map(el=>el.textContent),['이메일 주소를 입력해 주세요','비밀번호를 입력해 주세요']);
});

test('signup links each consent to details without toggling the checkbox or dropping the form draft',async t=>{
  const f=await setup(t);await f.open('signup','empty');
  const checks=()=>[...f.sheet().querySelectorAll('.consent-block input')].map(input=>input.checked);
  assert.equal(f.sheet().querySelector('.policy-links'),null);
  assert.deepEqual(checks(),[false,false,false]);
  assert.equal(f.sheet().querySelector('.signup-collection,.consent-block details'),null);
  assert.doesNotMatch(f.sheet().textContent,/회원가입 시 개인정보 수집 및 이용 안내/);
  assert.match(f.sheet().querySelector('.ad-use').textContent,/마케팅 목적 개인정보 수집 및 이용 동의/);
  f.type('[name=email]','local@example.com');f.sheet().querySelector('[name=ad-use]').click();
  for(const [action,state] of [['open-terms','required'],['read-ad-use','optional'],['read-optional','optional']]){
    const selector='[data-action='+action+']',arrow=f.sheet().querySelector(selector);
    assert.equal(arrow.closest('label'),null);
    assert.ok(arrow.previousElementSibling.matches('label.check-row'));
    arrow.click();await flush();
    assert.equal(f.sheet().dataset.authState,state);
    f.sheet().querySelector('[data-action=back]').click();await flush();
    assert.equal(f.sheet().querySelector('[name=email]').value,'local@example.com');
    assert.deepEqual(checks(),[false,true,false]);
    assert.equal(f.w.document.activeElement,f.sheet().querySelector(selector));
  }
  assert.equal(f.calls.length,0);
  const pending=await f.open('signup','loading');
  assert.equal(pending.querySelectorAll('.consent-details:disabled').length,4);
});

test('required consent highlights its contents without a group border and optional opt-out submits false',async t=>{
  let resolve;const f=await setup(t,{performAction:()=>new Promise(done=>{resolve=done;})});await f.open('signup','terms');
  const row=f.sheet().querySelector('.consent-error .check-row');
  assert.equal(row.querySelector('[name=required-consent]').getAttribute('aria-invalid'),'true');
  assert.equal(f.w.getComputedStyle(row).outline,'none');assert.equal(f.w.getComputedStyle(row).boxShadow,'none');
  assert.match(f.sheet().querySelector('[name=marketing-consent]').closest('label').textContent,/광고성 웹 푸시 수신 동의/);
  f.type('[name=email]','case@example.com');f.type('[name=password]','Test-pass-123!');
  const required=f.sheet().querySelector('[name=required-consent]');required.checked=true;required.dispatchEvent(new f.w.Event('change',{bubbles:true}));
  f.sheet().querySelector('[name=privacy-ack]').click();
  f.sheet().querySelector('[data-action=submit-signup]').click();await flush();
  const prompt=f.sheet().querySelector('[data-opt-choice]');assert.equal(prompt.hidden,false);assert.equal(f.calls.length,0);
  assert.equal(f.sheet().querySelector('.consent-block').classList.contains('consent-error'),false);
  assert.equal(required.getAttribute('aria-invalid'),'false');
  prompt.querySelector('[data-action=skip-notices]').click();await flush();
  assert.equal(f.calls.length,1);assert.equal(f.calls[0].adUse,false);assert.equal(f.calls[0].marketing,false);assert.equal(f.sheet().querySelector('[name=marketing-consent]').checked,false);
  resolve({confirmed:false,error:'AUTH_PROVIDER_UNAVAILABLE'});await flush();assert.equal(f.sheet().dataset.authState,'terms');assert.equal(f.sheet().querySelector('.auth-complete'),null);
});

test('a pending real request masks the displayed password without clearing values and restores editing on failure',async t=>{
  let resolve;const f=await setup(t,{review:false,performAction:()=>new Promise(done=>{resolve=done;})});await f.open();
  const email=f.type('[name=email]','case@example.com'),password=f.type('[name=password]','NativeOnly!2026');
  f.sheet().querySelector('[data-action=submit-login]').click();await flush();
  const button=f.sheet().querySelector('[data-action=submit-login]');
  assert.equal(button.getAttribute('aria-busy'),'true');assert.equal(email.readOnly,true);assert.equal(password.readOnly,true);
  assert.equal(email.value,'case@example.com');assert.equal(password.value,'NativeOnly!2026');assert.equal(f.calls[0].password,'NativeOnly!2026');
  assert.equal(f.calls[0].emailReadOnly,false,'the real action must observe the original editable input and start contact validation before the visual pending lock');
  assert.equal(email.closest('.input-shell').querySelector('.auth-pending-placeholder').textContent,'case@example.com');
  assert.equal(password.closest('.input-shell').querySelector('.auth-pending-placeholder').textContent,'•'.repeat(15));
  assert.equal(button.dataset.asyncPhase,'pending');
  assert.equal(button.querySelectorAll('.r3-motion-pill > .r3-motion-glyph').length,1);
  assert.equal(button.querySelector('.r3-motion-original').textContent,'로그인');
  resolve({confirmed:false});await new Promise(resolve=>setImmediate(resolve));assert.equal(button.getAttribute('aria-busy'),null);assert.equal(email.readOnly,false);assert.equal(password.readOnly,false);
  assert.equal(button.dataset.asyncPhase,'error');assert.equal(button.querySelector('.r3-motion-glyph path'),null);
  await f.advance(1500);assert.equal(button.getAttribute('aria-busy'),null);assert.equal(button.dataset.asyncPhase,undefined);
  assert.equal(f.sheet().querySelector('.auth-pending-placeholder'),null);assert.equal(password.value,'NativeOnly!2026');assert.equal(f.sheet().dataset.authState,'empty');
});

test('optional consent is a focus-contained popup and Escape keeps the signup draft without opting in',async t=>{
  const f=await setup(t);await f.open('signup','empty');
  f.type('[name=email]','draft@example.com');f.type('[name=password]','Saved-pass-123!');
  const required=f.sheet().querySelector('[name=required-consent]');required.checked=true;required.dispatchEvent(new f.w.Event('change',{bubbles:true}));
  f.sheet().querySelector('[name=privacy-ack]').click();
  const submit=f.sheet().querySelector('[data-action=submit-signup]');submit.focus();submit.click();await flush();
  const popup=f.sheet().querySelector('[data-opt-choice]'),buttons=[...popup.querySelectorAll('button')];
  assert.equal(popup.getAttribute('role'),'alertdialog');assert.equal(popup.getAttribute('popover'),'manual');assert.equal(popup.dataset.choiceOpen,'true');
  assert.equal(f.w.document.activeElement,buttons[0]);assert.equal(submit.inert,true);
  buttons[0].dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'Tab',shiftKey:true,bubbles:true,cancelable:true}));assert.equal(f.w.document.activeElement,buttons.at(-1));
  buttons.at(-1).dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));await flush();
  assert.equal(popup.hidden,true);assert.equal(submit.inert,false);assert.equal(f.w.document.activeElement,submit);
  assert.equal(f.sheet().querySelector('[name=marketing-consent]').checked,false);assert.equal(f.sheet().querySelector('[name=password]').value,'Saved-pass-123!');assert.equal(f.calls.length,0);
});

test('the optional offer dismisses without accepting or submitting and explicit acceptance submits both choices once',async t=>{
  const f=await setup(t);await f.open('signup','empty');
  const q=selector=>f.sheet().querySelector(selector);
  f.type('[name=email]','draft@example.com');f.type('[name=password]','Saved-pass-123!');
  q('[name=required-consent]').click();q('[name=privacy-ack]').click();
  const submit=q('[data-action=submit-signup]'),popup=q('[data-opt-choice]');
  const optional=()=>[q('[name=ad-use]').checked,q('[name=marketing-consent]').checked];
  submit.focus();submit.click();await flush();
  popup.querySelector('.notice-benefits li').click();
  assert.equal(popup.hidden,false);
  q('.sheet-dim').click();await flush();
  assert.equal(popup.hidden,true);assert.equal(f.w.document.activeElement,submit);
  assert.equal(f.sheet().dataset.authScreen,'signup');assert.equal(q('[name=privacy-ack]').checked,true);
  assert.equal(q('[name=password]').value,'Saved-pass-123!');
  assert.deepEqual(optional(),[false,false]);assert.deepEqual(f.calls,[]);
  submit.click();await flush();
  assert.equal(popup.hidden,false);
  q('[data-action=allow-notices]').click();await flush();
  assert.deepEqual(optional(),[true,true]);
  assert.deepEqual(f.calls.map(call=>[call.action,call.adUse,call.marketing]),[['submit-signup',true,true]]);
});

test('accepting the offer from the terms reader updates both choices without submitting; each remains editable',async t=>{
  const f=await setup(t);await f.open('signup','empty');
  const q=selector=>f.sheet().querySelector(selector);
  const tap=async selector=>{q(selector).click();await flush();};
  await tap('[data-action=open-terms]');await tap('[name=terms-check]');await tap('[name=terms-check]');
  await tap('[data-action=terms-done]');
  assert.equal(q('[data-opt-choice]').hidden,false);
  await tap('[data-action=allow-notices]');
  assert.equal(q('[data-opt-choice]').hidden,true);
  const choices=()=>[...q('.consent-block').querySelectorAll('input')].map(x=>x.checked);
  assert.deepEqual(choices(),[true,true,true,true]);
  await tap('[name=ad-use]');assert.deepEqual(choices(),[true,true,false,true]);
  await tap('[name=marketing-consent]');assert.deepEqual(choices(),[true,true,false,false]);
  assert.deepEqual(f.calls,[]);
});

test('footer terms stay read-only while signup terms keep their consent and return path',async t=>{
  const f=await setup(t);await f.open('terms','required');
  let page=f.sheet().querySelector('.terms-page');assert.equal(f.sheet().dataset.termsContext,'read');
  assert.equal(page.querySelector('.check-row'),null);assert.equal(page.querySelector('.bottom-actions'),null);
  assert.equal(page.querySelector('.page-head'),null);assert.equal(page.querySelector('.page-title'),null);assert.equal(page.querySelector('[data-policy-meta]'),null);
  await f.open('signup','empty');f.sheet().querySelector('[data-action=open-terms]').click();await flush();page=f.sheet().querySelector('.terms-page');
  assert.equal(f.sheet().dataset.termsContext,'consent');assert.notEqual(f.w.getComputedStyle(page.querySelector('.check-row')).display,'none');
  assert.equal(page.querySelector('.page-head'),null);assert.ok(page.querySelector('.bottom-actions>[data-action=back]'));
});

test('password strength bridges changed capsules on entry and removal and honors reduced motion',async t=>{
  const f=await setup(t,{reduced:false});await f.open('signup','empty');
  const meter=f.sheet().querySelector('.password-meter');f.animations.length=0;
  f.type('[name=password]','abcdef');assert.equal(meter.dataset.level,'2');
  const neck=f.animations.find(x=>x.target.tagName==='EM'&&x.target.closest('.password-meter'));
  assert.ok(neck);assert.equal(neck.options.duration,300);assert.equal(neck.options.direction,'normal');
  assert.equal(neck.frames.find(x=>x.offset===.443).opacity,1);assert.equal(neck.frames.find(x=>x.offset===.667).opacity,0);
  f.animations.length=0;f.type('[name=password]','a');assert.equal(meter.dataset.level,'1');
  assert.equal(f.animations.find(x=>x.target.tagName==='EM'&&x.target.closest('.password-meter')).options.direction,'reverse');
  const reduced=await setup(t,{reduced:true});await reduced.open('signup','empty');reduced.animations.length=0;reduced.type('[name=password]','abcdef');
  assert.equal(reduced.sheet().querySelector('.password-meter').dataset.level,'2');assert.equal(reduced.animations.filter(x=>x.target.closest('.password-meter')).length,0);
});

test('sign-in never mounts or describes a password strength meter, including after password creation',async t=>{
  const f=await setup(t,{reduced:false});await f.open('login','empty');
  const noMeter=()=>{
    assert.equal(f.sheet().querySelector('.password-meter,.meter-label,.liquid-segments'),null);
    assert.doesNotMatch(f.sheet().querySelector('[name=password]')?.getAttribute('aria-describedby')||'',/password-strength/);
  };
  noMeter();
  for(const value of ['a','Example-password-1!','']){f.type('[name=password]',value);noMeter();}
  for(const state of ['filled','email-error','error','unregistered','loading','limited']){
    await f.open('login',state);noMeter();
  }
  await f.open('signup','empty');assert.ok(f.sheet().querySelector('.password-meter'));
  await f.open('login','empty');noMeter();
  await f.open('password','request');noMeter();
  await f.open('password','strong');assert.ok(f.sheet().querySelector('.password-meter'));
  await f.open('login','empty');noMeter();
  assert.equal(f.calls.length,0);
});

test('password reset links the next pill after the gap and pinches from the right on clear, without sending a request',async t=>{
  const f=await setup(t,{reduced:false});await f.open('password','weak');
  const meter=f.sheet().querySelector('.password-meter');
  f.type('[name=new-password]','abc');f.animations.length=0;
  const input=f.type('[name=new-password]','abcdef');
  const moving=()=>f.animations.filter(x=>x.target.closest('.password-meter'));
  const fill=moving().find(x=>x.target.tagName==='B'),bridge=moving().find(x=>x.target.tagName==='EM');
  assert.equal(meter.dataset.level,'2');
  assert.equal(fill.frames[3].transform,'scaleX(0.19)');
  assert.equal(fill.frames[6].transform,'scaleX(0.75)');
  assert.equal(bridge.frames[3].transform,'scale(1,0.7)');
  assert.equal(bridge.frames[4].transform,'scale(1,0.3)');
  assert.equal(input.value,'abcdef');assert.equal(f.calls.length,0);
  f.animations.length=0;f.type('[name=new-password]','');
  const drops=moving().filter(x=>x.target.tagName==='B');
  assert.equal(drops.length,2);assert.equal(drops[1].options.delay,0);
  assert.equal(drops[0].options.delay,1000/30);
  assert.ok(drops.every(a=>a.frames.at(-1).transformOrigin==='center'));
  assert.ok(drops.every(a=>a.frames.every(frame=>frame.visibility==='visible')));
  assert.equal(meter.dataset.level,'0');
});

test('floating input motion meets the native asymmetric baseline without changing the submitted value',async t=>{
  const f=await setup(t,{reduced:false});await f.open('signup','empty');
  const input=f.sheet().querySelector('[name=password]');
  Object.assign(input.style,{height:'62.25px',boxSizing:'border-box',paddingTop:'25px',paddingBottom:'8px',borderTopWidth:'0px',borderBottomWidth:'0px',lineHeight:'24px',fontSize:'15px'});
  Object.defineProperty(input,'offsetHeight',{get:()=>62});
  input.getBoundingClientRect=()=>({left:25,top:418,width:340,height:62.25,right:365,bottom:480.25});
  // JSDOM has no layout. Model the field's positioned parent and give the
  // animated layer its actual computed offset within that parent.
  const shell=input.closest('.input-shell');
  Object.defineProperty(input,'offsetParent',{get:()=>shell});
  shell.getBoundingClientRect=()=>({left:20,top:410,width:350,height:72});
  const measure=f.w.HTMLSpanElement.prototype.getBoundingClientRect;
  let drift=0;
  f.w.HTMLSpanElement.prototype.getBoundingClientRect=function(){
    if(!this.classList.contains('r3-input-mirror'))return measure.call(this);
    const box=this.parentElement.getBoundingClientRect();
    return {left:box.left+parseFloat(this.style.left),top:box.top+parseFloat(this.style.top)+drift};
  };
  f.type('[name=password]','abc');await flush();
  const mirror=f.w.document.querySelector('.r3-input-mirror');assert.ok(mirror);
  assert.equal(mirror.parentElement,shell);assert.equal(mirror.style.position,'absolute');
  assert.equal(mirror.style.paddingTop,'27.625px');assert.equal(input.value,'abc');assert.equal(mirror.textContent,'•••');
  input.dispatchEvent(new f.w.FocusEvent('blur',{bubbles:true}));await flush();
  assert.equal(f.w.document.querySelector('.r3-input-mirror'),null);assert.equal(input.value,'abc');
  drift=112;
  f.type('[name=password]','abcd');await flush();
  assert.equal(f.w.document.querySelector('.r3-input-mirror'),null);
  assert.notEqual(input.style.webkitTextFillColor,'transparent');assert.equal(input.value,'abcd');
});

test('closing a pending auth view disposes presentation and prevents a late response from navigating',async t=>{
  let resolve;const f=await setup(t,{review:false,performAction:()=>new Promise(done=>{resolve=done;})});await f.open();
  f.type('[name=email]','case@example.com');const password=f.type('[name=password]','NativeOnly!2026');
  f.sheet().querySelector('[data-action=submit-login]').click();await flush();assert.equal(password.readOnly,true);
  f.sheet().querySelector('.sheet-dim').click();assert.equal(f.sheet(),null);assert.equal(password.readOnly,false);
  resolve({confirmed:true});await flush();await f.advance(1000);assert.equal(f.sheet(),null);assert.deepEqual(f.navigation,[]);
});

test('terms retain the signup draft and a manual privacy acknowledgment after agreement',async t=>{
  const f=await setup(t);let scrollIndices=0;f.w.ORDER_ADMIN_MOTION={mountScrollIndex(){scrollIndices++;return {destroy(){}};}};
  await f.open('signup','empty');f.type('[name=email]','draft@example.com');f.type('[name=password]','Saved-pass-123!');
  f.sheet().querySelector('[data-action=open-terms]').click();await flush();
  assert.equal(f.sheet().dataset.authScreen,'terms');assert.equal(f.sheet().querySelectorAll('[data-term]').length,3);
  assert.equal(f.sheet().querySelectorAll('[data-policy-section]').length,5);assert.equal(scrollIndices,1);
  const check=f.sheet().querySelector('[name=terms-check]'),done=f.sheet().querySelector('[data-action=terms-done]');
  assert.equal(done.disabled,true);done.click();
  assert.equal(check.getAttribute('aria-invalid'),'false');
  assert.equal(f.sheet().dataset.authState,'required');
  check.checked=true;check.dispatchEvent(new f.w.Event('change',{bubbles:true}));assert.equal(check.getAttribute('aria-invalid'),'false');
  await flush();assert.equal(f.sheet().dataset.authState,'privacy');
  const ack=f.sheet().querySelector('[name=terms-check]');
  assert.equal(ack.checked,false);
  assert.match(ack.closest('label').textContent,/개인정보 수집 및 이용 안내를 확인했습니다/);
  const privacyDone=f.sheet().querySelector('[data-action=terms-done]');
  assert.equal(privacyDone.disabled,true);privacyDone.click();await flush();
  assert.equal(f.sheet().dataset.authState,'privacy');
  assert.equal(f.sheet().querySelector('.privacy-notice'),null);
  assert.doesNotMatch(f.sheet().textContent,/회원가입에 필요한 개인정보는 계약 체결 및 이행을 위해 처리합니다/);
  assert.equal(f.sheet().querySelector('[data-action=terms-done]').textContent,'확인');
  ack.click();await flush();assert.equal(f.sheet().dataset.authState,'optional');
  assert.equal(f.sheet().querySelector('[data-action=terms-done]').disabled,false);
  assert.equal(f.sheet().querySelector('[name=terms-check]').checked,false);
  f.sheet().querySelector('[data-action=terms-done]').click();await flush();assert.equal(f.sheet().dataset.authScreen,'signup');
  assert.equal(f.sheet().querySelector('[name=email]').value,'draft@example.com');assert.equal(f.sheet().querySelector('[name=password]').value,'Saved-pass-123!');assert.equal(f.sheet().querySelector('[name=required-consent]').checked,true);
  assert.equal(f.sheet().querySelector('[name=password-confirm]'),null);
  const popup=f.sheet().querySelector('[data-opt-choice]');
  assert.equal(popup.dataset.choiceOpen,'true');
  assert.equal(f.sheet().querySelector('[name=privacy-ack]').checked,true);
  popup.querySelector('[data-action=skip-notices]').click();await flush();
  assert.equal(f.calls.length,0);assert.equal(f.sheet().querySelector('[name=marketing-consent]').checked,false);
  f.sheet().querySelector('[data-action=submit-signup]').click();await flush();assert.equal(f.calls.length,1);
});

test('signup success uses the actual Check path, has no continue control, and returns to its introduction step',async t=>{
  const f=await setup(t,{state:'guest-3'});await f.open('otp','verified');
  assert.equal(f.sheet().querySelector('h2').textContent,'회원가입이 완료됐어요');assert.equal(f.sheet().querySelector('.sheet-title'),null);
  assert.equal(f.sheet().querySelector('.auth-complete button'),null);assert.equal(f.sheet().querySelector('.sheet-close'),null);
  const path=f.sheet().querySelector('.success-mark path');
  assert.equal(path.getAttribute('d'),'M5 13l4 4L19 7');
  assert.ok(Number(path.style.getPropertyValue('--auth-check-length'))>0);
  const entry=f.w.getComputedStyle(path.closest('.success-mark')).animation;
  for(const timing of ['fade 550ms','turn 550ms','blur 500ms','rise 450ms'])assert.ok(entry.includes(timing),entry);
  assert.match(f.w.getComputedStyle(path).animation,/draw 550ms .* 80ms/);
  await f.advance(250);assert.equal(f.sheet(),null);assert.deepEqual(f.navigation,[['onboarding','member-3']]);
});

test('login success keeps the caller introduction step independently of the signup destination',async t=>{
  const f=await setup(t,{state:'guest-3'});await f.open('login','success');await f.advance(250);
  assert.equal(f.sheet(),null);assert.deepEqual(f.navigation,[['onboarding','member-3']]);
});

test('OTP backtracking leaves a caret and typing replaces the previous digit',async t=>{
  const f=await setup(t);await f.open('otp','empty');
  const digits=[...f.sheet().querySelectorAll('.otp-digit')];
  function type(digit){
    const input=f.w.document.activeElement;
    input.value+=digit;
    input.dispatchEvent(new f.w.InputEvent('input',{bubbles:true,inputType:'insertText',data:digit}));
  }
  function press(key){f.w.document.activeElement.dispatchEvent(new f.w.KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));}
  digits[0].focus();type('1');type('2');press('Backspace');
  assert.equal(f.w.document.activeElement,digits[1]);
  assert.equal(digits[1].value,'');assert.equal(digits[1].selectionStart,digits[1].selectionEnd);
  type('5');assert.equal(f.w.document.activeElement,digits[2]);
  assert.equal(digits.map(d=>d.value).join(''),'15');
  assert.equal([...f.sheet().querySelectorAll('.auth-otp-glyph')].map(g=>g.textContent).join(''),'15');
  press('ArrowLeft');assert.equal(digits[1].selectionStart,digits[1].selectionEnd);
  press('Delete');assert.equal(digits[1].selectionStart,0);
  press('Backspace');assert.equal(digits[1].value,'');assert.equal(f.w.document.activeElement,digits[1]);
  press('Backspace');assert.equal(digits[0].value,'');assert.equal(f.w.document.activeElement,digits[0]);
  press('ArrowRight');assert.equal(f.w.document.activeElement,digits[1]);
  assert.equal(f.calls.length,0);
});

test('OTP keeps native six-digit paste and error behavior while the original digit spring runs without claiming verification',async t=>{
  const f=await setup(t,{reduced:false});await f.open('otp','empty');
  const digits=[...f.sheet().querySelectorAll('.otp-digit')],glyphs=[...f.sheet().querySelectorAll('.auth-otp-glyph')];
  digits[0].value='1';digits[0].dispatchEvent(new f.w.InputEvent('input',{bubbles:true,inputType:'insertText',data:'1'}));
  assert.equal(glyphs[0].textContent,'1');assert.match(glyphs[0].style.transform,/-14\.00px/);assert.equal(f.w.document.activeElement,digits[1]);
  await f.advance(800);assert.match(glyphs[0].style.transform,/translateY\(-?0\.0\dpx\)/);assert.equal(Number(glyphs[0].style.opacity),1);
  const event=new f.w.Event('paste',{bubbles:true,cancelable:true});Object.defineProperty(event,'clipboardData',{value:{getData:()=> '482916'}});digits[2].dispatchEvent(event);
  assert.equal(digits.map(input=>input.value).join(''),'482916');assert.equal(glyphs.map(glyph=>glyph.textContent).join(''),'482916');
  await f.advance(1000);assert.equal(f.sheet().dataset.authState,'empty');assert.equal(f.sheet().querySelector('[data-auth-otp-confirmed]'),null);assert.deepEqual(f.calls.map(c=>c.action),['verify-otp']);
});

test('OTP locks the last digit and rolls the merge back on rejection, including on a mobile backspace',async t=>{
  let resolve;
  const f=await setup(t,{review:false,reduced:false,performAction:()=>new Promise(done=>{resolve=done;})});
  const sheet=await f.open('otp','empty'),digits=[...sheet.querySelectorAll('.otp-digit')],wrap=sheet.querySelector('.otp-wrap');
  f.type('.otp-digit','012345');await flush();
  assert.ok(digits.every(input=>input.readOnly));assert.equal(sheet.querySelector('[data-action=resend]').disabled,true);
  await f.advance(700);assert.ok(parseFloat(wrap.style.gap)<1);assert.equal(wrap.hasAttribute('data-auth-otp-confirmed'),false);
  resolve({confirmed:false,error:'OTP_INVALID'});await flush();
  assert.ok(digits.every(input=>!input.readOnly&&input.getAttribute('aria-invalid')==='true'));
  assert.ok(wrap.classList.contains('is-error'));assert.equal(wrap.hasAttribute('data-auth-otp-confirmed'),false);
  const last=digits[5];
  function before(inputType,data){return last.dispatchEvent(new f.w.InputEvent('beforeinput',{inputType,data,cancelable:true,bubbles:true}));}
  assert.equal(before('insertText','8'),false);assert.equal(last.value,'5');assert.equal(f.calls.length,1);
  await f.advance(1000);assert.equal(wrap.style.gap,'');assert.equal(wrap.style.width,'');
  assert.equal(before('deleteContentBackward'),false);assert.equal(last.value,'');assert.equal(wrap.classList.contains('is-error'),false);
  assert.equal(before('deleteContentBackward'),false);assert.equal(digits[4].value,'');assert.equal(f.w.document.activeElement,digits[4]);
  assert.equal(sheet.querySelector('.otp-action-status').textContent,'');
});

test('an issued signup code keeps its deadline and cooldown across the move to the OTP screen',async t=>{
  const f=await setup(t,{review:true,performAction:async()=>({confirmed:true,expiresAt:f.w.Date.now()+120000})});
  const signup=await f.open('signup','success');
  signup.querySelector('.signup-mail-resend').click();await flush();await f.advance(9000);
  signup.querySelector('[data-action=open-otp]').click();await flush();
  assert.equal(f.sheet().dataset.authScreen,'otp');
  assert.equal(f.sheet().querySelector('[data-action=resend]').textContent,'인증번호 재전송 · 51초');
  assert.match(f.sheet().querySelector('[data-otp-clock]').textContent,/01분 51초/);
});

test('resend preserves six inputs and accepts only a supplied future issuance deadline',async t=>{
  let resolve;
  const f=await setup(t,{review:false,performAction:()=>new Promise(done=>{resolve=done;})});
  const sheet=await f.open('otp','empty'),button=sheet.querySelector('[data-action=resend]'),verify=sheet.querySelector('[data-action=verify-otp]');
  const fields=[...sheet.querySelectorAll('.otp-digit')];
  for(const [i,input] of fields.entries())input.value=String(i);
  button.click();await flush();assert.equal(button.dataset.resendState,'cooldown');assert.equal(button.textContent,'인증번호 재전송 · 60초');assert.equal(verify.disabled,true);
  resolve({confirmed:true});await flush();assert.equal(button.dataset.resendState,'idle');assert.equal(verify.disabled,false);
  assert.equal(sheet.querySelector('.otp-action-status').textContent,'');
  assert.match(sheet.querySelector('.account-toast[role=status]').textContent,/다시 보내지 못했어요/);
  button.click();await flush();resolve({confirmed:true,expiresAt:f.w.Date.now()+180000});await flush();
  assert.equal(sheet.querySelector('.account-toast'),null);
  assert.equal(button.dataset.resendState,'cooldown');assert.match(sheet.querySelector('.otp-action-status').textContent,/새 인증번호/);
  assert.equal(fields.map(input=>input.value).join(''),'012345');assert.equal(verify.disabled,false);
  assert.match(sheet.querySelector('[role=timer]').textContent,/03분 00초/);
  await f.advance(59000);assert.equal(button.textContent,'인증번호 재전송 · 1초');button.click();assert.equal(f.calls.length,2);
  await f.advance(1000);assert.equal(button.textContent,'인증번호 재전송');assert.equal(button.disabled,false);assert.equal(button.dataset.resendState,'idle');assert.equal(f.sheet(),sheet);assert.equal(f.navigation.length,0);
});
test('an expired issuance keeps expired inputs locked and permits retry',async t=>{
  const f=await setup(t,{performAction:async()=>({confirmed:true,expiresAt:1})});
  const sheet=await f.open('otp','expired'),button=sheet.querySelector('[data-action=resend]');
  button.click();await flush();assert.equal(button.dataset.resendState,'idle');assert.equal(button.disabled,false);
  assert.ok([...sheet.querySelectorAll('.otp-digit')].every(input=>input.disabled));
  assert.equal(sheet.querySelector('[data-action=verify-otp]').disabled,true);
});
test('a server-expired code requires a new receipt, even when the previous clock still had time',async t=>{
  const f=await setup(t,{performAction:async action=>action==='resend'?
    {confirmed:true,expiresAt:f.w.Date.now()+180000,retryAt:f.w.Date.now()+75000}:{confirmed:false,error:'OTP_EXPIRED'}});
  const sheet=await f.open('otp','empty'),fields=[...sheet.querySelectorAll('.otp-digit')];
  f.type('.otp-digit','123456');await flush();
  assert.equal(sheet.querySelector('[data-otp-clock]').textContent,'인증번호가 만료됐어요');
  assert.ok(fields.every(input=>input.disabled));assert.equal(sheet.querySelector('[data-auth-otp-confirmed]'),null);
  sheet.querySelector('[data-action=resend]').click();await flush();
  assert.ok(fields.every(input=>!input.disabled));assert.match(sheet.querySelector('[data-otp-clock]').textContent,/03분 00초/);
  assert.match(sheet.querySelector('[data-action=resend]').textContent,/75초/);assert.equal(f.calls.length,2);
});

test('verify service errors are local to the attempt and keep the entered code',async t=>{
  const f=await setup(t,{review:false,performAction:async()=>({confirmed:false,error:'OTP_INVALID'})});
  const sheet=await f.open('otp','empty'),status=sheet.querySelector('.otp-action-status');assert.equal(status.textContent,'');
  f.type('.otp-digit','123456');await flush();assert.equal(f.calls.length,1);
  assert.match(status.textContent,/맞지 않아요/);assert.equal([...sheet.querySelectorAll('.otp-digit')].map(n=>n.value).join(''),'123456');
  assert.equal(sheet.querySelector('[data-action=verify-otp]').disabled,false);
});
test('QA previews distinguish confirmed resend and signup consent from ordinary policy reading',async t=>{
  const f=await setup(t);await f.open('otp','resent');assert.equal(f.sheet().querySelector('[data-resend-state=cooldown]').disabled,true);
  assert.match(f.sheet().querySelector('.otp-action-status').textContent,/새 인증번호/);
  await f.open('otp','sending');assert.equal(f.sheet().querySelector('[data-resend-state=cooldown]').disabled,true);
  assert.equal(f.sheet().querySelector('.otp-action-status').textContent,'');
  await f.open('terms','required');assert.equal(f.sheet().querySelector('[name=terms-check]'),null);
  f.controller.close({immediate:true});f.controller.select('terms','required',{variant:'signup-consent'});await flush();
  assert.ok(f.sheet().querySelector('[name=terms-check]'));
  await f.open('signup','notices');const choice=f.sheet().querySelector('[data-opt-choice]');
  assert.equal(choice.hidden,false);assert.equal(choice.querySelector('h2').textContent,'정보를 놓치지 마세요!');
  assert.equal(choice.querySelector('[data-action=allow-notices]').textContent,'정보를 받을게요');
  assert.equal(choice.querySelector('p').textContent,'[선택] 마케팅 목적 개인정보 수집·이용과 광고성 웹 푸시 수신에 모두 동의합니다.');
  assert.equal(choice.querySelector('h2').nextElementSibling,choice.querySelector('.notice-image'));
  const benefits=choice.querySelector('.notice-benefits');
  assert.equal(choice.querySelector('p').previousElementSibling,benefits);
  assert.deepEqual([...benefits.children].map(el=>el.textContent),['할인 소식을 빠르게 받아요','한정 이벤트를 미리 챙겨요']);
  assert.equal(benefits.querySelectorAll('li > svg[aria-hidden=true]').length,2);
  assert.equal(f.calls.length,0);
});

test('OTP motion review can restart mid-merge and replay after completion without authenticating',async t=>{
  const f=await setup(t,{reduced:false}),sheet=await f.open('otp','motion');
  const wrap=sheet.querySelector('.otp-wrap'),replay=sheet.querySelector('.otp-replay');
  const sample=()=>[...wrap.querySelectorAll('.auth-otp-glyph')].map(node=>node.textContent).join('');
  assert.equal(sheet.querySelector('input,[data-submit-action],[data-action=resend],[data-action=verify-otp]'),null);
  assert.equal(wrap.dataset.otpPreview,'digits');assert.equal(sample(),'');
  await f.advance(1200);assert.equal(sample(),'123456');assert.equal(wrap.dataset.otpPreview,'digits');
  await f.advance(500);assert.equal(wrap.dataset.otpPreview,'merge');assert.ok(parseFloat(wrap.style.gap)<1);
  replay.click();assert.equal(wrap.dataset.otpPreview,'digits');assert.equal(sample(),'');assert.equal(wrap.style.gap,'');
  await f.advance(700);assert.equal(sample(),'12');assert.equal(wrap.dataset.otpPreview,'digits');
  await f.advance(4000);assert.equal(wrap.dataset.otpPreview,'complete');
  assert.equal(Number(wrap.querySelector('.auth-otp-success').style.opacity),1);
  assert.equal(wrap.hasAttribute('data-auth-otp-confirmed'),false);assert.equal(sheet.dataset.authState,'motion');
  replay.click();assert.equal(sample(),'');assert.equal(Number(wrap.querySelector('.auth-otp-success').style.opacity),0);
  await f.advance(2400);assert.equal(wrap.dataset.otpPreview,'complete');
  replay.click();await f.open('otp','empty');await f.advance(3000);
  assert.equal(sample(),'');assert.equal(sheet.querySelector('.otp-replay'),null);
  assert.equal(sheet.querySelectorAll('input.otp-digit').length,6);assert.deepEqual(f.calls,[]);assert.deepEqual(f.navigation,[]);
});

test('reduced-motion OTP preview still shows the phases without a simulated provider result',async t=>{
  const f=await setup(t);const sheet=await f.open('otp','motion');
  await f.advance(1450);assert.equal(sheet.querySelector('[data-otp-preview]').dataset.otpPreview,'merge');
  await f.advance(300);assert.equal(Number(sheet.querySelector('.auth-otp-success').style.opacity),1);
  assert.equal(f.calls.length,0);assert.equal(f.navigation.length,0);
});

test('verified OTP shows success only after confirmation and then enters the completion sheet',async t=>{
  let resolve;const f=await setup(t,{performAction:()=>new Promise(done=>{resolve=done;})});await f.open('otp','empty');
  const input=f.sheet().querySelector('.otp-digit');input.value='482916';input.dispatchEvent(new f.w.InputEvent('input',{bubbles:true,inputType:'insertFromPaste'}));
  assert.equal(f.sheet().querySelector('[data-action=verify-otp]').hidden,true);await flush();assert.equal(f.sheet().querySelector('[data-auth-otp-confirmed]'),null);
  resolve({confirmed:true});await flush();assert.ok(f.sheet().querySelector('[data-auth-otp-confirmed]'));
  assert.equal(Number(f.sheet().querySelector('.auth-otp-success').style.opacity),1);assert.equal(f.sheet().dataset.authState,'empty');
  await f.advance(160);assert.equal(f.sheet().dataset.authState,'verified');await f.advance(250);assert.equal(f.sheet(),null);assert.deepEqual(f.navigation,[['onboarding','member-2']]);
});

test('ordinary entries cannot open a completion or acquire a simulated authentication deadline',async t=>{
  const f=await setup(t,{review:false});assert.equal(f.controller.select('otp','motion'),false);assert.equal(f.controller.select('otp','verified'),false);assert.equal(f.controller.select('signup','success'),false);assert.equal(f.sheet(),null);
  await f.open('otp','empty');assert.match(f.sheet().querySelector('[data-otp-clock]').textContent,/받은 메일/);
  assert.equal(f.sheet().querySelector('[data-auth-expiry]'),null);assert.deepEqual(f.calls,[]);
});

test('the limited login opens three real recovery choices and an unavailable delivery preserves the email and selection',async t=>{
  const f=await setup(t,{performAction:async()=>({confirmed:false,error:'AUTH_PROVIDER_UNAVAILABLE'})});
  await f.open('login','limited');
  f.sheet().querySelector('[data-action=reset-password]').click();
  assert.equal(f.sheet().dataset.authScreen,'password');
  const sheet=f.sheet(),options=[...sheet.querySelectorAll('[name=recovery-method]')],submit=sheet.querySelector('[data-action=send-reset]');
  assert.deepEqual(options.map(input=>input.value),['send-login-code','send-temporary-password','send-reset']);
  assert.equal(f.calls.length,0);
  submit.click();await flush();assert.equal(f.calls.length,0);
  const email=f.type('[name=email]','buyer@example.com');
  for(const option of options){
    option.click();assert.equal(f.calls.length,options.indexOf(option));
    submit.click();await flush();
    assert.equal(f.calls.at(-1).action,option.value);
    assert.equal(option.checked,true);assert.equal(option.disabled,false);
    assert.equal(email.value,'buyer@example.com');assert.equal(email.readOnly,false);
    assert.equal(sheet.dataset.authState,'request');assert.equal(sheet.querySelector('.auth-complete'),null);
    assert.match(sheet.querySelector('[data-auth-feedback]').textContent,/이메일을 보내지 못했어요/);
  }
});

test('recovery distinguishes explicit unknown account replies from transport failures',async t=>{
  let reply={confirmed:false,reason:'email_unknown'};
  const f=await setup(t,{performAction:async()=>reply});
  const sheet=await f.open('password','request'),submit=sheet.querySelector('[data-action=send-reset]');
  sheet.querySelector('[value=send-login-code]').click();
  const email=f.type('[name=email]','unknown@example.com');
  submit.click();await flush();
  assert.match(email.closest('.field').textContent,/등록된 이메일 정보가 없어요/);
  assert.equal(email.value,'unknown@example.com');
  reply={confirmed:false,error:'SERVICE_UNAVAILABLE'};f.type('[name=email]','member@example.com');
  submit.click();await flush();
  assert.match(sheet.querySelector('[data-auth-feedback]').textContent,/요청을 완료하지 못했어요/);
  assert.equal(sheet.querySelector('.otp-digit'),null);
});

test('login-code delivery requires its own challenge and verification before login can finish',async t=>{
  let issue=false,verified=false;
  const f=await setup(t,{review:false,performAction:async(action,detail)=>{
    if(action==='send-login-code')return issue?{confirmed:true,challengeId:'login-challenge'}:{confirmed:true};
    assert.equal(detail.challengeId,'login-challenge');
    return {confirmed:verified};
  }});
  await f.open('password','request');f.type('[name=email]','buyer@example.com');
  f.sheet().querySelector('[value=send-login-code]').click();
  const send=f.sheet().querySelector('[data-action=send-reset]');
  send.click();await flush();assert.equal(f.sheet().dataset.authScreen,'password');
  issue=true;send.click();await flush();
  assert.equal(f.sheet().dataset.authState,'sent-code');
  f.sheet().querySelector('[data-action=open-login-code]').click();await flush();
  assert.equal(f.sheet().dataset.authScreen,'otp');assert.equal(f.sheet().querySelector('h1').textContent,'이메일 로그인 코드 입력');
  f.type('.otp-digit','123456');
  await flush();assert.equal(f.calls.at(-1).action,'verify-login-code');
  assert.equal(f.sheet().dataset.authState,'empty');assert.equal(f.navigation.length,0);
  verified=true;f.type('.otp-digit','987654');await flush();await f.advance(160);
  assert.equal(f.sheet().dataset.authScreen,'login');assert.equal(f.sheet().dataset.authState,'success');
});

test('issuing a temporary password returns to login and reset retains its own instructions',async t=>{
  const f=await setup(t,{review:false,performAction:async()=>({confirmed:true})});
  await f.open('password','request');f.type('[name=email]','buyer@example.com');
  f.sheet().querySelector('[value=send-temporary-password]').click();
  f.sheet().querySelector('[data-action=send-reset]').click();await flush();
  assert.equal(f.sheet().dataset.authState,'sent-temporary');
  assert.match(f.sheet().querySelector('.empty h2').textContent,/임시 비밀번호/);
  f.sheet().querySelector('[data-action=login]').click();await flush();
  assert.equal(f.sheet().dataset.authScreen,'login');assert.equal(f.sheet().dataset.authState,'empty');
  assert.deepEqual(f.navigation,[]);
  f.sheet().querySelector('[data-action=reset-password]').click();f.type('[name=email]','buyer@example.com');
  f.sheet().querySelector('[data-action=send-reset]').click();await flush();
  assert.equal(f.sheet().dataset.authScreen,'password');assert.equal(f.sheet().dataset.authState,'sent');
});

test('recovery QA links reuse the account dialog and distinguish all three delivery methods without provider calls',async t=>{
  const f=await setup(t),sheet=await f.open('password','lookup');
  const dialog=sheet.querySelector('.order-recovery');
  assert.equal(dialog.open,true);assert.equal(dialog.querySelectorAll('[data-choose]').length,3);
  dialog.querySelector('[data-close]').click();assert.equal(dialog.open,false);
  for(const method of ['passkey','social','document']){
    await f.open('password','lookup-'+method);
    const current=sheet.querySelector('.order-recovery');
    assert.equal(current.open,true);
    assert.equal(current.querySelector('[data-step]:not([hidden])').dataset.step,method);
    current.querySelector('[data-back]').click();
    assert.equal(current.querySelectorAll('[data-choose] .recovery-art').length,3);
    assert.equal(current.querySelectorAll('[data-choose=social] img').length,3);
    current.querySelector('[data-close]').click();
  }
  for(const [state,action,body] of [['sent','show-password','링크'],['sent-temporary','login','임시 비밀번호'],['sent-code','open-login-code','6자리 로그인 코드']]){
    await f.open('password',state);
    assert.equal(sheet.dataset.authState,state);
    assert.equal(sheet.querySelector('.sheet-title').getAttribute('aria-hidden'),'true');
    assert.equal(sheet.querySelector('.empty button').dataset.action,action);
    assert.ok(sheet.querySelector('.empty p').textContent.includes(body));
  }
  sheet.querySelector('[data-action=open-login-code]').click();await flush();
  sheet.querySelector('[data-action=resend]').click();await flush();assert.match(sheet.textContent,/먼저 로그인 코드를 받아/);
  assert.equal(f.calls.length,0);
  const live=await setup(t,{review:false});
  for(const state of ['lookup','lookup-passkey','lookup-passkey-success','lookup-passkey-failed','lookup-social','lookup-document','sent-code','sent-temporary'])assert.equal(live.controller.select('password',state),false);
});

test('reported login failures keep typed values and use only the provider count and retry deadline',async t=>{
  const f=await setup(t,{review:false,performAction:async()=>({
    confirmed:false,reason:'password_incorrect',failedAttempts:2,remainingAttempts:0,retryAt:f.w.Date.now()+3000
  })});
  await f.open();const email=f.type('[name=email]','buyer@example.com'),pass=f.type('[name=password]','My-password-1!');
  const submit=f.sheet().querySelector('[data-action=submit-login]');
  const remember=f.sheet().querySelector('.check-row input'),eye=f.sheet().querySelector('[data-action=password-visibility]');
  remember.checked=true;eye.click();assert.equal(pass.type,'text');
  submit.click();await flush();await f.advance(0);
  assert.equal(email.value,'buyer@example.com');assert.equal(pass.value,'My-password-1!');
  assert.ok(email.disabled&&pass.disabled&&remember.disabled&&eye.disabled);assert.equal(remember.checked,true);assert.equal(pass.type,'password');
  assert.equal(submit.dataset.asyncPhase,undefined);
  assert.equal(pass.getAttribute('aria-invalid'),'true');
  assert.match(f.sheet().querySelector('[data-auth-feedback]').textContent,/2회 연속/);
  assert.equal(submit.textContent,'00분 03초 후 로그인 가능해요');assert.equal(submit.disabled,true);
  await f.advance(3000);assert.equal(submit.disabled,false);assert.equal(submit.textContent,'로그인');
  assert.ok(!email.disabled&&!pass.disabled&&!remember.disabled&&!eye.disabled);assert.equal(remember.checked,true);
  assert.equal(email.value,'buyer@example.com');assert.equal(pass.value,'My-password-1!');
  submit.click();await flush();await f.advance(0);assert.equal(f.calls.length,2);assert.equal(pass.disabled,true);
});

test('recovery links stay inspectable without a device prompt and show only the masked address after a social choice',async t=>{
  const f=await setup(t),sheet=await f.open('password','lookup');
  f.w.ORDER_RECOVERY_IDENTITY=()=>assert.fail('review does not call the recovery provider');
  const query=selector=>sheet.querySelector('.order-recovery '+selector);
  const current=()=>query('[data-step]:not([hidden])').dataset.step;
  const click=selector=>query(selector).click();
  assert.deepEqual([...sheet.querySelectorAll('[data-choose]')].map(b=>b.textContent),['패스키','소셜 로그인','사업자등록증']);
  click('[data-choose=passkey]');assert.equal(current(),'passkey');assert.equal(query('[data-step=passkey] input'),null);
  assert.ok(query('[data-close] svg'));
  assert.equal(query('[data-step=passkey] .quiet'),null);
  assert.doesNotMatch(query('[data-step=passkey]').textContent,/연습용|확인 취소/);
  assert.equal(query('[data-step=failed] p'),null);
  // The synthetic clicks used to present QA destinations cannot request a credential.
  click('[data-check]');await flush();assert.equal(current(),'passkey');
  click('[data-back]');
  for(const [provider,label] of [['kakao','카카오'],['naver','네이버'],['google','구글']]){
    click('[data-choose=social]');assert.equal(current(),'social');
    assert.equal(query('[data-provider='+provider+']').getAttribute('aria-label'),label+'로 확인');
    assert.equal(query('[data-step=social]').lastElementChild.textContent,'가입할 때 연결한 소셜 계정을 선택해 주세요.');
    click('[data-provider='+provider+']');assert.equal(current(),'found');
    assert.equal(query('.lookup-address').textContent,'or***@example.com');
    assert.doesNotMatch(query('[data-step=found]').textContent,/연습용|카카오|네이버|구글/);click('[data-back]');
  }
  for(const [state,expected] of [['lookup-passkey-success','found'],['lookup-passkey-failed','failed']]){
    await f.open('password',state);assert.equal(current(),expected);
    assert.doesNotMatch(query('[data-step]:not([hidden])').textContent,/연습용|다시 시도하거나/);
    if(expected==='failed'){click('[data-step=failed] button');assert.equal(current(),'passkey');}
    click('[data-back]');assert.equal(current(),'methods');
  }
  assert.deepEqual(f.calls,[]);assert.deepEqual(f.navigation,[]);
});

test('a recovery choice opens the PIN page and never mounts an enrollment editor in the sheet',async t=>{
  for(const mobile of [false,true]){
    const f=await setup(t),calls=[];
    f.api.openPinLookup=()=>calls.push('pin');
    if(mobile)f.w.ORDER_RECOVERY_DEVICE=()=>({mobile:true,label:'Face ID',by:'Face ID로',icon:'<svg></svg>'});
    f.w.ORDER_QA_DEVICE=()=>({
      getStatus:async()=>({registered:false}),
      registerPasskey(){assert.fail('recovery cannot enroll a device');}
    });
    const sheet=await f.open('password','lookup'),dialog=sheet.querySelector('.order-recovery');
    const primary=dialog.querySelector('[data-choose=passkey]');
    primary.click();await flush();
    if(mobile){
      assert.match(dialog.querySelector('[data-step=passkey] .lookup-note').textContent,/다른 방법/);
      assert.equal(dialog.querySelector('[data-check]').hidden,true);
      dialog.querySelector('[data-back]').click();
      dialog.querySelector('[data-choose-pin]').click();
    }
    assert.deepEqual(calls,['pin']);
    assert.equal(sheet.querySelector('.quick-pin,.pin-input,[data-qa-register]'),null);
  }
});

test('lookup uses the business document editor locally and releases previews on back and close',async t=>{
  const f=await setup(t);let disposed=0;
  f.w.ORDER_EVIDENCE_EDITOR=({container,kind,recovery})=>{
    assert.equal(kind,'business');assert.equal(recovery,true);
    container.innerHTML='<label class="research-file-drop"><input type="file"></label><label class="check-row"><input type="checkbox"></label><button data-evidence-submit></button><div class="research-evidence-pages"></div>';
    return ()=>{disposed++;};
  };
  const sheet=await f.open('password','lookup-document');
  const dialog=sheet.querySelector('.order-recovery');
  assert.ok(dialog.querySelector('.research-file-drop'));
  assert.equal(dialog.querySelector('[data-consent],input[type=checkbox],[data-evidence-submit]'),null);
  const request=dialog.querySelector('[data-step=document] .lookup-action');
  assert.equal(request.textContent,'등록증 확인 완료');assert.ok(request.disabled);
  const pages=dialog.querySelector('.research-evidence-pages');pages.append(f.w.document.createElement('canvas'));
  pages.dispatchEvent(new f.w.CustomEvent('research-evidence-loaded',{bubbles:true}));assert.ok(!request.disabled);
  request.click();assert.equal(disposed,1);assert.equal(dialog.querySelector('canvas'),null);
  assert.match(dialog.querySelector('[data-step=received]').textContent,/등록증은 전송되지 않았어요/);
  dialog.querySelector('[data-back]').click();dialog.querySelector('[data-choose=document]').click();
  dialog.querySelector('[data-back]').click();assert.equal(disposed,2);
  dialog.querySelector('[data-choose=document]').click();dialog.querySelector('[data-close]').click();assert.equal(disposed,3);
  assert.deepEqual(f.calls,[]);
});

test('account lookup keeps the masked passkey result, provider boundary and document consent in the password dialog',async t=>{
  const f=await setup(t,{review:false});
  f.api.adapter.fixture=false;
  await f.open('password','request');const sheet=f.sheet(),w=sheet.ownerDocument.defaultView;
  let maskedEmail='customer@example.com',social=0;
  w.ORDER_RECOVERY_IDENTITY=()=>({getStatus:async()=>({passkey:true,social:true}),recoverPasskey:async()=>({maskedEmail}),recoverWithSocial:async()=>{social++;}});
  sheet.querySelector('.lookup-link').click();
  const dialog=sheet.querySelector('.order-recovery'),notice=dialog.querySelector('[data-lookup-state]');
  assert.equal(dialog.open,true);
  dialog.querySelector('[data-choose=passkey]').click();dialog.querySelector('[data-check]').click();await flush();
  assert.doesNotMatch(notice.textContent,/customer@example/);
  maskedEmail='c***@example.com';dialog.querySelector('[data-check]').click();await flush();
  assert.ok(notice.textContent.includes(maskedEmail));
  dialog.querySelector('[data-back]').click();dialog.querySelector('[data-choose=social]').click();dialog.querySelector('[data-social]').click();await flush();
  assert.equal(social,1);
  dialog.querySelector('[data-back]').click();dialog.querySelector('[data-choose=document]').click();
  assert.equal(dialog.querySelector('[data-submit]').disabled,true);assert.equal(dialog.querySelector('[data-consent]').checked,false);
  dialog.querySelector('[data-close]').click();assert.equal(dialog.open,false);assert.equal(w.document.activeElement,sheet.querySelector('.lookup-link'));
});

test('the login code review entry cannot verify a signup OTP or manufacture an issued challenge',async t=>{
  const f=await setup(t,{performAction:async()=>assert.fail('a missing challenge cannot call authentication')});
  f.controller.select('otp','empty',{variant:'login-code'});await flush();const sheet=f.sheet();
  assert.equal(sheet.querySelector('h1').textContent,'이메일 로그인 코드 입력');
  sheet.querySelector('[data-action=resend]').click();await flush();assert.match(sheet.textContent,/먼저 로그인 코드를 받아/);
  assert.equal(sheet.querySelector('.account-toast'),null);
  assert.equal(sheet.querySelector('.otp-action-status').textContent,'');
});

test('signup checks unmet password requirements on leaving the single field and respects reduced motion',async t=>{
  for(const reduced of [false,true]){
    const f=await setup(t,{reduced});await f.open('signup','empty');
    f.type('[name=password]','OnlyLetters');
    const label=f.sheet().querySelector('.meter-label');
    assert.equal(label.querySelectorAll('[data-requirement=pending]').length,2);
    const shakes=()=>f.animations.filter(anim=>anim.target.hasAttribute('data-requirement'));
    assert.equal(shakes().length,0);
    f.sheet().querySelector('[name=required-consent]').focus();
    assert.deepEqual([...label.querySelectorAll('[data-requirement=missing]')].map(el=>el.textContent),['숫자','특수문자']);
    assert.deepEqual(shakes().map(anim=>anim.target.textContent),reduced?[]:['숫자','특수문자']);
    f.type('[name=password]','OnlyLetters9');
    assert.equal(label.querySelector('[data-requirement=missing]'),null);
    assert.equal(label.querySelector('[data-requirement=pending]').textContent,'특수문자');
  }
});

test('provider outages use the shared popup in both entry modes without reporting cancellation or success',async t=>{
  const f=await setup(t),failures=[];
  f.api.reportProviderIssue=(...details)=>failures.push(details);
  f.api.beginProviderLogin=async()=>{throw Error('Unavailable');};
  f.api.beginProviderSignup=async provider=>provider==='google'?{cancelled:true}:provider==='kakao'?{started:true}:undefined;
  for(const screen of ['signup','login']){
    const sheet=await f.open(screen,'empty');
    const opener=sheet.querySelector('[data-action=social-naver]');
    opener.focus();opener.click();await flush();
    const dialog=sheet.querySelector('[data-provider-issue]');
    assert.equal(dialog.hidden,false);assert.match(dialog.textContent,/점검 중/);
    assert.equal(sheet.querySelector('[data-auth-feedback]'),null);
    dialog.querySelector('button').click();await flush();
    assert.ok(dialog.hidden);assert.equal(f.w.document.activeElement,opener);
    if(screen==='signup'){
      for(const provider of ['google','kakao']){
        sheet.querySelector('[data-action=social-'+provider+']').click();await flush();
        assert.ok(dialog.hidden);
      }
    }
  }
  assert.deepEqual(failures,[['naver','signup'],['naver','login']]);
});

test('signup restores the editable field on a tap or Tab without dropping a new submission warning',async t=>{
  const f=await setup(t),sheet=await f.open('signup','empty');
  const email=f.type('[name=email]','order.example');
  const password=f.type('[name=password]','Short!1');
  const shown=input=>input.closest('.field').classList.contains('shows-message');
  assert.ok(shown(email));
  email.focus();email.click();
  assert.ok(!shown(email));
  assert.equal(email.value,'order.example');
  await flush();await f.advance(500);assert.ok(!shown(email));
  password.focus();assert.ok(shown(email),'leaving without correcting shows the message again');
  password.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'Tab',shiftKey:true,bubbles:true}));
  email.focus();await flush();assert.ok(!shown(email));
  f.type('[name=email]','order@example.com');
  password.focus();email.focus();await flush();
  email.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'Tab',bubbles:true}));
  password.focus();await flush();assert.ok(!shown(password));
  assert.equal(password.value,'Short!1');
  sheet.querySelector('[data-action=submit-signup]').click();await flush();
  assert.equal(f.w.document.activeElement,password);
  assert.ok(shown(password),'automatic focus after validation keeps the warning');
  password.setSelectionRange(3,3);password.click();await flush();
  assert.ok(!shown(password));
  assert.deepEqual([password.value,password.selectionStart,password.selectionEnd],['Short!1',3,3]);
  assert.equal(password.type,'password');
  assert.equal(f.calls.length,0);
});

test('signup validates populated fields on blur without submitting or stealing the next focus',async t=>{
  const f=await setup(t);await f.open('signup','empty');
  const email=f.type('[name=email]','order.example');
  const password=f.type('[name=password]','TestPass!1');
  assert.equal(email.getAttribute('aria-invalid'),'true');
  assert.equal(email.closest('.field').querySelector('.inline-field-state').textContent,'이메일 양식을 확인해 주세요');
  assert.equal(f.w.document.activeElement,password);
  f.type('[name=password]','TestPhrase!');
  f.type('[name=email]','order@example.com');
  const missing=()=>[...f.sheet().querySelectorAll('[data-requirement=missing]')].map(el=>el.textContent);
  assert.deepEqual(missing(),['숫자']);
  assert.equal(f.w.document.activeElement,email);
  f.type('[name=password]','TestPhrase!3');
  assert.equal(email.getAttribute('aria-invalid'),'false');
  email.focus();
  assert.deepEqual(missing(),[]);
  assert.equal(f.w.document.activeElement,email);
  assert.equal(f.calls.length,0);
});

test('signup keeps format feedback briefly and marks unmet requirements after leaving the password field',async t=>{
  const f=await setup(t);await f.open('signup','email-error');
  const email=f.sheet().querySelector('[name=email]').closest('.field');
  await f.advance(2100);assert.ok(email.classList.contains('shows-message'));
  await f.advance(500);assert.ok(!email.classList.contains('shows-message'));
  await f.open('signup','empty');
  const label=f.sheet().querySelector('.meter-label');
  assert.equal(label.textContent,'비밀번호를 입력해 주세요');
  f.sheet().querySelector('[name=password]').focus();
  assert.equal(label.querySelectorAll('[data-requirement=pending]').length,4);
  f.type('[name=password]','VeryLongPass1');
  assert.equal(label.querySelector('[data-requirement=pending]').textContent,'특수문자');
  f.sheet().querySelector('[name=required-consent]').focus();
  assert.equal(label.querySelector('[data-requirement=missing]').textContent,'특수문자');
  const requirements=[...label.querySelectorAll('[data-requirement]')];
  const hint='영문, 숫자, 특수문자를 포함해 10자 이상 입력해 주세요.';
  for(const [value,level] of [['Pass',1],['Pass1234!',2],['Pass12345!',3],['VeryLongPass1!',3],['VeryLongPass11!',4],['VeryLongPass111',2]]){
    f.type('[name=password]',value);
    assert.equal(label.closest('.password-meter').dataset.level,String(level));
    assert.equal(label.textContent,hint);
    assert.equal(label.querySelector('strong'),null);
    assert.ok(requirements.every(part=>part.parentElement===label));
    assert.equal(requirements.at(-1).textContent,'10자 이상');
    assert.equal(requirements.at(-1).dataset.requirement,value.length>=10?'met':'pending');
    assert.equal(label.hidden,false);
  }
});

test('the tenth character only colors the remaining hint, and both creation forms score variation and predictable patterns',async t=>{
  const f=await setup(t);
  for(const [screen,state,name] of [['signup','empty','password'],['password','weak','new-password']]){
    await f.open(screen,state);
    const selector='[name='+name+']',meter=f.sheet().querySelector('.password-meter');
    const track=meter.querySelector('[role=meter]');
    f.type(selector,'vJ7$kZ2!p');
    assert.equal(meter.dataset.level,'2');
    const label=meter.querySelector('.meter-label');
    const hint=label.textContent,parts=[...label.querySelectorAll('[data-requirement]')];
    f.type(selector,'vJ7$kZ2!pR');
    if(screen==='signup'){
      assert.equal(label.textContent,hint);
      assert.equal(parts.length,4);
      assert.ok(parts.every(el=>el.parentElement===label&&el.dataset.requirement==='met'));
    }
    assert.equal(track.getAttribute('aria-valuetext'),'강력한 비밀번호예요');
    for(const [value,level] of [['vJ7$kZ2!pR',4],['Test-12345',3],['Qwerty7!mZ',3],['Password-99!',3],
      ['Ab1!Cd2?Ab1!Cd2?',3],['Z1!aaaaaaaaaaaaaaaa',3],['wK4!n8$XmB',4],['wK4!n8$Xm',2],['',0]]){
      f.type(selector,value);
      assert.equal(meter.dataset.level,String(level));
      assert.equal(track.getAttribute('aria-valuenow'),String(level));
      assert.equal(meter.querySelectorAll('i.filled').length,level);
    }
  }
  assert.equal(f.calls.length,0);
});

test('signup keeps live inputs through missing consent and masks their exact length only while submitting',async t=>{
  let resolve;const f=await setup(t,{review:false,performAction:()=>new Promise(done=>{resolve=done;})});
  await f.open('signup','empty');
  const sheet=f.sheet(),email=f.type('[name=email]','saved@example.com'),password=f.type('[name=password]','Valid-phrase-9!');
  const submit=sheet.querySelector('[data-action=submit-signup]'),required=sheet.querySelector('[name=required-consent]'),marketing=sheet.querySelector('[name=marketing-consent]');
  marketing.click();submit.click();await flush();
  assert.equal(f.calls.length,0);assert.equal(email.value,'saved@example.com');
  assert.equal(password.value,'Valid-phrase-9!');assert.equal(sheet.querySelector('[name=password-confirm]'),null);assert.equal(marketing.checked,true);
  required.click();submit.click();await flush();
  const ack=sheet.querySelector('[name=privacy-ack]');
  assert.equal(f.calls.length,0);assert.equal(ack.checked,false);
  assert.equal(ack.getAttribute('aria-invalid'),'true');assert.equal(f.w.document.activeElement,ack);
  assert.equal(required.getAttribute('aria-invalid'),'false');
  ack.click();
  assert.notEqual(ack.getAttribute('aria-invalid'),'true');
  submit.click();await flush();
  assert.ok(ack.disabled&&ack.checked);
  assert.equal(f.calls.length,1);assert.ok(required.disabled&&marketing.disabled&&required.checked&&marketing.checked);
  const masks=[...sheet.querySelectorAll('.auth-pending-placeholder')].map(item=>item.textContent);
  assert.deepEqual(masks,[email.value,'•'.repeat(password.value.length)]);
  assert.equal(f.calls[0].password,password.value);
  assert.ok(!sheet.outerHTML.includes(password.value));
  resolve({confirmed:false});await flush();assert.equal(password.value,'Valid-phrase-9!');
});

test('confirming another policy slides to the missing policy and shakes only its checkbox',async t=>{
  const f=await setup(t,{reduced:false});await f.open('signup','empty');
  f.sheet().querySelector('[data-action=open-terms]').click();await flush();
  f.sheet().querySelector('[data-term=optional]').click();await flush();
  f.animations.length=0;
  f.sheet().querySelector('[data-action=terms-done]').click();await flush();
  const check=f.sheet().querySelector('[name=terms-check]');
  assert.equal(f.sheet().dataset.authState,'required');
  assert.equal(check.getAttribute('aria-invalid'),'true');assert.equal(f.w.document.activeElement,check);
  assert.equal(f.sheet().querySelector('.terms-invalid'),null);
  assert.equal(f.sheet().querySelector('[data-action=terms-done]').disabled,true);
  const rail=f.animations.find(anim=>anim.target.classList.contains('policy-thumb'));
  assert.equal(rail.frames[0].transform,'translateX(200%)');assert.equal(rail.frames[1].transform,'translateX(0%)');
  const visibleCheck=check.closest('label').querySelector('.order-choice-mark')||check;
  assert.ok(f.animations.some(anim=>anim.target===visibleCheck));
  assert.ok(!f.animations.some(anim=>anim.target.matches('[data-term],.check-row')));
});

test('terms reader separates article numbers, linked headings, body and edition without changing section IDs',async t=>{
  const {reviewPolicy}=await import('../src/server/research-app/service-policies.mjs');
  const f=await setup(t);
  f.api.loadPolicy=async id=>reviewPolicy(id);
  await f.open('terms','privacy');
  const q=selector=>f.sheet().querySelector(selector);
  assert.equal(q('.privacy-notice'),null);
  assert.deepEqual([...f.sheet().querySelectorAll('[data-term]')].map(b=>b.textContent),['이용약관','개인정보처리방침','마케팅 수신 동의']);
  assert.match(q('.policy-edition time').textContent,/^\d{4}년 \d+월 \d+일 00시 00분$/);
  const title=q('[data-policy-section="privacy.4.1"] h3'),toggle=q('.policy-toggle'),index=q('.policy-index');
  assert.equal(title.querySelector('.policy-clause').textContent.trim(),'제1조');
  assert.equal(index.querySelector('button').textContent,'제1조 적용 범위 및 처리 원칙');
  assert.equal(toggle.textContent,'목차');assert.equal(toggle.getAttribute('aria-controls'),index.id);
  assert.ok(toggle.querySelector('.policy-caret[aria-hidden=true]'));
  assert.equal(index.inert,true);toggle.click();assert.equal(index.inert,false);
  index.querySelector('button').click();assert.equal(f.w.document.activeElement,title);
  assert.equal(toggle.getAttribute('aria-expanded'),'false');
  toggle.click();index.dispatchEvent(new f.w.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
  assert.equal(f.w.document.activeElement,toggle);assert.equal(index.inert,true);
  q('[data-term=optional]').click();await flush();
  assert.equal(q('[data-policy-section="optional.5.3"] h4').textContent,'수집 및 이용 목적');
  assert.equal(q('[data-policy-section="optional.5.3"] h4').textContent,'수집 및 이용 목적');
  assert.equal(q('[data-policy-content] .policy-key'),null);
  assert.equal(q('[data-policy-content] p strong'),null);
  assert.doesNotMatch(q('[data-policy-content]').textContent,/\[|시행 전 검토본/);
});

test('marketing terms keep both checkboxes unavailable until the same policy loads, including a retry',async t=>{
  const f=await setup(t);
  await f.open('signup','empty');
  let finish;
  const load=f.api.loadPolicy;
  f.api.loadPolicy=()=>new Promise(resolve=>{finish=resolve;});
  f.sheet().querySelector('[data-action=read-ad-use]').click();await flush();
  const disabled=()=>Array.from(f.sheet().querySelectorAll('.terms-page>.check-row input'),input=>input.disabled);
  assert.deepEqual(disabled(),[true,true]);
  finish(null);await flush();
  assert.deepEqual(disabled(),[true,true]);
  f.sheet().querySelector('[data-policy-retry]').click();await flush();
  assert.deepEqual(disabled(),[true,true]);
  finish(await load('optional'));await flush();
  assert.deepEqual(disabled(),[false,false]);
});

test('reading privacy before accepting terms cannot add a check or mark it acknowledged',async t=>{
  const {reviewPolicy}=await import('../src/server/research-app/service-policies.mjs');
  const f=await setup(t);f.api.loadPolicy=async id=>reviewPolicy(id);
  await f.open('signup','empty');
  const tap=async selector=>{f.sheet().querySelector(selector).click();await flush();};
  const choices=()=>[...f.sheet().querySelectorAll('.consent-block input')].map(el=>[el.name,el.checked]);
  const saved=choices();
  assert.deepEqual(saved,[['required-consent',false],['ad-use',false],['marketing-consent',false]]);
  assert.equal(f.sheet().querySelector('.consent-block details'),null);
  await tap('[data-action=open-terms]');await tap('[data-term=privacy]');
  const article=f.sheet().querySelector('[data-policy-section="privacy.4.2"]');
  for(const item of ['회원가입 및 계정 관리','제15조제1항제4호','비밀번호 검증값','회원 탈퇴 시까지'])
    assert.ok(article.textContent.includes(item),item);
  assert.equal(f.sheet().querySelector('[name=terms-check]'),null);
  await tap('[data-action=back]');
  assert.deepEqual(choices(),saved);
});

test('signup reveals one separate acknowledgment and opens the registration article without checking it',async t=>{
  const {reviewPolicy}=await import('../src/server/research-app/service-policies.mjs');
  const f=await setup(t);f.api.loadPolicy=async id=>reviewPolicy(id);
  await f.open('signup','empty');
  const q=selector=>f.sheet().querySelector(selector);
  const tap=async selector=>{q(selector).click();await flush();};
  const ack='[name=privacy-ack]',details='[data-action=read-privacy]';
  assert.equal(q(ack),null);
  await tap('[name=required-consent]');
  assert.deepEqual([...q('.consent-block').querySelectorAll('input')].map(x=>[x.name,x.checked]),
    [['required-consent',true],['privacy-ack',false],['ad-use',false],['marketing-consent',false]]);
  assert.equal(q(details).closest('label'),null);
  assert.equal(q(ack).closest('label').nextElementSibling,q(details));
  await tap(details);
  await f.advance(100);
  assert.equal(f.sheet().dataset.authState,'privacy');
  assert.equal(f.w.document.activeElement,q('[data-policy-section="privacy.4.2"] h3'));
  assert.equal(q('[name=terms-check]').checked,false);
  await tap('[data-action=back]');
  assert.equal(q(ack).checked,false);assert.equal(f.w.document.activeElement,q(details));
  await tap(ack);await tap(details);
  assert.equal(q('[name=terms-check]').checked,true);
  await tap('[data-term=required]');await tap('[name=terms-check]');
  await tap('[data-action=back]');
  assert.equal(q(ack),null);assert.equal(q(details),null);
  await tap('[name=required-consent]');assert.equal(q(ack).checked,false);
  await tap(ack);await tap('[name=required-consent]');assert.equal(q(ack),null);
  await tap('[name=required-consent]');assert.equal(q(ack).checked,false);
  assert.equal(f.calls.length,0);
});

test('required terms button locks again on deselection and reopening privacy grants no consent',async t=>{
  const f=await setup(t);await f.open('signup','empty');
  const tap=async sel=>{f.sheet().querySelector(sel).click();await flush();};
  await tap('[data-action=open-terms]');await tap('[name=terms-check]');
  await tap('[data-term=required]');
  const done=f.sheet().querySelector('[data-action=terms-done]');
  assert.equal(done.disabled,false);
  await tap('[name=terms-check]');assert.equal(done.disabled,true);
  await tap('[data-term=privacy]');
  assert.equal(f.sheet().querySelector('[data-action=terms-done]').textContent,'이용약관 보기');
  await tap('[data-action=terms-done]');
  assert.equal(f.sheet().dataset.authState,'required');
  assert.equal(f.sheet().querySelector('[name=terms-check]').checked,false);
  assert.equal(f.sheet().querySelector('[data-action=terms-done]').disabled,true);
});

test('review policies preserve the production document shape without publishing drafts',async()=>{
  const {reviewPolicy}=await import('../src/server/research-app/service-policies.mjs');
  const {readPublishedPolicy}=await import('../src/server/product-experience-operations.mjs');
  for(const [key,count]of Object.entries({required:45,privacy:12,optional:16})){
    const doc=reviewPolicy(key);
    assert.equal(doc.fixture.commercial,false);assert.equal(doc.status,'fixture');
    assert.equal(doc.sections.length,count);
    assert.doesNotMatch(JSON.stringify(doc),/[\u00b7\u318d\u30fb\u2022\u2027\u2219\u22c5\uff65]/u);
    for(const section of doc.sections)assert.doesNotMatch(section.title,/\?|주세요/);
    const db={prepare:()=>({bind:()=>({first:async()=>({data_json:JSON.stringify(doc)})})})};
    const expected=await readPublishedPolicy(db,key);
    assert.deepEqual(expected.sections,doc.sections);
    assert.equal(expected.version,doc.version);
    assert.match(JSON.stringify(doc),/ㅇㅇㅇ/);
    doc.sections[0].title='mutated';
    assert.notEqual(reviewPolicy(key).sections[0].title,'mutated');
  }
  assert.throws(()=>reviewPolicy('constructor'),/POLICY_NOT_FOUND/);
});
test('browsing past the privacy notice never checks it and advertising choices remain independent',async t=>{
  const f=await setup(t);
  await f.open('signup','empty');
  const field=k=>f.sheet().querySelector('[name='+k+']'),tap=async a=>{f.sheet().querySelector('[data-action='+a+']').click();await flush();};
  assert.ok(!field('ad-use').checked&&!field('marketing-consent').checked);
  await tap('open-terms');field('terms-check').click();await flush();
  assert.equal(f.sheet().dataset.authState,'privacy');
  assert.equal(field('terms-check').checked,false);
  const done=()=>f.sheet().querySelector('[data-action=terms-done]');
  assert.equal(done().disabled,true);
  f.sheet().querySelector('[data-term=optional]').click();await flush();
  assert.equal(f.sheet().dataset.authState,'optional');
  assert.ok(!field('ad-use').checked&&!field('terms-check').checked);
  field('ad-use').click();
  await tap('terms-done');
  assert.equal(f.sheet().dataset.authState,'privacy');
  assert.equal(field('terms-check').checked,false);assert.equal(done().disabled,true);
  assert.equal(field('terms-check').getAttribute('aria-invalid'),'true');
  field('terms-check').click();await flush();
  assert.equal(f.sheet().dataset.authState,'optional');
  assert.ok(field('ad-use').checked&&!field('terms-check').checked);
  await tap('terms-done');await tap('skip-notices');
  assert.ok(field('ad-use').checked&&!field('marketing-consent').checked);
  assert.ok(field('required-consent').checked&&field('privacy-ack').checked);
  assert.deepEqual(f.calls,[]);
});
