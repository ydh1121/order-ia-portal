/** Mounted by the regular account sheet, direct product pages and QA previews. */
export function installAccountFeedback(win=window){
  if(win.ORDER_ACCOUNT_FEEDBACK)return win.ORDER_ACCOUNT_FEEDBACK;
  // Keep only timestamps, scoped to the current sheet. The signup receipt
  // and recovery confirmation may precede opening the actual input screen.
  const receipts=new WeakMap(),cooldown=60000;
  const expiry=value=>typeof value==='number'?value:Date.parse(value||'');
  function issued(root,result){
    if(result?.confirmed!==true)return;
    const deadline=expiry(result.otpExpiresAt??result.expiresAt);
    const retryAt=Math.max(win.Date.now()+cooldown,expiry(result.retryAt)||0);
    receipts.set(root,{deadline,retryAt});
  }
  const notices=new WeakMap();
  function toast(root,message,signal){
    notices.get(root)?.();
    const el=root.ownerDocument.createElement('div');
    el.className='account-toast';el.setAttribute('role','status');el.setAttribute('aria-live','polite');
    root.append(el);el.textContent=message;
    const timer=win.setTimeout(close,3200);
    function close(){
      win.clearTimeout(timer);el.remove();notices.delete(root);
      signal?.removeEventListener('abort',close);
    }
    signal?.addEventListener('abort',close,{once:true});
    notices.set(root,close);
  }
  function bindOtp(root,api){
    const perform=api.performAction;
    api.performAction=async(action,detail)=>{
      if(action!=='verify-otp')return perform?.(action,detail);
      let result;
      try{result=await perform?.(action,detail);}catch{result={confirmed:false};}
      if(!detail.signal?.aborted&&result?.confirmed!==true){
        detail.button.dispatchEvent(new win.CustomEvent('otp-rejected',{detail:result?.error}));
      }
      return result||{confirmed:false};
    };
  }
  function mount(root,api,{screen,state,signal}={}){
    const doc=root.ownerDocument;
    if(screen!=='otp'&&!(screen==='signup'&&state==='success')&&!(screen==='password'&&state==='sent-code'))receipts.delete(root);
    if(screen==='signup'){
      const choice=root.querySelector('[data-opt-choice]');
      if(choice&&!choice.querySelector('h2')){
        const heading=doc.createElement('h2');heading.textContent='소식을 받아보세요';
        const media=choice.querySelector('.notice-image')||doc.createElement('div');media.className='notice-image';media.setAttribute('aria-hidden','true');
        if(!media.firstChild)media.innerHTML=win.QAUI?.icon?.('bell',46)||'';
        choice.prepend(heading,media);choice.setAttribute('aria-label',heading.textContent);
        const copy=choice.querySelector('p');
        if(copy)copy.replaceChildren('계란 시세가 바뀌거나 ',doc.createElement('br'),'꼭 필요한 소식만 알려드려요.');
      }
      if(choice&&state==='notices'&&api.reviewScenario===true)choice.hidden=false;
    }
    if(screen==='terms'&&root.dataset.termsContext!=='consent'){
      for(const control of root.querySelectorAll('.terms-page>.check-row,.terms-page>.bottom-actions'))control.remove();
    }
    const signup=screen==='signup'&&state==='success';
    if(screen!=='otp'&&!signup)return;
    const meta=root.querySelector(signup?'.empty>p':'.otp-meta');
    if(!meta)return;
    let button=meta.querySelector('[data-action=resend],.signup-mail-resend');
    let clock=meta.querySelector('[data-otp-clock],.auth-expiry-time');
    if(signup&&!button){
      button=doc.createElement('button');button.type='button';
      clock=doc.createElement('span');clock.className='auth-expiry-time';
      meta.replaceChildren(clock,button);
    }
    if(!button||!clock)return;
    const fields=[...root.querySelectorAll('.otp-digit')],verify=root.querySelector('[data-action=verify-otp]');
    const wrap=root.querySelector('.otp-wrap'),feedback=root.querySelector('[data-otp-feedback]');
    const prior=receipts.get(root),preview=api.reviewScenario===true;
    let timer,busy=false,verifying=false,expired=state==='expired';
    let deadline=expired?0:Number.isFinite(prior?.deadline)?prior.deadline:
      meta.dataset.otpExpiresAt?Number(meta.dataset.otpExpiresAt):expiry(api.authState?.otpExpiresAt);
    let retryAt=preview&&['sending','resent'].includes(state)?win.Date.now()+cooldown:prior?.retryAt||0;
    meta.dataset.resendControls='';button.className='signup-mail-resend';button.dataset.action='resend';clock.setAttribute('role','timer');
    const status=doc.createElement('span');status.className='otp-action-status';status.setAttribute('role','status');meta.append(status);
    const expiredText='인증번호가 만료됐어요',sentText='새 인증번호를 이메일로 보냈어요.';
    if(preview&&state==='resent')status.textContent=sentText;
    if(state==='error'&&feedback)status.textContent=feedback.textContent;
    function tick(){
      win.clearTimeout(timer);if(signal?.aborted)return;
      const now=win.Date.now(),remaining=Math.max(0,Math.ceil((retryAt-now)/1000));
      const seconds=Number.isFinite(deadline)?Math.max(0,Math.ceil((deadline-now)/1000)):null;
      if(seconds===null)clock.textContent='받은 메일에서 만료 시간을 확인해 주세요.';
      else if(seconds)clock.textContent=String(Math.floor(seconds/60)).padStart(2,'0')+'분 '+String(seconds%60).padStart(2,'0')+'초 후 인증번호가 만료돼요';
      else{
        clock.textContent=expiredText;expired=true;
        if(!verifying){
          for(const field of fields){field.disabled=true;field.setAttribute('aria-invalid','true');}
          if(verify)verify.disabled=true;
          if(status.textContent===sentText||status.textContent===feedback?.textContent)status.textContent='';
          if(feedback){feedback.hidden=false;feedback.textContent=expiredText;}
        }
      }
      button.dataset.resendState=remaining?'cooldown':'idle';
      const label=remaining?'인증번호 재전송 · '+remaining+'초':'인증번호 재전송';
      if(button.textContent!==label)button.textContent=label;
      button.setAttribute('aria-busy',String(busy));button.disabled=busy||verifying||remaining>0;
      if(seconds||remaining)timer=win.setTimeout(tick,1000);
    }
    function lock(value){
      for(const field of fields)field.readOnly=value;
      if(verify)verify.disabled=value||expired;
    }
    if(verify&&wrap){
      // Reuse the sealed auth handler, including its challenge check and
      // confirmed-only navigation. Users submit simply by entering six digits.
      verify.hidden=true;verify.closest('.bottom-actions').hidden=true;
      const complete=()=>fields.every(input=>/^\d$/.test(input.value));
      const last=fields.at(-1);
      let lastDigit=last.value;
      function guard(event){
        const input=event.target,index=fields.indexOf(input);
        if(index<0||event.isComposing||event.type==='keydown'&&event.key!=='Backspace')return;
        const back=event.key==='Backspace'||event.inputType==='deleteContentBackward';
        const single=event.type==='paste'?event.clipboardData?.getData('text')?.replace(/\D/g,'').length===1:
          event.inputType==='insertText'&&event.data?.length===1;
        const extra=input===last&&lastDigit&&single;
        if(!expired&&!busy&&!verifying&&!extra&&!back)return;
        event.preventDefault();event.stopImmediatePropagation();
        if(extra&&event.type==='input')input.value=lastDigit;
        if(expired||busy||verifying||!back||event.type==='input')return;
        const target=input.value?input:fields[index-1];
        if(!target)return;
        target.focus({preventScroll:true});target.value='';
        target.dispatchEvent(new win.InputEvent('input',{bubbles:true,inputType:'deleteContent'}));
      }
      for(const name of ['keydown','beforeinput','paste','input'])wrap.addEventListener(name,guard,{capture:true,signal});
      const edited=event=>{
        if(!fields.includes(event.target)||event.isComposing||expired||busy||verifying)return;
        lastDigit=last.value;status.textContent='';
        if(complete()&&!verify.disabled)verify.click();
      };
      for(const name of ['input','paste','compositionend'])wrap.addEventListener(name,edited,{signal});
      verify.addEventListener('click',event=>{
        if(expired||busy||verifying){event.stopImmediatePropagation();return;}
        if(!complete())return;
        verifying=true;wrap.setAttribute('aria-busy','true');button.disabled=true;
        for(const field of fields)field.readOnly=true;
      },{signal});
      verify.addEventListener('otp-rejected',event=>{
        verifying=false;wrap.removeAttribute('aria-busy');lock(false);
        if(event.detail==='OTP_EXPIRED')deadline=0;
        tick();
        if(expired){status.textContent='';return;}
        status.textContent=['OTP_INVALID','INVALID_OTP'].includes(event.detail)?
          '인증번호가 맞지 않아요. 다시 확인해 주세요.':'인증번호를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.';
        for(const field of fields)field.setAttribute('aria-invalid','true');
        if(feedback){feedback.hidden=false;feedback.textContent=status.textContent;}
        wrap.classList.add('is-error');
        if(!api.reduced?.())win.QAUI?.shake(wrap);
      },{signal});
    }
    async function resend(event){
      event.stopImmediatePropagation();event.preventDefault();
      if(busy||verifying||signal?.aborted||button.disabled||retryAt>win.Date.now())return;
      notices.get(root)?.();
      busy=true;retryAt=win.Date.now()+cooldown;status.textContent='';lock(true);tick();
      let receipt;
      try{
        receipt=await api.performAction?.('resend',{root,button,signal});
        if(signal?.aborted)return;
        const until=expiry(receipt?.otpExpiresAt??receipt?.expiresAt);
        if(receipt?.confirmed!==true||!Number.isFinite(until)||until<=win.Date.now())throw Error('OTP_RESEND_UNCONFIRMED');
        deadline=until;retryAt=Math.max(retryAt,expiry(receipt.retryAt)||0);receipts.set(root,{deadline,retryAt});
        expired=false;status.textContent=sentText;
        for(const field of fields){field.disabled=false;field.setAttribute('aria-invalid','false');}
        wrap?.classList.remove('is-error','is-shaking');
        if(feedback)feedback.hidden=true;
      }catch{
        if(!signal?.aborted){
          retryAt=expiry(receipt?.retryAt)||0;
          const message='인증번호를 다시 보내지 못했어요. 다시 시도해 주세요.';
          if(signup)toast(root,message,signal);else status.textContent=message;
        }
      }finally{
        busy=false;if(!signal?.aborted){lock(false);tick();}
      }
    }
    tick();
    button.addEventListener('click',resend,{capture:true,signal});
    signal?.addEventListener('abort',()=>win.clearTimeout(timer),{once:true});
  }
  return win.ORDER_ACCOUNT_FEEDBACK={mount,bindOtp,issued,toast};
}

