"""Exercise QA purchase input, review hand-off and each read-only result design in Chromium."""
import json
import hashlib
import os
import re
from pathlib import Path
import shutil
import subprocess
from urllib.parse import urlencode, urlsplit
from playwright.sync_api import expect, sync_playwright
from r3_feedback_browser_support import PreservedReviewScreens, ReviewScreens, frame_click, frame_pointer_position

ROOT = Path(__file__).resolve().parents[1]
def capture_reference_viewports(qa_page, folder):
    # Match the preserved Figma artboards at the original 375 × 828 CSS pixels.
    # Use the exact current application build URL, with the same isolated result
    # data. A module app must run on its authenticated origin, not set_content.
    out = Path(folder)
    out.mkdir(parents=True, exist_ok=True)
    reference = qa_page.context.browser.new_context(
        storage_state=qa_page.context.storage_state(), viewport={'width':375,'height':828}, reduced_motion='reduce')
    page = reference.new_page()
    # The source artboard shows the initial second. Keep its fixture timestamp
    # stable during font loading and PNG capture; the motion probe uses a live clock.
    page.clock.set_fixed_time("2026-11-14T00:00:00+09:00")
    errors=[]
    try:
        for state in ['saving','new-detail','current-detail','equal','current-lower','no-result']:
            path = '/api/ia/r3-qa/artifact?'+urlencode({'id':'quote-result/'+state+'/email','width':375,'version':'current'})
            artifact = qa_page.evaluate('''async path => {
                const response = await fetch(path, {credentials:'same-origin'});
                if (!response.ok) throw Error('Protected export returned HTTP '+response.status);
                return await response.json();
            }''', path)
            assert artifact.get('application') and artifact['source']['kind']=='research-application'
            origin=urlsplit(qa_page.url)
            page.goto(f'{origin.scheme}://{origin.netloc}'+artifact['application']['url'])
            expect(page.locator('html')).to_have_attribute('data-product-build',artifact['application']['build'])
            wrapper=page.locator('[data-review-result]')
            expect(wrapper).to_have_attribute('data-view',state)
            expect(wrapper).to_have_attribute('data-quote-fixture','figma-20261118')
            page.evaluate('document.fonts.ready')
            page.screenshot(path=str(out/('reference-'+state+'-375x828.png')),animations='disabled')
            try:
                stage = wrapper.locator('[data-order-result]')
                stage_box = stage.bounding_box()
                header_box = page.locator('#order-app-header').bounding_box()
                actions_box = stage.locator('.oq-actions').bounding_box()
                assert stage_box and header_box and actions_box
                assert abs(stage_box['y'] - header_box['y']) <= 1, (state,stage_box,header_box)
                assert actions_box['y'] + actions_box['height'] <= 828, (state,actions_box)
                check_result(wrapper.locator('[data-order-result]'),state)
                if state=='new-detail':
                    expect(wrapper.locator('.oq-clock:visible')).to_have_text('6일 21시간 13분 59초')
                if state=='no-result':
                    # Figma 1025:14915 contains the error artboard, despite its old NO-CURRENT name.
                    title=stage.locator('.oq-title').bounding_box()
                    assert abs(title['y']-147)<1 and actions_box=={'x':24,'y':744,'width':327,'height':54}
                    page.evaluate("""() => document.addEventListener('click', e => {
                        if(e.target.closest('button[data-action=back]')) window.__quoteReturnTrusted=e.isTrusted;
                    }, true)""")
                    stage.get_by_role('button',name='이전 페이지로 돌아가기').click()
                    expect(page).to_have_url(re.compile(r'screen=q2(?:&|$)'))
                    expect(page).to_have_url(re.compile(r'state=filled(?:&|$)'))
                    expect(page.locator('#order-app-quote')).to_be_visible()
                    expect(page.locator('#order-app-quote #section-q2')).to_be_visible()
                    assert page.evaluate('window.__quoteReturnTrusted') is True
                assert page.locator('iframe').count()==0
            except AssertionError as error:
                errors.append((state,str(error)))
        assert not errors,errors
    finally:
        reference.close()

