"""Retained research scenes. Chromium touch injection is not a physical iOS check."""
import json
import os
from pathlib import Path
import re
import shutil
import subprocess

from playwright.sync_api import expect, sync_playwright
from browser_predicate_support import wait_for_expression


def select(page, state):
    page.evaluate("state => ORDER_RESEARCH_APP.inspectRoute({screen:'onboarding',state})", state)
    expect(page.locator('html')).to_have_attribute('data-product-state', state)


def swipe(session, x, y, destination):
    def send(kind, points):
        session.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': points})

    send('touchStart', [{'x': x, 'y': y}])
    for i in range(1, 7):
        send('touchMove', [{'x': x + (destination-x)*i/6, 'y': y}])
    send('touchEnd', [])


def check_touch(page):
    session = page.context.new_cdp_session(page)
    try:
        # Start on a nested dot, then an illustration. Both implicitly capture
        # touches before the main element takes ownership of horizontal drags.
        select(page, 'guest-1')
        dot = page.locator('[data-mf-intro="1"] i').bounding_box()
        swipe(session, dot['x'] + dot['width']/2, dot['y'] + dot['height']/2, 220)
        expect(page.locator('html')).to_have_attribute('data-product-state', 'guest-3')
        select(page, 'guest-2')
        artwork = page.locator('.ob-art').first.bounding_box()
        swipe(session, artwork['x'] + artwork['width']/2, artwork['y'] + artwork['height']/2, 310)
        expect(page.locator('html')).to_have_attribute('data-product-state', 'guest-1')
        select(page, 'member-3')
        buttons = page.locator('.ob-mode').element_handles()
        assert len(buttons) == 2
        for step, x, dest in [(4, 280, 110), (3, 110, 280)]:
            swipe(session, x, 320, dest)
            expect(page.locator('html')).to_have_attribute('data-product-state', f'member-{step}')
            expect(page.locator('[data-mode-resizing]')).to_have_count(0)
            for button in buttons:
                assert button.evaluate('b=>b.isConnected')
                assert abs(button.bounding_box()['y'] - (360 if step == 4 else 716)) < 1
    finally:
        session.detach()


def check_fixed_intro_labels(page):
    # Edge-to-edge motion used to shift the inline CTA and login label by
    # different amounts on hover, pointerdown and the click animation.
    for state, selector in [('member-1', '.ob-mode.detail'), ('member-3', '.ob-mode.detail'),
                            ('guest-1', '.ob-login')]:
        select(page, state)
        button = page.locator(selector)
        label = button.locator('[data-magnetic-label]')
        expect(label).to_be_visible()
        width = button.bounding_box()['width']
        for x, y in [(18, 17), (width - 18, 32)]:
            button.hover(position={'x': x, 'y': y})
            expect(label).to_have_css('transform', 'none')
        page.mouse.down()
        expect(button).to_have_attribute('data-magnetic-action', 'pressed')
        expect(button).to_have_css('scale', 'none')
        for part in (label, button.locator('[data-magnetic-material]')):
            expect(part).to_have_css('transform', 'matrix(0.98, 0, 0, 0.98, 0, 0)')
        if state == 'guest-1':
            button.evaluate("""b=>window.addEventListener('click',()=>{
                const keyframes=b.querySelector('[data-magnetic-label]').getAnimations()
                    .flatMap(a=>a.effect.getKeyframes());
                window.__fixedLogin=keyframes.length>=2 && keyframes.every(f=>{
                    const m=new DOMMatrix(f.transform);
                    return m.e===0 && m.f===0 && m.a>=.9799 && m.a<=1 && m.a===m.d && Number(f.opacity??1)===1;
                });
            },{once:true})""")
            page.mouse.up()
            expect(page.locator('.product-auth-sheet')).to_have_count(1)
            assert page.evaluate('window.__fixedLogin')
            page.keyboard.press('Escape')
            expect(button).to_be_focused()
        else:
            page.mouse.move(2, 2)
            page.mouse.up()
        expect(label).to_have_css('transform', 'none')


