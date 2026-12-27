import {browserFunction} from '../browser-source.mjs';
import {createCustomerControls} from '../r3-customer-controls.mjs';

/** A partial tear is only a gesture preview. The stub can leave the ticket
 * only after the existing receipt request validates its acknowledgement. */
export function mountPassTearMotion(root,{signal,confirm,reduced=()=>false}){
  const document=root.ownerDocument,window=document.defaultView,media=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const style=document.createElement('style');style.textContent=`.expanded-pass{position:relative}.expanded-pass .pass-perforation:has(.pass-cut){position:relative;display:grid;place-items:center;height:48px;margin-block:14px;border:0}.expanded-pass .pass-perforation:has(.pass-cut)::before{content:"";position:absolute;inset:50% 0 auto;border-top:1px dashed #b7c3d4}.expanded-pass .pass-perforation>.pass-cut{position:relative;width:auto;max-width:calc(100% - 36px);min-height:44px;display:inline-flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:4px 8px;padding:8px 12px;border-radius:24px;border:1px dashed #8c9db8;background:#f7f9fc;touch-action:pan-y;user-select:none;-webkit-user-select:none}.pass-tear-preview{position:absolute;pointer-events:none;z-index:6;overflow:visible}.pass-tear-preview>.ticket-detail{position:absolute!important;inset:0;margin:0!important;width:100%!important;height:100%!important;box-sizing:border-box;transform-origin:0 50%;pointer-events:none}`;root.prepend(style);
  style.textContent+='.passes-page .site-chips button{display:inline-flex;align-items:baseline;gap:.25em;min-width:0;max-width:100%}.passes-page .pass-site-name,.passes-page .pass-site-hint{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.passes-page .pass-site-hint{flex:none;max-width:52%}';
  let area=null,drag=null,preview=null,suppressClick=false;
  const moving=()=>!reduced()&&!media?.matches;
  function reset(){
    const item=preview;preview=null;if(!item)return;
    item.ticket.style.opacity=item.opacity;item.animation?.cancel();item.layer.remove();item.resolve?.();
  }
  function create(){
    if(preview)return preview;if(!area||!moving())return null;
    const ticket=area.querySelector('.ticket-detail'),cut=ticket?.querySelector('.pass-perforation'),box=ticket?.getBoundingClientRect(),parent=area.getBoundingClientRect();
    if(!box?.width||!box.height||!cut)return null;
    const scale=parent.width&&area.offsetWidth?parent.width/area.offsetWidth:1,width=box.width/scale,height=box.height/scale,split=(cut.getBoundingClientRect().top+cut.getBoundingClientRect().height/2-box.top)/scale;
    const layer=document.createElement('div');layer.className='pass-tear-preview';layer.setAttribute('aria-hidden','true');layer.inert=true;layer.dataset.phase='preview';
    Object.assign(layer.style,{left:(box.left-parent.left)/scale+'px',top:(box.top-parent.top)/scale+'px',width:width+'px',height:height+'px'});
    const halves=['upper','lower'].map(part=>{const clone=ticket.cloneNode(true);clone.dataset.passTearPart=part;clone.removeAttribute('id');for(const child of clone.querySelectorAll('[id]'))child.removeAttribute('id');clone.inert=true;layer.append(clone);return clone;});
    const item={ticket,layer,upper:halves[0],lower:halves[1],width,height,split,opacity:ticket.style.opacity,animation:null,resolve:null};preview=item;
    area.append(layer);ticket.style.opacity='0';return item;
  }
  function draw(progress,direction=1){
    const item=create();if(!item)return;progress=Math.max(0,Math.min(.88,progress));
    const edge=[];for(let x=0;x<item.width;x+=8)edge.push(x+'px '+(item.split+(x<progress*item.width?(Math.round(x/8)%2?3:-3):0))+'px');edge.push(item.width+'px '+item.split+'px');
    item.upper.style.clipPath='polygon(0 0,100% 0,'+edge.slice().reverse().join(',')+')';
    item.lower.style.clipPath='polygon('+edge.join(',')+',100% 100%,0 100%)';
    item.lower.style.transform='translate('+direction*progress*18+'px,'+progress*10+'px) rotate('+direction*progress*4+'deg)';item.layer.dataset.progress=String(progress);
  }
  function attach(next){
    reset();area=next;const cut=area.querySelector('[data-action="tear-ticket"]'),line=area.querySelector('.ticket-detail .pass-perforation');if(cut&&line)line.append(cut);
  }
  root.addEventListener('pointerdown',event=>{
    const cut=event.target.closest('[data-action="tear-ticket"]');if(!cut||cut.disabled||!event.isPrimary||event.button!==0)return;
    reset();drag={cut,id:event.pointerId,x:event.clientX,y:event.clientY,moved:false};suppressClick=false;cut.setPointerCapture?.(event.pointerId);
  },{signal});
  root.addEventListener('pointermove',event=>{
    if(!drag||event.pointerId!==drag.id)return;const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    if(Math.abs(dy)>=24&&Math.abs(dy)>Math.abs(dx)){drag=null;reset();return;}
    if(Math.abs(dx)<3)return;drag.moved=true;event.preventDefault();draw(Math.abs(dx)/48,Math.sign(dx)||1);
  },{signal});
  root.addEventListener('pointerup',event=>{
    if(!drag||event.pointerId!==drag.id)return;const dx=event.clientX-drag.x,dy=event.clientY-drag.y,accepted=Math.abs(dx)>=48&&Math.abs(dy)<24;
    suppressClick=drag.moved;drag=null;if(accepted){draw(.82,Math.sign(dx)||1);confirm();}else reset();
  },{signal});
  root.addEventListener('pointercancel',()=>{suppressClick=Boolean(drag?.moved);drag=null;reset();},{signal});
  root.addEventListener('click',event=>{
    const action=event.target.closest('[data-action]')?.dataset.action;
    if(action==='tear-ticket'){
      if(suppressClick){suppressClick=false;event.preventDefault();event.stopImmediatePropagation();return;}
      draw(.25);
    }else if(['cancel-tear','close-ticket'].includes(action))reset();
  },{capture:true,signal});
  root.addEventListener('keydown',event=>{if(event.key==='Escape'&&area?.querySelector('.tear-confirm:not([hidden])'))reset();},{capture:true,signal});
  const stop=()=>{drag=null;reset();};window.addEventListener('resize',stop,{signal});
  signal.addEventListener('abort',()=>{stop();style.remove();},{once:true});
  function complete(){
    if(!moving()){reset();return Promise.resolve();}
    draw(.88);const item=preview;if(!item?.lower.animate){reset();return Promise.resolve();}
    item.layer.dataset.phase='acknowledged';
    return new Promise(resolve=>{
      item.resolve=resolve;item.animation=item.lower.animate([{transform:item.lower.style.transform,opacity:1},{transform:'translate(44px,110px) rotate(14deg)',opacity:0}],{duration:380,easing:'cubic-bezier(.22,.7,.3,1)',fill:'both'});
      item.animation.finished.then(()=>{if(preview===item)reset();else resolve();},()=>{if(preview===item)reset();else resolve();});
    });
  }
  return {attach,reset,complete};
}


