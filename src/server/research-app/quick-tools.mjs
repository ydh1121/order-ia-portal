// A document-level dial is only needed away from the introduction. Keep the
// retained intro's exact button and leave modal focus with its own owner.
export function mountResearchQuickTools({root,api,loadScene,authenticated,signal}){
  const doc=root.ownerDocument,win=doc.defaultView;
  // Ended sessions keep the same dial geometry, without subscribing to the
  // previous account or exposing its unread count, role or destinations.
  const visitor={
    reduced:api.reduced,
    applicationHeader:{menu:{inspect:()=>({unread:0})}},
    loginRequired:()=>api.select('login','empty')
  };
  let life,menu,owner,key,epoch=0;
  function clear(){
    life?.abort();life=null;menu?.remove();menu=null;owner=null;key=null;
    root.removeAttribute('data-member-tools');
  }
  async function sync({detail:route}){
    const current=++epoch;
    const ended=route.screen==='session-access'||route.screen==='account-settings'&&route.state==='closed';
    const dialApi=ended?visitor:api;
    if(signal.aborted||(!ended&&!authenticated())||route.screen==='onboarding'||root.querySelector('#order-app-page .quick-pin')||route.screen==='account-settings'&&route.state==='withdraw'||root.querySelector('.ob .ob-quick')||
      ['auth','sheet'].includes(route.kind)||!win.ORDER_ADMIN_MOTION?.mountGooey){clear();return;}
    const next=dialApi.applicationHeader.menu;
    const nextKey=dialApi.adapter?.context?.persona;
    if(life&&owner===next&&key===nextKey)return;
    clear();
    if(!next)return;
    if(!win.ORDER_MOUNT_RESEARCH_DIAL){
      try{await loadScene({screen:'onboarding',state:'member-1',variant:'email'});}catch{return;}
    }
    if(current!==epoch||signal.aborted||(!ended&&!authenticated())||!win.ORDER_MOUNT_RESEARCH_DIAL||root.querySelector('[data-product-gooey]'))return;
    owner=next;key=nextKey;life=new win.AbortController();
    menu=doc.createElement('nav');menu.className='research-quick';menu.setAttribute('aria-label','빠른 메뉴');
    root.append(menu);root.dataset.memberTools='';
    win.ORDER_MOUNT_RESEARCH_DIAL(root,menu,dialApi,life);
    // Prefer the lower right. At rest, place above a submit bar, a form
    // control, or a price rather than stealing the user's tap. The open
    // fan never moves, even if another section expands underneath it.
    const localMenu=menu;
    function place(){
      if(localMenu!==menu||menu.dataset.open==='true'||menu.inert)return;
      const form=root.querySelector('#order-app-quote #page-form.active');
      if(!form?.getClientRects().length){menu.style.removeProperty('--bar-lift');return;}
      const edge=menu.getBoundingClientRect();
      const anchor=edge.bottom+(parseFloat(menu.style.getPropertyValue('--bar-lift'))||0);
      let bottom=anchor;
      const x=edge.left;
      const avoid='button:not(.accordion-trigger),.accordion-trigger .chev path,input,select,.form-primary-actions';
      const blockers=[...form.querySelectorAll(avoid)]
        .filter(el=>!el.closest('[hidden],[inert],.accordion[data-open=false] .accordion-body'))
        .map(el=>el.getBoundingClientRect())
        .filter(r=>r.right>x&&r.width&&r.height&&r.bottom>96&&r.top<anchor)
        .sort((a,b)=>b.bottom-a.bottom);
      for(const rect of blockers){
        if(rect.top<bottom&&rect.bottom>bottom-edge.height)bottom=rect.top-4;
      }
      const lift=bottom>152?Math.max(0,Math.ceil(anchor-bottom)):0;
      menu.style.setProperty('--bar-lift',lift+'px');
    }
    place();
    const options={signal:life.signal};
    win.addEventListener('order:research-route',place,options);
    win.addEventListener('resize',place,options);
    win.addEventListener('scrollend',place,options);
    root.addEventListener('close',place,{...options,capture:true});
    if(win.ResizeObserver){
      const resize=new win.ResizeObserver(place);
      resize.observe(root);
      life.signal.addEventListener('abort',()=>resize.disconnect(),{once:true});
    }
  }
  win.addEventListener('order:research-route',sync,{signal});
  signal.addEventListener('abort',clear,{once:true});
}