def check_intro_actions(page):
    # Real Space down/up on the guest login. The two siblings press together
    # while the actual hit area remains fixed. Native keyboard activation still opens one sheet.
    select(page, 'guest-1')
    login = page.locator('.ob-login')
    login.focus()
    for key, state in [('ArrowRight', 'guest-2'), ('ArrowLeft', 'guest-1')]:
        page.keyboard.press(key)
        expect(page.locator('html')).to_have_attribute('data-product-state', state)
        expect(login).to_be_focused()
    page.keyboard.down('Space')
    expect(login).to_have_attribute('data-magnetic-action', 'pressed')
    expect(login).to_have_css('scale', 'none')
    wait_for_expression(page, """new DOMMatrix(getComputedStyle(document.querySelector(
        '.ob-login [data-magnetic-material]')).transform).a < 1""")
    login.evaluate("""button=>{
      const label=button.querySelector('[data-magnetic-label]');
      window.__introTrace={clicks:0};
      button.addEventListener('click',()=>{++__introTrace.clicks;});
      window.addEventListener('click',()=>{
        const frames=label.getAnimations().flatMap(a=>a.effect.getKeyframes());
        __introTrace.stable=frames.length>=2 && frames.every(f=>Number(f.opacity??1)===1 && new DOMMatrix(f.transform).a>=.9799);
      },{once:true});
    }""")
    page.keyboard.up('Space')
    expect(page.locator('.product-auth-sheet')).to_have_count(1)
    assert page.evaluate('__introTrace.clicks===1 && __introTrace.stable')
    page.keyboard.press('Escape')
    expect(login).to_be_focused()
    expect(login).to_have_attribute('data-magnetic-action', 'rest')
    expect(login.locator('[data-magnetic-label]')).to_have_css('transform', 'none')

    # These guest cards are both actionable, even though detailed quotes
    # lead to login first. Neither owns the magnetic hover.
    select(page, 'guest-4')
    expect(page.locator('.ob-mode-grid small')).to_have_count(0)
    for mode in ('detail', 'simple'):
        card = page.locator('.ob-mode.card.' + mode)
        expect(card).to_have_css('cursor', 'pointer')
        expect(card.locator('[data-magnetic-material]')).to_have_count(0)
        page.mouse.move(0, 0)
        white, blue, hover = 'rgb(255, 255, 255)', 'rgb(49, 93, 230)', 'rgb(40, 79, 189)'
        expect(card).to_have_css('background-color', white if mode == 'simple' else blue)
        expect(card.locator('svg')).to_have_css('height', '60px')
        expect(card.locator('svg')).to_have_css('stroke', blue if mode == 'simple' else white)
        card.hover()
        if page.evaluate("matchMedia('(hover:hover) and (pointer:fine)').matches"):
            expect(card).to_have_css('background-color', white if mode == 'simple' else hover)
            expect(card.locator('svg')).to_have_css('stroke', hover if mode == 'simple' else white)
            expect(card.locator('span')).to_have_css('color', hover if mode == 'simple' else white)
        page.mouse.down()
        expect(card).to_have_css('scale', '0.98')
        page.mouse.up()
        if mode == 'detail':
            expect(page.locator('.product-auth-sheet')).to_have_count(1)
            page.keyboard.press('Escape')
        else:
            expect(page.locator('html')).to_have_attribute('data-product-screen', 'q1')
            assert page.evaluate('ORDER_RESEARCH_APP.snapshot().route.mode') == 'simple'
            page.go_back()
        expect(card).to_be_focused()
        expect(card).to_have_css('scale', 'none')


