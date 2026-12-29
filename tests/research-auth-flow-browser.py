"""Loopback-only auth regressions. No product credentials, mail or provider redirects."""
import json
from base64 import b64decode
import os
from pathlib import Path
import shutil
import subprocess
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CHROME = os.getenv("R3_BROWSER_BINARY") or shutil.which("google-chrome") or shutil.which("chromium")
# Mount the real controls, contact validator and router with just the network
# boundary replaced. The domain reference clock is local to validation.
COLLECTED_AT = subprocess.check_output(
    ["node", "--input-type=module", "-e", "import {regularIanaReference as r} from './src/server/research-app/regular-iana-reference.mjs';console.log(r.manifest.collectedAt)"],
    cwd=ROOT, text=True,
).strip()
FIXTURE = """
let factory;
Object.defineProperty(window, 'ORDER_CREATE_RESEARCH_ENV', {
  configurable:true,
  set(value){factory=value;},
  get(){return config=>{
    const env=factory(config);
    env.regular.now=()=>Date.parse('__COLLECTED_AT__');
    env.regular.dns={provider:'cloudflare',retries:0};
    env.regular.fetcher=async(url,settings)=>{
      const request=new URL(url,location.href);
      if(request.pathname!=='/dns-query')return window.fetch(url,settings);
      const name=request.searchParams.get('name'),kind=request.searchParams.get('type');
      const type={MX:15,A:1,AAAA:28}[kind],data={MX:'10 mail.example.com.',A:'192.0.2.10',AAAA:'2001:db8::10'}[kind];
      return Response.json({Status:0,Question:[{name,type}],Answer:[{name,type,data,TTL:60}]});
    };
    window.actions=[];
    env.auth={async perform(action,detail){
      actions.push([action,detail.provider||null]);
      if(action==='signup-provider')return {started:true};
      if(action==='submit-login'&&detail.root.querySelector('[name=email]').value==='member11@example.com'){
        await env.configure({screen:'login',state:'success'},detail.adapter);
        return {confirmed:true};
      }
      if(action==='submit-login')return new Promise(resolve=>{
        window.finishLogin=()=>resolve({confirmed:false,error:'SERVICE_UNAVAILABLE'});
      });
      if(action==='send-login-code'){
        const email=detail.root.querySelector('[name=email]').value;
        return email==='member11@example.com'?{confirmed:true,challengeId:'isolated',otpExpiresAt:Date.now()+90000}:
          {confirmed:false,reason:'email_unknown'};
      }
      if(action==='resend')return {confirmed:false,error:'SERVICE_UNAVAILABLE'};
      if(action==='verify-otp')return {confirmed:false,error:'OTP_INVALID'};
      if(action==='verify-login-code'){
        const code=[...detail.root.querySelectorAll('.otp-digit')].map(d=>d.value).join('');
        return {confirmed:detail.challengeId==='isolated'&&code==='678901'};
      }
      throw Error('Unexpected simulated operation');
    }};
    return env;
  };}
});
""".replace("__COLLECTED_AT__", COLLECTED_AT)


def verify_provider_maintenance(context, origin):
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.add_init_script(script=FIXTURE.replace("if(action==='signup-provider')return {started:true};",
        "if(['signup-provider','resend'].includes(action))return {confirmed:false};"))
    page.goto(f"{origin}/ia?view=research-r3&screen=signup&state=empty")
    sheet = page.locator('.product-auth-sheet')
    expect(sheet.locator('[name=password]')).to_be_visible()
    sheet.locator('[name=password]').fill('NoNumbers-')
    sheet.locator('[name=email]').focus()
    expect(sheet.locator('[data-requirement=missing]')).to_have_count(1)
    opener = sheet.locator('[data-action=social-naver]')
    opener.click()
    expect(sheet.locator('[data-provider-issue]')).to_be_visible()
    expect(sheet.locator('[data-auth-feedback]')).to_have_count(0)
    page.keyboard.press('Escape')
    expect(opener).to_be_focused()
    expect(sheet.locator('[name=password]')).to_have_value('NoNumbers-')
    page.evaluate("()=>ORDER_RESEARCH_APP.inspectRoute({screen:'signup',state:'notices',variant:'email'})")
    expect(sheet.locator('.t-badge-dot')).to_have_text('1')
    expect(sheet.locator('.notice-image .ob-notice-icon path')).to_have_count(2)
    page.keyboard.press('Escape')
    page.evaluate("()=>ORDER_RESEARCH_APP.inspectRoute({screen:'signup',state:'success',variant:'email'})")
    button = sheet.locator('.signup-mail-resend')
    assert button.bounding_box()['height'] <= 44
    button.click()
    expect(sheet.locator('.account-toast')).to_be_visible()
    expect(sheet.locator('.otp-action-status')).to_be_empty()
    expect(sheet.locator('.account-toast')).to_have_count(0)
    admin = context.new_page()
    admin.set_viewport_size({'width': 1280, 'height': 860})
    admin.goto(f"{origin}/ia?view=research-r3&screen=admin-overview&state=normal")
    panel = admin.locator('.provider-incidents')
    expect(panel).to_contain_text('네이버 회원가입')
    expect(panel).to_contain_text('1회')
    admin.reload()
    expect(panel).to_contain_text('네이버 회원가입')
    admin.close()
    assert not errors, errors
    page.close()
    print('PASS social provider popup, cross-tab admin summary, notification artwork and resend toast')


