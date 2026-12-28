import {createCommonControlPaint} from '../r3-common-motion.mjs';

/** Shared directional affordance for product controls, including panels mounted
 * after navigation. It does not own clicks, navigation, values or review UI. */
export function mountResearchArrowMotion(document, {signal} = {}) {
  const window = document.defaultView, controlPaint = createCommonControlPaint(document);
  const arrowPaths = new Map([['M15 5l-7 7 7 7', 'left'], ['M9 5l7 7-7 7', 'right']]);
  const selector = '.obm-chevron,.obm-back,[data-app-back],svg,button,a';
  let disposed = false;
  function glyph(direction) {
    const directionNode = document.createElement('span');
    directionNode.className = 'order-arrow-direction'; directionNode.dataset.direction = direction;
    directionNode.setAttribute('aria-hidden', 'true');
    const motion = document.createElement('span'); motion.className = 't-learn-chevron';
    const svg = controlPaint.chevron({size:20,strokeWidth:1.7,linecap:'round',linejoin:'round',focusable:'false'});
    motion.append(svg); directionNode.append(motion); return directionNode;
  }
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
    if (element.tagName.toLowerCase() === 'svg') element.replaceWith(glyph(direction));
    else {element.replaceChildren(glyph(direction)); if (element !== control) element.setAttribute('aria-hidden', 'true');}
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
const activeAction='#order-single :is(.btn,.otp-meta .signup-mail-resend,.ob.member .ob-mode,.ob.guest .ob-mode.card,.ob-login,.stage-submit,.ui-choice,.q4-item-controls button,.ui-transaction-action,.code1-text-action,.oq-actions button,.research-q2-lock button,.mf-mode-cards>button,.qa-admin .qa-number-pad button,#page-form .primary):not(:disabled,[aria-disabled=true],[data-magnetic-action])';
const blueAction='#order-single :is(.btn.primary,.otp-meta .signup-mail-resend,.oq-actions .oq-primary[data-action=recompare],.ob-login,.ob .ob-mode.detail,.stage-submit,.ui-transaction-action--primary,#page-form .primary):not(:disabled,[aria-disabled=true])';
// The dial presses its icon and background disc separately. Scaling the
// translating button itself would also change its distance from the trigger.
const touchAction=activeAction+',#order-single .pm-gooey-menu :is(.pm-gooey-trigger,.pm-gooey-action):not(:disabled,[aria-disabled=true])';
const outlineMode='#order-single .ob .ob-mode.simple:not(:disabled,[aria-disabled=true])';
// Some touch engines synthesize :active only after touchend. Use the same
// press rule from first contact, without changing native activation or scroll.
export function mountResearchTouchPress(document, signal) {
  const view = document.defaultView, options = {capture:true, passive:true, signal};
  let held = null;
  function clear() {
    held?.button.removeAttribute('data-touch-pressed');
    held = null;
  }
  document.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' || !event.isPrimary || event.button !== 0) return;
    clear();
    const button = event.target.closest?.('button');
    if (!button?.matches(touchAction) || button.closest('[inert]')) return;
    held = {button, pointerId:event.pointerId};
    button.setAttribute('data-touch-pressed','');
  }, options);
  document.addEventListener('pointermove', event => {
    if (held?.pointerId !== event.pointerId) return;
    const {left, top, right, bottom} = held.button.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) clear();
  }, options);
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    document.addEventListener(type, event => {if (held?.pointerId === event.pointerId) clear();}, options);
  }
  view.addEventListener('blur', clear, {signal});
  document.addEventListener('visibilitychange', clear, {signal});
  signal.addEventListener('abort', clear, {once:true});
}

// Opaque equivalent of rgb(22 29 36 / 35%) over the white application header.
const sheetChrome='#adb0b2';

