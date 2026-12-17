// The value lives in the quote. Scrolling, clicking and keyboard selection all
// use the same commit, and changing the order method cancels pending gestures.
export function bindCalculatorPeriod(host,commit){
  const doc=host.ownerDocument,win=doc.defaultView;
  const recurring=[['WEEK','1주 단위'],['FORTNIGHT','2주 단위'],['MONTH','월 단위']];
  const choices={FLEX:[['DAILY','매일'],['TWO_THREE_DAYS','2 ~ 3일'],...recurring],FIXED:recurring};
  const list=doc.createElement('div');
  list.className='period-wheel';
  list.setAttribute('role','listbox');
  list.setAttribute('aria-orientation','horizontal');
  // Keep the listbox first: the quote's field validation owns aria-invalid.
  // Hints and step controls are siblings, never extra options in the list.
  const guide=doc.createElement('div'),position=doc.createElement('span');
  guide.className='period-guide';
  position.setAttribute('aria-live','polite');
  function step(delta,label){
    const button=doc.createElement('button');
    button.type='button';button.setAttribute('aria-label',label);
    button.dataset.periodStep=String(delta);
    button.onclick=()=>{
      choose(centered+delta);
      if(button.disabled)options[centered]?.focus({preventScroll:true});
    };
    return button;
  }
  const previous=step(-1,'이전 주문 주기'),nextStep=step(1,'다음 주문 주기');
  guide.append(previous,position,nextStep);
  host.replaceChildren(list,guide);
  let kind=null,value='',options=[],timer=0,centered=0;
  function center(index){
    centered=index;
    if(!list.clientWidth)return;
    list.scrollLeft=index*list.clientWidth/3;
  }
  function mark(next){
    value=next;
    const current=options.findIndex(button=>button.dataset.simpleBasis===value);
    const count=current<0?options.length+'개':(current+1)+' / '+options.length;
    const hint='좌우로 스크롤 · '+count;
    if(position.textContent!==hint)position.textContent=hint;
    previous.disabled=current<=0;
    nextStep.disabled=current>=options.length-1;
    options.forEach((button,index)=>{
      button.setAttribute('aria-selected',String(index===current));
      button.tabIndex=index===Math.max(0,current)?0:-1;
    });
    center(Math.max(0,current));
  }
  function choose(index,focus=false){
    if(host.hidden||!options[index])return;
    win.clearTimeout(timer);
    const next=options[index].dataset.simpleBasis,changed=value!==next;
    mark(next);
    if(focus)options[index].focus({preventScroll:true});
    if(changed)commit(next);
  }
  list.onkeydown=event=>{
    const index=options.indexOf(event.target);
    if(index<0)return;
    const last=options.length-1;
    const target={ArrowLeft:Math.max(0,index-1),ArrowRight:Math.min(last,index+1),Home:0,End:last}[event.key];
    if(target!==undefined){event.preventDefault();choose(target,true);}
  };
  list.onwheel=event=>{
    if(event.ctrlKey||event.shiftKey||Math.abs(event.deltaX)>=Math.abs(event.deltaY))return;
    const index=centered+Math.sign(event.deltaY);
    if(options[index]){event.preventDefault();choose(index,list.contains(doc.activeElement));}
  };
  list.onscroll=()=>{
    win.clearTimeout(timer);
    if(!list.clientWidth||host.hidden)return;
    timer=win.setTimeout(()=>{
      if(!list.clientWidth||host.hidden)return;
      const index=Math.round(list.scrollLeft*3/list.clientWidth);
      if(index!==centered)choose(index,list.contains(doc.activeElement));
    },130);
  };
  const resize=new win.ResizeObserver(()=>center(centered));
  resize.observe(list);
  function paint(next,method){
    win.clearTimeout(timer);
    if(method!==kind){
      kind=method;
      const periods=choices[method]||[];
      host.hidden=!periods.length;
      list.setAttribute('aria-label',method==='FLEX'?'소진 시 주문 주기':'정기 주문 주기');
      options=periods.map(([id,label],index)=>{
        const button=doc.createElement('button');
        button.type='button';button.dataset.simpleBasis=id;button.textContent=label;
        button.setAttribute('role','option');button.onclick=()=>choose(index,true);
        return button;
      });
      list.replaceChildren(...options);
    }
    mark(next);
  }
  paint.destroy=()=>{win.clearTimeout(timer);resize.disconnect();};
  return paint;
}
