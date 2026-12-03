/** Mounted by the regular account sheet, direct product pages and QA previews. */
export function installAccountFeedback(win=window){
  if(win.ORDER_ACCOUNT_FEEDBACK)return win.ORDER_ACCOUNT_FEEDBACK;
  const deadlines=new WeakMap();
  const expiry=value=>typeof value==='number'?value:Date.parse(value||'');
  function bindOtp(root,api){
    const perform=api.performAction;
    api.performAction=async(action,detail)=>{
      if(action!=='verify-otp')return perform?.(action,detail);
      let result;
      try{result=await perform?.(action,detail);}catch{result={confirmed:false};}
      if(!detail.signal?.aborted&&result?.confirmed!==true){
        const status=root.querySelector('.otp-action-status');
        if(status){
          if(['OTP_INVALID','INVALID_OTP'].includes(result?.error))status.textContent='인증번호가 맞지 않아요. 다시 확인해 주세요.';
          else if(result?.error==='OTP_EXPIRED')status.textContent='인증번호가 만료됐어요. 다시 받아 주세요.';
          else status.textContent='인증번호를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.';
        }
      }
      return result||{confirmed:false};
    };
  }
  function mount(root,api,{screen,state,signal}={}){
    const doc=root.ownerDocument;
    if(!['otp','signup'].includes(screen)||screen==='signup'&&state!=='success')deadlines.delete(root);
    if(screen==='signup'){
      const choice=root.querySelector('[data-opt-choice]');
      if(choice&&!choice.querySelector('h2')){
        const heading=doc.createElement('h2');heading.textContent='소식을 받아보세요.';
        choice.prepend(heading);choice.setAttribute('aria-label',heading.textContent);
        const copy=choice.querySelector('p');
        if(copy)copy.textContent='계란 시세가 바뀔 때 꼭 필요한 소식만 알려드려요. 알림을 끄면 시세 변동은 직접 확인하셔야 해요. 받아보실래요?';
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
    let timer=null,resetTimer=null,busy=false,expired=state==='expired';
    let deadline=deadlines.get(root)??(meta.dataset.otpExpiresAt?Number(meta.dataset.otpExpiresAt):expiry(api.authState?.otpExpiresAt));
    const receiptState=state==='resent'&&api.reviewScenario===true,previewSending=state==='sending'&&api.reviewScenario===true;
    meta.dataset.resendControls='';button.className='signup-mail-resend';button.dataset.action='resend';clock.setAttribute('role','timer');
    const status=doc.createElement('span');status.className='otp-action-status';status.setAttribute('role','status');meta.append(status);
    function present(phase){
      button.dataset.resendState=phase;
      button.textContent=phase==='done'?'재전송 완료':phase==='loading'?'다시 보내는 중…':'인증번호 다시 받기';
      button.setAttribute('aria-label',button.textContent);button.setAttribute('aria-busy',String(phase==='loading'));
      button.disabled=phase==='loading'||receiptState;
    }
    function tick(){
      win.clearTimeout(timer);if(signal?.aborted)return;
      if(!Number.isFinite(deadline)){clock.textContent='받은 메일에서 만료 시간을 확인해 주세요.';return;}
      const sec=Math.max(0,Math.ceil((deadline-win.Date.now())/1000));
      clock.textContent=String(Math.floor(sec/60)).padStart(2,'0')+'분 '+String(sec%60).padStart(2,'0')+'초'+(sec?' 후 인증번호가 만료돼요':'');
      if(sec){timer=win.setTimeout(tick,1000);return;}
      expired=true;for(const field of fields){field.disabled=true;field.setAttribute('aria-invalid','true');}
      if(verify)verify.disabled=true;if(!signup)status.textContent='인증번호가 만료됐어요. 다시 받아 주세요.';
    }
    if(expired)deadline=0;
    if(Number.isFinite(deadline)&&!api.reviewScenario)deadlines.set(root,deadline);
    present(receiptState?'done':previewSending?'loading':'idle');tick();
    if(previewSending&&verify)verify.disabled=true;
    async function resend(event){
      event.stopImmediatePropagation();event.preventDefault();
      if(busy||signal?.aborted||button.disabled||verify?.getAttribute('aria-busy')==='true')return;
      busy=true;win.clearTimeout(resetTimer);present('loading');status.textContent='';
      const verifyDisabled=verify?.disabled;if(verify)verify.disabled=true;
      let accepted=false;
      try{
        const receipt=await api.performAction?.('resend',{root,button,signal});
        if(signal?.aborted)return;
        const until=expiry(receipt?.otpExpiresAt??receipt?.expiresAt);
        if(receipt?.confirmed!==true||!Number.isFinite(until)||until<=win.Date.now())throw Error('OTP_RESEND_UNCONFIRMED');
        accepted=true;deadline=until;deadlines.set(root,until);present('done');status.textContent='새 인증번호를 이메일로 보냈어요.';
        resetTimer=win.setTimeout(()=>present('idle'),2400);
        for(const field of fields){field.disabled=false;field.setAttribute('aria-invalid','false');}
        root.querySelector('.otp-wrap')?.classList.remove('is-error','is-shaking');
        const old=root.querySelector('[data-otp-feedback]');if(old)old.hidden=true;
        if(verify)verify.disabled=false;
        clock.classList.remove('danger');clock.classList.add('blue');expired=false;tick();
      }catch{
        if(!signal?.aborted){status.textContent='인증번호를 다시 보내지 못했어요. 다시 시도해 주세요.';present('idle');}
      }finally{
        busy=false;if(!signal?.aborted&&verify&&!accepted)verify.disabled=expired||verifyDisabled;
      }
    }
    button.addEventListener('click',resend,{capture:true,signal});
    signal?.addEventListener('abort',()=>{win.clearTimeout(timer);win.clearTimeout(resetTimer);},{once:true});
  }
  return win.ORDER_ACCOUNT_FEEDBACK={mount,bindOtp};
}

export const accountFeedbackCss=`
.ds [data-resend-controls]{display:flex!important;flex-direction:column;align-items:center!important;justify-content:center!important;gap:8px!important;text-align:center}
.ds [data-resend-controls] button.signup-mail-resend{display:inline-flex;align-items:center;justify-content:center;width:auto;min-width:0;height:auto;min-height:36px;padding:4px 10px;border:0;border-radius:8px;background:transparent;color:#3154ba;font:inherit;font-size:13px;text-decoration:none;cursor:pointer}
.ds [data-resend-controls] button[data-resend-state=done]{color:#17634a;background:#e9f5ee}
.ds [data-resend-controls] button[data-resend-state=loading]{color:#526176;background:#f1f3f6}
.ds .otp-action-status{font-size:13px;line-height:1.5}.ds .otp-action-status:empty{display:none}
.ds [data-opt-choice] h2{grid-column:1/-1;margin:0;font-size:18px;line-height:1.4}
.ds .terms-page>.segmented>button.terms-invalid{background:#20272b;color:#fff}
`;
export function accountFeedbackRuntime(source){
  return source.replace("if(clock&&s!=='expired')runDeadline","if(clock&&!w.ORDER_ACCOUNT_FEEDBACK&&s!=='expired')runDeadline")
    .replace("const clearError=()=>{if(s==='expired')return;","const clearError=()=>{if(fields.every(input=>input.disabled))return;")
    .replace("check=root.querySelector('[name=terms-check]');","check=root.querySelector('[name=terms-check]');root.dataset.termsContext=session?'consent':'read';");
}
