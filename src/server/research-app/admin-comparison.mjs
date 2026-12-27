// Display only the approvals returned by the current isolated experiment.
// Never fall through to the portal owner's price service or the example table.
const reasons={
 ORDER_MINIMUM_NOT_MET:'최소 주문량 미달',DELIVERY_MINIMUM_NOT_MET:'최소 배송량 미달',
 DELIVERY_CUTOFF:'납품일 또는 마감 시간 확인 필요',PERFORMANCE_UNCONFIRMED:'전월 실적 확인 필요',
 PRICE_NOT_SET:'단가 미입력',PRICE_CONSULT:'별도 협의',PRICE_NOT_OFFERED:'판매 중지',
 DELIVERY_NOT_CONFIGURED:'배송 권역·요일 불일치',DESTINATION_UNVERIFIED:'도착지 기준 불일치',
 SEVEN_DAY_GUARANTEE_UNRESOLVED:'단가 보장 기간 부족'
};
const money=value=>String(value).replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,'').replace(/^\d+/,n=>n.replace(/\B(?=(\d{3})+(?!\d))/g,','))+'원';

export function mountAdminComparison({one,element,button,on,go,adapter,state,signal}){
 const host=one('.ops-content');
 if(!host)return;
 const title=element('div',null,'ops-heading'),panel=element('section',null,'ops-panel');
 const message=element('p'),form=element('form'),results=element('div');
 message.setAttribute('role','status');results.setAttribute('aria-live','polite');
 title.append(element('h1','납품비 비교'),button('단가표 보기',()=>go('price-workspace','costs')));
 panel.append(element('h2','비교 조건'),message,form);
 const sample=adapter.fixture&&host.querySelector('select[name=sku]')?.closest('.ops-panel');
 if(sample&&sample.querySelector('[data-action=run-simulation]')){
  const run=sample.querySelector('[data-action=run-simulation]'),fields=sample.querySelector('form');
  const quantity=fields.querySelector('[name=quantity]');
  if(quantity){quantity.min='1';quantity.max='1000000000';quantity.step='1';}
  for(const [name,label] of [['quantity','1회 수량 (판)'],['date','납품일']]){
   const caption=fields.querySelector('[name='+name+']')?.closest('label')?.querySelector('span[id$="-label"]');
   if(caption){caption.className='aw-compare-label';caption.textContent=label;}
  }
  sample.querySelector('h2').textContent='비교 조건 예시';
  host.replaceChildren(title,sample,message);
  message.className='aw-message';
  const explain=event=>{
   event.preventDefault();event.stopImmediatePropagation();
   message.textContent='비교하려면 격리 실험의 승인 단가와 확인된 납품처가 필요해요. 운영자 계정에서 단가표와 승인 상태를 확인해 주세요.';
   if(fields.reportValidity())message.scrollIntoView?.({block:'nearest'});
  };
  const explanation={empty:'조건에 맞는 승인 가격이 없는 예시입니다.',tie:'동일 가격인 공급처의 우선순위를 확인하는 예시입니다.'};
  message.textContent=(explanation[state]||'예시 조건만 확인할 수 있어요.')+' 실제 단가나 순위는 표시하지 않아요.';
  on(host,'click',event=>{if(run.contains(event.target))explain(event);},true);
  on(fields,'submit',explain,true);
  return;
 }
 host.replaceChildren(title,panel,results);
 const context=adapter?.context,run=context?.runId;
 const allowed=()=>!adapter.fixture&&context===adapter.context&&context?.mode==='lab'&&context.actor?.authenticated===true&&
  context.persona==='operator'&&/^[0-9a-f]{32}$/.test(run)&&context.runId===run&&
  context.endpoints?.price==='/api/ia/lab/runs/'+run+'/as/operator/price'&&typeof adapter.priceRequest==='function';
 if(!allowed()){
  message.textContent='격리 실험에서 운영자 계정으로 열어 주세요. 승인 단가와 확인된 납품처가 있어야 비교할 수 있어요.';
  return;
 }
 const read=body=>adapter.priceRequest('/approved-comparison',body,signal);
 const field=(name,label,type,items)=>{
  const outer=element('label',null,'ops-select-field'),input=element(items?'select':'input');
  outer.style.cssText='display:grid;gap:8px;min-width:0;font-size:14px;font-weight:600';
  input.style.cssText='width:100%;min-width:0;box-sizing:border-box;height:52px;padding:0 12px;font-size:16px;border:1px solid #d9e2ee;border-radius:12px;background:white;color:inherit';
  input.name=name;input.required=true;
  if(items)for(const item of items){
   const option=element('option',item.label);option.value=item.key;input.append(option);
  }else input.type=type;
  outer.append(element('span',label),input);form.append(outer);return input;
 };
 function paint(data){
  const {eligible,excluded,suppliers}=data;
  const title=element('h2',suppliers>1?'조회된 공급처 중 최저 납품비 '+money(eligible[0].total):
    suppliers===1?'납품 가능 공급처 1곳':'조건에 맞는 공급처가 없어요');
  const header=element('header',null,'ops-heading');header.append(title);results.append(header);
  for(const row of [...eligible,...excluded]){
   const card=element('article',null,'ops-panel');
   const heading=element('h3',row.supplier+(row.lowest?' · 최저 납품비':''));
   card.style.cssText='margin-top:12px;overflow-wrap:anywhere';
   card.append(heading,element('p','승인본 '+row.version));
   if(row.reason)card.append(element('p',reasons[row.reason]||'단가 또는 배송 기준 확인 필요'));
   else{
    const facts=element('dl',null,'ops-facts');
    for(const [label,key] of [['판당 단가','unit'],['상품 금액','goods'],['운임','shipping'],['별도 세금','tax'],['총 납품비','total']]){
     const item=element('div');item.append(element('dt',label),element('dd',money(row[key])));facts.append(item);
    }
    card.append(facts);
   }
   results.append(card);
  }
 }
 let version=0;
 function unavailable(error){
  if(signal.aborted)return;
  results.replaceChildren();
  message.textContent=error.status===409?'승인 내역이나 납품처가 바뀌었어요. 조건을 다시 불러와 주세요.':
   error.status===403?'승인 단가를 확인할 운영 권한이 필요해요.':
   error.status===422?'조회 범위가 너무 넓어 전체 비교를 할 수 없어요.':
   '승인 내역을 불러오지 못했어요. 다시 시도해 주세요.';
  form.replaceChildren(button('조건 다시 불러오기',load));
 }
 async function load(){
  const id=++version;
  form.replaceChildren();
  message.textContent='승인 단가와 납품처를 확인하고 있어요.';
  try{
   const {products,sites}=await read(null);
   if(signal.aborted||id!==version||!allowed())return;
   if(!products.length||!sites.length){
    message.textContent=products.length?'조회 가능한 인증 납품처가 없어요.':'조회 가능한 승인 단가가 없어요. 단가표와 승인 상태를 확인해 주세요.';
    form.append(button('다시 확인',load));return;
   }
   message.textContent='격리 실험의 승인 단가에 운임과 세금을 반영해요. 견적은 발행하지 않아요.';
   form.style.cssText='display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));margin:20px 0;align-items:end';
   const sku=field('sku','계란 규격',null,products),site=field('site','인증 납품처',null,sites);
   const quantity=field('quantity','1회 수량 (판)','number'),date=field('date','납품일','date');
   quantity.min='1';quantity.max='1000000000';quantity.step='1';
   date.min=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
   const submit=element('button','비교 실행','btn primary');
   submit.type='submit';submit.dataset.approvedCompare='';form.append(submit);
   const clear=()=>{
    version++;results.replaceChildren();submit.disabled=false;
    message.textContent='입력한 조건으로 납품비를 확인해 주세요.';
   };
   form.oninput=clear;form.onchange=clear;
   form.onsubmit=async event=>{
    event.preventDefault();
    if(submit.disabled||!allowed()||signal.aborted||!form.reportValidity())return;
    const current=++version;
    results.replaceChildren();submit.disabled=true;message.textContent='납품비를 계산하고 있어요.';
    try{
     const data=await read({sku:sku.value,site:site.value,quantity:Number(quantity.value),date:date.value});
     if(signal.aborted||version!==current||!allowed())return;
     paint(data);
     message.textContent=data.date+' · '+data.quantity+'판 기준으로 계산했어요. 견적은 발행하지 않았어요.';
    }catch(error){if(current===version)unavailable(error);}
    finally{if(current===version)submit.disabled=false;}
   };
  }catch(error){if(id===version)unavailable(error);}
 }
 signal.addEventListener('abort',()=>{version++;form.oninput=form.onchange=form.onsubmit=null;},{once:true});
 load();
}
