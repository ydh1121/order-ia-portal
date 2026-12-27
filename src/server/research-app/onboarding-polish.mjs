import {browserFunction} from '../browser-source.mjs';
import {simpleBoltPath} from './order-menu.mjs';
import {introArt} from '#order/intro-art';
import {createCompanySheet} from './company-footer.mjs';
import {actionPressScale} from './interaction-polish.mjs';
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
  // Space the 44px discs at equal angles on a single radius. The first
  // disc clears the pager, and both role variants center on the 60° ray.
  source=once(source,'const destinations=[[-82,-20],[-22,-82],[-82,-82]];',`
    const radius=available.length===3?96:76;
    // Leave space above the quote actions while keeping the intro pager clear.
    const lift=group.classList.contains('research-quick')?12:0;
    const destinations=(available.length===3?[30,60,90]:[40,80]).map(deg=>{
      const angle=deg*Math.PI/180;
      return [deg===90?0:-radius*Math.cos(angle),-radius*Math.sin(angle)-lift];
    });`);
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
`);
  return section(source,'      items.forEach((item,i)=>{item.x.t=open?', '      kick();if(focus)trigger.focus',`      for(const {button} of items){
        button.tabIndex=open?0:-1;button.inert=!open;
        if(open)button.style.visibility='visible';else button.style.pointerEvents='none';
      }
`);
}

export function researchOnboardingMarkup(html){
  // Keep the original egg, shipping captions and mode picker in their own
  // scenes. Direct entry and in-place pagination consume this same markup.
  if(html.includes('data-intro-step="2"')){
    const placeholder=html.match(/<img class="ob-art"[^>]* data-intro-art[^>]*>/)?.[0];
    if(!placeholder)throw Error('RESEARCH_INTRO_DELIVERY_ART_MISSING');
    html=once(html,placeholder,introImage('farm-delivery'));
  }else if(html.includes('data-intro-step="3"')){
    html=once(html,'<div class="ob-visual"></div>',
      '<div class="ob-visual"><div class="ob-illustration">'+introImage('multiple-stores')+'</div></div>');
  }
  html=html.replace(/data-intro-icon="search"><g data-icon-lens>.*?<\/g>/g,
    'data-intro-icon="bolt"><g data-icon-lens data-icon-bolt><path d="'+simpleBoltPath+'"/></g>');
  return html.replaceAll('.ob.member:has(.step-4)', '.ob.member[data-intro-step="4"]').replace('<h2>사업자 정보</h2>','').replaceAll('<dd>등록 필요</dd>','<dd>미등록</dd>')
    .replace('<small>비회원도 가능해요</small>','').replace('<small>회원만 가능해요</small>','');
}

function introImage(name){
  return '<img class="ob-art" width="287" height="226" alt="" data-intro-art src="'+introArt(name)+'">';
}

// Keep the original hit area and native activation. A pointer never positions
// button text, even when a press starts near the edge of the control.
function introductionButtons(source){
  source=once(source,'let px=0,py=0,surfaceAnim=', 'let surfaceAnim=');
  source=section(source,'  const shift=(x,y,scale=1)=>','  const opts={signal:listeners.signal};',`  const pressedTransform='scale(${actionPressScale})';
  function stopAnimations(){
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
    surface.style.transform=label.style.transform=pressedTransform;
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
      // Even on a quick tap the two siblings complete one identical press.
      const frames=from=>[
        {transform:from},
        ...(remaining?[{transform:pressedTransform,offset:remaining/(remaining+150)}]:[]),
        {transform:'none'}
      ];
      const timing={duration:remaining+150,easing:'ease-out'};
      surfaceAnim=surface.animate?.(frames(a),timing);
      labelAnim=label.animate?.(frames(b),timing);
    }
  }
  function activateLogin(open){
    if(button.dataset.magneticAction==='pull')return;
    if(pressed)release({key:pressId});
    if(quiet()||!labelAnim?.finished){open();return;}
    // Reuse the release already in progress. Do not shrink or fade the
    // label again between native activation and the bottom sheet opening.
    button.dataset.magneticAction='pull';
    labelAnim.finished.then(()=>{
      if(button.dataset.magneticAction!=='pull')return;
      reset();open();
    },()=>{});
  }
  function setLabel(value){if(label.textContent!==value)label.textContent=value;}
