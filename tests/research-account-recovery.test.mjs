import assert from 'node:assert/strict';
import test from 'node:test';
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
  const calls=[],reads=[];
  win.QAUI={field(){},esc:value=>value,button:(label,action)=>'<button data-action="'+action+'">'+label+'</button>'};
  win.ORDER_REGISTER_RECOVERY_PASSKEY=(target,options)=>calls.push({target,options});
  const adapter={...source,request(path,body,signal){reads.push([path,body]);return load(signal);}};
  function open(route){
    return mountResearchAccountPanel({id:route.panel,container,adapter,services:{},recoveryReview:accountRecoveryReview(route)});
  }
  return {calls,reads,open,adapter,close:()=>win.close()};
}

test('registration examples share the account panel without overriding the canonical profile route',async()=>{
  assert.equal(accountPanelState('profile.account'),'account');
  assert.deepEqual(Object.keys(researchAccountPanelStates).filter(key=>!Object.hasOwn(accountPanelStates,key)),
    examples.map(value=>'recovery-register-'+value));
  assert.equal(accountRecoveryReview({screen:'login',state:'recovery-register-registered'}),undefined);
  assert.equal(accountRecoveryReview({screen:'profile',state:'recovery-register-custom'}),undefined);
  for(const source of [{fixture:{}},{context:{mode:'lab'}}]){
    const f=account(source);
    try{
      for(const value of [null,...examples]){
        const state=value?'recovery-register-'+value:'account';
        const route=researchRoute({screen:'profile',state,variant:'email'});
        assert.equal(route.panel,'profile.account');assert.equal(route.state,state);
        const dispose=f.open(route);
        assert.equal(await dispose.ready,true);
        const {target,options}=f.calls.at(-1);
        assert.equal(target.closest('[data-research-account-panel]').dataset.researchAccountPanel,'profile.account');
        assert.equal(options.adapter,f.adapter);assert.equal(options.reviewState,value??'ready');
        assert.equal(options.signal.aborted,false);
        dispose();assert.equal(options.signal.aborted,true);assert.equal(target.isConnected,false);
      }
      assert.equal(f.calls.length,examples.length+1);assert.deepEqual(f.reads,Array(examples.length+1).fill(['/account',null]));
    }finally{f.close();}
  }
});

test('a live adapter never receives a review result, even when given a registered example URL',async()=>{
  const f=account({context:{mode:'product'}});
  try{
    const dispose=f.open(researchRoute({screen:'profile',state:'recovery-register-registered'}));
    assert.equal(await dispose.ready,true);assert.equal(f.calls.length,1);
    assert.equal(Object.hasOwn(f.calls[0].options,'reviewState'),false);
    assert.equal(f.calls[0].options.adapter,f.adapter);dispose();
  }finally{f.close();}
});

test('a closed or inaccessible account cannot attach registration controls after the fact',async()=>{
  let finish;
  const f=account({fixture:{}},()=>new Promise(resolve=>{finish=resolve;}));
  try{
    const route=researchRoute({screen:'profile',state:'recovery-register-ready'});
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
