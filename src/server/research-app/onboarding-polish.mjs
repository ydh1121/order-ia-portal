import {browserFunction} from '../browser-source.mjs';
import {introArt,quoteInput} from '#order/research-inputs';
import {introMarkup} from '../order-engine/browser/intro-pagination.mjs';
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

// Only the screen key, header and review shortcuts come from the catalogue.
// All visible steps, company information and their actions belong to the pinned product.
const targets={simple:'simple-r3/',detailed:'detailed-r3/'};
function customerStyles(){
  const styles=quoteInput('web/introduction.css').split('/* Introduction */')[1]?.split('/* End introduction */')[0];
  if(!styles?.includes('/* Introduction layout */'))throw Error('RESEARCH_INTRO_SOURCE_MISSING');
  return styles.split('/* Introduction layout */');
}
export function researchOnboardingMarkup(html){
  const match=html.match(/<section class="ob (member|guest) [^"]*" data-intro-step="([1-4])">/);
  if(!match)throw Error('RESEARCH_INTRO_FRAME_MISSING');
  const step=Number(match[2]),member=match[1]==='member';
  const opened=match[0].includes('footer-open');
  const brand=html.match(/<span class="ob-dots-logo"[^>]*>(<svg[\s\S]+?<\/svg>)/)?.[1];
  const header=html.match(/<header>[\s\S]+?<\/header>/)?.[0];
  const quick=html.match(/<nav class="ob-quick"[\s\S]+?<\/nav>/)?.[0];
  const name=['egg-cup','farm-delivery','multiple-stores'][step-1];
  const art=step===1?html.match(/<img class="ob-art"[^>]* data-intro-art[^>]*>/)?.[0]:
    name?'<img class="ob-art" width="287" height="226" alt="" data-intro-art src="'+introArt(name)+'">':'';
  if(!header||!brand||(member&&!quick)||(name&&!art))throw Error('RESEARCH_INTRO_ART_MISSING');
  const prefix=html.slice(0,match.index).replace(/<style id="r3-qa-interaction-intro">[\s\S]+?<\/style>/,
    ()=>'<style id="r3-qa-interaction-intro">'+customerStyles()[0]+'</style>');
  const frame=introMarkup({member,step,opened,brand,header,quick,art,targets});
  return prefix+frame+html.slice(html.lastIndexOf('</section>')+'</section>'.length);
}

