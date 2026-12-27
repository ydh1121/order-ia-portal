// Scope the IA administrator controls to the mounted page. The buyer, quote,
// supplier, archived documents and account panels have independent geometry.
export const adminStyle=`
#order-app-page[data-admin-workspace]{
  --aw-line:#e4e9ef;--aw-ink:#1a2635;--aw-blue:#2856d8;--aw-bg:#f4f6f9;--aw-control:44px;
  --aw-transition:background-color .16s ease,color .16s ease,border-color .16s ease,box-shadow .16s ease,scale .14s ease
}
#order-app-page[data-admin-workspace] :is(.ops-page.ops-desktop,.qa-admin){min-height:calc(100dvh - 122px);background:var(--aw-bg)}
#order-app-page[data-admin-workspace] :is(.qa-admin-main,.ops-workspace){min-width:0;padding:0;background:var(--aw-bg)}
#order-app-page[data-admin-workspace] :is(.qa-admin-side,.ops-sidebar){align-self:start;position:sticky;top:0;max-height:100dvh;min-height:0;height:calc(100dvh - 122px);padding:0 14px 16px;overflow-y:auto;overflow-x:hidden}
#order-app-page[data-admin-workspace] :is(.qa-admin-brand,.ops-side-brand){display:flex;align-items:center;justify-content:space-between;gap:6px;height:64px;min-height:64px;padding:0 6px;margin:0 0 10px}
#order-app-page[data-admin-workspace] :is(.qa-admin-brand,.ops-side-brand)::before{content:'관리자';font-size:15px;font-weight:700;color:var(--aw-ink)}
#order-app-page[data-admin-workspace] :is(.is-collapsed,.collapsed) :is(.qa-admin-brand,.ops-side-brand)::before{display:none}
#order-app-page[data-admin-workspace] :is(.is-collapsed,.collapsed) :is(.qa-admin-brand,.ops-side-brand){padding:0;justify-content:center}
#order-app-page[data-admin-workspace] :is(.is-collapsed,.collapsed) :is(.qa-admin-brand,.ops-side-brand) :is(.qa-sidebar-toggle,.ops-collapse){visibility:visible;min-width:36px;max-width:none}
#order-app-page[data-admin-workspace] :is(.qa-admin-nav,.ops-sidebar nav){display:flex;flex-direction:column;gap:4px;padding:0}
#order-app-page[data-admin-workspace] :is(.qa-admin-nav-item,.ops-nav){min-height:46px;height:46px;margin:0;gap:9px;font-size:14px;font-weight:550;border-radius:10px}
#order-app-page[data-admin-workspace] :is(.qa-admin-nav-item,.ops-nav)[aria-current=page]{background:#eaf0ff;color:var(--aw-blue);font-weight:700}
#order-app-page[data-admin-workspace] :is(.qa-admin-nav-item,.ops-nav)>span:not(:has(svg)){flex:1;min-width:0;white-space:nowrap;text-align:left}
#order-app-page[data-admin-workspace] .pm-motion-nav[data-pm-compact=true]:not(:has(:is(a,button):is(:hover,:focus-visible)))>.pm-nav-tooltip{visibility:hidden}
@supports (top:anchor(center)){
  #order-app-page[data-admin-workspace] :is(.qa-admin-side,.ops-sidebar):has(.pm-motion-nav[data-pm-compact=true] :is(a,button):is(:hover,:focus-visible)){z-index:2}
  #order-app-page[data-admin-workspace] .pm-motion-nav[data-pm-compact=true]>.pm-nav-indicator{anchor-name:--aw-nav-indicator}
  #order-app-page[data-admin-workspace] .pm-motion-nav[data-pm-compact=true]>.pm-nav-tooltip{position:fixed;position-anchor:--aw-nav-indicator;left:calc(anchor(right) + 20px)!important;top:anchor(center)!important;transform:translateY(-50%);max-width:calc(100vw - 90px);white-space:normal}
}
#order-app-page[data-admin-workspace] .pm-depth[data-open=false]{margin:0}
#order-app-page[data-admin-workspace] .aw-bar{display:flex;align-items:center;gap:12px;min-height:64px;padding:10px 32px;margin:0;background:white;border-bottom:1px solid var(--aw-line);font-size:14px;color:#536379}
#order-app-page[data-admin-workspace] .aw-bar>span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#order-app-page[data-admin-workspace] .aw-bar>button:last-child:not(:first-child){margin-inline-start:auto}
#order-app-page[data-admin-workspace] :is(.ops-content,.qa-admin-main>.aw-body){max-width:1460px;padding:28px 32px 88px;margin:0 auto;min-width:0}
#order-app-page[data-admin-workspace] :is(.qa-admin-heading,.ops-heading){display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;min-height:44px;margin:0 0 20px;padding:0}
#order-app-page[data-admin-workspace] :is(.qa-admin-heading,.ops-heading) h1{font-size:26px;font-weight:740;letter-spacing:-.045em;line-height:1.3;margin:0;color:var(--aw-ink);word-break:keep-all}
#order-app-page[data-admin-workspace] :is(.qa-eyebrow,.ops-eyebrow,.ops-topline,.qa-admin-top){display:none}
#order-app-page[data-admin-workspace] :is(.ops-panel,.qa-quotes-list,.pm-widget){border:1px solid var(--aw-line);border-radius:16px;padding:22px;min-width:0;overflow-wrap:anywhere}
#order-app-page[data-admin-workspace] :is(.ops-panel-heading,.ops-heading,.ops-columns,.ops-review-layout,.ops-form-grid)>*{min-width:0}
#order-app-page[data-admin-workspace] .ops-panel-heading{display:flex;align-items:center;min-height:28px;margin:0 0 16px}
#order-app-page[data-admin-workspace] .ops-panel-heading h2{font-size:17px;line-height:1.45}
#order-app-page[data-admin-workspace] :is(.aw-button,.ops-actions .btn,.ops-heading .btn,.qa-admin-heading .btn,.qa-detail-drawer .btn,.ops-panel .btn,.ops-staff-login .btn,.ops-record-action button,.qa-table-detail,.qa-widget-edit button,.ops-tabs button,.ops-day-options button,.ops-decision-options button,.ops-week button,.aw-grid button,.ops-nav,.qa-admin-nav-item,.ops-link){transition:var(--aw-transition);cursor:pointer;touch-action:manipulation}
#order-app-page[data-admin-workspace] :is(.aw-button,.ops-actions .btn,.ops-heading .btn,.qa-admin-heading .btn,.qa-detail-drawer .btn,.ops-panel .btn,.qa-widget-edit button,.ops-link){display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;min-height:var(--aw-control);height:auto;min-width:0;max-width:100%;padding:10px 16px;gap:6px;border-radius:10px;font:inherit;font-size:14px;font-weight:640;line-height:1.4;word-break:keep-all;white-space:normal}
#order-app-page[data-admin-workspace] :is(.aw-button,.ops-actions .btn.secondary,.ops-heading .btn.secondary,.qa-admin-heading .btn.secondary,.ops-panel .btn.secondary,.ops-link,.qa-widget-edit button){border:1px solid var(--aw-line);background:#fff;color:#374a61}
#order-app-page[data-admin-workspace] .ops-actions{display:flex;align-items:stretch;flex-wrap:wrap;gap:8px}
#order-app-page[data-admin-workspace] :is(.ops-record-action button,.qa-table-detail){display:inline-flex;align-items:center;justify-content:center;min-width:56px;height:36px;min-height:36px;padding:0 12px;background:#eef3ff;color:#284fc7;font-size:13px;font-weight:630;border-radius:9px}
#order-app-page[data-admin-workspace] :is(.ops-badge,.qa-status-tag){display:inline-flex;align-items:center;justify-content:center;padding:4px 9px;min-height:26px;line-height:1.4;font-size:12px;white-space:normal}
#order-app-page[data-admin-workspace] :is(.ops-tabs,.ops-day-options,.ops-decision-options){display:flex;flex-wrap:wrap;gap:6px;overflow:visible;height:auto}
#order-app-page[data-admin-workspace] :is(.ops-tabs,.ops-day-options,.ops-decision-options) button{height:auto;min-height:40px;border-radius:10px;font-weight:600;font-size:13px;padding:8px 12px;color:#55677c}
#order-app-page[data-admin-workspace] :is(.ops-tabs,.ops-day-options,.ops-decision-options) button[aria-pressed=true]{background:#233144;color:white;border-color:#233144}
#order-app-page[data-admin-workspace] :is(.qa-list-tools,.ops-list-tools){display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px;padding:0;margin:0 0 18px}
#order-app-page[data-admin-workspace] :is(.qa-list-tools,.ops-list-tools)>:first-child{flex:1 1 210px;width:auto;min-width:0}
#order-app-page[data-admin-workspace] :is(.qa-list-tools,.ops-list-tools)>:last-child{min-width:135px}
#order-app-page[data-admin-workspace] :is(.qa-list-tools,.ops-list-tools) :is(.order-toolbar-trigger,.order-toolbar-choice,.input-shell,.order-toolbar-field){height:44px;min-height:44px;margin-block:0;border-radius:12px}
#order-app-page[data-admin-workspace] :is(.qa-list-tools,.ops-list-tools) input{min-width:0;height:100%}
#order-app-page[data-admin-workspace] :is(.ops-table,.qa-quote-table) :is(td,th){font-size:13px;vertical-align:middle;overflow-wrap:anywhere}
#order-app-page[data-admin-workspace] :is(.ops-table,.qa-quote-table) th{font-size:12px;color:#52647b}
#order-app-page[data-admin-workspace] :is(.ops-table,.qa-quote-table) tbody tr{transition:background-color .16s ease}
#order-app-page[data-admin-workspace] tr[data-aw-selected]{background:#f2f6ff}
#order-app-page[data-admin-workspace] :is(tr[hidden],.ops-filter-empty[hidden],.aw-grid [hidden],.aw-dialog [hidden],button[hidden],.ops-panel[hidden],.qa-widget-edit [hidden]){display:none!important}
#order-app-page[data-admin-workspace] :is(.aw-bar button,.aw-dialog button){flex-shrink:0}
#order-app-page[data-admin-workspace] .aw-bar .aw-button{font-size:13px;min-height:40px;padding:8px 12px;background:#f3f6fa;border-color:transparent}
#order-app-page[data-admin-workspace] .aw-button svg{width:16px;height:16px;flex:0 0 auto}
#order-app-page[data-admin-workspace] .aw-dialog{position:fixed;inset:0;width:min(780px,calc(100vw - 28px));max-width:100%;max-height:min(84dvh,800px);padding:24px;margin:auto;box-sizing:border-box;border:0;border-radius:22px;background:white;color:var(--aw-ink);box-shadow:0 20px 90px #0b1b3d2e;overscroll-behavior:contain;overflow:auto}
#order-app-page[data-admin-workspace] .aw-dialog::backdrop{background:#0d172951;backdrop-filter:blur(6px)}
#order-app-page[data-admin-workspace] .aw-dialog header{display:flex;align-items:center;justify-content:space-between;margin-bottom:16px}
#order-app-page[data-admin-workspace] .aw-dialog h2{font-size:21px;font-weight:740;line-height:1.4;margin:0}
#order-app-page[data-admin-workspace] .aw-dialog input{box-sizing:border-box;width:100%;height:48px;border:1px solid var(--aw-line);background:var(--aw-bg);padding:0 16px;border-radius:12px;font-size:16px}
#order-app-page[data-admin-workspace] .aw-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:22px 18px;margin-top:20px}
#order-app-page[data-admin-workspace] .aw-grid h3{font-size:13px;margin:0 8px 6px;color:#65748b;font-weight:650;line-height:1.5}
#order-app-page[data-admin-workspace] .aw-grid button{display:flex;width:100%;text-align:left;background:white;border:0;color:var(--aw-ink);border-radius:9px;padding:10px;line-height:1.4;font-size:14px;font-weight:550;min-height:40px}
#order-app-page[data-admin-workspace] .aw-grid button[aria-current=page]{background:#eaf0ff;color:var(--aw-blue);font-weight:700}
#order-app-page[data-admin-workspace] :is(.aw-message,.aw-empty){padding:14px 16px;margin:12px 0 16px;border-radius:12px;background:#edf3ff;color:#2548ad;font-size:14px;line-height:1.55;overflow-wrap:anywhere;white-space:pre-line}
#order-app-page[data-admin-workspace] .aw-empty{text-align:center;background:#f4f6f9;color:#465975}
#order-app-page[data-admin-workspace] .aw-message[data-error]{background:#fff0ed;color:#b42f25}
#order-app-page[data-admin-workspace] .aw-dialog dl>div{display:flex;justify-content:space-between;gap:24px;padding:13px 0;border-bottom:1px solid var(--aw-line);font-size:14px;overflow-wrap:anywhere}
#order-app-page[data-admin-workspace] .aw-dialog dt{color:#637187;flex-shrink:0}
#order-app-page[data-admin-workspace] .aw-dialog dd{margin:0;text-align:right}
#order-app-page[data-admin-workspace] button:disabled{cursor:not-allowed}
#order-app-page[data-admin-workspace] :is(.qa-admin-brand,.ops-side-brand) button{position:static;inset:auto;align-self:center;flex:0 0 36px;margin:0;padding:0;display:grid;place-items:center;width:36px;height:36px}
#order-app-page[data-admin-workspace] .aw-history{padding:16px;border-radius:14px;background:white;margin-top:14px;line-height:1.7;font-size:14px}
#order-app-page[data-admin-workspace] .aw-history summary{cursor:pointer;font-weight:620}
#order-app-page[data-admin-workspace] .aw-dialog textarea{box-sizing:border-box;width:100%;border:1px solid var(--aw-line);border-radius:10px;padding:12px}
#order-app-page[data-admin-workspace] .pm-nav-tooltip:empty{display:none}
#order-app-page[data-admin-workspace] .qa-admin-nav-item{display:flex;align-items:center;justify-content:flex-start;padding-inline:13px}
#order-app-page[data-admin-workspace] .qa-admin-nav-item .pm-nav-tail{margin-left:auto;position:static;flex:none}
#order-app-page[data-admin-workspace] .aw-grid button{padding:8px 10px;min-height:38px}
#order-app-page[data-admin-workspace] .aw-dialog{max-height:min(90dvh,830px)}
#order-app-page[data-admin-workspace] .aw-grid section{min-width:0}
#order-app-page[data-admin-workspace] .aw-dialog button{display:flex}
#order-app-page[data-admin-workspace] .ops-list-tools .ops-select-field{display:flex;flex-direction:column;align-items:stretch;gap:8px}
#order-app-page[data-admin-workspace] .ops-list-tools .ops-select-field .order-toolbar-field{width:100%}
#order-app-page[data-admin-workspace] .ops-list-tools .ops-select-field span:first-child{line-height:1.4}
#order-app-page[data-admin-workspace] .ops-week button[aria-pressed=true]{background:#eaf0ff;color:var(--aw-blue);border-color:#b8c9ff}
@media(hover:hover){
 #order-app-page[data-admin-workspace] :is(.aw-button,.ops-actions .btn,.ops-heading .btn,.ops-panel .btn,.qa-admin-heading .btn,.qa-detail-drawer .btn,.qa-table-detail,.ops-record-action button,.qa-widget-edit button,.ops-tabs button,.ops-day-options button,.ops-decision-options button,.ops-week button,.aw-grid button,.ops-link):not(:disabled,.primary,[aria-pressed=true],[aria-current=page]):hover{background:#e7efff;color:#204bc8;border-color:#cbdcff}
 #order-app-page[data-admin-workspace] :is(.ops-actions,.ops-heading,.ops-panel,.qa-detail-drawer) .btn.primary:not(:disabled):hover{background:#234bd4;box-shadow:0 3px 10px #3456df24}
 #order-app-page[data-admin-workspace] :is(.ops-table,.qa-quote-table) tbody tr:has(button):hover{background:#f5f8ff}
}
#order-app-page[data-admin-workspace] :is(.aw-button,.ops-actions .btn,.ops-heading .btn,.qa-admin-heading .btn,.qa-table-detail,.ops-record-action button,.ops-tabs button,.ops-day-options button,.ops-decision-options button,.aw-grid button):enabled:active{scale:.98}
@media(max-width:900px){
 #order-app-page[data-admin-workspace] .aw-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
 #order-app-page[data-admin-workspace] .aw-bar{padding:8px 16px;min-height:56px;gap:8px;font-size:13px}
 #order-app-page[data-admin-workspace] :is(.ops-content,.qa-admin-main>.aw-body){padding:18px 16px 90px}
 #order-app-page[data-admin-workspace] :is(.ops-panel,.qa-quotes-list,.pm-widget){padding:16px}
 #order-app-page[data-admin-workspace] :is(.qa-admin-heading,.ops-heading) h1{font-size:22px}
 #order-app-page[data-admin-workspace] :is(.ops-tabs,.ops-day-options,.ops-decision-options) button{font-size:13px;padding:8px 10px}
 #order-app-page[data-admin-workspace] :is(.ops-record-action button,.qa-table-detail){min-height:40px}
 #order-app-page[data-admin-workspace] .ops-actions .btn{flex:1 1 auto}
 #order-app-page[data-admin-workspace] :is(.qa-list-tools,.ops-list-tools)>:last-child{flex:1 1 130px}
}
@media(max-width:767px){
 #order-app-page[data-admin-workspace] :is(.qa-admin,.ops-page.ops-desktop){display:block!important;grid-template-columns:minmax(0,1fr)!important;min-width:0;width:100%}
 #order-app-page[data-admin-workspace] :is(.qa-admin-side,.ops-sidebar){display:none!important}
 #order-app-page[data-admin-workspace] :is(.qa-admin-main,.ops-workspace){width:100%;margin:0;min-width:0}
 #order-app-page[data-admin-workspace] :is(.qa-list-tools,.ops-list-tools)>:last-child{width:100%}
 #order-app-page[data-admin-workspace] .qa-admin-heading{justify-content:space-between;text-align:left;align-items:flex-start}
 #order-app-page[data-admin-workspace] .qa-admin-heading .btn{width:100%}
 #order-app-page[data-admin-workspace] .qa-table-wrap{width:100%;overflow:visible}
 #order-app-page[data-admin-workspace] :is(.qa-quote-table,.qa-quote-table tbody){display:block;min-width:0;width:100%}
 #order-app-page[data-admin-workspace] .qa-quote-table thead{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
 #order-app-page[data-admin-workspace] .qa-quote-table tr{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:8px;padding:14px 4px;border-bottom:1px solid var(--aw-line)}
 #order-app-page[data-admin-workspace] .qa-quote-table td{display:block;width:auto;min-width:0;min-height:0;height:auto;padding:0;border:0;white-space:normal}
 #order-app-page[data-admin-workspace] .qa-quote-table td:nth-child(1){grid-area:1/1/2/3;font-weight:650}
 #order-app-page[data-admin-workspace] .qa-quote-table td:nth-child(2){grid-area:2/1/3/2}
 #order-app-page[data-admin-workspace] .qa-quote-table td:nth-child(3){grid-area:2/2/3/3}
 #order-app-page[data-admin-workspace] .qa-quote-table td:nth-child(4){grid-area:2/3/3/4;text-align:right}
 #order-app-page[data-admin-workspace] .qa-quote-table td:nth-child(5){grid-area:3/1/4/2}
 #order-app-page[data-admin-workspace] .qa-quote-table td:nth-child(6){grid-area:3/2/4/4;text-align:right}
 #order-app-page[data-admin-workspace] .qa-quote-table td:nth-child(7){grid-area:1/3/2/4}
}
@media(max-width:580px){
 #order-app-page[data-admin-workspace] .aw-dialog{padding:18px}
 #order-app-page[data-admin-workspace] .aw-grid{grid-template-columns:minmax(0,1fr)}
 #order-app-page[data-admin-workspace] .aw-grid button{min-height:44px}
 #order-app-page[data-admin-workspace] .ops-day-options button{min-width:32px;padding:6px}
 #order-app-page[data-admin-workspace] .ops-day-options{gap:4px}
}
@media(prefers-reduced-motion:reduce){#order-app-page[data-admin-workspace] :is(button,tbody tr){transition:none!important;scale:1!important}}
@media(forced-colors:active){#order-app-page[data-admin-workspace] :is(button[aria-pressed=true],button[aria-current=page]){outline:2px solid Highlight;outline-offset:-2px}}
`;
