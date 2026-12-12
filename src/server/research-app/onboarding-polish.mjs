import {onboardingCardResizeSource} from '../product-ui/onboarding-card-resize.mjs';
import {onboardingMarketChartSource} from '../product-ui/onboarding-market-chart.mjs';
import {onboardingGooeyCss} from '../product-ui/onboarding-gooey-style.mjs';

const once=(source,before,after)=>{if(source.split(before).length!==2)throw Error('RESEARCH_ONBOARDING_SOURCE_CHANGED:'+before.slice(0,80));return source.replace(before,after);};
const section=(source,start,end,replacement)=>{
  const from=source.indexOf(start),to=source.indexOf(end,from+start.length);
  if(from<0||to<0||source.indexOf(start,from+start.length)!==-1)throw Error('RESEARCH_ONBOARDING_SECTION_CHANGED');
  return source.slice(0,from)+replacement+source.slice(to);
};

// Project the current research fan into the existing speed dial. Prior
// publications and the shared bell, roles, destinations and dismissal stay intact.
export function researchGooeySource(source){
  // Both arcs start above the stationary pager. Keep the 44px discs
  // separated at radii of 112px (three actions) and 94px (two).
  source=once(source,'const destinations=[[-82,-20],[-22,-82],[-82,-82]];',
    'const destinations=available.length===3?[[-94,-61],[-49,-101],[0,-112]]:[[-72,-60],[-13,-93]];');
  source=once(source,'b.dataset.productGooeyAction=action.id;', 'b.dataset.productGooeyAction=action.id;b.title=action.label;');
  // The account popover belongs to the app shell outside the scene root.
  // Restore focus only for a pass opened from this dial, never an outside click.
  source=once(source,"ctx.on(b,'click',e=>{if(!open||trigger.disabled||group.inert)return;e.stopPropagation();setOpen(false);action.run();});",
    "ctx.on(b,'click',e=>{if(!open||trigger.disabled||group.inert)return;e.stopPropagation();setOpen(false);fromPass=action.id==='order-pass';action.run();});");
  source=once(source,'    const syncOverlay=()=>{\n      const blocked=[...root.querySelectorAll(',`    const owner=root.closest('#order-single')||root;
    let fromPass=false;
    const syncOverlay=()=>{
      const wasBlocked=group.inert;
      const blocked=[...owner.querySelectorAll(`);
  source=once(source,'if(win.MutationObserver){const observer=new win.MutationObserver(syncOverlay);observer.observe(root,',
    'if(win.MutationObserver){const observer=new win.MutationObserver(syncOverlay);observer.observe(owner,');
  source=once(source,"if(blocked){if(group.getAttribute('aria-hidden')",`if(wasBlocked&&!blocked&&fromPass){
        fromPass=false;
        if(doc.activeElement?.matches('.obm-trigger'))trigger.focus({preventScroll:true});
      }
      if(blocked){if(group.getAttribute('aria-hidden')`);
  // One reversible timeline staggers the buttons without per-button timers.
  // A rapid toggle retraces the exact rendered path, including the delays.
  source=section(source,'      return {button:b,blob,x:spring(0,320,22)', '    function setOpen(next,focus=false){',`      return {button:b,blob,destination:destinations[i]};
    });
    const duration=220,stagger=55,end=duration+stagger*(items.length-1);
    let elapsed=0,frame=0,last=0;
    const paint=()=>{
      group.toggleAttribute('data-fan-visible',open||elapsed>0);
      items.forEach(({button,blob,destination:[dx,dy]},i)=>{
        const t=clamp((elapsed-stagger*i)/duration,0,1),progress=t*t*(3-2*t);
        const x=dx*progress,y=dy*progress;
        button.style.transform='translate('+x.toFixed(2)+'px,'+y.toFixed(2)+'px) scale('+progress.toFixed(4)+')';
        button.style.opacity=String(clamp(progress*2,0,1));
        button.style.visibility=open||progress>0?'visible':'hidden';
        button.style.pointerEvents=open&&progress>=.9?'auto':'none';
        blob.setAttribute('cx',(23+x).toFixed(2));blob.setAttribute('cy',(23+y).toFixed(2));blob.setAttribute('r',(22*progress).toFixed(3));
      });
    };
    const tick=now=>{
      frame=0;
      const delta=last?clamp(now-last,0,34):1000/60;
      elapsed=ctx.reduced()?(open?end:0):clamp(elapsed+(open?delta:-delta),0,end);
      paint();
      if(elapsed!==(open?end:0)){last=now;frame=ctx.frame(tick);}else last=0;
    };
    const kick=()=>{
      if(ctx.reduced()){
        if(frame)ctx.cancel(frame);
        frame=last=0;elapsed=open?end:0;
      }
      paint();
      if(!frame&&elapsed!==(open?end:0))frame=ctx.frame(tick);
    };
    ctx.cleanup(()=>group.removeAttribute('data-fan-visible'));
`);
  return section(source,'      items.forEach((item,i)=>{item.x.t=open?', '      kick();if(focus)trigger.focus',`      for(const {button} of items){
        button.tabIndex=open?0:-1;button.inert=!open;
        if(open)button.style.visibility='visible';else button.style.pointerEvents='none';
      }
`);
}

