// A QA enrollment belongs to the signed-in reviewer, never the displayed
// example account or the customer recovery service. Keep offline and saved
// snapshots inert. Nothing starts a system prompt from a status read.
export function createQaRecoveryClient(win){
  const url=new URL(win.location.href),params=url.searchParams;
  const config=JSON.parse(win.document.getElementById('order-app-config')?.textContent||'null');
  if(!config||config.accountRun||config.inspection?.version==='recorded'||!/^\/ia\/?$/.test(url.pathname)||
     params.get('view')!=='research-r3'||(params.has('version')&&params.get('version')!=='current')||
     (params.has('build')&&params.get('build')!==config.build)||params.has('labRun')||
     typeof win.ORDER_RECOVERY_IDENTITY!=='function')return null;
  const mobile=win.ORDER_RECOVERY_DEVICE().mobile;
  async function open(signal){
    const ctor=win.PublicKeyCredential,credentials=win.navigator.credentials;
    const unsupported=()=>new win.DOMException('PLATFORM_UNAVAILABLE','NotSupportedError');
    if(!ctor||!credentials||!win.isSecureContext)throw unsupported();
    if(mobile&&!await ctor.isUserVerifyingPlatformAuthenticatorAvailable?.())throw unsupported();
    signal?.throwIfAborted();
    let csrf;
    // Bind one abort signal to both operations and every HTTP request. Reuse
    // the canonical browser codec, while restricting the QA transport.
    const client=win.ORDER_RECOVERY_IDENTITY({
      window:{atob:win.atob.bind(win),btoa:win.btoa.bind(win),PublicKeyCredential:ctor,navigator:{credentials:{
        create:options=>credentials.create({...options,signal}),
        get:options=>credentials.get({...options,signal})
      }}},
      fetcher:(path,options)=>{
        const suffix=/^\/api\/ia\/account-recovery\/identity\/(status|passkey\/(?:register|recover)\/(?:options|verify))$/.exec(path)?.[1];
        if(!suffix||(!csrf&&suffix!=='status'))throw Error('QA_DEVICE_UNAVAILABLE');
        const headers={...options.headers};
        if(csrf)headers['X-IA-CSRF']=csrf;
        return win.fetch('/api/ia/qa-device/'+suffix,{...options,headers,signal,redirect:'error'});
      }
    });
    const status=await client.getStatus();
    csrf=status.csrf;
    if(!csrf||status.passkey!==true||status.canRegister!==true||typeof status.registered!=='boolean')throw Error('QA_DEVICE_UNAVAILABLE');
    return {client,registered:status.registered};
  }
  return {
    async getStatus({signal}={}){return {registered:(await open(signal)).registered};},
    async registerPasskey({signal}={}){return (await open(signal)).client.registerPasskey({signal});},
    async recoverPasskey({signal}={}){
      const {client,registered}=await open(signal);
      if(!registered)throw Error('NO_DEVICE');
      return client.recoverPasskey();
    }
  };
}

// QA states are presentation only. Never start a credential ceremony on mount,
// or treat a preview, a cancelled prompt or an unverified response as success.
export async function mountResearchRegistration(container,{adapter,signal,reviewState}={}){
  const doc=container.ownerDocument,win=doc.defaultView;
  const live=()=>container.isConnected&&!signal?.aborted;
  if(!live()||container.querySelector('[data-recovery-registration]'))return;
  const preview=Boolean(adapter?.fixture||adapter?.context?.mode==='lab');
  const method=win.ORDER_RECOVERY_DEVICE();
  if(preview&&win.ORDER_QUICK_PIN){
    win.ORDER_QUICK_PIN(container,{signal,reviewState,offline:adapter.context?.mode==='lab'});
    if(!method.mobile||reviewState!=='ready')return;
  }
  const states=['ready','pending','registered','failed','unavailable'];
  if(preview&&!states.includes(reviewState))return;
  let client,state;
  if(preview){
    state=reviewState;
    if(reviewState==='ready'&&adapter?.context?.mode!=='lab')client=win.ORDER_QA_DEVICE?.();
  }
  else{
    if(reviewState!=null||typeof win.ORDER_RECOVERY_IDENTITY!=='function')return;
    client=win.ORDER_RECOVERY_IDENTITY();
    let info;
    try{info=await client.getStatus();}catch{return;}
    if(!live()||container.querySelector('[data-recovery-registration]'))return;
    if(info?.canRegister!==true){
      if(typeof info?.registered!=='boolean')return;
      state='unavailable';
    }else state=info.registered===true?'registered':'ready';
  }
  const block=doc.createElement('section'),note=doc.createElement('p'),heading=doc.createElement('strong');
  const control=doc.createElement('button'),art=doc.createElement('span');
  block.className='recovery-enrolment';
  heading.textContent=method.label;
  art.innerHTML=method.icon;
  note.setAttribute('role','status');
  control.type='button';control.dataset.action='register-recovery-passkey';
  block.append(art,heading,note,control);
  function paint(next,message){
    state=block.dataset.recoveryRegistration=next;
    control.disabled=next==='pending'||next==='unavailable';
    control.setAttribute('aria-busy',String(next==='pending'));
    control.textContent=({ready:method.label+' 등록',pending:'확인 중',registered:'추가 등록',failed:'다시 시도',unavailable:'등록할 수 없음'})[next];
    note.textContent=message||({
      ready:'가입한 이메일을 잊었을 때 본인을 확인할 수 있어요.',
      pending:'기기에서 본인 확인을 완료해 주세요.',
      registered:'계정에 등록된 인증 수단이 있어요.',
      failed:'등록을 마치지 못했어요. 다시 시도해 주세요.',
      unavailable:'이 기기에서는 사용할 수 없어요. 다른 기기에서 시도해 주세요.'
    })[next];
  }
  paint(state);
  container.append(block);
  if(preview&&client){
    client.getStatus({signal}).then(value=>{
      if(live()&&block.isConnected&&state==='ready'&&value.registered)paint('registered');
    }).catch(error=>{
      if(live()&&block.isConnected&&state==='ready'&&error.name==='NotSupportedError')paint('unavailable');
    });
  }
  control.addEventListener('click',async event=>{
    if(control.disabled||!live())return;
    if(preview&&client&&!event.isTrusted)return;
    if(preview&&!client){
      const before=state;
      paint('pending');
      // Only a dedicated preview may render a preselected outcome.
      win.setTimeout(()=>{if(live()&&block.isConnected)paint(before,'지금은 등록할 수 없어요.');},900);
      return;
    }
    paint('pending');
    try{
      const result=await client.registerPasskey({signal});
      if(!live()||!block.isConnected)return;
      if(result?.registered===true)paint('registered',method.subject+' 등록했어요.');
      else paint('failed','등록을 확인하지 못했어요. 다시 시도해 주세요.');
    }catch(error){
      if(!live()||!block.isConnected)return;
      if(error.name==='InvalidStateError')paint('failed','이미 등록된 인증 수단이에요. 다른 인증 수단을 선택해 주세요.');
      else if(error.name==='NotAllowedError'||error.name==='AbortError')paint('failed','등록을 취소했거나 시간이 지났어요.');
      else if(error.status===429)paint('failed','시도 횟수를 초과했어요. 잠시 후 다시 시도해 주세요.');
      else if(error.name==='NotSupportedError')paint('unavailable');
      else paint('failed');
    }
  },signal?{signal}:undefined);
}
