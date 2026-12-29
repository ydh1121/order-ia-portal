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
    for state, action in [('expired','order-pass'), ('signed-out','market-price'), ('oauth-cancel','pass-order')]:
        inspect(page, 'session-access', state)
        expect(page.locator('.research-quick .quick-unread')).to_have_attribute('data-open', 'false')
        page.locator('[data-action=quick]').click()
        page.locator('[data-product-gooey-action='+action+']').click()
        expect(page.locator('html')).to_have_attribute('data-product-screen', 'login')
        expect(page.locator('.research-quick')).to_have_count(0)
    inspect(page, 'q1', 'before')
    expect(page.locator('[data-app-auth]')).to_be_hidden()
    expect(page.locator('[data-product-gooey]')).to_have_count(1)
    page.locator('[data-action=quick]').click()
    page.locator('[data-product-gooey-action=order-pass]').click()
    expect(page.locator('.obm-panel .passes-page')).to_be_visible(timeout=12000)


def dial_positions(page):
    """Check the member-4 anchor, quote collision avoidance and compact registration title."""
    sizes = [(390, 844), (390, 724), (320, 568), (768, 1024), (1440, 900), (390, 844)]
    routes = [
        ('onboarding', 'member-4', '.ob.member .ob-mode-grid'),
        ('onboarding', 'member-1', '.ob.member .ob-main.step-1'),
        ('onboarding', 'member-2', '.ob.member .ob-main.step-2'),
        ('onboarding', 'member-3', '.ob.member .ob-main.step-3'),
        ('q1', 'before', '#order-app-quote'),
        ('store-purchase', 'select', '.sale-preview'),
        ('signature', 'empty', '.wf-signature canvas'),
        ('business', 'empty', '.opening-date>button'),
        ('session-access', 'expired', '.account-message'),
        ('session-access', 'signed-out', '.account-message'),
        ('session-access', 'oauth-cancel', '.account-message'),
        ('account-settings', 'closed', '.account-message'),
    ]
    baseline = {}
    scrolled = set()
    bell = page.locator('[data-product-gooey] > .pm-gooey-trigger')
    for screen, state, ready in routes:
        inspect(page, screen, state)
        expect(page.locator(ready)).to_be_visible(timeout=15000)
        expect(bell).to_have_count(1)
        expect(bell).to_be_visible()
        expect(bell).to_be_enabled()
        for width, height in sizes:
            page.set_viewport_size({'width': width, 'height': height})
            # Measure the actual hit target, including the first painted frame
            # after each scroll and the settled position after scrollend.
            samples = bell.evaluate("""async el=>{
                await document.fonts.ready;
                const paint=()=>new Promise(resolve=>requestAnimationFrame(resolve));
                await paint();await paint();
                const samples=[];
                const result=document.querySelector('#order-app-quote #page-form.active>.form-primary-actions #to-result');
                const circles=[...el.parentElement.querySelectorAll('.pm-gooey-surface circle')];
                if(!circles.length||circles.some(c=>getComputedStyle(c).fill!=='rgb(25, 38, 56)'))
                    throw Error('Incorrect quick menu color');
                function measure(settled=true){
                    const {x,y,width,height}=el.getBoundingClientRect();
                    const hit=document.elementFromPoint(x+width/2,y+height/2);
                    if(result&&result.offsetWidth){
                        const bar=result.parentElement, style=getComputedStyle(bar);
                        if(style.position!=='static'||style.boxShadow!=='none'||style.borderTopWidth!=='0px'||result.scrollWidth>result.clientWidth+1)
                            throw Error('Save and result must scroll in the document without a tray');
                        const q2=document.querySelector('#section-q2>.accordion-trigger');
                        const title=q2.getBoundingClientRect();
                        if(title.top>=0&&title.bottom<innerHeight&&!q2.contains(document.elementFromPoint(title.x+title.width/2,title.top+title.height/2)))
                            throw Error('Q2 is obscured');
                        if(innerHeight+scrollY>=document.scrollingElement.scrollHeight-1&&bar.getBoundingClientRect().bottom>y)
                            throw Error('The dial covers the action row at the end of the form');
                    }
                    if(settled&&result&&result.offsetWidth){
                        const targets=document.querySelectorAll('#page-form .accordion-trigger .chev path,#page-form .form-primary-actions button,#page-form .accordion[data-open=true] .pick');
                        for(const t of targets){
                            const r=t.getBoundingClientRect();
                            if(r.width&&r.height&&r.right>x&&r.left<x+width&&r.top<y+height&&r.bottom>y)
                                throw Error('Dial obscures '+(t.id||t.closest('button').outerHTML.slice(0,100))+' at '+innerWidth+'x'+innerHeight+' scroll '+scrollY);
                        }
                    }
                    samples.push({viewport:[innerWidth,innerHeight], scroll:scrollY,
                                  rect:[x,y,width,height], clickable:el.contains(hit)});
                }
                measure();
                const end=Math.max(0,document.scrollingElement.scrollHeight-innerHeight);
                for(const top of end?[0,Math.round(end/2),end,0]:[0]){
                    window.scrollTo({top,behavior:'instant'});
                    await paint();measure(false);
                    await paint();await paint();measure();
                }
                return samples;
            }""")
            size = (width, height)
            if size not in baseline:
                assert (screen, state) == ('onboarding', 'member-4')
                baseline[size] = samples[0]['rect']
                # This browser has no hardware safe-area inset. Keep the
                # original 46px bell and 25px bottom gap as the reference.
                x, y, w, h = baseline[size]
                assert (w, h, height - y - h) == (46, 46, 25), (size, baseline[size])
                assert width / 2 < x < width - w, (size, baseline[size])
            for sample in samples:
                assert sample['viewport'] == [width, height], (screen, state, sample)
                if screen == 'q1':
                    x,y,w,h = sample['rect']
                    bx,by,bw,bh = baseline[size]
                    assert (x,w,h)==(bx,bw,bh) and 96<y<=by, (screen,state,baseline[size],sample)
                elif screen == 'business' and height <= 808:
                    # R23 registration keeps the bell in the title row so the
                    # submit target and the opening-date control remain free.
                    bx,_,bw,bh = baseline[size]
                    assert sample['rect'] == [bx-64,144-sample['scroll'],bw,bh], sample
                else:
                    assert sample['rect'] == baseline[size], (screen, state, baseline[size], sample)
                center = sample['rect'][1]+sample['rect'][3]/2
                assert sample['clickable'] == (0 <= center < height), (screen,state,sample)
                if sample['scroll'] > 0:
                    scrolled.add(screen)
    # An all-zero scroll trace would otherwise let a document-positioned
    # button pass on a page that was never really scrolled.
    assert {'store-purchase', 'signature', 'business'} <= scrolled, scrolled
    print('PASS member-4 dial coordinates after resize and scroll', baseline, flush=True)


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
            dial_positions(page)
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
