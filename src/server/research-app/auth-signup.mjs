import {runtimes} from '../product-ui/runtime.gen.mjs';
import {browserFunction} from '../browser-source.mjs';

/** Keep review examples and transient inputs local to one mounted form. */
function signupPresentation(win,bell){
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

  function adUse(before,checked,signal,update){
    const label=before.ownerDocument.createElement('label');
    label.className='check-row ad-use';
    label.innerHTML='<input type="checkbox" name="ad-use"><span>[선택] 광고 목적의 개인정보 수집 및 이용 동의</span>';
    const input=label.firstChild;
    input.checked=Boolean(checked);
    if(update)input.addEventListener('change',()=>update(input.checked),{signal});
    before.before(label);
  }
  function policyOptions(root,session,check,id,signal){
    if(!session)return;
    if(id==='privacy'){
      check.required=false;check.setAttribute('aria-description','동의 없이 확인 버튼으로 넘어갈 수 있습니다.');
      check.closest('label').lastChild.textContent='개인정보 처리방침을 확인했습니다';
    }
    if(id==='optional'){
      adUse(check.closest('label'),session.checks.adUse??session.draft?.adUse,signal,value=>{
        session.checks.adUse=value;
        if(session.draft)session.draft.adUse=value;
      });
    }
  }
  function reader(content,policy,fixture,signal){
    const doc=content.ownerDocument, info=doc.createElement('div');
    info.className='policy-edition';
    const name=doc.createElement('strong');
    name.textContent=policy.title;
    const version=doc.createElement('span');
    version.textContent=(fixture?'시행 전 검토본  ':'')+policy.version;
    info.append(name,version);
    if(policy.sections.length>8){
      const toc=doc.createElement('details'),summary=doc.createElement('summary');
      summary.textContent='목차에서 찾기';
      toc.append(summary);
      for(const section of content.querySelectorAll('[data-policy-section]')){
        const h=section.querySelector('h3'),jump=doc.createElement('button');
        jump.type='button';jump.textContent=h.textContent;
        jump.addEventListener('click',()=>{
          toc.open=false;
          h.tabIndex=-1;h.focus({preventScroll:true});
          const frame=content.closest('.terms-body');
          frame.scrollTop+=h.getBoundingClientRect().top-frame.getBoundingClientRect().top-6;
        },{signal});
        toc.append(jump);
      }
      info.append(toc);
    }
    // Highlight the subject, purpose, retention period and withdrawal terms in each consent.
    for(const p of content.querySelectorAll('[data-policy-section] p')){
      const text=p.textContent;
      if(!text.startsWith('[')||!text.includes('] '))continue;
      const end=text.indexOf(']')+1,em=doc.createElement('strong');
      const whole=/^\[(제공받는 자|이전받는 자|이전 목적|보유|이용 목적|수집 및 이용 목적|동의 거부|수신 거부|이전 거부)/.test(text);
      em.textContent=whole?text:text.slice(0,end);
      p.replaceChildren(em);
      if(!whole)p.append(text.slice(end));
    }
    content.prepend(info);
  }

  function mount(root,state,api,signal,restore){
    const password=root.querySelector('[name=password]');
    if(!password)return;
    const confirm=root.querySelector('[name=password-confirm]'),email=root.querySelector('[name=email]');
    const choice=root.querySelector('[data-opt-choice]'),label=root.querySelector('.meter-label');
    const doc=root.ownerDocument;
    adUse(root.querySelector('[name=marketing-consent]').closest('label'),restore?.adUse,signal);
    const media=doc.createElement('div');media.className='notice-image';
    media.innerHTML='<span class="notice-disc">'+bell+'<span class="quick-unread t-badge" data-open="true"><span class="t-badge-dot">1</span></span></span>';
    choice.prepend(media);
    if(restore?.offer){
      choice.dataset.fromTerms='true';
      choice.hidden=false;
    }

    // A direct QA link has no previous entry. Show a mask only, never a usable
    // sample credential. A real submission keeps the exact in-memory draft.
    const sample=api.reviewScenario&&!restore&&['loading','terms','filled','notices','mismatch'].includes(state);
    if(sample){
      email.value='my@order.ooo';
      ui.syncField(email);
      for(const input of [password,confirm]){
        const field=input.closest('.field'),hint=field.querySelector('.float-hint'),original=input.placeholder;
        hint.textContent=input.placeholder='•'.repeat(14);
        const clear=()=>{
          input.placeholder=hint.textContent=original;
          input.removeEventListener('focus',clear);
          input.removeEventListener('input',clear);
        };
        input.addEventListener('focus',clear,{signal});
        input.addEventListener('input',clear,{signal});
      }
      if(['loading','notices'].includes(state))root.querySelector('[name=required-consent]').checked=true;
      if(state==='loading'){
        root.querySelector('[name=marketing-consent]').checked=true;
        root.querySelector('[data-action=open-terms]').disabled=true;
      }
    }
    let started=Boolean(password.value),checking=false,preview=sample;
    const meter=root.querySelector('.password-meter');
    if(preview&&meter){
      meter.dataset.level='3';
      meter.querySelectorAll('.liquid-segments i').forEach((bar,index)=>bar.classList.toggle('filled',index<3));
    }
    const requirements=[['영문',v=>/[a-z]/i.test(v)],['숫자',v=>/[0-9]/.test(v)],['특수문자',v=>/[^a-z0-9\s]/i.test(v)],['10자 이상',v=>v.length>=10]];
    function describe(shake=false){
      if(!label)return;
      const results=requirements.map(([,test])=>test(password.value));
      const complete=results.every(Boolean);
      if(!complete)label.style.removeProperty('min-height');
      else if(!label.hidden&&label.offsetHeight)label.style.minHeight=label.offsetHeight+'px';
      label.hidden=state==='loading'||preview||complete;
      // Keep the measured hint slot when a keystroke completes the rules.
      // Moving the sheet here would detach the animated glyphs for one frame.
      label.toggleAttribute('data-reserved',!preview&&state!=='loading'&&label.hidden);
      label.replaceChildren();
      if(label.hidden)return;
      if(!started){label.textContent='비밀번호를 입력해 주세요';return;}
      requirements.forEach(([text],i)=>{
        const part=doc.createElement('span');
        part.textContent=text;
        part.dataset.requirement=results[i]?'met':checking?'missing':'pending';
        label.append(part,[', ',', ','를 포함해 ',' 입력해 주세요.'][i]);
        if(shake&&part.dataset.requirement==='missing'&&!api.reduced?.()){
          part.animate?.([0,-2,2,-1,1,0].map(x=>({transform:'translateX('+x+'px)'})),{duration:240,easing:'ease-in-out'});
        }
      });
    }
    function edit(event){
      if(event.isComposing)return;
      if(preview&&meter&&!password.value){
        meter.dataset.level='0';
        meter.querySelectorAll('.liquid-segments i').forEach(bar=>bar.classList.remove('filled'));
      }
      started=true;preview=false;
      checking=event.target===confirm;
      describe(checking&&event.type!=='focus');
    }
    for(const input of [password,confirm]){
      for(const name of ['focus','input','compositionend'])input.addEventListener(name,edit,{signal});
    }
    describe();

    // The shared field control has a short timeout. Extend only signup's format
    // warning, and leave a mismatch in place until an explicit click or edit.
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
      if(!delay)input.addEventListener('click',()=>{if(held)release();},{signal});
      signal.addEventListener('abort',()=>{observer.disconnect();win.clearTimeout(timer);},{once:true});
    }
    holdMessage(email,'이메일 양식을 확인해 주세요',2500);
    holdMessage(confirm,'입력한 비밀번호가 달라요',0);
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
    const index=['required','privacy','optional'].indexOf(policyId);
    const previous=Number(root.dataset.policyIndex);
    root.dataset.policyIndex=String(index);
    const thumb=root.ownerDocument.createElement('span');
    thumb.className='policy-thumb';
    thumb.setAttribute('aria-hidden','true');
    bar.prepend(thumb);
    const offset=i=>'translateX('+(i*100)+'%)';
    thumb.style.transform=offset(index);
    if(Number.isInteger(previous)&&previous!==index&&!api.reduced?.()){
      thumb.animate?.([{transform:offset(previous)},{transform:offset(index)}],{duration:300,easing:'cubic-bezier(.22,1,.36,1)'});
    }
  }
  return {mount,markMissing,rail,prepareProviders,providerIssue,reader,policyOptions};
}

