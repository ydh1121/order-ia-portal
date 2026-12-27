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
  }
  win.addEventListener('order:research-route',sync,{signal});
  signal.addEventListener('abort',clear,{once:true});
}
