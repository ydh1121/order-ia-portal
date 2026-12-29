export {customerCss} from '../order-engine/browser/customer-operations.mjs';

export const consultationSheetCss=`
/* The shared wheel uses 44px rows. Put the selected hour, minute and
   highlight on the same center line within the booking sheet. */
#order-single .research-drawer .functional-drawer .wheel-picker{margin:8px 0 0;height:144px}
#order-single .research-drawer .functional-drawer .wheel-column.r3-wheel{height:100%!important;min-height:0}
#order-single .research-drawer .functional-drawer .wheel-highlight{top:calc(50% - 22px)}
#order-single .research-drawer .functional-drawer .consult-topics{
 display:flex;align-items:center;flex-wrap:wrap;gap:8px;border:0;margin:0;padding:0
}
#order-single .research-drawer .consult-topics legend{font-size:15px;font-weight:650;margin-bottom:8px}
#order-single .research-drawer .consult-topics label.order-choice-row{
 display:inline-flex;align-items:center;justify-content:center;gap:4px;padding:8px;min-height:44px;
 flex:1 1 auto;box-sizing:border-box;margin:0;font-size:14px;line-height:20px;white-space:nowrap;
 border-radius:12px;border:1px solid #e2e8ef;background:white
}
#order-single .research-drawer .consult-topics label:has(input:checked){color:#2854d8;background:#f1f5ff;border-color:#315de6}
#order-single .research-drawer .consult-topics label i{flex:none;width:18px;height:18px}
#order-single .research-drawer .consult-memo{margin-top:16px;font-weight:650;font-size:15px}
#order-single .research-drawer .consult-memo textarea{font-size:16px;min-height:76px;height:80px;line-height:24px;padding:12px 16px}
#order-single .research-drawer .functional-drawer .research-consult-selection{margin:16px 0 0}
#order-single .research-drawer .functional-drawer .consult-ticket:only-child{flex-basis:100%}
#order-single .research-drawer .functional-drawer .consult-ticket{padding:12px 16px;display:flex;align-items:center;justify-content:space-between;gap:8px;border-radius:16px}
#order-single .research-drawer .functional-drawer .consult-ticket>label{margin:0;flex:1;min-width:0;padding:0}
#order-single .research-drawer .functional-drawer .consult-ticket label>span{gap:4px}
#order-single .research-drawer .functional-drawer .consult-ticket .btn.text{padding:8px 4px;min-width:0;min-height:44px;flex:none;width:auto;margin:0;color:#2854d8;font-size:14px}
#order-single .research-drawer .functional-drawer .consult-ticket>[hidden]{display:none!important}
`;
