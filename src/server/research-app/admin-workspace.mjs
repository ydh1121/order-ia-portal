import {adminStyle} from './admin-style.mjs';
import {mountAdminComparison} from './admin-comparison.mjs';
import {mountAdminRecords} from './admin-records.mjs';

// The route is explicit even where two pages share a title. Never select
// the first state in a build's catalogue (it can be loading or denied).
export const adminSections = [
  ['운영', [
    ['admin-overview','normal','운영 현황'],['admin-analytics','normal','이용·거래 성과'],
    ['admin-analytics','business-sales','사업장 매출'],['admin-analytics','campaign-sales','공동구매 매출'],
    ['admin-campaigns','normal','공동구매 실적 심사'],['admin-support','list','상담·분쟁']
  ]],
  ['사업장·공급처', [
    ['admin-business-review','queue','매장 신청 심사'],['admin-evidence','list','사업장 서류 검토'],
    ['admin-buyers','list','매장·사업자 관리'],['admin-supplier-review','queue','공급 농가 심사'],
    ['admin-suppliers','list','농가·선별장 관리'],['admin-facilities','list','생산·출고지역']
  ]],
  ['상품·공급', [
    ['admin-catalog','list','계란 상품 규격'],['admin-feed-review','queue','사료·제품 정보 심사'],
    ['admin-zones','list','배송 가능 지역·요일'],['admin-capacity','week','공급 물량 관리'],
    ['admin-contracts','list','농가 계약·수수료']
  ]],
  ['가격·견적', [
    ['admin-quotes','list','견적 관리'],['price-workspace','costs','단가표'],['admin-offers','list','농가 제안가격 확인'],
    ['admin-price-approval','list','견적용 가격 승인'],['admin-simulation','normal','최저가 선택 결과'],
    ['admin-negotiations','list','네고·구매증빙 심사']
  ]],
  ['주문·정산', [
    ['admin-orders','list','주문·정기 발주'],['admin-payments','list','입금 확인'],
    ['admin-shipments','list','출고·반품·파손'],['admin-documents','list','계산서·구매증빙'],
    ['admin-settlements','summary','수수료·거래 정산'],['admin-billing','draft','정산 관리'],
    ['receipt','before','영수증'],['admin-revenue-rules','settings','수익 배분·레퍼럴']
  ]],
  ['관리', [
    ['admin-team','list','운영자 계정'],['admin-audit','list','접속·보안 기록'],
    ['admin-policy','normal','운영 정책'],['member-email-templates','welcome','회원 이메일 양식'],
    ['admin-icon-library','list','아이콘 사용처'],['admin-access','normal','관리자 로그인']
  ]]
];
const links=adminSections.flatMap(([,items])=>items);
const entry=screen=>links.find(link=>link[0]===screen);
const clean=value=>value.toLocaleLowerCase().replace(/\s/g,'');
const actionOf=button=>button?.dataset.action||button?.dataset.qaAction;
const svgIcon='<svg aria-hidden="true" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="2" y="2" width="6" height="6" rx="1.5"/><rect x="12" y="2" width="6" height="6" rx="1.5"/><rect x="2" y="12" width="6" height="6" rx="1.5"/><rect x="12" y="12" width="6" height="6" rx="1.5"/></svg>';

