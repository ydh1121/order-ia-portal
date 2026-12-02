import test from 'node:test';
import assert from 'node:assert/strict';
import {createProductUiLab} from './helpers/product-ui-lab.mjs';

test('a guest introduction receives its own lab persona session and cannot use member reads or writes',async t=>{
  const lab=await createProductUiLab();t.after(()=>lab.close());
  const guest=lab.adapter('guest');
  const guestSession=await guest.request('/session');
  assert.equal(guestSession.persona,'guest');
  assert.equal(guestSession.runId,lab.run.id);
  assert.equal(guestSession.practiceAllowed,false);
  await assert.rejects(guest.request('/session',{}),error=>error.status===401&&error.message==='AUTHENTICATION_REQUIRED');
  const account=await guest.request('/account');
  assert.equal(account.capabilities.dashboard,false);
  assert.equal(account.revision,0);
  assert.equal(Object.hasOwn(account,'csrf'),false);
  await assert.rejects(guest.request('/purchases'),error=>error.status===401&&error.message==='AUTHENTICATION_REQUIRED');
  await assert.rejects(guest.request('/account',{action:'update',expectedRevision:0,requestKey:crypto.randomUUID(),profile:{name:'guest'}}),error=>error.status===401&&error.message==='AUTHENTICATION_REQUIRED');
  const session=await lab.adapter('buyer').request('/session');
  assert.equal(session.runId,lab.run.id);
  assert.equal(session.persona,'buyer');
  assert.equal(session.csrf,'csrf');
});
