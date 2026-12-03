import json,subprocess
from playwright.sync_api import sync_playwright,expect
host=subprocess.Popen(['node','tests/r3-browser-host.mjs'],stdout=subprocess.PIPE,text=True)
try:
 cfg=json.loads(host.stdout.readline())
 with sync_playwright() as p:
  b=p.chromium.launch();page=b.new_page(viewport={'width':1440,'height':1050},reduced_motion='reduce');page.set_default_timeout(9500)
  page.goto(cfg['url']+'/ia?view=qa-lab');page.locator('[name=email]').fill(cfg['email']);page.locator('[name=password]').fill(cfg['pass']);page.locator('#submit').click();page.wait_for_url('**/ia?view=qa-lab**')
  page.goto(cfg['url']+'/ia?view=qa-lab&screen=signup%2Fterms%2Femail&width=390')
  sheet=page.frame_locator('#frame').locator('[data-auth-screen=signup]');expect(sheet).to_be_visible()
  sheet.locator('[name=email]').fill('qa@example.com')
  sheet.locator('[name=password]').fill('Synthetic-Password-21!')
  sheet.locator('[name=password-confirm]').fill('Synthetic-Password-21!')
  sheet.locator('[name=required-consent]').check(force=True)
  sheet.locator('[data-action=submit-signup]').click()
  dlg=sheet.locator('[data-opt-choice]');expect(dlg).to_be_visible()
  print('PREVIOUS_DIALOG '+json.dumps(dlg.evaluate("""el=>[el,...el.querySelectorAll('p,h2,button')].map(n=>{const r=n.getBoundingClientRect(),c=getComputedStyle(n);return {tag:n.tagName,t:n===el?'':n.innerText,x:r.x,y:r.y,w:r.width,h:r.height,size:parseFloat(c.fontSize),weight:c.fontWeight,color:c.color,bg:c.backgroundColor,r:parseFloat(c.borderTopLeftRadius),line:parseFloat(c.lineHeight),back:getComputedStyle(n,'::backdrop').backgroundColor}})"""),ensure_ascii=False),flush=True)
  b.close()
finally:host.terminate();host.wait()
