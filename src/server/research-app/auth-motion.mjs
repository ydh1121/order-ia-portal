/** Adapted from designbookmark.com/motion OTP Code and Loading > Success.
 * Retains their spring constants, four integration steps, digit offset,
 * merge/green sequencing and spinner/check path. Only a provider can confirm
 * a real entry. QA playback uses decorative cells with no account actions.
 * Native six-digit inputs retain their focus, paste, IME and accessible names. */
export const researchAuthMotionCss=String.raw`
.ds .product-auth-sheet .auth-sheet .otp-wrap[data-auth-otp-motion]{position:relative;isolation:isolate;transition:none}
.ds .product-auth-sheet .auth-sheet .otp-wrap[data-auth-otp-motion] .otp-digit{color:transparent!important;animation:none}
.ds .product-auth-sheet .auth-sheet .auth-otp-glyph{position:absolute;font-size:27px;line-height:1;font-style:normal;font-weight:700;font-variant-numeric:tabular-nums;color:var(--ink,#191f28);pointer-events:none;will-change:transform,opacity}
.ds .product-auth-sheet .auth-sheet .otp-wrap.is-error .auth-otp-glyph{color:var(--danger,#d33443)}
.ds .product-auth-sheet .auth-sheet .otp-wrap:has(.otp-digit:disabled) .auth-otp-glyph{color:#8b95a1}
.ds .product-auth-sheet .auth-sheet .auth-otp-success{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:8px;font-size:18px;font-weight:700;color:white;opacity:0;pointer-events:none}
.ds .product-auth-sheet .auth-sheet .otp-replay{width:100%;margin-top:12px;min-height:50px;border:none;border-radius:14px;background:#191f28;color:white;font-size:16px;font-weight:600;cursor:pointer}
.ds .product-auth-sheet .auth-sheet .auth-otp-success svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
`;