def check_result(view, state):
    direct=['saving','new-detail','current-detail','equal','current-lower']
    if state in direct:
        state_name={'new-detail':'saving','current-detail':'saving'}.get(state,state)
        expect(view).to_have_attribute('data-state',state_name)
        expect(view.locator('.oq-series:visible')).to_have_count(2)
        # C558/C563: current result UI has no back action and keeps price labels regular.
        expect(view.locator('button[data-action=back]:visible')).to_have_count(0)
        for label in view.locator('.oq-name').all():
            expect(label).to_have_css('font-weight', '400')
        current=view.locator('.oq-series[data-kind=current]')
        proposed=view.locator('.oq-series[data-kind=proposed]')
        current_action='요약 보기' if state=='current-detail' else '상세 보기'
        expect(current).to_have_accessible_name('현재 납품가 12,540,000 원 '+current_action)
        target={'equal':'12,540,000','current-lower':'13,140,000'}.get(state,'11,940,000')
        proposed_action='요약 보기' if state=='new-detail' else '상세 보기'
        expect(proposed).to_have_accessible_name('제안 납품가 '+target+' 원 '+proposed_action)
        if state in ('new-detail','current-detail'):
            front=proposed if state=='new-detail' else current
            expect(front).to_have_attribute('data-front','true')
            expect(front.locator('.oq-card-copy')).to_be_visible()
            # C559: center the remaining label in the uncovered part of its bar.
            back=(current if state=='new-detail' else proposed).locator('.oq-back-label')
            expect(back).to_have_css('font-weight', '400')
            expect(back).to_have_css('justify-content', 'center')
            expect(back).to_have_css('text-align', 'center')
            expect(front.locator('.oq-annual')).to_contain_text('7,200,000')
            if state=='new-detail':
                assert front.locator('.oq-card-name').evaluate("el=>getComputedStyle(el,'::before').content!=='none'")
                expect(front.locator('.oq-rate')).to_contain_text('4.78%')
                rate = front.locator('.oq-rate')
                expect(rate).to_have_css('background-color', 'rgb(49, 93, 230)')
                expect(rate).to_have_css('color', 'rgb(255, 255, 255)')
                assert rate.evaluate("el=>getComputedStyle(el,'::before').backgroundColor") == 'rgb(255, 255, 255)'
                expect(front.locator('.oq-clock')).to_have_text(re.compile(r'6일 21시간 13분 \d{2}초'))
                expect(view.locator('.oq-meta .oq-meta-line').first).to_have_text('동일한 1회 납품 기준 / 2,000판')
                expect(view.locator('.oq-meta')).to_contain_text('2026.11.21')
            else:
                name=front.locator('.oq-card-name')
                expect(name).to_have_text('현재 납품가')
                assert name.evaluate("""el=>{
                    const r=el.getBoundingClientRect(),card=el.closest('.oq-series').getBoundingClientRect();
                    const icon=getComputedStyle(el,'::before'),art=icon.backgroundImage;
                    return icon.content!=='none' && parseFloat(icon.width)>0 && parseFloat(icon.height)>0
                        && art.includes('535f70') && art.includes('e53a2b') && art.includes('M35 20V8')
                        && r.top>=card.top && r.bottom<=card.bottom
                        && Math.abs(r.x+r.width/2-card.x-card.width/2)<1;
                }"""),'The original grey price tag and red upward arrow must be centered inside the current card'
                expect(front.locator('.oq-rate')).to_have_text('한 판당 300 원 더 비싼 가격')
                expect(front.locator('.oq-rate')).to_have_css('border-radius', '18px')
                expect(front.locator('.oq-rate')).to_have_css('background-color', 'rgb(17, 17, 17)')
                expect(front.locator('.oq-rate')).to_have_css('color', 'rgb(255, 255, 255)')
                expect(front.locator('.oq-volume')).to_have_text('1회 납품 2,000판')
                expect(front.locator('[role=timer]')).to_have_count(0)
            boxes=[current.bounding_box(),proposed.bounding_box()]
            assert all(boxes)
            assert min(a['x']+a['width'] for a in boxes)>max(a['x'] for a in boxes),'the selected card should overlap the other card'
        elif state=='equal':
            heights=[el.bounding_box()['height'] for el in (current,proposed)]
            assert abs(heights[0]-heights[1])<=1,heights
        elif state=='current-lower':
            expect(current).to_have_attribute('data-accent','true')
    elif state in ('no-current','new-only-detail'):
        expect(view.locator('.oq-series:visible')).to_have_count(1)
        expect(view.locator('.oq-series[data-kind=proposed]')).to_be_visible()
    elif state=='expired':
        # These two prices were disclosed at issuance. The expired chart is read-only.
        expect(view).to_have_attribute('data-state','expired')
        expect(view.locator('.oq-series:visible')).to_have_count(2)
        for label in ('현재 납품가 12,540,000 원','제안 납품가 11,940,000 원'):
            button=view.get_by_role('button',name=label,exact=True)
            expect(button).to_be_disabled()
            expect(button).to_have_attribute('tabindex','-1')
        details=view.get_by_role('button',name='견적 상세보기')
        expect(details).to_be_visible()
        assert details.evaluate('button=>button.offsetHeight>=44 && button.offsetWidth>=44')
    elif state=='recompare':
        expect(view.get_by_role('button',name='새로운 견적')).to_be_visible()
        expect(view.get_by_role('button',name='동일한 조건')).to_be_visible()
    else:
        expect(view).to_have_attribute('data-state',{'locked':'unverified','locked-guest':'guest','no-result':'no-offer'}[state])
        expect(view.locator('.oq-series:visible')).to_have_count(0)
        assert not re.search(r'12,540,000|11,940,000|13,140,000',view.inner_text())
        if state in ('locked','locked-guest'):
            expect(view.locator('.oq-lock-graph')).to_be_visible()
            expect(view.locator('.oq-lock-graph > *')).to_have_count(4)
            expect(view.get_by_role('button',name='사업장 회원가입' if state=='locked-guest' else '사업장 인증하기')).to_be_visible()
            expect(view.get_by_role('button',name='상담 예약')).to_be_visible()
            expect(view.locator('.oq-price-value,.oq-card-value')).to_have_count(0)
        if state=='no-result':
            expect(view.locator('.oq-title')).to_have_text('길을 잃으셨나요?')
            expect(view.locator('.oq-sub')).to_be_hidden()
            expect(view.get_by_role('button',name='이전 페이지로 돌아가기')).to_be_visible()
            assert view.evaluate("""s => {
                const mark=getComputedStyle(s,'::after');
                return mark.width==='22px' && mark.height==='104px' && mark.backgroundImage.includes('data:image/svg+xml');
            }""")


