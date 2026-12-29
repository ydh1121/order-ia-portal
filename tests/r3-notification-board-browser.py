"""Verify selection and read receipts in the QA page and native account panel."""
import json
import os
import subprocess
import tempfile
from pathlib import Path

from playwright.sync_api import expect, sync_playwright
from r3_feedback_browser_support import prepare_review_ready, wait_review_session


def check_mobile_back_rows(page, context):
    cases = {
        'notifications/list': 'notifications',
        'profile/menu': 'profile',
        'store-purchase/qa-guest': 'store-purchase',
        'signature/done': 'signature',
        'passes/grid': 'passes',
    }
    for screen, route in cases.items():
        query = 'view=qa-lab&screen=' + screen.replace('/', '%2F') + '%2Femail&width=390'
        page.goto(context['url'] + '/ia?' + query)
        frame = page.frame_locator('#frame')
        header = frame.locator('#order-app-header')
        expect(header).to_have_attribute('data-app-route', route, timeout=20000)
        back = header.locator('[data-app-back]')
        if screen == 'profile/menu':
            # The account popover belongs to the intro. Opening and dismissing
            # it must not insert a navigation row into the underlying page.
            menu = frame.locator('.obm-panel:visible')
            expect(menu).to_be_visible()
            expect(frame.locator('#intro-member-simple')).to_be_visible()
            expect(back).to_be_hidden()
            expect(header).to_have_css('height', '78px')
            menu.locator('[data-obm-item]:visible').first.press('Escape')
            expect(menu).to_have_count(0)
            expect(frame.locator('.obm-trigger:focus')).to_be_visible()
            expect(back).to_be_hidden()
            expect(header).to_have_css('height', '78px')
            continue
        expect(back).to_be_visible()
        # A QA route change can leave the pointer over the next screen's back
        # button. Inspect the unhovered layout after its arrow has settled.
        page.mouse.move(1, 1)
        expect(header.locator('[data-app-back]:not(:hover)')).to_be_visible()
        chevron = back.locator('.t-learn-chevron')
        expect(chevron).to_have_css('transform', 'matrix(1, 0, 0, 1, 0, 0)')
        geometry = back.evaluate("""button => {
            const header = button.parentElement;
            const box = element => {
                const {x, y, width, height} = element.getBoundingClientRect();
                return [x, y, width, height];
            };
            return {header:box(header), button:box(button), icon:box(button.querySelector('svg'))};
        }""")
        assert geometry == {
            'header': [0, 0, 390, 122], 'button': [18, 78, 44, 44], 'icon': [18, 90, 20, 20],
        }, (screen, geometry)
        if route == 'notifications':
            back.hover()
            expect(header.locator('[data-app-back]:hover')).to_be_visible()
            expect(chevron).to_have_css('transform', 'matrix(1, 0, 0, 1, 2, 0)')
            hovered = back.evaluate("""button => [
                button.getBoundingClientRect().x, button.querySelector('svg').getBoundingClientRect().x
            ]""")
            assert hovered == [18, 16], hovered
            print('notifications hover (button, icon)', hovered, flush=True)
            # The intended left edge was outside the hit target when x was 44.
            back.click(position={'x': 1, 'y': 22})
            expect(header).to_have_attribute('data-app-route', 'onboarding')
            expect(back).to_be_hidden()
            expect(header).to_have_css('height', '78px')
        print(screen, geometry, flush=True)