// Deliberately scoped to one mounted application. Fixture edits never enter
// localStorage, the URL, an account API or the review record store.
export function createAdminWorkspace(){
  const sessions=new WeakMap();
  function mount(page,route,{adapter,navigate,notify,scenario}){
    const {screen,state}=route,home=entry(screen);
    if(!home)return;
    // The receipt screen is shared with suppliers. Its document controller
    // owns access checks. Operator navigation is not a customer control.
    if(screen==='receipt'&&!(adapter.context?.actor?.authenticated===true&&adapter.context?.persona==='operator'))return;
    const doc=page.ownerDocument,win=doc.defaultView,life=new win.AbortController();
    const one=selector=>page.querySelector(selector),all=selector=>Array.from(page.querySelectorAll(selector));
    const on=(el,event,fn,capture=false)=>el?.addEventListener(event,fn,{signal:life.signal,capture});
    const element=(tag,text,cls)=>{
      const el=doc.createElement(tag);
      if(cls)el.className=cls;
      if(text!==undefined)el.textContent=text;
      return el;
    };
    const button=(label,fn)=>{
      const b=element('button',label,'aw-button');b.type='button';
      on(b,'click',e=>{e.preventDefault();e.stopPropagation();fn();});return b;
    };
    const stop=e=>{e.preventDefault();e.stopImmediatePropagation();};
    let leaving=false;
    async function go(to=screen,next=entry(to)?.[1],options){
      if(leaving||life.signal.aborted||!next)return;
      leaving=true;
      try{await navigate({screen:to,state:next},options);}
      catch{if(!life.signal.aborted)notify('화면을 열지 못했어요. 다시 시도해 주세요.');}
      finally{leaving=false;}
    }
    page.dataset.adminWorkspace=screen;
    const style=element('style',adminStyle);
    if(adapter.context?.persona==='operator')style.textContent+='#order-single > .research-quick{display:none!important}';
    doc.head.append(style);
    const main=one('.qa-admin-main,.ops-workspace')||page;
    if(main.classList.contains('qa-admin-main')){
      const body=element('div',undefined,'aw-body');
      body.append(...main.childNodes);main.append(body);
    }
    let openDialog=null;
    function dialog(title,opener){
      openDialog?.close();
      const el=element('dialog',undefined,'aw-dialog'),header=element('header'),close=button('닫기',()=>el.close());
      el.setAttribute('aria-label',title);
      header.append(element('h2',title),close);el.append(header);page.append(el);
      on(el,'close',()=>{el.remove();if(openDialog===el){openDialog=null;if(opener?.isConnected)opener.focus({preventScroll:true});}});
      on(el,'click',event=>{
        if(event.target!==el)return;
        const r=el.getBoundingClientRect();
        if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)el.close();
      });
      openDialog=el;el.showModal();return el;
    }
    function sitemap(){
      const el=dialog('관리자 메뉴',menu),search=element('input'),grid=element('div',undefined,'aw-grid');
      search.type='search';search.placeholder='업무나 화면 이름으로 검색';search.setAttribute('aria-label','관리자 메뉴 검색');
      const empty=element('p','일치하는 메뉴가 없어요.','aw-empty');empty.hidden=true;
      el.append(search,grid,empty);
      for(const [group,items] of adminSections){
        const section=element('section');section.append(element('h3',group));grid.append(section);
        for(const [target,next,label] of items){
          const b=button(label,()=>{el.close();go(target,next);});
          b.className='';b.dataset.adminLink=target;b.dataset.adminState=next;
          if(target===screen&&(screen!=='admin-analytics'||next===state))b.setAttribute('aria-current','page');
          section.append(b);
        }
      }
      const matches=()=>Array.from(grid.querySelectorAll('button:not([hidden])'));
      on(search,'input',()=>{
        const term=clean(search.value);
        for(const section of grid.children){
          for(const b of section.querySelectorAll('button'))b.hidden=!clean(section.firstChild.textContent+b.textContent).includes(term);
          section.hidden=!section.querySelector('button:not([hidden])');
        }
        empty.hidden=Boolean(matches().length);
      });
      on(el,'keydown',e=>{
        if(e.isComposing)return;
        const choices=matches(),i=choices.indexOf(e.target);
        if(e.key==='Enter'&&e.target===search){stop(e);choices[0]?.click();}
        if(['ArrowUp','ArrowDown'].includes(e.key)&&choices.length){
          stop(e);const delta=e.key==='ArrowDown'?1:-1;
          choices[i<0?(delta>0?0:choices.length-1):(i+delta+choices.length)%choices.length].focus();
        }
      });
      search.focus();
    }
    const bar=element('nav',undefined,'aw-bar'),menu=button('전체 메뉴',sitemap);
    menu.insertAdjacentHTML('afterbegin',svgIcon);menu.setAttribute('aria-haspopup','dialog');
    bar.setAttribute('aria-label','관리자 경로');
    bar.append(menu,element('span',links.find(([id,s])=>id===screen&&s===state)?.[2]||home[2]));
    if(state!==home[1])bar.append(button(['normal','draft','before','settings'].includes(home[1])?'처음으로':'목록으로',()=>go()));
    else if(screen!=='admin-overview')bar.append(button('운영 현황',()=>go('admin-overview')));
    if(screen!=='admin-access')main.prepend(bar);
    const brand=one('.qa-admin-brand,.ops-side-brand'),toggle=one('.qa-sidebar-toggle,.ops-collapse');
    if(brand&&toggle)brand.append(toggle);
    const sidebar=one('nav[aria-label="관리자 메뉴"]');
    for(const b of sidebar?.querySelectorAll('button[data-op-route],button[data-target]')||[]){
      const target=b.dataset.opRoute||b.dataset.target;
      if(target===screen)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
      b.title=entry(target)?.[2]||b.textContent.trim();
    }
    on(page,'click',event=>{
      const b=event.target.closest('button');if(!b||b.disabled)return;
      const to=b.dataset.opRoute||b.dataset.qaGo||(actionOf(b)==='admin-route'?b.dataset.target:null);
      if(to&&entry(to)){
        stop(event);go(to,b.dataset.qaState||b.dataset.opNext||entry(to)[1]);
      }
    },true);
    const fixture=Boolean(adapter?.fixture);
    if(fixture&&!sessions.has(adapter))sessions.set(adapter,new Map());
    if(screen==='admin-overview'&&state==='error'){
      const title=one('.qa-state-message h2');
      if(title)title.textContent='운영 현황을 불러오지 못했어요';
    }
    if(screen==='admin-simulation'&&state==='error'){
      one('.ops-error-state button')?.before(element('p','비교 조건을 불러오지 못했어요. 다시 시도해 주세요.'));
    }
    if(screen==='admin-billing'&&state==='draft'){
      // Keep the single live status near the controls that trigger it.
      const status=one('.wf-panel>.wf-status');
      if(status)one('.wf-form>.wf-actions')?.before(status);
    }
    if(screen==='admin-access'&&state==='expired'){
      const title=one('h1');
      if(title)title.textContent='로그인 시간이 만료됐어요';
    }
    if(fixture&&screen==='admin-analytics'&&one('.ops-funnel')){
      // The projected sample only includes this time window. The dashboard
      // endpoint contains sales totals, not conversion counts by period.
      const period=one('select[name=period]');
      if(period)period.closest('label')?.replaceWith(element('span',period.selectedOptions[0].textContent+' 기준','aw-period'));
      const empty=one('.ops-table-wrap .ops-filter-empty');
      if(state==='empty'&&empty&&!one('.ops-table tbody tr')){empty.textContent='해당 기간에 방문 기록이 없어요.';empty.hidden=false;}
      if(state==='partial'){
        const note=one('.ops-lock-line'),metrics=one('.ops-metrics');
        if(note&&metrics)metrics.before(note);
      }
    }
    if(!['denied','loading','error'].includes(state)){
      if(screen==='admin-simulation')mountAdminComparison({page,one,element,button,on,go,adapter,state,signal:life.signal});
      else mountAdminRecords({page,one,all,element,button,on,doc,win,dialog,stop,go,actionOf,screen,state,home,notify,
        fixture,scenario,store:fixture?sessions.get(adapter):new Map(),signal:life.signal});
    }
    return ()=>{
      life.abort();openDialog?.close();openDialog?.remove();bar.remove();style.remove();delete page.dataset.adminWorkspace;
    };
  }
  // Only an opaque, session-local handle travels with the browser entry.
  // The table may have been filtered or the original product renamed.
  const catalog=(adapter,route)=>route.screen==='admin-catalog'&&['detail','edit'].includes(route.state)
    ?sessions.get(adapter)?.get(route.screen):undefined;
  mount.catalogEntry=(adapter,route)=>{
    const row=catalog(adapter,route)?.selected;
    if(row)return row.visit??=crypto.randomUUID();
  };
  mount.restoreCatalogEntry=(adapter,route,id)=>{
    const session=catalog(adapter,route);
    const row=session&&Array.from(session.rows.values()).find(item=>item.visit===id);
    if(!row)return false;
    session.selected=row;
    return true;
  };
  return mount;
}
