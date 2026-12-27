import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {runtimes} from '../src/server/product-ui/runtime.gen.mjs';
import {mountResearchAccountPanel} from '../src/server/research-app/account-panels.mjs';
import {accountWorkspace} from '../src/server/research-app/account-workspace.mjs';
import {researchRoute} from '../src/server/research-app/routes.mjs';
import {mountManagementSummary,mountResearchManagement} from '../src/server/research-app/management.mjs';
import {installAvatar} from '../src/server/research-app/avatar-picker.mjs';

const {JSDOM}=createRequire(new URL('./build-tools/package.json',import.meta.url))('jsdom');
const tick=()=>new Promise(resolve=>setImmediate(resolve));

async function fixture(t,{state='default',email='member@example.invalid',emailLogin=true,update}={}){
  const dom=new JSDOM('<main></main>',{url:'http://localhost/',runScripts:'outside-only'});
  const {window:win}=dom;
  win.eval(runtimes.accountFeedback);
  installAvatar(win);
  const container=win.document.querySelector('main'),find=q=>container.querySelector(q);
  const current={revision:8,capabilities:{emailLogin},profile:{email,name:'회원',phone:'010-0000-0000'}};
  const writes=[];
  const adapter={async request(path,body,signal){
    assert.equal(path,'/account');
    if(!body)return structuredClone(current);
    writes.push({body,signal});
    if(update)return update(body,writes.length);
    assert.equal(body.expectedRevision,current.revision);
    current.revision++;
    Object.assign(current.profile,{name:body.profile.name.trim(),phone:body.profile.phone});
    return structuredClone(current);
  }};
  const services={mountPhone(input){return {
    get:()=>input.value,set:v=>{input.value=v;},commit:()=>({ok:!input.value||/^010-\d{4}-\d{4}$/.test(input.value)}),dispose(){}
  };}};
  const route=researchRoute({screen:'profile',state});
  assert.equal(route.panel,'profile.personal');
  const dispose=mountResearchAccountPanel({id:route.panel,container,adapter,services,presentation:accountWorkspace});
  t.after(()=>{dispose();dom.window.close();});
  assert.equal(await dispose.ready,true);
  const edit=(name,value)=>{
    const input=find('[name='+name+']');input.value=value;
    input.dispatchEvent(new win.Event('input',{bubbles:true}));
  };
  return {container,find,edit,writes,current,dispose,save:find('[data-action=research-save-profile]'),
    reset:find('[data-action=research-reset-profile]'),status:find('form>p[role=status]')};
}

for(const state of ['default','personal'])test('profile/'+state+' shows one editable identity and contact form',async t=>{
  const f=await fixture(t,{state});
  assert.deepEqual([...f.container.querySelectorAll('legend')].map(n=>n.textContent),['기본 정보','연락처']);
  assert.equal(f.find('[name=name]').required,true);
  assert.equal(f.find('[name=phone]').required,false);
  const avatar=f.find('button[aria-label="프로필 사진 추가"]');
  assert.equal(avatar.textContent,'');
  assert.ok(avatar.querySelector(':scope>svg[aria-hidden=true]'));
  assert.equal(f.find('dt').textContent,'로그인 이메일');
  assert.doesNotMatch(f.container.textContent,/QA|테스트|내부|예시|example|invalid/);
  assert.equal(f.find('input[name=email]'),null);
  const reveal=f.find('.account-email-toggle');
  reveal.click();assert.equal(f.find('dd').textContent,f.current.profile.email);
  reveal.click();assert.ok(!f.find('dd').textContent.includes('@example'));
  assert.ok(f.save.disabled&&f.reset.disabled);
  f.edit('name','');f.save.click();await tick();
  assert.equal(f.find('[name=name]').getAttribute('aria-invalid'),'true');
  f.reset.click();assert.equal(f.find('[name=name]').value,'회원');
  f.edit('phone','010-12');f.save.click();await tick();assert.equal(f.writes.length,0);
  f.edit('phone','010-0000-1234');f.edit('name','수정한 이름');
  f.save.click();f.save.click();await tick();
  assert.equal(f.writes.length,1);
  assert.deepEqual(f.writes[0].body.profile,{name:'수정한 이름',phone:'010-0000-1234'});
  assert.equal(f.writes[0].body.expectedRevision,8);
  assert.match(f.status.textContent,/저장했어요/);
  assert.ok(f.save.disabled&&f.reset.disabled);
  f.edit('name','다른 이름');f.reset.click();
  assert.equal(f.find('[name=name]').value,'수정한 이름');
  assert.equal(f.find('[name=phone]').value,'010-0000-1234');
  assert.equal(f.writes.length,1);
});

