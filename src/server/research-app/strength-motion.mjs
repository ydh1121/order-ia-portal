// A local display estimate. The original creation rule still decides whether
// signup or reset can proceed. Never retain the value or send it for scoring.
export function createStrengthMeter(meetsPasswordRule){
  const runs=['0123456789','abcdefghijklmnopqrstuvwxyz','qwertyuiop','asdfghjkl','zxcvbnm'];
  const sequences=new Set();
  for(const row of runs){
    for(let i=0;i+4<=row.length;i++){
      const part=row.slice(i,i+4);
      sequences.add(part);sequences.add([...part].reverse().join(''));
    }
  }
  return value=>{
    if(!value)return 0;
    if(!meetsPasswordRule(value))return value.length<6?1:2;
    const chars=Array.from(value),lower=value.toLowerCase();
    // Predictable words, ordered runs and repeated blocks get no bonus for
    // padding. They may still meet the site's minimum creation conditions.
    if(chars.length<10||new Set(chars).size<8||/(?:p[a@]ssw[o0]rd|admin|welcome|letmein|iloveyou|changeme|orderooo)/.test(lower)||
      /(.)\1{2}|(.{2,8})\2{2}/u.test(lower)||(lower+lower).indexOf(lower,1)<lower.length)return 3;
    for(let i=0;i+4<=lower.length;i++)if(sequences.has(lower.slice(i,i+4)))return 3;
    // Reward a mix throughout a shorter value, not just digits and a suffix.
    const types=chars.map(ch=>/[a-z]/.test(ch)?0:/[A-Z]/.test(ch)?1:/[0-9]/.test(ch)?2:3);
    const changes=types.reduce((sum,type,i)=>i&&types[i-1]!==type?sum+1:sum,0);
    const mixed=changes>=5&&(new Set(types).size===4||chars.length>=12);
    const suffixOnly=/^[a-z]+[^a-z]+$/i.test(value);
    return chars.length>=15||(mixed&&!suffixOnly)?4:3;
  };
}

