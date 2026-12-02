// Touch, wheel, arrow keys and direct choice all commit the same model value.
// The current option stays centered in the native scrolling viewport.
export function bindCalculatorPeriod(host,commit){
  const periods=[['WEEK','1주 단위'],['FORTNIGHT','2주 단위'],['MONTH','월 단위']];
  const doc=host.ownerDocument,win=doc.defaultView;
  const picker=doc.createElement('button'),list=doc.createElement('div');
  picker.type='button';picker.className='period-trigger';
  picker.setAttribute('aria-haspopup','listbox');picker.setAttribute('aria-expanded','false');
  list.id='simple-period-options';list.className='period-wheel';list.hidden=true;
  list.setAttribute('role','listbox');list.setAttribute('aria-label','주문 주기');
  picker.setAttribute('aria-controls',list.id);host.replaceChildren(picker,list);
  let value='',settleTimer=0;
  const options=periods.map(([id,label],i)=>{
    const option=doc.createElement('button');option.type='button';option.textContent=label;
    option.dataset.simpleBasis=id;option.setAttribute('role','option');
    option.onclick=()=>choose(i);list.append(option);return option;
  });
  function paint(next){
    value=next;const match=periods.find(([id])=>id===next);
    picker.textContent=match?match[1]:'주기 선택';picker.setAttribute('aria-label','주문 주기 '+picker.textContent);
    options.forEach((option,i)=>option.setAttribute('aria-selected',String(periods[i][0]===next)));
  }
  function close(){win.clearTimeout(settleTimer);list.hidden=true;picker.setAttribute('aria-expanded','false');}
  function center(i){list.scrollTop=options[i].offsetTop-options[0].offsetTop;}
  function choose(i){if(!periods[i])return;paint(periods[i][0]);commit(value);close();picker.focus({preventScroll:true});}
  picker.onclick=()=>{
    if(!list.hidden){close();return;}
    list.hidden=false;picker.setAttribute('aria-expanded','true');
    const i=Math.max(0,periods.findIndex(([id])=>id===value));options[i].focus({preventScroll:true});center(i);
  };
  list.onkeydown=event=>{
    if(event.key==='Escape'){close();picker.focus();return;}
    const i=options.indexOf(doc.activeElement);
    const target={ArrowUp:Math.max(0,i-1),ArrowDown:Math.min(options.length-1,i+1),Home:0,End:options.length-1}[event.key];
    if(target!==undefined){event.preventDefault();options[target].focus({preventScroll:true});center(target);}
  };
  list.onscroll=()=>{
    win.clearTimeout(settleTimer);
    settleTimer=win.setTimeout(()=>{
      if(list.hidden||host.hidden)return;
      const i=Math.max(0,Math.min(options.length-1,Math.round(list.scrollTop/options[0].offsetHeight)));
      if(value!==periods[i][0]){paint(periods[i][0]);commit(value);}
    },160);
  };
  host.onfocusout=event=>{if(event.relatedTarget&&!host.contains(event.relatedTarget))close();};
  return (next,visible)=>{host.hidden=!visible;if(!visible)close();paint(next);};
}