def verify_signup_and_terms(context, origin):
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.add_init_script(script=FIXTURE)
    page.goto(f"{origin}/ia?view=research-r3&screen=signup&state=empty")
    sheet = page.locator('.product-auth-sheet')
    expect(sheet).to_have_attribute('data-auth-screen', 'signup')

    def action(name):
        return sheet.locator(f'[data-action="{name}"]')

    def terms_geometry():
        expect(sheet.locator('.terms-body')).to_have_attribute('aria-busy', 'false')
        return sheet.locator('.auth-sheet').evaluate('''async panel => {
          await Promise.allSettled(panel.getAnimations().map(animation=>animation.finished));
          const bounds=panel.getBoundingClientRect();
          return [bounds.top,bounds.height,panel.querySelector('.bottom-actions').getBoundingClientRect().top];
        }''')

    for width in (320, 390):
        page.set_viewport_size({'width': width, 'height': 844})
        for state in ('loading', 'mismatch', 'empty'):
            page.evaluate("s=>ORDER_RESEARCH_APP.inspectRoute({screen:'signup',state:s,variant:'email'})", state)
            expect(sheet).to_have_attribute('data-auth-state', state)
            expect(sheet.locator('[name=password-confirm]')).to_have_count(0)
            expect(sheet.locator('input[autocomplete=new-password]')).to_have_count(1)
            if state == 'loading':
                expect(sheet.locator('.meter-label')).to_be_hidden()
                expect(sheet.locator('[name=email]')).to_have_value('my@order.ooo')
                expect(sheet.locator('[type=checkbox]:disabled:checked')).to_have_count(3)
                assert sheet.locator('[name=password]').input_value() == ''
            if state == 'mismatch':
                # The old QA URL remains usable as a single-field password error.
                expect(sheet.locator('.field.shows-message')).to_contain_text('비밀번호는 10자 이상')
                sheet.locator('[name=password]').click()
                expect(sheet.locator('.field.shows-message')).to_have_count(0)
        expect(action('social-google')).to_have_css('border-top-width', '0px')
        # The checkbox, copy and details icon share a center line even if an
        # option wraps. Its separate 44px button must not toggle the label.
        page.evaluate('document.fonts.ready')
        expect(sheet.locator('.consent-block .order-choice-mark')).to_have_count(3)
        rows = sheet.locator('.consent-block label').evaluate_all("""labels => {
          const center = element => {
            const r = element.getBoundingClientRect();
            return {x:r.x + r.width/2,y:r.y + r.height/2};
          };
          return labels.map(label => {
            const arrow = label.nextElementSibling;
            const box = arrow.getBoundingClientRect();
            const copy = label.querySelector('span:not(.order-choice-mark)');
            const style = getComputedStyle(copy);
            return {mark:center(label.querySelector('.order-choice-mark')),copy:center(copy),
              size:style.fontSize,line:style.lineHeight,height:copy.getBoundingClientRect().height,
              arrow:center(arrow.querySelector('svg')),target:Math.min(box.width,box.height)};
          });
        }""")
        assert len(rows) == 3, rows
        pitch = rows[1]['mark']['y'] - rows[0]['mark']['y']
        for i, row in enumerate(rows):
            # Evidence settings use larger text than these consent controls.
            assert row['size'] == ('12px' if width == 320 else '13px'), rows
            assert row['line'] == '20px', rows
            if width == 390:
                assert row['height'] <= 20, rows
            assert row['target'] >= 44 and pitch >= 44, rows
            assert abs(row['mark']['y'] - row['copy']['y']) < 0.6, rows
            assert abs(row['mark']['y'] - row['arrow']['y']) < 0.6, rows
            assert abs(row['arrow']['x'] - rows[0]['arrow']['x']) < 0.6, rows
            assert abs(row['mark']['y'] - rows[0]['mark']['y'] - pitch*i) < 0.6, rows
        action('open-terms').hover()
        expect(action('open-terms').locator('.order-arrow-direction svg')).to_have_css('transform', 'none')
        assert sheet.locator('.consent-block label').evaluate_all("""async labels => {
          const tops=labels.map(label=>label.getBoundingClientRect().top);
          for(let i=0;i<12;i++){
            await new Promise(requestAnimationFrame);
            if(labels.some((label,j)=>label.getBoundingClientRect().top!==tops[j]))return false;
          }
          return true;
        }""")
        # Acknowledgment appears only after the agreement is accepted.
        expect(sheet.locator('.signup-collection, .consent-block details')).to_have_count(0)
        expect(sheet.locator('.consent-block input[type=checkbox]')).to_have_count(3)
        expect(sheet.locator('.consent-block :checked')).to_have_count(0)
        for name, section in [('read-ad-use', 'optional.5.3'), ('read-optional', 'optional.5.4')]:
            action(name).click()
            expect(sheet).to_have_attribute('data-auth-state', 'optional')
            expect(sheet.locator(f'[data-policy-section="{section}"] h3')).to_be_in_viewport()
            action('back').click()
            expect(action(name)).to_be_focused()
            expect(sheet.locator('.consent-block :checked')).to_have_count(0)
        password = sheet.locator('[name=password]')
        email = sheet.locator('[name=email]')
        email.fill('order@')
        suggestion = sheet.locator('.ui-email-suggestions button').first
        expect(suggestion).to_be_visible()
        assert suggestion.bounding_box()['height'] >= 44
        suggested = suggestion.inner_text()
        suggestion.click()
        expect(email).to_have_value(suggested)
        email.fill('order.example')
        password.fill('Test-phrase')
        expect(email).to_have_attribute('aria-invalid', 'true')
        expect(password).to_be_focused()
        error = sheet.locator('.field.shows-message .inline-field-state').first
        assert error.evaluate("""el=>{
          const field=el.closest('.input-shell');
          el.style.fontSize='32px';
          const expanded=el.getBoundingClientRect(),outer=field.getBoundingClientRect();
          el.style.removeProperty('font-size');
          return expanded.top>=outer.top && expanded.bottom<=outer.bottom;
        }""")
        email.click()
        expect(email).to_have_value('order.example')
        expect(email).to_be_focused()
        assert email.evaluate("e=>!e.closest('.field').classList.contains('shows-message') && getComputedStyle(e).caretColor!=='rgba(0, 0, 0, 0)'")
        email.fill('order@example.com')
        password.focus()
        action('open-terms').focus()
        expect(sheet.locator('[data-requirement=missing]')).to_have_text('숫자')
        meter = sheet.locator('.password-meter')
        length = sheet.locator('.meter-label [data-requirement]').last
        password.fill('Test-1234')
        expect(length).to_have_text('10자 이상')
        pending_color = length.evaluate('el=>getComputedStyle(el).color')
        sentence = sheet.locator('.meter-label').inner_text()
        password.fill('Test-12345')
        expect(meter).to_have_attribute('data-level', '3')
        expect(length).to_have_attribute('data-requirement', 'met')
        expect(length).not_to_have_css('color', pending_color)
        expect(sheet.locator('.meter-label')).to_have_text(sentence)
        password.fill('vJ7$kZ2!pR')
        expect(meter).to_have_attribute('data-level', '4')
        expect(sheet.locator('.meter-label')).to_have_text(sentence)
        password.fill('Test-phrase-100')
        expect(meter).to_have_attribute('data-level', '4')
        action('password-visibility').click()
        expect(password).to_have_attribute('type', 'text')
        expect(password).to_have_value('Test-phrase-100')
        action('password-visibility').click()
        expect(password).to_have_attribute('type', 'password')
        email.fill('long-address-for-mobile-qa-1234567890@example.com')
        expect(password).to_have_value('Test-phrase-100')
        expect(email).to_be_focused()
        assert email.evaluate("""input=>input.scrollWidth>input.clientWidth &&
          getComputedStyle(input).webkitTextFillColor!=='rgba(0, 0, 0, 0)'""")
        password.focus()
        expect(email).to_have_attribute('aria-invalid', 'false')
        expect(password).to_have_attribute('aria-invalid', 'false')
        action('open-terms').click()
        body = sheet.locator('.terms-body')
        expect(body).to_have_attribute('aria-busy', 'false')
        expect(action('terms-done')).to_be_disabled()
        expect(sheet.locator('[data-term]')).to_have_text(['이용약관', '개인정보처리방침', '마케팅 수신 동의'])
        assert sheet.locator('[data-term]').evaluate_all('nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth && n.offsetHeight>=44)')
        rail = sheet.locator('.pm-scroll-index')
        expect(rail).to_be_visible()
        expect(rail.locator('.pm-scroll-head')).to_be_hidden()
        rail.hover()
        box = rail.bounding_box()
        page.mouse.move(box['x']+24, box['y']+20)
        page.mouse.down()
        page.mouse.move(box['x']+24, box['y']+box['height']*.7, steps=12)
        page.mouse.up()
        assert body.evaluate('el=>el.scrollTop') > 0
        required_geometry = terms_geometry()
        sheet.locator('[data-term=optional]').click()
        marketing_geometry = terms_geometry()
        action('terms-done').click()
        expect(sheet).to_have_attribute('data-auth-state', 'required')
        checkbox = sheet.locator('[name=terms-check]')
        expect(checkbox).to_have_attribute('aria-invalid', 'true')
        expect(sheet.locator('.terms-invalid')).to_have_count(0)
        expect(action('terms-done')).to_be_disabled()
        checkbox.click()
        expect(sheet).to_have_attribute('data-auth-state', 'privacy')
        expect(sheet.locator('[data-term=privacy]')).to_be_focused()
        expect(checkbox).to_be_visible()
        expect(checkbox).not_to_be_checked()
        expect(action('terms-done')).to_be_disabled()
        privacy_geometry = terms_geometry()
        for geometry in (required_geometry, privacy_geometry):
            assert all(abs(a - b) < 1 for a, b in zip(geometry, marketing_geometry)), (width, geometry, marketing_geometry)
        expect(sheet.locator('.privacy-notice')).to_have_count(0)
        account_terms = sheet.locator('[data-policy-section="privacy.4.2"]')
        expect(account_terms).to_contain_text('회원가입 및 계정 관리')
        expect(account_terms).to_contain_text('제15조제1항제4호')
        expect(account_terms).to_contain_text('비밀번호 검증값')
        expect(sheet.locator('.terms-page > .check-row')).to_have_count(1)
        expect(sheet.locator('.terms-page > .check-row')).to_have_css('font-size', '13px')
        toggle = sheet.locator('.policy-toggle')
        expect(toggle.locator('.t-learn-chevron')).to_have_count(0)
        expect(toggle.locator('.policy-caret')).to_have_attribute('aria-hidden', 'true')
        toggle.click()
        expect(toggle).to_have_attribute('aria-expanded', 'true')
        links = sheet.locator('.policy-index button')
        expect(links.first).to_have_text('제1조 적용 범위 및 처리 원칙')
        links.nth(7).click()
        expect(toggle).to_have_attribute('aria-expanded', 'false')
        target = sheet.locator('[data-policy-section="privacy.4.8"] h3')
        expect(target).to_be_focused()
        assert abs(target.bounding_box()['y'] - body.bounding_box()['y'] - 6) <= 1
        expect(action('terms-done')).to_be_disabled()
        checkbox.click()
        expect(sheet).to_have_attribute('data-auth-state', 'optional')
        expect(sheet.locator('[data-policy-section="optional.5.3"] h4').first).to_have_text('수집 및 이용 목적')
        assert sheet.locator('[data-policy-content] h4').evaluate_all("nodes=>nodes.length>0 && nodes.every(h=>getComputedStyle(h).textDecorationLine==='none')")
        disclosure = sheet.locator('[data-policy-section="optional.5.3"] p')
        expect(disclosure.first).to_have_css('font-size', '14px')
        expect(disclosure.first).to_have_css('color', 'rgb(55, 69, 86)')
        assert disclosure.first.evaluate('p => getComputedStyle(p).font === getComputedStyle(p.parentElement.querySelectorAll("p")[1]).font')
        checks = sheet.locator('.terms-page > .check-row')
        expect(checks).to_have_count(2)
        use, push = [checks.nth(i).bounding_box() for i in range(2)]
        assert min(use['height'], push['height']) >= 44 and abs(push['y'] - use['y'] - use['height']) < 1
        if width == 320:
            page.set_viewport_size({'width': 320, 'height': 568})
            expect(action('terms-done')).to_be_in_viewport(ratio=1)
            page.set_viewport_size({'width': width, 'height': 844})
        action('terms-done').click()
        offer = sheet.locator('[data-opt-choice]')
        expect(offer).to_be_visible()
        expect(offer.locator('h2')).to_have_text('정보를 놓치지 마세요!')
        expect(offer.locator('.notice-image')).to_be_visible()
        expect(offer.locator('.notice-benefits li svg')).to_have_count(2)
        expect(action('allow-notices')).to_have_text('정보를 받을게요')
        expect(action('allow-notices')).to_be_in_viewport(ratio=1)
        assert offer.evaluate('el=>el.scrollWidth<=el.clientWidth')
        offer.locator('.notice-benefits li').first.click()
        expect(offer).to_be_visible()
        page.mouse.click(8, 90)
        expect(offer).to_be_hidden()
        expect(sheet).to_have_attribute('data-auth-screen', 'signup')
        expect(sheet.locator('[name=required-consent]')).to_be_checked()
        ack = sheet.locator('[name=privacy-ack]')
        expect(ack).to_be_checked()
        ad_use = sheet.locator('[name=ad-use]')
        marketing = sheet.locator('[name=marketing-consent]')
        expect(ad_use).not_to_be_checked()
        expect(marketing).not_to_be_checked()
        assert page.evaluate('actions') == []
        # Returning from the policy reader only updates the signup draft.
        action('read-optional').click()
        action('terms-done').click()
        action('allow-notices').click()
        expect(offer).to_be_hidden()
        expect(ad_use).to_be_checked()
        expect(marketing).to_be_checked()
        ad_use.click()
        expect(marketing).to_be_checked()
        marketing.click()
        action('read-optional').click()
        action('terms-done').click()
        action('skip-notices').click()
        expect(ad_use).not_to_be_checked()
        expect(marketing).not_to_be_checked()
        expect(ack).to_be_checked()
        ack.click()
        expect(ack).not_to_be_checked()
        action('read-privacy').click()
        expect(sheet.locator('[data-policy-section="privacy.4.2"] h3')).to_be_in_viewport()
        expect(checkbox).not_to_be_checked()
        action('back').click()
        expect(ack).not_to_be_checked()
        ack.click()
        expect(ack).to_be_checked()
        sheet.locator('[name=required-consent]').click()
        expect(ack).to_have_count(0)
        sheet.locator('[name=required-consent]').click()
        expect(ack).not_to_be_checked()
        expect(sheet.locator('[name=marketing-consent]')).not_to_be_checked()
        expect(password).to_have_value('Test-phrase-100')
        assert page.evaluate('actions') == []
        assert page.evaluate('()=>document.documentElement.scrollWidth<=innerWidth')
    assert not errors, errors
    page.close()
    print('PASS signup, equal policy sheets, privacy acknowledgment and accept/decline/dismiss at 320px and 390px')


