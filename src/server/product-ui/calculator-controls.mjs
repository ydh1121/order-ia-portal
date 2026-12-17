import {calculatorSiteCss} from './calculator-sites.mjs';

// Keep the regular title, navigation commands and accordion owner. The title
// uses the two-line hierarchy of introduction step 1 at every viewport size.
export function calculatorHeadingMarkup(markup){
  const source=/(<section id="page-form"[^>]*>)(<div class="nav">[\s\S]*?<\/div>)<h1 id="form-title">어떤 계란의 최저가를 알아볼까요\?<\/h1>/;
  if(!source.test(markup))throw Error('CALCULATOR_HEADING_SOURCE_CHANGED');
  const heading='<header class="calculator-heading"><h1 id="form-title">어떤 계란의 최저가를 <br>알아볼까요?</h1></header>';
  return markup.replace(source,(_,page,nav)=>page+heading+nav);
}

export const calculatorButtonColors = {
  rest: '#f1f3f6',
  hover: '#e7ecf3',
  ink: '#20272a',
  selected: '#315dde',
};

const surface=':is(#page-form,dialog.q1-sku-dialog,dialog.ui-editor-dialog,dialog.q4-regular-dialog:not(:where([data-consult-calendar],[data-order-calendar])))';
const choices=':is(.ui-choice,.ui-choice-row,.ui-button[aria-pressed],.simple-inline-order button[aria-pressed],.q4-order-options button,.q4-mode-choices input+span,.qa-week-choice button,.qa-day-weekrow button[aria-pressed],.qa-holiday-days button,.qa-calendar-grid button[aria-pressed],.q4-week-days button,.q4-off-days button)';
const actions=':is(.ui-transaction-action,.ui-continue-action,.ui-cancel-action,.ui-button,.subaction,.link-button,.qa-calendar-heading .ui-icon-button):not(:where(#add-line,#add-site,[data-order-saved-business-open],[data-order-new-business],.ui-field-trigger,.qa-combo-trigger))';
const selected=':is([aria-pressed=true],[aria-selected=true],input:checked+span)';

