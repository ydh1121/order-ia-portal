// Only the authenticated, current research build can talk to the lab.
export async function qaRequest(win,path,body,signal){
  if(!win.ORDER_QA_DEVICE?.())throw Error('OFFLINE');
  const get=async(url,opts={})=>{
    const response=await win.fetch('/api/ia/qa-device/'+url,{signal,credentials:'same-origin',redirect:'error',cache:'no-store',...opts});
    if(!response.ok)throw Object.assign(Error('REQUEST_FAILED'),{status:response.status});
    return response.headers.get('content-type')?.startsWith('image/png')?response.blob():response.json();
  };
  const {csrf}=await get('status');
  if(!csrf)throw Error('NO_SESSION');
  // For a FormData upload the browser owns the multipart boundary.
  const headers={'X-IA-CSRF':csrf};
  if(typeof body==='string')headers['Content-Type']='application/json';
  return get(path,{method:'POST',headers,body});
}
// PIN input and masked recovery results belong exclusively to the page.
// A page change aborts its network operations and clears both entry buffers.
export function mountQuickPin(container,{reviewState='ready',lookup=false,onReturn,offline=false}={}){
  const doc=container.ownerDocument,win=doc.defaultView,block=doc.createElement('section');
  const life=new win.AbortController(),signal=life.signal;
  const sample=!lookup&&!['ready','entry'].includes(reviewState);
  async function call(payload){
    if(offline||sample)throw Error('OFFLINE');
    if(lookup&&!['status','verify'].includes(payload.action))throw Error('RECOVERY_READ_ONLY');
    return qaRequest(win,'pin',JSON.stringify(payload),signal);
  }
  const active=()=>block.isConnected&&!signal.aborted;
  block.className='quick-pin';container.append(block);
  let status={},prior='',first='',epoch=0;
  const reset=()=>{
    prior=first='';epoch++;
    const input=block.querySelector('input');
    if(input)input.value='';
    block.replaceChildren();
  };
  signal.addEventListener('abort',reset,{once:true});
  const el=(tag,cls,label)=>{const n=doc.createElement(tag);n.className=cls;n.textContent=label;return n;};
  function button(name,fn,cls='secondary'){
    const n=el('button','btn '+cls,name);n.type='button';n.onclick=fn;return n;
  }
  const date=t=>new Date(t+32400000).toISOString().slice(0,10).replaceAll('-','.');
  function heading(title,detail){
    const art=el('span','pin-art','');
    art.setAttribute('aria-hidden','true');
    art.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="10" width="16" height="12" rx="4"/><path d="M7 10V7a5 5 0 0110 0v3M12 15v3"/></svg>';
    const name=el('h1','',title);
    name.tabIndex=-1;
    block.replaceChildren(art,name);
    if(detail)block.append(el('p','pin-caption',detail));
    name.focus({preventScroll:true});
  }
  function recovered(email){
    reset();block.dataset.pinState='verified';
    heading('가입한 이메일을 찾았어요');
    const address=el('strong','lookup-address',email);
    address.setAttribute('role','status');
    const actions=el('div','pin-actions','');
    actions.append(button('이메일 입력으로 돌아가기',()=>onReturn(false),'primary'));
    block.append(address,actions);
  }
  function unavailable(missing=false){
    reset();
    block.dataset.pinState=missing?'missing':'unavailable';
    heading(missing?'등록된 간편 비밀번호가 없어요':'간편 비밀번호를 확인하지 못했어요',
      lookup?'소셜 로그인이나 사업자등록증으로 가입한 이메일을 찾아보세요.':'잠시 후 다시 시도해 주세요.');
    const actions=el('div','pin-actions','');
    if(lookup)actions.append(button('다른 방법 선택',()=>onReturn(true),'primary'));
    if(!missing)actions.prepend(button('다시 시도',readStatus,lookup?'secondary':'primary'));
    block.append(actions);
  }
  function home(message=''){
    reset();
    const registered=status.registered;
    block.dataset.pinState=registered?'registered':'ready';
    heading('간편 비밀번호',registered?date(status.created)+' 등록'+(status.updated>status.created?' · '+date(status.updated)+' 변경':''):'모든 기기에서 숫자 6자리로 본인을 확인해요.');
    const actions=el('div','pin-actions','');
    if(registered)actions.append(button('삭제',()=>entry('delete')),button('변경',()=>entry('change'),'primary'));
    else actions.append(button('간편 비밀번호 등록',()=>entry('register'),'primary'));
    if(message){const n=el('p','pin-feedback',message);n.setAttribute('role','status');block.append(n);}
    block.append(actions);
  }
  function entry(action,stage='start',warning='',focus=true){
    const step=++epoch,old=stage==='start'&&['change','delete'].includes(action),again=stage==='confirm';
    const title=old?'현재 간편 비밀번호를 입력해 주세요':again?'같은 번호를 한 번 더 입력해 주세요':action==='verify'?'간편 비밀번호를 입력해 주세요':'새 간편 비밀번호를 입력해 주세요';
    block.dataset.pinState=again?'confirm':action;
    const group=el('label','pin-group',''),input=el('input','pin-input',''),cells=el('span','pin-cells','');
    input.type='password';input.inputMode='numeric';input.maxLength=6;input.autocomplete='off';
    input.setAttribute('aria-label',title);cells.setAttribute('aria-hidden','true');
    for(let i=0;i<6;i++)cells.append(el('span','',''));
    group.append(cells,input);
    heading(title,old&&action==='delete'?'삭제하려면 현재 번호 6자리를 입력해 주세요.':again?'앞에서 입력한 숫자 6자리를 다시 입력해 주세요.':action==='verify'?'숫자 6자리로 가입한 이메일을 확인해요.':'숫자 6자리를 입력해 주세요.');
    const error=el('p','pin-feedback',warning);error.setAttribute('role','alert');
    const actions=el('div','pin-actions',''),submit=button(action==='delete'?'삭제':again||action==='verify'?'확인':'다음',save,'primary');
    const cancel=button(lookup?'다른 방법 선택':'취소',lookup?()=>onReturn(true):()=>home());
    actions.append(cancel,submit);block.append(group,error,actions);
    function sync(){
      input.value=input.value.replace(/\D/g,'').slice(0,6);
      [...cells.children].forEach((c,i)=>{c.textContent=i<input.value.length?'●':'';c.classList.toggle('current',i===input.value.length);});
      submit.disabled=input.value.length!==6;
    }
    input.oninput=sync;input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();submit.click();}};
    sync();if(focus)input.focus({preventScroll:true});
    async function save(){
      if(submit.disabled||!active()||step!==epoch)return;
      const pin=input.value;input.value='';
      if(old&&action==='change'){prior=pin;return entry(action,'new');}
      if(!old&&!again&&action!=='verify'){
        if(prior===pin)return entry(action,'new','이전과 다른 번호를 사용해 주세요.');
        first=pin;return entry(action,'confirm');
      }
      if(again&&pin!==first){first='';return entry(action,'new','번호가 일치하지 않아요. 처음부터 다시 입력해 주세요.');}
      cancel.disabled=input.disabled=submit.disabled=true;submit.setAttribute('aria-busy','true');
      submit.innerHTML='<i class="pin-spin" aria-label="확인 중"></i>';
      try{
        const info=await call({action,pin,...(again?{confirm:first}:{}),...(prior?{previous:prior}:{})});
        if(step!==epoch||!active())return;
        if(action==='verify'&&/^[^@\s]{0,4}\*+@[^@\s]+$/.test(info.maskedEmail))return recovered(info.maskedEmail);
        if(action==='verify'||info.registered!==(action!=='delete')||info.registered&&!Number.isFinite(info.created))throw Error('NO_RESULT');
        status=info;home(action==='delete'?'간편 비밀번호를 삭제했어요.':action==='change'?'간편 비밀번호를 변경했어요.':'간편 비밀번호를 등록했어요.');
      }catch(e){
        if(!active()||step!==epoch)return;
        const message=e.status===429?'입력 횟수를 초과했어요. 15분 뒤 다시 시도해 주세요.':e.status===403?'기존 번호를 확인해 주세요.':e.status===409?'등록 정보가 바뀌었어요. 다시 열어 주세요.':'지금은 인증을 완료할 수 없어요. 잠시 후 다시 시도해 주세요.';
        if(lookup)entry('verify','start',message,false);
        else home(message);
      }
    }
  }
  function pending(){
    reset();block.dataset.pinState='pending';
    heading('간편 비밀번호',lookup?'가입한 이메일을 확인해요.':'모든 기기에서 숫자 6자리로 본인을 확인해요.');
    const actions=el('div','pin-actions',''),busy=button('',null,'primary');
    busy.disabled=true;busy.setAttribute('aria-busy','true');
    busy.innerHTML='<i class="pin-spin" aria-label="확인 중"></i>';
    actions.append(busy);block.append(actions);
  }
  async function readStatus(){
    pending();
    const step=epoch;
    try{
      const value=await call({action:'status'});
      if(!active()||step!==epoch)return;
      if(typeof value.registered!=='boolean')throw Error('NO_RESULT');
      // Never fall through to management, including empty, pending and
      // failed responses. Recovery only verifies a previously enrolled PIN.
      if(lookup)return value.registered?entry('verify','start','',false):unavailable(true);
      if(value.registered&&(!Number.isFinite(value.created)||!Number.isFinite(value.updated)))throw Error('NO_RESULT');
      status=value;home();
    }catch{if(active()&&step===epoch)unavailable();}
  }
  // Only the explicit QA outcome examples supply a preselected result.
  if(lookup&&reviewState==='lookup-passkey-success')recovered('or***@example.com');
  else if(lookup&&reviewState==='lookup-passkey-failed')unavailable();
  else if(lookup)readStatus();
  else{
    if(['registered','change','delete'].includes(reviewState))status={registered:true,created:Date.UTC(2026,11,22),updated:Date.UTC(2026,11,22)};
    if(reviewState==='entry')entry('register','start','',false);
    else if(reviewState==='confirm')entry('register','confirm','',false);
    else if(reviewState==='mismatch')entry('register','new','번호가 일치하지 않아요. 다시 입력해 주세요.',false);
    else if(['change','delete'].includes(reviewState))entry(reviewState,'start','',false);
    else if(reviewState==='pending')pending();
    else if(reviewState==='unavailable')unavailable();
    else if(sample||offline)home(reviewState==='failed'?'번호를 확인하지 못했어요. 다시 시도해 주세요.':'');
    else readStatus();
  }
  return ()=>{life.abort();block.remove();};
}
