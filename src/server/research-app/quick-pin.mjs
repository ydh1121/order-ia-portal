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
export function installPin(win){
  win.ORDER_QUICK_PIN=(container,{reviewState='ready',signal,onVerified,offline=false}={})=>{
    const doc=container.ownerDocument,lookup=!!onVerified,block=doc.createElement('section');
    const sample=!['ready','entry','failed','unavailable'].includes(reviewState);
    const call=payload=>offline||sample?Promise.reject(Error('OFFLINE')):qaRequest(win,'pin',JSON.stringify(payload),signal);
    const active=()=>block.isConnected&&!signal?.aborted;
    block.className='quick-pin';container.append(block);
    let status={},prior='',first='',epoch=0;
    const reset=()=>{prior=first='';epoch++;block.replaceChildren();};
    signal?.addEventListener('abort',reset,{once:true});
    const el=(tag,cls,label)=>{const n=doc.createElement(tag);n.className=cls;n.textContent=label;return n;};
    function button(name,fn,cls='secondary'){
      const n=el('button','btn '+cls,name);n.type='button';n.onclick=fn;return n;
    }
    const date=t=>new Date(t+32400000).toISOString().slice(0,10).replaceAll('-','.');
    function home(message=''){
      reset();
      const registered=status.registered;
      block.dataset.pinState=registered?'registered':'ready';
      const row=el('div','pin-row',''),art=el('span','pin-art','');
      art.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="10" width="16" height="12" rx="4"/><path d="M7 10V7a5 5 0 0110 0v3M12 15v3"/></svg>';
      const text=el('div','pin-caption','');text.append(el('strong','','간편 비밀번호'),el('p','',registered?date(status.created)+' 등록'+(status.updated>status.created?' · '+date(status.updated)+' 변경':''):'모든 기기에서 숫자 6자리로 본인을 확인해요.'));
      row.append(art,text);block.append(row);
      const actions=el('div','pin-actions','');
      if(registered&&lookup)actions.append(button('간편 비밀번호 사용',()=>entry('verify'),'primary'));
      else if(registered)actions.append(button('삭제',()=>entry('delete')),button('변경',()=>entry('change'),'primary'));
      else actions.append(button('간편 비밀번호 등록',()=>entry('register'),'primary'));
      block.append(actions);
      if(message){const n=el('p','pin-feedback',message);n.setAttribute('role','status');block.append(n);}
    }
    function entry(action,stage='start',warning='',focus=true){
      const step=++epoch,old=stage==='start'&&['change','delete'].includes(action),again=stage==='confirm';
      const title=old?'현재 간편 비밀번호를 입력해 주세요':again?'같은 번호를 한 번 더 입력해 주세요':action==='verify'?'간편 비밀번호를 입력해 주세요':'새 간편 비밀번호를 입력해 주세요';
      block.dataset.pinState=again?'confirm':action;
      const group=el('label','pin-group',''),input=el('input','pin-input',''),cells=el('span','pin-cells','');
      input.type='password';input.inputMode='numeric';input.maxLength=6;input.autocomplete='off';
      input.setAttribute('aria-label',title);cells.setAttribute('aria-hidden','true');
      for(let i=0;i<6;i++)cells.append(el('span','',''));
      group.append(el('strong','',title),cells,input);
      const error=el('p','pin-feedback',warning);error.setAttribute('role','alert');
      const actions=el('div','pin-actions',''),submit=button(action==='delete'?'삭제':again||action==='verify'?'확인':'다음',save,'primary');
      const cancel=button('취소',()=>home());
      actions.append(cancel,submit);block.replaceChildren(group,error,actions);
      function sync(){
        input.value=input.value.replace(/\D/g,'').slice(0,6);
        [...cells.children].forEach((c,i)=>{c.textContent=i<input.value.length?'●':'';c.classList.toggle('current',i===input.value.length);});
        submit.disabled=input.value.length!==6;
      }
      input.oninput=sync;input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();submit.click();}};
      sync();if(focus)input.focus({preventScroll:true});
      async function save(){
        if(submit.disabled||!active())return;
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
          if(action==='verify'&&/^[^@\s]{0,4}\*+@[^@\s]+$/.test(info.maskedEmail)){reset();onVerified(info.maskedEmail);return;}
          if(action==='verify'||info.registered!==(action!=='delete')||info.registered&&!Number.isFinite(info.created))throw Error('NO_RESULT');
          status=info;home(action==='delete'?'간편 비밀번호를 삭제했어요.':action==='change'?'간편 비밀번호를 변경했어요.':'간편 비밀번호를 등록했어요.');
        }catch(e){
          if(active()&&step===epoch)home(e.status===429?'입력 횟수를 초과했어요. 15분 뒤 다시 시도해 주세요.':e.status===403?'기존 번호를 확인해 주세요.':e.status===409?'등록 정보가 바뀌었어요. 다시 열어 주세요.':'지금은 인증을 완료할 수 없어요. 잠시 후 다시 시도해 주세요.');
        }
      }
    }
    if(sample)status={registered:true,created:Date.UTC(2026,11,22),updated:Date.UTC(2026,11,22)};
    if(reviewState==='entry')entry('register','start','',false);
    else if(reviewState==='confirm')entry('register','confirm','',false);
    else if(reviewState==='mismatch')entry('register','new','번호가 일치하지 않아요. 다시 입력해 주세요.',false);
    else if(['change','delete'].includes(reviewState))entry(reviewState,'start','',false);
    else if(reviewState==='pending'){
      home();const btn=block.querySelector('.btn.primary');btn.disabled=true;btn.setAttribute('aria-busy','true');btn.innerHTML='<i class="pin-spin" aria-label="확인 중"></i>';
    }else{
      home(reviewState==='failed'?'번호를 확인하지 못했어요. 다시 시도해 주세요.':'');
      if(!sample&&!offline)call({action:'status'}).then(value=>{
        if(active()&&epoch===1&&typeof value.registered==='boolean'){
          status=value;if(lookup&&status.registered)entry('verify');else home();
        }
      }).catch(()=>{if(active()&&epoch===1)home('등록 정보를 불러오지 못했어요.');});
    }
    return ()=>{reset();block.remove();};
  };
}
