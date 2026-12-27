import {strengthCss} from './strength-motion.mjs';
import {signupCss} from './auth-signup.mjs';
import {researchAuthMotionCss} from './auth-motion.mjs';

/** Research-owned presentation and response fixtures for the preserved auth
 * renderer. No fixture value is an authentication result or a sent email. */
export const researchAuthPolishCss=researchAuthMotionCss+strengthCss+String.raw`
/* Keep the actual white scroll surface behind Safari's translucent input
   toolbar. Only the reachable part shrinks, not the sheet or its backdrop. */
#order-single .product-auth-sheet .auth-sheet[data-keyboard-fit]{
  --auth-covered:calc(var(--auth-bottom) + var(--sheet-extension,0px));
  box-sizing:border-box;overflow-anchor:none;
  height:calc(max(176px,var(--auth-rest) - var(--auth-bottom)) + var(--auth-covered));
  max-height:calc(var(--auth-height) + var(--auth-covered));
  padding-bottom:calc(max(24px,env(safe-area-inset-bottom,0px)) + var(--auth-covered));
  scroll-padding-bottom:calc(8px + var(--auth-covered))
}
#order-single .product-auth-sheet .auth-sheet .ui-email-suggestions{max-height:var(--email-room,192px)}
/* The handle owns the original headroom. Its opaque strip stays above
   floating labels and clips the scrolling content at the rounded corners. */
#order-single .product-auth-sheet .auth-sheet{--grip-height:34px;padding-top:0;scroll-padding-top:calc(var(--grip-height) + 8px)}
#order-single .product-auth-sheet .auth-sheet>.sheet-handle{
  position:sticky;top:0;left:auto;transform:none;z-index:4;width:100%;height:var(--grip-height);
  border-radius:0;background:white;box-shadow:-24px 0 white,24px 0 white
}
#order-single .product-auth-sheet .auth-sheet>.sheet-handle::before{top:16px;left:50%;margin:0;transform:translateX(-50%)}
/* Login and signup have the same top edge. A new notice, an invalid input or
   the privacy acknowledgement changes the scrollable body, never the handle. */
#order-single .product-auth-sheet .auth-sheet:has(form:is([data-submit-action=submit-login],[data-submit-action=submit-signup])):not([data-keyboard-fit]){
  box-sizing:border-box;overflow-anchor:none;
  height:calc(616px + var(--sheet-extension,0px))
}
#order-single .product-auth-sheet .auth-sheet:has(form[data-submit-action]) .sheet-title{margin-block:10px 24px;padding-right:0;text-align:center}
#order-single .product-auth-sheet .auth-sheet .integrated-providers{gap:12px}
#order-single .product-auth-sheet .auth-sheet .auth-separator{margin-block:16px;font-size:12px;line-height:18px}
#order-single .product-auth-sheet .auth-layout .auth-options{margin-block:2px 24px}
#order-single .product-auth-sheet .auth-layout .auth-separator{margin-block:24px}
#order-single .product-auth-sheet .auth-layout .auth-footer{margin-top:22px}
#order-single .product-auth-sheet [data-submit-action=submit-signup] .field.is-floating{margin-bottom:10px}
#order-single .product-auth-sheet [data-submit-action=submit-signup] .password-meter{margin-bottom:10px}
#order-single .product-auth-sheet [data-submit-action=submit-signup] .consent-block{margin-block:8px 10px}
@media(max-height:635px){
  #order-single .product-auth-sheet .auth-sheet:has(form[data-submit-action]) .sheet-title{margin-top:6px}
  #order-single .product-auth-sheet .auth-sheet .auth-separator{margin-block:12px}
  #order-single .product-auth-sheet .auth-layout .auth-footer{margin-top:12px}
  #order-single .product-auth-sheet form[data-submit-action] .field.is-floating:not(.shows-message) .input-shell{height:56px;min-height:56px}
}
#order-single .obm-panel .obm-page[data-obm-page="profile.account"]:has(.recovery-enrolment){width:min(290px,var(--obm-page-limit))}
.ds .recovery-enrolment>p{min-height:3em}
.ds .mf-actions:has(>.recovery-enrolment){display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.ds .mf-actions>.recovery-enrolment{grid-column:1/-1;box-sizing:border-box;min-width:0;width:100%;padding:16px 0;margin-top:6px;border-top:1px solid #e5eaf0;display:grid;grid-template-columns:32px minmax(0,1fr);align-items:center;gap:6px 10px;text-align:left}
.ds .recovery-enrolment>span{grid-column:1;grid-row:1;width:32px;height:32px;display:grid;place-items:center;background:#edf2ff;color:#315de6;border-radius:10px}
.ds .recovery-enrolment>span svg{width:22px;height:22px}
.ds .recovery-enrolment>strong{font-size:16px;font-weight:700;color:#191f28}
.ds .recovery-enrolment>p,.ds .recovery-enrolment>button,.ds .recovery-enrolment>small{grid-column:1/-1;margin:0}
.ds .recovery-enrolment>p,.ds .recovery-enrolment>small{font-size:14px;line-height:1.5;color:#526475;white-space:normal;word-break:keep-all;overflow-wrap:anywhere}
.ds .recovery-enrolment>small{font-size:12px;text-align:center}
.ds .quick-pin{margin:16px 0;padding:18px 16px;background:#f6f8fc;border-radius:18px;text-align:left;color:#1c263b;min-width:0;width:100%;box-sizing:border-box}
.ds .quick-pin :is(.pin-row,.pin-actions,.pin-cells){display:flex;align-items:center;gap:10px}
.ds .quick-pin .pin-art{display:grid;place-items:center;flex:none;width:40px;height:40px;color:#365ce6;background:white;border-radius:14px}.ds .pin-art svg{width:24px;height:24px}
.ds .quick-pin strong{display:block;font-size:16px;line-height:1.45;letter-spacing:-.4px}
.ds .quick-pin p{font-size:13px;color:#596983;line-height:1.55;margin:4px 0 0;word-break:keep-all}
.ds .quick-pin .pin-actions{margin-top:16px}.ds .quick-pin .btn{min-width:0;flex:1;min-height:44px;font-size:15px;border-radius:12px}
.ds .quick-pin .pin-group{display:block;position:relative}.ds .quick-pin .pin-cells{margin-top:14px;gap:5px}
.ds .quick-pin .pin-cells span{display:grid;place-items:center;flex:1;min-width:0;height:46px;background:white;border:1px solid #dce1ec;border-radius:10px;font-size:13px}
.ds .quick-pin .pin-input{position:absolute;inset:auto 0 0;width:100%;height:46px;opacity:0;font-size:16px}
.ds .quick-pin .pin-group:focus-within .current{border-color:#395dea;box-shadow:0 0 0 1px #395dea}
.ds .pin-feedback[role=alert]{color:#c33645}.ds .pin-spin{display:inline-block;height:19px;width:19px;border-radius:50%;border:2px solid currentColor;border-right-color:transparent;animation:pin-spin .8s linear infinite}@keyframes pin-spin{to{transform:rotate(360deg)}}
.ds .recovery-enrolment[data-recovery-registration=failed]>p{color:#bf323f}
.ds .recovery-enrolment[data-recovery-registration=registered]>p{color:#224aca}
.ds .recovery-enrolment>button{font:inherit;font-size:15px;font-weight:650;min-height:46px;margin-top:6px;border:0;border-radius:14px;color:white;background:#315de6;cursor:pointer}
.ds .recovery-enrolment>button:disabled{color:#526475;background:#edf1f6;cursor:default}
.ds .product-auth-sheet .order-recovery{padding-block:16px;border-radius:20px;overscroll-behavior:contain}
.ds .product-auth-sheet .order-recovery>header{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0;margin:0 0 16px;border:0;background:transparent}
.ds .product-auth-sheet .order-recovery>header h2{padding:0;margin:0;line-height:30px;text-align:left}
.ds .product-auth-sheet .order-recovery [data-close]{display:grid;place-items:center;flex:0 0 44px;height:44px;margin-inline-end:-10px;padding:0;border-radius:50%;color:#657181}
@media(hover:hover){.ds .product-auth-sheet .order-recovery [data-close]:hover{background:#f2f4f6;color:#191f28}}
.ds .product-auth-sheet .auth-sheet .order-recovery [data-step=methods] button{padding-inline:6px;min-width:0;font-size:clamp(11.5px,3.95cqi,13px)}
.ds .product-auth-sheet .auth-sheet .order-recovery [data-choose]>span:last-child{min-height:auto;max-width:none;white-space:nowrap}
.ds .product-auth-sheet .order-recovery [data-back]{display:block;width:100%;text-align:center;margin:8px auto 0}
@media(forced-colors:none){.ds .product-auth-sheet .order-recovery :is(button,.lookup-title):focus-visible{outline:none;box-shadow:none}}
.ds .product-auth-sheet .order-recovery [data-step]:is([data-step=passkey],[data-step=social],[data-step=found],[data-step=failed],[data-step=received]){text-align:center;word-break:keep-all}
.ds .product-auth-sheet .order-recovery .lookup-title{font-size:17px;line-height:1.5;letter-spacing:-.035em}
.ds .product-auth-sheet .order-recovery .lookup-note{margin:0 0 8px;overflow-wrap:anywhere}
.ds .product-auth-sheet .order-recovery .lookup-symbol{width:44px;height:44px;border-radius:50%;background:#edf2ff;color:#315de6;display:grid;place-items:center;margin:2px auto}
.ds .product-auth-sheet .order-recovery .lookup-symbol svg{width:25px;height:25px}
.ds .product-auth-sheet .order-recovery [data-step=failed] .lookup-symbol{background:#fff0f2;color:#d33443}
.ds .product-auth-sheet .order-recovery [data-step] .lookup-action{font-size:15px;border-radius:14px;text-align:center;min-height:48px;line-height:1.45}
.ds .product-auth-sheet .order-recovery [data-step] .lookup-action.primary{background:#315de6;color:white}
.ds .product-auth-sheet .order-recovery :is([data-step=passkey],[data-step=failed]) .lookup-action{margin-top:8px}
.ds .product-auth-sheet .order-recovery [data-step=passkey] .lookup-action[hidden]{display:none!important}
.ds .product-auth-sheet .order-recovery [data-step=found] .lookup-address[role=status]{font-size:22px;line-height:1.4;letter-spacing:-.02em;overflow-wrap:anywhere;color:#315de6;margin:0 0 14px}
.ds .product-auth-sheet .order-recovery [data-step=social]{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;container-type:inline-size}
.ds .product-auth-sheet .order-recovery [data-step=social] [data-provider]{display:grid;justify-items:center;align-content:center;gap:8px;box-sizing:border-box;aspect-ratio:1;min-width:0;padding:0;font-size:clamp(12px,4.2cqi,14px);line-height:1.3;border-radius:16px;background:#f2f4f6!important;color:#191f28!important}
.ds .product-auth-sheet .order-recovery [data-step=social] [data-provider] img{width:clamp(24px,10cqi,32px);height:auto;border-radius:50%}
.ds .product-auth-sheet .order-recovery [data-step=social] .lookup-note{grid-column:1/-1;margin:8px 0 0;color:#526475}
.ds .product-auth-sheet .order-recovery .research-file-drop{min-width:0;padding:18px 10px;justify-items:center}
.ds .product-auth-sheet .order-recovery .research-file-drop .research-file-input{width:1px;height:1px;margin:-1px}
.ds .product-auth-sheet .order-recovery .research-evidence-settings{gap:12px}
@media(hover:hover){.ds .product-auth-sheet .order-recovery [data-step=social] [data-provider]:hover{background:#e5e8eb!important}}
.ds .product-auth-sheet .auth-sheet .float-hint,.ds .product-auth-sheet .auth-sheet input::placeholder{font-size:16px;line-height:1.5}
.ds .product-auth-sheet .auth-sheet .field.is-floating .float-caption,.ds .product-auth-sheet .auth-sheet .otp-help .muted{color:#637081}
.ds .product-auth-sheet .auth-sheet .auth-separator{color:#6b7684}
.ds .product-auth-sheet .auth-sheet .field.shows-message .inline-field-state{font-size:16px;line-height:24px;font-weight:500}
.ds .product-auth-sheet .auth-sheet .field.shows-message :is(input,textarea){caret-color:transparent!important}
/* The regular email editor retains the input inside its own suggestion owner.
   Keep the auth field's existing value/label geometry after that late mount. */
.ds .product-auth-sheet .auth-sheet .field.is-floating .input-shell:has(>.ui-email-field){overflow:visible}
.ds .product-auth-sheet .auth-sheet .field.is-floating:has(.ui-email-suggestions:not([hidden])){z-index:2}
.ds .product-auth-sheet .auth-sheet .field.is-floating [data-action=password-visibility]{min-width:44px}
.ds .product-auth-sheet .auth-sheet .field.is-floating .input-shell>.ui-email-field{position:relative;flex:1 1 0%;width:100%;min-width:0;height:100%;border-radius:inherit}
.ds .product-auth-sheet .auth-sheet .field.is-floating .input-shell>.ui-email-field>input{display:block;box-sizing:border-box;width:100%;min-width:0;min-height:0;height:100%;padding:25px 38px 8px 14px;border:0;border-radius:inherit;outline:0;background:transparent;font-size:15px;font-weight:500;line-height:24px;color:var(--ink);box-shadow:none}
@container(max-width:350px){.ds .product-auth-sheet .auth-sheet .field.is-floating .input-shell>.ui-email-field>input{font-size:14px}}
@media(pointer:coarse),(max-width:600px){.ds .product-auth-sheet .auth-sheet .field.is-floating .input-shell input:is([name=email],[name=password],[name=new-password],[name=password-confirm]){font-size:16px}}
.ds .product-auth-sheet .auth-sheet .ui-feedback-sr:not([hidden]){position:absolute!important;width:1px!important;height:1px!important;min-height:0!important;margin:-1px!important;padding:0!important;overflow:hidden!important;clip-path:inset(50%)!important;white-space:nowrap!important;border:0!important;pointer-events:none!important}
.ds .product-auth-sheet .auth-sheet .ui-email-suggestions{position:absolute;z-index:20;inset-inline:0;top:calc(100% + 4px);max-height:192px;overflow-y:auto;overscroll-behavior:contain;padding:4px;border:1px solid #d1d6db;border-radius:10px;background:#fff;box-shadow:0 8px 20px #152b4620}
.ds .product-auth-sheet .auth-sheet .ui-email-suggestions[hidden]{display:none!important}
.ds .product-auth-sheet .auth-sheet .ui-email-suggestions>button{display:block;width:100%;min-height:44px;padding:10px 8px;text-align:left;border:0;border-radius:6px;background:#fff;color:var(--ink);font:inherit;font-size:14px;font-weight:400;overflow-wrap:anywhere}
.ds .product-auth-sheet .auth-sheet .ui-email-suggestions>button:is(:hover,[aria-selected=true]){background:#e7efff;color:var(--blue)}
.ds .product-auth-sheet .auth-sheet .consent-block .check-row{display:flex;align-items:center;gap:8px;line-height:1.5}
.ds .product-auth-sheet .auth-sheet .consent-block .check-row input{flex:0 0 auto;accent-color:var(--blue)}
.ds .product-auth-sheet .auth-sheet .consent-error .check-row:first-child{outline:none;border:0;box-shadow:none;padding-right:0;color:var(--danger,#d33443)}
.ds .product-auth-sheet .auth-sheet .consent-error .check-row:has([name=marketing-consent]){color:var(--ink,#191f28)}
.ds .product-auth-sheet .auth-sheet .consent-error .check-row:first-child::after{content:none}
.ds .product-auth-sheet .auth-sheet .consent-error .check-row:first-child input{accent-color:var(--danger,#d33443)}
.ds .product-auth-sheet .auth-sheet .consent-error .check-row:first-child+.consent-details{color:var(--danger,#d33443)}
.ds .product-auth-sheet .auth-sheet .consent-choice{box-sizing:border-box;padding:22px;border:1px solid #e5e8eb;border-radius:20px;background:#fff;color:var(--ink,#1f2937);box-shadow:0 16px 48px #191f2829}
.ds .product-auth-sheet .auth-sheet .consent-choice[hidden]{display:none}
.ds .product-auth-sheet .auth-sheet .consent-choice[data-choice-open=true]{position:fixed;inset:50% auto auto 50%;translate:-50% -50%;width:min(342px,calc(100vw - 48px));max-height:calc(100dvh - 48px);overflow:auto;margin:0;z-index:1000;display:grid;grid-template-columns:1fr 1fr;gap:12px}
.ds .product-auth-sheet .auth-sheet .consent-choice::backdrop{background:#191f2866;backdrop-filter:blur(4px)}
/* WebKit can paint the native backdrop tint without its blur. The open
   popover is in the top layer and stays sharp above the filtered sheet. */
.ds .product-auth-sheet .auth-sheet:has([data-opt-choice]:popover-open){filter:blur(4px)}
.ds .product-auth-sheet .auth-sheet .consent-choice p{grid-column:1/-1;margin:0 0 8px;font-size:15px;line-height:1.6;word-break:keep-all}
.ds .product-auth-sheet .auth-sheet .consent-choice .btn{width:100%;min-height:44px;padding:10px 8px;font-size:13px}
.ds .product-auth-sheet .auth-sheet .consent-choice [data-action=allow-notices]{background:var(--blue);color:white}
.ds .product-auth-sheet .auth-sheet .otp-wrap.is-error{outline:none;border:0;box-shadow:none}
.ds .product-auth-sheet .auth-sheet .otp-wrap.is-error .otp-digit{border:0;box-shadow:none;background:#fff0f2;color:var(--danger,#d33443)}
.ds .product-auth-sheet .auth-sheet .otp-wrap .otp-digit:disabled{background:#f2f4f6;color:#8b95a1;opacity:.7}
.ds .product-auth-sheet .auth-sheet .otp-meta{font-size:15px;line-height:1.6;text-align:center;gap:10px}
.ds .product-auth-sheet .auth-sheet .otp-meta>span{white-space:normal}
.ds .product-auth-sheet .auth-sheet .otp-wrap.is-error~.otp-meta .otp-action-status{color:var(--danger,#d33443)}
.ds .product-auth-sheet .auth-sheet .otp-meta .btn{font-size:14px}
.ds .product-auth-sheet .auth-sheet .otp-meta[data-resend-controls] button.signup-mail-resend:not(:disabled){background:var(--order-control-active,#315de6);color:#fff}
.ds .product-auth-sheet .auth-sheet [data-auth-expiry]{display:grid;justify-items:center;gap:10px;font-size:14px;line-height:1.6;color:var(--muted,#6b7684);margin-top:12px;white-space:normal}
.ds .product-auth-sheet .auth-sheet .recovery-methods{border:0;margin:0 0 12px;padding:0;min-width:0}
.ds .product-auth-sheet .auth-sheet .recovery-methods legend{margin-bottom:10px;font-size:14px;font-weight:600}
.ds .product-auth-sheet .auth-sheet .recovery-methods label{display:flex;align-items:center;gap:10px;min-height:48px;margin:6px 0;padding:10px 14px;border:1px solid #e5e8eb;border-radius:14px;background:#f9fafb;font-size:14px;cursor:pointer}
.ds .product-auth-sheet .auth-sheet .recovery-methods label:has(input:checked){border-color:var(--order-control-active);background:#fff;color:var(--order-control-active)}
.ds .product-auth-sheet .auth-sheet .recovery-methods label:has(input:focus-visible){outline:0}@media(forced-colors:active){.ds .product-auth-sheet .auth-sheet .recovery-methods label:has(input:focus-visible){outline:2px solid Highlight;outline-offset:2px}}
/* Keep saved credentials on the same input surface. A browser may lock its
   autofill background, so paint the inside only. Retain native forced colors. */
@media(forced-colors:none){
 .ds .product-auth-sheet[data-auth-screen=login] .auth-sheet .input-shell:focus-within{--login-autofill-surface:#fff}
 .ds .product-auth-sheet[data-auth-screen=login] .auth-sheet .field .input-shell input:is(:autofill,:-webkit-autofill){box-shadow:inset 0 0 0 100vmax var(--login-autofill-surface,#f2f4f6)!important;-webkit-text-fill-color:var(--ink,#20272b);caret-color:var(--ink,#20272b)}
}
.ds .product-auth-sheet[data-auth-screen=login] .auth-sheet .field .input-shell:has(input:disabled){background:#f2f4f6}
.ds .product-auth-sheet[data-auth-screen=login] .auth-sheet .field .input-shell input:disabled{opacity:1;color:#586574;-webkit-text-fill-color:#586574}
.ds .product-auth-sheet[data-auth-screen=login] .field:has(.login-attempts){position:relative}
.ds .product-auth-sheet[data-auth-screen=login] .login-attempts{position:absolute;top:7px;right:14px;z-index:1;pointer-events:none;font-size:12px;line-height:16px;font-weight:500;letter-spacing:-.02em;color:#606b78;font-variant-numeric:tabular-nums}
.ds .product-auth-sheet[data-auth-screen=login] .login-attempts:empty{display:none}
/* Repeated submissions can sample the prior transparent morph frame. The
   primary face must retain its contrast throughout a retry. */
.ds .product-auth-sheet .auth-sheet [data-action=submit-login][data-async-phase] .r3-motion-pill{background:var(--order-control-active,#315de6);border-color:transparent;color:white}
.ds .product-auth-sheet[data-auth-screen=password] .auth-sheet .sheet-title[aria-hidden=true]{visibility:hidden}
/* The hidden heading still reserves 63px. Balance the receipt between the handle
   and the bottom safe area, keeping the sheet height and hit targets unchanged. */
.ds .product-auth-sheet[data-auth-screen=password] .auth-sheet .sheet-title[aria-hidden=true]{margin-block-end:-10px}
.ds .product-auth-sheet[data-auth-screen=password] .auth-sheet :has(>.sheet-title[aria-hidden=true])>.empty{margin-bottom:38px}
.ds .product-auth-sheet[data-auth-screen=password] .auth-sheet .empty p{word-break:keep-all;text-wrap:balance}
.ds .product-auth-sheet[data-auth-screen=login][data-auth-state=limited] .auth-sheet [data-action=submit-login]:disabled:not([aria-busy=true]),.ds .product-auth-sheet .auth-sheet [data-action=submit-login][data-auth-rate-limited]{background:#20272b;color:#fff;opacity:1}
.ds .product-auth-sheet .auth-sheet .recovery-methods input{width:20px;height:20px;margin:0;flex:none;accent-color:var(--blue)}
.ds .product-auth-sheet .auth-account-lookup{margin-top:14px;text-align:center}.ds .product-auth-sheet .auth-account-lookup [hidden]{display:none!important}.ds .product-auth-sheet .lookup-link,.ds .product-auth-sheet .lookup-providers button{border:0;background:transparent;color:#526176;min-height:40px;padding:6px 12px;font:inherit;font-size:13px}.ds .product-auth-sheet .lookup-providers{display:flex;justify-content:center;gap:6px}.ds .product-auth-sheet .lookup-providers button{border-radius:18px;background:#edf1f5}.ds .product-auth-sheet .auth-account-lookup p{font-size:13px;color:#526176;line-height:1.5}.ds .product-auth-sheet .auth-account-lookup [role=status]:empty{display:none}
.ds .product-auth-sheet .signup-mail-info{display:grid;justify-items:center;gap:10px;line-height:1.4!important}.ds .product-auth-sheet .signup-mail-help{font-size:13px;color:#586574}.ds .product-auth-sheet .signup-mail-resend{padding:4px 10px;min-height:36px;border:0;background:transparent;color:#3154ba;font:inherit;font-size:13px;text-decoration:none}
.ds .product-auth-sheet .auth-sheet .terms-page>.page-head{min-height:0;margin:0 0 12px}
.ds .product-auth-sheet .auth-sheet .terms-page>.page-title,.ds .product-auth-sheet .auth-sheet .terms-page>[data-policy-meta]{display:none}
.ds .product-auth-sheet .auth-sheet .terms-page>.segmented{display:flex;align-items:stretch;gap:3px;margin:16px 0 18px;padding:0 4px;background:#f1f3f6;border-radius:24px}
.ds .product-auth-sheet .auth-sheet .terms-page>.segmented>button{flex:1;min-width:0;min-height:44px;padding:6px 8px;border:0;border-radius:20px;background:transparent;color:#586574;font-size:13px;font-weight:600}
.ds .product-auth-sheet .auth-sheet .terms-page>.segmented>button.active{background:#20272b;color:#fff;box-shadow:none}
.ds .product-auth-sheet .auth-sheet .terms-page>.segmented>button:focus-visible{outline:0}
@media(forced-colors:active){.ds .product-auth-sheet .auth-sheet .terms-page>.segmented>button:focus-visible{outline:2px solid Highlight;outline-offset:1px}}
.ds .product-auth-sheet .auth-sheet .terms-page>.segmented>button.terms-invalid{background:#20272b;color:#fff}
/* Reserve the reading viewport before the async policy body is mounted.
   The sheet measures this height at the start of its horizontal transition. */
.ds .product-auth-sheet .terms-page .terms-body{height:min(330px,42dvh);overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#c5ccd5 transparent}
.ds .product-auth-sheet .terms-page .terms-reading{position:relative;margin:0 0 12px}
.ds .product-auth-sheet .terms-page .terms-body [data-policy-content]{padding-inline-end:52px;min-width:0;box-sizing:border-box}
.ds .product-auth-sheet .terms-reading .pm-scroll-tick{background:transparent!important;border:0;box-shadow:none;min-height:0;padding:0}
.ds .product-auth-sheet .terms-reading .pm-scroll-index{cursor:ns-resize;touch-action:none}
.ds .product-auth-sheet .terms-page .bottom-actions{display:flex;gap:8px;padding-top:4px}
.ds .product-auth-sheet .terms-page .bottom-actions>button{flex:1;min-height:46px}
.ds .product-auth-sheet .terms-page .bottom-actions>[data-action=back]{flex:0 0 32%;background:#eff2f5;border:0;color:#485463}
.ds .product-auth-sheet[data-terms-context=read] .terms-page>:is(.page-head,.check-row,.bottom-actions){display:none!important}
.ds .product-auth-sheet .auth-sheet .password-meter .liquid-segments{overflow:visible}
.ds .product-auth-sheet .auth-sheet .password-meter .liquid-segments i{overflow:visible}
.ds .product-auth-sheet .auth-sheet .password-meter .liquid-segments i em{z-index:1;min-height:7px;will-change:transform,opacity}
.ds .product-auth-sheet .auth-sheet .terms-page>.check-row{display:flex;align-items:center;gap:8px;line-height:1.5}
.ds .product-auth-sheet .auth-sheet .terms-page>.check-row input{flex:0 0 auto;accent-color:var(--blue)}
.ds .product-auth-sheet .auth-sheet .terms-page>.check-row.terms-invalid{outline:none;border:0;box-shadow:none;color:var(--danger,#d33443)}
.ds .product-auth-sheet .auth-sheet .terms-page>.check-row.terms-invalid input{accent-color:var(--danger,#d33443)}
.ds .product-auth-sheet .auth-sheet .btn[aria-busy=true]:not([data-async-source],:has(>.spinner)){position:relative;color:transparent}
.ds .product-auth-sheet .auth-sheet .btn[aria-busy=true]:not([data-async-source],:has(>.spinner))::after{content:'';position:absolute;left:50%;top:50%;width:18px;height:18px;border:2px solid var(--blue,#315de6);border-right-color:transparent;border-radius:50%;animation:research-auth-pending 700ms linear infinite}
.ds .product-auth-sheet .auth-sheet .btn.primary[aria-busy=true]::after{border-color:white;border-right-color:transparent}
.ds .product-auth-sheet .auth-sheet [data-auth-pending-field]>:not(.auth-pending-placeholder){opacity:0!important}
.ds .product-auth-sheet .auth-sheet [data-auth-pending-field]{position:relative}
.ds .product-auth-sheet .auth-sheet .auth-pending-placeholder{position:absolute;inset:0;display:flex;align-items:center;padding-inline:16px;font-size:16px;line-height:1.5;white-space:pre;overflow:hidden;color:var(--muted,#6b7684);pointer-events:none}
@keyframes research-auth-pending{from{transform:translate(-50%,-50%) rotate(0)}to{transform:translate(-50%,-50%) rotate(360deg)}}
/* Transitions.dev Success check, source blob f91370d. The wrapper and path
   have different easings; translate must not replace the rotation transform. */
.ds .product-auth-sheet .auth-sheet .auth-complete .success-mark{
  --check-ease:cubic-bezier(.22,1,.36,1);transform-origin:center;
  animation:research-check-fade 550ms var(--check-ease) both,research-check-turn 550ms var(--check-ease) both,research-check-blur 500ms var(--check-ease) both,research-check-rise 450ms cubic-bezier(.34,1.35,.64,1) both
}
/* The 34px success glyph has a 24-unit viewBox and a 4px rendered stroke. */
.ds .product-auth-sheet .auth-sheet .success-mark svg{stroke-width:calc(4px * 24 / 34)}
.ds .product-auth-sheet .auth-sheet .auth-complete .success-mark svg{display:block;overflow:visible;animation:none;stroke-dasharray:none;stroke-linecap:round;stroke-linejoin:round}
.ds .product-auth-sheet .auth-sheet .auth-complete .success-mark path{stroke-dasharray:var(--auth-check-length,20);stroke-dashoffset:0;animation:research-check-draw 550ms var(--check-ease) 80ms both}
@keyframes research-check-fade{from{opacity:0}to{opacity:1}}
@keyframes research-check-turn{from{transform:rotate(80deg)}to{transform:rotate(0deg)}}
@keyframes research-check-blur{from{filter:blur(10px)}to{filter:blur(0)}}
@keyframes research-check-rise{from{translate:0 40px}to{translate:0 0}}
@keyframes research-check-draw{from{stroke-dashoffset:var(--auth-check-length,20)}to{stroke-dashoffset:0}}
@media(prefers-reduced-motion:reduce){.ds .product-auth-sheet .auth-sheet .auth-complete .success-mark,.ds .product-auth-sheet .auth-sheet .auth-complete .success-mark path{animation:none}.ds .product-auth-sheet .auth-sheet .auth-complete .success-mark{opacity:1}.ds .product-auth-sheet .auth-sheet .auth-complete .success-mark path{stroke-dashoffset:0}.ds .product-auth-sheet .auth-sheet .btn[aria-busy=true]:not([data-async-source])::after{animation:none;transform:translate(-50%,-50%)}}
`+signupCss;

