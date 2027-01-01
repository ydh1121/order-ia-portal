/** Reusable workspace: mount inside a standalone page or an administrator route. */
export function mountPriceWorkspace(root,model,reader,importWorkbook,mountTree,settings={}) {
  const $=s=>root.querySelector(s),$$=s=>Array.from(root.querySelectorAll(s));
  const transport=settings.transport;
  if(transport!=null&&typeof transport.request!=='function')throw Error('INVALID_WORKSPACE_TRANSPORT');
  const cleanups=[];let destroyed=false;
  const listen=(target,type,handler,settings)=>{target.addEventListener(type,handler,settings);cleanups.push(()=>target.removeEventListener(type,handler,settings));};
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const id=prefix=>prefix+'-'+crypto.randomUUID(),pad=n=>String(n).padStart(2,'0');
  const state={doc:null,revision:0,selectedRevision:0,versions:[],effective:null,section:'costs',shell:'1',grade:'all',classTab:'sizes',packRange:'all',carrier:null,folder:null,expanded:new Set(),selection:new Set(),anchor:null,dirty:false,busy:false,loading:0,pending:null,csrf:'',session:false,serverTime:'',step:100,selectedCarrier:null,productAudience:'store',productShell:'all',productSelection:new Set(),productAnchor:null,undo:[],redo:[]};
  if(['costs','products','classification','carriers'].includes(settings.initialSection))state.section=settings.initialSection;
  if(['store','consumer'].includes(settings.initialAudience))state.productAudience=settings.initialAudience;
  // The responsive layout shares one editable document and one set of fields.
  let toolsOpen=false,bulkOpen=false,savedDocument='';
  const errors={REVISION_CONFLICT:'다른 창에서 새 버전을 저장했습니다. 현재 입력은 유지했습니다. 최신 버전과 비교한 뒤 저장해 주세요.',IDEMPOTENCY_CONFLICT:'같은 요청이 다른 내용으로 처리되었습니다. 입력을 유지했습니다.',WORKSPACE_SCHEDULE_INVALID:'예약 시각을 현재보다 나중으로 선택해 주세요.',WORKSPACE_RANGE_OVERLAP:'주문 판수 구간이 겹칩니다. 최소·최대 값을 확인해 주세요.',WORKSPACE_RANGE_INVALID:'주문 판수 구간을 확인해 주세요.',WORKSPACE_PRICE_INVALID:'금액은 0 이상의 숫자로 입력해 주세요.',WORKSPACE_NEGATIVE_PRICE:'변경 후 금액이 0원보다 작아집니다.',WORKSPACE_LAST_ITEM:'분류 항목을 하나 이상 남겨 주세요.',WORKSPACE_PG_INVALID:'PG 수수료율을 확인해 주세요.',WORKSPACE_PACKAGE_INVALID:'포장 구수와 비용을 확인해 주세요.',WORKSPACE_ITEMS_INVALID:'중복된 분류 또는 항목 이름을 확인해 주세요.',WORKSPACE_PRODUCT_INVALID:'판매 상품의 분류와 가격을 확인해 주세요.',WORKSPACE_MARKUP_INVALID:'인상률 또는 인상 금액을 확인해 주세요.',WORKSPACE_CATALOG_LIMIT:'등록된 판매 상품이 2,000개를 넘습니다. 분류를 확인해 주세요.',WORKSPACE_DELIVERY_INVALID:'배송 규격·수량·단위·배송수단을 확인해 주세요.',WORKSPACE_DELIVERY_OVERLAP:'같은 계란 규격의 배송 수량 구간이 겹칩니다. 묶음과 알 단위를 환산해 구간을 확인해 주세요.',WORKSPACE_DELIVERY_EMPTY_RANGE:'이 구간에 해당하는 완전한 포장이 없습니다. 수량을 확인해 주세요.',WORKSPACE_DELIVERY_WHOLE_PACK:'포장 구수에 맞는 수량을 입력해 주세요.',ACCESS_REQUIRED:'계정 권한을 확인해 주세요.',SERVICE_UNAVAILABLE:'저장소에 연결하지 못했습니다. 입력은 유지했습니다.',REQUEST_TOO_LARGE:'가져온 표가 너무 큽니다. 필요한 행만 남겨 다시 올려 주세요.'};
  function notice(message,error=false){$('#pw-notice').textContent=message;$('#pw-notice').dataset.error=String(error);
    if(error&&window.matchMedia?.('(max-width:860px)').matches)$('#pw-notice').scrollIntoView({block:'nearest'});
  }
  function report(error){if(!destroyed)notice(errors[error.message]||error.message||'처리하지 못했습니다. 입력을 유지했습니다.',true);}
  function safe(fn){return event=>{try{const p=fn(event);if(p?.catch)p.catch(report);}catch(e){report(e);}};}
  function checkpoint(){state.undo.push(model.clone(state.doc));if(state.undo.length>30)state.undo.shift();state.redo=[];}
  function saveStatus(){return state.dirty?'저장하지 않은 변경':state.selectedRevision?'저장됨 · r'+state.selectedRevision:'새 단가표';}
  function dirty(changed=true){state.dirty=changed;state.editSerial=(state.editSerial||0)+1;const out=$('#pw-save-state');if(out)out.textContent=saveStatus();
    const undo=$('[data-action="undo"]'),redo=$('[data-action="redo"]');
    if(undo)undo.disabled=!state.undo.length;
    if(redo)redo.disabled=!state.redo.length;
  }
  function restoreHistory(from,to){
    if(!from.length)return;
    to.push(model.clone(state.doc));
    state.doc=from.pop();
    // A successful save moves the baseline without clearing the history.
    dirty(JSON.stringify(state.doc)!==savedDocument);
    render();
  }
  function change(fn,redraw=true){checkpoint();fn();dirty();if(redraw)render();}
  const rowLabel=r=>r.max==null?r.min+'판 이상':r.min+'~'+r.max+'판';
  const shell=()=>state.doc.shells.find(s=>s.id===state.shell)||state.doc.shells[0];
  const rows=()=>state.doc.costs[shell().id];
  const visibleGrades=()=>state.doc.grades.filter(g=>state.grade==='all'||g.id===state.grade);
  const selected=(v,a)=>String(v)===String(a)?' selected':'';
  const options=(items,value)=>items.map(x=>'<option value="'+esc(x.value??x.id)+'"'+selected(x.value??x.id,value)+'>'+esc(x.label??x.name)+'</option>').join('');
  const formatAmount=value=>typeof value==='number'?value.toLocaleString()+'원':value==null?'미입력':String(value);
  const number=(value,attrs='',step=1)=>{const condition=['협의','미판매'].includes(value);if(condition)attrs=attrs.replace(/\s*placeholder="[^"]*"/g,'');return '<input type="number" inputmode="decimal" step="'+step+'" '+(/\bmin=/.test(attrs)?'':'min="0" ')+'value="'+esc(condition?'':value)+'" '+(condition?'placeholder="'+esc(value)+'" ':'')+attrs+'>';};
  const button=(text,attrs='',primary=false)=>'<button type="button" '+attrs+(primary?' class="pw-primary"':'')+'>'+esc(text)+'</button>';
  async function api(path='',body){
    if(transport)return transport.request('/workspace'+path,body);
    const response=await fetch((window.ORDER_APP_CONTEXT?.endpoints?.price||'/api/ia/r3-price')+'/workspace'+path,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',redirect:'manual',headers:body?{'Content-Type':'application/json','X-IA-CSRF':state.csrf}:{},body:body?JSON.stringify(body):undefined});
    if(response.type==='opaqueredirect'||response.redirected){document.dispatchEvent(new CustomEvent('ia-session-invalid'));throw Error('로그인이 필요합니다. 입력을 유지했습니다.');}
    let data;try{data=await response.json();}catch{throw Error('서버 응답을 확인하지 못했습니다. 입력을 유지했습니다.');}
    if(!response.ok){if([401,403].includes(response.status))document.dispatchEvent(new CustomEvent('ia-session-invalid',{detail:{reason:data.error}}));throw Error(data.error||'SERVICE_UNAVAILABLE');}return data;
  }
  function accept(data){state.canPublishMarket=data.canPublishMarket===true;state.doc=data.document;savedDocument=JSON.stringify(model.order(state.doc));state.revision=data.revision;state.selectedRevision=data.selectedRevision;state.versions=data.versions;state.effective=data.effective;state.serverTime=data.serverTime;state.pending=null;state.shell=state.doc.shells.some(s=>s.id===state.shell)?state.shell:state.doc.shells[0].id;state.grade='all';state.selection.clear();state.anchor=null;state.productSelection.clear();state.productAnchor=null;state.packRange='all';state.dirty=false;state.undo=[];state.redo=[];}
  async function load(revision=null){const generation=++state.loading,serial=state.editSerial||0;state.busy=true;$('#pw-main').inert=true;$('#pw-nav').inert=true;try{const data=await api(revision?'?revision='+encodeURIComponent(revision):'');if(generation!==state.loading)return;if((state.editSerial||0)!==serial){notice('버전을 불러오는 동안 입력한 변경이 있어 현재 편집 내용을 유지했습니다.');return;}accept(data);render();}finally{if(generation===state.loading){state.busy=false;$('#pw-main').inert=false;$('#pw-nav').inert=false;render();}}}
  function publication(){const active=state.effective,scheduled=state.versions.filter(v=>v.action==='schedule'&&v.effectiveAt>state.serverTime).sort((a,b)=>a.effectiveAt.localeCompare(b.effectiveAt));return '<span>내 단가표 · '+(active?'적용 중 '+esc(active.date)+' · r'+active.revision:'적용 전')+'</span>'+button('현재 적용본 열기','data-action="active"'+(!active?' disabled':''))+(scheduled.length?'<span class="pw-scheduled">예약 '+scheduled.map(v=>'r'+v.revision+' · '+new Date(v.effectiveAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})).map(esc).join(' / ')+'</span>':'')+(state.doc?.legacyArchive?'<a href="/ia?view=pricing-r3&amp;mode=contract" target="_blank" rel="noopener">기존 날짜·포장별 자료 열기</a>':'');}
  async function refreshPublication(){if(!state.doc||state.busy||document.visibilityState==='hidden')return;const data=await api('?metadata=1');if(data.serverTime<state.serverTime)return;state.versions=data.versions;state.effective=data.effective;state.serverTime=data.serverTime;const panel=$('#pw-publication');if(panel)panel.innerHTML=publication();}
  let activeModal=null;
  function closeModal(target=activeModal,{immediate=false}={}){
    const dialog=target;if(!dialog)return;if(activeModal===dialog)activeModal=null;
    if(window.OrderModalShell)window.OrderModalShell.close(dialog,{immediate,after:()=>dialog.remove()});
    else{dialog.close?.();dialog.remove();}
  }
  // Let page scrolling pass through untouched fields, including any inputs
  // the pointer crosses during an already running scroll gesture.
  function canStep(input,e){
    if(input.disabled||input.readOnly||state.busy||!e.cancelable||!e.deltaY||
      input.ownerDocument.activeElement!==input)return false;
    const rect=input.getBoundingClientRect();
    if(e.clientX<rect.left||e.clientX>=rect.right||e.clientY<rect.top||e.clientY>=rect.bottom)return false;
    // Suppress the native one-unit number step, including shift and diagonal gestures.
    e.preventDefault();
    return !e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.shiftKey&&Math.abs(e.deltaY)>Math.abs(e.deltaX);
  }
  function modal(title,body,submit,onSubmit){
    closeModal(activeModal,{immediate:true});const dialog=document.createElement('dialog');dialog.id='pw-workspace-dialog';dialog.className='pw-dialog q4-regular-dialog';dialog.setAttribute('aria-labelledby','pw-dialog-title');
    dialog.innerHTML='<form class="q4-regular-panel"><header class="q4-regular-head"><h2 id="pw-dialog-title">'+esc(title)+'</h2>'+button('닫기','data-close aria-label="창 닫기"')+'</header><div class="pw-dialog-body q4-regular-scroll">'+body+'</div><output class="pw-dialog-error" aria-live="polite"></output><footer class="q4-regular-actions ui-transaction-group">'+button('취소','data-close')+(submit?'<button type="submit" class="pw-primary">'+esc(submit)+'</button>':'')+'</footer></form>';
    const returnFocus=document.activeElement,shell=window.OrderModalShell;let submitting=false;activeModal=dialog;
    root.append(dialog);
    const dismiss=()=>{if(submitting)return;closeModal(dialog);};
    dialog.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>shell?shell.requestClose(dialog,'cancel'):dismiss());
    if(shell)shell.bind(dialog,dismiss,{beforeClose:()=>!submitting});else dialog.addEventListener('cancel',event=>{event.preventDefault();dismiss();});
    // A review frame can disable native form submission. The same SPA commit
    // handles button, keyboard and submit events without navigating the form.
    const form=dialog.querySelector('form');
    const commit=async e=>{e.preventDefault();const go=dialog.querySelector('[type=submit]');if(!go||go.disabled||submitting||!form.reportValidity())return;submitting=true;go.disabled=true;dialog.querySelectorAll('[data-close]').forEach(b=>b.disabled=true);try{const done=await onSubmit(new FormData(form),dialog);if(done!==false)closeModal(dialog);}catch(error){if(dialog.isConnected)dialog.querySelector('.pw-dialog-error').textContent=errors[error.message]||error.message;}finally{submitting=false;go.disabled=false;dialog.querySelectorAll('[data-close]').forEach(b=>b.disabled=false);}};
    form.onsubmit=commit;form.querySelector('[type=submit]')?.addEventListener('click',commit);
    form.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!e.target.matches('input')||['button','submit','reset','checkbox','radio','file','range','color'].includes(e.target.type))return;void commit(e);});
    dialog.querySelectorAll('input[type=number]').forEach(input=>input.addEventListener('wheel',e=>{if(!canStep(input,e))return;input.value=String(Math.min(input.max?Number(input.max):Infinity,Math.max(Number(input.min)||0,Math.round(((Number(input.value)||0)+(e.deltaY<0?1:-1)*(Number(input.step)||1))*10000)/10000)));input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));},{passive:false}));
    if(shell)shell.open(dialog,{variant:'compact',role:'editor',history:true,returnFocus,initialFocus:()=>dialog.querySelector('input:not([type=hidden]),select,[data-close]')});
    else if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');return dialog;
  }
  function confirmAction(title,description,fn,label='확인'){modal(title,'<p>'+esc(description)+'</p>',label,fn);}
  function dateFields(date,prefix='date',wheel=false,time=false){
    const parts=date.slice(0,10).split('-').map(Number),year=parts[0],month=parts[1],day=parts[2],nowYear=new Date().getUTCFullYear(),years=Array.from({length:Math.max(nowYear+5,year+1)-Math.min(nowYear-15,year)+1},(_,i)=>Math.min(nowYear-15,year)+i),days=new Date(Date.UTC(year,month,0)).getUTCDate();
    const select=(key,name,items,value)=>'<label>'+name+'<select name="'+prefix+'-'+key+'" data-date-group="'+prefix+'" data-date-part="'+key+'"'+(wheel?' size="5" class="pw-wheel"':'')+'>'+options(items.map(n=>({value:n,label:pad(n)+(key==='year'?'년':key==='month'?'월':key==='day'?'일':key==='hour'?'시':'분')})),value)+'</select></label>';
    return '<div class="pw-date-fields'+(wheel?' pw-wheels':'')+'">'+select('year','년',years,year)+select('month','월',Array.from({length:12},(_,i)=>i+1),month)+select('day','일',Array.from({length:days},(_,i)=>i+1),day)+(time?select('hour','시',Array.from({length:24},(_,i)=>i),Number(date.slice(11,13))||0)+select('minute','분',Array.from({length:60},(_,i)=>i),Number(date.slice(14,16))||0):'')+'</div>';
  }
  function readDate(form,prefix){return form.get(prefix+'-year')+'-'+pad(form.get(prefix+'-month'))+'-'+pad(form.get(prefix+'-day'));}
  function bindDate(container,callback){
    container.querySelectorAll('[data-date-group]').forEach(select=>{
      select.addEventListener('change',()=>{const group=select.dataset.dateGroup,year=container.querySelector('[name="'+group+'-year"]'),month=container.querySelector('[name="'+group+'-month"]'),day=container.querySelector('[name="'+group+'-day"]'),max=new Date(Date.UTC(Number(year.value),Number(month.value),0)).getUTCDate(),value=Math.min(Number(day.value),max);day.innerHTML=options(Array.from({length:max},(_,i)=>({value:i+1,label:pad(i+1)+'일'})),value);callback?.();});
      select.addEventListener('wheel',e=>{if(!canStep(select,e))return;select.selectedIndex=Math.max(0,Math.min(select.options.length-1,select.selectedIndex+(e.deltaY>0?1:-1)));select.dispatchEvent(new Event('change',{bubbles:true}));},{passive:false});
    });
  }
  function toolbar(){
    const status=saveStatus();
    return '<div class="pw-toolbar" data-open="'+toolsOpen+'">'+
      '<div id="pw-tools" class="pw-toolbar-date">'+dateFields(state.doc.date)+'</div>'+
      '<div id="pw-files" class="pw-files">'+button('엑셀 업로드','data-action="upload"')+
      '<a class="pw-button" href="/price-template.xlsx" download>입력 양식 다운로드</a>'+button('이전 버전','data-action="versions"')+'</div>'+
      '<div class="pw-toolbar-actions">'+
      '<button type="button" data-action="tools" class="pw-mobile pw-toggle" aria-expanded="'+toolsOpen+'" aria-controls="pw-tools pw-files pw-publication"><span><span id="pw-date-display">'+esc(state.doc.date)+'</span><small>날짜 · 파일 · 버전</small></span></button>'+
      '<span id="pw-save-state" role="status">'+status+'</span>'+
      button('임시저장','data-action="draft"'+(state.busy?' disabled':''))+
      button('저장','data-action="save"'+(state.busy?' disabled':''),true)+'</div></div>';
  }
  function latestDates(){const map=new Map();for(const v of state.versions)if(!map.has(v.date))map.set(v.date,v);return [...map.values()].sort((a,b)=>b.date.localeCompare(a.date));}
  function nav(){
    const dates=latestDates(),years=[...new Set(dates.map(v=>v.date.slice(0,4)))];let tree='';
    for(const year of years){const open=state.expanded.has(year);tree+='<li>'+button((open?'▾ ':'▸ ')+year+'년','data-folder="'+year+'" aria-expanded="'+open+'"')+(open?'<ul>':'');
      if(open){for(const month of [...new Set(dates.filter(v=>v.date.startsWith(year)).map(v=>v.date.slice(0,7)))]){const expanded=state.expanded.has(month);tree+='<li>'+button((expanded?'▾ ':'▸ ')+Number(month.slice(5))+'월','data-folder="'+month+'" aria-expanded="'+expanded+'"')+(expanded?'<ul>'+dates.filter(v=>v.date.startsWith(month)).map(v=>'<li>'+button(Number(v.date.slice(8))+'일','data-version="'+v.revision+'" title="'+esc(v.date)+'"')+'</li>').join('')+'</ul>':'')+'</li>';}
        tree+='</ul>';}tree+='</li>';}
    $('#pw-nav').innerHTML='<h2>가격 관리</h2><nav aria-label="가격 관리 메뉴"><ul class="pw-main-menu"><li>'+button('단가표','data-section="costs" aria-current="'+(state.section==='costs'?'page':'false')+'"')+'<ul><li>'+button('개별 비용','data-section="costs" data-costs')+'</li><li>'+button('계란 단가표','data-folder="all" aria-expanded="'+(state.folder!==null)+'"')+'<ul>'+tree+'</ul></li></ul></li><li>'+button('판매 상품','data-section="products" aria-current="'+(state.section==='products'?'page':'false')+'"')+'</li><li>'+button('상품 분류','data-section="classification" aria-current="'+(state.section==='classification'?'page':'false')+'"')+'</li><li>'+button('배송수단 및 운임','data-section="carriers" aria-current="'+(state.section==='carriers'?'page':'false')+'"')+'</li></ul></nav>';
  }
  function tabs(){return '<div class="pw-tabs" role="group" aria-label="난각번호"><span>난각번호</span>'+state.doc.shells.map(s=>button(s.name,'data-shell="'+esc(s.id)+'" aria-pressed="'+(shell().id===s.id)+'" title="더블클릭하여 이름 수정"')).join('')+button('+ 추가','data-action="add-shell"')+button('삭제','data-action="delete-shell" class="pw-quiet"')+'</div>';}
  function costCells(r,g){
    const p=r.prices[g.id],c=model.calculated(state.doc,shell().id,r.id,g.id);
    const field=(kind,label,total)=>{
      const attrs='data-cost="'+kind+'" data-row-id="'+esc(r.id)+'" data-grade-id="'+esc(g.id)+'" aria-label="'+esc(rowLabel(r)+' '+g.name+' '+label)+'"';
      const title=(kind==='raw'?'<strong>'+esc(g.name)+'</strong> ':'')+label;
      return '<td class="pw-cost-cell pw-'+kind+'"><span class="pw-mobile pw-cell-label" aria-hidden="true">'+title+'</span>'+
        number(p[kind],attrs)+'<output data-total="'+esc(r.id+'/'+g.id+'/'+total)+'">'+formatAmount(c[total])+'</output></td>';
    };
    return field('raw','원란','raw')+field('packing','포장비','packed');
  }
  function costRow(r,index,grades){
    const label=esc(rowLabel(r));
    return '<tr data-row="'+esc(r.id)+'"><th scope="row">'+
      '<span class="pw-mobile pw-cell-label" aria-hidden="true">주문 판수</span><div class="pw-range">'+
      number(r.min,'data-bound="min" data-index="'+index+'" aria-label="'+label+' 최소판수" min="1"')+'<span>~</span>'+
      number(r.max??'','data-bound="max" data-index="'+index+'" aria-label="'+label+' 최대판수" placeholder="이상" min="1"')+'<span>판</span></div></th>'+
      '<td class="pw-discount"><span class="pw-mobile pw-cell-label" aria-hidden="true">할인 (%)</span>'+
      number(r.discount,'data-discount="'+esc(r.id)+'" aria-label="'+label+' 할인율" max="100"',0.1)+'</td>'+
      grades.map(g=>costCells(r,g)).join('')+'<td>'+
      button('삭제','data-delete-range="'+esc(r.id)+'" aria-label="'+label+' 구간 삭제"'+(rows().length===1?' disabled':''))+'</td></tr>';
  }
  function costMarkup(){
    const grades=visibleGrades();
    const chips=[{id:'all',name:'전체'},...state.doc.grades].map(g=>button(g.name,'data-grade="'+esc(g.id)+'" aria-pressed="'+(state.grade===g.id)+'"')).join('');
    const bulk='<div id="pw-bulk" class="pw-bulk"><label>구간별 원란 금액 일괄 변경'+number(0,'id="pw-bulk-raw" aria-label="원란 일괄 변경 금액"')+'</label><div>'+button('−','data-bulk="raw" data-sign="-1" aria-label="원란 금액 빼기"')+button('+','data-bulk="raw" data-sign="1" aria-label="원란 금액 더하기"')+'</div><label>포장비 일괄 변경'+number(0,'id="pw-bulk-packing" aria-label="포장비 일괄 변경 금액"')+'</label><div>'+button('−','data-bulk="packing" data-sign="-1" aria-label="포장비 빼기"')+button('+','data-bulk="packing" data-sign="1" aria-label="포장비 더하기"')+'</div><label>증감 단위<select id="pw-step">'+options([1,10,100,1000].map(n=>({value:n,label:n.toLocaleString()+'원'})),state.step)+'</select></label><label>PG 카드 수수료율 (%)'+number(state.doc.pg.rate,'id="pw-pg-rate" max="100"'+(state.doc.pg.applied?' disabled':''),0.01)+'</label>'+button(state.doc.pg.applied?'수수료율 일괄 해제':'수수료율 일괄 반영','data-action="pg" aria-pressed="'+state.doc.pg.applied+'"')+'</div>';
    const jump='<select class="pw-mobile" id="pw-jump" aria-label="주문 판수 구간으로 이동"><option value="">구간 이동</option>'+
      options(rows().map((r,i)=>({value:i,label:rowLabel(r)})),'')+'</select>';
    return '<div class="pw-title pw-cost-title"><div><h2>개별 비용</h2><p>원란·포장비와 구간 할인을 입력해 판매 상품에 반영하세요.</p></div><div>'+
      button('되돌리기','data-action="undo"'+(!state.undo.length?' disabled':''))+button('다시 실행','data-action="redo"'+(!state.redo.length?' disabled':''))+'</div></div>'+
      tabs()+'<div class="pw-chips" role="group" aria-label="계란규격"><span>계란규격</span>'+chips+'</div>'+
      button('일괄 변경 · 수수료','class="pw-mobile pw-toggle" data-action="bulk-tools" aria-controls="pw-bulk" aria-expanded="'+bulkOpen+'"')+
      '<div class="pw-bulk-area"><p class="pw-mobile">'+esc(shell().name)+'의 모든 규격과 구간을 변경합니다. 수수료는 모든 난각번호에 적용됩니다.</p>'+bulk+'</div>'+
      '<div class="pw-table-heading pw-cost-heading"><span class="pw-wide-label">원 / '+state.doc.basePackSize+'구 · 포장은 추가 비용, 하단은 합계</span>'+
      '<button type="button" class="pw-mobile pw-scope" data-action="scope" aria-label="난각번호와 규격 선택으로 이동"><span>'+esc(shell().name)+' · '+(state.grade==='all'?'전체':esc(grades[0]?.name))+' ↑</span><small>'+state.doc.basePackSize+'구 기준 (원)</small></button>'+jump+button('판수 구간 추가','data-action="add-range"')+'</div>'+
      '<div class="pw-table-scroll pw-cost-scroll" role="region" aria-label="개별 비용 편집표" tabindex="0"><table class="pw-cost-table">'+
      '<thead><tr><th rowspan="2" class="pw-range-col">주문 판수</th><th rowspan="2">구간 할인율<br>(%)</th>'+
      grades.map(g=>'<th colspan="2">'+esc(g.name)+'</th>').join('')+'<th rowspan="2" class="pw-action-col">관리</th></tr><tr>'+
      grades.map(()=>'<th>원란</th><th>포장</th>').join('')+'</tr></thead><tbody>'+rows().map((r,i)=>costRow(r,i,grades)).join('')+
      '</tbody></table></div><p class="pw-hint"><span class="pw-wide-label">수량이나 금액을 선택한 뒤 그 칸 위에서 휠을 위아래로 움직이면 값이 바뀌어요. </span>최대 판수를 비우면 그 이상 주문에 적용됩니다.</p>';
  }
  function packRule(grade,pack){const key=[shell().id,grade,pack].join('/');return state.doc.packaging[key]??={fee:'',fees:{},carriers:[]};}
  function classificationMarkup(){
    const selectedCount=state.selection.size;
    if(state.classTab==='tree')return '<div class="pw-title"><div><h2>상품 분류 · 계란</h2><p>날짜·난각번호·규격별 포장 연결을 편집하세요.</p></div>'+button('계란규격 추가','data-action="add-grade"')+'</div>'+tabs()+'<div class="pw-tabs">'+[['sizes','포장규격'],['fees','포장비용'],['delivery','배송수단'],['tree','분류 트리']].map(([key,name])=>button(name,'data-class-tab="'+key+'" aria-pressed="'+(state.classTab===key)+'"')).join('')+'</div><div id="pw-taxonomy-editor"></div>';
    return '<div class="pw-title"><div><h2>상품 분류 · 계란</h2><p>포장규격과 비용을 편집하고 배송수단을 연결하세요.</p></div>'+button('계란규격 추가','data-action="add-grade"')+'</div>'+tabs()+'<div class="pw-tabs" role="group" aria-label="상품 분류 편집">'+[['sizes','포장규격'],['fees','포장비용'],['delivery','배송수단'],['tree','분류 트리']].map(([key,name])=>button(name,'data-class-tab="'+key+'" aria-pressed="'+(state.classTab===key)+'"')).join('')+'</div>'+(state.classTab==='fees'?'<div class="pw-inline"><label>포장비 적용 구간<select id="pw-pack-range"><option value="all">기본 포장비 · 모든 구간</option>'+options(rows().map(r=>({value:r.id,label:rowLabel(r)})),state.packRange)+'</select></label><span>구간별 비용을 비우면 기본 포장비를 사용합니다.</span></div>':'')+(state.classTab==='delivery'?'<div class="pw-delivery-tools"><div class="pw-carrier-buttons">'+(state.doc.carriers.length?state.doc.carriers.map(c=>button(c.name,'data-assign-carrier="'+esc(c.id)+'"'+(!selectedCount?' disabled':''))).join(''):'<span>배송수단 및 운임에서 배송수단을 먼저 등록하세요.</span>')+'</div><span id="pw-selected-count">'+selectedCount+'개 선택</span>'+button('선택 해제','data-action="clear-selection"')+button('배송 연결 해제','data-action="clear-carriers"'+(!selectedCount?' disabled':''))+'</div>':'')+'<div class="pw-table-scroll" role="region" aria-label="계란 분류 편집표" tabindex="0"><table class="pw-class-table'+(state.classTab==='delivery'?' pw-selectable':'')+'"><thead><tr><th class="pw-grade-col">계란규격</th>'+state.doc.packages.map(p=>'<th draggable="true" data-drag-pack="'+esc(p.id)+'" data-package-head="'+esc(p.id)+'">'+button(p.name,'data-pack-edit="'+esc(p.id)+'" title="더블클릭하여 수정 · 끌어서 순서 이동"')+'</th>').join('')+'<th>'+button('+','data-action="add-pack" aria-label="포장규격 추가"')+'</th></tr></thead><tbody>'+state.doc.grades.map(g=>'<tr><th scope="row"><div class="pw-grade-name">'+button(g.name,'data-grade-edit="'+esc(g.id)+'" title="더블클릭하여 수정"')+button('×','data-delete-grade="'+esc(g.id)+'" class="pw-icon" aria-label="'+esc(g.name)+' 삭제"')+'</div></th>'+state.doc.packages.map(p=>{const rule=state.doc.packaging[[shell().id,g.id,p.id].join('/')],key=g.id+'/'+p.id,isSelected=state.selection.has(key);return '<td data-class-cell="'+esc(key)+'" data-grade-id="'+esc(g.id)+'" data-pack-id="'+esc(p.id)+'"'+(state.classTab==='delivery'?' tabindex="0" role="button" aria-pressed="'+isSelected+'" aria-label="'+esc(g.name+' '+p.name)+'"':'')+' class="'+(isSelected?'pw-selected':'')+(rule?.enabled===false?' pw-inactive':'')+'">'+(state.classTab==='fees'?number(state.packRange==='all'?rule?.fee??'':rule?.fees?.[state.packRange]??'','data-pack-fee="'+esc(key)+'" aria-label="'+esc(g.name+' '+p.name+' 포장비')+'" placeholder="기본값"'):state.classTab==='delivery'?'<strong>'+esc(p.name)+'</strong><div class="pw-cell-carriers">'+(rule?.carriers?.map(c=>'<span>'+esc(state.doc.carriers.find(x=>x.id===c)?.name)+'</span>').join('')||'<small>미지정</small>')+'</div>':'<button type="button" class="pw-pack-cell" data-pack-edit="'+esc(p.id)+'">'+esc(p.name)+'</button>')+'</td>';}).join('')+'<td></td></tr>').join('')+'</tbody></table></div><p class="pw-hint">'+(state.classTab==='delivery'?'클릭·터치로 누적 선택하고 다시 누르면 해제됩니다. PC에서는 Shift + 클릭 또는 드래그로 사각 영역을, 모바일에서는 길게 누른 뒤 끌어 여러 셀을 선택하세요.':'규격명은 더블클릭으로 수정할 수 있어요. 포장 셀을 우클릭하거나 길게 누르면 왼쪽·오른쪽에 포장을 추가할 수 있습니다.')+'</p>';
  }
  const productList=()=>state.doc.products.filter(p=>p.audience===state.productAudience&&(state.productShell==='all'||p.shell===state.productShell));
  function productMode(p){return p.markup?'사업장가 + '+p.markup.value+(p.markup.kind==='percent'?'%':'원'):p.auto?'비용 자동반영':'직접 입력';}
  function productsMarkup(){
    const d=state.doc,consumer=state.productAudience==='consumer',list=productList(),gradeName=p=>d.grades.find(g=>g.id===p.grade)?.name||'',shellName=p=>d.shells.find(s=>s.id===p.shell)?.name||'',packName=p=>d.packages.find(x=>x.id===p.package)?.name||'';
    return '<div class="pw-title"><div><h2>판매 상품</h2><p>등록된 계란 규격별 사업장 판매가와 소비자 판매가를 관리하세요.</p></div>'+button('판매 상품 추가','data-action="add-product"',true)+'</div><div class="pw-tabs" role="group" aria-label="판매 대상">'+[['store','사업장 판매가'],['consumer','소비자 판매가']].map(([key,name])=>button(name,'data-product-audience="'+key+'" aria-pressed="'+(state.productAudience===key)+'"')).join('')+'</div><div class="pw-inline"><label>난각번호<select id="pw-product-shell"><option value="all">전체 난각번호</option>'+options(d.shells,state.productShell)+'</select></label><span>'+list.length+'개 상품 · 첫 수량 구간 기준 · 카드·현금 동일 가격</span></div>'+(consumer?'<div class="pw-bulk pw-consumer-tools"><span id="pw-consumer-count" role="status">'+state.productSelection.size+'개 선택</span><label>사업장 판매가에서<select id="pw-markup-kind"><option value="percent">비율 (%) 올리기</option><option value="amount">금액 (원) 올리기</option></select></label><label>인상 값'+number('0','id="pw-markup-value" aria-label="소비자가 인상 값"',0.01)+'</label>'+button('선택 가격 미리보기','data-action="consumer-markup"'+(!state.productSelection.size?' disabled':''),true)+button('선택 해제','data-action="clear-consumer-selection"')+'</div><p class="pw-hint">소비자가 셀이나 체크박스를 눌러 여러 상품을 선택하세요. Shift + 클릭으로 범위를 선택할 수 있습니다. 직접 입력하면 해당 셀의 인상 규칙이 해제됩니다.</p>':'')+'<p class="pw-mobile pw-price-hint">표를 옆으로 밀면 분류와 판매 설정을 볼 수 있어요.</p><div class="pw-table-scroll pw-product-scroll"><table class="pw-product-table'+(consumer?' pw-consumer-table':'')+'"><thead><tr><th>상품명</th><th>분류</th>'+(consumer?'<th>사업장 판매가</th>':'')+'<th>'+(consumer?'<label><input type="checkbox" id="pw-consumer-all" aria-label="표시된 소비자가 전체 선택">소비자 판매가 (원)</label>':'사업장 판매가 (원)')+'</th><th>가격 계산</th><th>판매</th><th>관리</th></tr></thead><tbody>'+list.map(p=>{
      const amount=model.productPrice(d,p),base=consumer?model.storeProduct(d,p):null,choices=consumer?d.products.filter(x=>x.audience==='store'&&x.shell===p.shell&&x.grade===p.grade&&x.package===p.package):[],chosen=state.productSelection.has(p.id);
      return '<tr data-sales-product="'+esc(p.id)+'"><th>'+esc(p.name)+'</th><td>'+esc(shellName(p)+' · '+gradeName(p)+' · '+packName(p))+'</td>'+(consumer?'<td><output data-store-amount="'+esc(p.id)+'">'+formatAmount(base?model.productPrice(d,base):null)+'</output>'+(choices.length>1?'<select data-product-store="'+esc(p.id)+'" aria-label="'+esc(p.name)+' 기준 사업장 상품"><option value="">사업장 상품 선택</option>'+options(choices,base?.id||'')+'</select>':'')+'</td>':'')+'<td'+(consumer?' data-consumer-cell="'+esc(p.id)+'" tabindex="0" class="pw-consumer-cell'+(chosen?' pw-selected':'')+'"':'')+'>'+(consumer?'<input type="checkbox" data-consumer-select="'+esc(p.id)+'" aria-label="'+esc(p.name)+' 소비자가 선택"'+(chosen?' checked':'')+'>':'')+number(p.auto||p.markup?amount??'':p.price,'data-product-price="'+esc(p.id)+'" aria-label="'+esc(p.name)+' '+(consumer?'소비자':'사업장')+' 판매가격" placeholder="미입력"')+'</td><td>'+(consumer?'<small data-product-mode="'+esc(p.id)+'">'+esc(productMode(p))+'</small>':'<label><input type="checkbox" data-product-auto="'+esc(p.id)+'"'+(p.auto?' checked':'')+'> 비용 자동반영</label>')+button('구간별 가격','data-product-ranges="'+esc(p.id)+'"')+'</td><td><input type="checkbox" data-product-enabled="'+esc(p.id)+'" aria-label="'+esc(p.name)+' 판매"'+(p.enabled?' checked':'')+'></td><td>'+button('편집','data-product-edit="'+esc(p.id)+'"')+button('삭제','data-delete-product="'+esc(p.id)+'"')+'</td></tr>';
    }).join('')+'</tbody></table></div><p class="pw-hint">사업장 자동반영: 할인된 원란 × 포장 구수 ÷ 기준 구수 + 포장비. 포장비가 없는 규격은 미입력으로 남깁니다. 소비자 인상 규칙은 각 수량 구간의 사업장가를 기준으로 계산하며 원 단위로 반올림합니다.</p><a class="pw-text-link" href="/ia?view=pricing-r3&amp;mode=contract">납품 계약 가격 검토·승인</a>';
  }
  function consumerMarkup(){
    const ids=[...state.productSelection],kind=$('#pw-markup-kind').value,value=$('#pw-markup-value').value,preview=model.previewConsumerMarkup(state.doc,ids,kind,value);
    if(!ids.length)return;
    const labels=['사업장가','현재 소비자가','변경 소비자가'];
    modal('소비자 판매가 일괄 변경','<p>사업장 판매가에 '+esc(value)+(kind==='percent'?'%':'원')+'를 더합니다. 첫 수량 구간의 변경 결과입니다.</p><p>'+preview.changes.length+'개 적용 · '+preview.skipped.length+'개 제외</p>'+(preview.changes.length?'<div class="pw-table-scroll pw-markup-preview"><table><thead><tr><th>상품</th>'+labels.map(label=>'<th scope="col">'+label+'</th>').join('')+'</tr></thead><tbody>'+preview.changes.map(c=>'<tr><th scope="row">'+esc(c.name)+'</th>'+[c.base,c.before,c.after].map((amount,i)=>'<td data-label="'+labels[i]+'">'+formatAmount(amount)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'')+(preview.skipped.length?'<div class="pw-markup-skipped"><h3>변경하지 않는 상품</h3><ul>'+preview.skipped.map(c=>'<li>'+esc(c.name)+' · '+esc(c.reason)+'</li>').join('')+'</ul></div>':'')+'<p>사업장가가 바뀌면 같은 인상 규칙으로 다시 계산됩니다. 판매 여부는 유지합니다.</p>',preview.changes.length?'가격에 적용':null,()=>{let result;change(()=>result=model.applyConsumerMarkup(state.doc,ids,kind,value));notice('소비자가 '+result.changes.length+'개를 변경했습니다.'+(result.skipped.length?' 사업장가가 없거나 미판매인 '+result.skipped.length+'개는 유지했습니다.':''));});
  }
  function refreshProductSelection(){
    $$('[data-consumer-cell]').forEach(cell=>{const on=state.productSelection.has(cell.dataset.consumerCell);cell.classList.toggle('pw-selected',on);cell.querySelector('[data-consumer-select]').checked=on;});
    const count=$('#pw-consumer-count');if(count)count.textContent=state.productSelection.size+'개 선택';const apply=$('[data-action="consumer-markup"]');if(apply)apply.disabled=!state.productSelection.size;
    const all=$('#pw-consumer-all'),visible=productList();if(all){const n=visible.filter(p=>state.productSelection.has(p.id)).length;all.checked=n>0&&n===visible.length;all.indeterminate=n>0&&n<visible.length;}
  }
  function bindProductSelection(){
    const table=$('.pw-consumer-table');if(!table)return;
    function choose(cell,event){
      const pid=cell.dataset.consumerCell,visible=productList().map(p=>p.id);
      if(event.shiftKey&&state.productAnchor&&visible.includes(state.productAnchor)){const a=visible.indexOf(state.productAnchor),b=visible.indexOf(pid);for(const id of visible.slice(Math.min(a,b),Math.max(a,b)+1))state.productSelection.add(id);}
      else if(state.productSelection.has(pid))state.productSelection.delete(pid);else state.productSelection.add(pid);
      state.productAnchor=pid;refreshProductSelection();
    }
    table.addEventListener('click',event=>{const cell=event.target.closest('[data-consumer-cell]');if(!cell)return;if(event.target.matches('input[type=number]')&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey)return;choose(cell,event);});
    table.addEventListener('keydown',event=>{if(![' ','Enter'].includes(event.key)||event.target.matches('input'))return;const cell=event.target.closest('[data-consumer-cell]');if(cell){event.preventDefault();choose(cell,event);}});
    $('#pw-consumer-all')?.addEventListener('change',event=>{for(const p of productList())if(event.target.checked)state.productSelection.add(p.id);else state.productSelection.delete(p.id);refreshProductSelection();});
    refreshProductSelection();
  }
  function deliveryRangeLabel(rule){
    const b=model.deliveryBounds(state.doc,rule),range=(min,max)=>max===null?min+' 이상':min+'~'+max;
    return rule.unit==='pack'?range(rule.min,rule.max)+'묶음 · '+range(b.min*b.eggs,b.max===null?null:b.max*b.eggs)+'알':range(rule.min,rule.max)+'알 · '+range(b.min,b.max)+'묶음';
  }
  function deliveryRulesMarkup(){
    const d=state.doc,name=(items,id,fallback)=>id===null?fallback:items.find(x=>x.id===id)?.name||'',rules=d.deliveryRules||[];
    return '<section class="pw-delivery-rules"><div class="pw-table-heading"><div><h3>수량별 배송 규칙</h3><span>포장규격과 주문 수량에 맞춰 배송수단을 정하세요.</span></div>'+button('배송 규칙 추가','data-action="add-delivery-rule"'+(!d.carriers.length?' disabled':''),true)+'</div>'+(rules.length?'<div class="pw-table-scroll"><table class="pw-delivery-table"><thead><tr><th>계란 규격</th><th>주문 수량</th><th>배송수단</th><th>운임</th><th>관리</th></tr></thead><tbody>'+rules.map(r=>{const carrier=d.carriers.find(c=>c.id===r.carrier);return '<tr data-delivery-rule="'+esc(r.id)+'"><th>'+esc(name(d.packages,r.package,'')+' · '+name(d.shells,r.shell,'전체 난각')+' · '+name(d.grades,r.grade,'전체 크기'))+'</th><td>'+esc(deliveryRangeLabel(r))+'</td><td>'+esc(carrier?.name||'')+'</td><td>'+formatAmount(r.fee!==''?Number(r.fee):carrier?.base!==''&&carrier?.base!=null?Number(carrier.base):null)+(r.fee===''?'<small>배송수단 기본 운임</small>':'')+'</td><td>'+button('수정','data-edit-delivery-rule="'+esc(r.id)+'"')+button('삭제','data-delete-delivery-rule="'+esc(r.id)+'"')+'</td></tr>';}).join('')+'</tbody></table></div>':'<p class="pw-empty small">배송수단을 등록한 뒤 포장규격별 수량 구간을 추가하세요.</p>')+'<p class="pw-hint">묶음은 선택한 포장 1개, 알은 계란 낱개 수입니다. 30구 10묶음은 300알입니다. 비워 둔 수량 구간은 배송 미설정으로 유지합니다.</p></section>';
  }
  function editDeliveryRule(ruleId=null){
    const d=state.doc,r=d.deliveryRules?.find(r=>r.id===ruleId);if(!d.carriers.length)return;
    const dialog=modal(r?'배송 규칙 수정':'배송 규칙 추가','<div class="pw-form-grid"><label>포장규격<select name="package">'+options(d.packages,r?.package||d.packages.find(p=>p.eggs===30)?.id||d.packages[0].id)+'</select></label><label>배송수단<select name="carrier">'+options(d.carriers,r?.carrier||state.carrier||d.carriers[0].id)+'</select></label><label>최소 수량'+number(r?.min??1,'name="min" min="1" required')+'</label><label>최대 수량'+number(r?.max??'','name="max" min="1" placeholder="비우면 이상"')+'</label><label>수량 단위<select name="unit"><option value="pack"'+selected('pack',r?.unit||'pack')+'>포장 묶음 수</option><option value="egg"'+selected('egg',r?.unit)+'>계란 알 수</option></select></label><label>이 구간의 운임 (원)'+number(r?.fee??'','name="fee" placeholder="배송수단 기본 운임"')+'</label></div><output class="pw-delivery-conversion" aria-live="polite"></output><details class="pw-delivery-scope"><summary>특정 난각번호·크기에만 적용</summary><div class="pw-form-grid"><label>난각번호<select name="shell"><option value="">전체 난각번호</option>'+options(d.shells,r?.shell||'')+'</select></label><label>계란 크기<select name="grade"><option value="">전체 크기</option>'+options(d.grades,r?.grade||'')+'</select></label></div></details>','저장',form=>{const rule={id:r?.id||id('delivery'),package:String(form.get('package')),carrier:String(form.get('carrier')),min:Number(form.get('min')),max:form.get('max')===''?null:Number(form.get('max')),unit:String(form.get('unit')),fee:String(form.get('fee')),shell:form.get('shell')||null,grade:form.get('grade')||null};const next=model.clone(d);next.deliveryRules??=[];if(r)next.deliveryRules=next.deliveryRules.map(x=>x.id===r.id?rule:x);else next.deliveryRules.push(rule);model.normalize(next);change(()=>state.doc=next);});
    const update=()=>{const get=n=>dialog.querySelector('[name="'+n+'"]').value,rule={package:get('package'),unit:get('unit'),min:Number(get('min')),max:get('max')===''?null:Number(get('max'))};const out=dialog.querySelector('.pw-delivery-conversion');try{const bounds=model.deliveryBounds(d,rule);out.textContent=rule.min<1||rule.max!==null&&rule.max<rule.min?'수량 구간을 입력해 주세요.':bounds.max!==null&&bounds.max<bounds.min?'이 구간에 해당하는 완전한 포장이 없습니다.':deliveryRangeLabel(rule);}catch{out.textContent='수량과 포장을 확인해 주세요.';}};
    dialog.querySelectorAll('input,select').forEach(input=>input.addEventListener('input',update));update();
  }
  function carriersMarkup(){
    const d=state.doc,c=d.carriers.find(x=>x.id===state.carrier)||d.carriers[0];if(c)state.carrier=c.id;
    return '<div class="pw-title"><div><h2>배송수단 및 운임</h2><p>배송수단별 비용과 배송가능 지역을 관리하세요.</p></div>'+button('배송수단 추가','data-action="add-carrier"',true)+'</div>'+deliveryRulesMarkup()+'<div class="pw-tabs" role="group" aria-label="배송수단">'+d.carriers.map(x=>button(x.name,'data-carrier="'+esc(x.id)+'" aria-pressed="'+(c?.id===x.id)+'" title="더블클릭하여 이름 수정"')).join('')+'</div>'+(!c?'<div class="pw-empty"><h3>등록된 배송수단이 없습니다</h3><p>농장 직배송·택배·화물·퀵을 추가하고 운임을 입력하세요.</p>'+button('배송수단 등록','data-action="add-carrier"')+'</div>':'<div class="pw-carrier-form"><label>배송수단명<input data-carrier-field="name" value="'+esc(c.name)+'" maxlength="100"></label><label>종류<select data-carrier-field="type">'+options([{value:'farm',label:'농장 직배송'},{value:'parcel',label:'택배'},{value:'freight',label:'화물 용달'},{value:'quick',label:'퀵'}],c.type)+'</select></label><label>기본 비용 (원)'+number(c.base,'data-carrier-field="base" placeholder="미입력"')+'</label>'+(c.type==='parcel'?'<label>도서산간 비용 (원)'+number(c.remote,'data-carrier-field="remote" placeholder="미입력"')+'</label>':'')+'<label class="pw-wide">배송가능 지역<input data-carrier-field="regions" maxlength="500" value="'+esc(c.regions)+'" placeholder="배송할 수 있는 지역 입력"></label></div><div class="pw-table-heading"><h3>공식 운임표</h3><div>'+button('운임표 엑셀 업로드','data-action="upload-official"')+(c.official?button('운임표 삭제','data-action="delete-official"'):'')+button('배송수단 삭제','data-action="delete-carrier"')+'</div></div>'+(c.official?'<p>'+esc(c.official.name)+'</p>'+c.official.sheets.map(s=>'<details class="pw-official" open><summary>'+esc(s.name)+'</summary><div class="pw-table-scroll"><table><tbody>'+s.rows.map((r,i)=>'<tr>'+r.map(v=>'<'+(i===0?'th':'td')+'>'+esc(v)+'</'+(i===0?'th':'td')+'>').join('')+'</tr>').join('')+'</tbody></table></div></details>').join(''):'<div class="pw-empty small">업로드한 엑셀 운임표가 여기에 표시됩니다.</div>'));
  }
  function folderMarkup(){
    const folder=state.folder,dates=latestDates(),title=folder==='all'?'계란 단가표':folder.length===4?folder+'년':folder.slice(0,4)+'년 '+Number(folder.slice(5))+'월';
    const list=folder==='all'?[...new Set(dates.map(v=>v.date.slice(0,4)))]:folder.length===4?[...new Set(dates.filter(v=>v.date.startsWith(folder)).map(v=>v.date.slice(0,7)))]:dates.filter(v=>v.date.startsWith(folder));
    return '<div class="pw-title"><div><h2>'+esc(title)+'</h2><p>날짜별 버전을 최신 순으로 볼 수 있습니다.</p></div>'+button('개별 비용 편집','data-section="costs"')+'</div><div class="pw-folders">'+(list.length?list.map(v=>typeof v==='string'?'<button type="button" data-folder="'+v+'"><span aria-hidden="true">▱</span><strong>'+esc(v.length===4?v+'년':Number(v.slice(5))+'월')+'</strong></button>':'<button type="button" data-version="'+v.revision+'"><span aria-hidden="true">▤</span><strong>'+Number(v.date.slice(8))+'일</strong><small>'+({draft:'임시저장',apply:'반영',schedule:'예약'}[v.action])+' · r'+v.revision+'</small></button>').join(''):'<div class="pw-empty">저장한 버전이 없습니다. 개별 비용에서 가격표를 저장하세요.</div>')+'</div>';
  }
  function render(){
    if(!state.doc)return;model.order(state.doc);if(state.productShell!=='all'&&!state.doc.shells.some(s=>s.id===state.productShell))state.productShell='all';for(const id of state.productSelection)if(!state.doc.products.some(p=>p.id===id&&p.audience==='consumer'))state.productSelection.delete(id);if(!state.doc.shells.some(s=>s.id===state.shell))state.shell=state.doc.shells[0].id;if(state.grade!=='all'&&!state.doc.grades.some(g=>g.id===state.grade))state.grade='all';if(state.packRange!=='all'&&!rows().some(r=>r.id===state.packRange))state.packRange='all';
    nav();$('#pw-main').innerHTML='<div class="pw-controls">'+toolbar()+'<div id="pw-publication" class="pw-publication">'+publication()+'</div></div><section class="pw-editor">'+(state.folder!==null?folderMarkup():state.section==='costs'?costMarkup():state.section==='classification'?classificationMarkup():state.section==='carriers'?carriersMarkup():productsMarkup())+'</section>';
    bindDate($('#pw-main .pw-toolbar'),()=>{const data=new FormData();$('#pw-main').querySelectorAll('[data-date-group="date"]').forEach(s=>data.set(s.name,s.value));state.doc.date=readDate(data,'date');$('#pw-date-display').textContent=state.doc.date;dirty();});
    $('#pw-main').inert=state.busy;$('#pw-nav').inert=state.busy;bindInputs();bindSelection();bindProductSelection();if($('#pw-taxonomy-editor'))mountTree($('#pw-taxonomy-editor'),model,state.doc,{commit:next=>change(()=>state.doc=next),modal,onError:report,activeShell:shell().id});
  }
  function updateTotals(input){
    // Typing a price only affects its pair of outputs. Discounts affect one row.
    const row=input.closest('tr'),id=row.dataset.row,grade=input.dataset.gradeId;
    for(const g of visibleGrades()){
      if(grade&&grade!==g.id)continue;
      const c=model.calculated(state.doc,shell().id,id,g.id);
      for(const field of ['raw','packed']){
        const out=row.querySelector('[data-total="'+id+'/'+g.id+'/'+field+'"]');
        if(out)out.textContent=formatAmount(c[field]);
      }
    }
  }
  function costError(input){
    const value=input.value;
    if(!input.validity?.badInput&&model.money(value))return '';
    if(/^0\d/.test(value))return '숫자 앞의 불필요한 0을 지워 주세요.';
    if(/\.\d{5}/.test(value))return '소수점 아래는 네 자리까지 입력해 주세요.';
    return errors.WORKSPACE_PRICE_INVALID;
  }
  function showCostIssue(input){
    const prior=$('#pw-cost-error');
    if(prior){
      const field=$('[aria-describedby="pw-cost-error"]');
      field?.removeAttribute('aria-invalid');field?.removeAttribute('aria-describedby');prior.remove();
    }
    const message=costError(input);
    if(!message)return;
    const note=document.createElement('span');note.id='pw-cost-error';note.setAttribute('role','alert');note.textContent=message;
    input.setAttribute('aria-invalid','true');input.setAttribute('aria-describedby',note.id);input.after(note);
  }
  function bindInputs(){
    $('#pw-jump')?.addEventListener('change',event=>{
      const jump=event.target;
      if(jump.value==='')return;
      const row=$$('.pw-cost-table tbody tr')[Number(jump.value)];
      jump.value='';
      row?.scrollIntoView({block:'start'});
    });
    // Record the document before the first actual edit in each focus session.
    // Tapping through untouched fields must leave the redo stack intact.
    $$('input[data-cost],input[data-discount],input[data-pack-fee],input[data-product-price],input[data-carrier-field],#pw-pg-rate').forEach(input=>{
      let edited=false;
      input.addEventListener('input',()=>{if(!edited){checkpoint();edited=true;}});
      input.addEventListener('blur',()=>{edited=false;});
    });
    $$('#pw-main input[type="number"]').forEach(input=>{input.addEventListener('keydown',e=>{if(['e','E','+','-'].includes(e.key))e.preventDefault();});input.addEventListener('wheel',e=>{if(!canStep(input,e))return;const step=input.dataset.bound?1:input.dataset.discount||input.id==='pw-pg-rate'?Number(input.step)||0.1:state.step;input.value=String(Math.min(input.max?Number(input.max):Infinity,Math.max(Number(input.min)||0,Math.round(((Number(input.value)||0)+(e.deltaY<0?step:-step))*10000)/10000)));input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));},{passive:false});});
    $$('[data-cost]').forEach(input=>input.addEventListener('input',safe(()=>{const p=rows().find(r=>r.id===input.dataset.rowId).prices[input.dataset.gradeId];p[input.dataset.cost]=input.value;if(input.dataset.cost==='packing'||p.packing!==''&&!['협의','미판매'].includes(p.packedOverride))p.packedOverride=null;dirty();updateTotals(input);if(input.getAttribute('aria-invalid')==='true')showCostIssue(input);})));
    $$('[data-discount]').forEach(input=>input.addEventListener('input',safe(()=>{rows().find(r=>r.id===input.dataset.discount).discount=input.value||'0';dirty();updateTotals(input);})));
    $$('[data-bound]').forEach(input=>input.addEventListener('change',safe(()=>{
      const index=Number(input.dataset.index),row=rows()[index],field=input.dataset.bound;
      const limits={min:row.min,max:row.max};
      try{
        if(field==='max'&&input.value==='')limits.max=null;
        else model.bound(rows().map((r,i)=>i===index?limits:r),index,field,Number(input.value));
      }catch(error){input.value=row[field]??'';throw error;}
      if(limits.min===row.min&&limits.max===row.max)return;
      checkpoint();
      Object.assign(row,limits);
      dirty();
      // Replacing the whole editor during blur cancels the tap on the next field.
      const tr=input.closest('tr');
      tr.querySelector('[data-bound="min"]').value=row.min;
      tr.querySelector('[data-bound="max"]').value=row.max??'';
      tr.querySelectorAll('[aria-label]').forEach(control=>{
        control.setAttribute('aria-label',rowLabel(row)+' '+control.getAttribute('aria-label').replace(/^.*?판(?: 이상)? /,''));
      });
      $('#pw-jump').options[index+1].textContent=rowLabel(row);
    })));
    $('#pw-step')?.addEventListener('change',e=>state.step=Number(e.target.value));
    $('#pw-pg-rate')?.addEventListener('input',e=>{state.doc.pg.rate=e.target.value||'0';dirty();});
    $('#pw-pack-range')?.addEventListener('change',e=>{state.packRange=e.target.value;render();});
    $$('[data-pack-fee]').forEach(input=>input.addEventListener('input',()=>{const [grade,pack]=input.dataset.packFee.split('/'),rule=packRule(grade,pack);if(state.packRange==='all')rule.fee=input.value;else {rule.fees??={};rule.fees[state.packRange]=input.value;}dirty();}));
    $$('[data-carrier-field]').forEach(input=>input.addEventListener(input.tagName==='SELECT'?'change':'input',()=>{const c=state.doc.carriers.find(x=>x.id===state.carrier);c[input.dataset.carrierField]=input.value;dirty();if(input.dataset.carrierField==='type')render();}));
    $$('[data-product-price]').forEach(input=>input.addEventListener('input',()=>{const p=state.doc.products.find(x=>x.id===input.dataset.productPrice);p.price=input.value;p.auto=false;delete p.markup;const auto=input.closest('tr').querySelector('[data-product-auto]');if(auto)auto.checked=false;const mode=input.closest('tr').querySelector('[data-product-mode]');if(mode)mode.textContent=productMode(p);dirty();}));
    $$('[data-product-store]').forEach(input=>input.addEventListener('change',()=>change(()=>{const p=state.doc.products.find(x=>x.id===input.dataset.productStore);if(input.value)p.storeProduct=input.value;else{delete p.storeProduct;delete p.markup;}})));
    $('#pw-product-shell')?.addEventListener('change',event=>{state.productShell=event.target.value;state.productSelection.clear();state.productAnchor=null;render();});
    $$('[data-product-auto]').forEach(input=>input.addEventListener('change',()=>change(()=>state.doc.products.find(x=>x.id===input.dataset.productAuto).auto=input.checked)));
    $$('[data-product-enabled]').forEach(input=>input.addEventListener('change',()=>{state.doc.products.find(x=>x.id===input.dataset.productEnabled).enabled=input.checked;dirty();}));
  }
  function refreshSelection(){
    $$('[data-class-cell]').forEach(c=>{const selected=state.selection.has(c.dataset.classCell);c.classList.toggle('pw-selected',selected);c.setAttribute('aria-pressed',String(selected));});
    const count=$('#pw-selected-count');if(count)count.textContent=state.selection.size+'개 선택';$$('[data-assign-carrier],[data-action="clear-carriers"]').forEach(b=>b.disabled=!state.selection.size);
  }
  function bindSelection(){
    const table=$('.pw-class-table');if(!table)return;let gesture=null,timer=null,suppress=false,packDrag=null,lastTouch=0;
    const at=e=>e.target.closest?.('[data-class-cell]');
    const range=(a,b)=>model.rectangle(state.doc.grades.map(x=>x.id),state.doc.packages.map(x=>x.id),{grade:a.dataset.gradeId,pack:a.dataset.packId},{grade:b.dataset.gradeId,pack:b.dataset.packId});
    const extend=(from,to,base)=>{state.selection=new Set([...base,...range(from,to)]);refreshSelection();};
    table.addEventListener('click',e=>{if(state.classTab!=='delivery')return;const cell=at(e);if(!cell)return;if(suppress){suppress=false;return;}if(e.shiftKey&&state.anchor){const anchor=$('[data-class-cell="'+state.anchor+'"]');if(anchor)extend(anchor,cell,state.selection);}else {if(state.selection.has(cell.dataset.classCell))state.selection.delete(cell.dataset.classCell);else state.selection.add(cell.dataset.classCell);}state.anchor=cell.dataset.classCell;refreshSelection();});
    table.addEventListener('keydown',e=>{if(state.classTab==='delivery'&&[' ','Enter'].includes(e.key)){const cell=at(e);if(cell){e.preventDefault();cell.click();}}});
    table.addEventListener('contextmenu',e=>{const cell=at(e);if(cell){e.preventDefault();if(state.classTab==='delivery'&&(gesture?.touch||e.pointerType==='touch'||Date.now()-lastTouch<1500))return;packMenu(cell,e.clientX,e.clientY);}});
    table.addEventListener('pointerdown',e=>{const cell=at(e);if(!cell||e.button!==0||e.target.matches('input'))return;suppress=false;gesture={cell,startX:e.clientX,startY:e.clientY,base:new Set(state.selection),active:false,touch:e.pointerType==='touch'};if(gesture.touch)lastTouch=Date.now();document.addEventListener('pointerup',finish,{once:true});document.addEventListener('pointercancel',finish,{once:true});
      if(gesture.touch||state.classTab!=='delivery')timer=setTimeout(()=>{if(!gesture)return;if(state.classTab==='delivery'){gesture.active=true;extend(cell,cell,gesture.base);table.classList.add('pw-selecting');}else {packMenu(cell,e.clientX,e.clientY);suppress=true;gesture=null;}},450);
    });
    table.addEventListener('pointermove',e=>{if(!gesture)return;if(!gesture.touch&&e.buttons===0){finish();return;}const moved=Math.hypot(e.clientX-gesture.startX,e.clientY-gesture.startY)>6;if(moved&&!gesture.touch&&state.classTab==='delivery')gesture.active=true;if(moved&&gesture.touch&&!gesture.active){finish();return;}if(gesture?.active){e.preventDefault();const cell=document.elementFromPoint?.(e.clientX,e.clientY)?.closest('[data-class-cell]')||at(e);if(cell&&table.contains(cell)){extend(gesture.cell,cell,gesture.base);suppress=true;}}},{passive:false});
    const finish=()=>{clearTimeout(timer);gesture=null;document.removeEventListener('pointerup',finish);document.removeEventListener('pointercancel',finish);table.classList.remove('pw-selecting');};table.addEventListener('pointerup',finish);table.addEventListener('pointercancel',finish);table.addEventListener('pointerleave',e=>{if(e.buttons===0)finish();});
    table.addEventListener('touchmove',e=>{if(gesture?.active)e.preventDefault();},{passive:false});
    table.addEventListener('dragstart',e=>{const th=e.target.closest('[data-drag-pack]');if(!th)return;packDrag=th.dataset.dragPack;e.dataTransfer?.setData('text/plain',packDrag);});
    table.addEventListener('dragover',e=>{if(e.target.closest('[data-package-head]'))e.preventDefault();});
    table.addEventListener('drop',safe(e=>{const target=e.target.closest('[data-package-head]');if(!target||!packDrag)return;e.preventDefault();change(()=>{const packs=state.doc.packages,from=packs.findIndex(p=>p.id===packDrag),to=packs.findIndex(p=>p.id===target.dataset.packageHead);if(from<0||to<0)return;const [p]=packs.splice(from,1);packs.splice(to,0,p);});packDrag=null;}));
  }
  function packMenu(cell,x,y){
    $('.pw-bubble')?.remove();const bubble=document.createElement('div');bubble.className='pw-bubble';bubble.setAttribute('role','menu');bubble.innerHTML=button('왼쪽에 추가','data-side="left"')+button('오른쪽에 추가','data-side="right"')+button('포장 수정','data-edit')+button(packRule(cell.dataset.gradeId,cell.dataset.packId).enabled===false?'이 규격에서 사용':'이 규격에서 사용 해제','data-toggle-link')+button('포장 삭제','data-remove');root.append(bubble);
    bubble.style.left=Math.min(Math.max(8,x),window.innerWidth-190)+'px';bubble.style.top=Math.min(Math.max(8,y),window.innerHeight-180)+'px';
    bubble.querySelectorAll('[data-side]').forEach(b=>b.onclick=()=>{const offset=state.doc.packages.findIndex(p=>p.id===cell.dataset.packId)+(b.dataset.side==='right'?1:0);bubble.remove();editPack(null,offset);});
    bubble.querySelector('[data-edit]').onclick=()=>{bubble.remove();editPack(cell.dataset.packId);};bubble.querySelector('[data-remove]').onclick=()=>{bubble.remove();removeItem('packages',cell.dataset.packId,'포장을 삭제하면 연결된 판매 상품과 포장비도 삭제됩니다. 저장한 이전 버전은 유지됩니다.');};
    bubble.querySelector('[data-toggle-link]').onclick=()=>{bubble.remove();change(()=>{const rule=packRule(cell.dataset.gradeId,cell.dataset.packId);if(rule.enabled===false)delete rule.enabled;else rule.enabled=false;});};
    const close=e=>{if(!bubble.contains(e.target)){bubble.remove();document.removeEventListener('pointerdown',close);}};setTimeout(()=>document.addEventListener('pointerdown',close),0);
  }
  function editShell(){
    modal('난각번호 추가','<label>난각번호'+number(Math.max(...state.doc.shells.map(s=>s.number))+1,'name="number" min="1" max="99" required')+'</label>','추가',data=>{
      const n=Number(data.get('number'));if(!Number.isInteger(n)||n<1||n>99||state.doc.shells.some(s=>s.number===n))throw Error('중복되지 않는 1~99 사이 번호를 입력해 주세요.');
      change(()=>{const sid='shell-'+n;state.doc.shells.push({id:sid,number:n,name:n+'번'});state.doc.costs[sid]=model.clone(rows()).map(r=>({...r,id:id('range'),prices:Object.fromEntries(state.doc.grades.map(g=>[g.id,{raw:'',packing:'',packedOverride:null}]))}));state.shell=sid;});
    });
  }
  function editGrade(gid=null){
    const g=state.doc.grades.find(x=>x.id===gid);modal(g?'계란규격 수정':'계란규격 추가','<label>규격명<input name="name" maxlength="100" required value="'+esc(g?.name||'')+'"></label><label>정렬 기준 무게 (g)'+number(g?.weight??0,'name="weight" min="0" max="1000" required',0.1)+'</label><p>무게가 큰 규격부터 정렬됩니다.</p>',g?'수정':'추가',data=>{
      const name=String(data.get('name')).trim(),weight=Number(data.get('weight'));if(!name||!Number.isFinite(weight)||weight<0||weight>1000||state.doc.grades.some(x=>x.name===name&&x.id!==gid))throw Error('중복되지 않는 규격명과 0~1,000g 무게를 입력해 주세요.');change(()=>{if(g){g.name=name;g.weight=weight;}else{const grade={id:id('grade'),name,weight};state.doc.grades.push(grade);for(const rs of Object.values(state.doc.costs))for(const r of rs)r.prices[grade.id]={raw:'',packing:'',packedOverride:null};}});
    });
  }
  function editPack(pid=null,index=null){
    const p=state.doc.packages.find(x=>x.id===pid);modal(p?'포장규격 수정':'포장규격 추가','<label>포장 구수'+number(p?.eggs??30,'name="eggs" min="1" max="100000" required')+'</label><label>표시명<input name="name" value="'+esc(p?.name||'')+'" maxlength="100" placeholder="예: 30구"></label>',p?'수정':'추가',data=>{
      const eggs=Number(data.get('eggs')),name=String(data.get('name')).trim()||eggs+'구';if(!Number.isSafeInteger(eggs)||eggs<1||eggs>100000||state.doc.packages.some(x=>x.eggs===eggs&&x.id!==pid))throw Error('중복되지 않는 포장 구수를 입력해 주세요.');change(()=>{if(p){p.eggs=eggs;p.name=name;}else state.doc.packages.splice(index??state.doc.packages.length,0,{id:id('pack'),eggs,name});});
    });
  }
  function rename(kind,itemId){const item=state.doc[kind].find(x=>x.id===itemId);modal('이름 수정','<label>이름<input name="name" maxlength="100" value="'+esc(item.name)+'" required></label>','수정',data=>{const name=String(data.get('name')).trim();if(!name)throw Error('이름을 입력해 주세요.');change(()=>item.name=name);});}
  function removeItem(kind,itemId,description){confirmAction('항목을 삭제할까요?',description,()=>change(()=>{model.remove(state.doc,kind,itemId);state.selection.clear();state.anchor=null;state.productSelection.clear();state.productAnchor=null;}),'삭제');}
  function addRange(){
    const rs=rows(),last=rs.at(-1),start=last.max==null?last.min+1:last.max+1;
    const rangeDialog=modal('주문 판수 구간 추가','<label>최소 판수'+number(start,'name="min" min="1" required')+'</label><label>최대 판수'+number(start+1,'name="max" min="1" placeholder="비우면 이상"')+'</label>','추가',data=>{const min=Number(data.get('min')),max=data.get('max')===''?null:Number(data.get('max'));if(!Number.isSafeInteger(min)||min<1||max!==null&&(!Number.isSafeInteger(max)||max<min))throw Error('판수 구간을 확인해 주세요.');const next=model.clone(state.doc),target=next.costs[shell().id],tail=target.at(-1);if(tail.max===null&&min>tail.min)tail.max=min-1;target.push({id:id('range'),min,max,discount:'0',prices:Object.fromEntries(next.grades.map(g=>[g.id,{raw:'',packing:'',packedOverride:null}]))});model.normalize(next);change(()=>state.doc=next);});
    const minInput=rangeDialog.querySelector('[name=min]'),maxInput=rangeDialog.querySelector('[name=max]');minInput.addEventListener('change',()=>{const min=Number(minInput.value);if(Number.isSafeInteger(min)&&min>=1&&(maxInput.value===''||Number(maxInput.value)<min))maxInput.value=String(min+1);});maxInput.addEventListener('change',()=>{if(maxInput.value==='')return;const max=Number(maxInput.value);if(Number.isSafeInteger(max)&&max>=1&&(minInput.value===''||Number(minInput.value)>max))minInput.value=String(start<=max?start:Math.max(1,max-1));});
  }
  function editProduct(pid=null){
    const p=state.doc.products.find(x=>x.id===pid),d=state.doc;
    modal(p?'판매 상품 편집':'판매 상품 추가','<label>상품명<input name="name" maxlength="100" value="'+esc(p?.name||'')+'" required></label><div class="pw-form-grid"><label>난각번호<select name="shell">'+options(d.shells,p?.shell||shell().id)+'</select></label><label>계란규격<select name="grade">'+options(d.grades,p?.grade||d.grades[0].id)+'</select></label><label>포장단위<select name="package">'+options(d.packages,p?.package||d.packages.find(x=>x.eggs===d.basePackSize)?.id||d.packages[0].id)+'</select></label><label>판매대상<select name="audience"><option value="store"'+selected('store',p?.audience||state.productAudience)+'>매장</option><option value="consumer"'+selected('consumer',p?.audience||state.productAudience)+'>소비자</option></select></label><label>판매가격 (원)'+number(p?.price||'','name="price"')+'</label></div><label class="pw-check"><input type="checkbox" name="auto"'+((p?.auto??true)?' checked':'')+'> 개별 비용과 구간별 포장비 자동반영</label><label class="pw-check"><input type="checkbox" name="enabled"'+((p?.enabled??true)?' checked':'')+'> 판매 중</label>','저장',data=>{const value={id:p?.id||id('product'),name:String(data.get('name')).trim(),shell:String(data.get('shell')),grade:String(data.get('grade')),package:String(data.get('package')),audience:String(data.get('audience')),price:String(data.get('price')),auto:data.has('auto'),enabled:data.has('enabled')};if(!value.name||!model.money(value.price))throw Error('상품명과 가격을 확인해 주세요.');change(()=>{if(p){const keepMarkup=p.markup&&['shell','grade','package','audience','price','auto'].every(key=>value[key]===p[key]);Object.assign(p,value);if(!keepMarkup)delete p.markup;if(p.storeProduct&&(p.audience!=='consumer'||!model.storeProduct(d,p)))delete p.storeProduct;for(const consumer of d.products)if(consumer.storeProduct===p.id&&!model.storeProduct(d,consumer)){delete consumer.storeProduct;delete consumer.markup;}}else d.products.push(value);});});
  }
  function productRanges(pid){const p=state.doc.products.find(x=>x.id===pid);modal(p.name+' · 구간별 판매가격','<div class="pw-table-scroll"><table><thead><tr><th>주문 판수</th><th>카드·현금 동일 가격</th></tr></thead><tbody>'+state.doc.costs[p.shell].map(r=>{const price=model.productPrice(state.doc,p,r.id);return '<tr><th>'+esc(rowLabel(r))+'</th><td>'+formatAmount(price)+'</td></tr>';}).join('')+'</tbody></table></div>',null,()=>{});}
  function addCarrier(){modal('배송수단 추가','<label>배송수단명<input name="name" maxlength="100" required></label><label>종류<select name="type"><option value="farm">농장 직배송</option><option value="parcel">택배</option><option value="freight">화물 용달</option><option value="quick">퀵</option></select></label>','추가',data=>{const name=String(data.get('name')).trim();if(!name)throw Error('배송수단명을 입력해 주세요.');change(()=>{const c={id:id('carrier'),name,type:String(data.get('type')),base:'',remote:'',regions:'',official:null};state.doc.carriers.push(c);state.carrier=c.id;});});}
  async function save(action,effectiveAt=null,publishMarket=false){
    if(state.busy)return;const document=model.normalize(state.doc),payload={action,document,expectedRevision:state.revision,effectiveAt,...(publishMarket?{publishMarket:true}:{})},serialized=JSON.stringify(payload),body=state.pending?.serialized===serialized?state.pending.body:{...payload,requestKey:crypto.randomUUID()},serial=state.editSerial||0;if(new TextEncoder().encode(serialized).byteLength>2000000)throw Error('저장할 표가 너무 큽니다. 운임표에서 필요한 행만 남겨 주세요.');state.pending={serialized,body};state.busy=true;render();
    try{const result=await api('',body);state.revision=result.saved.revision;state.selectedRevision=result.saved.revision;savedDocument=JSON.stringify(model.order(document));if((state.editSerial||0)===serial){state.doc=document;state.dirty=false;}else state.dirty=JSON.stringify(state.doc)!==savedDocument;state.pending=null;state.serverTime=result.serverTime;const {document:_,...version}=result.saved;state.versions=[version,...state.versions.filter(v=>v.revision!==version.revision)].sort((a,b)=>b.date.localeCompare(a.date)||b.revision-a.revision);if(action==='apply'||action==='schedule'&&result.saved.effectiveAt<=result.serverTime)state.effective=version;render();notice((action==='draft'?'임시저장했습니다. r'+state.revision:action==='schedule'?'예약했습니다. '+new Date(effectiveAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})+'부터 반영됩니다.':'단가표를 반영했습니다. r'+state.revision)+(state.dirty?' 저장 중에 추가한 입력은 계속 편집 중입니다.':''));}
    catch(error){if(error.message==='REVISION_CONFLICT')await conflict();throw error;}finally{state.busy=false;render();}
  }
  function confirmSave(){
    const next=new Date(Date.now()+9*3600000+3600000).toISOString().slice(0,16),dialog=modal('변경한 단가표를 반영할까요?','<p>'+esc(state.doc.date)+'의 개별 비용·판매 상품·분류·배송 설정을 저장합니다.</p><div class="pw-apply-choice"><label class="pw-check"><input type="radio" name="mode" value="apply" checked> 지금 반영</label><label class="pw-check"><input type="radio" name="mode" value="schedule"> 날짜·시간 예약</label></div><div class="pw-schedule" hidden><p>적용 시각 · 한국 시간</p>'+dateFields(next,'schedule',true,true)+'</div>'+(state.canPublishMarket?'<label class="pw-check"><input type="checkbox" name="publish-market"> 30구 사업장 판매가를 시세 차트에 공개</label>':''),'반영',async data=>{const mode=data.get('mode');let effectiveAt=null;if(mode==='schedule'){effectiveAt=new Date(readDate(data,'schedule')+'T'+pad(data.get('schedule-hour'))+':'+pad(data.get('schedule-minute'))+':00+09:00').toISOString();}await save(mode,effectiveAt,data.has('publish-market'));});
    dialog.querySelectorAll('[name=mode]').forEach(r=>r.onchange=()=>dialog.querySelector('.pw-schedule').hidden=dialog.querySelector('[name=mode]:checked').value!=='schedule');bindDate(dialog);
  }
  async function conflict(){
    const remote=await api();modal('새 버전이 저장되었습니다','<p>서버 최신 버전 r'+remote.revision+' · 현재 편집 기준 r'+state.revision+'</p><p>현재 입력은 유지되어 있습니다. 최신 내용을 확인한 뒤 선택하세요.</p><details><summary>서버 내용 미리보기</summary><p>'+esc(remote.document.date)+' · '+remote.document.products.length+'개 판매 상품 · '+remote.document.carriers.length+'개 배송수단</p><pre>'+esc(JSON.stringify(remote.document.costs[remote.document.shells[0].id]?.slice(0,3),null,2))+'</pre></details><div class="pw-inline">'+button('서버 최신 버전으로 바꾸기','data-remote')+'</div>','서버 변경 확인 후 내 입력 유지',()=>{state.revision=remote.revision;state.versions=remote.versions;render();notice('현재 입력을 유지했습니다. 저장을 다시 눌러 새 버전으로 남겨 주세요.');});
    $('.pw-dialog [data-remote]').onclick=()=>{accept(remote);render();closeModal();notice('서버 최신 버전을 열었습니다.');};
  }
  function versions(){
    const dialog=modal('이전 버전 검색',dateFields(state.doc.date,'version',true)+'<label>저장 버전<select name="revision" id="pw-version-results"></select></label>','불러오기',async data=>{const rev=data.get('revision');if(!rev)throw Error('선택한 날짜에 저장한 버전이 없습니다.');const choose=async()=>{await load(rev);state.folder=null;state.section='costs';render();notice('r'+rev+' 버전을 열었습니다. 수정 후 저장하면 새 버전으로 남습니다.');};if(state.dirty){closeModal();confirmAction('저장하지 않은 변경을 바꿀까요?','이전 버전을 열면 현재 편집 중인 변경이 바뀝니다. 임시저장 후 다시 열 수도 있습니다.',choose,'버전 열기');return false;}await choose();});
    const update=()=>{const form=new FormData(dialog.querySelector('form')),date=readDate(form,'version');dialog.querySelector('#pw-version-results').innerHTML=options(state.versions.filter(v=>v.date===date).map(v=>({value:v.revision,label:'r'+v.revision+' · '+({draft:'임시저장',apply:'반영',schedule:'예약'}[v.action])+' · '+new Date(v.savedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})})),null);};bindDate(dialog,update);update();
  }
  function upload(opener,official=false){
    const section=state.section,carrierId=state.carrier,input=document.createElement('input');input.type='file';input.accept='.xlsx,.csv,.tsv';input.onchange=safe(async()=>{const file=input.files?.[0];if(!file)return;
      const reading='엑셀을 읽는 중입니다.';
      notice(reading);state.busy=true;$('#pw-main').inert=true;$('#pw-nav').inert=true;
      let data;
      try{data=await reader.read(await file.arrayBuffer(),file.name);}
      finally{
        state.busy=false;
        if(!destroyed){
          $('#pw-main').inert=false;$('#pw-nav').inert=false;
          if($('#pw-notice').textContent===reading)notice('');
          opener?.focus({preventScroll:true});
        }
      }
      if(destroyed)return;
      const desired={costs:'개별 비용',classification:'상품 분류',carriers:'배송수단',products:'판매 상품'}[section],sheet=official?data.sheets[0]:data.sheets.find(s=>s.name===desired)||data.sheets[0];
      modal(official?'공식 운임표 가져오기':'엑셀 가져오기 확인','<p>'+esc(file.name)+' · '+esc(official?data.sheets.length+'개 시트':sheet.name)+'</p>'+(data.warnings.length?'<p>'+esc(data.warnings.join(' '))+'</p>':'')+'<div class="pw-table-scroll"><table><tbody>'+sheet.rows.slice(0,8).map((r,i)=>'<tr>'+r.map(v=>'<'+(i===0?'th':'td')+'>'+esc(v)+'</'+(i===0?'th':'td')+'>').join('')+'</tr>').join('')+'</tbody></table></div>'+(section==='costs'&&!official?'<label class="pw-check"><input type="checkbox" name="replace"> 파일에 있는 난각번호의 판수 구간을 통째로 교체</label><p>기본은 같은 최소 판수의 값만 갱신합니다. 통째로 교체하면 파일에 없는 구간과 그 구간의 포장비가 삭제됩니다.</p>':'')+'<p>미리보기에는 처음 8행이 표시됩니다. 가져온 뒤 저장 버튼으로 반영하세요.</p>','가져오기',form=>{const imported=official?null:importWorkbook(model,state.doc,data,section,{replaceRanges:form.has('replace')});change(()=>{if(official){const c=state.doc.carriers.find(x=>x.id===carrierId);if(!c)throw Error('배송수단이 변경되었습니다. 파일을 다시 선택해 주세요.');c.official={name:file.name.slice(0,100),sheets:data.sheets};}else {state.doc=imported.document;if(!state.doc.shells.some(s=>s.id===state.shell))state.shell=state.doc.shells[0].id;}});notice('엑셀을 가져왔습니다. 내용을 확인하고 저장해 주세요.');});
    });input.click();
  }
  listen(root,'click',safe(async event=>{
    const b=event.target.closest('button');if(!b||b.closest('.pw-dialog,.pw-bubble'))return;
    if(b.dataset.action==='reconnect'&&!state.doc){
      b.disabled=true;await reconnect();
      if(!destroyed)($('#pw-main [data-action=reconnect]')||$('#pw-main'))?.focus({preventScroll:true});
      return;
    }
    if(b.dataset.action==='scope'){
      $('.pw-cost-title').scrollIntoView({block:'start'});
      return;
    }
    if(b.dataset.action==='tools'){
      toolsOpen=!toolsOpen;
      b.setAttribute('aria-expanded',String(toolsOpen));
      $('.pw-toolbar').dataset.open=String(toolsOpen);
      return;
    }
    if(b.dataset.action==='bulk-tools'){
      bulkOpen=!bulkOpen;
      b.setAttribute('aria-expanded',String(bulkOpen));
      return;
    }
    if(b.dataset.section){state.section=b.dataset.section;state.folder=null;state.selection.clear();if(state.section==='products'){const added=model.syncCatalogProducts(state.doc);if(added){dirty();notice('등록된 계란 규격을 판매 상품에 연결했습니다. 저장하면 다음 조회에도 유지됩니다.');}}render();return;}
    if(b.dataset.productAudience){state.productAudience=b.dataset.productAudience;state.productSelection.clear();state.productAnchor=null;render();return;}
    if(b.dataset.editDeliveryRule){editDeliveryRule(b.dataset.editDeliveryRule);return;}
    if(b.dataset.deleteDeliveryRule){confirmAction('배송 규칙을 삭제할까요?','이 수량 구간의 배송 설정을 해제합니다. 이전 버전은 유지됩니다.',()=>change(()=>state.doc.deliveryRules=state.doc.deliveryRules.filter(r=>r.id!==b.dataset.deleteDeliveryRule)),'삭제');return;}
    if(b.dataset.folder){state.folder=b.dataset.folder;state.section='costs';if(state.folder!=='all'){if(state.expanded.has(state.folder))state.expanded.delete(state.folder);else state.expanded.add(state.folder);}render();return;}
    if(b.dataset.version){const open=async()=>{await load(b.dataset.version);state.folder=null;state.section='costs';render();};if(state.dirty)confirmAction('저장하지 않은 변경을 바꿀까요?','선택한 날짜의 버전을 열면 현재 편집 중인 변경이 바뀝니다.',open,'버전 열기');else await open();return;}
    if(b.dataset.shell){if(state.shell!==b.dataset.shell){state.shell=b.dataset.shell;state.selection.clear();state.anchor=null;state.packRange='all';render();}return;}
    if(b.dataset.grade){state.grade=b.dataset.grade;render();return;}
    if(b.dataset.classTab){state.classTab=b.dataset.classTab;state.selection.clear();render();return;}
    if(b.dataset.carrier){if(state.carrier!==b.dataset.carrier){state.carrier=b.dataset.carrier;render();}return;}
    if(b.dataset.bulk){const amount=Number($('#pw-bulk-'+b.dataset.bulk).value)*Number(b.dataset.sign);change(()=>model.bulk(state.doc,shell().id,b.dataset.bulk,amount));return;}
    if(b.dataset.assignCarrier){change(()=>{const selected=[...state.selection].map(k=>k.split('/')),allHave=selected.every(([g,p])=>packRule(g,p).enabled!==false&&packRule(g,p).carriers.includes(b.dataset.assignCarrier));for(const [g,p] of selected){const rule=packRule(g,p);rule.carriers=allHave?rule.carriers.filter(x=>x!==b.dataset.assignCarrier):[...new Set([...rule.carriers,b.dataset.assignCarrier])];if(!allHave)delete rule.enabled;}});return;}
    if(b.dataset.deleteGrade){removeItem('grades',b.dataset.deleteGrade,'이 규격의 단가·포장비·판매 상품이 함께 삭제됩니다. 이전 버전은 유지됩니다.');return;}
    if(b.dataset.deleteRange){confirmAction('판수 구간을 삭제할까요?','이 구간의 개별 비용과 구간별 포장비가 삭제됩니다.',()=>change(()=>{state.doc.costs[shell().id]=rows().filter(r=>r.id!==b.dataset.deleteRange);for(const [key,v] of Object.entries(state.doc.packaging))if(key.startsWith(shell().id+'/'))delete v.fees?.[b.dataset.deleteRange];}),'삭제');return;}
    if(b.dataset.productEdit){editProduct(b.dataset.productEdit);return;}
    if(b.dataset.productRanges){productRanges(b.dataset.productRanges);return;}
    if(b.dataset.deleteProduct){removeItem('products',b.dataset.deleteProduct,'판매 상품을 삭제합니다. 이전 버전은 유지됩니다.');return;}
    const actions={draft:()=>save('draft'),save:confirmSave,versions,active:async()=>{await refreshPublication();if(!state.effective)return;const go=async()=>{await load(state.effective.revision);state.folder=null;state.section='costs';render();};if(state.dirty)confirmAction('현재 적용본을 열까요?','저장하지 않은 변경을 바꾸고 현재 적용 중인 단가표를 엽니다.',go,'적용본 열기');else await go();},upload:()=>upload(b),'upload-official':()=>upload(b,true),'add-shell':editShell,'add-grade':()=>editGrade(),'add-pack':()=>editPack(),'add-product':()=>editProduct(),'add-range':addRange,'add-carrier':addCarrier,'add-delivery-rule':()=>editDeliveryRule(),'consumer-markup':consumerMarkup,'clear-consumer-selection':()=>{state.productSelection.clear();state.productAnchor=null;refreshProductSelection();},
      pg:()=>change(()=>model.pg(state.doc,!state.doc.pg.applied)),undo:()=>restoreHistory(state.undo,state.redo),redo:()=>restoreHistory(state.redo,state.undo),
      'delete-shell':()=>removeItem('shells',shell().id,'선택한 난각번호의 단가·포장비·판매 상품이 삭제됩니다. 이전 버전은 유지됩니다.'),'clear-selection':()=>{state.selection.clear();state.anchor=null;refreshSelection();},'clear-carriers':()=>change(()=>{for(const k of state.selection){const [g,p]=k.split('/');packRule(g,p).carriers=[];}}),
      'delete-carrier':()=>removeItem('carriers',state.carrier,'배송수단을 삭제하고 상품 분류의 연결도 해제합니다. 이전 버전은 유지됩니다.'),'delete-official':()=>confirmAction('공식 운임표를 삭제할까요?','현재 버전의 운임표를 삭제합니다.',()=>change(()=>state.doc.carriers.find(c=>c.id===state.carrier).official=null),'삭제')};
    if(b.dataset.action==='draft'||b.dataset.action==='save'){
      const first=$$('[data-cost]').find(costError);
      if(first){
        showCostIssue(first);first.focus({preventScroll:true});first.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
        return;
      }
    }
    if(actions[b.dataset.action])await actions[b.dataset.action]();
  }));
  listen(root,'dblclick',safe(event=>{const b=event.target.closest('button');if(!b)return;if(b.dataset.shell)rename('shells',b.dataset.shell);else if(b.dataset.carrier)rename('carriers',b.dataset.carrier);else if(b.dataset.gradeEdit)editGrade(b.dataset.gradeEdit);else if(b.dataset.packEdit)editPack(b.dataset.packEdit);}));
  listen(document,'ia-session-updated',event=>{if(event.detail?.csrf)state.csrf=event.detail.csrf;});
  listen(document,'ia-session-restored',event=>{if(event.detail?.csrf)state.csrf=event.detail.csrf;notice('로그인이 확인되었습니다. 이어서 저장할 수 있습니다.');});
  listen(document,'ia-session-expired',()=>{notice('로그인 시간이 만료되었습니다. 작성 중인 내용은 유지됩니다.',true);if(!$('#pw-login')){$('#pw-notice').insertAdjacentHTML('afterend','<a id="pw-login" class="pw-button" href="/ia/" target="_blank" rel="noopener">새 창에서 로그인</a>');}});
  listen(window,'beforeunload',event=>{if(state.dirty){event.preventDefault();event.returnValue='';}});
  const publicationTimer=setInterval(()=>refreshPublication().catch(()=>{}),60000);listen(window,'pagehide',event=>{if(!event.persisted)clearInterval(publicationTimer);});
  root.innerHTML='<div id="pw-notice" role="status" aria-live="polite"></div><div class="pw-layout"><aside id="pw-nav" aria-label="가격 관리 탐색"></aside><main id="pw-main" tabindex="-1"></main></div>';
  const connect=async()=>{
    let session;
    if(transport)session=await transport.request('/session');
    else{const res=await fetch((window.ORDER_APP_CONTEXT?.endpoints?.price||'/api/ia/r3-price')+'/session',{credentials:'same-origin',cache:'no-store'});if(!res.ok)throw Error([401,403].includes(res.status)?'ACCESS_REQUIRED':'SERVICE_UNAVAILABLE');session=await res.json();}
    if(destroyed)return;state.csrf=session.csrf;state.session=session.practiceAllowed===true;if(state.session)document.dispatchEvent(new CustomEvent('ia-session-ready',{detail:session}));notice('');await load();
  };
  function reconnect(){
    if(!state.doc){
      notice('');
      $('#pw-main').innerHTML='<div class="pw-empty" role="status">가격표를 불러오는 중입니다.</div>';
    }
    return connect().catch(error=>{
      if(destroyed)return;
      if(state.doc)return report(error);
      const access=error.message==='ACCESS_REQUIRED'||error.message==='로그인이 필요합니다. 입력을 유지했습니다.';
      notice(access?errors.ACCESS_REQUIRED:'저장소에 연결하지 못했습니다.',true);
      const help=access?'단가표를 볼 수 있는 계정으로 로그인한 뒤 권한을 다시 확인해 주세요.':'연결 상태를 확인한 뒤 단가표를 다시 불러와 주세요.';
      $('#pw-main').innerHTML='<div class="pw-empty pw-load-error"><h2>단가표를 열지 못했어요</h2><p>'+help+'</p>'+button(access?'권한 다시 확인':'다시 불러오기','data-action="reconnect"',true)+'</div>';
    });
  }
  const ready=reconnect();
  return {read:()=>model.clone(state.doc),getState:()=>({revision:state.revision,dirty:state.dirty,section:state.section,selection:[...state.selection]}),reload:load,reconnect,ready,
    destroy(){if(destroyed)return;destroyed=true;state.loading++;clearInterval(publicationTimer);closeModal(activeModal,{immediate:true});for(const dispose of cleanups.splice(0).reverse())dispose();}};
}
