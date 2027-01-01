"""Run account-panel business operations through actual Pages/domain handlers.

The owner session and isolated run come from the existing local test host. All
business state changes use rendered controls and real SQLite-backed handlers.
"""
from pathlib import Path
from urllib.parse import parse_qs, urlencode, urlsplit
import json
import os
import shutil
import subprocess
import traceback
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / 'artifacts/account-panels'


def main():
    EVIDENCE.mkdir(parents=True, exist_ok=True)
    errors, writes = [], []
    receipt = {'status': 'RUNNING', 'environment': 'canonical Pages routes and domain handlers; isolated SQLite lab', 'commercialAcceptance': False}
    host_log = (EVIDENCE / 'host.stderr.log').open('w', encoding='utf-8')
    host = subprocess.Popen(['node', 'tests/product-lab-browser-host.mjs'], cwd=ROOT, stdout=subprocess.PIPE, stderr=host_log, text=True)
    pw = browser = context = None
    pages = []
    try:
        base = host.stdout.readline().strip()
        assert base.startswith('http://127.0.0.1:')
        pw = sync_playwright().start()
        browser = pw.chromium.launch(executable_path=os.getenv('R3_BROWSER_BINARY') or shutil.which('google-chrome') or shutil.which('chromium'), args=['--no-sandbox'])
        context = browser.new_context(viewport={'width': 1440, 'height': 1000}, reduced_motion='reduce')
        context.tracing.start(screenshots=True, snapshots=True, sources=True)
        home = context.new_page()
        home.goto(base + '/__lab-test-session')
        home.locator('#live-create').click()
        expect(home.locator('#live-stage')).to_have_css('overflow-y', 'hidden')
        expect(home.locator('#live-navigation')).to_have_css('overflow-y', 'hidden')
        expect(home.locator('#live-dialog')).to_have_css('overscroll-behavior', 'contain')
        home.locator('#live-dialog input').fill('같은 계정 패널의 업무 검증')
        home.get_by_role('button', name='생성', exact=True).click()
        expect(home.locator('#live-dialog')).not_to_be_visible()
        expect(home.locator('#live-stage')).to_have_css('overflow-y', 'auto')
        expect(home.locator('#live-navigation')).to_have_css('overflow-y', 'auto')
        home.wait_for_function("()=>!!document.querySelector('#live-run').value")
        run = home.locator('#live-run').input_value()

        def persona(role, width):
            home.bring_to_front()
            home.locator('#live-persona').select_option(role)
            home.wait_for_function("role=>{const frame=document.querySelector('#product-frame'),link=document.querySelector('#live-open');return frame?.src&&frame.src===link?.href&&new URL(link.href).searchParams.get('persona')===role;}", arg=role)
            with context.expect_page() as opened:
                home.locator('#live-open').click()
            page = opened.value
            pages.append(page)
            page.set_default_timeout(15000)
            page.set_viewport_size({'width': width, 'height': 1000})
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('response', lambda response: writes.append({'path': response.url.split(base)[-1], 'status': response.status}) if response.request.method == 'POST' and '/api/ia/lab/' in response.url else None)
            page.bring_to_front()
            page.wait_for_load_state('domcontentloaded')
            expect(page.locator('html')).to_have_attribute('data-product-runtime', 'canonical')
            page.wait_for_function("role=>window.ORDER_APP_CONTEXT?.persona===role&&document.querySelector('.obm-brand')?.__orderAccountMenu", arg=role)
            page.evaluate("async()=>{await window.ORDER_APP_ADAPTER.ready;await document.fonts.ready;}")
            runtime = page.evaluate('window.ORDER_APP_CONTEXT')
            assert runtime['mode'] == 'lab' and runtime['runId'] == run and runtime['actor']['authenticated'] is True, runtime
            assert runtime['endpoints']['product'] == f'/api/ia/lab/runs/{run}/as/{role}/product', runtime
            page.evaluate("()=>{window.__accountPanelNodes={svg:document.querySelector('.obm-brand svg'),panel:document.querySelector('.obm-panel'),url:location.href};}")
            return page

        def settled(page, name):
            page.wait_for_function("name=>{const menu=document.querySelector('.obm-brand')?.__orderAccountMenu,panel=document.querySelector('.obm-panel');return menu?.inspect().page===name&&menu?.inspect().phase==='open'&&!panel.dataset.stackMoving;}", arg=name)
            content = page.locator('[data-obm-page="' + name + '"] .obm-panel-content')
            if content.count():
                expect(content).not_to_have_attribute('aria-busy', 'true')
            return content

        def menu(page, name):
            page.bring_to_front()
            page.evaluate("()=>{window.__accountPanelNodes={svg:document.querySelector('.obm-brand svg'),panel:document.querySelector('.obm-panel'),url:location.href};}")
            if page.locator('.obm-panel').is_visible():
                # Saves disable the focused form control. Target the menu's
                # heading so Escape reaches its panel-scoped key handler.
                page.locator('.obm-panel .obm-heading').press('Escape')
                expect(page.locator('.obm-panel')).to_be_hidden()
            page.locator('.obm-trigger').click()
            settled(page, 'root')
            page.locator('[data-obm-item=manage]').click()
            settled(page, 'manage')
            leaf = page.locator('[data-obm-item="' + name + '"]')
            if name in ('manage.business', 'manage.quotes'):
                before = parse_qs(urlsplit(page.url).query)
                with page.expect_navigation():
                    leaf.click()
                actual = parse_qs(urlsplit(page.url).query)
                assert actual['labRun'] == [run] and actual['persona'] == before['persona'], actual
                if name == 'manage.business':
                    assert actual['view'] == ['businesses-r3'], actual
                    return page.locator('[data-business-body]')
                assert actual['screen'] == ['passes'] and actual['state'] == ['grid'], actual
                return page.locator('body')
            leaf.click()
            return settled(page, name)

        def body(page, role, screen, state):
            page.goto(base + '/ia?' + urlencode(dict(view='product-r3', screen=screen, state=state, labRun=run, persona=role)))
            expect(page.locator('html')).to_have_attribute('data-product-screen', screen)
            return page.locator('#order-single')

        def ledger(page, delivery=False):
            summary = menu(page, 'manage.delivery' if delivery else 'manage.payments')
            expect(summary.locator('.mgmt-summary')).to_be_visible()
            stable(page)
            with page.expect_navigation():
                summary.get_by_role('button', name='납품일정 상세 보기' if delivery else '결제 및 정산 상세 보기').click()
            expect(page.locator('.mgmt-page')).to_be_visible()
            return page.locator('.mgmt-page')

        def order_detail(page, ledger_body, order_id):
            row = ledger_body.locator('details').filter(has_text=order_id)
            with page.expect_navigation():
                row.get_by_role('button', name='주문 상세').click()
            expect(page.locator('[data-order-select]')).to_have_value(order_id)
            return page.locator('#order-single')

        def stable(page):
            assert page.evaluate("()=>location.href===window.__accountPanelNodes.url&&document.querySelector('.obm-brand svg')===window.__accountPanelNodes.svg&&document.querySelector('.obm-panel')===window.__accountPanelNodes.panel")
            assert page.locator('.obm-panel').count() == 1
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
            bounds = page.locator('.obm-panel').bounding_box()
            assert bounds['x'] >= 0 and bounds['x'] + bounds['width'] <= page.viewport_size['width'] + 1, bounds
            assert page.evaluate("()=>{const ids=[...document.querySelectorAll('[id]')].map(node=>node.id);return ids.length===new Set(ids).size;}")

        buyer = persona('buyer', 320)
        receipt['checkpoint'] = 'business-save'
        with buyer.expect_response(lambda response: response.url.endswith(f'/as/buyer/role/account')) as members:
            business = menu(buyer, 'manage.business')
        assert members.value.ok
        business.locator('#business-add').click()
        business.locator('[name=name]').fill('Chrome 패널 검증 사업장')
        business.locator('[name=road]').fill('검증 소재지')
        business.locator('[name=postal]').fill('08843')
        business.locator('#region-root').select_option('1100000000')
        business.locator('#region-leaf').select_option('1162000000')
        with buyer.expect_response(lambda response: response.url.endswith('/role/businesses') and response.request.method == 'POST') as saved:
            business.get_by_role('button', name='저장', exact=True).click()
        assert saved.value.status == 200
        expect(business.locator('#business-status')).to_have_text('사업장을 저장했습니다.')
        expect(business.locator('#business-add')).to_be_focused()
        expect(business.locator('#business-form')).to_be_hidden()
        buyer.screenshot(path=EVIDENCE / 'business-saved-320.png')
        buyer.reload()
        business = buyer.locator('[data-business-body]')
        expect(business.locator('.business-card').filter(has_text='Chrome 패널 검증 사업장')).to_have_count(1)

        receipt['checkpoint'] = 'purchase-create'
        with buyer.expect_navigation():
            buyer.get_by_role('link', name='오더로 돌아가기').click()
        empty = ledger(buyer)
        expect(empty).to_contain_text('결제 내역이 없어요.')
        payments = body(buyer, 'buyer', 'store-purchase', 'select')
        expect(payments.locator('[data-purchase-confirm]')).to_be_enabled()
        payments.locator('[name=quantity]').fill('31')
        payments.locator('[data-purchase-confirm]').click()
        expect(payments.locator('[data-purchase-confirm]')).to_contain_text('주문 확정')
        def purchase_response(response, method):
            return response.url.endswith('/as/buyer/product/purchases') and response.request.method == method

        with buyer.expect_response(lambda r: purchase_response(r, 'POST')) as ordered, \
             buyer.expect_response(lambda r: purchase_response(r, 'GET')) as loaded:
            payments.locator('[data-purchase-confirm]').click()
        assert ordered.value.status == 200
        # The successful POST navigates away. Read the saved order with the
        # buyer's session after navigation instead of reopening its old CDP body.
        detail = buyer.locator('#order-single')
        receipt_id = detail.locator('[data-purchase-id]')
        expect(receipt_id).to_be_visible()
        expect(receipt_id).not_to_have_text('')
        assert loaded.value.ok
        items = loaded.value.json()['items']
        assert len(items) == 1, items
        order = items[0]
        expect(receipt_id).to_have_text(order['id'])
        assert order['total'] == 31 * 5970 and order['status'] == 'AWAITING_CASH'
        expect(detail.locator('[data-purchase-amount]')).to_have_text('185,070원')
        expect(detail.locator('[data-purchase-state]')).to_have_text('입금 확인 대기')
        buyer.screenshot(path=EVIDENCE / 'purchase-saved-320.png')
        buyer.go_back()
        payments = buyer.locator('#order-single')
        expect(payments.locator('[data-order-select]')).to_have_value(order['id'])
        expect(payments.locator('[data-purchase-confirm]')).to_contain_text('금액 확인')
        buyer.screenshot(path=EVIDENCE / 'purchase-parent-refreshed-320.png')

        operator = persona('operator', 1440)
        receipt['checkpoint'] = 'cash-confirm-and-dispatch'
        payments = order_detail(operator, ledger(operator), order['id'])
        expect(payments.locator('[data-order-action="confirm-cash"]')).to_be_visible()
        payments.locator('[name=cash-reference]').fill('panel-chrome-cash')
        payments.locator('[data-order-action="confirm-cash"]').click()
        expect(payments.locator('[data-order-status]')).to_have_text('입금을 확인했어요.')
        schedule = ledger(operator, delivery=True)
        expect(schedule).to_contain_text(order['id'])
        delivery = body(operator, 'operator', 'admin-shipments', 'packing')
        expect(delivery.locator('[data-shipment-order]')).to_have_value(order['id'])
        delivery.locator('[name=shipment-status]').select_option('dispatched')
        expect(delivery.locator('[data-shipment-apply]')).to_be_enabled()
        delivery.locator('[data-shipment-apply]').click()
        expect(delivery.locator('[data-shipment-summary]')).to_have_text('배송 정보를 저장했어요.')
        operator.screenshot(path=EVIDENCE / 'dispatched-1440.png')

        receipt['checkpoint'] = 'receipt-and-sales'
        payments = order_detail(buyer, ledger(buyer), order['id'])
        expect(payments.locator('[data-order-action=receive]')).to_be_visible()
        payments.locator('[data-order-action=receive]').click()
        expect(payments.locator('[data-order-status]')).to_have_text('수령 확인을 저장했어요.')
        quotes = menu(buyer, 'manage.quotes')
        expect(quotes).to_contain_text('오더 패스')
        issued = body(buyer, 'buyer', 'delivery-request', 'ready')
        expect(issued.locator('[data-pass-payment]')).to_have_text('결제 확인')
        expect(issued).to_contain_text('31판')
        # The dispatch workspace has the operator sitemap. Check its sales
        # destination, then return to the original account ledger for the panel.
        operator.bring_to_front()
        delivery.locator('.aw-bar').get_by_role('button', name='전체 메뉴').click()
        with operator.expect_navigation():
            delivery.locator('[data-admin-link="admin-analytics"][data-admin-state="business-sales"]').click()
        sales = operator.locator('#order-single[data-admin-workspace="admin-analytics"]')
        expect(sales.locator('[data-sales-total=orders]')).to_have_text('1건')
        expect(sales.locator('[data-sales-total=paid]')).to_have_text('185,070원')
        operator.go_back()
        expect(delivery.locator('[data-shipment-order]')).to_have_value(order['id'])
        operator.go_back()
        expect(schedule).to_contain_text(order['id'])
        dashboard = menu(operator, 'manage.dashboard')
        expect(dashboard.locator('[data-sales-total=orders]')).to_have_text('1건')
        expect(dashboard.locator('[data-sales-total=paid]')).to_have_text('185,070원')
        stable(operator)
        operator.screenshot(path=EVIDENCE / 'sales-1440.png')

        # Open the same staging app in two tabs using one server-validated lab
        # run. The state fixture has no authority to invent these memberships.
        switch_url = base + '/ia?view=research-r3&screen=profile&state=restricted&labRun=' + run + '&persona=operator'
        def switch_tab():
            tab = context.new_page()
            pages.append(tab)
            tab.set_default_timeout(15000)
            tab.on('pageerror', lambda error: errors.append(str(error)))
            tab.goto(switch_url)
            expect(tab.locator('html')).to_have_attribute('data-product-runtime', 'research-application')
            panel = tab.locator('[data-research-account-panel="profile.account"]')
            expect(panel.get_by_label('작업할 조직·사업장')).to_be_visible()
            return tab, panel

        first, first_panel = switch_tab()
        other, other_panel = switch_tab()
        select = first_panel.get_by_label('작업할 조직·사업장')
        assert select.locator('option').all_text_contents() == ['사업장을 선택해 주세요', 'lab-farm', 'lab-store']
        select.select_option(label='lab-store')
        with first.expect_navigation():
            first_panel.get_by_role('button', name='계정 전환').click()
        expect(first_panel.get_by_label('작업할 조직·사업장').locator('option:checked')).to_have_text('lab-store')
        other_panel.get_by_label('작업할 조직·사업장').select_option(label='lab-farm')
        with other.expect_response(lambda r: r.url.endswith('/account-context') and r.request.method == 'POST') as conflict:
            other_panel.get_by_role('button', name='계정 전환').click()
        assert conflict.value.status == 409
        expect(other_panel.get_by_role('status').filter(has_text='다른 창')).to_be_visible()
        receipt['accountContext'] = {'app': 'research-r3', 'persisted': 'lab-store', 'otherTab': 409, 'memberships': 2}
        assert not errors, errors
        receipt.update(status='PASS', checkpoint='complete', runId=run, widths=[320, 1440], orderId=order['id'], actualBusinessSaveAndReload=True, actualOrderCashDispatchReceive=True, actualSalesRead=True, parentRefreshAfterBack=True, samePanelAndURL=True, bodyLinksPreservePersonaAndRun=True, originalSvgPreserved=True, pageErrors=errors, writes=writes, source=operator.evaluate('window.ORDER_APP_CONTEXT.source'))
        context.tracing.stop(path=EVIDENCE / 'account-panels-trace.zip')
        print(json.dumps({key: receipt[key] for key in ['status', 'widths', 'samePanelAndURL', 'actualBusinessSaveAndReload', 'actualOrderCashDispatchReceive']}, ensure_ascii=False))
    except Exception:
        receipt.update(status='FAIL', failure=traceback.format_exc(), pageErrors=errors, writes=writes)
        for index, page in enumerate(pages):
            try:
                page.screenshot(path=EVIDENCE / f'failure-{index}.png')
            except Exception:
                pass
        if context:
            try:
                context.tracing.stop(path=EVIDENCE / 'account-panels-trace.zip')
            except Exception:
                pass
        raise
    finally:
        (EVIDENCE / 'receipt.json').write_text(json.dumps(receipt, ensure_ascii=False, indent=2), encoding='utf-8')
        # Keep Playwright alive through failure evidence capture and cleanup.
        # A cleanup error must not replace the original assertion/traceback.
        if context:
            try:
                context.close()
            except Exception:
                pass
        if browser:
            try:
                browser.close()
            except Exception:
                pass
        if pw:
            try:
                pw.stop()
            except Exception:
                pass
        try:
            host.terminate()
            try:
                host.wait(timeout=5)
            except subprocess.TimeoutExpired:
                host.kill()
                host.wait(timeout=5)
        finally:
            host_log.close()


if __name__ == '__main__':
    main()
