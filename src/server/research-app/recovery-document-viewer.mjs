// The business editor owns the only raster and its destructive masking tool.
// All attachment flows move that same canvas between the thumbnail and the dialog.
export const recoveryDocumentCss=String.raw`
.ds .product-auth-sheet .order-recovery .research-evidence-pages{display:flex;justify-content:center;margin:4px 0 8px}
.ds .product-auth-sheet .order-recovery .research-evidence-pages:not(:has(.document-preview)),.ds .product-auth-sheet .order-recovery .research-evidence-pages>section:not(:has(.document-preview)){display:none}
.ds .product-auth-sheet .order-recovery .research-evidence-pages>section{position:relative;width:min(100%,152px);aspect-ratio:1;overflow:hidden;border-radius:18px;background:#f2f4f6;padding:0}
.ds .product-auth-sheet .order-recovery .research-evidence-pages canvas{height:100%!important;width:100%;border:none!important;object-fit:contain;pointer-events:none}
.ds .product-auth-sheet .order-recovery .research-evidence-pages .document-preview{position:absolute;inset:0;display:grid;place-items:center;margin:0;padding:0;width:100%;height:100%;border-radius:0;background:#14213942;color:white}
.document-preview span{display:flex;gap:5px;align-items:center;padding:9px 13px;border-radius:22px;font-size:14px;line-height:20px;background:#101824bf}
.document-preview svg{width:17px;height:17px}
.research-evidence-viewer.document-viewer{position:fixed;inset:0;box-sizing:border-box;margin:0;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom);width:100%;height:100dvh;max-width:100%;max-height:100%;border:0;border-radius:0;overflow:hidden;overscroll-behavior:none;background:#151922;color:white;user-select:none;touch-action:none}
.research-evidence-viewer.document-viewer[open]{display:flex;flex-direction:column}
.document-viewer::backdrop{background:#151922}
.document-viewer .document-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px;font-size:16px;font-weight:600}
.document-viewer .document-tools{display:flex;gap:12px;justify-content:center;padding:10px 0 20px}
.ds .research-evidence-viewer.document-viewer button.document-icon{display:grid;place-items:center;padding:0;width:46px;min-width:46px;height:46px;min-height:46px;flex:none;border:0;border-radius:50%;background:#303643;color:white!important;cursor:pointer}
.document-viewer [hidden]{display:none!important}
.document-viewer .document-nav{display:flex;align-items:center;gap:6px}
.document-viewer .document-nav output{min-width:44px;text-align:center;font-size:14px;line-height:20px;font-variant-numeric:tabular-nums;color:white}
.document-viewer .document-title{flex:1;text-align:center;font-size:16px;color:white}
.document-viewer .document-icon svg{width:23px;height:23px}
.ds .research-evidence-viewer.document-viewer button.document-icon[aria-pressed=true]{background:#315de6}
.document-viewer .document-icon:disabled{opacity:.42;cursor:default}
.document-viewer .document-icon:active{transform:scale(.95)}
@media(hover:hover){.document-viewer .document-icon:enabled:hover{filter:brightness(1.25)}}
.document-viewer .research-evidence-viewport{position:relative;flex:1;min-height:0;max-height:none;overflow:hidden;touch-action:none;cursor:grab}
.document-viewer .research-evidence-viewport:active{cursor:grabbing}
.document-viewer .research-evidence-viewport canvas{position:absolute;top:0;left:0;transform-origin:top left;max-height:none;max-width:none!important;height:auto!important;border:0!important;cursor:inherit}
.document-viewer[data-editing=true] :is(canvas,.research-evidence-viewport){cursor:crosshair}
.document-viewer .document-mode{padding:10px 8px 0;font-size:13px;color:#e1e6ed;text-align:center;line-height:20px}
.document-viewer .document-guide{position:absolute;inset:0;z-index:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding:12px 14px calc(90px + env(safe-area-inset-bottom));background:#000a}
.document-viewer:has(.document-guide:not([hidden])) .document-mode{visibility:hidden}
.document-viewer:has(.document-guide:not([hidden])) .document-tools{position:relative;z-index:2;pointer-events:none}
.document-viewer .document-bubble{position:relative;box-sizing:border-box;width:min(300px,100%);background:white;color:#191f28;border-radius:18px;padding:17px 18px;box-shadow:0 6px 20px #0002;line-height:1.5;font-size:14px;word-break:keep-all}
.document-viewer .document-bubble::after{content:"";position:absolute;bottom:-6px;left:calc(50% + 51px);width:14px;height:14px;border-radius:2px;background:white;transform:rotate(45deg)}
.document-viewer:has(.document-tools>button:nth-child(4)) .document-bubble::after{left:calc(50% + 80px)}
.document-viewer .document-bubble strong{display:block;font-size:16px;margin-bottom:4px}
.document-viewer .document-bubble button{min-height:44px;border-radius:12px;border:0;background:#315de6;color:white;font-size:14px;font-weight:600;margin-top:14px;width:100%}
@media(max-height:440px){.document-viewer .document-bar{padding-block:4px}.document-viewer .document-tools{padding-block:6px}.document-viewer .document-guide{padding-bottom:calc(68px + env(safe-area-inset-bottom));overflow:auto;justify-content:safe flex-end}.document-viewer .document-bubble{padding-block:10px}.document-viewer .document-bubble button{margin-top:6px}}
@media(forced-colors:none){.ds .document-viewer button:focus-visible{outline:none;box-shadow:none}}
@media(forced-colors:active){.document-viewer button{outline:1px solid ButtonText}.document-viewer [aria-pressed=true]{outline:3px solid Highlight}}
`;