/** Own the shortcut only while this collection and its active surface are visible. */
export function mountPassPaletteShortcut(root,signal){
  const doc=root.ownerDocument;
  const details=root.querySelector('.collection-search');
  const input=details?.querySelector('input');
  if(!input)return;
  const hidden='[hidden],[inert],[aria-hidden="true"]';
  const editor='input,textarea,select,[role="textbox"],[role="combobox"]';
  const overlays='[popover],dialog[open],[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"]';
  const visible=element=>!element.closest(hidden)&&element.getClientRects().length>0&&doc.defaultView.getComputedStyle(element).visibility==='visible';
  doc.addEventListener('keydown',event=>{
    if(event.key.toLowerCase()!=='k'||event.ctrlKey===event.metaKey||event.altKey||event.shiftKey||event.repeat||event.isComposing||event.defaultPrevented)return;
    if(event.composedPath().some(node=>node.isContentEditable||node.matches?.(editor)))return;
    if(!details.isConnected||!visible(details))return;
    for(const layer of doc.querySelectorAll(overlays)){
      if(!layer.contains(details)&&visible(layer))return;
    }
    event.preventDefault();
    details.open=true;
    input.focus();
  },{signal});
}

/** Adapt the preserved renderer at its data and acknowledgement seams. All
 * deck, search, cut confirmation and card navigation keep their original owners. */
