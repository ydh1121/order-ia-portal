import {mountToolbarSelect} from './toolbar-select.mjs';
const ASSET_PREFIX = '/ia/research-assets/';
let sequence = 0;

/** Existing business directory, with regular field controllers at its I/O
 * boundary. The same adapter supplies this panel and the Q3 saved picker. */
export function mountResearchBusinessPanel({container, adapter, services, signal, push, onNavigate, ask, loadModule, initialState = 'list', businessId, bindMenu, body = false} = {}) {
  if (!container?.ownerDocument || typeof adapter?.roleRequest !== 'function' || !services) throw TypeError('RESEARCH_BUSINESS_CONTEXT');
  const document = container.ownerDocument, window = document.defaultView, U = window.QAUI;
  const controller = new window.AbortController(), owned = new Set(), cleanup = [], instance = ++sequence;
  let folders = null;
  let disposed = false, runtime = null, shared = null, confirmation = null, sourceIdentity = null;
  const root = document.createElement('div'); root.className = 'product-panel-body research-business-panel'+(body?' mgmt-business':'');
  const loading = document.createElement('p'); loading.setAttribute('role', 'status'); loading.textContent = '사업장을 불러오는 중이에요.'; root.append(loading);
  const alive = () => !disposed && !controller.signal.aborted && root.parentNode === container;
  function dispose() {
    if (disposed) return; disposed = true; controller.abort(); signal?.removeEventListener('abort', dispose);
    confirmation?.finish(false); runtime?.dispose(); for (const control of owned) control.dispose();
    services.releaseWithin?.(root); owned.clear(); for (const fn of cleanup) fn(); shared?.();
    if (root.parentNode === container) root.remove();
  }
  dispose.dirty = () => !disposed && !!(runtime?.dirty() || folders?.dirty()); dispose.pending = () => !disposed && !!(runtime?.pending() || folders?.pending());
  dispose.beforeLeave = async (context = {}) => {
    if (disposed) return true;
    if (dispose.pending()) {root.querySelector('[data-business-ref="business-status"]').textContent = '저장 결과를 확인한 뒤 화면을 닫아 주세요.'; return false;}
    if (!dispose.dirty()) return true;
    const accepted = await confirm('저장하지 않은 사업장 입력을 닫을까요?', context.confirmationContainer);
    if (!alive()) return false;
    if (dispose.pending()) {root.querySelector('[data-business-ref="business-status"]').textContent = '저장 결과를 확인한 뒤 화면을 닫아 주세요.'; return false;}
    return accepted === true;
  };
  dispose.inspect = () => ({disposed, mounted: !!runtime, dirty: dispose.dirty(), pending: dispose.pending(), source: sourceIdentity});
  if (signal?.aborted) {disposed = true; dispose.ready = Promise.resolve(false); return dispose;}
  signal?.addEventListener('abort', dispose, {once: true}); container.replaceChildren(root);
  const load = loadModule ?? (path => import(ASSET_PREFIX + path));
  const listen = (node, type, callback) => {const handler = event => {if (alive()) callback(event);}; node.addEventListener(type, handler); cleanup.push(() => node.removeEventListener(type, handler));};
  const button = (label, action, callback) => {
    const holder = document.createElement('div');
    if (U?.button) holder.innerHTML = U.button(U.esc(label), action, 'secondary');
    else {const fallback = document.createElement('button'); fallback.type = 'button'; fallback.className = 'btn secondary'; fallback.textContent = label; holder.append(fallback);}
    const result = holder.firstElementChild; listen(result, 'click', callback); return result;
  };
  const confirm = (message, confirmationContainer) => {
    if (!alive()) return Promise.resolve(false); if (ask) return Promise.resolve(ask(message));
    if (confirmation) return confirmation.promise;
    const box = document.createElement('section'); box.className = 'product-panel-confirm'; box.setAttribute('role', 'alertdialog'); box.setAttribute('aria-label', message);
    const text = document.createElement('p'); text.textContent = message;
    const actions = document.createElement('div'); actions.className = 'mf-actions';
    let resolve; const promise = new Promise(done => {resolve = done;}), origin = document.activeElement;
    const finish = value => {if (confirmation?.promise !== promise) return; confirmation = null; box.remove(); if (origin?.isConnected) origin.focus(); resolve(value);};
    const cancel = button('취소', 'research-business-cancel', () => finish(false)), accept = button('확인', 'research-business-confirm', () => finish(true));
    listen(box, 'keydown', event => {
      if (event.key === 'Escape') {event.preventDefault(); event.stopPropagation(); finish(false);}
      else if (event.key === 'Tab' && event.shiftKey && document.activeElement === cancel) {event.preventDefault(); accept.focus();}
      else if (event.key === 'Tab' && !event.shiftKey && document.activeElement === accept) {event.preventDefault(); cancel.focus();}
    });
    actions.append(cancel, accept); box.append(text, actions);
    const target = confirmationContainer?.ownerDocument === document && confirmationContainer.isConnected ? confirmationContainer : root;
    target.prepend(box); confirmation = {promise, finish}; cancel.focus(); return promise;
  };

  dispose.ready = (async () => {
    const [module, regions] = await Promise.all([load('bridge/business-directory.mjs'), load('web/region-reference.mjs')]);
    if (!alive()) return false;
    sourceIdentity = module.BUSINESS_SOURCE_IDENTITY; root.innerHTML = module.BUSINESS_PANEL_MARKUP;
    const ids = new Map();
    for (const element of root.querySelectorAll('[id]')) {
      const original = element.id; element.dataset.businessRef = original; element.id = `research-business-${instance}-${original}`; ids.set(original, element.id);
    }
    for (const element of root.querySelectorAll('[for],[aria-labelledby],[aria-describedby],[aria-controls]'))
      for (const attribute of ['for', 'aria-labelledby', 'aria-describedby', 'aria-controls']) if (element.hasAttribute(attribute))
        element.setAttribute(attribute, element.getAttribute(attribute).split(' ').map(value => ids.get(value) ?? value).join(' '));
    const $ = id => root.querySelector('[data-business-ref="' + id + '"]'), form = $('business-form');
    const names = ['name', 'road', 'postal', 'detail', 'contactName', 'contactPhone', 'storePhone', 'email', 'dropoff'];
    let logo='',editingId;
    const holder=document.createElement('div');
    if(body)$('business-title').after(holder);
    const scope=adapter.context?.actor?.id||adapter.context?.id||(adapter.fixture?'sample':instance);
    const logoKey=id=>'order:store-logo:'+scope+':'+id;
    const readLogo=id=>{try{return window.sessionStorage.getItem(logoKey(id))||'';}catch{return '';}};
    const phones = new Map();
    for (const name of ['contactPhone', 'storePhone']) {
      const input = $('business-' + name); input.setAttribute('aria-label', input.closest('label').firstElementChild.textContent);
      const control = services.mountPhone(input, {required: false}); phones.set(name, control); owned.add(control);
    }
    const email = services.mountEmail($('business-email'), {autoValidate: false}); owned.add(email);
    const query = $('business-road'), postal = $('business-postal'); postal.readOnly = true;
    const tools = document.createElement('div'); tools.className = 'business-tools';
    const results = document.createElement('div'); results.className = 'research-address-results';
    const addressError = document.createElement('p'); addressError.className = 'field-help'; addressError.setAttribute('role', 'status'); addressError.hidden = true;
    query.closest('label').after(tools, results, addressError);
    const address = services.mountAddress({query, road: query, postal, detail: $('business-detail'), dropoff: $('business-dropoff'), results, error: addressError}, {required: false});
    owned.add(address);
    tools.append(button('주소 검색', 'research-business-address-search', () => address.search()), button('주소 지우기', 'research-business-address-clear', () => address.clear()));
    const get = name => phones.has(name) ? phones.get(name).get() : name === 'email' ? email.get() : $('business-' + name).value;
    if(body)folders=mountBusinessFolders({root,$,form,adapter,signal:controller.signal,alive,readLogo});
    const scoped={...adapter};
    scoped.roleRequest=async(path,data,...args)=>{
      const snapshot=logo;
      const result=await adapter.roleRequest(path,data,...args);
      if(body&&path==='/businesses'&&data?.id&&data.id===editingId&&result?.id===editingId){
        try{if(snapshot&&!data.deleted)window.sessionStorage.setItem(logoKey(data.id),snapshot);else window.sessionStorage.removeItem(logoKey(data.id));}
        catch{$('business-status').textContent='이 기기에 로고를 저장할 수 없어요.';}
      }
      return result;
    };
    const fingerprint = ({regions = false} = {}) => JSON.stringify({fields: Object.fromEntries(names.map(name => [name, get(name).trim()])),
      logo,address: address.get(), ...(folders ? {folder:folders.value()} : {}), ...(regions ? {regions: [$('region-root').value, $('region-leaf').value]} : {})});
    let baseline = fingerprint();
    const fieldBridge = {
      get,
      directory:rows=>folders?.paint(rows),
      restore(profile,id) {
        editingId=id;logo=body?readLogo(id):'';
        if(body)window.ORDER_AVATAR_PICKER?.(holder,{src:logo,label:'사업장 로고',signal:controller.signal,onChange:value=>{if(id===editingId)logo=value;}});
        if (!alive()) return;
        for (const name of names) if (!phones.has(name) && name !== 'email') $('business-' + name).value = profile[name] ?? '';
        for (const [name, phone] of phones) phone.set(profile[name] ?? '');
        folders?.restore(profile);
        if(body&&bindMenu)window.queueMicrotask(()=>{if(alive())for(const select of form.querySelectorAll('select'))select.dispatchEvent(new window.Event('change'));});
        email.set(profile.email ?? '', {validate: false}); address.set(profile); baseline = fingerprint();
        for (const input of form.querySelectorAll('input')) U?.syncField?.(input);
      },
      reconcileAddress(profile) {
        const selected = address.get(), manualRegion = profile.region;
        if(folders) {
          if(folders.value())profile.folder=folders.value();
          else delete profile.folder;
        }
        Object.assign(profile, selected); profile.region = manualRegion || selected.region;
      },
      // An autofill or direct edit can arrive while the initial directory
      // read is pending. Visibility is not a reliable test for draft changes.
      dirty: () => fingerprint() !== baseline,
      validating(value) {if (alive()) form.setAttribute('aria-busy', String(value));},
      async validate({deleted, signal: requestSignal}) {
        if (!alive() || requestSignal?.aborted) return {ok: false};
        if (deleted) return {ok: true};
        if(folders&&!folders.validate())return {ok:false,message:'새 폴더 이름을 확인해 주세요.'};
        for (const phone of phones.values()) {
          const result = phone.commit();
          if (!result.ok) {phone.input.focus(); return {ok: false, message: '전화번호를 확인해 주세요.'};}
        }
        const hasAddress = [query.value, postal.value, $('business-detail').value, $('business-dropoff').value].some(value => value.trim());
        if (hasAddress && !address.commit().ok) {query.focus(); return {ok: false, message: '검색 결과에서 사업장 주소를 선택해 주세요.'};}
        const before = fingerprint({regions: true});
        if (email.get()) {
          const result = await email.validate({signal: requestSignal});
          if (!alive() || requestSignal?.aborted) return {ok: false};
          if (!result.valid) {email.input.focus(); return {ok: false, message: email.error() || '이메일을 확인해 주세요.'};}
        }
        const current = () => alive() && !requestSignal?.aborted && before === fingerprint({regions: true}) &&
          [...phones.values()].every(phone => phone.read().valid) && (!hasAddress || address.read().valid) &&
          !email.read().composing && (!email.get() || !!email.proof());
        return current() ? {ok: true} : {ok: false, message: '확인 중 입력이 바뀌었습니다. 현재 내용을 다시 확인해 주세요.'};
      }
    };
    const presentation=body?module.prepareBusinessBody(root,()=>runtime?.cancelEdit()):{};
    runtime = module.bootResearchBusinessDirectory(() => {}, regions, {root, adapter:scoped, signal: controller.signal, ask: confirm, fieldBridge, ...presentation});
    shared = U?.sharedMount?.(root, {mode: 'product', reduced: () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false});
    // Membership data is read from the same adapter; directory saves do not
    // create membership, identity verification or commercial permissions.
    if (push || onNavigate) adapter.roleRequest('/account', null, controller.signal).then(account => {
      if (!alive() || !account.members?.length) return;
      const navigation = document.createElement('div'); navigation.className = 'mf-actions';
      navigation.append(button('구성원과 권한', 'research-business-members', () => {
        if (push) push('manage.business.members', '구성원과 권한'); else onNavigate?.('store-settings', 'members');
      })); if(body)presentation.section.querySelector('.business-tools').append(navigation.firstElementChild);else root.prepend(navigation);
    }).catch(() => {});
    await runtime.ready;
    if (!alive()) return false;
    if(body&&bindMenu){
      for(const [i,select] of [...root.querySelectorAll('select')].entries()){
        const hidden=select.hidden;
        const release=mountToolbarSelect(select,bindMenu,'site-choice-'+instance+'-'+i);
        const host=select.closest('.order-toolbar-field');host.hidden=hidden;
        const sync=()=>select.dispatchEvent(new window.Event('change'));
        const watch=new window.MutationObserver(sync);watch.observe(select,{childList:true});
        cleanup.push(()=>{watch.disconnect();release();});
      }
    }
    if(body&&initialState==='unverified')$('business-status').textContent='사업자 정보를 확인하면 매장에 구성원을 초대할 수 있어요.';
    if (initialState === 'add') $('business-add').click();
    else if (['modify','edit',...(body?[]:['detail'])].includes(initialState)) {
      const selected = typeof businessId === 'string' ? [...$('business-list').querySelectorAll('[data-business-id]')].find(button => button.dataset.businessId === businessId) : null;
      if (selected) {
        selected.click();
        if(body&&initialState==='edit')$('business-title').textContent='사업장 정보';
        if(body)for(const select of form.querySelectorAll('select'))select.dispatchEvent(new window.Event('change'));
      }
      else $('business-status').textContent = businessId ? '선택한 사업장을 찾지 못했어요. 목록에서 다시 선택해 주세요.' : '목록에서 확인하거나 수정할 사업장을 선택해 주세요.';
    }
    return alive();
  })().catch(() => {
    if (alive()) {loading.textContent = '사업장을 불러오지 못했어요. 다시 시도해 주세요.'; root.append(loading);} return false;
  });
  return dispose;
}

