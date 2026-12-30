"""Loopback-only synthetic sign-in with the real QA policy and SQLite transport."""
import json
import os
from pathlib import Path
import subprocess
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
host = subprocess.Popen(['node', 'tests/r3-browser-host.mjs'], cwd=ROOT, stdout=subprocess.PIPE, text=True)
try:
    cfg = json.loads(host.stdout.readline())
    assert cfg['url'].startswith('http://127.0.0.1:')
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('R3_BROWSER_BINARY'))
        page = browser.new_page(viewport={'width': 390, 'height': 844}, reduced_motion='reduce')
        page.set_default_timeout(12000)
        errors = []
        requests = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(cfg['url']+'/ia?view=qa-lab')
        page.locator('input[name=email]').fill(cfg['email'])
        page.locator('input[name=password]').fill(cfg['pass'])
        page.locator('#submit').click()
        page.wait_for_url('**/ia?view=qa-lab**')
        for variant in ['email','compact','social']:
            page.goto(cfg['url']+f'/ia?view=qa-lab&screen=login%2Fempty%2F{variant}&width=390')
            expect(page.locator('#state-buttons [data-state="empty"]')).to_be_visible(timeout=20000)
            expect(page.locator('#state-buttons [data-variant]')).to_have_count(0)
            expect(page.locator('#state-buttons [data-state="unregistered"]')).to_be_visible()
            expect(page.locator('#state-buttons [data-state="email-error"]')).to_contain_text('이메일 형식 오류')
            expect(page.locator('#state-buttons [data-state="error"]')).to_contain_text('비밀번호 오류')
            assert variant in page.url
        page.on('request',lambda req:requests.append(req.post_data_json) if req.url.endswith('/api/ia/research-login') else None)
        sheet = page.locator('.product-auth-sheet')
        email = sheet.locator('[name=email]')
        password = sheet.locator('[name=password]')
        submit = sheet.locator('[data-action=submit-login]')
        count = sheet.locator('.login-attempts')
        page.goto(cfg['url']+'/ia?view=research-r3&screen=login&state=empty')
        expect(sheet).to_have_attribute('data-auth-state','empty')
        # Let the shared gesture own motion without a permanent modal layer.
        expect(sheet.locator('.auth-sheet')).to_have_css('will-change','auto')
        for width in (320,390,430):
            page.set_viewport_size({'width':width,'height':844})
            for state in ('unregistered','error','limited'):
                page.evaluate("state=>ORDER_RESEARCH_APP.inspectRoute({screen:'login',state,variant:'email'})",state)
                expect(sheet).to_have_attribute('data-auth-state',state)
                if state=='unregistered':
                    expect(sheet.locator('.shows-message .inline-field-state')).to_have_text('등록된 이메일 정보가 없어요')
                    expect(count).to_be_hidden()
                    continue
                expect(count).to_have_text('로그인 5회 중 '+('4' if state=='error' else '0')+'회 남음')
                if state=='error':
                    expect(sheet.locator('.shows-message .inline-field-state')).to_have_text('비밀번호가 틀렸어요')
                else:
                    expect(submit).to_be_disabled()
                box = count.bounding_box()
                field = email.bounding_box()
                assert box['x']>field['x']+field['width']/2 and box['y']<field['y']+field['height']/2
        assert requests==[]
        page.reload()
        page.goto(cfg['url']+'/ia?view=research-r3&screen=login&state=empty')
        email.fill('unknown@example.com')
        password.fill('local-only-sample')
        submit.click()
        expect(sheet.locator('.shows-message .inline-field-state')).to_have_text('등록된 이메일 정보가 없어요')
        expect(count).to_be_hidden()
        email.fill('my@order.ooo')
        for remaining in range(4,-1,-1):
            submit.click()
            expect(count).to_have_text(f'로그인 5회 중 {remaining}회 남음')
        expect(email).to_be_disabled()
        expect(password).to_be_disabled()
        expect(submit).to_be_disabled()
        page.reload()
        email.fill('my@order.ooo')
        password.fill('OrderQA!2026')
        submit.click()
        expect(count).to_have_text('로그인 5회 중 0회 남음')
        expect(password).to_be_disabled()
        assert len(requests)==7 and requests[0]=={'sample':'missing','code':''}
        assert all(r=={'sample':'buyer','code':''} for r in requests[1:6])
        assert not errors,errors
        print('PASS 320/390/430 login states, account-scoped five-attempt limit across reload, synthetic-only requests')
        browser.close()
finally:
    host.terminate()
    host.wait()
