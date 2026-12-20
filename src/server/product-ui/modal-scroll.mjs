// The document owns the viewport. Each modal keeps its existing scroll panes,
// focus handling and lifetime, including when a second dialog opens above it.
export const modalScrollCss = `
html[data-order-modal-scroll],html[data-order-modal-scroll] body{overflow:hidden!important;overscroll-behavior:none!important}
html[data-order-modal-scroll=gutter]{scrollbar-gutter:stable}
html[data-order-modal-scroll] :is(dialog[open],[aria-modal=true],[role=alertdialog],.functional-drawer[data-open=true]){overscroll-behavior:contain}
`;

export function installModalScroll(doc) {
  const win=doc.defaultView,html=doc.documentElement;
  const selector='dialog[open],[aria-modal=true],[role=alertdialog],.functional-drawer[data-open=true]';
  const stack=[];
  let touch,listeners;
  function sync() {
    const layers=[...doc.querySelectorAll(selector)].filter(node=>
      !node.closest('[hidden],dialog:not([open])')&&
      (node.checkVisibility?node.checkVisibility({visibilityProperty:true}):node.getClientRects().length));
    for(let i=stack.length-1;i>=0;i--)if(!layers.includes(stack[i]))stack.splice(i,1);
    for(const layer of layers)if(!stack.includes(layer))stack.push(layer);
    if(!stack.length){
      listeners?.abort();listeners=null;touch=null;
      html.removeAttribute('data-order-modal-scroll');
    }else if(!listeners){
      attach();
      html.dataset.orderModalScroll=win.innerWidth>html.clientWidth?'gutter':'locked';
    }
  }
  // Ignore animations, text edits and unrelated product DOM updates.
  const relevant=node=>node.nodeType===1&&(node.matches(selector)||node.firstElementChild&&node.querySelector(selector));
  const observer=new win.MutationObserver(records=>{
    if(records.some(r=>r.type==='childList'?
      [...r.addedNodes,...r.removedNodes].some(relevant):
      relevant(r.target)||stack.some(layer=>r.target.contains(layer))))sync();
  });
  observer.observe(html,{childList:true,subtree:true,attributes:true,attributeFilter:['open','hidden','aria-modal','role','data-open']});
  const listen=(type,handler,passive=false)=>doc.addEventListener(type,handler,{capture:true,passive,signal:listeners.signal});
  const onToggle=event=>{if(event.target.matches?.(selector))sync();};
  doc.addEventListener('toggle',onToggle,true);
  function guard(event,dx,dy) {
    const top=stack.at(-1);
    if(!top||!event.cancelable||(!dx&&!dy))return;
    const path=event.composedPath(),end=path.indexOf(top);
    // Native backdrops retarget events to the dialog itself.
    if(end===0&&top.localName==='dialog'&&event.type!=='keydown'){
      const point=event.touches?.[0]||event,box=top.getBoundingClientRect();
      if(point.clientX<box.left||point.clientX>box.right||point.clientY<box.top||point.clientY>box.bottom)return event.preventDefault();
    }
    const vertical=Math.abs(dy)>=Math.abs(dx),delta=vertical?dy:dx;
    for(let i=0;i<=end;i++){
      const el=path[i];
      if(el.nodeType!==1)continue;
      const extent=vertical?el.scrollHeight-el.clientHeight:el.scrollWidth-el.clientWidth;
      if(extent<=0)continue;
      const style=win.getComputedStyle(el);
      if(!/^(auto|scroll|overlay)$/.test(vertical?style.overflowY:style.overflowX))continue;
      const position=vertical?el.scrollTop:el.scrollLeft;
      if(delta>0?position<extent-0.5:position>0.5)return;
    }
    event.preventDefault();
  }
  function attach(){
    listeners=new win.AbortController();
    listen('wheel',event=>{if(!event.ctrlKey)guard(event,event.deltaX,event.deltaY);});
    listen('touchstart',event=>{touch=event.touches.length===1?event.touches[0]:null;},true);
    listen('touchmove',event=>{
      const previous=touch;
      touch=event.touches.length===1?event.touches[0]:null;
      if(previous&&touch)guard(event,previous.clientX-touch.clientX,previous.clientY-touch.clientY);
    });
    listen('keydown',event=>{
      const top=stack.at(-1);
      if(!top||event.ctrlKey||event.metaKey||event.altKey||event.isComposing)return;
      if(!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','PageUp','PageDown','Home','End',' '].includes(event.key))return;
      if(!event.composedPath().includes(top))return event.preventDefault();
      if(event.target.closest('input,select,textarea,[contenteditable=true],[role=slider]')||event.key===' ')return;
      const direction=['ArrowUp','ArrowLeft','PageUp','Home'].includes(event.key)?-1:1;
      const side=['ArrowLeft','ArrowRight'].includes(event.key);
      guard(event,side?direction:0,side?0:direction);
    });
  }
  sync();
  return ()=>{listeners?.abort();observer.disconnect();doc.removeEventListener('toggle',onToggle,true);html.removeAttribute('data-order-modal-scroll');};
}
