const compact=value=>String(value||'').trim().toLocaleLowerCase().replace(/\s/g,'');
const number=value=>Number(String(value||'').replace(/[^0-9]/g,''));
const displayDay=iso=>iso?.slice(5).replace('-','.')||'—';
const pressed=(b,selected)=>b.setAttribute('aria-pressed',String(selected));
const text=(node,value)=>{if(node&&value!=null)node.textContent=value;};
const defaultSession=()=>({rows:new Map(),selected:null,tab:0,search:'',filter:'',start:'',changes:[],values:{}});
const mappedFacts={
  'admin-buyers':['사업체'],'admin-suppliers':['사업체',null,'계약'],
  'admin-facilities':['생산시설','유형','출고지역'],'admin-catalog':['규격','공급처','판매 단위'],
  'admin-negotiations':['접수번호',null,'현재 단가','요청 단가'],
  'admin-audit':['시각','작업','대상 버전','처리자','처리 결과'],
  'admin-support':['접수번호',null,'요청'],'admin-shipments':['출고번호','매장'],
  'admin-documents':['문서 유형','받는 사업체','관련 거래'],'admin-settlements':[null,null,'확정 출고 수량'],
  'admin-orders':['주문번호',null,'회당 수량'],'admin-contracts':['계약번호','판매자','유효기간','문서 버전'],
  'admin-offers':['제안번호','공급처'],'admin-price-approval':['제안번호','공급처'],
  'admin-quotes':['견적 번호',null,'1회 납품 수량']
};
const entityScreens=['admin-buyers','admin-suppliers','admin-facilities','admin-catalog'];
const reviewScreens=['admin-business-review','admin-supplier-review','admin-feed-review'];
const actions={
  'submit-entity':['변경 요청','detail'],'submit-order':['변경 요청','detail'],'submit-zone':['권역 검토 요청','detail'],
  'pause-order':['일시 중단','paused'],'resume-order':['정기배송','detail'],'mark-quote':['확인 완료','list'],
  'review-approve':['승인 검토 요청','approval-requested'],'approve-price':['승인 검토 요청','list'],
  'submit-price-review':['승인 요청','list'],'save-negotiation':['검토 저장','list'],
  'submit-capacity':['공급량 수정','week'],'submit-dispute':['이의 접수','summary'],
  'request-signature':['서명 요청','list'],'issue-document':['발급 요청','list'],
  'hold-payment':['확인 보류'],'confirm-payment':['대조 완료'],'confirm-ledger':['정산 검토 요청','summary'],
  'submit-policy':['변경안 저장','normal'],'review-policy':['공개 검토','published'],
  'submit-reply':['처리 완료','closed'],'save-draft':['임시저장'],
  'submit-invite':['초대 검토 요청','list'],'revoke-review':['권한 회수 검토','revoked'],
  'approve-performance':['실적 검토','reviewing']
};

