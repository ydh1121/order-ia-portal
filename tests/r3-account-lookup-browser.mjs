// Isolated browser regression. Uses only a loopback host and generated image pixels.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createRequire} from 'node:module';
import {createInterface} from 'node:readline';
import {once} from 'node:events';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const fixture=spawn(process.execPath,['tests/r3-browser-host.mjs'],{stdio:['ignore','pipe','inherit']});
let browser;
try{
  const lines=createInterface({input:fixture.stdout}),[line]=await once(lines,'line');
  const {url,email,pass}=JSON.parse(line);
  browser=await chromium.launch({executablePath:process.env.R3_BROWSER_BINARY||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',route=>route.request().url().startsWith(url+'/')?route.continue():route.abort());
  await page.goto(url+'/login?returnView=product-r3&screen=password&state=request');
  await page.locator('[name=email]').fill(email);await page.locator('[name=password]').fill(pass);
  await Promise.all([page.waitForURL('**/ia?**'),page.locator('#submit').click()]);
  const opener=page.getByRole('button',{name:'가입한 이메일을 모르겠어요'}),dialog=page.getByRole('dialog',{name:'가입 이메일 찾기'});await opener.click();
  for(const width of [320,390,768,1440]){
    await page.setViewportSize({width,height:844});
    const box=await dialog.boundingBox();assert.ok(box&&box.x>=0&&box.x+box.width<=width+1);
    assert.equal(await dialog.getByRole('button',{name:/로 찾기|으로 찾기/}).count(),3);
  }
  await page.keyboard.press('Escape');assert.equal(await dialog.count(),0);assert.ok(await opener.evaluate(n=>n===document.activeElement));
  await opener.click();await dialog.getByRole('button',{name:'패스키로 찾기'}).click();assert.ok(await dialog.getByText('가입한 계정에 등록한 패스키로 확인해 주세요.').isVisible());
  await dialog.getByRole('button',{name:'다른 방법 선택'}).click();await dialog.getByRole('button',{name:'소셜 로그인으로 찾기'}).click();assert.ok(await dialog.getByRole('button',{name:'연결한 계정으로 계속'}).isVisible());
  await dialog.getByRole('button',{name:'다른 방법 선택'}).click();await dialog.getByRole('button',{name:'사업자등록증으로 찾기'}).click();
  const submit=dialog.getByRole('button',{name:'확인 요청'});assert.ok(await submit.isDisabled());
  const data=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,64,64);return c.toDataURL('image/png').split(',')[1];});
  await dialog.locator('input[type=file]').setInputFiles({name:'synthetic-only.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')});
  const canvas=dialog.locator('canvas');await canvas.waitFor({state:'visible'});assert.ok(await submit.isDisabled());
  const box=await canvas.boundingBox();await page.mouse.move(box.x+4,box.y+4);await page.mouse.down();await page.mouse.move(box.x+22,box.y+22);await page.mouse.up();
  assert.equal(await canvas.evaluate(n=>n.getContext('2d').getImageData(12,12,1,1).data[0]),0);
  await dialog.locator('[data-consent]').check();assert.ok(await submit.isEnabled());
  const request=page.waitForRequest(r=>r.method()==='POST'&&r.url()===url+'/api/ia/account-recovery/document');
  await submit.click();const posted=await request;
  assert.equal(posted.headers()['content-type'],'application/vnd.order.masked-rasters');
  const packet=posted.postDataBuffer();assert.equal(packet.subarray(0,4).toString(),'ORPX');assert.equal(packet.length,4106);assert.equal(packet[10+64*12+12],0);
  assert.equal(packet.includes(Buffer.from('synthetic-only.png')),false);
  await dialog.getByRole('status').filter({hasText:'지금 이 방법으로 확인할 수 없어요.'}).waitFor();
  assert.ok(await submit.isEnabled());assert.equal(await dialog.locator('[data-consent]').isChecked(),true);
  await dialog.getByRole('button',{name:'닫기'}).click();await opener.click();await dialog.getByRole('button',{name:'사업자등록증으로 찾기'}).click();
  assert.ok(await submit.isDisabled());assert.equal(await dialog.locator('input[type=file]').inputValue(),'');assert.equal(await dialog.locator('[data-consent]').isChecked(),false);
  await dialog.getByRole('button',{name:'닫기'}).click();
  // Isolate this renderer from the real member provider. Cryptographic registration
  // against a virtual Chrome authenticator is covered by recovery-identity's separate integration.
  await page.route('**/api/ia/product/account',route=>route.fulfill({json:{profile:{name:'테스트',phone:'',email:'reviewer@example.invalid'},revision:1,capabilities:{}}}));
  await page.evaluate(async()=>{
    const stage=document.createElement('section');stage.id='test-member-recovery';document.body.append(stage);
    window.testRecovery={authorized:false,registered:false,called:0};
    window.ORDER_RECOVERY_IDENTITY=()=>({getStatus:async()=>({canRegister:window.testRecovery.authorized}),registerPasskey:async()=>{window.testRecovery.called++;return {registered:window.testRecovery.registered};}});
    window.mountTestMember=async(id)=>{const a=new AbortController();stage.replaceChildren();await window.ORDER_BRAND_ACCOUNT_CONTEXT.renderPanel({id,container:stage,signal:a.signal});};
    await window.mountTestMember('profile.account');
  });
  const member=page.locator('#test-member-recovery'),registration=member.getByRole('button',{name:'패스키 등록'});
  assert.equal(await registration.count(),0);
  await page.evaluate(async()=>{window.testRecovery.authorized=true;await window.mountTestMember('profile.account');});
  await registration.click();assert.ok(await member.getByText('패스키 등록을 확인하지 못했어요.').isVisible());
  await page.evaluate(()=>{window.testRecovery.registered=true;});await registration.click();
  assert.ok(await member.getByText('패스키를 등록했어요.').isVisible());assert.equal(await page.evaluate(()=>window.testRecovery.called),2);
  await page.evaluate(()=>window.mountTestMember('profile.personal'));assert.equal(await registration.count(),0);
  assert.deepEqual(errors,[]);console.log('Chrome passed: canonical password route, four viewport widths, three methods, Escape focus, synthetic image masking, consent, server-unavailable retry clear on close and authorized canonical member enrollment.');
}finally{await browser?.close();fixture.kill();}
