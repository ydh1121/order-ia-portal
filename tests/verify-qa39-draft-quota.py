import json
import os
import re
import subprocess
from urllib.parse import urlencode
from playwright.sync_api import expect, sync_playwright

host = subprocess.Popen(["node", "tests/r3-browser-host.mjs"], stdout=subprocess.PIPE, text=True)
try:
    fixture = json.loads(host.stdout.readline())
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ["R3_BROWSER_BINARY"])
        page = browser.new_page(viewport={"width": 1280, "height": 980})
        page.set_default_timeout(15000)
        path = fixture["url"] + "/ia?" + urlencode({"view":"qa-lab","screen":"login/empty/email","width":390})
        page.goto(path)
        page.locator("input[name=email]").fill(fixture["email"])
        page.locator("input[name=password]").fill(fixture["pass"])
        page.locator("button[type=submit]").click()
        page.wait_for_url("**/ia?view=qa-lab**")
        packets = []
        outcome = {"allow_write": False}
        def quota(route):
            if route.request.method == "POST":
                packets.append(route.request.post_data_json)
                if outcome["allow_write"]:
                    route.continue_()
                    return
            route.fulfill(status=503,json={"error":"QA_DAILY_READ_LIMIT"})
        page.route(re.compile(r"/api/ia/r3-qa/records(?:\?|$)"), quota)
        page.reload()
        expect(page.frame_locator("#frame").locator("#order-single input[name=email]")).to_be_visible()
        expect(page.locator("#frame")).to_have_js_property("inert",False)
        page.locator("#points").click()
        expect(page.locator("#drawer")).to_be_visible()
        page.locator("#general").click()
        body = "합성 Chrome 재접속 초안"
        page.locator("#body-text").fill(body)
        page.locator("#save").click()
        expect(page.locator("#save-error")).to_contain_text("일일 읽기 한도")
        assert len(packets) == 1
        page.reload()
        expect(page.frame_locator("#frame").locator("#order-single input[name=email]")).to_be_visible()
        expect(page.locator("#frame")).to_have_js_property("inert",False)
        page.locator("#points").click()
        expect(page.locator("#drawer")).to_be_visible()
        link = page.locator("#notes button").filter(has_text=body)
        expect(link).to_contain_text("서버 저장 대기")
        assert len(packets) == 1
        link.click()
        expect(page.locator("#body-text")).to_have_value(body)
        outcome["allow_write"] = True
        page.locator("#save").click()
        expect(page.locator("#authoring")).to_be_hidden()
        expect(page.locator("#notes article").filter(has_text=body)).to_have_count(1)
        assert len(packets) == 2 and packets[0] == packets[1]
        assert not page.evaluate("Object.keys(sessionStorage).some(k => k.startsWith('order.qa.unsent.'))")
        print("Chrome 503: reload=0 writes; local draft restored, successful writes=1, original request and idempotency key identical.")
        browser.close()
finally:
    host.terminate()
    host.wait(timeout=15)
