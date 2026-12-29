import {browserFunction} from '../browser-source.mjs';
import {introArt,quoteInput} from '#order/research-inputs';
import {introMarkup} from '../order-engine/browser/intro-pagination.mjs';
import {onboardingGooeyCss} from '../product-ui/onboarding-gooey-style.mjs';

import {createGooey,quickToolsCss,quickToolsBadgeCss} from './quick-tools.mjs';

const section=(source,start,end,replacement)=>{
  const from=source.indexOf(start),to=source.indexOf(end,from+start.length);
  if(from<0||to<0||source.indexOf(start,from+start.length)!==-1)throw Error('RESEARCH_ONBOARDING_SECTION_CHANGED');
  return source.slice(0,from)+replacement+source.slice(to);
};

// The retained script still owns the admin components. Its customer mount
// uses the same factory as the protected buyer entry.
export function researchGooeySource(source){
  return section(source,'  const gooeyOwners = new WeakMap();','  // A projected funnel',
    '  const mountGooey=('+browserFunction(createGooey)+')(win,motion);\n\n');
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

function installIntroduction(mountIntroScene,targets,createQuickTools){
  const {mountQuick,mountDial}=createQuickTools({
    mountGooey:window.ORDER_ADMIN_MOTION?.mountGooey,
    openEggMarketChart:window.ORDER_OPEN_EGG_MARKET,openPassOrder:window.ORDER_OPEN_PASS_ORDER
  });
  window.ORDER_MOUNT_RESEARCH_DIAL=mountDial;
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
  return "import {mountIntroScene} from '../web/intro-pagination.mjs';\nimport {createQuickTools} from '../research/quick-tools.mjs';\nexport const modules=[("+
    browserFunction(installIntroduction)+")(mountIntroScene,"+JSON.stringify(targets)+",createQuickTools)];";
}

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
${quickToolsCss}#order-app-page .ob.member .pm-gooey-menu[inert] .pm-gooey-action{visibility:hidden!important}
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
${quickToolsBadgeCss}`;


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
