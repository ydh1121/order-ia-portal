import {mountTouchPress} from '../order-engine/browser/quote-controls.mjs';
import {sharedArrowCss,directionArrow} from '../order-engine/browser/notification-preferences-ui.mjs';

/** Shared directional affordance for product controls, including panels mounted
 * after navigation. It does not own clicks, navigation, values or review UI. */
export function mountResearchArrowMotion(document, {signal} = {}) {
  const window = document.defaultView;
  const arrowPaths = new Map([['M15 5l-7 7 7 7', 'left'], ['M9 5l7 7-7 7', 'right']]);
  const selector = '.obm-chevron,.obm-back,[data-app-back],svg,button,a';
  let disposed = false;
  function enhance(element) {
    if (!element?.matches?.(selector) || element.closest('[data-research-annotation],.order-arrow-direction') || element.dataset.orderArrowEnhanced) return;
    const control = element.closest('button,a,[role="button"],[role="menuitem"]');
    if (!control || !control.closest('#order-single')) return;
    // The product account menu already supplies the glyph and its motion.
    if(element.matches('.obm-back,.obm-chevron')&&element.querySelector('.obm-arrow'))return;
    let direction;
    if (element.matches('.obm-back,[data-app-back]')) direction = 'left';
    else if (element.matches('.obm-chevron')) direction = 'right';
    else if (element.matches('button,a') && !element.querySelector('svg,img,input') && ['‹','›','←','→'].includes(element.textContent.trim())) direction = ['‹','←'].includes(element.textContent.trim()) ? 'left' : 'right';
    else if (element.tagName.toLowerCase() === 'svg' && element.children.length === 1) direction = arrowPaths.get(element.firstElementChild?.getAttribute('d'));
    if (!direction) return;
    if(element===control&&!control.getAttribute('aria-label')&&!control.getAttribute('aria-labelledby'))control.setAttribute('aria-label',direction==='left'?'이전 화면':'다음 화면');
    control.classList.add('t-learn'); element.dataset.orderArrowEnhanced = direction;
    if (element.tagName.toLowerCase() === 'svg') element.replaceWith(directionArrow(document,direction));
    else {element.replaceChildren(directionArrow(document,direction)); if (element !== control) element.setAttribute('aria-hidden', 'true');}
  }
  function scan(root) {
    if (disposed || !root?.querySelectorAll) return;
    enhance(root); for (const element of root.querySelectorAll(selector)) enhance(element);
  }
  const observer = new window.MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) if (node.nodeType === 1) scan(node);
  });
  function dispose() {if (disposed) return; disposed = true; observer.disconnect(); signal?.removeEventListener('abort', dispose);}
  if (signal?.aborted) {dispose(); return dispose;}
  scan(document.body); observer.observe(document.body, {childList:true,subtree:true});
  signal?.addEventListener('abort', dispose, {once:true}); return dispose;
}

// Choices share the press motion, but own their rest, hover and selected colors.
// Only filled primary actions darken on hover.
// Rubber-band and content transitions have their own timing. Button text and
// its surface must be pressed by the same amount, exactly once.
export const actionPressScale=0.98;
const activeAction='#order-single :is(.research-q2-lock button,.mf-mode-cards>button,.qa-admin .qa-number-pad button):not(:disabled,[aria-disabled=true],[data-magnetic-action])';
export function mountResearchTouchPress(document,signal){
  return mountTouchPress(document,signal,activeAction+',#order-single .pm-gooey-menu :is(.pm-gooey-trigger,.pm-gooey-action):not(:disabled,[aria-disabled=true])');
}

export {mountSheetViewport as mountResearchSheetViewport} from '../order-engine/browser/bottom-sheet.mjs';

export const drawerLayoutCss = `.research-drawer{position:fixed;inset:0;z-index:90;pointer-events:none}.research-drawer .drawer-scene{position:static;min-height:0}.research-drawer .drawer-dim{position:fixed;inset:0;pointer-events:auto}.research-drawer .functional-drawer{position:fixed;inset:auto 0 0;max-height:85dvh;overflow:auto;pointer-events:auto}.research-drawer .consult-tickets{max-height:25dvh;overflow:auto}.research-drawer [hidden]{display:none!important}`;

