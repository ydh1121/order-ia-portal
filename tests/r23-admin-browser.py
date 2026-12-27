"""Local research application, throwaway owner, no production data or external services."""
from pathlib import Path
import json
import os
import shutil
import subprocess
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'artifacts/r23-admin'
OUT.mkdir(exist_ok=True, parents=True)


def check(page):
    def current(screen, state):
        expect(page.locator('html')).to_have_attribute('data-product-screen', screen)
        expect(page.locator('html')).to_have_attribute('data-product-state', state)
        expect(page.locator('#order-app-page')).to_have_attribute('data-admin-workspace', screen)

    def inspect(screen, state):
        page.evaluate('([screen,state])=>ORDER_RESEARCH_APP.inspectRoute({screen,state})', [screen, state])
        current(screen, state)

    main = page.locator('#order-app-page')
    menu = main.locator('.aw-bar button').first
    current('admin-overview', 'normal')
    menu.click()
    search = main.locator('.aw-dialog input')
    expect(search).to_be_focused()
    expect(main.locator('[data-admin-link]')).to_have_count(37)
    page.screenshot(path=OUT / 'admin-sitemap.png')
    search.fill('주문·정기')
    search.press('ArrowDown')
    expect(main.locator('[data-admin-link=admin-orders]')).to_be_focused()
    page.keyboard.press('Escape')
    expect(menu).to_be_focused()
    menu.click()
    search.fill('주문')
    main.locator('[data-admin-link=admin-orders]').click()
    current('admin-orders', 'list')
    main.locator('.ops-tabs button').nth(1).click()
    expect(main.locator('tbody tr:visible')).to_have_count(1)
    b = main.locator('tbody tr:visible button')
    baseline = b.evaluate('b=>[b.offsetHeight,getComputedStyle(b).backgroundColor]')
    b.hover()
    page.wait_for_timeout(300)
    hover = b.evaluate('b=>[b.offsetHeight,getComputedStyle(b).backgroundColor]')
    assert baseline[0] == hover[0] and baseline[1] != hover[1], (baseline, hover)
    b.click()
    current('admin-orders', 'detail')
    expect(main.locator('.ops-facts')).to_contain_text('OR-1117-0041')
    main.locator('[data-action=edit]').click()
    current('admin-orders', 'edit')
    expect(main.locator('input[name=quantity]')).to_have_value('200')
    main.locator('input[name=quantity]').fill('0')
    main.locator('[data-action=submit-order]').click()
    expect(main.locator('.aw-message[data-error]')).to_be_visible()
    main.locator('input[name=quantity]').fill('265')
    main.locator('[data-action=submit-order]').click()
    current('admin-orders', 'detail')
    expect(main.locator('.ops-facts')).to_contain_text('265판')
    main.locator('[data-action=pause-order]').click()
    current('admin-orders', 'paused')
    main.locator('[data-action=resume-order]').click()
    current('admin-orders', 'detail')
    main.locator('.aw-bar button').last.click()
    current('admin-orders', 'list')
    expect(main.locator('tbody tr').nth(1)).to_contain_text('265판')
    page.set_viewport_size({'width': 390, 'height': 844})
    page.evaluate("scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'})")
    assert page.evaluate('scrollY > 0')
    inspect('admin-business-review', 'queue')
    assert page.evaluate('scrollY') == 0
    expect(menu).to_be_in_viewport()
    main.locator('.ops-tabs button').nth(2).click()
    expect(main.locator('tbody tr:visible')).to_have_count(1)
    main.locator('tbody tr:visible button').click()
    current('admin-business-review', 'detail')
    expect(main.locator('h1')).to_have_text('두 번째 매장')
    main.locator('[data-action=review-approve]').click()
    expect(main.locator('.aw-message[data-error]')).to_be_visible()
    for box in main.locator('.ops-review-checks input').all():
        if not box.is_checked():
            box.check()
    main.locator('[data-action=review-approve]').click()
    current('admin-business-review', 'approval-requested')
    inspect('admin-quotes', 'list')
    main.locator('input[type=search]').fill('Q-1117-027')
    expect(main.locator('tbody tr:visible')).to_have_count(1)
    main.locator('tbody tr:visible button').click()
    current('admin-quotes', 'detail')
    expect(main.locator('.qa-detail-drawer h2')).to_have_text('두 번째 매장')
    expect(main.locator('.qa-detail-drawer')).to_contain_text('120판')
    main.locator('[data-qa-action=mark-quote]').click()
    current('admin-quotes', 'list')
    expect(main.locator('tbody tr').nth(1)).to_contain_text('확인 완료')
    inspect('admin-capacity', 'week')
    main.locator('.ops-week button').first.click()
    expect(main.locator('.ops-capacity-detail')).to_contain_text('16일 월요일')
    inspect('admin-payments', 'list')
    main.locator('tbody tr button').click()
    expect(main.locator('dialog[open]')).to_contain_text('OR-1117-0042')
    page.keyboard.press('Escape')
    for screen, state in [('admin-orders','list'), ('admin-audit','list'), ('admin-buyers','list'), ('admin-quotes','list')]:
        inspect(screen,state)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), screen
        page.screenshot(path=OUT / (screen+'-mobile.png'))


def main():
    host = subprocess.Popen(['node', 'tests/r3-browser-host.mjs'],cwd=ROOT,stdout=subprocess.PIPE,text=True)
    try:
        cfg = json.loads(host.stdout.readline())
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.environ.get('R3_BROWSER_BINARY') or shutil.which('chromium'),args=['--no-sandbox'])
            page = browser.new_page(viewport={'width':1440,'height':920})
            page.set_default_timeout(9000)
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(cfg['url']+'/ia?view=research-r3&screen=admin-overview&state=normal')
            page.locator('input[name=email]').fill(cfg['email'])
            page.locator('input[name=password]').fill(cfg['pass'])
            page.locator('#submit').click()
            expect(page.locator('.aw-bar')).to_be_visible(timeout=20000)
            check(page)
            assert not errors, errors
            browser.close()
            print('PASS admin navigation, filters, row changes, approval guards, quotes, and mobile geometry')
    finally:
        host.terminate()
        host.wait()


if __name__ == '__main__':
    main()
