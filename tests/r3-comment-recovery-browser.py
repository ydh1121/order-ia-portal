"""Save two owner comments through a read outage using only an isolated SQLite fixture."""
import json
import os
from pathlib import Path
import shutil
import subprocess
from urllib.parse import urlencode

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def verify(page, fixture):
    page.add_init_script("""if (window===top) addEventListener('message',e=>{
        const f=document.querySelector('#frame');
        if(e.source===f?.contentWindow && e.data?.scope==='ORDER_R3_FRAME' && e.data.type==='ready')
            f.dataset.readyForComment=e.data.artifact;
    });""")
    packets = []
    outage = True

    def serve_records(route):
        if route.request.method != "POST":
            if outage:
                route.fulfill(status=503, json={"error": "QA_DAILY_READ_LIMIT"})
            else:
                route.continue_()
            return
        packet = route.request.post_data_json
        packets.append(packet)
        if not outage:
            route.continue_()
        elif packet["data"]["anchor"]:
            # This write commits before its acknowledgement is lost. Its replay
            # must return revision one without appending another event.
            assert route.fetch().status == 200
            route.fulfill(status=503, json={"error": "QA_STORE_UNAVAILABLE"})
        else:
            route.fulfill(status=503, json={"error": "QA_DAILY_READ_LIMIT"})

    page.route("**/api/ia/r3-qa/records*", serve_records)
    origin = fixture["url"]
    target = origin + "/ia?view=qa-lab&screen=login%2Fempty%2Femail&width=390"
    page.goto(target)
    page.locator("input[name=email]").fill(fixture["email"])
    page.locator("input[name=password]").fill(fixture["pass"])
    page.locator("button[type=submit]").click()
    page.wait_for_url("**/ia?view=qa-lab**")

    def ready():
        page.locator("#frame[data-ready-for-comment]").wait_for(state="attached")
        expect(page.locator("#frame")).to_have_js_property("inert", False)

    ready()
    page.locator("#points").click()
    page.locator("#general").click()
    page.locator("#body-text").fill("격리 테스트 전체 의견")
    page.locator("#save").click()
    expect(page.locator("#save-error")).to_contain_text("일일 읽기 한도")
    page.locator("#save-error").get_by_role("button").click()
    page.locator("#drawer-new-location").click()
    page.frame_locator("#frame").locator("#order-single").click(position={"x": 60, "y": 45})
    page.locator("#body-text").fill("격리 테스트 위치 의견")
    page.locator("#save").click()
    expect(page.locator("#save-error")).to_contain_text("서버 저장을 확인하지 못했습니다")
    assert len(packets) == 2 and packets[0]["id"] != packets[1]["id"]
    assert packets[0]["data"]["anchor"] is None and packets[1]["data"]["anchor"]

    page.locator("#save-error").get_by_role("button").click()
    page.locator("#close-drawer").click()
    page.locator("#state-buttons [data-state=closed]").click()
    page.wait_for_url("**/*screen=login%2Fclosed%2Femail*")
    page.reload()
    ready()
    page.locator("#points").click()
    cross_screen = page.locator("#notes button").filter(has_text="격리 테스트 전체 의견")
    expect(cross_screen).to_contain_text("서버 저장 대기")
    cross_screen.click()
    expect(page.locator("#body-text")).to_have_value("격리 테스트 전체 의견")

    outage = False
    for i in (0, 1):
        before = packets[i]
        if i:
            page.locator("#notes button").filter(has_text=before["data"]["body"]).click()
            expect(page.locator("#point-state")).to_have_text("위치 지정됨")
        expect(page.locator("#body-text")).to_have_value(before["data"]["body"])
        with page.expect_response(lambda res: res.request.method == "POST" and res.url.endswith("/records")) as posted:
            page.locator("#save").click()
        assert posted.value.status == 200
        expect(page.locator("#authoring")).to_be_hidden()
        assert packets[-1] == before
        params = urlencode({"release": before["release"], "kind": "comment", "id": before["id"]})
        events = page.evaluate("""async query=>{
            const response=await fetch('/api/ia/r3-qa/events?'+query);
            if(!response.ok)throw Error('Fixture events HTTP '+response.status);
            return (await response.json()).items;
        }""", params)
        assert len(events) == 1 and events[0]["revision"] == 1
        assert events[0]["data"] == before["data"]
    assert len(packets) == 4
    assert not page.evaluate("Object.keys(sessionStorage).some(k=>k.startsWith('order.qa.unsent.v1.'))")
    print("Chromium: two scoped drafts restored after navigation and reload, exact retry packets, one SQLite event each.")


if __name__ == "__main__":
    host = subprocess.Popen(["node", "tests/r3-browser-host.mjs"], cwd=ROOT, stdout=subprocess.PIPE, text=True)
    try:
        fixture = json.loads(host.stdout.readline())
        with sync_playwright() as driver:
            binary = os.environ.get("R3_BROWSER_BINARY") or shutil.which("chromium")
            browser = driver.chromium.launch(executable_path=binary)
            page = browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
            verify(page, fixture)
            browser.close()
    finally:
        host.terminate()
        host.wait(timeout=5)
