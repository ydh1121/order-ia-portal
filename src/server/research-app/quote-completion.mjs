// Serialized into the research wait controller. The supplied BLOUB
// comet_fade pose sets bodyAlpha to clamp((1.95 - time) / .3).
// Drive its title from the exact same visible time, including QA pauses.
export function playQuoteCompletion(root,host,montage,done,preview=false){
  const doc=host.ownerDocument,win=doc.defaultView;
  const title=host.querySelector('h1'),art=host.querySelector('.mf-wait-avatar');
  const quiet=()=>doc.documentElement.hasAttribute('data-review-reduced')||
    win.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const controller=new win.AbortController(),opts={signal:controller.signal};
  const old=art.querySelector(':scope > svg'),slot=doc.createElement('div');
  let player=null,frame=null,previous=null,paused=false,time=0,finished=false;
  const complete=()=>{
    if(finished||opts.signal.aborted)return;
    finished=true;
    done();
  };
  function schedule(){
    if(player&&!finished&&!opts.signal.aborted&&!doc.hidden&&!paused&&frame===null)
      frame=win.requestAnimationFrame(tick);
  }
  function tick(now){
    frame=null;
    if(opts.signal.aborted||finished||doc.hidden||paused)return;
    if(quiet()){if(!preview)complete();return;}
    if(previous!==null)time+=Math.max(0,now-previous)/1000;
    previous=now;
    player.seek(Math.min(1.95,time));
    const opacity=Math.max(0,Math.min(1,(1.95-time)/.3));
    title.style.opacity=String(opacity);
    if(opacity===0)complete();else schedule();
  }
  function changed(){
    previous=null;
    if(frame!==null)win.cancelAnimationFrame(frame);
    frame=null;
    schedule();
  }
  root.addEventListener('r3-wait-pause',()=>{paused=true;changed();},opts);
  root.addEventListener('r3-wait-resume',()=>{paused=false;changed();},opts);
  doc.addEventListener('visibilitychange',changed,opts);
  function destroy(){
    controller.abort();
    if(frame!==null)win.cancelAnimationFrame(frame);
    player?.destroy();slot.remove();
    if(old)old.style.display='';
    title.style.removeProperty('opacity');
  }
  // A real pending response proceeds immediately in reduced motion. Retain
  // the static frame only for the explicitly selected completion preview.
  if(quiet()&&!preview){complete();return {destroy};}
  slot.setAttribute('aria-hidden','true');
  art.append(slot);
  win.BloubR4.mountBloub(slot,montage,{autoplay:false}).then(instance=>{
    if(opts.signal.aborted){instance.destroy();return;}
    player=instance;
    if(old)old.style.display='none';
    schedule();
  }).catch(()=>{slot.remove();if(!preview||!quiet())complete();});
  return {destroy};
}
