// One control treatment for the live operator documents and the research workspace.
// Both callers supply a fixed selector, scoped away from customer and supplier pages.
export const adminControlsCss = root => `
${root}{
  --aw-line:#e4e9ef;--aw-ink:#1a2635;--aw-blue:#2856d8;--aw-bg:#f4f6f9;--aw-control:44px;
  --aw-transition:background-color .16s ease,color .16s ease,border-color .16s ease,box-shadow .16s ease,scale .14s ease
}
${root} :is(.aw-button,.ops-actions .btn,.ops-heading .btn,.qa-admin-heading .btn,.qa-detail-drawer .btn,.ops-panel .btn,.ops-staff-login .btn,.ops-record-action button,.qa-table-detail,.qa-widget-edit button,.ops-tabs button,.ops-day-options button,.ops-decision-options button,.ops-week button,.aw-grid button,.ops-nav,.qa-admin-nav-item,.ops-link){transition:var(--aw-transition);cursor:pointer;touch-action:manipulation}
${root} :is(.aw-button,.ops-actions .btn,.ops-heading .btn,.qa-admin-heading .btn,.qa-detail-drawer .btn,.ops-panel .btn,.qa-widget-edit button,.ops-link){display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;min-height:var(--aw-control);height:auto;min-width:0;max-width:100%;padding:8px 16px;gap:8px;border-radius:10px;font:inherit;font-size:14px;font-weight:640;line-height:1.4;word-break:keep-all;white-space:normal}
${root} :is(.aw-button,.ops-actions .btn.secondary,.ops-heading .btn.secondary,.qa-admin-heading .btn.secondary,.ops-panel .btn.secondary,.ops-link,.qa-widget-edit button){border:1px solid var(--aw-line);background:#fff;color:#374a61}
${root} .ops-actions{display:flex;align-items:stretch;flex-wrap:wrap;gap:8px}
${root} button:disabled{cursor:not-allowed}
${root} .ops-funnel{gap:4px}
${root} .ops-funnel button{min-height:var(--aw-control);gap:8px;padding:4px 0;font-size:14px;color:var(--aw-ink)}
${root} .ops-funnel button strong{font-size:14px;width:max-content;justify-self:end}
${root} .ops-funnel button[aria-pressed=true]{color:var(--aw-blue);font-weight:700}
${root} :is(.ops-funnel button,.pm-motion-nav a,.pm-motion-nav button):focus-visible{outline:revert;outline-offset:revert}
${root} .ops-funnel button:disabled{pointer-events:none}
${root} .ops-chart-output{font-size:14px;color:var(--aw-ink);font-weight:600}
@media(hover:hover){
 ${root} :is(.aw-button,.ops-actions .btn,.ops-heading .btn,.ops-panel .btn,.qa-admin-heading .btn,.qa-detail-drawer .btn,.qa-table-detail,.ops-record-action button,.qa-widget-edit button,.ops-tabs button,.ops-day-options button,.ops-decision-options button,.ops-week button,.aw-grid button,.ops-link):not(:disabled,.primary,[aria-pressed=true],[aria-current=page]):hover{background:#e7efff;color:#204bc8;border-color:#cbdcff}
 ${root} :is(.ops-actions,.ops-heading,.ops-panel,.qa-detail-drawer) .btn.primary:not(:disabled):hover{background:#234bd4;box-shadow:0 3px 10px #3456df24}
}
${root} :is(.aw-button,.ops-actions .btn,.ops-heading .btn,.qa-admin-heading .btn,.qa-table-detail,.ops-record-action button,.ops-tabs button,.ops-day-options button,.ops-decision-options button,.aw-grid button):enabled:active{scale:.98}
@media(max-width:900px){
 ${root} .ops-actions .btn{flex:1 1 auto}
}
@media(prefers-reduced-motion:reduce){${root} :is(button,tbody tr){transition:none!important;scale:1!important}}
@media(forced-colors:active){${root} :is(button[aria-pressed=true],button[aria-current=page]){outline:2px solid Highlight;outline-offset:-2px}}
`;
