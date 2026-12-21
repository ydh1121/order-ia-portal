import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {webcrypto} from 'node:crypto';
import {readQuotePreview} from '../src/server/research-app/quote-preview-client.mjs';
import {quoteLockMarkup,quoteLockCss,mountQuoteLock} from '../src/server/research-app/quote-preview.mjs';
import {researchScene,serveResearchAsset,researchAssetBase} from '../src/server/research-app/page.mjs';

const require=createRequire(new URL('./build-tools/package.json',import.meta.url));
const {JSDOM}=require('jsdom');
function graph(markup){
  const fragment=JSDOM.fragment(markup),svg=fragment.querySelector('.oq-lock-graph');
  assert.equal(svg.getAttribute('aria-hidden'),'true');
  assert.ok([...svg.children].every(child=>['g','path'].includes(child.localName)));
  assert.ok(svg.parentElement.matches('div.oq-lock-veil[aria-hidden="true"]'));
  const rows=svg.querySelectorAll('g > g');
  assert.equal(rows.length,svg.children.length/2);
  for(const row of rows){
    assert.deepEqual([...row.querySelectorAll('rect')].map(rect=>rect.getAttribute('width')),['17','27','27']);
    assert.equal(row.querySelector('rect[stroke],rect[fill="none"],text'),null);
  }
  assert.equal(svg.textContent.trim(),'');
  return svg.outerHTML;
}

test('locked audiences use the same finite server-selected geometry, including price-text silhouettes',()=>{
  const shapes=new Set();
  for(const audience of ['guest','unverified']){
    for(const band of ['near','medium','wide','offer-low','offer-mid','offer-high','neutral']){
      const model={band,direction:'lower'},markup=quoteLockMarkup(audience,model);
      assert.equal(graph(markup),graph(quoteLockMarkup('guest',{...model,current:236711,proposed:136202,productLabel:'private label'})));
      assert.doesNotMatch(markup,/236711|136202|private label/);
      assert.match(markup,audience==='guest'?/사업장 회원가입/:/사업장 인증하기/);
      if(['medium','wide'].includes(band))assert.match(markup,/최저가를 찾았어요!/);
      else assert.doesNotMatch(markup,/최저가|절감/);
      shapes.add(graph(markup));
    }
  }
  assert.equal(shapes.size,7);
  assert.equal(graph(quoteLockMarkup('guest',{band:'near',direction:'higher'})),graph(quoteLockMarkup('guest',{band:'near',direction:'unknown'})));
  assert.equal(graph(quoteLockMarkup('guest',{band:'garbage',direction:'<script>'})),graph(quoteLockMarkup('guest')));
});

test('locked graph follows the real plot geometry and direction without varying its price stencil',()=>{
 const make=direction=>JSDOM.fragment(quoteLockMarkup('guest',{band:'medium',direction})).querySelector('.oq-lock-graph');
 for(const direction of ['lower','higher']){
  const svg=make(direction),bars=[...svg.children].slice(2);
  assert.equal(svg.getAttribute('viewBox'),'0 0 327 309');
  assert.deepEqual(bars.map(bar=>bar.getAttribute('fill')),direction==='lower'?['#dadada','#315de6']:['#315de6','#dadada']);
  assert.match(bars[0].getAttribute('d'),/^M95 309/);
  assert.match(bars[1].getAttribute('d'),/^M180 309/);
  assert.equal(svg.children[0].querySelector('g').innerHTML,svg.children[1].querySelector('g').innerHTML);
 }
});

