import {issuedPassCss} from './issued-pass.mjs';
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
  const prefix='#order-single :is([data-order-result],.research-business-panel,.product-panel-body)',dialog=prefix+' .oq-dialog',choice=prefix+' .oq-choice';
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
  const address='#order-single .research-address-results';
  const options=['.ui-choice-row','.ui-choice-row--multiline','.ui-choice-row__copy','.ui-choice-row__title',
    '.ui-choice-row__meta','.ui-choice-row[aria-selected="true"]']
    .map(selector=>address+' '+selector+'{'+rule(regularCss,selector)+'}').join('\n');
  const roots=new Map();for(const match of regularCss.matchAll(/:root\s*\{([^{}]*)\}/g))for(const [name,value] of declarations(match[1]))if(name.startsWith('--'))roots.set(name,value);
  const tokens=new Map(),pending=[...(css+options).matchAll(/var\((--[\w-]+)/g)].map(match=>match[1]);
  while(pending.length){const name=pending.pop();if(tokens.has(name)||!roots.has(name))continue;const value=roots.get(name);tokens.set(name,value);pending.push(...[...value.matchAll(/var\((--[\w-]+)/g)].map(match=>match[1]));}
  for(const name of ['--blue','--ink','--ui-modal-confirm-width','--ui-transaction-height','--type-weight-title'])if(!tokens.has(name))throw Error('REGULAR_CONFIRM_TOKEN_MISSING:'+name);
  return dialog+','+address+'{'+[...tokens].sort(([a],[b])=>a.localeCompare(b)).map(([name,value])=>name+':'+value).join(';')+'}\n'+css+options;
}

export const researchQuoteCss=`
[data-research-quote]{min-width:0;--max:720px;--blue:#315cf5;font-family:inherit;color:#17212f}
#order-app-quote [data-research-quote] #app.t-page-slide > .t-page:is(#page-home,#page-form,#page-result){filter:none}
[data-research-quote] [data-order-result] .oq-brand{display:none}
@media(max-width:480px){
  /* Move with the result artboard, 12px above its 54px actions and 30px inset. */
  #order-single:has(#order-app-quote:not([hidden]) #page-result.active [data-state=unverified] .oq-actions) > .research-quick{
    position:absolute;top:calc(clamp(640px,100svh,920px) - max(var(--dial-bottom),96px) - 46px);bottom:auto
  }
}
/* Figma 1025:14915 is the missing-quote error view despite the old NO-CURRENT frame name. */
#order-single [data-order-result][data-state=no-offer] .oq-heading{top:17.75%}
#order-single [data-order-result][data-state=no-offer] .oq-sub{display:none}
#order-app-page .mf-wait-avatar.is-error>.mf-wait-failure{visibility:hidden}
#order-app-page .mf-wait-avatar.is-error::after,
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
#order-app-page .mf-wait .mf-actions:has(>[data-wait-retry])>button:focus-visible{outline:2px solid var(--order-control-active,#315de6);outline-offset:2px}
@media(max-width:359px){#order-app-page .mf-wait .mf-actions>button{font-size:16px}}
#order-single [data-wait-scene] [data-banner-stack]{position:absolute;inset:0 0 auto;display:block;transform:none;width:100%;height:130px;min-height:0;margin:0;padding:0;overflow:hidden;z-index:1;pointer-events:none}
#order-single [data-wait-scene] [data-banner-stack][hidden]{display:none}
#order-single [data-wait-scene] [data-banner-stack] .mf-banner{--banner-depth-opacity:1;position:absolute;inset:68px auto auto 50%;box-sizing:border-box;width:max-content;max-width:calc(100% - 12px);height:52px;padding:0 16px;gap:10px;border:1px solid #eceef1;border-radius:28px;display:flex;align-items:center;justify-content:flex-start;background:#fff;color:#535f70;font-size:14px;line-height:1.4;box-shadow:0 4px 14px #1724390b,0 1px 3px #17243906;filter:blur(calc(var(--layer,0) * 1px));transform-origin:center center;transform:translateX(-50%) translateY(calc(var(--layer,0) * -12px)) scale(calc(1 - var(--layer,0) * .06));z-index:calc(3 - var(--layer,0));opacity:var(--banner-depth-opacity);animation:research-wait-banner-enter 350ms cubic-bezier(.22,1,.36,1) backwards;transition:transform 350ms cubic-bezier(.22,1,.36,1),opacity 250ms ease,filter 350ms ease;will-change:transform,opacity}
#order-single [data-wait-scene] [data-banner-stack] .mf-banner:nth-child(2){--banner-depth-opacity:.66}
#order-single [data-wait-scene] [data-banner-stack] .mf-banner:nth-child(3){--banner-depth-opacity:.3}
#order-single [data-wait-scene] [data-banner-stack] .mf-banner span{min-width:0;font-weight:600;letter-spacing:-.3px;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:1}
#order-single [data-wait-scene] [data-banner-stack] .mf-banner-text{position:relative;top:1px}
@keyframes research-wait-banner-enter{from{transform:translateX(-50%) translateY(32px) scale(.97);opacity:0}to{transform:translateX(-50%) translateY(calc(var(--layer,0) * -12px)) scale(calc(1 - var(--layer,0) * .06));opacity:var(--banner-depth-opacity)}}
@media(min-width:768px){#order-single #order-app-page .mf-wait{grid-template-rows:128px 364px 104px minmax(28px,1fr) 56px;min-height:max(746px,calc(100dvh - 78px));padding-bottom:46px}#order-app-page .mf-wait>h1{height:128px}}
@media(max-width:359px){#order-single #order-app-page .mf-wait{grid-template-rows:116px 364px 104px minmax(28px,1fr) 56px;min-height:max(724px,calc(100dvh - 78px));padding:0 20px 24px}#order-app-page .mf-wait>h1{height:116px;font-size:25px}#order-app-page .mf-wait-visual .mf-wait-avatar{width:240px;height:240px}#order-single [data-wait-scene] [data-banner-stack] .mf-banner{padding:0 13px;gap:8px;font-size:13px}}
/* Error scenes have the 122px back header and no banner stack. Give their
 * illustration the flexible row, keeping both recovery controls in view. */
#order-single #order-app-page .mf-wait:is([data-phase=offline],[data-phase=error]){
  min-height:calc(100dvh - 122px);grid-template-rows:auto minmax(112px,1fr) 45px minmax(16px,auto) auto;
  padding-bottom:calc(88px + env(safe-area-inset-bottom));align-content:normal
}
#order-app-page .mf-wait:is([data-phase=offline],[data-phase=error])>h1{height:auto;padding-top:clamp(12px,4dvh,42px)}
#order-app-page .mf-wait:is([data-phase=offline],[data-phase=error]) .mf-wait-visual{height:auto;grid-column:1}
#order-app-page .mf-wait:is([data-phase=offline],[data-phase=error]) .mf-wait-avatar.is-error{
  inset:50% auto auto 50%;transform:translate(-50%,-50%);width:min(256px,100%);height:min(256px,100%)
}
#order-app-page .mf-wait:is([data-phase=offline],[data-phase=error]) .mf-wait-message{
  /* Both feedback pins use the visual region as their reference. */
  grid-area:2/1;align-self:center;position:relative;top:max(84px,33.6%);height:auto;min-height:3em
}
#order-app-page .mf-wait:is([data-phase=offline],[data-phase=error]) .mf-actions{height:auto;min-height:56px}
/* The back card's visible strip is already sized and centered for its label. */
#order-single [data-order-result]:not([data-selection=""]) [data-front=false] .oq-back-label{flex-direction:column;gap:4px;align-items:center}
#order-single [data-order-result] .oq-back-label::after{content:"";display:block;flex:none;width:13px;height:13px;background:currentColor;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0'/%3E%3C/svg%3E") center/contain no-repeat}
#order-single [data-order-result] .oq-name,#order-single [data-order-result] .oq-back-label{font-weight:400}
#order-single [data-order-result][data-selection=proposed] [data-kind=current] .oq-back-label{right:22.178988%;justify-content:center;padding:0;text-align:center}
#order-single [data-order-result][data-selection=current] [data-kind=proposed] .oq-back-label{left:37.5%;justify-content:center;padding:0;text-align:center}
/* Expired prices use the issuing graph's original palette and scale. */
#order-single [data-order-result][data-state=expired] .oq-heading{top:111px}
#order-single [data-order-result][data-state=expired] .oq-plot{top:262px;bottom:auto;height:304px;max-height:calc(100% - 262px - 194px - 36px - 12px)}
#order-single [data-order-result][data-state=expired] .oq-series[hidden]+.oq-series[data-kind=proposed]{left:calc(50% - 26.5px)}
#order-single [data-order-result][data-state=expired] .oq-series:disabled{cursor:default;opacity:1}
#order-single [data-order-result] .oq-guide{
  left:calc(50% + 10px);bottom:calc(170px + var(--tall)*var(--offer-level) + 73px);
  transform:none;width:max-content;max-width:calc(50% - 18px);min-height:32px;
  padding:7px 13px;border-radius:15px;font-size:12px;line-height:18px;z-index:1;
  filter:drop-shadow(0 3px 5px rgb(22 31 49 / 12%));
}
#order-single [data-order-result] .oq-guide::after{
  content:"";position:absolute;top:calc(100% - 1px);left:23px;width:20px;height:10px;
  background:inherit;
  mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 10'%3E%3Cpath d='M0 0h20C14 1 13 6 11 9Q10 10.5 9 9C7 6 6 1 0 0Z'/%3E%3C/svg%3E") center / contain no-repeat;
}
@media(max-height:720px){#order-single [data-order-result] .oq-guide{bottom:calc(156px + var(--tall)*var(--offer-level) + 73px)}}
@media(prefers-reduced-motion:no-preference){
  #order-single [data-order-result][data-morph][data-selection=proposed]:not([data-static]) .oq-meta{
    animation:oq-detail-in .18s ease-out .39s backwards;
  }
}
#order-single [data-order-result] :is(.oq-meta,.oq-notice){color:#6a778a}
#order-single [data-order-result] .oq-number{letter-spacing:-2.54px}
#order-single [data-order-result] .oq-unit-space:not(:empty){font-size:44px;font-weight:700;line-height:56px;letter-spacing:-1.54px;white-space:pre}
#order-single [data-order-result] .oq-unit{letter-spacing:0}
/* The savings chip and expiry row have independent roles. Keep the timer
   and its helper in normal flow so short screens never stack them on top. */
#order-single [data-order-result] [data-front=true] .oq-card-copy{
  padding:clamp(8px,2.2svh,18px) 8px clamp(8px,1.6svh,14px);justify-content:center
}
#order-single [data-order-result][data-state=saving] .oq-card-name{
  display:flex;align-items:center;justify-content:center;gap:6px;color:var(--ink)
}
#order-single [data-order-result][data-state=saving] .oq-card-name::before{
  content:"";display:block;width:24px;height:21px;
  background:center / contain no-repeat url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 40'%3E%3Cpath d='M7 7h16l15 15-14 14L7 19z' fill='%23b4c7ff' transform='rotate(-14 22 21)'/%3E%3Cpath d='M5 11q0-3 3-3h14q2 0 4 2l11 11q3 3 0 6L26 38q-2 2-5 0L7 24q-2-2-2-4Z' fill='%23315de6'/%3E%3Ccircle cx='13' cy='15' r='3' fill='white'/%3E%3Ccircle cx='35' cy='14' r='11' fill='%23ffb51d'/%3E%3Cpath d='M35 8v12m-5-5 5 5 5-5' fill='none' stroke='white' stroke-width='2.7' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")
}
#order-single [data-order-result][data-state=saving] [data-kind=current] .oq-card-name::before{
  background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 40'%3E%3Cpath d='M7 7h16l15 15-14 14L7 19z' fill='%23bcc7d6' transform='rotate(-14 22 21)'/%3E%3Cpath d='M5 11q0-3 3-3h14q2 0 4 2l11 11q3 3 0 6L26 38q-2 2-5 0L7 24q-2-2-2-4Z' fill='%23535f70'/%3E%3Ccircle cx='13' cy='15' r='3' fill='white'/%3E%3Ccircle cx='35' cy='14' r='11' fill='%23e53a2b'/%3E%3Cpath d='M35 20V8m-5 5 5-5 5 5' fill='none' stroke='white' stroke-width='2.7' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")
}
@media(min-height:786px){
  #order-single [data-order-result][data-state=saving] .oq-card-name{flex-direction:column;gap:3px}
  #order-single [data-order-result][data-state=saving] .oq-card-name::before{height:29px;width:35px}
}
#order-single [data-order-result] :is(.oq-annual,.oq-rate){word-break:keep-all;text-wrap:balance;overflow-wrap:anywhere}
#order-single [data-order-result] .oq-rate:not(:empty){
  display:inline-flex;align-items:center;gap:5px;padding:5px 10px;margin-top:10px;
  background:#315de6;color:#fff;border-radius:18px;font-weight:600
}
#order-single [data-order-result] [data-kind=current] .oq-rate:not(:empty){background:#111;color:#fff}
#order-single [data-order-result] [data-kind=current] .oq-rate::before{transform:scaleY(-1)}
#order-single [data-order-result] :is(.oq-rate,.oq-clock,.oq-volume)::before{
  content:"";display:block;flex:none;width:16px;height:16px;background:currentColor;
  mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m3 6 7 7 4-4 7 8m0-7v7h-7'/%3E%3C/svg%3E") center / contain no-repeat
}
#order-single [data-order-result] [data-kind=proposed] .oq-expiry-note{
  position:static;order:1;margin:5px 0 0;color:#626f82;font-size:10px
}
#order-single [data-order-result] :is(.oq-clock,.oq-volume):not(:empty){
  position:static;display:flex;justify-content:center;align-items:center;gap:6px;
  margin-top:auto;width:90%;height:auto;min-height:30px;border-top:1px dashed #d3dbea;
  padding-top:10px;background:none;border-radius:0;color:#34445b;font-size:15px;
  font-variant-numeric:tabular-nums;letter-spacing:-.02em;pointer-events:none
}
#order-single [data-order-result] .oq-volume:empty{display:none}
#order-single [data-order-result] .oq-volume:not(:empty){
  white-space:normal;word-break:keep-all;overflow-wrap:anywhere;font-weight:700;
  border-top-color:#c5cedb;margin-bottom:10px
}
#order-single [data-order-result] .oq-volume::before{
  transform:translateY(-1px);
  mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linejoin='round'%3E%3Cpath d='m3 7 9-5 9 5v10l-9 5-9-5zm0 0 9 5 9-5m-9 5v10M7.5 4.5l9 5'/%3E%3C/svg%3E")
}
#order-single [data-order-result] .oq-clock::before{
  mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='12' r='9.5'/%3E%3Cpath d='M12 6v6l4 2'/%3E%3C/svg%3E")
}
@media(max-height:720px),(max-width:359px){
  #order-single [data-order-result] .oq-volume:not(:empty){margin-bottom:0}
  #order-single [data-order-result] [data-front=true] .oq-card-copy{padding:6px}
  #order-single [data-order-result] .oq-rate:not(:empty){padding:3px 8px;margin-top:5px}
  #order-single [data-order-result] :is(.oq-clock,.oq-volume):not(:empty){font-size:13px;padding-top:4px;width:96%;gap:4px}
}
@media(max-width:359px){
  #order-single [data-order-result] .oq-rate:not(:empty){padding-inline:5px;gap:3px}
  #order-single [data-order-result] :is(.oq-annual,.oq-rate){letter-spacing:-.035em}
}
@media(max-height:720px){#order-single [data-order-result] .oq-unit-space:not(:empty){font-size:38px;line-height:44px}}
#order-single [data-order-result] :is(.oq-number,.oq-unit){transition:color 230ms ease}
#order-single [data-order-result] :is(.oq-unit,.oq-price-unit,.oq-card-unit){white-space:pre}
@media(prefers-reduced-motion:reduce){#order-single [data-order-result] :is(.oq-number,.oq-unit){transition:none}}
#order-single [data-order-result] .oq-dialog[data-kind=recompare][open]{width:min(320px,calc(100% - 32px));max-width:calc(100% - 32px);padding:28px 24px 24px;column-gap:10px;row-gap:28px;border-radius:20px}
#order-single [data-order-result] .oq-dialog[data-kind=recompare] .oq-dialog-title{font-size:18px;line-height:26px;text-align:center}
#order-single [data-order-result] .oq-dialog[data-kind=recompare] .oq-choice{min-height:48px}
#order-single [data-order-result][data-state=expired] .oq-notice{bottom:194px;font-size:12px;line-height:18px}
#order-single [data-order-result][data-state=expired] .oq-note{white-space:pre-line}
#order-single [data-order-result][data-state=expired] .oq-basis:empty{display:none}
#order-single [data-order-result] .oq-expired-details{position:absolute;left:50%;bottom:149px;transform:translate(-50%,50%);min-height:44px;padding:0;background:none;color:#535f70;font-size:14px;line-height:18px;white-space:nowrap;text-decoration:none}
${issuedPassCss}
@media(max-height:720px){#order-single [data-order-result][data-state=expired] .oq-heading{top:94px}#order-single [data-order-result][data-state=expired] .oq-plot{top:220px;max-height:calc(100% - 430px)}#order-single [data-order-result][data-state=expired] .oq-notice{bottom:166px}#order-single [data-order-result] .oq-expired-details{bottom:135px}}
@keyframes research-result-error-enter{
  0%,28%,100%{transform:translate(-50%,-50%)}
  7%{transform:translate(-50%,-58%) rotate(-5deg)}
  14%{transform:translate(-50%,-48%) rotate(4deg) scale(1.03,.97)}
  21%{transform:translate(-50%,-53%) rotate(-2deg)}
}
@media(prefers-reduced-motion:no-preference){
  html:not([data-review-reduced]) #order-app-page .mf-wait-avatar.is-error::after,
  html:not([data-review-reduced]) #order-single [data-order-result][data-state=no-offer]::after{
    animation:research-result-error-enter 2.3s ease-in-out infinite
  }
}
${researchQuoteFormCss}
`;
