// Shared by the serialized introduction and the live calculator. This
// function crosses the worker boundary, so keep its dependencies explicit.
export function createCompanySheet({shell,stage,api,signal,pause,resume}){
    const w=shell.ownerDocument.defaultView;
    const shade=shell.querySelector('.ob-shade'),modal=shade.querySelector('.ob-drawer');
    const grip=modal.querySelector('.ob-grip'),opener=shell.querySelector('[data-company-open]');
    let paused=[];
    let companyHeaderInert=null,companyMotion=null,companyEpoch=0;
    const restoreCompanyHeader=()=>{const header=api.applicationHeader?.element;if(header&&companyHeaderInert!==null){header.inert=companyHeaderInert;companyHeaderInert=null;}};
    const controller=w.ORDER_QA_SHEET?.(modal,[grip],{signal,reduced:api.reduced,open:false,surface:shade,close:()=>show(false)});
    function show(open,{immediate=false,restoreFocus=true}={}){
      const wasHidden=shade.hidden||companyEpoch===0,version=++companyEpoch;
      const fromOpacity=wasHidden?'0':w.getComputedStyle(shade).opacity;
      const fromTransform=wasHidden?'translateY(100%)':w.getComputedStyle(modal).transform;
      companyMotion?.cancel();companyMotion=null;
      const header=api.applicationHeader?.element;
      if(open){
        if(header){if(companyHeaderInert===null)companyHeaderInert=Boolean(header.inert);header.inert=true;}
        controller?.activate();pause?.();
        if(wasHidden){
          paused=stage.getAnimations?.({subtree:true}).filter(a=>a.playState==='running')||[];
          for(const animation of paused)animation.pause();
          for(const svg of stage.querySelectorAll('svg'))svg.pauseAnimations?.();
        }
        // The mobile sheet shares the document canvas with login. A native
        // top-layer popover has its own viewport and backdrop in WebKit.
        const inPage=w.matchMedia?.('(any-pointer:coarse)')?.matches;
        if(inPage)shade.removeAttribute('popover');else shade.setAttribute('popover','manual');
        stage.inert=true;opener.inert=true;shell.classList.add('footer-open');
        shade.hidden=false;
        if(!inPage&&shade.showPopover&&!shade.matches(':popover-open'))shade.showPopover();
      }
      shade.dataset.researchOpen=String(open);
      shade.style.opacity=open?'1':'0';modal.style.transform=open?'none':'translateY(100%)';
      const finish=()=>{
        if(version!==companyEpoch||signal.aborted)return;
        companyMotion=null;
        if(open){controller?.reset();grip.focus({preventScroll:true});return;}
        if(shade.hidePopover&&shade.matches(':popover-open'))shade.hidePopover();shade.hidden=true;shade.style.removeProperty('opacity');modal.style.removeProperty('transform');
        controller?.deactivate();controller?.reset();restoreCompanyHeader();stage.inert=false;opener.inert=false;shell.classList.remove('footer-open');
        resume?.();
        for(const animation of paused)animation.play();paused=[];
        for(const svg of stage.querySelectorAll('svg'))svg.unpauseAnimations?.();
        if(restoreFocus&&opener.isConnected)opener.focus({preventScroll:true});
      };
      if(immediate||api.reduced?.()||!shade.animate){finish();return;}
      const timing={duration:open?300:240,easing:'cubic-bezier(0.22, 1, 0.36, 1)',fill:'both'};
      const motions=[shade.animate([{opacity:fromOpacity},{opacity:open?1:0}],timing),
        modal.animate([{transform:fromTransform},{transform:open?'translateY(0)':'translateY(100%)'}],timing)];
      companyMotion={cancel(){for(const animation of motions)animation.cancel();}};
      Promise.allSettled(motions.map(animation=>animation.finished)).then(()=>{
        if(version!==companyEpoch||signal.aborted)return;
        for(const animation of motions)animation.cancel();finish();
      });
    }
    signal.addEventListener('abort',()=>{
      companyEpoch++;companyMotion?.cancel();
      if(shade.hidePopover&&shade.matches(':popover-open'))shade.hidePopover();
      restoreCompanyHeader();
    },{once:true});
    return show;
}

export function mountQuoteCompany(root,stage,template,api){
  if(!template||!api)return;
  const doc=root.ownerDocument,w=doc.defaultView,ctl=new w.AbortController(),{signal}=ctl;
  const shell=doc.createElement('div');shell.className='ob quote-company';
  const fragment=template.content.cloneNode(true);
  shell.append(fragment.querySelector('footer'));root.append(shell);
  let show,shade,modal;
  const close=()=>{if(shade&&!shade.hidden)show(false,{immediate:true,restoreFocus:false});};
  root.addEventListener('order:research-leave',close,{signal});
  shell.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(b?.hasAttribute('data-company-open')){
      if(!show){
        shell.append(fragment);shade=shell.querySelector('.ob-shade');modal=shade.querySelector('.ob-drawer');
        show=createCompanySheet({shell,stage,api,signal});
      }
      show(true);return;
    }
    if(!show||shade.hidden)return;
    if(e.target===shade||b?.hasAttribute('data-company-close')){show(false);return;}
    if(b?.dataset.action==='delivery-policy'){
      const note=modal.querySelector('.ob-policy');note.hidden=!note.hidden;
      b.setAttribute('aria-expanded',String(!note.hidden));
    }else if(b?.dataset.mfGo){
      const [target,state]=b.dataset.mfGo.split('/'),height=modal.getBoundingClientRect().height;
      close();
      if(target==='terms')root.dispatchEvent(new w.CustomEvent('order:footer-terms',{bubbles:true,detail:{
        height,restore(){if(!signal.aborted&&!root.hidden){show(true,{immediate:true});b.focus({preventScroll:true});}}
      }}));
      api.select(target,state);
    }
  },{signal});
  shell.addEventListener('keydown',e=>{
    if(!shade||shade.hidden)return;
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();show(false);}
    if(e.key==='Tab'){
      const buttons=[...modal.querySelectorAll('button:not(:disabled)')].filter(b=>!b.closest('[hidden]'));
      if(e.shiftKey&&doc.activeElement===buttons[0]){e.preventDefault();buttons.at(-1).focus();}
      else if(!e.shiftKey&&doc.activeElement===buttons.at(-1)){e.preventDefault();buttons[0].focus();}
    }
  },{signal});
  return ()=>{ctl.abort();shell.remove();};
}