export const calculatorControlsCss=`
/* The heading and the accordion grid share their parent’s content edge. */
#app > #page-form.form.t-page{padding-block-start:0}
#page-form > .calculator-heading{
  box-sizing:border-box;width:100%;margin:0 0 20px;
  padding:46px 0 0;background:transparent;border:0;
}
#page-form > .calculator-heading > #form-title{
  margin:0;padding:0;font-size:25px;line-height:35.5px;letter-spacing:-1.05px;
  font-weight:700;color:#20272b;text-align:left;word-break:keep-all;
}
@media(max-height:720px){#page-form > .calculator-heading{padding-block-start:20px}}
/* The primary fill is the blue in the original regular quote stylesheet.
 * Resting controls use a neutral fill. Focus rings still belong to the
 * interactive control and date/text fields keep their input affordances. */
${surface}{
  --calc-choice-surface:${calculatorButtonColors.rest};--calc-choice-hover:${calculatorButtonColors.hover};--calc-selected:${calculatorButtonColors.selected};
  --ui-choice-selected-bg:var(--calc-selected);--ui-choice-selected-color:#fff;
}
${surface} ${choices},
${surface} ${actions}{border:0;background:var(--calc-action-fill,var(--calc-choice-surface));color:var(--calc-action-ink,var(--ink,${calculatorButtonColors.ink}))}
@media(hover:hover){
  ${surface} ${choices}:not(:disabled,[aria-disabled=true],${selected},[aria-invalid=true]):hover,
  ${surface} ${actions}:not(:disabled,[aria-disabled=true],.ui-button--primary,.ui-transaction-action--primary,.ui-transaction-action--danger,.ui-continue-action,.filled):hover{background:var(--calc-choice-hover)}
}
${surface} ${choices}${selected},${surface} ${choices}${selected}:is(:hover,:active),
${surface} :is(.ui-transaction-action--primary,.ui-button--primary,.ui-continue-action,.subaction.filled){border:0;background:var(--calc-selected);color:#fff}
${surface} :is(.ui-transaction-action--primary,.ui-button--primary,.ui-continue-action,.subaction.filled){--calc-action-fill:var(--calc-selected);--calc-action-ink:#fff}
${surface} .ui-choice-row[aria-selected=true] :is(.ui-choice-row__meta,.ui-choice-row__icon){color:inherit}
${surface} .sku-editor .q1-egg{fill:#bfc7d1;stroke:none}
${surface} .pick[aria-pressed=true] .q1-egg{fill:#fff;stroke:none}
${surface} :is(.ui-transaction-action--danger,.ui-button--destructive){--calc-action-fill:#fff0f2;--calc-action-ink:#b42332;border:0;background:#fff0f2;color:#b42332}
${surface} ${choices}[aria-invalid=true]{border:0;background:#fff0f2;color:#b42332}
${surface} ${choices}[aria-invalid=true] .q1-egg{fill:currentColor;stroke:none}
${surface} :is(${choices},${actions}):is(:disabled,[aria-disabled=true]){border:0;background:#f5f6f8;color:#77818e}
/* Product rows in the order-method accordion share one text inset in both states. */
#section-q4 #allocations-delivery:has(> .q4-body-item) {
  display: grid;
  gap: 8px;
}
#page-form #section-q4 #allocations-delivery > .q4-body-item {
  --q4-item-inset: 16px;
  margin: 0;
  border: 0;
  border-radius: 10px;
  background: var(--surface-soft, #f5f7fa);
}
#section-q4 .q4-body-item .q4-body-toggle {
  box-sizing: border-box;
  padding-inline: var(--q4-item-inset);
  border-radius: 10px;
}
#section-q4 .q4-body-panel-inner {
  margin-inline: var(--q4-item-inset);
}
#section-q4 .q4-body-assignment-action {
  margin-block: 0 12px;
}
#section-q4 .q4-body-panel-inner .q4-body-site .allocation-summary {
  padding-inline: 0;
}

/* The detailed delivery editor keeps its three independent choices. */
:is(.q4-regular-dialog [data-section="delivery"]>.qa-mode-choices,.q4-regular-dialog .qa-site-mode>.qa-mode-choices){display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding:0;background:transparent}
:is(.q4-regular-dialog [data-section="delivery"]>.qa-mode-choices,.q4-regular-dialog .qa-site-mode>.qa-mode-choices) button{border-radius:999px;min-width:0;min-height:44px;padding-inline:3px;line-height:1.3;word-break:keep-all}
/* Simple Q4. Three equal rows per column keep the selected text centered at
 * every responsive width. The stationary highlight is shared by both columns. */
#page-form .simple-order-picker{
  --period-row:max(44px,2.75rem);
  display:grid;grid-template-columns:repeat(2,minmax(0,1fr));width:100%;min-width:0;
}
#page-form .simple-order-picker :is(#simple-order-kinds,#simple-flex-basis){
  display:grid;grid-template-columns:minmax(0,1fr);gap:8px;min-width:0;
}
#page-form .period-label{display:flex;justify-content:space-between;align-items:center;gap:4px;font-size:var(--type-small,.875rem);font-weight:600;color:var(--ink,#20272b);padding-inline-end:12px}
#page-form #simple-flex-basis .period-label{padding-inline:12px 0}
#page-form .period-label span{font-size:var(--type-meta,.75rem);font-weight:500;color:#617387;white-space:nowrap;font-variant-numeric:tabular-nums}
#page-form .period-label span:not(:empty){position:relative;padding-inline-start:14px}
#page-form .period-label span:not(:empty)::before,#page-form .period-label span:not(:empty)::after{
  content:"";position:absolute;left:1px;top:calc(50% - 5px);width:5px;height:5px;
  border-top:1.5px solid currentColor;border-left:1.5px solid currentColor;transform:rotate(45deg)
}
#page-form .period-label span:not(:empty)::after{top:calc(50% - 1px);transform:rotate(225deg)}
#page-form .period-track{position:relative;isolation:isolate;overflow:hidden;background:#f5f7fa;border-radius:12px 0 0 12px}
#page-form #simple-flex-basis .period-track{border-radius:0 12px 12px 0}
#page-form .period-track::before{content:'';position:absolute;z-index:-1;inset:var(--period-row) 0;background:#e5edff}
#page-form .period-track:has([aria-invalid=true])::before{background:#fff0f2}
#page-form .period-track:has([aria-disabled=true])::before{background:#edf0f5}
#page-form #simple-flex-basis .period-track::after{content:'';position:absolute;top:50%;left:0;height:18px;width:1px;background:#c8d4ed;transform:translateY(-50%)}
#page-form .period-wheel{
  position:relative;height:calc(3 * var(--period-row));box-sizing:border-box;overflow-y:auto;overscroll-behavior-y:contain;
  scroll-snap-type:y mandatory;scrollbar-width:none;touch-action:pan-y pinch-zoom;user-select:none;-webkit-user-select:none;
  mask-image:linear-gradient(transparent,#000 14%,#000 86%,transparent);font-variant-numeric:tabular-nums;cursor:grab;
}
#page-form .period-wheel::-webkit-scrollbar{display:none}
#page-form .period-wheel::before,#page-form .period-wheel::after{content:'';display:block;height:var(--period-row)}
#page-form .period-wheel[data-dragging]{cursor:grabbing;scroll-snap-type:none}
#page-form .period-wheel[aria-disabled=true]{overflow:hidden;cursor:default;touch-action:auto}
#page-form .period-wheel :is(.period-option,.period-placeholder){
  display:grid;place-items:center;height:var(--period-row);scroll-snap-align:center;
  font-size:var(--type-small,.875rem);line-height:1.35;white-space:nowrap;color:#526174;
}
#page-form .period-placeholder[hidden]{display:none!important}
#page-form .period-wheel .period-placeholder{color:#617387}
#page-form .period-wheel [aria-selected=true]{color:#234cc2;font-weight:700}
#page-form .period-wheel[aria-invalid=true] .period-placeholder{color:#b42332}
@media(hover:hover){#page-form .period-wheel:not([data-dragging]) [aria-selected=false]:hover{color:#234cc2;cursor:pointer}}
@media(forced-colors:none){#page-form .period-wheel:focus-visible{outline:0;box-shadow:none}}
@media(forced-colors:active){#page-form .period-wheel{mask-image:none}#page-form .period-wheel [aria-selected=true]{outline:2px solid SelectedItem;outline-offset:-2px}}
/* Keep the approved date-field.css sizing, grid, weekend and holiday colors. */
${calculatorSiteCss}
`;
