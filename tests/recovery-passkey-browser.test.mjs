import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import {identityFixture,qaDeviceFixture} from './recovery-identity.test.mjs';

async function virtualPasskey(browser, t) {
  const dir=await mkdtemp(join(tmpdir(),'order-passkey-'));
  const child=spawn(browser,['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--remote-debugging-address=127.0.0.1','--disable-background-networking','--disable-sync','--no-first-run','--host-resolver-rules=MAP * ~NOTFOUND','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{stdio:['ignore','ignore','pipe']});
  t.after(async()=>{
    if(child.exitCode===null&&child.signalCode===null){
      const exited=once(child,'close').catch(()=>{});
      child.kill();
      await Promise.race([exited,delay(2000)]);
      if(child.exitCode===null&&child.signalCode===null){child.kill('SIGKILL');await exited;}
    }
    // Chrome subprocesses may flush the isolated profile after the parent exits.
    await rm(dir,{recursive:true,force:true,maxRetries:8,retryDelay:125});
  });
  let log='';
  child.stderr.on('data',chunk=>{log=(log+chunk).slice(-3500);});
  const marker=join(dir,'DevToolsActivePort');
  let port;
  for(let remaining=200;remaining>0 && !port;remaining--) {
    if(child.exitCode!==null)break;
    const first=await readFile(marker,'utf8').then(s=>s.split('\n')[0]).catch(()=>'');
    if(/^\d+$/.test(first))port=first;
    else await delay(100);
  }
  if(!port)throw Error('Chrome debug port unavailable '+child.exitCode+' '+log);
  const info=await fetch('http://127.0.0.1:'+port+'/json/new?about:blank',{method:'PUT'}).then(r=>r.json());
  const ws=new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((ok,err)=>{ws.onopen=ok;ws.onerror=err;});
  t.after(()=>ws.close());
  let sequence=0;
  const pending=new Map();
  const send=(method,params={})=>new Promise((ok,err)=>{const id=++sequence;pending.set(id,{ok,err});ws.send(JSON.stringify({id,method,params}));});
  const loaded=new Promise(resolve=>{
    ws.onmessage=evt=>{
      const msg=JSON.parse(evt.data);
      if(msg.id){const p=pending.get(msg.id);pending.delete(msg.id);if(msg.error)p?.err(Error(msg.error.message));else p?.ok(msg.result);}
      if(msg.method==='Page.loadEventFired')resolve();
      if(msg.method==='Fetch.requestPaused')void send('Fetch.fulfillRequest',{requestId:msg.params.requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'text/html'}],body:Buffer.from('<!doctype html><html><title>Local credential test</title></html>').toString('base64')});
    };
  });
  await send('Page.enable');
  await send('Fetch.enable',{patterns:[{urlPattern:'*'}]});
  await send('Page.navigate',{url:'https://order-ia-portal.pages.dev/recovery-fixture'});
  await loaded;
  await send('WebAuthn.enable');
  await send('WebAuthn.addVirtualAuthenticator',{options:{protocol:'ctap2',transport:'internal',hasResidentKey:true,hasUserVerification:true,isUserVerified:true,automaticPresenceSimulation:true}});
  return async (mode,options)=>{
    const opts=JSON.stringify(options);
    const expression=mode==='create'
      ? 'navigator.credentials.create({publicKey:PublicKeyCredential.parseCreationOptionsFromJSON('+opts+')}).then(c=>c.toJSON())'
      : 'navigator.credentials.get({publicKey:PublicKeyCredential.parseRequestOptionsFromJSON('+opts+')}).then(c=>c.toJSON())';
    const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});
    if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description || 'WebAuthn browser error');
    return result.result.value;
  };
}