test('async locked previews refresh only the chart and copy inside a persistent HTML blur layer',()=>{
 const dom=new JSDOM('<style>'+quoteLockCss+'</style><main></main>');
 try{
   const {window}=dom,host=window.document.querySelector('main'),actions=[];
   const update=mountQuoteLock(host,quoteLockMarkup('guest'),value=>actions.push(value));
   const layer=host.querySelector('.oq-lock-veil'),signup=host.querySelector('[data-action=signup]');
   assert.match(window.getComputedStyle(layer).filter,/^blur\([1-9]/);
   assert.equal(window.getComputedStyle(layer).pointerEvents,'none');
   assert.equal(layer.querySelector('button'),null);
   signup.focus();
   for(const preview of [{band:'wide',direction:'lower'},{band:'offer-low'},null]){
     const markup=quoteLockMarkup('guest',preview);
     update(markup);
     assert.equal(host.querySelector('.oq-lock-veil'),layer);
     assert.equal(layer.querySelector('.oq-lock-graph').outerHTML,graph(markup));
     assert.equal(host.ownerDocument.activeElement,signup);
   }
   signup.click();assert.deepEqual(actions,['signup']);
 }finally{dom.window.close();}
});

test('explicit guest comparison creates one receipt, reuses it on reload, and keeps edited drafts and issued results separate',async()=>{
 const saved=new Map(),storage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)};
 const calls=[],reference='75dadb65-7790-405e-a2e2-f738cf36f40d';
 const adapter={async priceRequest(path,body){calls.push({path,body});return body?{reference}:{preview:{band:'near',direction:'unknown'}};}};
 const state={lines:[{housing:'2',size:'특란',pack:'30',qty:'100',price:'12345',siteName:'NEVER-SEND'}]};
 const input={state,crypto:webcrypto,storage,submit:false};
 assert.equal(await readQuotePreview(adapter,input),null);
 const first=await readQuotePreview(adapter,{...input,submit:true});assert.equal(first.band,'near');
 assert.equal(calls.filter(c=>c.body).length,1);
 assert.equal(calls[0].path,'/guest-session');
 assert.equal(calls[1].body.lines[0].siteName,undefined);
 assert.match(calls[1].body.requestKey,/^[-a-f0-9]{36}$/);
 assert.equal(calls[2].path,'/quote-preview?reference='+reference);
 assert.equal(await readQuotePreview(adapter,{...input,state:{lines:[]}}),null);
 await readQuotePreview(adapter,input);
 assert.equal(calls.filter(c=>c.body).length,1);
 assert.ok(![...saved.values()].join('').includes('12345'));
 assert.equal(await readQuotePreview(adapter,{...input,state:{lines:[{...state.lines[0],qty:'101'}]}}),null);
 await readQuotePreview(adapter,{...input,quoteId:'other'});
 assert.equal(calls.at(-1).path,'/quote-preview?id=other');
});
test('locked route HTML and its entire dedicated runtime take no quote values or fixture payload',async()=>{
  for(const [state,audience,action] of [['locked','unverified','verify'],['locked-guest','guest','signup']]){
    const result=await researchScene('quote-result',state);
    assert.equal(result.row.state,state);
    assert.equal(result.family,'researchQuoteLock');
    const entry=await (await serveResearchAsset(researchAssetBase+'scene/quote-result/'+state+'/email.mjs')).text();
    const runtime=await (await serveResearchAsset(researchAssetBase+'runtime/'+result.family+'.mjs')).text();
    assert.match(entry,/runtime\/researchQuoteLock\.mjs/);
    const publicResponse=[entry,runtime,result.html,result.mount].join('\n');
    assert.doesNotMatch(publicResponse,/reviewQuoteFixture|projectBuyerResult|currentRatio|proposedRatio|annualCount|annualSaving|quoteProvider|12540000|11,940,000|\bfetch\s*\(/);
    assert.equal(graph(result.html),graph(quoteLockMarkup('guest')));
    const dom=new JSDOM('<main>'+result.html+'</main>',{runScripts:'outside-only'});
    try{
      const {window}=dom,host=window.document.querySelector('main'),calls=[];
      window.eval(result.mount);
      const dispose=window.ORDER_DESIGN_MODULES[0].mount(host,state,{reviewScenario:true,select(...args){calls.push(args);}});
      assert.equal(host.querySelector('.oq-lock').dataset.state,audience);
      assert.match(host.textContent,/최저가를 찾았어요!/);
      host.querySelector('[data-action='+action+']').click();host.querySelector('[data-action=consult]').click();
      assert.deepEqual(calls,[[action==='signup'?'signup':'business','empty'],['role-consult','']]);
      dispose();
    }finally{dom.window.close();}
  }
});
