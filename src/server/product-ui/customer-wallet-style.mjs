export const customerWalletCss = `
:root{--ink:#191f28;--font:Pretendard,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
*{box-sizing:border-box}body{margin:0;background:#fff;color:var(--ink);font-family:var(--font)}button,input,select{font:inherit}button{cursor:pointer;color:inherit}button:focus-visible,summary:focus-visible,[tabindex]:focus-visible{outline:0}@media(forced-colors:active){button:focus-visible,summary:focus-visible,[tabindex]:focus-visible{outline:2px solid Highlight;outline-offset:2px}}
#order-single{min-height:100dvh}#order-app-header{height:122px;padding:0 var(--header-gutter) 44px;--header-gutter:26px;position:relative;z-index:60;display:flex;align-items:center;background:#fff}
#order-app-header [data-app-brand]{flex:1;min-width:0}#order-app-header [data-app-back]{display:flex;align-items:center;justify-content:flex-start;position:absolute;bottom:0;inset-inline-start:calc(var(--header-gutter) - 8px);width:44px;height:44px;margin:0;padding:0;background:transparent;border:0;color:#191f28}
#order-app-header .order-product-brand.obm-brand{font-family:var(--font)}[hidden]{display:none!important}
#order-app-status{margin:8px 24px;padding:12px;background:#f1f5fa;border-radius:12px}
#order-app-page{min-height:calc(100dvh - 122px)}.passes-page{width:min(100%,960px);margin:auto}.passes-page .row,.pass-toolbar,.site-chips,.pass-view,.deck-controls{display:flex;align-items:center;gap:8px}.between{justify-content:space-between}
.passes-page button{border:0}.passes-page .btn,.passes-page .icon-btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;border-radius:10px;padding:8px 12px;background:#eff2f6;font-weight:650}
.passes-page .btn.primary{background:#315de6;color:white}.passes-page .pass-stage{position:relative}.passes-page .pass-stage.is-deck{height:292px;margin:14px 12px 24px}
.pass-stage.is-deck>.order-pass{height:260px;position:absolute;inset:0;transform:translateY(calc(var(--stack)*5px)) rotate(var(--deck-turn));transform-origin:center 90%;transition:transform .24s ease}
.pass-stage.is-deck>.order-pass:nth-child(n+5){visibility:hidden}.pass-stage.is-deck>.order-pass[style*="--stack: 0"]{visibility:visible}
.pass-toolbar svg,.collection-search svg,.pass-open svg,.deck-controls svg{width:18px;height:18px;vertical-align:middle}
.tone-active .pass-state,.pass-state.tone-active{color:#265ab5;background:#e8f0ff}.tone-review .pass-state,.pass-state.tone-review{color:#715e2e;background:#f7efd7}.tone-expired .pass-state,.pass-state.tone-expired{background:#e7eaee;color:#546373}
.deck-controls{justify-content:center}.expired-reminder{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:12px 0;border-radius:12px;background:#fff4db;padding:12px;font-size:13px}
.passes-page .empty{display:grid;justify-items:center;gap:14px;padding-top:20px}.empty-ticket{display:grid;place-items:center;gap:18px;padding:28px;width:min(100%,330px)}
.collection-search summary{display:flex;align-items:center;cursor:pointer;list-style:none}.collection-search .pass-search{padding:5px 0 14px}.tag-field,.tag-list{display:flex;align-items:center;gap:5px;flex-wrap:wrap}.tag-field{padding:6px 8px;background:#fff;border-radius:10px}.tag-field input{min-width:55px;flex:1;background:transparent;border:0}
.tag-suggestions:not(.is-open){display:none}.tag-suggestions,.search-results{display:grid;gap:5px}.tag-suggestions button,.quote-search-row{padding:10px;border-radius:7px;background:#fff;text-align:left}.quote-search-row{display:flex;width:100%;justify-content:space-between}.row-copy{display:grid}
.expanded-pass .ticket-detail{padding:20px}.ticket-item{display:grid;grid-template-columns:minmax(0,1fr) auto}.ticket-item small{grid-column:1/-1}.tear-confirm{padding:16px;border-radius:12px;background:#eff3fa}.pass-loading{min-height:220px}.deck-position{font-size:14px}
@media(min-width:768px){#order-app-header{--header-gutter:max(28px,calc((100vw - 960px)/2))}}
@media(prefers-reduced-motion:reduce){.pass-stage.is-deck>.order-pass{transition:none}}
`;