function installIntroduction(mountIntroScene,targets){
  const noticeIcon = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ob-notice-icon"><path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/></svg>';
  const marketNoticeIcon = "<svg xmlns=\"http://www.w3.org/2000/svg\" class=\"ob-market-notice-icon\" aria-hidden=\"true\" focusable=\"false\" width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.65\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path data-shape=\"egg\" d=\"M9.7 21C5 21 2.1 18.1 2.1 14.1C2.1 9.3 5.9 2 10.3 2C13.9 2 17.3 7.1 18.2 11.5\"/><path data-currency=\"KRW\" stroke-width=\"1.2\" d=\"M5.2 8.2L7.5 15.8L10 9.5L12.4 15.8L14.7 8.2M4.9 10.8H14.9M5.8 13.4H14\"/><path data-shape=\"price-trend\" d=\"M12 20.6L15.5 16.8L17.9 18.6L21.8 13.2\"/></svg>";
  function mountQuick(root,api,ctl,quick,brandMenu,on){
    const w=root.ownerDocument.defaultView;
    let quickMenu=null;
    function noticeState(snapshot){
      if(!quick)return;
      const count=Number.isSafeInteger(snapshot?.unread)&&snapshot.unread>0?snapshot.unread:0,badge=quick.querySelector('.quick-unread');
      if(badge){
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
      }
      quick.setAttribute('aria-label','알림'+(count?' · 읽지 않은 알림 '+count+'개':''));
      quick.disabled=!api.loginRequired&&snapshot?.authenticated!==true;
      if(quick.disabled||['open','opening'].includes(snapshot?.phase))quickMenu?.close();
    }

    const unsubscribeNotice=api.applicationHeader?.subscribe?.(noticeState);
    if(quick){
      noticeState(brandMenu?.inspect());
      // The retained notification button owns the two connected destinations.
      // Its account menu remains the source of permissions and unread state.
      let deliveryRole;
      function syncQuick(){
        // Retained member slides can change the review persona without remounting.
        const delivery=['supplier','campaign'].includes(api.adapter?.context?.persona);
        if(deliveryRole===delivery)return;
        quickMenu?.destroy();deliveryRole=delivery;
        if(brandMenu)quickMenu=w.ORDER_ADMIN_MOTION?.mountGooey?.(root,[
        deliveryRole?{id:'delivery-request',label:'배송 요청',icon:"<svg aria-hidden=\"true\" width=\"22\" height=\"22\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M3 17H2V5h12v12H8M14 9h4l4 5v3h-2m-6 0h2\"/><circle cx=\"6\" cy=\"17\" r=\"2.2\"/><circle cx=\"18\" cy=\"17\" r=\"2.2\"/></svg>",run:()=>api.select('delivery-request','ready')}:{id:'order-pass',label:'오더 패스',icon:"<svg class=\"ob-notice-icon\" data-order-pass-icon aria-hidden=\"true\" focusable=\"false\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M4.5 4.5h15A2.5 2.5 0 0 1 22 7v2.5a2.5 2.5 0 0 0 0 5V17a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 17v-2.5a2.5 2.5 0 0 0 0-5V7a2.5 2.5 0 0 1 2.5-2.5Z\"/><path d=\"M16 5v2m0 4v2m0 4v2M12.5 13c0 4.2-6 4.2-6 0 0-2 1.45-5 3-5s3 3 3 5Z\"/></svg>",run:()=>brandMenu.open('manage.research.passes.grid',{title:'오더 패스'})},
        {id:'market-price',label:'계란 시세',icon:marketNoticeIcon,run:()=>w.ORDER_OPEN_EGG_MARKET({
          root,trigger:quick,readChart:api.readMarketChart,signal:ctl.signal,onNotifications:()=>brandMenu.open('notifications')
        })},
        deliveryRole?null:{id:'pass-order',label:'주문',icon:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4h3l2.2 11.2h10.6l2.2-8H6.2"/><circle cx="9" cy="19.5" r="1"/><circle cx="17.2" cy="19.5" r="1"/></svg>',run:()=>w.ORDER_OPEN_PASS_ORDER({root,trigger:quick,adapter:api.adapter,signal:ctl.signal,onPasses:()=>brandMenu.open('manage.quotes')})}
      ].map(item=>item&&api.loginRequired?{...item,run:api.loginRequired}:item),{trigger:quick,container:quick.parentElement,signal:ctl.signal,reduced:api.reduced});
      }
      syncQuick();on(root,'r3-onboarding-state',syncQuick);
    }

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
  function mount(root,state,api){
    const reviewQuick=(root,api,ctl,quick,brandMenu,on)=>{
      const shell=root.querySelector('.ob'),context=api.brandAccount||window.ORDER_BRAND_ACCOUNT_CONTEXT||{};
    on(window,'message',e=>{
      if(api.mode==='product')return;
      if(e.source!==parent||e.data?.scope!=='ORDER_R3_HOST'||e.data.type!=='memberArrival'||!brandMenu)return;
      shell.dataset.memberArrival='true';
      if(context.authenticated===true)brandMenu.arrival();
    });
      return mountQuick(root,api,ctl,quick,brandMenu,on);
    };
    return mountIntroScene(root,state,{...api,targets,mountQuick:reviewQuick,
      returnEvent:'r3-return-to-mode',stateEvent:'r3-onboarding-state',leaveEvent:'order:research-leave'});
  }
  return {id:'onboarding',mount};
}

export function researchOnboardingSource(){
  return "import {mountIntroScene} from '../web/intro-pagination.mjs';\nexport const modules=[("+
    browserFunction(installIntroduction)+")(mountIntroScene,"+JSON.stringify(targets)+")];";
}

const dialDiscs=state=>['>.pm-gooey-trigger',...[1,2,3].map(n=>'.pm-gooey-action:nth-child('+n+')')]
  .map((target,i)=>'#order-single .pm-gooey-menu:has('+target+state+') .pm-gooey-surface circle:nth-child('+(i+1)+')').join(',\n');
const dialPress=':is(:active,[data-touch-pressed])';

export const researchOnboardingCss=String.raw`
#order-single #order-app-header .obm-brand[data-authenticated=false]{gap:4px}
#order-single #order-app-header .obm-brand .obm-trigger:is(:hover,:active){background:transparent;box-shadow:none}
.ob .ob-quick{position:absolute;z-index:1;right:clamp(18px,6.4%,40px);bottom:156px;display:flex;flex-direction:column;align-items:end;gap:9px}
.ob.member[data-intro-step="4"] .ob-quick{bottom:25px}
.ob .ob-quick>button{width:46px;height:46px;border:1px solid #e5e8ef;border-radius:100%;background:white;color:var(--ob-blue);display:grid;place-items:center;box-shadow:0 1px 4px #20272b12;cursor:pointer}
.ob .ob-notice-icon{display:block;width:22px;height:22px}
.ob .ob-quick-items{display:grid;gap:3px;padding:6px;background:white;border:1px solid #dcdfe2;border-radius:12px;box-shadow:0 4px 20px #0002}
.ob .ob-quick-items button{border:0;border-radius:8px;padding:8px 14px;background:white;color:var(--ob-ink);font-size:14px;text-align:left;cursor:pointer}
.ob .ob-quick-items button:hover,.ob .ob-quick-items button:focus-visible{background:#eef4ff}
.ob .ob-quick-items{background:transparent;border:0;box-shadow:none;gap:9px;align-items:end}
.ob .ob-quick-items button{border-radius:999px;min-height:42px;padding:0 17px;background:#292f32;color:white;box-shadow:0 2px 8px #0002}
.ob .ob-quick-items button:hover,.ob .ob-quick-items button:focus-visible{background:#46515b}
 .ob .ob-quick-items{animation:none}.ob .ob-quick-items button{transform-origin:bottom right;animation:ob-dial .28s cubic-bezier(.23,.9,.44,1.14) both}.ob .ob-quick-items button:first-child{animation-delay:45ms}
.ob .ob-quick-items button { animation:none; }
.ob .ob-quick>button { position:relative; }
.ob .quick-unread { position:absolute; top:-3px; right:-3px; min-width:18px; padding:0 4px; border:2px solid white; border-radius:12px; background:#bf2e43; color:white; font:600 11px/16px system-ui; font-variant-numeric:tabular-nums; }
@media(prefers-reduced-motion:no-preference){@keyframes ob-dial{from{opacity:0;transform:translateY(18px) scale(.55)}to{opacity:1;transform:none}}}
#order-app-quote:not([hidden]):has(#page-form.active:not([hidden])){display:flex;flex-direction:column}
#order-app-quote .quote-company{width:100%;max-width:none;margin:auto 0 0;padding:12px 0 max(16px,env(safe-area-inset-bottom));box-sizing:border-box}
#order-single #order-app-quote [data-research-quote] .main:has(#page-form.active:not([hidden])){padding-bottom:0}
#order-app-quote .quote-company footer{text-align:center}
#order-app-quote:not(:has(#page-form.active:not([hidden]))) .quote-company{display:none}
#order-app-quote .ob-drawer{box-sizing:border-box;scrollbar-width:none}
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


export function researchIntroLayout(){return customerStyles()[1];}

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