export function researchOnboardingMarkup(html){
  return html.replace('<h2>사업자 정보</h2>','').replaceAll('<dd>등록 필요</dd>','<dd>미등록</dd>');
}

// Keep the original hit area and native activation. A pointer never positions
// button text, even when a press starts near the edge of the control.
function introductionButtons(source){
  source=once(source,'let px=0,py=0,surfaceAnim=', 'let surfaceAnim=');
  source=section(source,'  const shift=(x,y,scale=1)=>','  function setLabel(value){',`  function stopAnimations(){
    surfaceAnim?.cancel();labelAnim?.cancel();surfaceAnim=labelAnim=null;
  }
  function reset(){
    stopAnimations();pressed=false;pressId=null;
    surface.style.transform=label.style.transform='';button.dataset.magneticAction='rest';
  }
  function down(e){
    if(button.disabled||pressed||button.dataset.magneticAction==='pull'||quiet())return;
    if(e.type==='keydown'){
      if(e.repeat||e.isComposing||e.defaultPrevented||![' ','Enter'].includes(e.key))return;
      pressId=e.key;
    }else{
      if(e.button!==0||e.isPrimary===false)return;
      pressId=e.pointerId;
    }
    const a=view.getComputedStyle(surface).transform,b=view.getComputedStyle(label).transform;
    stopAnimations();pressed=true;
    surface.style.transform='scale(.98)';label.style.transform='scale(.86)';
    surfaceAnim=surface.animate?.([{transform:a},{transform:surface.style.transform}],{duration:90,easing:'ease-out'});
    labelAnim=label.animate?.([{transform:b},{transform:label.style.transform}],{duration:90,easing:'ease-out'});
    button.dataset.magneticAction='pressed';
  }
  function release(e){
    if(!pressed||(e.key??e.pointerId)!==pressId)return;
    const a=view.getComputedStyle(surface).transform,b=view.getComputedStyle(label).transform;
    const remaining=Math.max(0,90-(surfaceAnim?.currentTime??90));
    reset();
    if(!quiet()){
      // A quick tap can finish before the first paint. Finish the *same*
      // compression before restoring the surface, even in that case.
      const frames=[{transform:a}];
      if(remaining)frames.push({transform:'scale(.98)',offset:remaining/(remaining+150)});
      frames.push({transform:'none'});
      surfaceAnim=surface.animate?.(frames,{duration:remaining+150,easing:'ease-out'});
      labelAnim=label.animate?.([{transform:b},{transform:'none'}],{duration:175,easing:'ease-out'});
    }
  }
  // Fade and spring back at the label's own center before opening the sheet.
  function activateLogin(open){
    if(button.dataset.magneticAction==='pull')return;
    if(quiet()||!label.animate){open();return;}
    if(pressed)release({key:pressId});
    const current=view.getComputedStyle(label).transform;
    labelAnim?.cancel();button.dataset.magneticAction='pull';
    labelAnim=label.animate([
      {transform:current,opacity:1,easing:'cubic-bezier(.4,0,.8,.4)'},
      {transform:'scale(.38)',opacity:.8,offset:.29},
      {transform:'scale(.06)',opacity:0,offset:.38,easing:'cubic-bezier(.18,.62,.32,1)'},
      {transform:'scale(1.09)',opacity:1,offset:.77,easing:'ease-out'},
      {transform:'none',opacity:1}
    ],{duration:350});
    labelAnim.finished.then(()=>{
      if(button.dataset.magneticAction!=='pull')return;
      reset();open();
    },()=>{});
  }
`);
  source=once(source,'shift(px*13,py*13,.45)',"'scale(.45)'");
  source=once(source,"button.addEventListener('pointermove',lean,opts);","button.addEventListener('keydown',down,opts);button.addEventListener('keyup',release,opts);");
  source=once(source,'const control={setLabel,reset,destroy(){','const control={activateLogin,setLabel,reset,destroy(){');
  return once(source,"        const [target,s]=b.dataset.mfGo.split('/');",`        const [target,s]=b.dataset.mfGo.split('/');
        if(b.classList.contains('ob-login')&&magnetic?.activateLogin){
          magnetic.activateLogin(()=>{if(!ctl.signal.aborted&&b.isConnected)api.select(target,s);});
          return;
        }`);
}

