import {ui,dayLabel} from './customer-core.mjs';
import {mountToolbarSelect} from './toolbar-select.mjs';
import {serviceStyle} from './service-center-style.mjs';

export const isServiceCenter=({screen,state})=>screen==='help-center'||screen==='application-status'||
  screen==='store-home'&&['review','empty','error'].includes(state);

const states={OPEN:'접수 완료',ANSWERED:'답변 완료',CLOSED:'처리 완료'};
const buyerGrants=source=>(source?.grants||[]).filter(g=>g.role==='BUYER'&&g.active!==0&&g.active!==false);
const allowed=(item,grants)=>grants.some(g=>g.org_id===item.org_id&&g.site_id===item.site_id);
const scope=adapter=>JSON.stringify([adapter.context?.actor?.id,adapter.context?.persona,adapter.context?.actor?.authenticated,adapter.context?.runId]);
const selections=new WeakMap();
const dateLabel=stamp=>stamp?dayLabel(stamp):'';
const submittedState={REVIEW:'review',EVIDENCE_REQUIRED:'supplement',NEEDS_INFO:'supplement',VERIFIED:'approved',REJECTED:'rejected',REVOKED:'rejected'};
const statusCopy={
  submitted:['서류를 접수했어요','사업자 정보를 확인하기 전에 신청 내용을 살펴볼 수 있어요.'],
  review:['사업자 정보를 확인하고 있어요','확인이 끝나면 소속과 납품 조건을 검토해요.'],
  supplement:['추가 자료가 필요해요','사업자등록증과 입력한 정보를 확인한 뒤 필요한 자료를 다시 제출해 주세요.'],
  rejected:['신청 내용을 다시 확인해 주세요','사업장 정보를 확인하고 등록 절차를 다시 시작할 수 있어요.'],
  approved:['사업자 확인이 완료됐어요','내 사업장에서 주문과 납품 일정을 확인할 수 있어요.']
};

