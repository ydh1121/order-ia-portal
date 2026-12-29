import {browserFunction} from '../browser-source.mjs';
import {createCustomerControls} from '../r3-customer-controls.mjs';

import {passMarks,passBadge,renderPassDetail} from '../order-engine/browser/passes.mjs';
export {mountPassTearMotion,mountPassPaletteShortcut,passMarks} from '../order-engine/browser/passes.mjs';

const once=(source,before,after)=>{if(source.split(before).length!==2)throw Error('RESEARCH_PASS_SOURCE_CHANGED:'+before.slice(0,80));return source.replace(before,after);};
export function researchDeliveryPassSource(source){
  const container="if($('[data-pass-card]')){";
  const fill="setStatus($('[data-delivery-status]'),'저장된 주문의 납품 정보입니다.');";
  source=once(source,container,container+`
      const style=document.createElement('style');
      style.textContent=\`
        #order-single .qa-pass-flip{display:grid;grid-template-columns:minmax(0,1fr)}
        #order-single .qa-pass-flip>.qa-pass-face{grid-area:1/1;position:relative;inset:auto;box-sizing:border-box;width:100%;height:auto;min-width:0;max-height:none;padding:22px;display:flex;flex-direction:column;overflow:clip;gap:12px}
        #order-single .qa-pass-face[aria-hidden=true]{pointer-events:none}
        #order-single .qa-pass-face :is(p,h2,dl,dd,.pass-marks){margin:0}
        #order-single .qa-pass-face .pass-perforation{position:static;margin:0}
        #order-single .qa-pass-face dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:12px;font-size:14px;line-height:1.5}
        #order-single .qa-pass-face dd{overflow-wrap:anywhere;text-align:right}
        #order-single .qa-pass-face dt{color:#52616f}
        #order-single .qa-pass-face>.btn{margin-top:auto}
        #order-single .qa-pass-face>.row{flex-wrap:wrap}
        #order-single .qa-pass-face .pass-state{font-size:12px}
        #order-single .qa-pass-flip .qa-pass-face>.btn{border:0;border-radius:12px;background:#fff;color:#315de6}
        #order-single .qa-pass-face .pass-marks{margin:0!important}
        @media(prefers-reduced-motion:reduce){#order-single .qa-pass-face{transition:none}}
      \`;
      $('[data-pass-card]').append(style);`);
  source=once(source,'status:order.status,target:order.target',
    "status:({AWAITING_CASH:'입금 대기',AWAITING_CARD:'결제 대기',PAID:'결제 완료',DISPATCHED:'배송 중',RECEIVED:'수령 확인',CANCELLED:'취소'})[order.status]||'상태 확인',target:order.target");
  return once(source,fill,fill+`
        const imprint=(${browserFunction(passMarks)})(order.id);
        for(const face of all('.qa-pass-face'))face.insertAdjacentHTML('afterbegin',imprint);`);
}

// Only the scene metadata, authored examples and drawer stay in the old runtime.
// The wallet and search collection mount the same product module as the account.
export function researchPassesSource(source){
  const start=source.indexOf("const sites=[...new Set(passes.map(p=>p.site))];");
  const end=source.indexOf("// The account state names remain stable",start);
  if(start<0||end<start)throw Error('RESEARCH_PASS_COLLECTION_BOUNDARY');
  const registration=screen=>{
    const at=source.indexOf("R.push({id:'"+screen+"',group:",start),render=source.indexOf('render(s,o={})',at);
    if(at<start||render<at||render>=end)throw Error('RESEARCH_PASS_REGISTRATION:'+screen);
    return source.slice(at,render)+'...collection('+JSON.stringify(screen)+')});';
  };
  const bridge=`
const passById=id=>passes.find(p=>p.id===id);
const summary=p=>p.lines.map(line=>line[0]).join(' · ');
const sample='<small class="nav-sample">샘플 오더 패스</small>';
function roleButton(menu,label){return button(label,'work-'+menu,'text');}
function roleLinks(root,signal,api){
  root.addEventListener('click',event=>{
    const action=event.target.closest('button')?.dataset.action;
    if(action?.startsWith('work-'))api.select('role-work',action.slice(5));
  },{signal});
}
const passMarks=${browserFunction(passMarks)},passBadge=${browserFunction(passBadge)};
const ticketDetail=p=>(${browserFunction(renderPassDetail)})(p,esc,passMarks,passBadge);
const controls=(${browserFunction(createCustomerControls)})();
function collection(screen){
  function renderer(){
    if(!w.ORDER_RESEARCH_PASSES)throw Error('RESEARCH_PASSES_INSTALLER_MISSING');
    return w.ORDER_RESEARCH_PASSES.renderer(U,controls,screen);
  }
  return {
    render(state){const view=renderer();view.setRows(passes);return view.render(state);},
    mount(root,state,api){
      const view=renderer();
      if(!api.adapter){view.setRows(passes);return view.mount(root,state,api);}
      view.reviewPasses=passes;
      return w.ORDER_RESEARCH_PASSES.mount(root,state,api,view);
    }
  };
}
${registration('passes')}
${registration('search')}
`;
  return once(source.slice(0,start)+bridge+source.slice(end),
    "R.push({id:'drawer',group:","R.push({id:'drawer',renderPassDetail:ticketDetail,reviewConsultationPass:passes.find(row=>row.id==='b17'),group:");
}
