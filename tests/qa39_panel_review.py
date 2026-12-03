"""Exercise native and research right-hand panels without external accounts or devices."""
import json,subprocess
from urllib.parse import urlencode
from playwright.sync_api import sync_playwright,expect
states={'profile-menu':'profile','account':'profile.account','personal':'profile.personal','connections':'profile.connections','notification':'notifications','notification-detail':'notifications.detail','device':'notifications.device','manage':'manage','delivery-summary':'manage.delivery','payment-summary':'manage.payments'}
captured=[]
host=subprocess.Popen(['node','tests/r3-browser-host.mjs'],stdout=subprocess.PIPE,text=True)
try:
 ctx=json.loads(host.stdout.readline())
 with sync_playwright() as pw:
  b=pw.chromium.launch()
  page=b.new_page(viewport={'width':1440,'height':1000},reduced_motion='reduce')
  errors=[];page.on('pageerror',lambda error:errors.append(str(error)));page.set_default_timeout(8000)
  def url(view,screen,state,extra={}):
   q={'view':view,'screen':screen,**extra}
   if view!='qa-lab':q['state']=state
   else:q['screen']=screen+'/'+state+'/email'
   return ctx['url']+'/ia?'+urlencode(q)
  page.goto(ctx['url']+'/ia?view=qa-lab')
  page.locator('[name=email]').fill(ctx['email']);page.locator('[name=password]').fill(ctx['pass']);page.locator('#submit').click();page.wait_for_url('**/ia?view=qa-lab**')
  for width in [390,1440]:
   for state,panel in states.items():
    page.goto(url('qa-lab','profile',state,{'width':width}));scope=page.frame_locator('#frame')
    active=scope.locator('[data-obm-page="'+panel+'"]');expect(active).to_be_visible(timeout=16000)
    if state=='account':
     expect(active.locator('.account-login-summary')).to_contain_text('@');assert active.locator('dd').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    if state=='device':expect(active.get_by_role('switch',name='알림 받기')).to_be_disabled()
    if state=='notification':
     row=active.locator('[data-notification-id]').first;expect(row).to_be_visible();row.click()
     detail=scope.locator('[data-obm-page="notifications.detail"]');expect(detail.locator('[data-notification-detail]')).to_be_visible();detail.get_by_role('button',name='이전 메뉴').click()
     expect(active.locator('[data-notification-id]').first).to_have_attribute('data-read','true')
    if state in ['payment-summary','delivery-summary']:expect(active.get_by_role('button',name='상세 보기',exact=False)).to_be_visible()
    if state=='manage':expect(active.get_by_role('menuitem',name='오더 패스')).to_be_visible()
    print('QA PANEL',width,state,flush=True)
  for state in ['account','personal','connections','notification','device','delivery-summary','payment-summary']:
   r=page.goto(url('product-r3','profile',state));assert r.status==200,(state,r.status)
   active=page.locator('[data-obm-page="'+states[state]+'"]');expect(active).to_be_visible()
   if state=='personal':expect(active.locator('input[name=name]')).to_be_visible()
   if state=='device':expect(active.get_by_role('switch',name='알림 받기')).to_be_visible()
   if state=='notification':
    active.get_by_role('button',name='알림 전체 보기').click();page.wait_for_url('**/*inbox=all*');expect(page.locator('[data-notifications-mode=full]')).to_be_visible()
    expect(page.locator('[data-notification-preferences]')).to_have_count(0);expect(page.locator('[data-notification-push]')).to_have_count(0)
   if state in ('delivery-summary','payment-summary'):
    active.get_by_role('button',name='상세 보기',exact=False).click();expect(page.locator('.obm-panel')).to_be_hidden();expect(page.locator('[data-management]')).to_be_visible()
   print('PRODUCT PANEL',state,flush=True)
  assert not errors,errors
  b.close()
finally:
 host.terminate();host.wait()
