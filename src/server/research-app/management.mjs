import {businessDirectoryCss} from '../order-engine/browser/business-directory.mjs';
import {managementCss as sharedCss} from '../order-engine/browser/management.mjs';
export {ordersForDelivery,mountManagement as mountResearchManagement,mountManagementSummary,mountManagementPanel,managementPreview} from '../order-engine/browser/management.mjs';

export const managementCss = sharedCss + `
#order-app-page .mf-inline-tabs [aria-current=page]{color:var(--blue,#315de6);font-weight:700;box-shadow:inset 0 -2px currentColor}
${businessDirectoryCss}
.ds .avatar-field{display:flex;gap:14px;align-items:center;flex-wrap:wrap;margin:18px 0}
.ds .avatar-field button{background:none;border:0;display:inline-flex;align-items:center;gap:12px;color:#345ce3;font:inherit;font-weight:650;font-size:14px;padding:0}
.ds .avatar-field button+button{color:#657188}.ds .avatar-field button[hidden],.ds .avatar-field small:empty{display:none}
.ds .avatar-field button span{width:58px;height:58px;background:#eef3ff;color:#345de1;display:grid;place-items:center;border-radius:18px;overflow:hidden}
.ds .avatar-field button img,.ds .mgmt-business .site-sign img{width:100%;height:100%;object-fit:cover}
/* The registration date uses the 180px picker. Keep the selected day inside its highlight. */
.ds .opening-date-sheet .wheel-column.r3-wheel{height:100%!important;min-height:0}
@media(forced-colors:none){.ds .opening-date-sheet .wheel-column.r3-wheel:focus-visible{outline:revert}}
.ds .business-page .business-fields :is(.field,.business-combobox,.opening-date){margin:0;min-height:0}
.ds .business-page .business-fields .field-message:empty,.ds .business-page .business-fields .field-help:empty{display:none}
@media(max-height:808px){
  /* Keep the dial beside the title and its open actions clear of the brand. */
  #order-single:has(#order-app-page:not([hidden]) .business-page .business-fields) > .research-quick{
    position:absolute;top:144px;bottom:auto;right:calc(var(--dial-right) + 64px);z-index:61
  }
}
.ds .business-page.business-outcome :is(.verification-mark,.business-message.info){display:flex;align-items:center;justify-content:center;flex-direction:column;width:100%;height:auto;box-sizing:border-box;padding:36px 18px;gap:16px;background:#f2f6ff;color:#243963;font-size:17px;font-weight:650;word-break:keep-all;line-height:1.55;text-align:center;border-radius:22px;white-space:pre-line}
.ds .business-page.business-outcome :is(.verification-mark,.business-message.info) svg{display:block;width:48px;height:48px;color:#335fe9}
.ds .business-page.retry-outcome .business-message.info{background:#f6f8fc}
#order-app-page .quote-company{width:100%;height:auto;min-height:0;padding:12px 0 max(18px,env(safe-area-inset-bottom));display:block;overflow:visible}
#order-app-page .quote-company footer{text-align:center;display:block}
#order-app-page .quote-company footer button{border:0;background:transparent;color:#62708a;font-size:13px;display:inline-flex;align-items:center;gap:4px;height:40px}
#order-app-page .quote-company .ob-shade{position:fixed;inset:0;z-index:450}

.review-workspace,.review-permission{padding:22px;margin:auto;max-width:780px;color:#1c2a41;word-break:keep-all;line-height:1.62;background:white;box-sizing:border-box}
.review-permission{width:min(92vw,420px);border:0;border-radius:20px;max-height:92dvh}
.review-permission::backdrop{background:#0e192776;backdrop-filter:blur(8px)}
.review-permission.image-view{width:min(94vw,980px)}.review-permission img{display:block;width:100%;margin-top:14px}
.review-permission form>div{display:flex;gap:10px}.review-permission form .btn{flex:1}
.review-workspace h1{font-size:25px}.review-workspace h2,.review-permission h2{font-size:19px}
.review-workspace p,.review-permission p{font-size:14px;margin:8px 0 14px;color:#5d6a7e;overflow-wrap:anywhere}
.review-workspace :is(button,select,textarea){background:#eef3ff;color:#254dd3;border:0;border-radius:12px;padding:11px 14px;font:inherit;font-size:14px;margin:4px 6px 4px 0}
.review-workspace textarea{width:100%;box-sizing:border-box;min-height:96px;resize:vertical;background:#f3f5f9;color:inherit}
.review-workspace .meter-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;margin-top:24px}
.review-workspace .meter-tiles section,.review-workspace article>div{background:#f5f7fa;padding:16px;border-radius:16px;margin:8px 0}
.review-workspace strong{display:block;font-size:17px;overflow-wrap:anywhere}.review-workspace article{padding:16px 0;border-top:1px solid #e3e7ed}

`;
