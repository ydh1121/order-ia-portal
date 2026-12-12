import {researchQuoteFormCss} from './quote-form-style.mjs';
import {researchQuoteModeCss} from './quote-mode-presentation.mjs';

/** The retained result dialog keeps its native buttons/listeners. Its visual
 * declarations and token values come from the same current confirmation UI. */
export function researchConfirmationCss(regularCss,buttonColors){
  const rule=(source,selector)=>{
    const clean=source.replace(/\/\*[\s\S]*?\*\//g,''),match=[...clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(item=>item[1].split(',').some(part=>part.trim()===selector));
    if(!match)throw Error('REGULAR_CONFIRM_PRESENTATION_SOURCE_CHANGED:'+selector);return match[2];
  };
  const declarations=body=>new Map(body.split(';').map(item=>{const at=item.indexOf(':');return [item.slice(0,at).trim(),item.slice(at+1).trim()];}).filter(([name,value])=>name&&value));
  const surface=declarations(rule(researchQuoteModeCss,'#order-app-quote [data-research-quote] #quote-mode-dialog>.q1-confirm'));
  const sharedSurface=['padding','background','box-shadow','transform-origin'].map(name=>{if(!surface.has(name))throw Error('REGULAR_CONFIRM_SURFACE_CHANGED:'+name);return name+':'+surface.get(name);}).join(';');
  const prefix='#order-single [data-order-result]',dialog=prefix+' .oq-dialog',choice=prefix+' .oq-choice';
  const css=dialog+'{'+rule(regularCss,'.q1-sku-dialog')+';'+rule(regularCss,'dialog[data-modal-variant]')+';'+rule(regularCss,'dialog[data-modal-role="confirm"]')+';'+sharedSurface+';position:fixed;inset:0;margin:auto;box-sizing:border-box;height:max-content}\n'+
    dialog+'[open]{'+rule(regularCss,'.ui-transaction-group')+';row-gap:var(--ui-confirm-actions-gap)}\n'+
    dialog+'::backdrop{'+rule(regularCss,'dialog[data-modal-variant]::backdrop')+';'+rule(researchQuoteModeCss,'#order-app-quote [data-research-quote] #quote-mode-dialog::backdrop')+'}\n'+
    prefix+' .oq-dialog-title{'+rule(regularCss,'.q1-confirm h2')+';grid-column:1/-1;margin:0;text-align:left;word-break:keep-all}\n'+
    choice+'{'+rule(regularCss,'.ui-transaction-action')+';border:0;background:'+buttonColors.rest+';color:'+buttonColors.ink+';white-space:nowrap}\n'+
    '@media(hover:hover){'+choice+':not(:disabled):has(~.oq-choice):hover{background:'+buttonColors.hover+'}}\n'+
    choice+':not(:has(~.oq-choice)){'+rule(regularCss,'.ui-transaction-action--primary')+'}\n'+
    choice+':focus-visible{outline:0}\n'+
    '@media(forced-colors:active){'+choice+':focus-visible{outline:2px solid Highlight;outline-offset:2px}}\n'+
    choice+':disabled{'+rule(regularCss,'.ui-transaction-action:disabled')+'}\n';
  const roots=new Map();for(const match of regularCss.matchAll(/:root\s*\{([^{}]*)\}/g))for(const [name,value] of declarations(match[1]))if(name.startsWith('--'))roots.set(name,value);
  const tokens=new Map(),pending=[...css.matchAll(/var\((--[\w-]+)/g)].map(match=>match[1]);
  while(pending.length){const name=pending.pop();if(tokens.has(name)||!roots.has(name))continue;const value=roots.get(name);tokens.set(name,value);pending.push(...[...value.matchAll(/var\((--[\w-]+)/g)].map(match=>match[1]));}
  for(const name of ['--blue','--ink','--ui-modal-confirm-width','--ui-transaction-height','--type-weight-title'])if(!tokens.has(name))throw Error('REGULAR_CONFIRM_TOKEN_MISSING:'+name);
  return dialog+'{'+[...tokens].sort(([a],[b])=>a.localeCompare(b)).map(([name,value])=>name+':'+value).join(';')+'}\n'+css;
}

export const researchQuoteCss=`
[data-research-quote]{min-width:0;--max:720px;--blue:#315cf5;font-family:inherit;color:#17212f}
#order-app-quote [data-research-quote] #app.t-page-slide > .t-page:is(#page-home,#page-form,#page-result){filter:none}
[data-research-quote] [data-order-result] .oq-brand{display:none}
/* Figma 1025:14915 is the missing-quote error view despite the old NO-CURRENT frame name. */
#order-single [data-order-result][data-state=no-offer] .oq-heading{top:17.75%}
#order-single [data-order-result][data-state=no-offer] .oq-sub{display:none}
#order-single [data-order-result][data-state=no-offer]::after{
  content:"";position:absolute;left:50%;top:49.4%;transform:translate(-50%,-50%);
  width:22px;height:104px;pointer-events:none;
  background:center / contain no-repeat url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 22 104'%3E%3Cg fill='%23ffbc70'%3E%3Cpath d='M11 0C4.6 0 .1 5.1 .4 11.4L5 61.7c.3 3.7 2.6 6.3 6 6.3s5.8-2.6 6.1-6.3l4.5-50.3C22 5.1 17.4 0 11 0Z'/%3E%3Ccircle cx='10.5' cy='94' r='9.2'/%3E%3C/g%3E%3C/svg%3E");
}
/* The shared result artboard reserves its first 78px for the real app header. */
#order-app-header:has(~ #order-app-page:not([hidden]) [data-review-result] [data-order-result]:not(.oq-lock),~ #order-app-quote:not([hidden]) #page-result.active [data-order-result]:not(.oq-lock)){
  position:absolute;inset:0 0 auto;
}
/* Restore the final R4 DROPIN geometry (QA HTML SHA-256 fa35e0d35c0ce34e766f096e9ed6a260ef4ca4660ea4566b5aee2c69782ff5d3).
   The retained stack supplies the original 130px clipping viewport, without
   changing its children or the request/player lifecycle. The avatar paints in
   front of it on the same 364px stage. */
#order-single #order-app-page .mf-wait{display:grid;grid-template-rows:118px 364px 104px minmax(28px,1fr) 56px;align-content:stretch;box-sizing:border-box;max-width:420px;min-height:max(730px,calc(100dvh - 78px));margin-inline:auto;padding:0 24px 30px}
#order-app-page .mf-wait>h1{grid-row:1;box-sizing:border-box;height:118px;margin:0;padding-top:42px;font-size:27px;line-height:1.45}
#order-app-page .mf-wait-visual{position:relative;display:block;grid-row:2;grid-template-rows:none;width:100%;height:364px;gap:0;margin:0;padding:0;isolation:isolate;overflow:visible}
#order-app-page .mf-wait-visual .mf-wait-avatar{position:absolute;inset:108px auto auto 50%;transform:translateX(-50%);width:256px;max-width:none;height:256px;max-height:none;z-index:3}
#order-app-page .mf-wait-message{grid-row:3;display:flex;align-items:center;justify-content:center;height:104px;min-height:104px;margin:0;font-size:15px;line-height:1.65}
#order-app-page .mf-wait .mf-actions{grid-row:5;align-self:end;height:56px;margin:0;padding:0}
#order-app-page .mf-wait-avatar.is-error{outline:0;opacity:.72}
#order-app-page .mf-wait .mf-actions:has(>[data-wait-retry]){display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:stretch}
#order-app-page .mf-wait .mf-actions>button{box-sizing:border-box;width:100%;min-height:54px;padding:14px 12px;border:0;border-radius:12px;background:#f1f3f6;color:#313945;font-family:inherit;font-size:17px;line-height:1.5;font-weight:650;letter-spacing:-.45px}
#order-app-page .mf-wait .mf-actions>[data-wait-retry]{background:#315de6;color:#fff}
#order-app-page .mf-wait .mf-actions>button:active{transform:translateY(1px)}
@media(max-width:359px){#order-app-page .mf-wait .mf-actions>button{font-size:16px}}
#order-single [data-wait-scene] [data-banner-stack]{position:absolute;inset:0 0 auto;display:block;transform:none;width:100%;height:130px;min-height:0;margin:0;padding:0;overflow:hidden;z-index:1;pointer-events:none}
#order-single [data-wait-scene] [data-banner-stack][hidden]{display:none}
#order-single [data-wait-scene] [data-banner-stack] .mf-banner{--banner-depth-opacity:1;position:absolute;inset:68px auto auto 50%;box-sizing:border-box;width:calc(100% - 44px);max-width:320px;height:52px;padding:0 16px;gap:10px;border:1px solid #eceef1;border-radius:28px;display:flex;align-items:center;justify-content:flex-start;background:#fff;color:#535f70;font-size:14px;line-height:1.4;box-shadow:0 4px 14px #1724390b,0 1px 3px #17243906;filter:blur(calc(var(--layer,0) * 1px));transform-origin:center center;transform:translateX(-50%) translateY(calc(var(--layer,0) * -12px)) scale(calc(1 - var(--layer,0) * .06));z-index:calc(3 - var(--layer,0));opacity:var(--banner-depth-opacity);animation:research-wait-banner-enter 350ms cubic-bezier(.22,1,.36,1) backwards;transition:transform 350ms cubic-bezier(.22,1,.36,1),opacity 250ms ease,filter 350ms ease;will-change:transform,opacity}
#order-single [data-wait-scene] [data-banner-stack] .mf-banner:nth-child(2){--banner-depth-opacity:.66}
#order-single [data-wait-scene] [data-banner-stack] .mf-banner:nth-child(3){--banner-depth-opacity:.3}
#order-single [data-wait-scene] [data-banner-stack] .mf-banner span{min-width:0;font-weight:600;letter-spacing:-.3px;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:1}
@keyframes research-wait-banner-enter{from{transform:translateX(-50%) translateY(32px) scale(.97);opacity:0}to{transform:translateX(-50%) translateY(calc(var(--layer,0) * -12px)) scale(calc(1 - var(--layer,0) * .06));opacity:var(--banner-depth-opacity)}}
@media(min-width:768px){#order-single #order-app-page .mf-wait{grid-template-rows:128px 364px 104px minmax(28px,1fr) 56px;min-height:max(746px,calc(100dvh - 78px));padding-bottom:46px}#order-app-page .mf-wait>h1{height:128px}}
@media(max-width:359px){#order-single #order-app-page .mf-wait{grid-template-rows:116px 364px 104px minmax(28px,1fr) 56px;min-height:max(724px,calc(100dvh - 78px));padding:0 20px 24px}#order-app-page .mf-wait>h1{height:116px;font-size:25px}#order-app-page .mf-wait-visual .mf-wait-avatar{width:240px;height:240px}#order-single [data-wait-scene] [data-banner-stack] .mf-banner{width:calc(100% - 24px);padding:0 13px;gap:8px;font-size:13px}}
/* Error scenes have the 122px back header and no banner stack. Give their
 * illustration the flexible row, keeping both recovery controls in view. */
#order-single #order-app-page .mf-wait:is([data-phase=offline],[data-phase=error]){
  min-height:calc(100dvh - 122px);grid-template-rows:auto minmax(112px,1fr) auto minmax(16px,auto) auto;
  padding-bottom:max(24px,env(safe-area-inset-bottom));align-content:normal
}
#order-app-page .mf-wait:is([data-phase=offline],[data-phase=error])>h1{height:auto;padding-top:clamp(12px,4dvh,42px)}
#order-app-page .mf-wait:is([data-phase=offline],[data-phase=error]) .mf-wait-visual{height:auto}
#order-app-page .mf-wait:is([data-phase=offline],[data-phase=error]) .mf-wait-avatar.is-error{
  inset:50% auto auto 50%;transform:translate(-50%,-50%);width:min(256px,100%);height:min(256px,100%)
}
#order-app-page .mf-wait:is([data-phase=offline],[data-phase=error]) .mf-wait-message{height:auto;min-height:3em}
#order-app-page .mf-wait:is([data-phase=offline],[data-phase=error]) .mf-actions{height:auto;min-height:56px}
/* The back card's visible strip is already sized and centered for its label. */
#order-single [data-order-result]:not([data-selection=""]) [data-front=false] .oq-back-label{flex-direction:column;gap:4px;align-items:center}
#order-single [data-order-result] .oq-back-label::after{content:"";display:block;flex:none;width:13px;height:13px;background:currentColor;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0'/%3E%3C/svg%3E") center/contain no-repeat}
#order-single [data-order-result] .oq-name,#order-single [data-order-result] .oq-back-label{font-weight:400}
#order-single [data-order-result][data-selection=proposed] [data-kind=current] .oq-back-label{right:22.178988%;justify-content:center;padding:0;text-align:center}
#order-single [data-order-result][data-selection=current] [data-kind=proposed] .oq-back-label{left:37.5%;justify-content:center;padding:0;text-align:center}
/* Expired prices use the issuing graph's original palette and scale. */
#order-single [data-order-result][data-state=expired] .oq-heading{top:111px}
#order-single [data-order-result][data-state=expired] .oq-plot{top:262px;bottom:auto;height:304px;max-height:calc(100% - 450px)}
#order-single [data-order-result][data-state=expired] .oq-series[hidden]+.oq-series[data-kind=proposed]{left:calc(50% - 26.5px)}
#order-single [data-order-result][data-state=expired] .oq-series:disabled{cursor:default;opacity:1}
#order-single [data-order-result] .oq-guide{
  left:calc(50% + 10px);bottom:calc(170px + var(--tall)*var(--offer-level) + 73px);
  transform:none;width:max-content;max-width:calc(50% - 18px);min-height:32px;
  padding:6px 10px;border-radius:9px;font-size:12px;line-height:18px;z-index:1;
}
#order-single [data-order-result] .oq-guide::after{
  content:"";position:absolute;top:100%;left:18px;width:13px;height:7px;
  background:inherit;clip-path:polygon(0 0,100% 0,15% 100%);
}
@media(max-height:720px){#order-single [data-order-result] .oq-guide{bottom:calc(156px + var(--tall)*var(--offer-level) + 73px)}}
@media(prefers-reduced-motion:no-preference){
  #order-single [data-order-result][data-morph][data-selection=proposed]:not([data-static]) .oq-meta{
    animation:oq-detail-in .18s ease-out .39s backwards;
  }
}
#order-single [data-order-result] .oq-number{letter-spacing:-2.54px}
#order-single [data-order-result] .oq-unit-space:not(:empty){font-size:44px;font-weight:700;line-height:56px;letter-spacing:-1.54px;white-space:pre}
#order-single [data-order-result] .oq-unit{letter-spacing:0}
#order-single [data-order-result] [data-kind=proposed] .oq-clock{background:none;border-radius:0;color:var(--blue);font-size:16px;font-variant-numeric:tabular-nums;letter-spacing:0;pointer-events:none}
@media(max-height:720px){#order-single [data-order-result] .oq-unit-space:not(:empty){font-size:38px;line-height:44px}}
#order-single [data-order-result] :is(.oq-number,.oq-unit){transition:color 230ms ease}
#order-single [data-order-result] :is(.oq-unit,.oq-price-unit,.oq-card-unit){white-space:pre}
@media(prefers-reduced-motion:reduce){#order-single [data-order-result] :is(.oq-number,.oq-unit){transition:none}}
#order-single [data-order-result] .oq-dialog[data-kind=recompare][open]{width:min(400px,calc(100% - 32px));max-width:calc(100% - 32px);padding:28px 24px 24px;column-gap:10px;row-gap:28px;border-radius:20px}
#order-single [data-order-result] .oq-dialog[data-kind=recompare] .oq-dialog-title{font-size:20px;line-height:28px}
#order-single [data-order-result] .oq-dialog[data-kind=recompare] .oq-choice{min-height:48px}
#order-single [data-order-result][data-state=expired] .oq-notice{bottom:194px;font-size:12px;line-height:18px}
#order-single [data-order-result][data-state=expired] .oq-note{white-space:pre-line}
#order-single [data-order-result][data-state=expired] .oq-basis:empty{display:none}
#order-single [data-order-result] .oq-expired-details{position:absolute;left:50%;bottom:140px;transform:translateX(-50%);padding:0;background:none;color:#535f70;font-size:14px;line-height:18px;white-space:nowrap;text-decoration:none}
#order-single [data-order-result] .oq-dialog-copy{grid-column:1/-1;margin:0 0 12px;color:#535f70;font-size:14px;line-height:22px;text-align:left;white-space:pre-line}
#order-single [data-order-result] .oq-dialog[data-kind=previous][open]{
  width:min(380px,calc(100% - 32px));padding:16px;border-radius:24px;gap:16px 8px;
}
#order-single [data-order-result] .oq-dialog[data-kind=previous]::backdrop{
  background:rgb(22 31 49 / 38%);backdrop-filter:blur(7px);
}
#order-single [data-order-result] .oq-previous-pass{
  grid-column:1/-1;border-radius:16px;padding:20px;background:#e3e6ea;color:#58626e;text-align:left;
}
#order-single [data-order-result] .oq-pass-status{display:block;font-size:14px;margin-bottom:20px}
#order-single [data-order-result] .oq-pass-amount{font-size:16px;font-weight:700;margin:4px 0;overflow-wrap:anywhere}
#order-single [data-order-result] .oq-previous-pass .oq-dialog-copy{margin:16px 0 0;padding-top:16px;border-top:1px dashed #9eaab7}
@media(prefers-reduced-motion:no-preference){
  #order-single [data-order-result] .oq-dialog[data-kind=previous][open]{animation:oq-pass-enter .34s cubic-bezier(.2,.72,.25,1) backwards}
}
@keyframes oq-pass-enter{from{translate:0 52vh;opacity:0}to{translate:0 0;opacity:1}}
@media(max-height:720px){#order-single [data-order-result][data-state=expired] .oq-heading{top:94px}#order-single [data-order-result][data-state=expired] .oq-plot{top:220px;max-height:calc(100% - 430px)}#order-single [data-order-result][data-state=expired] .oq-notice{bottom:166px}#order-single [data-order-result] .oq-expired-details{bottom:126px}}
@keyframes research-result-error-enter{0%{opacity:0;transform:translate(-50%,-50%) scale(.65) rotate(-8deg)}65%{opacity:1;transform:translate(-50%,-50%) scale(1.08) rotate(3deg)}100%{opacity:1;transform:translate(-50%,-50%) scale(1) rotate(0)}}
@media(prefers-reduced-motion:no-preference){#order-single [data-order-result][data-state=no-offer]::after{animation:research-result-error-enter 640ms cubic-bezier(.22,1,.36,1) both}}
${researchQuoteFormCss}
`;
