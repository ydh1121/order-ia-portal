import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import {createRequire,registerHooks} from 'node:module';
import {gzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {deriveVerifier,issueSession} from '../src/server/owner-session.mjs';
import {onRequest} from '../functions/ia/[[path]].js';

const {JSDOM}=createRequire(new URL('./build-tools/package.json',import.meta.url))('jsdom');
const origin='https://order-ia-portal.pages.dev',path='/ia?view=member-review',child=path+'&frame=1';
const type='ORDER_MEMBER_REVIEW_V1',commit='a'.repeat(40);
const html='<script type="application/json" id="qa-lab-identity">{}</script><script type="importmap">{}</script><script></script><script type="module"></script>';
const bytes=gzipSync(JSON.stringify({type,commit,html}));
const digest=createHash('sha256').update(bytes).digest('hex');
const asset='/ia/research-releases/qa-shell/'+digest+'.json.gz';
const catalogue='/vendor/research/nts-industry-2025-edfa839b2a2d90fc.json';
const catalogueBytes=readFileSync(new URL('../public'+catalogue,import.meta.url));
let env,cookie,hook;
before(async()=>{
  // Only the reviewed pack is synthetic. Exercise the real OWNER gate and asset verifier.
  hook=registerHooks({load(url,context,next){
    if(url.endsWith('/r3-ui/member-review.gen.mjs'))return {shortCircuit:true,format:'module',source:'export const memberReview='+JSON.stringify({commit,digest})};
    return next(url,context);
  }});
  env={IA_OWNER_LOGIN_ENABLED:'true',IA_OWNER_EMAIL:'owner@example.invalid',IA_OWNER_SESSION_KEY:randomBytes(32).toString('base64url'),
    IA_OWNER_PASSWORD_VERIFIER:await deriveVerifier(randomBytes(24).toString('base64url')),
    ASSETS:{fetch(request){
      if (new URL(request.url).pathname===catalogue) {
        assert.equal(request.url,origin+catalogue);
        assert.equal(request.redirect,'manual');
        assert.equal(request.headers.has('cookie'),false);
        return new Response(catalogueBytes);
      }
      assert.equal(new URL(request.url).pathname,asset);
      assert.equal(request.redirect,'manual');
      assert.equal(request.headers.has('cookie'),false);
      return new Response(bytes);
    }}};
  cookie=(await issueSession(env)).cookie.split(';')[0];
});
after(()=>hook?.deregister());
const get=(suffix,{host=origin,owner=true,frame=false,settings={},method='GET'}={})=>onRequest({
  request:new Request(host+suffix,{method,headers:{...(owner?{Cookie:cookie}:{}),'Sec-Fetch-Dest':frame?'iframe':'document'}}),
  env:{...env,...settings}
});

test('member review requires the OWNER route and never accepts an identity, run or external origin',async()=>{
  assert.equal((await get(path,{owner:false})).status,302);
  assert.equal((await get(child,{frame:true,owner:false})).status,403);
  assert.equal((await get(path,{method:'POST'})).status,405);
  assert.equal((await get(asset)).status,404);
  assert.equal((await get(child)).status,404);
  for(const route of [path,child]){
    assert.equal((await get(route,{frame:true,settings:{IA_MEMBER_REVIEW:'off'}})).status,404);
    assert.equal((await get(route,{frame:true,host:'https://order-ooo.pages.dev'})).status,404);
    for(const extra of ['step=1','persona=buyer','labRun='+'0'.repeat(32),'identity=owner','user=root','frame=2','view=qa-lab','width=999','mode=detailed']){
      assert.equal((await get(route+'&'+extra,{frame:true})).status,404,extra);
    }
  }
  for(const width of ['320','390','1440'])assert.equal((await get(path+'&width='+width,{host:'http://127.0.0.1:6001'})).status,200);
  assert.equal((await get(path+'&mode=simple')).status,404);
  assert.equal((await get(child+'&width=390',{frame:true})).status,404);
});

test('signed-out review returns via the fixed parent view with only an approved width',async()=>{
  for(const suffix of ['','&width=320','&width=390','&width=1440']){
    const response=await get(path+suffix,{owner:false});
    assert.equal(response.status,302);
    assert.equal(response.headers.get('Location'),'/login?returnView=member-review'+suffix);
    assert.equal((await get(path+suffix,{owner:false,settings:{IA_MEMBER_REVIEW:'off'}})).status,404);
  }
  for(const suffix of ['&width=','&width=390&width=390','&width=360','&next=/ia/','&mode=simple','&frame=1']){
    const response=await get(path+suffix,{owner:false});
    assert.equal(response.status,404,suffix);
    assert.equal(response.headers.get('Location'),null);
  }
  assert.equal((await get('/ia/',{owner:false})).headers.get('Location'),'/login');
});

test('member child permits only the fixed, verified offline HTML inside a sandbox',async()=>{
  let previous;
  for(const suffix of [child,child+'&mode=simple']){
    const res=await get(suffix,{frame:true});
    assert.equal(res.status,200);
    const csp=res.headers.get('Content-Security-Policy'),nonce=csp.match(/script-src 'nonce-([a-f0-9]{36})' data:/)[1];
    assert.match(csp,/sandbox allow-scripts; frame-ancestors 'self'/);
    assert.match(csp,/connect-src 'none'; form-action 'none'/);
    assert.doesNotMatch(csp,/allow-same-origin|allow-forms|allow-top-navigation|unsafe-eval/);
    assert.notEqual(nonce,previous);previous=nonce;
    assert.equal(await res.text(),html.replaceAll('<script','<script nonce="'+nonce+'"'));
  }
  for(const body of [null,'invalid']){
    const result=await get(child,{frame:true,settings:{ASSETS:{fetch:()=>new Response(body,{status:body?200:404})}}});
    assert.equal(result.status,503);assert.doesNotMatch(await result.text(),/<script/);
  }
});

test('only the current opaque frame controls a 30 minute, commit-bound synthetic user',async()=>{
  const res=await get(path+'&width=390'),text=await res.text();
  assert.equal(res.status,200);
  assert.match(res.headers.get('Content-Security-Policy'),/frame-src 'self'; frame-ancestors 'none'/);
  assert.match(text,/width:390px/);
  assert.ok(!text.includes(cookie)&&!text.includes(env.IA_OWNER_EMAIL));
  const dom=new JSDOM(text,{url:origin+path,runScripts:'outside-only',pretendToBeVisual:true});
  const w=dom.window,doc=w.document,session=w.sessionStorage,key='order.member-review.v1.'+commit;
  let now=10000000;
  w.Date.now=()=>now;
  function bind(frame,origin='null'){
    const sent=[],port={postMessage:data=>sent.push(JSON.stringify(data)),close(){this.closed=true;}};
    w.dispatchEvent(new w.MessageEvent('message',{origin,source:frame,data:type,ports:[port]}));
    return {sent,port,send:data=>port.onmessage({data})};
  }
  try{
    session.setItem('unrelated','preserved');
    w.eval(doc.querySelector('script').textContent);
    const frame=()=>doc.querySelector('iframe'),button=doc.getElementById('fill');
    assert.equal(frame().getAttribute('sandbox'),'allow-scripts');assert.equal(frame().src,origin+child);
    assert.ok(button.disabled);
    assert.equal(bind(w).sent.length,0);assert.equal(bind(frame().contentWindow,origin).sent.length,0);
    const a=bind(frame().contentWindow);
    assert.equal(a.sent[0],'{"active":false,"unread":false}');
    a.send('examples');a.send('policies');a.send({id:11,chart:{}});
    await new Promise(setImmediate);assert.equal(a.sent.length,1);
    a.send('ready');a.send('policies');
    assert.equal(a.sent.length,1,'the shared terms are read by the product, never sent via the review channel');
    button.click();assert.equal(a.sent[1],'"fill"');
    a.send('signed-in');assert.equal(button.hidden,true);a.send('read');a.send('policies');
    a.send('examples');a.send('examples');assert.equal(a.sent.length,3);
    a.send({id:12,chart:{}});
    await new Promise(setImmediate);
    const answer=JSON.parse(a.sent.pop());
    assert.equal(answer.id,12);
    assert.ok(answer.chart?.points?.length);
    assert.doesNotMatch(JSON.stringify(answer),/csrf|email|session|purchases|password/i);
    const {examples}=JSON.parse(a.sent[2]);
    assert.deepEqual(Object.keys(examples).sort(),['businessClasses','businesses','cases','consultation','contactHistory','notifications','passOrderOptions','passStyle','preferences','priceGuide','purchases','quotes','wallet']);
    const consultation=JSON.parse(examples.consultation);
    assert.equal((consultation.info.match(/data-action="choose-consult-date"/g)||[]).length,1);
    assert.match(consultation.booking,/data-action="request-booking"/);
    assert.match(consultation.style,/\.r3-wheel/);
    assert.match(consultation.style,/\.t-panel-slide\[data-open="true"\]/);
    assert.match(consultation.style,/--type-weight-title:700/);
    assert.match(consultation.style,/--panel-open-dur:\s*400ms/);
    assert.match(consultation.style,/prefers-reduced-motion:\s*reduce\)\s*\{\s*\.t-panel-slide\s*\{\s*transition:\s*none/);
    assert.doesNotMatch(examples.consultation,/<script|javascript:|@import|url\(|\son\w+=|\/api\//i);
    assert.deepEqual(examples.contactHistory.items.map(row=>row.id),['sample-quantity','sample-schedule']);
    assert.equal(examples.wallet.purchases.items.length,5);
    assert.deepEqual(examples.wallet.workspace.quotes.map(q=>q.id),['qa-existing-quote']);
    assert.equal(examples.passOrderOptions.passes.length,1);
    assert.deepEqual(Object.keys(examples.passOrderOptions.passes[0].offers[0]).sort(),['id','label','minQuantity','unit']);
    assert.match(examples.passStyle,/\.passes?-|\.order-pass/);
    assert.match(examples.passStyle,/\.order-toolbar-trigger:focus-visible\{outline:2px solid Highlight/);
    assert.doesNotMatch(examples.passStyle,/\.order-toolbar-trigger:focus-visible\{outline:(?:0|none)\b/);
    assert.deepEqual(Object.keys(JSON.parse(examples.priceGuide).pages),['overview','validity','conditions']);
    assert.doesNotMatch(examples.priceGuide+examples.passStyle,/<script|javascript:|@import|url\(/i);

    assert.deepEqual(Object.keys(examples.businessClasses).sort(),['business-sector','business-type']);
    const labels=examples.businessClasses['business-type'];
    assert.ok(labels.some(([name,terms])=>name==='제과점업'&&terms.includes('빵집')));
    assert.ok(!JSON.stringify(examples.businessClasses).includes('"rows"'));
    assert.ok(!labels.some(([name])=>/^\d{6}$/.test(name)));
    assert.equal(examples.quotes.length,6);
    assert.equal(examples.quotes.filter(q=>Date.parse(q.expires_at)>Date.now()).length,2);
    assert.equal(examples.businesses.length,8);
    assert.equal(examples.purchases.length,5);
    assert.equal(examples.purchases.filter(p=>p.status.startsWith('AWAITING_')).length,2);
    assert.deepEqual(examples.purchases,examples.wallet.purchases.items);
    assert.deepEqual(examples.cases,[]);
    assert.deepEqual(examples.notifications.map(n=>[n.category,!!n.readAt]),[['delivery',false],['quote',true]]);
    assert.deepEqual(examples.preferences,{price:false,news:false,benefits:false});
    assert.equal(session.length,2);
    assert.deepEqual(JSON.parse(session.getItem(key)),{at:now,unread:false});
    now+=60000;a.send('signed-in');assert.equal(JSON.parse(session.getItem(key)).at,now-60000);
    function sample(hash){
      w.location.hash=hash;
      const current=bind(frame().contentWindow);current.send('ready');current.send('detailed');
      const review=bind(frame().contentWindow);review.send('examples');
      return JSON.parse(review.sent[1]).examples;
    }
    const summary=sample('#profile/delivery-summary/email');
    assert.deepEqual(sample('#profile/payment-summary/email'),summary);
    assert.equal(new Set(summary.purchases.map(p=>p.serviceDate)).size,5);
    assert.equal(summary.cases.length,3);
    assert.ok(summary.cases.every(c=>c.kind==='delivery'&&c.state==='SETTLEMENT_REVIEW'&&summary.purchases.some(p=>p.id===c.order_id)));
    assert.deepEqual(summary.wallet,examples.wallet);
    const planned=sample('#delivery-schedule/calendar/email');
    assert.deepEqual(sample('#delivery-schedule/detail/email'),planned);
    const {rows,initial}=planned.calendar;
    assert.deepEqual(planned.purchases,examples.purchases);
    assert.ok(rows.some(r=>r.key===initial&&r.key.includes('qa-order-paid')));
    assert.equal(rows.length,5);
    for(const [i,row] of rows.entries()){
      assert.deepEqual(Object.keys(row).sort(),['choices','day','key']);
      assert.ok(examples.purchases.some(p=>row.key.includes(p.id)));
      if(i)assert.equal(Date.parse(row.day)-Date.parse(rows[i-1].day),3*86400000);
      assert.equal(row.choices.length,3);
    }
    assert.deepEqual(sample('#profile/payment-summary/email/other'),examples);
    assert.deepEqual(sample('#delivery-schedule/calendar/email?order=other'),examples);
    const b=bind(frame().contentWindow);assert.ok(a.port.closed);a.send('signed-out');
    assert.equal(b.sent[0],'{"active":true,"unread":false}');
    a.send('examples');assert.equal(a.sent.length,3);
    w.location.hash='#saved-quote/empty/email';
    const first=frame();b.send('ready');b.send('https://outside.invalid/');assert.equal(frame(),first);
    first.focus();assert.equal(doc.activeElement,first);
    b.send('simple');assert.equal(frame().src,origin+child+'&mode=simple#/form');assert.ok(b.port.closed);
    assert.equal(doc.activeElement,frame());
    const simple=bind(frame().contentWindow);assert.equal(simple.sent[0],'{"active":true,"unread":false}');
    simple.send('examples');simple.send('examples');assert.equal(simple.sent.length,2);
    assert.deepEqual(JSON.parse(simple.sent[1]).examples,{...examples,quotes:[]});
    w.location.hash='#saved-quote/empty/email/other';
    frame().blur();
    simple.send('ready');simple.send('detailed');assert.equal(frame().src,origin+child+'#/form');
    assert.notEqual(doc.activeElement,frame());
    const old=frame(),detailed=bind(old.contentWindow);
    detailed.send('examples');assert.deepEqual(JSON.parse(detailed.sent[1]).examples,examples);
    detailed.send('signed-out');assert.ok(detailed.port.closed);assert.notEqual(frame(),old);
    b.send('signed-in');assert.equal(session.getItem(key),null);
    detailed.send('examples');assert.equal(detailed.sent.length,2);
    b.send('examples');assert.equal(b.sent.length,1);
    const c=bind(frame().contentWindow);c.send('signed-in');
    assert.equal(JSON.parse(session.getItem(key)).unread,true);
    now+=1800000;doc.dispatchEvent(new w.Event('visibilitychange'));assert.ok(c.port.closed);assert.equal(session.getItem(key),null);
    c.send('examples');assert.equal(c.sent.length,1);
    bind(frame().contentWindow).send('signed-in');
    w.dispatchEvent(new w.PageTransitionEvent('pagehide',{persisted:true}));assert.equal(frame(),null);
    now+=1800001;w.dispatchEvent(new w.PageTransitionEvent('pageshow',{persisted:true}));
    assert.equal(bind(frame().contentWindow).sent[0],'{"active":false,"unread":false}');
    assert.equal(session.getItem('unrelated'),'preserved');
  }finally{w.close();}
});
