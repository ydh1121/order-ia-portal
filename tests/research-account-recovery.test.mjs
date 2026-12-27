import assert from 'node:assert/strict';
import test from 'node:test';
import {setImmediate as flush} from 'node:timers/promises';
import {mountQuickPin} from '../src/server/research-app/quick-pin.mjs';
import {createRequire} from 'node:module';
import {accountPanelState,accountPanelStates,accountRecoveryReview,researchAccountPanelStates} from '../src/server/research-app/account-panel-states.mjs';
import {mountResearchAccountPanel} from '../src/server/research-app/account-panels.mjs';
import {browserFunction} from '../src/server/browser-source.mjs';
import {createResearchEnvironment} from '../src/server/research-app/environment.mjs';
import {installProductAdapter} from '../src/server/product-app-adapter.mjs';
import {installQaFixtureAdapter} from '../src/server/r3-ui/qa-fixture-adapter.mjs';
import {researchRoute} from '../src/server/research-app/routes.mjs';

const {JSDOM}=createRequire(new URL('./build-tools/package.json',import.meta.url))('jsdom');
const examples=['entry','confirm','mismatch','change','delete','ready','pending','registered','failed','unavailable'];

function account(source,load=async()=>({revision:3,state:'ACTIVE',profile:{email:'qa@example.invalid'}})){
  const dom=new JSDOM('<main></main>'),win=dom.window,container=win.document.querySelector('main');
  const calls=[],reads=[],visits=[];
  win.QAUI={field(){},esc:value=>value,button:(label,action)=>'<button data-action="'+action+'">'+label+'</button>'};
  win.ORDER_REGISTER_RECOVERY_PASSKEY=(target,options)=>calls.push({target,options});
  const adapter={...source,request(path,body,signal){reads.push([path,body]);return load(signal);}};
  function open(route){
    return mountResearchAccountPanel({id:route.panel,container,adapter,services:{},onNavigate:target=>visits.push(target)});
  }
  return {calls,reads,visits,open,adapter,close:()=>win.close()};
}

test('all ten management links own a page, and the account panel offers navigation without a PIN editor',async()=>{
  assert.equal(accountPanelState('profile.account'),'account');
  assert.deepEqual(Object.keys(researchAccountPanelStates).filter(key=>!Object.hasOwn(accountPanelStates,key)),
    examples.map(value=>'recovery-register-'+value));
  assert.equal(accountRecoveryReview({screen:'login',state:'recovery-register-registered'}),undefined);
  assert.equal(accountRecoveryReview({screen:'profile',state:'recovery-register-custom'}),undefined);
  for(const value of examples){
    const route=researchRoute({screen:'profile',state:'recovery-register-'+value,variant:'email'});
    assert.equal(route.kind,'page');assert.equal(route.panel,null);assert.equal(route.parent,null);
    assert.equal(accountRecoveryReview(route),value);
  }
  for(const source of [{fixture:{}},{context:{mode:'lab'}},{context:{mode:'product'}}]){
    const f=account(source);
    try{
      const route=researchRoute({screen:'profile',state:'account'});
      assert.equal(route.panel,'profile.account');
      const dispose=f.open(route);
      assert.equal(await dispose.ready,true);
      const {target,options}=f.calls.at(-1);
      assert.equal(options.adapter,f.adapter);assert.equal(options.signal.aborted,false);
      assert.equal(target.querySelector('.quick-pin,.pin-input'),null);
      const entry=target.querySelector('[data-action=research-open-pin]');
      if(source.context?.mode==='product'){
        assert.equal(entry,null);
        assert.equal(Object.hasOwn(options,'reviewState'),false);
      }else{
        assert.equal(options.reviewState,'ready');
        entry.click();
        assert.deepEqual(f.visits,[{screen:'profile',state:'recovery-register-ready'}]);
      }
      dispose();
      assert.equal(options.signal.aborted,true);assert.equal(target.isConnected,false);
      assert.deepEqual(f.reads,[['/account',null]]);
    }finally{f.close();}
  }
});

function pinPage(t,respond,options={}){
  const dom=new JSDOM('<main id="order-app-page"></main>'),win=dom.window,page=win.document.querySelector('main');
  const requests=[],returns=[];
  win.ORDER_QA_DEVICE=()=>({});
  win.fetch=async(path,config)=>{
    if(path.endsWith('/status'))return Response.json({csrf:'test'});
    assert.equal(path,'/api/ia/qa-device/pin');
    assert.equal(config.headers['X-IA-CSRF'],'test');
    const data=JSON.parse(config.body);
    requests.push(data.action);
    return respond(data,config.signal);
  };
  const dispose=mountQuickPin(page,{onReturn:methods=>returns.push(methods),...options});
  t.after(()=>{dispose();win.close();});
  const get=selector=>page.querySelector(selector);
  const enter=async code=>{
    const input=get('.pin-input');
    input.value=code;input.dispatchEvent(new win.Event('input'));
    get('.primary').click();await flush();
  };
  return {page,requests,returns,dispose,get,enter,state:()=>get('.quick-pin')?.dataset.pinState};
}

