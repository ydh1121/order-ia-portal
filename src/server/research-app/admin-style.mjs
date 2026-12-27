// Scope the IA administrator controls to the mounted page. The buyer, quote,
// supplier, archived documents and account panels have independent geometry.
export const adminStyle=`
#order-app-page[data-admin-workspace] :is(.ops-page.ops-desktop,.qa-admin){min-height:calc(100dvh - 122px);background:var(--aw-bg)}
#order-app-page[data-admin-workspace] :is(.qa-admin-main,.ops-workspace){min-width:0;padding:0;background:var(--aw-bg)}
#order-app-page[data-admin-workspace] :is(.qa-admin-side,.ops-sidebar){align-self:start;position:sticky;top:0;max-height:100dvh;min-height:0;height:calc(100dvh - 122px);padding:0 14px 16px;overflow-y:auto;overflow-x:hidden}
#order-app-page[data-admin-workspace] :is(.qa-admin-brand,.ops-side-brand){display:flex;align-items:center;justify-content:space-between;gap:6px;height:64px;min-height:64px;padding:0 6px;margin:0 0 10px}
#order-app-page[data-admin-workspace] :is(.qa-admin-brand,.ops-side-brand)::before{content:'관리자';font-size:15px;font-weight:700;color:var(--aw-ink)}
#order-app-page[data-admin-workspace] :is(.is-collapsed,.collapsed) :is(.qa-admin-brand,.ops-side-brand)::before{display:none}
#order-app-page[data-admin-workspace] :is(.is-collapsed,.collapsed) :is(.qa-admin-brand,.ops-side-brand){padding:0;justify-content:center}
#order-app-page[data-admin-workspace] :is(.is-collapsed,.collapsed) :is(.qa-admin-brand,.ops-side-brand) :is(.qa-sidebar-toggle,.ops-collapse){visibility:visible;min-width:36px;max-width:none}
#order-app-page[data-admin-workspace] :is(.qa-admin-nav,.ops-sidebar nav){display:flex;flex-direction:column;gap:4px;padding:0}
#order-app-page[data-admin-workspace] :is(.qa-admin-nav-item,.ops-nav){min-height:46px;height:46px;margin:0;gap:8px;font-size:14px;font-weight:550;border-radius:10px}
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
#order-app-page[data-admin-workspace] :is(.ops-content,.qa-admin-main>.aw-body){max-width:1460px;padding:24px 32px 88px;margin:0 auto;min-width:0}
#order-app-page[data-admin-workspace] :is(.qa-admin-heading,.ops-heading){display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;min-height:44px;margin:0 0 20px;padding:0}
#order-app-page[data-admin-workspace] :is(.qa-admin-heading,.ops-heading) h1{font-size:26px;font-weight:740;letter-spacing:-.045em;line-height:1.3;margin:0;color:var(--aw-ink);word-break:keep-all}
#order-app-page[data-admin-workspace] :is(.qa-eyebrow,.ops-eyebrow,.ops-topline,.qa-admin-top){display:none}
#order-app-page[data-admin-workspace] :is(.ops-panel,.qa-quotes-list,.pm-widget){border:1px solid var(--aw-line);border-radius:16px;padding:24px;min-width:0;overflow-wrap:anywhere}
#order-app-page[data-admin-workspace] :is(.ops-panel-heading,.ops-heading,.ops-columns,.ops-review-layout,.ops-form-grid)>*{min-width:0}
#order-app-page[data-admin-workspace] .ops-panel-heading{display:flex;align-items:center;min-height:28px;margin:0 0 16px}
#order-app-page[data-admin-workspace] .ops-panel-heading h2{font-size:17px;line-height:1.45}
#order-app-page[data-admin-workspace] :is(.ops-record-action button,.qa-table-detail){display:inline-flex;align-items:center;justify-content:center;min-width:56px;height:36px;min-height:36px;padding:0 12px;background:#eef3ff;color:#284fc7;font-size:13px;font-weight:630;border-radius:9px}
#order-app-page[data-admin-workspace] :is(.ops-badge,.qa-status-tag){display:inline-flex;align-items:center;justify-content:center;padding:4px 8px;min-height:26px;line-height:1.4;font-size:12px;white-space:normal}
#order-app-page[data-admin-workspace] :is(.ops-facts dt,.ops-timeline small,.ops-metric:not(.accent)>span,.ops-metric:not(.accent)>small,.aw-period){color:#52647b;font-size:14px}
#order-app-page[data-admin-workspace] .ops-facts dd{font-size:14px;font-weight:600;color:var(--aw-ink);font-variant-numeric:tabular-nums}
#order-app-page[data-admin-workspace] .ops-badge.neutral{font-size:13px;font-weight:600}
#order-app-page[data-admin-workspace] .ops-badge.warning{color:#97450b}
#order-app-page[data-admin-workspace] :is(.ops-price-hero,.ops-metric) strong[data-aw-unconfirmed]{font-size:22px;font-weight:650}
#order-app-page[data-admin-workspace] .ops-price-hero small{font-size:14px;color:white}
#order-app-page[data-admin-workspace] .ops-table td[data-aw-unconfirmed]{color:#52647b}
#order-app-page:is([data-admin-workspace=admin-access],[data-admin-workspace=admin-team]) .field:has(input[aria-invalid=true]) [data-field-message]:not(:empty){
  display:block!important;position:static!important;clip:auto!important;clip-path:none!important;overflow:visible!important;width:auto!important;height:auto!important;margin:8px 0 0!important;white-space:normal!important;
  font-size:14px;line-height:1.5;color:#ad293d;word-break:keep-all
}
#order-app-page[data-admin-workspace=admin-simulation] .ops-form-grid.four{gap:16px;align-items:start}
#order-app-page[data-admin-workspace=admin-simulation] .ops-form-grid.four label{min-width:0;display:grid;gap:8px;margin:0}
#order-app-page[data-admin-workspace=admin-simulation] .ops-form-grid.four :is(.ops-select-field>span,.aw-compare-label){font-size:14px;line-height:20px;font-weight:600;color:var(--aw-ink)}
#order-app-page[data-admin-workspace=admin-simulation] .ops-form-grid.four :is(select,.input-shell){height:56px;min-height:56px;width:100%;box-sizing:border-box;margin:0}
#order-app-page[data-admin-workspace=admin-simulation] .ops-form-grid.four .float-caption{display:none}
#order-app-page[data-admin-workspace=admin-simulation] .ops-form-grid.four input{padding-block:0;height:100%;font-size:16px}
#order-app-page[data-admin-workspace=receipt] .wf-panel :is(p,.wf-status){word-break:keep-all;overflow-wrap:anywhere}
#order-app-page[data-admin-workspace=admin-payments] .ops-panel .aw-period{margin:0 0 8px;line-height:1.5;word-break:keep-all}
#order-app-page[data-admin-workspace=admin-billing] .wf-panel{padding:24px;margin-block:16px}
#order-app-page[data-admin-workspace=admin-billing] .wf-panel p{margin:8px 0 16px;font-size:15px;word-break:keep-all;overflow-wrap:anywhere}
#order-app-page[data-admin-workspace=admin-billing] .wf-field{gap:8px}
#order-app-page[data-admin-workspace=admin-billing] .wf-form>.wf-status{margin:0}
#order-app-page[data-admin-workspace=admin-billing] .wf-actions{gap:8px;margin-block:16px}
#order-app-page[data-admin-workspace=admin-billing] .wf-amount{min-height:44px}
#order-app-page[data-admin-workspace=admin-billing] .wf-amount::after{content:'원';margin-left:4px;font-size:16px}
#order-app-page[data-admin-workspace=admin-billing] .wf-number-pad button{font-size:18px;font-weight:600}
@media(max-width:600px){
 #order-app-page[data-admin-workspace=admin-billing] .wf-panel{padding:16px;margin:8px 0}
 #order-app-page[data-admin-workspace=admin-billing] .wf-field :is(input,select,textarea){font-size:16px;min-width:0;max-width:100%}
}
#order-app-page[data-admin-workspace] :is(.ops-tabs,.ops-day-options,.ops-decision-options){display:flex;flex-wrap:wrap;gap:8px;overflow:visible;height:auto}
#order-app-page[data-admin-workspace] :is(.ops-tabs,.ops-day-options,.ops-decision-options) button{height:auto;min-height:40px;border-radius:10px;font-weight:600;font-size:13px;padding:8px 12px;color:#55677c}
#order-app-page[data-admin-workspace] :is(.ops-tabs,.ops-day-options,.ops-decision-options) button[aria-pressed=true]{background:#233144;color:white;border-color:#233144}
#order-app-page[data-admin-workspace=admin-negotiations] .ops-decision-options{margin-bottom:16px}
#order-app-page[data-admin-workspace=admin-negotiations] .ops-decision-options button{display:inline-flex;align-items:center;justify-content:center;gap:4px;min-height:44px}
#order-app-page[data-admin-workspace=admin-negotiations] .field:has([name=memo]:disabled){display:none}
@media(max-width:383px){
 #order-app-page[data-admin-workspace=admin-negotiations] .ops-decision-options{display:grid;grid-template-columns:1fr 1fr}
}
#order-app-page[data-admin-workspace] :is(.qa-list-tools,.ops-list-tools){display:flex;flex-wrap:wrap;align-items:flex-end;gap:8px;padding:0;margin:0 0 16px}
#order-app-page[data-admin-workspace] :is(.qa-list-tools,.ops-list-tools)>:first-child{flex:1 1 210px;width:auto;min-width:0}
#order-app-page[data-admin-workspace] :is(.qa-list-tools,.ops-list-tools)>:last-child{min-width:135px}
#order-app-page[data-admin-workspace] :is(.qa-list-tools,.ops-list-tools) :is(.order-toolbar-trigger,.order-toolbar-choice,.input-shell,.order-toolbar-field){height:44px;min-height:44px;margin-block:0;border-radius:12px}
#order-app-page[data-admin-workspace] :is(.qa-list-tools,.ops-list-tools) input{min-width:0;height:100%}
#order-app-page[data-admin-workspace] :is(.ops-table,.qa-quote-table) :is(td,th){font-size:13px;vertical-align:middle;overflow-wrap:anywhere}
#order-app-page[data-admin-workspace] :is(.ops-table,.qa-quote-table) th{font-size:12px;color:#52647b}
#order-app-page[data-admin-workspace] :is(.ops-table,.qa-quote-table) tbody tr{transition:background-color .16s ease}
#order-app-page[data-admin-workspace=admin-quotes] .qa-quote-table td strong{color:var(--aw-ink);font-size:15px;font-weight:700}
#order-app-page[data-admin-workspace=admin-quotes] .qa-quote-table td :is(.muted,.qa-status-tag:not(.pending)){color:#52647b;font-size:13px}
#order-app-page[data-admin-workspace=admin-quotes] .qa-status-tag.pending{color:#8e4a0c;font-size:13px}
#order-app-page[data-admin-workspace] tr[data-aw-selected]{background:#f2f6ff}
#order-app-page[data-admin-workspace] :is(tr[hidden],.ops-filter-empty[hidden],.aw-grid [hidden],.aw-dialog [hidden],button[hidden],.ops-panel[hidden],.qa-widget-edit [hidden]){display:none!important}
#order-app-page[data-admin-workspace] :is(.aw-bar button,.aw-dialog button){flex-shrink:0}
#order-app-page[data-admin-workspace] .aw-bar .aw-button{font-size:13px;min-height:40px;padding:8px 12px;background:#f3f6fa;border-color:transparent}
#order-app-page[data-admin-workspace] .aw-button svg{width:16px;height:16px;flex:0 0 auto}
#order-app-page[data-admin-workspace] .aw-dialog{position:fixed;inset:0;width:min(780px,calc(100vw - 28px));max-width:100%;max-height:min(90dvh,830px);padding:24px;margin:auto;box-sizing:border-box;border:0;border-radius:22px;background:white;color:var(--aw-ink);box-shadow:0 20px 90px #0b1b3d2e;overscroll-behavior:contain;overflow:auto}
#order-app-page[data-admin-workspace] .aw-dialog::backdrop{background:#0d172951;backdrop-filter:blur(6px)}
#order-app-page[data-admin-workspace] .aw-dialog header{display:flex;align-items:center;justify-content:space-between;margin-bottom:16px}
#order-app-page[data-admin-workspace] .aw-dialog h2{font-size:21px;font-weight:740;line-height:1.4;margin:0}
#order-app-page[data-admin-workspace] .aw-dialog input{box-sizing:border-box;width:100%;height:48px;border:1px solid var(--aw-line);background:var(--aw-bg);padding:0 16px;border-radius:12px;font-size:16px}
#order-app-page[data-admin-workspace] .aw-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px 16px;margin-top:16px}
#order-app-page[data-admin-workspace] .aw-grid h3{font-size:13px;margin:0 8px 8px;color:#65748b;font-weight:650;line-height:1.5}
#order-app-page[data-admin-workspace] .aw-grid button{display:flex;width:100%;text-align:left;background:white;border:0;color:var(--aw-ink);border-radius:9px;padding:8px;line-height:1.4;font-size:14px;font-weight:550;min-height:38px}
#order-app-page[data-admin-workspace] .aw-grid button[aria-current=page]{background:#eaf0ff;color:var(--aw-blue);font-weight:700}
#order-app-page[data-admin-workspace] :is(.aw-message,.aw-empty){padding:12px 16px;margin:12px 0 16px;border-radius:12px;background:#edf3ff;color:#2548ad;font-size:14px;line-height:1.55;overflow-wrap:anywhere;white-space:pre-line}
#order-app-page[data-admin-workspace] .aw-empty{text-align:center;background:#f4f6f9;color:#465975}
#order-app-page[data-admin-workspace] .aw-message[data-error]{background:#fff0ed;color:#b42f25}
#order-app-page[data-admin-workspace] .aw-dialog dl>div{display:flex;justify-content:space-between;gap:24px;padding:12px 0;border-bottom:1px solid var(--aw-line);font-size:14px;overflow-wrap:anywhere}
#order-app-page[data-admin-workspace] .aw-dialog dt{color:#637187;flex-shrink:0}
#order-app-page[data-admin-workspace] .aw-dialog dd{margin:0;text-align:right}
#order-app-page[data-admin-workspace] :is(.qa-admin-brand,.ops-side-brand) button{position:static;inset:auto;align-self:center;flex:0 0 36px;margin:0;padding:0;display:grid;place-items:center;width:36px;height:36px}
#order-app-page[data-admin-workspace] .aw-history{padding:16px;border-radius:14px;background:white;margin-top:16px;line-height:1.7;font-size:14px}
#order-app-page[data-admin-workspace] .aw-history summary{cursor:pointer;font-weight:620}
#order-app-page[data-admin-workspace] .aw-dialog textarea{box-sizing:border-box;width:100%;border:1px solid var(--aw-line);border-radius:10px;padding:12px}
#order-app-page[data-admin-workspace] .pm-nav-tooltip:empty{display:none}
#order-app-page[data-admin-workspace] .qa-admin-nav-item{display:flex;align-items:center;justify-content:flex-start;padding-inline:13px}
#order-app-page[data-admin-workspace] .qa-admin-nav-item .pm-nav-tail{margin-left:auto;position:static;flex:none}
#order-app-page[data-admin-workspace] .aw-grid section{min-width:0}
#order-app-page[data-admin-workspace] .aw-dialog button{display:flex}
#order-app-page[data-admin-workspace] .ops-list-tools .ops-select-field{display:flex;flex-direction:column;align-items:stretch;gap:8px}
#order-app-page[data-admin-workspace] .ops-list-tools .ops-select-field .order-toolbar-field{width:100%}
#order-app-page[data-admin-workspace] .ops-list-tools .ops-select-field span:first-child{line-height:1.4}
#order-app-page[data-admin-workspace] .ops-week button[aria-pressed=true]{background:#eaf0ff;color:var(--aw-blue);border-color:#b8c9ff}
@media(hover:hover){
 #order-app-page[data-admin-workspace] :is(.ops-table,.qa-quote-table) tbody tr:has(button):hover{background:#f5f8ff}
}
@media(max-width:900px){
 #order-app-page[data-admin-workspace] .aw-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
 #order-app-page[data-admin-workspace] .aw-bar{padding:8px 16px;min-height:56px;gap:8px;font-size:13px}
 #order-app-page[data-admin-workspace] :is(.ops-content,.qa-admin-main>.aw-body){padding:16px 16px 88px}
 #order-app-page[data-admin-workspace] :is(.ops-panel,.qa-quotes-list,.pm-widget){padding:16px}
 #order-app-page[data-admin-workspace] :is(.qa-admin-heading,.ops-heading) h1{font-size:22px}
 #order-app-page[data-admin-workspace] :is(.ops-tabs,.ops-day-options,.ops-decision-options) button{font-size:13px;padding:8px}
 #order-app-page[data-admin-workspace] :is(.ops-record-action button,.qa-table-detail){min-height:40px}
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
 #order-app-page[data-admin-workspace] .qa-quote-table tr{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:8px;padding:16px 4px;border-bottom:1px solid var(--aw-line)}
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
 #order-app-page[data-admin-workspace] .aw-dialog{padding:16px}
 #order-app-page[data-admin-workspace] .aw-dialog dl{display:block;margin:0}
 #order-app-page[data-admin-workspace] .aw-dialog dl>div{gap:16px}
 #order-app-page[data-admin-workspace] .aw-dialog dd{min-width:0;word-break:keep-all}
 #order-app-page[data-admin-workspace] .aw-grid{grid-template-columns:minmax(0,1fr)}
 #order-app-page[data-admin-workspace] .aw-grid button{min-height:44px}
 #order-app-page[data-admin-workspace] .ops-day-options button{min-width:32px;padding:6px}
 #order-app-page[data-admin-workspace] .ops-day-options{gap:4px}
}
#order-app-page[data-admin-workspace=admin-orders] .ops-table td{padding-block:16px;font-variant-numeric:tabular-nums}
#order-app-page[data-admin-workspace=admin-orders] .ops-table td.ops-primary-cell{font-size:15px;font-weight:700;color:var(--aw-ink)}
#order-app-page[data-admin-workspace=admin-orders] .ops-table td:nth-child(5){font-size:12px;color:#637187}
#order-app-page[data-admin-workspace=admin-orders] .ops-table td:nth-child(3){font-weight:650}
#order-app-page[data-admin-workspace=admin-orders] .ops-facts>div:nth-child(-n+2) dd{font-size:16px;color:var(--aw-ink);font-weight:700}
#order-app-page[data-admin-workspace=admin-orders] :is(.ops-facts dt,.ops-recurring p,.ops-badge.neutral){color:#576579}
#order-app-page[data-admin-workspace=admin-orders] .ops-badge.warning{color:#a4520c}
#order-app-page[data-admin-workspace=admin-orders] .ops-recurring{gap:12px;padding:8px 0}
#order-app-page[data-admin-workspace=admin-orders] .ops-recurring p{margin-top:4px}
#order-app-page[data-admin-workspace=admin-orders] .ops-recurring .ops-badge{margin-left:0}
@container (max-width:760px){
 #order-app-page[data-admin-workspace=admin-orders] .ops-table tr{grid-template-columns:minmax(0,1fr) minmax(84px,max-content) auto;align-items:center;gap:4px 8px;padding:16px 0}
 #order-app-page[data-admin-workspace=admin-orders] .ops-table tr:first-child{padding-top:0}
 #order-app-page[data-admin-workspace=admin-orders] .ops-table tr:last-child{padding-bottom:0}
 #order-app-page[data-admin-workspace=admin-orders] .ops-table td{display:block;grid-column:auto;padding:0;margin:0}
 #order-app-page[data-admin-workspace=admin-orders] .ops-table td:nth-child(3)::before{content:'회당 '}
 #order-app-page[data-admin-workspace=admin-orders] .ops-table td:nth-child(4)::before{content:'다음 납품 '}
 #order-app-page[data-admin-workspace=admin-orders] .ops-table td::before{font-size:12px;color:#576579}
 #order-app-page[data-admin-workspace=admin-orders] .ops-table td:nth-child(5){grid-column:1/3}
 #order-app-page[data-admin-workspace=admin-orders] .ops-table td.ops-record-action{position:static;grid-area:1/3/4/4}
 #order-app-page[data-admin-workspace=admin-orders] .ops-columns>.ops-panel:has(.ops-recurring){order:-1}
}
`;
