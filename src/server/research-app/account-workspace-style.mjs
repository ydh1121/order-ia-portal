// Use the same approved, unmodified icon artwork as the login sheet.
// Keep the disconnect action outside of the identity mark.
export function accountWorkspaceCss(vectors){
  return Object.entries(vectors).map(([name,asset])=>
    '.account-provider-logo[data-provider="'+name+'"]{background-image:url("data:image/svg+xml;base64,'+asset.svg+'")}').join('\n')+String.raw`
#order-single .obm-panel{
  --panel-step:4px;--panel-gap:8px;--panel-label:16px;--panel-title:20px;--panel-caption:12px;
  --panel-bg:#f5f7fa;--panel-muted:#596577;--panel-rule:#e7ebf1
}
#order-single .account-symbol{display:inline-block;flex:none;width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;color:inherit}
#order-single .obm-panel .obm-page .obm-panel-head{flex-direction:column;align-items:flex-start;height:auto;gap:var(--panel-step);margin:0 0 16px;padding:0 8px}
#order-single .obm-panel .obm-page .obm-heading{align-self:flex-start;font-size:var(--panel-title)!important;font-weight:750;letter-spacing:-.03em}
#order-single .obm-panel .obm-page .obm-back{margin-left:-8px}
#order-single .obm-panel .obm-page .obm-row{padding:12px 8px;font-size:var(--panel-label);line-height:24px;gap:12px}
#order-single .obm-panel [data-obm-item="profile.logout"]{margin-top:8px;color:#536074}
#order-single .obm-panel [data-obm-item="profile.logout"] .account-symbol{margin-left:auto}
@media(prefers-reduced-motion:no-preference){
  #order-single .obm-panel [data-obm-item="profile.logout"]:is(:hover,:active) .account-symbol{animation:order-exit .45s ease-in-out}
}
@keyframes order-exit{50%{transform:translateX(4px)}}
#order-single .obm-panel .obm-page:is([data-obm-page^="profile."],[data-obm-page=notifications],[data-obm-page="manage.payments"],[data-obm-page="manage.delivery"]){width:var(--obm-page-limit)}
#order-single .obm-panel .obm-page:is([data-obm-page^="profile."],[data-obm-page=notifications],[data-obm-page="manage.payments"],[data-obm-page="manage.delivery"]) .obm-panel-content{padding:0 8px 8px}
#order-single .obm-panel .research-account-panel{min-width:0}
#order-single .obm-panel .research-account-panel .account-identity{display:grid;gap:16px;padding:0 0 20px;border-bottom:1px solid var(--panel-rule)}
#order-single .obm-panel .research-account-panel .account-avatar{display:flex;margin:0;align-items:center;gap:8px}
#order-single .obm-panel .account-avatar button{gap:12px;font-size:16px}
#order-single .obm-panel .account-avatar button span{width:56px;height:56px;border-radius:50%}
#order-single .obm-panel .account-avatar button+button{font-size:12px;min-height:40px;margin-left:auto}
#order-single .obm-panel .research-account-panel[data-research-account-panel="profile.account"]>.mf-actions{display:block;margin:16px 0 0;padding:0}
#order-single .obm-panel .research-account-panel .mf-actions:empty{display:none}
#order-single .obm-panel .research-account-panel .mf-actions>.quick-pin{margin:0;border-radius:16px;padding:16px}
#order-single .obm-panel .research-account-panel [data-action=research-save-profile]{width:100%;min-height:48px}
#order-single .account-avatar-note{display:block;margin:8px 0;color:var(--panel-muted);font-size:12px}
#order-single .account-avatar-note:empty{display:none}
#order-single .obm-panel .account-login-summary{display:grid;min-width:0;gap:4px;margin:0;padding:0;border:0;background:none;text-align:left}
#order-single .obm-panel .account-login-summary dt{color:var(--panel-muted);font-size:var(--panel-caption);line-height:16px}
#order-single .obm-panel .account-login-summary dd{margin:0;overflow-wrap:anywhere;line-height:20px;font-size:var(--panel-label);font-weight:650;letter-spacing:-.04em}
#order-single .obm-panel .account-section-label,#order-single .obm-panel .account-preview h3,#order-single .obm-panel .research-notifications :is(.research-notifications-heading,.research-notification-preferences) h2{font-size:var(--panel-label);line-height:24px;font-weight:700;margin:0}
#order-single .obm-panel .research-notifications[data-notifications-mode=preview] .research-notifications-heading{justify-content:flex-start;margin:0}
#order-single .obm-panel [data-obm-page=notifications] .obm-heading{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
#order-single .obm-panel [data-obm-page=notifications] .obm-panel-head{margin-bottom:4px}
#order-single .obm-panel .research-account-panel .account-section-label{margin:20px 0 8px}
#order-single .obm-panel [data-research-account-panel="profile.personal"]>.account-section-label:first-child{margin-top:0}
#order-single .obm-panel .account-methods{border-radius:16px;background:#f6f8fc;padding:16px 12px 8px;margin-top:12px}
#order-single .obm-panel .account-methods .account-section-label{margin:0 4px 8px}
#order-single .obm-panel .account-connections{display:grid;gap:4px}
#order-single .obm-panel .research-account-panel .account-provider{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:8px;padding:8px 0;margin:0;border:0;background:transparent;box-shadow:none}
#order-single .obm-panel .account-provider-logo{display:block;width:32px;height:32px;background-repeat:no-repeat;background-size:contain}
#order-single .obm-panel .account-provider-meta{display:grid;gap:4px;min-width:0}
#order-single .obm-panel .account-provider-meta strong{font-size:16px;line-height:20px}
#order-single .obm-panel .account-provider-meta :is(p,time){font-size:12px;line-height:16px;color:var(--panel-muted)}
#order-single .obm-panel .account-provider>:is(p,div:not(.account-provider-meta)){grid-column:1/-1;font-size:var(--panel-caption);padding:12px;background:var(--panel-bg);border-radius:12px}
#order-single .obm-panel .account-provider button[data-action=research-disconnect]{min-height:40px;padding:8px;white-space:nowrap;background:white;font-size:12px;border-radius:12px;border:0}
#order-single .obm-panel .research-account-panel .account-session-actions{margin:12px 0 0;padding:8px 0 0}
#order-single .obm-panel .research-account-panel [data-action=research-withdraw]{color:#222832;font-size:16px;border:0;background:transparent;text-decoration:underline;text-underline-offset:4px}
#order-single .obm-panel .research-account-panel [data-action=research-devices]{margin-top:16px;width:100%;background:var(--panel-bg);font-size:16px;min-height:48px}
#order-single .obm-panel .account-device{padding:16px;display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:4px 12px;background:var(--panel-bg);border-radius:16px}
#order-single .obm-panel .account-device .account-symbol{grid-row:1/3;width:24px;height:24px}
#order-single .obm-panel .account-device span{grid-area:1/3/3;color:#2355cc;background:#e5ecff;border-radius:16px;padding:4px 8px;font-size:12px;font-weight:650}
#order-single .obm-panel .account-device small{grid-area:2/2}
#order-single .obm-panel .account-devices :is(p,small){font-size:12px;color:var(--panel-muted)}
#order-single .obm-panel .mgmt-summary{display:grid;gap:12px;margin-bottom:16px}
#order-single .obm-panel .account-preview{border-radius:16px;background:var(--panel-bg);padding:12px 16px}
#order-single .obm-panel .account-preview header{display:flex;align-items:center;gap:4px;justify-content:space-between;margin-bottom:4px}
#order-single .obm-panel .account-preview .btn{background:white;font-size:16px;color:var(--blue,#315de6);border:0;min-height:40px;padding:8px 12px;width:auto}
#order-single .obm-panel .account-preview article{display:grid;gap:4px;padding:12px 0 4px;overflow-wrap:anywhere}
#order-single .obm-panel .account-preview article+article{border-top:1px solid #dfe4ec;margin-top:8px}
#order-single .obm-panel .account-preview strong{font-size:16px;line-height:20px;font-weight:650}
#order-single .obm-panel .account-preview :is(span,p){font-size:12px;color:var(--panel-muted);line-height:20px}
#order-single .obm-panel .account-preview p{display:flex;align-items:center;gap:8px;margin:8px 0}
#order-single .obm-panel .obm-panel-content:has(.mgmt-summary)>.btn{width:100%;min-height:48px;font-size:16px;background:#222832;color:white}
#order-app-page .account-message{width:min(100%,480px);box-sizing:border-box;text-align:center;margin:0 auto;padding:clamp(48px,16vh,160px) 24px 32px;word-break:keep-all}
#order-app-page .account-message .account-symbol{width:40px;height:40px;box-sizing:content-box;border-radius:24px;padding:16px;color:var(--blue,#315de6);background:#eff3ff}
#order-app-page .account-message h1{font-size:24px;line-height:32px;margin:24px 0 8px}
#order-app-page .account-message p{font-size:16px;line-height:24px;margin:0 0 32px;color:#536074}
#order-app-page .account-message .mf-actions{display:grid;gap:8px}
#order-app-page .mf-page:has([data-withdraw-form]){width:min(100%,520px);margin-inline:auto;padding:0 24px 32px;box-sizing:border-box}
#order-app-page .mf-page:has([data-withdraw-form]) .mf-withdraw-box{background:#f5f7fa;border:0;gap:4px 16px;padding:16px;border-radius:16px;margin:0}
#order-app-page .withdrawal-impact{margin:16px 0 20px;display:grid;gap:8px}
#order-app-page .withdrawal-impact h2{font-size:20px;line-height:28px;margin:0}
#order-app-page .withdrawal-impact p{margin:0;display:flex;gap:12px;align-items:flex-start;font-size:16px;line-height:24px;word-break:keep-all;color:#505c6d}
#order-app-page .withdrawal-impact .account-symbol{color:var(--blue,#315de6);margin-top:2px}
#order-app-page [data-withdraw-form] .field:has([name=withdraw-reason]){display:block;padding:0;border:0;margin-bottom:16px}
#order-app-page [data-withdraw-form] .order-toolbar-field,#order-app-page [data-withdraw-form] .order-toolbar-choice{display:block;width:100%;margin:0}
#order-app-page [data-withdraw-form] .order-toolbar-trigger{width:100%;min-height:64px;padding:16px;display:flex;justify-content:space-between;align-items:center;font-size:16px;border-radius:16px;border:1px solid #dce1e8;background:#fff}
#order-app-page [data-withdraw-form] .order-toolbar-trigger[aria-expanded=true]{border-color:var(--blue,#315de6)}
#order-app-page [data-withdraw-form] [data-blank=true] .ui-quantity-label{color:#697586}
#order-app-page [data-withdraw-form] :is(.float-hint,.float-name) b,#order-app-page [data-withdraw-form] [data-blank=true] .ui-quantity-label:after{display:inline-block;vertical-align:middle;line-height:.8;margin-left:4px;font-weight:600;color:var(--blue,#315de6)}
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
`;
}
