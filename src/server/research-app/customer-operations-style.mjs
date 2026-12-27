const scope='#order-app-page .customer';
export const customerCss=`
${scope}{
  --cu-blue:#2854d8;--cu-gray:#5b697d;--cu-line:#e3e9f1;--cu-bg:#f3f5f8;
  --cu-section-gap:16px;--cu-control-gap:8px;
  color:#192230;letter-spacing:-.02em;font-size:15px;line-height:1.5;overflow-wrap:anywhere;
  font-variant-numeric:tabular-nums;box-sizing:border-box;min-width:0
}
${scope}.cu-page,${scope}.cu-library{
  width:100%;max-width:none;margin:0 auto;padding:16px var(--customer-inset,26px) calc(108px + env(safe-area-inset-bottom));
  display:flex;flex-direction:column;gap:24px;min-height:0
}
${scope} :is(h1,h2,p,dl,dt,dd,ol,li,form,.page-title){margin:0;padding:0}
${scope} h1{font-size:26px;line-height:36px;letter-spacing:-.05em;font-weight:750}
${scope} h2{font-size:18px;line-height:26px;letter-spacing:-.035em;font-weight:700}
${scope} :is(p,.cu-note){color:var(--cu-gray);font-size:14px;line-height:21px;word-break:keep-all;overflow-wrap:anywhere}
${scope} :is([hidden],.cu-none[hidden]){display:none!important}
${scope} :is(.cu-group,.cu-stack,.cu-request,.cu-columns){display:flex;flex-direction:column;gap:12px;min-width:0}
${scope} .cu-columns,${scope} .cu-stack{gap:var(--cu-section-gap)}
${scope} .cu-stack>.cu-group+.cu-facts{border-top:1px solid var(--cu-line);padding-top:var(--cu-section-gap)}
${scope} .cu-group>h2+.cu-note{margin-top:-8px}
${scope} :is(.cu-bar,.cu-hero-top,.cu-id,.cu-month,.cu-actions,.cu-sum,.page-title){display:flex;align-items:center;justify-content:space-between;gap:var(--cu-control-gap)}
${scope} .cu-id{font-size:13px;color:var(--cu-gray);margin-top:-24px;min-height:40px;user-select:text}
${scope} .cu-id+.cu-columns{margin-top:-16px}
#order-single[data-member-tools] ${scope} .cu-id+.cu-columns .cu-actions{padding-inline-end:64px}
${scope} .cu-icon{display:inline-grid;place-items:center;flex:none;line-height:0;vertical-align:middle}
${scope} .cu-icon svg{width:22px;height:22px}
${scope} .cu-plain{border:0;background:none;border-radius:10px;color:var(--cu-blue);min-height:42px;padding:8px 4px;font:inherit;font-weight:600;letter-spacing:inherit;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:var(--cu-control-gap)}
${scope} .cu-plain .cu-icon svg{width:16px;height:16px}
${scope} .cu-id button{font-size:13px;flex:none;max-width:45%}
${scope} .btn{width:100%;flex:1 1 0;display:flex;align-items:center;justify-content:center;min-height:50px;font-size:15px;font-weight:650;border-radius:14px;padding:12px;letter-spacing:-.02em;line-height:22px}
${scope} .btn.primary{background:#315de6;color:white}
${scope} .btn.secondary{background:#f0f3f7;color:#344156}
${scope} .btn:disabled{background:#edf0f5;color:#7c899b;opacity:1;cursor:default}
${scope} .cu-actions{gap:var(--cu-control-gap);flex-wrap:wrap}
${scope} .cu-hero{display:flex;flex-direction:column;gap:8px;border-radius:20px;padding:16px;background:#eff4ff;--accent:var(--cu-blue)}
${scope} .cu-hero.cu-done{background:#edf9f4;--accent:#137557}
${scope} .cu-hero.cu-muted{background:var(--cu-bg);--accent:#485974}
${scope} .cu-hero-top{color:var(--accent);font-size:14px;font-weight:650;justify-content:flex-start;gap:8px}
${scope} .cu-hero>strong{font-size:23px;line-height:32px;letter-spacing:-.045em;font-weight:750;word-break:keep-all}
${scope} .cu-hero p{color:#485974;margin:0}
${scope} .cu-progress{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin-top:12px;list-style:none;gap:4px}
${scope} .cu-progress li{text-align:center;color:#45536a;font-size:13px;position:relative;word-break:keep-all}
${scope} .cu-progress li::before{content:'';display:block;width:100%;background:#d7e0ee;height:5px;border-radius:8px;margin-bottom:8px}
${scope} .cu-progress li.passed::before{background:var(--accent)}
${scope} .cu-progress li.pending::before{background:transparent;box-shadow:inset 0 0 0 1.5px var(--accent)}
${scope} .cu-progress li[aria-current]{color:var(--accent);font-weight:700}
${scope} .cu-facts,${scope}.cu-library dl{display:grid;grid-template-columns:minmax(64px,auto) minmax(0,1fr);gap:12px 16px;align-items:baseline;font-size:15px;line-height:22px}
${scope} dt{color:var(--cu-gray);font-weight:450}
${scope} dd{text-align:right;overflow-wrap:anywhere;color:#212c3d;font-weight:600}
${scope} .cu-count{display:inline-flex;align-items:center;color:var(--cu-blue);background:#edf3ff;border-radius:30px;padding:4px 8px;min-height:26px;font-size:13px;font-weight:650;white-space:nowrap}
${scope} .cu-result{display:flex;flex-direction:column;align-items:center;gap:var(--cu-section-gap);text-align:center;padding-top:clamp(32px,9vh,112px);max-width:360px;margin:0 auto;width:100%}
${scope}:is([data-customer-screen=order-detail],[data-customer-screen=delivery-schedule],[data-customer-screen=trade-documents],[data-customer-screen=customer-orders]) button:focus-visible{outline:2px solid var(--cu-blue);outline-offset:2px}
${scope} .cu-result>.cu-facts{width:100%;box-sizing:border-box;text-align:left;background:var(--cu-bg);padding:16px;border-radius:16px}
${scope} .cu-result>.cu-icon{border-radius:50%;padding:18px;background:#ecf2ff;color:var(--cu-blue);margin-bottom:4px}
${scope} .cu-result>.cu-icon svg{width:34px;height:34px}
${scope} .cu-result>h1{font-size:23px;line-height:32px;word-break:keep-all}
${scope} .cu-result p{max-width:265px;margin-bottom:8px;font-size:15px;line-height:23px}
${scope} .cu-label{display:flex;flex-direction:column;gap:var(--cu-control-gap);font-size:14px;font-weight:600}
${scope} .cu-field{appearance:none;box-sizing:border-box;background:#f1f4f8;display:block;width:100%;min-height:54px;border:1px solid transparent;border-radius:14px;color:inherit;font:inherit;letter-spacing:inherit;line-height:24px;font-size:16px;font-weight:500;padding:12px 16px;resize:vertical}
${scope} .cu-field:focus{border-color:var(--cu-blue);outline:0;background:#fff;box-shadow:inset 0 0 0 1px var(--cu-blue)}
${scope} .cu-field[aria-invalid=true]{border-color:#c13145}
${scope} :is(.cu-error,p[role=alert]){color:#ba263c;font-weight:500}
${scope} .cu-picks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--cu-control-gap)}
${scope} .cu-picks .btn{min-width:0;border:1px solid transparent;line-height:22px;padding:8px 4px;font-size:15px;word-break:keep-all}
${scope} .cu-picks .btn[aria-pressed=true]{color:white;background:var(--cu-blue);border-color:var(--cu-blue)}
${scope} .cu-slots{grid-template-columns:repeat(2,minmax(0,1fr))}
${scope} .cu-none{grid-column:1/-1;text-align:center}
${scope} :is(.cu-stack,.cu-group)>h2+.cu-picks{margin-top:-8px}
${scope} .cu-stack .cu-request{margin-top:-4px}
${scope} .cu-calendar{border:1px solid var(--cu-line);border-radius:20px;padding:8px;min-width:0}
${scope} .cu-month .cu-count::before{content:"";display:inline-block;vertical-align:middle;width:5px;height:5px;border-radius:50%;background:currentColor;margin-inline-end:4px}
${scope} .cu-month .cu-bar{flex-wrap:wrap;justify-content:center}
${scope} .cu-month h2{white-space:nowrap}
${scope} .cu-month button{flex:none;width:44px;height:44px;font-weight:500;font-size:26px;line-height:28px}
${scope} .cu-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));align-items:center;justify-items:center;row-gap:4px}
${scope} .cu-days .cu-weekday{color:var(--cu-gray);font-size:13px;line-height:32px}
${scope} .cu-days button{color:#364357;font-size:14px;font-weight:500;line-height:20px;width:min(100%,44px);min-width:0;position:relative;min-height:40px}
${scope} .cu-days :nth-child(7n+1){color:#c34552}
${scope} .cu-days button.cu-scheduled{color:var(--cu-blue);font-weight:700;background:#edf3ff}
${scope} .cu-days button.cu-scheduled:after{content:'';position:absolute;bottom:4px;left:50%;transform:translateX(-50%);border-radius:50%;width:5px;height:5px;background:currentColor}
${scope} .cu-days button[aria-pressed=true]{background:#315de6;color:#fff}
${scope} .cu-shipment{background:#f4f7fb;flex-direction:column;align-items:stretch;padding:16px;gap:8px;text-align:left;border-radius:16px;color:inherit}
/* Give the floating member button its own lane beside the last actions.
   The page already reserves scroll padding for the same button. */
#order-single[data-member-tools] ${scope}[data-customer-screen=trade-documents] :is(.cu-edit,.cu-print-actions),
#order-single[data-member-tools] ${scope}[data-customer-screen=delivery-schedule] :is(.cu-calendar+.cu-stack>button,.cu-stack>.cu-group+.cu-group,.cu-edit>.cu-plain),
#order-single[data-member-tools] ${scope}:is([data-customer-screen=delivery-schedule],[data-customer-screen=consultation]) .cu-request>.btn{margin-inline-end:64px;width:auto}
@media(max-height:680px){
 #order-single[data-member-tools] ${scope}:is([data-customer-screen=delivery-schedule],[data-customer-screen=order-detail]) .cu-columns .cu-facts,
 #order-single[data-member-tools] ${scope}[data-customer-screen=trade-documents] .cu-paper>p:last-child,
 #order-single[data-member-tools] ${scope}[data-customer-screen=customer-orders] :is(.cu-actions,.cu-edit>.btn){margin-inline-end:64px;width:auto}
 #order-single[data-member-tools] ${scope} .cu-result>.cu-facts+.btn{width:calc(100% - 64px);align-self:flex-start}
}
${scope} .cu-shipment strong{font-weight:700;font-size:17px}
${scope} .cu-shipment .cu-note{font-weight:450}
${scope} .cu-link{font-weight:650;color:var(--cu-blue);font-size:14px}
${scope} .cu-paper{background:#fff;border:1px solid var(--cu-line);padding:16px;border-radius:18px;box-shadow:0 5px 16px rgba(30,54,90,.04)}
${scope} .cu-paper h2{font-size:22px;line-height:32px}
${scope} .cu-paper .cu-facts{padding:16px 0;border-block:1px dashed #d4dce9;margin:8px 0}
${scope} .cu-paper .cu-icon{background:#eef3ff;color:var(--cu-blue);padding:9px;border-radius:12px}
${scope} .cu-sum strong{font-weight:750;font-size:23px;color:var(--cu-blue);letter-spacing:-.04em}
${scope} .cu-paper>p:last-child{font-size:13px}
${scope}.cu-library .page-title{margin-bottom:0;flex-wrap:wrap;gap:var(--cu-control-gap)}
${scope}.cu-library .research-merchant-actions button{font-size:14px}
${scope}.cu-library .page-title+.cu-note{margin-top:-16px}
${scope}.cu-library [data-purchase-operations]{display:flex;flex-direction:column;border:0;padding:0;margin:0;gap:24px;box-shadow:none}
${scope}.cu-library [data-order-form]{display:flex;flex-direction:column;gap:var(--cu-section-gap)}
${scope}.cu-library .order-toolbar-trigger{min-height:56px;height:auto;width:100%;padding:12px 16px;border-radius:14px;text-align:left}
#customer-order-documents{font-family:var(--font,Pretendard,-apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans KR",sans-serif)}
${scope}.cu-library .ui-quantity-label,#customer-order-documents [role=option]>span{min-width:0;white-space:normal;overflow-wrap:anywhere;word-break:keep-all;line-height:20px}
${scope}.cu-library [data-order-form] .mf-actions{margin:0}
${scope}.cu-library [data-order-documents]{background:#f4f7fb;padding:16px;border-radius:16px;display:grid;gap:var(--cu-section-gap)}
${scope}.cu-library [data-order-documents] button{background:white}
${scope} :is([data-order-documents],.cu-request,.cu-actions,.cu-field){scroll-margin-bottom:calc(82px + env(safe-area-inset-bottom))}
${scope}.cu-history .cu-tray i{pointer-events:none}
${scope}.cu-library .cu-group .cu-actions button{padding-inline:8px}
${scope}.cu-history .research-merchant-actions{margin:0}
${scope}.cu-history .research-merchant-actions button{padding:8px;min-height:46px;font-size:14px}
${scope}.cu-history [data-purchase-operations]{border:0;padding:0;margin:0;display:flex;flex-direction:column;gap:16px;box-shadow:none}
${scope}.cu-history .cu-tabs{display:flex;gap:var(--cu-control-gap);flex-wrap:wrap;align-items:center}
${scope}.cu-history .cu-tabs button{border-radius:24px;background:var(--cu-bg);color:#4c5b72;min-height:38px;font-size:14px;flex:1 0 auto;padding:4px 8px;white-space:nowrap}
${scope}.cu-history .cu-tabs button[aria-pressed=true]{background:#244fd2;color:white}
${scope}.cu-history .cu-rows{display:grid;gap:var(--cu-section-gap)}
${scope}.cu-history .cu-order{border:1px solid var(--cu-line);border-radius:18px;padding:16px;display:grid;gap:var(--cu-section-gap);min-width:0}
${scope}.cu-history .cu-order-open{display:grid;gap:var(--cu-section-gap);padding:0;text-align:left;color:inherit;justify-content:stretch}
${scope}.cu-history .cu-order-open:hover{background:none}
${scope}.cu-history .cu-order-open :is(.cu-product,.cu-note){font-size:14px;font-weight:500}
${scope}.cu-history .cu-order-line{display:flex;align-items:center;justify-content:space-between;gap:12px;min-width:0}
${scope}.cu-history .cu-order-line::after{content:'';flex:none;border-width:1.7px 1.7px 0 0;border-style:solid;border-color:#8591a1;width:7px;height:7px;transform:rotate(45deg);margin-left:-4px}
${scope}.cu-history .cu-order-line>strong{font-weight:700;font-size:16px}
${scope}.cu-history .cu-product{display:grid;gap:4px;flex:1 1 auto}
${scope}.cu-history .cu-product strong{font-size:16px;line-height:22px;color:#1c273b}
${scope}.cu-history .cu-product .cu-note{font-size:13px}
${scope}.cu-history .cu-tray{position:relative;isolation:isolate;transform:rotate(-8deg);display:grid;grid-template-columns:repeat(3,13px);grid-template-rows:repeat(2,12px);margin:0 4px 6px 2px}
${scope}.cu-history .cu-tray i{height:17px;width:13px;border-radius:52% 52% 48% 48%/64% 64% 36% 36%;background:radial-gradient(ellipse at 32% 28%,#ffefd3 4%,#f4bb79 52%,#cc7a43 90%);box-shadow:0 2px 4px #71310024}
${scope}.cu-history .cu-tray:after{content:'';position:absolute;inset:80% -2px -7px;border-radius:3px 3px 7px 7px;background:linear-gradient(#9aafe2,#728ac1);box-shadow:0 4px 8px #2339731f}
${scope}.cu-history .cu-order>.cu-actions button{min-height:42px;padding:8px;font-size:14px;border-radius:12px}
${scope}.cu-history .cu-order-owner{background:#f4f7fb;padding:16px;border-radius:14px}
${scope}.cu-history :is([data-order-form],[data-order-documents]){display:grid;gap:16px}
${scope}.cu-history dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:var(--cu-control-gap);font-size:14px}
${scope}.cu-history .cu-order-owner .mf-actions{display:flex;gap:8px;flex-wrap:wrap;margin:0}
${scope}.cu-history .cu-order-owner .btn{min-height:44px;flex-basis:120px;font-size:14px;padding:8px}
${scope}.cu-history .cu-order-owner .btn.secondary{background:white}
${scope}.cu-history .cu-confirm{width:min(360px,calc(100vw - 36px));margin:auto;border:0;border-radius:20px;background:white;padding:24px;color:inherit}
${scope}.cu-history .cu-confirm .cu-note{margin:8px 0 24px}
${scope}.cu-history .cu-confirm::backdrop{background:rgba(24,33,50,.36);backdrop-filter:blur(4px)}
${scope}[data-customer-screen=order-detail] .cu-facts{row-gap:var(--cu-control-gap)}
${scope}[data-customer-screen=delivery-schedule]>.cu-bar{margin-top:-16px}
${scope}.cu-history .cu-order[data-state=RECEIVED] .cu-count{color:#137557;background:#eaf8f1}
${scope}.cu-history .cu-order[data-state=CANCELLED] .cu-count{color:#5c697b;background:#eff1f4}
${scope}.cu-history .cu-order:is([data-state=AWAITING_CASH],[data-state=AWAITING_CARD]) .cu-count{color:#925109;background:#fff3dc}
${scope}.cu-history .cu-order[data-state=CANCELLED] .cu-tray{filter:grayscale(.95)}
${scope}.cu-history .cu-order-open>.cu-order-line,${scope}.cu-history .cu-order-line>*{min-width:0}
${scope}.cu-history .cu-order-line>strong{max-width:45%;word-break:keep-all}
${scope}.cu-page .cu-request [role=alert]{margin:0}
${scope}.cu-page .cu-hero p{margin:0}

@media(max-width:360px){
 ${scope}.cu-history .cu-tabs{gap:4px}
 ${scope}.cu-history .cu-tabs button{padding:4px;font-size:13px}
 ${scope}.cu-history .cu-order{padding:12px}
 ${scope}.cu-history .cu-order-line{gap:8px}
 ${scope}.cu-history .cu-order-line .cu-tray{display:none}
}
@media(max-width:360px){
 ${scope}.cu-page,${scope}.cu-library{padding-inline:16px}
 ${scope} .cu-hero>strong{font-size:21px}
 ${scope} .cu-calendar{padding:4px}
 ${scope} .cu-month{gap:0}
 ${scope} .cu-month .cu-bar{gap:4px}
 ${scope} .cu-month h2{font-size:16px}
}
@media(hover:hover){
 ${scope} .cu-plain:not([aria-pressed=true]):hover{background:#eaf0ff}
 ${scope} .btn.secondary:not([aria-pressed=true]):hover{background:#e6edf8}
}
@media(forced-colors:active){
 ${scope} [aria-pressed=true]{outline:2px solid Highlight}
 ${scope} .cu-progress .passed{color:Highlight}
}
@media print{
 body:has(.customer .cu-paper,.customer [data-order-documents]:not([hidden])) :is(#order-app-header,#order-app-status,.pm-gooey-menu,.cu-print-actions,.cu-edit,.customer>h1,.cu-library>.page-title,.cu-library>.cu-note,.cu-library>.cu-bar,.cu-library [data-order-form],.cu-library button,.cu-library [data-order-documents]>.cu-group,.cu-history .research-merchant-actions,.cu-history .page-title,.cu-history [data-purchase-operations]>.cu-group,.cu-history article:not(:has([data-order-documents]:not([hidden]))),.cu-history button,.cu-history form,.cu-history [data-order-status]){display:none!important}
 ${scope}.cu-page .cu-columns{display:block}
 ${scope} .cu-paper{box-shadow:none}
}
`;

