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
#order-app-quote [data-research-quote] #page-form :is(#section-q1,#section-q4) .stage-footer{margin-block-start:var(--ui-field-nested-gap)}
#order-app-quote [data-research-quote] #section-q3 .add-row{padding-block:var(--ui-field-nested-gap)}
#order-app-quote [data-research-quote] #q3-sites .q4-check-row{gap:var(--ui-action-gap)}
/* The regular calculator uses #page-form, not the retained .qa-quote shell.
 * Keep the card state, validation, text field and keyboard navigation intact. */
#order-app-quote [data-research-quote] .simple-count-field #simple-site-count{width:7ch;min-width:7ch;--ui-egg-min-ch:7}
#order-app-quote [data-research-quote] :is(#err-q2,#err-q3):not([hidden]){display:block;margin:8px 0 0;line-height:1.5;color:var(--ui-danger,#b42332);word-break:keep-all}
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
#order-app-quote [data-research-quote=simple] #body-q2 #err-q2:not([hidden]){margin:4px 0 0}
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
#order-app-quote [data-research-quote=simple] #section-q1 #q1-step-actions[hidden]{display:none}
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
@media(prefers-reduced-motion:reduce){#order-app-quote [data-research-quote] #page-form>.stack>.t-acc{transition:none}}
/* Keep the directory and new-site actions in one row. The empty address
 * book uses a single full-width button. A guest has neither action. */
/* Guests have no business actions row to separate the region and submit controls. */
#order-app-quote [data-research-quote=simple] #section-q3 .r3-saved-business-actions[hidden]+.stage-footer{padding-block-start:var(--ui-field-nested-gap)}
@media(forced-colors:none){#order-app-quote #saved-business-picker :is(.directory-link,.directory-scope select,.directory-next):focus-visible{outline:none}}
@media(forced-colors:none){
  #order-app-quote :is(#site-directory-choice,#saved-business-picker) input:focus-visible+.q4-check-icon{outline:none}
}
#order-app-quote [data-research-quote] #section-q3 .simple-region-field .qa-combo-editable[data-error=true]{background:#fff0f2;border-color:var(--ui-danger,#b42332)}
#order-app-quote [data-research-quote] #section-q3 .qa-combo-editable[data-error=true] :is(input,.t-acc-chevron){color:var(--ui-danger,#b42332)}
/* Give editable mobile fields their full size before focus. Keep pinch zoom
 * available and leave the unit labels, checkboxes and quantity controls alone. */
@media(max-width:600px),(pointer:coarse){
  #order-app-quote [data-research-quote] :is(#section-q3,#q4-regular-dialog) .qa-combo-editable input,
  #order-app-quote [data-research-quote] :is(#section-q4,#q4-regular-dialog) .qa-date-segments input[data-order-date-part],
}
#order-app-quote [data-research-quote] #site-editor-dialog .r3-input-glyphs>span{font-weight:inherit;letter-spacing:inherit}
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
/* Nested address search leaves the parent edge visible even at 320px. */
#order-app-quote [data-research-quote] #address-editor-dialog[data-modal-variant]{width:min(calc(var(--ui-modal-editor-width,29rem) - 2rem),calc(100vw - 3.5rem))}
${researchQuoteModeCss}
`;
