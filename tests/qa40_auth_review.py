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
                geometry=sheet.evaluate("root=>{\n const out=[];const rgb=s=>{const m=s.match(/[.\\d]+/g);return m&&Number(m[3]??1)>.01?s:null};\n const viewport={x:0,y:0,width:390,height:844};\n const within=b=>b.x+b.width>0&&b.y+b.height>0&&b.x<390&&b.y<844&&b.width>0&&b.height>0;\n const shape=(el,kind,data)=>{const b=el.getBoundingClientRect();if(!within(b))return;out.push({kind,x:+b.x.toFixed(1),y:+b.y.toFixed(1),w:+b.width.toFixed(1),h:+b.height.toFixed(1),...data})};\n const walker=document.createTreeWalker(document.querySelector('#order-single'),NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);\n while(walker.nextNode()){const n=walker.currentNode,el=n.nodeType===3?n.parentElement:n;\n if(!el||el.closest('template,script,style,svg,[hidden],[aria-hidden=true].auth-otp-glyph')||!el.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;\n const c=getComputedStyle(el);if(n.nodeType===3){if(!n.textContent.trim()||!rgb(c.color)||el.matches('option'))continue;\n const rr=document.createRange();rr.selectNodeContents(n);const b=rr.getBoundingClientRect();if(within(b))out.push({kind:'text',x:+b.x.toFixed(1),y:+b.y.toFixed(1),w:+b.width.toFixed(1),h:+b.height.toFixed(1),t:n.textContent.trim(),size:parseFloat(c.fontSize),weight:c.fontWeight,fg:c.color,line:parseFloat(c.lineHeight)||parseFloat(c.fontSize)*1.35});\n }else{if(el.matches('svg')||el.closest('svg'))continue;const bg=rgb(c.backgroundColor),stroke=parseFloat(c.borderTopWidth)>0?rgb(c.borderTopColor):null;if(bg||stroke)shape(el,'shape',{bg,stroke,r:parseFloat(c.borderTopLeftRadius)||0});\n if(el.tagName==='INPUT'&&el.type==='checkbox')shape(el,'checkbox',{checked:el.checked});\n if(el.tagName==='INPUT'&&el.type!=='checkbox'&&(el.value||el.placeholder))shape(el,'input',{t:el.type==='password'?'••••••••':(el.value||el.placeholder),size:parseFloat(c.fontSize),fg:c.color});\n }}\n return out;\n}")
                svg=sheet.evaluate("""root=>[...document.querySelector('#order-single').querySelectorAll('svg')].filter(e=>e.checkVisibility({opacityProperty:true,visibilityProperty:true})&&e.getBoundingClientRect().width>0&&!e.closest('.sr-only,[hidden]')).map(e=>{const b=e.getBoundingClientRect(),st=getComputedStyle(e);const c=e.cloneNode(true);for(const [i,child] of [e,...e.querySelectorAll('*')].entries()){const copy=[c,...c.querySelectorAll('*')][i];const cs=getComputedStyle(child);for(const k of ['fill','stroke','stroke-width','stroke-linecap','stroke-linejoin','opacity'])copy.setAttribute(k,cs.getPropertyValue(k));}c.setAttribute('width',b.width);c.setAttribute('height',b.height);return {x:b.x,y:b.y,w:b.width,h:b.height,markup:c.outerHTML};}).filter(v=>v.x>=0&&v.x<390&&v.y>=0&&v.y<844&&v.w>=5&&v.h>=5)""")
                print("VECTORS "+short+" "+json.dumps(svg,ensure_ascii=False,separators=(",",":")),flush=True)
                print("LAYERS "+short+" "+json.dumps(geometry,ensure_ascii=False,separators=(",",":")),flush=True)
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
