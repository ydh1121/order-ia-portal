import {mountIssuedPass} from './issued-pass.mjs';
import {createOrderModeIcon} from './order-menu.mjs';

const previewLimit=3;
const units={tray:'판',pack:'팩',box:'상자',piece:'개'};
const seoul=ms=>new Date(ms+9*3600000).toISOString().slice(0,16).replaceAll('-','.').replace('T',' ');
const number=value=>value!=null&&/^\d+(?:\.\d+)?$/.test(String(value))&&Number.isFinite(Number(value))?
  Number(value).toLocaleString('ko-KR',{maximumFractionDigits:2}):'';

// Only the buyer's workspace projection may issue passes. Neither the local
// draft store nor completed orders can supply a quote or its price.
function issuedRows(source,now){
  if(!Array.isArray(source?.quotes))throw Error('QUOTE_LIST_UNAVAILABLE');
  const rows=[];
  for(const quote of source.quotes){
    const end=Date.parse(quote?.expires_at);
    if(!quote?.id||!Number.isFinite(end))continue;
    const business=source.businesses?.find(site=>site.org_id===quote.org_id&&site.site_id===quote.site_id);
    const site=business?.businessName||quote.businessName||'내 사업장';
    const items=quote.lines?.length?quote.lines:[{productName:quote.productName,quantity:quote.deliveryQty,unit:quote.unit}];
    const lines=items.map(line=>{
      const value=number(line.quantity),unit=units[line.unit];
      return {productName:line.productName||'계란 납품',quantity:value&&unit?value+unit:''};
    });
    const count=Math.max(lines.length,Number(quote.lineCount)||0);
    const product=lines[0].productName+(count>1?' 외 '+(count-1)+'개':'');
    const issued=Date.parse(quote.issued_at),expired=end<=now;
    rows.push({site,lines,product,quantity:count===1?lines[0].quantity:'',end,expired,
      issued:Number.isFinite(issued)?seoul(issued).slice(0,10):'',total:expired?'':number(quote.total)});
  }
  return rows;
}

