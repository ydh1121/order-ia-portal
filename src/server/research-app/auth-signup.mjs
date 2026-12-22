import {runtimes} from '../product-ui/runtime.gen.mjs';
import {browserFunction} from '../browser-source.mjs';
import {createStrengthMeter} from './strength-motion.mjs';

/** Keep review examples and transient inputs local to one mounted form. */
function signupPresentation(win,bell){
  const ui=win.QAUI;
  const privacyCaption='[필수] 개인정보 수집 및 이용 안내를 확인했습니다';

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

  function adUse(before,checked,signal,update){
    const label=before.ownerDocument.createElement('label');
    label.className='check-row ad-use';
    label.innerHTML='<input type="checkbox" name="ad-use"><span>[선택] 마케팅 목적 개인정보 수집 및 이용 동의</span>';
    const input=label.firstChild;
    input.checked=Boolean(checked);
    if(update)input.addEventListener('change',()=>update(input.checked),{signal});
    before.before(label);
    return label;
  }
  function policyOptions(root,session,check,id,signal){
    if(!session)return;
    if(id==='privacy'){
      // The checkbox acknowledges a notice, never permission to process data.
      // The reader stays available before accepting the service agreement.
      const row=check.closest('label');
      if(session.checks.required)row.lastChild.textContent=privacyCaption;
      else {
        check.required=false;row.remove();
        root.querySelector('[data-action=terms-done]').textContent='이용약관 보기';
      }
    }
    if(id==='optional'){
      adUse(check.closest('label'),session.checks.adUse??session.draft?.adUse,signal,value=>{
        session.checks.adUse=value;
        if(session.draft)session.draft.adUse=value;
      });
    }
  }
  function mountPrivacyAck(root,terms,signal,restore,state,sample){
    const doc=root.ownerDocument,required=root.querySelector('[name=required-consent]');
    const row=doc.createElement('label'),check=doc.createElement('input'),text=doc.createElement('span');
    row.className='check-row privacy-ack';
    check.type='checkbox';check.name='privacy-ack';check.required=true;
    text.textContent=privacyCaption;
    row.append(check,text);
    const arrow=terms.cloneNode(true);
    arrow.dataset.action='read-privacy';arrow.dataset.section='privacy.4.2';
    arrow.setAttribute('aria-label','개인정보 수집 및 이용 안내 보기');
    function sync(){
      if(required.checked)terms.after(row,arrow);
      else {check.checked=false;check.removeAttribute('aria-invalid');row.remove();arrow.remove();}
    }
    required.addEventListener('change',sync,{signal});
    check.addEventListener('change',()=>check.removeAttribute('aria-invalid'),{signal});
    // Only the read-only QA fixtures for an already sent form can start checked.
    check.checked=Boolean(restore?.privacyAck||(sample&&['loading','notices'].includes(state)));
    sync();
    if(restore?.returnAction==='read-privacy')(required.checked?arrow:terms).focus({preventScroll:true});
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
  function reader(content,policy,fixture,signal,session){
    const doc=content.ownerDocument, frame=content.closest('.terms-body');
    const node=(tag,text,cls)=>{
      const el=doc.createElement(tag);
      if(text)el.textContent=text;
      if(cls)el.className=cls;
      return el;
    };
    const info=node('div',null,'policy-edition');
    info.append(node('strong',policy.title));
    // The edition date identifies this snapshot, not a legal commencement date.
    const date=policy.version.match(/^(\d{4})\.(\d{2})\.(\d{2})(?:-r\d+)?$/);
    if(fixture&&date){
      const [,year,month,day]=date;
      const time=node('time',year+'년 '+Number(month)+'월 '+Number(day)+'일 00시 00분');
      time.dateTime=year+'-'+month+'-'+day+'T00:00:00+09:00';
      time.setAttribute('aria-label','문서 기준일 '+time.textContent);
      info.append(time);
    }else info.append(node('small',policy.version));
    const entries=[];
    for(const section of content.querySelectorAll('[data-policy-section]')){
      const h=section.querySelector('h3'), title=h.textContent;
      const parts=title.split('\n'), main=parts.pop(), scope=parts.join(' ');
      const clause=main.match(/^(제\d+조)(?:\s+(.+)|\((.+)\))$/);
      if(clause||scope){
        h.replaceChildren();
        if(scope)h.append(node('span',scope+' ','policy-scope'));
        if(clause)h.append(node('span',clause[1]+' ','policy-clause'),clause[2]||clause[3]);
        else h.append(main);
      }
      entries.push({h,section,label:h.textContent});
      // Emphasize key disclosures in their headings, keeping the body uniform.
      for(const p of section.querySelectorAll('p')){
        const split=p.textContent.indexOf('\n');
        if(split<1)continue;
        const caption=p.textContent.slice(0,split);
        p.before(node('h4',caption));
        p.textContent=p.textContent.slice(split+1);
      }
    }
    function jumpTo(h){
      h.tabIndex=-1;
      h.focus({preventScroll:true});
      frame.scrollTop+=h.getBoundingClientRect().top-frame.getBoundingClientRect().top-6;
    }
    if(entries.length>8){
      const toggle=node('button','목차','policy-toggle'), toc=node('nav',null,'policy-index'), list=node('div');
      toggle.type='button';
      const caret=node('span',null,'policy-caret');
      caret.setAttribute('aria-hidden','true');
      toggle.append(caret);
      toc.id=ui.uid('policy-index');
      toggle.setAttribute('aria-controls',toc.id);
      toc.setAttribute('aria-label','목차');
      toc.append(list);
      info.append(toggle,toc);
      function expand(open){
        toggle.setAttribute('aria-expanded',String(open));
        toc.inert=!open;
        toc.setAttribute('aria-hidden',String(!open));
      }
      expand(false);
      toggle.addEventListener('click',()=>expand(toc.inert),{signal});
      info.addEventListener('keydown',event=>{
        if(event.key!=='Escape'||toc.inert)return;
        event.preventDefault();event.stopPropagation();
        expand(false);toggle.focus();
      },{signal});
      for(const {h,label} of entries){
        const jump=node('button',label);
        jump.type='button';
        jump.addEventListener('click',()=>{
          // Collapse immediately before measuring the selected heading.
          toc.hidden=true;
          expand(false);
          jumpTo(h);
          toc.hidden=false;
        },{signal});
        list.append(jump);
      }
    }
    content.prepend(info);
    if(session?.jump){
      const entry=entries.find(e=>e.section.dataset.policySection===session.jump);
      if(entry){
        delete session.jump;
        win.requestAnimationFrame(()=>{if(!signal.aborted)jumpTo(entry.h);});
      }
    }
  }

  function mount(root,state,api,signal,restore){
    const password=root.querySelector('[name=password]');
    if(!password)return;
    const email=root.querySelector('[name=email]');
    const choice=root.querySelector('[data-opt-choice]'),label=root.querySelector('.meter-label');
    const doc=root.ownerDocument;
    const marketing=root.querySelector('[name=marketing-consent]').closest('label');
    const use=adUse(marketing,restore?.adUse,signal),terms=root.querySelector('[data-action=open-terms]');
    // Keep the links outside their labels. Reading a policy must never
    // change a checkbox, and each arrow has its own keyboard return target.
    for(const [row,action,name,section] of [
      [terms.closest('label'),'open-terms','이용약관 및 개인정보처리방침 보기'],
      [use,'read-ad-use','마케팅 목적 개인정보 수집 및 이용 내용 보기','optional.5.3'],
      [marketing,'read-optional','광고성 웹 푸시 수신 내용 보기','optional.5.4']
    ]){
      const arrow=section?terms.cloneNode(true):terms;
      arrow.className='consent-details';arrow.dataset.action=action;
      arrow.setAttribute('aria-label',name);arrow.disabled=state==='loading';
      if(section)arrow.dataset.section=section;
      row.after(arrow);
      if(restore?.returnAction===action)arrow.focus({preventScroll:true});
    }
    const media=doc.createElement('div');media.className='notice-image';
    media.innerHTML='<span class="notice-disc">'+bell+'<span class="quick-unread t-badge" data-open="true"><span class="t-badge-dot">1</span></span></span>';
    choice.prepend(media);
    if(restore?.offer){
      choice.dataset.fromTerms='true';
      choice.hidden=false;
    }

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
    mountPrivacyAck(root,terms,signal,restore,state,sample);
    let started=Boolean(password.value)||sample,checking=false,preview=sample;
    const meter=root.querySelector('.password-meter');
    function showSample(active){
      const level=active?'3':'0',track=meter.querySelector('.liquid-segments');
      meter.dataset.level=level;
      track.setAttribute('aria-valuenow',level);
      track.setAttribute('aria-valuetext',active?'사용할 수 있는 조합이에요':'비밀번호를 입력해 주세요');
      track.querySelectorAll('i').forEach((bar,index)=>bar.classList.toggle('filled',active&&index<3));
    }
    if(preview&&meter)showSample(true);
    const requirements=[['영문',v=>/[a-z]/i.test(v)],['숫자',v=>/[0-9]/.test(v)],['특수문자',v=>/[^a-z0-9\s]/i.test(v)],['10자 이상',v=>v.length>=10]];
    let parts;
    function describe(shake=false){
      if(!label)return;
      label.hidden=state==='loading';
      if(label.hidden)return;
      if(!started){label.textContent='비밀번호를 입력해 주세요';return;}
      if(!parts){
        label.replaceChildren();
        parts=requirements.map(([text],i)=>{
          const part=doc.createElement('span');
          part.textContent=text;
          label.append(part,[', ',', ','를 포함해 ',' 입력해 주세요.'][i]);
          return part;
        });
      }
      // Keep the same sentence and geometry before and after the tenth character.
      parts.forEach((part,i)=>{
        const next=preview||requirements[i][1](password.value)?'met':checking?'missing':'pending';
        if(part.dataset.requirement!==next)part.dataset.requirement=next;
        if(shake&&part.dataset.requirement==='missing'&&!api.reduced?.()){
          part.animate?.([0,-2,2,-1,1,0].map(x=>({transform:'translateX('+x+'px)'})),{duration:240,easing:'ease-in-out'});
        }
      });
    }
    function edit(event){
      if(event.isComposing)return;
      if(preview&&meter&&!password.value)showSample(false);
      started=true;preview=false;
      if(event.type!=='focus')checking=false;
      describe();
    }
    function checkRequirements(){
      if(password.disabled||password.readOnly)return;
      if(preview&&meter)showSample(false);
      started=true;preview=false;
      const first=!checking;
      checking=true;
      describe(first);
    }
    for(const name of ['focus','input','change','compositionend'])password.addEventListener(name,edit,{signal});
    password.addEventListener('blur',event=>{
      if(password.value&&event.relatedTarget?.dataset?.action!=='password-visibility')checkRequirements();
    },{signal});
    root.querySelector('[data-action=submit-signup]').addEventListener('click',checkRequirements,{signal});
    describe();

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

    // Submission also focuses the first invalid input. Only an explicit
    // return to editing should dismiss its message and restore the caret.
    function resumeEditing({target}){
      if(target!==email&&target!==password)return;
      if(!target.disabled&&!target.readOnly&&target.getAttribute('aria-invalid')==='true')
        ui.setFieldError(target,'');
    }
    let tabbing=false;
    root.addEventListener('keydown',event=>{tabbing=event.key==='Tab';},{capture:true,signal});
    root.addEventListener('keyup',()=>{tabbing=false;},{signal});
    root.addEventListener('focusin',event=>{if(tabbing)resumeEditing(event);tabbing=false;},{signal});
    root.addEventListener('click',resumeEditing,{signal});

    // A blur must not steal the next tap or trigger submission validation.
    email.addEventListener('blur',()=>{
      if(email.value.trim()&&!email.disabled&&!email.readOnly)
        ui.setFieldError(email,win.OrderEmail.parse(email.value).valid?'':'이메일 양식을 확인해 주세요');
    },{signal});
  }

  function markMissing(root,check,api){
    root.querySelector('[data-terms-feedback]').hidden=false;
    check.setAttribute('aria-invalid','true');
    check.focus({preventScroll:true});
    const mark=check.closest('label').querySelector('.order-choice-mark')||check;
    if(!api.reduced?.())mark.animate?.([0,-4,4,-3,3,0].map(x=>({transform:'translateX('+x+'px)'})),{duration:320,easing:'ease-in-out'});
  }

  // Each policy mounts a new scene. Retain the previous thumb position only
  // across sibling policies, without translating the entire reading viewport.
  function rail(root,api,policyId){
    const bar=root.querySelector('.terms-page>.segmented');
    bar.querySelector('[data-term=privacy]').textContent='개인정보처리방침';
    bar.querySelector('[data-term=optional]').textContent='마케팅 수신 동의';
    const index=['required','privacy','optional'].indexOf(policyId);
    const previous=Number(root.dataset.policyIndex);
    root.dataset.policyIndex=String(index);
    const thumb=root.ownerDocument.createElement('span');
    thumb.className='policy-thumb';
    thumb.setAttribute('aria-hidden','true');
    bar.prepend(thumb);
    const offset=i=>'translateX('+(i*100)+'%)';
    thumb.style.transform=offset(index);
    if(Number.isInteger(previous)&&previous!==index&&!api.reduced?.()&&thumb.animate){
      // The new active button mounts before the thumb reaches it. During the
      // slide, match each part of the label to its actual background.
      bar.dataset.sliding='';
      const settle=()=>{delete bar.dataset.sliding;};
      const motion=thumb.animate([{transform:offset(previous)},{transform:offset(index)}],{duration:300,easing:'cubic-bezier(.22,1,.36,1)'});
      motion.finished.then(settle,settle);
    }
  }
  return {mount,acknowledged,markMissing,rail,prepareProviders,providerIssue,reader,policyOptions};
}

export function signupSource(source,replaceOne,replaceSyntax){
  const bell=runtimes.onboarding.match(/const noticeIcon = '(<svg[^\n]*?<\/svg>)';/)?.[1];
  if(!bell?.includes('ob-notice-icon'))throw Error('ONBOARDING_NOTICE_ICON_CHANGED');
  let result=replaceOne(source,'  function captureSignup(root) {',
    '  const signupPresentation=('+browserFunction(signupPresentation)+')(w,'+JSON.stringify(bell)+');\n  function captureSignup(root) {');
  result=replaceOne(result,'const strength = value => !value ? 0 : meetsPasswordRule(value) ? (value.length >= 15 ? 4 : 3) : value.length < 6 ? 1 : 2;',
    ()=>'const strength='+browserFunction(createStrengthMeter)+'(meetsPasswordRule);');
  const mount='const dispose=commonAuthMount(root,s,api),c=new AbortController();mountMeter(root,c,api);';
  result=replaceOne(result,mount,mount+'signupPresentation.mount(root,s,api,c.signal,restore);');
  result=replaceOne(result,"required:root.querySelector('[name=required-consent]').checked",
    "required:root.querySelector('[name=required-consent]').checked,privacyAck:Boolean(root.querySelector('[name=privacy-ack]')?.checked)");
  const requiredGuard="if(!agreed){consent.focus({preventScroll:true});return;}";
  result=replaceOne(result,requiredGuard,requiredGuard+'if(!signupPresentation.acknowledged(root))return;');
  result=replaceOne(result,"choice.dataset.answered='1';",`choice.dataset.answered='1';
        if(a==='allow-notices')root.querySelector('[name=ad-use]').checked=true;
        if(choice.dataset.fromTerms){delete choice.dataset.fromTerms;return;}`);
  // Retain the previous QA route, showing a length error on the one editable
  // credential. Reset still owns its separate new-password/confirmation pair.
  result=replaceOne(result,"['mismatch','비밀번호 불일치']","['mismatch','비밀번호 길이 오류']");
  result=replaceOne(result,"required:true,help:passwordRule,value:filled?EXAMPLE_PASSWORD:''",
    "required:true,value:filled?EXAMPLE_PASSWORD:'',error:s==='mismatch'?'비밀번호는 10자 이상 입력해 주세요.':''");
  result=replaceSyntax(result,/\$\{field\('비밀번호 확인','password-confirm','한 번 더 입력해 주세요',\{[^{}]*error:s==='mismatch'[^{}]*\}\)\}/g,'');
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
  result=replaceOne(result,"s==='missing'?'terms-invalid':s==='required'?'active':''","s==='missing'||s==='required'?'active':''");
  result=replaceOne(result,'class="check-row ${s===\'missing\'?\'terms-invalid\':\'\'}"','class="check-row"');
  result=replaceOne(result,'let ready=false,index=null,request=0;', 'signupPresentation.rail(root,api,policyId);let ready=false,index=null,request=0;');
  result=replaceOne(result,'ready=false;check.disabled=done.disabled=true;',`ready=false;check.disabled=done.disabled=true;
      const use=root.querySelector('[name=ad-use]');if(use)use.disabled=true;`);
  result=replaceOne(result,'ready=true;check.disabled=done.disabled=false;',`ready=true;check.disabled=false;if(use)use.disabled=false;done.disabled=check.required&&!check.checked;
        if(session&&(s==='missing'||session.missing===policyId)){delete session.missing;signupPresentation.markMissing(root,check,api);}`);
  result=replaceOne(result,`if(!check.checked&&s!=='optional'){root.querySelector('[data-terms-feedback]').hidden=false;check.setAttribute('aria-invalid','true');const chip=root.querySelector('[data-term="'+(s==='privacy'?'privacy':'required')+'"]');chip?.classList.add('terms-invalid');check.closest('label').classList.add('terms-invalid');U.shake(chip);chip?.focus();return;}`, '');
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
.ds .product-auth-sheet .auth-sheet :is(.consent-block,.terms-page) .check-row:not(.order-choice-row) input[type=checkbox]{width:20px;height:20px;min-width:20px;flex:none;align-self:center;margin:0;padding:0;vertical-align:middle}
.ds .product-auth-sheet .auth-sheet .consent-block{display:grid;grid-template-columns:minmax(0,1fr) var(--order-choice-target,44px);grid-auto-rows:auto;align-items:center;container-type:inline-size}
.ds .product-auth-sheet .auth-sheet .consent-block .privacy-ack:has([aria-invalid=true]){color:var(--order-control-error,#d33443)}
.ds .product-auth-sheet .auth-sheet .consent-block .check-row{min-width:0;min-height:var(--order-choice-target,44px);padding:2px 0;font-size:13px;line-height:max(20px,1.5em);word-break:keep-all;overflow-wrap:anywhere}
.ds .product-auth-sheet .auth-sheet .consent-block .consent-details{display:flex;align-items:center;justify-content:flex-end;padding:0 7px 0 0;height:var(--order-choice-target,44px);contain:layout paint;border:0;background:none;color:var(--order-control-neutral,#617387)}
@container(max-width:304px){.ds .product-auth-sheet .auth-sheet .consent-block .check-row{font-size:12px}}
.ds .product-auth-sheet .auth-sheet .consent-block .consent-details:enabled:hover{color:var(--order-control-active,#315de6)}
.ds .product-auth-sheet .auth-sheet .consent-block .consent-details:disabled{color:var(--order-control-disabled,#8b95a1)}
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
.ds .product-auth-sheet .auth-sheet .consent-choice[data-choice-open=true] h2{grid-column:1/-1;text-align:center;margin:2px 0 0;font-size:22px;font-weight:700;line-height:1.4;letter-spacing:-.035em}
.ds .product-auth-sheet .auth-sheet .consent-choice[data-choice-open=true] .notice-image{grid-column:1/-1;display:grid;place-items:center;height:96px;margin:2px auto}
.ds .product-auth-sheet .auth-sheet .notice-disc{position:relative;width:76px;height:76px;display:grid;place-items:center;border-radius:50%;background:var(--blue,#315de6);color:white;transform:rotate(-12deg)}
.ds .product-auth-sheet .auth-sheet .notice-disc .ob-notice-icon{width:38px;height:38px}
.ds .product-auth-sheet .auth-sheet .notice-disc .quick-unread{position:absolute;top:0;right:-1px;transform:rotate(12deg)}
.ds .product-auth-sheet .auth-sheet .notice-disc .t-badge-dot{display:grid;place-items:center;box-sizing:border-box;width:24px;height:24px;border-radius:50%;border:2px solid white;background:var(--danger,#e23e57);color:white;font-size:13px;font-weight:700;line-height:1}
.ds .product-auth-sheet .auth-sheet .consent-choice[data-choice-open=true] p{font-size:14px;color:#4e5968;line-height:1.55;max-width:240px;justify-self:center;text-align:center;text-wrap:balance}
.ds .product-auth-sheet .auth-sheet .consent-choice[data-opt-choice][data-choice-open=true]{padding:clamp(14px,5vw,20px);gap:12px 8px}
.ds .product-auth-sheet .auth-sheet .consent-choice[data-opt-choice][data-choice-open=true] p{max-width:100%;font-size:13px;letter-spacing:-.025em}
.ds .product-auth-sheet .auth-sheet .consent-choice[data-opt-choice] p span{white-space:nowrap}
.ds .product-auth-sheet .auth-sheet .notice-benefits{grid-column:1/-1;display:grid;justify-content:center;gap:10px;margin:0;padding:14px 6px;list-style:none;background:#f5f8ff;border-radius:14px}
.ds .product-auth-sheet .auth-sheet .notice-benefits li{display:flex;align-items:center;gap:10px;font-size:14px;line-height:1.45;font-weight:600;color:#333d4b}
.ds .product-auth-sheet .auth-sheet .notice-benefits svg{box-sizing:border-box;flex:none;width:28px;height:28px;padding:5px;border-radius:9px;background:#e2ebff;color:#315de6;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linejoin:round;stroke-linecap:round}
.ds .product-auth-sheet .auth-sheet .notice-benefits li+li svg{background:#ffeadc;color:#c75218}
/* Reserve both marketing rows even when a policy only needs one check. */
.ds .product-auth-sheet[data-terms-context=consent] .auth-sheet .terms-page{display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto repeat(2,minmax(44px,auto)) auto}
.ds .product-auth-sheet[data-terms-context=consent] .auth-sheet .terms-page>.bottom-actions{grid-row:5}
.ds .product-auth-sheet[data-terms-context=consent] .auth-sheet .terms-page>.check-row:only-of-type{grid-row:3/5}
.ds .product-auth-sheet .auth-sheet .terms-page>.segmented{position:relative;isolation:isolate;gap:0}
.ds .product-auth-sheet .auth-sheet .terms-page>.segmented>.policy-thumb{position:absolute;inset:4px auto 4px 4px;width:calc((100% - 8px)/3);background:#20272b;border-radius:20px;pointer-events:none;z-index:-1}
.ds .product-auth-sheet .auth-sheet .terms-page>.segmented>button.active{background:transparent}
.ds .product-auth-sheet .auth-sheet .terms-page>.segmented>button{font-size:clamp(12px,3.45vw,13px);line-height:1.3;letter-spacing:-.04em;padding-inline:2px;word-break:keep-all;overflow-wrap:anywhere}
.ds .product-auth-sheet .auth-sheet .terms-page>.check-row{font-size:13px;min-height:44px;line-height:1.5;word-break:keep-all;overflow-wrap:anywhere;align-items:center;margin:0}
.ds .product-auth-sheet .auth-sheet .terms-page>.check-row:has([aria-invalid=true]){color:var(--order-control-error,#d33443);outline:none;border:0;box-shadow:none}
.ds .product-auth-sheet .auth-sheet .terms-page>.check-row input[aria-invalid=true]+.order-choice-mark{background:#fff0f2}
.ds .product-auth-sheet .auth-sheet .terms-page>.check-row:not(.order-choice-row) input[aria-invalid=true]{appearance:none;box-sizing:border-box;border:2px solid var(--order-control-error,#d33443);border-radius:5px;background:#fff0f2}
.ds .product-auth-sheet .auth-sheet .terms-page .terms-body{scrollbar-width:none;overflow-wrap:anywhere}
.ds .product-auth-sheet .terms-reading .pm-scroll-index:not(:hover):not(:focus-within):not([data-dragging]) .pm-scroll-label{opacity:0!important}
.ds .product-auth-sheet .auth-sheet .policy-edition{display:flex;flex-direction:column;margin-bottom:18px;text-align:left}
.ds .product-auth-sheet .auth-sheet .policy-edition strong{font-size:18px;line-height:1.45;letter-spacing:-.035em;color:#191f28;word-break:keep-all;text-wrap:balance}
.ds .product-auth-sheet .auth-sheet .policy-edition :is(time,small){margin-top:4px;font-size:12px;line-height:1.5;color:#526273}
.ds .product-auth-sheet .auth-sheet .policy-edition button{border:0;background:transparent;cursor:pointer;padding:0;min-height:44px;font:inherit;font-size:14px;text-align:left;letter-spacing:-.02em}
.ds .product-auth-sheet .auth-sheet .policy-edition .policy-toggle{align-self:flex-start;display:inline-flex;align-items:center;gap:6px;min-width:44px;color:#344053;font-weight:650}
.ds .product-auth-sheet .auth-sheet .policy-toggle .policy-caret{border-inline:5px solid transparent;border-top:6px solid currentColor}
.ds .product-auth-sheet .auth-sheet .policy-toggle[aria-expanded=true] .policy-caret{transform:rotate(180deg)}
.ds .product-auth-sheet .auth-sheet .policy-index:not([hidden]){display:grid;grid-template-rows:1fr}
.ds .product-auth-sheet .auth-sheet .policy-index[aria-hidden=true]{grid-template-rows:0fr;opacity:0}
.ds .product-auth-sheet .auth-sheet .policy-index>div{min-height:0;overflow:hidden}
.ds .product-auth-sheet .auth-sheet .policy-index button{display:block;line-height:1.55;width:100%;border-bottom:1px solid #e6ebf2;padding:9px 0;color:#344053;word-break:keep-all;overflow-wrap:anywhere}
.ds .product-auth-sheet .auth-sheet [data-policy-content] section{text-align:left;margin:0 0 28px;padding:0}
.ds .product-auth-sheet .auth-sheet [data-policy-content] :is(h3,h4){font-weight:700;color:#191f28;letter-spacing:-.025em;font-size:16px;line-height:1.5;margin:0 0 10px;word-break:keep-all;text-wrap:balance}
.ds .product-auth-sheet .auth-sheet [data-policy-content] h4{font-size:14px;margin:16px 0 4px}
.ds .product-auth-sheet .auth-sheet [data-policy-content] h3 span{display:block;font-size:13px;color:#526273;margin-bottom:3px}
.ds .product-auth-sheet .auth-sheet [data-policy-content] p{color:#374556;font-weight:400;font-size:14px;line-height:1.75;word-break:keep-all;overflow-wrap:anywhere;margin:0 0 12px;white-space:normal}
@media(hover:hover){
 .ds .product-auth-sheet .auth-sheet .policy-edition button:hover{color:var(--order-control-active,#315de6)}
}
@media(prefers-reduced-motion:no-preference){
 .ds .product-auth-sheet .auth-sheet .policy-toggle .policy-caret{transition:transform .2s ease-out}
 .ds .product-auth-sheet .auth-sheet .policy-index{transition:grid-template-rows .34s ease-in-out,opacity .2s ease}
}
.ds .product-auth-sheet .auth-sheet .consent-error .check-row.ad-use{color:#191f28}
.ds .product-auth-sheet .auth-sheet .terms-page .terms-body::-webkit-scrollbar{display:none}
.ds .product-auth-sheet .terms-reading .pm-scroll-index{width:40px;right:6px}
.ds .product-auth-sheet .terms-reading .pm-scroll-index:before{content:none}
.ds .product-auth-sheet .terms-reading .pm-scroll-head{display:none}
.ds .product-auth-sheet .terms-reading .pm-scroll-index .pm-scroll-tick{width:40px;padding-right:8px;border-radius:0}
.ds .product-auth-sheet .terms-reading .pm-scroll-tick:after{height:2px;width:clamp(8px,var(--tick-width),16px);background:#d1d6db}
.ds .product-auth-sheet .terms-reading .pm-scroll-tick[data-position=passed]:after{background:#8b95a1}
.ds .product-auth-sheet .terms-reading .pm-scroll-tick[data-position=current]:after{background:var(--blue,#2563eb);width:18px;height:3px}
.ds .product-auth-sheet .terms-reading .pm-scroll-label{right:56px;max-width:min(176px,48vw);border-radius:9px;font-size:12px;font-weight:600;background:#20272b;z-index:1}
@media(forced-colors:none){
 .ds .product-auth-sheet .auth-sheet .terms-page>.segmented[data-sliding]>button{color:white;mix-blend-mode:difference}
}
@media(prefers-reduced-motion:no-preference){
 .ds .product-auth-sheet .terms-reading .pm-scroll-tick:after{transition:width .18s ease,background .18s ease}
 .ds .product-auth-sheet .terms-reading .pm-scroll-label{transition:opacity .12s ease}
}
@media(forced-colors:active){
 .ds .product-auth-sheet .auth-sheet .terms-page>.segmented>button.active{border:2px solid Highlight}
 .ds .product-auth-sheet .auth-sheet .policy-toggle .policy-caret{forced-color-adjust:none;color:ButtonText}
 .ds .product-auth-sheet .auth-sheet .terms-page>.check-row input[aria-invalid=true]{border-color:Highlight}
}
`;