def check_retired_result_archives(page, origin, width):
    """Retired states leave the current queue, while their sealed source works."""
    build = '9f7f83753ad7245b1e6a0f7dc55f905093c2a2dfa8d0aa8f057d9f18e125f092'
    archived = page.context.new_page()
    try:
        for state in ('new-only-detail', 'no-current'):
            target = 'quote-result/' + state + '/email'
            # Use the real signed-in document's same-origin session and
            # browser request context, exactly as the review shell does.
            current_path = '/api/ia/r3-qa/artifact?' + urlencode(
                {'id': target, 'width': width, 'version': 'current'})
            current_status = page.evaluate("async path => (await fetch(path, {credentials:'same-origin'})).status", current_path)
            assert current_status == 404, (state, current_status)
            identity = ['order-research-application/v1', build, target, width]
            digest = hashlib.sha256(json.dumps(identity, separators=(',', ':')).encode()).hexdigest()
            recorded_path = '/api/ia/r3-qa/artifact?' + urlencode(
                {'id': target, 'width': width, 'version': 'recorded', 'artifactHash': digest})
            response = page.evaluate("""async path => {
                const response=await fetch(path, {credentials:'same-origin'});
                return {status:response.status,ok:response.ok,artifact:response.ok?await response.json():null};
            }""", recorded_path)
            assert response['ok'], (state, response['status'])
            artifact = response['artifact']
            assert artifact['hash'] == digest and artifact['version'] == 'recorded'
            assert artifact['source']['build'] == build and artifact['source']['archived'] is True
            archived.goto(origin + artifact['application']['url'])
            expect(archived.locator('html')).to_have_attribute('data-product-build', build)
            wrapper = archived.locator('[data-review-result]')
            expect(wrapper).to_have_attribute('data-view', state)
            check_result(wrapper.locator('[data-order-result]'), state)
            assert archived.locator('iframe').count() == 0
    finally:
        archived.close()



