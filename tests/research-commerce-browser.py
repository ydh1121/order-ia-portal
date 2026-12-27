"""Mobile research checkout, dial, carousel and guest regression checks.

Use the local test host and its isolated purchase transport. Card payment
must remain pending when the provider is unavailable.
"""
import json
import os
from pathlib import Path
import shutil
import subprocess

from playwright.sync_api import expect, sync_playwright


def inspect(page, screen, state):
    page.evaluate("([screen,state])=>ORDER_RESEARCH_APP.inspectRoute({screen,state})", [screen, state])
    expect(page.locator('html')).to_have_attribute('data-product-state', state)


def intro(page):
    inspect(page, 'onboarding', 'member-3')
    for x, delta, step in [(284, -132, 4), (96, 132, 3)]:
        page.mouse.move(x, 188)
        page.mouse.down()
        page.mouse.move(x + delta, 188, steps=5)
        other = page.locator(f'[data-intro-neighbor="{step}"]')
        expect(other).to_have_js_property('inert', True)
        assert abs(page.locator('.ob-main .ob-copy').evaluate(
            'e=>new DOMMatrix(getComputedStyle(e).transform).m41') - delta) < 2
        if step == 4:
            expect(other.locator('[data-icon-bolt]')).to_have_count(1)
        page.mouse.up()
        expect(page.locator('html')).to_have_attribute('data-product-state', f'member-{step}')
        expect(page.locator('[data-intro-neighbor]')).to_have_count(0)
        expect(page.locator('[data-product-gooey]')).to_have_count(1)
    page.locator('.research-order-trigger').click()
    expect(page.locator('.research-order-stack')).to_have_css('animation-name', 'order-sort-spring')
    expect(page.locator('.research-order-stack [data-menu-lens]')).to_have_css('animation-name', 'order-menu-lens')
    page.keyboard.press('Escape')
    inspect(page, 'q1', 'guest')
    expect(page.locator('[data-app-auth]')).to_be_visible()
    expect(page.locator('[data-product-gooey]')).to_have_count(0)
    expect(page.locator('.research-order-trigger')).to_be_hidden()
    inspect(page, 'q1', 'before')
    expect(page.locator('[data-app-auth]')).to_be_hidden()
    expect(page.locator('[data-product-gooey]')).to_have_count(1)
    page.locator('[data-action=quick]').click()
    page.locator('[data-product-gooey-action=order-pass]').click()
    expect(page.locator('.obm-panel .passes-page')).to_be_visible(timeout=12000)


def purchase(page):
    for state, phase in [('qa-loading','loading'),('qa-empty','empty'),('qa-error','error')]:
        inspect(page, 'store-purchase', state)
        expect(page.locator('.store-sale')).to_have_attribute('data-sale-phase', phase)
        expect(page.locator('[data-purchase-confirm]')).to_be_hidden()
    page.locator('.sale-empty .primary').click()
    expect(page.locator('.sale-preview')).to_be_visible()
    quantity, submit = page.locator('[name=quantity]'), page.locator('[data-purchase-confirm]')
    for width, height in [(320, 568), (390, 844), (768, 1024), (390, 844)]:
        page.set_viewport_size({'width': width, 'height': height})
        expect(page.locator('.store-sale')).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    expect(page.locator('#sale-offer-trigger')).to_be_visible()
    quantity.fill('')
    expect(submit).to_be_disabled()
    quantity.fill('29')
    expect(submit).to_be_disabled()
    quantity.fill('30')
    page.locator('[aria-label="한 판 추가"]').click()
    expect(quantity).to_have_value('31')
    expect(page.locator('.sale-summary strong')).to_have_text('186,000원')
    page.locator('[name=payment][value=card]').check()
    submit.click()
    expect(submit).to_have_text('주문 확정')
    quantity.fill('32')
    expect(submit).to_have_text('금액 확인')
    submit.click()
    expect(submit).to_have_text('주문 확정')
    submit.click()
    pay = page.locator('[data-purchase-card]')
    expect(pay).to_be_enabled(timeout=12000)
    expect(page.locator('[data-purchase-amount]')).to_have_text('192,000원')
    pay.click()
    expect(page.locator('[data-purchase-status]')).to_contain_text('결제 대기')
    expect(page.locator('[data-purchase-state]')).to_have_text('카드 결제 대기')
    assert page.evaluate("""()=>{
      const a=ORDER_RESEARCH_APP.adapter;
      return a.fixture.inspect().data.purchases.find(item=>item.id===a.selectedPurchaseId)?.status==='AWAITING_CARD';
    }""")
    inspect(page, 'store-purchase', 'cash')
    expect(page.locator('[data-purchase-state]')).to_have_text('입금 확인 대기')
    inspect(page, 'store-purchase', 'card')
    expect(page.locator('[data-purchase-state]')).to_have_text('카드 결제 대기')


def main():
    host = subprocess.Popen(['node', 'tests/r3-browser-host.mjs'], cwd=Path(__file__).resolve().parents[1],
                            stdout=subprocess.PIPE, text=True)
    try:
        config = json.loads(host.stdout.readline())
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.environ.get('R3_BROWSER_BINARY') or shutil.which('chromium'),
                                         args=['--no-sandbox'])
            page = browser.new_page(viewport={'width':390,'height':844}, has_touch=True, is_mobile=True)
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(config['url']+'/ia?view=research-r3&screen=onboarding&state=guest-1')
            page.locator('input[name=email]').fill(config['email'])
            page.locator('input[name=password]').fill(config['pass'])
            page.locator('#submit').click()
            expect(page.locator('.ob-login')).to_be_visible(timeout=15000)
            intro(page)
            purchase(page)
            assert not errors, errors
            print('PASS research mobile carousel, guest header, quick tools, sale and payment states')
            browser.close()
    finally:
        host.terminate()
        host.wait()


if __name__ == '__main__':
    main()
