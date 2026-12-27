import {mountToolbarSelect} from './toolbar-select.mjs';
import {bindLongMemo} from './evidence-presentation.mjs';

function element(parent,tag,className='',text){
  const node=parent.ownerDocument.createElement(tag);
  if(className)node.className=className;
  if(text!==undefined)node.textContent=text;
  return node;
}

function icon(parent,name){
  const paths={
    phone:'M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1M10 19h4',
    reveal:'M2 12Q12 -4 22 12Q12 28 2 12ZM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
    conceal:'M3 3l18 18M9 5q7-2 13 7l-3 4M5 8l-3 4q6 9 13 7M9 10q-1 6 5 5',
    desktop:'M2 4h20v13H2zM12 17v4M8 21h8',
    document:'M5 3h10l4 4v14H5zM14 3v5h5M9 12h6M9 16h4',
    clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2',
    done:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M8 12l3 3 5-6',
    logout:'M10 4H4v16h6M9 12h12m-5-5 5 5-5 5',
    retry:'M4 10a8 8 0 1 1 2 8M4 4v6h6'
  };
  const ns='http://www.w3.org/2000/svg',doc=parent.ownerDocument;
  const svg=doc.createElementNS(ns,'svg'),path=doc.createElementNS(ns,'path');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
  svg.classList.add('account-symbol');path.setAttribute('d',paths[name]);svg.append(path);
  return svg;
}

// Selection is private to one adapter lifetime. Never put personal message
// identifiers in a review URL, and never choose a different post if it vanishes.
const selectedPost=new WeakMap(),inboxCategory=new WeakMap();
function openPost(adapter,navigate){
  return ({id})=>{
    selectedPost.set(adapter,id);
    return navigate({screen:'profile',state:'notification-detail'});
  };
}

function sessions({container,signal,adapter}){
  const doc=container.ownerDocument,win=doc.defaultView;
  const root=element(container,'section','account-devices');
  const status=element(container,'p','', '로그인 상태를 확인하고 있어요.');
  status.setAttribute('role','status');root.append(status);container.replaceChildren(root);
  const owner=new win.AbortController();
  const dispose=()=>{owner.abort();root.remove();signal?.removeEventListener('abort',dispose);};
  if(signal?.aborted){dispose();return dispose;}
  signal?.addEventListener('abort',dispose,{once:true});
  dispose.ready=(async()=>{
    try{
      const current=await adapter.request('/session',null,owner.signal);
      if(owner.signal.aborted)return;
      const scope=adapter.context;
      // A lab session identifies its isolated run and persona, while the
      // review adapter returns an authenticated boolean.
      const connected=scope?.mode==='lab'
        ? current?.mode==='lab'&&current.runId===scope.runId&&current.persona===scope.persona&&
          current.persona!=='guest'&&scope.actor?.authenticated===true
        : current?.authenticated===true;
      if(!connected){status.textContent='로그인 상태를 다시 확인해 주세요.';return;}
      const agent=win.navigator.userAgent;
      const platform=/iPhone|iPod/.test(agent)?'iPhone':/iPad/.test(agent)?'iPad':
        /Android/.test(agent)?'Android':/Windows/.test(agent)?'Windows':/Macintosh/.test(agent)?'Mac':/Linux/.test(agent)?'Linux':'현재 기기';
      const browser=/Edg/.test(agent)?'Edge':/Firefox|FxiOS/.test(agent)?'Firefox':/SamsungBrowser/.test(agent)?'Samsung Internet':
        /Chrome|CriOS/.test(agent)?'Chrome':/Safari/.test(agent)?'Safari':'웹 브라우저';
      const card=element(root,'article','account-device');
      card.append(icon(root,/iPhone|iPad|Android/.test(platform)?'phone':'desktop'),
        element(root,'strong','',platform),element(root,'small','',browser),element(root,'span','','이 기기'));
      root.replaceChildren(card);
    }catch{if(!owner.signal.aborted)status.textContent='기기 정보를 불러올 수 없어요. 잠시 후 다시 시도해 주세요.';}
  })();
  return dispose;
}