def verify_recovery_history(context, origin):
    page = context.new_page()
    page.set_viewport_size({'width': 320, 'height': 568})
    page.add_init_script(script=FIXTURE)
    errors = []
    page.on('pageerror', lambda error: errors.append(error))
    page.goto(f'{origin}/ia?view=research-r3&screen=onboarding&state=guest-2')
    expect(page.locator('html')).to_have_attribute('data-product-screen', 'onboarding')
    page.goto(f'{origin}/ia?view=research-r3&screen=login&state=empty')
    page.get_by_text('비밀번호 찾기', exact=True).click()
    page.locator('.lookup-link').click()
    lookup = page.locator('dialog.order-recovery')
    lookup.locator('[data-choose=document]').click()
    viewer = page.locator('dialog.document-viewer')
    preview = lookup.get_by_role('button', name='크게 보기')
    # White local fixture. The center pixel changes only when a mask was applied.
    data = page.evaluate("""()=>{
        const c=document.createElement('canvas');c.width=400;c.height=600;
        const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,400,600);
        return c.toDataURL().split(',')[1];
    }""")
    lookup.locator('input[type=file]').set_input_files(
        {'name': 'test.png', 'mimeType': 'image/png', 'buffer': b64decode(data)})
    expect(viewer).to_be_visible()
    if viewer.get_by_text('알겠어요').is_visible():
        viewer.get_by_text('알겠어요').click()
    viewer.get_by_role('button', name='가림 편집', exact=True).click()
    canvas = viewer.locator('canvas')
    box = canvas.bounding_box()
    x, y = box['x'] + box['width']/2, box['y'] + box['height']/2
    page.mouse.move(x-32, y-16)
    page.mouse.down()
    page.mouse.move(x+32, y+16, steps=5)
    page.mouse.up()
    pixel = 'c=>c.getContext("2d").getImageData(c.width/2,c.height/2,1,1).data[0]'
    assert canvas.evaluate(pixel) == 0
    page.go_back()
    expect(viewer).to_be_hidden()
    expect(preview).to_be_focused()
    assert lookup.locator('canvas').evaluate(pixel) == 0
    page.go_forward()
    expect(viewer).to_be_visible()
    assert canvas.evaluate(pixel) == 0
    page.keyboard.press('Escape')
    expect(preview).to_be_focused()
    preview.click()
    assert canvas.evaluate(pixel) == 0
    viewer.get_by_role('button', name='닫기', exact=True).click()
    expect(preview).to_be_focused()
    lookup.get_by_role('button', name='등록증 확인 완료').click()
    expect(lookup.get_by_text('등록증은 전송되지 않았어요.')).to_be_visible()
    expect(page.locator('.auth-account-lookup canvas')).to_have_count(0)
    page.keyboard.press('Escape')
    expect(page.locator('.lookup-link')).to_be_focused()
    assert not errors and page.evaluate('actions') == [], errors
    page.go_back()
    expect(page.locator('html')).to_have_attribute('data-product-screen', 'onboarding')
    page.close()
    print('PASS masked recovery preview, browser Back and Forward, Escape, close and completion')