test('profile photo is the picker; deletion restores focus and business logos keep their text action',async t=>{
  const f=await fixture(t);
  const host=f.find('.account-avatar'),win=host.ownerDocument.defaultView;
  const changes=[];
  win.ORDER_AVATAR_PICKER(host,{label:'프로필 사진',profile:true,src:'data:image/png;base64,AQ==',onChange:v=>changes.push(v)});
  const change=host.querySelector('button[aria-label="프로필 사진 변경"]');
  assert.ok(change.querySelector('img'));assert.equal(change.textContent,'');
  let opened=0;
  host.querySelector('input').onclick=()=>{opened++;};
  change.click();assert.equal(opened,1);
  host.querySelector('button[aria-label="프로필 사진 삭제"]').click();
  assert.deepEqual(changes,['']);assert.equal(win.document.activeElement,change);
  assert.equal(change.getAttribute('aria-label'),'프로필 사진 추가');
  const logo=win.document.createElement('div');
  win.ORDER_AVATAR_PICKER(logo,{label:'사업장 로고'});
  assert.equal(logo.querySelector('button').textContent,'사업장 로고 추가');
});

test('a contact-only account does not advertise an email sign-in or an empty reveal action',async t=>{
  const f=await fixture(t,{email:'',emailLogin:false});
  assert.equal(f.find('dt').textContent,'연락 이메일');
  assert.equal(f.find('dd').textContent,'미등록');
  assert.equal(f.find('.account-email-toggle'),null);
});

test('the account device row opens sessions and marks its chevron as decorative',async t=>{
  const dom=new JSDOM('<main></main>',{url:'http://localhost/',runScripts:'outside-only'});
  const {window:win}=dom;
  win.eval(runtimes.accountFeedback);
  installAvatar(win);
  const container=win.document.querySelector('main'),pushed=[];
  const adapter={async request(){return {revision:1,state:'ACTIVE',profile:{email:'member@example.invalid'}};}};
  const dispose=mountResearchAccountPanel({id:'profile.account',container,services:{},adapter,presentation:accountWorkspace,
    push:(...args)=>pushed.push(args)});
  t.after(()=>{dispose();dom.window.close();});
  assert.equal(await dispose.ready,true);
  const row=container.querySelector('button.obm-row[data-action=research-devices]');
  assert.equal(row.querySelector('.obm-label').textContent,'연결된 기기');
  assert.ok(row.querySelector('.obm-chevron[aria-hidden=true]'));
  assert.ok(container.querySelector('.account-identity .avatar-photo'));
  assert.equal(container.querySelector('.account-identity dd').textContent,'member@example.invalid');
  row.click();
  assert.deepEqual(pushed,[['profile.sessions','연결된 기기',row]]);
});

test('failed writes retain the draft and key; late acknowledgement never overwrites a newer draft',async t=>{
  let finish;
  const f=await fixture(t,{update:async(body,count)=>{
    if(count===1)throw Error('TEMPORARY');
    return new Promise(resolve=>{finish=()=>resolve({revision:body.expectedRevision+1,profile:body.profile});});
  }});
  f.edit('name','원본 수정');f.save.click();await tick();
  assert.ok(!f.save.disabled);assert.equal(f.find('[name=name]').value,'원본 수정');
  f.save.click();await tick();
  assert.ok(f.save.disabled&&f.reset.disabled);
  assert.equal(f.writes[1].body.requestKey,f.writes[0].body.requestKey);
  f.edit('name','추가 수정');finish();await tick();
  assert.equal(f.find('[name=name]').value,'추가 수정');assert.equal(f.save.disabled,false);
  f.reset.click();assert.equal(f.find('[name=name]').value,'원본 수정');
  f.edit('phone','');f.save.click();await tick();
  assert.equal(f.writes[2].body.expectedRevision,9);
  f.dispose();assert.equal(f.writes[2].signal.aborted,true);
  finish();await tick();assert.equal(f.container.childElementCount,0);
});