// The original gestures freeze document scrolling while a sheet is open.
// A document-positioned overlay must retain that position even when opened
// from the footer of a long form. The visual viewport can pan during editing.
export function mountResearchSheetViewport(root,signal){
  const doc=root.ownerDocument,win=doc.defaultView;
  if(!win.matchMedia?.('(any-pointer:coarse)')?.matches)return;
  const page=doc.scrollingElement||doc.documentElement,vp=win.visualViewport;
  const events=[[win,'scroll'],[win,'resize'],[vp,'scroll'],[vp,'resize']];
  // A QA preview frame doesn't own the surrounding browser UI. In the
  // standalone view insert a temporary hint ahead of any existing theme.
  const theme=doc.createElement('meta');
  theme.name='theme-color';theme.content=sheetChrome;
  function tint(active){
    if(win!==win.top||active===theme.isConnected)return;
    doc.documentElement.toggleAttribute('data-research-sheet',active);
    if(active)doc.head.insertBefore(theme,doc.head.querySelector('meta[name=theme-color]'));
    else theme.remove();
  }
  function update(){
    // Measure the actual containing block. During rubber-band scrolling
    // its top can be positive, and the visual viewport can pan separately.
    root.style.setProperty('--sheet-origin',-root.getBoundingClientRect().top+'px');
    const pan=vp?.offsetTop||0;
    root.style.setProperty('--sheet-pan',Math.abs(pan)+'px');
    root.style.setProperty('--sheet-floor',Math.max(0,pan+(vp?.height||0))+'px');
    // Floating Safari controls can report identical svh/lvh, including a
    // zero safe-area inset. Extend the actual dark scroll surface by the
    // remaining screen space without moving the grip or adding a strip.
    const travel=Math.max(0,(win.screen?.height||0)-win.innerHeight);
    root.style.setProperty('--sheet-chrome-travel',Math.min(160,travel)+'px');
  }
  function clear(){
    tint(false);
    for(const [target,name] of events)target?.removeEventListener(name,update);
    root.style.removeProperty('--sheet-origin');
    root.style.removeProperty('--sheet-pan');
    root.style.removeProperty('--sheet-floor');
    root.style.removeProperty('--sheet-chrome-travel');
  }
  function sync(){
    if(page.style.overflow!=='hidden'){clear();return;}
    tint(Boolean(root.querySelector('.ob.footer-open,.product-auth-sheet,.r3-bottom-panel:not([hidden]),[data-withdraw-dialog][open]')));
    update();
    for(const [target,name] of events)target?.addEventListener(name,update,{passive:true,signal});
  }
  const lock=new win.MutationObserver(sync);
  lock.observe(page,{attributes:true,attributeFilter:['style']});
  signal.addEventListener('abort',()=>{lock.disconnect();clear();},{once:true});
  sync();
}

