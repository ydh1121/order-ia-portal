import {mountBusinessDirectory,openBusinessRecord} from '../order-engine/browser/business-directory.mjs';
import {mountToolbarSelect} from './toolbar-select.mjs';
const ASSET_PREFIX = '/ia/research-assets/';
let sequence = 0;

/** Existing business directory, with regular field controllers at its I/O
 * boundary. The same adapter supplies this panel and the Q3 saved picker. */
export function mountResearchBusinessPanel({container, adapter, services, signal, push, onNavigate, ask, loadModule, initialState = 'list', businessId, bindMenu, body = false} = {}) {
  if (!container?.ownerDocument || typeof adapter?.roleRequest !== 'function' || !services) throw TypeError('RESEARCH_BUSINESS_CONTEXT');
  const document = container.ownerDocument, window = document.defaultView, U = window.QAUI;
  const controller = new window.AbortController(), cleanup = [], instance = ++sequence;
  let disposed = false, runtime = null, shared = null, sourceIdentity = null;
  const root = document.createElement('div'); root.className = 'product-panel-body research-business-panel'+(body?' mgmt-business':'');
  const loading = document.createElement('p'); loading.setAttribute('role', 'status'); loading.textContent = '사업장을 불러오는 중이에요.'; root.append(loading);
  const alive = () => !disposed && !controller.signal.aborted && root.parentNode === container;
  function dispose() {
    if (disposed) return; disposed = true; controller.abort(); signal?.removeEventListener('abort', dispose);
    runtime?.dispose();
    services.releaseWithin?.(root); for (const fn of cleanup) fn(); shared?.();
    if (root.parentNode === container) root.remove();
  }
  dispose.dirty = () => !disposed && !!runtime?.dirty(); dispose.pending = () => !disposed && !!runtime?.pending();
  dispose.beforeLeave = async (context = {}) => {
    if (disposed) return true;
    if (dispose.pending()) {root.querySelector('[data-business-ref="business-status"]').textContent = '저장 결과를 확인한 뒤 화면을 닫아 주세요.'; return false;}
    if (!dispose.dirty()) return true;
    const accepted = await runtime.ask('저장하지 않은 사업장 입력을 닫을까요?', context.confirmationContainer);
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
  const prepareFields=({$,form,mountFolders})=>{
    let logo='',editingId;
    const holder=document.createElement('div');
    if(body)$('business-title').after(holder);
    const scope=adapter.context?.actor?.id||adapter.context?.id||(adapter.fixture?'sample':instance);
    const logoKey=id=>'order:store-logo:'+scope+':'+id;
    const readLogo=id=>{try{return window.sessionStorage.getItem(logoKey(id))||'';}catch{return '';}};
    if(body)mountFolders((mark,id)=>{
      const image=readLogo(id);
      if(/^data:image\/jpeg;base64,/.test(image)){const img=document.createElement('img');img.src=image;img.alt='';mark.replaceChildren(img);}
    });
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
    return {adapter:scoped,button,confirmActions:['research-business-cancel','research-business-confirm'],readLogo:()=>logo,
      onRestore(id){
        editingId=id;logo=body?readLogo(id):'';
        if(body)window.ORDER_AVATAR_PICKER?.(holder,{src:logo,label:'사업장 로고',signal:controller.signal,onChange:value=>{if(id===editingId)logo=value;}});
      },
      syncFields(){
        if(body&&bindMenu)window.queueMicrotask(()=>{if(alive())for(const select of form.querySelectorAll('select'))select.dispatchEvent(new window.Event('change'));});
        for (const input of form.querySelectorAll('input')) U?.syncField?.(input);
      }
    };
  };

  dispose.ready = (async () => {
    const [module, regions] = await Promise.all([load('bridge/business-directory.mjs'), load('web/region-reference.mjs')]);
    if (!alive()) return false;
    sourceIdentity = module.BUSINESS_SOURCE_IDENTITY;
    runtime=mountBusinessDirectory({root,adapter,regions,services,body,instance,signal:controller.signal,ask,prepareFields,
      markup:module.BUSINESS_PANEL_MARKUP,boot:module.bootResearchBusinessDirectory});
    const {$,form,section}=runtime;
    shared = U?.sharedMount?.(root, {mode: 'product', reduced: () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false});
    // Membership data is read from the same adapter; directory saves do not
    // create membership, identity verification or commercial permissions.
    if (push || onNavigate) adapter.roleRequest('/account', null, controller.signal).then(account => {
      if (!alive() || !account.members?.length) return;
      const navigation = document.createElement('div'); navigation.className = 'mf-actions';
      navigation.append(button('구성원과 권한', 'research-business-members', () => {
        if (push) push('manage.business.members', '구성원과 권한'); else onNavigate?.('store-settings', 'members');
      })); if(body)section.querySelector('.business-tools').append(navigation.firstElementChild);else root.prepend(navigation);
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
    openBusinessRecord({$,form,businessId,initialState,body});
    return alive();
  })().catch(() => {
    if (alive()) {loading.textContent = '사업장을 불러오지 못했어요. 다시 시도해 주세요.'; root.append(loading);} return false;
  });
  return dispose;
}
