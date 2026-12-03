"""Check the isolated QA catalogue and product account entry points in Chromium."""
import json
import os
import subprocess
from pathlib import Path
from urllib.parse import urlencode
from playwright.sync_api import sync_playwright, expect

def check():
    output=Path(os.environ.get("QA_AUTH_OUTPUT","qa-auth-evidence"))
    output.mkdir(exist_ok=True)
    host=subprocess.Popen(["node","tests/r3-browser-host.mjs"],stdout=subprocess.PIPE,text=True)
    states=[
        ("otp","empty","email"),("otp","sending","email"),("otp","resent","email"),
        ("signup","success","email"),("signup","notices","email"),
        ("terms","required","email"),("terms","required","signup-consent"),
        ("terms","privacy","signup-consent"),("terms","optional","signup-consent"),("terms","missing","email"),
    ]
    try:
        local=json.loads(host.stdout.readline())
        with sync_playwright() as playwright:
            browser=playwright.chromium.launch()
            page=browser.new_page(viewport={"width":1440,"height":1050},reduced_motion="reduce")
            page.set_default_timeout(6500)
            errors=[]
            page.on("pageerror",lambda exc:errors.append(str(exc)))
            page.goto(local["url"]+"/ia?view=qa-lab")
            page.locator("[name=email]").fill(local["email"])
            page.locator("[name=password]").fill(local["pass"])
            page.locator("#submit").click()
            page.wait_for_url("**/ia?view=qa-lab**")
            for screen,state,variant in states:
                query=urlencode({"view":"qa-lab","screen":"/".join([screen,state,variant]),"width":390})
                r=page.goto(local["url"]+"/ia?"+query)
                assert r.status==200, r.status
                frame=page.frame_locator("#frame")
                sheet=frame.locator(f'[data-auth-screen="{screen}"][data-auth-state="{state}"]')
                expect(sheet).to_be_visible(timeout=18000)
                if screen=="otp" or state=="success":
                    button=sheet.locator(".signup-mail-resend")
                    expect(button).to_have_attribute("data-resend-state",{"sending":"loading","resent":"done"}.get(state,"idle"))
                    delta=sheet.evaluate("""s=>{const mid=e=>{const r=e.getBoundingClientRect();return r.x+r.width/2};return Math.abs(mid(s.querySelector('[role=timer]'))-mid(s.querySelector('.signup-mail-resend')))}""")
                    assert delta<1.5, delta
                if screen=="terms":
                    expect(sheet.locator("[name=terms-check]")).to_have_count(int(variant=="signup-consent" or state=="missing"))
                    if state=="missing":expect(sheet.locator("[aria-pressed=true]")).to_have_css("color","rgb(255, 255, 255)")
                if state=="notices":expect(sheet.locator("[data-opt-choice] h2")).to_have_text("소식을 받아보세요.")
                handle=page.locator("#frame").element_handle().content_frame()
                handle.evaluate("async()=>{await document.fonts.ready;await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))}")
                short=screen+"-"+state+"-"+variant
                geometry=sheet.evaluate("""root=>[...root.querySelectorAll('h1,h2,h3,p,[role=timer],button,input,[data-term]')].filter(el=>el.checkVisibility()&&el.getBoundingClientRect().width>0).map(el=>{const b=el.getBoundingClientRect(),css=getComputedStyle(el);return {text:el.innerText||el.getAttribute('aria-label')||el.placeholder||'',x:b.x,y:b.y,w:b.width,h:b.height,size:css.fontSize,bg:css.backgroundColor,color:css.color}})""")
                (output/(short+".json")).write_text(json.dumps(geometry,ensure_ascii=False))
                page.locator("#frame").screenshot(path=str(output/(short+".png")))
                if (screen,state)==("otp","empty"):
                    sheet.locator(".otp-digit").first.fill("123456")
                    sheet.locator("[data-action=resend]").click()
                    expect(sheet.locator(".otp-action-status")).to_contain_text("다시 보내지 못했어요")
                    assert sheet.locator(".otp-digit").evaluate_all("els=>els.map(e=>e.value).join('')")=="123456"
                    sheet.locator("[data-action=verify-otp]").click()
                    expect(sheet.locator(".otp-action-status")).to_contain_text("확인하지 못했어요")
                print("Chromium verified",short,flush=True)
            r=page.goto(local["url"]+"/ia?"+urlencode({"view":"qa-lab","screen":"password/request/email","width":390}))
            assert r.status==200,r.status
            frame=page.frame_locator("#frame")
            frame.get_by_role("button",name="가입한 이메일을 모르겠어요").click(timeout=18000)
            dialog=frame.get_by_role("dialog",name="가입 이메일 찾기")
            expect(dialog.get_by_role("button",name="사업자등록증으로 찾기")).to_be_visible()
            calls=[]
            page.on("request",lambda request:calls.append(request.url) if "/api/ia/account-recovery/" in request.url else None)
            dialog.get_by_role("button",name="패스키로 찾기").click()
            dialog.get_by_role("button",name="패스키 확인").click()
            expect(dialog.get_by_role("status")).to_contain_text("연습 계정에서는")
            assert not calls,"Unexpected real identity request in the rehearsal frame"
            print("Chromium verified QA password lookup with no real identity traffic.",flush=True)
            for screen,state in [("otp","empty"),("terms","required")]:
                r=page.goto(local["url"]+"/ia?"+urlencode({"view":"product-r3","screen":screen,"state":state}))
                assert r.status==200, r.status
                root=page.locator("#order-single")
                if screen=="otp":
                    root.locator(".otp-digit").first.fill("123456")
                    root.locator("[data-action=resend]").click()
                    expect(root.locator(".otp-action-status")).to_contain_text("다시 보내지 못했어요")
                    root.locator("[data-action=verify-otp]").click()
                    expect(root.locator(".otp-action-status")).to_contain_text("확인하지 못했어요")
                else:
                    expect(root.locator(".terms-page")).to_be_visible()
                    expect(root.locator("[name=terms-check]")).to_have_count(0)
            assert not errors,errors
            browser.close()
    finally:
        host.terminate()
        host.wait()
if __name__=="__main__":check()
