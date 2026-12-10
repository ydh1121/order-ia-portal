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
export const selectionControlsCss = `
:root{--order-choice-size:20px;--order-choice-target:44px;--order-control-neutral:#617387;--order-control-active:#315de6;--order-control-error:#d33443;--order-control-disabled:#8b95a1}
label.order-choice-row{position:relative;align-items:center;cursor:pointer}
label.order-choice-row:not(.q4-check-row){display:flex}
label.order-choice-row:has(input:disabled){cursor:default}
label.order-choice-row>.order-choice-mark{
  display:inline-grid;box-sizing:border-box;place-items:center;align-self:center;
  width:var(--order-choice-size);height:var(--order-choice-size);flex:0 0 var(--order-choice-size);
  border:1.5px solid var(--order-control-neutral);border-radius:5px;background:#fff;color:#fff;
  pointer-events:none;transition:background-color 150ms ease-out,border-color 150ms ease-out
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
`;

export const directionalControlsCss = `
:is(.t-acc-chevron,.ui-chevron,.obm-chevron,.research-notification-back-direction,.t-learn-chevron) svg{color:var(--order-control-neutral)}
:is([data-complete=true]>.accordion-trigger,[aria-current=page],[aria-selected=true],.t-learn:hover) :is(.t-acc-chevron,.ui-chevron,.t-learn-chevron) svg{color:var(--order-control-active)}
:is([data-order-error-stage=true]>.accordion-trigger,[data-error=true]>.accordion-trigger,[data-order-invalid=true]>.accordion-trigger,[aria-invalid=true]) :is(.t-acc-chevron,.ui-chevron) svg{color:var(--order-control-error)}
:is(button:disabled,[aria-disabled=true]) :is(.t-acc-chevron,.ui-chevron,.t-learn-chevron) svg{color:var(--order-control-disabled)}
:is(.btn.primary,.primary[aria-current=page]) .t-learn-chevron svg{color:inherit}
`;
