"""Real Chromium rendering and trusted clicks; permission/provider are fixtures.

The settings UI uses isolated browser/API substitutes. The service-worker
check uses Chromium's real worker and Notification APIs on loopback.
It never requests actual device permission or contacts a push provider.
"""
import json
import os
import shutil
import subprocess
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
from notification_worker_browser import check_notification_worker

ROOT = Path(__file__).resolve().parents[1]
OUT = Path(os.environ.get('R3_NOTIFICATION_EVIDENCE_DIR', ROOT / 'artifacts/notification-push'))


def snapshot(page):
    return page.evaluate('''() => ({...notificationFixture,
      state:document.querySelector('[data-notification-push]')?.dataset.pushState ?? null,
      text:document.querySelector('main').innerText,
      horizontalOverflow:document.documentElement.scrollWidth>innerWidth,
      font:getComputedStyle(document.querySelector('main')).fontFamily,
      fontLoaded:document.fonts.check('16px Pretendard'),
      switches:[...document.querySelectorAll('[data-notification-preference]')].map(input=>{
        const track=input.nextElementSibling,thumb=track?.querySelector('.r3-switch-thumb');
        const r=track?.getBoundingClientRect(),t=thumb?.getBoundingClientRect();
        return {name:input.name,checked:input.checked,width:r?.width,height:r?.height,
          thumbWidth:t?.width,thumbOffset:t&&r?t.x-r.x:null,
          background:track&&getComputedStyle(track).backgroundColor,
          visible:!!(r?.width&&r?.height&&t?.width&&t?.height&&getComputedStyle(track).visibility==='visible')};
      })})''')


def assert_toggle_motion(thumb, direction):
    # CSS "both" retains the effect after completion, even on a slow test runner.
    motion = thumb.evaluate("""async el => {
        const a=el.getAnimations().find(x=>x.animationName?.startsWith('r3-toggle-'));
        if(!a)return null;
        const frames=a.effect.getKeyframes();
        const offsets=frames.map(f=>f.computedOffset);
        const travel=frames.map(f=>{a.currentTime=f.computedOffset*350;return parseFloat(getComputedStyle(el).translate);});
        a.finish();
        return {name:a.animationName, duration:a.effect.getTiming().duration, offsets, travel};
    }""")
    assert motion and motion['name'] == 'r3-toggle-' + direction and motion['duration'] == 350, motion
    assert motion['offsets'] == [0, .55, .8, 1], motion
    expected = [0, 15.66, 14.66, 14.66] if direction == 'on' else [14.66, -1, 0, 0]
    assert all(abs(a-b)<.03 for a,b in zip(motion['travel'], expected)), motion


