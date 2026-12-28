import {notificationCss} from '../order-engine/browser/notifications.mjs';
export const researchNotificationsCss = notificationCss + `
#order-single .research-account-panel .account-login-summary{display:grid;grid-template-columns:minmax(0,1fr);gap:4px;margin:0 0 16px}.account-login-summary dt{color:#526176;font-size:12px}#order-single .research-account-panel .account-login-summary dd{margin:0;min-width:0;text-align:left;font-weight:650;overflow-wrap:anywhere}
.research-notification-push [role=switch]{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:44px;color:inherit;border:0;background:transparent}

.research-notification-push{margin-top:18px;padding-top:16px;border-top:1px solid var(--obm-separator,#e9e9e5)}
.research-notification-preferences .research-notification-push:has([data-notification-device]){margin-top:0;padding-top:0;border-top:0}
.research-notification-preferences:has([data-notification-device]) fieldset{margin-bottom:0}
.research-notification-push [data-notification-device]{width:100%;padding:0;margin:0;border:0;background:none;font:inherit;color:inherit;font-size:14px;line-height:1.5;cursor:pointer}
.research-notification-push [data-notification-device]:disabled{cursor:default}
.research-notification-push h3{margin:0;font-size:14px;font-weight:600;line-height:24px}
.research-notification-push .research-notifications-more:disabled{opacity:.55;cursor:default}
`;
