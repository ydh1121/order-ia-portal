import {mountResearchRegistration,createQaRecoveryClient} from './recovery-registration.mjs';
import {mountRecoveryRegistration} from '../product-ui/account-recovery.mjs';
import {createAccountViews,linkStrength} from '../order-engine/browser/account-access.mjs';
import {browserFunction} from '../browser-source.mjs';
import {revealSheetField} from '../order-engine/browser/bottom-sheet.mjs';
import {installResearchAuthPolish} from './auth-polish.mjs';
import {installResearchAuthMotion} from './auth-motion.mjs';
import {signupSource} from './auth-signup.mjs';
import {authProviderVectors} from './auth-provider-assets.mjs';

// The native hint, floating hint and inline errors share the placeholder slot.
// Strip sentence endings only in that slot, preserving dates, domains, actual
// field values and punctuation in help text or toasts.
export function researchLoginMessageSource(source){
  const replace=(from,to)=>{
    if(source.split(from).length!==2)throw Error('RESEARCH_LOGIN_MESSAGE_SOURCE_CHANGED');
    source=source.replace(from,()=>to);
  };
  replace("const field=(label,name,placeholder='',opts={})=>{",String.raw`const fieldCopy=value=>typeof value==='string'?value.replace(/([가-힣])\.$/u,'$1'):value;
  const field=(label,name,placeholder='',opts={})=>{
    if(opts.error)opts={...opts,error:fieldCopy(opts.error)};`);
  replace("const hint=isEmail?'my@order.ooo':placeholder||label;", "const hint=isEmail?'my@order.ooo':fieldCopy(placeholder||label);");
  replace("function setFieldError(input,message='') {","function setFieldError(input,message='') {\n    message=fieldCopy(message);");
  replace('errorTimers.delete(input);\n    }, 1800);',"errorTimers.delete(input);\n    }, input.closest('[data-auth-screen=login]')?5000:1800);");
  return source;
}

/** The ordinary product sheet keeps its guarded entry. An explicitly selected
 * QA scenario may display an authored response state without sending an email
 * or claiming that an authentication provider accepted an operation. */