export function installResearchAuthMotion(win=window){
  if(win.ORDER_RESEARCH_AUTH_MOTION)return win.ORDER_RESEARCH_AUTH_MOTION;
  // Exact integrator and component springs from the supplied original sources.
  const S=(x,k=400,c=30)=>({x,v:0,t:x,k,c});
  const step=(s,dt)=>{const a=-s.k*(s.x-s.t)-s.c*s.v;s.v+=a*dt;s.x+=s.v*dt;};
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const check='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  function mount(root,api){
    const controller=new win.AbortController(),signal=controller.signal,springs=[],timers=new Set();
    let raf=0,last=0,confirmed=false,settleCompletion=null;
    const reduced=()=>Boolean(api.reduced?.()||win.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    const spring=(...args)=>{const value=S(...args);springs.push(value);return value;};
    const later=(delay,fn)=>{const timer=win.setTimeout(()=>{timers.delete(timer);if(!signal.aborted)fn();},delay);timers.add(timer);return timer;};
    const wrap=root.querySelector('.otp-wrap');
    const preview=wrap&&api.reviewScenario===true&&api.screen==='otp'&&root.dataset.authState==='motion';
    let replay;
    if(preview){
      // A motion review has no form, code inputs, challenge, or submit action.
      // Replace the authored controls before account feedback mounts its clock.
      const doc=root.ownerDocument,form=wrap.closest('[data-submit-action]'),title=form.querySelector('.sheet-title');
      title.querySelector('h1').textContent='인증 완료 애니메이션';
      const hint=doc.createElement('p');hint.textContent='예시 번호로 재생해요. 실제 인증은 진행되지 않아요.';title.append(hint);
      replay=doc.createElement('button');replay.type='button';replay.className='otp-replay';replay.textContent='애니메이션 다시 보기';
      form.removeAttribute('data-submit-action');
      wrap.setAttribute('aria-hidden','true');
      wrap.replaceChildren(...Array.from({length:6},()=>{const cell=doc.createElement('span');cell.className='otp-digit';return cell;}));
      form.replaceChildren(title,wrap,replay);
    }
    const fields=[...root.querySelectorAll('.otp-digit')];
    const savedWrapStyle=wrap?.getAttribute('style');
    const boxes=fields.map(input=>{
      const glyph=win.document.createElement('i');glyph.className='auth-otp-glyph';glyph.setAttribute('aria-hidden','true');wrap.append(glyph);
      return {input,glyph,style:input.getAttribute('style'),text:'',y:spring(0,520,16),o:spring(0,400,28)};
    });
    const M=spring(0,260,24),G=spring(0,220,28);
    let ok=null,gap=8,merging=false,mergeTimer;
    if(wrap){wrap.dataset.authOtpMotion='';ok=win.document.createElement('span');ok.className='auth-otp-success';ok.setAttribute('aria-hidden','true');ok.innerHTML=check+'<span>인증됐어요</span>';wrap.append(ok);}
    function render(){
      if(wrap){
        const m=clamp(M.x,0,1),g=clamp(G.x,0,1);
        if(merging){
          wrap.style.gap=gap*(1-m)+'px';wrap.style.width='calc(100% - '+gap*(fields.length-1)*m+'px)';wrap.style.marginInline='auto';
          if(M.t===0&&m<.001){
            merging=false;
            for(const prop of ['gap','width','margin-inline'])wrap.style.removeProperty(prop);
            for(const {input} of boxes)input.style.removeProperty('border-radius');
          }
        }
        const rect=wrap.getBoundingClientRect();
        boxes.forEach((box,i)=>{
          const r=14*(1-m),inputRect=box.input.getBoundingClientRect();
          if(merging)box.input.style.borderRadius=i===0?'14px '+r+'px '+r+'px 14px':i===boxes.length-1?r+'px 14px 14px '+r+'px':r+'px';
          if(g>.01)box.input.style.background='color-mix(in srgb, #16845b '+(g*100).toFixed(1)+'%, #f2f4f6)';
          else box.input.style.removeProperty('background');
          box.glyph.style.left=(inputRect.left-rect.left+inputRect.width/2)+'px';box.glyph.style.top=(inputRect.top-rect.top+inputRect.height/2)+'px';
          box.glyph.style.opacity=(clamp(box.o.x,0,1)*clamp(1-2*g,0,1)).toFixed(3);
          box.glyph.style.transform='translate(-50%,-50%) translateY('+box.y.x.toFixed(2)+'px)';
        });
        ok.style.opacity=clamp(G.x*1.6-.5,0,1).toFixed(3);ok.style.transform='translateY('+((1-g)*8).toFixed(2)+'px)';
      }
    }
    function frame(now){
      raf=0;if(signal.aborted)return;
      const dt=Math.min(Math.max(0,(now-last)/1000),1/30);last=now;
      for(let i=0;i<4;i++)for(const value of springs)step(value,dt/4);
      render();
      if(springs.some(value=>Math.abs(value.x-value.t)>.001||Math.abs(value.v)>.001))raf=win.requestAnimationFrame(frame);
    }
    function update(){
      if(signal.aborted)return;
      if(reduced()){for(const value of springs){value.x=value.t;value.v=0;}render();return;}
      render();if(!raf){last=win.performance.now();raf=win.requestAnimationFrame(frame);}
    }
    function merge(){
      if(!merging)gap=parseFloat(win.getComputedStyle(wrap).columnGap)||8;
      merging=true;M.t=1;update();
    }
    function showSuccess(){G.t=1;update();}
    function digit(box,text){
      if(text&&text!==box.text){box.glyph.textContent=text;box.y.x=-14;box.y.v=0;box.o.x=0;box.o.t=1;}
      if(!text){box.glyph.textContent='';box.o.t=0;}
      box.text=text;
    }
    function syncDigits(){
      if(confirmed||preview)return;
      if(wrap?.getAttribute('aria-busy')==='true'){
        if(!mergeTimer&&!M.t&&!reduced())mergeTimer=later(250,()=>{mergeTimer=null;merge();});
      }else{
        if(mergeTimer){win.clearTimeout(mergeTimer);timers.delete(mergeTimer);mergeTimer=null;}
        M.t=0;
      }
      boxes.forEach(box=>digit(box,box.input.value));update();
    }
    const observer=new win.MutationObserver(syncDigits);
    observer.observe(root,{subtree:true,attributes:true,attributeFilter:['aria-busy','disabled','aria-invalid']});
    for(const name of ['input','paste','compositionend','focusin','focusout'])root.addEventListener(name,syncDigits,{signal});
    const resize=typeof win.ResizeObserver==='function'?new win.ResizeObserver(()=>update()):null;if(wrap)resize?.observe(wrap);
    function playPreview(){
      // Restart even in the middle of a merge. Timers and springs belong
      // exclusively to this mount, so revisiting the screen starts cleanly.
      for(const timer of timers)win.clearTimeout(timer);
      timers.clear();
      for(const value of springs)value.x=value.t=value.v=0;
      boxes.forEach(box=>digit(box,''));
      wrap.dataset.otpPreview='digits';update();
      const start=500,interval=140,filled=start+interval*(boxes.length-1);
      boxes.forEach((box,i)=>later(start+i*interval,()=>{digit(box,String(i+1));update();}));
      later(filled+250,()=>{wrap.dataset.otpPreview='merge';merge();});
      later(filled+550,()=>{wrap.dataset.otpPreview='complete';showSuccess();});
    }
    if(preview){replay.addEventListener('click',playPreview,{signal});playPreview();}
    else syncDigits();
    function finish(button,callback,externalSignal){
      const action=button?.dataset.action;
      if(action!=='verify-otp'){callback?.();return;}
      if(signal.aborted||externalSignal?.aborted)return;
      return new Promise(resolve=>{
        settleCompletion=resolve;
        const complete=()=>{settleCompletion=null;if(!signal.aborted&&!externalSignal?.aborted)callback?.();resolve();};
        confirmed=true;wrap.dataset.authOtpConfirmed='';
        if(reduced()){G.t=1;merge();later(160,complete);return;}
        // Join the cells while waiting, but reveal green and the checkmark
        // only when the provider has accepted this specific submission.
        if(!mergeTimer&&!M.t)merge();
        const delay=M.t?300:550;
        later(delay,showSuccess);later(delay+550,complete);
      });
    }
    function dispose(){
      if(signal.aborted)return;controller.abort();observer.disconnect();resize?.disconnect();win.cancelAnimationFrame(raf);for(const timer of timers)win.clearTimeout(timer);timers.clear();settleCompletion?.();settleCompletion=null;
      for(const box of boxes){box.glyph.remove();if(box.style===null)box.input.removeAttribute('style');else box.input.setAttribute('style',box.style);}
      if(wrap){delete wrap.dataset.authOtpMotion;delete wrap.dataset.authOtpConfirmed;ok.remove();if(savedWrapStyle===null)wrap.removeAttribute('style');else wrap.setAttribute('style',savedWrapStyle);}
    }
    return {finish,dispose};
  }
  return win.ORDER_RESEARCH_AUTH_MOTION={mount};
}