def check_motion(page, origin):
    # Collect actual animation values in the sandboxed frame before the module paints,
    # even if the host receives its ready acknowledgement after the animation starts.
    page.add_init_script("""if(window!==top){
      const trace=window.__resultTrace={graph:[],morph:[]};
      let last=null;
      const observer=new MutationObserver(records=>{
        const view=document.querySelector('[data-order-result]');
        if(!view || view.dataset.state!=='saving')return;
        const p=view.querySelector('[data-kind=proposed]'), c=view.querySelector('[data-kind=current]');
        if(!p||!c)return;
        const grow=Number(p.style.getPropertyValue('--grow'));
        const price=el=>Number(el.querySelector('.oq-price-value').textContent.replaceAll(',',''));
        if(last!==grow){trace.graph.push({grow,current:price(c),proposed:price(p),currentReels:c.querySelectorAll('.oq-reel-cell').length,proposedReels:p.querySelectorAll('.oq-reel-cell').length,turn:[...p.querySelectorAll('.oq-reel-face')].some(f=>Number(f.style.opacity)>0&&Number(f.style.opacity)<1)});last=grow;}
      });
      observer.observe(document,{subtree:true,attributes:true,attributeFilter:['style'],childList:true,characterData:true});
    }""")
    screens=ReviewScreens(page,origin,390)
    frame=screens.screen('quote-result','saving')
    view=frame.locator('[data-order-result]')
    proposed=view.locator('.oq-series[data-kind=proposed]')
    expect(proposed.locator('.oq-price-value')).to_have_text('11,940,000')
    graph=view.evaluate('el=>window.__resultTrace.graph')
    assert any(0 < item['grow'] < 1 for item in graph),graph
    animated=[item for item in graph if 0 < item['grow'] < 1]
    assert all(item['current']==12540000 and 0<item['proposed']<11940000 for item in animated),animated
    assert all(item['currentReels']==0 for item in graph),graph
    assert any(item['proposedReels']>0 and item['turn'] for item in animated),animated
    expect(proposed.locator('.oq-price-reel')).to_have_count(0)
    # QA 931 (75c24822-2b23-4f20-8c9b-d8225c6f7b5c): both labels stay
    # stationary on hover. The entire button, not a magnetic child, presses.
    actions = [
        ('consult', '상담 예약', 'rgb(241, 243, 246)', 'rgb(231, 236, 243)'),
        ('recompare', '다시 비교하기', 'rgb(49, 93, 230)', 'rgb(40, 79, 189)'),
    ]
    def button_geometry(button):
        return button.evaluate("""el => {
            const box = el.getBoundingClientRect(), range = document.createRange();
            range.selectNodeContents(el);
            const text = range.getBoundingClientRect();
            return [box.x, box.y, box.width, box.height, text.x, text.y, text.width, text.height];
        }""")

    observed = {}
    for key, name, rest, hover in actions:
        action = view.locator('.oq-actions button[data-action=' + key + ']')
        expect(action).to_have_accessible_name(name)
        expect(action).not_to_have_attribute('data-magnetic-action', re.compile('.*'))
        expect(action.locator('[data-magnetic-material],[data-magnetic-label]')).to_have_count(0)
        page.mouse.move(1, 1)
        x, y = frame_pointer_position(page, action, {'x': 105, 'y': 25})
        expect(action).to_have_css('background-color', rest)
        initial = button_geometry(action)
        assert initial[6] > 0 and initial[7] > 0, initial
        page.mouse.move(x, y)
        expect(action).to_have_css('background-color', hover)
        expect(action).to_have_css('cursor', 'pointer')
        assert button_geometry(action) == initial, (key, initial, button_geometry(action))
        page.mouse.down()
        expect(action).to_have_css('scale', '0.98')
        held = button_geometry(action)
        assert abs(held[2] - initial[2] * .98) < .1, (key, initial, held)
        observed[key] = {'stationaryLabel': True, 'rest': rest, 'hover': hover,
                         'restWidth': initial[2], 'pressedWidth': held[2]}
        if key == 'consult':
            page.mouse.move(1, 1)
            page.mouse.up()
            expect(action).to_have_css('scale', 'none')
            expect(action).to_have_css('background-color', rest)
            expect(view).to_have_attribute('data-state', 'saving')
    # Release on recompare to exercise the actual CTA and its native dialog.
    page.mouse.up();expect(view.locator('dialog[open]')).to_have_count(1)
    dialog=view.locator('dialog[open]')
    expect(dialog).to_have_accessible_name('어떤 조건으로 다시 비교할까요?')
    expect(dialog.locator('button')).to_have_count(2)
    expect(dialog.get_by_role('button',name='새로운 견적',exact=True)).to_be_visible()
    expect(dialog.get_by_role('button',name='동일한 조건',exact=True)).to_be_visible()
    # QA e1219f2b explicitly leaves only the two choices. Cancel through the
    # retained native dialog Escape behavior, without selecting either one.
    dialog.get_by_role('button',name='새로운 견적',exact=True).press('Escape')
    expect(view.locator('dialog[open]')).to_have_count(0)
    expect(view).to_have_attribute('data-state','saving')
    expect(action).to_have_css('scale', 'none')
    page.mouse.move(1, 1)
    touch = page.context.new_cdp_session(page)
    try:
        touch.send('Emulation.setTouchEmulationEnabled', {'enabled': True})
        for key, name, rest, _ in actions:
            action = view.locator('.oq-actions button[data-action=' + key + ']')
            x, y = frame_pointer_position(page, action, {'x': 100, 'y': 28})
            point = {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]}
            touch.send('Input.dispatchTouchEvent', point)
            expect(action).to_have_attribute('data-touch-pressed', '')
            expect(action).to_have_css('scale', '0.98')
            touch.send('Input.dispatchTouchEvent', {'type': 'touchCancel', 'touchPoints': []})
            expect(action).not_to_have_attribute('data-touch-pressed', '')
            expect(action).to_have_css('scale', 'none')
            expect(action).to_have_css('background-color', rest)
            expect(view.locator('dialog[open]')).to_have_count(0)
            observed[key]['touchCancelled'] = True
        touch.send('Input.dispatchTouchEvent', point)
        expect(action).to_have_css('scale', '0.98')
        touch.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        expect(action).to_have_css('scale', 'none')
        expect(dialog).to_have_accessible_name('어떤 조건으로 다시 비교할까요?')
        dialog.get_by_role('button', name='동일한 조건', exact=True).press('Escape')
        expect(dialog).to_have_count(0)
        observed['recompare']['touchReleaseOpenedDialog'] = True
    finally:
        touch.send('Emulation.setTouchEmulationEnabled', {'enabled': False})
        touch.detach()
    # The identical graph button grows into the card while the fresh-detail data loads.
    token=proposed.evaluate("el=>{window.__originalGraph=el;return el.getBoundingClientRect().width}")
    frame_click(page,proposed)
    expect(view).to_have_attribute('data-selection','proposed')
    expect(proposed.locator('.oq-card-copy')).to_be_visible()
    expect(proposed.locator('.oq-clock')).to_have_text(re.compile(r'6일 21시간 13분 \d{2}초'))
    assert proposed.evaluate('el=>el===window.__originalGraph')
    expect(proposed).to_have_css('border-top-width','3px')
    assert proposed.bounding_box()['width'] > token+60
    clock=proposed.locator('.oq-clock')
    before=clock.inner_text()
    expect(clock).not_to_have_text(before,timeout=2500)
    remaining=clock.inner_text()
    # Switch by keyboard, so the physically overlapped portion isn't used as a hit target.
    current=view.locator('.oq-series[data-kind=current]')
    current.press('Enter')
    expect(view).to_have_attribute('data-selection','current')
    expect(current.locator('.oq-rate')).to_have_text('한 판당 300 원 더 비싼 가격')
    view.get_by_role('button',name='상담 예약').wait_for()
    path=os.environ.get('R3_EVIDENCE_DIR')
    if path:
        (Path(path)/'result-motion.json').write_text(json.dumps({
            'environment':'protected QA frame, Chromium, isolated design amounts',
            'currentStaticAndProposedGrowing':animated, 'sameGraphButtonRetained':True,
            'quoteActions':observed,
            'countdownObserved':[before,remaining],'textSwapSelection':'current'
        },ensure_ascii=False,indent=2))


