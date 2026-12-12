/** Member quote selector, gated by the existing operator publication flag.
 * The original wordmark remains the same node and the quote workspace owns
 * mode confirmations and writes. Guest and unpublished headers stay unchanged. */
export function mountResearchOrderMenu({brand,adapter,signal,getRoute,onChoose,beforeOpen=()=>true,getAuthenticated=()=>brand?.dataset.authenticated==='true'}={}){
  if(!brand?.ownerDocument||typeof adapter?.request!=='function')throw TypeError('RESEARCH_ORDER_MENU_CONTEXT');
  const doc=brand.ownerDocument,win=doc.defaultView,ctl=new win.AbortController(),word=brand.querySelector('.brand-word');
  if(!word)throw TypeError('RESEARCH_ORDER_WORDMARK');
  const create=(tag,text,className)=>{const element=doc.createElement(tag);if(text!==undefined)element.textContent=text;if(className)element.className=className;return element;};
  const listen=(node,event,handler,options={})=>node.addEventListener(event,handler,{...options,signal:ctl.signal});
  const icon=(path,className)=>{const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg'),shape=doc.createElementNS(svg.namespaceURI,'path');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');svg.setAttribute('class',className);shape.setAttribute('d',path);svg.append(shape);return svg;};
  const host=create('div',undefined,'research-order-menu');host.hidden=true;
  // Before the canonical controller mounts, its original SVG must remain the
  // first SVG. That controller then moves the mark into its own last button.
  const originalMark=brand.querySelector('svg.brand-mark,svg[data-code1-jelly]');
  if(originalMark?.parentNode===brand)originalMark.after(host);else word.after(host);
  const trigger=create('button',undefined,'research-order-trigger');trigger.id='research-order-trigger';trigger.type='button';trigger.setAttribute('aria-label','Order 견적 모드 선택');trigger.setAttribute('aria-haspopup','menu');trigger.setAttribute('aria-expanded','false');trigger.disabled=true;
  const arrow=icon('m6 9 6 6 6-6','research-order-arrow');trigger.append(arrow);
  const panel=create('section',undefined,'research-order-stack');panel.hidden=true;panel.id='research-order-menu';panel.setAttribute('role','menu');panel.setAttribute('aria-label','견적 모드');trigger.setAttribute('aria-controls',panel.id);
  const modes=[['simple','간편 견적','m13 3-8 11h6l-1 7 9-12h-6l1-6Z'],['detailed','상세 견적','M8 3h8v4H8z M8 5H5v16h14V5h-3 M8 12h8 M8 16h8']].map(([mode,label,path])=>{
    const button=create('button',undefined,'research-order-row');button.type='button';button.id='research-order-mode-'+mode;button.dataset.orderMode=mode;button.setAttribute('role','menuitem');button.append(icon(path,'research-order-icon'),create('span',label));panel.append(button);
    listen(button,'click',()=>{if(!available()||panel.hidden)return;const route=getRoute();close(true);if(route.kind==='quote'&&route.mode===mode)return;onChoose(mode);});return button;
  });
  host.append(trigger,panel);
  let disposed=false,published=false,refreshEpoch=0,openEpoch=0,arrowAnimation=null,lastArrival=0;
  let brandState={arrival:'rest',arrivalCount:0};
  const reduced=()=>win.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true;
  const available=()=>!disposed&&published&&getAuthenticated()===true;
  const canFocus=()=>doc.hasFocus()||win.navigator.userActivation?.isActive===true;
  function stopArrow(){arrowAnimation?.cancel();arrowAnimation=null;}
  function sync(){
    const enabled=available();
    if(enabled){if(word.parentNode!==trigger)trigger.insertBefore(word,arrow);host.hidden=false;trigger.disabled=false;}
    else{close();stopArrow();if(word.parentNode===trigger)host.before(word);host.hidden=true;trigger.disabled=true;}
    // The member arrow joins the same authentication arrival, without moving
    // or repainting the retained wordmark. Reduced motion settles immediately.
    if(enabled&&brandState.arrival==='moving'&&brandState.arrivalCount!==lastArrival){
      lastArrival=brandState.arrivalCount;stopArrow();
      if(!reduced()&&typeof arrow.animate==='function'){
        const motion=arrow.animate([{opacity:0,transform:'translateY(-2px)'},{opacity:1,transform:'translateY(0)'}],{duration:300,easing:'ease-out',fill:'none'});
        motion.id='order-selector-arrival';arrowAnimation=motion;motion.finished?.catch(()=>{}).finally(()=>{if(arrowAnimation===motion)arrowAnimation=null;});
      }
    }
  }
  function update(state={}){if(disposed)return;brandState={...brandState,...state};sync();}
  // A no-op close must not replace the wordmark or cause annotation reindexing.
  function close(focus=false){++openEpoch;panel.hidden=true;trigger.setAttribute('aria-expanded','false');if(focus&&available()&&!host.hidden&&canFocus())trigger.focus();}
  async function open(last=false){
    const epoch=++openEpoch;if(!available()||await beforeOpen()===false||epoch!==openEpoch||!available())return;
    panel.hidden=false;trigger.setAttribute('aria-expanded','true');if(canFocus())modes[last?modes.length-1:0].focus();
  }
  listen(trigger,'click',()=>panel.hidden?open():close(true));
  listen(trigger,'keydown',event=>{if(['ArrowDown','ArrowUp'].includes(event.key)){event.preventDefault();void open(event.key==='ArrowUp');}});
  listen(panel,'keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();close(true);return;}
    const index=modes.indexOf(doc.activeElement),next={ArrowDown:(index+1)%modes.length,ArrowUp:(index+modes.length-1)%modes.length,Home:0,End:modes.length-1}[event.key];
    if(next!==undefined){event.preventDefault();if(canFocus())modes[next].focus();}
  });
  listen(doc,'pointerdown',event=>{if(!host.contains(event.target))close();});listen(host,'focusout',event=>{if(!host.contains(event.relatedTarget))close();});
  async function refresh(){const epoch=++refreshEpoch;let flag=false;try{await adapter.ready;const result=await adapter.request('/features',null,ctl.signal);flag=result?.orderMenu===true;}catch{}if(disposed||epoch!==refreshEpoch)return;published=flag;sync();}
  listen(win,'pageshow',refresh);listen(doc,'visibilitychange',()=>{if(!doc.hidden)void refresh();});listen(win,'order:research-route',()=>{if(!panel.hidden)close();sync();});
  function destroy(){if(disposed)return;disposed=true;refreshEpoch++;close();stopArrow();ctl.abort();signal?.removeEventListener('abort',destroy);if(word.parentNode===trigger)host.before(word);host.remove();}
  signal?.addEventListener('abort',destroy,{once:true});if(signal?.aborted)destroy();
  if(!disposed)sync();
  return {ready:disposed?Promise.resolve():refresh(),refresh,update,close,destroy};
}

