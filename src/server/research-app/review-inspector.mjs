// Optional QA inspection of an already running product app. This module never
// mounts product UI, changes routes, submits forms or substitutes app transport.
import {installPinProjection} from '../r3-ui/pin-projection.mjs';

export function installResearchInspector(initialSession,options={}) {
  if(window===parent||location.origin==='null')return null;
  const root=options.root||document.getElementById('order-single');
  if(!root||root!==document.getElementById('order-single')||document.querySelectorAll('#order-single').length!==1)return null;
  if(root.__orderResearchInspector){root.__orderResearchInspector.updateSession(initialSession);return root.__orderResearchInspector;}
  if(document.getElementById('r3-veil')||document.getElementById('r3-pins'))return null;
  const token=value=>typeof value==='string'&&/^[a-zA-Z0-9_.-]{1,128}$/.test(value);
  const validMode=value=>value===undefined||value==='simple'||value==='detailed';
  const modeOf=value=>value?.mode==='detailed'?'detailed':'simple';
  const modeFields=value=>modeOf(value)==='detailed'?{mode:'detailed'}:{};
  const normalize=value=>{
    if(!value||typeof value!=='object'||!token(value.channel)||!token(value.screen)||!token(value.state)||!token(value.variant))return null;
    const artifact=value.artifact||value.hash,viewport=value.viewport??value.width??innerWidth,version=value.version||'current';
    if(!/^[a-f0-9]{64}$/.test(artifact||'')||!Number.isInteger(viewport)||viewport<1||viewport>10000||!['current','recorded'].includes(version)||!validMode(value.mode))return null;
    return {channel:value.channel,artifact,screen:value.screen,state:value.state,variant:value.variant,version,viewport,...modeFields(value)};
  };
  if(!normalize(initialSession))return null;
  const session={},parentOrigin=location.origin;
  const allowed=new Set(['mode','pins','pin-sources','pin-view','visible','restore','motionScenario']);
  const fields=['id','data-action','data-mf-go','data-mf-state','data-op-route','name','for','role','aria-label','class'];
  const anchors=new Map(),pinButtons=new Map(),controls=new Map();let elementIds=new WeakMap(),controlKeys=new WeakMap();
  const annotation=node=>node?.nodeType===1&&Boolean(node.closest('[data-research-annotation]'));
  const annotationMutation=record=>annotation(record.target)||[...record.addedNodes,...record.removedNodes].length>0&&[...record.addedNodes,...record.removedNodes].every(annotation);
  const modalOrder=new Map();let modalSerial=0,pickFocus=null;
  let active=false,disposed=false,picking=false,shown=true,dirty=true,pins=[],selection=[],draftAnchor=null;
  let frame=0,readyFrame=0,readyTimer=0,revision=0,routeRevision=0,pendingRoute=null,previousMissing='',projection=null,panels=null,lastActivity=-Infinity;
  const style=document.createElement('style');style.dataset.researchInspector='';
  style.textContent=`
/* A transformed PC preview mirrors the backdrop outside its rasterized tile.
   Blur the original content within that frame. Leave the sheet and hit testing alone. */
html:has(style[data-research-inspector][data-pc-scaled]) #order-single>.product-auth-sheet>.sheet-dim,
html:has(style[data-research-inspector][data-pc-scaled]) #order-single #order-app-page .ob.footer-open .ob-shade{backdrop-filter:none;-webkit-backdrop-filter:none}
html:has(style[data-research-inspector][data-pc-scaled]) #order-single:has(>.product-auth-sheet)>:is(#order-app-header,#order-app-page,#order-app-quote),
html:has(style[data-research-inspector][data-pc-scaled]) #order-single:has(#order-app-page .ob.footer-open) :is(#order-app-header,.ob.footer-open .ob-stage){filter:blur(5px)}
#r3-veil{position:fixed;inset:0;z-index:2147483647;cursor:crosshair;touch-action:pan-x pan-y;background:transparent;outline:none}
#r3-veil[hidden],.approval-draft-pin[hidden]{display:none!important}
#r3-pins{position:fixed;inset:0;z-index:2147483646;pointer-events:none}
#r3-pins .r3-pin,.approval-draft-pin{position:fixed;transform:translate(-50%,-50%);display:grid;place-items:center;box-sizing:border-box;width:25px;height:25px;border:2px solid white;border-radius:50%;background:#315de6;color:white;font:700 11px/1 system-ui;box-shadow:0 2px 8px #191f2830}
#r3-pins .r3-pin{pointer-events:auto;cursor:pointer;padding:0}
#r3-pins .r3-pin.is-previous{background:#7c3aed}
#r3-pins .r3-pin.is-mixed{background:linear-gradient(135deg,#7c3aed 0 50%,#315de6 50% 100%)}
#r3-pins .r3-pin.is-resolved{border-style:dashed}
#r3-pins .r3-pin.is-resolved:before{content:'✓';position:absolute;left:-5px;bottom:-5px;border-radius:50%;background:white;color:#087f5b;font:800 9px/12px system-ui;width:12px;height:12px}
#r3-pins .r3-pin.is-selected{outline:3px solid #315de655;outline-offset:2px}
@media(forced-colors:none){#r3-pins .r3-pin:focus-visible:not(.is-selected){outline:0}}
#r3-pins .r3-pin.is-previous.is-selected{outline-color:#7c3aed55}
#r3-pins .r3-pin[data-cluster]:not([data-cluster='']):after{content:attr(data-cluster);position:absolute;right:-9px;top:-7px;background:white;color:#315de6;border-radius:8px;font:700 9px/14px system-ui;min-width:14px}
.approval-draft-pin{z-index:2147483647;pointer-events:none;background:white;color:#315de6;border-color:#315de6;font-size:17px}
`;
  const veil=document.createElement('div'),markers=document.createElement('div'),draft=document.createElement('span');
  veil.id='r3-veil';veil.hidden=true;veil.tabIndex=-1;veil.setAttribute('role','group');
  veil.setAttribute('aria-label','코멘트를 남길 위치를 누르세요. Escape로 취소할 수 있습니다.');
  markers.id='r3-pins';markers.setAttribute('aria-label','위치 코멘트');
  draft.className='approval-draft-pin';draft.textContent='+';draft.hidden=true;draft.setAttribute('aria-label','저장 전 위치');
  const annotationNodes=[markers,veil,draft];for(const node of annotationNodes)node.dataset.researchAnnotation='';
  document.head.append(style);document.body.append(markers,veil,draft);
  function visibleModal(dialog){
    if(!dialog.isConnected||!dialog.open)return false;
    try{if(!dialog.matches(':modal'))return false;}catch{return false;}
    for(let node=dialog;node;node=node.parentElement){const css=getComputedStyle(node);if(node.hidden||node.inert||css.display==='none'||['hidden','collapse'].includes(css.visibility))return false;}
    return dialog.getClientRects().length>0;
  }
  function modalHost(){
    for(const dialog of modalOrder.keys())if(!dialog.open||!dialog.isConnected)modalOrder.delete(dialog);
    const dialogs=[...document.querySelectorAll('dialog[open]')].filter(visibleModal);
    if(dialogs.length<2)return dialogs[0]||document.body;
    // Native top-layer order is independent of DOM order. A real hit or focus
    // resolves an existing stack; observed opens also cover sibling dialogs.
    for(const dialog of dialogs){const r=dialog.getBoundingClientRect(),x=Math.max(0,Math.min(innerWidth-1,r.left+r.width/2)),y=Math.max(0,Math.min(innerHeight-1,r.top+r.height/2));
      const hit=document.elementFromPoint?.(x,y);if(!annotation(hit)){const owner=hit?.closest('dialog[open]');if(dialogs.includes(owner))return owner;}}
    const latest=dialogs.filter(dialog=>modalOrder.has(dialog)).sort((a,b)=>modalOrder.get(b)-modalOrder.get(a))[0];
    const focused=document.activeElement?.closest('dialog[open]');
    return latest||(dialogs.includes(focused)?focused:document.body);
  }
  function hostAnnotations(){
    const host=modalHost();let moved=false;
    for(const node of annotationNodes)if(node.parentElement!==host){host.append(node);moved=true;}
    if(picking&&moved&&document.hasFocus())veil.focus({preventScroll:true});
    return host;
  }
  function modalEvent(event){
    if(event.target?.localName!=='dialog')return;
    if(event.type==='beforetoggle'&&event.newState==='open')modalOrder.set(event.target,++modalSerial);
    schedule();
  }
  for(const type of ['beforetoggle','close'])addEventListener(type,modalEvent,true);
  const send=(type,payload={})=>{if(!disposed)parent.postMessage({scope:'ORDER_R3_FRAME',channel:session.channel,artifact:session.artifact,type,payload},parentOrigin);};
  const activityTypes=['pointerdown','keydown','input','wheel'];
  function activity(event){
    if(disposed||!active||event.isTrusted!==true||!root.contains(event.target)||annotation(event.target))return;
    const now=Date.now();if(now-lastActivity<30000)return;lastActivity=now;send('userActivity');
  }
  for(const type of activityTypes)addEventListener(type,activity,{capture:true,passive:true});
  const validAnchor=a=>a&&token(a.id)&&a.instance===session.screen&&a.artifactHash===session.artifact&&validMode(a.mode)&&modeOf(a)===modeOf(session)&&[a.x,a.y].every(v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1);
  // Capture before the released projection/panel listeners. Their parent and
  // identity checks support either iframe origin; this research app also binds
  // messages to the same origin and the exact inspection-only allow-list.
  function gate(event){
    const m=event.data;if(m?.scope!=='ORDER_R3_HOST')return;
    // The separate review bridge owns researchSelect and validates its payload.
    // A pending route must still accept that host acknowledgement; ordinary
    // inspection commands remain suspended until updateSession succeeds.
    const acknowledgement=m.type==='researchSelect';
    if(disposed||!active&&!acknowledgement||event.source!==parent||event.origin!==parentOrigin||m.channel!==session.channel||m.artifact!==session.artifact||!acknowledgement&&!allowed.has(m.type))event.stopImmediatePropagation();
  }
  addEventListener('message',gate,true);
  function hash(value){let h=2166136261;for(const c of value)h=Math.imul(h^c.charCodeAt(0),16777619);return(h>>>0).toString(36);}
  // A new pin can follow a unique control through a style or wrapper change.
  // Store a fingerprint of identifiers only, never field values or page text.
  function controlKey(el){
    const names=['id','data-action','data-mf-go','data-mf-state','data-op-route','name','for','aria-label'];
    const values=names.map(name=>el.getAttribute(name)||'');
    if(!values.some(Boolean))return null;
    const key=JSON.stringify([el.localName,...values]);
    return 'k-'+hash(key)+'-'+hash([...key].reverse().join(''));
  }
  function lookupPin(anchor,sourceArtifact){
    if(dirty)index();
    if(anchor.locator){
      const control=controls.get(anchor.locator);
      return control&&elementIds.get(control);
    }
    // The old mixed fixture regenerated its panel ID even when opening
    // the recorded release. Its sole 278 × 382.96875 panel was verified on
    // that release at 390px. Only translate this exact archived path into
    // the corresponding seeded example. Never use a nearby row or a ratio.
    if(sourceArtifact==='cbc9eabd5b91f94b2efc868ea72528d3ea88ba80e72170c672f9993fdcae7a0a'&&
       anchor.id==='a-7fjh70'&&session.screen==='q4'&&session.state==='mixed'&&
       session.variant==='email'&&session.viewport===390&&session.mode==='detailed'){
      const panels=root.querySelectorAll('#section-q4 .q4-body-item[data-q4-body-line="sku-review-mixed-large-30"] > .q4-body-panel > .q4-body-panel-inner');
      return panels.length===1?elementIds.get(panels[0]):null;
    }
    const el=anchors.get(anchor.id);
    if(el?.matches('#order-app-page .ob-stage > footer > button[data-company-open]'))return anchor.id;
    return el&&el!==root&&el.closest('[id]:not(#order-single,#order-app-page,#order-app-quote,#order-app-header),[data-action],[data-mf-go],[data-mf-state],[data-op-route],[name],[for],[aria-label]')?anchor.id:null;
  }
  function index(){
    controls.clear();controlKeys=new WeakMap();
    anchors.clear();elementIds=new WeakMap();const paths=new WeakMap(),focusPaths=new WeakMap(),buckets=new Map(),primary=new Map();
    for(const el of root.querySelectorAll('*')){
      if(annotation(el)||el.parentElement?.closest('svg')||['STYLE','SCRIPT','META'].includes(el.tagName))continue;
      const key=controlKey(el);
      if(key){controls.set(key,controls.has(key)?null:el);controlKeys.set(el,key);}
      const values=[el.localName,...fields.map(name=>el.getAttribute(name)||'')],fingerprints=new Set([values.join('|')]);
      // Older sessions kept this class on the shared page after leaving a
      // workflow. Recognize both exact paths, including on a direct reload.
      // Descendants still have to be unique. Never ignore arbitrary classes.
      if(el.id==='order-app-page'&&el.parentElement===root&&
        (values.at(-1)===''||values.at(-1)==='research-workflow')){
        fingerprints.add([...values.slice(0,-1),values.at(-1)?'':'research-workflow'].join('|'));
      }
      // A simple order prompt can be pinned during its validation shake.
      // Accept just that wheel's two class states, without moving the pin.
      if(el.matches('#simple-order-kinds > .period-track > .period-wheel[role=listbox]')){
        const classes=[...el.classList].filter(name=>name!=='code1-validation-shake').join(' ');
        for(const value of [classes,classes+' code1-validation-shake'])fingerprints.add([...values.slice(0,-1),value].join('|'));
      }
      // Auth inputs may finish mounting before or after native autofocus. The
      // product's known field focus class must not invalidate an already saved
      // pin on reload. Retain its original id and add exact-path aliases for
      // those two presentation states; never edit the anchor or product DOM.
      if(el.matches('.t-input-wrap')&&el.querySelector('input,select,textarea')){
        const classes=[...el.classList].filter(name=>name!=='is-focused').join(' ');
        for(const value of [classes,classes+' is-focused'])fingerprints.add([...values.slice(0,-1),value].join('|'));
      }
      const path=(paths.get(el.parentElement)||'screen')+'/'+values.join('|');paths.set(el,path);primary.set(el,'a-'+hash(path));
      const parents=focusPaths.get(el.parentElement)||[paths.get(el.parentElement)||'screen'];
      let variants=[...new Set(parents.flatMap(parent=>[...fingerprints].map(value=>parent+'/'+value)))];
      if(variants.length>8)variants=[path];focusPaths.set(el,variants);
      for(const value of variants){const id='a-'+hash(value);if(!buckets.has(id))buckets.set(id,new Set());buckets.get(id).add(el);}
    }
    anchors.set('screen',root);elementIds.set(root,'screen');
    for(const [id,nodes] of buckets)if(nodes.size===1)anchors.set(id,[...nodes][0]);
    for(const [el,id] of primary)if(anchors.get(id)===el)elementIds.set(el,id);
    dirty=false;
  }
  function identity(el){while(el&&root.contains(el)){const id=elementIds.get(el);if(id&&anchors.get(id)===el)return id;el=el.parentElement;}return 'screen';}
  function schedule(){if(!frame&&!disposed)frame=requestAnimationFrame(()=>{frame=0;paint();});}
  const watchedAnimations=new WeakSet(),observedGeometry=new Set();
  const host=window.frameElement, bound=host?.closest('.preview-bound');
  function previewSize(){
    if(bound)style.toggleAttribute('data-pc-scaled',innerWidth>=768&&host.getBoundingClientRect().width<innerWidth-.5);
  }
  const resizeObserver=typeof ResizeObserver==='function'?new ResizeObserver(()=>{previewSize();schedule();}):null;
  if(bound){previewSize();resizeObserver?.observe(bound);}
  function followGeometry(){
    const elements=new Set([root]);
    for(const anchor of [...pins.map(pin=>pin.anchor),draftAnchor])if(validAnchor(anchor)){const el=anchors.get(anchor.id);if(el)elements.add(el);}
    if(resizeObserver){
      for(const el of observedGeometry)if(!elements.has(el)){resizeObserver.unobserve(el);observedGeometry.delete(el);}
      for(const el of elements)if(!observedGeometry.has(el)){observedGeometry.add(el);resizeObserver.observe(el);}
    }
    if(!pins.length&&!draftAnchor)return;
    // Web Animations move transformed sheets without DOM mutations, scroll or
    // resize events. Follow finite motion and repaint once more when it settles.
    const animations=root.getAnimations?.({subtree:true})||[];
    for(const animation of animations){
      const timing=animation.effect?.getComputedTiming?.();
      if(timing?.iterations===Infinity)continue;
      if(!watchedAnimations.has(animation)){
        watchedAnimations.add(animation);
        animation.finished?.then(schedule,schedule);
      }
      if(animation.pending||animation.playState==='running')schedule();
    }
  }
  function position(a){
    if(!validAnchor(a))return null;
    const el=anchors.get(a.id);if(!el?.getClientRects().length)return null;
    const rect=el.getBoundingClientRect(),x=rect.left+a.x*rect.width,y=rect.top+a.y*rect.height;
    return x>=0&&y>=0&&x<=innerWidth&&y<=innerHeight?{x,y}:null;
  }
  function clearMarkers(){markers.replaceChildren();pinButtons.clear();}
  function paint(){
    hostAnnotations();if(dirty)index();draft.hidden=true;
    if(!active||!shown||picking){clearMarkers();return;}
    const groups=new Map(),missing=[];
    pins.forEach((pin,i)=>{
      if(!validAnchor(pin.anchor)||!anchors.has(pin.anchor.id)){missing.push(pin.id);return;}
      const point=position(pin.anchor);
      if(!point){
        // Removed copy can leave an empty live region, or a control may be
        // collapsed until the user opens it. Offer the original in either
        // case. Offscreen controls with layout boxes are still scrollable.
        if(session.version==='current'&&pin.previous&&!anchors.get(pin.anchor.id).getClientRects().length)missing.push(pin.id);
        return;
      }
      const key=Math.round(point.x/18)+':'+Math.round(point.y/18);
      if(!groups.has(key))groups.set(key,{...point,pins:[]});
      groups.get(key).pins.push({...pin,ordinal:Number.isSafeInteger(pin.ordinal)&&pin.ordinal>0?pin.ordinal:i+1});
    });
    const rendered=[];
    for(const group of groups.values()){
      const list=group.pins,ids=list.map(pin=>pin.id),previous=list.filter(pin=>pin.previous===true).length,current=list.length-previous,resolved=list.every(pin=>pin.resolved===true);
      // Motion changes positions continuously. Keep an unchanged cluster's
      // button attached so focus, pointer hits and DOM measurements stay valid.
      const key=JSON.stringify(ids);let b=pinButtons.get(key);
      if(!b){b=document.createElement('button');b.type='button';b.className='r3-pin';pinButtons.set(key,b);}
      rendered.push(b);const label=String(list[0].ordinal);if(b.textContent!==label)b.textContent=label;
      b.style.left=group.x+'px';b.style.top=group.y+'px';
      b.dataset.cluster=list.length>1?'+'+(list.length-1):'';b.dataset.previousCount=String(previous);b.dataset.currentCount=String(current);
      b.classList.toggle('is-previous',previous===list.length);b.classList.toggle('is-mixed',previous>0&&current>0);b.classList.toggle('is-resolved',resolved);b.classList.toggle('is-selected',ids.some(id=>selection.includes(id)));
      b.setAttribute('aria-label',(previous===list.length?'이전 ':'')+'위치 코멘트 '+list.map(pin=>pin.ordinal).join(', ')+'번 열기'+(previous>0&&current>0?' · 이전 '+previous+'개, 현재 '+current+'개':'')+(resolved?' · 해결됨':''));
      b.onclick=event=>{event.preventDefault();event.stopPropagation();send('openPins',{ids});};
    }
    const retained=new Set(rendered);
    for(const [key,button] of pinButtons)if(!retained.has(button)){button.remove();pinButtons.delete(key);}
    let cursor=markers.firstChild;
    for(const button of rendered){if(button===cursor)cursor=cursor.nextSibling;else markers.insertBefore(button,cursor);}
    const signature=JSON.stringify(missing);if(signature!==previousMissing){previousMissing=signature;send('missing',{ids:missing});}
    const point=position(draftAnchor);if(point){draft.hidden=false;draft.style.left=point.x+'px';draft.style.top=point.y+'px';}
    followGeometry();
  }
  function setPicking(on){
    const wasPicking=picking,focused=document.activeElement;
    picking=Boolean(active&&on);
    const host=hostAnnotations();veil.hidden=!picking;
    if(picking&&!wasPicking)pickFocus=host!==document.body&&host.contains(focused)&&!annotation(focused)?focused:null;
    if(picking)veil.focus({preventScroll:true});
    else{const restore=pickFocus;pickFocus=null;
      if(wasPicking&&focused===veil&&document.hasFocus()&&restore?.isConnected&&restore.getClientRects().length&&!restore.closest('[hidden],[inert]')&&(host===document.body||host.contains(restore)))restore.focus({preventScroll:true});}
    schedule();
  }
  function safeScroll(){
    const scrolling=document.scrollingElement||document.documentElement,list=[{id:'document',x:Math.max(0,scrolling.scrollLeft),y:Math.max(0,scrolling.scrollTop)}];
    for(const [id,el] of anchors)if(el!==root&&(el.scrollTop||el.scrollLeft))list.push({id,x:Math.max(0,el.scrollLeft),y:Math.max(0,el.scrollTop)});
    return list.slice(0,24);
  }
  function visibleLayers(){return [...root.querySelectorAll('[aria-expanded=true],[open],dialog[open],[aria-modal=true],[data-r3-popup]:not([hidden])')].filter(el=>!annotation(el)&&(el.checkVisibility?el.checkVisibility():el.getClientRects().length)).map(identity).filter((id,i,all)=>all.indexOf(id)===i).slice(0,24);}
  function choose(x,y){
    if(!active||!picking||![x,y].every(Number.isFinite))return;
    if(dirty)index();veil.style.pointerEvents='none';markers.style.visibility='hidden';
    let under;try{under=document.elementFromPoint(x,y);}finally{veil.style.pointerEvents='';markers.style.visibility='';}
    const id=identity(under),el=anchors.get(id),rect=el.getBoundingClientRect(),unit=n=>Math.max(0,Math.min(1,n));
    const anchor={id,instance:session.screen,x:unit((x-rect.left)/Math.max(1,rect.width)),y:unit((y-rect.top)/Math.max(1,rect.height)),viewport:{width:innerWidth,height:innerHeight},scale:window.visualViewport?.scale||1,scroll:safeScroll(),layers:visibleLayers(),artifactHash:session.artifact,...modeFields(session)};
    const key=controlKeys.get(el);
    if(key&&controls.get(key)===el)anchor.locator=key;
    send('point',anchor);
  }
  // Only the annotation veil consumes pointer input while the reviewer is
  // choosing a point. App inputs, submit events and navigation are untouched.
  const pointerTypes=['pointerdown','pointerup','click','dblclick','contextmenu','dragstart','drop'];
  function pointEvent(event){if(!active||!picking||!event.composedPath().includes(veil))return;event.preventDefault();event.stopImmediatePropagation();if(event.type==='click'&&event.button===0)choose(event.clientX,event.clientY);}
  for(const type of pointerTypes)addEventListener(type,pointEvent,true);
  function keyEvent(event){
    if(!active||!picking||event.isComposing)return;
    if(event.target!==veil&&event.key!=='Escape')return;
    if(!['Escape','c','C'].includes(event.key))return;
    event.preventDefault();event.stopImmediatePropagation();setPicking(false);send('cancelPick');
  }
  addEventListener('keydown',keyEvent,true);
  function restore(anchor){
    if(dirty)index();if(!validAnchor(anchor)||!anchors.has(anchor.id))return;
    for(const id of Array.isArray(anchor.layers)?anchor.layers.slice(0,24):[]){const el=anchors.get(id);if(el?.matches('details'))el.open=true;else if(el?.matches('[data-r3-popup]'))el.hidden=false;}
    for(const scroll of Array.isArray(anchor.scroll)?anchor.scroll.slice(0,24):[]){
      if(!scroll||![scroll.x,scroll.y].every(n=>Number.isFinite(n)&&n>=0))continue;
      const el=scroll.id==='document'?document.scrollingElement||document.documentElement:anchors.get(scroll.id);el?.scrollTo?.(scroll.x,scroll.y);
    }
    anchors.get(anchor.id).focus?.({preventScroll:true});schedule();
  }
  function receive(event){
    const m=event.data;if(disposed||!active||event.source!==parent||event.origin!==parentOrigin||m?.scope!=='ORDER_R3_HOST'||m.channel!==session.channel||m.artifact!==session.artifact)return;
    if(m.type==='mode')setPicking(m.payload===true);
    // Match the released projection: attribute-only focus classes keep their
    // indexed identity until a child-list mutation or explicit identity reset.
    else if(m.type==='pins'){pins=Array.isArray(m.payload)?m.payload.filter(p=>p&&typeof p.id==='string').slice(0,2000):[];schedule();}
    else if(m.type==='pin-view'){draftAnchor=m.payload?.draft||null;selection=Array.isArray(m.payload?.selected)?m.payload.selected.filter(id=>typeof id==='string').slice(0,2000):[];schedule();}
    else if(m.type==='visible'){shown=m.payload===true;schedule();}
    else if(m.type==='restore')restore(m.payload);
  }
  function releaseHelpers(){projection?.dispose();panels?.dispose();projection=null;panels=null;}
  function routeData(value){
    if(!value||!token(value.screen)||!token(value.state)||!token(value.variant)||!validMode(value.mode))return null;
    const route={screen:value.screen,state:value.state,variant:value.variant,mode:modeOf(value)};
    for(const key of ['kind','build'])if(token(value[key]))route[key]=value[key];
    if(typeof value.parent==='string'&&/^[a-zA-Z0-9_./-]{1,240}$/.test(value.parent))route.parent=value.parent;
    else if(value.parent&&typeof value.parent==='object'){const p={};for(const key of ['screen','state','variant','mode','kind'])if(token(value.parent[key]))p[key]=value.parent[key];if(Object.keys(p).length)route.parent=p;}
    return route;
  }
  function routeChanged(event){
    const route=routeData(event.detail);if(disposed||!route||!['application','review'].includes(event.detail.origin))return;
    active=false;revision++;pendingRoute=route;cancelAnimationFrame(readyFrame);clearTimeout(readyTimer);readyFrame=0;readyTimer=0;setPicking(false);pins=[];selection=[];draftAnchor=null;previousMissing='';clearMarkers();draft.hidden=true;
    releaseHelpers();dirty=true;
    // A host-requested inspection route already has its own artifact lookup.
    // It still suspends the old identity until that explicit acknowledgement.
    if(event.detail.origin==='application'){routeRevision++;send('researchRoute',{route,routeRevision});}
  }
  function updateSession(next){
    if(disposed)return false;
    const value=normalize(next);if(!value||document.getElementById('order-single')!==root||!root.isConnected)return false;
    if(next.routeRevision!==undefined&&next.routeRevision!==routeRevision)return false;
    if(pendingRoute&&(['screen','state','variant'].some(key=>pendingRoute[key]!==value[key])||modeOf(pendingRoute)!==modeOf(value)))return false;
    active=false;revision++;cancelAnimationFrame(readyFrame);clearTimeout(readyTimer);releaseHelpers();removeEventListener('message',receive);
    delete session.mode;Object.assign(session,value);pendingRoute=null;pins=[];selection=[];draftAnchor=null;previousMissing='';dirty=true;setPicking(false);
    const states=Array.isArray(options.authStates)?options.authStates.slice():[];
    if(['login','signup','otp','password','terms'].includes(session.screen)&&!states.some(entry=>entry?.[0]===session.screen&&entry?.[1]===session.state))states.push([session.screen,session.state]);
    if(typeof options.installPanels==='function')panels=options.installPanels(session,states);
    projection=installPinProjection(session,lookupPin);addEventListener('message',receive);active=true;index();schedule();
    const expected=revision;
    const ready=()=>{cancelAnimationFrame(readyFrame);clearTimeout(readyTimer);readyFrame=0;readyTimer=0;if(!disposed&&active&&expected===revision)send('ready',{routeRevision,version:session.version,...modeFields(session)});};
    // Hidden evidence frames may not receive animation frames. The app has
    // already completed its module mount before this optional inspector starts.
    readyFrame=requestAnimationFrame(ready);readyTimer=setTimeout(ready,50);
    return true;
  }
  function changed(records){
    if(Array.isArray(records)){records=records.filter(record=>!annotationMutation(record));if(!records.length)return;}
    if(!Array.isArray(records)||records.some(record=>record.type==='childList'&&root.contains(record.target)))dirty=true;
    if(Array.isArray(records))for(const record of records)if(record.type==='attributes'&&record.attributeName==='open'&&record.oldValue===null&&record.target.open)modalOrder.set(record.target,++modalSerial);
    schedule();
  }
  const observer=new MutationObserver(changed);observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeOldValue:true,attributeFilter:['open','hidden','inert']});
  const geometryEvents=['animationstart','animationend','animationcancel','transitionrun','transitionend','transitioncancel','click','pointerdown','keydown','input','change'];
  for(const type of geometryEvents)root.addEventListener(type,schedule,true);
  document.fonts?.ready?.then(schedule,()=>{});document.fonts?.addEventListener('loadingdone',schedule);
  addEventListener('order:research-route',routeChanged);addEventListener('scroll',schedule,true);addEventListener('resize',schedule);
  root.addEventListener('r3-motion-identity-reset',changed);
  function dispose(){
    if(disposed)return;setPicking(false);disposed=true;active=false;revision++;cancelAnimationFrame(frame);cancelAnimationFrame(readyFrame);clearTimeout(readyTimer);observer.disconnect();resizeObserver?.disconnect();observedGeometry.clear();releaseHelpers();modalOrder.clear();
    removeEventListener('message',gate,true);removeEventListener('message',receive);removeEventListener('keydown',keyEvent,true);removeEventListener('order:research-route',routeChanged);removeEventListener('scroll',schedule,true);removeEventListener('resize',schedule);removeEventListener('pagehide',dispose);
    for(const type of pointerTypes)removeEventListener(type,pointEvent,true);root.removeEventListener('r3-motion-identity-reset',changed);
    for(const type of ['beforetoggle','close'])removeEventListener(type,modalEvent,true);
    for(const type of activityTypes)removeEventListener(type,activity,true);
    for(const type of geometryEvents)root.removeEventListener(type,schedule,true);
    document.fonts?.removeEventListener('loadingdone',schedule);
    clearMarkers();veil.remove();markers.remove();draft.remove();style.remove();if(root.__orderResearchInspector===api)delete root.__orderResearchInspector;
  }
  const api={updateSession,dispose,inspect:()=>({active,picking,routeRevision,pendingRoute:pendingRoute?{...pendingRoute}:null,session:{...session}})};
  root.__orderResearchInspector=api;addEventListener('pagehide',dispose,{once:true});updateSession(initialSession);
  return api;
}