export function installResearchAuthPolish(win=window){
  if(win.ORDER_RESEARCH_AUTH_POLISH)return win.ORDER_RESEARCH_AUTH_POLISH;
  const motions=new WeakMap(),pendingViews=new WeakMap();
  const recoveryForms=new WeakMap(),challenges=new WeakMap(),successSteps=new WeakMap(),loginFailures=new WeakMap();
  const methods=[
    {value:'send-login-code',label:'이메일 로그인 코드',button:'인증코드 전송'},
    {value:'send-temporary-password',label:'임시 비밀번호',button:'임시 비밀번호 받기'},
    {value:'send-reset',label:'새 비밀번호 설정',button:'재설정 안내 받기'}
  ];
  const signupExpiry=new WeakMap();
  function mountOptionalChoice(root,signal){
    for(const choice of root.querySelectorAll('[data-opt-choice],[data-provider-issue]'))mountPopup(root,choice,signal);
  }
  function mountPopup(root,choice,signal){
    choice.setAttribute('popover','manual');choice.setAttribute('role','alertdialog');choice.setAttribute('aria-modal','true');
    const saved=new Map();let opener=null,open=false;
    function restore(){for(const [element,inert]of saved)element.inert=inert;saved.clear();}
    function sync(){
      if(choice.hidden){if(open){choice.hidePopover?.();restore();open=false;delete choice.dataset.choiceOpen;if(opener?.isConnected)opener.focus({preventScroll:true});}return;}
      if(open)return;
      open=true;opener=choice.contains(win.document.activeElement)?root.querySelector('[data-action=submit-signup]'):win.document.activeElement;choice.dataset.choiceOpen='true';
      for(let child=choice,parent=choice.parentElement;parent&&root.contains(parent);child=parent,parent=parent.parentElement){
        for(const sibling of parent.children)if(sibling!==child&&!['STYLE','SCRIPT'].includes(sibling.tagName)){saved.set(sibling,sibling.inert===true);sibling.inert=true;}
      }
      choice.showPopover?.();choice.querySelector('button')?.focus({preventScroll:true});
    }
    const observer=new win.MutationObserver(sync);observer.observe(choice,{attributes:true,attributeFilter:['hidden']});sync();
    function dismiss(){delete choice.dataset.fromTerms;choice.hidden=true;sync();}
    if(choice.hasAttribute('data-opt-choice')){
      // A manual popover can receive a backdrop tap itself, or the browser
      // can target the sheet behind it. Consume the tap in both cases.
      const outside=event=>{
        if(!choice.contains(event.target))return true;
        if(event.target!==choice)return false;
        const bounds=choice.getBoundingClientRect();
        return event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom;
      };
      let startedInside=false;
      win.document.addEventListener('pointerdown',event=>{
        if(!open||choice.hidden)return;
        startedInside=!outside(event);
        if(!startedInside)event.stopImmediatePropagation();
      },{signal,capture:true});
      win.document.addEventListener('click',event=>{
        if(!open||choice.hidden||!outside(event))return;
        event.preventDefault();event.stopImmediatePropagation();
        if(!startedInside)dismiss();
        startedInside=false;
      },{signal,capture:true});
    }
    choice.addEventListener('keydown',event=>{
      if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();dismiss();}
      if(event.key==='Tab'){
        const buttons=[...choice.querySelectorAll('button:not(:disabled)')],index=buttons.indexOf(win.document.activeElement);
        event.preventDefault();event.stopImmediatePropagation();buttons[(index+(event.shiftKey?-1:1)+buttons.length)%buttons.length]?.focus();
      }
    },{signal,capture:true});
    signal.addEventListener('abort',()=>{observer.disconnect();if(open)choice.hidePopover?.();restore();},{once:true});
  }
  function polishTerms(root,api){
    if(api.screen!=='terms'){delete root.dataset.policyIndex;return;}
    root.querySelector('.terms-page>.page-title')?.remove();
    root.querySelector('.terms-page>[data-policy-meta]')?.remove();
    const current=root.querySelector('[data-term="'+(root.dataset.authState==='missing'?'required':root.dataset.authState)+'"]');
    for(const chip of root.querySelectorAll('[data-term]'))chip.setAttribute('aria-pressed',String(chip===current));
    current?.classList.add('active');
    current?.focus({preventScroll:true});
    if(root.dataset.termsContext==='read'){
      for(const node of root.querySelectorAll('.terms-page>.page-head,.terms-page>.check-row,.terms-page>.bottom-actions'))node.remove();
      return;
    }
    const header=root.querySelector('.terms-page>.page-head');
    const back=header?.querySelector('[data-action=back]'),actions=root.querySelector('.terms-page>.bottom-actions');
    if(back&&actions){back.className='btn secondary';back.textContent='뒤로';back.setAttribute('aria-label','회원가입으로 돌아가기');actions.prepend(back);}
    header?.remove();

  }

  function mountLookup(lookup,api,signal,state){
    const dialog=lookup.querySelector('.order-recovery'),get=q=>dialog.querySelector(q);
    const listen=(node,event,fn)=>node.addEventListener(event,fn,{signal});
    const doc=lookup.ownerDocument;
    // The shared heading already says "가입 이메일 찾기". Keep the full
    // accessible name without squeezing a repeated suffix into each tile.
    const platform=win.ORDER_RECOVERY_DEVICE();
    const pins=win.ORDER_QUICK_PIN&&(api.reviewScenario===true||api.adapter?.fixture||api.adapter?.context?.mode==='lab');
    const device=pins&&!platform.mobile?{label:'간편 비밀번호',by:'간편 비밀번호로'}:platform;
    for(const [method,label] of [['passkey',device.label],['social','소셜 로그인'],['document','사업자등록증']]){
      const tile=get('[data-choose='+method+']');
      tile.setAttribute('aria-label',method==='passkey'?device.by+' 찾기':tile.textContent.trim());
      tile.lastElementChild.textContent=label;
    }
    const keyArt=get('[data-choose=passkey] .recovery-art');
    get('[data-close]').innerHTML=win.QAUI.icon('close');
    // Only an actual method selection can open the OS prompt. Loading a QA
    // destination (including either outcome) must leave that view in place.
    const chooseKey=get('[data-choose=passkey]');
    if(!(api.reviewScenario===true||api.adapter?.fixture||api.adapter?.context?.mode==='lab')){
      listen(chooseKey,'click',event=>{if(event.isTrusted)get('[data-check]').click();});
      return;
    }
    const passkey=get('[data-step=passkey]'),social=get('[data-step=social]'),paper=get('[data-step=document]');
    const notice=get('[data-lookup-state]'),back=get('[data-back]'),dismiss=get('[data-close]');
    const el=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
    const button=(label,fn,cls='')=>{
      const n=el('button','lookup-action '+cls,label);n.type='button';listen(n,'click',fn);return n;
    };
    const pane=id=>{const n=el('section');n.dataset.step=id;n.hidden=true;notice.before(n);return n;};
    const found=pane('found'),failed=pane('failed'),received=pane('received');
    const note=text=>el('p','lookup-note',text);
    function show(section){
      for(const n of dialog.querySelectorAll('[data-step]'))n.hidden=n!==section;
      notice.textContent='';back.hidden=false;dialog.scrollTop=0;
      (section.querySelector('[tabindex="-1"],button')||back).focus();
    }
    function headline(section,title,detail,icon){
      const art=el('span','lookup-symbol'),heading=el('strong','lookup-title',title);
      art.setAttribute('aria-hidden','true');
      if(icon==='key')art.append(keyArt.firstElementChild.cloneNode(true));
      else art.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="'+(icon==='error'?'M12 5v9m0 4v.3':'M4 12l5 5L20 6')+'"/></svg>';
      heading.tabIndex=-1;section.replaceChildren(art,heading);
      if(detail)section.append(note(detail));
    }
    function result(email){
      headline(found,'가입한 이메일을 찾았어요');
      const address=el('strong','lookup-address',typeof email==='string'?email:'or***@example.com');
      address.setAttribute('role','status');
      found.append(address,button('이메일 입력으로 돌아가기',()=>{
        dismiss.click();lookup.closest('.auth-sheet')?.querySelector('input[name=email]')?.focus();
      },'primary'));
      show(found);
    }
    headline(passkey,device.by+' 본인 확인',null,'key');
    const info=note('인증 수단을 등록해 주세요.');
    info.setAttribute('role','status');
    const enroll=button(device.label+' 등록',e=>run(e,'register'),'primary');
    const confirm=button(device.label+' 사용',e=>run(e,'recover'),'primary');
    enroll.dataset.qaRegister='';confirm.dataset.check='';
    passkey.append(info,enroll,confirm);
    headline(failed,device.label+' 확인을 마치지 못했어요',null,'error');
    failed.append(button('다시 시도하기',()=>{show(passkey);refresh();},'primary'));
    let releasePin;
    const usePin=()=>{
      cancelPrompt();
      releasePin=win.ORDER_QUICK_PIN(passkey,{onVerified:result,signal,offline:api.adapter?.context?.mode==='lab'});
      show(passkey);
    };
    if(pins&&platform.mobile){
      const alt=button('간편 비밀번호 사용',usePin);alt.dataset.choosePin='';
      chooseKey.parentNode.after(alt);
      const sync=()=>{const hidden=!!chooseKey.closest('[hidden]');if(alt.hidden!==hidden)alt.hidden=hidden;};
      const watch=new win.MutationObserver(sync);watch.observe(dialog,{subtree:true,attributes:true,attributeFilter:['hidden']});
      signal.addEventListener('abort',()=>watch.disconnect(),{once:true});
      sync();
    }
    if(pins&&!platform.mobile){confirm.hidden=true;passkey.replaceChildren(confirm);}
    let pendingKey,registered=false;
    function paint(message,busy=false){
      info.textContent=message;
      confirm.hidden=!registered;
      enroll.disabled=confirm.disabled=busy;
      enroll.textContent=device.label+(registered?' 추가 등록':' 등록');
      enroll.classList.toggle('primary',!registered);
      passkey.setAttribute('aria-busy',String(busy));
    }
    function cancelPrompt(){
      releasePin?.();releasePin=null;pendingKey?.abort();pendingKey=null;
      enroll.disabled=confirm.disabled=false;
    }
    async function refresh(){
      if(pins&&!platform.mobile)return usePin();
      cancelPrompt();registered=false;
      passkey.querySelector('.lookup-title').focus({preventScroll:true});
      await run(null,'status');
    }
    async function run(event,action){
      if((action!=='status'&&!event?.isTrusted)||pendingKey||!dialog.open||passkey.hidden||signal.aborted)return;
      const client=win.ORDER_QA_DEVICE?.();
      if(!client){paint('지금은 등록할 수 없어요.',true);passkey.setAttribute('aria-busy','false');return;}
      const own=pendingKey=new win.AbortController(),opts={signal:own.signal};
      paint(action==='status'?'등록 여부를 확인하고 있어요.':'기기에서 본인 확인을 완료해 주세요.',true);
      try{
        if(action==='recover'){
          const reply=await client.recoverPasskey(opts);
          if(own!==pendingKey)return;
          if(typeof reply?.maskedEmail!=='string'||!/^[^@\s]{0,4}\*+@[^@\s]+$/.test(reply.maskedEmail))throw Error('QA_DEVICE_UNAVAILABLE');
          result(reply.maskedEmail);
        }else{
          const status=action==='register'?await client.registerPasskey(opts):await client.getStatus(opts);
          if(own!==pendingKey)return;
          if(action==='register'&&status.registered!==true)throw Error('QA_DEVICE_UNAVAILABLE');
          registered=status.registered===true;
          paint(registered?(action==='register'?'등록했어요. 이제 본인 확인을 할 수 있어요.':'등록한 인증 수단으로 확인해 주세요.'):'이 기기에 인증 수단을 먼저 등록해 주세요.');
          if(action==='register')confirm.focus({preventScroll:true});
        }
      }catch(error){
        if(own!==pendingKey)return;
        if(error.message==='NO_DEVICE')registered=false;
        if(error.name==='NotSupportedError'){
          paint('이 기기에서 사용할 수 없어요. 화면 잠금과 기기 인증 설정을 확인해 주세요.');
          enroll.disabled=confirm.disabled=true;
        }else if(error.status===429)paint('시도 횟수를 초과했어요. 잠시 후 다시 시도해 주세요.');
        else if(error.name==='InvalidStateError')paint('이미 등록된 인증 수단이에요.');
        else if(action==='recover')show(failed);
        else paint(error.name==='NotAllowedError'?'등록을 취소했거나 시간이 지났어요.':'등록 정보를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.');
      }finally{
        if(own===pendingKey){pendingKey=null;passkey.setAttribute('aria-busy','false');}
      }
    }
    listen(chooseKey,'click',refresh);
    listen(back,'click',cancelPrompt);listen(dismiss,'click',cancelPrompt);
    listen(dialog,'cancel',cancelPrompt);
    listen(dialog,'keydown',e=>{if(e.key==='Escape')cancelPrompt();});
    signal.addEventListener('abort',cancelPrompt,{once:true});
    social.replaceChildren();
    for(const [i,[provider,label]] of [['kakao','카카오'],['naver','네이버'],['google','구글']].entries()){
      const choice=button('',()=>result()),image=get('[data-choose=social] img:nth-child('+(i+1)+')');
      choice.dataset.provider=provider;choice.dataset.social='';
      if(image)choice.append(image.cloneNode(true));
      choice.setAttribute('aria-label',label+'로 확인');
      choice.append(el('span','',label));social.append(choice);
    }
    social.append(note('가입할 때 연결한 소셜 계정을 선택해 주세요.'));
    // The business editor supplies the existing drop target, format and size
    // checks, page viewer, mask controls and disposal. This preview has neither
    // a remote case nor a submission channel. No bytes leave the document.
    // The canonical dialog resets this hint on close, including Escape.
    paper.before(get('[data-help]'));paper.replaceChildren();
    let dispose=null;
    function clearPaper(){dispose?.();dispose=null;paper.replaceChildren();}
    function openPaper(){
      clearPaper();
      if(typeof win.ORDER_EVIDENCE_EDITOR!=='function'){
        notice.textContent='첨부 기능을 열 수 없어요. 잠시 후 다시 시도해 주세요.';back.focus();return;
      }
      const container=el('div','research-evidence-editor');
      paper.append(container);
      const request=button('등록증 확인 완료',()=>{
        if(!container.querySelector('.research-evidence-pages canvas'))return;
        clearPaper();show(received);
      },'primary');
      dispose=win.ORDER_EVIDENCE_EDITOR({container,kind:'business',recovery:true,caseId:'lookup-preview',
        fetcher:async()=>{throw Error('LOCAL_PREVIEW_ONLY');},
        onError:text=>{
          if(!container.isConnected)return;
          notice.textContent=text;
          request.disabled=!container.querySelector('.research-evidence-pages canvas');
        }});
      // Recovery has its own final action, so the evidence case cannot be
      // submitted or linked, even after back/close and a new attachment.
      container.querySelector('label.check-row')?.remove();
      container.querySelector('[data-evidence-submit]')?.remove();
      const viewer=container.querySelector('.research-evidence-viewer');
      if(viewer){
        lookup.append(viewer);
        // Escape belongs to the topmost native dialog, not the password sheet.
        viewer.addEventListener('keydown',e=>{if(e.key==='Escape'||e.key==='Tab')e.stopPropagation();});
      }
      const file=container.querySelector('input[type=file]');
      request.disabled=true;paper.append(request);
      file.addEventListener('change',()=>{request.disabled=true;notice.textContent='';});
      container.addEventListener('research-evidence-loaded',()=>{request.disabled=false;});
      file.focus();
    }
    headline(received,'미리보기를 마쳤어요','등록증은 전송되지 않았어요.');
    received.append(button('닫기',()=>dismiss.click(),'primary'));
    listen(get('[data-choose=document]'),'click',openPaper);
    listen(back,'click',clearPaper);listen(dismiss,'click',clearPaper);
    listen(dialog,'cancel',clearPaper);
    listen(dialog,'keydown',e=>{if(e.key==='Escape')clearPaper();if(e.key==='Tab')e.stopPropagation();});
    signal.addEventListener('abort',clearPaper,{once:true});
    if(api.reviewScenario===true&&state.startsWith('lookup')){
      lookup.querySelector('.lookup-link').click();
      const method=state.split('-')[1];
      if(!['lookup-passkey-success','lookup-passkey-failed'].includes(state)&&['passkey','social','document'].includes(method))get('[data-choose="'+method+'"]').click();
      if(state==='lookup-passkey-success')result();
      if(state==='lookup-passkey-failed')show(failed);
    }
  }
  function mountRecovery(root,api,signal){
    // A challenge belongs to one open sheet. Signup OTP and a later visit must
    // never inherit the login-code challenge from an earlier request.
    const state=root.dataset.authState;
    if(api.authPurpose!=='login-code'&&!(api.screen==='password'&&state==='sent-code'))challenges.delete(root);
    if(api.screen==='password'){
      const lookup=root.querySelector('.auth-account-lookup');
      if(lookup)mountLookup(lookup,api,signal,state);
    }
    if(api.screen==='password'&&['sent','sent-code','sent-temporary','complete'].includes(state)){
      // Keep the title's space so the original sheet does not jump in height.
      root.querySelector('.sheet-title')?.setAttribute('aria-hidden','true');
      const receipt=root.querySelector('.empty'),button=receipt.querySelector('button');
      const [title,body,label]={
        'sent':['메일함을 확인해 주세요','가입 정보와 일치하면 새 비밀번호를 설정할 수 있는 링크를 보내드려요.','새 비밀번호 설정하기'],
        'sent-code':['로그인 코드를 확인해 주세요','가입 정보와 일치하면 이메일로 6자리 로그인 코드를 보내드려요.','로그인 코드 입력하기'],
        'sent-temporary':['임시 비밀번호를 확인해 주세요','가입 정보와 일치하면 이메일로 임시 비밀번호를 보내드려요.','로그인하러 가기'],
        'complete':['비밀번호를 바꿨어요','새 비밀번호로 로그인해 주세요.','로그인하러 가기']
      }[state];
      receipt.querySelector('h2').textContent=title;receipt.querySelector('p').textContent=body;
      root.querySelector('[role=dialog]').setAttribute('aria-label',title);button.textContent=label;
      if(state==='sent-temporary')button.dataset.action='login';
      if(state==='sent-code'){
        button.dataset.action='open-login-code';
        button.addEventListener('click',()=>api.select('otp','empty',{variant:'login-code'}),{signal});
      }
    }
    if(api.screen==='login'){
      const link=root.querySelector('[data-action=reset-password]');
      if(link)link.textContent='비밀번호 찾기';
    }
    if(api.screen==='otp'&&(challenges.has(root)||api.authPurpose==='login-code')&&root.querySelector('[data-action=verify-otp]')){
      root.querySelector('.sheet-title h1').textContent='이메일 로그인 코드 입력';
      root.querySelector('[data-action=verify-otp]').textContent='코드로 로그인';
    }
    const submit=root.querySelector('[data-action=send-reset]');
    if(api.screen==='password'&&submit){
      const title=root.querySelector('.sheet-title h1');
      root.querySelector('[role=dialog]').setAttribute('aria-label',title.textContent);
      const group=win.document.createElement('fieldset'),legend=win.document.createElement('legend');
      group.className='recovery-methods';legend.textContent='복구 방법';group.append(legend);
      for(const method of methods){
        const label=win.document.createElement('label'),input=win.document.createElement('input');
        input.type='radio';input.name='recovery-method';input.value=method.value;
        input.checked=method.value==='send-reset';
        label.append(input,method.label);group.append(label);
      }
      const sync=()=>{const checked=group.querySelector(':checked');submit.textContent=methods.find(method=>method.value===checked.value).button;};
      group.addEventListener('change',sync,{signal});sync();submit.before(group);
    }
    recoveryForms.set(root,api);
    signal.addEventListener('abort',()=>recoveryForms.delete(root),{once:true});
  }
  function observeLoginFailures(root,api,signal){
    const submit=root.querySelector('[data-action=submit-login]');
    if(api.screen!=='login'||!submit)return;
    const email=root.querySelector('[name=email]'),password=root.querySelector('[name=password]'),remember=root.querySelector('.check-row input');
    const controls=[email,password,remember,root.querySelector('[data-action=password-visibility]')].filter(Boolean);
    const state=root.dataset.authState;
    // Direct QA links have no preceding form. Use only non-secret example
    // values in these fixtures and discard them before a retry is allowed.
    const fixture=api.reviewScenario===true&&['loading','limited'].includes(state)&&!email.value&&!password.value;
    if(fixture){
      email.value='my@order.ooo';password.value='•'.repeat(12);remember.checked=true;
      win.QAUI.syncField(email);win.QAUI.syncField(password);
    }
    // Only fixture data or an already verified identity may distinguish the
    // two failure reasons. An untrusted real sign-in never identifies a user.
    const canExplain=api.reviewScenario===true||Boolean(api.adapter?.fixture)||api.authState?.identityVerified===true;
    const status=win.document.createElement('span');
    status.className='login-attempts';status.setAttribute('role','status');status.setAttribute('aria-atomic','true');
    email.closest('.field').append(status);
    function attemptsText(result){
      const failed=result?.failedAttempts,left=result?.remainingAttempts;
      status.textContent=canExplain&&Number.isSafeInteger(failed)&&failed>0&&Number.isSafeInteger(left)&&left>=0?
        '로그인 '+(failed+left)+'회 중 '+left+'회 남음':'';
    }
    attemptsText(api.authState);
    if(state==='unregistered'&&api.reviewScenario){
      email.value='unknown@example.com';win.QAUI.syncField(email);
      win.QAUI.setFieldError(email,'등록된 이메일 정보가 없어요');
    }else if(state==='error'&&api.authState?.fixture&&api.authState.reason==='password_incorrect'){
      email.value='my@order.ooo';win.QAUI.syncField(email);
    }
    email.addEventListener('input',()=>{status.textContent='';if(password.getAttribute('aria-invalid')==='true')win.QAUI.setFieldError(password,'');},{signal});
    let locked=null;
    function lock(value){
      if(value&&!locked){
        locked=controls.map(input=>[input,input.disabled]);
        for(const input of controls)input.disabled=true;
        if(password.type==='text'){
          password.type='password';
          const eye=root.querySelector('[data-action=password-visibility]');
          eye?.classList.remove('is-visible');eye?.setAttribute('aria-pressed','false');eye?.setAttribute('aria-label','비밀번호 보기');
        }
      }else if(!value&&locked){
        for(const [input,disabled]of locked)input.disabled=disabled;
        locked=null;status.textContent='';
        if(fixture){
          email.value=password.value='';remember.checked=false;
          win.QAUI.syncField(email);win.QAUI.syncField(password);
        }
      }
    }
    if(state==='loading'||state==='limited')lock(submit.disabled);
    let retryAt=0,timer;
    function update(){
      win.clearTimeout(timer);
      if(!retryAt)return;
      const left=Math.max(0,Math.ceil((retryAt-Date.now())/1000));
      if(!left){retryAt=0;lock(false);delete submit.dataset.authRateLimited;submit.textContent='로그인';submit.disabled=submit.getAttribute('aria-busy')==='true';return;}
      if(!submit.disabled)submit.disabled=true;submit.dataset.authRateLimited='';
      submit.textContent=String(Math.floor(left/60)).padStart(2,'0')+'분 '+String(left%60).padStart(2,'0')+'초 후 로그인 가능해요';
      timer=win.setTimeout(update,Math.max(1,retryAt-Date.now()-(left-1)*1000));
    }
    // The canonical submit releases its busy flag once the request settles.
    // A server deadline remains in force after that release.
    const observer=new win.MutationObserver(()=>{
      if(retryAt)update();
      else if(state==='limited'&&!submit.disabled)lock(false);
    });
    observer.observe(submit,{attributes:true,attributeFilter:['aria-busy','disabled']});
    loginFailures.set(root,result=>{
      const field=result?.reason==='password_incorrect'?'password':result?.reason==='email_unknown'?'email':null;
      if(!canExplain&&field){
        api.toast('이메일 또는 비밀번호를 확인해 주세요.');
        return;
      }
      attemptsText(result);
      if(field){
        const input=root.querySelector('[name='+field+']');
        win.QAUI.setFieldError(input,field==='password'?'비밀번호가 틀렸어요':'등록된 이메일 정보가 없어요');
        win.QAUI.shake(input.closest('.field'));
      }
      const attempts=result?.failedAttempts,remaining=result?.remainingAttempts;
      if(Number.isSafeInteger(attempts)&&attempts>0){
        api.toast(attempts+'회 연속 로그인에 실패했어요.'+(Number.isSafeInteger(remaining)&&remaining>0?' '+remaining+'회 더 실패하면 로그인이 제한돼요.':''));
      }else if(result?.error==='AUTH_PROVIDER_UNAVAILABLE')api.toast('로그인하지 못했어요. 잠시 후 다시 시도해 주세요.');
      const deadline=typeof result?.retryAt==='number'?result.retryAt:Date.parse(result?.retryAt);
      if(Number.isFinite(deadline)&&deadline>Date.now()){
        // Retire the previous animation before replacing its contents with a
        // countdown. The canonical cleanup may still release its busy flag.
        pendingViews.get(root)?.stopMotion();lock(true);retryAt=deadline;update();
        if(!Number.isSafeInteger(attempts)||attempts<1)api.toast('로그인이 일시적으로 제한됐어요.');
      }
    });
    signal.addEventListener('abort',()=>{observer.disconnect();win.clearTimeout(timer);loginFailures.delete(root);},{once:true});
  }
  function state(api,screen,value){
    if(api.authState)return api.authState;
    // Only the explicit review state gets a deterministic response fixture.
    // Ordinary entry and an unavailable provider never invent a deadline.
    if(!api.reviewScenario)return undefined;
    const now=Date.now();
    if(screen==='login'&&value==='limited')return {fixture:true,retryAt:now+900000,failedAttempts:5,remainingAttempts:0};
    if(screen==='login'&&value==='error')return {fixture:true,reason:'password_incorrect',failedAttempts:1,remainingAttempts:4};
    if(screen==='login'&&value==='unregistered')return {fixture:true,reason:'email_unknown'};
    if(screen==='otp'&&!['expired','verified'].includes(value)||screen==='signup'&&value==='success')return {fixture:true,otpExpiresAt:now+15*60000};
    return undefined;
  }
  function bindNewPasswordVisibility(root,signal){
    const fields=root.querySelectorAll('input[autocomplete=new-password]');
    if(!fields.length)return;
    const primary=root.querySelector('input[autocomplete=new-password]:not([name=password-confirm])');
    // Keychain can populate both fields in one change, with no keystrokes
    // in the second field. Keep its floating label and validation in sync.
    const sync=()=>{
      for(const input of fields){
        if(!input.value||input.disabled||input.readOnly)continue;
        win.QAUI.syncField(input);
        if(input.name==='password-confirm'&&input.getAttribute('aria-invalid')==='true'&&input.value===primary?.value)
          win.QAUI.setFieldError(input,'');
      }
    };
    for(const input of fields){
      const eye=input.closest('.input-shell')?.querySelector('[data-action=password-visibility]');
      if(!eye)continue;
      input.addEventListener('change',sync,{signal});
      // Switching input type can clear :autofill before the click bubbles.
      let autofilled=false;
      eye.addEventListener('click',()=>{autofilled=input.matches(':is(:autofill,:-webkit-autofill)');},{capture:true,signal});
      // The shared eye already changed the type. WebKit can keep its separate
      // AutoFill mask on a text field. Refresh only this native editor on an
      // explicit reveal. Never clone the field or copy its value into markup.
      eye.addEventListener('click',()=>{
        if(input.type!=='text'||!input.value||input.disabled||input.readOnly)return;
        sync();
        const mask=win.getComputedStyle(input).getPropertyValue('-webkit-text-security');
        if(!autofilled&&(!mask||mask==='none'))return;
        const start=input.selectionStart,end=input.selectionEnd;
        input.value=input.value;
        if(start!==null&&end!==null)input.setSelectionRange(start,end);
      },{signal});
    }
  }
  function touchEntry(){
    return win.matchMedia?.('(pointer:coarse)')?.matches&&!win.matchMedia('(pointer:fine)').matches;
  }
  function focusAuthEntry(root){
    // The shared renderer already places email and its submit action first.
    // Keep that native order for both keyboard and screen-reader navigation.
    const sheet=root.querySelector('.auth-sheet');
    if(!sheet||sheet.hidden||root.contains(root.ownerDocument.activeElement))return;
    const target=touchEntry()&&sheet.querySelector('input:is([name=email],[autocomplete=new-password],.otp-digit)')
      ?sheet:sheet.querySelector('form:is([data-submit-action=submit-login],[data-submit-action=submit-signup]) input[name=email]:enabled');
    target?.focus({preventScroll:true});
  }
  // Safari may pan the visual viewport without resizing the layout. Let
  // the body scroll above its keyboard, with the original grip in place
  // whenever the active field and a menu row still fit.
  function fitAuthEditor(root,signal){
    const sheet=root.querySelector('.auth-sheet'),vp=win.visualViewport;
    if(!sheet||!vp||!win.matchMedia?.('(any-pointer:coarse)')?.matches)return;
    let frame=0;
    function clear(){
      delete sheet.dataset.keyboardFit;
      for(const key of ['--auth-rest','--auth-bottom','--auth-height','--email-room'])sheet.style.removeProperty(key);
    }
    function update(){
      frame=0;
      if(!sheet.isConnected||sheet.hidden||signal.aborted||!vp.height||vp.scale>1.01)return;
      const floor=sheet.parentElement.clientHeight;
      if(floor-vp.height>1){
        if(!sheet.hasAttribute('data-keyboard-fit')){
          // The original sheet already includes the browser's lower inset.
          const inset=parseFloat(win.getComputedStyle(sheet).bottom)||0;
          sheet.style.setProperty('--auth-rest',Math.max(0,sheet.offsetHeight+inset)+'px');
          sheet.dataset.keyboardFit='';
        }
        sheet.style.setProperty('--auth-bottom',Math.max(0,floor-vp.height-vp.offsetTop)+'px');
        sheet.style.setProperty('--auth-height',Math.max(0,vp.height-20)+'px');
      }else clear();
      const input=root.ownerDocument.activeElement;
      if(!sheet.contains(input)||!input.matches('input,textarea'))return;
      const field=input.closest('.input-shell')||input,box=field.getBoundingClientRect();
      const list=field.querySelector('.ui-email-suggestions:not([hidden])');
      const panel=sheet.getBoundingClientRect(),grip=sheet.querySelector('.sheet-handle');
      const top=Math.max(grip?.getBoundingClientRect().bottom??panel.top,vp.offsetTop)+8;
      const bottom=Math.min(panel.bottom,vp.offsetTop+vp.height)-8;
      const delta=box.top<top?box.top-top:Math.max(0,Math.min(box.top-top,box.bottom+(list?108:0)-bottom));
      if(Math.abs(delta)>0.5)sheet.scrollTop+=delta;
      if(list)sheet.style.setProperty('--email-room',Math.max(54,Math.min(192,bottom-field.getBoundingClientRect().bottom-4))+'px');
    }
    function schedule(){if(!frame)frame=win.requestAnimationFrame(update);}
    for(const type of ['resize','scroll'])vp.addEventListener(type,schedule,{passive:true,signal});
    win.addEventListener('resize',schedule,{passive:true,signal});
    for(const type of ['focusin','input'])root.addEventListener(type,schedule,{signal});
    // Switching sheets can occur before the outgoing keyboard closes.
    update();schedule();
    signal.addEventListener('abort',()=>{if(frame)win.cancelAnimationFrame(frame);clear();},{once:true});
  }
  function mount(root,api){
    const controller=new win.AbortController(),signal=controller.signal;
    focusAuthEntry(root);
    bindNewPasswordVisibility(root,signal);
    fitAuthEditor(root,signal);
    // A preselected validation state has not yet gone through the submit handler.
    root.querySelector('.consent-error [name=required-consent]')?.setAttribute('aria-invalid','true');
    if(root.dataset.authState==='loading'){
      root.querySelector('.btn.primary:has(>.spinner)')?.setAttribute('aria-busy','true');
      for(const input of root.querySelectorAll('.check-row input[type=checkbox]'))input.disabled=true;
    }
    const offer=root.querySelector('[data-opt-choice]');
    if(offer){
      if(!offer.querySelector('h2'))offer.prepend(root.ownerDocument.createElement('h2'));
      const heading=offer.querySelector('h2'),copy=offer.querySelector('p');
      heading.textContent='정보를 놓치지 마세요!';
      offer.setAttribute('aria-label',heading.textContent);
      offer.querySelector('[data-action=allow-notices]').textContent='정보를 받을게요';
      copy.innerHTML='[선택] 마케팅 목적 개인정보 <span>수집·이용과</span> 광고성 <span>웹 푸시 수신에</span> 모두 동의합니다.';
      const benefits=root.ownerDocument.createElement('ul');
      benefits.className='notice-benefits';
      benefits.innerHTML='<li><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 4a1 1 0 0 1 1-1h8l9 9-9 9-9-9Z"/><circle cx="8" cy="8" r="1.5"/></svg>할인 소식을 빠르게 받아요</li>'+
        '<li><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8c-10 0-7-9-2-4l2 4 2-4c5-5 8 4-2 4Z"/></svg>한정 이벤트를 미리 챙겨요</li>';
      copy.before(benefits);
    }
    mountRecovery(root,api,signal);observeLoginFailures(root,api,signal);mountOptionalChoice(root,signal);polishTerms(root,api);
    const motion=win.ORDER_RESEARCH_AUTH_MOTION.mount(root,api);
    const verify=root.querySelector('[data-action=verify-otp]');
    if(verify){
      motions.set(verify,motion);
      // A keyboard may insert the entire code with the caret after an old
      // digit. Select that digit before maxlength can truncate the new code.
      root.addEventListener('beforeinput',event=>{
        const input=event.target;
        if(!input.matches('.otp-digit')||!input.value||input.disabled||input.readOnly||event.isComposing||event.defaultPrevented)return;
        if(event.inputType?.startsWith('insert')&&/^[0-9]{6}$/.test(event.data))input.select();
      },{signal});
      // The original handler focuses the first missing digit. Give the same
      // correction in the existing response line without touching the digits.
      const incomplete='인증번호 6자리를 모두 입력해 주세요.';
      const clearHint=event=>{
        if(!event.target.matches('.otp-digit')||event.isComposing)return;
        const status=root.querySelector('.otp-action-status');
        if(status?.textContent===incomplete)status.textContent='';
      };
      for(const name of ['input','paste','compositionend'])root.addEventListener(name,clearHint,{signal});
      verify.addEventListener('click',()=>{
        if(verify.disabled||![...root.querySelectorAll('.otp-digit')].some(input=>!input.value))return;
        const status=root.querySelector('.otp-action-status');
        if(status)status.textContent=incomplete;
      },{signal});
    }
    let pending=null;
    function endPending(){
      if(!pending)return;
      for(const saved of pending.controls){saved.input.readOnly=saved.readOnly;saved.input.disabled=saved.disabled;}
      for(const {shell,placeholder} of pending.fields){delete shell.dataset.authPendingField;placeholder.remove();}
      for(const saved of pending.eyes)saved.button.disabled=saved.disabled;
      pending=null;delete root.dataset.authPending;
    }
    function beginPending(){
      if(!root.querySelector('.btn[aria-busy=true]'))return;
      if(pending)return;
      pending={controls:[],fields:[],eyes:[]};root.dataset.authPending='';
      for(const input of root.querySelectorAll('input,textarea,select')){
        if(input.matches('.otp-digit'))continue; // OTP maintains its own expiry and verification locks.
        pending.controls.push({input,readOnly:input.readOnly,disabled:input.disabled});
        if(input.matches('input:not([type=checkbox]):not([type=radio]),textarea'))input.readOnly=true;
        else input.disabled=true;
        const shell=input.closest('.input-shell');
        if(!shell||shell.hasAttribute('data-auth-pending-field'))continue;
        const placeholder=win.document.createElement('span');placeholder.className='auth-pending-placeholder';placeholder.setAttribute('aria-hidden','true');
        placeholder.textContent=input.name.includes('password')?'•'.repeat(Array.from(input.value).length)||input.placeholder:input.value||input.placeholder;
        shell.dataset.authPendingField='';shell.append(placeholder);pending.fields.push({shell,placeholder});
      }
      for(const button of root.querySelectorAll('[data-action=password-visibility],.consent-block .consent-details,[data-submit-action=submit-signup] .integrated-provider')){pending.eyes.push({button,disabled:button.disabled});button.disabled=true;}
    }
    if(api.screen==='login'&&api.reviewScenario&&root.dataset.authState==='loading')beginPending();
    let submitMotion;
    pendingViews.set(root,{beginPending,
      get submitMotion(){
        if(!['login','signup'].includes(api.screen))return null;
        return submitMotion??=win.ORDER_ASYNC_MOTION?.mount(root,{source:api.adapter?.fixture?'qa-fixture':'server'});
      },
      stopMotion(){endPending();submitMotion?.destroy();submitMotion=null;}
    });
    const busyObserver=new win.MutationObserver(()=>{if(!root.querySelector('.btn[aria-busy=true]'))endPending();});
    busyObserver.observe(root,{subtree:true,attributes:true,attributeFilter:['aria-busy']});
    const auth=api.authState;
    if(api.screen==='login'&&Number.isInteger(auth?.failedAttempts)){
      const notice=root.querySelector('.auth-layout .notice.error');
      if(notice)notice.textContent=auth.failedAttempts+'회 연속 로그인에 실패했어요. 아래 시간이 지나면 다시 시도하거나 다른 로그인 방법을 선택해 주세요.';
    }
    if(api.screen==='signup'&&root.dataset.authState==='success'){
      const copy=root.querySelector('.empty>p'),enter=root.querySelector('[data-action=open-otp]');
      if(enter)enter.textContent='인증번호 입력';
      if(copy){
        const deadline=value=>typeof value==='number'?value:Date.parse(value||'');
        const expires=deadline(signupExpiry.get(root)??auth?.otpExpiresAt);
        const timerChip=win.document.createElement('span'),help=win.document.createElement('span'),resend=win.document.createElement('button');
        copy.classList.add('signup-mail-info');timerChip.className='auth-expiry-time';timerChip.setAttribute('role','timer');help.className='signup-mail-help';help.textContent='메일이 오지 않으면 스팸메일함을 확인해 주세요.';
        resend.type='button';resend.className='signup-mail-resend';resend.textContent='인증번호 재전송';
        copy.replaceChildren(timerChip,help,resend);
        if(Number.isFinite(expires)){copy.dataset.authExpiry='';copy.dataset.otpExpiresAt=String(expires);}
      }
    }
    // The original Check path owns its actual stroke length. Scaling the icon
    // must not leave a long, hard-coded invisible prefix before it is drawn.
    for(const path of root.querySelectorAll('.auth-complete .success-mark path')){
      // AnimateIcons Lucide Check, source blob 320bb00. Keep Order's colors.
      path.setAttribute('d','M5 13l4 4L19 7');
      let length=20;try{const measured=path.getTotalLength();if(Number.isFinite(measured)&&measured>0)length=Math.ceil(measured)+1;}catch{}
      path.style.setProperty('--auth-check-length',String(length));
    }
    signal.addEventListener('abort',()=>{busyObserver.disconnect();endPending();motion.dispose();submitMotion?.destroy();if(pendingViews.get(root)?.beginPending===beginPending)pendingViews.delete(root);},{once:true});
    return ()=>controller.abort();
  }
  function finish(button,callback,signal){
    const next=successSteps.get(button)||callback,motion=motions.get(button);
    successSteps.delete(button);return motion?motion.finish(button,next,signal):next?.();
  }
  function performAction(api,root,action,detail){
    const view=recoveryForms.get(root),challenge=challenges.get(root);
    if(view?.authPurpose==='login-code'&&!challenge&&['resend','verify-otp'].includes(action)){
      view.toast('비밀번호 찾기에서 먼저 로그인 코드를 받아 주세요.');return Promise.resolve({confirmed:false,error:'LOGIN_CHALLENGE_REQUIRED'});
    }
    const fromChooser=action==='send-reset'&&view?.screen==='password';
    const fromCode=challenge&&view?.screen==='otp'&&['resend','verify-otp'].includes(action);
    const operation=fromChooser?root.querySelector('[name=recovery-method]:checked').value:
      fromCode?(action==='resend'?'resend-login-code':'verify-login-code'):action;
    // Let the regular service validate editable fields before the visual lock.
    const request=api.performAction(operation,fromCode?{...detail,challengeId:challenge}:detail);
    const pending=pendingViews.get(root);
    pending?.beginPending();
    let response=request;
    if(pending?.submitMotion&&detail.button&&['submit-login','submit-signup'].includes(action)){
      // Start the service immediately. Only a fast result waits for the
      // contraction and a visible turn of the spinner, never reduced motion.
      let display=request;
      if(action==='submit-login'&&!view?.reduced?.()&&!win.matchMedia?.('(prefers-reduced-motion:reduce)').matches){
        const minimum=new Promise(resolve=>{
          const finish=()=>{win.clearTimeout(timer);detail.signal.removeEventListener('abort',finish);resolve();};
          const timer=win.setTimeout(finish,650);
          detail.signal.addEventListener('abort',finish,{once:true});
        });
        display=Promise.resolve(request).finally(()=>minimum);
      }
      response=pending.submitMotion.run(detail.button,()=>display,{
        releaseBusy:true,confirmed:result=>result?.confirmed===true,labels:{error:'다시 시도'}
      }).then(async result=>{
        // The next sheet replaces this DOM; allow the confirmed mark to draw first.
        if(result?.confirmed===true&&!detail.signal.aborted&&!view?.reduced?.()){
          const check=detail.button.querySelector('.r3-motion-glyph path');
          await Promise.allSettled((check?.getAnimations?.()||[]).map(animation=>animation.finished));
        }
        return result;
      });
    }
    if(action==='submit-signup')return Promise.resolve(response).then(result=>{
      if(!detail.signal.aborted&&result?.confirmed===true){
        signupExpiry.set(root,result.otpExpiresAt||result.expiresAt);
        win.ORDER_ACCOUNT_FEEDBACK?.issued(root,result);
      }
      return result;
    });
    if(action==='submit-login'&&loginFailures.has(root)){
      const report=loginFailures.get(root);
      return Promise.resolve(response).then(result=>{
        if(result?.confirmed!==true&&!detail.signal.aborted&&loginFailures.get(root)===report)report(result);
        return result;
      });
    }
    if(!fromChooser&&!fromCode)return response;
    const failed=()=>view.toast('요청을 완료하지 못했어요. 잠시 후 다시 시도해 주세요.');
    return Promise.resolve(response).then(result=>{
      if(detail.signal.aborted||recoveryForms.get(root)!==view)return {confirmed:false};
      if(result?.confirmed!==true){
        if(operation==='resend-login-code')return result;
        // Only a service's explicit account result can identify a missing
        // registration. Transport failures and invalid syntax remain distinct.
        if(fromChooser&&result?.reason==='email_unknown'){
          const email=root.querySelector('[name=email]');
          win.QAUI.setFieldError(email,'등록된 이메일 정보가 없어요');
          win.QAUI.shake(email.closest('.field'));
        }else if(result?.error==='AUTH_PROVIDER_UNAVAILABLE')view.toast('이메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요.');
        else if(result?.error!=='INVALID_CONTACT')failed();
        return result;
      }
      if(operation==='send-login-code'||operation==='resend-login-code'){
        const id=result.challengeId||(operation==='resend-login-code'?challenge:null);
        if(typeof id!=='string'||!id.trim()){failed();return {confirmed:false};}
        if(operation==='resend-login-code'){
          const value=result.otpExpiresAt??result.expiresAt,until=typeof value==='number'?value:Date.parse(value);
          if(!Number.isFinite(until)||until<=win.Date.now())return {confirmed:false};
        }else successSteps.set(detail.button,()=>view.select('password','sent-code'));
        if(operation==='send-login-code')win.ORDER_ACCOUNT_FEEDBACK?.issued(root,result);
        challenges.set(root,id);
      }else if(operation==='verify-login-code'){
        successSteps.set(detail.button,()=>view.select('login','success'));
      }else if(operation==='send-temporary-password'){
        successSteps.set(detail.button,()=>view.select('password','sent-temporary'));
      }
      return result;
    },error=>{
      if(operation!=='resend-login-code'&&!detail.signal.aborted&&recoveryForms.get(root)===view)failed();
      throw error;
    });
  }
  return win.ORDER_RESEARCH_AUTH_POLISH={state,mount,finish,performAction,touchEntry};
}
