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
#order-app-quote [data-research-quote] .r3-draft-status[hidden]{display:none}
/* The review menu opens the same hidden product trigger. */
#order-app-quote [data-research-quote] #quote-mode-switch{display:none}
[data-research-quote] .ui-input-control{min-height:48px}
/* There is no second calculator surface: the original form shares the page. */
#order-app-quote [data-research-quote] #page-form{width:100%;max-width:none;min-height:0;margin:0;padding-left:0;padding-right:0;border:0;border-radius:0;box-shadow:none;background:transparent}
/* Q1 exposes choice-group errors before the regular engine marks the whole stage. */
${errorStage}>.accordion-trigger :is(.qcopy strong,.ui-badge-label,.t-acc-chevron,.t-acc-chevron svg){color:var(--order-control-error,#d33443)}
${errorStage}>.accordion-trigger .stage-check{background:#fff0f2;color:var(--order-control-error,#d33443)}
${errorStage}>.accordion-trigger .stage-check path{stroke:var(--order-control-error,#d33443)}
/* The initial SKU stays inside its accordion, without another framed editor. */
#order-app-quote [data-research-quote] #section-q1 #sku-editor{border:0;box-shadow:none;background:transparent;padding-inline:0}
/* Paint the individual missing choices while their group remains unframed. */
#order-app-quote [data-research-quote] .sku-editor .picks[aria-invalid=true]{border:0;outline:0;box-shadow:none}
#order-app-quote [data-research-quote] .sku-editor .pick[aria-invalid=true]{border:0;background:#fff0f2;color:#b42332;outline-color:var(--ui-danger,#d92d48);box-shadow:none}
#order-app-quote [data-research-quote=simple] #section-q1 #q1-step-actions[hidden]{display:none}
#order-app-quote [data-research-quote] .sku-editor .ui-field-title[data-order-invalid=true]{color:var(--ui-danger,#d92d48)}
#order-app-quote [data-research-quote] #add-controls>.add-row,#order-app-quote [data-research-quote] #section-q3 .add-row{display:block;width:100%;padding-inline:0}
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

#order-app-quote [data-research-quote] #section-q3 :is(.q3-information-group,.q3-contact-grid,.q3-contact-cell,.q3-products-frame,.q3-item-copy){text-align:left;justify-items:start}
#order-app-quote [data-research-quote] #section-q3 .q3-contact-copy-action{justify-self:start;min-height:40px;padding-block:8px}
/* Address and contact actions share the regular left-aligned grid. */
#order-app-quote [data-research-quote=detailed] #section-q3 .q3-address-row,
#order-app-quote [data-research-quote=detailed] #section-q3 .q3-contact-grid{justify-self:stretch;width:100%;min-width:0;box-sizing:border-box}
#order-app-quote [data-research-quote=detailed] #section-q3 .q3-address-row{grid-template-columns:minmax(0,1fr) auto;gap:4px;padding-bottom:8px;border-bottom:1px solid var(--line,#dee4eb)}
#order-app-quote [data-research-quote=detailed] #section-q3 .q3-site-actions{gap:0;flex-wrap:nowrap;align-self:center}
#order-app-quote [data-research-quote=detailed] #section-q3 .q3-site-actions [data-site-edit]{position:static;width:auto;overflow:visible;text-indent:0;color:var(--blue);font-weight:600}
#order-app-quote [data-research-quote=detailed] #section-q3 .q3-site-actions [data-site-edit]::before{content:"";position:absolute;inset:0 88px 0 0}
#order-app-quote [data-research-quote] #section-q3 .q3-site-accordion,#order-app-quote [data-research-quote] #section-q4 .q4-body-item{margin-block:8px}
#order-app-quote [data-research-quote] .q3-site-accordion>.accordion-trigger,#order-app-quote [data-research-quote] .q4-body-toggle{touch-action:pan-y}
/* Customer quotes retain their mobile reading width on a desktop canvas. */
#order-single:has(#order-app-quote:not([hidden])) #order-app-header{box-sizing:border-box;width:min(100%,390px);margin-inline:auto;padding-inline:24px}
#order-app-quote [data-research-quote] .main{width:calc(100% - 48px);max-width:342px;margin-inline:auto}
/* The saved business preview can be valid before remote validation. */
#order-app-quote [data-research-quote=detailed] #section-q3 .q3-site-accordion[data-error=false]>.accordion-trigger>.ui-completion[data-state=draft-valid]{background:var(--stage-done-icon);color:white}
/* Keep the directory and new-site actions in one row. The empty address
 * book uses a single full-width button. A guest has neither action. */
/* Guests have no business actions row to separate the region and submit controls. */
#order-app-quote [data-research-quote=simple] #section-q3 .r3-saved-business-actions[hidden]+.stage-footer{padding-block-start:var(--ui-field-nested-gap)}
@media(forced-colors:none){#order-app-quote #saved-business-picker :is(.directory-link,.directory-scope select,.directory-next):focus-visible{outline:none}}
@media(forced-colors:none){
  #order-app-quote :is(#site-directory-choice,#saved-business-picker) input:focus-visible+.q4-check-icon{outline:none}
}
#order-app-quote [data-research-quote] #section-q3 .qa-combo-editable[data-error=true] .t-acc-chevron{color:var(--ui-danger,#b42332)}
#order-app-quote [data-research-quote] #site-editor-dialog .r3-input-glyphs>span{font-weight:inherit;letter-spacing:inherit}
`;