def main():
    binary = os.environ.get('R3_BROWSER_BINARY') or shutil.which('google-chrome') or shutil.which('chromium')
    if not binary:
        raise RuntimeError('A real Chromium binary is required; this check does not synthesize screenshots.')
    OUT.mkdir(parents=True, exist_ok=True)
    host = subprocess.Popen(['node', 'tests/notification-push-browser-host.mjs'], cwd=ROOT, text=True, stdout=subprocess.PIPE)
    try:
        origin = json.loads(host.stdout.readline())['origin']
        receipt = {'kind': 'notification-native-renderer/v1', 'permissionProviderAndApi': 'controlled-fixtures',
                   'actualDevicePermissionRequested': False, 'actualProviderRequests': 0, 'screens': {}}
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=binary, headless=True, args=['--disable-background-networking'])
            errors = []
            for mode, width in [('product', 390), ('qa-fixture', 1440)]:
                context = browser.new_context(viewport={'width': width, 'height': 1000}, device_scale_factor=1)
                # The host serves module and font bytes. Every non-loopback
                # request is blocked, including accidental provider calls.
                unexpected = []
                def route(request_route):
                    if urlparse(request_route.request.url).netloc == urlparse(origin).netloc:
                        request_route.continue_()
                    else:
                        unexpected.append(request_route.request.url)
                        request_route.abort()
                context.route('**/*', route)
                page = context.new_page()
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.goto(origin + '/?mode=' + mode)
                page.wait_for_function('window.notificationFixture?.ready')
                expect(page.locator('[data-notification-preference]')).to_have_count(3)
                toggle = page.locator('[data-notification-push-toggle]')
                assert page.locator('.r3-switch-thumb').evaluate_all(
                    '(els)=>els.length===4 && els.every(el=>getComputedStyle(el).animationName==="none")')
                before = snapshot(page)
                assert before['permission'] == 0 and before['subscribe'] == 0
                assert before['fontLoaded'] and not before['horizontalOverflow'], before
                assert len(before['switches']) == 3 and all(
                    s['visible'] and s['width'] == 44 and s['height'] == 22 and s['thumbWidth'] == 22
                    and s['background'] not in ['transparent', 'rgba(0, 0, 0, 0)']
                    for s in before['switches']), before['switches']
                if mode == 'qa-fixture':
                    assert before['state'] == 'review' and before['deviceReads'] == 0 and before['storage'] == 0
                    assert not any(call['path'] == '/notification-push' for call in before['calls'])
                else:
                    assert not any(call['path'] == '/notification-push' and call['body'] for call in before['calls'])
                expect(page.get_by_role('switch')).to_have_count(4)
                expect(page.get_by_role('switch', name='이 기기 알림', exact=True)).to_be_visible()
                page.screenshot(path=str(OUT / (mode + '-initial.png')), full_page=True)
                if mode == 'product':
                    page.locator('[data-notification-preference=price]').check()
                    page.wait_for_function("notificationFixture.calls.some(c=>c.path==='/notification-preferences'&&c.body?.preferences.price)")
                    assert snapshot(page)['permission'] == 0
                    page.locator('[data-notification-preference=price]').evaluate('''async input => {
                        await Promise.all(input.closest('label').getAnimations({subtree:true})
                            .map(animation=>animation.finished.catch(()=>{})));
                    }''')
                    assert_toggle_motion(page.locator('[data-notification-preference=price] + span .r3-switch-thumb'), 'on')
                    changed = snapshot(page)
                    assert any(row['trusted'] and row['preference'] == 'price' for row in changed['clicks'])
                    assert changed['permission'] == 0 and changed['subscribe'] == 0 and not changed['horizontalOverflow']
                    initial_price = next(s for s in before['switches'] if s['name'] == 'price')
                    connected_price = next(s for s in changed['switches'] if s['name'] == 'price')
                    assert connected_price['checked'] and connected_price['thumbOffset'] > initial_price['thumbOffset'] + 8
                    assert connected_price['background'] != initial_price['background']
                expect(page.locator('main')).to_have_attribute('data-panel','notifications')
                if mode == 'product':
                    expect(toggle).to_be_enabled()
                    expect(toggle).to_have_attribute('aria-checked','false')
                    assert snapshot(page)['state'] == 'off'
                    toggle.click()
                    page.wait_for_function("document.querySelector('[data-notification-push]').dataset.pushState==='registered'")
                    expect(toggle).to_have_attribute('aria-checked','true')
                    assert_toggle_motion(toggle.locator('.r3-switch-thumb'), 'on')
                    connected = snapshot(page)
                    assert connected['permission'] == 1 and connected['subscribe'] == 1 and connected['register'] == 1
                    assert any(row['trusted'] and row['device'] for row in connected['clicks'])
                    assert not connected['horizontalOverflow']
                    page.screenshot(path=str(OUT / 'product-connected.png'), full_page=True)
                    toggle.click()
                    page.wait_for_function("document.querySelector('[data-notification-push]').dataset.pushState==='off'")
                    expect(toggle).to_have_attribute('aria-checked','false')
                    assert_toggle_motion(toggle.locator('.r3-switch-thumb'), 'off')
                    disconnected = snapshot(page)
                    assert disconnected['permission'] == 1 and disconnected['unsubscribe'] == 1
                    writes = [row['body'] for row in disconnected['calls'] if row['path'] == '/notification-push' and row['body']]
                    assert [row['action'] for row in writes] == ['subscribe', 'unsubscribe']
                    expect(page.locator('[data-notification-preference=price]')).to_be_checked()
                    receipt['screens'][mode] = {'before': before, 'preferencesSaved': changed, 'connected': connected, 'disconnected': disconnected}
                else:
                    expect(toggle).to_be_enabled()
                    toggle.click()
                    expect(toggle).to_have_attribute('aria-checked','true')
                    toggle.click()
                    expect(toggle).to_have_attribute('aria-checked','false')
                    assert_toggle_motion(toggle.locator('.r3-switch-thumb'), 'off')
                    page.emulate_media(reduced_motion='reduce')
                    toggle.press('Space')
                    expect(toggle).to_have_attribute('aria-checked','true')
                    assert toggle.locator('.r3-switch-thumb').evaluate(
                        'el=>getComputedStyle(el).animationName==="none" && parseFloat(getComputedStyle(el).translate)>14')
                    toggle.press('Space')
                    expect(toggle).to_have_attribute('aria-checked','false')
                    device = snapshot(page)
                    assert device['state'] == 'review' and device['storage'] == 0 and device['deviceReads'] == 0
                    assert device['permission'] == 0 and device['subscribe'] == 0
                    assert not any(row['path'] == '/notification-push' for row in device['calls'])
                    expect(page.locator('[data-notification-preference]')).to_have_count(3)
                    receipt['screens'][mode] = {'before': before, 'device': device}
                assert not unexpected, unexpected
                context.close()
            browser.close()
            assert not errors, errors
            receipt['nativeWorker'] = check_notification_worker(p.chromium, binary, origin)
        receipt['passed'] = True
        (OUT / 'receipt.json').write_text(json.dumps(receipt, ensure_ascii=False, indent=2) + '\n')
        print(json.dumps({'passed': True, 'receipt': str(OUT / 'receipt.json'), 'nativeWorker': receipt['nativeWorker'], 'actualDevicePermissionRequested': False, 'actualProviderRequests': 0}))
    finally:
        host.terminate()
        host.wait(timeout=10)


if __name__ == '__main__':
    main()