export function mountServiceCenter(page,route,{adapter,navigate,back,review,bindToolbarMenu}){
  const doc=page.ownerDocument,win=doc.defaultView,life=new win.AbortController(),{signal}=life;
  const {el,icon,btn,box,facts,style}=ui(doc);
  const {screen,state}=route,owner=scope(adapter);
  const demo=Boolean(adapter.fixture&&review);
  if(selections.get(adapter)?.owner!==owner)selections.set(adapter,{owner});
  const selected=selections.get(adapter);
  const root=el('section','customer cu-page service-center');
  root.dataset.applicationScene='';root.dataset.serviceScreen=screen;
  page.replaceChildren(style(),el('style','',serviceStyle),root);
  const alive=()=>!signal.aborted&&root.parentNode===page&&scope(adapter)===owner;
  const leave=()=>back?.click();
  const go=(screen,state)=>()=>alive()&&navigate({screen,state});
  const action=(label,destination,kind='secondary')=>{
    const [id,next]=destination.split('/');
    const b=btn(label,go(id,next),kind);b.dataset.mfGo=destination;return b;
  };
  const note=value=>el('p','cu-note',value);
  const title=value=>el('h1','',value);
  const heading=value=>el('h2','',value);
  const status=value=>{const p=note(value);p.setAttribute('role','status');return p;};
  const loading=()=>{const p=status('불러오는 중이에요.');p.classList.add('sc-loading');root.replaceChildren(p);};
  function row(label,description,key,destination,badge){
    const b=typeof destination==='function'?btn('',destination):action('',destination);
    b.className='sc-row';
    b.append(icon(key),box('sc-copy',el('strong','',label),description&&el('small','',description)));
    if(badge)b.append(el('span','cu-count',badge));return b;
  }
  function result(key,label,description,...actions){
    root.replaceChildren(box('cu-result',icon(key),title(label),note(description),...actions));
  }
  function failure(error,retry){
    if(!alive())return;
    if([401,403].includes(error?.status)){
      result('lock','계정을 확인해 주세요','신청하거나 주문한 계정으로 로그인해 주세요.',action('로그인','login/empty','primary'),btn('돌아가기',leave));return;
    }
    result('clock','지금은 불러올 수 없어요','연결 상태를 확인한 뒤 다시 시도해 주세요.',btn('다시 시도',retry,'primary'),btn('돌아가기',leave));
  }
  const signedOut=adapter.context?.actor?.authenticated===false;
  const selectMenu=(host,select,id)=>{
    if(!bindToolbarMenu)return;
    const dispose=mountToolbarSelect(select,bindToolbarMenu,'order-service-'+id);
    signal.addEventListener('abort',dispose,{once:true});
  };
  function home(){
    root.append(title('무엇을 도와드릴까요?'),box('sc-grid sc-home',
      row('납품가와 견적 유효기간','가격 기준과 적용 조건 확인','doc','price-policy/overview'),
      row('납품일 변경','다가오는 납품 일정 확인','calendar','delivery-schedule/calendar'),
      row('파손·누락 접수','납품받은 상품에 문제가 있어요','van','help-center/issue'),
      row('내 문의','접수 내역과 답변 확인','clock','help-center/history')
    ),action('문의하기','help-center/contact','primary'));
  }
  async function store(){
    if(state==='error')return failure(null,go('store-home','normal'));
    const empty=state==='empty';
    root.replaceChildren(title(empty?'우리 사업장 납품을 시작해 보세요':'내 사업장'));
    if(empty){
      root.append(box('cu-hero',box('cu-hero-top',icon('doc'),el('span','','사업장 등록')),
        el('strong','','납품받을 주소를 등록해 주세요'),note('저장한 주소는 다음 견적에서도 쓸 수 있어요.')),
        action('사업장 등록','store-settings/add','primary'));
    }else{
      root.append(row(demo?'사업자 확인 중':'신청 진행 상황','접수 내역과 다음 단계 확인','doc','application-status/review',demo?'검토 중':''));
      const upcoming=box('cu-hero',status('예정된 납품을 확인하고 있어요.'));
      root.append(upcoming);
      async function schedule(){
        upcoming.replaceChildren(status('예정된 납품을 확인하고 있어요.'));
        try{
          const {items=[]}=await adapter.request('/purchases',null,signal);
          if(!alive())return;
          const today=new Date(Date.now()+32400000).toISOString().slice(0,10);
          const open=items.filter(r=>['AWAITING_CASH','AWAITING_CARD','PAID','DISPATCHED'].includes(r.status));
          const next=open.flatMap(r=>(r.lines?.length?r.lines:[r]).map(line=>({date:line.serviceDate||r.serviceDate,product:line.productName||r.product})))
            .filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.date)&&r.date>=today).sort((a,b)=>a.date.localeCompare(b.date))[0];
          upcoming.replaceChildren(box('cu-hero-top',icon('calendar'),el('span','','다음 납품')),
            el('strong','',next?dateLabel(next.date):'예정된 납품이 없어요'),
            note([next?.product,'진행 중인 주문 '+open.length+'건'].filter(Boolean).join(' · ')),
            action('일정 보기','delivery-schedule/calendar'));
        }catch{if(alive())upcoming.replaceChildren(note('납품 일정을 불러오지 못했어요.'),btn('다시 시도',schedule));}
      }
      void schedule();
    }
    root.append(box('sc-grid sc-home',
      row('내 견적','저장한 조건과 견적서','doc','saved-quote/list'),
      row('주문 내역','납품과 결제 확인','van','customer-orders/list'),
      row('사업장 관리','사업자 정보와 주소','calendar','store-settings/list'),
      row('거래 문서','주문별 영수증과 증빙','wallet','trade-documents/list')
    ),action('새 견적','q1/before','primary'));
  }
  function renderApplication(step,record){
    const [label,description]=statusCopy[step];
    const approved=step==='approved',notReady=['supplement','rejected'].includes(step);
    const summary=box('cu-hero'+(approved?' cu-done':''),box('cu-hero-top',icon(approved?'check':'doc'),
      el('span','',record.businessName||'사업자 확인')),el('strong','',label),note(description));
    const details=el('details','sc-details');
    details.append(el('summary','','신청 내용'),facts([['접수번호',record.id],['신청 사업장',record.businessName],
      ['접수일',dateLabel(record.created_at)],['처리 상태',label]]));
    const steps=el('ol','sc-steps');
    const work=['접수','사업자 확인','소속 확인','납품 조건 확정'];
    const allDone=record.example&&approved;
    // A verified business is not itself proof of a delivery contract.
    for(const [index,name] of work.slice(0,record.example?4:2).entries()){
      const done=index===0||approved&&index===1||allDone;
      const active=!done&&index===1&&step!=='submitted';
      const desc=done?'완료':active?(step==='rejected'?'재확인 필요':notReady?'보완 필요':'확인 중'):'대기';
      const item=el('li',done?'done':'');item.append(el('strong','',name),el('small','',desc));
      if(active)item.setAttribute('aria-current','step');steps.append(item);
    }
    root.append(summary,steps,details);
    if(notReady)root.append(action(step==='supplement'?'사업자등록증 다시 확인':'사업자 정보 확인',
      step==='supplement'?'business/document':'business/empty','primary'));
    root.append(action('내 사업장','store-home/normal',notReady?'secondary':'primary'));
  }
  async function applications(){
    if(state==='unavailable')return failure(null,go('application-status','review'));
    root.replaceChildren(title('신청 진행 상황'));
    if(demo)return renderApplication(state,{id:'OR-261117-024',businessName:'검토용 사업장',example:true});
    if(signedOut)return failure({status:401});
    loading();
    try{
      const data=await adapter.roleRequest('?context=1',null,signal);if(!alive())return;
      const grants=buyerGrants(data),items=(data.cases||[]).filter(r=>r.kind==='business'&&submittedState[r.state]&&allowed(r,grants));
      root.replaceChildren(title('신청 진행 상황'));
      if(!items.length)return result('doc','접수한 신청이 없어요','내 사업장에서 등록 정보를 확인해 주세요.',action('내 사업장','store-home/normal','primary'),action('주문 내역','customer-orders/list'));
      if(items.length===1)return renderApplication(submittedState[items[0].state],items[0]);
      for(const item of items){
        const step=submittedState[item.state];
        root.append(row(item.businessName||'사업자 확인',statusCopy[step][0],'doc',()=>{
          root.replaceChildren(title('신청 진행 상황'));renderApplication(step,item);root.append(btn('신청 목록',applications));
        }));
      }
    }catch(e){failure(e,applications);}
  }
  // History is read through the current member's grants. Keep only the open
  // case ID in memory. Never pass a message body through the URL or host.
  function contactHistory(){
    loading();
    const seen=new Set(),rows=box('sc-grid'),more=btn('문의 더 보기',()=>load(next)),notice=status('');
    let next=null;
    const show=(record,example=false)=>{
      const open=row(record.context?.subject||'문의 내역',dateLabel(record.updated_at||record.created_at)||'접수 내역',
        'doc',()=>{
          selected.id=record.id;selected.example=example;
          go('help-center','detail')();
        },states[record.state]);
      open.dataset.mfGo='help-center/detail';rows.append(open);
    };
    async function load(after){
      more.disabled=true;
      try{
        const data=await adapter.roleRequest('?context=1'+(after?'&after='+encodeURIComponent(after):''),null,signal);
        if(!alive())return;
        const grants=buyerGrants(data);
        if(!grants.length)return failure({status:403});
        if(!after)root.replaceChildren(box('page-title',title('문의 내역'),action('문의하기','help-center/contact','plain')),rows,notice,more);
        for(const item of data.cases||[]){
          if(item.kind!=='consult'||!Object.hasOwn(states,item.state)||!allowed(item,grants)||seen.has(item.id))continue;
          seen.add(item.id);show(item);
        }
        next=data.next&&data.next!==after?data.next:null;
        more.disabled=false;more.hidden=!next;
        if(demo&&!seen.size&&!next){
          examples.forEach(item=>show(item,true));notice.textContent='QA 검토용 예시 문의입니다.';
        }else notice.textContent=seen.size?seen.size+'건의 문의':next?'다음 페이지에서 문의를 더 찾아보세요.':'아직 접수한 문의가 없어요.';
      }catch(e){failure(e,contactHistory);}
    }
    void load();
  }
  const examples=[
    {id:'sample-quantity',state:'ANSWERED',created_at:'2026-11-17',context:{subject:'납품 수량 확인',memo:'오늘 납품받은 수량을 확인하고 싶어요.'},response:'거래명세서에 기재된 납품 수량을 확인해 드렸어요.'},
    {id:'sample-schedule',state:'OPEN',created_at:'2026-11-16',context:{subject:'정기배송 요일 변경',memo:'다음 주 납품일을 바꾸고 싶어요.'}}
  ];
  async function contactDetail(){
    loading();
    try{
      const data=await adapter.roleRequest('?context=1',null,signal);if(!alive())return;
      const grants=buyerGrants(data);
      if(!grants.length)return failure({status:403});
      const sample=demo&&(selected.example||!selected.id&&!data.cases?.some(r=>r.kind==='consult'&&allowed(r,grants)));
      let current=sample?examples.find(r=>r.id===selected.id)||examples[0]:
        data.cases?.find(r=>r.kind==='consult'&&(!selected.id||r.id===selected.id)&&Object.hasOwn(states,r.state)&&allowed(r,grants));
      let notes=[],events=[];
      if(!sample&&!adapter.fixture&&(current||selected.id)){
        // On the real adapter a listed case has no text. Request its scoped
        // detail only when opened, including cases beyond the first page.
        const id=current?.id||selected.id;
        const info=await adapter.roleRequest('?context=1&id='+encodeURIComponent(id),null,signal);
        if(!alive())return;
        if(info.case?.id!==id||info.case.kind!=='consult'||!allowed(info.case,grants))return failure({status:403});
        current=info.case;notes=info.notes||[];events=info.events||[];
      }
      if(!current)return result('doc','문의 내역을 찾을 수 없어요','문의 목록에서 다시 선택해 주세요.',action('문의 목록','help-center/history','primary'));
      const original=current.context||notes.find(n=>n.revision===1);
      const card=(name,value)=>box('cu-hero cu-muted',heading(name),el('p','sc-note',value));
      root.replaceChildren(title(original?.subject||'문의 내용'),
        box('cu-bar',el('span','cu-count',states[current.state]||'확인 중'),note(sample?'검토용 예시':dateLabel(current.created_at))),
        card('내 문의',original?.memo||'등록된 문의 내용이 없습니다.'));
      for(const note of notes.filter(item=>item.revision>1&&item.memo)){
        const response=events.some(e=>e.revision===note.revision&&e.action==='respond');
        root.append(card(response?'오더 답변':'추가 문의',note.memo));
      }
      if(sample&&current.response)root.append(card('오더 답변',current.response));
      if(current.state==='OPEN')root.append(note('답변이 등록되면 이곳에서 확인할 수 있어요.'));
      const footer=action('문의 목록','help-center/history');footer.dataset.mfState='history';root.append(footer);
    }catch(e){failure(e,contactDetail);}
  }
  function contactForm(issue){
    if(signedOut)return failure({status:401});
    const topics=issue?['파손','수량 누락','품질','기타']:['견적','납품','결제','기타'];
    const form=el('form','cu-stack'),picks=box('cu-picks sc-picks'),orderArea=box('cu-group'),siteArea=box('cu-group');
    form.dataset.mfForm='';form.autocomplete='off';form.noValidate=true;
    picks.setAttribute('aria-label','문의 유형');picks.setAttribute('role','group');
    let topic=topics[0],items=[],siteOptions=[],busy=false;
    const choice=(label)=>{
      const b=btn(label,()=>{
        topic=label;
        for(const item of picks.children)item.setAttribute('aria-pressed',String(item===b));
        sync();
      });
      b.dataset.mfChoice=label;b.setAttribute('aria-pressed',String(label===topic));return b;
    };
    picks.append(...topics.map(choice));
    const input=el('input','cu-field'),body=el('textarea','cu-field');
    input.name='contact-title';input.type='text';input.placeholder='문의 제목';input.required=true;input.maxLength=86;
    body.name='contact-body';body.rows=5;body.required=true;body.placeholder='문의하실 내용을 입력해 주세요.';
    const count=el('small'),message=note(''),submit=btn('문의 접수',()=>{},'primary');
    const label=(text,field,extra)=>{
      const node=el('label','cu-label');node.append(box('sc-label',el('span','',text),extra),field);return node;
    };
    submit.dataset.mfAction='validate';submit.dataset.mfSuccess='help-center/submitted';submit.type='submit';
    message.hidden=true;message.setAttribute('role','alert');
    const order=el('select','cu-field'),site=el('select','cu-field');
    order.setAttribute('aria-label','납품 주문');site.setAttribute('aria-label','문의할 사업장');
    const selectedOrder=()=>items[order.selectedIndex-1];
    const prefix=()=>selectedOrder()?'주문 '+selectedOrder().id+'\n':'';
    const setError=value=>{message.hidden=!value;message.textContent=value;};
    const valid=()=>input.value.trim()&&body.value.trim()&&body.value.length<=body.maxLength&&
      (!issue||!!selectedOrder())&&(!siteOptions.length||site.selectedIndex>0);
    function sync(){
      body.maxLength=Math.max(0,500-prefix().length);
      count.textContent=body.value.length+' / '+body.maxLength;
      submit.disabled=busy||!valid();
      if(!busy)setError(body.value.length>body.maxLength?'문의 내용을 조금 줄여 주세요.':'');
    }
    form.addEventListener('input',sync,{signal});order.onchange=site.onchange=sync;
    async function loadOrders(){
      orderArea.replaceChildren(status('납품 내역을 확인하고 있어요.'));
      try{
        const data=await adapter.request('/purchases',null,signal);
        if(!alive())return;
        items=(data.items||[]).filter(i=>['DISPATCHED','RECEIVED'].includes(i.status));
        if(!items.length){
          orderArea.replaceChildren(note('접수할 수 있는 배송 중이거나 납품 완료된 주문이 없어요.'),action('주문 내역 보기','customer-orders/list'),action('일반 문의하기','help-center/contact'));
          return;
        }
        order.add(new win.Option('주문을 선택해 주세요',''));
        items.forEach((v,i)=>order.add(new win.Option([dateLabel(v.serviceDate||v.date),v.product,v.id].filter(Boolean).join(' · '),String(i))));
        const prior=items.findIndex(i=>i.id===adapter.selectedPurchaseId);
        if(prior!==-1||items.length===1)order.selectedIndex=prior<0?1:prior+1;
        orderArea.replaceChildren(label('납품 주문',order));selectMenu(orderArea,order,'order');sync();
      }catch{
        if(alive())orderArea.replaceChildren(note('주문을 불러오지 못했어요.'),btn('다시 시도',loadOrders));
      }
    }
    async function chooseSite(){
      const data=await adapter.consultation.load({signal});if(!alive())return;
      siteOptions=buyerGrants(data);
      if(!siteOptions.length)return setError('문의 가능한 사업장을 찾을 수 없어요.');
      site.replaceChildren(new win.Option('사업장을 선택해 주세요',''));
      for(const [index,g] of siteOptions.entries()){
        const b=data.businesses?.find(x=>x.org_id===g.org_id&&x.site_id===g.site_id);
        site.add(new win.Option(b?.businessName||'사업장 '+(index+1),String(index)));
      }
      siteArea.hidden=false;siteArea.replaceChildren(label('문의할 사업장',site));
      selectMenu(siteArea,site,'site');setError('문의할 사업장을 선택해 주세요.');
    }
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
    siteArea.hidden=true;
    form.append(picks,siteArea);
    if(issue){form.append(orderArea);void loadOrders();}
    form.append(label('제목',input),label('문의 내용',body,count));
    if(adapter.fixture)form.append(localFile());
    if(adapter.fixture)form.append(note('QA 검토용 문의입니다. 실제 고객센터에는 전송되지 않아요.'));
    form.append(message,submit);root.replaceChildren(title(issue?'어떤 문제가 있었나요?':'문의 내용을 알려주세요'),form);
    form.onsubmit=async event=>{
      event.preventDefault();if(!alive()||busy||!valid())return;
      busy=true;setError('');submit.disabled=true;form.inert=true;submit.textContent='접수 중…';
      const current=selectedOrder(),grant=siteOptions[site.selectedIndex-1];
      const request={subject:'['+topic+'] '+input.value.trim(),memo:prefix()+body.value.trim()};
      const orgId=current?.orgId||current?.org_id||current?.targetId;
      const siteId=current?.siteId||current?.site_id;
      if(grant||orgId)request.orgId=grant?.org_id||orgId;
      if(grant||siteId)request.siteId=grant?.site_id||siteId;
      try{
        const response=await adapter.consultation.request(request,{signal});
        if(!alive())return;
        if(!response?.id||response.status!=='OPEN')throw Error('UNCONFIRMED');
        selected.id=response.id;selected.example=false;
        const changed=await navigate({screen:'help-center',state:'submitted'},{replace:true});
        if(changed===false&&alive())submitted();
      }catch(error){
        if(!alive())return;
        busy=false;form.inert=false;submit.textContent='문의 접수';sync();
        if(error.message==='BUSINESS_SELECTION_REQUIRED'&&!siteOptions.length){
          try{await chooseSite();submit.disabled=!valid();return;}catch{/* Keep the entered text and retry control. */}
        }
        setError([401,403].includes(error.status)?'접수 권한을 확인해 주세요. 입력한 내용은 유지했어요.':'접수 여부를 확인하지 못했어요. 입력 내용을 유지했으니 다시 시도해 주세요.');
      }
    };
    sync();
  }
  function submitted(){
    if(!selected.id&&!demo)return contactHistory();
    const history=action('문의 내역','help-center/history','primary');history.dataset.mfState='history';
    result('check','문의가 접수됐어요',adapter.fixture?'검토용 문의 내역에서 접수 내용을 확인할 수 있어요.':'내 문의에서 접수 내용과 답변을 확인할 수 있어요.',history,action('고객센터','help-center/home'));
  }
  if(screen==='store-home')void store();
  else if(screen==='application-status')void applications();
  else if(state==='contact'||state==='issue')contactForm(state==='issue');
  else if(state==='submitted')submitted();
  else if(state==='history')contactHistory();
  else if(state==='detail')void contactDetail();
  else home();
  return ()=>{life.abort();root.remove();};
}
