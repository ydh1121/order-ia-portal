import {mountOrderSelector,simpleBoltPath,createOrderModeIcon as modeIcon} from '../order-engine/browser/order-menu.mjs';

export {simpleBoltPath};
export const createOrderModeIcon=(doc,mode)=>modeIcon(doc,mode,'research-order-icon');

// This header owns the wordmark position, account state and feature endpoint.
export function mountResearchOrderMenu({brand,adapter,signal,getRoute,onChoose,beforeOpen,getAuthenticated=()=>brand?.dataset.authenticated==='true'}={}){
  if(!brand?.ownerDocument||typeof adapter?.request!=='function')throw TypeError('RESEARCH_ORDER_MENU_CONTEXT');
  const doc=brand.ownerDocument,win=doc.defaultView,word=brand.querySelector('.brand-word');
  if(!word)throw TypeError('RESEARCH_ORDER_WORDMARK');
  const menu=mountOrderSelector({
    brand,getAuthenticated,getRoute,onChoose,beforeOpen,
    prefix:'research-order',menuId:'research-order-menu',triggerClass:'research-order-trigger',
    place(host,trigger,arrow){
      // Preserve the first SVG for the brand controller before its mount.
      const originalMark=brand.querySelector('svg.brand-mark,svg[data-code1-jelly]');
      if(originalMark?.parentNode===brand)originalMark.after(host);else word.after(host);
      return enabled=>{
        if(enabled&&word.parentNode!==trigger)trigger.insertBefore(word,arrow);
        else if(!enabled&&word.parentNode===trigger)host.before(word);
      };
    }
  });
  let refreshEpoch=0;
  async function refresh(){
    if(menu.signal.aborted)return;
    const epoch=++refreshEpoch;let flag=false;
    try{
      await adapter.ready;
      if(menu.signal.aborted||epoch!==refreshEpoch)return;
      const result=await adapter.request('/features',null,menu.signal);
      flag=result?.orderMenu===true;
    }catch{}
    if(!menu.signal.aborted&&epoch===refreshEpoch)menu.publish(flag);
  }
  win.addEventListener('pageshow',refresh,{signal:menu.signal});
  doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)void refresh();},{signal:menu.signal});
  // Closing an account panel reports its parent route while the selector
  // is still waiting. Only dismiss a menu that has already been shown.
  win.addEventListener('order:research-route',()=>{
    if(doc.getElementById('research-order-menu')?.hidden===false)menu.close();
    menu.update();
  },{signal:menu.signal});
  function destroy(){signal?.removeEventListener('abort',destroy);menu.destroy();}
  signal?.addEventListener('abort',destroy,{once:true});if(signal?.aborted)destroy();
  return {ready:refresh(),refresh,update:menu.update,close:menu.close,destroy};
}

/** Select only declarations owned by the pinned regular stylesheet. The host
 * adds its member-only wordmark/icons and right-aligned toolbar placement. */
const toolbarField=':is(#order-single,.obm-panel.ds) .order-toolbar-choice';
export const orderToolbarFocusCss=`${toolbarField}>.order-toolbar-trigger:focus-visible{outline:0}@media(forced-colors:active){${toolbarField}>.order-toolbar-trigger:focus-visible{outline:2px solid Highlight;outline-offset:2px}}`;