/** Select only declarations owned by the pinned regular stylesheet. The host
 * adds its member-only wordmark/icons and right-aligned toolbar placement. */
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
  const field=':is(#order-single,.obm-panel.ds) .order-toolbar-choice',menu='[data-order-toolbar-menu].ui-quantity-menu';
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
/* 2009013511 — independent rendering of the public Pro gradient text
   preview. Paint inside the retained letters only, leaving the menu glyph,
   fading period and hit area untouched. */
@media(prefers-reduced-motion:no-preference) and (forced-colors:none){
  @supports (background-clip:text){
    #order-single #order-app-header .obm-brand[data-authenticated=true]:not([data-arrival-pending],[data-motion-reduced=true]) .research-order-trigger>.brand-word{
      background-image:
        radial-gradient(ellipse at 36% 48%,#1769ec 1%,transparent 29%),
        radial-gradient(ellipse at 65% 38%,#7044e3 2%,transparent 33%),
        radial-gradient(ellipse at 44% 66%,#029ca6 2%,transparent 26%),
        radial-gradient(ellipse at 65% 54%,#da4074 1%,transparent 31%),
        radial-gradient(ellipse at 54% 52%,#ec7330 1%,transparent 32%),
        radial-gradient(ellipse at 37% 52%,#245ddd 1%,transparent 34%),
        radial-gradient(ellipse at 44% 35%,#8949cc 1%,transparent 30%),
        linear-gradient(110deg,#315de6,#7446da);
      background-size:180% 180%,180% 180%,180% 180%,180% 180%,180% 180%,180% 180%,180% 180%,100% 100%;
      background-clip:text;color:transparent;
      animation:order-letter-orbit 4s linear infinite,order-letter-hue 5s ease-in-out infinite
    }
    #order-single #order-app-header .obm-brand[data-authenticated=true][data-motion-paused=true] .research-order-trigger>.brand-word{animation-play-state:paused}
    #order-single #order-app-header .obm-brand[data-authenticated=true] .brand-dot{color:#191f28}
  }
}
@keyframes order-letter-orbit{
  0%,100%{background-position:0 0,100% 50%,0 50%,100% 100%,0 100%,50% 0,50% 100%,0 0}
  25%{background-position:100% 0,0 50%,100% 50%,0 100%,0 0,50% 100%,50% 0,0 0}
  50%{background-position:100% 100%,50% 0,50% 100%,0 0,100% 0,100% 50%,0 50%,0 0}
  75%{background-position:0 100%,100% 50%,0 50%,100% 0,100% 100%,50% 0,50% 100%,0 0}
}
@keyframes order-letter-hue{
  from{filter:hue-rotate(0deg) saturate(1.3)}
  to{filter:hue-rotate(-360deg) saturate(1.3)}
}
#order-single .order-product-brand.obm-brand .research-order-trigger>.brand-word>.brand-dot{position:absolute;left:71px;top:-.015625px;height:24px;margin:0;line-height:inherit;letter-spacing:0}
#order-single .research-order-arrow{position:relative;top:1.5234375px;display:block;flex:none;width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
${panel}{${rule('#order-mode-menu')};z-index:80;box-sizing:border-box;width:max-content;border:0;overflow:hidden;${token('--type-body')};${bodyFont};letter-spacing:normal}
${row}{${rule('#order-mode-menu button')};display:flex;align-items:center;justify-content:flex-start;gap:10px;width:100%;white-space:nowrap;cursor:pointer}
${row}:hover{background:var(--pale,#eef3ff)}
${keyframes('order-menu-in')}
@media(prefers-reduced-motion:reduce){${panel}{animation:none}}
#order-single .research-order-icon{display:block;flex:none;width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}

`;
  return stack+String.raw`
:is(#order-single,.obm-panel.ds) .order-toolbar-field{display:block;position:relative;min-width:0}
#order-single .order-toolbar-field[data-list-filter]{width:116px;max-width:100%}
#order-single .order-toolbar-field[data-list-filter="quote-status"]{width:128px}
#order-single .order-toolbar-field[data-list-filter="settlement"]{width:144px}
#order-single .order-toolbar-field[data-list-filter="icon"]{width:min(360px,100%)}
${field}{position:relative;min-width:0}
${field},${menu}{${['--ink','--text-primary','--ui-border','--pale','--blue','--type-small','--type-weight-body','--ui-choice-selected-weight'].map(token).join(';')};font-family:inherit}
${field}>:is(select,.order-toolbar-trigger){${rule(':is(.q4-regular-dialog,.simple-region-field) .qa-combo-trigger')};box-sizing:border-box;margin:0;letter-spacing:normal}
${field}>select{appearance:none;padding-inline-end:34px}
${field}>select[hidden]{display:none!important}
${field}>select::picker-icon{display:none}
${field} .order-toolbar-chevron{position:static;flex:none;color:var(--order-control-neutral,#617387);transform:rotate(90deg);pointer-events:none}
${field}>.order-toolbar-chevron{position:absolute;right:11px;top:50%;transform:translateY(-50%) rotate(90deg)}
${field}>.order-toolbar-trigger:focus-visible{outline:0}@media(forced-colors:active){${field}>.order-toolbar-trigger:focus-visible{outline:2px solid Highlight;outline-offset:2px}}
${menu}{${rule('.ui-quantity-menu')};width:var(--order-toolbar-width,100px);letter-spacing:normal}
${menu}[hidden]{display:none!important}
${menu} [role=option]{${rule('.ui-quantity-menu [role="option"]')};box-sizing:border-box}
${menu} [role=option][data-active=true]{${rule('.ui-quantity-menu [role="option"][data-active="true"]')}}
${menu} [role=option][aria-selected=true]{${rule('.ui-quantity-menu [role="option"][aria-selected="true"]')}}
${menu} .ui-quantity-selected-mark{${rule('.ui-quantity-selected-mark')}}
${menu} [aria-selected=true] .ui-quantity-selected-mark{${rule('.ui-quantity-menu [aria-selected="true"] .ui-quantity-selected-mark')}}
.order-toolbar-origin{${rule('.ui-fixed-origin')}}
${keyframes('qaDropdown')}
/* Pass sort uses the requested spring entrance. Anchor and final hit regions
   stay put while the surface overshoots once and its three rows settle. */
@media(prefers-reduced-motion:no-preference){
  [data-order-toolbar-menu="spring"].ui-quantity-menu{animation:order-sort-spring 330ms ease-out both}
  [data-order-toolbar-menu="spring"]>[role=option]{animation:order-sort-row 225ms ease-out both}
  [data-order-toolbar-menu="spring"]>[role=option]:nth-child(2){animation-delay:26ms}
  [data-order-toolbar-menu="spring"]>[role=option]:nth-child(3){animation-delay:52ms}
}
@keyframes order-sort-spring{0%{opacity:0;transform:scaleY(.91)}60%{opacity:1;transform:scaleY(1.025)}83%{transform:scaleY(.997)}100%{opacity:1;transform:scaleY(1)}}
@keyframes order-sort-row{from{opacity:0;translate:0 -4px}to{opacity:1;translate:0 0}}
@media(prefers-reduced-motion:reduce){${menu}{animation:none}}
`;
}