export function mountResearchSavedQuotePanel({container,repository,readIssued,onOpenDraft,onNavigate,state='list',push,signal}={}){
  if(!container?.ownerDocument||typeof repository?.list!=='function'||typeof readIssued!=='function'||typeof onOpenDraft!=='function')throw TypeError('RESEARCH_SAVED_QUOTE_CONTEXT');
  const document=container.ownerDocument,window=document.defaultView,controller=new window.AbortController();
  const archive=state==='expired';
  const element=(tag,cls,text)=>{
    const node=document.createElement(tag);node.className=cls;if(text!=null)node.textContent=text;return node;
  };
  const button=(cls,label,fn)=>{
    const node=element('button',cls,label);node.type='button';node.dataset.obmItem='';node.onclick=fn;return node;
  };
  // The shared arrow observer mounts the same animated SVG as account rows.
  const arrow=()=>element('span','obm-chevron');
  const listLabel=archive?'만료된 오더 패스':'이용 가능한 오더 패스';
  const root=element('section','research-saved-quote-panel'),status=element('p','sq-status'),body=element('div','sq-body');
  root.dataset.draftSource='regular-stored-payload';
  status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const retry=button('sq-action','다시 불러오기',()=>{if(!busy)void refresh();});retry.hidden=true;
  root.append(body,status,retry);
  let disposed=false,busy=false,revision=0,expirationTimer;
  const dialogs=[];
  const alive=()=>!disposed&&!controller.signal.aborted&&root.parentNode===container;
  function dismiss(){
    const modal=dialogs.pop();if(modal.open)modal.close();
    modal.replaceChildren();modal.remove();
  }
  function dismissAll(){while(dialogs.length)dismiss();}
  function dispose(){
    if(disposed)return;disposed=true;revision++;window.clearTimeout(expirationTimer);
    dismissAll();controller.abort();signal?.removeEventListener('abort',dispose);root.remove();
  }
  dispose.dirty=()=>false;dispose.pending=()=>busy;
  dispose.inspect=()=>({disposed,pending:busy,source:repository.source,rows:body.querySelectorAll('[data-saved-pass]').length});
  dispose.beforeLeave=()=>!dialogs.length;
  if(signal?.aborted){disposed=true;dispose.ready=Promise.resolve(false);return dispose;}
  signal?.addEventListener('abort',dispose,{once:true});container.replaceChildren(root);
  // The ticket sits above the complete list. Closing it must preserve the
  // filter, scroll position and focus until the list itself is dismissed.
  function prepareModal(modal,opener){
    const close=()=>{
      if(dialogs.at(-1)!==modal)return;
      dismiss();if(alive()&&opener.isConnected)opener.focus({preventScroll:true});
    };
    modal.onkeydown=event=>{
      event.stopPropagation();
      if(event.key==='Escape'){event.preventDefault();close();return;}
      if(event.target.matches('input')||!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
      const items=[...modal.querySelectorAll('[data-obm-item]')].filter(el=>!el.closest('[hidden]'));
      if(!items.length)return;
      event.preventDefault();
      const index=items.indexOf(document.activeElement);
      const target=event.key==='Home'?0:event.key==='End'?items.length-1:(index+(event.key==='ArrowUp'?-1:1)+items.length)%items.length;
      items[target].focus();
    };
    modal.oncancel=event=>{event.preventDefault();close();};
    modal.onclose=close;
    modal.onclick=event=>{if(event.target===modal)close();};
    modal.onpointerdown=event=>event.stopPropagation();
    function show(content){
      modal.append(content);dialogs.push(modal);root.append(modal);modal.showModal();
    }
    return {show,close};
  }
  function openTicket(pass,opener){
    if(!alive()||busy||dialogs.at(-1)?.classList.contains('oq-dialog'))return;
    if(!pass.expired&&pass.end<=Date.now()){void refresh();return;}
    const modal=element('dialog','oq-dialog'),ticket=element('article','oq-previous-pass');
    modal.dataset.kind='previous';modal.setAttribute('aria-label',pass.site+' 오더 패스');
    const validity='견적 유효기간\n'+(pass.issued?pass.issued+' ~ ':'')+seoul(pass.end)+(pass.issued?'':'까지');
    const {show,close}=prepareModal(modal,opener);
    mountIssuedPass(document,ticket,{subject:pass.product,quantity:pass.quantity,site:pass.site,lines:pass.lines,
      validity,expired:pass.expired,amounts:pass.total?[{label:'견적 금액',value:pass.total}]:[],onClose:close});
    show(ticket);
  }
  function message(kind,title,copy,action,fn){
    root.dataset.savedState=kind;
    const box=element('div','sq-message'),icon=element('span','sq-icon');
    icon.setAttribute('aria-hidden','true');
    box.append(icon,element('strong','sq-title',title));
    if(copy)box.append(element('p','sq-copy',copy));
    if(action)box.append(button('sq-action',action,fn));
    body.append(box);
  }
  function ticketList(items){
    const list=element('ul','sq-list');list.setAttribute('aria-label',listLabel);
    for(const row of items){
      const wrap=element('li','sq-entry'),card=button('sq-ticket',null,()=>openTicket(row,card));
      card.dataset.savedPass=archive?'expired':'active';card.setAttribute('aria-haspopup','dialog');
      const stub=element('span','sq-stub'),info=element('span','sq-info');
      const until=seoul(row.end);
      stub.append(element('span','sq-date',until.slice(5,10)),element('span','sq-deadline',archive?'만료':until.slice(11)+'까지'));
      info.append(element('strong','sq-site',row.site),element('span','sq-product',[row.product,row.quantity].filter(Boolean).join(' · ')));
      if(row.total)info.append(element('strong','sq-total',row.total+'원'));
      else if(row.issued)info.append(element('span','sq-issued',row.issued+' 발급'));
      card.append(stub,info,arrow());wrap.append(card);list.append(wrap);
    }
    return list;
  }
  function openAll(items,opener){
    if(!alive()||busy||dialogs.length)return;
    const modal=element('dialog','sq-all'),content=element('section','sq-all-content');
    modal.setAttribute('aria-label',listLabel+' 전체 보기');
    const header=element('header','sq-all-header'),title=element('h2','sq-all-title',listLabel);
    title.append(element('span','sq-number',items.length+'개'));
    const {show,close}=prepareModal(modal,opener);
    header.append(title,button('sq-all-close','닫기',close));content.append(header);
    const list=ticketList(items);
    if(items.length>previewLimit){
      const input=element('input','sq-search'),none=element('p','sq-empty-search','일치하는 패스가 없어요.');
      input.type='search';input.placeholder='사업장명이나 품목 검색';input.setAttribute('aria-label',input.placeholder);
      none.hidden=true;none.setAttribute('role','status');
      const normalize=text=>text.toLowerCase().replace(/\s+/g,'');
      const keys=items.map(row=>normalize([row.site,...row.lines.map(line=>line.productName)].join(' ')));
      input.oninput=()=>{
        const query=normalize(input.value);let matches=0;
        [...list.children].forEach((entry,i)=>{entry.hidden=!keys[i].includes(query);if(!entry.hidden)matches++;});
        none.hidden=matches>0;
      };
      content.append(input,none);
    }
    content.append(list);show(content);
  }
  function allButton(items){
    const open=button('sq-show-all','전체 보기',()=>openAll(items,open));
    open.dataset.openAllPasses=archive?'expired':'active';open.setAttribute('aria-haspopup','dialog');
    open.append(arrow());return open;
  }
  function paint(rows){
    const items=rows.filter(row=>row.expired===archive).sort((a,b)=>archive?b.end-a.end:a.end-b.end);
    const expiredCount=rows.length-items.length;
    root.dataset.savedState=archive?'expired':'list';
    const controls=element('div','sq-controls');
    if(items.length||expiredCount){
      const count=element('strong','sq-count',archive?'만료':'이용 가능');
      count.append(element('span','sq-number',items.length+'개'));controls.append(count);
      if(!archive&&expiredCount){
        const open=button('sq-archive','만료된 패스 '+expiredCount+'개',()=>{
          if(typeof push==='function')push('manage.research.saved-quote.expired','만료된 오더 패스',open);
          else onNavigate?.({screen:'saved-quote',state:'expired'});
        });
        open.dataset.openExpiredPasses='';open.append(arrow());controls.append(open);
      }
      if(archive&&items.length)controls.append(allButton(items));
      body.append(controls);
    }
    if(!items.length){
      if(archive)message('expired-empty','만료된 패스가 없어요','유효기간이 지난 패스는 여기에 모여요.');
      else message('empty',expiredCount?'이용 가능한 패스가 없어요':'아직 오더 패스가 없어요',
        null,'견적 비교하기',()=>onNavigate?.({screen:'onboarding',state:'member-4'}));
      return;
    }
    body.append(ticketList(items.slice(0,previewLimit)));
    if(!archive&&items.length>previewLimit)body.append(allButton(items));
  }
  function addDrafts(records){
    const drafts=records.filter(record=>record.ok&&record.hasInput);
    if(records.some(record=>!record.ok)){status.textContent='작성 중인 내용을 불러오지 못했어요.';retry.hidden=false;}
    if(!drafts.length)return;
    const group=element('div','sq-drafts');
    for(const record of drafts){
      const mode=record.mode==='simple'?'간편 견적':'상세 견적';
      const resume=button('sq-resume',null,async()=>{
        if(!alive()||busy)return;busy=true;
        for(const button of group.children)button.disabled=true;
        try{
          const result=await onOpenDraft(record);
          if(alive()&&result?.ok===false){
            status.textContent=result.status==='CONFLICT'?'저장한 내용이 바뀌었어요. 다시 불러온 뒤 확인해 주세요.':result.status==='EDIT_PENDING'?'작성 중인 입력을 먼저 저장하거나 취소해 주세요.':'견적을 열지 못했어요. 현재 입력은 유지됩니다.';
            retry.hidden=false;
          }
        }catch(error){if(alive()&&error.name!=='AbortError'){status.textContent='견적을 열지 못했어요. 다시 시도해 주세요.';retry.hidden=false;}}
        finally{busy=false;if(alive())for(const button of group.children)button.disabled=false;}
      });
      resume.append(createOrderModeIcon(document,record.mode),element('span','sq-resume-label',mode+' 이어서 작성하기'),arrow());
      resume.dataset.openQuoteDraft=record.mode;group.append(resume);
    }
    body.append(group);
  }
  async function refresh(){
    const current=++revision,valid=()=>alive()&&current===revision;
    window.clearTimeout(expirationTimer);dismissAll();body.replaceChildren();root.dataset.savedState='loading';
    status.textContent='오더 패스를 불러오고 있어요.';retry.hidden=true;
    try{
      const source=await readIssued(controller.signal);if(!valid())return false;
      const rows=issuedRows(source,Date.now());
      status.textContent='';paint(rows);
      const ends=rows.filter(row=>!row.expired).map(row=>row.end);
      if(ends.length){
        const delay=Math.max(1,Math.min(...ends)-Date.now());
        if(delay<=2147483647)expirationTimer=window.setTimeout(()=>{if(valid())void refresh();},delay);
      }
      if(!archive&&!source.emptyExample){
        try{
          const records=await repository.list({signal:controller.signal});
          if(valid())addDrafts(records);
        }catch(error){if(valid()&&error.name!=='AbortError'){status.textContent='작성 중인 내용을 불러오지 못했어요.';retry.hidden=false;}}
      }
      return valid();
    }catch(error){
      if(!valid()||error.name==='AbortError')return false;
      body.replaceChildren();status.textContent='';
      if([401,403].includes(error.status)||['NO_BUSINESS_MEMBERSHIP','ACCESS_DENIED','AUTHENTICATION_REQUIRED'].includes(error.message)){
        message('denied','오더 패스에 접근할 수 없어요','현재 계정에 이 사업장의 견적을 볼 권한이 없어요.',
          '계정 확인하기',()=>onNavigate?.({screen:'account-settings',state:'normal'}));
      }else{
        root.dataset.savedState='error';status.textContent='오더 패스를 불러오지 못했어요.';retry.hidden=false;
      }
      return false;
    }
  }
  dispose.refresh=refresh;dispose.ready=refresh();return dispose;
}
