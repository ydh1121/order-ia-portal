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
#order-single .obm-panel .obm-row[data-obm-item="profile.logout"]:is(:hover,:active){color:#b52b35;background:#fff0f0}
@media(prefers-reduced-motion:no-preference){
  #order-single .obm-panel [data-obm-item="profile.logout"]:is(:hover,:active) .account-symbol{animation:order-exit .45s ease-in-out}
}
@keyframes order-exit{50%{transform:translateX(4px)}}
#order-single .obm-panel .obm-page:is([data-obm-page^="profile."],[data-obm-page=notifications],[data-obm-page="manage.payments"],[data-obm-page="manage.delivery"]){width:var(--obm-page-limit)}
#order-single .obm-panel .obm-page:is([data-obm-page^="profile."],[data-obm-page=notifications],[data-obm-page="manage.payments"],[data-obm-page="manage.delivery"]) .obm-panel-content{padding:0 8px 8px}
#order-single .obm-panel .research-account-panel{min-width:0}
#order-single .obm-panel .research-account-panel .account-identity{display:grid;gap:16px;padding:0;border:0}
#order-single .obm-panel .research-account-panel .account-avatar{display:grid;grid-template-columns:1fr 72px 1fr;margin:0;align-items:center;gap:8px}
#order-single .obm-panel .account-avatar .avatar-photo{grid-column:2;position:relative;width:72px;height:72px;padding:0;border-radius:50%;cursor:pointer}
#order-single .obm-panel .account-avatar .avatar-photo span{width:100%;height:100%;border-radius:50%;background:#edf1f7;color:#b2bfce}
#order-single .obm-panel .account-avatar .avatar-photo span svg{width:100%;height:100%}
#order-single .obm-panel .account-avatar .avatar-photo>svg{position:absolute;right:-2px;bottom:-2px;width:28px;height:28px;box-sizing:border-box;border:2px solid white;border-radius:50%;padding:4px;background:#424e62;color:white;pointer-events:none}
#order-single .obm-panel .account-avatar .avatar-photo:is(:hover,:focus-visible)>svg{background:#315de6}
#order-single .obm-panel .account-avatar .avatar-photo:focus-visible{outline:2px solid #315de6;outline-offset:4px}
#order-single .obm-panel .account-avatar button+button{grid-column:3;justify-self:end;justify-content:center;font-size:14px;min-height:44px;min-width:44px}
#order-single .obm-panel .account-avatar small{grid-column:1/-1;color:var(--panel-muted);font-size:12px}
#order-single .obm-panel .research-account-panel .account-identity:has(.avatar-photo){grid-template-columns:72px minmax(0,1fr);align-items:center;gap:4px 16px}
#order-single .obm-panel .account-identity .account-avatar{display:contents}
#order-single .obm-panel .account-identity .avatar-photo{grid-column:1;grid-row:1}
#order-single .obm-panel .account-identity .account-login-summary{grid-column:2;grid-row:1}
#order-single .obm-panel .account-identity .account-avatar button+button{grid-column:1;grid-row:2;justify-self:center}
#order-single .obm-panel .research-account-panel[data-research-account-panel="profile.account"]{--panel-bg:#f5f5f5}
#order-single .obm-panel .research-account-panel[data-research-account-panel="profile.account"]>.mf-actions{display:block;margin:16px 0 0;padding:0}
#order-single .obm-panel .research-account-panel .mf-actions:empty{display:none}
#order-single .obm-panel .research-account-panel [data-action=research-open-pin]{display:flex;align-items:center;justify-content:space-between;width:100%;min-height:52px;font-size:16px;padding:12px 16px;background:var(--panel-bg);border:0;border-radius:16px}
#order-single .obm-panel .research-account-panel [data-action=research-open-pin]::after{content:"";width:8px;height:8px;border:solid #66738b;border-width:2px 2px 0 0;transform:rotate(45deg)}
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
#order-single .obm-panel .account-personal-form{display:grid;grid-template-columns:minmax(0,1fr);gap:0;margin:0;padding:0}
#order-single .account-personal-form .account-personal-section{min-width:0;padding:0;margin:0;border:0}
#order-single .account-personal-form legend{display:block;margin:0 0 12px;padding:0;color:#202834;font-size:var(--panel-label);font-weight:700;line-height:24px}
#order-single .account-personal-form .account-personal-section:first-child{padding-bottom:20px;border-bottom:1px solid var(--panel-rule);margin-bottom:20px}
#order-single .account-personal-form .account-picture{margin:0 0 12px}
#order-single .account-personal-form .field{margin:0}
#order-single .account-personal-form .field input{font-size:var(--panel-label)}
#order-single .account-personal-form .account-email-row{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:8px;margin:0 0 12px;padding:0 0 0 4px}
#order-single .account-personal-form .account-login-summary dd{letter-spacing:0;line-height:24px;font-weight:500}
#order-single .account-personal-form button.account-email-toggle{display:grid;place-items:center;min-width:44px;min-height:44px;padding:0;color:var(--panel-muted);border:0;border-radius:12px;background:transparent}
#order-single .account-personal-form .account-email-toggle:is(:hover,:focus-visible){background:var(--panel-bg);color:#315de6}
#order-single .account-personal-form .account-edit-actions{display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px;margin-top:24px}
#order-single .account-personal-form .account-edit-actions button{min-height:48px;padding:8px 12px;font-size:16px;line-height:20px;word-break:keep-all}
#order-single .account-personal-form .account-edit-actions button:disabled{background:#f2f4f6;color:#687483;opacity:1;cursor:default}
#order-single .account-personal-form .account-edit-actions button.primary:disabled{background:#e8efff;color:#576d9f}
#order-single .account-personal-form>p[role=status]{margin:12px 0 0;color:var(--panel-muted);line-height:20px;word-break:keep-all}
#order-single .account-personal-form>p[role=status]:empty{display:none}
#order-single .obm-panel .account-methods{border-radius:16px;background:var(--panel-bg);padding:16px 12px 8px;margin-top:12px}
#order-single .obm-panel .account-methods .account-section-label{margin:0 4px 8px}
#order-single .obm-panel .account-connections{display:grid;gap:4px}
#order-single .obm-panel .research-account-panel .account-provider{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:8px;padding:8px 0;margin:0;border:0;background:transparent;box-shadow:none}
#order-single .obm-panel .account-provider-logo{display:block;width:32px;height:32px;background-repeat:no-repeat;background-size:contain}
#order-single .obm-panel .account-provider-meta{display:grid;gap:4px;min-width:0}
#order-single .obm-panel .account-provider-meta strong{font-size:16px;line-height:20px}
#order-single .obm-panel .account-provider-meta :is(p,time){font-size:12px;line-height:16px;color:var(--panel-muted)}
#order-single .obm-panel .account-provider>:is(p,div:not(.account-provider-meta)){grid-column:1/-1;font-size:var(--panel-caption);padding:12px;background:var(--panel-bg);border-radius:12px}
#order-single .obm-panel .account-provider button[data-action=research-disconnect]{min-height:40px;padding:8px;white-space:nowrap;background:white;font-size:12px;border-radius:12px;border:0}
#order-single .obm-panel .research-account-panel .account-session-actions{margin:12px 0 0;padding:8px 0 0;border:0}
#order-single .obm-panel .research-account-panel [data-action=research-withdraw]{color:#626970;font-size:14px;border:0;background:transparent;text-decoration:none}
#order-single .obm-panel .research-account-panel [data-action=research-devices]{margin-top:12px}
#order-single .obm-panel .account-device{padding:16px;display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:4px 12px;background:#f5f5f5;border-radius:16px}
#order-single .obm-panel .account-device .account-symbol{grid-row:1/3;width:24px;height:24px}
#order-single .obm-panel .account-device span{grid-area:1/3/3;color:#fff;background:#000;border-radius:16px;padding:4px 8px;font-size:12px;font-weight:650;white-space:nowrap}
#order-single .obm-panel .account-device small{grid-area:2/2}
#order-single .obm-panel .account-devices :is(p,small){font-size:12px;color:var(--panel-muted)}
#order-single .obm-panel .mgmt-summary{display:grid;gap:12px;margin-bottom:16px}
#order-single .obm-panel .account-preview{background:transparent;padding:0}
#order-single .obm-panel .account-preview header{display:flex;align-items:center;gap:4px;justify-content:space-between;margin-bottom:4px}
#order-single .obm-panel .account-preview button{color:inherit;border:0;background:transparent;font:inherit;cursor:pointer}
#order-single .obm-panel .account-preview .account-count-link{display:flex;align-items:center;gap:8px;width:auto;min-height:44px;min-width:44px;padding:4px 8px;color:var(--panel-muted);font-size:16px;font-weight:600}
#order-single .obm-panel .account-preview button::after{content:'';width:8px;height:8px;border:solid currentColor;border-width:2px 2px 0 0;transform:rotate(45deg);box-sizing:border-box}
#order-single .obm-panel .account-preview article+article{margin-top:8px}
#order-single .obm-panel .account-preview .account-record-link{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:4px 12px;width:100%;min-height:72px;text-align:left;overflow-wrap:anywhere;border-radius:12px;border:1px solid #e1e5eb;padding:12px 16px}
#order-single .obm-panel .account-preview .account-record-link::after{grid-column:2;grid-row:1/3;color:var(--panel-muted)}
#order-single .obm-panel .account-preview button:is(:hover,:focus-visible){color:#263854;border-color:#8995a5}
#order-single .obm-panel .account-preview button:focus-visible{outline:2px solid var(--blue,#315de6);outline-offset:2px}
#order-single .obm-panel .account-preview strong{font-size:16px;line-height:20px;font-weight:650}
#order-single .obm-panel .account-preview :is(span,p){font-size:12px;color:var(--panel-muted);line-height:20px}
#order-single .obm-panel .account-preview p{display:flex;align-items:center;gap:8px;margin:8px 0}
#order-single .obm-panel .obm-panel-content:has(.mgmt-summary)>.btn{width:100%;min-height:48px;font-size:16px;background:#222832;color:white}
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
