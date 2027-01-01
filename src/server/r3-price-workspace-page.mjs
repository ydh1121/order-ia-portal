import {productFontCss} from './product-fonts.mjs';
import {getProductUiBootstrap,catalogBaseCss} from './product-ui/bootstrap.gen.mjs';
import {workspaceSharedCss} from './r3-workspace-theme.mjs';
import {browserFunction} from './browser-source.mjs';
import {installQaSession} from './qa-session-client.mjs';
import {createPriceWorkspaceModel} from './r3-price-workspace-model.mjs';
import {createPriceWorkbookReader} from './r3-price-workspace-xlsx.mjs';
import {importPriceWorkbook} from './r3-price-workspace-import.mjs';
import {mountPriceWorkspace} from './r3-price-workspace-client.mjs';
import {mountPriceWorkspaceTree,priceWorkspaceTreeCss} from './r3-price-workspace-tree.mjs';

export const priceWorkspaceCss=`
.price-workspace{--pw-ink:var(--ink);--pw-muted:var(--muted);--pw-line:var(--line);--pw-blue:var(--blue);--pw-soft:var(--workspace-soft);color:var(--ink);font:15px/1.55 var(--workspace-font);max-width:100%;min-width:0}.price-workspace *{box-sizing:border-box}.price-workspace [hidden]{display:none!important}.price-workspace button,.price-workspace input,.price-workspace select,.price-workspace .pw-button{font:inherit;color:inherit;border:1px solid var(--line);border-radius:12px;background:var(--surface);min-height:40px;padding:8px 11px;max-width:100%}.price-workspace button,.price-workspace .pw-button{cursor:pointer;font-weight:600;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap}.price-workspace button:hover,.price-workspace .pw-button:hover{background:var(--surface);border-color:var(--line)}.price-workspace button:disabled{cursor:default;opacity:.45}@media(forced-colors:none){.price-workspace button:focus-visible,.price-workspace input:focus-visible,.price-workspace select:focus-visible,.price-workspace a:focus-visible,.price-workspace [tabindex]:focus-visible{outline:0}}.price-workspace input,.price-workspace select{min-width:0;width:100%}.price-workspace input[type=number]{font-variant-numeric:tabular-nums;text-align:right;appearance:textfield}.price-workspace input[type=number]::-webkit-inner-spin-button{opacity:1}.price-workspace input[type=checkbox],.price-workspace input[type=radio]{width:18px;min-height:18px;height:18px;accent-color:var(--blue);flex-shrink:0}.price-workspace .pw-primary{background:var(--blue);border-color:var(--blue);color:white}.price-workspace .pw-primary:hover{background:var(--blue)}.price-workspace h2,.price-workspace h3,.price-workspace p{margin:0}.price-workspace h2{font-size:20px;letter-spacing:-.035em}.price-workspace h3{font-size:16px}.price-workspace label{display:grid;gap:5px;min-width:0;font-size:13px;color:var(--workspace-ink-soft)}.price-workspace .pw-check{display:flex;gap:8px;align-items:center;color:var(--ink)}
#pw-notice{padding:0 22px;overflow-wrap:anywhere}#pw-notice:not(:empty){padding:12px 22px;background:var(--workspace-success-bg);border-bottom:1px solid var(--line)}#pw-notice[data-error=true]:not(:empty){background:var(--workspace-error-bg);color:var(--danger)}.pw-layout{display:grid;grid-template-columns:220px minmax(0,1fr);min-height:calc(100vh - 68px);max-width:100%}#pw-nav{min-width:0;border-right:1px solid var(--line);padding:24px 12px;background:var(--paper)}#pw-nav h2{font-size:13px;color:var(--muted);margin:0 12px 14px}#pw-nav ul{list-style:none;margin:0;padding:0}#pw-nav ul ul{padding-left:13px;margin:4px 0 8px 16px}#pw-nav ul ul>li{position:relative}#pw-nav ul ul>li::before{content:"";position:absolute;left:-12px;top:4px;width:9px;height:15px;border-left:1px solid var(--line);border-bottom:1px solid var(--line);pointer-events:none}#pw-nav button{border:0;background:transparent;width:100%;justify-content:flex-start;white-space:normal;text-align:left;min-height:39px;padding:8px 12px}#pw-nav button[aria-current=page]{background:var(--workspace-soft);color:var(--blue)}#pw-nav .pw-main-menu>li{margin-bottom:7px}#pw-main{min-width:0;max-width:100%;background:white}.pw-toolbar{display:flex;flex-wrap:wrap;align-items:end;justify-content:space-between;gap:12px;padding:18px 22px;border-bottom:1px solid var(--line);background:#fff}.pw-date-fields{display:flex;gap:6px;align-items:end;min-width:0}.pw-date-fields label{min-width:64px}.pw-date-fields label:first-child{min-width:88px}.pw-toolbar-actions{display:flex;flex-wrap:wrap;align-items:center;gap:6px;min-width:0}.pw-toolbar-actions .pw-button{font-size:12px}#pw-save-state{font-size:12px;color:var(--muted);padding:0 8px;max-width:180px}.pw-publication{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:10px 22px;border-bottom:1px solid var(--line);color:var(--muted);font-size:12px}.pw-publication button{min-height:30px;padding:4px 8px;font-size:12px}.pw-publication a{color:var(--blue)}.pw-scheduled{color:var(--workspace-warning)}.pw-editor{padding:25px 22px 40px;min-width:0;max-width:100%}.pw-title{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-bottom:22px}.pw-title p{font-size:13px;color:var(--muted);margin-top:5px}.pw-title>div:last-child:not(:first-child){display:flex;gap:6px}.pw-tabs,.pw-chips{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:16px}.pw-tabs>span,.pw-chips>span{font-weight:650;margin-right:9px;color:var(--muted)}.pw-tabs button[aria-pressed=true]{background:var(--workspace-soft);color:var(--blue);border-color:var(--blue)}.pw-chips button{border-radius:24px;min-height:34px;padding:5px 13px;font-weight:500}.pw-chips button[aria-pressed=true]{background:var(--workspace-ink-secondary);color:#fff;border-color:var(--workspace-ink-secondary)}.pw-bulk{display:flex;flex-wrap:wrap;gap:8px;align-items:end;background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:14px;margin:18px 0}.pw-bulk label{max-width:180px;flex:0 1 180px}.pw-bulk label:has(#pw-step){max-width:110px;flex-basis:110px}.pw-bulk label:has(#pw-pg-rate){max-width:130px;flex-basis:130px}.pw-bulk>div{display:flex;gap:3px}.pw-bulk>div button{width:38px;min-height:40px;padding:4px;font-size:18px}.pw-table-heading{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;font-size:12px;color:var(--muted);margin:18px 0 9px}.pw-table-heading>div{display:flex;flex-wrap:wrap;gap:6px}.pw-table-scroll{overflow:auto;max-width:100%;min-width:0;border:1px solid var(--line);border-radius:10px;overscroll-behavior-inline:contain}.price-workspace table{border-collapse:separate;border-spacing:0;width:max-content;min-width:0;table-layout:fixed}.price-workspace th,.price-workspace td{border-right:1px solid var(--line);border-bottom:1px solid var(--line);padding:9px;vertical-align:middle;min-width:96px;text-align:right;overflow-wrap:anywhere}.price-workspace tr>:last-child{border-right:0}.price-workspace tbody tr:last-child>*{border-bottom:0}.price-workspace thead th{background:var(--workspace-faint);font-size:12px;color:var(--muted);text-align:center;font-weight:650;position:sticky;top:0;z-index:2}.price-workspace tbody th{background:var(--workspace-faint);font-size:12px;font-weight:550}.price-workspace tbody tr:hover td{background:var(--workspace-faint)}.pw-cost-table td{width:104px;min-width:104px;max-width:104px;padding:7px}.pw-cost-table td input{width:90px;min-height:36px;padding:6px 7px;border-color:var(--line)}.pw-cost-table td output{font-size:11px;color:var(--muted);display:block;text-align:right;margin:4px 2px 0;white-space:nowrap}.pw-cost-table .pw-range-col,.pw-cost-table tbody th{width:216px;min-width:216px;max-width:216px}.pw-cost-table .pw-action-col{min-width:66px;width:66px}.pw-range{display:flex;align-items:center;gap:4px}.pw-range input{width:78px;min-height:36px;padding:6px}.pw-range>span{flex-shrink:0;color:var(--muted)}.pw-cost-table td:last-child{min-width:66px;width:66px;padding:5px}.pw-cost-table td:last-child button{font-size:11px;padding:5px 8px;min-height:32px}.pw-hint{font-size:12px;color:var(--muted);margin-top:12px!important;max-width:900px}.pw-inline{display:flex;gap:14px;flex-wrap:wrap;align-items:center;margin:14px 0}.pw-inline label{max-width:280px}.pw-inline>span{font-size:12px;color:var(--muted)}.pw-grade-name{display:flex;gap:3px;align-items:center;justify-content:space-between}.pw-grade-name button:first-child{border:0;background:transparent}.price-workspace .pw-icon{min-height:30px;width:28px;padding:3px;border:0;color:var(--muted)}.pw-class-table th{min-width:120px}.pw-class-table .pw-grade-col{min-width:145px}.pw-class-table th[draggable=true]{cursor:grab}.pw-class-table th[draggable=true] button{border:0;background:transparent}.pw-class-table td{min-width:120px;width:120px;text-align:center;height:65px}.pw-class-table td input{width:102px}.pw-class-table td.pw-inactive{background:var(--surface);color:var(--workspace-quiet)}.pw-class-table td.pw-inactive::after{content:"미사용";display:block;font-size:11px}.pw-pack-cell{width:100%;border:0!important;background:transparent!important}.pw-selectable{user-select:none;-webkit-user-select:none}.pw-selectable td[role=button]{cursor:pointer;touch-action:pan-x pan-y}.pw-selectable td.pw-selected{background:var(--workspace-soft)!important;box-shadow:inset 0 0 0 2px var(--blue)}.pw-selectable td>strong{font-size:13px;font-weight:600}.pw-selecting td{touch-action:none!important}.pw-cell-carriers{display:flex;flex-direction:column;gap:3px;margin-top:6px}.pw-cell-carriers span{background:var(--surface);font-size:11px;border-radius:4px;padding:2px 4px}.pw-cell-carriers small{font-size:11px;color:var(--workspace-quiet)}.pw-delivery-tools{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:14px 0}.pw-carrier-buttons{display:flex;flex-wrap:wrap;gap:6px;flex:1}.pw-delivery-tools>span{font-size:12px;color:var(--muted)}.pw-product-table th,.pw-product-table td{min-width:110px}.pw-product-table tbody th{min-width:180px;text-align:left}.pw-product-table td:nth-child(2){min-width:190px}.pw-product-table td:nth-child(5){min-width:180px}.pw-product-table label{display:flex;align-items:center;gap:6px}.pw-product-table td button{min-height:30px;margin-top:5px;font-size:12px;padding:4px 7px}.pw-product-table td:last-child{white-space:nowrap}.pw-product-table td input[type=number]{width:130px}.pw-empty{padding:50px 25px;border:1px dashed var(--line);border-radius:12px;text-align:center;background:var(--workspace-faint);color:var(--muted);width:100%;min-width:0}.pw-empty p{margin:8px 0 18px}.pw-empty.small{padding:30px 20px}.pw-text-link{display:inline-block;color:var(--blue);margin-top:22px}.pw-carrier-form{display:grid;grid-template-columns:repeat(2,minmax(0,280px));gap:18px;margin:24px 0}.pw-carrier-form .pw-wide{grid-column:1/-1}.pw-official{margin-top:16px}.pw-official summary{cursor:pointer;min-height:42px;font-weight:600}.pw-official th,.pw-official td{white-space:pre-wrap;min-width:130px;max-width:350px;text-align:left}.pw-folders{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px}.pw-folders>button{display:flex;flex-direction:column;align-items:flex-start;min-height:135px;white-space:normal;padding:20px;border-radius:12px}.pw-folders>button>span{font-size:30px;color:var(--muted);line-height:1}.pw-folders>button strong{font-size:16px}.pw-folders>button small{font-weight:400;color:var(--muted)}.pw-folders>.pw-empty{grid-column:1/-1}
.pw-dialog{font:inherit;color:var(--ink);border:0;border-radius:0;max-width:calc(100vw - 32px);max-height:92dvh;padding:0;box-shadow:none;background:transparent;overflow:visible}.pw-dialog header h2{font-size:var(--type-subhead)}.pw-dialog-body{display:grid;gap:var(--ui-field-nested-gap);min-width:0}.pw-dialog-body p{color:var(--muted)}.pw-dialog-error{display:block;color:var(--danger);padding:0 22px 12px}.pw-dialog-error:empty{display:none}.pw-dialog pre{font-size:11px;overflow:auto;max-height:200px;background:var(--workspace-faint);padding:10px}.pw-form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.pw-apply-choice{display:flex;gap:20px;flex-wrap:wrap}.pw-wheels{display:grid;grid-template-columns:1.3fr repeat(4,1fr);gap:7px}.pw-wheels:has(label:nth-child(3):last-child){grid-template-columns:1.3fr 1fr 1fr}.pw-wheels label{min-width:0!important}.pw-wheel::-webkit-scrollbar{display:none}.pw-wheel{scrollbar-width:none;height:170px;overflow-y:auto;scroll-snap-type:y mandatory;border-color:var(--line)!important;padding:0!important;background:linear-gradient(var(--surface),#fff 35%,#fff 65%,var(--surface))!important;text-align:center}.pw-wheel option{padding:10px 3px;scroll-snap-align:center;font-variant-numeric:tabular-nums;line-height:24px}.pw-schedule p{margin-bottom:10px}.pw-bubble{position:fixed;z-index:50;width:182px;display:grid;gap:3px;background:white;border:1px solid var(--line);border-radius:10px;padding:5px;box-shadow:0 9px 30px #11182730}.pw-bubble button{border:0;text-align:left;justify-content:flex-start;min-height:36px}
@media(max-width:1000px){.pw-layout{grid-template-columns:185px minmax(0,1fr)}.pw-toolbar,.pw-editor{padding-left:16px;padding-right:16px}.pw-toolbar-actions{width:100%}.pw-bulk{padding:10px}.pw-bulk label{flex-basis:150px;max-width:150px}}@media(max-width:680px){.pw-layout{display:block}#pw-nav{padding:12px;border-right:0;border-bottom:1px solid var(--line)}#pw-nav h2{display:none}#pw-nav .pw-main-menu{display:flex;gap:5px;flex-wrap:wrap}#pw-nav .pw-main-menu>li{margin:0}#pw-nav .pw-main-menu>li:first-child{flex-basis:100%}#pw-nav .pw-main-menu>li:first-child>button{width:auto}#pw-nav .pw-main-menu>li:first-child>ul{display:flex;flex-wrap:wrap;gap:4px;border-left:0;margin:4px 0;padding:0}#pw-nav .pw-main-menu>li:first-child>ul>li{min-width:0}#pw-nav .pw-main-menu>li:first-child>ul ul{max-height:190px;overflow:auto}#pw-nav .pw-main-menu>li>button{min-height:38px;background:var(--surface)}#pw-nav button{font-size:13px}.pw-toolbar{padding:14px 12px;gap:10px}.pw-toolbar-actions{gap:5px}.pw-toolbar-actions button,.pw-toolbar-actions .pw-button{font-size:12px;min-height:38px;padding:7px 9px}#pw-save-state{order:2;max-width:none;flex-basis:100%;padding:2px 0}.pw-editor{padding:20px 12px 30px}.pw-title{margin-bottom:17px}.pw-title h2{font-size:20px}.pw-title p{font-size:12px}.pw-tabs{gap:4px}.pw-tabs>span{flex-basis:100%;font-size:12px}.pw-tabs button{padding:6px 10px;min-height:38px}.pw-chips{gap:4px}.pw-chips>span{flex-basis:100%;font-size:12px}.pw-bulk{gap:7px}.pw-bulk label{flex:1 1 130px;max-width:calc(100% - 95px)}.pw-bulk label:has(#pw-step),.pw-bulk label:has(#pw-pg-rate){max-width:none;flex-basis:110px}.pw-bulk>button{font-size:12px}.pw-table-scroll{border-radius:8px}.pw-cost-table .pw-range-col,.pw-cost-table tbody th{min-width:192px;width:192px;max-width:192px}.pw-range input{width:66px}.pw-carrier-form{grid-template-columns:minmax(0,1fr);gap:14px}.pw-form-grid{gap:10px}.pw-delivery-tools>button{font-size:12px}.pw-carrier-buttons{flex-basis:100%}.pw-dialog{max-width:calc(100vw - 32px);max-height:92dvh;border-radius:0}.pw-wheels{gap:3px}.pw-wheel option{padding:10px 1px}.pw-folders{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}}

.price-workspace input:not([type=checkbox]):not([type=radio]),.price-workspace select{border:1.5px solid transparent;background:var(--surface);border-radius:12px}.price-workspace input:focus,.price-workspace select:focus{border-color:var(--blue);background:var(--paper)}.price-workspace .pw-cost-table td input{border-color:transparent}.pw-dialog form{margin:0}.pw-dialog header,.pw-dialog footer{border:0}.pw-dialog .pw-dialog-body{overflow-y:auto;overscroll-behavior:contain;min-height:0}.price-workspace .pw-dialog footer>button{flex:1;white-space:normal;min-height:44px}.price-workspace .pw-dialog header>[data-close]{border:0;background:transparent}.price-workspace .pw-dialog h2{overflow-wrap:anywhere}.pw-dialog-error{flex:none}.pw-dialog header,.pw-dialog footer{flex:none}
.pw-consumer-tools>span{font-size:13px;font-weight:600;padding:10px 4px}.pw-consumer-cell{min-width:190px!important;white-space:nowrap}.pw-consumer-cell>input[type=checkbox]{margin-right:10px;vertical-align:middle}.pw-consumer-cell.pw-selected{background:var(--workspace-soft)!important;box-shadow:inset 0 0 0 2px var(--blue)}@media(forced-colors:none){.pw-consumer-cell:focus-visible{outline:0}}.pw-product-table td small{display:block;font-size:12px;color:var(--muted);margin:5px 0}.pw-product-table td select{max-width:190px;margin-top:8px}.pw-product-table th label{justify-content:center}.pw-delivery-rules{margin:0 0 30px;padding-bottom:22px;border-bottom:1px solid var(--line)}.pw-delivery-rules h3{font-size:16px;margin:0 0 6px;color:var(--ink)}.pw-delivery-table th,.pw-delivery-table td{min-width:150px;text-align:left}.pw-delivery-table td:nth-child(2){min-width:230px}.pw-delivery-table td:last-child{white-space:nowrap}.pw-delivery-table small{display:block;font-size:11px;color:var(--muted);margin-top:4px}.pw-delivery-conversion{display:block;padding:12px;background:var(--workspace-soft);color:var(--ink);border-radius:12px;font-size:14px;margin-top:14px}.pw-delivery-scope{margin-top:16px}.pw-delivery-scope summary{min-height:44px;cursor:pointer;padding:10px 0}.pw-markup-skipped{font-size:13px;color:var(--muted)}.pw-markup-skipped h3{font-size:14px;margin:16px 0 8px}.pw-markup-skipped ul{padding-left:20px}.pw-markup-skipped li{margin:4px 0}@media(max-width:680px){.pw-consumer-tools>span{flex-basis:100%;padding:0}.pw-consumer-tools>button{flex:1}.pw-delivery-rules .pw-table-heading>button{width:100%}.pw-delivery-rules .pw-table-heading>div{display:block}}

.price-workspace .pw-mobile{display:none}
.pw-files{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-left:auto}
.price-workspace .pw-cost-cell input[aria-invalid=true]{border-color:var(--danger)}
.price-workspace .pw-load-error{width:auto;margin:16px;padding:24px 16px;word-break:keep-all;color:var(--ink)}
.price-workspace .pw-load-error p{margin:8px 0 16px;font-size:15px;line-height:1.5}
.price-workspace .pw-load-error button{min-height:44px;padding:8px 16px}
#pw-cost-error{display:block;max-width:16em;margin-top:4px;white-space:normal;word-break:keep-all;overflow-wrap:anywhere;font-size:14px;line-height:1.4;color:var(--danger)}
.pw-files .pw-button{font-size:12px}
@media(max-width:860px){
  .pw-page-header{min-height:52px;padding:4px 14px}
  .price-workspace{--pw-bar:64px;--pw-lookup:58px;--pw-pad:clamp(10px,3vw,18px)}
  .price-workspace .pw-mobile{display:block}
  .price-workspace .pw-wide-label{display:none}
  .price-workspace :is(button,.pw-button,input:not([type=checkbox],[type=radio]),select){min-height:44px;scroll-margin-top:calc(var(--pw-bar) + 10px)}
  .price-workspace input:not([type=checkbox],[type=radio]),.price-workspace select{font-size:16px;color:var(--ink);padding:6px 8px}
  .price-workspace input[type=number]::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
  .price-workspace button,.price-workspace .pw-button{font-size:13px;white-space:normal;overflow-wrap:anywhere;line-height:1.35;padding:6px 9px}
  .price-workspace .pw-layout{display:block}
  #pw-nav{padding:6px var(--pw-pad);border:0;border-bottom:1px solid var(--line)}
  #pw-nav h2{display:none}
  #pw-nav .pw-main-menu{display:grid;grid-template-columns:1fr 1fr 1fr 1.6fr;gap:4px}
  #pw-nav .pw-main-menu>li{display:contents}
  #pw-nav .pw-main-menu>li>button{justify-content:center;text-align:center;width:100%;font-size:13px;min-height:44px;padding:4px 2px;word-break:keep-all}
  #pw-nav .pw-main-menu>li:first-child>button{width:100%}
  #pw-nav .pw-main-menu>li:first-child>ul{display:flex;flex-wrap:wrap;grid-row:2;grid-column:1/-1;gap:4px;margin:0;padding:0}
  #pw-nav .pw-main-menu>li:first-child>button:not([aria-current=page])+ul{display:none}
  #pw-nav .pw-main-menu>li:first-child>ul>li::before{display:none}
  #pw-nav .pw-main-menu>li:first-child>ul>li>button{min-height:44px;width:auto;padding:4px 10px;font-size:13px}
  #pw-nav .pw-main-menu>li:first-child>ul>li>ul{max-height:190px;overflow:auto}
  #pw-nav .pw-main-menu>li:first-child>ul>li>ul:empty{display:none}
  #pw-nav .pw-main-menu>li:first-child>ul>li:first-child>button::before{content:"";border-left:1px solid var(--line);border-bottom:1px solid var(--line);width:9px;height:10px;margin-right:3px;transform:translateY(-3px)}
  .pw-controls{display:flex;flex-direction:column;position:sticky;top:0;z-index:6;max-height:70dvh;overflow:auto;background:var(--paper)}
  .pw-cost-title{scroll-margin-top:calc(var(--pw-bar) + 8px)}
  .pw-toolbar{display:contents}
  .pw-toolbar-actions{order:-1;display:flex;flex-wrap:nowrap;gap:5px;justify-content:space-between;position:sticky;top:0;z-index:6;min-height:var(--pw-bar);padding:6px var(--pw-pad);border-bottom:1px solid var(--line);background:var(--paper)}
  .pw-toolbar-actions button{font-size:14px;min-width:52px;flex-shrink:0}
  .price-workspace .pw-toggle{display:inline-flex;gap:6px;justify-content:space-between;align-items:center;font-size:13px}
  .pw-toggle::after{content:"";display:block;border:solid currentColor;border-width:0 1.5px 1.5px 0;width:6px;height:6px;transform:translateY(-2px) rotate(45deg);margin:0 3px}
  .pw-toggle[aria-expanded=true]::after{transform:translateY(2px) rotate(225deg)}
  .pw-toolbar-actions [data-action=tools]{text-align:left;padding:5px 8px;line-height:1.4;font-variant-numeric:tabular-nums}
  .pw-toolbar-actions small{display:block;color:var(--muted);font-size:11px;font-weight:500}
  #pw-save-state{font-size:12px;order:0;flex:1;max-width:none;min-width:0;overflow-wrap:anywhere;line-height:1.4;text-align:center;padding:0;word-break:keep-all}
  .pw-toolbar[data-open=false] :is(.pw-toolbar-date,.pw-files),.pw-toolbar[data-open=false]+.pw-publication{display:none}
  .pw-toolbar-date,.pw-files,.pw-publication{margin:0;padding:6px var(--pw-pad)}
  .pw-toolbar-date .pw-date-fields label{flex:1;min-width:0}
  .pw-toolbar-date .pw-date-fields label:first-child{flex:1.4}
  .pw-toolbar-date select{padding-right:23px}
  .pw-files{display:grid;grid-template-columns:1fr 1.5fr 1fr}
  .pw-files .pw-button,.pw-files button{font-size:13px;padding:4px;text-align:center;word-break:keep-all}
  .pw-publication{padding-bottom:10px;overflow-wrap:anywhere}
  .pw-editor{padding:12px var(--pw-pad) 32px}
  .pw-cost-title{margin:0 0 8px;gap:4px}
  .pw-cost-title h2{font-size:18px}
  .pw-cost-title p{display:none}
  .pw-editor :is(.pw-tabs,.pw-chips){gap:4px;margin-bottom:8px}
  .pw-editor :is(.pw-tabs,.pw-chips)>span{flex:0 0 50px;margin-right:1px;font-size:12px}
  .pw-editor :is(.pw-tabs,.pw-chips)>button{min-width:44px;min-height:44px;padding:6px}
  .price-workspace [data-action=bulk-tools]{width:100%;margin-top:2px;padding:8px 12px}
  .price-workspace [data-action=bulk-tools][aria-expanded=false]+.pw-bulk-area{display:none}
  .pw-bulk-area p{font-size:13px;margin:12px 0 0;color:var(--muted)}
  .pw-bulk-area .pw-bulk{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px 6px;padding:10px;margin:8px 0;background:var(--workspace-faint)}
  .pw-bulk-area .pw-bulk label{max-width:none}
  .pw-bulk-area .pw-bulk input,.pw-bulk-area .pw-bulk select{background:var(--paper);border-color:var(--line)}
  .pw-bulk-area .pw-bulk>div{gap:6px;justify-content:end}
  .pw-bulk-area .pw-bulk>div button{width:44px;min-height:44px;font-size:19px}
  .pw-bulk-area .pw-bulk label:has(#pw-step){grid-column:1/-1;max-width:none}
  .pw-bulk-area .pw-bulk label:has(#pw-pg-rate){max-width:none}
  .pw-bulk-area .pw-bulk>[data-action=pg]{max-width:110px;word-break:keep-all}
  .pw-cost-heading{position:sticky;top:var(--pw-bar);z-index:4;margin:4px 0 0;min-height:var(--pw-lookup);background:var(--paper);padding:6px 0;display:grid;grid-template-columns:minmax(0,1fr) minmax(100px,32%) auto;gap:6px}
  .pw-cost-heading .pw-scope{background:transparent;border:0;color:var(--ink);font-size:13px;text-align:left;line-height:1.35;padding:0;min-width:0}
  .pw-scope span,.pw-scope small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .pw-scope small{font-weight:500;font-size:12px;color:var(--muted)}
  .price-workspace #pw-jump{display:flex;align-items:center;justify-content:space-between;padding:6px 8px;white-space:nowrap}
  .pw-cost-heading [data-action=add-range]{color:var(--ink)}
  .pw-cost-heading button{padding:6px 8px;font-size:13px}
  .pw-cost-scroll{border:0;border-radius:0;overflow:visible}
  .price-workspace .pw-cost-table,.pw-cost-table tbody{display:block;width:100%;min-width:0}
  .pw-cost-table thead{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
  .pw-cost-table tbody tr{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));margin:0 0 16px;border:1px solid var(--line);border-radius:14px;overflow:hidden}
  .pw-cost-table tbody tr,.price-workspace .pw-cost-table input{scroll-margin-top:calc(var(--pw-bar) + var(--pw-lookup) + 6px)}
  .price-workspace .pw-cost-table tbody tr>:is(th,td){min-width:0;width:auto;max-width:none;border:0;padding:8px;display:flex;flex-direction:column;justify-content:end;align-items:stretch;text-align:left}
  .price-workspace .pw-cost-table tbody tr th{grid-column:1/8}
  .price-workspace .pw-cost-table tbody tr .pw-discount{grid-column:8/11;padding-inline:2px}
  .price-workspace .pw-cost-table tbody tr td:last-child{grid-column:11/-1;grid-row:1;padding-inline:4px}
  .pw-cost-table tbody tr>:not(.pw-cost-cell){grid-row:1;background:var(--workspace-faint)}
  .price-workspace .pw-cost-table tbody tr .pw-cost-cell{grid-column:span 6;border-top:1px solid var(--line);padding:8px 10px}
  .price-workspace .pw-cost-table tbody tr .pw-raw{padding-right:4px}
  .price-workspace .pw-cost-table tbody tr .pw-packing{padding-left:4px}
  .pw-cost-table .pw-cell-label{display:flex;gap:6px;font-size:12px;font-weight:550;color:var(--workspace-ink-soft);line-height:1.4;margin-bottom:5px;align-items:baseline}
  .pw-cost-table .pw-cell-label strong{font-size:14px;color:var(--ink);font-weight:700}
  .pw-cost-table .pw-range{gap:3px}
  .price-workspace .pw-cost-table tbody tr input{min-height:44px;min-width:0;width:100%;padding:6px 8px;border:1.5px solid transparent}
  .price-workspace .pw-cost-table tbody tr :is(.pw-discount,.pw-range) input{padding:6px 4px;border-color:var(--line);background:var(--paper)}
  .price-workspace .pw-cost-table tbody tr input:focus{border-color:var(--blue);background:var(--paper)}
  .pw-cost-table td:last-child button{font-size:12px;min-height:44px;padding:4px 0;background:transparent;border:0;color:var(--muted)}
  .pw-cost-table td output{display:flex;align-items:baseline;justify-content:space-between;gap:4px;flex-wrap:wrap;white-space:normal;margin:4px 2px 0;font-size:13px;color:var(--workspace-ink-soft);font-variant-numeric:tabular-nums}
  .pw-cost-table .pw-packing output{color:var(--blue);font-weight:650}
  .pw-cost-table .pw-raw output::before{content:"할인 후"}
  .pw-cost-table .pw-packing output::before{content:"합계"}
  .pw-cost-table td output::before{font-size:12px;font-weight:500;color:var(--muted)}
  .pw-table-scroll:not(.pw-cost-scroll){scroll-padding-inline-start:96px}
  .price-workspace :is(.pw-product-table,.pw-class-table) tr>th:first-child{position:sticky;left:0;max-width:95px;min-width:95px;z-index:1;white-space:normal;word-break:keep-all;padding:6px;background:var(--workspace-faint)}
  .price-workspace :is(.pw-product-table,.pw-class-table) thead tr>th:first-child{z-index:3}
  .price-workspace .pw-price-hint{margin:10px 0;font-size:12px;color:var(--muted)}
  .price-workspace .pw-consumer-tools{display:grid;grid-template-columns:minmax(0,4fr) minmax(0,3fr);gap:8px;padding:16px}
  .pw-consumer-tools>span{grid-column:1/-1}
  .price-workspace .pw-consumer-tools label{max-width:none;min-width:0;gap:4px}
  .price-workspace .pw-consumer-tools :is(input,select){min-width:0;width:100%;background:var(--paper)}
  .price-workspace .pw-consumer-tools button{min-width:0;min-height:44px;padding:8px;font-size:14px;word-break:keep-all}
  .price-workspace .pw-consumer-tools [data-action=clear-consumer-selection]{justify-self:start;padding-inline:4px}
  .price-workspace .pw-markup-preview table,.pw-markup-preview tbody{display:block;width:100%}
  .pw-markup-preview thead{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
  .pw-markup-preview tbody tr{display:grid;gap:8px;padding:16px;border-bottom:1px solid var(--line)}
  .price-workspace .pw-markup-preview tbody :is(th,td){display:block;position:static;width:100%;min-width:0;white-space:normal;overflow-wrap:anywhere;border:0;padding:0;text-align:left;background:none;font-size:14px}
  .price-workspace .pw-markup-preview tbody td{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 8px;font-variant-numeric:tabular-nums}
  .pw-markup-preview td::before{content:attr(data-label);font-weight:500;color:var(--workspace-ink-soft)}
  .price-workspace .pw-markup-preview tbody td:last-child{font-weight:700;font-size:16px;color:var(--blue)}
  .pw-product-scroll{max-height:70dvh}
  .pw-product-table,.pw-product-table tbody,.pw-product-table thead{display:block}
  .pw-product-table thead{position:sticky;top:0;z-index:3}
  .pw-product-table tr{display:flex}
  .price-workspace .pw-product-table tr>*{display:flex;flex-direction:column;justify-content:center;flex:0 0 170px;min-width:0;text-align:left;white-space:normal}
  .pw-product-table tr>:first-child{order:-2}
  .pw-product-table tr>:nth-last-child(4){order:-1;flex-basis:190px}
  .pw-product-table tr>:nth-last-child(2){flex-basis:80px}
  .price-workspace .pw-product-table tr>:last-child,.price-workspace .pw-product-table tr>.pw-consumer-cell{flex-direction:row;align-items:center;justify-content:space-between;gap:4px}
  .price-workspace .pw-product-table tr>:last-child button{flex:1}
  .price-workspace .pw-product-table tr>.pw-consumer-cell{flex-basis:190px}
  .pw-product-table td button,.pw-grade-name .pw-icon{min-height:44px}
  .pw-grade-name{flex-wrap:wrap}
}
@media(min-width:360px) and (max-width:379px){
  .pw-editor :is(.pw-tabs,.pw-chips){gap:3px}
  .pw-editor :is(.pw-tabs,.pw-chips)>span{flex-basis:48px;margin-right:0}
  .pw-editor .pw-tabs>[data-action=add-shell]{padding-inline:4px}
}
@media(max-width:359px){
  .pw-toolbar-actions button{min-width:45px;padding-inline:6px}
  .pw-toolbar-actions [data-action=tools]{padding-inline:5px}
  .pw-editor :is(.pw-tabs,.pw-chips)>span{flex-basis:100%}
  .pw-cost-heading [data-action=add-range]{max-width:92px;word-break:keep-all;padding:4px;font-size:12px}
  .pw-cost-table .pw-range{gap:2px}
  .price-workspace .pw-cost-table tbody tr>:is(th,td){padding-inline:5px}
}
@media(max-width:860px) and (max-height:480px){
  .price-workspace{--pw-lookup:0px}
  .pw-cost-heading{position:static}
}

`;

