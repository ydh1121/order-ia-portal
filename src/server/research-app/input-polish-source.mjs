import {researchEvidencePageSource} from './evidence-fixture-source.mjs';
/** Preserve the shared input/IME owner. The mirror uses the native line's
 * fractional advances and floating-field baseline instead of rounded offsets. */
export function researchInputMotionSource(source){
  const replace=(before,after)=>{
    if(source.split(before).length!==2)throw Error('RESEARCH_INPUT_MOTION_SOURCE_CHANGED:'+before.slice(0,72));
    source=source.replace(before,after);
  };
  // All editors registered by bindNumericInputs share this path, including
  // generated rows and dates. Keep the regular input owner, IME and selection.
  replace('   record.make=ch=>{',`   record.numeric=input.matches('input[data-numeric-state],input[type=number],[data-research-quote] input[inputmode=numeric]');
   record.make=ch=>{`);
  // Committing a syllable can happen while the software keyboard pans the
  // viewport. Keep the native text and caret through commit, including mobile
  // keyboards that insert whole Korean words without composition events.
  replace(' function bindInputs(scope=doc){',` function bindInputs(scope=doc){
  const touchInput=win.matchMedia?.('(any-pointer:coarse)')?.matches;`);
  replace('   if(before.value===next)return;',String.raw`   if(touchInput&&(finishingComposition.has(input)||input.tagName==='TEXTAREA'||/\p{Script=Hangul}/u.test(next)||/\p{Script=Hangul}/u.test(before.value))){
    stop(input);return;
   }
   if(before.value===next)return;`);
  // In a nested scroller, even a dialog-relative copy can stay behind for a
  // frame. On touch screens animate only inside a local field container.
  replace("const portal=input.closest('dialog,[popover]');",`const parent=input.offsetParent;
   const field=input.closest('[data-research-quote] .ui-egg-number,[data-research-quote] .order-date-anchor,.product-auth-sheet .ui-email-field,.product-auth-sheet .input-shell')
    ||(touchInput&&parent?.matches('.qa-combo,.ui-email-field,.ui-input-field,.q3-editor-field,.ui-search-field,.input-shell,.ui-phone-shell')?parent:null);
   if(field?field!==parent:touchInput)return null;
   const portal=field||input.closest('dialog,[popover]');`);
  // A reflow or a moved editor must release the native text before paint.
  replace('record.layer.scrollTop=input.scrollTop;return true;',`record.layer.scrollTop=input.scrollTop;
   if(portal&&!portal.matches('dialog,[popover]')){
    const painted=record.layer.getBoundingClientRect();
    return portal===input.offsetParent&&Math.abs(painted.top-box.top)<1&&Math.abs(painted.left-box.left)<1;
   }
   return true;`);
  replace('   place(input,record);drawCaret(input,record);wake(input,record);',
    '   if(!place(input,record)){stop(input);return;}drawCaret(input,record);wake(input,record);');
  // An overflowing native field clips its text at the content edge. Scrolling
  // a mirror would paint into both the label inset and the clear button.
  replace("if(reduced()||!input.animate||selected(input)||input.closest('.shows-message'))",
    "if(reduced()||!input.animate||selected(input)||input.closest('.shows-message')||(input.closest('.product-auth-sheet .field')&&(input.scrollLeft||input.scrollWidth>input.clientWidth)))");
  // Grouping, stepping and segmented entries already set a native selection.
  // Spring only the glyphs. Replaying the old offset in a second caret starts
  // it at zero on first entry and makes it lag behind fast typing or a paste.
  const caretGuard="input.tagName==='INPUT'&&doc.activeElement===input&&Number.isInteger(before.selection)";
  replace(caretGuard,caretGuard+"&&(!record.numeric||!input.closest('[data-research-quote]'))");
  // Trusted input can flush a capture microtask before the numeric owner
  // formats 9999 as 9,999. Observe its accepted, grouped value on bubble.
  // Compositions publish their own accepted input through the same owner.
  // Segmented dates stop bubbling and never insert grouping separators.
  replace('finishingComposition.add(e.target);queue(e.target);',
    "finishingComposition.add(e.target);if(!afterGrouping(e.target))queue(e.target);");
  replace("  on('input',e=>{if(!allowed(e.target)||e.isComposing||composing.has(e.target))return;queue(e.target);});",`
  const afterGrouping=el=>el.matches?.('input[data-numeric-state]:not([data-order-date-part])');
  const edited=e=>{if(allowed(e.target)&&!e.isComposing&&!composing.has(e.target))queue(e.target);};
  on('input',e=>{if(!afterGrouping(e.target))edited(e);});
  scope.addEventListener('input',e=>{if(afterGrouping(e.target))edited(e);},{signal:controller.signal});`);
  const before="const paddingTop=input.tagName==='TEXTAREA'?parseFloat(cs.paddingTop)||0:Math.max(parseFloat(cs.paddingTop)||0,((input.offsetHeight||box.height)-(parseFloat(cs.lineHeight)||parseFloat(cs.fontSize)*1.2))/2);";
  const after="const insetTop=parseFloat(cs.paddingTop)||0,insetBottom=parseFloat(cs.paddingBottom)||0,borderTop=parseFloat(cs.borderTopWidth)||0,borderBottom=parseFloat(cs.borderBottomWidth)||0,lineHeight=parseFloat(cs.lineHeight)||parseFloat(cs.fontSize)*1.2;const layoutHeight=/^[\\d.]+px$/.test(cs.height)?parseFloat(cs.height)+(cs.boxSizing==='content-box'?insetTop+insetBottom+borderTop+borderBottom:0):input.offsetHeight||box.height;const paddingTop=input.tagName==='TEXTAREA'?insetTop:insetTop+Math.max(0,(layoutHeight-borderTop-borderBottom-insetTop-insetBottom-lineHeight)/2);";
  replace(before,after);
  replace('  function caretTarget(record,index){',String.raw`  function alignNativeGlyphs(input,record){
   if(input.tagName!=='INPUT'||!doc.createRange)return;
   const range=doc.createRange();if(typeof range.getBoundingClientRect!=='function')return;
   const measure=record.measure||(record.measure=doc.createElement('span'));
   if(!measure.isConnected){measure.className='r3-input-measure';measure.setAttribute('aria-hidden','true');Object.assign(measure.style,{position:'absolute',left:'0',top:'0',width:'max-content',whiteSpace:'pre',visibility:'hidden',pointerEvents:'none',font:'inherit',letterSpacing:'inherit',wordSpacing:'inherit'});record.layer.append(measure);}
   const cs=win.getComputedStyle(input);for(const key of ['fontKerning','fontFeatureSettings','fontVariationSettings','fontVariantLigatures','fontVariantNumeric','fontWeight']){measure.style[key]=cs[key];record.line.style[key]=cs[key];}
   if(input.closest('[data-research-quote]')&&['center','right','end'].includes(cs.textAlign)){
    Object.assign(record.line.style,{width:'max-content',marginLeft:'auto',marginRight:cs.textAlign==='center'?'auto':'0',textAlign:'left'});
   }
   const text=record.chars.map(ch=>record.type==='password'?'•':ch).join('');measure.textContent=text;
   if(!text){record.nativeMetrics=true;measure.remove();return;}
   const full=measure.getBoundingClientRect(),width=parseFloat(win.getComputedStyle(measure).width),scale=full.width&&width?full.width/width:1;
   if(!full.width){measure.remove();return;}
   const widths=[];range.setStart(measure.firstChild,0);let offset=0,advance=0;
   for(let index=0;index<record.chars.length;index++){
    offset+=record.type==='password'?1:record.chars[index].length;range.setEnd(measure.firstChild,offset);
    const next=(range.getBoundingClientRect().right-full.left)/scale;
    widths.push(Math.max(0,next-advance));advance=next;
   }
   // Read the whole run before resizing any glyph to avoid one layout per digit.
   widths.forEach((width,index)=>{record.glyphs[index].style.width=width+'px';});
   record.nativeMetrics=true;measure.remove();
  }
  function glyphPosition(record,span,includeMotion=false){
   if(!record.nativeMetrics)return {x:span.offsetLeft,y:span.offsetTop};
   let x=0;for(const glyph of record.glyphs){if(glyph===span)break;x+=parseFloat(glyph.style.width)||0;}
   const shift=includeMotion?win.getComputedStyle(span).translate?.split(/\s+/).map(parseFloat)||[]:[];
   return {x:x+(shift[0]||0),y:span.offsetTop+(shift[1]||0)};
  }
  function caretTarget(record,index){`);
  replace('if(units>=index)return record.glyphs[i].offsetLeft;','if(units>=index)return glyphPosition(record,record.glyphs[i]).x;');
  replace('return last?last.offsetLeft+last.offsetWidth:0;','return last?glyphPosition(record,last).x+(record.nativeMetrics?parseFloat(last.style.width)||0:last.offsetWidth):0;');
  replace('record.glyphs=record.chars.map(ch=>{const span=record.make(ch);line.append(span);return span;});','record.glyphs=record.chars.map(ch=>{const span=record.make(ch);line.append(span);return span;});alignNativeGlyphs(input,record);');
  replace("const positions=new Map(record.glyphs.map(span=>{const shift=win.getComputedStyle(span).translate?.split(/\\s+/).map(parseFloat)||[];return [span,{x:span.offsetLeft+(shift[0]||0),y:span.offsetTop+(shift[1]||0)}];}));","const positions=record.numeric?null:new Map(record.glyphs.map(span=>[span,glyphPosition(record,span,true)]));");
  // Changing 999 to 1,000 must never leave old glyphs painted underneath.
  // New digits appear together at their final x positions with a short spring.
  replace('   for(const span of removed){',`   for(const span of removed){
    if(record.numeric){record.enter.get(span)?.cancel();record.enter.delete(span);span.remove();continue;}`);
  replace("    const flight=motion(input,record,span,[{transform:'translateY(14px)",`    if(record.numeric){
     const spring=motion(input,record,span,[{transform:'translateY(4px) scaleY(.92)'},{transform:'translateY(-1.5px) scaleY(1.04)',offset:.5},{transform:'translateY(.5px)',offset:.78},{transform:'none'}],{duration:220,easing:'cubic-bezier(.2,.8,.2,1)'},()=>record.enter.delete(span));
     if(spring)record.enter.set(span,spring);return span;
    }
    const flight=motion(input,record,span,[{transform:'translateY(14px)`);
  replace('record.glyphs.splice(start,0,...inserted);record.chars=b;record.value=next;','record.glyphs.splice(start,0,...inserted);record.chars=b;record.value=next;alignNativeGlyphs(input,record);');
  replace('const from=positions.get(span);if(!from)continue;', 'const from=positions?.get(span);if(!from)continue;');
  replace('const x=from.x-span.offsetLeft,y=from.y-span.offsetTop;','const current=glyphPosition(record,span),x=from.x-current.x,y=from.y-current.y;');
  replace("media?.addEventListener?.('change',stopAll,{signal:controller.signal});",`media?.addEventListener?.('change',stopAll,{signal:controller.signal});doc.fonts?.addEventListener?.('loadingdone',stopAll,{signal:controller.signal});
  if(touchInput)for(const event of ['resize','scroll'])win.visualViewport?.addEventListener(event,stopAll,{signal:controller.signal});`);
  return source.includes('async function addFile(f,gen){')?researchEvidencePageSource(source):source;
}
