import {isServiceCenter,mountServiceCenter as mountService} from '../order-engine/browser/service-center.mjs';
import {mountToolbarSelect} from './toolbar-select.mjs';
import {attachmentStyle} from './service-center-style.mjs';

export {isServiceCenter};

export function mountServiceCenter(page,route,options){
  const {adapter,review}=options;
  const shared={...options,mountToolbarSelect};
  if(!adapter.fixture)return mountService(page,route,shared);
  const content={appendFields,caseDetail};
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
  function appendFields(form,{el,box,note,status,btn,style}){
    // The consultation contract accepts text only. File bytes never leave
    // the browser or go through the unrelated business evidence endpoint.
    function localFile(){
      const section=box('sc-upload'),file=el('input'),guide=note('선택한 파일은 이 화면에서만 확인하며 문의에는 글만 접수돼요.');
      const detail=status('PDF 또는 이미지 1개 · 최대 10MB');
      const choose=btn('파일 확인',()=>file.click(),'plain'),remove=btn('삭제',()=>{
        file.value='';detail.textContent='PDF 또는 이미지 1개 · 최대 10MB';remove.hidden=true;
      },'plain');
      remove.hidden=true;file.type='file';file.hidden=true;file.accept='application/pdf,image/jpeg,image/png,image/webp';
      file.onchange=()=>{
        const value=file.files?.[0];if(!value)return;
        if(!file.accept.split(',').includes(value.type)||!value.size||value.size>10000000){
          file.value='';detail.textContent='10MB 이하의 PDF, JPG, PNG, WebP 파일을 골라 주세요.';remove.hidden=true;return;
        }
        detail.textContent=value.name+' · '+Math.ceil(value.size/1000)+'KB';remove.hidden=false;
      };
      section.append(box('cu-bar',choose,remove),file,detail,guide);return section;
    }
    form.append(style(attachmentStyle),localFile(),note('QA 검토용 문의입니다. 실제 고객센터에는 전송되지 않아요.'));
  }
}