const once=(source,before,after)=>{if(source.split(before).length!==2)throw Error('RESEARCH_PASS_SOURCE_CHANGED:'+before.slice(0,80));return source.replace(before,after);};
// A display-only pass imprint. No customer details, claim token or redemption
// endpoint are encoded. Interleaved 2 of 5 uses one pair of digits per ten runs.
export function passMarks(id){
  if(!id)return '';
  let hash=0;
  for(const c of String(id))hash=(hash*31+c.codePointAt(0))%1000000;
  const digits=String(hash).padStart(6,'0');
  const itf=['11221','21112','12112','22111','11212','21211','12211','11122','21121','12121'];
  let runs='1111';
  for(let pair=0;pair<6;pair+=2){
    for(let index=0;index<5;index++)runs+=itf[digits[pair]][index]+itf[digits[pair+1]][index];
  }
  runs+='211';
  let bars='',x=69;
  for(let i=0;i<runs.length;i++){
    const width=Number(runs[i]);
    if(i%2===0)bars+='M'+x+' 2h'+width+'v16h-'+width+'Z';
    x+=width;
  }
  return '<svg class="pass-marks" viewBox="0 0 129 20" width="129" height="20" style="display:block;max-width:100%;flex:none;margin:0 0 10px" role="img" aria-label="order.ooo · 계란 · 오더 패스 바코드">'+
    '<text data-pass-logo x="0" y="15" fill="#191f28" font-size="15" font-weight="850" letter-spacing="-.65">Order.</text>'+
    '<g data-pass-material="egg"><path fill="#ffae00" d="M53 2c-3 0-6 6-6 10a6 6 0 0 0 12 0c0-4-3-10-6-10Z"/><path d="M52 6q-2 2-2 5" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/></g>'+
    '<path data-pass-barcode fill="#20272b" d="'+bars+'"/></svg>';
}

export function researchDeliveryPassSource(source){
  const container="if($('[data-pass-card]')){";
  const fill="setStatus($('[data-delivery-status]'),'저장된 주문의 납품 정보입니다.');";
  source=once(source,container,container+`
      const style=document.createElement('style');
      style.textContent=\`
        #order-single .qa-pass-flip{display:grid;grid-template-columns:minmax(0,1fr)}
        #order-single .qa-pass-flip>.qa-pass-face{grid-area:1/1;position:relative;inset:auto;box-sizing:border-box;width:100%;height:auto;min-width:0;max-height:none;padding:22px;display:flex;flex-direction:column;overflow:clip;gap:12px}
        #order-single .qa-pass-face[aria-hidden=true]{pointer-events:none}
        #order-single .qa-pass-face :is(p,h2,dl,dd,.pass-marks){margin:0}
        #order-single .qa-pass-face .pass-perforation{position:static;margin:0}
        #order-single .qa-pass-face dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:12px;font-size:14px;line-height:1.5}
        #order-single .qa-pass-face dd{overflow-wrap:anywhere;text-align:right}
        #order-single .qa-pass-face dt{color:#52616f}
        #order-single .qa-pass-face>.btn{margin-top:auto}
        #order-single .qa-pass-face>.row{flex-wrap:wrap}
        #order-single .qa-pass-face .pass-state{font-size:12px}
        #order-single .qa-pass-flip .qa-pass-face>.btn{border:0;border-radius:12px;background:#fff;color:#315de6}
        #order-single .qa-pass-face .pass-marks{margin:0!important}
        @media(prefers-reduced-motion:reduce){#order-single .qa-pass-face{transition:none}}
      \`;
      $('[data-pass-card]').append(style);`);
  source=once(source,'status:order.status,target:order.target',
    "status:({AWAITING_CASH:'입금 대기',AWAITING_CARD:'결제 대기',PAID:'결제 완료',DISPATCHED:'배송 중',RECEIVED:'수령 확인',CANCELLED:'취소'})[order.status]||'상태 확인',target:order.target");
  return once(source,fill,fill+`
        const imprint=(${browserFunction(passMarks)})(order.id);
        for(const face of all('.qa-pass-face'))face.insertAdjacentHTML('afterbegin',imprint);`);
}

