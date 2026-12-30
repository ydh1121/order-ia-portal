import {isServiceCenter,mountServiceCenter as mountService} from '../order-engine/browser/service-center.mjs';
import {mountToolbarSelect} from './toolbar-select.mjs';

export {isServiceCenter};

export function mountServiceCenter(page,route,options){
  const {adapter,review}=options;
  const shared={...options,mountToolbarSelect};
  if(!adapter.fixture)return mountService(page,route,shared);
  const content={localFile:true,contactNote:'QA 검토용 문의입니다. 실제 고객센터에는 전송되지 않아요.',caseDetail};
  const examples=[
    {id:'sample-quantity',state:'ANSWERED',created_at:'2026-11-17',context:{subject:'납품 수량 확인',memo:'오늘 납품받은 수량을 확인하고 싶어요.'},response:'거래명세서에 기재된 납품 수량을 확인해 드렸어요.'},
    {id:'sample-schedule',state:'OPEN',created_at:'2026-11-16',context:{subject:'정기배송 요일 변경',memo:'다음 주 납품일을 바꾸고 싶어요.'}}
  ];
  if(review){
    content.applicationTitle='사업자 확인 중';content.applicationBadge='검토 중';
    content.application={id:'OR-261117-024',businessName:'검토용 사업장'};
    content.appendSteps=(steps,approved,{el})=>{
      for(const name of ['소속 확인','납품 조건 확정']){
        const item=el('li',approved?'done':'');
        item.append(el('strong','',name),el('small','',approved?'완료':'대기'));steps.append(item);
      }
    };
    content.emptyHistory=(show,notice)=>{
      examples.forEach(show);notice.textContent='QA 검토용 예시 문의입니다.';
    };
    content.receipt=({result,action})=>{
      const history=action('문의 내역','help-center/history','primary');history.dataset.mfState='history';
      result('check','문의가 접수됐어요','검토용 문의 내역에서 접수 내용을 확인할 수 있어요.',history,action('고객센터','help-center/home'));
    };
  }
  return mountService(page,route,{...shared,content});

  function caseDetail(current,id){
    if(!review||current)return {current};
    const record=id?examples.find(item=>item.id===id):examples[0];
    if(!record)return {current};
    return {current:record,caption:'검토용 예시',
      notes:record.response?[{revision:2,memo:record.response}]:[],
      events:record.response?[{revision:2,action:'respond'}]:[]};
  }
}