function identity({root,identity,current,signal,adapter}){
  const box=element(root,'header','account-identity');
  identity.before(box);box.append(identity);
  mountAvatar(root,box,current,signal,adapter);
}

function mountAvatar(root,box,current,signal,adapter){
  const holder=element(root,'div','account-avatar');
  box.prepend(holder);
  const win=root.ownerDocument.defaultView;
  // A local picture is scoped to this browser tab, lab actor and profile.
  const key=JSON.stringify(['order:avatar',adapter.context?.mode,adapter.context?.runId,adapter.context?.actor?.id,current.profile.email]);
  const read=()=>{try{return win.sessionStorage.getItem(key)||'';}catch{return '';}};
  const message=element(root,'small','account-avatar-note');
  message.setAttribute('role','status');
  if(box.classList.contains('account-identity'))box.after(message);else holder.after(message);
  if(win.ORDER_AVATAR_PICKER)win.ORDER_AVATAR_PICKER(holder,{src:read(),label:'프로필 사진',profile:true,signal,
    onChange(src){
      if(signal.aborted)return;
      try{
        if(src)win.sessionStorage.setItem(key,src);else win.sessionStorage.removeItem(key);
        message.textContent=src?'이 탭에서만 사진이 표시돼요.':'';
      }catch{message.textContent='사진을 이 기기에 저장할 수 없어요.';}
    }});
  else holder.remove();
}

function provider(card,key,link,profile){
  const label=card.querySelector('strong'),body=element(card,'div','account-provider-meta');
  const mark=element(card,'span','account-provider-logo');mark.setAttribute('aria-hidden','true');
  if(['kakao','naver','google'].includes(key))mark.dataset.provider=key;
  else mark.hidden=true;
  body.append(label,...card.querySelectorAll('p'));
  const stamp=link?.connectedAt||link?.linkedAt||profile.connectedAt?.[key];
  if(typeof stamp==='string'&&Number.isFinite(Date.parse(stamp))){
    const time=element(card,'time','',new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(stamp))+' 연결');
    time.dateTime=stamp;body.append(time);
  }
  card.prepend(mark,body);
}

function personal({root,form,current,adapter,signal,name,phone}){
  form.className='account-personal-form';
  const group=title=>{
    const section=element(root,'fieldset','account-personal-section');
    section.append(element(root,'legend','',title));form.append(section);
    return section;
  };
  const basic=group('기본 정보'),picture=element(root,'div','account-picture');
  mountAvatar(root,picture,current,signal,adapter);
  if(picture.querySelector('button'))basic.append(picture);
  basic.append(name);
  const contact=group('연락처');
  const row=element(root,'div','account-email-row'),summary=element(root,'dl','account-login-summary');
  const label=current.capabilities?.emailLogin===false?'연락 이메일':'로그인 이메일';
  const email=String(current.profile.email||'').trim();
  const value=element(root,'dd','','미등록');
  summary.append(element(root,'dt','',label),value);row.append(summary);
  if(email){
    const toggle=element(root,'button','account-email-toggle');
    toggle.type='button';
    const concealed=Array.from(email.split('@')[0]).slice(0,1).join('')+'•••@•••••';
    const show=visible=>{
      value.textContent=visible?email:concealed;
      toggle.setAttribute('aria-label',label+(visible?' 숨기기':' 보기'));
      toggle.replaceChildren(icon(root,visible?'conceal':'reveal'));
    };
    show(false);
    toggle.onclick=()=>{if(!signal.aborted)show(value.textContent!==email);};
    row.append(toggle);
  }
  contact.append(row,phone);
}

function preview({el,button,target,open,kind,count,rows}){
  const delivery=kind==='delivery';
  const label=({delivery:'예정된 납품',payments:'결제 대기',settlements:'정산 검토 대기'})[kind];
  target.className='account-preview';target.dataset.kind=kind;
  const heading=el('header');
  const total=button(count+'건',()=>open(kind));total.className='account-count-link';
  total.setAttribute('aria-label',label+' '+count+'건 보기');
  heading.append(el('h3',label),total);target.append(heading);
  if(!count){
    const empty=el('p',delivery?'예정된 납품이 없어요.':kind==='payments'?'결제를 기다리는 주문이 없어요.':'검토를 기다리는 정산이 없어요.');
    if(delivery)empty.prepend(icon(target,'clock'));
    target.append(empty);
  }
  for(const [title,meta,key,depth] of rows.slice(0,2)){
    const row=el('article'),link=button('',()=>open(kind,key,depth));
    link.className='account-record-link';
    link.append(el('strong',title),el('span',meta));
    row.append(link);target.append(row);
  }
}

