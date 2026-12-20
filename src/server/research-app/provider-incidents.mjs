// Only an authorized QA owner can post a provider failure or read aggregates.
// Do not transmit form values, provider responses, URLs or customer identifiers.
const providers={naver:'네이버',kakao:'카카오',google:'Google'};
const path='/api/ia/r3-qa/provider-incidents';
const options={credentials:'same-origin',cache:'no-store'};
const eligible=(provider,purpose)=>Object.hasOwn(providers,provider)&&['signup','login'].includes(purpose);
export function createProviderIncidents(win){
  const pending=new Set();
  async function send(provider,purpose){
    const session=await win.fetch('/api/ia/auth/me',options);
    if(!session.ok)return;
    const {role,csrf}=await session.json();
    if(role!=='OWNER'||!csrf)return;
    await win.fetch(path,{...options,method:'POST',keepalive:true,headers:{'Content-Type':'application/json','X-IA-CSRF':csrf},
      body:JSON.stringify({requestKey:win.crypto.randomUUID(),provider,purpose})});
  }
  function report(provider,purpose){
    if(!eligible(provider,purpose))return;
    // Logging is independent of the customer dialog, including offline failures.
    const request=send(provider,purpose).catch(()=>{}).finally(()=>pending.delete(request));
    pending.add(request);
  }
  function mount(page,loading=false){
    const grid=page.querySelector('[data-module=admin-overview] .qa-widget-grid');
    if(!grid)return;
    const doc=page.ownerDocument,box=doc.createElement('section'),title=doc.createElement('h2'),refresh=doc.createElement('button');
    const heading=doc.createElement('div'),caption=doc.createElement('p'),rows=doc.createElement('div'),controller=new win.AbortController();
    box.className='surface provider-incidents';box.setAttribute('aria-label','간편 로그인 긴급 오류');
    title.textContent='긴급 오류 · 간편 로그인';refresh.type='button';refresh.textContent='새로고침';refresh.className='btn text';
    caption.setAttribute('role','status');
    heading.append(title,refresh);box.append(heading,caption,rows);
    const header=page.querySelector('.qa-admin-heading');
    if(header)header.after(box);else grid.before(box);
    // Let the real admin skeleton measure the same header and status block.
    // The pending review state must not start a second incident query.
    if(loading){
      refresh.disabled=true;
      caption.textContent='최근 24시간의 오류를 확인하고 있어요.';
      return;
    }
    async function load(){
      if(refresh.disabled)return;
      refresh.disabled=true;caption.textContent='최근 24시간의 오류를 확인하고 있어요.';
      try{
        await Promise.all([...pending]);
        const response=await win.fetch(path,{...options,signal:controller.signal});
        if(!response.ok)throw Error();
        const {items}=await response.json();
        if(!Array.isArray(items)||items.some(row=>!eligible(row.provider,row.purpose)||!Number.isSafeInteger(row.count)||!Number.isFinite(row.at)))throw Error();
        rows.replaceChildren();
        caption.textContent=items.length?'최근 24시간 · 접수 횟수와 마지막 발생 시각':'최근 24시간에 접수된 오류가 없어요.';
        for(const row of items){
          const line=doc.createElement('div'),label=doc.createElement('strong'),time=doc.createElement('time');
          const when=new Date(row.at);
          label.textContent=providers[row.provider]+' '+(row.purpose==='signup'?'회원가입':'로그인')+' · '+row.count+'회';
          time.dateTime=when.toISOString();
          time.textContent=when.toLocaleString('ko-KR',{timeZone:'Asia/Seoul',hour12:false})+' KST';
          line.append(label,time);rows.append(line);
        }
      }catch{
        if(!controller.signal.aborted){rows.replaceChildren();caption.textContent='긴급 오류를 불러오지 못했어요. 다시 시도해 주세요.';}
      }finally{refresh.disabled=false;}
    }
    refresh.addEventListener('click',load,{signal:controller.signal});load();
    return ()=>controller.abort();
  }
  return {report,mount};
}
