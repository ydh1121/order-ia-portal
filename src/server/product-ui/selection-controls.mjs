// Product labels keep their own input, native keyboard behavior and submission.
// Only labels which display a checkbox or radio mark opt in. Switches and
// segmented choices have separate paint and retain their original hit areas.
export function mountSelectionControls(doc) {
  const rows = [
    '.check-row', '.q4-check-row', '.radio-row', '.journey-check', '.recovery-methods label',
    '.consult-ticket label', '.consult-topics label', '.journey-input fieldset label',
    '.qa-choice-demo label', '.pw-check', '#price-workspace th label', '#price-workspace td label'
  ].join(',');
  const selector = 'input:is([type="checkbox"],[type="radio"]):not([role="switch"])';
  const ns = 'http://www.w3.org/2000/svg';
  function paint(input) {
    const row = input.parentElement;
    if (!row?.matches(rows)) return;
    let mark = input.nextElementSibling;
    if (mark?.classList.contains('order-choice-mark')) return;
    if (!mark?.classList.contains('q4-check-icon')) {
      mark = doc.createElement('i');
      input.after(mark);
    }
    mark.classList.add('order-choice-mark');
    mark.setAttribute('aria-hidden', 'true');
    row.classList.add('order-choice-row');
    if (input.type === 'checkbox') {
      const svg = doc.createElementNS(ns, 'svg'), path = doc.createElementNS(ns, 'path');
      svg.setAttribute('viewBox', '0 0 16 16');
      svg.setAttribute('focusable', 'false');
      path.setAttribute('d', 'M3 8l3.2 3.3L13 4.5');
      path.setAttribute('pathLength', '1');
      svg.append(path);
      mark.replaceChildren(svg);
    }
  }
  function scan(node) {
    if (node.matches?.(selector)) paint(node);
    if (node.firstElementChild) for (const input of node.querySelectorAll(selector)) paint(input);
  }
  scan(doc);
  const observer = new doc.defaultView.MutationObserver(records => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType === 1 && node.namespaceURI !== ns && !node.classList.contains('order-choice-mark')) scan(node);
      }
    }
  });
  observer.observe(doc.documentElement, {childList:true,subtree:true});
  return () => observer.disconnect();
}

// Checkbox check, Transitions.dev 25. The normalized real SVG path reverses
// from its current position on a fast uncheck and needs no timer or event.
// Older active screen bodies retain more-specific local focus rules. Keep the
// markup and frozen styles intact; this stylesheet is mounted only in live UI.
const retainedButton = '#order-single :is(.ob button,.obm-brand .obm-trigger,.obm-panel button,.integrated-provider,.otp-digit,.opening-date-sheet .wheel-column,.file-drop,.consult-date-dialog .qa-calendar-grid button,.qa-quote *,.journey-page button,[data-order-result] button):focus-visible';
const retainedStack = '#order-single .qa-quote .qf-stack:focus-within';
const withoutError = ':not(:where([aria-invalid=true],.is-error,.has-error,.is-over,[aria-invalid=true] *,.is-error *,.has-error *))';
export const retainedControlFocusCss = `
@media(forced-colors:none){
  ${retainedButton}${withoutError},${retainedStack}${withoutError}:not(:has([aria-invalid=true])){outline:0}
  #order-single .obm-panel .obm-row:focus-visible:not(:hover){background:transparent}
  #order-single .ob .ob-quick-items button:focus-visible:not(:hover,:active){background:#292f32}
}
@media(forced-colors:active){
  ${retainedButton}${withoutError},${retainedStack}${withoutError}:not(:has([aria-invalid=true])){outline:2px solid Highlight;outline-offset:var(--order-system-focus-offset,2px)}
  #order-single :is(.obm-brand .obm-trigger,.obm-panel .obm-row,.obm-panel .obm-back):focus-visible{--order-system-focus-offset:-2px}
}
`;