export const accountWorkspace={
  identity,provider,personal,sessions,preview,
  notificationPreview(adapter,navigate){
    return {streamlined:true,onRequestDetail:item=>{
      inboxCategory.delete(adapter);return openPost(adapter,navigate)(item);
    }};
  },
  notificationReader(adapter,next,navigate){
    if(next.screen==='profile'){
      const selectedId=selectedPost.get(adapter);
      return {selectedId,sampleDetail:!selectedId&&Boolean(adapter.fixture),
        onReturn:()=>navigate({screen:'notifications',state:'list'},{replace:true})};
    }
    return {onRequestDetail:openPost(adapter,navigate),initialCategory:inboxCategory.get(adapter),onCategory:category=>inboxCategory.set(adapter,category)};
  }
};

export function mountSessionMessage(page,route,navigate,loadIntroduction){
  const closed=route.screen==='account-settings';
  const messages={
    closed:['done','회원탈퇴가 완료됐어요','그동안 오더를 이용해 주셔서 감사합니다.'],
    expired:['clock','로그인 시간이 만료됐어요','계속하려면 다시 로그인해 주세요.'],
    'signed-out':['logout','로그아웃했어요','다시 로그인하면 계정의 견적과 주문을 확인할 수 있어요.'],
    'oauth-cancel':['retry','간편 로그인을 취소했어요','다시 시도하거나 이메일로 로그인할 수 있어요.'],
    unverified:['clock','이메일 인증이 필요해요','가입한 이메일로 받은 코드를 확인해 주세요.'],
    draft:['done','작성하던 견적을 확인하세요','같은 기기에서 저장한 견적을 이어서 작성할 수 있어요.']
  };
  const [mark,title,copy]=messages[closed?'closed':route.state]||['retry','이 화면을 열 수 없어요','홈에서 이용할 수 있는 메뉴를 선택해 주세요.'];
  const root=element(page,'section','account-message'),actions=element(root,'div','mf-actions');
  if(closed||['expired','signed-out','oauth-cancel'].includes(route.state)){
    root.classList.add('account-message-illustrated');
    const visual=element(root,'div','account-message-art');
    visual.setAttribute('aria-hidden','true');root.append(visual);
    // Reuse the sealed introduction artwork without mounting the carousel.
    // The message and home action remain available if the scene cannot load.
    const fallback=()=>{if(root.parentNode===page)visual.replaceChildren(icon(root,mark));};
    Promise.resolve().then(loadIntroduction).then(scene=>{
      if(root.parentNode!==page)return;
      const template=element(root,'template');template.innerHTML=scene?.html||'';
      const source=template.content.querySelector('img[data-intro-art]')?.getAttribute('src');
      if(!source?.startsWith('data:image/webp;base64,'))return fallback();
      const art=element(root,'img');art.alt='';art.width=287;art.height=226;
      art.onerror=fallback;art.src=source;visual.append(art);
      if(!closed)visual.append(icon(root,mark));
    }).catch(fallback);
  }else root.append(icon(page,mark));
  root.append(element(root,'h1','',title),element(root,'p','',copy),actions);
  const action=(label,screen,state,kind)=>{
    const button=element(root,'button','btn '+kind,label);
    button.type='button';button.dataset.mfGo=screen+'/'+state;
    button.onclick=()=>navigate({screen,state},{replace:true});
    actions.append(button);
  };
  if(!closed&&route.state!=='denied'){
    if(route.state==='draft')action('견적 열기','q1','before','primary');
    else action(route.state==='oauth-cancel'?'로그인 방법 선택':'다시 로그인','login','empty','primary');
  }
  action('홈으로','onboarding','guest-1',actions.childElementCount?'secondary':'primary');
  page.replaceChildren(root);
  return ()=>root.remove();
}