export const researchInteractionCss = String.raw`
#order-single{--action-hover-blue:#284fbd;--action-press-scale:${actionPressScale}}
#order-single .functional-drawer{box-shadow:0 -8px 40px #191f2812}
#order-single .r3-bottom-panel{--sheet-paper:var(--paper,#fff)}
#order-single .auth-sheet.t-modal.is-open{transform:none;will-change:auto}
@media (any-pointer:coarse){
  #order-app-page>.qa-screen:has(.ob.footer-open){
    position:static;overflow:visible;isolation:auto;container-type:normal
  }
  #order-single>.research-drawer:not([data-research-consult-entry]){
    position:absolute;inset:var(--sheet-origin,0px) 0 auto;
    /* On rotation CSS may resize one frame before the viewport event. */
    --sheet-viewport:clamp(100dvh,var(--sheet-floor,100dvh),100lvh + var(--sheet-pan,0px));
    height:var(--sheet-viewport);
    min-height:0;overflow:visible;background:transparent
  }
  /* In the connected consultation route only the sheet and dimmer remain.
     Keep the inline consultation picker in the page's normal flow. */
  #order-single>.research-drawer:not([data-research-consult-entry]) :is(.qa-screen,.drawer-scene){
    position:static;overflow:visible;container-type:normal;min-height:0;height:0;background:transparent
  }
  #order-single>.research-drawer:not([data-research-consult-entry]) :is(.drawer-dim,.functional-drawer){position:absolute!important}
}
#order-single .r3-bottom-panel{
  bottom:calc(-1 * var(--sheet-extension))!important;
  max-height:calc(min(840px,90dvh) + var(--sheet-extension));
  padding-bottom:calc(max(22px,env(safe-area-inset-bottom,0px)) + var(--sheet-extension))
}
#order-single .functional-drawer{
  max-height:calc(min(740px,85dvh) + var(--sheet-extension));
  padding-bottom:calc(max(30px,env(safe-area-inset-bottom,0px)) + var(--sheet-extension))
}
#order-single :is(.functional-drawer,.r3-bottom-panel,[data-withdraw-dialog] .auth-sheet){padding-top:0}
#order-single .r3-panel-dim{
  background:rgb(22 29 36 / 35%);
  -webkit-backdrop-filter:blur(5px);backdrop-filter:blur(5px)
}
@media (any-pointer:coarse){
  #order-single .r3-panel-dim{
    top:calc(-1 * var(--sheet-cap))!important;bottom:calc(-1 * var(--sheet-underlap))!important;
    height:auto!important;max-height:none;overscroll-behavior:none
  }
}
#order-single .r3-bottom-panel{
  transform-origin:center bottom;transition:none;translate:none;scale:none;
  --sheet-extension:var(--sheet-underlap,0px);
  overscroll-behavior-y:none;scroll-padding-bottom:calc(env(safe-area-inset-bottom,0px) + var(--sheet-extension));
  scroll-padding-top:48px
}
#order-single .r3-bottom-panel>.r3-panel-handle{
  position:sticky;top:0;left:auto;transform:none;z-index:5;display:grid;place-items:center;width:100%;
  min-height:32px;margin:0 auto;border-radius:0;background-color:var(--sheet-paper,#fff);
  box-shadow:-40px 0 var(--sheet-paper,#fff),40px 0 var(--sheet-paper,#fff)
}
#order-single .functional-drawer:has(>.drawer-close:not([hidden]))>.drawer-handle{height:44px}
#order-single .functional-drawer>.drawer-close{
  position:sticky;top:0;right:auto;z-index:6;margin:-44px -8px 0 auto
}
#order-single .functional-drawer:has(>.drawer-close:not([hidden]))>h1{margin-top:6px}
#order-single [data-withdraw-dialog] .auth-sheet>.sheet-handle{height:34px}
#order-single [data-withdraw-dialog] .sheet-handle::before{margin:0}
/* The wide withdrawal dialog floats above the edge. */
@container (width < 650px){
  #order-single [data-withdraw-dialog] .auth-sheet{
    --sheet-extension:var(--sheet-underlap,0px);
    bottom:calc(-1 * var(--sheet-extension));max-height:calc(100% - 20px + var(--sheet-extension));
    padding-bottom:calc(max(24px,env(safe-area-inset-bottom,0px)) + var(--sheet-extension));
    box-shadow:0 -12px 40px #101a2a12
  }
}
@media(hover:hover) and (pointer:fine){
  #order-single .oq-actions .oq-secondary[data-action=consult]:not(:disabled,[aria-disabled=true]):hover{background-color:#e7ecf3}
}
@media(prefers-reduced-motion:no-preference){
  ${activeAction}{transition-property:scale,background-color,color,border-color;transition-duration:150ms}
  ${activeAction}:is(:active,[data-touch-pressed]){scale:var(--action-press-scale);transform:none}
}
@media(prefers-reduced-motion:reduce){
  ${activeAction}:active{scale:none;transform:none}
}
${sharedArrowCss}
/* One surface and one neutral field palette throughout the account stack. */
/* The brand controller reserves 20px for both vertical insets. */
#order-single .obm-panel .obm-menu.t-morph-menu{background:#fff;border:0;box-shadow:none;padding:10px 12px}
#order-single .obm-panel .obm-label{margin-right:16px;overflow-wrap:anywhere}
#order-single .obm-panel .obm-row .t-badge[data-open=false]{position:absolute;right:42px}
#order-single .obm-panel .obm-row :is(.t-badge,.t-badge-dot){width:max-content;white-space:nowrap}
/* On a return to a narrower page, fill the still-contracting surface. */
#order-single .obm-panel .obm-surface[data-open=true]>.obm-menu{min-width:100%;min-height:100%}
#order-single .obm-panel[data-stack-moving=true] .obm-surface[data-open=true]{transition-timing-function:var(--stack-ease)}
/* The morph clips its contents. Place the resting shadow on that surface so
   it can separate white panels from white pages without an inset border or a
   shadow behind the logo while its points are still travelling. */
#order-single .obm-panel:not(:has([data-points-moving=true])) .obm-surface.t-morph[data-open=true]{box-shadow:0 12px 36px rgb(24 39 58 / 18%)}
#order-single .obm-panel .obm-page,#order-single .obm-panel .obm-panel-content{background:transparent}
#order-single .obm-panel .obm-row{background:transparent;border:0;box-shadow:none;min-height:48px;gap:12px}
#order-single .obm-panel .obm-row:hover{background:#f3f4f6}
/* Only the trigger inherits the retained catalogue's outline reset. */
@media(forced-colors:none){#order-single .obm-brand button.obm-trigger:focus-visible{outline:revert}}
@media(forced-colors:active){
  #order-single :is(.obm-brand .obm-trigger,.obm-panel .obm-row,.obm-panel .obm-back):focus-visible{outline:2px solid Highlight;outline-offset:-2px}
}
#order-single .obm-panel .obm-panel-head{height:44px;min-height:44px;align-items:center;gap:8px;margin:0 0 12px}
#order-single .obm-panel .obm-back{display:inline-flex;align-items:center;justify-content:center;flex:none;width:32px;min-width:32px;height:44px;min-height:44px;padding:0;border:0;border-radius:0;background:transparent;box-shadow:none;line-height:1}
#order-single .obm-panel .obm-heading{align-self:center;margin:0!important;line-height:24px!important}
#order-single .obm-panel .obm-chevron{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;line-height:1}
#order-single .obm-panel .obm-row .t-badge{position:static;inset:auto;display:flex;align-items:center;justify-content:center;flex:none;margin:0}
#order-single .obm-panel .obm-row .t-badge-dot{display:flex;align-items:center;justify-content:center;box-sizing:border-box;min-width:20px;height:20px;padding:0 5px;line-height:1;border-radius:999px}
#order-single .obm-panel .research-account-panel>.ops-panel{background:#f3f4f6;border:0;box-shadow:none}
#order-single .research-account-panel .account-session-actions{display:grid;gap:4px;margin-top:16px;padding-top:12px;border-top:1px solid #e9ebee}
#order-single .research-account-panel .account-session-actions button{min-height:44px;width:100%}
#order-single .research-account-panel :is([data-action=research-withdraw],[data-action=research-disconnect-confirm]){background:transparent;color:#b52b35}
#order-single .research-account-panel .account-provider{display:grid;gap:8px;padding:14px;margin:0 0 12px;overflow-wrap:anywhere;border-radius:14px}
#order-single .research-account-panel .account-provider p{margin:0;line-height:1.45;word-break:keep-all}
#order-single .research-account-panel .account-provider button{min-height:44px;background:#fff}
#order-single .research-account-panel .account-provider [hidden]{display:none}
#order-single .research-account-panel [role=status]:empty{display:none}
#order-single .research-account-panel[data-research-account-panel="profile.account"]>.mf-actions{margin-top:16px}
#order-app-page [data-application-scene]:has([data-withdraw-form]),#order-app-page .mf-page:has([data-withdraw-form]){min-height:0}
#order-app-page .mf-page:has([data-withdraw-form])>.page-title{margin:16px 0 20px}
#order-app-page .mf-withdraw-box{grid-template-columns:auto minmax(0,1fr);column-gap:16px;row-gap:4px;justify-items:start;align-items:center;padding:18px 20px;margin:0 0 20px;text-align:left;border-radius:16px}
#order-app-page .mf-withdraw-box>svg{grid-row:span 2}
#order-app-page .mf-withdraw-box :is(h2,p){margin:0;overflow-wrap:anywhere;text-align:left}
#order-app-page .mf-withdraw-box p{color:#526176}
#order-app-page [data-withdraw-form] .mf-actions{margin-top:8px}
#order-app-page:has([data-withdraw-form]){min-height:calc(100dvh - 122px)}
#order-app-page [data-withdraw-dialog]{position:fixed;background:transparent;inset:0;width:100%;height:100%;min-height:0;z-index:80}
#order-app-page [data-application-scene]:has([data-withdraw-dialog][open]){overflow:visible;z-index:80}
html:has(#order-app-page [data-withdraw-dialog][open]){overflow:hidden}
/* Restore the protected Figma Guest/Member frames only in this research header.
   Both words are [26,23.015625,71,25]; the independent Guest period reserves
   its original 9px in the 80px group. Member and account hit frames start at
   y=13. Keep canonical SVG sizing, paths and controllers; measure ink separately. */
#order-single #order-app-header .order-product-brand.obm-brand{padding-inline-end:0;--obm-mark-offset-y:-4px}
#order-single #order-app-header .order-product-brand.obm-brand .brand-word{top:-3.484375px;width:71px;height:25px;line-height:25px;letter-spacing:0;text-align:left}
#order-single #order-app-header .order-product-brand.obm-brand[data-authenticated=false]{gap:0}
#order-single #order-app-header .order-product-brand.obm-brand[data-authenticated=false]>.brand-word{margin-inline-end:9px}
#order-single #order-app-header .order-product-brand.obm-brand[data-authenticated=false]>.brand-word>.brand-dot{position:absolute;left:71px;top:-.015625px;display:block;box-sizing:border-box;width:9px;height:24px;margin:0;line-height:25px;letter-spacing:0;text-align:left}
#order-single #order-app-header .order-product-brand.obm-brand .research-order-menu{top:-4px}
#order-single #order-app-header .order-product-brand.obm-brand .research-order-trigger>.brand-word{top:.515625px}
#order-single #order-app-header .order-product-brand.obm-brand .research-order-arrow{top:1px}
`;