export function mountAdminRecords(ctx){
  const {page,screen,state,home,fixture,scenario,store,go,one,all,element,on,doc,win,button,dialog,notify,stop,actionOf,signal}=ctx;
  if(['admin-icon-library','admin-evidence','admin-billing','receipt','admin-revenue-rules','member-email-templates'].includes(screen))return;
  const reconciliation=screen==='admin-payments';
  const scope=reconciliation?screen+'/'+state:screen;
  if(!store.has(scope))store.set(scope,defaultSession());
  const session=store.get(scope),list=state===home[1];
  if(scenario){session.selected=null;session.search='';session.filter='';session.start='';session.tab=0;}
  const field=name=>one('[name="'+name+'"]');
  const setValue=(name,value)=>{
    const input=field(name);if(!input||value==null)return;
    input.value=value;
    input.dispatchEvent(new win.Event('input',{bubbles:true}));
    if(input.tagName==='SELECT')input.dispatchEvent(new win.Event('change',{bubbles:true}));
  };
  function message(value,input=null){
    const host=input?.closest('.ops-panel,.ops-staff-login,.qa-detail-drawer')||one('.ops-content,.aw-body,.ops-staff-login')||page;
    let box=host.querySelector(':scope > .aw-message');
    if(!box){
      box=element('p',undefined,'aw-message');
      box.setAttribute('role','status');
      const heading=host.querySelector(':scope > header,:scope > h1');
      if(heading)heading.after(box);else host.prepend(box);
    }
    box.toggleAttribute('data-error',!!input);box.textContent=value;
    if(input){input.focus();input.setAttribute('aria-invalid','true');}
  }
  if(session.notice){message(session.notice);session.notice='';}
  on(page,'input',e=>{if(e.target.getAttribute('aria-invalid')==='true')e.target.setAttribute('aria-invalid','false');});
  const paymentFact=label=>all('.ops-facts dt').find(n=>n.textContent.trim()===label)?.nextElementSibling?.textContent.trim();
  const paymentOrder=reconciliation&&paymentFact('원 주문');
  const table=one('.ops-table,.qa-quote-table'),rows=table?Array.from(table.tBodies[0]?.rows||[]):[];
  const records=new Map(),defaultRecord={cells:[],values:session.values};
  const paymentKey=cells=>JSON.stringify([...cells.slice(0,4),paymentFact('입금 식별'),paymentFact('미확인 금액')]);
  function readRow(tr){
    const cells=[...tr.cells].slice(0,-1).map(td=>td.textContent.trim());
    // Payment scenarios can share an order and shop. Keep their review
    // state separate and discard a stale match when either amount changes.
    const key=reconciliation?paymentKey(cells):JSON.stringify(cells.slice(0,2));
    if(!session.rows.has(key)){
      const record={key,cells,values:{}};
      if(screen==='admin-quotes'){
        record.cells[1]=tr.cells[1].querySelector('strong')?.textContent.trim()||cells[1];
        record.product=tr.cells[1].querySelector('.muted')?.textContent.trim();
      }
      session.rows.set(key,record);
    }
    return session.rows.get(key);
  }
  const visibleStatus=tr=>tr.querySelector('.ops-badge,.qa-status-tag')?.textContent.trim()||'';
  function paint(tr,record){
    for(const [index,value] of record.cells.entries()){
      const cell=tr.cells[index],slot=cell?.querySelector('.ops-badge,.qa-status-tag,strong')||cell;
      if(slot&&slot.textContent.trim()!==value)text(slot,value);
    }
    tr.toggleAttribute('data-aw-selected',!list&&session.selected?.key===record.key);
  }
  for(const tr of rows){
    if(!tr.querySelector('button[data-action=detail],button[data-qa-action=quote-detail]'))continue;
    const rec=readRow(tr);records.set(tr,rec);paint(tr,rec);
  }
  const matches=reconciliation&&Array.from(records.values()).filter(row=>row.cells[0]===paymentOrder);
  const selected=reconciliation?(matches.length===1?matches[0]:defaultRecord):session.selected||records.values().next().value||defaultRecord;
  const values=selected.values,cells=selected.cells;
  const fullDate=selected.date||(/^\d\d\.\d\d$/.test(cells[3])?'2026-'+cells[3].replace('.','-'):'');
  const detail=all('.ops-panel').at(-1);
  const headings=table?[...table.querySelectorAll('thead th')].map(th=>th.textContent.trim()):[];

  function showFacts(title,entries,opener){
    const d=dialog(title,opener),dl=element('dl');
    for(const [name,value] of entries){
      const item=element('div');item.append(element('dt',name),element('dd',value||'—'));dl.append(item);
    }
    d.append(dl);
  }
  function openRow(tr,b){
    const row=records.get(tr);if(!row)return;
    session.selected=row;
    const status=visibleStatus(tr);
    if(screen==='admin-payments'){
      const entries=row.cells.map((v,i)=>[headings[i],v]);
      if(screen==='admin-payments')for(const dt of all('dt'))entries.push([dt.textContent,dt.nextElementSibling?.textContent]);
      showFacts(home[2],entries,b);return;
    }
    let target='detail';
    if(screen==='admin-orders'&&status==='일시 중단')target='paused';
    if(screen==='admin-shipments')target=({'납품 완료':'delivered','파손 접수':'damage'})[status]||'packing';
    if(screen==='admin-support'&&status==='처리 완료')target='closed';
    if(screen==='admin-team'&&status==='권한 회수')target='revoked';
    if(reviewScreens.includes(screen)&&status==='승인 검토 요청')target='approval-requested';
    if(state===target&&row===selected){detail?.scrollIntoView?.({block:'nearest'});return;}
    go(screen,target);
  }
  // Resolve a row from the rendered table, not a position in the filtered list.
  // Only the isolated fixture's selected row may hydrate an authored detail.
  function facts(label,value){
    const dt=all('dt').find(n=>n.textContent.trim()===label);
    if(dt)text(dt.nextElementSibling,value);
  }
  const panelTitle=detail?.querySelector('h2');
  const heading=one('.ops-heading h1');
  // Capture the authored identity before the selected row replaces its facts.
  const authoredOrderId=fixture&&screen==='admin-orders'&&!list
    ?all('.ops-facts dt').find(dt=>dt.textContent.trim()==='주문번호')?.nextElementSibling?.textContent.trim():'';
  if(fixture&&cells.length&&!list){
    for(const [i,name] of (mappedFacts[screen]||[]).entries())if(name)facts(name,cells[i]);
    if(entityScreens.includes(screen)){
      if(state==='detail')text(panelTitle,cells[0]);
      if(state==='edit'){
        setValue('name',cells[0]);
        const status=field('entityStatus');
        if(status&&!Array.from(status.options).some(o=>o.value===cells[3]))status.add(new win.Option(cells[3],cells[3]));
        setValue('entityStatus',cells[3]);
      }
    }
    if(reviewScreens.includes(screen)||screen==='admin-negotiations')text(heading,cells[1]);
    if(screen==='admin-orders'){
      if(state==='edit'){
        setValue('quantity',number(cells[2]));setValue('date',fullDate);setValue('reason',values.reason);
      }else{
        text(heading,cells[1]+' 주문');text(one('.ops-heading .ops-badge'),cells[4]);
        facts('다음 납품',fullDate?fullDate.replaceAll('-','.'):'—');
        text(one('.ops-recurring p'),cells[1]+' · '+cells[2]);
        if(!authoredOrderId||cells[0]!==authoredOrderId){
          // Only the authored order owns a seller, quote, product and cadence.
          for(const dt of all('.ops-facts dt'))if(['원 견적','상품','납품','판매자'].includes(dt.textContent))dt.parentElement.remove();
          text(one('.ops-recurring strong'),fullDate?fullDate.replaceAll('-','.')+' 납품':'납품일 미정');
          one('.ops-recurring .ops-badge')?.remove();
        }
      }
    }
    if(screen==='admin-quotes'){
      text(one('.qa-detail-drawer h2'),cells[1]);facts('계란 규격',selected.product);
      text(one('.qa-detail-drawer .qa-timeline .muted'),cells[5]);
      if(cells[0]!=='Q-1117-028'){facts('배송','—');facts('견적 만료',cells[4]==='견적 만료'?'만료':'—');}
    }
    if(screen==='admin-support'){
      text(heading,cells[2]);text(one('.ops-message small'),cells[1]);
      if(cells[0]!=='CS-1117-014'){
        facts('관련 출고','—');text(one('.ops-message p'),cells[2]);one('.ops-document-row')?.remove();
      }
      setValue('reply',values.reply);setValue('category',values.category);
    }
    if(screen==='admin-shipments'&&state!=='packing'){
      const [product,qty]=(cells[2]||'').split(' / ');
      facts('규격',product);facts('예정 수량',qty);facts('출고일',fullDate.replaceAll('-','.'));
      if(cells[0]!=='S-1117-023')facts('납품 수량',state==='delivered'?qty:'확인 중');
    }
    if(screen==='admin-team')text(panelTitle,cells[0]);
    if(screen==='admin-audit'){
      facts('기록 식별','EV-DEMO-'+cells[0].replace(/\D/g,'').replace(/(\d{4})(\d+)/,'$1-$2'));
      facts('목적',cells[1]);facts('관련 접수',cells[2]);
    }
    if(screen==='admin-contracts')text(heading,cells[1]+' 공급 계약');
    if(screen==='admin-zones'){
      text(panelTitle,cells[0]);setValue('minimum',number(cells[3]));setValue('mode',cells[2]);
      setValue('cutoff',values.cutoff||'16:00');setValue('leadTime',values.leadTime);
      for(const b of all('.ops-day-options button'))pressed(b,cells[4].split(/,\s*/).includes(b.textContent.trim()));
    }
    if(!scenario&&session.selected&&rows.length&&detail&&!detail.querySelector('table')&&state!=='invite'){
      win.requestAnimationFrame(()=>{if(!signal.aborted&&detail.isConnected)detail.scrollIntoView?.({block:'nearest'});});
    }
  }
  if(screen==='admin-orders'){
    // Keep the record keys and source cell order used for edits. Reuse the
    // mounted cells, headings and buttons for the operator's reading order.
    if(list&&table){
      for(const tr of table.rows){
        const [id,shop,qty,date,status,action]=tr.cells;
        if(!action)continue;
        if(tr.parentElement===table.tHead){
          text(qty,'회당 수량');text(date,'다음 납품');
        }else{
          id.classList.remove('ops-primary-cell');shop.classList.add('ops-primary-cell');
          const b=action.querySelector('button[data-action=detail]');
          const label=({'정기배송':'일정 보기','발주 확인':'발주 보기','일시 중단':'재개 검토'})[visibleStatus(tr)]||'상세 보기';
          if(b){text(b,label);b.setAttribute('aria-label',[shop.textContent,id.textContent,label].join(' '));}
        }
        tr.append(shop,status,qty,date,id,action);
      }
    }
    const factsList=one('.ops-facts');
    if(factsList){
      const items=new Map([...factsList.children].map(row=>[row.querySelector('dt')?.textContent,row]));
      // A direct review has no selected row. Match only the authored active order.
      if(fixture&&!cells.length&&state==='detail'&&authoredOrderId&&authoredOrderId!=='—'
        &&one('.ops-recurring .ops-badge')?.textContent==='진행 중')text(one('.ops-heading .ops-badge'),'정기배송');
      for(const key of ['상품','회당 수량','다음 납품'])if(items.has(key))factsList.prepend(items.get(key));
    }
    for(const badge of all('.ops-badge.neutral')){
      const tone=({'정기배송':'positive','진행 중':'positive','발주 확인':'warning'})[badge.textContent.trim()];
      if(tone)badge.classList.replace('neutral',tone);
    }
  }
  const tabs=all('.ops-tabs button'),choices=all('.ops-decision-options button');
  const query=one('input[type=search]'),filter=one('select[name=status],.qa-list-tools select'),start=field('from');
  const policy=screen==='admin-policy';
  let empty=one('.ops-filter-empty');
  if(table&&!empty&&screen==='admin-quotes'){
    empty=element('p','검색 결과가 없어요.','aw-empty');empty.hidden=true;table.parentElement.after(empty);
  }
  if(filter&&rows.length){
    const known=new Set(Array.from(filter.options).map(o=>o.textContent.trim()));
    for(const value of new Set(rows.map(visibleStatus)))if(value&&!known.has(value))filter.add(new win.Option(value,value));
  }
  function filterRows(){
    if(!records.size||screen==='admin-settlements')return;
    const term=compact(query?.value),status=filter?.selectedIndex>0?filter.selectedOptions[0].textContent.trim():'';
    const tab=session.tab?tabs[session.tab]?.textContent.trim():'';
    let count=0;
    for(const [tr,rec] of records){
      const date=screen==='admin-audit'?'2026-'+rec.cells[0].slice(0,5).replace('.','-'):'';
      const matches=!tab||tab===(screen==='admin-audit'?rec.cells[1]:screen==='admin-documents'?rec.cells[0]:visibleStatus(tr));
      tr.hidden=!matches||!compact(tr.textContent).includes(term)||!!status&&visibleStatus(tr)!==status||!!start?.value&&date<start.value;
      if(!tr.hidden)count++;
    }
    if(empty)empty.hidden=!!count;
    text(one('.qa-list-footer span'),count+'개 견적');
  }
  function setTab(i){
    session.tab=i;tabs.forEach((b,index)=>pressed(b,index===i));
    if(policy){
      const panels=all('.ops-columns > .ops-panel');
      panels.forEach((p,index)=>p.hidden=i===2||index!==i);
      let past=one('[data-aw-history]');
      if(!past){
        past=element('section',undefined,'ops-panel');past.dataset.awHistory='';
        past.append(element('h2','공개 내역'));one('.ops-columns')?.after(past);
        const history=session.changes.filter(c=>c.action==='review-policy');
        if(!history.length)past.append(element('p','공개한 변경안이 없어요.'));
        for(const change of history)past.append(element('p',change.summary));
      }
      past.hidden=i!==2;
    }else filterRows();
  }
  if(query&&session.search)query.value=session.search;
  if(filter&&session.filter&&Array.from(filter.options).some(o=>o.value===session.filter)){
    filter.value=session.filter;filter.dispatchEvent(new win.Event('change',{bubbles:true}));
  }
  if(start&&session.start)start.value=session.start;
  if(tabs.length)setTab(tabs[session.tab]?session.tab:0);else filterRows();
  on(query,'input',()=>{session.search=query.value;filterRows();});
  on(filter,'change',()=>{session.filter=filter.value;filterRows();});
  on(start,'change',()=>{session.start=start.value;filterRows();});

  const days=all('.ops-week button'),metric=all('.ops-capacity-detail strong');
  const week=days.map(b=>number(b.querySelector('small')?.textContent));
  const reserved=[300,500,600,400,600,0,0];
  function selectDay(day){
    session.day=day;
    days.forEach((b,i)=>{
      pressed(b,i===day);b.classList.toggle('active',i===day);
      text(b.querySelector('small'),week[i]+'판');
    });
    const b=days[day];
    text(metric[0],'11월 '+b.querySelector('strong').textContent+'일 '+b.querySelector('span').textContent+'요일');
    text(metric[1],week[day]+'판');text(metric[2],reserved[day]+'판');
    setValue('capacity',week[day]);setValue('minimum',session.minimum||40);
    const total=week.reduce((a,b)=>a+b,0);
    const totals=all('.ops-metric strong');
    text(totals[0],total.toLocaleString('ko-KR')+'판');text(totals[2],(total-2400).toLocaleString('ko-KR')+'판');
  }
  if(days.length&&fixture&&['week','edit'].includes(state)){
    if(session.week)week.splice(0,week.length,...session.week);
    selectDay(session.day??2);
  }
  if(screen==='admin-policy'&&fixture){
    for(const key of ['documentName','effectiveDate','changes'])setValue(key,session.values[key]);
  }
  function syncPaymentActions(){
    if(!fixture||!reconciliation)return;
    const status=cells.at(-1);
    if(status==='대조 완료'||status==='환불 검토 요청'){
      for(const control of all('[data-action=confirm-payment],[data-action=hold-payment],input[name=payment-check]'))control.disabled=true;
    }
  }
  syncPaymentActions();
  function paymentMatches(){
    // A masked amount is unknown, never zero. Only the isolated review row
    // for this order can be reconciled; a refund is a separate review.
    const amount=value=>{
      if(!/^(?:0|[1-9]\d*|[1-9]\d{0,2}(?:,\d{3})+)\s*원?$/.test(value||''))return null;
      const won=number(value);
      return Number.isSafeInteger(won)?won:null;
    };
    const row=rows.find(tr=>records.get(tr)===selected);
    if(!row?.isConnected||paymentFact('원 주문')!==paymentOrder||
      paymentKey(Array.from(row.cells,td=>td.textContent.trim()))!==selected.key)return false;
    const due=amount(cells[2]),reference=paymentFact('입금 식별');
    return state==='list'&&paymentOrder&&paymentOrder!=='—'&&reference&&reference!=='—'&&
      due>0&&due===amount(cells[3])&&amount(paymentFact('미확인 금액'))===0;
  }
  function validate(b,action){
    const form=b.closest('form')||b.closest('.ops-panel,.ops-staff-login')||page;
    for(const input of form.querySelectorAll('input:enabled,textarea:enabled,select:enabled')){
      const numeric=input.type==='number';
      if(!input.checkValidity()||input.required&&!input.value.trim()||
        numeric&&input.value&&(!Number.isSafeInteger(+input.value)||+input.value<(input.name==='capacity'?0:1))){
        message(numeric?'수량을 올바르게 입력해 주세요.':'필수 항목과 입력 형식을 확인해 주세요.',input);return false;
      }
    }
    const checked=['review-approve','approve-price','confirm-payment'].includes(action);
    const missing=checked&&one('.ops-review-checks input:enabled:not(:checked),input[name=payment-check]:enabled:not(:checked),input[name=sameTerms]:enabled:not(:checked),input[name=contract]:enabled:not(:checked)');
    if(missing){message('검토 항목을 모두 확인해 주세요.',missing);return false;}
    if(reconciliation&&action==='confirm-payment'&&state!=='refund'&&(!one('input[name=payment-check]:enabled:checked')||!paymentMatches())){
      message('주문과 입금 내역을 대조할 수 없어요. 확인을 보류하고 주문 금액, 입금 금액, 미확인 금액을 확인해 주세요.',b);return false;
    }
    const required={'save-draft':'reply','submit-reply':'reply','submit-policy':'changes','needs-info':'correction'}[action];
    if(required&&field(required)&&!field(required).value.trim()){message('내용을 입력해 주세요.',field(required));return false;}
    if(action==='submit-capacity'&&Number(field('capacity').value)<reserved[session.day]){
      message('공급 가능량은 예약 물량보다 적을 수 없어요.',field('capacity'));return false;
    }
    if(action==='save-negotiation'&&!choices.some(b=>b.getAttribute('aria-pressed')==='true')){
      message('검토 결과를 선택해 주세요.',choices[0]);return false;
    }
    if(action==='submit-zone'&&!one('.ops-day-options [aria-pressed=true]')&&field('mode')?.value==='정기배송'){
      message('배송 요일을 선택해 주세요.',one('.ops-day-options button'));return false;
    }
    return true;
  }
  function recordChange(action,label,values){
    const summary=[cells[0],label,values.name||values.documentName||values.date||values.role].filter(Boolean).join(' · ');
    session.changes.unshift({action,summary,at:new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'})});
    session.changes.length=Math.min(50,session.changes.length);
    return summary+'\n검토용 예시에 반영했어요. 실제 요청은 전송되지 않아요.';
  }
  function save(b,action){
    if(!validate(b,action))return;
    if(reconciliation){
      const panel=b.closest('.ops-panel');
      panel?.querySelector('.aw-message[data-error]')?.remove();
      panel?.querySelector('[data-action=confirm-payment]')?.removeAttribute('aria-invalid');
    }
    let [label,next]=actions[action]||['보완 요청',home[1]];
    // Keep only the editable values consumed by this screen. In particular,
    // files, operator credentials and recipient addresses are never retained.
    for(const name of ['quantity','date','reason','reply','category','name','entityStatus','minimum','cutoff','leadTime','mode','changes','documentName','effectiveDate','correction','memo','role']){
      const el=field(name);if(el&&!el.disabled)values[name]=el.value.trim();
    }
    if(action==='submit-entity'&&cells.length){cells[0]=values.name;cells[3]=values.entityStatus;}
    if(action==='submit-order'&&cells.length){
      cells[2]=Number(values.quantity).toLocaleString('ko-KR')+'판';
      selected.date=values.date;cells[3]=displayDay(values.date);
      if(cells[4]==='일시 중단')next='paused';
    }
    if(action==='submit-zone'&&cells.length){
      cells[2]=values.mode;cells[3]=values.minimum+'판';
      cells[4]=all('.ops-day-options [aria-pressed=true]').map(b=>b.textContent.trim()).join(', ')||'협의';
    }
    if(action==='submit-capacity'){
      week[session.day]=Number(field('capacity').value);session.week=week.slice();session.minimum=field('minimum').value;
    }
    if(action==='submit-price-review'&&state==='needs-info')label='보완 요청';
    if(action==='confirm-payment'&&state==='refund')label='환불 검토 요청';
    if(action==='save-negotiation'){
      label=choices.find(b=>b.getAttribute('aria-pressed')==='true').textContent.trim();values.decision=label;
    }
    if(cells.length&&['pause-order','resume-order','review-approve','approve-price','submit-price-review','save-negotiation','submit-reply','hold-payment','confirm-payment','confirm-ledger','request-signature','issue-document','needs-info','revoke-review'].includes(action)){
      cells[cells.length-1]=action==='revoke-review'?'권한 회수':label;
    }
    if(action==='mark-quote'&&cells.length)cells[4]=label;
    syncPaymentActions();
    const notice=recordChange(action,label,values);
    if(next&&next!==state){
      session.notice=notice;session.tab=0;session.filter='';session.search='';
      go(screen,next);
    }else{
      for(const [tr,row] of records)paint(tr,row);
      message(notice);
      if(action!=='save-draft')b.disabled=true;
    }
  }
  if(fixture&&choices.length&&values.decision){
    for(const b of choices)pressed(b,b.textContent.trim()===values.decision);
    setValue('memo',values.memo);
  }
  if(fixture&&state==='needs-info')setValue('correction',values.correction);
  if(fixture&&session.changes.length&&list){
    const history=element('details',undefined,'aw-history');
    history.append(element('summary','이번 검토에서 변경한 내역 · '+session.changes.length+'건'));
    for(const {summary,at} of session.changes)history.append(element('p',at+' · '+summary));
    one('.ops-content,.aw-body')?.append(history);
  }
  if(fixture&&screen==='admin-access'){
    message(state==='code'?'검토용 인증번호는 123456이에요. 실제 인증이나 권한 변경은 이루어지지 않아요.':'검토용 화면입니다. 실제 계정이나 비밀번호를 입력하지 마세요.');
  }
  if(screen==='admin-shipments'&&state==='packing'&&cells.length){
    message(cells[0]+' · '+cells[1]+' · '+cells[2]+'\n배송 정보는 아래에서 선택한 주문에만 저장돼요.');
  }
  function previewDocument(b){
    const source=b.closest('.ops-document-row,.ops-policy-row');
    const items=source?[...source.querySelectorAll('strong,small,.ops-badge')].map(n=>n.textContent.trim()):[];
    const entries=all('.ops-facts dt').map(dt=>[dt.textContent,dt.nextElementSibling?.textContent]);
    if(items[1])entries.unshift(['검토 상태',items.slice(1).join(' · ')]);
    if(policy&&session.values.changes)entries.push(['변경안',session.values.changes]);
    showFacts(items[0]||'제출 자료',entries,b);
  }
  async function copySummary(b){
    const parts=all('.qa-stat,[data-widget-id],.qa-widget-grid>article').filter(n=>n.getBoundingClientRect().height);
    const summary=parts.map(p=>[...p.querySelectorAll('h2,h3,strong,[data-pm-stat],[data-pm-metric]')].map(n=>n.textContent.trim()).filter(Boolean).join(' · ')).filter(Boolean).join('\n')||one('.qa-widget-grid')?.innerText;
    if(!summary){message('복사할 운영 현황이 없어요.');return;}
    try{await win.navigator.clipboard.writeText(summary);if(!signal.aborted)notify('운영 현황을 복사했어요.');}
    catch{
      if(signal.aborted)return;
      const el=dialog('운영 현황 복사',b),area=element('textarea');area.readOnly=true;area.rows=8;area.value=summary;area.setAttribute('aria-label','운영 현황');
      el.append(area);area.focus();area.select();
    }
  }
  function exportQuotes(){
    // Export exactly the visible projection. A hidden or masked cell is never
    // restored from a fixture, and records are emitted as text, not markup.
    const html=doc.implementation.createHTMLDocument('견적 목록');
    const meta=html.createElement('meta');meta.setAttribute('charset','utf-8');html.head.prepend(meta);
    const projection=html.createElement('table');html.body.append(projection);
    for(const tr of [table?.tHead?.rows[0],...rows.filter(tr=>!tr.hidden)].filter(Boolean)){
      const row=projection.insertRow();
      for(const cell of [...tr.cells].slice(0,-1))row.insertCell().textContent=cell.innerText||cell.textContent;
    }
    const url=win.URL.createObjectURL(new win.Blob(['<!doctype html>',html.documentElement.outerHTML],{type:'text/html;charset=utf-8'}));
    const link=element('a');link.href=url;link.download='Order-견적-목록.html';link.click();
    win.setTimeout(()=>win.URL.revokeObjectURL(url),3000);
  }
  on(page,'submit',e=>{
    const b=e.target.querySelector('button.btn.primary:not(:disabled)');
    if(fixture&&b&&Object.hasOwn(actions,actionOf(b))){stop(e);b.click();}
  },true);
  on(page,'click',event=>{
    const b=event.target.closest('button');if(!b||b.disabled||b.closest('dialog,.aw-bar'))return;
    const action=actionOf(b);
    if(tabs.includes(b)){stop(event);setTab(tabs.indexOf(b));return;}
    if(choices.includes(b)){
      stop(event);
      for(const c of choices){pressed(c,c===b);c.querySelector('svg')?.remove();}
      return;
    }
    if(b.closest('.ops-day-options')){stop(event);pressed(b,b.getAttribute('aria-pressed')!=='true');return;}
    if(fixture&&days.includes(b)){stop(event);selectDay(days.indexOf(b));return;}
    if(action==='copy-summary'){stop(event);copySummary(b);return;}
    if(action==='export-quotes'){
      stop(event);
      if(!rows.some(tr=>!tr.hidden)){message('저장할 견적이 없어요. 검색 조건을 변경해 주세요.');return;}
      exportQuotes();return;
    }
    if(action==='clear-search'&&screen==='admin-quotes'){
      stop(event);session.filter='';session.search='';go();return;
    }
    if(action==='document'){stop(event);previewDocument(b);return;}
    if(!fixture)return;
    const tr=b.closest('tr');
    if(tr&&records.has(tr)&&['detail','quote-detail'].includes(action)){
      stop(event);openRow(tr,b);return;
    }
    if(action==='staff-login'){
      stop(event);
      if(!validate(b,action))return;
      if(state==='code'&&field('code')?.value!=='123456'){message('검토용 인증번호 123456을 입력해 주세요.',field('code'));return;}
      if(state==='code')go('admin-overview');else go(screen,'code');
      return;
    }
    if(action==='approved'&&reviewScreens.includes(screen)){
      stop(event);showFacts('승인 내역',[['신청자',heading.textContent],['상태','승인'],...all('.ops-review-checks label').map(n=>[n.textContent.trim(),'확인'])],b);return;
    }
    if(action==='needs-info'&&screen==='admin-price-approval'){
      stop(event);
      if(!store.has('admin-offers'))store.set('admin-offers',defaultSession());
      store.get('admin-offers').selected=selected;go('admin-offers','needs-info');return;
    }
    if(action==='detail'&&screen==='admin-shipments'&&state==='damage'){
      stop(event);showFacts('처리 내역',all('dt').map(dt=>[dt.textContent,dt.nextElementSibling?.textContent]),b);return;
    }
    if(action==='more'&&state==='more'){
      stop(event);message('검토용 예시에 보완 요청을 기록했어요. 실제 요청은 전송되지 않아요.');b.disabled=true;return;
    }
    if(Object.hasOwn(actions,action)||action==='needs-info'&&state==='needs-info'){
      stop(event);save(b,action);return;
    }
    if(['edit','list','detail','invite','week','needs-info','more','dispute','summary','damage'].includes(action)){
      stop(event);go(screen,action);
    }
  },true);
}