export const consultationSheetCss=`
/* The shared wheel uses 44px rows. Put the selected hour, minute and
   highlight on the same center line within the booking sheet. */
#order-single .research-drawer .functional-drawer .wheel-picker{margin:8px 0 0;height:144px}
#order-single .research-drawer .functional-drawer .wheel-column.r3-wheel{height:100%!important;min-height:0}
#order-single .research-drawer .functional-drawer .wheel-highlight{top:calc(50% - 22px)}
#order-single .research-drawer .functional-drawer .consult-topics{
 display:flex;align-items:center;flex-wrap:wrap;gap:8px;border:0;margin:0;padding:0
}
#order-single .research-drawer .consult-topics legend{font-size:15px;font-weight:650;margin-bottom:8px}
#order-single .research-drawer .consult-topics label.order-choice-row{
 display:inline-flex;align-items:center;justify-content:center;gap:4px;padding:8px;min-height:44px;
 flex:1 1 auto;box-sizing:border-box;margin:0;font-size:14px;line-height:20px;white-space:nowrap;
 border-radius:12px;border:1px solid #e2e8ef;background:white
}
#order-single .research-drawer .consult-topics label:has(input:checked){color:#2854d8;background:#f1f5ff;border-color:#315de6}
#order-single .research-drawer .consult-topics label i{flex:none;width:18px;height:18px}
#order-single .research-drawer .consult-memo{margin-top:16px;font-weight:650;font-size:15px}
#order-single .research-drawer .consult-memo textarea{font-size:16px;min-height:76px;height:80px;line-height:24px;padding:12px 16px}
#order-single .research-drawer .functional-drawer .research-consult-selection{margin:16px 0 0}
#order-single .research-drawer .functional-drawer .consult-ticket:only-child{flex-basis:100%}
#order-single .research-drawer .functional-drawer .consult-ticket{padding:12px 16px;display:flex;align-items:center;justify-content:space-between;gap:8px;border-radius:16px}
#order-single .research-drawer .functional-drawer .consult-ticket>label{margin:0;flex:1;min-width:0;padding:0}
#order-single .research-drawer .functional-drawer .consult-ticket label>span{gap:4px}
#order-single .research-drawer .functional-drawer .consult-ticket .btn.text{padding:8px 4px;min-width:0;min-height:44px;flex:none;width:auto;margin:0;color:#2854d8;font-size:14px}
#order-single .research-drawer .functional-drawer .consult-ticket>[hidden]{display:none!important}
`;