export const priceWorkspaceDocumentCss=workspaceSharedCss+'html,body{margin:0;min-width:0;max-width:100%;overflow-x:clip;background:#fff}.pw-page-header{box-sizing:border-box;display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:68px;padding:14px 24px;border-bottom:1px solid var(--line);background:white}.pw-page-header>div,.pw-page-header nav{display:flex;align-items:center;gap:16px}.pw-page-header h1{font-size:18px;margin:0;color:var(--ink)}.pw-page-header a{font-size:14px;color:var(--muted);text-decoration:none;min-height:40px;display:inline-flex;align-items:center}.pw-page-header span{color:var(--workspace-quiet)}@media(max-width:680px){.pw-page-header{padding:10px 14px}.pw-page-header>div,.pw-page-header nav{gap:10px}}'+priceWorkspaceCss+priceWorkspaceTreeCss;

// The review frame and the standalone page render this same editor. The outer
// page header belongs to the standalone document, not to the R1 review shell.
export function priceWorkspaceFragment({header=true}={}){
  return {css:priceWorkspaceDocumentCss+getProductUiBootstrap().css,body:(header?'<header class="pw-page-header"><div><a href="/ia/">IA 포털</a><span>/</span><h1>단가표</h1></div><nav aria-label="검토 도구"><a href="/ia?view=qa-lab" target="_blank" rel="noopener">QA랩</a></nav></header>':'')+'<div id="price-workspace-app" class="price-workspace"></div>'};
}

export function renderPriceWorkspace(nonce){
  const fragment=priceWorkspaceFragment();
  return '<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>단가표 | Order</title><style>'+productFontCss+catalogBaseCss+fragment.css+'</style></head><body class="ds">'+fragment.body+'<script type="module" nonce="'+nonce+'">import "/ia/r3-product/web/common-ui.mjs";'+getProductUiBootstrap().script+browserFunction(installQaSession)+'();'+browserFunction(mountPriceWorkspace)+'(document.getElementById("price-workspace-app"),'+browserFunction(createPriceWorkspaceModel)+'(),'+browserFunction(createPriceWorkbookReader)+'(),'+browserFunction(importPriceWorkbook)+','+browserFunction(mountPriceWorkspaceTree)+');</script></body></html>';
}