export function researchPassesSource(source){
  // Direct links can mount the deck before the introduction installs its controls.
  source=once(source,'const layout=stage&&w.ORDER_CUSTOMER_CONTROLS?.deckLayout(stage,{signal});',
    'const controls=w.ORDER_CUSTOMER_CONTROLS||('+browserFunction(createCustomerControls)+')();const layout=stage&&controls.deckLayout(stage,{signal});');
  source=once(source,'if(stage)w.ORDER_CUSTOMER_CONTROLS?.swipeDeck(stage,{', 'if(stage)controls.swipeDeck(stage,{');
  source=once(source,'function passCard(p,index){','const passMarks='+browserFunction(passMarks)+';\nfunction passCard(p,index){');
  source=once(source,'</strong><div class="pass-perforation">','</strong>${passMarks(p.id)}<div class="pass-perforation">');
  source=once(source,'<p>${p.date}</p><div class="pass-perforation">','<p>${p.date}</p>${passMarks(p.id)}<div class="pass-perforation">');

  source=once(source,'${esc(text)} ${icon(\'close\',14)}</button>',
    '<span class="pass-tag-label">${esc(text)}</span>${icon(\'close\',16)}</button>');
  source=once(source,'지난 견적은 가격이 달라질 수 있어요. 새 견적을 확인해 주세요.',
    '<span>지난 견적은 가격이 달라질 수 있어요.<br>새 견적을 확인해 주세요.</span>');

  source=once(source,"root.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){const details=root.querySelector('.collection-search');if(details){e.preventDefault();details.open=true;details.querySelector('input').focus();}}",
    '('+browserFunction(mountPassPaletteShortcut)+")(root,signal);\n  root.addEventListener('keydown',e=>{");
  source=once(source,'const passes=[','let passes=[');
  // Free text and suggested tags share the same escaped, local filter.
  source=once(source,'if(!dictionary.includes(value)||ids().includes(value))return;', 'if(!value||ids().includes(value))return;');
  source=once(source,"if(first)add(first);", "add(first||input.value.trim());");
  source=once(source,"if(b.dataset.action==='run-search'){populate();input.focus();}", "if(b.dataset.action==='run-search'){if(input.value.trim())add(options()[0]||input.value.trim());else populate();input.focus();}");
  source=once(source,'const sites=[...new Set(passes.map(p=>p.site))];',`
const reviewPasses=passes;
const keyForSite=pass=>pass.siteKey||JSON.stringify([null,null,pass.site]);
function siteChoices(){
  const bySite=new Map(passes.map(pass=>[keyForSite(pass),pass]));
  const groups=new Map();
  for(const [key,pass] of bySite){
    if(!groups.has(pass.site))groups.set(pass.site,[]);
    groups.get(pass.site).push(key);
  }
  for(const group of groups.values())group.sort();
  return Array.from(bySite,([key,pass])=>{
    const group=groups.get(pass.site);
    let hint='';
    if(group.length>1||pass.site==='전체'){
      const uniqueHint=pass.siteHint&&group.filter(id=>bySite.get(id).siteHint===pass.siteHint).length===1;
      hint=uniqueHint?pass.siteHint:'사업장 '+(group.indexOf(key)+1);
    }
    return [key,pass.site,hint];
  });
}
let sites=siteChoices();
function passSite(p){
  const hint=sites.find(([key])=>key===keyForSite(p))?.[2];
  return esc(p.site)+(hint?' <span class="pass-branch">'+esc(hint)+'</span>':'');
}`);
  source=once(source,"p.site===site","keyForSite(p)===site");
  source=once(source,'const dictionary=[...new Set(passes.flatMap','let dictionary=[...new Set(passes.flatMap');
  source=once(source,'const received=new Set();','const received=new Set(passes.filter(p=>p.received).map(p=>p.id));');
  source=once(source,'<span class="pass-date">${p.date}</span>${badge(p)}','${badge(p)}<time class="pass-date">${p.purchaseId?"주문":"견적"} · ${p.date}</time>');
  source=once(source,'<h2>${p.site}</h2><p>${summary(p)}</p>','<h2>${passSite(p)}</h2><p>${summary(p)}</p>');
  source=once(source,'<h2>${p.site}</h2><p>${p.date}</p>', '<h2>${passSite(p)}</h2><p>${p.date}</p>');
  source=once(source,'<strong class="pass-quantity">','<strong class="pass-quantity${p.lines[0][1]==="수량 확인"||p.lines.length>1?" pass-note":""}">');
  source=once(source,'<span>오더 패스</span><button class="icon-btn" data-action="pass-detail"', '<button class="pass-open" data-action="pass-detail"');
  source=once(source,'${p.date} 견적 보기">${icon(\'next\',18)}</button>', '${p.date} ${p.purchaseId?"주문":"견적"} 상세 보기"><span>상세 보기</span>${icon(\'next\',18)}</button>');
  source=once(source,'<strong>${p.site}</strong><small>${summary(p)}</small></span><span class="row-end"><time>${p.date}</time>',
    '<strong>${passSite(p)}</strong><small>${summary(p)} · ${p.lines.length>1?p.lines.length+"개 품목":esc(p.lines[0][1])}</small></span><span class="row-end"><span>${badge(p)}<time>${p.date}</time></span>');
  // The old sample literals never contained markup. Service fields do, so
  // encode every interpolated display value before using the same renderer.
  for(const value of ['p.id','p.date','p.site','summary(p)','p.lines[0][1]','sku','qty','mode'])source=source.replaceAll('${'+value+'}','${esc('+value+')}');
  source=source.replaceAll("'+p.status+'","'+esc(p.status)+'");
  for(const value of ['p.id','p.site','summary(p)'])source=source.replaceAll("'+"+value+"+'","'+esc("+value+")+'");
  source=source.replaceAll('${p.lines.length>1?\'복합 주문\':p.lines[0][1]}','${p.lines.length>1?\'복합 주문\':esc(p.lines[0][1])}');
  source=once(source,"['전체',...sites].map((site,i)=>","[['전체','전체',''],...sites].map(([key,label,hint],i)=>");
  source=once(source,'data-site="${site}"','data-site="${esc(key)}" title="${esc(hint?label+\' · \'+hint:label)}"');
  source=once(source,'>${site}</button>','><span class="pass-site-name">${esc(label)}</span>${hint?`<span class="pass-site-hint"> · ${esc(hint)}</span>`:\'\'}</button>');
  // Use this account's current tags in every search example. The previous
  // static keyword could open an empty suggestion box. Two disjoint tags
  // let the no-results example recover by removing either tag.
  source=once(source,"const terms=state==='results'?['특란']:state==='none'?['샘플카페','특란']:[];",`
    const terms=[];
    const keyword=state==='suggestions'?Array.from(passes[0]?.lines?.[0]?.[0]?.trim()||dictionary.find(Boolean)||'')[0]||'':'';
    if(state==='results'&&dictionary.some(Boolean))terms.push(dictionary.find(Boolean));
    if(state==='none'){
      const first=dictionary.find(Boolean);
      if(first){
        const hits=passes.filter(row=>matches(row,[first]));
        const other=dictionary.find(term=>term&&!hits.some(row=>matches(row,[term])));
        if(other)terms.push(first,other);
      }
    }`);
  source=once(source,"state==='suggestions'?'특':''","esc(keyword)");
  source=once(source,"dictionary.filter(t=>t.includes('특'))","dictionary.filter(t=>t&&t.includes(keyword))");
  source=once(source,"terms.length?'검색 결과':'최근 견적'","terms.length||none?'검색 결과':'최근 견적'");
  source=once(source,"s==='detail'?ticketDetail(passes[0])","s==='detail'&&passes.length?ticketDetail(passes[0])");
  // Consultation consumes the very same escaped detail function as passes and
  // search; attach it where the released drawer module is registered.
  source=once(source,"R.push({id:'drawer',group:","R.push({id:'drawer',renderPassDetail:ticketDetail,reviewConsultationPass:passes.find(row=>row.id==='b17'),group:");
  // Keep the pass silhouette visible while each card's own text geometry is
  // loading. The existing brand mark is the same one used by the empty pass.
  source=once(source,'aria-label="오더 패스 불러오는 중">${passes.map(passCard).join(\'\')}</div>',
    'aria-label="오더 패스 불러오는 중">${passes.map((pass,index)=>passCard(pass,index).replace(\'<div class="pass-perforation">\',\'<span class="loading-ticket-brand" aria-hidden="true">\'+brandDots()+\'</span><div class="pass-perforation">\')).join(\'\')}</div><style>.pass-loading .pass-marks{display:none!important}.pass-loading .order-pass{position:relative}.pass-loading .order-pass[data-r3-skeleton=pending]>.loading-ticket-brand{opacity:1!important}.pass-loading .loading-ticket-brand{position:absolute;inset:0;display:grid;place-items:center;z-index:6;pointer-events:none}.pass-loading .loading-ticket-brand .pass-dots{display:flex;gap:5px}.pass-loading .loading-ticket-brand .pass-dots i{display:block;width:14px;height:14px;border-radius:50%;background:#d3d9e1}</style>');
  source=once(source,"if(s==='loading'&&stage){const skeleton=w.ORDER_COMMON_MOTION?.skeleton(stage);signal.addEventListener('abort',()=>skeleton?.destroy(),{once:true});return()=>controller.abort();}",
    "if(s==='loading'&&stage){const skeletons=[...stage.querySelectorAll('.order-pass')].map(card=>w.ORDER_COMMON_MOTION?.skeleton(card));signal.addEventListener('abort',()=>{for(const skeleton of skeletons)skeleton?.destroy();},{once:true});return()=>controller.abort();}");
  source=once(source,"root.addEventListener('click',e=>{\n    const b=e.target.closest('button'),card=e.target.closest('[data-pass-id]');","root.addEventListener('click',async e=>{\n    const b=e.target.closest('button'),card=e.target.closest('[data-pass-id]');");
  const cutStart=source.indexOf('  let cutStart;'),cutEnd=source.indexOf('  function close(){',cutStart);
  if(cutStart<0||cutEnd<0||source.indexOf('  let cutStart;',cutStart+1)!==-1)throw Error('RESEARCH_PASS_TEAR_SOURCE_CHANGED');
  source=source.slice(0,cutStart)+'  const tearMotion=('+browserFunction(mountPassTearMotion)+')(root,{signal,confirm:()=>toggleCut(true),reduced:()=>api.reduced?.()===true});\n'+source.slice(cutEnd);
  source=once(source,'    area.hidden=false;stage.hidden=true;area.querySelector(\'button\').focus();',`    tearMotion.attach(area);
    const delivery=area.querySelector('[data-action="work-delivery"]');
    if(!p.purchaseId)delivery.remove();
    else delivery.onclick=()=>api.remember?.(p.purchaseId,view,site,sort);
    area.hidden=false;stage.hidden=true;
    area.querySelector('[data-action="tear-ticket"],[data-action="work-quotes"]').focus({preventScroll:true});
    area.querySelector('.ticket-detail').scrollIntoView?.({block:'nearest',behavior:'instant'});`);
  // Keep the same ordered collection for the first paint and subsequent filters.
  source=once(source,'  renderStage(false);return()=>controller.abort();',`  if(api.resume){
    const previous=api.resume;
    view=previous.view;sort=previous.sort;
    if(sites.some(([key])=>key===previous.site))site=previous.site;
    const index=getRows().findIndex(row=>row.purchaseId===previous.id);
    if(index>=0)current=index;
  }
  renderStage(true);
  if(api.resume)open(api.resume.id);
  return()=>controller.abort();`);
  source=once(source,'  function close(){const area=root.querySelector(\'.expanded-pass\');area.hidden=true;stage.hidden=false;stage.querySelector(\'[data-pass-id="\'+selected+\'"]\')?.focus();',`  function close(){
    tearMotion.reset();
    root.querySelector('.expanded-pass').hidden=true;
    stage.hidden=false;
    const target=view==='deck'?stage.children[current]:[...stage.children].find(card=>card.dataset.passId===selected);
    target?.focus();`);
  source=once(source,"if(api.mode==='product'){api.onUnavailable?.('confirm-tear');api.toast?.('아직 연결되지 않은 기능이에요.');return;}",`if(api.mode==='product'){
        if(!api.passReceipt){api.onUnavailable?.('confirm-tear');api.toast?.('아직 연결되지 않은 기능이에요.');return;}
        if(b.disabled)return;const pass=passById(selected),area=root.querySelector('.expanded-pass'),dialog=area.querySelector('.tear-confirm');
        let message=dialog.querySelector('[data-receipt-message]');if(!message){message=document.createElement('p');message.dataset.receiptMessage='';message.setAttribute('role','status');dialog.append(message);}message.textContent='';
        const locked=[...area.querySelectorAll('button')].map(button=>[button,button.disabled]);for(const [button] of locked)button.disabled=true;
        try{const item=await api.passReceipt(pass,b);if(signal.aborted)return;await tearMotion.complete();if(signal.aborted)return;pass.received=true;pass.canReceive=false;pass.revision=item.revision;pass.status='수령 확인';received.add(pass.id);current=0;renderStage(true);close();api.toast?.('수령 확인을 저장했어요.');}
        catch(error){tearMotion.reset();if(!signal.aborted&&error.name!=='AbortError')message.textContent=api.adapter?.message?.(error)||error.message||'수령 확인을 저장하지 못했어요. 다시 시도해 주세요.';}
        finally{if(!signal.aborted)for(const [button,disabled] of locked)button.disabled=disabled;}
        return;
      }`);
  const binding=`
for(const screen of ['passes','search']){
 const module=R.find(item=>item.id===screen),mount=module.mount;
 module.mount=function(root,state,api){
  if(!api.adapter)return mount.call(module,root,state,api);
  if(!w.ORDER_RESEARCH_PASSES)throw Error('RESEARCH_PASSES_INSTALLER_MISSING');
  return w.ORDER_RESEARCH_PASSES.mount(root,state,api,{screen,reviewPasses,render:value=>module.render(value,{variant:api.variant}),mount:(target,value,context)=>mount.call(module,target,value,context),setRows:rows=>{passes=rows;sites=siteChoices();dictionary=[...new Set(passes.flatMap(p=>[p.site,p.date,p.status,...p.lines.flatMap(([sku,,mode])=>[sku,mode])]))];}});
 };
}
`;
  return once(source,'// The account state names remain stable so archived comments still resolve.',binding+'\n// The account state names remain stable so archived comments still resolve.');
}