export function researchAuthSheetSource(source){
  const entryGuard=/if\s*\(\s*\[\s*(['"])success\1\s*,\s*\1verified\1\s*,\s*\1sent\1\s*,\s*\1complete\1\s*,\s*\1loading\1\s*,\s*\1sending\1\s*\]\s*\.includes\(entry\)\s*\)\s*return false;/g;
  if([...source.matchAll(entryGuard)].length!==1)throw Error('RESEARCH_AUTH_SHEET_SOURCE_CHANGED');
  // The regular email editor uses a text control for its selection/IME model.
  // Keep the authored message, timer and focus path, using that editor's parser
  // instead of the native email-only validity flag that no longer applies.
  const emailValidity='input.validity.typeMismatch';
  if(source.split(emailValidity).length!==2)throw Error('RESEARCH_AUTH_EMAIL_SOURCE_CHANGED');
  const replaceOne=(text,from,to)=>{
    if(text.split(from).length!==2)throw Error('RESEARCH_AUTH_PRESENTATION_SOURCE_CHANGED: '+from.slice(0,90));
    return text.replace(from,to);
  };
  const replaceSyntax=(text,from,to)=>{
    if([...text.matchAll(from)].length!==1)throw Error('RESEARCH_AUTH_PRESENTATION_SOURCE_CHANGED: '+from.source.slice(0,90));
    return text.replace(from,to);
  };
  let result=source.replace(entryGuard,match=>match.replace(/if\s*\(/,'if(!api.reviewScenario&&'))
    .replace(emailValidity,'!w.OrderEmail.parse(input.value).valid');
  // Preserve the sealed product adapter. Only the research build exposes
  // these additional view states and device-specific system prompts.
  result=replaceOne(result,browserFunction(mountRecoveryRegistration),()=>browserFunction(mountResearchRegistration));
  // Reuse the approved request and receipt markup without letting an ordinary
  // entry point open a delivery receipt before a successful provider response.
  result=replaceSyntax(result,/const\s+sample\s*=\s*api\.reviewScenario\s*===\s*true\s*&&/g,
    "const sample=id==='login'&&api.reviewScenario===true&&next==='unregistered'?'empty':id==='otp'&&next==='motion'&&api.reviewScenario===true?'empty':id==='password'&&(!initial||api.reviewScenario===true)&&['lookup','lookup-passkey','lookup-passkey-success','lookup-passkey-failed','lookup-social','lookup-document','sent-code','sent-temporary'].includes(next)?(next.startsWith('lookup')?'request':'sent'):api.reviewScenario===true&&");
  // Pass the login-code purpose only for the explicit receipt CTA. Switching
  // from a review receipt to signup OTP must not inherit a login challenge.
  result=replaceSyntax(result,/render\(target,\s*value\);/g,
    "render(target,value,false,target==='otp'&&rest[0]?.variant==='login-code'?rest[0]:{});");
  const providerAssignment=/window\.ORDER_QA_PROVIDER_BUTTONS=([^\n]+);\n/g;
  const providers=[...result.matchAll(providerAssignment)];
  if(providers.length!==1)throw Error('RESEARCH_AUTH_PROVIDER_SOURCE_CHANGED');
  const providerRecords=JSON.parse(providers[0][1]);
  if(providerRecords.google?.pngSha256!=='707f430da8d0de13091baa30729a49475cd84af6b1d849b2a76aeabe0c093397')throw Error('RESEARCH_AUTH_PROVIDER_SOURCE_CHANGED');
  result=result.replace(providerAssignment,()=> 'window.ORDER_QA_PROVIDER_BUTTONS='+JSON.stringify(authProviderVectors)+';\n');
  result=replaceOne(result,"data:image/png;base64,'+ref.png+'","data:image/svg+xml;base64,'+ref.svg+'");
  // This installer crosses Function#toString in the Worker. Formatting and
  // quote choice may change under esbuild; retain one structural seam each.
  result=replaceSyntax(result,/disposeShared\s*=\s*null\s*,\s*viewEpoch\s*=\s*0/g,'disposeShared=null,disposePolish=null,viewEpoch=0');
  result=replaceSyntax(result,/function\s+clearView\s*\(\s*\)\s*\{\s*viewEpoch\s*\+\+\s*;/g,'function clearView(){viewEpoch++;disposePolish?.();disposePolish=null;');
  result=replaceSyntax(result,/const\s+viewApi\s*=\s*\{\s*\.\.\.api\s*,\s*screen\s*:\s*id\s*,/g,"const viewApi={...api,authState:window.ORDER_RESEARCH_AUTH_POLISH.state(api,id,next),performAction:typeof api.performAction==='function'?(...args)=>window.ORDER_RESEARCH_AUTH_POLISH.performAction(api,holder,...args):undefined,screen:id,");
  // Keep the mobile keyboard closed until a field is tapped.
  result=replaceOne(result,'if(pendingFocus&&interactive(api))',`if(['[name=email]','[name=new-password]','.otp-digit'].includes(pendingFocus)&&w.ORDER_RESEARCH_AUTH_POLISH.touchEntry())return;
    if(pendingFocus&&interactive(api))`);
  result=replaceOne(result,"sheet.querySelector('input,button')?.focus({preventScroll:true});",
    "(w.ORDER_RESEARCH_AUTH_POLISH.touchEntry()?sheet:sheet.querySelector('input,button'))?.focus({preventScroll:true});");
  result=replaceSyntax(result,/namespace\s*\(\s*scene\s*,\s*id\s*\)\s*;/g,'namespace(scene,id);disposePolish=window.ORDER_RESEARCH_AUTH_POLISH.mount(holder,viewApi);');
  // Match the company sheet. Keep the same fully visible dim when switching
  // from company details to a policy, or between account panels.
  result=replaceSyntax(result,/shade\?\.set\(\s*true\s*,\s*\{\s*immediate:\s*reduced\(\),\s*duration:\s*300,\s*from:\s*0\s*\}\s*\)/g,
    "shade?.set(true,{immediate:true})");
  result=replaceOne(result,"if(!signal?.aborted&&result?.confirmed===true)callback?.();","if(!signal?.aborted&&result?.confirmed===true)return w.ORDER_RESEARCH_AUTH_POLISH.finish(btn,callback,signal);");
  // The archived login has its own dismissal. Keep its completion and use
  // the same motion provider as the surrounding account and company sheets.
  result=replaceOne(result,`flight=sheet.animate([{transform:from,filter:'blur(0px)'},{transform:'translateY(105%)',filter:'blur(2px)'}],{duration:350,easing:'cubic-bezier(.22,1,.36,1)',fill:'forwards'});
      fadeDim(false,{duration:280});`,`const spec=w.ORDER_AUTH_SHEET.sheetMotionSpec('login',false,from);
      flight=sheet.animate(spec.frames,spec.timing);
      fadeDim(false,{duration:spec.dimDuration});`);
  // The signup receipt and OTP sheet share one transient failure notice.
  // A missing login challenge has its own instructions and never sends mail.
  result=replaceSyntax(result,/if\s*\(\s*signup\s*\)\s*toast\(\s*root\s*,\s*message\s*,\s*signal\s*\);\s*else\s+status\.textContent\s*=\s*message;/g,
    "if(receipt?.error!=='LOGIN_CHALLENGE_REQUIRED')toast(root,message,signal);");

  result=replaceOne(result,'비밀번호를 확인해 주세요.','비밀번호가 틀렸어요');
  result=replaceOne(result,'이메일을 확인해 주세요.','등록된 이메일 정보가 없어요');
  result=replaceOne(result,"const c=new AbortController(),session=pendingTermsSession,check=root.querySelector('[name=terms-check]');",`const c=new AbortController(),session=pendingTermsSession||(api.reviewScenario&&(s==='missing'||api.consentReview)?{checks:{required:['privacy','optional'].includes(s),privacy:s==='optional'},review:true}:null),check=root.querySelector('[name=terms-check]');
    root.dataset.termsContext=session?'consent':'read';
    if(session?.draft){session.checks.required??=session.draft.required;session.checks.privacy??=Boolean(session.draft.privacyAck);session.checks.optional??=session.draft.marketing;}`);
  result=replaceOne(result,"if(session?.draft&&interactive(api))check.checked=session.checks[s]??(s==='optional'?session.draft.marketing:session.draft.required);",
    "if(session&&interactive(api))check.checked=Boolean(session.checks[s==='missing'?'required':s]);");
  result=replaceOne(result,"if(session)session.checks[s]=check.checked;","if(session)session.checks[policyId]=check.checked;");
  result=replaceOne(result,"if(!ready)return;","if(!ready)return;if(!session){api.select('login','closed');return;}");
  result=replaceOne(result,"if(session?.draft){if(s==='optional')session.draft.marketing=check.checked;else session.draft.required=true;}",`session.checks[policyId]=check.checked;
        const missing=!session.checks.required?'required':policyId!=='required'&&!session.checks.privacy?'privacy':null;
        if(missing){
          if(missing===policyId)signupPresentation.markMissing(root,check,api);
          else {session.missing=missing;openTerms(api,session,missing);}
          return;
        }
        if(policyId!=='optional'){openTerms(api,session,policyId==='required'?'privacy':'optional');return;}
        session.draft??={email:'',password:''};
        session.draft.privacyAck=Boolean(session.checks.privacy);
        session.draft.required=true;session.draft.marketing=check.checked;session.draft.offer=!check.checked;`);
  result=replaceOne(result,"root.querySelectorAll('.terms-invalid').forEach(el=>el.classList.remove('terms-invalid'));}},{signal:c.signal});",
    `root.querySelectorAll('.terms-invalid').forEach(el=>el.classList.remove('terms-invalid'));}
      if(!ready||!session)return;session.checks[policyId]=check.checked;
      done.disabled=check.required&&!check.checked;
      if(!session.checks.required)session.checks.privacy=false;
      if(session.draft){session.draft.required=Boolean(session.checks.required);session.draft.privacyAck=Boolean(session.checks.privacy);session.draft.marketing=Boolean(session.checks.optional);}
      if(check.checked&&check.required)openTerms(api,session,policyId==='required'?'privacy':'optional');},{signal:c.signal});`);
  result=replaceOne(result,'[필수] 내용을 확인하고 동의해요','[필수] 내용을 확인하고 동의해주세요');
  result=replaceSyntax(result,/function mountMeter\(root,c,api\) \{[\s\S]*?\n  \}\n  function exitSheet\(/g,
    ()=>"function mountMeter(root,c,api){return "+browserFunction(linkStrength)+"(root,c,api,{strength,meterText,uid:key=>U.uid(key)}); }\n  function exitSheet(");
  result=result.replaceAll("meetsPasswordRule(p.value)?'':passwordRule", "meetsPasswordRule(p.value)?'':p.value&&Array.from(p.value).length<10?'비밀번호는 10자 이상 입력해 주세요.':passwordRule");
  result=result.replaceAll('영문·숫자·특수문자를 포함해 10자 이상 입력해 주세요.','영문, 숫자, 특수문자를 포함해 10자 이상 입력해 주세요.')
    .replaceAll('이메일 양식을 확인해 주세요.','이메일 양식을 확인해 주세요')
    .replaceAll('비밀번호를 한 번 더 입력해 주세요.','비밀번호를 입력해 주세요')
    .replace('계란 시세가 바뀌면 알려드려요. 시세 변동 알림을 받으실까요?','할인 행사와 이벤트에 관한 광고를 웹 푸시로 수신할 수 있습니다.');
  result=signupSource(result,replaceOne,replaceSyntax);
  // Viewing the privacy notice never grants a processing or advertising consent.
  result=replaceOne(result,"[필수] 내용을 확인하고 동의해주세요","[필수] 오더 서비스 이용약관에 동의합니다");
  result=replaceOne(result,"[선택] 소식과 혜택을 받아볼게요","[선택] 광고성 웹 푸시 수신 동의");
  result=replaceOne(result,"if(a==='open-terms')openTerms(api,{draft:captureSignup(root),checks:{}},'required');",
    `if(btn?.classList.contains('consent-details')){
        const draft=captureSignup(root);draft.returnAction=a;
        const jump=btn.dataset.section;
        openTerms(api,{draft,checks:{},jump},a==='read-privacy'?'privacy':jump?'optional':'required');
      }`);
  result=replaceOne(result,"marketing:root.querySelector('[name=marketing-consent]').checked", "adUse:root.querySelector('[name=ad-use]').checked,marketing:root.querySelector('[name=marketing-consent]').checked");
  result=replaceOne(result,"signupPresentation.rail(root,api,policyId);",
    "signupPresentation.rail(root,api,policyId);signupPresentation.policyOptions(root,session,check,policyId,c.signal);");
  result=replaceOne(result,"status.hidden=true;check.dataset.policyVersion=policy.version;",
    "signupPresentation.reader(content,policy,fixture,c.signal,session);status.hidden=true;check.dataset.policyVersion=policy.version;");
  result=replaceOne(result,"session.draft.required=true;session.draft.marketing=check.checked;",
    "session.draft.required=true;session.draft.adUse=Boolean(session.checks.adUse??session.draft.adUse);session.draft.marketing=check.checked;");
  // Replace the archived form bodies once. Only the review host owns the
  // response examples, optional notice, service calls and route transitions.
  const form=(id,render)=>{
    const pattern=new RegExp("(registry\\.push\\(\\{id:'"+id+"',[^\\n]*render\\(s,o=\\{\\}\\) \\{\\n)([\\s\\S]*?)(?=\\n  \\},mount\\(root,s,api=\\{\\}\\) \\{)",'g');
    result=replaceSyntax(result,pattern,(_,head,body)=>head+render(body));
  };
  form('login',()=>`    const body=s==='success'?'<div class="auth-layout compact"><div class="auth-complete" role="status"><span class="success-mark">'+icon('check',32)+'</span><h2>로그인했어요</h2></div></div>':accountViews.login({
      email:{value:s==='filled'?'my@order.ooo':s==='email-error'?'my.order.ooo':'',error:s==='email-error'?'이메일 양식을 확인해 주세요':''},
      password:{value:s==='filled'?EXAMPLE_PASSWORD:'',error:s==='error'?'비밀번호가 틀렸어요':''},
      warning:s==='limited'?note('시도가 많아요. 잠시 후 다시 시도해 주세요.','error'):'',
      submit:s==='loading'?spinner:s==='limited'?'잠시 후 재시도':'로그인',disabled:s==='loading'||s==='limited'
    });
    return scene(s==='loading'?frozenFixture(body):body,'로그인',{...o,sheetState:s==='closed'?'closed':'open'});`);
  form('signup',body=>{
    const notice=body.match(/<section class="consent-choice" data-opt-choice [^\n]*?<\/section>/g);
    if(notice?.length!==1)throw Error('RESEARCH_AUTH_NOTICE_SOURCE_CHANGED');
    return `    const filled=s==='filled';
    const content=s==='success'?success('이메일을 확인해 주세요','받은 메일의 인증번호와 만료 시각을 확인해 주세요. 만료되면 새 인증번호를 받을 수 있어요.','open-otp'):accountViews.signup({
      email:{value:filled?'my@order.ooo':s==='email-error'?'my.order.ooo':'',error:s==='email-error'?'이메일 양식을 확인해 주세요':''},
      password:{value:filled?EXAMPLE_PASSWORD:'',error:s==='mismatch'?'비밀번호는 10자 이상 입력해 주세요.':''},
      level:filled?strength(EXAMPLE_PASSWORD):0,agreed:filled,missing:s==='terms',optional:\`${notice[0]}\`,
      submit:s==='loading'?spinner:'이메일 인증하기',disabled:s==='loading'
    });
    return scene(s==='loading'?frozenFixture(content):content,'회원가입',o);`;
  });
  form('otp',()=>`    if(s==='verified')return scene('<div class="auth-complete" role="status"><span class="success-mark">'+icon('check')+'</span><h2>회원가입이 완료됐어요</h2></div>','회원가입 완료',o);
    return scene(accountViews.otp({
      errorId:U.uid('otp-error'),invalid:s==='error',expired:s==='expired',digits:s==='partial'?'123':'',
      pending:s==='sending',resend:s==='sending'?spinner:'인증번호 다시 받기'
    }),'인증번호 입력',o);`);
  result=replaceSyntax(result,/    const clearError=\(\)=>\{if\(fields\.every\(input=>input\.disabled\)\)return;[\s\S]*?(?=    root\.addEventListener\('click',e=>\{)/g,
    '    accountViews.bindOtp(root,fields,c.signal);\n');
  form('password',()=>`    const request=s==='request'||s==='request-error';
    const content=request?accountViews.recovery({email:{error:s==='request-error'?'이메일 양식을 확인해 주세요':'',value:s==='request-error'?'my.order.ooo':''}}):
      s==='sent'||s==='complete'?'<div data-submit-action="submit-password"><div class="sheet-title"><h1>비밀번호 재설정</h1></div>'+
      (s==='sent'?success('메일함을 확인해 주세요','가입 정보와 일치하면 재설정 안내를 보내드려요.','show-password'):success('비밀번호를 바꿨어요','새 비밀번호로 로그인해 주세요.','login'))+'</div>':
      accountViews.newPassword({
        password:{value:s==='strong'?EXAMPLE_PASSWORD:s==='weak'?'abc':''},
        level:s==='strong'?strength(EXAMPLE_PASSWORD):s==='weak'?1:0,
        confirm:{value:s==='strong'?EXAMPLE_PASSWORD:'',error:s==='error'?'입력한 비밀번호가 달라요.':''}
      });
    return scene(content,'비밀번호 재설정',o);`);
  const recover='const c=new AbortController(),dispose=commonAuthMount(root,s,api);mountMeter(root,c,api);';
  result=replaceOne(result,recover,recover+'accountViews.bindRecovery(root,c.signal);');
  result=replaceSyntax(result,/    if\(signupForm&&state!=='loading'&&!signupForm\.querySelector\('\.integrated-providers'\)\)\{\n[^\n]*\n    \}\n/g,'');
  result=replaceOne(result,String.raw`const meetsPasswordRule = value => value.length >= 10 && /[a-z]/i.test(value) && /[0-9]/.test(value) && /[^a-z0-9\s]/i.test(value);`,
    ()=>`const accountViews=(${browserFunction(createAccountViews)})({
    field,button,note,social:purpose=>social(purpose),meter:level=>meter(level),arrow:icon('next',17)
  });
  const meetsPasswordRule=accountViews.meetsPasswordRule;`);
  return 'window.ORDER_QA_DEVICE=()=>('+browserFunction(createQaRecoveryClient)+')(window);\n('+browserFunction(installResearchAuthMotion)+')(window);\n('+browserFunction(installResearchAuthPolish)+')(window,'+browserFunction(revealSheetField)+');\n'+result;
}
