export const researchNotificationsCss = `
#order-single .research-account-panel .account-login-summary{display:grid;grid-template-columns:minmax(0,1fr);gap:4px;margin:0 0 16px}.account-login-summary dt{color:#526176;font-size:12px}#order-single .research-account-panel .account-login-summary dd{margin:0;min-width:0;text-align:left;font-weight:650;overflow-wrap:anywhere}
.research-notification-push [role=switch]{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:44px;color:inherit;border:0;background:transparent}

.research-notifications{color:var(--obm-text,#191c20);min-width:0}
.research-notifications[data-notifications-mode="full"]{max-width:720px;margin:0 auto;padding:20px 20px 40px}
.research-notifications-heading{display:flex;align-items:center;justify-content:space-between;gap:16px;margin:0 0 20px}
.research-notifications[data-notifications-mode="preview"] .research-notifications-heading{justify-content:flex-end;margin-bottom:4px}
.research-notifications-heading[hidden]{display:none}
.research-notifications-title{margin:0;font-size:24px;font-weight:700;line-height:1.35}
.research-notification-filter{position:relative;display:block;flex:0 0 100px;min-width:0;margin:0;font-size:13px;color:var(--obm-text,#191c20)}
.research-notification-chips{display:flex;align-items:center;gap:6px;width:100%;min-width:0;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;user-select:none;-webkit-user-select:none}
.research-notification-chips::-webkit-scrollbar{display:none}
.research-notification-chips .research-notification-chip{display:block;flex:none;box-sizing:border-box;margin:0;min-width:56px;min-height:34px;padding:7px 12px;white-space:nowrap;border:0;border-radius:17px;box-shadow:none;background:#f2f4f7;color:#344054;font:inherit;font-size:13px;line-height:20px;font-weight:600;cursor:pointer}
@media(hover:hover){.research-notification-chips .research-notification-chip:hover{background:#e4e7ec}}
@media(max-width:529px){.research-notification-chips,.research-notification-chips .research-notification-chip{cursor:grab}}
.research-notification-chips[data-dragging],.research-notification-chips[data-dragging] .research-notification-chip{cursor:grabbing}
.research-notification-chips .research-notification-chip[aria-pressed=true]{background:var(--blue,#315de6);color:#fff}
@media(forced-colors:active){.research-notification-chips .research-notification-chip[aria-pressed=true]{border:2px solid Highlight}}
.research-notification-list{list-style:none;margin:0;padding:0;display:grid;gap:0}
.research-notification-list>li{margin:0;padding:0;min-width:0}
.research-notifications .research-notification-item{display:grid;grid-template-rows:auto auto;gap:6px;width:100%;min-height:0;padding:15px 0;margin:0;border:0;border-radius:0;box-shadow:none;background:transparent;color:inherit;text-align:left;font:inherit;cursor:pointer}
.research-notification-list>li+li{border-top:1px solid var(--obm-separator,#e9e9e5)}
.research-notification-heading{display:flex;align-items:center;gap:12px;min-width:0}
.research-notification-title{display:block;min-width:0;flex:1;margin:0;font-size:14px;line-height:1.5;font-weight:650;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.research-notification-item[data-read="true"] .research-notification-title{font-weight:500}
.research-notification-item[data-read="true"] :is(.research-notification-title,.research-notification-summary){color:var(--obm-muted,#697078)}
.research-notification-time{display:block;flex:0 0 auto;font-size:11px;line-height:1.5;color:var(--obm-muted,#697078);font-variant-numeric:tabular-nums;white-space:nowrap}
.research-notification-summary{display:block;min-width:0;margin:0;font-size:13px;line-height:1.5;color:var(--obm-muted,#697078);overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.research-notifications .research-notifications-more,.research-notifications .research-notifications-retry,.research-notification-preferences .research-notifications-more,.research-notification-preferences .research-notifications-retry{display:block;width:100%;margin:10px 0 0;padding:12px 8px;min-height:44px;border:0;border-radius:10px;box-shadow:none;background:var(--obm-hover,#f3f4f2);color:inherit;font:inherit;font-size:13px;line-height:20px;text-align:center;cursor:pointer}
.research-notifications-empty,.research-notifications-status{margin:12px 0;font-size:13px;line-height:1.6;color:var(--obm-muted,#697078)}
.research-notifications-status:empty{display:none}
.research-notification-toolbar{display:flex;align-items:center;gap:6px;min-height:36px;margin:0 0 16px}
.research-notifications .research-notification-back{display:flex;align-items:center;justify-content:center;flex:0 0 36px;width:36px;height:36px;min-height:0;margin:0 0 0 -8px;padding:8px;border:0;border-radius:0;box-shadow:none;background:transparent;color:inherit;cursor:pointer}
.research-notification-back-direction{display:inline-flex;transform:rotate(180deg)}
.research-notification-detail-label{font-size:14px;line-height:20px;font-weight:600}
.research-notifications[data-notifications-mode="full"] .research-notifications-navigation{margin:0 0 20px}
.research-notifications[data-notifications-mode="full"] .research-notifications-navigation .research-notification-toolbar{min-height:44px;margin:0}
.research-notifications[data-notifications-mode="full"]:not([data-notification-view="list"]){padding-top:0}
.research-notification-detail:focus{outline:none}
.research-notification-detail .research-notification-heading{align-items:flex-start}
.research-notification-detail .research-notification-title{white-space:normal;overflow:visible;font-size:17px;line-height:1.5;font-weight:650}
.research-notification-detail .research-notification-time{margin-top:4px}
.research-notification-body{margin:12px 0 0;font-size:14px;line-height:1.75;white-space:pre-wrap;overflow-wrap:anywhere}
.research-notifications button:focus-visible{outline:0}@media(forced-colors:active){.research-notifications button:focus-visible{outline:2px solid Highlight;outline-offset:2px}}
.research-notifications [hidden]{display:none!important}
.research-notification-preferences{margin-top:26px;border-top:1px solid var(--obm-separator,#e9e9e5);padding-top:16px}
.research-notification-preferences h2{margin:0;font-size:14px;font-weight:600;line-height:24px}
.research-notification-preferences fieldset{border:0;padding:0;margin:14px 0}
.research-notification-preferences legend{position:absolute;width:1px;height:1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.research-notification-preference{display:flex;align-items:center;justify-content:space-between;gap:20px;min-height:44px;font-size:14px;line-height:1.5}
.research-notification-switch{position:relative;display:inline-flex;align-items:center;flex:none;width:36px;height:22px}
.research-notification-switch input{position:absolute;inset:0;z-index:1;width:36px;height:22px;margin:0;opacity:0;cursor:pointer}
.research-notification-switch input:checked+.r3-switch-track{background:var(--blue,#315dde)}
.research-notification-switch input:checked+.r3-switch-track .r3-switch-thumb{translate:14px 0}
.research-notification-switch input:focus-visible+.r3-switch-track{outline:0}@media(forced-colors:active){.research-notification-switch input:focus-visible+.r3-switch-track{outline:2px solid Highlight;outline-offset:2px}}
.research-notification-switch input:disabled{cursor:progress}
.research-notification-switch input:disabled+.r3-switch-track{opacity:.65}
.research-notification-switch .r3-switch-thumb,.research-notification-push .r3-switch-thumb{transition:translate var(--toggle-track,140ms) ease-out}
.research-notification-preferences-note{margin:12px 0 0;font-size:12px;line-height:1.6;color:var(--obm-muted,#697078)}
.research-notification-preference-actions{display:flex;gap:8px}
.research-notification-push{margin-top:18px;padding-top:16px;border-top:1px solid var(--obm-separator,#e9e9e5)}
.research-notification-preferences .research-notification-push:has([data-notification-device]){margin-top:0;padding-top:0;border-top:0}
.research-notification-preferences:has([data-notification-device]) fieldset{margin-bottom:0}
.research-notification-push [data-notification-device]{width:100%;padding:0;margin:0;border:0;background:none;font:inherit;color:inherit;font-size:14px;line-height:1.5;cursor:pointer}
.research-notification-push [data-notification-device]:disabled{cursor:default}
.research-notification-push h3{margin:0;font-size:14px;font-weight:600;line-height:24px}
.research-notification-push .research-notifications-more:disabled{opacity:.55;cursor:default}
/* The list uses the shared 78px brand row and 44px global back row.
   A board with its own navigation only needs the brand row. */
#order-single:has(.research-notifications[data-notifications-mode="full"]:is([data-notification-view="detail"],[data-notification-view="notice"],[data-notification-view="board"])) #order-app-header[data-app-route="notifications"]{height:78px;padding-bottom:0}
#order-single:has(.research-notifications[data-notifications-mode="full"]:is([data-notification-view="detail"],[data-notification-view="notice"],[data-notification-view="board"])) #order-app-header[data-app-route="notifications"] [data-app-back]{display:none}
@media(hover:hover){.research-notification-item:hover .research-notification-title{text-decoration:underline;text-underline-offset:3px}.research-notifications-more:hover,.research-notifications-retry:hover{filter:brightness(.97)}}
@media(prefers-reduced-motion:reduce){.research-notification-switch .r3-switch-thumb,.research-notification-push .r3-switch-thumb{transition:none}}
`;