def verify(context, origin):
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(error))

    def open_screen(screen, state):
        page.goto(f"{origin}/ia?view=research-r3&screen={screen}&state={state}")
        expect(page.locator('html')).to_have_attribute('data-product-screen', screen)
        expect(page.locator('html')).to_have_attribute('data-product-state', state)

    def button(action):
        return page.locator(f'.product-auth-sheet [data-action="{action}"]')

    sheet = page.locator('.product-auth-sheet')
    page.add_init_script(script=FIXTURE)
    open_screen('otp', 'empty')
    expect(button('resend')).to_have_css('background-color', 'rgb(49, 93, 230)')
    digit = sheet.locator('.otp-digit')
    digit.first.click()
    page.keyboard.type('12')
    page.keyboard.press('Backspace')
    expect(digit.nth(1)).to_be_focused()
    expect(digit.nth(1)).to_have_value('')
    assert digit.nth(1).evaluate('el=>[el.selectionStart,el.selectionEnd]') == [0, 0]
    expect(button('verify-otp')).to_be_hidden()
    assert digit.nth(1).evaluate('el=>getComputedStyle(el).caretColor') != 'rgba(0, 0, 0, 0)'
    assert 'inset' in digit.nth(1).evaluate('el=>getComputedStyle(el).boxShadow')
    page.keyboard.type('5')
    expect(digit.nth(1)).to_have_value('5')
    expect(digit.nth(2)).to_be_focused()
    page.keyboard.press('ArrowLeft')
    page.keyboard.press('Delete')
    expect(digit.nth(1)).to_have_value('')
    page.keyboard.press('ArrowLeft')
    page.keyboard.press('Backspace')
    expect(digit.first).to_have_value('')
    # Keep the user's clipboard untouched by sending a synthetic paste event.
    digit.nth(2).evaluate("""el=>{const clipboardData=new DataTransfer();clipboardData.setData('text','012345');
        el.dispatchEvent(new ClipboardEvent('paste',{clipboardData,bubbles:true,cancelable:true}))}""")
    assert digit.evaluate_all("els=>els.map(el=>el.value).join('')") == "012345"
    expect(sheet.locator('.auth-otp-glyph')).to_have_text(list('012345'))
    expect(sheet.locator('.otp-action-status')).to_contain_text('맞지 않아요')
    expect(sheet.locator('.otp-digit[aria-invalid=true]')).to_have_count(6)
    page.keyboard.type('8')
    expect(digit.last).to_have_value('5')
    assert page.evaluate("actions") == [['verify-otp', None]]
    page.keyboard.press('Backspace')
    page.keyboard.press('Backspace')
    expect(digit.nth(4)).to_be_focused()
    expect(digit.nth(4)).to_have_value('')
    expect(digit.last).to_have_value('')

    page.evaluate("()=>ORDER_RESEARCH_APP.inspectRoute({screen:'otp',state:'motion'})")
    preview = sheet.locator('[data-otp-preview]')
    replay = sheet.get_by_role('button', name='애니메이션 다시 보기', exact=True)
    expect(sheet.locator('input,[data-action=verify-otp],[data-action=resend]')).to_have_count(0)
    expect(preview).to_have_attribute('data-otp-preview', 'complete')
    expect(sheet.locator('.auth-otp-success')).to_have_css('opacity', '1')
    replay.click()
    expect(preview).to_have_attribute('data-otp-preview', 'digits')
    expect(preview).to_have_attribute('data-otp-preview', 'complete')
    expect(sheet.locator('.auth-otp-success')).to_have_css('opacity', '1')
    expect(sheet).to_have_attribute('data-auth-state', 'motion')
    assert page.evaluate('actions') == [['verify-otp', None]]
    expect(sheet.locator('.account-toast')).to_have_count(0)
    open_screen('otp', 'empty')
    page.keyboard.type('123')
    digit.nth(2).focus()
    digit.nth(2).evaluate('el=>el.setSelectionRange(1,1)')
    page.keyboard.insert_text('456789')
    expect(sheet.locator('.auth-otp-glyph')).to_have_text(list('456789'))
    expect(sheet.locator('.otp-action-status')).to_contain_text('맞지 않아요')
    assert digit.evaluate_all("els=>els.map(el=>el.value).join('')") == '456789'
    assert page.evaluate('actions') == [['verify-otp', None]]
    open_screen('otp', 'empty')
    button('resend').click()
    expect(sheet.locator('.account-toast')).to_have_text('인증번호를 다시 보내지 못했어요. 다시 시도해 주세요.')
    expect(sheet.locator('.otp-action-status')).to_be_empty()
    expect(button('resend')).to_be_enabled()
    expect(sheet.locator('.account-toast')).to_have_count(0)
    assert page.evaluate('actions') == [['resend', None]]

    open_screen('onboarding', 'guest-2')
    header = page.locator('#order-app-header')
    for dismiss in ('escape', 'drag'):
        page.locator('.ob-login').click()
        expect(header).to_have_attribute('data-app-route', 'login')
        expect(header.locator('[data-app-back]')).to_be_hidden()
        assert header.bounding_box()['height'] == page.locator('.ob-main').bounding_box()['y'] == 78
        if dismiss == 'escape':
            page.keyboard.press('Escape')
        else:
            handle = sheet.locator('.sheet-handle')
            handle.hover()
            box = handle.bounding_box()
            x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
            page.mouse.move(x, y)
            page.mouse.down()
            page.mouse.move(x, y + 320, steps=14)
            page.mouse.up()
        expect(sheet).to_have_count(0)
        expect(header).to_have_attribute('data-app-route', 'onboarding')
        expect(header.locator('[data-app-back]')).to_be_hidden()
        assert header.bounding_box()['height'] == page.locator('.ob-main').bounding_box()['y'] == 78

    header.locator('[data-app-auth]').click()
    for provider in ['naver', 'kakao', 'google']:
        button('social-' + provider).click()
    assert page.evaluate('actions') == [['signup-provider', p] for p in ['naver', 'kakao', 'google']]
    # Observe actual layout during policy loading and after animation cleanup.
    page.evaluate("""()=>{
      window.samples=[];
      const read=()=>{
        const s=document.querySelector('.product-auth-sheet .auth-sheet'), g=s.querySelector('.terms-page');
        samples.push([s.getBoundingClientRect().height,g?.getBoundingClientRect().x]);
        if(!window.stopSampling && samples.length<160)requestAnimationFrame(read);
      };read();
    }""")
    button('open-terms').click()
    expect(sheet).to_have_attribute('data-auth-screen', 'terms')
    expect(sheet.locator('.terms-body')).to_have_attribute('aria-busy', 'false')
    page.wait_for_timeout(650)
    frames = page.evaluate('()=>{window.stopSampling=true;return samples}')
    heights = [h for h, _ in frames]
    positions = [x for _, x in frames if x is not None]
    assert len(set(positions)) > 2 and positions[0] > positions[-1], frames
    assert all(min(heights[0], heights[-1]) - 1 <= h <= max(heights[0], heights[-1]) + 1 for h in heights), frames
    print('terms', len(heights), 'frames, height', heights[0], heights[-1], 'x', positions[0], positions[-1])

    open_screen('login', 'empty')
    email = sheet.locator('[name=email]')
    email.fill('pending11@example.com')
    sheet.locator('[name=password]').fill('Simulated-entry-11!')
    button('submit-login').click()
    expect(sheet.locator('.auth-pending-placeholder').first).to_have_text('pending11@example.com')
    page.wait_for_timeout(450)
    assert page.evaluate("actions") == [['submit-login', None]]
    expect(sheet.locator('.auth-pending-placeholder').first).to_be_visible()
    page.evaluate("finishLogin()")
    expect(email).to_be_editable()

    open_screen('onboarding', 'guest-2')
    page.locator('.ob-login').click()
    email.fill('member11@example.com')
    sheet.locator('[name=password]').fill('Simulated-entry-11!')
    button('submit-login').click()
    expect(page.locator('html')).to_have_attribute('data-product-state', 'member-4')
    expect(page.locator('.ob-mode')).to_have_count(2)
    expect(header.locator('[data-app-auth]')).to_be_hidden()
    assert page.evaluate('actions') == [['submit-login', None]]
    page.reload()
    expect(page.locator('html')).to_have_attribute('data-product-state', 'member-4')
    expect(sheet).to_have_count(0)
    assert page.evaluate('actions') == []

    open_screen('onboarding', 'guest-3')
    page.locator('.ob-login').click()
    button('reset-password').click()
    sheet.locator('[name=recovery-method][value=send-login-code]').check()
    email.fill('bad')
    button('send-reset').click()
    expect(sheet.locator('.field').first).to_contain_text('이메일 양식을 확인해 주세요')
    assert page.evaluate("actions") == []
    email.fill('unknown11@example.com')
    button('send-reset').click()
    expect(sheet.locator('.field').first).to_contain_text('등록된 이메일 정보가 없어요')
    email.fill('member11@example.com')
    button('send-reset').click()
    expect(sheet).to_have_attribute('data-auth-state','sent-code')
    button('open-login-code').click()
    digit.first.click()
    page.keyboard.type('678901')
    expect(header).to_have_attribute('data-app-route', 'onboarding')
    expect(page.locator('html')).to_have_attribute('data-product-state', 'member-4')
    expect(page.locator('.ob-main')).to_contain_text('견적 모드를')
    assert page.evaluate('actions.map(([action])=>action)') == ['send-login-code', 'send-login-code', 'verify-login-code']
    page.set_viewport_size({'width': 320, 'height': 568})
    open_screen('password', 'weak')
    for field in ('new-password', 'password-confirm'):
        expect(sheet.locator(f'input[name="{field}"]')).to_have_css('font-size', '16px')
    assert not errors, errors
    print('PASS OTP, sheet dismissal, signup entry, terms, pending email, password, reload, recovery code', page.evaluate('ORDER_RESEARCH_APP.build'))


