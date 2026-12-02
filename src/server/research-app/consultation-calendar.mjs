/** Give the booking controller the same visual surface as the regular date field.
 * Booking keeps its own allowed weekdays, holiday coverage and submission state. */
export function mountConsultationCalendar(root,signal,reduced=()=>false){
  const document=root.ownerDocument,window=document.defaultView;
  const trigger=root.querySelector('[data-action="choose-consult-date"]');
  const original=root.querySelector('.consult-date-dialog');
  if(!trigger||!original)return;
  const scope=document.createElement('div');
  scope.dataset.consultCalendarScope='';
  const dialog=document.createElement('dialog');
  dialog.className='consult-date-dialog q4-regular-dialog order-calendar-dialog';
  dialog.dataset.orderCalendar='';
  dialog.dataset.consultCalendar='';
  dialog.setAttribute('aria-label',original.getAttribute('aria-label'));
  dialog.hidden=true;
  const panel=document.createElement('div'),content=document.createElement('div');
  panel.className='q4-regular-panel';content.className='qa-date-popover order-calendar-content';
  content.append(...original.childNodes);
  panel.append(content);dialog.append(panel);scope.append(dialog);original.replaceWith(scope);
  for(const name of ['styles.css','date-field.css']){
    const link=document.createElement('link');link.rel='stylesheet';link.href='/ia/research-assets/web/'+name;scope.prepend(link);
  }
  const heading=content.querySelector('.qa-calendar-heading h2');
  heading.setAttribute('aria-live','polite');
  const note=content.querySelector('p'),close=content.querySelector('[data-action="cancel-date"]');
  const guidance=document.createElement('div'),actions=document.createElement('div');
  guidance.className='order-calendar-guidance';note.before(guidance);guidance.append(note);
  actions.className='qa-calendar-actions';close.before(actions);actions.append(close);close.className='';
  for(const button of content.querySelectorAll('.qa-calendar-heading button')){
    const prev=button.dataset.action==='previous-month';
    button.className='ui-icon-button';
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    for(const [key,value] of Object.entries({viewBox:'0 0 20 20',width:20,height:20,'aria-hidden':'true'}))svg.setAttribute(key,value);
    const path=document.createElementNS(svg.namespaceURI,'path');
    for(const [key,value] of Object.entries({d:prev?'M12 5l-5 5 5 5':'M8 5l5 5-5 5',fill:'none',stroke:'currentColor','stroke-width':1.7,'stroke-linecap':'round','stroke-linejoin':'round'}))path.setAttribute(key,value);
    svg.append(path);button.replaceChildren(svg);
  }
  const weekdays=content.querySelector('.qa-calendar-weeknames').children;
  weekdays[5].dataset.weekend='saturday';weekdays[6].dataset.weekend='sunday';
  const grid=content.querySelector('.qa-calendar-grid');
  grid.setAttribute('role','group');grid.setAttribute('aria-label','날짜 선택');
  const describeDays=()=>{
    for(const button of grid.querySelectorAll('button[data-day]')){
      const weekday=new Date(button.dataset.day+'T00:00:00Z').getUTCDay();
      button.dataset.dayKind=button.title?'holiday':weekday===0?'sunday':weekday===6?'saturday':'weekday';
    }
  };
  const dayObserver=new window.MutationObserver(describeDays);
  dayObserver.observe(grid,{childList:true});
  let motion;
  const sync=()=>{
    if(dialog.hidden){
      motion?.cancel();
      if(dialog.open){if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');}
      if(trigger.isConnected)trigger.focus({preventScroll:true});
      return;
    }
    if(dialog.open)return;
    if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
    grid.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
    if(reduced()||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||!panel.animate)return;
    const from=trigger.getBoundingClientRect(),to=dialog.getBoundingClientRect();
    if(!from.width||!to.width||!to.height)return;
    motion=panel.animate([{transformOrigin:'0 0',transform:'translate('+(from.left-to.left)+'px,'+(from.top-to.top)+'px) scale('+from.width/to.width+','+from.height/to.height+')'},{transformOrigin:'0 0',transform:'none'}],{duration:240,easing:'cubic-bezier(.22,1,.36,1)'});
  };
  const observer=new window.MutationObserver(sync);observer.observe(dialog,{attributes:true,attributeFilter:['hidden']});
  dialog.addEventListener('cancel',event=>{event.preventDefault();close.click();},{signal});
  signal.addEventListener('abort',()=>{observer.disconnect();dayObserver.disconnect();motion?.cancel();if(dialog.open&&typeof dialog.close==='function')dialog.close();},{once:true});
}