`);
  source=once(source,"button.addEventListener('pointermove',lean,opts);","button.addEventListener('keydown',down,opts);button.addEventListener('keyup',release,opts);");
  source=once(source,'const control={setLabel,reset,destroy(){','const control={activateLogin,setLabel,reset,destroy(){');
  return once(source,"        const [target,s]=b.dataset.mfGo.split('/');",`        const [target,s]=b.dataset.mfGo.split('/');
        if(b.classList.contains('ob-login')&&magnetic?.activateLogin){
          magnetic.activateLogin(()=>{if(!ctl.signal.aborted&&b.isConnected)api.select(target,s);});
          return;
        }`);
}

// A preview has no mounted controls. It comes from the same cached scene
// as the committed page, so the image, cards and caption survive the handoff.
function introSwipe(stage,api,signal){
  const doc=stage.ownerDocument,win=doc.defaultView,cache=new Map();
  let main,step,neighbor,content=[],distance=0,frame=0,revision=0;
  const enabled=()=>api.introPreview&&!api.reduced?.()&&stage.clientWidth>0;
  function prepare(n){
    if(n<1||n>4||cache.has(n))return;
    const item={};cache.set(n,item);
    item.ready=api.introPreview(n).then(html=>{
      if(signal.aborted)return;
      const template=doc.createElement('template');template.innerHTML=html;
      const scene=template.content.querySelector('.ob .ob-main.step-'+n);
      if(!scene)throw Error('INTRO_SOURCE_UNAVAILABLE');
      const pane=doc.createElement('div');
      pane.className='ob-neighbor step-'+n;
      pane.dataset.introNeighbor=String(n);
      pane.inert=true;pane.setAttribute('aria-hidden','true');
      pane.append(scene.querySelector('.ob-copy'),scene.querySelector('.ob-visual'));
      item.pane=pane;
      for(const image of pane.querySelectorAll('img'))image.decode?.().catch(()=>{});
      return pane;
    }).catch(()=>{cache.delete(n);});
  }
  function clear(){
    ++revision;
    if(frame)win.cancelAnimationFrame(frame);
    frame=0;distance=0;
    for(const el of content)el.style.removeProperty('transform');
    neighbor?.remove();neighbor=null;
    stage.removeAttribute('data-intro-sliding');
  }
  function start(node,n){
    clear();main=node;step=n;
    content=[main.querySelector('.ob-copy'),main.querySelector('.ob-visual')];
    if(enabled()){prepare(n-1);prepare(n+1);}
  }
  function paint(dx,target){
    const width=stage.clientWidth,side=Math.sign(target-step),pane=cache.get(target)?.pane;
    distance=dx;stage.dataset.introSliding='';
    if(neighbor!==pane){
      neighbor?.remove();neighbor=pane;
      if(pane)stage.append(pane);
    }
    for(const el of content)el.style.transform='translate3d('+dx+'px,0,0)';
    if(pane)pane.style.transform='translate3d('+(dx+side*width)+'px,0,0)';
  }
  function drag(dx){
    if(!enabled())return;
    const n=step-Math.sign(dx),width=stage.clientWidth;
    if(frame)clear();
    const stamp=++revision;
    prepare(n);
    const item=cache.get(n);
    // A small, bounded resistance at the ends. No page wraps around.
    const offset=item?Math.max(-width,Math.min(width,dx)):Math.sign(dx)*Math.min(26,Math.abs(dx)*.16);
    paint(offset,n);
    if(item&&!item.pane)item.ready.then(pane=>{if(pane&&stamp===revision)paint(offset,n);});
  }
  function settle(n,arrive){
    const commit=Number.isInteger(n)&&n!==step&&n>=1&&n<=4;
    if(!enabled()||(!commit&&!distance)){clear();if(commit)arrive();return;}
    if(frame)win.cancelAnimationFrame(frame);
    const stamp=++revision,target=commit?n:step-Math.sign(distance);
    const run=()=>{
      if(stamp!==revision||signal.aborted)return;
      if(commit&&!cache.get(target)?.pane){clear();arrive();return;}
      const width=stage.clientWidth,from=distance,to=commit?Math.sign(step-n)*width:0;
      const duration=commit?Math.min(300,110+190*Math.abs(to-from)/width):180;
      const begin=win.performance.now();
      function tick(now){
        if(stamp!==revision||signal.aborted)return;
        const t=api.reduced?.()?1:Math.min(1,Math.max(0,now-begin)/duration);
        paint(to+(from-to)*(1-t)**3,target);
        if(t<1){frame=win.requestAnimationFrame(tick);return;}
        frame=0;
        if(commit)arrive();else clear();
      }
      tick(begin);
    };
    if(commit){prepare(n);cache.get(n).ready.then(run);}else run();
  }
  signal.addEventListener('abort',clear,{once:true});
  return {start,drag,settle,clear};
}

export function researchOnboardingSource(source){
  source=introductionButtons(source);
  // The same outlined lightning silhouette appears on both controls. An
  // upward charge precedes a quick downstroke and a soft return to rest.
  source=once(source,'  const lens = simple',`  if(simple)return '<svg aria-hidden="true" width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" data-intro-icon="bolt"><g data-icon-lens data-icon-bolt><path d="${simpleBoltPath}"/></g></svg>';
  const lens = simple`);
  source=once(source,'[[0,0,0],[2,-1,6],[-2,2,-6],[1,-1,4],[0,0,0]]','[[0,0,0],[.8,-1.6,6],[1.2,-2,8],[-1,1.6,-5],[.3,-.5,2],[0,0,0]]');
  source=once(source,'duration:page?800:1000','duration:page?800:640');
  // Remove guest captions from the runtime renderer as well as first paint.
  // Keep needs-login and the original login destination for feedback pins.
  source=once(source,"+(!member?'<small>'+(simple?'비회원도 가능해요':'회원만 가능해요')+'</small>':'')",'');
  source=onboardingMarketChartSource(onboardingCardResizeSource(source),{keepBell:true});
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

  // Let the browser pan a magnified page without advancing the carousel.
  // The slide is replaced on every step, so track zoom on the stable shell.
  source=once(source,"    on(shell,'pointerdown',e=>{",`
    const viewport=w.visualViewport;
    function syncIntroZoom(){
      const zoomed=viewport?.scale>1.01;
      shell.toggleAttribute('data-intro-zoomed',zoomed);
      if(zoomed)endDrag();
    }
    if(viewport){syncIntroZoom();on(viewport,'resize',syncIntroZoom);}
    on(shell,'pointerdown',e=>{
      if(e.pointerType==='touch'&&(e.isPrimary===false||viewport?.scale>1.01)){
        endDrag();return;
      }`);
  // A touch implicitly captures its initial child (art, text or a dot).
  // When the main surface takes over, the child's bubbling capture loss
  // must not terminate the new gesture. Vertical scrolling still cancels.
  source=once(source,"on(shell,'lostpointercapture',e=>{if(drag?.id===e.pointerId)endDrag();});",
    "on(shell,'lostpointercapture',e=>{if(drag?.id===e.pointerId&&drag.capture===e.target)endDrag();});");
  // Use the existing axis arbitration and route owner. The navigation,
  // login tray and footer never participate in the horizontal translation.
  source=once(source,'    function endDrag(){',`    const swipe=(${browserFunction(introSwipe)})(stage,api,ctl.signal);
    swipe?.start(main,step);
    function endDrag(released=false){
      if(!released&&drag?.axis==='x'&&!drag.dot)swipe?.settle();`);
  source=once(source,'      exiting=false;endDrag();','      exiting=false;endDrag();swipe?.start(main,step);');
  source=once(source,'    const go=n=>{','    const go=(n,slide=false)=>{');
  source=once(source,'      if(exiting||n===step||n<1||n>4)return;',
    '      if(exiting||n===step||n<1||n>4){if(slide)swipe?.settle();return;}');
  source=once(source,"      Promise.resolve(api.select('onboarding',prefix+'-'+n)).then(ok=>{if(ok===false&&request===stepRequest)exiting=false;},()=>{if(request===stepRequest)exiting=false;});",`
      const restore=()=>{if(request===stepRequest){exiting=false;swipe?.settle();}};
      const arrive=()=>{
        if(!ctl.signal.aborted&&request===stepRequest)Promise.resolve(api.select('onboarding',prefix+'-'+n)).then(ok=>{if(ok===false)restore();},restore);
      };
      if(slide&&swipe)swipe.settle(n,arrive);else arrive();`);
  source=once(source,"e.target.closest('button:not([data-mf-intro])')","exiting||e.target.closest('button:not([data-mf-intro])')&&!(swipe&&e.target.closest('.ob-mode.card'))");
  source=once(source,"      e.preventDefault();\n    });\n    on(w,'pointerup'",
    "      e.preventDefault();if(!drag.dot)swipe?.drag(e.clientX-drag.x);\n    });\n    on(w,'pointerup'");
  source=once(source,'const last=endDrag(),dx=','const last=endDrag(true),dx=');
  source=once(source,'go(Number(closest.dataset.mfIntro));','go(Number(closest.dataset.mfIntro),true);');
  source=once(source,'        }else go(step+(dx<0?1:-1));\n      }});',
    '        }else go(step+(dx<0?1:-1),true);\n      }else if(last.axis&&!dot)swipe?.settle();});');
  // Pagination is a requestAnimationFrame spring, outside getAnimations().
  source=once(source,'return {select,destroy(){if(frame!==null)cancelAnimationFrame(frame);',`return {select,
    pause(){if(frame!==null){cancelAnimationFrame(frame);frame=null;last=null;}},
    resume(){if(frame===null)select(selected);},
    destroy(){if(frame!==null)cancelAnimationFrame(frame);`);
  // Keep the authored icon trajectories. Idle starts are independently spaced
  // 2–3 s apart, including playback. A click fits one complete cycle inside
  // the button, including when activated without a preceding pointerdown.
  source=once(source,'Promise.all(active.map(a=>a.finished)).then(schedule,()=>{});', 'schedule();');
  source=once(source,"    button.addEventListener('pointerdown',play,{signal:signal.signal});",`    button.addEventListener('click',()=>{
      play();
      for(const motion of active)motion.playbackRate=motion.effect.getTiming().duration/260;
    },{signal:signal.signal});`);

  // Mode selection plays the card icon in place. Never stretch a copy of
  // the button over the page. Inline actions have no icon and proceed directly.
  source=once(source,"if(b.classList.contains('ob-mode')&&['simple-r3','detailed-r3'].includes(target)){",`if(b.classList.contains('ob-mode')){
          if(exiting)return;
          const selectMode=()=>{
            if(ctl.signal.aborted||!b.isConnected)return;
            Promise.resolve(api.select(target,s)).then(accepted=>{if(accepted===false||target==='login')exiting=false;},()=>{exiting=false;});
          };
          exiting=true;`);
  source=once(source,"if(!exiting){exiting=true;modeMorph(b,false,()=>{if(!ctl.signal.aborted)api.select(target,s);});}",`const lens=b.querySelector('[data-icon-lens]')?.getAnimations?.()[0];
          if(lens)lens.finished.then(selectMode,()=>{if(api.reduced?.())selectMode();else exiting=false;});
          else selectMode();`);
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
  source=once(source,"borderRadius:radius,opacity:.92","borderRadius:radius,opacity:button.querySelector('[data-intro-icon]') ? .32 : .92");
  source=once(source,"'<h2>사업자 정보</h2><dl>'","'<dl>'");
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
  // Keep one set of icons, labels and animation timings. Guest-only status
  // screens replace all member actions before attaching the controller.
  source=once(source,'quick.disabled=snapshot?.authenticated!==true;',
    'quick.disabled=!api.loginRequired&&snapshot?.authenticated!==true;');
  source=once(source,'],{trigger:quick,container:quick.parentElement,signal:ctl.signal,reduced:api.reduced});',
    '].map(item=>item&&api.loginRequired?{...item,run:api.loginRequired}:item),{trigger:quick,container:quick.parentElement,signal:ctl.signal,reduced:api.reduced});');
  // Lift the original notification controller into a single callable
  // owner. Other member pages use the very same permissions, destinations,
  // badge motion, pass order and chart handlers as the intro.
  const notices=source.slice(source.indexOf('    let quickMenu=null;'),source.indexOf('    const brandMenu=api.applicationHeader?.menu'));
  const dial=source.slice(source.indexOf('    const unsubscribeNotice='),source.indexOf("    on(window,'message'",source.indexOf('    const unsubscribeNotice=')));
  if(!notices.includes('function noticeState(')||!dial.includes('function syncQuick('))throw Error('RESEARCH_DIAL_OWNER_CHANGED');
  source=once(source,notices,'');
  source=once(source,'onStateChange(snapshot){noticeState(snapshot);context.onStateChange?.(snapshot);}', 'onStateChange(snapshot){context.onStateChange?.(snapshot);}');
  source=once(source,dial,`    const {quickMenu,unsubscribeNotice}=mountQuick(root,api,ctl,quick,brandMenu,on);
`);
  source=once(source,'  function mount(root,state,api) {',`  function mountQuick(root,api,ctl,quick,brandMenu,on){
    const w=root.ownerDocument.defaultView;
${notices}
${dial}
    return {quickMenu:{close:()=>quickMenu?.close(),destroy:()=>quickMenu?.destroy()},unsubscribeNotice};
  }
  window.ORDER_MOUNT_RESEARCH_DIAL=(root,nav,api,ctl)=>{
    const quick=root.ownerDocument.createElement('button');
    quick.type='button';quick.dataset.action='quick';
    quick.setAttribute('aria-haspopup','menu');quick.setAttribute('aria-expanded','false');
    quick.innerHTML=noticeIcon+'<span class="quick-unread" hidden></span>';
    nav.append(quick);
    const on=(el,key,fn)=>el.addEventListener(key,fn,{signal:ctl.signal});
    const {quickMenu,unsubscribeNotice}=mountQuick(root,api,ctl,quick,api.applicationHeader.menu,on);
    on(ctl.signal,'abort',()=>{unsubscribeNotice?.();quickMenu.destroy();});
  };
  function mount(root,state,api) {`);
  source=once(source,'    let paused=[];','');
  source=section(source,'    const controller=w.ORDER_QA_SHEET?.(modal,[grip]',"    on(shell,'click',e=>{",`    const show=${browserFunction(createCompanySheet)}({
      shell,stage,api,signal:ctl.signal,
      pause(){quickMenu?.close();endDrag();magnetic?.reset();modeIcons?.pause();pill?.pause();brandMenu?.pause();},
      resume(){modeIcons?.resume();pill?.resume();brandMenu?.resume();}
    });
`);
  source=once(source,"const [target,s]=b.dataset.mfGo.split('/');",`const [target,s]=b.dataset.mfGo.split('/');
        if(target==='terms'&&!shade.hidden){
          const height=modal.getBoundingClientRect().height;
          show(false,{immediate:true,restoreFocus:false});
          root.dispatchEvent(new CustomEvent('order:footer-terms',{bubbles:true,detail:{height,restore(){if(!ctl.signal.aborted){show(true,{immediate:true});b.focus({preventScroll:true});}}}}));
        }`);
  source=once(source,'return ()=>{endDrag();clearTimeout(clickReset);cancelMode();','return ()=>{if(api.applicationHeader)brandMenu?.resume();unsubscribeNotice?.();endDrag();clearTimeout(clickReset);cancelMode();');
  source=once(source,"    if(state==='company')show(true);","    on(root,'order:research-leave',()=>{if(!shade.hidden)show(false);});\n    if(state==='company')show(true);");
  return source;
}

// The actual buttons and their SVG backgrounds are siblings. Target one
// matching disc for each control, leaving the badge and other actions alone.
const dialDiscs=state=>['>.pm-gooey-trigger',...[1,2,3].map(n=>'.pm-gooey-action:nth-child('+n+')')]
  .map((target,i)=>'#order-single .pm-gooey-menu:has('+target+state+') .pm-gooey-surface circle:nth-child('+(i+1)+')').join(',\n');
const dialPress=':is(:active,[data-touch-pressed])';

export const researchOnboardingCss=String.raw`
#order-single #order-app-header .obm-brand[data-authenticated=false]{gap:4px}
#order-single #order-app-header .obm-brand .obm-trigger:is(:hover,:active){background:transparent;box-shadow:none}
#order-app-page .ob{isolation:auto}
#order-app-page .ob .ob-main{touch-action:pan-y}
#order-app-page .ob[data-intro-zoomed] .ob-main{touch-action:auto}
#order-single .ob footer>[data-company-open]{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:44px;padding:0 12px;background:none;border:0;box-shadow:none;font-family:inherit;font-size:13px;line-height:20px;font-weight:500;color:#617387;cursor:pointer}
@media(hover:hover){#order-single .ob footer>[data-company-open]:hover{color:#315de6}}
#order-app-quote:not([hidden]):has(#page-form.active:not([hidden])){display:flex;flex-direction:column}
#order-app-quote .quote-company{width:100%;max-width:none;margin:auto 0 0;padding:12px 0 max(16px,env(safe-area-inset-bottom));box-sizing:border-box}
#order-single #order-app-quote [data-research-quote] .main:has(#page-form.active:not([hidden])){padding-bottom:0}
#order-app-quote .quote-company footer{text-align:center}
#order-app-quote:not(:has(#page-form.active:not([hidden]))) .quote-company{display:none}
#order-app-quote .ob-drawer{box-sizing:border-box;scrollbar-width:none}
@media(hover:hover) and (pointer:fine){
  #order-app-page .ob :is(.ob-login,.ob-mode.detail):hover>[data-magnetic-material]{background-color:var(--action-hover-blue)!important;border-color:var(--action-hover-blue)!important}
}
#order-app-page .ob.footer-open .ob-stage>:not(header){filter:none;transform:none;border-radius:0}
#order-single .ob .ob-shade{position:fixed;inset:0;z-index:100;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:rgb(22 29 36 / 35%);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);overflow:hidden}
#order-single .ob .ob-shade::backdrop{background:transparent}
#order-single .ob .ob-drawer{max-height:82dvh;animation:none}
#order-app-page .ob .ob-art-caption,#order-app-page .ob .ob-art-caption .ob-art-detail,#order-app-page .ob .ob-art-caption small{font-size:14px;line-height:24px}
/* The member artboards already include the introduction copy's top inset.
   The shared live header occupies its original 78px grid row. */
#order-app-page .ob .ob-main{padding-top:0}
#order-app-page .ob.member :is(.ob-main,.ob-neighbor):is(.step-1,.step-2,.step-3){grid-template-rows:177px minmax(328px,1fr) 91px}
#order-app-page .ob :is(.ob-main,.ob-neighbor):is(.step-1,.step-2,.step-3) .ob-copy{padding-top:46px}
#order-app-page .ob :is(.ob-main,.ob-neighbor):is(.step-1,.step-2,.step-3) .ob-copy h1{height:71px}
#order-app-page .ob :is(.ob-main,.ob-neighbor):is(.step-1,.step-2,.step-3) .ob-copy p{height:45px}
#order-app-page .ob :is(.ob-main,.ob-neighbor):is(.step-1,.step-2,.step-3) .ob-visual{padding-top:32px}
#order-app-page .ob .ob-art{width:min(100%,287px);height:226px;object-fit:contain}
#order-app-page .ob .ob-copy,#order-app-page .ob .ob-art-caption{--ob-muted:#6b7684}
#order-app-page .ob .ob-art-caption{margin-top:12px}
#order-app-page .ob .ob-art-caption small{margin-top:0}
#order-app-page .ob .ob-mode.card:active{transform:none}
@media(max-height:720px){#order-app-page .ob.member :is(.ob-main,.ob-neighbor):is(.step-1,.step-2,.step-3){grid-template-rows:151px minmax(268px,1fr) 54px}#order-app-page .ob :is(.ob-main,.ob-neighbor):is(.step-1,.step-2,.step-3) .ob-copy{padding-top:20px}#order-app-page .ob :is(.ob-main,.ob-neighbor):is(.step-1,.step-2,.step-3) .ob-visual{padding-top:12px}#order-app-page .ob .ob-art{height:170px}}
/* Preserve the 5px dots and 25px spring. The visible dot isn't the hit area. */
#order-app-page .ob .ob-pages{padding-inline:6px}
#order-app-page .ob .ob-pages button:not([aria-current]){width:24px}
/* A compact phone still needs the entire login or mode tray in view. */
@media(max-height:605px){
  #order-app-page .ob.member :is(.ob-main,.ob-neighbor):is(.step-1,.step-2,.step-3){grid-template-rows:145px minmax(217px,1fr) 48px}
  #order-app-page .ob :is(.ob-main,.ob-neighbor):is(.step-1,.step-2,.step-3) .ob-copy{padding-top:14px}
  #order-app-page .ob .ob-main .ob-pages{margin-top:0}
  #order-app-page .ob .ob-art{height:121px}
}
#order-app-page .ob.member .ob-neighbor.step-4{grid-template-rows:auto minmax(270px,1fr) 90px}
/* The fourth guest page uses the same three rows as the illustrations.
   Its shorter title leaves room for the cards within the visual row. */
#order-app-page .ob.guest :is(.ob-main,.ob-neighbor){grid-template-rows:177px minmax(342px,1fr) 91px}
#order-app-page .ob.guest .step-4 .ob-visual{padding-top:58px}
#order-app-page .ob .ob-stage[data-intro-sliding]{overflow-x:clip}
#order-app-page .ob .ob-neighbor{position:absolute;inset:0;grid-area:1/1/2/2;display:grid;pointer-events:none;user-select:none}
/* Fit the tallest caption and both mode cards in the same row. Below
   568px the minimum sizes take precedence and the page scrolls vertically. */
@media(max-height:815px){
  #order-app-page .ob.guest :is(.ob-main,.ob-neighbor){grid-template-rows:151px minmax(268px,1fr) 54px}
  #order-app-page .ob.guest :is(.ob-main,.ob-neighbor) .ob-copy{padding-top:20px}
  #order-app-page .ob.guest :is(.ob-main,.ob-neighbor) .ob-visual{padding-top:12px}
  #order-app-page .ob.guest .ob-art{height:clamp(170px,calc(100dvh - 509px),226px)}
  #order-app-page .ob.guest :is(.ob-main,.ob-neighbor).step-4 .ob-visual{padding-top:0}
  #order-app-page .ob.guest .ob-mode-grid{max-width:380px}
  #order-app-page .ob.guest .ob-pages{margin-top:0}
}
@media(max-height:661px){
  #order-app-page .ob.guest .ob-stage{grid-template-rows:minmax(382px,1fr) auto 52px}
  #order-app-page .ob.guest .ob-stage>footer{padding-top:4px}
  #order-app-page .ob.guest :is(.ob-main,.ob-neighbor){grid-template-rows:145px minmax(189px,1fr) 48px}
  #order-app-page .ob.guest :is(.ob-main,.ob-neighbor) .ob-copy{padding-top:14px}
  #order-app-page .ob.guest .ob-art{height:clamp(93px,calc(100dvh - 473px),170px)}
}
#order-app-page .ob.member .step-2 .ob-art-caption small{font-size:10px}
#order-app-page .ob.member .ob-tasks .ob-mode.simple{border-width:2px}
#order-app-page .ob .ob-mode.card.simple{background:#fff;border-width:3px;color:var(--ob-blue)}
#order-app-page .ob .ob-mode.card.detail{background:var(--ob-blue);border-color:var(--ob-blue);color:#fff}
/* Both titles share a baseline below a 60px illustration row. */
#order-app-page .ob .ob-mode.card [data-intro-icon=bolt]{width:60px;height:60px;stroke-width:2}
#order-app-page .ob .ob-mode.card span:not(:has(svg,span)){position:relative;top:2px}
#order-app-page .ob .ob-mode.card [data-intro-icon=file-search]{width:60px;height:60px}
#order-app-page .ob .ob-mode.card:not(:disabled,[aria-disabled=true]){cursor:pointer}
${onboardingGooeyCss}
/* The bell and each action stay distinct on primary buttons and white cards. */
#order-single .pm-gooey-menu{--pm-gooey-surface:#192638;-webkit-tap-highlight-color:transparent}
#order-single .pm-gooey-menu .pm-gooey-surface{fill:var(--pm-gooey-surface);filter:drop-shadow(0 3px 7px #0a193333)}
#order-single .pm-gooey-menu .pm-gooey-surface circle{stroke:white;stroke-width:2;paint-order:stroke fill}
#order-single .pm-gooey-menu[data-open=true]::before{
  content:"";position:absolute;right:-24px;bottom:49px;width:210px;height:158px;pointer-events:none;z-index:-2;
  background:radial-gradient(ellipse at 63% 50%,#fff9 20%,transparent 70%)
}
@media(hover:hover) and (pointer:fine){
  ${dialDiscs(':hover')}{fill:#34475f}
}
${dialDiscs(dialPress)}{fill:#0d1522}
@media(prefers-reduced-motion:no-preference){
  #order-single .pm-gooey-menu :is(.pm-gooey-surface circle,.pm-gooey-icon,.ob-notice-icon){
    transform-box:fill-box;transform-origin:center;transition:scale 150ms ease
  }
  ${dialDiscs(dialPress)},
  #order-single .pm-gooey-menu :is(.pm-gooey-trigger,.pm-gooey-action)${dialPress}>:is(.ob-notice-icon,.pm-gooey-icon){scale:var(--action-press-scale)}
}
#order-app-page .ob.member .pm-gooey-menu[inert] .pm-gooey-action{visibility:hidden!important}
/* The last slide's default 525px stage extends past a 568px phone below
   the 78px header. Keep 195px below the cards for the fan and safe area. */
@media(max-height:620px){
  #order-app-page .ob.member .ob-stage:has(.step-4){max-height:calc(100dvh - 78px)}
  #order-app-page .ob .ob-mode.card{max-height:max(134px,calc(100dvh - 434px))}
}

/* The speed dial floats above the slide. Only the viewport sizes the artwork,
   so opening or closing the fan never moves the illustration or caption. */
@media(max-width:500px){
  #order-app-page .ob.member .ob-illustration{max-height:calc(100% + 14px)}
  #order-app-page .ob.member .ob-art{min-height:0}
  #order-app-page .ob.member .ob-art-caption{flex:none}
}
/* One viewport anchor for the intro and the shared dial. The quote buttons
   use the same safe-area offsets and cannot slide beneath the bell. */
#order-single{
  --dial-right:max(env(safe-area-inset-right,0px),clamp(18px,6.4%,40px),calc(50% - 280px));
  --dial-bottom:max(25px,env(safe-area-inset-bottom,0px))
}
#order-app-page .ob.member .ob-quick.pm-gooey-menu,
#order-single .research-quick{
  position:fixed;top:auto;left:auto;right:var(--dial-right);bottom:var(--dial-bottom);z-index:12
}
#order-single[data-member-tools]::after{content:"";display:block;height:calc(64px + var(--dial-bottom))}
/* On narrow screens the last footer link also needs to clear the open fan. */
@media(max-width:480px){
  #order-single[data-member-tools]:has(#order-app-quote #page-form.active)::after{height:calc(124px + var(--dial-bottom))}
}
html:has(#order-single[data-member-tools]){scroll-padding-bottom:calc(96px + env(safe-area-inset-bottom,0px))}
#order-single[data-member-tools] #order-app-quote #page-form.active>.form-primary-actions{
  position:fixed;bottom:0;left:0;right:0;z-index:10;display:grid;
  grid-template-columns:clamp(68px,21vw,96px) minmax(0,1fr);gap:10px;
  width:auto;margin:0;
  padding:12px calc(var(--dial-right) + 58px) calc(var(--dial-bottom) - 3px) max(var(--dial-right),env(safe-area-inset-left,0px));
  background:white;border-top:1px solid #edf0f4;box-shadow:0 -5px 16px #12213208
}
#order-single[data-member-tools] #order-app-quote #page-form.active>.form-primary-actions button{
  min-width:0;padding-inline:4px;font-size:clamp(13px,4vw,16px)
}
#order-single .research-quick{--pm-gooey-ink:white}
#order-single .research-quick .pm-gooey-surface>g{filter:none}
#order-single .research-quick>.pm-gooey-trigger{display:grid;place-items:center;position:relative;width:46px;height:46px;padding:0;border:0;border-radius:50%;color:white;background:none}
#order-single .research-quick .pm-gooey-action{color:white}
#order-single .research-quick .t-badge-dot{color:white;background:#bf2e43}
#order-single .research-quick[inert] .pm-gooey-action{visibility:hidden!important}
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
:is(#order-app-page .ob,#order-single .research-quick) .quick-unread.t-badge{top:-4px;right:-4px;min-width:0;padding:0;border:0;background:transparent;line-height:1}
#order-app-page .ob .quick-unread[data-badge-reset],#order-app-page .ob .quick-unread[data-badge-reset] .t-badge-dot{animation:none;transition:none}
:is(#order-app-page .ob,#order-single .research-quick) .quick-unread .t-badge-dot{display:flex;align-items:center;justify-content:center;box-sizing:border-box;width:20px;height:20px;padding:0;border:0;border-radius:999px;font:600 11px/1 var(--font,Pretendard);font-variant-numeric:tabular-nums}
:is(#order-app-page .ob,#order-single .research-quick) .quick-unread .t-badge-dot[data-capped=true]{font-size:9px}
`;

// Reuse the approved footer, its policy links, and only the drawer's own
// styles. The calculator never mounts the introduction or its account menu.
export function quoteCompanyTemplate(html){
  const footer=html.match(/<footer><button [^>]*data-company-open[\s\S]*?<\/footer>/)?.[0];
  const drawer=html.match(/<section class="ob-shade" hidden>[\s\S]*?<p class="ob-copyright">[^<]*<\/p><\/section><\/section>/)?.[0];
  const styles=html.match(/\.ob \.ob-shade\{position:absolute;[\s\S]*?\.ob \[hidden\]\{display:none!important\}/)?.[0];
  const logo=html.match(/\.ob \.ob-dots-logo\{[\s\S]*?(?=\.ob\.footer-open \.ob-stage \*)/)?.[0];
  if(!footer||!drawer||!styles||!logo)throw Error('RESEARCH_COMPANY_TEMPLATE_CHANGED');
  return '<template data-quote-company>'+footer+'<style>'+(styles+logo).replaceAll('.ob ','.ob.quote-company ')+'</style>'+drawer+'</template>';
}