// Enhance the existing meter only when choosing a new password.
export function linkStrength(root,c,api,{strength,meterText,uid}){
  const input=root.querySelector('[autocomplete=new-password]:not([name=password-confirm])');
  const el=root.querySelector('.password-meter');
  if(!input||!el)return;
  const label=el.querySelector('.meter-label'),bars=[...el.querySelectorAll('.liquid-segments i')];
  const track=el.querySelector('.liquid-segments');
  el.removeAttribute('aria-label');
  track.setAttribute('role','meter');track.setAttribute('aria-label','비밀번호 강도');
  track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','4');
  label.id ||= uid('password-strength');
  const descriptions=new Set((input.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean));
  descriptions.add(label.id);input.setAttribute('aria-describedby',[...descriptions].join(' '));
  const flights=new Map();
  // Counter scaleX at the tips so a shrinking capsule ends as a dot.
  const capsule=x=>({transform:'scaleX('+x+')',borderRadius:(3.5/Math.max(.001,x))+'px / 3.5px'});
  const stop=node=>{flights.get(node)?.cancel();flights.delete(node);};
  function move(node,frames,duration,delay=0,direction='normal'){
    stop(node);
    if(!node.animate||api.reduced?.())return;
    const flight=node.animate(frames,{duration,delay,direction,fill:'backwards',easing:'linear'});
    flights.set(node,flight);
    flight.finished.then(()=>{if(flights.get(node)===flight)flights.delete(node);},()=>{});
  }
  function update(animate){
    const level=strength(input.value),old=Number(el.dataset.level);
    if(animate&&level===old)return;
    // Keep the previous tone while the last capsules shrink. The empty
    // input itself has already returned to its neutral, hidden track.
    if(!level&&old)el.style.setProperty('--strength',root.ownerDocument.defaultView.getComputedStyle(el).getPropertyValue('--strength'));
    else el.style.removeProperty('--strength');
    el.dataset.level=String(level);
    track.setAttribute('aria-valuenow',String(level));
    track.setAttribute('aria-valuetext',meterText[level]);
    // Signup keeps the same requirement text and spans as the user types.
    if(input.name==='new-password')label.textContent=input.value&&Array.from(input.value).length<10?'비밀번호는 10자 이상 입력해 주세요.':meterText[level];
    const advancing=level>old;
    bars.forEach((bar,index)=>{
      const filled=index<level,changed=(index<old)!==filled,fill=bar.querySelector('b');
      let neck=bar.querySelector('em');
      if(!neck){neck=document.createElement('em');neck.setAttribute('aria-hidden','true');bar.append(neck);}
      // Sample an interrupted flight before committing its new final CSS state.
      const interrupted=flights.has(fill);
      const matrix=interrupted?root.ownerDocument.defaultView.getComputedStyle(fill).transform:'';
      const sampled=matrix.startsWith('matrix(')?parseFloat(matrix.slice(7)):NaN;
      const start=Number.isFinite(sampled)?Math.max(0,Math.min(1,sampled)):Number(!filled);
      bar.classList.toggle('filled',filled);
      if(!animate||!changed)return;
      stop(neck);
      const distance=advancing?index-old:old-index-1;
      if(!level){
        // Full deletion: rightmost capsule first. Pinch to the centre, one frame apart.
        const collapse=[1,.67,.42,.27,.18,.15,.12,.06,0].map((x,i)=>({
          offset:i/8,visibility:'visible',transformOrigin:'center',...capsule(start*x),opacity:i<6?1:(8-i)/2
        }));
        move(fill,collapse,8000/30,distance*1000/30);
        return;
      }
      // Liquid Link #6, 30 fps. After the bridge crosses the gutter, the
      // leading edge travels 0/11/17/19/39/62/75/87/94/99/100% of the next pill.
      const span=index?[0,.11,.17,.19,.39,.62,.75,.87,.94,.99,1]:[0,.28,.53,.72,.85,.94,.99,1];
      const delay=distance*(advancing?105:64);
      const frames=span.map((x,i)=>({offset:i/(span.length-1),
        ...capsule(filled?start+(1-start)*x:start*span[span.length-1-i])}));
      move(fill,frames,(span.length-1)*1000/30,delay);
      if(!index)return;
      const neckFrames=[[0,.03,1],[.111,1,1],[.333,1,1],[.443,1,.70],[.557,1,.30],[.667,1,0],[1,1,0]]
        .map(([offset,x,y])=>({offset,transform:'scale('+x+','+y+')',opacity:y?1:0}));
      move(neck,neckFrames,300,delay,advancing?'normal':'reverse');
    });
  }
  update(false);
  input.addEventListener('input',event=>{if(!event.isComposing)update(true);},{signal:c.signal});
  input.addEventListener('compositionend',()=>update(true),{signal:c.signal});
  c.signal.addEventListener('abort',()=>{for(const flight of flights.values())flight.cancel();flights.clear();},{once:true});
}

export const strengthCss=String.raw`
.ds .product-auth-sheet .auth-sheet .password-meter[data-level="1"]{--strength:#f45470}
.ds .product-auth-sheet .auth-sheet .password-meter[data-level="2"]{--strength:#f49b32}
.ds .product-auth-sheet .auth-sheet .password-meter[data-level="3"]{--strength:#315de6}
.ds .product-auth-sheet .auth-sheet .password-meter[data-level="4"]{--strength:#10aa85}
.ds .product-auth-sheet .auth-sheet .password-meter .liquid-segments i em{left:-10.5px;width:14px;transform-origin:left center;clip-path:none;border-radius:45%}
.ds .product-auth-sheet .auth-sheet .password-meter .liquid-segments i b{transition:background-color 133ms linear}
@media(prefers-reduced-motion:reduce){.ds .product-auth-sheet .auth-sheet .password-meter .liquid-segments i :is(b,em){transition:none}}
`;