export function signupSource(source,replaceOne,replaceSyntax){
  const bell=runtimes.onboarding.match(/const noticeIcon = '(<svg[^\n]*?<\/svg>)';/)?.[1];
  if(!bell?.includes('ob-notice-icon'))throw Error('ONBOARDING_NOTICE_ICON_CHANGED');
  let result=replaceOne(source,'  function captureSignup(root) {',
    '  const signupPresentation=('+browserFunction(signupPresentation)+')(w,'+JSON.stringify(bell)+');\n  function captureSignup(root) {');
  const mount='const dispose=commonAuthMount(root,s,api),c=new AbortController();mountMeter(root,c,api);';
  result=replaceOne(result,mount,mount+'signupPresentation.mount(root,s,api,c.signal,restore);');
  result=replaceOne(result,"choice.dataset.answered='1';","choice.dataset.answered='1';if(choice.dataset.fromTerms){delete choice.dataset.fromTerms;return;}");
  result=replaceOne(result,"required:true,help:passwordRule,value:filled?EXAMPLE_PASSWORD:''","required:true,value:filled?EXAMPLE_PASSWORD:''");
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
  result=replaceOne(result,'ready=true;check.disabled=done.disabled=false;',`ready=true;check.disabled=done.disabled=false;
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
.ds .product-auth-sheet .auth-sheet .consent-block .check-row{font-size:13px;word-break:keep-all}
.ds .product-auth-sheet .auth-sheet .consent-block .check-row .order-choice-mark{translate:0 -1px}
.ds .product-auth-sheet .auth-sheet .consent-block .marketing-label{display:inline-block}
.ds .product-auth-sheet .auth-sheet .consent-block .check-row input:disabled{accent-color:#adb5bd;cursor:default}
.ds .product-auth-sheet .auth-sheet .consent-block .check-row:has(input:disabled){color:#8b95a1}
.ds .product-auth-sheet[data-auth-screen=signup] .auth-sheet .meter-label{font-size:12px;line-height:1.55;word-break:keep-all;color:var(--ink,#191f28)}
.ds .product-auth-sheet[data-auth-screen=signup] .meter-label [data-requirement=met]{color:var(--blue,#2563eb)}
.ds .product-auth-sheet[data-auth-screen=signup] .meter-label [data-requirement=missing]{display:inline-block;color:var(--danger,#d33443)}
.ds .product-auth-sheet[data-auth-screen=signup] .meter-label[hidden],.ds .product-auth-sheet[data-auth-screen=signup]:is([data-auth-pending],[data-auth-state=loading]) .password-meter{display:none!important}
.ds .product-auth-sheet[data-auth-screen=signup] .auth-sheet .meter-label[hidden][data-reserved]{display:block!important;visibility:hidden;min-height:1.55em}
.ds .product-auth-sheet .auth-sheet .consent-choice[data-choice-open=true] h2{grid-column:1/-1;text-align:center;margin:2px 0 0;font-size:22px;font-weight:700;line-height:1.4;letter-spacing:-.035em}
.ds .product-auth-sheet .auth-sheet .consent-choice[data-choice-open=true] .notice-image{grid-column:1/-1;display:grid;place-items:center;height:96px;margin:2px auto}
.ds .product-auth-sheet .auth-sheet .notice-disc{position:relative;width:76px;height:76px;display:grid;place-items:center;border-radius:50%;background:var(--blue,#315de6);color:white;transform:rotate(-12deg)}
.ds .product-auth-sheet .auth-sheet .notice-disc .ob-notice-icon{width:38px;height:38px}
.ds .product-auth-sheet .auth-sheet .notice-disc .quick-unread{position:absolute;top:0;right:-1px;transform:rotate(12deg)}
.ds .product-auth-sheet .auth-sheet .notice-disc .t-badge-dot{display:grid;place-items:center;box-sizing:border-box;width:24px;height:24px;border-radius:50%;border:2px solid white;background:var(--danger,#e23e57);color:white;font-size:13px;font-weight:700;line-height:1}
.ds .product-auth-sheet .auth-sheet .consent-choice[data-choice-open=true] p{font-size:14px;color:#4e5968;line-height:1.55;max-width:240px;justify-self:center;text-align:center;text-wrap:balance}
.ds .product-auth-sheet .auth-sheet .terms-page>.segmented{position:relative;isolation:isolate;gap:0}
.ds .product-auth-sheet .auth-sheet .terms-page>.segmented>.policy-thumb{position:absolute;inset:4px auto 4px 4px;width:calc((100% - 8px)/3);background:#20272b;border-radius:20px;pointer-events:none;z-index:-1}
.ds .product-auth-sheet .auth-sheet .terms-page>.segmented>button.active{background:transparent}
.ds .product-auth-sheet .auth-sheet .terms-page>.check-row:has([aria-invalid=true]){color:var(--ink,#191f28);outline:none;border:0;box-shadow:none}
.ds .product-auth-sheet .auth-sheet .terms-page>.check-row input[aria-invalid=true]+.order-choice-mark{background:#fff0f2}
.ds .product-auth-sheet .auth-sheet .terms-page>.check-row:not(.order-choice-row) input[aria-invalid=true]{appearance:none;box-sizing:border-box;border:2px solid var(--danger,#d33443);border-radius:5px;background:#fff0f2}
.ds .product-auth-sheet .auth-sheet .terms-page .terms-body{scrollbar-width:none;overflow-wrap:anywhere}
.ds .product-auth-sheet .terms-reading .pm-scroll-index:not(:hover):not(:focus-within):not([data-dragging]) .pm-scroll-label{opacity:0!important}
.ds .product-auth-sheet .auth-sheet .policy-edition{display:grid;gap:6px;margin-bottom:18px;text-align:left}
.ds .product-auth-sheet .auth-sheet .policy-edition strong{font-size:18px;line-height:1.45;letter-spacing:-.035em;color:#191f28}
.ds .product-auth-sheet .auth-sheet .policy-edition span{font-size:12px;color:#526273}
.ds .product-auth-sheet .auth-sheet .policy-edition summary{cursor:pointer;font-size:14px;color:var(--blue,#315de6);font-weight:650;line-height:38px}
.ds .product-auth-sheet .auth-sheet .policy-edition button{display:block;text-align:left;line-height:1.55;width:100%;min-height:40px;border:0;border-bottom:1px solid #e6ebf2;padding:9px 0;font-size:14px;background:transparent;color:#344053}
.ds .product-auth-sheet .auth-sheet [data-policy-content] section{text-align:left;margin:0 0 24px;padding:0}
.ds .product-auth-sheet .auth-sheet [data-policy-content] h3{color:#191f28;letter-spacing:-.025em;font-size:16px;line-height:1.5;margin:0 0 10px;word-break:keep-all}
.ds .product-auth-sheet .auth-sheet [data-policy-content] p{color:#374556;font-size:14px;line-height:1.75;word-break:normal;margin:0 0 12px;white-space:normal}
.ds .product-auth-sheet .auth-sheet [data-policy-section="required.1.1"] p{font-weight:600;color:#213859}
.ds .product-auth-sheet .auth-sheet .policy-links{display:flex;gap:16px;flex-wrap:wrap}
.ds .product-auth-sheet .auth-sheet .policy-links button{border:0;background:transparent;font:inherit;font-size:13px;color:#526273;padding:6px 0;text-decoration:underline;text-underline-offset:3px}
.ds .product-auth-sheet .auth-sheet .terms-page .ad-use{margin-bottom:8px}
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
@media(prefers-reduced-motion:no-preference){
 .ds .product-auth-sheet .auth-sheet .terms-page>.segmented>button{transition:color 200ms ease}
 .ds .product-auth-sheet .terms-reading .pm-scroll-tick:after{transition:width .18s ease,background .18s ease}
 .ds .product-auth-sheet .terms-reading .pm-scroll-label{transition:opacity .12s ease}
}
@media(forced-colors:active){
 .ds .product-auth-sheet .auth-sheet .terms-page>.segmented>button.active{border:2px solid Highlight}
 .ds .product-auth-sheet .auth-sheet .terms-page>.check-row input[aria-invalid=true]{border-color:Highlight}
}
`;
