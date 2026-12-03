import {browserFunction} from './browser-source.mjs';
import {productBootstrap} from './product-app-page.mjs';
import {getProductPanelBootstrap} from './product-account-panels.mjs';
import {researchBuild} from './research-app/assets.gen.mjs';

// The customer surface imports the same collection and controls as the QA view.
// The product bootstrap supplies the server-scoped transport. Historical scene
// markup contributes styles only, so no example purchases can flash on screen.
async function mountProductPasses(assetBase,state){
  const [passSource,view,toolbar,arrow,branding,orderMenu]=await Promise.all([
    import(assetBase+'research/passes.mjs'),import(assetBase+'scene/passes/grid/email.mjs'),
    import(assetBase+'web/quantity-menu.mjs'),import(assetBase+'research/interaction-polish.mjs'),
    import(assetBase+'order-engine/browser/brand.mjs'),import(assetBase+'research/order-menu.mjs')
  ]);
  const adapter=window.ORDER_APP_ADAPTER,controller=new AbortController(),signal=controller.signal;
  const root=document.getElementById('order-app-page'),header=document.getElementById('order-app-header');
  const navigate=(screen,nextState)=>{
    const url=new URL(location.href);
    if(screen==='q1'||screen==='simple-r3'||screen==='detailed-r3'){
      url.searchParams.set('view',screen==='detailed-r3'?screen:'simple-r3');url.searchParams.delete('screen');url.searchParams.delete('state');
    }else{
      url.searchParams.set('view','product-r3');url.searchParams.set('screen',screen);url.searchParams.set('state',nextState||'default');
    }
    url.searchParams.delete('componentVariant');location.assign(url);
  };
  const brand=branding.createOrderBrand(document);header.querySelector('[data-app-brand]').append(brand);
  const panel=branding.mountOrderBrandElement(brand);
  const selector=orderMenu.mountResearchOrderMenu({brand,adapter,signal,getRoute:()=>({screen:'passes'}),onChoose:mode=>navigate(mode+'-r3'),beforeOpen:()=>panel.requestClose()});
  header.querySelector('[data-app-back]').addEventListener('click',()=>{
    let previous;try{previous=new URL(document.referrer);}catch{}
    if(history.length>1&&previous?.origin===location.origin&&previous.pathname===location.pathname){history.back();return;}
    navigate('onboarding','member-4');
  },{signal});
  const motion=arrow.mountResearchArrowMotion(document,{signal});
  const fragment=document.createElement('template');fragment.innerHTML=view.scene.html;
  root.append(...fragment.content.querySelectorAll('style'));
  for(const sheet of view.scene.styles||[]){const node=document.createElement('style');node.textContent=sheet;root.append(node);}
  const runtime=passSource.installResearchPasses(window,toolbar.bindQuantityMenu);
  const module=view.modules.find(item=>item.id==='passes');
  const select=(screen,requested)=>{
    if(screen==='role-work')return requested==='delivery'?navigate('delivery-schedule','detail'):navigate('passes','grid');
    navigate(screen,requested);
  };
  const dispose=module.mount(root,state,{mode:'product',screen:'passes',variant:'email',adapter,signal,select,reduced:()=>matchMedia('(prefers-reduced-motion:reduce)').matches});
  window.addEventListener('pagehide',()=>{controller.abort();dispose?.();runtime.destroy();motion?.();selector.destroy();panel.destroy();},{once:true});
}

export async function renderProductPassesPage(nonce,context,state='grid'){
  if(context?.actor?.authenticated!==true||!['default','grid','deck','empty','expired','loading'].includes(state))return null;
  if(!/^[a-f0-9]{16,128}$/.test(nonce))throw Error('INVALID_PRODUCT_ROUTE');
  const base='/ia/research-assets/'+researchBuild.digest+'/',panels=await getProductPanelBootstrap();
  const script='('+browserFunction(mountProductPasses)+')('+JSON.stringify(base)+','+JSON.stringify(state==='deck'?'deck':'grid')+').catch(()=>{const status=document.getElementById("order-app-status");status.hidden=false;status.textContent="오더 패스를 열지 못했어요. 새로고침해 주세요.";});';
  return '<!doctype html><html lang="ko" data-product-runtime="canonical" data-product-screen="passes"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>내 오더 패스 · Order</title><link rel="stylesheet" href="'+base+'research/application.css">'+productBootstrap(nonce,context,panels)+'</head><body><main id="order-single" class="ds"><header id="order-app-header"><button data-app-back type="button" aria-label="이전 화면">‹</button><div data-app-brand></div><button data-app-auth hidden>회원가입</button></header><p id="order-app-status" role="status" hidden></p><section id="order-app-page"></section></main><script type="module" nonce="'+nonce+'">'+script+'</script></body></html>';
}
