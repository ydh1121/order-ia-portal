import {activeCatalogFocusCss,retainedControlFocusCss} from './product-ui/selection-controls.mjs';
import {productBootstrap} from './product-app-page.mjs';
import {productFontCss} from './product-fonts.mjs';
import {notificationSettingsCss} from './notification-settings-bootstrap.mjs';
import {brandPanelUiCss as retainedPanelCss} from './order-engine/browser/brand-panel-ui.gen.mjs';
import {customerWalletCss} from './product-ui/customer-wallet-style.mjs';
const brandPanelUiCss=activeCatalogFocusCss(retainedPanelCss);

export async function renderProductPassesPage(nonce,context,state='grid'){
 if(context?.actor?.authenticated!==true || !['default','grid','deck','empty','expired','loading'].includes(state))return null;
 if(!/^[a-f0-9]{16,128}$/.test(nonce))throw Error('INVALID_PRODUCT_ROUTE');
 const {walletMenuCss}=await import('./product-wallet.gen.mjs');
 const script="const status=document.getElementById('order-app-status');import('/ia/r3-product/wallet/collection.mjs').then(({mountWallet})=>{mountWallet("+JSON.stringify(state==='deck'?'deck':'grid')+");status.hidden=true;}).catch(()=>{status.hidden=false;status.textContent='오더 패스를 열지 못했어요. ';const retry=document.createElement('button');retry.type='button';retry.textContent='다시 불러오기';retry.onclick=()=>location.reload();status.append(retry);});";
 const css=productFontCss+customerWalletCss+walletMenuCss+brandPanelUiCss+notificationSettingsCss+retainedControlFocusCss;
 const back='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m14 6-6 6 6 6"/></svg>';
 // The normal account adapter may present its scoped, live menu. No archived
 // page bodies or customer data are included in this HTML or the wallet module.
 return '<!doctype html><html lang="ko" data-product-runtime="canonical" data-product-screen="passes"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>내 오더 패스 · Order</title><style>'+css+'</style>'+productBootstrap(nonce,context,null)+'</head><body><main id="order-single" class="ds"><header id="order-app-header"><button data-app-back type="button" aria-label="이전 화면">'+back+'</button><div data-app-brand></div><button data-app-auth hidden>회원가입</button></header><p id="order-app-status" role="status">오더 패스를 불러오는 중이에요.</p><section id="order-app-page"></section></main><script type="module" nonce="'+nonce+'">'+script+'</script></body></html>';
}
