import {browserFunction} from '../browser-source.mjs';
import {createStrengthMeter} from '../order-engine/browser/account-access.mjs';

/** Keep review examples and transient inputs local to one mounted form. */
function signupPresentation(win,accountViews){
  const ui=win.QAUI;

  function prepareProviders(root,signal){
    const group=root.querySelector('.integrated-providers');
    if(!group)return;
    const doc=root.ownerDocument,popup=doc.createElement('section');
    popup.className='consent-choice';popup.dataset.providerIssue='';popup.hidden=true;
    popup.innerHTML='<h2>간편 로그인 점검 중이에요</h2><p></p><button class="btn primary" type="button">확인</button>';
    popup.setAttribute('aria-label',popup.querySelector('h2').textContent);
    popup.querySelector('button').addEventListener('click',()=>{popup.hidden=true;},{signal});
    group.after(popup);
  }
  function providerIssue(root,api,provider,name,purpose){
    api.reportProviderIssue?.(provider,purpose);
    const popup=root.querySelector('[data-provider-issue]');
    if(!popup)return;
    popup.querySelector('p').textContent=name+' 연결을 잠시 사용할 수 없어요. 이메일로 '+(purpose==='signup'?'가입하거나':'로그인하거나')+' 잠시 후 다시 시도해 주세요.';
    popup.hidden=false;
  }

  function acknowledged(root){
    const check=root.querySelector('[name=privacy-ack]');
    if(check?.checked)return true;
    if(check){
      check.setAttribute('aria-invalid','true');
      check.focus({preventScroll:true});
      check.closest('label').scrollIntoView({block:'nearest'});
    }
    return false;
  }
  function mount(root,state,api,signal,restore){
    const password=root.querySelector('[name=password]');
    if(!password)return;
    const email=root.querySelector('[name=email]');
    const choice=root.querySelector('[data-opt-choice]'),label=root.querySelector('.meter-label');
    const doc=root.ownerDocument;
    root.querySelector('[name=ad-use]').checked=Boolean(restore?.adUse);
    for(const arrow of root.querySelectorAll('.consent-details')){
      arrow.disabled=state==='loading';
      if(restore?.returnAction===arrow.dataset.action)arrow.focus({preventScroll:true});
    }
    accountViews.bindNotice(root,restore);
    // A direct QA link has no previous entry. Show a mask only, never a usable
    // sample credential. A real submission keeps the exact in-memory draft.
    const sample=api.reviewScenario&&!restore&&['loading','terms','filled','notices'].includes(state);
    if(sample){
      email.value='my@order.ooo';
      ui.syncField(email);
      const hint=password.closest('.field').querySelector('.float-hint'),original=password.placeholder;
      hint.textContent=password.placeholder='•'.repeat(14);
      const clear=()=>{
        password.placeholder=hint.textContent=original;
        password.removeEventListener('focus',clear);
        password.removeEventListener('input',clear);
      };
      password.addEventListener('focus',clear,{signal});
      password.addEventListener('input',clear,{signal});
      if(['loading','notices'].includes(state))root.querySelector('[name=required-consent]').checked=true;
      if(state==='loading'){
        root.querySelector('[name=marketing-consent]').checked=true;
        // In the pending preview all form controls are disabled. Keep the
        // sheet itself reachable so a keyboard can scroll a short viewport.
        const sheet=root.querySelector('.auth-sheet');
        if(sheet)sheet.tabIndex=0;
      }
    }
    accountViews.bindPrivacy(root,signal,{
      checked:restore?.privacyAck||(sample&&['loading','notices'].includes(state)),
      returnAction:restore?.returnAction
    });
    const meter=root.querySelector('.password-meter');
    function showSample(active){
      const level=active?'3':'0',track=meter.querySelector('.liquid-segments');
      meter.dataset.level=level;
      track.setAttribute('aria-valuenow',level);
      track.setAttribute('aria-valuetext',active?'사용할 수 있는 조합이에요':'비밀번호를 입력해 주세요');
      track.querySelectorAll('i').forEach((bar,index)=>bar.classList.toggle('filled',active&&index<3));
    }
    accountViews.bindPasswordRules(root,signal,{reduced:api.reduced});
    if(sample&&meter){
      showSample(true);
      label.hidden=state==='loading';
      if(!label.hidden)accountViews.ruleSpans(label).forEach(part=>part.dataset.requirement='met');
      const clear=()=>{if(!password.value)showSample(false);};
      password.addEventListener('focus',clear,{signal,once:true});
      root.querySelector('[data-action=submit-signup]').addEventListener('click',clear,{signal,once:true});
    }

    // Signup uses a longer timeout for the shared email format warning.
    function holdMessage(input,expected,delay){
      const field=input.closest('.field'),feedback=field.querySelector('[data-field-message]');
      let held=false,timer;
      function release(){
        held=false;win.clearTimeout(timer);
        field.classList.remove('shows-message');
      }
      function update(){
        win.clearTimeout(timer);
        held=feedback.textContent===expected&&input.getAttribute('aria-invalid')==='true';
        if(held&&delay)timer=win.setTimeout(release,delay);
      }
      const observer=new win.MutationObserver(records=>{
        if(records.some(r=>r.target===feedback))update();
        if(held&&!field.classList.contains('shows-message'))field.classList.add('shows-message');
      });
      observer.observe(field,{attributes:true,attributeFilter:['class']});
      observer.observe(feedback,{childList:true});
      update();
      for(const name of ['input','compositionstart'])input.addEventListener(name,release,{signal});
      signal.addEventListener('abort',()=>{observer.disconnect();win.clearTimeout(timer);},{once:true});
    }
    holdMessage(email,'이메일 양식을 확인해 주세요',2500);

    accountViews.bindSignupEditing(root,signal,{
      setFieldError:ui.setFieldError,validEmail:value=>win.OrderEmail.parse(value).valid
    });
  }

  return {mount,acknowledged,prepareProviders,providerIssue};
}