def check_login(page):
    select(page, 'guest-2')
    login = page.locator('.ob-login')
    expect(login.locator('[data-magnetic-label]')).to_have_count(1)
    login.click()
    brand = page.locator('#order-app-header .obm-brand')
    expect(brand).to_have_attribute('data-motion-paused', 'true')
    page.evaluate("""() => {
      const brand=document.querySelector('#order-app-header .obm-brand');
      const dot=brand.querySelector('.brand-dot'),word=brand.querySelector('.brand-word');
      const initial=Number(brand.dataset.accountArrivalCount||0);
      const trace=window.__loginMotion={moving:false,fading:false,done:false,initial};
      function tick(){
        trace.moving ||= brand.dataset.accountArrival==='moving';
        const opacity=Number(getComputedStyle(dot).opacity);
        trace.fading ||= opacity>0 && opacity<1 && dot.getBoundingClientRect().width>0;
        if (trace.moving && !brand.dataset.accountArrival) {
          trace.count=Number(brand.dataset.accountArrivalCount)-initial;
          const style=getComputedStyle(word);
          trace.solid=style.backgroundImage==='none' && !style.backgroundClip.includes('text') &&
              style.color===getComputedStyle(brand).color && !style.animationName.includes('order-letter');
          trace.done=true;
        } else requestAnimationFrame(tick);
      }
      tick();
    }""")
    # The isolated success fixture exercises auth changes under the open sheet.
    page.evaluate("ORDER_RESEARCH_APP.inspectRoute({screen:'login',state:'success'})")
    wait_for_expression(page, '__loginMotion.done', timeout=6500)
    trace = page.evaluate('__loginMotion')
    assert trace['count'] == 1 and trace['fading'] and trace['solid'], trace
    expect(brand.locator('.brand-dot')).to_have_css('width', '0px')
    select(page, 'member-2')
    expect(page.locator('.ob-mode.detail [data-magnetic-label]')).to_have_count(0)


def check_cta(page):
    for state in ('member-1', 'member-4'):
        select(page, state)
        for mode in ('simple', 'detailed'):
            button = page.locator('.ob-mode.' + ('simple' if mode == 'simple' else 'detail'))
            if mode == 'simple' and page.evaluate("matchMedia('(hover:hover) and (pointer:fine)').matches"):
                button.hover()
                expect(button).to_have_css('border-top-color', 'rgb(40, 79, 189)')
                expect(button.locator('span')).to_have_css('color', 'rgb(40, 79, 189)')
                if state == 'member-4':
                    expect(button.locator('svg')).to_have_css('stroke', 'rgb(40, 79, 189)')
            # A one-frame border can disappear before navigation settles.
            # Watch both directions, allowing only the borderless return.
            page.evaluate("""() => {
              const root=document.getElementById('order-app-page');
              const trace=window.__flights=[];
              const observer=new MutationObserver(entries=>{
                for(const entry of entries)for(const node of entry.addedNodes){
                  if(!node.matches?.('.ob-mode-flight'))continue;
                  const target=root.getBoundingClientRect();
                  trace.push([node.offsetTop,node.offsetWidth,node.offsetHeight,
                    target.top,target.width,target.height,getComputedStyle(node).borderTopWidth]);
                  observer.disconnect();
                }
              });
              observer.observe(root,{childList:true,subtree:true});
            }""")
            button.click()
            expect(page.locator('html')).to_have_attribute('data-product-screen', 'q1')
            assert page.evaluate('ORDER_RESEARCH_APP.snapshot().route.mode') == mode
            assert page.evaluate('__flights.length') == 0
            page.go_back()
            expect(page.locator('html')).to_have_attribute('data-product-state', state)
            wait_for_expression(page, '__flights.length===1', timeout=2500)
            expect(page.locator('.ob-mode-flight')).to_have_count(0)
            for row in page.evaluate('__flights'):
                assert row[:3] == row[3:6] == [78, 390, 766] and row[6]=='0px', row


