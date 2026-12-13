import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createResearchEnvironment} from '../src/server/research-app/environment.mjs';
import {installQaFixtureAdapter} from '../src/server/r3-ui/qa-fixture-adapter.mjs';
import {installProductAdapter} from '../src/server/product-app-adapter.mjs';
import {browserFunction} from '../src/server/browser-source.mjs';

const {JSDOM}=createRequire(new URL('./build-tools/package.json',import.meta.url))('jsdom');
test('Q3 role previews use the existing role API and never persist the example directory',async t=>{
  const dom=new JSDOM('<main></main>',{url:'https://review.invalid/ia',runScripts:'outside-only'}),w=dom.window;
  t.after(()=>w.close());
  w.fetch=()=>{throw Error('Unexpected network call');};
  const controller=new w.AbortController();
  const env=w.eval('('+browserFunction(createResearchEnvironment)+')({inspect:true},('+browserFunction(installQaFixtureAdapter)+'),('+browserFunction(installProductAdapter)+'))');
  const adapter=await env.createAdapter({initial:{screen:'q1',state:'before',mode:'simple'},navigate(){},signal:controller.signal});
  await adapter.ready;
  const directory=async()=>JSON.parse(JSON.stringify((await adapter.roleRequest('/businesses')).businesses));
  const original=await directory();
  assert.ok(original.length);
  for(const mode of ['simple','detailed']){
    const visit=state=>env.configure({screen:'q3',state,mode},adapter);
    await visit('guest');
    assert.equal(adapter.context.actor.authenticated,false);
    await assert.rejects(directory,/AUTHENTICATION_REQUIRED/);
    for(const state of ['member-empty','incomplete']){
      await visit(state);
      assert.equal(adapter.context.actor.authenticated,true);
      assert.deepEqual(await directory(),[]);
    }
    for(const state of ['member-saved','new-site','saved-picker','address-search','long-name']){
      await visit(state);
      assert.equal(adapter.context.actor.authenticated,true);
      const records=await directory();
      if(mode==='simple'&&['new-site','address-search'].includes(state)){
        assert.deepEqual(records,[],state+' must not start a single-site region commit');
        continue;
      }
      assert.equal(records.length,1);
      assert.equal(records[0].profile.regionSelection.leafLabel,'종로구');
      if(state==='long-name')assert.ok(records[0].profile.name.length>25);
    }
    await env.configure({screen:'q4',state:'open',mode},adapter);
    assert.deepEqual(await directory(),original);
  }
  await env.configure({screen:'q3',state:'member-empty'},adapter);
  controller.abort();
  const persisted=JSON.parse(w.sessionStorage.getItem('order-research-session-v1:research:v1'));
  assert.deepEqual(persisted.data.businesses,original);
  env.dispose();
});
