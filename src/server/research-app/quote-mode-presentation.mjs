export const researchQuoteModeCss=`
/* Keep the native top layer still. Its existing content owns the white card,
 * so the entire visible surface can wobble without moving the native backdrop. */
#order-app-quote [data-research-quote] #quote-mode-dialog{--quote-mode-wobble-duration:420ms;padding:0;overflow:visible;background:transparent;box-shadow:none}
#order-app-quote [data-research-quote] #quote-mode-dialog>.q1-confirm{box-sizing:border-box;max-height:inherit;overflow:auto;overscroll-behavior:contain;margin:0;padding:1.3rem var(--ui-modal-inline,1.5rem) 1.2rem;border-radius:inherit;background:#fff;box-shadow:0 16px 58px rgb(20 30 48 / 26%);transform-origin:center;will-change:transform}
#order-app-quote [data-research-quote] #quote-mode-dialog::backdrop{backdrop-filter:blur(4px);transition:backdrop-filter var(--ui-modal-fade-open,200ms) var(--ui-ease,ease-out)}
#order-app-quote [data-research-quote] #quote-mode-dialog.is-closing::backdrop{backdrop-filter:blur(0);transition-duration:var(--ui-modal-fade-close,150ms)}
@starting-style{#order-app-quote [data-research-quote] #quote-mode-dialog[open]::backdrop{backdrop-filter:blur(0)}}
@media(prefers-reduced-motion:reduce){#order-app-quote [data-research-quote] #quote-mode-dialog::backdrop{transition:none}#order-app-quote [data-research-quote] #quote-mode-dialog>.q1-confirm{will-change:auto}}
`;
