"""Verify primary, secondary and dark actions using actual mouse presses in Chromium."""
import json
import shutil
import subprocess
from playwright.sync_api import sync_playwright

css = subprocess.check_output(["node", "--input-type=module", "-e",
    "import {researchInteractionCss} from './src/server/research-app/interaction-polish.mjs';"
    "import {workspaceSharedCss} from './src/server/r3-workspace-theme.mjs';"
    "console.log(JSON.stringify(workspaceSharedCss+researchInteractionCss));"], text=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("google-chrome"))
    page = browser.new_page(reduced_motion="no-preference")
    page.set_content('<main id="order-single" class="ds"><button class="btn primary">이메일 인증하기</button><button class="btn" style="background:#191f28;color:white">계속</button><button class="btn" disabled>다음</button><div id="order-app-quote"><div data-research-quote><button class="ui-choice">특란</button><button class="stage-submit">계란 규격 완료</button></div></div></main>')
    page.add_style_tag(content=json.loads(css))
    for selector, expected in [(".btn.primary","rgb(40, 79, 189)"),(".stage-submit","rgb(40, 79, 189)"),(".ui-choice","rgb(40, 79, 189)"),(".btn[style]","rgb(25, 31, 40)")]:
        el=page.locator(selector)
        shape=el.evaluate("(e)=>getComputedStyle(e).borderRadius")
        el.hover()
        page.wait_for_function("([s,c])=>getComputedStyle(document.querySelector(s)).backgroundColor===c",arg=[selector,expected])
        page.mouse.down()
        page.wait_for_function("s=>Number(getComputedStyle(document.querySelector(s)).scale)===0.98",arg=selector)
        assert el.evaluate("(e)=>getComputedStyle(e).borderRadius")==shape
        page.mouse.up()
    disabled=page.locator("button:disabled")
    disabled.hover(force=True)
    page.mouse.down()
    assert disabled.evaluate("(e)=>getComputedStyle(e).scale") in ["none","1"]
    page.mouse.up()
    page.emulate_media(reduced_motion="reduce")
    button=page.locator(".btn.primary")
    button.hover()
    page.mouse.down()
    assert button.evaluate("(e)=>getComputedStyle(e).scale") in ["none","1"]
    page.mouse.up()
    browser.close()