export function researchOrderMenuCss(regularCss, {toolbarOnly=false}={}){
  const rule=(selector)=>{
    const literal=selector.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    const match=regularCss.match(new RegExp('(?:^|[}\\n])'+literal+'\\{([^{}]+)\\}','m'));
    if(!match)throw Error('REGULAR_MENU_STYLE_MISSING:'+selector);
    return match[1];
  };
  const bodyFont=rule('body').split(';').find(declaration=>declaration.startsWith('font:'));
  if(!bodyFont)throw Error('REGULAR_MENU_STYLE_MISSING:body.font');
  const keyframes=name=>{
    const row=regularCss.split('\n').find(line=>line.startsWith('@keyframes '+name+'{'));
    if(!row)throw Error('REGULAR_MENU_MOTION_MISSING:'+name);
    return row;
  };
  const token=name=>{
    const match=regularCss.match(new RegExp(name+':([^;}{]+)'));
    if(!match)throw Error('REGULAR_MENU_TOKEN_MISSING:'+name);
    return name+':'+match[1];
  };
  const panel='#order-single .research-order-stack',row='#order-single .research-order-row';
  const field=toolbarField,menu='[data-order-toolbar-menu].ui-quantity-menu';
  const stack=toolbarOnly?'':String.raw`
#order-single .research-order-menu{position:relative;flex:none;font:inherit;letter-spacing:inherit;color:inherit}
#order-single .research-order-menu[hidden],#order-single .research-order-menu [hidden]{display:none!important}
#order-single .research-order-trigger{position:relative;display:flex;align-items:center;justify-content:flex-start;gap:4px;height:44px;min-height:44px;margin:0;padding:0;border:0;background:transparent;color:inherit;font:inherit;letter-spacing:inherit;border-radius:8px;cursor:pointer;touch-action:manipulation}
#order-single .research-order-trigger:is(:hover,:active){background:transparent}
#order-single .research-order-trigger:focus-visible,#order-single .research-order-row:focus-visible{outline:0}@media(forced-colors:active){#order-single .research-order-trigger:focus-visible,#order-single .research-order-row:focus-visible{outline:2px solid Highlight;outline-offset:2px}}
/* Match the canonical direct-child geometry after moving the same node into
   the one native button. The word's x/y, size and font never animate. */
#order-single .order-product-brand.obm-brand .research-order-trigger>.brand-word{position:relative;top:2.5234375px;display:block;box-sizing:border-box;flex:none;width:auto;height:25px;margin:0;font:inherit;line-height:25px;letter-spacing:inherit}
/* Hold the guest silhouette while the login sheet owns the paused header.
   Session permissions are already updated. No animation runs under the sheet. */
#order-single #order-app-header .obm-brand[data-arrival-pending]{gap:0}
#order-single #order-app-header .obm-brand[data-arrival-pending] .obm-trigger{margin-inline-start:0}
#order-single #order-app-header .obm-brand[data-arrival-pending] .research-order-arrow{display:none}
#order-single #order-app-header .order-product-brand.obm-brand[data-arrival-pending] .brand-word{margin-inline-end:9px}
#order-single #order-app-header .obm-brand[data-arrival-pending] .brand-dot{width:9px;opacity:1}
#order-single .order-product-brand.obm-brand .research-order-trigger>.brand-word>.brand-dot{position:absolute;left:71px;top:-.015625px;height:24px;margin:0;line-height:inherit;letter-spacing:0}
#order-single .research-order-arrow{position:relative;top:1.5234375px;display:block;flex:none;width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
${panel}{${rule('#order-mode-menu')};z-index:80;box-sizing:border-box;width:max-content;border:0;overflow:hidden;${token('--type-body')};${bodyFont};letter-spacing:normal}
${row}{${rule('#order-mode-menu button')};display:flex;align-items:center;justify-content:flex-start;gap:10px;width:100%;white-space:nowrap;cursor:pointer}
${row}:hover{background:var(--pale,#eef3ff)}
@media(prefers-reduced-motion:no-preference){
  ${panel}{${rule('  #order-mode-menu')}}
  ${row}{${rule('  #order-mode-menu button')}}
  ${row}:nth-child(2){${rule('  #order-mode-menu button:nth-child(2)')}}
}
@media(prefers-reduced-motion:reduce){${panel}{animation:none}}
#order-single .research-order-icon{display:block;flex:none;width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}

`;
  return stack+String.raw`
:is(#order-single,.obm-panel.ds) .order-toolbar-field{display:block;position:relative;min-width:0}
#order-single .order-toolbar-field[data-list-filter]{width:116px;max-width:100%}
#order-single .order-toolbar-field[data-list-filter="quote-status"]{width:128px}
#order-single .order-toolbar-field[data-list-filter="settlement"]{width:144px}
#order-single .order-toolbar-field[data-list-filter="icon"]{width:min(360px,100%)}
${field}{${rule('.order-toolbar-choice')}}
${field},${menu}{${['--ink','--text-primary','--ui-border','--pale','--blue','--type-small','--type-weight-body','--ui-choice-selected-weight'].map(token).join(';')};font-family:inherit}
${field}>:is(select,.order-toolbar-trigger){${rule(':is(.q4-regular-dialog,.simple-region-field) .qa-combo-trigger')};${rule('.order-toolbar-choice>.order-toolbar-trigger')}}
${field}>select{${rule('.order-toolbar-choice>select')}}
${field}>select[hidden]{${rule('.order-toolbar-choice>select[hidden]')}}
${field}>select::picker-icon{${rule('.order-toolbar-choice>select::picker-icon')}}
${field} .order-toolbar-chevron{${rule('.order-toolbar-choice .order-toolbar-chevron')}}
${field}>.order-toolbar-chevron{${rule('.order-toolbar-choice>.order-toolbar-chevron')}}
${orderToolbarFocusCss}
${menu}{${rule('.ui-quantity-menu')};${rule(menu)}}
${menu}[hidden]{display:none!important}
${menu} [role=option]{${rule('.ui-quantity-menu [role="option"]')};box-sizing:border-box}
${menu} [role=option][data-active=true]{${rule('.ui-quantity-menu [role="option"][data-active="true"]')}}
${menu} [role=option][aria-selected=true]{${rule('.ui-quantity-menu [role="option"][aria-selected="true"]')}}
${menu} .ui-quantity-selected-mark{${rule('.ui-quantity-selected-mark')}}
${menu} [aria-selected=true] .ui-quantity-selected-mark{${rule('.ui-quantity-menu [aria-selected="true"] .ui-quantity-selected-mark')}}
.order-toolbar-origin{${rule('.ui-fixed-origin')}}
${keyframes('qaDropdown')}
/* Same spring for the wordmark, list pickers and pass sort. No new
   positioning context or dimensions for the menu or its options. */
@media(prefers-reduced-motion:no-preference){
  :is([data-order-toolbar-menu].ui-quantity-menu,#order-single .research-order-stack){${rule('  [data-order-toolbar-menu].ui-quantity-menu')}}
  #order-single .research-order-stack{transform-origin:top left}
  :is([data-order-toolbar-menu],#order-single .research-order-stack)>:is([role=option],[role=menuitem]){${rule('  #order-mode-menu button')}}
  :is([data-order-toolbar-menu],#order-single .research-order-stack)>:nth-child(2){${rule('  #order-mode-menu button:nth-child(2)')}}
  :is([data-order-toolbar-menu],#order-single .research-order-stack)>:nth-child(n+3){${rule('  [data-order-toolbar-menu]>:nth-child(n+3)')}}
  #order-single .research-order-stack:not([hidden]) [data-menu-lens]{animation:order-menu-lens 800ms 160ms ease-in-out}
  #order-single .research-order-stack:not([hidden]) [data-order-mode=simple] path{animation:order-menu-charge 640ms 160ms ease-in-out}
}
${keyframes('order-menu-lens')}
${keyframes('order-menu-charge')}
${keyframes('order-sort-spring')}
${keyframes('order-sort-row')}
@media(prefers-reduced-motion:reduce){${menu}{animation:none}}
`;
}
