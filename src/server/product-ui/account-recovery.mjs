// Platform names describe the preferred UI only. The OS supplies the actual
// verification, and the relying party still verifies the complete credential.
export function recoveryDevice(win){
  const ua=win.navigator?.userAgent||'';
  const android=/Android/i.test(ua)||win.navigator?.userAgentData?.platform==='Android';
  const iphone=/iPhone/i.test(ua);
  const label=android?'지문인식':iphone?'Face ID':'패스키';
  const subject=label+(android?'을':'를');
  const path=android
    ?'M4 9C7 1 20 1 24 9M2 15C2 7 11 4 18 7Q26 10 25 19M5 21C8 17 4 11 12 10C20 8 22 15 21 21M8 24Q11 21 10 16C10 11 18 11 18 16Q19 22 16 25M14 16Q15 21 12 25'
    :iphone?'M3 10V7Q3 3 7 3H10M18 3H21Q25 3 25 7V10M25 18V21Q25 25 21 25H18M10 25H7Q3 25 3 21V18M9 10V12M19 10V12M14 10V15L12 16M9 19Q14 23 19 19'
    :'M13.2 11.9a6.4 6.4 0 1 1 3 3L13 18h-3v3H7v3H3v-4zM20 8h.01';
  const icon='<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
  return {label,subject,by:label+(android?'으로':'로'),icon,mobile:android||iphone};
}

