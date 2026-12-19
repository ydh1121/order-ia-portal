export const savedQuoteCss=`
#order-single .research-saved-quote-panel{min-width:0;padding:0 4px 6px;color:#20272b;font-family:var(--font);letter-spacing:-.025em}
#order-single .research-saved-quote-panel :is(.sq-body,.sq-list,.sq-entry,.sq-status,.sq-copy){list-style:none;margin:0;padding:0;min-width:0}
#order-single .research-saved-quote-panel :is(.sq-action,.sq-archive,.sq-resume,.sq-ticket){font:600 14px/1.45 var(--font);letter-spacing:inherit;cursor:pointer;padding:0;border:0;min-height:44px;text-align:left;box-shadow:none;color:inherit;background:transparent}
#order-single .research-saved-quote-panel button:focus-visible{outline:0}
#order-single .research-saved-quote-panel .sq-controls{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0 8px;min-height:44px;margin:0 2px 8px}
#order-single .sq-controls .sq-count{font-size:14px;font-weight:650}
#order-single .sq-controls .sq-number{margin-left:5px;color:#315de6;font-variant-numeric:tabular-nums}
#order-single .sq-controls button.sq-archive{font-size:13px;color:#53627a;display:flex;align-items:center;gap:6px;padding:0 4px}
#order-single .sq-controls .sq-archive::after,#order-single .sq-body .sq-ticket::after,#order-single .sq-drafts .sq-resume::after{content:'';width:6px;height:6px;border:solid currentColor;border-width:1.6px 1.6px 0 0;transform:rotate(45deg);flex:none}
#order-single .research-saved-quote-panel .sq-list{display:grid;gap:10px}
#order-single .sq-list .sq-ticket{display:grid;grid-template-columns:72px minmax(0,1fr) 8px;align-items:center;width:100%;gap:12px;padding-right:14px;background:#f2f5fb;border-radius:15px;overflow:hidden;min-height:96px;
mask:radial-gradient(circle 5px at 72px 0,transparent 4px,#000 5px) top /100% 51% no-repeat,radial-gradient(circle 5px at 72px 100%,transparent 4px,#000 5px) bottom /100% 51% no-repeat}
#order-single .sq-list .sq-ticket::after{color:#617387}
#order-single .sq-stub{display:grid;align-content:center;justify-items:center;gap:3px;align-self:stretch;border-right:1px dashed #adc2ef;color:#244fc9;background:#e5edff;font-variant-numeric:tabular-nums}
#order-single .sq-stub .sq-date{font-size:15px;font-weight:700}
#order-single .sq-stub .sq-deadline{font-size:11px;font-weight:550}
#order-single .sq-info{min-width:0;display:grid;gap:2px;padding-block:13px}
#order-single .sq-info>*{white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
#order-single .sq-info .sq-site{color:#20272b;font-size:15px;font-weight:700}
#order-single .sq-info .sq-product,#order-single .sq-info .sq-issued{font-size:13px;font-weight:500;color:#526176}
#order-single .sq-info .sq-total{font-size:16px;font-weight:700;font-variant-numeric:tabular-nums;color:#244fc9}
#order-single .sq-list .sq-ticket[data-saved-pass=expired]{background:#f5f6f8}
#order-single [data-saved-pass=expired] .sq-stub{background:#ebeff4;color:#526176;border-color:#cdd6e2}
#order-single .sq-body .sq-search{display:block;width:100%;min-width:0;min-height:44px;margin:0 0 12px;padding:10px 12px;border-radius:12px;border:0;background:#f2f4f6;color:#20272b;font:500 14px/1.45 var(--font)}
#order-single .sq-body .sq-message{padding:24px 8px 12px;text-align:center;word-break:keep-all}
#order-single .sq-message .sq-title{display:block;font-size:16px;font-weight:700;line-height:1.5}
#order-single .sq-message .sq-copy,#order-single .research-saved-quote-panel .sq-status,#order-single .sq-body .sq-empty-search{margin:6px 0;font-size:13px;font-weight:450;color:#526176;line-height:1.6}
#order-single .sq-message .sq-icon{display:block;width:52px;height:34px;border-radius:8px;background:#e5edff;margin:0 auto 20px;position:relative;transform:rotate(-8deg);mask:radial-gradient(circle 4px at 36px 0,transparent 3px,#000 4px) top/100% 51% no-repeat,radial-gradient(circle 4px at 36px 100%,transparent 3px,#000 4px) bottom/100% 51% no-repeat}
#order-single .sq-icon::before,#order-single .sq-icon::after{content:'';position:absolute}
#order-single .sq-icon::before{left:8px;top:12px;width:18px;height:3px;border-radius:9px;background:#4669d5;box-shadow:0 7px #92b1ff}
#order-single .sq-icon::after{left:35px;inset-block:3px;border-left:2px dashed #92b1ff}
#order-single [data-saved-state=denied] .sq-icon{width:34px;height:28px;margin-top:10px;mask:none;transform:none;background:#dbe2eb;border-radius:7px}
#order-single [data-saved-state=denied] .sq-icon::before{left:7px;top:-12px;width:20px;height:15px;box-sizing:border-box;border:3px solid #617387;border-bottom:0;border-radius:12px 12px 0 0;background:none;box-shadow:none;z-index:-1}
#order-single [data-saved-state=denied] .sq-icon::after{width:4px;height:10px;top:9px;left:15px;border:none;background:#617387;border-radius:8px}
#order-single .research-saved-quote-panel .sq-action{margin-top:16px;min-height:46px;width:100%;background:#315de6;color:white;border-radius:12px;text-align:center}
#order-single .research-saved-quote-panel .sq-drafts{margin-top:12px;padding:6px 3px 0;border-top:1px solid #e8edf3}
#order-single .sq-drafts button.sq-resume{display:flex;align-items:center;justify-content:space-between;font-size:13px;width:100%;padding-right:4px;color:#475872}
#order-single .research-saved-quote-panel .sq-status:empty{display:none}
@media(hover:hover){
  #order-single .sq-controls button.sq-archive:hover,#order-single .sq-drafts button.sq-resume:hover,#order-single .sq-list .sq-ticket:hover::after{color:#315de6}
  #order-single .sq-list .sq-ticket:hover{background:#e8eef9}
  #order-single .research-saved-quote-panel .sq-action:hover{background:#214cd2}
}
@media(forced-colors:active){
  #order-single .research-saved-quote-panel button:focus-visible{outline:2px solid Highlight;outline-offset:-2px}
  #order-single .sq-list .sq-ticket{mask:none;border:1px solid ButtonText}
}
`;
