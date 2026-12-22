import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {setImmediate as nextTurn} from 'node:timers/promises';
import {recoveryDevice} from '../src/server/product-ui/account-recovery.mjs';
import {mountResearchRegistration} from '../src/server/research-app/recovery-registration.mjs';

const {JSDOM}=createRequire(new URL('./build-tools/package.json',import.meta.url))('jsdom');
const android='Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36';
const iphone='Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 Version/18.6 Mobile/15E148 Safari/604.1';
const desktop='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36';

function setup(t,{userAgent=desktop,status={canRegister:true,registered:false},register}={}){
  const {window:win}=new JSDOM('<main></main>',{url:'https://qa.example/ia'});
  Object.defineProperty(win.navigator,'userAgent',{value:userAgent});
  const container=win.document.querySelector('main'),controller=new win.AbortController();
  t.after(()=>{controller.abort();win.close();});
  const calls=[];
  win.ORDER_RECOVERY_DEVICE=()=>recoveryDevice(win);
  win.ORDER_RECOVERY_IDENTITY=()=>{
    calls.push('client');
    return {
      async getStatus(){calls.push('status');return status;},
      async registerPasskey(){calls.push('register');return register?.();}
    };
  };
  return {win,container,calls,controller,
    mount:(options={})=>mountResearchRegistration(container,{adapter:{fixture:false},signal:controller.signal,...options}),
    state:()=>container.querySelector('[data-recovery-registration]')?.dataset.recoveryRegistration,
    button:()=>container.querySelector('button[data-action=register-recovery-passkey]')};
}

test('the registration prompt uses the device label without inferring registration from the platform',async t=>{
  for(const [userAgent,label] of [[android,'지문인식'],[iphone,'Face ID'],[desktop,'패스키']]){
    const ui=setup(t,{userAgent});
    assert.equal(recoveryDevice(ui.win).label,label);
    assert.equal(recoveryDevice(ui.win).by,label+(userAgent===android?'으로':'로'));
    await ui.mount();
    assert.equal(ui.state(),'ready');
    assert.ok(ui.container.textContent.includes(label),ui.container.textContent);
    assert.equal(ui.button().disabled,false);
    assert.deepEqual(ui.calls,['client','status']);
  }
});

test('no registration controls for visitors, and unsupported devices cannot register',async t=>{
  for(const status of [{canRegister:false},{canRegister:'true'},{}]){
    const ui=setup(t,{status});
    await ui.mount();
    assert.equal(ui.button(),null);
    assert.deepEqual(ui.calls,['client','status']);
  }
  const unsupported=setup(t,{status:{canRegister:false,registered:false}});
  await unsupported.mount();
  assert.equal(unsupported.state(),'unavailable');
  assert.equal(unsupported.button().disabled,true);
  unsupported.button().click();
  assert.deepEqual(unsupported.calls,['client','status']);
});

test('existing registration is shown from a live status without triggering a new prompt',async t=>{
  const current=setup(t,{status:{canRegister:true,registered:true}});
  await current.mount();
  assert.equal(current.state(),'registered');
  assert.deepEqual(current.calls,['client','status']);
});

test('a preview passed directly to a live adapter cannot display a fake status or initiate enrollment',async t=>{
  for(const reviewState of ['ready','registered']){
    const ui=setup(t);
    await ui.mount({reviewState});
    assert.equal(ui.state(),undefined);
    assert.equal(ui.button(),null);
    assert.deepEqual(ui.calls,[]);
  }
});

test('only a confirmed registration succeeds, and a second click cannot start another prompt',async t=>{
  const pending=Promise.withResolvers();
  const ui=setup(t,{register:()=>pending.promise});
  await ui.mount();
  const button=ui.button();
  button.click();
  button.click();
  await nextTurn();
  assert.equal(ui.state(),'pending');
  assert.deepEqual(ui.calls,['client','status','register']);
  pending.resolve({registered:true});
  await nextTurn();
  assert.equal(ui.state(),'registered');
});

test('dismissal and unconfirmed replies never mark the credential as registered',async t=>{
  for(const register of [()=>({registered:false}),()=>({registered:'true'}),()=>({}),
    ()=>{throw new DOMException('cancelled','NotAllowedError');},()=>{throw Error('network');}]){
    const ui=setup(t,{register});
    await ui.mount();
    ui.button().click();
    await nextTurn();
    assert.equal(ui.state(),'failed');
    assert.deepEqual(ui.calls,['client','status','register']);
  }
});

test('registration review fixtures cover every state without contacting the identity client',async t=>{
  for(const adapter of [{fixture:true},{context:{mode:'lab'}}]){
    for(const reviewState of ['ready','pending','registered','failed','unavailable']){
      const ui=setup(t);
      await ui.mount({adapter,reviewState});
      assert.equal(ui.state(),reviewState);
      assert.equal(ui.button().disabled,['pending','unavailable'].includes(reviewState));
      ui.button().click();
      await nextTurn();
      assert.deepEqual(ui.calls,[],reviewState);
    }
  }
});

test('a late status reply cannot add a registration button after the page was dismissed',async t=>{
  const pending=Promise.withResolvers();
  const ui=setup(t,{status:pending.promise});
  const mounted=ui.mount();
  ui.controller.abort();
  pending.resolve({canRegister:true,registered:false});
  await mounted;
  assert.equal(ui.button(),null);
});