export function signupSource(source,replaceOne,replaceSyntax){
  let result=replaceOne(source,'  function captureSignup(root) {',
    '  const signupPresentation=('+browserFunction(signupPresentation)+')(w,accountViews);\n  function captureSignup(root) {');
  result=replaceOne(result,'const strength = value => !value ? 0 : meetsPasswordRule(value) ? (value.length >= 15 ? 4 : 3) : value.length < 6 ? 1 : 2;',
    ()=>'const strength='+browserFunction(createStrengthMeter)+'(meetsPasswordRule);');
  const mount='const dispose=commonAuthMount(root,s,api),c=new AbortController();mountMeter(root,c,api);';
  result=replaceOne(result,mount,mount+'signupPresentation.mount(root,s,api,c.signal,restore);');
  result=replaceOne(result,"required:root.querySelector('[name=required-consent]').checked",
    "required:root.querySelector('[name=required-consent]').checked,privacyAck:Boolean(root.querySelector('[name=privacy-ack]')?.checked)");
  const requiredGuard="if(!agreed){consent.focus({preventScroll:true});return;}";
  result=replaceOne(result,requiredGuard,requiredGuard+'if(!signupPresentation.acknowledged(root))return;');
  result=replaceSyntax(result,/if\(a==='allow-notices'\|\|a==='skip-notices'\)\{[\s\S]*?\n      \}/g,
    "if(a==='allow-notices'||a==='skip-notices'){accountViews.answerNotice(root,a);return;}");
  result=replaceSyntax(result,/const choice=root\.querySelector\('\[data-opt-choice\]'\);\n        if\(!root\.querySelector\('\[name=marketing-consent\]'\)[^\n]+\n[^\n]+\n        \}/g,
    "if(accountViews.offerNotice(root))return;");
  // Retain the previous QA route, showing a length error on the one editable
  // credential. Reset still owns its separate new-password/confirmation pair.
  result=replaceOne(result,"['mismatch','비밀번호 불일치']","['mismatch','비밀번호 길이 오류']");
  result=replaceOne(result,",confirm:root.querySelector('[name=password-confirm]').value",'');
  result=replaceOne(result,",['password-confirm','confirm']",'');
  result=replaceOne(result,"p=root.querySelector('[name=password]'),q=root.querySelector('[name=password-confirm]')","p=root.querySelector('[name=password]')");
  result=replaceSyntax(result,/(validEmail=emailValid\(email\),validPass=fieldError\(p,[^;\n]+?\)),validConfirm=fieldError\(q,[^;\n]+\);/g,'$1;');
  result=replaceOne(result,'if(!validEmail||!validPass||!validConfirm)','if(!validEmail||!validPass)');
  result=replaceOne(result,'let choosingProvider=false;','signupPresentation.prepareProviders(root,c.signal);let choosingProvider=false;');
  result=replaceOne(result,"if(!signupForm){api.toast?.(name+' 로그인을 선택했어요.');return;}",
    "const purpose=signupForm?'signup':'login',failed=()=>signupPresentation.providerIssue(root,api,provider,name,purpose);");
  result=replaceOne(result,"const result=await api.beginProviderSignup?.(provider,c.signal);",
    "const result=await (signupForm?api.beginProviderSignup?.(provider,c.signal):api.beginProviderLogin?.(provider,c.signal));");
  result=replaceOne(result,"if(!c.signal.aborted&&result?.started!==true)api.toast?.(name+' 회원가입이 아직 연결되지 않았어요.');",
    "if(!c.signal.aborted&&result?.started!==true&&!result?.cancelled)failed();");
  result=replaceOne(result,"if(!c.signal.aborted)api.toast?.(name+' 회원가입을 시작하지 못했어요. 다시 시도해 주세요.');",
    "if(!c.signal.aborted)failed();");
  result=replaceOne(result,"'아직 연결되지 않은 기능이에요.'","'요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.'");
  result=replaceSyntax(result,/\(id\s*===\s*['"]terms['"]\s*\|\|\s*oldScreen\s*===\s*['"]terms['"]\)\s*&&\s*slideTerms\(/g,"((id==='terms')!==(oldScreen==='terms'))&&slideTerms(");
  return result;
}

export const signupCss=String.raw`
/* Google supplies its own keyline inside the vector. */
.ds .product-auth-sheet .auth-sheet .integrated-provider[data-action=social-google]{border:0;background:transparent}
.ds .product-auth-sheet .auth-sheet .integrated-provider[data-action=social-google] img{clip-path:circle(calc(50% - .4px))}
.ds .product-auth-sheet .auth-sheet .consent-choice[data-provider-issue] .btn{grid-column:1/-1}
.ds .provider-incidents{margin:16px 0;padding:16px 20px}
.ds .provider-incidents h2{margin:0;font-size:17px}
.ds .provider-incidents p{font-size:13px;color:#586574;margin:6px 0}
@media(max-width:520px){.ds .provider-incidents p{min-height:2lh}}
.ds .provider-incidents>div:first-child,.ds .provider-incidents>div:last-child>div{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;padding:8px 0;font-size:14px}
.ds .provider-incidents strong{color:var(--danger,#d33443)}
.ds .provider-incidents time{font-size:13px;color:#586574}
/* Only the shared chevron wrapper moves after enhancement. */
.ds .product-auth-sheet .auth-sheet .consent-block .consent-details .order-arrow-direction svg{transform:none;transition:none}
@media(prefers-reduced-motion:no-preference){
 .ds .product-auth-sheet .auth-sheet .consent-block .consent-details>svg{transition:transform .18s ease-out}
 .ds .product-auth-sheet .auth-sheet .consent-block .consent-details:enabled:hover>svg{transform:translateX(3px)}
}
.ds .product-auth-sheet .auth-sheet .consent-block .check-row input:disabled{accent-color:#adb5bd;cursor:default}
.ds .product-auth-sheet .auth-sheet .consent-block .check-row:has(input:disabled){color:#8b95a1}
.ds .product-auth-sheet[data-auth-screen=signup] .auth-sheet .sheet-title h1{word-break:keep-all;overflow-wrap:anywhere}
/* Let multiline feedback set the row height at larger text sizes. */
.ds .product-auth-sheet[data-auth-screen=signup] .auth-sheet .field.is-floating.shows-message .input-shell{display:grid;grid-template-columns:minmax(0,1fr);height:auto;min-height:64px}
.ds .product-auth-sheet[data-auth-screen=signup] .auth-sheet .field.is-floating.shows-message .input-shell>:is(input,.ui-email-field){grid-area:1/1}
.ds .product-auth-sheet[data-auth-screen=signup] .auth-sheet .field.is-floating.shows-message .inline-field-state{grid-area:1/1;position:relative;inset:auto;margin:6px 38px 6px 14px;transform:none;line-height:1.5;word-break:keep-all;overflow-wrap:anywhere}
.ds .product-auth-sheet[data-auth-screen=signup] .auth-sheet .meter-label{font-size:12px;line-height:1.55;word-break:keep-all;overflow-wrap:anywhere;color:var(--ink,#191f28)}
.ds .product-auth-sheet[data-auth-screen=signup] .meter-label [data-requirement=met]{color:var(--blue,#2563eb)}
.ds .product-auth-sheet[data-auth-screen=signup] .meter-label [data-requirement=missing]{display:inline-block;color:var(--danger,#d33443)}
.ds .product-auth-sheet[data-auth-screen=signup] .meter-label[hidden],.ds .product-auth-sheet[data-auth-screen=signup]:is([data-auth-pending],[data-auth-state=loading]) .password-meter{display:none!important}
`;