export function mountAccountRecovery(host,api,signal){
  const doc=host.ownerDocument,win=doc.defaultView,sheet=host.querySelector('.auth-sheet')||host;
  if(api.screen!=='password'||sheet.querySelector('.auth-account-lookup')||!sheet.querySelector('[data-action=send-reset]'))return;
  const device=win.ORDER_RECOVERY_DEVICE();
  const rehearsal=api.reviewScenario===true||api.adapter?.fixture||api.adapter?.context?.mode==='lab';
  const wrap=doc.createElement('section');wrap.className='auth-account-lookup';
  wrap.innerHTML='<button type="button" class="lookup-link" aria-haspopup="dialog" aria-expanded="false">가입한 이메일을 모르겠어요</button><dialog class="order-recovery" aria-label="가입 이메일 찾기"><header><h2>가입 이메일 찾기</h2><button type="button" data-close aria-label="닫기">×</button></header><section data-step="methods"><button type="button" data-choose="passkey">패스키로 찾기</button><button type="button" data-choose="social">소셜 로그인으로 찾기</button><button type="button" data-choose="document">사업자등록증으로 찾기</button></section><section data-step="passkey" hidden><p>가입한 계정에 등록한 패스키로 확인해 주세요.</p><button type="button" data-check>패스키 확인</button></section><section data-step="social" hidden><p>가입할 때 연결한 소셜 계정으로 확인해 주세요.</p><button type="button" data-social>연결한 계정으로 계속</button></section><section data-step="document" hidden><label>사업자등록증 사진<input type="file" accept="image/png,image/jpeg" data-file></label><canvas data-mask hidden aria-label="가릴 부분을 마우스나 손가락으로 드래그하세요"></canvas><p data-help hidden>주민등록번호·주소 등 불필요한 정보는 미리 가리거나 사진 위에서 드래그해 가려 주세요.</p><label class="recovery-consent"><input type="checkbox" data-consent>가린 이미지를 OpenAI에 보내 상호와 사업자등록번호를 읽고, 담당자가 등록된 연락처로 본인을 확인하는 데 동의합니다.</label><button type="button" data-submit disabled>확인 요청</button></section><p role="status" data-lookup-state></p><button type="button" data-back hidden>다른 방법 선택</button></dialog>';
  sheet.append(wrap);
  const get=q=>wrap.querySelector(q),dialog=get('dialog'),toggle=get('.lookup-link'),file=get('[data-file]'),canvas=get('canvas'),notice=get('[role=status]'),back=get('[data-back]'),submit=get('[data-submit]'),consent=get('[data-consent]');
  get('[data-choose=passkey]').textContent=device.by+' 찾기';
  get('[data-step=passkey] p').textContent='가입한 계정에 등록한 '+device.by+' 확인해 주세요.';
  get('[data-check]').textContent=device.label+' 확인';
  // One method chooser for the ordinary request and the three review deep links.
  const illustrations={
    document:'<rect x="4" y="2.5" width="19.5" height="23" rx="3"/><path d="M8 8h11M8 12h8M8 16h4M8 20h3"/><circle cx="18.5" cy="19.5" r="2.7"/>'
  };
  for(const choice of dialog.querySelectorAll('[data-choose]')){
    const method=choice.dataset.choose,art=doc.createElement('span'),caption=doc.createElement('span');
    art.className='recovery-art';art.setAttribute('aria-hidden','true');
    if(method==='social'){
      for(const name of ['kakao','naver','google']){
        const row=win.ORDER_QA_PROVIDER_BUTTONS?.[name];
        if(!row?.svg&&!row?.png)continue;
        const image=doc.createElement('img');image.alt='';
        image.src=row.svg?'data:image/svg+xml;base64,'+row.svg:'data:image/png;base64,'+row.png;
        art.append(image);
      }
    }else if(method==='passkey')art.innerHTML=device.icon;
    else art.innerHTML='<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+illustrations[method]+'</svg>';
    const action=doc.createElement('span');
    action.textContent='찾기';caption.append(choice.textContent.replace(/찾기$/,'').trimEnd()+' ',action);
    choice.replaceChildren(art,caption);
  }
  let busy=false,ready=false,key=null,point=null,epoch=0,client;
  const valid=e=>e===epoch&&dialog.open&&!signal.aborted;
  const sync=()=>{submit.disabled=busy||!ready||!consent.checked;file.disabled=busy;consent.disabled=busy;back.disabled=busy;get('[data-check]').disabled=busy;get('[data-social]').disabled=busy;};
  function step(id){
    for(const section of dialog.querySelectorAll('[data-step]'))section.hidden=section.dataset.step!==id;
    back.hidden=id==='methods';notice.textContent='';dialog.querySelector('[data-step]:not([hidden]) button,[data-step]:not([hidden]) input')?.focus();
  }
  function resetFile(){ready=false;key=null;point=null;file.value='';consent.checked=false;canvas.width=0;canvas.height=0;canvas.hidden=true;get('[data-help]').hidden=true;}
  function close(){++epoch;busy=false;resetFile();sync();if(dialog.open&&dialog.close)dialog.close();else dialog.removeAttribute('open');toggle.setAttribute('aria-expanded','false');if(!signal.aborted)toggle.focus();}
  const listen=(el,event,fn)=>el.addEventListener(event,fn,{signal});
  listen(toggle,'click',()=>{if(!dialog.open){if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');toggle.setAttribute('aria-expanded','true');step('methods');}});
  listen(get('[data-close]'),'click',close);listen(dialog,'cancel',e=>{e.preventDefault();close();});
  listen(dialog,'keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}});
  for(const choice of dialog.querySelectorAll('[data-choose]'))listen(choice,'click',()=>step(choice.dataset.choose));
  listen(back,'click',()=>{if(!busy)step('methods');});
  function message(code){
    switch(code){
    case 'RECOVERY_RATE_LIMITED':return '15분에 세 번까지 확인할 수 있어요. 잠시 후 다시 시도해 주세요.';
    case 'DOCUMENT_UNREADABLE':return '상호와 사업자등록번호가 선명한 사진을 다시 선택해 주세요.';
    case 'DOCUMENT_BUDGET_REACHED':return '오늘 문서 확인 접수가 마감됐어요. 다른 방법을 선택해 주세요.';
    case 'REVIEW_REQUEST_PROCESSING':return '확인 요청을 처리하고 있어요. 잠시 후 다시 확인해 주세요.';
    case 'PASSKEY_UNAVAILABLE':return '이 기기에서 '+device.subject+' 사용할 수 없어요.';
    case 'NotAllowedError':return device.label+' 확인을 마치지 않았어요.';
    default:return '지금 이 방법으로 확인할 수 없어요. 다른 방법을 선택해 주세요.';
    }
  }
  async function verify(method){
    if(busy)return;const own=epoch;busy=true;sync();notice.textContent='계정을 확인하고 있어요.';
    try{
      if(rehearsal){notice.textContent='연습 계정에서는 실제 본인 확인을 진행하지 않아요.';return;}
      client??=win.ORDER_RECOVERY_IDENTITY?.();
      if(!client)throw Error('RECOVERY_UNAVAILABLE');
      const status=await client.getStatus();if(!valid(own))return;
      if(method==='social'){if(!status.social)throw Error('RECOVERY_UNAVAILABLE');await client.recoverWithSocial();return;}
      if(!status.passkey)throw Error('PASSKEY_UNAVAILABLE');
      const result=await client.recoverPasskey();if(!valid(own))return;
      if(typeof result.maskedEmail!=='string'||!/^[^@\s]{0,4}\*+@[^@\s]+$/.test(result.maskedEmail))throw Error('RECOVERY_UNAVAILABLE');
      notice.textContent='가입한 이메일은 '+result.maskedEmail+'입니다.';
    }catch(e){if(valid(own))notice.textContent=message(e.name==='NotAllowedError'?e.name:e.message);}
    finally{if(valid(own)){busy=false;sync();}}
  }
  listen(get('[data-check]'),'click',()=>verify('passkey'));listen(get('[data-social]'),'click',()=>verify('social'));
  listen(file,'change',async()=>{
    const own=++epoch;ready=false;key=null;consent.checked=false;canvas.hidden=true;get('[data-help]').hidden=true;notice.textContent='';sync();
    const source=file.files?.[0];if(!source)return;
    if(!['image/jpeg','image/png'].includes(source.type)||source.size>4*1024*1024){notice.textContent='4MB 이하의 JPG 또는 PNG 사진을 선택해 주세요.';return;}
    let image;
    try{
      image=await win.createImageBitmap(source);if(!valid(own))return;
      const scale=Math.min(1,1400/Math.max(image.width,image.height));canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale);
      if(Math.min(canvas.width,canvas.height)<32)throw Error('TOO_SMALL');
      const g=canvas.getContext('2d',{willReadFrequently:true});g.fillStyle='#fff';g.fillRect(0,0,canvas.width,canvas.height);g.drawImage(image,0,0,canvas.width,canvas.height);
      ready=true;canvas.hidden=false;get('[data-help]').hidden=false;sync();
    }catch{if(valid(own))notice.textContent='사진을 열지 못했어요. 다른 파일을 선택해 주세요.';}finally{image?.close();}
  });
  const position=e=>{const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height];};
  listen(canvas,'pointerdown',e=>{if(busy||e.button!==0)return;point={id:e.pointerId,at:position(e)};canvas.setPointerCapture?.(e.pointerId);});
  listen(canvas,'pointercancel',()=>{point=null;});
  listen(canvas,'pointerup',e=>{if(!point||point.id!==e.pointerId||busy)return;const [x,y]=point.at,[xx,yy]=position(e);point=null;const g=canvas.getContext('2d');g.fillStyle='#000';g.fillRect(Math.min(x,xx),Math.min(y,yy),Math.max(2,Math.abs(xx-x)),Math.max(2,Math.abs(yy-y)));key=null;});
  listen(consent,'change',sync);
  listen(submit,'click',async()=>{
    if(busy||!ready||!consent.checked)return;const own=epoch;busy=true;sync();notice.textContent='사업자등록증을 확인하고 있어요.';
    try{
      if(rehearsal){notice.textContent='연습 계정에서는 서류가 전송되지 않아요.';return;}
      const pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
      const packet=new Uint8Array(10+pixels.length/4),v=new DataView(packet.buffer);packet.set([79,82,80,88,1,1]);v.setUint16(6,canvas.width);v.setUint16(8,canvas.height);
      for(let i=0;i<pixels.length;i+=4)packet[10+i/4]=(77*pixels[i]+150*pixels[i+1]+29*pixels[i+2])>>8;
      key??=win.crypto.randomUUID();
      const res=await win.fetch('/api/ia/account-recovery/document',{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',signal,headers:{'Content-Type':'application/vnd.order.masked-rasters','X-Order-Recovery-Consent':'business-registration-review-v1','Idempotency-Key':key},body:packet});
      const result=await res.json();if(!valid(own))return;
      if(res.status!==202||result.state!=='review_pending'||typeof result.receipt!=='string'){if(['DOCUMENT_NEW_REQUEST_REQUIRED','DOCUMENT_UNREADABLE'].includes(result.error))key=null;notice.textContent=message(result.error);return;}
      resetFile();step('methods');notice.textContent='확인 요청을 접수했어요. 담당자가 사업장에 등록된 연락처로 확인합니다. 접수 번호 '+result.receipt;
    }catch{if(valid(own))notice.textContent='접수를 확인하지 못했어요. 같은 사진으로 다시 시도해 주세요.';}
    finally{if(valid(own)){busy=false;sync();}}
  });
  signal.addEventListener('abort',()=>{close();wrap.remove();},{once:true});
}

export const accountRecoveryCss=[
'.ds .auth-account-lookup{text-align:center;margin-top:12px}.ds .auth-account-lookup .lookup-link{min-height:44px;border:0;background:none;color:#425d9d;font:inherit;font-size:14px}',
'.ds .order-recovery{box-sizing:border-box;width:min(calc(100% - 32px),400px);max-height:85dvh;margin:auto;padding:22px 20px;border:0;border-radius:18px;background:white;color:#191f28;box-shadow:0 12px 48px #182c4028;text-align:left;overflow:auto;font:inherit}.ds .order-recovery::backdrop{background:#25364c70}.ds .order-recovery [hidden]{display:none!important}',
'.ds .order-recovery header{display:flex;align-items:center;justify-content:space-between;margin-bottom:16px}.ds .order-recovery h2{margin:0;font-size:20px;line-height:1.4;letter-spacing:-.035em}.ds .order-recovery [data-step]{display:grid;gap:10px}.ds .order-recovery button{border:0;border-radius:10px;min-height:44px;padding:10px 14px;font:inherit;font-size:14px;font-weight:600;cursor:pointer}.ds .order-recovery [data-step] button{width:100%;text-align:left;background:#f2f4f6;color:#253140}',
'.ds .order-recovery :is([data-check],[data-submit],[data-social]){background:#315de6!important;color:white!important;text-align:center!important}.ds .order-recovery [data-close]{background:transparent;font-size:22px}.ds .order-recovery p,.ds .order-recovery label{font-size:14px;line-height:1.5;margin:0}.ds .order-recovery [role=status]:not(:empty){margin-top:12px}.ds .order-recovery [data-back]{background:transparent;color:#526475;margin-top:12px;padding-inline:0}.ds .order-recovery button:disabled{opacity:.5;cursor:default}',
'.ds .order-recovery input[type=file]{display:block;width:100%;margin-top:8px}.ds .order-recovery canvas{width:auto;height:auto;max-width:100%;max-height:220px;touch-action:none}.ds .order-recovery .recovery-consent{display:flex;align-items:flex-start;gap:8px}.ds .order-recovery [type=checkbox]{width:20px;height:20px;flex:none;accent-color:#315de6}',
`
.ds .order-recovery [data-step=methods]{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;container-type:inline-size}
.ds .order-recovery [data-step=methods] button{box-sizing:border-box;aspect-ratio:1;display:grid;grid-template-rows:auto auto;align-content:center;justify-items:center;row-gap:9px;padding:6px 2px;border-radius:16px;background:#f2f4f6;color:#191f28;font-size:clamp(12px,4.2cqi,14px);letter-spacing:-.035em;line-height:1.3;word-break:keep-all;text-align:center}
.ds .order-recovery [data-choose]>span:last-child{display:block;min-height:2.6em;max-width:6em}.ds .order-recovery [data-choose]>span:last-child>span{display:block}
.ds .order-recovery .recovery-art{display:flex;align-items:center;justify-content:center;gap:3px;height:clamp(24px,9cqi,30px);color:#315de6}
.ds .order-recovery .recovery-art svg{height:100%;width:auto}
.ds .order-recovery .recovery-art img{width:clamp(17px,6.9cqi,24px);height:auto;border-radius:50%}
@media(hover:hover){.ds .order-recovery [data-step=methods] button:hover{background:#e5e8eb}}
@media(max-width:350px){.ds .order-recovery{padding-inline:14px}.ds .order-recovery [data-step=methods]{gap:6px}.ds .order-recovery [data-step=methods] button{row-gap:5px}}
@media(max-width:287px){.ds .order-recovery [data-step=methods]{grid-template-columns:1fr}.ds .order-recovery [data-step=methods] button{aspect-ratio:auto}}
`].join('');

export async function mountRecoveryRegistration(container,{adapter,signal}={}){
  const doc=container.ownerDocument,win=doc.defaultView;
  if(signal?.aborted||adapter?.fixture||adapter?.context?.mode==='lab'||container.querySelector('[data-action=register-recovery-passkey]')||typeof win.ORDER_RECOVERY_IDENTITY!=='function')return;
  const alive=()=>container.isConnected&&!signal?.aborted;
  const identity=win.ORDER_RECOVERY_IDENTITY(),device=win.ORDER_RECOVERY_DEVICE();
  let available;
  try{available=await identity.getStatus();}catch{return;}
  if(!alive()||available?.canRegister!==true||container.querySelector('[data-action=register-recovery-passkey]'))return;
  const holder=doc.createElement('div');
  holder.innerHTML=win.QAUI?.button('패스키 등록','register-recovery-passkey','secondary')||'<button type="button" data-action="register-recovery-passkey">패스키 등록</button>';
  const register=holder.firstElementChild,notice=doc.createElement('p');
  register.textContent=available.registered===true?device.label+' 추가 등록':device.label+' 등록';
  register.type='button';notice.setAttribute('role','status');notice.hidden=true;
  container.append(register,notice);
  register.addEventListener('click',async()=>{
    if(register.disabled||!alive())return;
    register.disabled=true;notice.hidden=true;
    try{
      const result=await identity.registerPasskey({signal});
      if(alive()){
        if(result?.registered===true)register.textContent=device.label+' 추가 등록';
        notice.textContent=result?.registered===true?device.subject+' 등록했어요.':device.label+' 등록을 확인하지 못했어요.';
      }
    }catch{if(alive())notice.textContent=device.label+' 등록을 마치지 못했어요. 다시 시도해 주세요.';}
    finally{if(alive()){notice.hidden=false;register.disabled=false;}}
  },signal?{signal}:undefined);
}
