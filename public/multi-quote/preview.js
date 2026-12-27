'use strict';

/* CODE1 jelly motion v2. No dependencies. Original three-circle palette. */
const Code1Jelly = (function (global) {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const TAU = Math.PI * 2;
  const CENTERS = [100, 5523 / 22.09, 8837 / 22.09];
  const COLORS = ['#F5800B', '#F59E0B', '#FFCC00'];
  const KEYS = ['x', 'y', 'squeeze', 'bulge', 'shear'];
  const instances = new WeakMap();
  const clamp = x => Math.max(0, Math.min(1, x));
  const ease = x => { const p = clamp(x); return p * p * (3 - 2 * p); };
  const fmt = x => Number(x.toFixed(3));
  const zero = () => ({x: 0, y: 0, squeeze: 0, bulge: 0, shear: 0});
  function seedNow() {
    return global.crypto && global.crypto.getRandomValues
      ? global.crypto.getRandomValues(new Uint32Array(1))[0]
      : Math.floor(Math.random() * 4294967296);
  }
  function random(seed) {
    let n = seed >>> 0;
    return () => {
      n += 0x6D2B79F5;
      let t = Math.imul(n ^ (n >>> 15), n | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Reciprocal scaling and normalized radial harmonics retain apparent volume.
  // Eight cubic segments, with shared analytic tangents, stay smooth at joins.
  function pathFor(s) {
    const sx = Math.exp(s.squeeze), sy = 1 / sx;
    const a = s.bulge, b = a * 0.28;
    const radius = 100 / Math.sqrt(1 + (a * a + b * b) / 2);
    const point = t => {
      const r = radius * (1 + a * Math.sin(3 * t) + b * Math.cos(4 * t));
      const dr = radius * (3 * a * Math.cos(3 * t) - 4 * b * Math.sin(4 * t));
      const x = r * Math.cos(t), y = r * Math.sin(t);
      const tx = dr * Math.cos(t) - r * Math.sin(t);
      const ty = dr * Math.sin(t) + r * Math.cos(t);
      return {x: s.x + sx * x + s.shear * y, y: s.y + sy * y,
        tx: sx * tx + s.shear * ty, ty: sy * ty};
    };
    const step = TAU / 8, handle = 4 / 3 * Math.tan(step / 4);
    let p = point(0), d = 'M' + fmt(p.x) + ' ' + fmt(p.y);
    for (let i = 1; i <= 8; i++) {
      const q = point(i * step);
      d += 'C' + [p.x + p.tx * handle, p.y + p.ty * handle,
        q.x - q.tx * handle, q.y - q.ty * handle, q.x, q.y].map(fmt).join(' ');
      p = q;
    }
    return d + 'Z';
  }
  const REST = pathFor(zero());

  function createSimulation() {
    const bodies = CENTERS.map(center => ({center, value: zero(), velocity: zero()}));
    let kind = null, elapsed = 0, profiles = [];
    function trigger(nextKind, seed) {
      if (nextKind !== 'idle' && nextKind !== 'gather') throw new TypeError('Use idle or gather.');
      const rng = random(seed == null ? seedNow() : seed);
      kind = nextKind; elapsed = 0;
      profiles = bodies.map((_, index) => ({
        delay: kind === 'gather' ? [0, 0.032, 0.057][index] : rng() * 0.18,
        omega: kind === 'gather' ? 14.5 + rng() * 1.4 : 13 + rng() * 1.5,
        damping: kind === 'gather' ? 0.45 + rng() * 0.04 : 0.48 + rng() * 0.08,
        phase: rng() * TAU, duration: 0.88 + rng() * 0.18,
        sign: rng() < 0.5 ? -1 : 1, strength: 0.9 + rng() * 0.12
      }));
      // Preserve both position and velocity when a click interrupts idle motion.
    }
    function targetFor(index) {
      const profile = profiles[index];
      const t = elapsed - profile.delay;
      if (t < 0) return zero();
      if (kind === 'gather') {
        const pulse = ease(t / 0.115) * (1 - ease((t - 0.245) / 0.13));
        const direction = Math.sign(CENTERS[1] - CENTERS[index]);
        return {
          x: (CENTERS[1] - CENTERS[index]) * 0.37 * pulse,
          y: profile.sign * 2.6 * pulse,
          squeeze: -(index === 1 ? 0.095 : 0.125) * pulse,
          bulge: profile.sign * 0.024 * pulse,
          shear: (direction || profile.sign * 0.5) * 0.048 * pulse
        };
      }
      const p = clamp(t / profile.duration);
      const envelope = Math.pow(Math.sin(Math.PI * p), 2);
      const wave = Math.sin(TAU * 1.1 * p + profile.phase);
      return {
        x: 3.8 * envelope * Math.sin(TAU * p + profile.phase),
        y: 2.8 * envelope * Math.cos(TAU * p + profile.phase),
        squeeze: 0.14 * profile.strength * envelope * wave,
        bulge: 0.038 * envelope * Math.sin(TAU * p + profile.phase * 0.7),
        shear: 0.09 * envelope * Math.cos(TAU * 0.8 * p + profile.phase)
      };
    }
    function reset() {
      bodies.forEach(body => { body.value = zero(); body.velocity = zero(); });
      kind = null; elapsed = 0;
    }
    function step(seconds) {
      if (!kind) return false;
      // Small bounded substeps make the spring stable across frame rates.
      const dt = Math.max(0, Math.min(seconds, 0.048));
      const count = Math.max(1, Math.ceil(dt / (1 / 240)));
      const h = dt / count;
      for (let sub = 0; sub < count; sub++) {
        elapsed += h;
        bodies.forEach((body, index) => {
          const profile = profiles[index], target = targetFor(index);
          KEYS.forEach(key => {
            const speed = profile.omega * (key === 'x' || key === 'y' ? 1 : 1.16);
            const damping = profile.damping + (key === 'squeeze' ? 0.055 : 0);
            const acceleration = speed * speed * (target[key] - body.value[key])
              - 2 * damping * speed * body.velocity[key];
            body.velocity[key] += acceleration * h;
            body.value[key] += body.velocity[key] * h;
          });
        });
      }
      const settled = bodies.every(body => KEYS.every(key => {
        const scale = key === 'x' || key === 'y' ? 1 : 100;
        return Math.abs(body.value[key] * scale) < 0.02 && Math.abs(body.velocity[key] * scale) < 0.08;
      }));
      if ((elapsed > 1.5 && settled) || elapsed > 3.6) reset();
      return Boolean(kind);
    }
    return {trigger, step, reset, paths: () => bodies.map(body => pathFor(body.value)),
      snapshot: () => ({kind, elapsed, bodies: bodies.map(body => ({center: body.center,
        value: {...body.value}, velocity: {...body.velocity}}))})};
  }

  function createSVG(options) {
    const palette = options && options.palette || COLORS;
    if (palette.length !== 3 || palette.some(color => !/^#[0-9a-f]{6}$/i.test(color))) {
      throw new TypeError('palette must contain three six-digit hex colors.');
    }
    return '<svg xmlns="' + NS + '" data-code1-jelly="v2" viewBox="-36 -40 572.045 280" width="572" height="280" role="img" aria-label="CODE1 세 원 로고">\n'
      + '<title>CODE1 jelly motion</title>\n'
      + '<desc>세 원이 독립적으로 움직입니다. 클릭하면 가운데로 모였다가 탄성으로 벌어지고 원래 위치로 돌아옵니다.</desc>\n'
      + CENTERS.map((center, i) => '<g transform="translate(' + fmt(center) + ' 100)"><path data-jelly="' + i + '" fill="' + palette[i] + '" d="' + REST + '"/></g>').join('\n')
      + '\n</svg>';
  }

  function mount(svg, options) {
    if (!svg || svg.namespaceURI !== NS || svg.localName !== 'svg') throw new TypeError('Pass an SVG element.');
    if (instances.has(svg)) return instances.get(svg);
    const opts = Object.assign({auto: true, minDelay: 10000, maxDelay: 15000, interactive: true}, options || {});
    function validate(min, max) {
      if (!Number.isFinite(min) || !Number.isFinite(max) || min < 1000 || max < min) {
        throw new RangeError('Use millisecond delays with 1000 <= minDelay <= maxDelay.');
      }
    }
    validate(opts.minDelay, opts.maxDelay);
    const doc = svg.ownerDocument, win = doc.defaultView;
    const paths = Array.from(svg.querySelectorAll('[data-jelly]'));
    if (paths.length !== 3) throw new TypeError('Expected the CODE1 jelly SVG.');
    const trigger = opts.trigger || svg;
    const previous = {role: svg.getAttribute('role'), tabindex: svg.getAttribute('tabindex'),
      label: svg.getAttribute('aria-label'), cursor: svg.style.cursor};
    if (opts.interactive && trigger === svg) {
      svg.setAttribute('role', 'button'); svg.setAttribute('tabindex', '0');
      svg.setAttribute('aria-label', 'CODE1 로고: 클릭하여 젤리 모션 재생');
      svg.style.cursor = 'pointer';
    }
    const simulation = createSimulation();
    const media = win.matchMedia('(prefers-reduced-motion: reduce)');
    let automatic = Boolean(opts.auto), destroyed = false, kind = null;
    let inView = !('IntersectionObserver' in win), observer = null;
    let idleTimer = null, frame = null, deadline = null, lastTime = null;
    let lastGather = -Infinity;
    const eligible = () => !destroyed && !media.matches && !doc.hidden && inView && svg.isConnected;
    const state = () => ({playing: Boolean(kind), kind, automatic, reducedMotion: media.matches,
      inView, nextIn: deadline == null ? null : Math.max(0, deadline - Date.now()), destroyed});
    function notify() {
      svg.setAttribute('data-motion-state', kind || 'rest');
      svg.dispatchEvent(new win.CustomEvent('code1:statechange', {detail: state()}));
    }
    function draw() { simulation.paths().forEach((d, index) => paths[index].setAttribute('d', d)); }
    function clearIdle() {
      if (idleTimer !== null) win.clearTimeout(idleTimer);
      idleTimer = null; deadline = null;
    }
    function schedule() {
      clearIdle();
      if (automatic && !kind && eligible()) {
        const delay = opts.minDelay + Math.random() * (opts.maxDelay - opts.minDelay);
        deadline = Date.now() + delay;
        idleTimer = win.setTimeout(() => { idleTimer = null; deadline = null; play(); }, delay);
      }
      notify();
    }
    function halt() {
      if (frame !== null) win.cancelAnimationFrame(frame);
      frame = null; lastTime = null; kind = null;
      simulation.reset(); draw();
    }
    function tick(time) {
      frame = null;
      if (!eligible()) { clearIdle(); halt(); notify(); return; }
      const dt = lastTime === null ? 0 : (time - lastTime) / 1000;
      lastTime = time;
      const active = simulation.step(dt);
      draw();
      if (active) frame = win.requestAnimationFrame(tick);
      else {
        const finishedKind = kind;
        kind = null; lastTime = null;
        svg.dispatchEvent(new win.CustomEvent('code1:motionend', {detail: {kind: finishedKind}}));
        schedule();
      }
    }
    function begin(nextKind, settings) {
      if (!eligible() || (nextKind === 'idle' && kind)) return false;
      const now = win.performance.now();
      // Prevent rapid taps from continually recharging the compression.
      if (nextKind === 'gather' && kind === 'gather' && now - lastGather < 700) return false;
      if (nextKind === 'gather') lastGather = now;
      clearIdle();
      const seed = settings && settings.seed != null ? settings.seed : seedNow();
      simulation.trigger(nextKind, seed); kind = nextKind;
      if (frame === null) { lastTime = null; frame = win.requestAnimationFrame(tick); }
      svg.dispatchEvent(new win.CustomEvent('code1:motionstart', {detail: {kind, seed}}));
      notify(); return true;
    }
    function play(settings) { return begin('idle', settings); }
    function gather(settings) { return begin('gather', settings); }
    function onClick() { gather(); }
    function onKey(event) {
      if (!event.repeat && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); gather(); }
    }
    function environmentChanged() {
      if (!eligible()) { clearIdle(); halt(); notify(); }
      else if (!kind) schedule();
    }
    function onPageHide() { clearIdle(); halt(); notify(); }
    const api = {
      play, gather, getState: state,
      startRandom(config) {
        if (destroyed) return;
        const min = config && config.minDelay != null ? config.minDelay : opts.minDelay;
        const max = config && config.maxDelay != null ? config.maxDelay : opts.maxDelay;
        validate(min, max); opts.minDelay = min; opts.maxDelay = max;
        automatic = true; schedule();
      },
      stopRandom() { if (!destroyed) { automatic = false; clearIdle(); notify(); } },
      stop() { if (!destroyed) { clearIdle(); halt(); schedule(); } },
      destroy() {
        if (destroyed) return;
        automatic = false; clearIdle(); halt(); destroyed = true;
        if (observer) observer.disconnect();
        doc.removeEventListener('visibilitychange', environmentChanged);
        win.removeEventListener('pagehide', onPageHide);
        win.removeEventListener('pageshow', environmentChanged);
        media.removeEventListener('change', environmentChanged);
        trigger.removeEventListener('click', onClick);
        if (trigger === svg) {
          trigger.removeEventListener('keydown', onKey);
          for (const [key, value] of [['role', previous.role], ['tabindex', previous.tabindex], ['aria-label', previous.label]]) {
            if (value === null) svg.removeAttribute(key); else svg.setAttribute(key, value);
          }
          svg.style.cursor = previous.cursor;
        }
        instances.delete(svg); notify();
      }
    };
    if (opts.interactive) {
      trigger.addEventListener('click', onClick);
      if (trigger === svg) trigger.addEventListener('keydown', onKey);
    }
    if ('IntersectionObserver' in win) {
      observer = new win.IntersectionObserver(entries => {
        inView = entries[0].isIntersecting && entries[0].intersectionRatio >= 0.15;
        environmentChanged();
      }, {threshold: [0, 0.15]});
      observer.observe(svg);
    }
    doc.addEventListener('visibilitychange', environmentChanged);
    win.addEventListener('pagehide', onPageHide);
    win.addEventListener('pageshow', environmentChanged);
    media.addEventListener('change', environmentChanged);
    instances.set(svg, api); schedule();
    return api;
  }
  const api = {createSVG, mount, createSimulation, version: '2.0.0'};
  return api;
})(typeof window !== 'undefined' ? window : globalThis);

// Local presentation only. All prices, options and responses below are synthetic.
const find = (s,root=document)=>root.querySelector(s);
const all = (s,root=document)=>Array.from(root.querySelectorAll(s));
const desk=find('#desk'), mast=find('#mast'), strip=find('#strip'), plus=find('#plus'), tabs=find('#tabs');
const agent=find('#agent'), search=find('#search'), query=find('#query'), picks=find('#picks'), hint=find('#hint');
const jelly=find('#jelly');
jelly.innerHTML=Code1Jelly.createSVG();
Code1Jelly.mount(jelly.firstElementChild,{trigger:jelly,interactive:true,auto:true});
const EASE='cubic-bezier(.22,1,.36,1)', reduced=matchMedia('(prefers-reduced-motion:reduce)');
const svg=(d,n=18,sw=1.7)=>'<svg aria-hidden="true" width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+sw+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+d+'"/></svg>';
const icons={
 egg:'M12 2C8 2 4 10 4 14a8 8 0 0 0 16 0C20 10 16 2 12 2Z',
 leaf:'M12 21c-2 0-4-1-4-3a4 4 0 0 1-4-5 4 4 0 0 1 1-7 4 4 0 0 1 7-2 4 4 0 0 1 7 2 4 4 0 0 1 1 7 4 4 0 0 1-4 5c0 2-2 3-4 3Zm0-1V8m0 7-4-4m4 2 4-4',
 box:'M3 8h18v3H3zM4 11l2 8h12l2-8M5 8l2-3h10l2 3M9 14v2m6-2v2',
 cross:'M5 5l14 14M5 19 19 5',check:'M5 12l5 5 9-10',down:'M6 9l6 6 6-6'
};
const catalog=[
 {key:'egg',name:'계란',match:/계란|달걀|특란|대란|egg/i,title:'어떤 계란의 최저가를',unit:'판',price:5900,qty:40,fields:[['난각번호','1','2','3','4'],['계란 크기','왕란','특란','대란','중란','소란'],['포장','10구','20구','30구']],demo:[1,1,2],guide:'난각번호는 사육 환경을, 크기는 무게 구분을 뜻해요. 예시로 2번 · 특란 · 30구를 선택할 수 있어요.'},
 {key:'leaf',name:'상추',match:/상추|쌈채소|lettuce/i,title:'어떤 상추의 최저가를',unit:'박스',price:14800,qty:8,fields:[['상추 종류','청상추','적상추','꽃상추'],['한 박스 중량','1kg','2kg','4kg'],['포장','벌크','소포장']],demo:[0,1,0],guide:'중량은 한 박스 기준이에요. 예시로 청상추 · 2kg · 벌크를 선택할 수 있어요.'},
 {key:'box',name:'일회용 용기',match:/일회용|용기|포장재|container/i,title:'일회용 용기 최저가를',unit:'묶음',price:12300,qty:6,fields:[['용기 모양','원형','사각','타원형'],['용량','500mL','750mL','1,000mL'],['뚜껑','포함','미포함']],demo:[1,1,0],guide:'예시는 50개 한 묶음 기준이에요. 사각 · 750mL · 뚜껑 포함을 선택해 보세요.'}
];
const byKey=key=>catalog.find(p=>p.key===key);
const feeds=new Map(),closed=new Map(),scrollOffsets=new Map();
let current='egg', busy=false, showing=[];
const nextProduct=()=>catalog.find(p=>!feeds.has(p.key));
const money=n=>n.toLocaleString('ko-KR')+'원';
const q1art=(key,i)=>{
 if(key==='egg')return '<svg width="'+(16-i*1.36)+'" viewBox="0 0 16 23" fill="currentColor" aria-hidden="true"><path d="M8 0C3.5 0 0 8.2 0 14.1 0 19 3.4 23 8 23s8-4 8-8.9C16 8.2 12.5 0 8 0Z"/></svg>';
 return svg(icons[key],17+i*4,1.8)
};
function field(title,values,index,illustrated,key){
 const parts=values.map((s,i)=>'<button class="choice" type="button" aria-pressed="false" data-value="'+i+'">'+(illustrated?'<span class="art">'+q1art(key,i)+'</span>':'')+s+'</button>');
 return '<div class="field"><h3>'+title+'<em aria-hidden="true">*</em></h3><div role="group" aria-label="'+title+'" class="choices'+(illustrated?' illustrated':'')+'" data-field="'+index+'" style="--n:'+values.length+'">'+parts.join('')+'</div></div>';
}
function makeFeed(p){
 if(closed.has(p.key)){
  const old=closed.get(p.key);closed.delete(p.key);old.style.cssText='';old.inert=false;
  strip.insertBefore(old,plus);feeds.set(p.key,old);return;
 }
 const el=document.createElement('article');
 el.className='feed';el.dataset.key=p.key;el.setAttribute('aria-label',p.name+' 견적 피드');
 const fields=p.fields.map(([label,...items],index)=>field(label,items,index,index===1,p.key)).join('');
 const nextNames=[p.name+' 규격 완료','구매정보 완료','사업장 설정 완료','주문방식 완료'];
 const stages=[
  [p.name+' 규격',fields+'<button type="button" class="guide">어떤 걸 골라야 할지 잘 모르겠어요</button><div class="tip" hidden>'+p.guide+'<button class="guide use" type="button">예시 규격 선택하기</button></div>'],
  ['현재 구매량과 가격','<p class="summary"></p><div class="numbers"><label>월 구매량<span><input data-number="qty" inputmode="numeric" maxlength="5" placeholder="'+p.qty+'" autocomplete="off">'+p.unit+'</span></label><label>현재 구매가격<span><input data-number="price" inputmode="numeric" maxlength="7" placeholder="'+(p.price+500).toLocaleString('ko-KR')+'" autocomplete="off">원/'+p.unit+'</span></label></div><button type="button" class="guide fill">예시 구매량과 가격 넣기</button>'],
  ['납품받을 사업장',field('예시 사업장',['서울 1호점','경기 2호점'],3,false,p.key)],
  ['주문 방식',field('납품 주기',['한 번만','매주','격주'],4,false,p.key)]
 ];
 el.innerHTML='<div class="title"><h2 tabindex="-1" data-short="'+p.name+' 견적" aria-label="'+p.name+' 견적"><span>'+p.title+'<br>알아볼까요?</span></h2>'+(p.key==='egg'?'':'<button type="button" class="close" aria-label="'+p.name+' 피드 닫기">'+svg(icons.cross,19,2)+'</button>')+'</div><div class="qscroll"><div class="stack">'+stages.map(([name,body],i)=>'<section class="card'+(i===0?' open':'')+'"><button type="button" aria-expanded="'+(i===0)+'" aria-controls="'+p.key+'-q'+i+'" class="trigger"><span class="check">'+svg(icons.check,13,3.4)+'</span>'+name+'<span class="count" hidden></span><span class="caret">'+svg(icons.down,18,2.4)+'</span></button><div class="panel" id="'+p.key+'-q'+i+'" '+(i?'hidden':'')+'><div class="inside">'+body+'<p class="warning" hidden></p><button type="button" class="continue" hidden>'+nextNames[i]+'</button></div></div></section>').join('')+'</div><div class="actions"><button class="reset" type="button">입력 초기화</button><button class="calc" type="button">예시 견적 계산하기</button></div><output class="result" hidden></output></div>';
 const groups=all('.choices',el),cards=all('.card',el),amount=find('[data-number=qty]',el),price=find('[data-number=price]',el),out=find('output',el);
 const select=(g,idx)=>all('.choice',g).forEach((b,j)=>b.setAttribute('aria-pressed',String(j===idx)));
 const chosen=g=>find('[aria-pressed=true]',g)?.textContent;
 function sync(report=false){
  const spec=groups.slice(0,3).map(chosen),done=[spec.every(Boolean),+amount.value>0&&+price.value>0,!!chosen(groups[3]),!!chosen(groups[4])];
  const missing=[p.fields.filter((v,i)=>!chosen(groups[i])).map(v=>v[0]),[...(+amount.value>0?[]:['월 구매량']),...(+price.value>0?[]:['현재 구매가격'])],done[2]?[]:['예시 사업장'],done[3]?[]:['납품 주기']];
  const remaining=missing.flat().length;
  find('.calc',el).textContent=remaining?'미완료 항목 '+remaining+'개 확인':'예시 견적 계산하기';
  cards.forEach((c,i)=>{
   c.classList.toggle('done',done[i]);
   find('.continue',c).hidden=!done[i];
   const error=(report||c.classList.contains('missing'))&&!done[i];
   c.classList.toggle('missing',error);find('.warning',c).hidden=!error;
   find('.count',c).hidden=!error;find('.count',c).textContent=String(missing[i].length);
   find('.warning',c).textContent=missing[i].join(' · ')+(i===1?' 항목에 1 이상의 숫자를 입력해 주세요.':' 항목을 선택해 주세요.');
   all('.choices',c).forEach(g=>g.setAttribute('aria-invalid',String(error&&!chosen(g))));
   all('input',c).forEach(input=>input.setAttribute('aria-invalid',String(error&&+input.value<=0)));
  });
  find('.summary',el).textContent=spec.filter(Boolean).join(' · ')||p.name;
  out.hidden=true;return done;
 }
 function expand(which){
  cards.forEach((card,i)=>{
   const panel=find('.panel',card),btn=find('.trigger',card),open=which===i;
   if(card.classList.contains('open')===open)return;
   const from=panel.getBoundingClientRect().height;
   panel.getAnimations().forEach(a=>a.cancel());panel.hidden=false;panel.inert=!open;
   card.classList.toggle('open',open);btn.setAttribute('aria-expanded',String(open));
   const end=open?panel.scrollHeight:0;
   if(!reduced.matches){
    const a=panel.animate([{height:from+'px'},{height:end+'px'}],{duration:300,easing:EASE});
    a.onfinish=()=>{panel.hidden=!card.classList.contains('open')};
   }else panel.hidden=!open;
  });
 }
 function goToStage(next){
  expand(next);const button=next===-1?find('.calc',el):find('.trigger',cards[next]);
  button.focus({preventScroll:true});
  const bringIntoView=()=>button.scrollIntoView({block:'nearest',behavior:reduced.matches?'instant':'smooth'});
  Promise.allSettled(all('.panel',el).flatMap(panel=>panel.getAnimations().map(a=>a.finished))).then(bringIntoView);
 }
 el.addEventListener('input',e=>{
  if(!e.target.matches('input'))return;
  e.target.value=e.target.value.replace(/[^0-9]/g,'').replace(/^0+(?=\d)/,'');sync();
 });
 el.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||busy)return;
  if(b.matches('.close'))return removeFeed(p.key);
  if(b.matches('.trigger')){const c=b.closest('.card');expand(c.classList.contains('open')?-1:cards.indexOf(c));return}
  if(b.matches('.continue')){
   const n=cards.indexOf(b.closest('.card'));goToStage(n===3?-1:n+1);return;
  }
  if(b.matches('.choice'))select(b.parentNode,Number(b.dataset.value));
  else if(b.matches('.use')){p.demo.forEach((v,i)=>select(groups[i],v));find('.tip',el).hidden=true}
  else if(b.matches('.fill')){amount.value=p.qty;price.value=p.price+500}
  else if(b.matches('.guide')){const tip=find('.tip',el);tip.hidden=!tip.hidden;return}
  else if(b.matches('.reset')){groups.forEach(g=>select(g,-1));amount.value=price.value='';find('.tip',el).hidden=true;cards.forEach(c=>c.classList.remove('missing'));expand(0);find('.qscroll',el).scrollTop=0}
  else if(b.matches('.calc')){
   const done=sync(true); const next=done.indexOf(false);
   if(next!==-1){
    goToStage(next);find('#notice').textContent=find('.warning',cards[next]).textContent;return;
   }
   const delta=(+price.value-p.price)*Number(amount.value);
   expand(-1);
   out.innerHTML='<b>'+p.name+' · '+groups.slice(0,3).map(chosen).join(' · ')+'</b>월 예상 금액 · 합성 예시<strong>'+money(p.price*Number(amount.value))+'</strong><small>'+money(p.price)+' × '+amount.value+p.unit+' · 현재보다 '+(delta?money(Math.abs(delta))+(delta>0?' 낮아요':' 높아요'):'차이가 없어요')+'<br>규격별 단가 차이는 반영하지 않은 예시예요.</small>';
   out.hidden=false;Promise.allSettled(all('.panel',el).flatMap(p=>p.getAnimations().map(a=>a.finished))).then(()=>out.scrollIntoView({block:'nearest',behavior:reduced.matches?'instant':'smooth'}));return;
  }
  sync();
 });
 sync();strip.insertBefore(el,plus);feeds.set(p.key,el);
}