// Membership lives on the saved-business revision, so it has the existing
// actor boundary, conflict guard and replay key. A folder starts with its
// first site and disappears when its last site is moved or removed.
function mountBusinessFolders({root,$,form,adapter,signal,alive,readLogo}){
  const doc=root.ownerDocument,section=root.querySelector('.business-layout aside');
  const list=$('business-list'),tools=section.querySelector('.business-tools'),status=$('business-status');
  const el=(tag,cls,text)=>{
    const node=doc.createElement(tag);if(cls)node.className=cls;if(text)node.textContent=text;
    return node;
  };
  const opt=(value,text)=>{const node=el('option','',text);node.value=value;return node;};
  const button=(label,cls='btn secondary')=>{const node=el('button',cls,label);node.type='button';return node;};
  const control=(node,label)=>{node.setAttribute('aria-label',label);return node;};
  const nameOf=row=>row?.profile.folder||'';
  const normalize=text=>text.trim().normalize('NFC');
  const legal=value=>value.length>0&&value.length<=40&&!['.','..'].includes(value)&&!/[\u0000-\u001f\u007f/\\]/.test(value);
  let records=[],waiting=false,sourceButton=null,attempt=null;
  const options=rows=>['',...new Set(rows.map(nameOf).filter(Boolean))];
  function folderField(id){
    const wrap=el('div','directory-field');
    const select=control(el('select'),'저장 폴더');
    const input=control(el('input'),'새 폴더 이름');
    select.dataset.folderSelect=id;input.dataset.folderName=id;
    input.maxLength=40;input.placeholder='새 폴더 이름';input.autocomplete='off';
    const selectFolder=value=>{
      select.value=value;input.hidden=value!=='+';
      if(input.hidden)input.value='';
    };
    select.addEventListener('change',()=>{selectFolder(select.value);if(!input.hidden)input.focus();});
    wrap.append(select,input);
    const restore=(folder='',adding=false)=>{
      const names=options(records);
      if(folder&&!names.includes(folder))names.push(folder);
      select.replaceChildren(...names.map(name=>opt('f:'+name,name||'미분류')),opt('+','＋ 새 폴더 만들기'));
      input.value='';selectFolder(adding?'+':'f:'+folder);
    };
    const value=()=>select.value==='+'?normalize(input.value):select.value.slice(2);
    const validate=()=>{
      if(select.value!=='+')return true;
      if(!legal(value())||records.some(row=>nameOf(row)===value())){input.focus();return false;}
      return true;
    };
    restore();
    return {wrap,select,input,restore,value,validate};
  }
  const field=folderField('edit'),fieldLabel=el('div','directory-field-label','저장 폴더');
  $('business-title').after(fieldLabel,field.wrap);
  const filter=control(el('select','directory-filter'),'사업장 폴더 필터');
  const create=button('새 폴더');create.dataset.folderCreate='';
  const bar=el('div','directory-bar');bar.append(filter,create);
  const move=el('div','directory-move');move.hidden=true;
  const title=el('h2'),which=control(el('select'),'이동할 사업장'),dest=folderField('move');
  const hint=el('p','directory-hint','폴더에 담을 첫 사업장을 선택해 주세요.');
  const cancel=button('취소'),save=button('이동','btn primary'),actions=el('div','business-tools');
  actions.append(cancel,save);
  move.append(title,hint,which,el('div','directory-field-label','이동할 폴더'),dest.wrap,actions);
  list.before(bar,move);
  function filtered(){
    for(const row of list.querySelectorAll('[data-folder-row]'))row.hidden=filter.value!=='*'&&filter.value!=='f:'+row.dataset.folderRow;
  }
  filter.onchange=filtered;
  function close(){
    move.hidden=true;tools.hidden=bar.hidden=list.hidden=false;
    if(sourceButton?.isConnected)sourceButton.focus();else filter.focus();
    sourceButton=null;attempt=null;
  }
  function open(record,trigger){
    if(waiting||!alive())return;
    if(!records.length){
      $('business-add').click();
      if(!form.hidden){field.restore('',true);field.input.focus();}
      return;
    }
    status.textContent='';attempt=null;sourceButton=trigger;
    title.textContent=record?'사업장 이동':'새 폴더 만들기';
    save.textContent=record?'이동':'만들고 이동';
    hint.hidden=!!record;
    which.replaceChildren(...records.map(row=>opt(row.id,(nameOf(row)||'미분류')+' / '+row.profile.name)));
    which.value=record?.id||records.find(r=>filter.value==='f:'+nameOf(r))?.id||records[0].id;
    dest.restore(nameOf(record),!record);const menu=dest.select.closest('.order-toolbar-field');if(menu)menu.hidden=!record;else dest.select.hidden=!record;
    tools.hidden=bar.hidden=list.hidden=true;move.hidden=false;
    if(record)dest.select.focus();else dest.input.focus();
  }
  create.onclick=()=>open(null,create);
  cancel.onclick=()=>{if(!waiting){close();status.textContent='';}};
  move.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();cancel.click();}
    if(event.key==='Enter'&&event.target===dest.input){event.preventDefault();save.click();}
  });
  save.onclick=async()=>{
    if(!alive()||waiting||move.hidden)return;
    const row=records.find(item=>item.id===which.value);
    if(!row||!dest.validate()){status.textContent='사용할 폴더 이름을 입력해 주세요.';return;}
    const folder=dest.value();
    if(dest.select.value==='+'&&records.some(item=>nameOf(item)===folder)){status.textContent='이미 같은 이름의 폴더가 있습니다.';dest.input.focus();return;}
    if(nameOf(row)===folder){status.textContent='이미 이 폴더에 있는 사업장입니다.';return;}
    const profile={...row.profile};
    if(folder)profile.folder=folder;else delete profile.folder;
    const data={id:row.id,expectedRevision:row.revision,deleted:false,profile};
    const key=JSON.stringify(data);
    if(attempt?.key!==key)attempt={key,body:{...data,requestKey:doc.defaultView.crypto.randomUUID()}};
    const controls=[which,dest.select,dest.input,cancel,save];
    waiting=true;controls.forEach(node=>node.disabled=true);status.textContent='이동 중입니다.';
    try{
      const result=await adapter.roleRequest('/businesses',attempt.body,signal);
      if(!alive())return;
      if(result.id!==row.id||result.revision!==row.revision+1)throw Error('SAVE_PENDING');
      // Reload through the original controller. It owns the revision backing
      // the next edit, including the latest version after a folder move.
      await $('business-refresh').onclick();
      if(alive()&&records.some(r=>r.id===row.id&&r.revision===result.revision&&nameOf(r)===folder)){
        close();filter.value=folder?'f:'+folder:'*';filtered();
        status.textContent=row.profile.name+' 사업장을 '+(folder||'미분류')+'로 이동했습니다.';
        filter.focus();
      }else if(alive()){
        status.textContent='저장 후 목록을 확인하지 못했습니다. 다시 시도해 주세요.';
      }
    }catch(error){
      if(alive())status.textContent=error.status===409||error.message==='REVISION_CONFLICT'
        ?'다른 창에서 사업장을 수정했습니다. 취소한 뒤 목록을 새로고침해 주세요.'
        :'이동 결과를 확인하지 못했습니다. 다시 시도해 주세요.';
    }finally{waiting=false;if(alive())controls.forEach(node=>node.disabled=false);}
  };
  const paint=rows=>{
    records=rows;
    const previous=filter.value;
    const groups=options(records).map(name=>[name,records.filter(row=>nameOf(row)===name).length]).filter(([,n])=>n);
    filter.replaceChildren(opt('*','전체 폴더 ('+records.length+')'),...groups.map(([name,n])=>opt('f:'+name,(name||'미분류')+' ('+n+')')));
    if([...filter.options].some(o=>o.value===previous))filter.value=previous;
    if(!records.length){
      list.replaceChildren();
      const empty=el('div','store-empty');empty.append(el('strong','','아직 등록한 사업장이 없어요'),el('p','','매장 주소를 저장하면 다음 견적부터 바로 선택할 수 있어요.'));
      list.append(empty);bar.hidden=true;
    }else if(move.hidden)bar.hidden=false;
    const buttons=list.querySelectorAll('[data-business-id]');
    const byId=new Map(records.map(r=>[r.id,r]));
    for(const card of buttons){
      const record=byId.get(card.dataset.businessId);
      if(!record)continue;
      const row=el('div','directory-item');row.dataset.folderRow=nameOf(record);
      const path=el('span','directory-location',nameOf(record)||'미분류');
      const action=button('이동','directory-move-action');action.setAttribute('aria-label',record.profile.name+' 폴더 이동');
      action.onclick=()=>open(record,action);
      const mark=el('span','site-sign',record.profile.name.trim()[0]||'O');
      const image=readLogo(record.id);
      if(/^data:image\/jpeg;base64,/.test(image)){const img=el('img');img.src=image;img.alt='';mark.replaceChildren(img);}
      mark.setAttribute('aria-hidden','true');card.before(row);card.prepend(mark,path);row.append(card,action);
    }
    filtered();
    // Rerender the list only. A refresh must not reset the editor or its
    // selected folder. The original edit() transaction restores its fields.
    if(!form.hidden&&filter.value!=='*'&&filter.value!=='f:'+field.value()){filter.value='*';filtered();}
  };
  return {paint,restore:profile=>field.restore(profile.folder||(filter.value!=='*'&&!profile.name?filter.value.slice(2):'')),
    value:field.value,validate:field.validate,pending:()=>waiting,dirty:()=>!move.hidden&&!waiting};
}
