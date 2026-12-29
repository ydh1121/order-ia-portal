// Use the same approved, unmodified icon artwork as the login sheet.
// Keep the disconnect action outside of the identity mark.
export function accountWorkspaceCss(vectors){
  return Object.entries(vectors).map(([name,asset])=>
    '.account-provider-logo[data-provider="'+name+'"]{background-image:url("data:image/svg+xml;base64,'+asset.svg+'")}').join('\n')+String.raw`
#order-single .obm-panel .obm-page .obm-panel-head{flex-direction:column;align-items:flex-start;height:auto;gap:var(--panel-step);margin:0 0 16px;padding:0 8px}
#order-single .obm-panel .obm-page .obm-heading{align-self:flex-start;font-size:var(--panel-title)!important;font-weight:750;letter-spacing:-.03em}
#order-single .obm-panel .obm-page .obm-back{margin-left:-8px}
#order-single .obm-panel .obm-page .obm-row{padding:12px 8px;font-size:var(--panel-label);line-height:24px;gap:12px}
#order-single .obm-panel [data-obm-item="profile.logout"]{margin-top:8px;color:#536074}
#order-single .obm-panel [data-obm-item="profile.logout"] .account-symbol{margin-left:auto}
#order-single .obm-panel .obm-row[data-obm-item="profile.logout"]:is(:hover,:active){color:#b52b35;background:#fff0f0}
@media(prefers-reduced-motion:no-preference){
  #order-single .obm-panel [data-obm-item="profile.logout"]:is(:hover,:active) .account-symbol{animation:order-exit .45s ease-in-out}
}
@keyframes order-exit{50%{transform:translateX(4px)}}
#order-app-page .account-message{width:min(100%,480px);box-sizing:border-box;text-align:center;margin:0 auto;padding:clamp(48px,16vh,160px) 24px 32px;word-break:keep-all}
#order-app-page .account-message .account-symbol{width:40px;height:40px;box-sizing:content-box;border-radius:24px;padding:16px;color:var(--blue,#315de6);background:#eff3ff}
#order-app-page .account-message h1{font-size:24px;line-height:32px;margin:24px 0 8px}
#order-app-page .account-message p{font-size:16px;line-height:24px;margin:0 0 32px;color:#536074}
#order-app-page .account-message .mf-actions{display:grid;gap:8px}
#order-app-page .account-message-illustrated{padding-block:clamp(32px,11svh,124px) 96px}
#order-app-page .account-message-art{position:relative;display:grid;place-items:center;width:min(100%,clamp(152px,28svh,256px));aspect-ratio:287/226;margin-inline:auto}
#order-app-page .account-message-art img{display:block;width:100%;height:auto}
#order-app-page .account-message-art img+.account-symbol{position:absolute;right:18%;bottom:7%;width:26px;height:26px;background:#fff;padding:7px;box-shadow:0 4px 14px #1c356724}
#order-app-page .account-message-illustrated h1{font-size:clamp(24px,6.7vw,28px);line-height:1.35;margin:clamp(32px,5svh,48px) 0 20px}
#order-app-page .account-message-illustrated p{margin-bottom:clamp(24px,4svh,40px);text-wrap:balance}
@media(max-height:760px){
  #order-app-page .account-message-illustrated{padding-top:clamp(8px,38svh - 208px,64px)}
  #order-app-page .account-message-art{width:min(100%,clamp(124px,50svh - 160px,206px))}
  #order-app-page .account-message-illustrated h1{margin:28px 0 16px}
  #order-app-page .account-message-illustrated p{margin-bottom:20px}
  #order-app-page .account-message-illustrated .mf-actions{padding-top:0}
}
#order-app-page .mf-page:has([data-withdraw-form]){width:min(100%,520px);margin-inline:auto;padding:0 24px 32px;box-sizing:border-box}
#order-app-page .mf-page:has([data-withdraw-form]) .mf-withdraw-box{background:#f5f7fa;border:0;gap:4px 16px;padding:16px;border-radius:16px;margin:0}
#order-app-page .withdrawal-impact{margin:24px 0;display:grid;gap:16px}
#order-app-page .withdrawal-impact h2{font-size:20px;line-height:28px;margin:0}
#order-app-page .withdrawal-impact ul{list-style:none;margin:0;padding:0 16px;border:1px solid #e5e7eb;border-radius:16px}
#order-app-page .withdrawal-impact li{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 12px;padding:16px 0;word-break:keep-all}
#order-app-page .withdrawal-impact li+li{border-top:1px solid #eceef1}
#order-app-page .withdrawal-impact strong{font-size:16px;line-height:22px}
#order-app-page .withdrawal-impact p{margin:0;font-size:14px;line-height:20px;color:#505c6d}
#order-app-page .withdrawal-impact .account-symbol{grid-row:1/3;align-self:center;width:34px;height:34px;padding:7px;box-sizing:border-box;border-radius:50%;background:#eef2ff;color:#315de6}
#order-app-page [data-withdraw-form] .field:has([name=withdraw-reason]){display:block;padding:0;border:0;margin-bottom:16px}
#order-app-page [data-withdraw-form] .order-toolbar-field,#order-app-page [data-withdraw-form] .order-toolbar-choice{display:block;width:100%;margin:0}
#order-app-page [data-withdraw-form] .order-toolbar-trigger{width:100%;min-height:64px;padding:16px;display:flex;justify-content:space-between;align-items:center;font-size:16px;border-radius:16px;border:1px solid #dce1e8;background:#fff}
#order-app-page [data-withdraw-form] .order-toolbar-trigger[aria-expanded=true]{border-color:var(--blue,#315de6)}
#order-app-page [data-withdraw-form] [data-blank=true] .ui-quantity-label{color:#697586}
#order-app-page [data-withdraw-form] :is(.float-hint,.float-name) b,#order-app-page [data-withdraw-form] [data-blank=true] .ui-quantity-label:after{display:inline-block;vertical-align:middle;position:relative;top:.1875em;line-height:.8;margin-left:4px;font-weight:600;color:var(--blue,#315de6)}
#order-app-page [data-withdraw-form] [data-blank=true] .ui-quantity-label:after{content:'*'}
#order-app-page [data-withdraw-form] textarea{min-height:100px}
#order-app-page [data-withdraw-form] .field:has([name=withdraw-note]){margin-bottom:4px}
#order-app-page [data-withdraw-form] .field:has([name=withdraw-phrase]){margin-bottom:8px}
#order-app-page [data-withdraw-form] .memo-meter{margin:4px 0 16px}
#order-app-page [data-withdraw-form] .mf-actions{padding:8px 0}
#order-app-page [data-withdraw-form] .order-toolbar-choice .order-toolbar-trigger{font-size:16px!important;border-radius:16px!important;padding-inline:16px}
#order-app-page [data-withdraw-form] .order-toolbar-choice .order-toolbar-trigger .ui-quantity-label{font-size:16px}
#order-app-page [data-withdraw-form] label:focus-within .float-hint{visibility:hidden}
#order-app-page :is([data-withdraw-start],[data-withdraw-confirm]).btn{color:#fff;background:#20242b}
#order-app-page [data-withdraw-start].btn:disabled{background:#e8ebef;color:#707986}
#order-app-page [data-withdraw-dialog] .sheet-dim{background:rgba(15,23,38,.36);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
#order-app-page [data-withdraw-dialog] .auth-sheet .sheet-title{margin:12px 0 16px;padding:0}
#order-app-page #withdraw-confirm-impact{margin:0;font-size:15px;line-height:22px;word-break:keep-all}
#order-app-page #withdraw-confirm-impact strong{display:inline-block;color:#b52b35;font-weight:650}
#order-app-page [data-withdraw-dialog] .auth-sheet .mf-actions{margin:20px 0 0;padding:16px 0 0;border-top:1px solid #eceef1}
`;
}