const box=el=>el.getBoundingClientRect();
const desktop=matchMedia('(min-width:960px)'),wide=matchMedia('(min-width:1320px)');
function layout(){
 const keys=[...feeds.keys()],count=keys.length,multi=count>1,capacity=wide.matches?3:desktop.matches?2:1;
 const start=Math.max(0,Math.min(keys.indexOf(current)-1,count-capacity));
 showing=capacity===1?[current]:keys.slice(start,start+capacity);
 desk.classList.toggle('multi',multi);desk.classList.toggle('three',showing.length===3);
 const next=nextProduct();plus.hidden=!next;desk.classList.toggle('has-add',!!next);
 if(next)plus.title='견적 피드 추가 · '+next.name+' 예시';
 tabs.hidden=count<=capacity;
 tabs.innerHTML=tabs.hidden?'':keys.map(k=>'<button type="button" data-key="'+k+'" aria-current="'+(current===k)+'">'+byKey(k).name+'</button>').join('');
 for(const [k,el] of feeds){
  const i=showing.indexOf(k);
  el.hidden=i<0;el.inert=el.hidden;
  el.style.gridColumn=String(!multi&&desktop.matches?2:i+1);
  el.classList.toggle('last',i===showing.length-1);
 }
 query.placeholder=multi?'품목 검색':'필요한 품목을 알려주세요';
 for(const b of picks.children)b.setAttribute('aria-pressed',String(feeds.has(b.dataset.key)));
}
function closeSearch(){
 agent.classList.remove('open');query.setAttribute('aria-expanded',String(feeds.size===1));
 hint.hidden=true;
}
function openSearch(){
 agent.classList.add('open');query.setAttribute('aria-expanded','true');
}
function snapshot(){
 const list=[mast,search,...showing.map(k=>feeds.get(k)),...(plus.hidden?[]:[plus])];
 return new Map(list.map(e=>[e,box(e)]));
}
const running=new Set();
function flight(el,frames,duration,delay=0,easing=EASE){
 if(reduced.matches)return;
 const a=el.animate(frames,{duration,easing,delay,fill:el.inert||el.closest('.morph')?'both':'backwards'});
 running.add(a);a.finished.catch(()=>{}).then(()=>{running.delete(a)});return a;
}
function move(el,before,after,t=500){
 const dx=before.left-after.left,dy=before.top-after.top;
 if(!dx&&!dy&&before.width===after.width&&before.height===after.height)return;
 const start={transform:'translate3d('+dx+'px,'+dy+'px,0)'},finish={transform:'translate3d(0,0,0)'};
 if(el===search){
  Object.assign(start,{width:before.width+'px',height:before.height+'px',marginLeft:getComputedStyle(el).marginLeft,borderRadius:before.height/2+'px'});
  Object.assign(finish,{width:after.width+'px',height:after.height+'px',marginLeft:getComputedStyle(el).marginLeft,borderRadius:after.height/2+'px'});
 }
 if(desktop.matches&&Math.abs(dy)>90&&el===search){
  // Rise above the form first. Cross the column gutter only at the top.
  const up=dy>0;
  const middle={transform:'translate3d('+(up?dx*.84:dx*.16)+'px,'+(up?dy*.06:dy*.94)+'px,0)',offset:up?.42:.58};
  return flight(el,[{...start,easing:'cubic-bezier(.24,0,.44,1)'},{...middle,easing:'cubic-bezier(.4,0,.2,1)'},finish],575,0,'linear');
 }
 if(desktop.matches&&el===mast&&Math.abs(dx)>400){
  return flight(el,[{...start,opacity:1},{opacity:0,offset:.18},{opacity:0,offset:.73},{...finish,opacity:1}],575,0,'linear');
 }
 return flight(el,[start,finish],t);
}
// Paint the add button from its measured bounds, then reveal the actual new form at native size.
function reveal(el,origin){
 const dest=box(el),edge=parseFloat(getComputedStyle(find('.qscroll',el)).paddingLeft);
 const left=dest.left+edge,width=dest.width-2*edge,height=Math.min(dest.height,innerHeight-dest.top-8);
 const bubble=document.createElement('div');
 bubble.className='morph';bubble.setAttribute('aria-hidden','true');
 bubble.style.cssText='position:fixed;z-index:6;pointer-events:none;overflow:hidden;display:grid;place-items:center;color:white';
 bubble.innerHTML=plus.innerHTML; document.body.append(bubble);
 const shape=(x,y,w,h,r,color,opacity)=>({left:x+'px',top:y+'px',width:w+'px',height:h+'px',borderRadius:r+'px',backgroundColor:color,opacity});
 const start=shape(origin.left,origin.top,origin.width,origin.height,origin.height/2,'#315de6',1);
 const end=shape(left,dest.top,width,Math.max(height,220),14,'#fff',0);
 const middle=shape(origin.left+(left-origin.left)*.61,origin.top+(dest.top-origin.top)*.61,origin.width+(width-origin.width)*.61,origin.height+(Math.max(height,220)-origin.height)*.53,21,'#eaf0ff',.94);
 bubble.style.boxShadow='0 4px 20px #1837771a';
 const lag=desktop.matches?(feeds.size===2?165:0):52;
 const grow=flight(bubble,[start,{...middle,offset:.51},{...end,opacity:.65,offset:.84},end],470,lag,'cubic-bezier(.35,.08,.17,1)');
 grow.finished.catch(()=>{}).then(()=>bubble.remove());
 flight(bubble.firstElementChild,[{opacity:1,transform:'rotate(0)'},{opacity:0,transform:'rotate(90deg)'}],160,lag);
 const x=origin.left+origin.width/2-dest.left,y=origin.top+origin.height/2-dest.top;
 flight(el,[{clipPath:'circle(21px at '+x+'px '+y+'px)',opacity:0,transform:'translateY(9px)'},{clipPath:'circle('+Math.ceil(Math.hypot(dest.width+80,dest.height+100))+'px at '+x+'px '+y+'px)',opacity:1,transform:'none'}],410,lag+122,'cubic-bezier(.3,.08,.24,1)');
}
function transition(change,{adding=false,focusKey=null}={}){
 if(busy)return;
 const prev=[...showing],oldKeys=[...feeds.keys()],before=snapshot(),source=before.get(plus);
 const multiBefore=feeds.size>1;
 const extras=(!multiBefore&&!reduced.matches)?[find('h1',agent),picks].filter(e=>e.offsetHeight).map(e=>[e,box(e),e.cloneNode(true)]):[];
 for(const key of prev)scrollOffsets.set(key,find('.qscroll',feeds.get(key)).scrollTop);
 busy=true;desk.classList.add('busy');
 change();closeSearch();
 if(document.activeElement===query)query.blur();

 layout();for(const key of showing)find('.qscroll',feeds.get(key)).scrollTop=scrollOffsets.get(key)||0;
 const after=snapshot();
 const direction=[...feeds.keys()].indexOf(current)>=oldKeys.indexOf(prev[prev.length-1])&&adding||oldKeys.indexOf(current)>oldKeys.indexOf(prev[0])?1:-1;
 if(!reduced.matches){
  for(const [el,r,ghost] of extras){
   ghost.removeAttribute('id');ghost.inert=true;ghost.style.cssText='position:fixed;pointer-events:none;z-index:1;margin:0;left:'+r.left+'px;top:'+r.top+'px;width:'+r.width+'px;height:'+r.height+'px';
   if(el===picks)ghost.className='picks-copy';
   document.body.append(ghost);
   flight(ghost,[{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(-15px)'}],155).finished.catch(()=>{}).then(()=>ghost.remove());
  }
  for(const [el,r] of before){
   if(el===plus)continue;
   if(after.has(el)){
    if(el.classList.contains('feed')&&multiBefore!==(feeds.size>1)&&desktop.matches){
     const dest=after.get(el);
     flight(el,[{transform:'translateX('+(r.left-dest.left)+'px)'},{transform:'translateX(0)'}],420,adding?158:0,'cubic-bezier(.33,0,.18,1)');
    }else move(el,r,after.get(el),el===search?540:510);
    continue;
   }
   if(!el.classList.contains('feed'))continue;
   const leaving=el;leaving.hidden=false;leaving.inert=true;
   leaving.style.cssText='position:fixed;pointer-events:none;top:'+r.top+'px;left:'+r.left+'px;width:'+r.width+'px;z-index:1';
   const closing=!feeds.has(el.dataset.key);
   flight(leaving,closing?[{opacity:1,scale:'1'},{opacity:0,scale:'.94'}]:[{transform:'translateX(0)',opacity:1},{transform:'translateX('+(-direction*(r.width+20))+'px)',opacity:0}],closing?145:420,0,!desktop.matches&&adding?'cubic-bezier(.33,.05,.26,1)':EASE).finished.catch(()=>{}).then(()=>{
    leaving.getAnimations().forEach(a=>a.cancel());leaving.style.cssText='';leaving.hidden=true;
    if(!feeds.has(leaving.dataset.key))leaving.remove();
   });
  }
  for(const k of showing){
   const el=feeds.get(k);if(before.has(el))continue;
   if(adding&&source&&k===current)reveal(el,source);
   else flight(el,[{transform:'translateX('+(direction*(after.get(el).width+20))+'px)',opacity:.1},{transform:'translateX(0)',opacity:1}],410);
  }
  if(!plus.hidden&&(!before.has(plus)||adding))flight(plus,[{scale:'.55',opacity:0},{scale:'1.06',opacity:1,offset:.7},{scale:'1',opacity:1}],245,desktop.matches&&feeds.size===2?400:275);
  if(!tabs.hidden)flight(tabs,[{opacity:0},{opacity:1}],220,100);
  if(multiBefore&&feeds.size===1)[find('h1',agent),find('#options')].forEach(e=>flight(e,[{opacity:0},{opacity:1}],220,260));
 }
 for(const el of all('.feed',strip))if(!feeds.has(el.dataset.key)&&(!before.has(el)||reduced.matches))el.remove();
 const finish=()=>{
  busy=false;desk.classList.remove('busy');layout();
  if(focusKey&&feeds.has(focusKey))find('h2',feeds.get(focusKey)).focus({preventScroll:true});
  find('#notice').textContent=byKey(current).name+' 견적이 열렸습니다. 현재 견적 '+feeds.size+'개.';
 };
 if(!running.size)finish();else Promise.allSettled([...running].map(a=>a.finished)).then(finish);
}
function choose(key){
 if(busy)return;
 const adding=!feeds.has(key);
 if(!adding&&showing.includes(key)&&(tabs.hidden||current===key)){
  closeSearch();current=key;layout();const heading=find('h2',feeds.get(key));heading.focus({preventScroll:true});
  if(!reduced.matches)flight(heading,[{color:'#315de6'},{color:'#20272a'}],650);
  return;
 }
 transition(()=>{if(adding)makeFeed(byKey(key));current=key},{adding,focusKey:key});
}
function removeFeed(key){
 const keys=[...feeds.keys()],k=keys[keys.indexOf(key)-1]||'egg';
 transition(()=>{closed.set(key,feeds.get(key));feeds.delete(key);current=k},{focusKey:k});
}
for(const p of catalog){
 const b=document.createElement('button');b.type='button';b.dataset.key=p.key;
 b.innerHTML=svg(icons[p.key],17)+p.name;
 picks.append(b);
}
search.addEventListener('submit',e=>{
 e.preventDefault();if(busy)return;
 const p=catalog.find(p=>p.match.test(query.value.trim()));
 if(p){choose(p.key);return}
 openSearch();hint.hidden=false;hint.textContent='예시 품목인 계란, 상추, 일회용 용기 중에서 골라주세요.';query.focus();
});
query.addEventListener('focus',openSearch);
query.addEventListener('click',openSearch);
query.addEventListener('input',()=>{openSearch();hint.hidden=true});
agent.addEventListener('keydown',e=>{if(e.key==='Escape'){query.focus();closeSearch()}});
document.addEventListener('pointerdown',e=>{if(feeds.size>1&&!agent.contains(e.target))closeSearch()});
document.addEventListener('focusin',e=>{if(feeds.size>1&&!agent.contains(e.target))closeSearch()});
// Reduced motion has no animation lock. Treat a quick double tap as one add.
let lastAdd=-Infinity;
plus.addEventListener('click',()=>{
 const now=performance.now();
 if(busy||now-lastAdd<250)return;
 const p=nextProduct();
 if(p){lastAdd=now;choose(p.key)}
});
plus.addEventListener('keydown',e=>{if(e.repeat&&['Enter',' '].includes(e.key))e.preventDefault()});
function selectProduct(e){
 const target=e.target.closest('button[data-key]');if(target)choose(target.dataset.key);
}
for(const host of [tabs,picks])host.addEventListener('click',selectProduct);
// A phone keyboard can resize just the visual viewport. Move only the active
// feed's scroller so the other columns keep their independent positions.
let activeFrame;
function keepInputVisible(){
 cancelAnimationFrame(activeFrame);
 activeFrame=requestAnimationFrame(()=>{
  const field=document.activeElement;
  if(!field?.matches('.qscroll input'))return;
  const scroller=field.closest('.qscroll');
  const area=scroller.getBoundingClientRect(),rect=field.getBoundingClientRect();
  const viewport=window.visualViewport,top=viewport?.offsetTop||0;
  const bottom=Math.min(area.bottom,top+(viewport?.height||innerHeight))-12;
  const start=Math.max(area.top,top)+12;
  if(rect.bottom>bottom)scroller.scrollTop+=rect.bottom-bottom;
  else if(rect.top<start)scroller.scrollTop-=start-rect.top;
 });
}
window.visualViewport?.addEventListener('resize',keepInputVisible);
window.addEventListener('resize',keepInputVisible);
let lastW=innerWidth;
window.addEventListener('resize',()=>{
 if(lastW===innerWidth)return;lastW=innerWidth;
 for(const a of running)a.finish();
 if(!busy){
  for(const key of showing)scrollOffsets.set(key,find('.qscroll',feeds.get(key)).scrollTop);
  layout();for(const key of showing)find('.qscroll',feeds.get(key)).scrollTop=scrollOffsets.get(key)||0;
 }
});
reduced.addEventListener('change',()=>{for(const a of running)a.finish()});
makeFeed(catalog[0]);layout();closeSearch();
