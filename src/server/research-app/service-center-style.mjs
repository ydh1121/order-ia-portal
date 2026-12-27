const scope='#order-app-page .customer.service-center';
export const serviceStyle=`
${scope}.cu-page{max-width:760px;margin-inline:auto;padding-top:16px}
${scope} .sc-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--cu-control-gap)}
${scope} .sc-row{display:flex;align-items:center;min-width:0;width:100%;min-height:76px;gap:var(--cu-section-gap);border:1px solid var(--cu-line);border-radius:16px;padding:16px;text-align:left;color:inherit;background:white;cursor:pointer}
${scope} .sc-row .cu-icon{color:#345dd3;padding:10px;border-radius:13px;background:#eff4ff}
${scope} .sc-row :is(strong,small){display:block;word-break:keep-all;overflow-wrap:anywhere}
${scope} .sc-row strong{font-size:16px;line-height:23px;letter-spacing:-.03em;font-weight:650}
${scope} .sc-row small{font-size:13px;line-height:19px;color:var(--cu-gray);margin-top:4px}
${scope} .sc-row>.sc-copy{flex:1;min-width:0}
${scope} .sc-row::after{content:'';height:8px;width:8px;border-right:1.7px solid #8592a4;border-top:1.7px solid #8592a4;rotate:45deg;margin-right:3px;flex:none;transition:translate .16s ease}
${scope} .sc-row .cu-count{font-size:12px;white-space:nowrap}
${scope} .sc-picks{grid-template-columns:repeat(4,minmax(0,1fr));gap:var(--cu-control-gap)}
${scope} .sc-picks .btn{min-height:44px;font-size:14px;padding-inline:2px;white-space:normal;word-break:keep-all}
${scope} .sc-label{display:flex;align-items:center;justify-content:space-between;gap:8px}
${scope} .sc-label small{font-size:13px;color:var(--cu-gray);font-weight:450;font-variant-numeric:tabular-nums}
${scope} .cu-label textarea{line-height:1.6;min-height:140px;resize:vertical;letter-spacing:inherit}
${scope} .cu-label :is(.order-toolbar-field,.order-toolbar-choice,.order-toolbar-trigger){width:100%;height:auto;min-height:52px;white-space:normal}
${scope} .sc-upload,.customer.service-center .sc-details{display:flex;flex-direction:column;gap:8px;padding:16px;border:1px solid var(--cu-line);border-radius:14px}
${scope} .sc-upload .cu-plain{padding:0;min-height:32px}
${scope} .sc-upload p{font-size:13px}
${scope} .sc-details summary{font-size:15px;cursor:pointer;font-weight:650}
${scope} .sc-details[open] summary{margin-bottom:12px}
${scope} .sc-steps{display:flex;flex-direction:column;gap:0;list-style:none}
${scope} .sc-steps li{position:relative;display:flex;align-items:center;gap:12px;min-height:56px;padding-left:32px;color:var(--cu-gray)}
${scope} .sc-steps li::before{position:absolute;left:0;content:'';width:14px;height:14px;border:3px solid #dae3ef;border-radius:50%;box-sizing:border-box}
${scope} .sc-steps li:not(:last-child)::after{position:absolute;left:6px;top:calc(50% + 10px);bottom:calc(-50% + 10px);content:'';width:2px;background:#e4eaf2}
${scope} .sc-steps li.done::before{border-color:#305be4;background:#305be4}
${scope} .sc-steps li[aria-current=step]::before{border-color:#305be4;box-shadow:0 0 0 5px #e9efff}
${scope} .sc-steps li[aria-current=step]{color:#2854d8}
${scope} .sc-steps strong{font-weight:620;font-size:15px;flex:1}
${scope} .sc-steps small{font-size:13px}
${scope} .sc-note{white-space:pre-wrap;overflow-wrap:anywhere;font-weight:450}
${scope} .sc-loading{min-height:112px;display:grid;place-items:center}
${scope} :is(.btn,.sc-row,.cu-plain){transition:background-color .16s ease,border-color .16s ease,scale .14s ease}
@media(prefers-reduced-motion:no-preference){${scope} :is(.btn,.sc-row):enabled:active{scale:.985}}
@media(hover:hover){
 ${scope} .sc-row:hover{background:#f5f8ff;border-color:#cbd9ff}
 @media(prefers-reduced-motion:no-preference){${scope} .sc-row:hover::after{translate:2px 0}}
 ${scope} .btn.primary:enabled:hover{background:#244dcc}
 ${scope} .btn.secondary:enabled:hover{background:#e9f0ff}
}
@media(min-width:690px){${scope} .sc-grid.sc-home{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:360px){
 ${scope} .sc-row{gap:var(--cu-control-gap);padding:12px}
 ${scope} .sc-row .cu-icon{padding:8px}
 ${scope} .sc-picks{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media(prefers-reduced-motion:reduce){
 ${scope} :is(.btn,.sc-row,.cu-plain),${scope} .sc-row::after{transition:none;scale:1;translate:0}
}
@media(forced-colors:active){${scope} .btn[aria-pressed=true]{outline:2px solid Highlight;outline-offset:-2px}}
`;