def check_mobile_sheets(page, origin):
    # Inject the difference between large and dynamic viewports because
    # headless Chromium has no floating toolbar. The sheet itself must grow
    # while its handle, resting position and last reachable control stay put.
    build = page.evaluate('ORDER_RESEARCH_APP.build')
    page.set_viewport_size({'width': 320, 'height': 530})
    page.emulate_media(reduced_motion='no-preference')
    page.goto(f'{origin}/ia?view=research-r3&preview=single&build={build}'
              '&screen=onboarding&state=guest-1&variant=email&mode=simple')
    # Sample the opening itself. Checking only the final frame missed the
    # parent opacity animation that temporarily isolated the company's blur.
    opener = page.locator('[data-company-open]')
    expect(opener).to_be_visible()
    opening = opener.evaluate("""button=>{
        button.click();
        const dim=document.querySelector('.ob-shade'),panel=dim.querySelector('.ob-drawer');
        const [slide]=panel.getAnimations();
        return {opacity:getComputedStyle(dim).opacity,frames:[0,.35,.7,1].map(progress=>{
            slide.currentTime=progress*slide.effect.getTiming().duration;
            const r=panel.getBoundingClientRect();
            return [r.left,r.width,r.top];
        })};
    }""")
    assert opening['opacity'] == '1', opening
    frames = opening['frames']
    assert all(abs(x) < 1 and abs(width - 320) < 1 for x, width, _ in frames), opening
    assert frames[0][2] >= 529 and frames[0][2] > frames[1][2] > frames[2][2] >= frames[3][2], opening
    tint = page.locator('meta[name=theme-color][content="#adb0b2"]')
    expect(tint).to_have_count(1)
    page.locator('.ob-shade').click(position={'x': 30, 'y': 10})
    expect(page.locator('.ob-shade')).to_be_hidden()
    expect(tint).to_have_count(0)
    expect(page.locator('html')).to_have_css('background-color', 'rgb(255, 255, 255)')
    page.emulate_media(reduced_motion='reduce')
    for screen, state, selector, wrapper, last in (
            ('login', 'empty', '.product-auth-sheet .auth-sheet', '.auth-scene', '.auth-layout'),
            ('onboarding', 'company', '.ob-drawer', '.ob-shade', '.ob-copyright'),
            ('q3', 'open', '.ob-drawer', '.ob-shade', '.ob-copyright'),
            ('drawer', 'booking', '.functional-drawer', '.research-drawer', 'button.btn.primary.wide')):
        page.goto(f'{origin}/ia?view=research-r3&preview=single&build={build}'
                  f'&screen={screen}&state={state}&variant=email&mode=simple')
        if screen == 'q3':
            page.locator('[data-company-open]').first.tap()
            assert page.evaluate('scrollY > 0')
        panel = page.locator(selector)
        expect(panel).to_be_visible()
        expect(tint).to_have_count(1)
        expect(panel).to_have_css('overflow-y', 'auto')
        expect(panel).to_have_css('position', 'absolute')
        expect(page.locator(wrapper)).to_have_css('overflow', 'visible')
        box = panel.bounding_box()
        assert box['y'] >= 0 and abs(box['y'] + box['height'] - 530) <= 1, (screen, box)
        shadows = panel.evaluate('el=>getComputedStyle(el).boxShadow')
        layers = re.sub(r'rgba?\([^)]+\)', '', shadows).split(',')
        assert not any(layer.strip().startswith('0px ') and layer.split()[2] == '0px'
                       for layer in layers), (screen, shadows)
        grip = panel.locator('.sheet-handle, .ob-grip, .drawer-handle').first
        expect(grip).to_have_css('position', 'sticky')
        if selector == '.ob-drawer':
            expect(panel).to_have_css('background-color', 'rgb(41, 47, 49)')
            webkit = page.evaluate("CSS.supports('-webkit-touch-callout','none')")
            expect(page.locator('html')).to_have_css('background-color', 'rgb(173, 176, 178)' if webkit else 'rgb(255, 255, 255)')
            expect(page.locator('body')).to_have_css('background-color', 'rgb(255, 255, 255)')
            assert page.locator(wrapper).evaluate("el=>getComputedStyle(el,'::after').content") == 'none'
        page.locator('#order-single').evaluate("e=>e.style.setProperty('--sheet-underlap','86px')")
        if selector == '.ob-drawer':
            # The intro is normally clipped below the header. The live
            # mobile curtain must be rooted at the full application instead.
            assert page.locator(wrapper).evaluate("""el=>!el.hasAttribute('popover')
                && el.offsetParent.id==='order-single'""")
            policy = panel.locator('[data-action=delivery-policy]')
            start = grip.bounding_box()['y']
            for expanded in ['true', 'false']:
                policy.tap()
                expect(policy).to_have_attribute('aria-expanded', expanded)
                assert abs(grip.bounding_box()['y'] - start) <= .5
        scrim = page.locator('.ob-shade' if selector == '.ob-drawer' else
                             '.product-auth-sheet>.sheet-dim' if screen == 'login' else '.drawer-dim')
        coverage = scrim.evaluate("""el=>{
            const r=el.getBoundingClientRect(), company=el.matches('.ob-shade');
            const style=getComputedStyle(el,company?'::before':null);
            return {top:r.top+(company?parseFloat(style.top):0),
                    bottom:r.bottom-(company?parseFloat(style.bottom):0),
                    paint:style.backgroundColor,blur:style.backdropFilter||style.webkitBackdropFilter,
                    hits:[.05,.5,.95].map(x=>document.elementFromPoint(innerWidth*x,1)===el)};
        }""")
        assert coverage['top'] <= -85 and coverage['bottom'] >= 615, (screen, coverage)
        assert all(coverage['hits']) and coverage['paint'] != 'rgba(0, 0, 0, 0)', (screen, coverage)
        assert 'blur(' in coverage['blur'], (screen, coverage)
        if selector == '.ob-drawer':
            assert scrim.bounding_box()['height'] >= 615, (screen, coverage)
        grown = panel.bounding_box()
        assert abs(grown['y'] - box['y']) <= 1 and abs(grown['height'] - box['height'] - 86) <= 1, (screen, box, grown)
        page.set_viewport_size({'width': 320, 'height': 320})
        before = grip.bounding_box()['y']
        moved = panel.evaluate('el=>{el.scrollTop=el.scrollHeight;return el.scrollTop}')
        assert moved > 0 and abs(grip.bounding_box()['y'] - before) <= 1, (screen, moved)
        end = panel.locator(last).last.bounding_box()
        assert 0 < end['y'] + end['height'] <= 320, (screen, end)
        page.set_viewport_size({'width': 320, 'height': 530})
        if screen == 'drawer' and page.context.browser.browser_type.name == 'chromium':
            # Chromium sends a synthetic click for a short touch drag. The
            # panel cancels it, and the delegated close action must respect it.
            session = page.context.new_cdp_session(page)
            try:
                r = grip.bounding_box()
                x, y = round(r['x'] + r['width']/2), round(r['y'] + r['height']/2)
                for kind, points in [('touchStart', [{'x': x, 'y': y}]),
                                     ('touchMove', [{'x': x, 'y': y - 8}]), ('touchEnd', [])]:
                    session.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': points})
                expect(panel).to_have_attribute('data-open', 'true')
                grip.press('Enter')
                expect(panel).to_be_hidden()
            finally:
                session.detach()