export const researchInteractionCss = String.raw`
#order-single{--action-hover-blue:#284fbd;--action-press-scale:${actionPressScale}}
#order-single .ob .ob-drawer{--sheet-paper:#292f31}
#order-single .product-auth-sheet .auth-sheet{border-bottom-left-radius:0;border-bottom-right-radius:0;box-shadow:0 -12px 40px #101a2a12}
#order-single .functional-drawer{box-shadow:0 -8px 40px #191f2812}
#order-single .r3-bottom-panel{--sheet-paper:var(--paper,#fff)}
/* One dimmer per sheet. Apply the filter directly on the surface sampling
   the page, leaving the moving sheet and its grip sharp. */
#order-single :is(.sheet-dim,.r3-panel-dim,.drawer-dim),
#order-single .ob .ob-shade::before{
  background:rgb(22 29 36 / 35%);
  -webkit-backdrop-filter:blur(5px);backdrop-filter:blur(5px)
}
/* The gesture and opening animation translate only in Y. In particular
   ordinary modal zooms and inherited transitions must not move the rim. */
#order-single :is(.ob-drawer,.auth-sheet,.functional-drawer,.r3-bottom-panel){
  transform-origin:center bottom;transition:none;translate:none;scale:none
}
#order-single .auth-sheet.t-modal.is-open{transform:none}
/* Let the actual scrolling content extend beneath floating browser controls.
   At the end of the scroll, the matching inset brings the last control back
   into the dynamic viewport. No overlay strip or shadow fill.
   The browser owns compositing outside its web content area. */
@media (any-pointer:coarse){
  /* Safari can derive status-bar color from the root canvas when the
     sampled page edge uses a backdrop filter. Keep the body and the real
     scrolling panel surfaces independent of this browser hint. */
  @supports (-webkit-touch-callout:none){
    html[data-research-sheet]{background-color:${sheetChrome}}
    #order-single .ob .ob-shade{--company-travel:var(--sheet-chrome-travel,0px)}
  }
  #order-single{
    /* Dynamic and large heights can coincide with floating Safari chrome.
       Retain the full toolbar travel when dynamic insets collapse. */
    --sheet-underlap:max(env(safe-area-inset-bottom,0px),env(safe-area-max-inset-bottom,0px),
      100lvh - 100svh,100lvh - 100dvh);
    --sheet-cap:calc(max(env(safe-area-inset-top,0px),env(safe-area-max-inset-top,0px),
      100lvh - 100svh,var(--sheet-underlap)) + var(--sheet-pan,0px))
  }
  /* Remove only the introduction's intermediate clipping and positioning
     contexts while open. Keep the same DOM, focus owner and footer events. */
  #order-app-page>.qa-screen:has(.ob.footer-open),
  #order-single .ob.footer-open{
    position:static;overflow:visible;isolation:auto;container-type:normal
  }
  #order-single .product-auth-sheet,#order-single .ob .ob-shade,
  #order-single>.research-drawer:not([data-research-consult-entry]){
    position:absolute;inset:var(--sheet-origin,0px) 0 auto;
    /* On rotation CSS may resize one frame before the viewport event. */
    --sheet-viewport:clamp(100dvh,var(--sheet-floor,100dvh),100lvh + var(--sheet-pan,0px));
    height:var(--sheet-viewport);
    min-height:0;overflow:visible;background:transparent
  }
  #order-single .product-auth-sheet>.auth-scene{overflow:visible}
  /* Include the underlap inside the company surface itself. The dark
     drawer is never painted outside its composited parent in WebKit. */
  #order-single .ob .ob-shade{
    --company-extension:max(var(--sheet-underlap),var(--company-travel,0px));
    height:calc(var(--sheet-viewport) + var(--company-extension));
    -webkit-backdrop-filter:none;backdrop-filter:none
  }
  #order-single .ob .ob-shade::before{
    content:"";position:absolute;inset:0;pointer-events:none
  }
  /* The existing dim itself spans both exposed chrome margins. Never
     animate a second tint or paint the page background to match it. */
  #order-single :is(.product-auth-sheet,[data-withdraw-dialog])>.sheet-dim,
  #order-single .ob .ob-shade::before,
  #order-single :is(.r3-panel-dim,.drawer-dim){
    top:calc(-1 * var(--sheet-cap))!important;bottom:calc(-1 * var(--sheet-underlap))!important;
    height:auto!important;max-height:none;overscroll-behavior:none
  }
  #order-single .ob .ob-shade::before{bottom:0!important}
  #order-single .ob .ob-drawer{position:absolute;inset:auto 0 0;width:100%;box-sizing:border-box}
  /* In the connected consultation route only the sheet and dimmer remain.
     Keep the inline consultation picker in the page's normal flow. */
  #order-single>.research-drawer:not([data-research-consult-entry]) :is(.qa-screen,.drawer-scene){
    position:static;overflow:visible;container-type:normal;min-height:0;height:0;background:transparent
  }
  #order-single>.research-drawer:not([data-research-consult-entry]) :is(.drawer-dim,.functional-drawer){position:absolute!important}
}
#order-single :is(.ob-drawer,.product-auth-sheet .auth-sheet,.r3-bottom-panel){
  --sheet-extension:var(--sheet-underlap,0px);
  overscroll-behavior-y:none;scroll-padding-bottom:calc(env(safe-area-inset-bottom,0px) + var(--sheet-extension))
}
#order-single .ob .ob-drawer{
  --sheet-extension:var(--company-extension,var(--sheet-underlap,0px));
  /* Policy disclosure scrolls inside the open sheet without raising its grip. */
  height:calc(22rem + var(--sheet-extension));box-sizing:border-box;
  bottom:0;max-height:calc(82dvh + var(--sheet-extension));
  padding-bottom:calc(max(20px,env(safe-area-inset-bottom,0px)) + var(--sheet-extension))
}
#order-single .product-auth-sheet .auth-sheet{
  bottom:calc(-1 * var(--sheet-extension));max-height:calc(100% - 20px + var(--sheet-extension));
  padding-bottom:calc(max(24px,env(safe-area-inset-bottom,0px)) + var(--sheet-extension))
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
/* Keep the drag surface in the same scrollport as the body so the existing
   pointer capture and dismissal animation continue to move the whole sheet. */
#order-single :is(.ob-drawer,.functional-drawer,.r3-bottom-panel,[data-withdraw-dialog] .auth-sheet){
  scroll-padding-top:48px
}
#order-single :is(.functional-drawer,.r3-bottom-panel,[data-withdraw-dialog] .auth-sheet){padding-top:0}
#order-single :is(.ob-drawer>.ob-grip,.functional-drawer>.drawer-handle,.r3-bottom-panel>.r3-panel-handle,[data-withdraw-dialog] .auth-sheet>.sheet-handle){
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
  ${blueAction}:hover{background-color:var(--action-hover-blue);color:white}
  #order-single .oq-actions .oq-secondary[data-action=consult]:not(:disabled,[aria-disabled=true]):hover{background-color:#e7ecf3}
  ${outlineMode}:hover{color:var(--action-hover-blue);border-color:currentColor}
}
${outlineMode}:is(:active,[data-touch-pressed]){color:var(--action-hover-blue);border-color:currentColor}
@media(prefers-reduced-motion:no-preference){
  ${activeAction}{transition-property:scale,background-color,color,border-color;transition-duration:150ms}
  ${activeAction}:is(:active,[data-touch-pressed]){scale:var(--action-press-scale);transform:none}
}
@media(prefers-reduced-motion:reduce){
  ${activeAction}:active{scale:none;transform:none}
}
/* Transitions.dev 24-learn-more-hover, pinned add5b467b13be16664d10fd888330ce2f3288b07.
   Existing semantic tokens are reused; only this product root supplies defaults. */
#order-single{--learn-shift:2px;--learn-spread:8deg;--learn-in:350ms;--learn-out:350ms;--learn-ease:cubic-bezier(0.22,1,0.36,1)}
.t-learn-chevron {
  display: inline-flex;
  transform: translateX(0);
  transition: transform var(--learn-out) var(--learn-ease);
}
.t-learn-arm {
  transform-box: view-box;
  transform-origin: 10px 8px;
  vector-effect: non-scaling-stroke;
  transition: transform var(--learn-out) var(--learn-ease);
}
.t-learn:hover .t-learn-chevron { transform: translateX(var(--learn-shift)); transition-duration: var(--learn-in); }
.t-learn:hover .t-learn-arm { transition-duration: var(--learn-in); }
.t-learn:hover .t-learn-arm-top { transform: rotate(var(--learn-spread)); }
.t-learn:hover .t-learn-arm-bot { transform: rotate(calc(var(--learn-spread) * -1)); }
@media (prefers-reduced-motion: reduce) {
  .t-learn-chevron, .t-learn-arm { transition: none !important; }
}
.order-arrow-direction{display:inline-flex;align-items:center;justify-content:center;flex:none;line-height:0;width:20px;height:20px}
.order-arrow-direction[data-direction=left]{transform:rotate(180deg)}
.order-arrow-direction svg{display:block;width:20px;height:20px;flex:none}
#order-single .t-learn:disabled .t-learn-chevron,#order-single .t-learn:disabled .t-learn-arm{transform:none}
/* One surface and one neutral field palette throughout the account stack. */
#order-single .obm-panel{--paper:#fff;--surface:#f3f4f6;--ink:#20272b;--muted:#717982;--blue:#315de6;--obm-bg:#fff;--obm-hover:#f3f4f6;--obm-text:#20272b;--obm-muted:#717982;--obm-separator:#e9ebee;--obm-focus:#315de6}
/* The brand controller reserves 20px for both vertical insets. */
#order-single .obm-panel .obm-menu.t-morph-menu{background:#fff;border:0;box-shadow:none;padding:10px 12px}
/* Measure each menu by its own labels, marks and visible badge. Keep a usable
   reading width for detail forms, bounded by the painted logo and viewport. */
#order-single .obm-panel .obm-page{width:max-content;max-width:var(--obm-page-limit);min-width:min(15em,var(--obm-page-limit))}
#order-single .obm-panel .obm-page:is([data-obm-page=root],[data-obm-page=profile],[data-obm-page=manage]){min-width:0}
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
@media(forced-colors:none){#order-single button:is(.obm-brand .obm-trigger,.obm-panel .obm-row,.obm-panel .obm-back):focus-visible{outline:revert;outline-offset:2px}}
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
