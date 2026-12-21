export const savedQuoteCss=`
#order-single .research-saved-quote-panel{min-width:0;padding:0 4px;color:#20272b;font-family:var(--font);letter-spacing:-.025em}
#order-single .research-saved-quote-panel :is(.sq-body,.sq-list,.sq-entry,.sq-status,.sq-copy){list-style:none;margin:0;padding:0;min-width:0}
#order-single .research-saved-quote-panel :is(.sq-action,.sq-archive,.sq-resume,.sq-ticket,.sq-show-all,.sq-all-close){font:600 14px/1.45 var(--font);letter-spacing:inherit;cursor:pointer;padding:0;border:0;min-height:44px;text-align:left;box-shadow:none;color:inherit;background:transparent}
#order-single .research-saved-quote-panel button:focus-visible{outline:0}
#order-single .research-saved-quote-panel .sq-controls{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0 8px;min-height:44px;margin:0 2px 8px}
#order-single .sq-controls .sq-count{font-size:14px;font-weight:650}
#order-single .research-saved-quote-panel .sq-number{margin-left:5px;color:#315de6;font-variant-numeric:tabular-nums}
#order-single .sq-body :is(button.sq-archive,button.sq-show-all){font-size:13px;color:#53627a;display:flex;align-items:center;gap:4px;padding:0 2px}
#order-single .sq-body>button.sq-show-all{margin:4px 0 0 auto}
#order-single .research-saved-quote-panel .sq-list{display:grid;gap:10px}
#order-single .sq-list button.sq-ticket{--sq-stub-width:72px;--sq-edge:#dce1e9;display:grid;grid-template-columns:var(--sq-stub-width) minmax(0,1fr) 20px;align-items:center;width:100%;gap:10px;padding-right:10px;background:white;border-radius:15px;overflow:hidden;min-height:96px;position:relative;
mask:radial-gradient(circle at var(--sq-stub-width) 0,transparent 4px,#000 5px) top /100% 51% no-repeat,radial-gradient(circle at var(--sq-stub-width) 100%,transparent 4px,#000 5px) bottom /100% 51% no-repeat}
/* Paint one uninterrupted edge above both the filled stub and the body. */
#order-single .sq-list button.sq-ticket::after{content:'';position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 0 0 1px var(--sq-edge);pointer-events:none}
#order-single .sq-stub{position:relative;display:grid;align-content:center;justify-items:center;gap:3px;align-self:stretch;color:white;background:var(--blue,#315de6);font-variant-numeric:tabular-nums}
/* The ticket mask clips the inner radius of both arcs, leaving a 1px rim. */
#order-single .sq-stub::after{content:'';position:absolute;inset-block:0;right:-6px;width:12px;pointer-events:none;background:radial-gradient(circle at 50% 0,var(--sq-edge) 5px,transparent 6px),radial-gradient(circle at 50% 100%,var(--sq-edge) 5px,transparent 6px)}
#order-single .sq-stub .sq-date{font-size:15px;font-weight:700}
#order-single .sq-stub .sq-deadline{font-size:11px;font-weight:550}
#order-single .sq-info{min-width:0;display:grid;gap:2px;padding-block:13px}
#order-single .sq-info>*{white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
#order-single .sq-info .sq-site{color:#20272b;font-size:15px;font-weight:700}
#order-single .sq-info .sq-product,#order-single .sq-info .sq-issued{font-size:13px;font-weight:500;color:#526176}
#order-single .sq-info .sq-total{white-space:normal;overflow-wrap:anywhere;word-break:keep-all;font-size:16px;font-weight:700;font-variant-numeric:tabular-nums;color:#244fc9}
#order-single [data-saved-pass=expired] .sq-stub{background:#ebeff4;color:#526176}
#order-single dialog.sq-all[open]{position:fixed;inset:0;margin:auto;width:min(420px,calc(100% - 32px));height:max-content;max-height:calc(100dvh - 40px);padding:0;border:0;border-radius:22px;overflow:auto;background:white;color:inherit;text-align:left;overscroll-behavior:contain}
#order-single dialog.sq-all::backdrop{background:rgb(22 31 49 / 38%);backdrop-filter:blur(7px)}
#order-single .sq-all-content{padding:0 16px 16px}
#order-single .sq-all-header{display:flex;position:sticky;top:0;z-index:1;align-items:center;justify-content:space-between;gap:8px;padding:8px 0;background:white}
#order-single .sq-all-header .sq-all-title{margin:0;font:700 16px/1.45 var(--font);letter-spacing:inherit}
#order-single .sq-all-header button.sq-all-close{min-width:44px;text-align:center;color:#53627a}
#order-single .sq-all .sq-entry{scroll-margin-top:64px}
#order-single .sq-all .sq-search{display:block;width:100%;min-width:0;min-height:44px;margin:0 0 12px;padding:10px 12px;border-radius:12px;border:0;background:#f2f4f6;color:#20272b;font:500 14px/1.45 var(--font)}
#order-single .sq-body .sq-message{padding:24px 8px 12px;text-align:center;word-break:keep-all}
#order-single .sq-message .sq-title{display:block;font-size:16px;font-weight:700;line-height:1.5}
#order-single .sq-message .sq-copy,#order-single .research-saved-quote-panel .sq-status,#order-single .sq-all .sq-empty-search{margin:6px 0;font-size:13px;font-weight:450;color:#526176;line-height:1.6}
#order-single .sq-message .sq-icon{display:block;width:52px;height:34px;border-radius:8px;background:#e5edff;margin:0 auto 20px;position:relative;transform:scaleX(-1) rotate(-8deg);mask:radial-gradient(circle 4px at 36px 0,transparent 3px,#000 4px) top/100% 51% no-repeat,radial-gradient(circle 4px at 36px 100%,transparent 3px,#000 4px) bottom/100% 51% no-repeat}
#order-single .sq-icon::before,#order-single .sq-icon::after{content:'';position:absolute}
#order-single .sq-icon::before{left:8px;top:12px;width:18px;height:3px;border-radius:9px;background:#4669d5;box-shadow:0 7px #92b1ff}
#order-single .sq-icon::after{left:35px;inset-block:3px;border-left:2px dashed #92b1ff}
#order-single [data-saved-state=denied] .sq-icon{width:34px;height:28px;margin-top:10px;mask:none;transform:none;background:#dbe2eb;border-radius:7px}
#order-single [data-saved-state=denied] .sq-icon::before{left:7px;top:-12px;width:20px;height:15px;box-sizing:border-box;border:3px solid #617387;border-bottom:0;border-radius:12px 12px 0 0;background:none;box-shadow:none;z-index:-1}
#order-single [data-saved-state=denied] .sq-icon::after{width:4px;height:10px;top:9px;left:15px;border:none;background:#617387;border-radius:8px}
#order-single .research-saved-quote-panel .sq-action{margin-top:16px;min-height:46px;width:100%;background:#315de6;color:white;border-radius:12px;text-align:center}
/* Own both gaps here. The 52×34 ticket tilts 3.5px above its layout box. */
#order-single .obm-panel .obm-panel-head:has(+ .obm-panel-content [data-saved-state=empty] .sq-message:first-child){margin-bottom:0}
#order-single [data-saved-state=empty] .sq-message{--sq-empty-gap:32px;padding-top:calc(var(--sq-empty-gap) + 3.5px)}
#order-single [data-saved-state=empty] .sq-message .sq-action{margin-top:var(--sq-empty-gap)}
#order-single .research-saved-quote-panel .sq-drafts{margin-top:12px;padding:6px 3px 0;border-top:1px solid #e8edf3}
#order-single .sq-drafts button.sq-resume{display:grid;grid-template-columns:1lh minmax(0,1fr) 20px;gap:8px;align-items:center;font-size:13px;width:100%;padding-right:2px;color:#475872}
#order-single .sq-resume .research-order-icon{width:1lh;height:1lh}
#order-single .research-saved-quote-panel .sq-status:empty{display:none}
@media(pointer:coarse),(max-width:600px){#order-single .sq-all .sq-search{font-size:16px}}
@media(max-width:359px){#order-single .sq-info .sq-total{font-size:15px}}
@media(hover:hover){
  #order-single .research-saved-quote-panel :is(button.sq-archive,button.sq-show-all,button.sq-resume,button.sq-all-close):hover,#order-single .research-saved-quote-panel button:hover .obm-chevron{color:var(--blue,#315de6)}
  #order-single .sq-list button.sq-ticket[data-saved-pass=expired]:hover{--sq-edge:#a6b4cb}
  #order-single .sq-list button.sq-ticket[data-saved-pass=active]:hover{--sq-edge:var(--blue,#315de6)}
  #order-single .research-saved-quote-panel .sq-action:hover{background:#214cd2}
}
@media(forced-colors:active){
  #order-single .research-saved-quote-panel button:focus-visible{outline:2px solid Highlight;outline-offset:-2px}
  #order-single .sq-list button.sq-ticket{mask:none;border:1px solid ButtonText}
  #order-single .sq-stub::after{content:none}
}
`;