export function researchOnboardingSource(source){
  source=introductionButtons(source);
  source=onboardingMarketChartSource(onboardingCardResizeSource(source));
  // Slides 1–3 replace the CTA tray, unlike the 3↔4 member morph. Restore
  // the corresponding control so another arrow key still reaches the scene.
  source=once(source,'      const restore=main.contains(document.activeElement);',`      const restore=main.contains(document.activeElement);
      const trayIndex=[...stage.querySelectorAll('.ob-tasks button')].indexOf(document.activeElement);`);
  source=once(source,'      if(focusedMode||restore)(focusedMode||main).focus({preventScroll:true});',`      if(focusedMode||restore)(focusedMode||main).focus({preventScroll:true});
      else if(trayIndex>=0)nextTray.querySelectorAll('button')[trayIndex]?.focus({preventScroll:true});`);
  source=once(source,'<dd>등록 필요</dd>','<dd>미등록</dd>');
  // Only login and the primary inline action use separate press layers.
  // Member 2 and the two mode cards press as one piece.
  source=once(source,"      if(prefix==='guest'&&step===4)return null;","      if(prefix==='member'&&(step===2||step===4))return null;");
  source=once(source,"prefix==='member'?'.ob-mode.detail':'.ob-mode.simple'","prefix==='member'?'.ob-mode.detail':'.ob-login'");

  // A touch implicitly captures its initial child (art, text or a dot).
  // When the main surface takes over, the child's bubbling capture loss
  // must not terminate the new gesture. Vertical scrolling still cancels.
  source=once(source,"on(shell,'lostpointercapture',e=>{if(drag?.id===e.pointerId)endDrag();});",
    "on(shell,'lostpointercapture',e=>{if(drag?.id===e.pointerId&&drag.capture===e.target)endDrag();});");
  // Pagination is a requestAnimationFrame spring, outside getAnimations().
  source=once(source,'return {select,destroy(){if(frame!==null)cancelAnimationFrame(frame);',`return {select,
    pause(){if(frame!==null){cancelAnimationFrame(frame);frame=null;last=null;}},
    resume(){if(frame===null)select(selected);},
    destroy(){if(frame!==null)cancelAnimationFrame(frame);`);
  // Keep the authored icon trajectories. Idle starts are independently spaced
  // 2–3 s apart, including playback. A click fits one complete cycle inside
  // the CTA flight, including when activated without a preceding pointerdown.
  source=once(source,'Promise.all(active.map(a=>a.finished)).then(schedule,()=>{});', 'schedule();');
  source=once(source,"    button.addEventListener('pointerdown',play,{signal:signal.signal});",`    button.addEventListener('click',()=>{
      play();
      for(const motion of active)motion.playbackRate=motion.effect.getTiming().duration/260;
    },{signal:signal.signal});`);

  // A sheet does not receive a full-page morph. Let its clicked icon finish
  // first, without a synthetic delay on reduced motion or interrupted routes.
  source=once(source,"if(b.classList.contains('ob-mode')&&['simple-r3','detailed-r3'].includes(target)){",`if(b.classList.contains('ob-mode')){
          if(exiting)return;
          const selectMode=()=>{
            if(ctl.signal.aborted||!b.isConnected)return;
            Promise.resolve(api.select(target,s)).then(accepted=>{if(accepted===false||target==='login')exiting=false;},()=>{exiting=false;});
          };
          if(target==='login'){
            exiting=true;
            const lens=b.querySelector('[data-icon-lens]')?.getAnimations?.()[0];
            if(lens)lens.finished.then(selectMode,()=>{if(api.reduced?.())selectMode();else exiting=false;});else selectMode();
            return;
          }`);
  source=once(source,"if(!exiting){exiting=true;modeMorph(b,false,()=>{if(!ctl.signal.aborted)api.select(target,s);});}","exiting=true;modeMorph(b,false,selectMode);");
  // The retained header sits outside the page. Measure the whole page, not
  // only the inset illustration column above the inline CTAs.
  // Do not measure a returning member card partway through its entry
  // animation. Back owns the transition until the original bounds are met.
  source=once(source,"if(button){exiting=false;button.focus({preventScroll:true});modeMorph(button,true,()=>{});}",`if(button){
        const grid=button.closest('.ob-mode-grid');
        if(grid)grid.style.animation='none';
        exiting=false;button.focus({preventScroll:true});modeMorph(button,true,()=>{});
      }`);
  source=once(source,"const from=button.getBoundingClientRect(),to=main.getBoundingClientRect();",
    "const from=button.getBoundingClientRect(),to=root.getBoundingClientRect();");
  source=once(source,"shell.append(ghost);",`if(button.classList.contains('simple')){
        ghost.style.boxSizing='border-box';ghost.style.border=color.border;
      }
      shell.append(ghost);`);
  source=once(source,"borderRadius:radius,opacity:.92","borderRadius:radius,opacity:button.querySelector('[data-intro-icon]') ? .32 : .92");
  source=once(source,"'<h2>사업자 정보</h2><dl>'","'<dl>'");
  source=once(source,"    const prefix=shell.classList.contains('member')?'member':'guest';",`    const prefix=shell.classList.contains('member')?'member':'guest';
    let companyHeaderInert=null,companyMotion=null,companyEpoch=0;
    const restoreCompanyHeader=()=>{const header=api.applicationHeader?.element;if(header&&companyHeaderInert!==null){header.inert=companyHeaderInert;companyHeaderInert=null;}};`);
  source=once(source,"      if(badge){badge.textContent=count>99?'99+':String(count);badge.hidden=!count;}",`      if(badge){
        badge.classList.add('t-badge');badge.hidden=false;badge.setAttribute('aria-hidden','true');
        let dot=badge.querySelector('.t-badge-dot');if(!dot){dot=document.createElement('span');dot.className='t-badge-dot';badge.replaceChildren(dot);}
        const label=count>99?'99+':String(count),open=String(count>0);
        if(dot.textContent!==label){
          if(open==='true'&&badge.dataset.open==='true'&&!api.reduced?.()){
            // Reuse the source entrance for the new number, including rapid replacements.
            // Commit the closed style in this task so the reset never paints.
            badge.dataset.badgeReset='';badge.dataset.open='false';
            void dot.offsetWidth;
            delete badge.dataset.badgeReset;
          }
          dot.textContent=label;dot.dataset.capped=String(count>99);
        }
        if(badge.dataset.open!==open)badge.dataset.open=open;
      }`);
  source=once(source,'    if(quick){\n      noticeState(brandMenu?.inspect());',`    const unsubscribeNotice=api.applicationHeader?.subscribe?.(noticeState);
    if(quick){
      noticeState(brandMenu?.inspect());`);
  source=section(source,'    function show(open){',"    on(shell,'click',e=>{",`    function show(open,{immediate=false,restoreFocus=true}={}){
      const wasHidden=shade.hidden||companyEpoch===0,version=++companyEpoch;
      const fromOpacity=wasHidden?'0':getComputedStyle(shade).opacity;
      const fromTransform=wasHidden?'translateY(100%)':getComputedStyle(modal).transform;
      companyMotion?.cancel();companyMotion=null;
      const header=api.applicationHeader?.element;
      if(open){
        if(header){if(companyHeaderInert===null)companyHeaderInert=Boolean(header.inert);header.inert=true;}
        quickMenu?.close();endDrag();controller?.activate();magnetic?.reset();modeIcons?.pause();pill?.pause();brandMenu?.pause();
        if(wasHidden){
          paused=stage.getAnimations?.({subtree:true}).filter(a=>a.playState==='running')||[];
          for(const animation of paused)animation.pause();
          for(const svg of stage.querySelectorAll('svg'))svg.pauseAnimations?.();
        }
        shade.hidden=false;shade.setAttribute('popover','manual');
        if(shade.showPopover&&!shade.matches(':popover-open'))shade.showPopover();
        stage.inert=true;shell.classList.add('footer-open');
      }
      shade.dataset.researchOpen=String(open);
      shade.style.opacity=open?'1':'0';modal.style.transform=open?'none':'translateY(100%)';
      const finish=()=>{
        if(version!==companyEpoch||ctl.signal.aborted)return;
        companyMotion=null;
        if(open){controller?.reset();grip.focus({preventScroll:true});return;}
        if(shade.hidePopover&&shade.matches(':popover-open'))shade.hidePopover();shade.hidden=true;shade.style.removeProperty('opacity');modal.style.removeProperty('transform');
        controller?.deactivate();controller?.reset();restoreCompanyHeader();stage.inert=false;shell.classList.remove('footer-open');
        modeIcons?.resume();pill?.resume();brandMenu?.resume();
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
        if(version!==companyEpoch||ctl.signal.aborted)return;
        for(const animation of motions)animation.cancel();finish();
      });
    }
`);
  source=once(source,"const [target,s]=b.dataset.mfGo.split('/');",`const [target,s]=b.dataset.mfGo.split('/');
        if(target==='terms'&&!shade.hidden){
          const height=modal.getBoundingClientRect().height;
          show(false,{immediate:true,restoreFocus:false});
          root.dispatchEvent(new CustomEvent('order:footer-terms',{bubbles:true,detail:{height,restore(){if(!ctl.signal.aborted){show(true,{immediate:true});b.focus({preventScroll:true});}}}}));
        }`);
  source=once(source,'return ()=>{endDrag();clearTimeout(clickReset);cancelMode();','return ()=>{restoreCompanyHeader();unsubscribeNotice?.();endDrag();clearTimeout(clickReset);cancelMode();');
  source=once(source,"    if(state==='company')show(true);","    on(root,'order:research-leave',()=>{if(!shade.hidden)show(false);});\n    if(state==='company')show(true);");
  source=once(source,'return ()=>{restoreCompanyHeader();',"return ()=>{companyEpoch++;companyMotion?.cancel();if(shade.hidePopover&&shade.matches(':popover-open'))shade.hidePopover();if(api.applicationHeader)brandMenu?.resume();restoreCompanyHeader();");
  return source;
}

