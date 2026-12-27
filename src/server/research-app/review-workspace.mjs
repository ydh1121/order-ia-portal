import {qaRequest} from './quick-pin.mjs';
export function installReview(win,signal){
  win.ORDER_EVIDENCE_REVIEW=async({kind,files,business,caseId,sites})=>{
    try{
      const status=await qaRequest(win,'review',JSON.stringify({action:'status'}),signal);
      if(!status.ready)return {status:'unavailable'};
      const dialog=win.document.createElement('dialog');
      dialog.className='review-permission';
      dialog.innerHTML='<form method="dialog"><h2>가림 처리를 확인해 주세요</h2><p>가린 뒤의 이미지로 OpenAI가 서류 내용을 읽고 국세청 서비스에서 사업자 정보를 대조해요. 공개 매장 검색에는 상호만 사용해요.</p><p>주민등록번호, 계좌번호 등 불필요한 정보는 모두 가려 주세요. 담당자가 이미지를 확인하고 최종 판단해요.</p><div><button value="cancel" class="btn secondary">취소</button><button value="accept" class="btn primary">동의하고 요청</button></div></form>';
      win.document.body.append(dialog);
      const accepted=await new Promise(resolve=>{
        dialog.onclose=()=>resolve(dialog.returnValue==='accept');
        dialog.onclick=e=>{if(e.target===dialog)dialog.close('cancel');};
        signal.addEventListener('abort',()=>dialog.close('cancel'),{once:true});dialog.showModal();
      });
      dialog.remove();
      if(!accepted)return {status:'cancelled'};
      const body=new win.FormData();
      body.set('metadata',JSON.stringify({kind,business,caseId,sites,consent:true}));
      for(const file of files)body.append('page',file,'masked.png');
      return await qaRequest(win,'review',body,signal);
    }catch(e){return {status:'error',message:e.status===429?'확인 요청 한도에 도달했어요. 잠시 후 다시 시도해 주세요.':e.status===400?'이미지 크기와 형식을 확인해 주세요.':'자동 확인에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.'};}
  };
}
export function mountReview(page){
  const doc=page.ownerDocument,win=doc.defaultView,ctl=new win.AbortController();
  const call=(action,body={})=>qaRequest(win,'review',JSON.stringify({action,...body}),ctl.signal);
  const el=(tag,text='')=>{const node=doc.createElement(tag);node.textContent=text;return node;};
  const section=el('section');section.className='review-workspace';page.replaceChildren(section);
  const button=(label,fn)=>{const n=el('button',label);n.type='button';n.onclick=fn;return n;};
  const decisions={pending:'검토 대기',supplement:'보완 요청',approved:'승인',declined:'반려'};
  let seq=0;
  function card(item,offset,limit){
    const {id,state,revision,details,pages}=item;
    const row=el('article'),title=el('h2',(item.kind==='business'?'사업자등록증':'거래 증빙')+' · '+decisions[state]);
    row.append(title,el('small',new Date(item.created).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})+' · '+item.tokens.toLocaleString()+' 토큰'+(limit?' · 월 한도의 '+(100*item.tokens/limit).toFixed(3)+'%':'')));
    for(const {name,pages:group,facts:f} of details.records){
      const info=el('div');
      info.append(el('strong',(name||f.supplier||'상호 미확인')+' · '+group.join(', ')+'쪽'),el('p',f.summary||'요약 없음'));
      for(const [label,value] of [['공급자',[f.supplier,f.supplierNumber].join(' ').trim()],['공급받는 자',[f.buyer,f.buyerNumber].join(' ').trim()],
        ['국세청 상태',f.status.map(v=>v.id+' '+v.label).join(' / ')||'미확인'],['등록증 진위 확인',item.kind==='business'?f.official:null],['승인 등록증 대조',f.counterparty],['공개 검색',f.publicMatch],
        ['입력 번호',f.registration],['상호',f.company],['대표자',f.representative],['개업일',f.opened]]){
        if(value)info.append(el('p',label+' · '+value));
      }
      row.append(info);
    }
    const tray=el('div'),memo=el('textarea'),notice=el('p');
    for(let index=0;index<pages;index++){
      const open=button((index+1)+'쪽 보기',async()=>{
        open.disabled=true;
        try{
          const blob=await call('image',{id,index}),url=win.URL.createObjectURL(blob);
          const img=el('img'),viewer=el('dialog');img.src=url;img.alt='가림 처리한 증빙 '+(index+1)+'쪽';
          viewer.className='review-permission image-view';viewer.append(button('닫기',()=>viewer.close()),img);
          viewer.onclose=()=>{win.URL.revokeObjectURL(url);viewer.remove();};
          ctl.signal.addEventListener('abort',()=>viewer.close(),{once:true});row.append(viewer);viewer.showModal();
        }catch{notice.textContent='이미지를 열 수 없어요.';}finally{open.disabled=false;}
      });
      tray.append(open);
    }
    memo.value=item.memo;memo.placeholder='사업장 내부 메모';memo.setAttribute('aria-label',memo.placeholder);memo.maxLength=1000;
    const list=el('select');list.setAttribute('aria-label','검토 결과');
    for(const [key,label] of Object.entries(decisions))list.add(new win.Option(label,key));
    list.value=state;notice.setAttribute('role','status');
    const save=button('검토 결과 저장',async()=>{
      save.disabled=true;
      try{
        const result=await call('decide',{id,revision:item.revision,state:list.value,memo:memo.value});
        item.revision=result.revision;title.textContent=title.textContent.split(' · ')[0]+' · '+decisions[list.value];notice.textContent='저장했어요.';
      }catch(e){notice.textContent=e.status===409?'다른 창에서 변경했어요. 새로고침해 주세요.':'저장하지 못했어요.';}
      finally{save.disabled=false;}
    });
    row.append(tray,memo,list,save,notice);section.append(row);
  }
  async function refresh(offset=0){
    const ticket=++seq,head=el('h1','사업장 서류 검토'),message=el('p','검토 내역을 불러오고 있어요.');
    section.replaceChildren(head,message,button('새로고침',()=>refresh(offset)));
    try{
      const {items,ready,period,limit,used,pending,requests,completed=0}=await call('list',{offset});
      if(seq!==ticket||ctl.signal.aborted)return;
      message.textContent=ready?period+' 월간 토큰 한도 · '+limit.toLocaleString():'자동 확인 연결 대기 · API와 월간 토큰 한도 설정이 필요합니다.';
      const stats=el('div');stats.className='meter-tiles';
      const avg=completed?used/completed:0;
      for(const [label,v] of [['한도 사용률',limit?(100*used/limit).toFixed(2)+'%':'—'],['요청 / 분석 완료',requests+'건 / '+completed+'건'],['완료 건당 평균',avg?Math.ceil(avg).toLocaleString()+' 토큰':'—'],['예상 잔여',avg&&limit?Math.floor(Math.max(0,limit-used-pending)/avg)+'건':'—']]){
        const cell=el('section');cell.append(el('small',label),el('strong',v));stats.append(cell);
      }
      section.append(stats,el('p','사용 '+used.toLocaleString()+' · 예약 '+pending.toLocaleString()+' 토큰'));
      if(!items.length)section.append(el('h2','아직 검토할 서류가 없습니다.'));
      for(const item of items.slice(0,20))card(item,offset,limit);
      if(offset)section.append(button('이전',()=>refresh(offset-20)));
      if(items.length>20)section.append(button('다음',()=>refresh(offset+20)));
    }catch{message.textContent='검토 내역에 연결할 수 없습니다. 접근 권한과 연결 상태를 확인해 주세요.';}
  }
  refresh();return ()=>ctl.abort();
}