def run(page, origin, width):
    screens = ReviewScreens(page, origin, width)
    frame = screens.screen("q2","empty")
    quote=frame.locator('#order-app-quote')
    gate=quote.locator('#q2-prerequisite')
    expect(gate).to_be_visible()
    for control in gate.locator('input,select,.ui-quantity-trigger').all():
        expect(control).to_be_disabled()
    frame_click(page,gate.get_by_role('button',name='입력하기'))
    expect(quote.locator('#section-q1 > .accordion-trigger')).to_have_attribute('aria-expanded','true')
    for field,value in [('housing','1'),('size','대란'),('pack','30')]:
        frame_click(page,quote.locator(f'#sku-editor [data-pick="{field}"][data-value="{value}"]'))
    expect(quote.locator('#added-lines .sku-entry')).to_have_count(1)
    stage=quote.locator('#section-q2 > .accordion-trigger')
    if stage.get_attribute('aria-expanded')!='true':
        frame_click(page,stage)
    expect(gate).to_be_hidden()
    quantity,price=quote.locator('#q2-lines [data-line-qty]'),quote.locator('#q2-lines [data-line-price]')
    quantity.fill('27');quantity.blur()
    price.fill('7300');price.blur()
    expect(quote.locator('#q2-total')).to_contain_text('197,100')
    expect(quote.locator('#input-review-open,#input-review-dialog')).to_have_count(0)
    frame_click(page,price)
    price.press('ControlOrMeta+A');price.press('Backspace');price.press('Tab')
    expect(price).to_have_value('')
    expect(quote.locator('#q2-aggregate')).to_be_hidden()
    for state in ['saving','new-detail','current-detail','equal','current-lower','expired','recompare','no-result','locked','locked-guest']:
        frame = screens.screen('quote-result',state)
        wrapper=frame.locator('[data-review-result]')
        expect(wrapper).to_have_attribute('data-view',state)
        view=wrapper.locator('[data-order-result]')
        if state=='saving':
            view.evaluate("el=>{window.originalReviewPlot=el.querySelector('.oq-plot')}")
        elif state in ('locked','locked-guest'):
            expect(wrapper.locator('.oq-plot')).to_have_count(0)
            expect(view.locator('.oq-lock-graph')).to_have_attribute('aria-hidden','true')
        else:
            assert view.evaluate("el=>window.originalReviewPlot===el.querySelector('.oq-plot')"), (width,state,'preview replaced the live plot')
        check_result(view,state)
        assert '7,300' not in view.inner_text()
        layout=view.evaluate('''el=>{
            const limit=innerWidth;
            const excess=[...document.querySelectorAll('body *')].map(node=>{
                const b=node.getBoundingClientRect();return {tag:node.tagName,cls:typeof node.className==='string'?node.className:'',right:Math.ceil(b.right),left:Math.floor(b.left),width:Math.ceil(b.width)};
            }).filter(b=>b.width && (b.right>limit+1||b.left < -1)).sort((a,b)=>b.right-a.right).slice(0,8);
            return {width:limit,scroll:document.documentElement.scrollWidth,excess};
        }''')
        assert layout['scroll']<=layout['width'],(state,width,layout)
        folder=os.environ.get('R3_EVIDENCE_DIR')
        if folder and width in (390,1440):
            path=Path(folder);path.mkdir(parents=True,exist_ok=True)
            view.screenshot(path=str(path / ('result-'+state+'-'+str(width)+'.png')))
    check_retired_result_archives(page, origin, width)
    # The former independent Q2 contract remains explicitly reproducible. Its
    # unknown-price checkbox is not substituted for the regular app's model.
    legacy=PreservedReviewScreens(page,origin,width).screen('q2','empty')
    frame_click(page,legacy.get_by_role('button',name='입력 내용 확인'))
    expect(legacy.locator('[name=qty]')).to_have_attribute('aria-invalid','true')
    frame_click(page,legacy.locator('.journey-check'))
    expect(legacy.locator('[name=unknown]')).to_be_checked()
    expect(legacy.locator('[name=price]')).to_be_disabled()
    frame_click(page,legacy.locator('.journey-check'))
    expect(legacy.locator('[name=price]')).to_be_enabled()
    print('PASS browser: current regular Q2 prerequisite → SKU selection → editable purchase inputs and live total, 10 current shared result states, 2 retained PR26 result states, preserved authored Q2 validation/unknown toggle and viewport',width,flush=True)
if __name__=='__main__':
    host=subprocess.Popen(['node','tests/r3-browser-host.mjs'],cwd=ROOT,stdout=subprocess.PIPE,text=True)
    try:
        conf=json.loads(host.stdout.readline())
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.environ.get('R3_BROWSER_BINARY') or shutil.which('chromium'))
            for width in (320,390,1440):
                context=browser.new_context(viewport={'width':width,'height':852},reduced_motion='reduce')
                page=context.new_page()
                page.goto(conf['url']+'/ia?view=qa-lab&screen=login%2Fempty%2Femail')
                page.locator('input[name=email]').fill(conf['email'])
                page.locator('input[name=password]').fill(conf['pass'])
                page.locator('button[type=submit]').click()
                page.wait_for_url('**/ia?view=qa-lab**')
                if width==320 and os.environ.get('R3_EVIDENCE_DIR'):
                    capture_reference_viewports(page,os.environ['R3_EVIDENCE_DIR'])
                run(page,conf['url'],width)
                if width==390 and os.environ.get('R3_EVIDENCE_DIR'):
                    page.emulate_media(reduced_motion='no-preference')
                    check_motion(page, conf['url'])
                context.close()
            browser.close()
    finally:
        host.terminate();host.wait(timeout=5)
