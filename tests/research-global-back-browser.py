"""Check the actual QA pass and guest auth screens against their shared back header."""
import json
import os
import shutil
import subprocess
from urllib.parse import urlencode
from playwright.sync_api import sync_playwright

host = subprocess.Popen(["node", "tests/r3-browser-host.mjs"], stdout=subprocess.PIPE, text=True)
try:
    fixture = json.loads(host.stdout.readline())
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("R3_BROWSER_BINARY") or shutil.which("google-chrome"))
        ctx = browser.new_context(viewport={"width":1440,"height":1080}, reduced_motion="reduce")
        page = ctx.new_page()
        page.goto(fixture["url"] + "/ia?view=qa-lab")
        page.locator("input[name=email]").fill(fixture["email"])
        page.locator("input[name=password]").fill(fixture["pass"])
        page.locator("#submit").click()
        page.wait_for_url("**/ia?view=qa-lab**")
        for screen,state,member in [("passes","grid",True),("signup","empty",False),("onboarding","guest-1",False)]:
            page.goto(fixture["url"] + "/ia?" + urlencode({"view":"qa-lab","screen":screen+"/"+state+"/email","width":"390"}))
            page.wait_for_function("""([s,t])=>{const f=document.querySelector('#frame');const app=f?.contentDocument?.getElementById('order-single')?.__orderResearchInspector?.inspect().session;return !f?.inert&&app?.screen===s&&app?.state===t;}""", arg=[screen,state],timeout=30000)
            frame = page.locator("#frame").element_handle().content_frame()
            result=frame.evaluate("""()=>{const h=document.querySelector('#order-app-header'),b=h.querySelector('[data-app-back]'),hr=h.getBoundingClientRect(),r=b.getBoundingClientRect(),g=b.querySelector('svg')?.getBoundingClientRect();const tag=h.querySelector('[data-authenticated]');return {height:hr.height,hidden:b.hidden,member:tag?.dataset.authenticated==='true',button:[r.x-hr.x,r.y-hr.y,r.width,r.height],glyph:g?[g.x-hr.x,g.y-hr.y,g.width,g.height]:null,signup:!h.querySelector('[data-app-auth]').hidden};}""")
            assert result["member"]==member,(screen,result)
            if screen in ("onboarding","signup"):
                assert result["hidden"] and result["height"]==78,result
            else:
                assert result["button"]==[18,78,44,44] and result["glyph"]==[18,90,20,20] and result["height"]==122,(screen,result)
                assert result["signup"]== (not member),result
                if screen=="passes":
                    frame.locator("[data-app-back]").focus()
                    frame.locator("[data-app-back]").press("Enter")
                    frame.locator('html[data-product-screen="onboarding"]').wait_for(state="attached")
            print(screen,state,result,flush=True)
        browser.close()
finally:
    host.terminate()
    host.wait(10)