const tutorialKey='order.research.recovery.mask-guide.v1';
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const magnifier='<circle cx="10" cy="10" r="7"/><path d="M15 15l6 6M7 10h6"/>';
const paths={
  previous:'<path d="m15 5-7 7 7 7"/>',next:'<path d="m9 5 7 7-7 7"/>',
  replace:'<path d="M3 10a9 9 0 0 1 16-4l2 3m0-6v6h-6M21 14a9 9 0 0 1-16 4l-2-3m0 6v-6h6"/>',
  plus:magnifier+'<path d="M10 7v6"/>',minus:magnifier,
  mask:'<path d="M3 8V4h4m10 0h4v4m0 8v4h-4M7 20H3v-4"/><rect x="5" y="9" width="14" height="6" rx="1.5" fill="currentColor" stroke="none"/>',
  done:'<path d="m4 12 5 5L20 6"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.4 9a2.6 2.6 0 1 1 4 2.2C12.2 12 12 12.5 12 13.3M12 16.7v.1"/>'
};
function setIcon(button,label,name){
  button.title=label;button.setAttribute('aria-label',label);
  button.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+'</svg>';
}

export function mountDocumentViewer({win,container,file,pages,save,onError,el,on,gallery}){
  const viewer=el('dialog',undefined,'research-evidence-viewer document-viewer');
  const header=el('div',undefined,'document-bar'),stage=el('div',undefined,'research-evidence-viewport');
  const tools=el('div',undefined,'document-tools'),mode=el('div',undefined,'document-mode');
  const guide=el('div',undefined,'document-guide'),bubble=el('div',undefined,'document-bubble');
  const rect=el('div',undefined,'research-mask-preview'),preview=el('button',undefined,'document-preview');
  const button=(name,label,fn)=>{
    const b=el('button',undefined,'document-icon');b.type='button';setIcon(b,label,name);on(b,'click',fn);return b;
  };
  const help=button('help','사용법 보기',()=>showGuide(true)),dismiss=button('close','닫기',close);
  const minus=button('minus','축소',()=>zoomAt(scale/1.5)),plus=button('plus','확대',()=>zoomAt(scale*1.5));
  const edit=button('mask','가림 편집',()=>setEditing(!editing));
  const confirm=el('button','알겠어요');confirm.type='button';
  preview.type='button';preview.setAttribute('aria-haspopup','dialog');
  const caption=el('span');setIcon(caption,'크게 보기','plus');caption.append('크게 보기');preview.append(caption);
  const title=el('strong',gallery?.title||'사업자등록증','document-title');
  const nav=el('div',undefined,'document-nav'),count=el('output');
  nav.append(button('previous','이전',()=>move(-1)),count,button('next','다음',()=>move(1)));
  nav.hidden=true;count.setAttribute('aria-live','polite');
  header.append(help,title,nav,dismiss);
  if(gallery?.replace)tools.append(button('replace','파일 변경',()=>{close();gallery.replace();}));
  tools.append(minus,plus,edit);
  nav.setAttribute('aria-label',title.textContent);
  mode.setAttribute('role','status');rect.setAttribute('aria-hidden','true');
  bubble.append(el('strong','개인정보 가리기'),'두 손가락을 벌리거나 휠을 굴려 확대하고, 문서를 끌어 이동하세요. 오른쪽 가림 버튼을 누른 뒤 가릴 부분을 드래그하세요.',confirm);
  bubble.id='document-mask-instructions';confirm.setAttribute('aria-describedby',bubble.id);
  guide.append(bubble);viewer.setAttribute('aria-label','첨부 자료 크게 보기');
  viewer.append(header,stage,mode,tools,guide);container.append(viewer);

  let canvas=null,editing=false,scale=1,x=0,y=0,width=0,height=0,maskStart=null,seen=false;
  try{seen=win.localStorage.getItem(tutorialKey)==='1';}catch{}
  function showGuide(visible){
    guide.hidden=!visible;
    for(const n of [header,stage,mode,tools])n.inert=visible;
    if(visible)confirm.focus();
    else{
      seen=true;
      try{win.localStorage.setItem(tutorialKey,'1');}catch{}
      (edit.hidden?dismiss:edit).focus();
    }
  }
  const pointers=new Map();
  function cancelMask(){
    if(maskStart)canvas?.onpointercancel?.();
    maskStart=null;rect.remove();
  }
  function setEditing(value){
    cancelMask();pointers.clear();swipe=null;editing=value&&!edit.hidden;
    viewer.dataset.editing=String(value);edit.setAttribute('aria-pressed',String(value));
    setIcon(edit,value?'가림 편집 완료':'가림 편집',value?'done':'mask');
    mode.textContent=value?'가릴 부분을 드래그한 뒤 체크를 누르세요.':'문서를 끌어 이동할 수 있어요.';
  }
  function position(){
    const limit=(n,size,room)=>size<=room?(room-size)/2:clamp(n,room-size,0);
    x=limit(x,width*scale,stage.clientWidth);y=limit(y,height*scale,stage.clientHeight);
    canvas.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+scale+')';
    minus.disabled=scale<=1;plus.disabled=scale>=8;
  }
  function fit(){
    if(!viewer.open||!canvas||!stage.clientWidth||!stage.clientHeight)return;
    cancelMask();pointers.clear();
    const ratio=Math.min(stage.clientWidth/canvas.width,stage.clientHeight/canvas.height);
    scale=1;width=canvas.width*ratio;height=canvas.height*ratio;canvas.style.width=width+'px';
    position();
  }
  function zoomAt(value,cx=stage.clientWidth/2,cy=stage.clientHeight/2,dx=0,dy=0){
    if(!canvas||maskStart)return;
    const next=clamp(value,1,8);
    x=cx+dx-(cx-x)*next/scale;y=cy+dy-(cy-y)*next/scale;
    scale=next;position();
  }
  let section=null,swipe=null;
  function restore(){
    cancelMask();pointers.clear();swipe=null;
    if(!canvas)return;
    for(const key of ['transform','width'])canvas.style.removeProperty(key);
    if(gallery){
      if(section?.isConnected)section.prepend(canvas);else canvas.remove();
    }else if(preview.isConnected)preview.before(canvas);
  }
  function select(target,startEditing=false){
    if(!target?.isConnected||target.parentElement.inert)return;
    const source=target.querySelector('canvas');
    if(!source?.width||!source.height||source.getAttribute('aria-disabled')==='true')return;
    if(viewer.open)restore();
    section=target;canvas=source;
    const list=gallery.sections();
    count.textContent=(list.indexOf(section)+1)+' / '+list.length;
    nav.hidden=list.length<=1;title.hidden=!nav.hidden;
    edit.hidden=gallery.readOnly||section.dataset.editable!=='true';
    open(startEditing);
  }
  function move(delta){
    if(!gallery||nav.hidden||!guide.hidden)return;
    const list=gallery.sections();
    if(list.length>1)select(list[(list.indexOf(section)+delta+list.length)%list.length]);
  }
  on(viewer,'keydown',e=>{
    if(nav.hidden||!guide.hidden||!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();move(e.key==='ArrowLeft'?-1:1);
  });
  // Back must return the same edited canvas to its thumbnail without letting
  // the application router remount the host screen. History only carries
  // a marker. The raster and the selected file stay in this editor.
  let entry=null,inViewer=false;
  on(viewer,'r3-recovery-history',event=>{
    const target=event.detail;
    if(!entry||win.location.href!==entry.url||target?.route?.screen!==entry.screen)return;
    const forward=!inViewer&&target.recoveryViewer===entry.id;
    const back=inViewer&&!target.recoveryViewer;
    if(!forward&&!back)return;
    event.preventDefault();
    inViewer=forward;
    if(forward){if(gallery)select(section);else open();}else close();
  });
  function open(startEditing=false){
    if(!canvas?.width)return;
    const wasOpen=viewer.open;
    stage.append(canvas);setEditing(startEditing===true&&!edit.hidden);
    if(!wasOpen)viewer.showModal();
    fit();
    if(wasOpen)return;
    if(!seen&&!editing&&!edit.hidden)showGuide(true);
    else{
      guide.hidden=true;
      for(const n of [header,stage,mode,tools])n.inert=false;
      dismiss.focus({preventScroll:true});
    }
    const current=win.history.state;
    if(!inViewer&&current?.research&&current.route?.screen&&!current.recoveryViewer){
      const id=win.crypto.randomUUID();
      try{
        win.history.pushState({...current,recoveryViewer:id},'');
        entry={id,url:win.location.href,screen:current.route.screen};inViewer=true;
      }catch{entry=null;} // A restricted frame can still use Close and Escape.
    }
  }
  function close(){
    cancelMask();pointers.clear();
    if(!viewer.open)return;
    restore();
    viewer.close();(gallery?canvas:preview)?.focus({preventScroll:true});
    if(inViewer&&win.history.state?.recoveryViewer===entry.id)win.history.back();
  }
  on(preview,'click',open);
  on(confirm,'click',()=>showGuide(false));
  on(viewer,'cancel',e=>{e.preventDefault();if(!guide.hidden)showGuide(false);else close();});
  const resize=win.ResizeObserver&&new win.ResizeObserver(fit);
  if(resize)resize.observe(stage);else on(win,'resize',fit);

  const local=e=>{const b=stage.getBoundingClientRect();return {x:e.clientX-b.left,y:e.clientY-b.top};};
  on(stage,'wheel',e=>{
    e.preventDefault();if(!e.deltaY||pointers.size)return;
    const p=local(e),amount=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?stage.clientHeight:1);
    zoomAt(scale*Math.exp(-clamp(amount,-250,250)*.0025),p.x,p.y);
  },{passive:false});
  // A single edit pointer belongs to the existing raster editor. A second
  // pointer switches to a pinch and cancels the unfinished destructive stroke.
  const capture={capture:true};
  on(stage,'pointerdown',e=>{
    if(e.button!==0||pointers.size>=2){e.stopPropagation();return;}
    pointers.set(e.pointerId,local(e));
    swipe=!editing&&scale===1&&pointers.size===1&&!nav.hidden?local(e):null;
    if(editing&&pointers.size===1&&e.target===canvas){maskStart=local(e);return;}
    cancelMask();e.stopPropagation();stage.setPointerCapture(e.pointerId);
  },capture);
  on(stage,'pointermove',e=>{
    const last=pointers.get(e.pointerId);if(!last)return;
    const p=local(e);pointers.set(e.pointerId,p);
    if(maskStart){
      const a=maskStart,bx=clamp(p.x,x,x+width*scale),by=clamp(p.y,y,y+height*scale);
      Object.assign(rect.style,{left:Math.min(a.x,bx)+'px',top:Math.min(a.y,by)+'px',width:Math.abs(a.x-bx)+'px',height:Math.abs(a.y-by)+'px'});
      if(!rect.isConnected)stage.append(rect);
    }else if(pointers.size===2){
      const other=[...pointers.values()].find(v=>v!==p);
      const gap=v=>Math.max(1,Math.hypot(v.x-other.x,v.y-other.y));
      zoomAt(scale*gap(p)/gap(last),(last.x+other.x)/2,(last.y+other.y)/2,(p.x-last.x)/2,(p.y-last.y)/2);
    }else{x+=p.x-last.x;y+=p.y-last.y;position();}
  },capture);
  for(const type of ['pointerup','pointercancel','lostpointercapture'])on(stage,type,e=>{
    if(!pointers.delete(e.pointerId))return;
    if(maskStart&&type==='pointerup'){
      const end=local(e);
      if(Math.abs(end.x-maskStart.x)<1||Math.abs(end.y-maskStart.y)<1)cancelMask();
      else{maskStart=null;rect.remove();gallery?.edited();}
      return;
    }
    if(swipe&&type==='pointerup'){
      const end=local(e),dx=end.x-swipe.x,dy=end.y-swipe.y;
      if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.5)move(dx<0?1:-1);
    }
    swipe=null;
    cancelMask();e.stopPropagation();
  },capture);

  function dispose(){
    resize?.disconnect();inViewer=false;close();viewer.remove();canvas=null;section=null;
  }
  if(gallery)return {viewer,select,close,dispose,
    get active(){return viewer.open?canvas:null;},
    get owner(){return viewer.open?section:null;}};

  // The business editor disables its submit control until every PDF page is
  // decoded. Wait for that signal so no partial or extra page is accepted.
  function ready(){
    if(save.disabled||canvas)return;
    const list=pages.querySelectorAll('canvas');
    if(!list.length)return;
    if(list.length!==1){
      file.value='';file.dispatchEvent(new win.Event('change',{bubbles:true}));
      onError?.('사업자등록증은 한 장으로 된 파일을 선택해 주세요.');return;
    }
    canvas=list[0];canvas.setAttribute('aria-label','사업자등록증 가림 영역 선택');
    const section=canvas.parentElement;
    section.querySelector('h3')?.remove();section.querySelector('details').hidden=true;
    section.append(preview);
    container.dispatchEvent(new win.CustomEvent('research-evidence-loaded',{bubbles:true}));
    open();
  }
  on(file,'change',()=>{close();canvas=null;},capture);
  const observer=new win.MutationObserver(ready);observer.observe(save,{attributes:true,attributeFilter:['disabled']});
  return ()=>{observer.disconnect();dispose();};
}