def verify_email_first(tab, base):
    # Measure the same sheet before and after native navigation. Changing
    # focus or revealing an extra consent must not drag the handle with it.
    sheet = tab.locator('.product-auth-sheet .auth-sheet')
    grip = sheet.locator('.sheet-handle')
    for width, height in ((320, 568), (390, 844)):
        tab.set_viewport_size({'width': width, 'height': height})
        tab.goto(base + '&screen=login&state=empty')
        for screen, title in [('login', '로그인'), ('signup', 'Order 시작하기')]:
            expect(sheet.locator('.sheet-title h1')).to_have_text(title)
            tab.evaluate('document.fonts.ready')
            submit = sheet.locator('[data-action=submit-' + screen + ']')
            providers = sheet.locator('.integrated-providers')
            buttons = providers.locator('button')
            expect(buttons).to_have_count(3)
            expect(sheet.locator('input[type=password]')).to_have_count(1)
            expect(sheet.locator('[name=password-confirm]')).to_have_count(0)
            expect(sheet.locator('[name=email]')).not_to_be_focused()
            layout = sheet.evaluate("""el=>{
              const rect=selector=>el.querySelector(selector).getBoundingClientRect();
              const title=rect('.sheet-title h1'),email=rect('.field .input-shell'),
                    submit=rect('[data-action^=submit-]'),separator=rect('.auth-separator'),
                    providers=rect('.integrated-providers');
              return {gap:email.top-title.bottom,before:separator.top-submit.bottom,
                      after:providers.top-separator.bottom,grip:rect('.sheet-handle').top};
            }""")
            assert layout['gap'] >= 23.5 and min(layout['before'], layout['after']) >= 11.5, layout
            if screen == 'login':
                top = layout['grip']
            else:
                assert abs(layout['grip'] - top) < 1, layout
            if height == 844:
                expect(providers).to_be_in_viewport(ratio=1)
            submit.press('Tab')
            expect(buttons.first).to_be_focused()
            buttons.first.press('Shift+Tab')
            expect(submit).to_be_focused()
            if screen == 'login':
                sheet.locator('[data-action=signup]').tap()
            else:
                sheet.locator('[name=required-consent]').click()
                expect(sheet.locator('[name=privacy-ack]')).to_have_count(1)
                providers.scroll_into_view_if_needed()
                expect(providers).to_be_in_viewport(ratio=1)
                assert abs(grip.bounding_box()['y'] - top) < 1
    print('PASS email before providers, one signup password and stable login/signup handle')