test('Chrome discoverable credential registers and recovers its account after client sign-out', {skip:!process.env.ORDER_RECOVERY_CHROME,timeout:60000},async t=>{
  const ceremony=await virtualPasskey(process.env.ORDER_RECOVERY_CHROME,t);
  const {sql,env,jwt,request}=await identityFixture();
  const token=await jwt(env.IA_BUSINESS_ACCESS_AUD);
  const {csrf}=(await request('status',{token})).data;
  const start=await request('passkey/register/options',{token,csrf,body:{},userAgent:'Mozilla/5.0 (iPhone)'});
  assert.equal(start.status,200);
  assert.deepEqual(start.data.options.hints,['client-device']);
  assert.equal(start.data.options.authenticatorSelection.authenticatorAttachment,'platform');
  assert.equal(start.data.options.authenticatorSelection.userVerification,'required');
  const reg=await ceremony('create',start.data.options);
  assert.equal((await request('passkey/register/verify',{token,csrf,jar:start.jar,body:{response:reg}})).data.registered,true);
  assert.equal((await request('passkey/register/verify',{token,csrf,jar:start.jar,body:{response:reg}})).status,403);
  assert.equal((await request('status',{token})).data.registered,true);
  assert.equal(Object.hasOwn((await request('status')).data,'registered'),false);
  const read=await request('passkey/recover/options',{body:{},userAgent:'Mozilla/5.0 (Linux; Android 15)'});
  assert.deepEqual(read.data.options.hints,['client-device']);
  assert.equal(read.data.options.userVerification,'required');
  const proof=await ceremony('get',read.data.options);
  const recovered=await request('passkey/recover/verify',{jar:read.jar,body:{response:proof}});
  assert.equal(recovered.status,200);assert.deepEqual(recovered.data,{maskedEmail:'s***@example.test'});
  assert.equal((await request('passkey/recover/verify',{jar:read.jar,body:{response:proof}})).status,403);
  const second=await request('passkey/recover/options',{body:{}});
  assert.equal(second.data.options.hints?.includes('client-device')??false,false);
  const later=await ceremony('get',second.data.options);
  sql.prepare("INSERT INTO order_account(actor_id,state) VALUES('fixture-member','WITHDRAWN')").run();
  assert.equal((await request('passkey/recover/verify',{jar:second.jar,body:{response:later}})).status,403);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM order_recovery_credential').get().n,1);
});

test('QA device verifies a real platform credential only for its lab subject and never creates a member session',{skip:!process.env.ORDER_RECOVERY_CHROME,timeout:60000},async t=>{
  const ceremony=await virtualPasskey(process.env.ORDER_RECOVERY_CHROME,t);
  const {request,env,members,lab}=await qaDeviceFixture(t);
  const start=await request('passkey/register/options');
  assert.equal(start.status,200);
  assert.equal(start.data.options.authenticatorSelection.authenticatorAttachment,'platform');
  assert.equal(start.data.options.authenticatorSelection.residentKey,'required');
  assert.equal(start.data.options.authenticatorSelection.userVerification,'required');
  const reg=await ceremony('create',start.data.options);
  const signup={jar:start.jar,body:{response:reg}};
  assert.deepEqual((await request('passkey/register/verify',signup)).data,{registered:true});
  assert.equal((await request('passkey/register/verify',signup)).status,403);
  assert.equal((await request('status')).data.registered,true);
  const original=env.IA_OWNER_EMAIL;
  env.IA_OWNER_EMAIL='other@example.invalid';
  assert.equal((await request('status')).data.registered,false);
  assert.equal((await request('passkey/recover/options')).status,409);
  env.IA_OWNER_EMAIL=original;
  const read=await request('passkey/recover/options',{agent:'Android'});
  assert.deepEqual(read.data.options.allowCredentials,[{id:reg.id,type:'public-key',transports:['internal']}]);
  assert.deepEqual(read.data.options.hints,['client-device']);
  assert.equal(read.data.options.userVerification,'required');
  const proof=await ceremony('get',read.data.options);
  const recovery={jar:read.jar,body:{response:proof}};
  const checked=await request('passkey/recover/verify',recovery);
  assert.deepEqual(checked.data,{maskedEmail:'or***@example.com'});
  assert.match(checked.jar,/^__Host-order_qa_device=$/);
  assert.equal((await request('passkey/recover/verify',recovery)).status,403);
  const pc=await request('passkey/recover/options',{agent:'Desktop'});
  assert.deepEqual(pc.data.options.allowCredentials,[{id:reg.id,type:'public-key'}]);
  assert.equal((await request('passkey/recover/verify',{...recovery,jar:pc.jar})).status,403);
  assert.equal(lab.prepare('SELECT count(*) AS n FROM qa_device_credential').get().n,1);
  for(const table of ['order_recovery_credential','order_recovery_challenge','order_recovery_attempt','order_account','r3_membership']){
    assert.equal(members.prepare('SELECT count(*) AS n FROM '+table).get().n,0);
  }
});