export const researchOnboardingCss=String.raw`
#order-single #order-app-header .obm-brand[data-authenticated=false]{gap:4px}
#order-single #order-app-header .obm-brand .obm-trigger:is(:hover,:active){background:transparent;box-shadow:none}
#order-app-page .ob{isolation:auto}
@media(hover:hover) and (pointer:fine){
  #order-app-page .ob :is(.ob-login,.ob-mode.detail):hover>[data-magnetic-material]{background-color:var(--action-hover-blue)!important;border-color:var(--action-hover-blue)!important}
}
#order-app-page .ob.footer-open .ob-stage>:not(header){filter:none;transform:none;border-radius:0}
#order-app-page .ob .ob-shade{position:fixed;inset:0;z-index:100;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:rgb(22 29 36 / 35%);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);overflow:hidden}
#order-app-page .ob .ob-shade::backdrop{background:transparent}
#order-app-page .ob .ob-drawer{max-height:82dvh;animation:none}
#order-app-page .ob .ob-art-caption,#order-app-page .ob .ob-art-caption .ob-art-detail,#order-app-page .ob .ob-art-caption small{font-size:14px;line-height:24px}
/* The member artboards already include the introduction copy's top inset.
   The shared live header occupies its original 78px grid row. */
#order-app-page .ob .ob-main{padding-top:0}
#order-app-page .ob .ob-main:is(.step-1,.step-2,.step-3){grid-template-rows:177px minmax(328px,1fr) 91px}
#order-app-page .ob .ob-main:is(.step-1,.step-2,.step-3) .ob-copy{padding-top:46px}
#order-app-page .ob .ob-main:is(.step-1,.step-2,.step-3) .ob-copy h1{height:71px}
#order-app-page .ob .ob-main:is(.step-1,.step-2,.step-3) .ob-copy p{height:45px}
#order-app-page .ob .ob-main:is(.step-1,.step-2,.step-3) .ob-visual{padding-top:32px}
#order-app-page .ob .ob-art{width:min(100%,287px);height:226px;object-fit:contain}
#order-app-page .ob .ob-art-caption{margin-top:12px}
#order-app-page .ob .ob-art-caption small{margin-top:0}
#order-app-page .ob .ob-mode.card:active{transform:none}
@media(max-height:720px){#order-app-page .ob .ob-main:is(.step-1,.step-2,.step-3){grid-template-rows:151px minmax(268px,1fr) 54px}#order-app-page .ob .ob-main:is(.step-1,.step-2,.step-3) .ob-copy{padding-top:20px}#order-app-page .ob .ob-main:is(.step-1,.step-2,.step-3) .ob-visual{padding-top:12px}#order-app-page .ob .ob-art{height:170px}}
/* Preserve the 5px dots and 25px spring. The visible dot isn't the hit area. */
#order-app-page .ob .ob-pages{padding-inline:6px}
#order-app-page .ob .ob-pages button:not([aria-current]){width:24px}
/* A compact phone still needs the entire login or mode tray in view. */
@media(max-height:605px){
  #order-app-page .ob .ob-main:is(.step-1,.step-2,.step-3){grid-template-rows:145px minmax(217px,1fr) 48px}
  #order-app-page .ob .ob-main:is(.step-1,.step-2,.step-3) .ob-copy{padding-top:14px}
  #order-app-page .ob .ob-main:is(.step-1,.step-2,.step-3) .ob-pages{margin-top:0}
  #order-app-page .ob .ob-art{height:121px}
}
#order-app-page .ob.member .step-2 .ob-art-caption small{font-size:10px}
#order-app-page .ob.member .ob-tasks .ob-mode.simple{border-width:2px}
#order-app-page .ob.member .ob-mode.card.simple{border-width:3px}
/* Both titles share a baseline below a 60px illustration row. */
#order-app-page .ob.member .ob-mode.card [data-intro-icon=search]{width:52px;height:60px;stroke-width:2.5}
#order-app-page .ob.member .ob-mode.card span:not(:has(svg,span)){position:relative;top:2px}
#order-app-page .ob.member .ob-mode.card [data-intro-icon=file-search]{width:60px;height:60px}
#order-app-page .ob .ob-mode.card:not(:disabled,[aria-disabled=true]){cursor:pointer}
#order-app-page .ob.guest .ob-mode.card.needs-login:not(:disabled,[aria-disabled=true]){color:#20272a}
@media(hover:hover) and (pointer:fine){
  #order-app-page .ob.guest .ob-mode.card.simple:not(:disabled,[aria-disabled=true]):hover{background:var(--action-hover-blue);border-color:var(--action-hover-blue)}
  #order-app-page .ob.guest .ob-mode.card.needs-login:not(:disabled,[aria-disabled=true]):hover{background:#e7ecf3;border-color:#e7ecf3}
}
${onboardingGooeyCss}
/* Only the disc behind the hovered button changes colour. The transparent
   hit targets, badge and icon strokes keep their original paint. */
#order-app-page .ob.member .pm-gooey-menu{--pm-gooey-surface:#315de6;-webkit-tap-highlight-color:transparent}
#order-app-page .ob.member .pm-gooey-menu .t-badge-dot{color:var(--ob-ink,#20272b)}
@media(hover:hover) and (pointer:fine){
  #order-app-page .pm-gooey-menu:has(>.pm-gooey-trigger:hover) .pm-gooey-surface circle:first-child,
  #order-app-page .pm-gooey-menu:has(.pm-gooey-action:nth-child(1):hover) .pm-gooey-surface circle:nth-child(2),
  #order-app-page .pm-gooey-menu:has(.pm-gooey-action:nth-child(2):hover) .pm-gooey-surface circle:nth-child(3),
  #order-app-page .pm-gooey-menu:has(.pm-gooey-action:nth-child(3):hover) .pm-gooey-surface circle:nth-child(4){fill:#284fbd}
}
#order-app-page .ob.member .pm-gooey-menu[inert] .pm-gooey-action{visibility:hidden!important}
#order-app-page .ob.member:has(.step-4) .pm-gooey-menu{bottom:max(25px,env(safe-area-inset-bottom,0px))}
/* The last slide's default 525px stage extends past a 568px phone below
   the 78px header. Keep 195px below the cards for the fan and safe area. */
@media(max-height:620px){
  #order-app-page .ob.member .ob-stage:has(.step-4){max-height:calc(100dvh - 78px)}
  #order-app-page .ob.member .ob-mode.card{max-height:max(134px,calc(100dvh - 434px))}
}

/* Short phones have less room than the fan above the pager. Let only the
   decorative egg yield space, keeping the caption and actions legible. */
@media(max-width:500px){
  #order-app-page .ob.member .ob-illustration{max-height:calc(100% + 14px);--fan-room:106px}
  #order-app-page .ob.member .ob-art{min-height:0}
  #order-app-page .ob.member .ob-art-caption{flex:none}
  #order-app-page .ob.member .ob-stage:has(.pm-gooey-menu[data-fan-visible]) .ob-illustration{max-height:calc(100% - var(--fan-room))}
}
@media(max-width:500px) and (max-height:720px){
  #order-app-page .ob.member .ob-illustration{--fan-room:133px}
}
@media(max-width:500px) and (max-height:605px){
  #order-app-page .ob.member .ob-stage:has(.pm-gooey-menu[data-fan-visible]) .ob-art{opacity:0}
  #order-app-page .ob.member .ob-stage:has(.pm-gooey-menu[data-fan-visible]) .step-2 .ob-art-caption{translate:0 -22px}
}
@media(max-width:500px) and (prefers-reduced-motion:no-preference){
  #order-app-page .ob.member .ob-art{transition:opacity 100ms}
  #order-app-page .ob.member .step-2 .ob-art-caption{transition:translate 150ms cubic-bezier(.22,1,.36,1)}
  #order-app-page .ob.member .ob-illustration{transition:max-height 150ms cubic-bezier(.22,1,.36,1)}
}
/* Transitions.dev 03-notification-badge. The badge owns its pop; the bell stays still. */
#order-single{--badge-slide-dur:260ms;--badge-pop-dur:500ms;--badge-pop-close-dur:180ms;--badge-fade-dur:400ms;--badge-fade-close-dur:180ms;--badge-blur:2px;--badge-offset-x:-8.2px;--badge-offset-y:12.4px;--badge-slide-ease:cubic-bezier(0.22,1,0.36,1);--badge-pop-ease:cubic-bezier(0.34,1.36,0.64,1);--badge-close-ease:cubic-bezier(0.4,0,0.2,1)}
@keyframes t-badge-slide-in {
  from { transform: translate(var(--badge-offset-x), var(--badge-offset-y)); }
  to   { transform: translate(0, 0); }
}
.t-badge {
  position: absolute;
  top: -6px;
  right: -8px;
  pointer-events: none;
  will-change: transform;
}
.t-badge[data-open="true"] {
  animation: t-badge-slide-in var(--badge-slide-dur) var(--badge-slide-ease);
}
.t-badge-dot {
  display: block;
  transform-origin: center;
  transform: scale(1);
  opacity: 1;
  filter: blur(0);
  transition:
    transform var(--badge-pop-dur)  var(--badge-pop-ease),
    opacity   var(--badge-fade-dur) var(--badge-pop-ease),
    filter    var(--badge-pop-dur)  var(--badge-pop-ease);
  will-change: transform, opacity, filter;
}
.t-badge[data-open="false"] .t-badge-dot {
  transform: scale(0);
  opacity: 0;
  filter: blur(var(--badge-blur));
  transition:
    transform var(--badge-pop-close-dur)  var(--badge-close-ease),
    opacity   var(--badge-fade-close-dur) var(--badge-close-ease),
    filter    var(--badge-pop-close-dur)  var(--badge-close-ease);
}
@media (prefers-reduced-motion: reduce) {
  .t-badge, .t-badge-dot { animation: none !important; transition: none !important; }
}
#order-app-page .ob .quick-unread.t-badge{top:-4px;right:-4px;min-width:0;padding:0;border:0;background:transparent;line-height:1}
#order-app-page .ob .quick-unread[data-badge-reset],#order-app-page .ob .quick-unread[data-badge-reset] .t-badge-dot{animation:none;transition:none}
#order-app-page .ob .quick-unread .t-badge-dot{display:flex;align-items:center;justify-content:center;box-sizing:border-box;width:20px;height:20px;padding:0;border:0;border-radius:999px;font:600 11px/1 system-ui;font-variant-numeric:tabular-nums}
#order-app-page .ob .quick-unread .t-badge-dot[data-capped=true]{font-size:9px}
`;
