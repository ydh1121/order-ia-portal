export function mountGuestQuoteDesk(panel,api) {
  const doc=panel.ownerDocument;
  const list=panel.querySelector('[data-guest-quote-list]');
  const status=panel.querySelector('[role=status]');
  let permitted=false, loaded=false, version=0, pending=false;
  const node=(tag,text)=>{
    const element=doc.createElement(tag);
    if(text!==undefined)element.textContent=text;
    return element;
  };
  function field(parent,title,input) {
    const label=node('label',title);
    input.required=true;
    label.append(input);parent.append(label);
    return input;
  }
  function input(parent,title,key,type,props={}) {
    return field(parent,title,Object.assign(node('input'),{name:key,type,...props}));
  }
  function select(parent,title,key,options) {
    const control=node('select');control.name=key;
    for(const [value,text] of [['','선택해 주세요'],...options]){
      const option=node('option',text);option.value=value;control.append(option);
    }
    return field(parent,title,control);
  }
  function requestForm(request,offers) {
    const section=node('section');
    const title=node('h3','견적 요청 '+request.reference);
    section.append(title);
    if(request.issued){section.append(node('p','발행 완료'));return section;}
    const form=node('form');section.append(form);
    const routing=node('div');routing.className='fields';form.append(routing);
    const date=input(routing,'배송일','serviceDate','date');
    const region=input(routing,'행정구역 코드 (10자리)','region','text',{inputMode:'numeric',pattern:'[0-9]{10}',maxLength:10});
    const zip=input(routing,'우편번호 (5자리)','zip','text',{inputMode:'numeric',pattern:'[0-9]{5}',maxLength:5});
    const choices=offers.map(offer=>[offer.id,[offer.label,'난각 '+offer.shell,offer.packSize+'구',offer.grades.map(g=>g.name).join(' · ')].filter(Boolean).join(' / ')]);
    const lines=request.lines.map((line,index)=>{
      const group=node('fieldset');group.append(node('legend',(index+1)+'. 난각 '+line.housing+' · '+line.size+' · '+line.pack+'구'));
      group.append(node('p','월 구매량 '+line.qty+' '+line.qtyUnit));
      const fields=node('div');fields.className='fields';group.append(fields);form.append(group);
      const offer=select(fields,'승인 단가표','versionId',choices);
      const quantity=input(fields,'1회 배송 수량 (포장)','deliveryQty','number',{min:'1',step:'1'});
      const packing=select(fields,'포장 방식','packing',[['raw','원란'],['packed','포장']]);
      return ()=>({versionId:offer.value,deliveryQty:Number(quantity.value),packing:packing.value});
    });
    const comparison=node('fieldset');comparison.append(node('legend','현재 납품가 비교'));
    const check=node('input');check.type='checkbox';check.name='confirmed';
    const confirmLabel=node('label');confirmLabel.append(check,' 동일한 1회 배송 조건의 현재 총액을 증빙으로 확인했습니다');
    const evidence=node('div');evidence.className='fields';evidence.hidden=true;
    const description=node('p','같은 배송일·주기, 사업장·지역, 품목·수량·단위이며 배송비·세금·할인을 포함한 총액을 입력해 주세요.');
    evidence.append(description);
    const total=input(evidence,'증빙으로 확인한 1회 현재 총액 (원)','comparisonTotal','text',{inputMode:'numeric',pattern:'[1-9][0-9]{0,11}',maxLength:12});
    const source=input(evidence,'증빙 문서번호 (개인정보 제외)','comparisonSource','text',{pattern:'[A-Za-z0-9._\\-]{1,80}',maxLength:80});
    const sync=()=>{evidence.hidden=!check.checked;for(const el of [total,source])el.disabled=!check.checked;};
    check.addEventListener('change',sync);sync();
    comparison.append(confirmLabel,evidence);form.append(comparison);
    const submit=node('button','견적 발행');submit.type='submit';submit.className='primary';submit.disabled=!choices.length||!lines.length;
    const result=node('p');result.setAttribute('role','status');
    if(!choices.length)result.textContent='선택할 수 있는 승인 단가표가 없습니다.';
    form.append(submit,result);
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      if(submit.disabled||!permitted||!form.reportValidity())return;
      const current=version;submit.disabled=true;result.textContent='발행 중입니다.';
      try {
        const command={reference:request.reference,serviceDate:date.value,region:region.value,zip:zip.value,lines:lines.map(read=>read())};
        if(check.checked)command.comparison={confirmed:true,total:total.value,sourceRef:source.value};
        const receipt=await api('/guest-quote-desk',command);
        if(version!==current)return;
        if(receipt?.issued!==true)throw Error('ISSUE_NOT_CONFIRMED');
        const success=node('p','발행 완료');success.tabIndex=-1;success.setAttribute('role','status');form.replaceWith(success);success.focus();
      } catch(error) {
        if(version!==current)return;
        if(error.status===401||error.status===403){reset();return;}
        result.textContent='발행되지 않았습니다. 승인 단가표와 배송 조건을 확인한 뒤 다시 시도해 주세요.';
        submit.disabled=false;
      }
    });
    return section;
  }
  function reset() {
    version++;permitted=false;loaded=false;pending=false;
    panel.hidden=true;panel.open=false;list.replaceChildren();status.textContent='';
  }
  return async function setAccess(allowed) {
    if(!allowed){reset();return;}
    permitted=true;
    if(loaded||pending)return;
    const current=version;pending=true;
    try {
      const data=await api('/guest-quote-desk');
      if(current!==version||!permitted)return;
      const rows=data.requests.map(request=>requestForm(request,data.offers));
      list.replaceChildren(...rows);
      status.textContent=rows.length?'':'발행 대기 중인 요청이 없습니다.';
      loaded=true;panel.hidden=false;
    } catch(error) {
      if(current===version)reset();
    } finally {
      if(current===version)pending=false;
    }
  };
}
