// A document-level dial is only needed away from the introduction. Keep the
// retained intro's exact button and leave modal focus with its own owner.
export function mountResearchQuickTools({root,api,loadScene,authenticated,signal}){
  const doc=root.ownerDocument,win=doc.defaultView;
  let life,menu,owner,key,epoch=0;
  function clear(){
    life?.abort();life=null;menu?.remove();menu=null;owner=null;key=null;
    root.removeAttribute('data-member-tools');
  }
  async function sync({detail:route}){
    const current=++epoch;
    if(signal.aborted||!authenticated()||route.screen==='onboarding'||route.screen==='account-settings'&&route.state==='withdraw'||root.querySelector('.ob .ob-quick')||
      ['auth','sheet'].includes(route.kind)||!win.ORDER_ADMIN_MOTION?.mountGooey){clear();return;}
    const next=api.applicationHeader.menu;
    const nextKey=api.adapter?.context?.persona;
    if(life&&owner===next&&key===nextKey)return;
    clear();
    if(!next)return;
    if(!win.ORDER_MOUNT_RESEARCH_DIAL){
      try{await loadScene({screen:'onboarding',state:'member-1',variant:'email'});}catch{return;}
    }
    if(current!==epoch||signal.aborted||!authenticated()||!win.ORDER_MOUNT_RESEARCH_DIAL||root.querySelector('[data-product-gooey]'))return;
    owner=next;key=nextKey;life=new win.AbortController();
    menu=doc.createElement('nav');menu.className='research-quick';menu.setAttribute('aria-label','빠른 메뉴');
    root.append(menu);root.dataset.memberTools='';
    win.ORDER_MOUNT_RESEARCH_DIAL(root,menu,api,life);
    // Prefer the lower right. At rest, place above a submit bar, a form
    // control, or a price rather than stealing the user's tap. The open
    // fan never moves, even if another section expands underneath it.
    const localMenu=menu;
    function place(){
      if(localMenu!==menu||menu.dataset.open==='true'||menu.inert)return;
      let bottom=win.innerHeight-24;
      const x=win.innerWidth-76;
      const avoid='button,a[href],summary,select,.field,.sale-summary,.sale-bill,.sale-preview,[data-purchase-detail],.check-row';
      const blockers=[...root.querySelectorAll(avoid)]
        .filter(el=>!menu.contains(el)&&!el.closest('[hidden]'))
        .map(el=>el.getBoundingClientRect())
        .filter(r=>r.right>x&&r.width&&r.height&&r.bottom>96&&r.top<bottom)
        .sort((a,b)=>b.bottom-a.bottom);
      for(const rect of blockers){
        if(rect.top<bottom+8&&rect.bottom>bottom-54)bottom=rect.top-8;
      }
      const lift=bottom>152?Math.max(0,Math.ceil(win.innerHeight-24-bottom)):0;
      menu.style.setProperty('--bar-lift',lift+'px');
    }
    place();
    const options={signal:life.signal};
    win.addEventListener('resize',place,options);
    win.addEventListener('scrollend',place,options);
    if(win.ResizeObserver){
      const resize=new win.ResizeObserver(place);
      resize.observe(root);
      life.signal.addEventListener('abort',()=>resize.disconnect(),{once:true});
    }
  }
  win.addEventListener('order:research-route',sync,{signal});
  signal.addEventListener('abort',clear,{once:true});
}