# Model a keyboard opening, panning and closing in a 390 x 844 layout viewport.
KEYBOARD_FRAMES = ((0, 405), (130, 346), (0, 844))


def set_phone_keyboard(tab, top, height):
    tab.evaluate("""async ([top,height])=>{
      const vp=window.visualViewport;
      Object.defineProperties(vp,{offsetTop:{value:top,configurable:true},height:{value:height,configurable:true}});
      vp.dispatchEvent(new Event('resize'));
      vp.dispatchEvent(new Event('scroll'));
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
    }""", [top, height])


def check_menu(tab, field, menu, gap):
    bounds = tab.evaluate("""([field,menu])=>{
      const trigger=document.querySelector(field).getBoundingClientRect();
      const panel=document.querySelector(menu).getBoundingClientRect();
      return [panel.top-trigger.bottom,panel.bottom,panel.height,visualViewport.offsetTop+visualViewport.height];
    }""", [field, menu])
    assert abs(bounds[0]-gap)<1.1 and bounds[1]<=bounds[3]+1 and bounds[2]>20, (field,bounds)


def verify_auth_keyboard(tab, base):
    root = tab.locator('.product-auth-sheet')
    sheet = root.locator('.auth-sheet')
    grip = sheet.locator('.sheet-handle')

    def reachable(control):
        result = control.evaluate("""el=>{
          const r=el.getBoundingClientRect(),vp=visualViewport;
          return [r.top-vp.offsetTop,vp.offsetTop+vp.height-r.bottom,
            el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))];
        }""")
        assert min(result[:2])>=-1 and result[2], (control,result)

    def scroll_to_control(control):
        # On OTP the resend action precedes a long help block. Scroll to
        # the control itself and verify the keyboard still leaves it tappable.
        control.evaluate('''el=>{
          const panel=el.closest('.auth-sheet'),vp=visualViewport;
          panel.scrollTop+=el.getBoundingClientRect().bottom-(vp.offsetTop+vp.height)+24;
        }''')
        reachable(control)

    for screen, state, action, field, last in [
            ('login', 'empty', None, '[name=email]', '[data-action=signup]'),
            ('signup', 'empty', None, '[name=email]', '[data-action=social-google]'),
            ('login', 'empty', 'reset-password', '[name=email]', '.lookup-link'),
            ('password', 'weak', None, '[name=password-confirm]', '[data-action=submit-password]'),
            ('signup', 'success', 'open-otp', '.otp-digit', '[data-action=resend]')]:
        tab.goto(base + f'&screen={screen}&state={state}')
        expect(sheet).to_be_visible()
        tab.locator('#order-single').evaluate("el=>el.style.setProperty('--sheet-underlap','86px')")
        if action:
            link = sheet.locator(f'[data-action={action}]')
            if action == 'reset-password':
                # The next sheet can mount before the old keyboard closes.
                sheet.locator('[name=email]').tap()
                set_phone_keyboard(tab, 0, 405)
                scroll_to_control(link)
            link.tap()
        end = sheet.locator(last)
        expect(end).to_be_visible()
        expect(root.locator('.sheet-dim')).to_have_count(1)
        if action == 'reset-password':
            assert abs(sheet.evaluate('el=>el.getBoundingClientRect().bottom-innerHeight') - 86) < 1
            set_phone_keyboard(tab, 0, 844)
        tab.evaluate('document.fonts.ready')
        expect(sheet.locator('input:focus')).to_have_count(0)
        start = grip.bounding_box()['y']
        editor = sheet.locator(field).first
        editor.tap()
        email = field == '[name=email]'
        if email:
            editor.fill('sample@')
            expect(sheet.locator('.ui-email-suggestions')).to_be_visible()
        for top, height in KEYBOARD_FRAMES:
            set_phone_keyboard(tab, top, height)
            expect(editor).to_be_focused()
            reachable(editor)
            if email:
                check_menu(tab, '.auth-sheet .ui-email-field', '.ui-email-suggestions', 4)
                reachable(sheet.locator('.ui-email-suggestions [role=option]').first)
            # The sheet itself must cover both the toolbar and the keyboard
            # region. A backdrop or filler strip cannot satisfy the hit test.
            coverage = sheet.evaluate("""el=>{
              const r=el.getBoundingClientRect(),dim=el.closest('.product-auth-sheet').querySelector('.sheet-dim').getBoundingClientRect();
              const y=visualViewport.offsetTop+visualViewport.height;
              return [r.bottom-innerHeight,dim.top,dim.bottom-innerHeight,
                [y-1,Math.min(y+32,innerHeight-1),innerHeight-1].every(v=>el.contains(document.elementFromPoint(innerWidth/2,v)))];
            }""")
            assert abs(coverage[0]-86)<1 and coverage[1]<=0 and coverage[2]>=85 and coverage[3], (screen,action,top,coverage)
            # Lift only when the field and one menu row would no longer fit.
            resting_top = min(start, top + height - 176)
            assert abs(grip.bounding_box()['y'] - resting_top) < 1, (screen,action,top,start,grip.bounding_box())
        if email:
            sheet.locator('.ui-email-suggestions [role=option]').first.tap()
        editor.tap()
        set_phone_keyboard(tab, 0, 405)
        scroll_to_control(end)
    print('PASS mobile keyboard coverage, touch focus and controls on login, signup, recovery and OTP')