export const selectionControlsCss = `
:root{--order-choice-size:20px;--order-choice-target:44px;--order-control-neutral:#617387;--order-control-active:#315de6;--order-control-error:#d33443;--order-control-disabled:#8b95a1}
label.order-choice-row{position:relative;align-items:center;cursor:pointer}
label.order-choice-row:not(.q4-check-row):not([hidden]){display:flex}
label.order-choice-row:has(input:disabled){cursor:default}
label.order-choice-row>.order-choice-mark{
  display:inline-grid;box-sizing:border-box;place-items:center;align-self:center;
  width:var(--order-choice-size);height:var(--order-choice-size);flex:0 0 var(--order-choice-size);
  border:1.5px solid var(--order-control-neutral);border-radius:5px;background:#fff;color:#fff;
  pointer-events:none;transition:background-color 150ms ease-out,border-color 150ms ease-out
}
/* Chromium snaps a CSS border to device pixels. Paint the inside stroke at
   twice the size at 1x, keeping the shared 20px box and real input untouched. */
@media (resolution:1dppx){
  label.order-choice-row>input[type=checkbox]+.order-choice-mark{position:relative}
  label.order-choice-row>input[type=checkbox]+.order-choice-mark::after{
    content:"";position:absolute;left:50%;top:50%;box-sizing:border-box;
    width:calc(2 * var(--order-choice-size));height:calc(2 * var(--order-choice-size));
    transform:translate(-50%,-50%) scale(.5);border:3px solid;border-color:inherit;border-radius:10px;
  }
}
label.order-choice-row>input:is([type=checkbox],[type=radio]){
  position:absolute;opacity:0;width:var(--order-choice-size);height:var(--order-choice-size);
  margin:0;cursor:inherit
}
label.order-choice-row:has(>.order-choice-mark){min-block-size:var(--order-choice-row-min,var(--order-choice-target));min-inline-size:var(--order-choice-target)}
.ds .check-row,.ds .recovery-methods label{--order-choice-row-min:48px}
.ds .consent-block .check-row{--order-choice-row-min:var(--order-choice-target)}
label.order-choice-row>.order-choice-mark svg{display:block;width:16px;height:16px;overflow:visible}
label.order-choice-row>.order-choice-mark path{fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1;stroke-dashoffset:1;transition:stroke-dashoffset 150ms cubic-bezier(.22,1,.36,1)}
label.order-choice-row>input:checked+.order-choice-mark{color:#fff;border-color:var(--order-control-active);background:var(--order-control-active)}
label.order-choice-row>input:checked+.order-choice-mark path{stroke-dashoffset:0;transition-duration:350ms}
label.order-choice-row>input[type=radio]+.order-choice-mark{border-radius:50%}
label.order-choice-row>input[type=radio]:checked+.order-choice-mark::before{content:"";width:8px;height:8px;border-radius:50%;background:currentColor}
label.order-choice-row>input[type=checkbox]:indeterminate+.order-choice-mark{background:var(--order-control-active);border-color:var(--order-control-active);color:#fff}
label.order-choice-row>input[type=checkbox]:indeterminate+.order-choice-mark svg{display:none}
label.order-choice-row>input[type=checkbox]:indeterminate+.order-choice-mark::before{content:"";width:9px;height:2px;background:currentColor;border-radius:1px}
label.order-choice-row>input:focus-visible+.order-choice-mark{outline:0}@media(forced-colors:active){label.order-choice-row>input:focus-visible+.order-choice-mark{outline:2px solid Highlight;outline-offset:2px}}
label.order-choice-row>input:disabled+.order-choice-mark{border-color:#d9dfe5;background:#f5f7fa;color:var(--order-control-disabled)}
label.order-choice-row>input[aria-invalid=true]+.order-choice-mark{border-color:var(--order-control-error)}
label.q4-check-row--multiline>.order-choice-mark{align-self:flex-start}
.q4-regular-dialog .order-choice-mark.q4-just-checked{animation:none}
@media(prefers-reduced-motion:reduce){label.order-choice-row>.order-choice-mark,label.order-choice-row>.order-choice-mark path{transition:none}}
@media(forced-colors:active){label.order-choice-row>.order-choice-mark{forced-color-adjust:none;color:Canvas;border-color:CanvasText;background:Canvas}label.order-choice-row>input:checked+.order-choice-mark{color:HighlightText;background:Highlight;border-color:Highlight}label.order-choice-row>input:disabled+.order-choice-mark{color:GrayText;border-color:GrayText}}
${retainedControlFocusCss}
`;

export const directionalControlsCss = `
:is(.t-acc-chevron,.ui-chevron,.obm-chevron,.research-notification-back-direction,.t-learn-chevron) svg{color:var(--order-control-neutral)}
:is([data-complete=true]>.accordion-trigger,[aria-current=page],[aria-selected=true],.t-learn:hover) :is(.t-acc-chevron,.ui-chevron,.t-learn-chevron) svg{color:var(--order-control-active)}
:is([data-order-error-stage=true]>.accordion-trigger,[data-error=true]>.accordion-trigger,[data-order-invalid=true]>.accordion-trigger,[aria-invalid=true]) :is(.t-acc-chevron,.ui-chevron) svg{color:var(--order-control-error)}
:is(button:disabled,[aria-disabled=true]) :is(.t-acc-chevron,.ui-chevron,.t-learn-chevron) svg{color:var(--order-control-disabled)}
:is(.btn.primary,.primary[aria-current=page]) .t-learn-chevron svg{color:inherit}
`;

// The immutable catalogue and its panel-scoped projection share this fallback.
// Adapt the generic declaration for live documents without outranking their
// authored selected, invalid, hover or native editing states.
export function activeCatalogFocusCss(css) {
  const generic = /((?:\.obm-panel)?\.ds (?:\.ops-file-drop:focus-within|:focus-visible))\s*\{\s*outline:\s*3px solid #8ca8ff;\s*outline-offset:\s*3px;?\s*\}/g;
  const calculator = /((?:\.qa-(?:quote|admin) (?:button|input|select):focus-visible(?:,\s*)?)+)\s*\{\s*outline:\s*3px solid #315de65c;\s*outline-offset:\s*3px;?\s*\}/g;
  const focus = (_, selector) =>
    selector + '{outline:0}@media(forced-colors:active){' + selector + '{outline:2px solid Highlight;outline-offset:2px}}';
  return css.replace(generic, focus).replace(calculator, focus)
    .replace(/\.qa-admin \.qa-cost-day:hover,\s*\.qa-admin \.qa-cost-day:focus-visible/g, '.qa-admin .qa-cost-day:hover');
}
