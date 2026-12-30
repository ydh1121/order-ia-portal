import {issuedPassCss} from './issued-pass.mjs';
import {researchQuoteFormCss} from './quote-form-style.mjs';

/** The retained result dialog keeps its native buttons/listeners. Its visual
 * declarations and token values come from the same current confirmation UI. */
export function researchConfirmationCss(regularCss,buttonColors,formCss){
  const rule=(source,selector,index=0)=>{
    const clean=source.replace(/\/\*[\s\S]*?\*\//g,''),match=[...clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(item=>item[1].split(',').some(part=>part.trim()===selector))[index];
    if(!match)throw Error('REGULAR_CONFIRM_PRESENTATION_SOURCE_CHANGED:'+selector);return match[2];
  };
  const declarations=body=>new Map(body.split(';').map(item=>{const at=item.indexOf(':');return [item.slice(0,at).trim(),item.slice(at+1).trim()];}).filter(([name,value])=>name&&value));
  const surface=declarations(rule(formCss,'#quote-mode-dialog > .q1-confirm'));
  const sharedSurface=['padding','background','box-shadow','transform-origin'].map(name=>{if(!surface.has(name))throw Error('REGULAR_CONFIRM_SURFACE_CHANGED:'+name);return name+':'+surface.get(name);}).join(';');
  const prefix='#order-single :is([data-order-result],.research-business-panel,.product-panel-body)',dialog=prefix+' .oq-dialog',choice=prefix+' .oq-choice';
  const css=dialog+'{'+rule(regularCss,'.q1-sku-dialog')+';'+rule(regularCss,'dialog[data-modal-variant]')+';'+rule(regularCss,'dialog[data-modal-role="confirm"]')+';'+sharedSurface+';position:fixed;inset:0;margin:auto;box-sizing:border-box;height:max-content}\n'+
    dialog+'[open]{'+rule(regularCss,'.ui-transaction-group')+';row-gap:var(--ui-confirm-actions-gap)}\n'+
    dialog+'::backdrop{'+rule(regularCss,'dialog[data-modal-variant]::backdrop')+';'+rule(formCss,'#quote-mode-dialog::backdrop')+'}\n'+
    '@media(prefers-reduced-motion:no-preference){'+dialog+'::backdrop{'+rule(formCss,'#quote-mode-dialog::backdrop',1)+'}}\n'+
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
  const roots=new Map();for(const match of regularCss.matchAll(/:root(?:,\[data-consult-calendar-scope\])?\s*\{([^{}]*)\}/g))for(const [name,value] of declarations(match[1]))if(name.startsWith('--'))roots.set(name,value);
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
#order-app-page .mf-wait-avatar.is-error>.mf-wait-failure{visibility:hidden}
#order-app-page .mf-wait-avatar.is-error::after{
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
#order-app-page .mf-wait .mf-actions:has(>[data-wait-retry])>button:focus-visible{outline:revert;outline-offset:revert}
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
${issuedPassCss}
@keyframes research-result-error-enter{
  0%,28%,100%{transform:translate(-50%,-50%)}
  7%{transform:translate(-50%,-58%) rotate(-5deg)}
  14%{transform:translate(-50%,-48%) rotate(4deg) scale(1.03,.97)}
  21%{transform:translate(-50%,-53%) rotate(-2deg)}
}
@media(prefers-reduced-motion:no-preference){
  html:not([data-review-reduced]) #order-app-page .mf-wait-avatar.is-error::after{
    animation:research-result-error-enter 2.3s ease-in-out infinite
  }
}
${researchQuoteFormCss}
`;
