import {researchQuoteModeCss} from './quote-mode-presentation.mjs';

/**
 * Q1–Q4 presentation over the regular quote engine. The engine keeps ownership
 * of selection, validation exposure, transactions, costs and saved-row actions.
 * Latest Q1 feedback requires a white page and depth on white accordions.
 */
const errorStage = '#order-app-quote [data-research-quote] #page-form>.stack>.t-acc:is([data-order-error-stage=true],#section-q1:has(.sku-editor .picks[aria-invalid=true]))';

export const researchQuoteFormCss=`
/* The regular document owns its scrollbar. In the embedded workspace the
 * application document owns scrolling, so reserving two inner gutters would
 * move every calculator control an extra 15px away from the page edge. */
#order-app-quote [data-research-quote]{box-sizing:border-box;min-width:0;scrollbar-gutter:auto}
#order-app-quote [data-research-quote]:not(.ui-modal-locked):not(.ui-modal-body-locked){overflow:visible}
[data-research-quote] .main{width:min(calc(100% - 48px),var(--max));margin:0 auto;padding-bottom:40px}
[data-research-quote] #form-back{display:none}
#order-app-quote [data-research-quote] .r3-draft-status[hidden]{display:none}
/* C622's recorded pin identifies this duplicate switch. The application header
 * still invokes the original bound trigger and its opt-in save/copy dialog. */
#order-app-quote [data-research-quote] #page-form>.nav,#order-app-quote [data-research-quote] #quote-mode-switch{display:none}
[data-research-quote] .qcopy strong{font-weight:750;letter-spacing:-.035em}
[data-research-quote] .ui-input-control{min-height:48px}
/* There is no second calculator surface: the original form shares the page. */
#order-app-quote [data-research-quote] #page-form{width:100%;max-width:none;min-height:0;margin:0;padding:22px 0 0;border:0;border-radius:0;box-shadow:none;background:transparent}
#order-app-quote [data-research-quote] #page-form>.stack{
  --ui-field-section-gap:24px;--ui-field-nested-gap:16px;--ui-field-control-gap:8px;--ui-action-gap:8px;
  gap:var(--ui-field-nested-gap)
}
#order-single #order-app-quote [data-research-quote] #page-form.form.active>.form-primary-actions{gap:8px}
#order-app-quote [data-research-quote] #page-form :is(#section-q1,#section-q4) .stage-footer{margin-block-start:var(--ui-field-nested-gap)}
#order-app-quote [data-research-quote] #section-q3 .add-row{padding-block:var(--ui-field-nested-gap)}
#order-app-quote [data-research-quote] #q3-sites .q4-check-row{gap:var(--ui-action-gap)}
/* The regular calculator uses #page-form, not the retained .qa-quote shell.
 * Keep the card state, validation, text field and keyboard navigation intact. */
#order-app-quote [data-research-quote] .simple-count-field #simple-site-count{width:7ch;min-width:7ch;--ui-egg-min-ch:7}
#order-app-quote [data-research-quote] #site-editor .ui-input-control{transition-property:background-color;transform:none}
#order-app-quote [data-research-quote] :is(#err-q2,#err-q3):not([hidden]){display:block;margin:8px 0 0;line-height:1.5;color:var(--ui-danger,#b42332);word-break:keep-all}
@media(forced-colors:none){
  #order-app-quote [data-research-quote] #site-editor .ui-input-control:focus{outline:none;border-color:var(--order-blue,#315de6)}
  #order-app-quote [data-research-quote] #site-editor .ui-input-control[aria-invalid=true]{border-color:var(--order-control-error,#d33443)}
  #order-app-quote [data-research-quote] :is(#page-form,dialog) button:focus-visible{outline:0;outline-offset:0}
}
@media(forced-colors:active){
  #order-app-quote [data-research-quote] :is(#page-form,dialog) button:focus-visible{outline:2px solid Highlight;outline-offset:2px}
}
/* Keep the filled primary treatment on touch and keyboard press too.
 * The regular continuation control's pale :active is for outline buttons. */
#order-app-quote [data-research-quote] #page-form .stage-submit:not(:disabled):active{background-color:var(--action-hover-blue);color:white}
#order-app-quote [data-research-quote] #page-form>.stack>.t-acc{border:0;border-radius:14px;background:#fff;box-shadow:0 2px 12px rgb(23 33 47 / 7%),0 1px 3px rgb(23 33 47 / 4%)}
#order-app-quote [data-research-quote] #page-form>.stack>.t-acc[data-open=true]{box-shadow:0 4px 18px rgb(23 33 47 / 9%),0 1px 4px rgb(23 33 47 / 4%)}
#order-app-quote [data-research-quote] #page-form>.stack>.t-acc>.accordion-trigger{min-height:var(--stage-header-min,3.25rem);padding:12px 16px;border:0;background:transparent;gap:var(--ui-action-gap)}
#order-app-quote [data-research-quote] #page-form>.stack>.t-acc>.accordion-body>.t-acc-panel-inner{padding:0 16px 16px}
#order-app-quote [data-research-quote] #page-form>.stack>.t-acc[data-open=false]>.accordion-body>.t-acc-panel-inner{padding-block:0}
#order-app-quote [data-research-quote] #page-form>.stack>.t-acc>.accordion-trigger .qcopy strong{color:var(--text-primary,#20272a);font-size:var(--type-label,.9375rem);line-height:1.5}
#order-app-quote [data-research-quote] #page-form>.stack>.t-acc>.accordion-trigger .t-acc-chevron{color:var(--text-secondary,#56677b)}
/* Q1 exposes choice-group errors before the regular engine marks the whole stage. */
${errorStage}>.accordion-trigger :is(.qcopy strong,.ui-badge-label,.t-acc-chevron,.t-acc-chevron svg){color:var(--order-control-error,#d33443)}
${errorStage}>.accordion-trigger .stage-check{background:#fff0f2;color:var(--order-control-error,#d33443)}
${errorStage}>.accordion-trigger .stage-check path{stroke:var(--order-control-error,#d33443)}
/* The initial SKU stays inside its accordion, without another framed editor. */
#order-app-quote [data-research-quote] #section-q1 #sku-editor{border:0;box-shadow:none;background:transparent;padding-inline:0}
#order-app-quote [data-research-quote] .sku-editor .q1-egg{fill:#bfc7d1;stroke:none}
#order-app-quote [data-research-quote] .sku-editor .pick[aria-pressed=true] .q1-egg{fill:white;stroke:none}
/* Five egg sizes keep 44px touch targets even at 320px. */
#order-app-quote [data-research-quote] #section-q1 #sku-editor>.subheading{margin-block:var(--ui-field-section-gap) var(--ui-field-control-gap)}
#order-app-quote [data-research-quote] #section-q1 #sku-editor>.subheading:first-of-type{margin-top:var(--ui-field-control-gap)}
#order-app-quote [data-research-quote] #section-q1 #sku-editor .picks{gap:var(--ui-action-gap);margin-bottom:0}
#order-app-quote [data-research-quote] #section-q1 #sku-editor .picks.pack{margin-bottom:4px}
@media(max-width:374px){#order-app-quote [data-research-quote] #section-q1 #sku-editor .picks{gap:4px}}
/* Paint the individual missing choices while their group remains unframed. */
#order-app-quote [data-research-quote] .sku-editor .picks[aria-invalid=true]{border:0;outline:0;box-shadow:none}
#order-app-quote [data-research-quote] .sku-editor .pick[aria-invalid=true]{border:0;background:#fff0f2;color:#b42332;outline-color:var(--ui-danger,#d92d48);box-shadow:none}
#order-app-quote [data-research-quote] .sku-editor .pick[aria-invalid=true] .q1-egg{fill:#fff;stroke:#b42332;stroke-width:1px}
#order-app-quote [data-research-quote=simple] #section-q1 #simple-spec-unknown{margin-block:12px 0}
#order-app-quote [data-research-quote=simple] #section-q1 .sku-manager{margin-bottom:0}
/* The saved unknown SKU ends with the consultation row. Its upper margin
 * already provides the nested gap, so give the panel sole ownership below. */
#order-app-quote [data-research-quote=simple] #section-q1 .sku-manager>#simple-consultation-row{margin-bottom:0}
#order-app-quote [data-research-quote=simple] #page-form>.stack>#section-q1[data-open=true]>.accordion-body>.t-acc-panel-inner:has(.sku-manager>#simple-consultation-row:not([hidden])){padding-bottom:var(--ui-field-nested-gap)}
#order-app-quote [data-research-quote=simple] #section-q1 #q1-step-actions[hidden]{display:none}
/* The regular SKU editor moves between the accordion and a native dialog.
 * These compact insets apply only while the unknown-spec header is visible. */
#order-app-quote #sku-dialog:has(#sku-editor:not([hidden]) #simple-unknown-selection:not([hidden])){--ui-modal-role-width:var(--ui-modal-selection-width)}
#order-app-quote #sku-dialog #simple-unknown-selection:not([hidden]){display:flex;align-items:center;justify-content:space-between;gap:var(--ui-confirm-content-gap);margin:0}
#order-app-quote #sku-dialog #simple-unknown-selection h2{margin:0;font-size:var(--type-control);font-weight:var(--type-weight-title);line-height:1.5;color:var(--ui-title-color);word-break:keep-all}
#order-app-quote #sku-dialog #simple-known-edit{flex:none;padding-inline-end:0;font-size:var(--type-body);font-weight:var(--type-weight-field)}
#order-app-quote #sku-dialog #simple-consultation-row{margin-block:var(--ui-field-control-gap) 0;font-size:var(--type-body)}
#order-app-quote #sku-dialog #simple-consultation-row:not([hidden]) + .sku-editor-actions{margin-top:var(--ui-confirm-actions-gap)}
#order-app-quote [data-research-quote] #site-editor .ui-phone-shell{cursor:text}
/* Both contact numbers use the same parser. Reserve four digits even while
 * the representative prefix is still being entered, before the split. */
#order-app-quote [data-research-quote] #site-editor .ui-phone-shell:is([data-phone-kind=national],[data-phone-kind=unknown])>.ui-phone-part:first-child{min-inline-size:calc(4ch + 2px)}
#order-app-quote [data-research-quote] .sku-editor .ui-field-title[data-order-invalid=true]{color:var(--ui-danger,#d92d48)}
#order-app-quote [data-research-quote] #add-controls>.add-row,#order-app-quote [data-research-quote] #section-q3 .add-row{display:block;width:100%;padding-inline:0}
#order-app-quote [data-research-quote] #add-line,#order-app-quote [data-research-quote] #add-site{display:flex;align-items:center;justify-content:center;width:100%;min-height:60px;border:1px dashed #cbd3de;border-radius:10px;background:transparent;color:var(--text-secondary,#576579);font-size:var(--type-body,14px);font-weight:600;cursor:pointer}
#order-app-quote [data-research-quote] #add-line:hover,#order-app-quote [data-research-quote] #add-site:hover{background:var(--surface-soft,#f5f7fa)}
/* Stacks keep their complete title and one row of quantity/cost tags.
 * Large numbers can wrap inside a tag before they overflow the page. */
#order-app-quote [data-research-quote] #section-q1 #added-lines{display:grid;gap:8px}
#order-app-quote [data-research-quote] #section-q1 #added-lines>.sku-entry{min-height:68px;margin:0;padding:12px;border:0;border-radius:10px;background:var(--surface-soft,#f5f7fa)}
#order-app-quote [data-research-quote] #section-q1 .sku-entry-copy{display:grid;align-content:center;gap:var(--ui-action-gap);min-width:0}
#order-app-quote [data-research-quote] #section-q1 .sku-entry .saved-quantity-tags{display:flex;flex-wrap:nowrap;gap:4px;align-items:stretch;margin:0;min-width:0}
#order-app-quote [data-research-quote] #section-q1 .saved-quantity-tags>span{display:inline-flex;align-items:center;min-width:0;padding:3px 7px;border-radius:6px;background:#e8edf3;color:var(--text-primary,#20272a);font-size:var(--type-meta,.75rem);font-weight:var(--type-weight-information,400);line-height:1.5;overflow-wrap:anywhere}
/* The existing overlay action makes the whole stack editable; no visible edit
 * label is added. More/actions and Escape remain available without a swipe. */
#order-app-quote [data-research-quote] #page-form [data-saved-row]{touch-action:pan-y}
#order-app-quote [data-research-quote] #page-form [data-saved-row] .saved-row-actions>.code1-text-action:first-child{inset-inline-end:56px}
#order-app-quote [data-research-quote] #page-form [data-saved-open=true] .saved-row-actions>.code1-text-action:nth-child(2){min-height:44px;padding-inline:10px}
/* Q2 fields and totals are the original calculation controls, in the same card. */
#order-app-quote [data-research-quote] #q2-lines{gap:16px}
#order-app-quote [data-research-quote] #q2-lines>.line-panel{padding:0 0 16px;border-color:var(--line,#e3e8eb);background:transparent}
#order-app-quote [data-research-quote] #q2-lines>.line-panel:last-child{padding-bottom:0;border-bottom:0}
#order-app-quote [data-research-quote] #q2-lines>.line-panel>legend{margin-bottom:var(--ui-field-nested-gap)}
#order-app-quote [data-research-quote] #q2-lines .line-subtotal{padding-top:12px}
#order-app-quote [data-research-quote] #q2-aggregate{gap:8px;margin-top:16px;padding-top:16px;border-top:1px solid var(--line,#e3e8eb)}
#order-app-quote [data-research-quote] #q2-lines [data-q2-once]{display:inline-flex;margin-inline-start:8px;padding:2px 6px;border-radius:6px;color:#2344ae;background:#e9efff;font-size:var(--type-meta);white-space:nowrap}
/* The same line box centers both labels against their visible reel. */
#order-app-quote [data-research-quote] #section-q2 :is(.line-subtotal,#q2-aggregate):not([hidden]){display:flex;align-items:center}
#order-app-quote [data-research-quote] #section-q2 :is(.line-subtotal,#q2-aggregate)>output:not([hidden]){display:inline-flex;align-items:center;justify-content:flex-end;line-height:var(--reel-cell,1.2em);font-variant-numeric:normal;letter-spacing:inherit}
#order-app-quote [data-research-quote] #section-q2 .t-reel{font-variant-numeric:inherit;letter-spacing:inherit}
#order-app-quote [data-research-quote] #page-form #body-q2 .stage-footer{margin:0;padding:0}
#order-app-quote [data-research-quote] #q2-lines .q2-demand-note:empty{display:none}
#order-app-quote [data-research-quote=simple] #body-q2 #err-q2:not([hidden]){margin:4px 0 0}
#order-app-quote [data-research-quote] #q2-lines input:is([aria-invalid=true],[data-order-invalid=true],[data-numeric-state=invalid])::placeholder{color:#f3aab4;opacity:1}
/* Number grouping and draft saves must not move the other column or
 * toggle the border of a previously complete stage while the user types. */
#order-app-quote [data-research-quote] #q2-lines .pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px 24px}
#order-app-quote [data-research-quote] #q2-lines[data-number-stack=true] .pair{grid-template-columns:minmax(0,1fr)}
#order-app-quote [data-research-quote] #q2-lines .ui-egg-number{width:100%}
#order-app-quote [data-research-quote] #q2-lines .ui-egg-number>input{flex:1 1 0%;width:100%;font-variant-numeric:tabular-nums;letter-spacing:0;text-align:left}
@media(max-width:374px){#order-app-quote [data-research-quote] #q2-lines .pair{grid-template-columns:minmax(0,1fr)}}
#order-app-quote [data-research-quote] #page-form>.stack>.t-acc[data-error=false]>.accordion-trigger>.stage-check[data-state=draft-valid]{background:var(--stage-done-icon);color:white}
#order-app-quote [data-research-quote] #section-q3 :is(.q3-information-group,.q3-contact-grid,.q3-contact-cell,.q3-products-frame,.q3-item-copy){text-align:left;justify-items:start}
#order-app-quote [data-research-quote] #section-q3 .q3-contact-copy-action{justify-self:start;min-height:40px;padding-block:8px}
/* Address and contact actions share the regular left-aligned grid. */
#order-app-quote [data-research-quote=detailed] #section-q3 .q3-address-row,
#order-app-quote [data-research-quote=detailed] #section-q3 .q3-contact-grid{justify-self:stretch;width:100%;min-width:0;box-sizing:border-box}
#order-app-quote [data-research-quote=detailed] #section-q3 .q3-address-row{grid-template-columns:minmax(0,1fr) auto;gap:4px;padding-bottom:8px;border-bottom:1px solid var(--line,#dee4eb)}
#order-app-quote [data-research-quote=detailed] #section-q3 .q3-site-actions{gap:0;flex-wrap:nowrap;align-self:center}
#order-app-quote [data-research-quote=detailed] #section-q3 .q3-site-actions [data-site-edit]{position:static;width:auto;overflow:visible;text-indent:0;color:var(--blue);font-weight:600}
#order-app-quote [data-research-quote=detailed] #section-q3 .q3-site-actions [data-site-edit]::before{content:"";position:absolute;inset:0 88px 0 0}
#order-app-quote [data-research-quote] #section-q3 .q3-site-accordion,#order-app-quote [data-research-quote] #section-q4 .q4-body-item{border:0;border-radius:10px;background:var(--surface-soft,#f5f7fa);margin-block:8px}
#order-app-quote [data-research-quote] .q3-site-accordion>.accordion-trigger,#order-app-quote [data-research-quote] .q4-body-toggle{touch-action:pan-y}
#order-app-quote [data-research-quote] .research-q3-tags{display:inline-flex;align-items:center;margin-inline-start:8px;padding:3px 7px;border-radius:6px;background:#e8edf3;color:var(--text-secondary,#576579);font-size:var(--type-meta,.75rem);font-weight:var(--type-weight-information,400);white-space:nowrap}
#order-app-quote [data-research-quote] .q3-site-accordion>.accordion-trigger[aria-expanded=true] .research-q3-tags{display:none}
#order-app-quote [data-research-quote] .research-q4-tag{display:inline-flex;align-items:center;padding:3px 7px;border-radius:6px;background:#e8edf3;color:var(--text-secondary,#576579);font-size:var(--type-meta,.75rem);font-weight:var(--type-weight-information,400);white-space:nowrap}
#order-app-quote [data-research-quote] #q3-next[hidden]{display:none}
/* An empty quote ends at these actions. The panel already supplies a
 * 16px inset on the left, right and bottom. */
#order-app-quote [data-research-quote=detailed] #section-q3:has(#q3-next[hidden]) .add-row{padding-block:0}
#order-app-quote [data-research-quote=detailed] #section-q3:has(#q3-next[hidden]) .stage-footer{margin:0;padding:0}
/* Customer quotes retain their mobile reading width on a desktop canvas. */
#order-single:has(#order-app-quote:not([hidden])) #order-app-header{box-sizing:border-box;width:min(100%,390px);margin-inline:auto;padding-inline:24px}
#order-app-quote [data-research-quote] .main{width:calc(100% - 48px);max-width:342px;margin-inline:auto}
#order-app-quote [data-research-quote] #page-form>.stack>.t-acc{outline:1px solid transparent;outline-offset:-1px;transition:outline-color 180ms ease}
#order-app-quote [data-research-quote] #page-form>.stack>.t-acc:is([data-open=true],[data-complete=true]){outline-color:var(--order-blue,#315de6)}
#order-app-quote [data-research-quote] #page-form>.stack>.t-acc:is([data-open=true],[data-complete=true])>.accordion-trigger .t-acc-chevron{color:var(--order-blue,#315de6)}
/* An inline save temporarily clears data-complete on all stages. Follow
 * the retained checkmark through every save, including wheel and blur.
 * This also covers the populated contact preview before DNS validation. */
#order-app-quote [data-research-quote] #page-form>.stack>.t-acc[data-error=false]:has(>.accordion-trigger>.stage-check[data-state=draft-valid]){outline-color:var(--order-blue,#315de6)}
#order-app-quote [data-research-quote] #page-form>.stack>.t-acc[data-error=false]:has(>.accordion-trigger>.stage-check[data-state=draft-valid])>.accordion-trigger .t-acc-chevron{color:var(--order-blue,#315de6)}
#order-app-quote [data-research-quote=detailed] #section-q3 .q3-site-accordion[data-error=false]>.accordion-trigger>.ui-completion[data-state=draft-valid]{background:var(--stage-done-icon);color:white}
${errorStage}{outline-color:var(--order-control-error,#d33443)}
#order-app-quote [data-research-quote] #page-form>.stack>.t-acc[data-order-error-stage=true]>.accordion-trigger .t-acc-chevron{color:var(--ui-danger,#d33443)}
#order-app-quote .q3-site-accordion>.accordion-trigger .qcopy{min-width:0}
#order-app-quote .q3-site-accordion .research-site-name{display:inline-block;vertical-align:middle;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#order-app-quote [data-research-quote] .q4-body-subtitle:has(.research-q4-tag){display:flex;flex-wrap:wrap;align-items:center;gap:4px}
/* The unlink control shares the address row. Summary lines get the full
 * content width without covering the control or clipping long quantities. */
#order-app-quote [data-research-quote] #section-q4 .q4-body-site .allocation-summary{row-gap:var(--q4-body-copy-gap)}
#order-app-quote [data-research-quote] .q4-summary-lines{grid-column:1/-1;display:grid;min-width:0;gap:4px}
#order-app-quote [data-research-quote] .q4-summary-line,
#order-app-quote [data-research-quote] .q4-summary-line [data-q4-summary-fields]{display:flex;align-items:stretch;min-width:0;gap:4px}
#order-app-quote [data-research-quote] .q4-summary-line :is(.saved-quantity-tag,.research-q4-tag){
 display:inline-flex;align-items:center;justify-content:center;min-width:0;padding:3px 7px;border-radius:6px;
 font-size:var(--type-meta,.75rem);line-height:var(--info-line-height);font-weight:var(--type-weight-information,400);
 white-space:normal;word-break:keep-all;overflow-wrap:anywhere;text-align:center;
}
/* Keep each quantity with its unit. Reserve 58px plus the gap for a long order method. */
#order-app-quote [data-research-quote] .q4-summary-line [data-q4-summary-fields]:has([data-kind=method])+.allocation-quantity{min-width:auto;max-width:calc(100% - 62px)}
#order-app-quote [data-research-quote] .q4-summary-line .allocation-quantity .saved-quantity-tag{overflow-wrap:break-word}
#order-app-quote [data-research-quote] :is(.research-q4-tag,.q4-summary-line .saved-quantity-tag):not([data-unset]){color:#34445b;background:#dfe6ef}
#order-app-quote [data-research-quote] .q4-summary-line [aria-invalid=true] .research-q4-tag:is([data-unset],[data-kind=method]){background:#fff0f2;color:#b42332}
/* Let each missing badge wrap as a unit. The validation groups retain
 * their field keys and error state without forcing two badges into one box. */
#order-app-quote [data-research-quote] .q4-summary-line:has([data-unset]){flex-wrap:wrap}
#order-app-quote [data-research-quote] .q4-summary-line [data-q4-summary-fields]:has([data-unset]){display:contents}
#order-app-quote [data-research-quote] .q4-summary-line .research-q4-tag[data-unset]{flex:none;max-width:100%}
@media(max-width:389px){
 #order-app-quote [data-research-quote] .q4-summary-line :is(.saved-quantity-tag,.research-q4-tag){padding-inline:5px}
}
#order-app-quote [data-research-quote] .q4-item-controls{display:flex;align-items:stretch;gap:8px;padding-bottom:12px}
#order-app-quote [data-research-quote] .q4-item-controls button{box-sizing:border-box;flex:1 1 0;min-width:0;min-height:44px;margin:0;padding:8px;border:0;border-radius:10px;background:var(--calc-choice-surface,#f1f3f6);color:var(--text-primary,#20272a);font:inherit;font-size:var(--type-small);font-weight:600;display:inline-flex;align-items:center;justify-content:center;text-align:center;word-break:keep-all;cursor:pointer}
#order-app-quote [data-research-quote] .q4-item-controls .q4-body-assignment-action{background:#e0e9ff;color:#234cc2}
#order-app-quote [data-research-quote] .q4-item-controls .q4-item-edit{background:var(--calc-selected,#315dde);color:white}
@media(hover:hover) and (pointer:fine){
  #order-app-quote [data-research-quote] .q4-item-controls .q4-item-edit:hover{background:var(--action-hover-blue)}
  #order-app-quote [data-research-quote] .q4-item-controls .q4-body-assignment-action:hover{background:#cfddff}
}
@media(prefers-reduced-motion:no-preference){
  #order-app-quote [data-research-quote] .q4-item-controls button{transition:scale 150ms,background-color 150ms}
}
#order-app-quote [data-research-quote] .q4-site-unlink{flex:none}
#order-app-quote [data-research-quote] #q4-regular-title :is(.ui-badge-label,.q4-spec-badge){display:inline-flex;align-items:center}
#order-app-quote [data-research-quote] #q4-regular-title .ui-badge-label{flex-wrap:wrap;gap:4px}
#order-app-quote [data-research-quote] #q4-regular-title .q4-spec-badge{padding:3px 7px;border-radius:6px;background:#e8edf3;color:var(--text-primary,#20272a);font-size:var(--type-small);white-space:nowrap}
#order-app-quote [data-research-quote] .q4-regular-dialog .qa-order-quantity-pair{align-items:start}
/* Reserve five digits + a thousands separator before focusing. Field width
 * can still expand with the regular, grouped 12-digit editor. */
#order-app-quote [data-research-quote] .q4-regular-dialog .ui-egg-number>input[data-qty]{--ui-egg-min-ch:6.5}
/* The regular min/max pair sets its own 2ch clamp. Reserve room before
 * the first digit so a narrow row wraps before editing, not mid-entry. */
#order-app-quote [data-research-quote] .q4-regular-dialog .qa-var-range .ui-egg-number>input[data-qty]{min-width:calc(var(--ui-egg-min-ch)*1ch)}
/* Min/max keep their native labels, inputs and aria-describedby targets.
   The inactive error is empty. Both notes use the same full-width grid row. */
#order-app-quote [data-research-quote] .q4-regular-dialog .qa-var-range{display:grid;width:100%;grid-template-columns:max-content var(--ui-range-divider-width) minmax(0,1fr);align-items:center;row-gap:0}
#order-app-quote [data-research-quote] .qa-var-range>.qa-field{display:contents}
#order-app-quote [data-research-quote] .qa-var-range .ui-egg-number{grid-row:1;grid-column:1}
#order-app-quote [data-research-quote] .qa-var-range .qa-range-tilde{grid-row:1;grid-column:2}
#order-app-quote [data-research-quote] .qa-var-range .qa-field:last-child>.ui-egg-number{grid-column:3}
#order-app-quote [data-research-quote] .qa-var-range .qa-inline-error{grid-column:1/-1;grid-row:2}
#order-app-quote [data-research-quote] .qa-var-range .qa-inline-error:empty{display:none}
#order-app-quote [data-research-quote] .q4-regular-dialog .qa-var-range[data-long=true]{grid-template-columns:minmax(0,1fr)}
#order-app-quote [data-research-quote] .qa-var-range[data-long=true] .qa-field:last-child>.ui-egg-number{grid-column:1;grid-row:2}
#order-app-quote [data-research-quote] .qa-var-range[data-long=true] .qa-inline-error{grid-row:3}
#order-app-quote [data-research-quote] .q4-regular-dialog .qa-inline-error[data-quantity-error]{overflow-wrap:anywhere;word-break:keep-all;line-height:1.5}
@supports(grid-template-rows:subgrid){
  #order-app-quote [data-research-quote] .qa-order-quantity-pair>.qa-field{display:grid;grid-row:span 3;grid-template-rows:subgrid;min-width:0}
  #order-app-quote [data-research-quote] .qa-order-quantity-pair :is(.ui-egg-number,.qa-computed-output){grid-row:2;align-self:baseline}
  #order-app-quote [data-research-quote] .qa-order-quantity-pair .qa-computed-output{min-height:0;align-items:baseline;align-content:start;row-gap:0}
}
@media(prefers-reduced-motion:reduce){#order-app-quote [data-research-quote] #page-form>.stack>.t-acc{transition:none}}
/* Keep the directory and new-site actions in one row. The empty address
 * book uses a single full-width button. A guest has neither action. */
#order-app-quote [data-research-quote] #section-q3 .add-row.r3-saved-business-actions:not([hidden]){display:grid;grid-template-columns:minmax(0,1fr)}
#order-app-quote [data-research-quote] #section-q3 .r3-saved-business-actions:has(>[data-order-saved-business-open]:not([hidden])):not([hidden]){grid-template-columns:repeat(2,minmax(0,1fr))}
#order-app-quote [data-research-quote] #section-q3 .r3-saved-business-actions[hidden],
#order-app-quote [data-research-quote] #section-q3 .r3-saved-business-actions>#add-site[hidden]{display:none}
/* Guests have no business actions row to separate the region and submit controls. */
#order-app-quote [data-research-quote=simple] #section-q3 .r3-saved-business-actions[hidden]+.stage-footer{padding-block-start:var(--ui-field-nested-gap)}
#order-app-quote #site-directory-choice[hidden]{display:none}
#order-app-quote #site-directory-choice{margin-top:8px;font-size:14px;gap:8px;min-height:44px}
#order-app-quote #site-directory-error{font-size:13px}
#order-app-quote #saved-business-picker [hidden]{display:none!important}
#order-app-quote #saved-business-picker .directory-toolbar{display:flex;justify-content:space-between;gap:10px;align-items:center;margin:0 0 10px;min-width:0}
#order-app-quote #saved-business-picker .directory-scope{position:relative;display:block;min-width:0;max-width:100%;color:#315de6}
#order-app-quote #saved-business-picker .directory-scope>svg{position:absolute;top:50%;transform:translateY(-50%);pointer-events:none}
#order-app-quote #saved-business-picker .directory-scope>svg:first-child{left:10px}
#order-app-quote #saved-business-picker .directory-scope>svg:last-child{right:9px}
#order-app-quote #saved-business-picker .directory-scope select{appearance:none;display:block;box-sizing:border-box;max-width:100%;width:100%;height:40px;border:0;padding:0 30px 0 34px;border-radius:10px;background:#eef3ff;color:inherit;font:inherit;font-size:14px;font-weight:650;cursor:pointer;text-overflow:ellipsis}
#order-app-quote #saved-business-picker div.directory-scope{width:fit-content;min-width:min(145px,65%)}
#order-app-quote #saved-business-picker div.directory-scope>svg{z-index:1}
#order-app-quote #saved-business-picker .directory-scope .order-toolbar-trigger{width:100%;height:40px;min-height:40px;border:0;padding:0 9px 0 34px;border-radius:10px;background:#eef3ff;color:#315de6;font-size:14px;font-weight:650}
#order-app-quote #saved-business-picker .directory-scope .ui-quantity-label{min-width:0;max-width:100%;text-overflow:ellipsis;overflow:hidden;white-space:nowrap;color:inherit}
#order-app-quote #saved-business-picker .directory-scope .order-toolbar-chevron{color:inherit}
#order-app-quote #saved-business-filter{max-width:calc(100vw - 32px)}
#order-app-quote #saved-business-filter [role=option]>span{min-width:0;white-space:normal;overflow-wrap:anywhere}
#order-app-quote #saved-business-picker .qa-copy-feedback:empty{display:none}
#order-app-quote #saved-business-picker .directory-count{flex:none;color:#576579;font-size:13px;margin-left:auto}
#order-app-quote #saved-business-picker .directory-next{display:inline-grid;place-items:center;flex:none;width:36px;height:36px;border-radius:50%;background:#f5f7fa;border:0;color:#315de6;padding:0;cursor:pointer}
#order-app-quote #saved-business-picker .directory-next[data-end=true] svg{transform:rotate(180deg)}
@media(max-width:350px){#order-app-quote #saved-business-picker .directory-toolbar{gap:6px}}
#order-app-quote #saved-business-picker .directory-sites{display:flex;flex-direction:column;gap:0;overflow-y:auto;overflow-x:hidden;max-height:clamp(124px,27dvh,244px);overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#bac7da transparent}
#order-app-quote #saved-business-picker .directory-sites:has(>.q4-check-row:nth-child(4)){height:clamp(124px,27dvh,244px)}
#order-app-quote #saved-business-picker .directory-sites .q4-check-row{flex:none;box-sizing:border-box;min-height:58px;padding:9px 4px 9px 0;max-width:100%;cursor:pointer}
#order-app-quote #saved-business-picker .directory-sites .q4-check-copy{min-width:0;overflow-wrap:anywhere;white-space:normal}
#order-app-quote #saved-business-picker .directory-prefix{color:#617387;font-weight:500}
#order-app-quote #saved-business-picker .directory-link{display:inline-flex;align-items:center;justify-content:flex-start;align-self:flex-start;justify-self:start;width:fit-content;gap:5px;min-height:40px;margin:4px 0 0;padding:0;color:#315de6;font-size:14px;font-weight:600;text-decoration:none}
#order-app-quote #saved-business-picker .directory-link:hover{text-decoration:underline;text-underline-offset:3px}
@media(forced-colors:none){#order-app-quote #saved-business-picker :is(.directory-link,.directory-scope select,.directory-next):focus-visible{outline:none}}
#order-app-quote #saved-business-picker [data-directory-guide]{color:#576579;font-size:13px;line-height:1.5;white-space:pre-line;word-break:keep-all}
#order-app-quote #saved-business-picker .q4-check-row{align-items:center;gap:8px}
#order-app-quote #saved-business-picker .q4-check-icon{align-self:center;margin-top:0}
#order-app-quote #saved-business-picker .q4-check-row input{top:50%;transform:translateY(-50%)}
@media(forced-colors:none){
  #order-app-quote :is(#site-directory-choice,#saved-business-picker) input:focus-visible+.q4-check-icon{outline:none}
}
#order-app-quote [data-research-quote] #section-q3 .simple-region-field .qa-combo-editable[data-error=true],
#order-app-quote [data-research-quote] #site-editor [data-q3-field][data-error=true] :is(.ui-input-control,.ui-phone-shell){background:#fff0f2;border-color:var(--ui-danger,#b42332)}
#order-app-quote [data-research-quote] #section-q3 .qa-combo-editable[data-error=true] :is(input,.t-acc-chevron){color:var(--ui-danger,#b42332)}
/* Give editable mobile fields their full size before focus. Keep pinch zoom
 * available and leave the unit labels, checkboxes and quantity controls alone. */
@media(max-width:600px),(pointer:coarse){
  #order-app-quote [data-research-quote] :is(#section-q3,#q4-regular-dialog) .qa-combo-editable input,
  #order-app-quote [data-research-quote] :is(#section-q4,#q4-regular-dialog) .qa-date-segments input[data-order-date-part],
  #order-app-quote #saved-business-picker .directory-scope select{font-size:max(16px,1rem)}
}
#order-app-quote [data-research-quote] #site-editor :is(input,.ui-phone-shell){font-weight:400;font-synthesis:none;translate:none;transition-property:color,background-color,border-color}
#order-app-quote [data-research-quote] #site-editor-dialog .r3-input-glyphs>span{font-weight:inherit;letter-spacing:inherit}
#order-app-quote [data-research-quote] #site-editor .ui-phone-shell:is([data-phone-kind=national],[data-phone-kind=unknown])>.ui-phone-part{flex-basis:calc(4ch + 2px);min-width:calc(4ch + 2px)}
/* The visible X spans 12px in a 20px SVG. Align its ink, not its 44px
 * target, with the body inset on both edges, independent of title height. */
#order-app-quote [data-research-quote] dialog .q4-regular-head>.ui-icon-button{
  --close-inset:calc(var(--ui-modal-inline) - (var(--ui-icon-target) - .75rem)/2);
  width:var(--ui-icon-target);height:var(--ui-icon-target);top:var(--close-inset);right:var(--close-inset)
}
#order-app-quote [data-research-quote] dialog .q4-regular-head>.ui-icon-button svg{width:1.25rem;height:1.25rem}
#order-app-quote [data-research-quote] #site-editor [data-q3-field=address]:has(#q3-view-map:not([hidden])){grid-template-columns:minmax(0,1fr) auto;align-items:center}
#order-app-quote [data-research-quote] #site-editor [data-q3-field=address]>:is(button,p){grid-column:1/-1}
#order-app-quote [data-research-quote] #q3-view-map{font-size:var(--type-small);font-weight:600;color:var(--blue);padding-block:4px;text-underline-offset:3px}
/* Extend the document only while its focused mobile region editor needs room. */
#order-app-quote:has(.simple-region-field:focus-within){padding-bottom:var(--region-room,0px)}
/* The touch list stays in the control's scroll layer, including during a
   keyboard pan. Release only the active accordion's two clipping wrappers. */
#order-app-quote #section-q3[data-open=true]:has(.simple-region-overlay:not([hidden],[popover])){position:relative;z-index:3}
#order-app-quote #section-q3[data-open=true] :is(#body-q3,.t-acc-panel-inner):has(.simple-region-overlay:not([hidden],[popover])){overflow:visible}
#order-app-quote .simple-region-field .qa-combo>.simple-region-overlay:not([popover]){
  position:absolute;inset:calc(100% + 5px) 0 auto;width:100%;max-height:190px
}
/* The native popover escapes the modal scroller. Bound the entire menu,
 * including the live status and paging controls, to the available side. */
#order-app-quote [data-research-quote] #address-search-field{position:relative}
#order-app-quote [data-research-quote] #address-dropdown{
  position:absolute;inset:calc(100% + 6px) 0 auto;z-index:2;box-sizing:border-box;max-height:16rem;
  margin:0;padding:4px;border:1px solid var(--ui-border,#cbd5dc);border-radius:12px;background:#fff;
  color:var(--text-primary);box-shadow:0 8px 22px rgb(15 36 65 / 15%);overflow:auto;overscroll-behavior:contain;
}
#order-app-quote [data-research-quote] #address-dropdown[popover]{position:fixed;inset:auto}
#order-app-quote [data-research-quote] #address-dropdown[data-side=above]{transform:translateY(-100%)}
#order-app-quote [data-research-quote] #address-dropdown #address-results{gap:0}
#order-app-quote [data-research-quote] #address-dropdown .ui-choice-row{padding:10px;gap:8px;border:0;border-radius:8px}
#order-app-quote [data-research-quote] #address-dropdown .ui-choice-row[aria-selected=false]{background:#fff}
#order-app-quote [data-research-quote] #address-dropdown .ui-choice-row__copy{gap:2px}
#order-app-quote [data-research-quote] #address-dropdown .ui-choice-row__title{font-weight:600}
@media(hover:hover){
  #order-app-quote [data-research-quote] #address-dropdown .ui-choice-row[aria-selected=false]:hover{background:#f1f5fb}
}
#order-app-quote [data-research-quote] #address-dropdown #address-status{margin:0;padding:8px 10px;font-size:var(--type-meta);color:var(--text-secondary)}
#order-app-quote [data-research-quote] #address-dropdown .ui-copy-action{width:100%;justify-content:center}
@media(forced-colors:active){
  #order-app-quote #address-dropdown .ui-choice-row[aria-selected=true]{outline:2px solid Highlight;outline-offset:-2px}
}
/* Nested address search leaves the parent edge visible even at 320px. */
#order-app-quote [data-research-quote] #address-editor-dialog[data-modal-variant]{width:min(calc(var(--ui-modal-editor-width,29rem) - 2rem),calc(100vw - 3.5rem))}
/* The child can open before the calculator stylesheet arrives. Its initial
   session measurement then excludes the styled search field and footer.
   Keep intrinsic height between the shell's resize animations and viewport caps. */
#order-app-quote [data-research-quote] #address-editor-dialog[data-modal-content-size="dynamic"]>.q4-regular-panel{height:auto}

${researchQuoteModeCss}
`;