function management(t,screen,adapter){
  const dom=new JSDOM('<aside></aside><main></main>',{url:'http://localhost/'});
  const doc=dom.window.document,summary=doc.querySelector('aside'),body=doc.querySelector('main');
  const routes=[];let current,panel;
  function navigate(route){
    routes.push(route);
    panel();
    current??=mountResearchManagement({screen:route.screen,adapter,container:body,navigate});
    return true;
  }
  function open(){
    panel=mountManagementSummary({screen,container:summary,adapter,navigate,preview:accountWorkspace.preview});
    return panel.ready;
  }
  t.after(()=>{panel?.();current?.();dom.window.close();});
  return {doc,summary,body,routes,open};
}

test('delivery links open the exact line even when the order has repeated product names',async t=>{
  let denied=false;
  const adapter={async request(path,body){
    assert.equal(path,'/purchases');assert.equal(body,null);
    if(denied)throw Object.assign(Error('DENIED'),{status:403});
    return {items:[
      {id:'past',status:'RECEIVED',serviceDate:'2020-01-01',product:'완료'},
      {id:'future',status:'DISPATCHED',lines:[
        {product:'특란',quantity:3,serviceDate:'2099-01-01'},
        {product:'특란',quantity:8,serviceDate:'2099-01-01'},
        {product:'대란',quantity:2,serviceDate:'2099-01-02'}]}
    ]};
  }};
  const f=management(t,'delivery-schedule',adapter);
  await f.open();
  assert.equal(f.summary.querySelector('.account-count-link').textContent,'3건');
  const links=f.summary.querySelectorAll('.account-record-link');
  assert.equal(links.length,2);
  links[1].click();await tick();
  assert.deepEqual(f.routes,[{screen:'delivery-schedule',state:'detail'}]);
  assert.equal(f.body.querySelectorAll('details[open]').length,1);
  const row=f.body.querySelector('details[open]');
  assert.match(row.textContent,/배송 중.*수량8/);
  assert.equal(f.doc.activeElement,row.querySelector('summary'));
  await f.open();denied=true;
  f.summary.querySelector('.account-record-link').click();await tick();
  assert.equal(f.body.querySelector('details'),null);
  assert.doesNotMatch(f.body.textContent,/특란|future/);
  assert.match(f.body.textContent,/이 계정으로 확인할 수 없어요/);
});

test('payment and paginated settlement links use scoped identifiers and never send a mutation',async t=>{
  const adapter={
    async request(path,body){
      assert.equal(body,null);
      return {items:[
        {id:'paid',product:'대란',total:1000,status:'PAID'},
        {id:'first',product:'대란',total:1000,status:'AWAITING_CASH'},
        {id:'second',product:'대란',total:1000,status:'AWAITING_CARD'}
      ]};
    },
    async roleRequest(path,body){
      assert.equal(body,null);
      if(path==='?settlements=summary')return {pending:2};
      const later=path.includes('after=next');
      return {next:later?null:'next',cases:[{kind:'delivery',state:'SETTLEMENT_REVIEW',businessName:'매장',id:later?'later':'early'}]};
    }
  };
  const f=management(t,'payment-settlements',adapter);
  await f.open();
  f.summary.querySelectorAll('[data-kind=payments] .account-record-link')[1].click();await tick();
  assert.match(f.body.querySelector('details[open]').textContent,/주문 번호second/);
  await f.open();
  f.summary.querySelectorAll('[data-kind=settlements] .account-record-link')[1].click();await tick();
  assert.equal(f.body.querySelectorAll('details[open]').length,1);
  assert.match(f.body.querySelector('details[open]').textContent,/검토 번호later/);
  assert.equal(f.doc.activeElement,f.body.querySelector('details[open] summary'));
  await f.open();
  f.summary.querySelector('[data-kind=settlements] .account-count-link').click();await tick();
  assert.equal(f.doc.activeElement,f.body.querySelector('.mgmt-page>section:last-child'));
  assert.ok(f.routes.every(r=>r.screen==='payment-settlements'&&r.state==='list'&&Object.keys(r).length===2));
});