def verify_touch_viewport(browser, state, origin):
    # The review host and the standalone application own separate viewports.
    phone = browser.new_context(storage_state=state, is_mobile=True, has_touch=True,
                                viewport={'width': 390, 'height': 844})
    try:
        tab = phone.new_page()
        session = phone.new_cdp_session(tab)
        for route, field in [
                ('qa-lab&screen=signup%2Fempty%2Femail&width=390&preview=focus', None),
                ('research-r3&screen=signup&state=empty&variant=email', '.auth-sheet input[name=email]'),
                ('research-r3&screen=q3&state=saved-picker&variant=email&mode=detailed',
                 '#saved-business-picker .directory-scope select')]:
            if route.startswith('research-r3&screen=q3'):
                route += '&preview=single'
            tab.goto(f'{origin}/ia?view={route}')
            control = tab.locator(field or '#frame')
            expect(control).to_be_visible()
            assert 'viewport-fit=cover' in tab.locator('meta[name=viewport]').get_attribute('content')
            if route.startswith('research-r3&screen=signup'):
                expect(control).not_to_be_focused()
                providers = tab.locator('.auth-sheet .integrated-providers')
                expect(providers.locator('button')).to_have_count(3)
                expect(providers).to_be_in_viewport(ratio=1)
                assert providers.bounding_box()['y'] > control.bounding_box()['y']
            assert tab.evaluate("getComputedStyle(document.documentElement).webkitTextSizeAdjust") in ('none', '100%')
            if field:
                assert control.evaluate("el=>parseFloat(getComputedStyle(el).fontSize)") >= 16
                assert control.evaluate("el=>getComputedStyle(el).webkitTapHighlightColor") == 'rgba(0, 0, 0, 0)'
                if field.endswith('select'):
                    control.focus()
                else:
                    control.tap()
                expect(control).to_be_focused()
            for factor in (2, 0.5, 1):
                session.send('Emulation.setPageScaleFactor', {'pageScaleFactor': factor})
                assert tab.evaluate('visualViewport.scale') == 1, (route, factor)
        print('PASS mobile viewport, input focus, dropdown and tap highlight')

        tab.emulate_media(reduced_motion='reduce')
        build = tab.evaluate('ORDER_RESEARCH_APP.build')
        base = f'{origin}/ia?view=research-r3&variant=email&build={build}&preview=single'
        verify_email_first(tab, base)
        verify_auth_keyboard(tab, base)

        def check_keyboard(field, menu, gap):
            expect(tab.locator(menu)).to_be_visible()
            for top, height in KEYBOARD_FRAMES:
                set_phone_keyboard(tab, top, height)
                check_menu(tab, field, menu, gap)

        tab.goto(base + '&screen=q3&state=open&mode=simple')
        region = '#section-q3 input[data-region-query=root]'
        tab.locator(region).tap()
        tab.locator(region).fill('서')
        # The iOS keyboard can move the document before its scroll event.
        # Sample that very frame, then hit-test the overlapping accordion.
        tab.locator(region).fill('')
        for level, option in (('root', '서울특별시'), ('leaf', '종로구')):
            field = f'#section-q3 input[data-region-query={level}]'
            check_keyboard(field, '.simple-region-overlay:not([hidden])', 4)
            evidence = tab.locator(field).evaluate("""el=>{
              const ctl=el.closest('.qa-combo-trigger'),list=ctl.parentNode.querySelector('.simple-region-overlay');
              const doc=document.scrollingElement, before=doc.scrollTop;
              doc.scrollTop-=41;
              const a=ctl.getBoundingClientRect(),m=list.getBoundingClientRect();
              const moved=before-doc.scrollTop;
              doc.scrollTop=before;
              const b=list.getBoundingClientRect(),x=b.left+b.width/2;
              return [moved,m.top-a.bottom,m.left-a.left,m.width-a.width,
                [b.top+15,b.bottom-15].every(y=>list.contains(document.elementFromPoint(x,y)))];
            }""")
            moved, gap, left, width, reachable = evidence
            assert moved>35 and 4<=gap<=6 and abs(left)<1 and abs(width)<1 and reachable, evidence
            tab.get_by_role('option', name=option, exact=True).tap()
            expect(tab.locator(field)).to_have_value(option)
        tab.goto(base + '&screen=q3&state=open&mode=detailed')
        tab.locator('#q3-address-slot').tap()
        tab.locator('#address-query').tap()
        check_keyboard('#address-query', '#address-dropdown', 7)
        print('PASS mobile keyboard dropdown alignment on login, region and address fields')
    finally:
        phone.close()