def main():
    root = Path(__file__).resolve().parents[1]
    host = subprocess.Popen(['node', 'tests/r3-browser-host.mjs'], cwd=root,
                            stdout=subprocess.PIPE, text=True)
    try:
        config = json.loads(host.stdout.readline())
        assert re.fullmatch(r'http://127\.0\.0\.1:\d+', config['url'])
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.environ.get('R3_BROWSER_BINARY')
                                         or shutil.which('chromium'), args=['--no-sandbox'])
            page = browser.new_page(viewport={'width': 390, 'height': 844}, has_touch=True)
            page.goto(config['url'] + '/ia?view=research-r3&screen=onboarding&state=guest-2')
            page.locator('input[name=email]').fill(config['email'])
            page.locator('input[name=password]').fill(config['pass'])
            page.locator('#submit').click()
            expect(page.locator('.ob-login')).to_be_visible()
            check_fixed_intro_labels(page)
            check_intro_actions(page)
            check_login(page)
            check_cta(page)
            check_touch(page)
            check_mobile_sheets(page, config['url'])
            print('PASS research login, CTA history and Chromium touch', page.evaluate('ORDER_RESEARCH_APP.snapshot().build'))
            browser.close()
    finally:
        host.terminate()
        host.wait(timeout=10)


if __name__ == '__main__':
    main()