test('recovery never offers enrollment while waiting, unregistered, unavailable or retrying',async t=>{
  for(const result of [Response.json({registered:false}),Response.json({registered:'yes'}),new Response(null,{status:503})]){
    const gate=Promise.withResolvers();
    const f=pinPage(t,()=>gate.promise,{lookup:true,reviewState:'entry'});
    assert.equal(f.state(),'pending');assert.equal(f.get('input'),null);
    assert.doesNotMatch(f.page.textContent,/비밀번호 등록|변경|삭제/);
    gate.resolve(result);await flush();
    assert.ok(['missing','unavailable'].includes(f.state()));
    assert.equal(f.get('input'),null);assert.doesNotMatch(f.page.textContent,/비밀번호 등록|변경|삭제/);
    f.get('.primary').click();assert.deepEqual(f.returns,[true]);assert.deepEqual(f.requests,['status']);
  }
});

test('recovery verifies only an existing PIN and accepts only a masked receipt',async t=>{
  const replies=[Response.json({registered:true}),new Response(null,{status:403}),
    Response.json({maskedEmail:'unmasked@example.invalid'}),Response.json({maskedEmail:'qa***@example.invalid'})];
  const f=pinPage(t,()=>replies.shift(),{lookup:true});await flush();
  assert.equal(f.state(),'verify');
  for(const code of ['111111','222222']){
    await f.enter(code);assert.equal(f.state(),'verify');
    assert.doesNotMatch(f.page.textContent,/비밀번호 등록|변경|삭제|unmasked/);
  }
  await f.enter('333333');assert.equal(f.state(),'verified');
  assert.equal(f.get('.lookup-address').textContent,'qa***@example.invalid');
  assert.deepEqual(f.requests,['status','verify','verify','verify']);
  f.get('.primary').click();assert.deepEqual(f.returns,[false]);
});

test('account management requires two matching entries and clears pending work on navigation',async t=>{
  const gate=Promise.withResolvers();
  let requestSignal;
  const f=pinPage(t,(data,signal)=>{
    requestSignal=signal;
    if(data.action==='status')return Response.json({registered:false});
    assert.equal(data.pin,data.confirm);return gate.promise;
  });
  await flush();f.get('.primary').click();
  await f.enter('1234');assert.equal(f.state(),'register');assert.equal(f.get('.primary').disabled,true);
  await f.enter('123456');assert.equal(f.state(),'confirm');await f.enter('123457');
  assert.match(f.get('[role=alert]').textContent,/일치하지/);assert.deepEqual(f.requests,['status']);
  await f.enter('654321');await f.enter('654321');
  assert.deepEqual(f.requests,['status','register']);assert.equal(f.get('.pin-input').value,'');
  f.dispose();assert.equal(requestSignal.aborted,true);
  gate.resolve(Response.json({registered:true,created:123,updated:123}));await flush();
  assert.equal(f.page.childElementCount,0);
});

test('a closed or inaccessible account cannot attach registration controls after the fact',async()=>{
  let finish;
  const f=account({fixture:{}},()=>new Promise(resolve=>{finish=resolve;}));
  try{
    const route=researchRoute({screen:'profile',state:'account'});
    const closed=f.open(route);closed();finish({revision:1,profile:{}});
    assert.equal(await closed.ready,false);
    const denied=f.open(route);finish({error:'ACCESS_DENIED'});
    assert.equal(await denied.ready,false);denied();
    assert.equal(f.calls.length,0);
  }finally{f.close();}
});

test('selecting registration examples temporarily isolates the review account and preserves the previous account and purchases',async t=>{
  const dom=new JSDOM('<main></main>',{url:'https://review.invalid/ia',runScripts:'outside-only'}),w=dom.window;
  t.after(()=>w.close());
  w.fetch=()=>{throw Error('Unexpected network call');};
  const control=new w.AbortController();
  const env=w.eval('('+browserFunction(createResearchEnvironment)+')({inspect:true},('+browserFunction(installQaFixtureAdapter)+'),('+browserFunction(installProductAdapter)+'))');
  t.after(()=>env.dispose());
  const adapter=await env.createAdapter({initial:{screen:'onboarding',state:'member-4'},navigate(){},signal:control.signal});
  await adapter.ready;
  const original=JSON.parse(JSON.stringify(adapter.fixture.inspect().data));
  assert.ok(original.purchases.length);
  for(const value of examples){
    await env.configure(researchRoute({screen:'profile',state:'recovery-register-'+value}),adapter);
    assert.equal((await adapter.request('/account')).profile.email,'member@example.invalid');
    assert.equal(adapter.fixture.inspect().data.purchases.length,0);
  }
  control.abort();
  const stored=JSON.parse(w.sessionStorage.getItem('order-research-session-v1:research:v1')).data;
  assert.deepEqual(stored.account,original.account);
  assert.deepEqual(stored.purchases,original.purchases);
});