def verify_returns(context, origin):
    # Each tab starts with fresh research fixture state. Review completions
    # authorize only a presentation transition, never a provider session.
    for action, target in [('signup', {'screen': 'otp', 'state': 'verified'}),
                           ('login', {'screen': 'login', 'state': 'success'})]:
        for step in range(1, 5):
            tab = context.new_page()
            tab.goto(f'{origin}/ia?view=research-r3&screen=onboarding&state=guest-{step}')
            expect(tab.locator('html')).to_have_attribute('data-product-state', f'guest-{step}')
            gesture = tab.locator('.ob-main').evaluate('el => getComputedStyle(el).touchAction')
            assert gesture == 'pan-y', (step, gesture)
            tab.locator('#order-app-header [data-app-auth]' if action == 'signup' else '.ob-login').click()
            expect(tab.locator('.product-auth-sheet')).to_have_attribute('data-auth-screen', action)
            tab.evaluate("target=>ORDER_RESEARCH_APP.inspectRoute(target)", target)
            expect(tab.locator('#order-app-header')).to_have_attribute('data-app-route', 'onboarding')
            expected = 'member-4' if action == 'login' else f'member-{step}'
            expect(tab.locator('html')).to_have_attribute('data-product-state', expected)
            if action == 'login':
                expect(tab.locator('.ob-main')).to_contain_text('견적 모드를')
                expect(tab.locator('.ob-mode')).to_have_count(2)
            expect(tab.locator('.product-auth-sheet')).to_have_count(0)
            tab.close()
    print('PASS 4 signup intro returns and 4 login arrivals at buyer home')


def verify_customer_entry(browser):
    lab = subprocess.Popen(['node', 'tests/product-lab-browser-host.mjs'], cwd=ROOT, stdout=subprocess.PIPE, text=True)
    try:
        origin = lab.stdout.readline().strip()
        assert origin.startswith('http://127.0.0.1:')
        # The outer owner creates an isolated run. Only the run-bound actor
        # is supplied to the product and research entry points.
        context = browser.new_context(viewport={'width': 1440, 'height': 1000}, reduced_motion='reduce')
        home = context.new_page()
        home.goto(origin + '/__lab-test-session')
        home.locator('#live-create').click()
        home.locator('#live-dialog input').fill('고객 첫 소개 화면')
        home.get_by_role('button', name='생성', exact=True).click()
        expect(home.locator('#live-dialog')).to_be_hidden()
        expect(home.locator('#live-run')).not_to_have_value('')
        run = home.locator('#live-run').input_value()
        for role, explicit, expected, title in [
            ('buyer', '', 'member-4', '견적 모드를'),
            ('buyer', '&state=member-2', 'member-2', '최저가에'),
            ('guest', '', 'guest-1', '우리 사업장에 맞는'),
        ]:
            for view in ['research-r3', 'product-r3']:
                tab = context.new_page()
                tab.set_viewport_size({'width': 390, 'height': 844})
                tab.goto(f'{origin}/ia?view={view}&screen=onboarding&labRun={run}&persona={role}{explicit}')
                expect(tab.locator('.ob-main')).to_contain_text(title)
                if view == 'research-r3':
                    expect(tab.locator('html')).to_have_attribute('data-product-state', expected)
                    assert tab.evaluate('ORDER_RESEARCH_APP.snapshot().environment') == 'research-lab'
                assert tab.evaluate("""()=>{
                  const c=window.ORDER_APP_CONTEXT||JSON.parse(document.querySelector('#order-app-config').textContent).accountRun;
                  return [c.persona,c.actor.authenticated]
                }""") == [role, role == 'buyer']
                tab.close()
        context.close()
        print('PASS fresh buyer, explicit buyer and fresh guest on both entry points')
    finally:
        lab.terminate()
        lab.wait()


host = subprocess.Popen(['node', 'tests/r3-browser-host.mjs'], cwd=ROOT, stdout=subprocess.PIPE, text=True)
try:
    cfg = json.loads(host.stdout.readline())
    assert cfg['url'].startswith('http://127.0.0.1:')
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=CHROME)
        context = browser.new_context(viewport={'width': 390, 'height': 844}, reduced_motion='no-preference')
        login = context.new_page()
        login.goto(cfg['url'] + '/ia?view=qa-lab')
        login.locator('input[name=email]').fill(cfg['email'])
        login.locator('input[name=password]').fill(cfg['pass'])
        login.locator('#submit').click()
        login.wait_for_url('**/ia?view=qa-lab**')
        login.close()
        verify_recovery_history(context, cfg['url'])
        verify(context, cfg['url'])
        verify_touch_viewport(browser, context.storage_state(), cfg['url'])
        verify_returns(context, cfg['url'])
        verify_signup_and_terms(context, cfg['url'])
        verify_provider_maintenance(context, cfg['url'])
        context.close()
        verify_customer_entry(browser)
        browser.close()
finally:
    host.terminate()
    host.wait()