// Keep the product account command, revision guard, focus trap and confirmation
// sheet. These inputs remain the single source of the submitted values.
export function prepareWithdrawal(page,bindMenu){
  const doc=page.ownerDocument,win=doc.defaultView;
  const form=page.querySelector('[data-withdraw-form]'),owner=new win.AbortController();
  const {signal}=owner;
  const reason=form.querySelector('[name=withdraw-reason]'),note=form.querySelector('[name=withdraw-note]'),phrase=form.querySelector('[name=withdraw-phrase]');
  const box=page.querySelector('.mf-withdraw-box');
  const intro=element(form,'section','withdrawal-impact'),list=element(form,'ul');
  list.setAttribute('role','list');
  intro.append(element(form,'h2','','탈퇴 전 확인해 주세요'),list);
  for(const [mark,title,text] of [
    ['document','저장한 견적과 주문 내역','탈퇴하면 다시 볼 수 없어요.'],
    ['clock','진행 중인 주문','탈퇴 전 모두 완료해 주세요.']
  ]){
    const item=element(form,'li');
    item.append(icon(form,mark),element(form,'strong','',title),element(form,'p','',text));list.append(item);
  }
  box.after(intro);
  const dialog=page.querySelector('[data-withdraw-dialog] [role=dialog]');
  const heading=dialog.querySelector('.sheet-title h2'),warning=dialog.querySelector('.sheet-title + p');
  heading.id='withdraw-confirm-title';warning.id='withdraw-confirm-impact';
  dialog.setAttribute('aria-labelledby',heading.id);dialog.setAttribute('aria-describedby',warning.id);
  warning.replaceChildren('탈퇴하면 이 계정으로 ',element(form,'strong','','다시 로그인할 수 없어요.'));
  dialog.querySelector('[data-withdraw-cancel]').textContent='계정 유지';
  const label=reason.closest('label');
  label.querySelector('span').classList.add('sr-only');
  reason.setAttribute('aria-label','탈퇴 사유');
  reason.options[0].textContent='사유 선택';
  const release=mountToolbarSelect(reason,bindMenu,'account-withdraw-reason','spring');
  const trigger=label.querySelector('[role=combobox]');
  if(trigger)trigger.setAttribute('aria-required','true');
  const captionFor=(field,text,required)=>{
    const container=field.closest('label'),hint=container.querySelector('.float-hint'),name=container.querySelector('.float-name');
    for(const caption of [hint,name]){
      caption.textContent=text;
      if(required){
        const star=element(field,'b','','*');star.setAttribute('aria-hidden','true');caption.append(star);
      }
    }
    container.querySelector('.sr-only').textContent=text+(required?' 필수':' 선택');
    field.required=required;
  };
  captionFor(phrase,'‘회원탈퇴’를 입력해 주세요',true);
  phrase.placeholder='';note.placeholder='';
  // The common long field counts graphemes. The account API separately
  // enforces the absolute UTF-16 length, even for whitespace or emoji.
  bindLongMemo(note,{max:500,signal});
  note.maxLength=2000;
  // The product form requires a written reason only for "직접 작성".
  // Keep its draft separate so optional feedback never becomes that reason.
  let writingReason,alternateDraft='';
  const syncReason=()=>{
    label.dataset.blank=String(!reason.value);
    const direct=reason.value==='other';
    if(direct===writingReason)return;
    captionFor(note,direct?'탈퇴 사유 직접 작성':'남기실 의견',direct);
    if(writingReason!==undefined){
      [note.value,alternateDraft]=[alternateDraft,note.value];
      note.dispatchEvent(new win.Event('input',{bubbles:true}));
    }
    writingReason=direct;
  };
  reason.addEventListener('input',syncReason,{signal});reason.addEventListener('change',syncReason,{signal});
  syncReason();
  const start=form.querySelector('[data-withdraw-start]');
  const sync=()=>{if(note.value.length>2000)start.disabled=true;};
  form.addEventListener('input',sync,{signal});form.addEventListener('change',sync,{signal});
  start.addEventListener('click',event=>{
    sync();if(start.disabled)event.stopImmediatePropagation();
  },{capture:true,signal});
  sync();
  return ()=>{owner.abort();release();};
}