def inspect_board(page, context, qa):
    if qa:
        prepare_review_ready(page)
    query = 'view=qa-lab&screen=notifications%2Flist%2Femail&width=390' if qa else 'view=product-r3&screen=profile&state=notification&inbox=all'
    response = page.goto(context['url'] + '/ia?' + query)
    assert response.status == 200
    view = page.frame_locator('#frame') if qa else page
    if qa:
        wait_review_session(page, 'notifications', 'list')
    board = view.locator('[data-notifications-mode=full]')
    entries = board.locator('[data-notification-id]')
    expect(entries).to_have_count(2, timeout=20000)
    chosen = entries.nth(1)
    wanted = chosen.get_attribute('data-notification-id')
    label = chosen.locator('.research-notification-title').inner_text()
    first = entries.first.get_attribute('data-notification-id')
    first_read = entries.first.get_attribute('data-read')
    assert first != wanted

    if qa:
        reader = view.locator('#order-app-page')
        history_length = reader.evaluate('el => el.ownerDocument.defaultView.history.length')
    posted = []
    def collect(request):
        if request.method == 'POST' and request.url.split('?')[0].endswith('/api/ia/product/notifications'):
            posted.append(request.post_data_json)
    page.on('request', collect)
    try:
        chosen.click()
        # The QA reader navigates to a full article. The native product
        # still opens a nested account panel over its retained list.
        if qa:
            wait_review_session(page, 'profile', 'notification-detail')
            expect(view.locator('.obm-panel')).to_be_hidden()
            detail_page = view.locator('#order-app-page [data-notifications-mode=full]')
        else:
            detail_page = view.locator('[data-obm-page="notifications.detail"]')
        detail = detail_page.locator('[data-notification-detail]')
        expect(detail).to_be_visible()
        expect(detail).to_have_attribute('data-notification-detail', wanted)
        expect(detail.locator('h2')).to_have_text(label)
        expect(detail).not_to_have_attribute('aria-busy', 'true')
        if qa:
            expect(entries).to_have_count(0)
            detail_page.get_by_role('button', name='알림 목록으로 돌아가기').click()
            wait_review_session(page, 'notifications', 'list')
        expect(board).to_have_attribute('data-notification-view', 'list')
        expect(entries).to_have_count(2)
        expect(chosen).to_have_attribute('data-notification-id', wanted)
        expect(entries.first).to_have_attribute('data-notification-id', first)
        expect(board.locator('[data-notification-detail]')).to_have_count(0)
        expect(chosen).to_have_attribute('data-read', 'true')
        assert entries.first.get_attribute('data-read') == first_read
        if qa:
            # The second QA message was already read. Exercise an actual
            # unread-to-read transition too, without mutating fixture state.
            assert first_read == 'false'
            entries.first.click()
            wait_review_session(page, 'profile', 'notification-detail')
            expect(detail).to_have_attribute('data-notification-detail', first)
            expect(detail).not_to_have_attribute('aria-busy', 'true')
            detail_page.get_by_role('button', name='알림 목록으로 돌아가기').click()
            wait_review_session(page, 'notifications', 'list')
            expect(entries.first).to_have_attribute('data-notification-id', first)
            expect(entries.first).to_have_attribute('data-read', 'true')
            expect(chosen).to_have_attribute('data-read', 'true')
            expect(entries.first).to_be_focused()
            assert reader.evaluate('el => el.ownerDocument.defaultView.history.length') == history_length
            assert not posted, posted
        else:
            detail_page.get_by_role('button', name='이전 메뉴').click()
            expect(view.locator('[data-obm-page="notifications"]')).to_be_visible()
            assert [item['id'] for item in posted] == [wanted], posted
        print('QA' if qa else 'PRODUCT', 'selected',wanted,label,'verified list and acknowledged chosen ID only',flush=True)
    finally:
        page.remove_listener('request', collect)


def main():
    real_host = Path(__file__).with_name('r3-browser-host.mjs')
    content = real_host.read_text()
    # The normal entry point uses its own ephemeral administrator. Add two
    # local messages with the schema used by order notifications.
    marker = 'const env={'
    assert content.count(marker) == 1
    content = content.replace(marker, """const addNotice=db.prepare('INSERT INTO order_notification(id,actor_id,revision,data_json,created_at) VALUES(?,?,1,?,?)');
for(const [id,title,body,time] of [['first','배송 완료를 확인했어요','특란 30구','2026-11-21T00:01:00Z'],['second','새 견적이 발행됐어요','내 견적에서 내용을 확인해 주세요.','2026-11-21T00:00:00Z']])
  addNotice.run(id,'owner',JSON.stringify({title,body,category:id==='first'?'delivery':'quote'}),time);
const env={""")
    with tempfile.NamedTemporaryFile(dir=real_host.parent,suffix='.mjs',mode='w',encoding='utf-8') as local:
        local.write(content)
        local.flush()
        host = subprocess.Popen(['node',local.name],stdout=subprocess.PIPE,text=True)
        try:
            context = json.loads(host.stdout.readline())
            with sync_playwright() as driver:
                browser = driver.chromium.launch(executable_path=os.environ.get("R3_BROWSER_BINARY"))
                page = browser.new_page(viewport={'width':1440,'height':1000}, reduced_motion='reduce')
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.goto(context['url']+'/ia?view=qa-lab')
                page.locator('[name=email]').fill(context['email'])
                page.locator('[name=password]').fill(context['pass'])
                page.locator('#submit').click()
                page.wait_for_url('**/ia?view=qa-lab**')
                check_mobile_back_rows(page, context)
                inspect_board(page,context,True)
                inspect_board(page,context,False)
                assert not errors, errors
                browser.close()
        finally:
            host.terminate()
            host.wait()


if __name__=='__main__':
    main()
