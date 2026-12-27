const once = (source, marker, replacement) => {
  if (source.split(marker).length !== 2) throw Error('RESEARCH_BRAND_SOURCE_CHANGED:' + marker.slice(0, 80));
  return source.replace(marker, replacement);
};

/** Research-only lifetime and retained-header placement seams. User focus,
 * motions and stack pages remain canonical; panels may veto beforeLeave. */
export function researchBrandSource(original) {
  let source = once(original, '  function disposePage(page){', String.raw`
  let researchLeavePending=null,researchAccessPending=null,researchDestroying=false;
  const researchCanFocus=()=>doc.hasFocus()||win.navigator.userActivation?.isActive===true;
  const researchApprovedPages=new WeakSet();
  function researchLeavePages(reason){return reason==='back'||reason==='access'?[pages.at(-1)]:pages.slice(1).reverse();}
  function researchLeaveGuards(selected){
    if(researchDestroying)return [];
    return selected.filter(page=>page&&page.id!=='root'&&!researchApprovedPages.has(page)&&
      (typeof page.dispose?.beforeLeave==='function'||typeof options.beforeLeave==='function'));
  }
  function researchRequestLeave(reason,retry,current=()=>true){
    if(destroyed)return Promise.resolve(false);
    const selected=researchLeavePages(reason),guards=researchLeaveGuards(selected);
    if(researchLeavePending){
      const pending=researchLeavePending;
      return pending.reason===reason&&pending.selected.length===selected.length&&pending.selected.every((page,index)=>page===selected[index])?pending.promise:Promise.resolve(false);
    }
    if(!guards.length)return Promise.resolve(current()&&retry()!==false);
    const pending={reason,selected,promise:null};researchLeavePending=pending;
    pending.promise=Promise.resolve().then(async()=>{
      for(const page of guards){
        if(destroyed||page.abort.signal.aborted||!pages.includes(page))return false;
        const context={reason,id:page.id,signal:page.abort.signal,confirmationContainer:pages.at(-1)?.node.querySelector('.obm-panel-content')||panel};
        if(typeof page.dispose?.beforeLeave==='function'&&await page.dispose.beforeLeave(context)!==true)return false;
        if(typeof options.beforeLeave==='function'&&await options.beforeLeave(context)!==true)return false;
      }
      if(destroyed||selected.some(page=>!pages.includes(page)||page.abort.signal.aborted)||!current())return false;
      guards.forEach(page=>researchApprovedPages.add(page));
      return retry()!==false;
    }).catch(error=>{options.onError?.({id:pages.at(-1)?.id,error});return false;}).finally(()=>{if(researchLeavePending===pending)researchLeavePending=null;});
    return pending.promise;
  }
  function researchReconcileAccess(){
    if(researchAccessPending)return researchAccessPending;
    const pending=Promise.resolve().then(async()=>{
      while(!destroyed&&phase!=='closed'&&phase!=='closing'&&pages.length>1&&!allowed(pages.at(-1).id)){
        // An already requested close/back owns its decision. Never prompt again
        // after a veto, and only continue after an actual successful operation.
        if(researchLeavePending){if(!await researchLeavePending.promise)break;continue;}
        const previous=pages.at(-1);
        const accepted=await researchRequestLeave('access',()=>pop({animate:false,focus:false}),
          ()=>pages.at(-1)===previous&&!allowed(previous.id));
        if(!accepted||pages.at(-1)===previous)break;
      }
    }).catch(error=>options.onError?.({id:pages.at(-1)?.id,error})).finally(()=>{
      if(researchAccessPending===pending)researchAccessPending=null;if(!destroyed)resize();
    });
    researchAccessPending=pending;return pending;
  }
  function requestClose(settings={}){
    if(phase==='closed')return Promise.resolve(true);
    return researchRequestLeave('close',()=>close(settings));
  }
  function requestBack(settings={}){
    if(pages.length<2)return Promise.resolve(false);
    return researchRequestLeave('back',()=>pop(settings));
  }
  function disposePage(page){`);
  // Scenario navigation may run in an inactive review frame. Keep each
  // transition and notification, checking permission only when focus is due.
  source = once(source, 'target?.focus({preventScroll:true});', 'if(researchCanFocus())target?.focus({preventScroll:true});');
  source = once(source, 'items[last?items.length-1:0]?.focus({preventScroll:true});', 'if(researchCanFocus())items[last?items.length-1:0]?.focus({preventScroll:true});');
  source = once(source, 'if(focus)trigger.focus({preventScroll:true});', 'if(focus&&researchCanFocus())trigger.focus({preventScroll:true});');
  source = once(source, 'items[target].focus();', 'if(researchCanFocus())items[target].focus();');
  source = once(source, '  function push(id,source=null,title=null){', '  function push(id,source=null,title=null){\n    if(researchLeavePending)return false;');
  // C527 applies to both the first and final menu corners. The canonical
  // module now owns the painted-logo bounds; do not move the final panel
  // below the header after its opening animation.
  // A newly displayed popover has no prior layout. Place its closed surface
  // at the trigger before enabling the transition to its measured open size.
  source = once(source, "const from=points(),version=++generation;cancelArrival();halt();",
    "const prepareOrigin=phase==='closed';if(prepareOrigin)surface.style.transitionProperty='none';const from=points(),version=++generation;cancelArrival();halt();");
  source = once(source, "void surface.offsetWidth;surface.dataset.open='true';",
    "void surface.offsetWidth;if(prepareOrigin)surface.style.removeProperty('transition-property');surface.dataset.open='true';");
  // Bound the active page before measuring it. Its intrinsic width is independent
  // of the old stack width, even when both pages are mounted for a slide.
  source = once(source, 'const w=Math.max(1,Math.min(320,width-24,right-x-12)),bottom=y+height-12;', `
    const limit=Math.max(1,Math.min(320,width-24,right-x-12)),bottom=y+height-12;
    const css=win.getComputedStyle(contents),gutters=parseFloat(css.paddingLeft)+parseFloat(css.paddingRight)||0;
    panel.style.setProperty('--obm-page-limit',Math.max(1,limit-gutters)+'px');
    const natural=pages.at(-1).node.offsetWidth;
    const w=natural?Math.min(limit,Math.ceil(natural+gutters)):limit;`);
  source = once(source, '  function pop(settings={}){', '  function pop(settings={}){\n    if(researchLeaveGuards([pages.at(-1)]).length){void requestBack(settings);return false;}');
  source = once(source, '  function close({focus=true,immediate=false}={}){', '  function close({focus=true,immediate=false}={}){\n    if(phase!==\'closed\'&&researchLeaveGuards(pages.slice(1)).length){void requestClose({focus,immediate});return false;}');
  source = once(source,
    '      while(pages.length>1&&!allowed(pages.at(-1).id))pop({animate:false,focus:false});',
    '      void researchReconcileAccess();');
  source = once(source,
    "      delete slider.dataset.obmDragging;const from=pages.pop(),to=pages.at(-1);from.abort.abort();from.dispose?.();pageTransition(from,to,true,true,true,progress);return;",
    "      if(researchLeaveGuards([pages.at(-1)]).length){delete slider.dataset.obmDragging;settlePages();void requestBack();return;}\n      delete slider.dataset.obmDragging;const from=pages.pop(),to=pages.at(-1);from.abort.abort();from.dispose?.();pageTransition(from,to,true,true,true,progress);return;");
  // During an animated deep link, the intermediate parent exists only to
  // support Back. Publishing it as a selection loses the requested route
  // (profile/default and profile/personal share one panel).
  source = once(source,'function notify(){options.onStateChange?.(inspect());}',
    'let constructingParent=false;function notify(){if(!constructingParent)options.onStateChange?.(inspect());}');
  source = once(source,'push(parent);return push(section,null,title);',
    '{constructingParent=true;try{push(parent);}finally{constructingParent=false;}}return push(section,null,title);');
  source = once(source,"'profile.connections':'연결된 계정'","'profile.connections':'간편 로그인'");
  // Only a buyer can own issued passes. Re-evaluate this on every menu
  // refresh, alongside the adapter's current dashboard permission.
  source = once(source,'  function allowed(id){',`  function allowed(id){
    if(id==='manage.quotes'&&['operator','supplier','campaign'].includes(win.ORDER_APP_ADAPTER?.context?.persona))return false;`);
  source = once(source,"profile:['profile.account','profile.personal','profile.connections']","profile:['profile.account','profile.personal']");
  source = once(source,"'manage.business':'사업장 정보'","'manage.business':'사업장 관리'");
  source = once(source,"    return entry;",`
    if(id==='profile'&&options.navigate){
      const logout=button('','profile.logout');logout.append(create('span','obm-label','로그아웃'));
      logout.hidden=!allowed('profile.logout');logout.onclick=()=>options.navigate('profile.logout');node.querySelector('.obm-panel-content').append(logout);
    }
    const pathsByItem={
      'profile.account':'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-1c0-4 3-6 8-6s8 2 8 6v1',
      'profile.personal':'M5 3h11l3 3v15H5zM9 9h6M9 13h6M9 17h4',
      'profile.logout':'M10 4H4v16h6M9 12h12m-5-5 5 5-5 5',
      'manage.delivery':'M3 5h18v16H3zM3 10h18M8 3v4m8-4v4M8 15l3 3 5-5',
      'manage.payments':'M2 5h20v14H2zM2 10h20M6 15h4',
      'manage.quotes':'M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4zM15 8v2m0 4v2',
      'manage.business':'M4 11v10h16V11M3 9l2-6h14l2 6q0 5-6 2-3 3-6 0-6 3-6-2M10 21v-6h4v6'
    };
    for(const item of node.querySelectorAll('[data-obm-item]')){
      const key=item.dataset.obmItem;if(!Object.hasOwn(pathsByItem,key))continue;
      const ns='http://www.w3.org/2000/svg',mark=doc.createElementNS(ns,'svg'),path=doc.createElementNS(ns,'path');
      mark.setAttribute('viewBox','0 0 24 24');mark.setAttribute('aria-hidden','true');mark.classList.add('account-symbol');
      path.setAttribute('d',pathsByItem[key]);mark.append(path);
      if(key==='manage.business')item.querySelector('.obm-chevron')?.remove();
      if(key==='profile.logout')item.append(mark);else item.prepend(mark);
    }
    return entry;`);
  // Auth may complete while the sheet owns the background pause. Store
  // only the latest origin. The first resume consumes it once, before idle.
  source = once(source, '  function setAuthenticated(value,{animate:shouldAnimate=true}={}){',
    '  let pendingArrival=null;\n  function setAuthenticated(value,{animate:shouldAnimate=true}={}){');
  source = once(source, '    if(changed)cancelArrival();','    if(changed){pendingArrival=null;delete brand.dataset.arrivalPending;cancelArrival();}');
  source = once(source, '    if(changed&&shouldAnimate)arrival({left:before.left,top:before.top},next);',`
    if(changed&&shouldAnimate){
      const origin={left:before.left,top:before.top};
      if(paused&&next&&!reduced()){pendingArrival=origin;brand.dataset.arrivalPending='true';}
      else arrival(origin,next);
    }`);
  source = once(source, '  function resume(){paused=false;delete brand.dataset.motionPaused;trigger.disabled=false;restoreIdle();}',`  function resume(){
    if(destroyed||!paused)return;
    paused=false;delete brand.dataset.motionPaused;trigger.disabled=false;
    const origin=pendingArrival;pendingArrival=null;delete brand.dataset.arrivalPending;
    if(!origin||!authenticated||!arrival(origin))restoreIdle();
  }`);
  // The member period has zero width at rest. Keep its painted box through
  // the fade, then relinquish it without changing the retained word width.
  source = once(source, "const fade=period?.animate?.([{opacity:next?1:0},{opacity:next?0:1}],{duration:300,fill:'both'});",
    "const fade=period?.animate?.([{width:'9px',opacity:next?1:0},{width:'9px',opacity:next?0:1}],{duration:300});");
  source = once(source, '  function destroy(){\n    if(destroyed)return;', '  function destroy(){\n    if(destroyed)return;researchDestroying=true;');
  source = once(source, 'const api={setAuthenticated,setUnread,update,open,close,back:pop,show:push,pause,resume,arrival,destroy,inspect,trigger,panel};',
    'const api={setAuthenticated,setUnread,update,open,close,requestClose,requestBack,back:pop,show:push,pause,resume,arrival,destroy,inspect,trigger,panel};');
  // Preserve the ordinary stack and its swipe/back behavior for the wallet.
  // The separate full-page purchase and receipt history stays reachable.
  source=once(source,"if(key==='manage.quotes'||key==='manage.business'){options.navigate?.(key==='manage.quotes'?{screen:'passes',state:'grid'}:{screen:'store-settings',state:'list'});}",
    "if(key==='manage.business'){options.navigate?.({screen:'store-settings',state:'list'});}");
  // Capture a nested action before the stack detaches its outgoing page.
  source=once(source,'push:(nextId,nextTitle)=>push(nextId,null,nextTitle)',
    'push:(nextId,nextTitle,opener=null)=>push(nextId,opener,nextTitle)');
  return source;
}