export const accountFeedbackCss=`
.ds [data-resend-controls]{display:flex!important;flex-direction:column;align-items:center!important;justify-content:center!important;gap:10px!important;text-align:center}
.ds [data-resend-controls] [role=timer]{color:#111!important;font-variant-numeric:tabular-nums}
.ds [data-resend-controls] button.signup-mail-resend{display:inline-flex;align-items:center;justify-content:center;width:100%;min-width:0;height:auto;min-height:50px;margin-top:12px;padding:10px 16px;border:0;border-radius:14px;background:#e8f0ff;color:#2357c8;font:inherit;font-size:16px;font-weight:600;font-variant-numeric:tabular-nums;text-decoration:none;cursor:pointer}
.ds [data-resend-controls] button.signup-mail-resend:disabled{color:#526176;background:#f1f3f6;opacity:1;cursor:default}
.ds .otp-meta[data-resend-controls] button.signup-mail-resend:not(:disabled){background:#191f28;color:#fff}
.ds .signup-mail-info[data-resend-controls] button.signup-mail-resend{width:auto;min-height:40px;padding:8px 16px;margin:2px 0 0;border-radius:11px;background:#f0f2f4;color:#414c5b;font-size:14px}
.ds .signup-mail-info[data-resend-controls] button.signup-mail-resend:disabled{background:#f5f6f8;color:#687380}
.ds .account-toast{position:fixed;z-index:1001;inset:auto auto calc(20px + env(safe-area-inset-bottom)) 50%;translate:-50% 0;width:max-content;max-width:calc(100% - 40px);box-sizing:border-box;padding:13px 17px;pointer-events:none;border-radius:14px;background:#20272b;color:white;font-size:14px;line-height:1.5;text-align:center;word-break:keep-all;box-shadow:0 6px 24px #12182422}
@media(prefers-reduced-motion:no-preference){.ds .account-toast{animation:account-toast-in 180ms ease-out}}
@keyframes account-toast-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.ds .otp-wrap .otp-digit::selection{background:transparent}
.ds .otp-wrap:not([aria-busy]) .otp-digit:focus{outline:none!important;box-shadow:inset 0 0 0 2.5px #2765ed!important;caret-color:#1a50c4!important}
.ds .otp-wrap:not(.is-error) .otp-digit:focus{background-color:#f2f4f6}
.ds .otp-wrap[aria-busy] .otp-digit{caret-color:transparent;box-shadow:none!important;outline:none!important}
.ds .otp-wrap~.bottom-actions[hidden]{display:none!important}
.ds .otp-wrap.is-error~.otp-meta .otp-action-status{order:-1;color:var(--danger,#d33443)}
@media(forced-colors:active){.ds .otp-wrap:not([aria-busy]) .otp-digit:focus{outline:2px solid Highlight!important}}
.ds .otp-action-status{font-size:13px;line-height:1.5}.ds .otp-action-status:empty{display:none}
.ds [data-opt-choice] h2{grid-column:1/-1;margin:0;font-size:18px;line-height:1.4}
.ds .terms-page>.segmented>button.terms-invalid{background:#20272b;color:#fff}
`;
export function accountFeedbackRuntime(source){
  return source.replace("if(clock&&s!=='expired')runDeadline","if(clock&&!w.ORDER_ACCOUNT_FEEDBACK&&s!=='expired')runDeadline")
    .replace("const clearError=()=>{if(s==='expired')return;","const clearError=()=>{if(fields.every(input=>input.disabled))return;")
    .replace("check=root.querySelector('[name=terms-check]');","check=root.querySelector('[name=terms-check]');root.dataset.termsContext=session?'consent':'read';");
}
