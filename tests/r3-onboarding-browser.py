"""Check guest/member onboarding, restored auth origin, editable art and footer in the QA frame."""
import json
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
from urllib.parse import parse_qs, urlencode, urlsplit

from playwright.sync_api import expect, sync_playwright

from r3_auth_motion_browser import check_auth_motion
from research_guest_intro_browser import check_guest_intro
from browser_predicate_support import wait_for_expression
from r3_feedback_browser_support import ReviewScreens, frame_click, frame_pointer_position, wait_review_session
from r3_brand_browser_support import ArchivedBrandScreens, check_current_brand_menu

ROOT = Path(__file__).resolve().parents[1]


def current_wordmark_typography(frame):
    """Read today's rendered QA wordmark; immutable archived frames keep their own styles."""
    word = frame.locator("#order-app-header .order-product-brand .brand-word")
    expect(word).to_be_visible()
    typography = word.evaluate("e=>{const s=getComputedStyle(e);return {fontFamily:s.fontFamily,fontSize:s.fontSize,fontWeight:s.fontWeight,lineHeight:s.lineHeight,letterSpacing:s.letterSpacing};}")
    assert typography["fontFamily"].split(",")[0].strip().strip("\"'") in ("Pretendard", "Pretendard Variable"), typography
    assert typography["fontSize"] == "25px" and typography["fontWeight"] == "900" and typography["lineHeight"] == "25px", typography
    assert typography["letterSpacing"] in ("0px", "normal"), typography
    return typography


def frame_identity(locator):
    """Read the inspector's stable element identity from its actual DOM path."""
    return locator.evaluate("""el=>{
        const root=document.getElementById('order-single'),parts=[];
        const fields=['id','data-action','data-mf-go','data-mf-state','data-op-route','name','for','role','aria-label','class'];
        if(!root.contains(el))throw Error('Review target is outside the screen root');
        for(let node=el;node!==root;node=node.parentElement)
            parts.unshift([node.localName,...fields.map(name=>node.getAttribute(name)||'')].join('|'));
        if(!parts.length)return 'screen';
        let hash=2166136261;
        for(const char of 'screen/'+parts.join('/'))hash=Math.imul(hash^char.charCodeAt(0),16777619);
        return 'a-'+(hash>>>0).toString(36);
    }""")


def pick_panel_point(page, frame, target, marker, *, native_popover=False, horizontal_fraction=.5):
    """Use the real QA toolbar and physical pointer, stopping before any save."""
    frame_pointer_position(page, target)
    expected_id = frame_identity(target)
    expected_layer = frame_identity(frame.locator(marker))
    session = wait_review_session(page)
    page.evaluate("""()=>{
        window.__onboardingReviewPoint=null;
        if(window.__onboardingPointProbe)return;
        window.__onboardingPointProbe=true;
        addEventListener('message',event=>{
            const frame=document.getElementById('frame'),m=event.data;
            if(event.source===frame?.contentWindow&&event.origin===(frame.hasAttribute('src')?location.origin:'null')&&
               m?.scope==='ORDER_R3_FRAME'&&m.type==='point'&&
               m.artifact===frame.dataset.testReadyHash)
                window.__onboardingReviewPoint=m;
        });
    }""")
    page.locator('#new').click()
    veil = frame.locator('#r3-veil')
    expect(veil).to_be_visible()
    expect(target).to_be_visible()
    if native_popover:
        expect(frame.locator('#r3-veil:popover-open')).to_have_count(1)
        expect(frame.locator('.obm-panel:popover-open')).to_have_count(1)
    # Opening the outer toolbar can move its viewport. Read the target again
    # after it has opened; frame_click maps this child point to the live canvas.
    # Composite buttons contain independently annotatable title/summary nodes.
    # Their real padding targets the button itself without activating its child.
    point = target.evaluate("(el,fraction)=>{const r=el.getBoundingClientRect();return {x:r.x+r.width*fraction,y:r.y+r.height/2};}", horizontal_fraction)
    frame_click(page, veil, position=point)
    wait_for_expression(page, 'window.__onboardingReviewPoint!==null')
    envelope = page.evaluate('window.__onboardingReviewPoint')
    anchor = envelope['payload']
    assert anchor['id'] == expected_id and anchor['id'] != 'screen', anchor
    assert anchor['instance'] == session['screen'], anchor
    assert expected_layer in anchor['layers'], anchor
    expect(page.locator('#point-state')).to_have_text('위치 지정됨')
    expect(page.locator('#body-text')).to_have_value('')
    page.locator('#close-drawer').click()
    expect(veil).to_be_hidden()
    return envelope


def restore_panel_point(page, envelope):
    # The original source must be selected first. Refresh only the transport
    # channel after the app's route acknowledgement; keep the source/anchor exact.
    session=wait_review_session(page)
    assert session['artifact']==envelope['artifact'] and session['screen']==envelope['payload']['instance']
    page.evaluate("""arg=>document.getElementById('frame').contentWindow.postMessage({
        scope:'ORDER_R3_HOST',channel:arg.channel,artifact:arg.envelope.artifact,type:'restore',payload:arg.envelope.payload
    },location.origin)""", {"channel":session['channel'],"envelope":envelope})


def expect_auth_background(frame, opened):
    """The app's retained parent owns inert; its nested introduction inherits it."""
    for selector in ('#order-app-page', '#order-app-header'):
        expect(frame.locator(selector)).to_have_js_property('inert', opened)
    snapshot = frame.locator('#order-single').evaluate("""root=>{
        const intro=root.querySelector('.ob.guest'),overlay=root.querySelector('[data-product-auth-sheet]');
        return {width:innerWidth,parentInert:root.querySelector('#order-app-page').inert,
            headerInert:root.querySelector('#order-app-header').inert,
            introductionInertAncestor:intro.closest('[inert]')?.id||null,
            overlayPresent:Boolean(overlay),overlayInert:Boolean(overlay?.closest('[inert]'))};
    }""")
    assert snapshot['introductionInertAncestor'] == ('order-app-page' if opened else None), snapshot
    assert snapshot['overlayPresent'] is opened and snapshot['overlayInert'] is False, snapshot
    return snapshot


def check_auth_overlay(page, frame):
    url, digest = page.url, page.locator('#frame').get_attribute('data-test-ready-hash')
    protection = []
    frame.locator('#order-single').evaluate("""root=>{
        window.__introOverlayBaseline={root,document:window.__qaPointerDocument,
            main:root.querySelector('.ob-main'),stage:root.querySelector('.ob-stage'),
            brand:root.querySelector('#order-app-header .order-product-brand svg')};
    }""")

    def unchanged():
        if overlay.count():
            wait_review_session(page,overlay.get_attribute('data-auth-screen'),overlay.get_attribute('data-auth-state'))
            assert parse_qs(urlsplit(page.url).query)['view']==['qa-lab']
        else:
            wait_review_session(page,'onboarding','guest-2')
            assert page.url == url
            expect(page.locator('#frame')).to_have_attribute('data-test-ready-hash', digest)
            expect(page.locator('#state-buttons [data-state="guest-2"]')).to_have_class('active')
        expect(frame.locator('.ob.guest')).to_have_attribute('data-intro-step', '2')
        assert frame.locator('#order-single').evaluate("""root=>{
            const before=window.__introOverlayBaseline;
            return before.document===window.__qaPointerDocument&&root===before.root&&
                root.querySelector('.ob-main')===before.main&&root.querySelector('.ob-stage')===before.stage&&
                root.querySelector('#order-app-header .order-product-brand svg')===before.brand;
        }"""), 'Opening or closing auth must retain the introduction document, slide and brand'
        protection.append(expect_auth_background(frame, overlay.count() > 0))

    overlay = frame.locator('[data-product-auth-sheet]')
    login = frame.get_by_role('button', name='로그인', exact=True)
    frame_click(page, login)
    expect(overlay).to_be_visible()
    expect(overlay).to_have_attribute('data-auth-screen', 'login')
    expect(overlay).to_have_attribute('data-auth-state', 'empty')
    expect(overlay).to_have_attribute('data-auth-variant', 'compact')
    expect(overlay.locator('.auth-background')).to_have_count(0)
    unchanged()
    for name in ('카카오 로그인', '네이버 로그인', 'Google 로그인'):
        expect(overlay.get_by_role('button', name=name).locator('img')).to_be_visible()
    expect(overlay.locator('[data-action="close-sheet"]')).to_have_count(0)
    email = overlay.locator('[name=email]')
    expect(email).to_be_focused()
    blocked = frame.locator('.ob.guest [data-mf-intro="2"]').evaluate("""button=>{
        const before=document.activeElement;button.focus();
        return document.activeElement===before&&before.closest('[data-product-auth-sheet]')!==null;
    }""")
    assert blocked, 'Native focus must remain inside the auth sheet when the background is inert'
    expect(email).to_be_focused()
    envelope = pick_panel_point(page, frame, email, '#r3-panel-state-auth-login-empty')
    expect(email).to_have_value('')
    email.press('Escape')
    expect(overlay).to_have_count(0)
    unchanged()
    expect(login).to_be_focused()
    frame_click(page, frame.get_by_role('button', name='로그인', exact=True))
    restore_panel_point(page, envelope)
    expect(email).to_be_focused()
    assert frame_identity(email) == envelope['payload']['id']
    unchanged()
    email.press('Escape')
    expect(overlay).to_have_count(0)

    frame_click(page, frame.get_by_role('button', name='회원가입', exact=True))
    expect(overlay).to_have_attribute('data-auth-screen', 'signup')
    frame_click(page, overlay.locator('.sheet-dim'), position={'x':12,'y':8})
    expect(overlay).to_have_count(0)
    unchanged()

    frame_click(page, frame.get_by_role('button', name='로그인', exact=True))
    sheet, grip = overlay.locator('.auth-sheet'), overlay.locator('.sheet-handle')
    x, y = frame_pointer_position(page, grip)
    travel = sheet.evaluate('el=>Math.max(120,el.getBoundingClientRect().height)*.5+12')
    scale = page.locator('#frame').evaluate('el=>el.getBoundingClientRect().height/el.offsetHeight')
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x, y + travel * scale, steps=12)
    page.mouse.up()
    expect(overlay).to_have_count(0)
    unchanged()
    out = ROOT / 'artifacts' / 'r3-auth-motion'
    out.mkdir(parents=True, exist_ok=True)
    (out / f'auth-background-{protection[0]["width"]}.json').write_text(json.dumps({
        'source':'current research app; retained parent and native browser focus',
        'artifactHash':digest,'backgroundFocusBlocked':blocked,'openerFocusRestored':True,
        'snapshots':protection},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print('PASS canonical auth overlay: original slide/DOM retained, acknowledged auth route and exact source return, real provider assets, inner QA pin and restore, Escape/scrim/drag close')


def check_auth_overlay_motion(page, origin, width):
    """Observe each rendered entrance frame without pausing or replacing its motion."""
    screens = ReviewScreens(page, origin, width)
    frame = screens.screen('onboarding', 'guest-1')
    root = frame.locator('#order-single')
    digest = page.locator('#frame').get_attribute('data-test-ready-hash')
    url = page.url
    out = ROOT / 'artifacts' / 'r3-auth-motion'
    out.mkdir(parents=True, exist_ok=True)
    for screen, label in (('login', '로그인'), ('signup', '회원가입')):
        opener = frame.get_by_role('button', name=label, exact=True)
        opener.evaluate("""el=>{
            const root=document.getElementById('order-single');
            const before={document,root,main:root.querySelector('.ob-main'),
                stage:root.querySelector('.ob-stage'),brand:root.querySelector('#order-app-header .order-product-brand svg')};
            window.__authOverlayMotion={done:false,trusted:false,samples:[],seenAnimations:0};
            el.addEventListener('click',event=>{
                const receipt=window.__authOverlayMotion,start=performance.now(),animations=new Set();
                receipt.trusted=event.isTrusted;
                let originalSheet=null,enteredAt=null;
                function sample(phase){
                    const sheet=root.querySelector('.product-auth-sheet .auth-sheet');
                    if(sheet&&!originalSheet){
                        originalSheet=sheet;enteredAt=performance.now();
                    }
                    const label=el.querySelector('[data-magnetic-label]');
                    const style=sheet&&getComputedStyle(sheet),rect=sheet?.getBoundingClientRect();
                    const active=sheet?[...sheet.getAnimations()].map(animation=>{
                        animations.add(animation);
                        return {kind:animation.constructor.name,property:animation.transitionProperty||null,
                            state:animation.playState,pending:animation.pending,
                            transform:animation.effect.getKeyframes().some(key=>'transform' in key)};
                    }):[];
                    receipt.samples.push({phase,elapsed:performance.now()-start,present:Boolean(sheet),
                        openerConnected:el.isConnected,pull:el.dataset.magneticAction==='pull',
                        labelOpacity:label?Number(getComputedStyle(label).opacity):null,
                        labelScale:label?new DOMMatrix(getComputedStyle(label).transform).a:null,
                        count:root.querySelectorAll('.product-auth-sheet .auth-sheet').length,
                        sameSheet:sheet===originalSheet,
                        sameIntro:before.document===document&&before.root===document.getElementById('order-single')&&
                            before.main===root.querySelector('.ob-main')&&before.stage===root.querySelector('.ob-stage')&&
                            before.brand===root.querySelector('#order-app-header .order-product-brand svg'),
                        rect:rect?{top:rect.top,bottom:rect.bottom,left:rect.left,width:rect.width,height:rect.height}:null,
                        opacity:style?Number(style.opacity):null,display:style?.display,visibility:style?.visibility,
                        transition:style?.transitionProperty,transform:style?.transform,
                        focused:Boolean(sheet?.contains(document.activeElement)),viewport:innerHeight,active});
                    receipt.seenAnimations=animations.size;
                    // Login finishes the shared press before opening. Observe the full
                    // 720 ms entrance from the first sheet frame, including any later gaps.
                    if(enteredAt!==null&&performance.now()-enteredAt>=720){receipt.done=true;return;}
                    requestAnimationFrame(()=>sample('frame'));
                }
                // Capture schedules the next rendered frame; the click's bubble
                // handlers can finish canonical mount and focus without a probe
                // microtask interleaving between individual event listeners.
                requestAnimationFrame(()=>sample('frame'));
            },{capture:true,once:true});
        }""")
        frame_click(page, opener)
        receipt = root.evaluate("""()=>new Promise((resolve,reject)=>{
            const start=performance.now();
            function wait(){
                if(window.__authOverlayMotion?.done)return resolve(window.__authOverlayMotion);
                if(performance.now()-start>3000)return reject(Error('auth entrance frame trace did not finish'));
                requestAnimationFrame(wait);
            }
            wait();
        })""")
        receipt.update({'width':width,'screen':screen,'artifactHash':digest,
                        'source':'private QA browser fixture; trusted physical opener; unmodified normal motion'})
        trace = out / f'auth-overlay-{screen}-{width}.json'
        trace.write_text(json.dumps(receipt,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        timeline = receipt['samples']
        start = next(i for i, sample in enumerate(timeline) if sample['present'])
        lead, samples = timeline[:start], timeline[start:]
        assert receipt['trusted'] and len(samples) >= 6, str(trace)
        if screen == 'login':
            assert samples[0]['elapsed'] < 900, str(trace)
            assert all(s['pull'] and s['sameIntro'] and s['openerConnected'] and s['count'] == 0
                       for s in lead), str(trace)
            assert all(s['labelOpacity'] == 1 and .9799 <= s['labelScale'] <= 1 for s in lead + samples[:1]), str(trace)
            assert not samples[0]['pull'] and samples[0]['labelOpacity'] == 1, str(trace)
        else:
            assert not lead, str(trace)
        assert all(sample['present'] and sample['count'] == 1 and sample['sameSheet'] and sample['sameIntro']
                   for sample in samples), str(trace)
        assert all(sample['opacity'] == 1 and sample['display'] != 'none' and sample['visibility'] == 'visible'
                   and sample['transition'] == 'none' for sample in samples), str(trace)
        assert receipt['seenAnimations'] == 1, str(trace)
        assert any(any(animation['transform'] and animation['state'] == 'running' for animation in sample['active'])
                   for sample in samples), str(trace)
        assert all(not any(animation['kind'] == 'CSSTransition' for animation in sample['active']) and
                   sum(animation['transform'] and animation['state'] == 'running' for animation in sample['active']) <= 1
                   for sample in samples), str(trace)
        rects = [sample['rect'] for sample in samples]
        assert max(rect['top'] for rect in rects) - rects[-1]['top'] > 30, str(trace)
        assert any(rects[-1]['top'] + 2 < rect['top'] < rects[0]['top'] - 2 for rect in rects), str(trace)
        assert all(current['top'] <= previous['top'] + .75 for previous,current in zip(rects,rects[1:])), str(trace)
        for dimension in ('left','width','height'):
            assert max(rect[dimension] for rect in rects) - min(rect[dimension] for rect in rects) <= 1, (dimension,str(trace))
        assert abs(rects[-1]['bottom'] - samples[-1]['viewport']) <= 1, str(trace)
        assert all(abs(rect['top'] - rects[-1]['top']) <= 1 for rect in rects[-3:]), str(trace)
        assert samples[-1]['focused'], str(trace)
        overlay = frame.locator('[data-product-auth-sheet]')
        expect(overlay).to_have_attribute('data-auth-screen', screen)
        expect_auth_background(frame, True)
        root.evaluate('''root=>{
            const holder=root.querySelector('[data-product-auth-sheet]'),dim=holder.querySelector('.sheet-dim');
            const record=window.__authBackdropExit={done:false,closeAt:null,trusted:false,samples:[]},start=performance.now();
            const controller=new AbortController();let missingAt=null;
            for(const type of ['keydown','pointerup'])holder.addEventListener(type,event=>{
                if(event.type==='keydown'&&event.key!=='Escape')return;
                if(record.closeAt===null){record.closeAt=performance.now()-start;record.trusted=event.isTrusted;}
            },{capture:true,signal:controller.signal});
            function sample(){
                const current=root.querySelector('[data-product-auth-sheet]'),shade=current?.querySelector('.sheet-dim'),sheet=current?.querySelector('.auth-sheet');
                const style=shade&&getComputedStyle(shade),box=shade?.getBoundingClientRect(),now=performance.now()-start;
                record.samples.push({t:now,holder:current===holder,present:Boolean(shade),sameDim:shade===dim,
                    count:root.querySelectorAll('[data-product-auth-sheet] .sheet-dim').length,
                    sheetPresent:Boolean(sheet),opacity:style?Number(style.opacity):null,hidden:shade?.hidden??true,
                    display:style?.display||null,rect:box?{left:box.left,top:box.top,width:box.width,height:box.height}:null,
                    viewport:{width:innerWidth,height:innerHeight},
                    opacityOwners:shade?[...shade.getAnimations()].filter(a=>a.playState==='running'&&a.effect.getKeyframes().some(k=>'opacity'in k)).length:0});
                if(!current&&missingAt===null)missingAt=now;
                if(missingAt!==null&&now-missingAt>100||now>3000){controller.abort();record.done=true;return;}
                requestAnimationFrame(sample);
            }requestAnimationFrame(sample);
        }''')
        if screen == 'login':
            overlay.locator('[name=email]').press('Escape')
        else:
            sheet, grip = overlay.locator('.auth-sheet'), overlay.locator('.sheet-handle')
            x, y = frame_pointer_position(page, grip)
            travel = sheet.evaluate('el=>Math.max(120,el.getBoundingClientRect().height)*.5+12')
            scale = page.locator('#frame').evaluate('el=>el.getBoundingClientRect().height/el.offsetHeight')
            page.mouse.move(x, y)
            page.mouse.down()
            page.mouse.move(x, y + travel * scale, steps=12)
            page.mouse.up()
        backdrop = root.evaluate('''async()=>{while(!window.__authBackdropExit.done)await new Promise(requestAnimationFrame);return window.__authBackdropExit;}''')
        backdrop.update({'width':width,'screen':screen,'artifactHash':digest,'source':'canonical deployed artifact with trusted Escape/drag; RAF observes live dim and sheet'})
        dim_trace = out / f'auth-backdrop-exit-{screen}-{width}.json'
        dim_trace.write_text(json.dumps(backdrop,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        assert backdrop['trusted'] and backdrop['closeAt'] is not None, str(dim_trace)
        closing = [s for s in backdrop['samples'] if s['t'] >= backdrop['closeAt']]
        painted = [s for s in closing if s['present'] and not s['hidden'] and s['display'] != 'none']
        assert len(painted) >= 3 and any(not s['present'] for s in closing), str(dim_trace)
        assert all(s['count'] <= 1 and (not s['present'] or s['sameDim'] and s['holder']) and s['opacityOwners'] <= 1 for s in closing), str(dim_trace)
        assert any(s['sheetPresent'] and s['opacity'] <= .02 for s in painted), str(dim_trace)
        assert all(current['opacity'] <= previous['opacity'] + .02 for previous,current in zip(painted,painted[1:])), str(dim_trace)
        for sample in painted:
            box, viewport = sample['rect'], sample['viewport']
            assert abs(box['left']) <= 1 and abs(box['top']) <= 1 and abs(box['width']-viewport['width']) <= 1 and abs(box['height']-viewport['height']) <= 1, str(dim_trace)
        expect(overlay).to_have_count(0)
        expect(opener).to_be_focused()
        expect_auth_background(frame, False)
        expect(frame.locator('.ob.guest')).to_have_attribute('data-intro-step', '1')
        expect(page.locator('#frame')).to_have_attribute('data-test-ready-hash', digest)
        assert page.url == url
    print('PASS auth entrance and backdrop RAF: one stable canonical sheet and dim, monotonic opacity through the complete exit, preserved focus and normal-motion Escape/drag close')


def check_auth_overlay_internal_transition(page, origin, width):
    """Use trusted activation and RAF to check both settled and interrupted login→signup."""
    out = ROOT / 'artifacts' / 'r3-auth-motion'
    out.mkdir(parents=True, exist_ok=True)
    git_head, git_tree = subprocess.check_output(
        ['git', 'rev-parse', 'HEAD', 'HEAD^{tree}'], cwd=ROOT, text=True).splitlines()
    source_hashes = {name: hashlib.sha256((ROOT / name).read_bytes()).hexdigest() for name in (
        'src/server/product-auth-sheet.mjs', 'src/server/research-app/auth-sheet-source.mjs', 'scripts/r3/authored/account.js',
        'src/server/r3-common-motion.mjs', 'src/server/product-ui/runtime.gen.mjs',
        'src/server/product-ui/catalog.gen.mjs')}
    for interrupted in (False, True):
        case = 'interrupted' if interrupted else 'settled'
        report = {'case': case, 'width': width, 'gitHead': git_head, 'gitTree': git_tree,
                  'sourceHashes': source_hashes, 'result': 'UNVERIFIED', 'errors': [],
                  'scope': 'canonical product auth in loopback QA fixture; no business writes'}
        errors = report['errors']
        on_error = lambda error: errors.append(str(error))
        page.on('pageerror', on_error)
        root, probe_started = None, False
        try:
            screens = ReviewScreens(page, origin, width)
            frame = screens.screen('onboarding', 'guest-1')
            root = frame.locator('#order-single')
            report['artifactHash'] = page.locator('#frame').get_attribute('data-test-ready-hash')
            page_url = page.url
            root.evaluate('''root=>{
                const receipt={samples:[],entryTrusted:null,transition:null},started=performance.now();
                const before={document,root,main:root.querySelector('.ob-main'),stage:root.querySelector('.ob-stage')};
                let holder=null,dim=null,scene=null,raf=0,stopped=false,nextAnimation=1;
                const animations=new WeakMap();
                const read=phase=>{
                    const current=root.querySelector('[data-product-auth-sheet]'),shade=current?.querySelector('.sheet-dim');
                    if(!shade)return null;
                    if(!dim){holder=current;dim=shade;scene=current.querySelector('.auth-scene');}
                    // The scrim is fully applied on the first paint. Interrupt
                    // the actual panel translation, never a delay on the scrim.
                    const sheet=current.querySelector('.auth-scene .auth-sheet');
                    const travel=sheet?.getAnimations().find(a=>a.effect.getKeyframes().some(k=>'transform' in k));
                    return {phase,t:performance.now()-started,screen:current.dataset.authScreen,
                        moving:travel?.playState==='running',elapsed:travel?.currentTime??null,
                        offsetY:sheet?new DOMMatrix(getComputedStyle(sheet).transform).m42:null,
                        blur:getComputedStyle(shade).backdropFilter,
                        sameHolder:current===holder,sameDim:shade===dim,sameScene:current.querySelector('.auth-scene')===scene,
                        count:root.querySelectorAll('[data-product-auth-sheet] .sheet-dim').length,
                        sceneCount:current.querySelectorAll(':scope>.auth-scene').length,
                        opacity:Number(getComputedStyle(shade).opacity),hidden:shade.hidden,
                        animations:shade.getAnimations().map(animation=>{
                            if(!animations.has(animation))animations.set(animation,nextAnimation++);
                            return {id:animations.get(animation),startTime:animation.startTime,
                                currentTime:animation.currentTime,playState:animation.playState};
                        }),sameIntroduction:document===before.document&&root===before.root&&
                            root.querySelector('.ob-main')===before.main&&root.querySelector('.ob-stage')===before.stage};
                };
                const sample=phase=>{const row=read(phase);if(row)receipt.samples.push(row);return row;};
                const click=event=>{
                    const target=event.target.closest('button');
                    if(!root.querySelector('[data-product-auth-sheet]')&&target?.textContent.trim()==='로그인'){
                        receipt.entryTrusted=event.isTrusted;queueMicrotask(()=>sample('entry'));
                    }
                    if(target?.dataset.action!=='signup'||receipt.transition)return;
                    receipt.transition={action:target.dataset.action,trusted:event.isTrusted,before:sample('transition-before')};
                    queueMicrotask(()=>{receipt.transition.microtask=sample('transition-microtask');});
                };
                root.addEventListener('click',click,true);
                const tick=()=>{
                    if(stopped)return;
                    const row=sample('raf'),transition=receipt.transition;
                    // A capture listener's microtask can precede the product click handler.
                    // Bind the completed scene observation to this activation's first signup RAF.
                    if(transition&&!transition.after&&transition.before?.screen==='login'&&
                        row?.screen==='signup'&&row.t>=transition.before.t)transition.after=row;
                    raf=requestAnimationFrame(tick);
                };
                raf=requestAnimationFrame(tick);
                window.__authInternalProbe={receipt,read,finish(){stopped=true;cancelAnimationFrame(raf);
                    root.removeEventListener('click',click,true);sample('final');return receipt;}};
            }''')
            probe_started = True
            frame_click(page, frame.get_by_role('button', name='로그인', exact=True))
            root.evaluate('''async(root,interrupted)=>{
                const start=performance.now();
                while(performance.now()-start<2000){
                    const state=window.__authInternalProbe.read('ready');
                    if(state&&state.opacity>=.999&&(interrupted?state.moving&&state.elapsed>0&&state.offsetY>1:
                        !state.moving&&state.offsetY===0))return;
                    await new Promise(requestAnimationFrame);
                }
                throw Error(interrupted?'Missed live sheet entrance window':'Sheet entrance did not settle');
            }''', interrupted)
            # Keyboard activation is trusted and does not wait for a moving sheet to become stable.
            frame.locator('[data-product-auth-sheet] [data-action="signup"]').press('Enter')
            root.evaluate('''async()=>{
                const start=performance.now();
                while(performance.now()-start<2000){
                    const probe=window.__authInternalProbe,row=probe.read('wait'),transition=probe.receipt.transition;
                    if(transition?.after&&row?.screen==='signup'&&row.opacity>=.999&&
                        row.t-transition.after.t>=180&&!row.animations.some(a=>a.playState==='running'))return;
                    await new Promise(requestAnimationFrame);
                }
                throw Error('Internal signup transition did not settle');
            }''')
            report.update(root.evaluate('()=>window.__authInternalProbe.finish()'))
            probe_started = False
            samples, transition = report['samples'], report['transition']
            assert report['entryTrusted'] is True and transition and transition['trusted'] is True, report
            assert transition['action'] == 'signup' and transition.get('microtask'), transition
            assert len([row for row in samples if row['phase'] == 'raf']) >= 8, report
            assert all(row['sameHolder'] and row['sameDim'] and row['count'] == 1 and
                       row['sceneCount'] == 1 and row['sameIntroduction'] and not row['hidden'] for row in samples), report
            before, after = transition['before'], transition['after']
            assert after['phase'] == 'raf' and after['t'] >= before['t'], transition
            assert before['screen'] == 'login' and after['screen'] == 'signup', transition
            assert before['sameScene'] and not after['sameScene'], transition
            assert all(b['opacity'] >= a['opacity'] - .02 for a, b in zip(samples, samples[1:])), report
            assert samples[-1]['opacity'] >= .999 and samples[-1]['screen'] == 'signup', report
            assert all(row['opacity'] >= .999 and not row['animations'] and 'blur(' in row['blur']
                       for row in samples), ('Backdrop was missing or animated during entrance or replacement', report)
            assert any(row['screen']=='login' and row['moving'] and row['offsetY']>1 for row in samples), report
            if interrupted:
                assert before['moving'] and before['offsetY'] > 0, ('Transition did not interrupt sheet entrance', transition)
            else:
                assert not before['moving'] and before['offsetY']==0, transition
            assert abs(after['opacity']-before['opacity']) < .001, transition
            session=wait_review_session(page,'signup','empty')
            assert parse_qs(urlsplit(page.url).query)['view']==['qa-lab']
            assert session['artifact']!=report['artifactHash'], 'The auth route needs its own inspection identity'
            report['signupArtifactHash']=session['artifact']
            assert not errors, errors
            report['result'] = 'PASS'
        except Exception as error:
            report['result'] = 'FAIL'
            report['failure'] = str(error)
            raise
        finally:
            if probe_started:
                try:
                    report.update(root.evaluate('()=>window.__authInternalProbe.finish()'))
                except Exception as error:
                    report['probeReadError'] = str(error)
            page.remove_listener('pageerror', on_error)
            (out / f'auth-overlay-internal-{case}-{width}.json').write_text(
                json.dumps(report, ensure_ascii=False, indent=2) + '\n')
    print('PASS auth login→signup RAF: trusted settled/interrupted transitions retain one immediately blurred backdrop throughout sheet travel')


def drag_intro(page, frame, *, forward, expected_step):
    title = frame.locator('.ob-copy h1')
    size = title.evaluate('el=>({width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height})')
    left = {'x':size['width']*.15,'y':size['height']/2}
    right = {'x':size['width']*.85,'y':size['height']/2}
    start = frame_pointer_position(page, title, right if forward else left)
    end = frame_pointer_position(page, title, left if forward else right)
    page.mouse.move(*start)
    page.mouse.down()
    page.mouse.move(*end, steps=12)
    page.mouse.up()
    expect(frame.locator('.ob.guest')).to_have_attribute('data-intro-step', str(expected_step))
    assert frame.locator('#order-single').evaluate("""root=>
        window.__introOverlayBaseline.document===window.__qaPointerDocument&&
        window.__introOverlayBaseline.brand===root.querySelector('#order-app-header .order-product-brand svg')""")


def open_market_notifications(page, frame):
    chart = frame.locator('#egg-market-chart')
    expect(chart).to_be_visible()
    # Loading the chart changes the dialog height and moves its footer.
    expect(chart.get_by_text('시세를 불러오는 중이에요.', exact=True)).to_be_hidden(timeout=15000)
    frame_click(page, chart.locator('[data-inbox]'))


def check_unread_number_changes(page, origin, reduced):
    page.emulate_media(reduced_motion='reduce' if reduced else 'no-preference')
    frame = ReviewScreens(page, origin, 390).screen('onboarding', 'member-1')
    bell = frame.locator('[data-action=quick]')
    dot = bell.locator('.quick-unread .t-badge-dot')
    expect(dot).to_have_text('1')
    # Seed only this frame's private inbox. The list load and each read use normal controls.
    probe = dot.evaluate_handle('''async dot=>{
        const fixture=window.ORDER_APP_ADAPTER.fixture, sample=fixture.inspect().data.notifications[0];
        fixture.configure({data:{notifications:Array.from({length:101},(_,i)=>({
            ...sample,id:'badge-notice-'+i,title:'검증 알림 '+i,readAt:null
        }))}});
        const badge=dot.parentElement,bell=badge.closest('[data-action=quick]'),samples=[],starts=[],clicks=[];
        const recordStart=e=>{if(e.target===badge)starts.push(dot.textContent);};
        badge.addEventListener('animationstart',recordStart);
        document.addEventListener('click',e=>{if(e.target.closest('button'))clicks.push(e.isTrusted)},true);
        let raf;
        const observe=()=>{
            const b=bell.getBoundingClientRect(),r=dot.getBoundingClientRect(),range=document.createRange();
            range.selectNodeContents(dot);
            const t=range.getBoundingClientRect(),style=getComputedStyle(dot);
            samples.push({label:dot.textContent,at:performance.now(),opacity:Number(style.opacity),
                same:dot.isConnected&&dot===badge.firstElementChild&&badge===bell.querySelector('.quick-unread'),
                parent:[b.x,b.y,b.width,b.height],box:[r.width,r.height],textWidth:t.width,
                textOffset:t.y+t.height/2-r.y-r.height/2,
                motion:badge.getAnimations({subtree:true}).map(a=>[a.animationName||a.transitionProperty,a.effect.getTiming().duration])});
            raf=requestAnimationFrame(observe);
        };
        observe();
        // An actual detail replaces onboarding. Test its pinned badge through
        // the account controller first, without detaching its owning page.
        const menu=document.querySelector('.obm-brand').__orderAccountMenu;
        const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
        const nextFrame=()=>new Promise(requestAnimationFrame);
        async function change(count){
            menu.setUnread(count);
            const label=count>99?'99+':String(count),deadline=performance.now()+2000;
            // Interrupt only after the browser has actually started the pop.
            do {await nextFrame();}
            while(!reduced&&!starts.includes(label)&&performance.now()<deadline);
        }
        await change(101);
        const initialLabel=dot.firstChild;
        menu.setUnread(100);
        if(dot.textContent!=='99+'||dot.firstChild!==initialLabel)throw Error('The equal capped label was replaced');
        await nextFrame();
        await change(99);
        await change(98);
        await Promise.allSettled(badge.getAnimations({subtree:true}).map(a=>a.finished));
        await nextFrame();
        cancelAnimationFrame(raf);
        badge.removeEventListener('animationstart',recordStart);
        return {samples,starts,clicks};
    }''')
    # Use the live preview and full list to verify actual read requests, the
    # newly mounted document-level bell, and the return path from each detail.
    frame_click(page, bell)
    frame_click(page, frame.get_by_role('button', name='계란 시세', exact=True))
    open_market_notifications(page, frame)
    expect(dot).to_have_text('99+')
    preview = frame.locator('.obm-panel [data-obm-page="notifications"]')
    board = frame.locator('#order-app-page .research-notifications')
    for remaining, label in [(100, '99+'), (99, '99'), (98, '98')]:
        row = (preview if remaining == 100 else board).locator('[data-notification-id][data-read=false]').first
        opened_id = row.get_attribute('data-notification-id')
        if remaining == 98:
            row.press('Enter')
        else:
            frame_click(page, row)
        record = board.locator('[data-notification-detail]')
        expect(record).to_have_attribute('data-notification-detail', opened_id)
        expect(record).not_to_have_attribute('aria-busy', 'true')
        expect(dot).to_have_text(label)
        assert record.evaluate("()=>ORDER_APP_ADAPTER.fixture.inspect().data.notifications.filter(n=>!n.readAt).length") == remaining
        back = board.locator('[data-action=research-notification-back]')
        if remaining == 99:
            back.press('Enter')
        else:
            frame_click(page, back)
        expect(board.locator(f'[data-notification-id="{opened_id}"]')).to_have_attribute('data-read', 'true')
    report = probe.json_value()
    probe.dispose()
    report['reduced'] = reduced
    samples = report['samples']
    output = ROOT / 'artifacts/qa-mvp'
    output.mkdir(parents=True, exist_ok=True)
    (output / f'unread-number-390-{"reduced" if reduced else "normal"}.json').write_text(json.dumps(report))
    assert all(s['same'] and s['parent'] == samples[0]['parent'] for s in samples), 'The parent bell moved or the pinned badge was replaced'
    for label in ('99+', '99', '98'):
        frames = [s for s in samples if s['label'] == label]
        assert frames, label
        if reduced:
            assert all(not s['motion'] and s['opacity'] == 1 for s in frames), label
        else:
            observed = {tuple(a) for s in frames for a in s['motion']}
            assert {('t-badge-slide-in', 260), ('transform', 500), ('filter', 500), ('opacity', 400)} <= observed, (label, observed)
            assert any(s['opacity'] < 1 for s in frames), label
        assert all(abs(s['box'][0]-s['box'][1]) < .01 and s['textWidth'] <= s['box'][0]+.1
                   and abs(s['textOffset']) <= 1 for s in frames), label
    assert len(report['clicks']) >= 8 and all(report['clicks']), report['clicks']
    assert report['starts'] == ([] if reduced else ['99+', '99', '98']), report['starts']
    if not reduced:
        previous = [s for s in samples if s['label'] == '99'][-1]
        assert previous['motion'], 'The next count must interrupt the previous number transition'
    assert samples[-1]['box'] == [20, 20] and samples[-1]['opacity'] == 1, samples[-1]
    print('PASS native bell unread number through capped, equal and two-digit counts; reduced:', reduced)


def check_notification_pin(page, screens):
    frame = screens.screen('onboarding', 'member-1')
    typography = current_wordmark_typography(frame)
    bell, panel = frame.locator('[data-action=quick]'), frame.locator('.obm-panel')
    expect(bell).to_be_enabled()
    expect(frame.locator('.ob-quick>button')).to_have_count(1)
    expect(frame.locator('[data-product-gooey]')).to_have_count(1)
    expect(frame.locator('.pm-gooey-trigger')).to_have_count(1)
    expect(frame.locator('.pm-gooey-label')).to_have_count(0)
    actions=frame.locator('.pm-gooey-action')
    expect(actions).to_have_count(3)
    assert actions.evaluate_all('(els)=>els.map(el=>el.getAttribute("aria-label"))')==['오더 패스','계란 시세','주문']
    assert actions.evaluate_all('(els)=>els.every(el=>!el.innerText.trim()&&el.querySelector("svg"))')
    glyph = actions.nth(1).locator('svg.ob-market-notice-icon')
    expect(glyph).to_have_attribute('viewBox', '0 0 24 24')
    for part in ('path[data-shape="egg"]', 'path[data-currency="KRW"]', 'path[data-shape="price-trend"]'):
        expect(glyph.locator(part)).to_have_count(1)
    # Check actual SVG paint after the product button rules have cascaded.
    white = 'rgb(255, 255, 255)'
    dial, hover = 'rgb(25, 38, 56)', 'rgb(52, 71, 95)'
    expect(bell.locator('.ob-notice-icon')).to_have_css('stroke', white)
    expect(bell.locator('svg.ob-notice-icon path').first).to_have_attribute('d','M10.268 21a2 2 0 0 0 3.464 0')
    expect(bell.locator('[data-order-pass-icon]')).to_have_count(0)
    expect(actions.nth(0).locator('[data-order-pass-icon]')).to_have_count(1)
    circles = frame.locator('.pm-gooey-surface circle')
    expect(circles).to_have_count(4)
    page.mouse.move(0,0)
    for circle in circles.all():
        expect(circle).to_have_css('fill', dial)
    # Removing this edge moves the badge by one pixel in both directions.
    expect(bell).to_have_css('border-top-width', '1px')
    expect(bell).to_have_css('border-right-width', '1px')
    badge = bell.locator('.t-badge-dot')
    expect(badge).to_have_css('color', white)
    expect(badge).to_have_css('background-color', 'rgb(191, 46, 67)')
    bell.evaluate('el=>window.__gooeyOriginalBell=el')
    unread=bell.locator('.quick-unread').text_content()
    pager=frame.locator('.ob-pages')
    def pager_position():
        return pager.evaluate('el=>{const r=el.getBoundingClientRect();return [r.x+scrollX,r.y+scrollY,r.width,r.height]}')
    def slide_geometry():
        return frame.locator('.ob-illustration, .ob-art, .ob-art-caption').evaluate_all("""nodes=>nodes.map(n=>{
          const r=n.getBoundingClientRect();return [r.x+scrollX,r.y+scrollY,r.width,r.height,getComputedStyle(n).opacity];
        })""")
    expect(frame.locator('.ob-art').first).to_be_visible()
    before_slide=slide_geometry()
    before_pager=pager_position()
    frame_click(page, bell)
    expect(bell).to_have_attribute('aria-expanded','true')
    expect(panel).to_be_hidden()
    for icon in actions.locator('svg').all():
        expect(icon).to_have_css('stroke', white)
    fan=[(-83.14,-48),(-48,-83.14),(0,-96)]
    for index,(dx,dy) in enumerate(fan):
        expect(actions.nth(index)).to_have_css('transform',f'matrix(1, 0, 0, 1, {dx}, {dy})')
    assert pager_position()==before_pager
    assert slide_geometry()==before_slide
    assert actions.evaluate_all("""nodes=>nodes.every(n=>{
      const r=n.getBoundingClientRect();return n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    })""")
    if bell.evaluate("()=>matchMedia('(hover:hover) and (pointer:fine)').matches"):
        for index,control in enumerate([bell,*actions.all()]):
            page.mouse.move(*frame_pointer_position(page,control))
            for i,circle in enumerate(circles.all()):
                expect(circle).to_have_css('fill',hover if i==index else dial)
            page.mouse.down()
            try:
                for i,circle in enumerate(circles.all()):
                    expect(circle).to_have_css('fill','rgb(13, 21, 34)' if i==index else dial)
                # Release outside the hit area without opening the selected action.
                page.mouse.move(0,0)
            finally:
                page.mouse.up()
            expect(bell).to_have_attribute('aria-expanded','true')
            for circle in circles.all():
                expect(circle).to_have_css('fill',dial)
        page.mouse.move(0,0)
    geometry=bell.evaluate('''el=>{
      const rect=n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,cx:r.x+r.width/2,cy:r.y+r.height/2};};
      return {width:innerWidth,bell:rect(el),actions:[...el.parentElement.querySelectorAll('.pm-gooey-action')].map(n=>({...rect(n),label:n.getAttribute('aria-label'),text:n.innerText}))};
    }''')
    for action,expected in zip(geometry['actions'],fan):
        assert abs(action['width']-44)<.001 and abs(action['height']-44)<.001,geometry
        assert abs(action['cx']-geometry['bell']['cx']-expected[0])<.1,geometry
        assert abs(action['cy']-geometry['bell']['cy']-expected[1])<.1,geometry
        assert 0<=action['x'] and action['x']+action['width']<=geometry['width'],geometry
    out=ROOT/'artifacts/motion21/gooey-product'
    out.mkdir(parents=True,exist_ok=True)
    page.screenshot(path=str(out/f'gooey-open-{geometry["width"]}.png'))
    (out/f'gooey-geometry-{geometry["width"]}.json').write_text(json.dumps(geometry,ensure_ascii=False,indent=2)+'\n')
    before_cart=frame.locator('#order-single').evaluate('()=>window.ORDER_APP_ADAPTER.fixture.inspect()')
    frame_click(page,actions.nth(2))
    popup=frame.locator('#pass-order-dialog')
    expect(popup.locator('[data-add]')).to_be_visible()
    frame_click(page,popup.locator('[data-add]'))
    expect(popup.locator('[data-count]')).to_have_text('30판')
    frame_click(page,popup.locator('[data-plus]'))
    expect(popup.locator('[data-count]')).to_have_text('31판')
    frame_click(page,popup.locator('[data-action]'))
    expect(popup.locator('[data-total]')).to_have_text('186,000원')
    # The independent fixture test confirms submission. Leave this shared QA
    # session's order collection untouched for its existing pass-deck checks.
    frame_click(page,popup.locator('[data-close]'))
    after_cart=frame.locator('#order-single').evaluate('()=>window.ORDER_APP_ADAPTER.fixture.inspect()')
    assert after_cart['data']==before_cart['data'], 'Previewing and cancelling the cart must preserve the ledger'
    cart_posts=[call['path'] for call in after_cart['calls'][len(before_cart['calls']):] if call['method']=='POST']
    assert cart_posts and set(cart_posts)=={'/purchase-quote'}, cart_posts
    expect(bell).to_be_focused()
    frame_click(page,bell)
    frame_click(page,actions.nth(0))
    expect(panel).to_be_visible()
    expect(frame.locator('[data-product-gooey]')).to_have_js_property('inert',True)
    pass_panel=panel.locator('[data-obm-page="manage.research.passes.grid"]')
    expect(pass_panel.locator('.obm-heading')).to_have_text('오더 패스')
    pass_scene=pass_panel.locator('.research-scene-panel')
    expect(pass_scene).to_have_attribute('data-research-scene-connection','connected')
    expect(pass_scene).to_have_attribute('data-pass-data-state','ready')
    # The research renderer now uses the controlled purchase/workspace response,
    # rather than the four historical artwork samples. Check the exact current
    # fixture identities before exercising the same native deck controls.
    expected_pass_ids={'qa-order-cash','qa-order-paid','qa-order-shipped',
                       'qa-order-card','qa-order-campaign','quote:qa-existing-quote'}
    pass_cards=pass_panel.locator('.pass-stage [data-pass-id]')
    expect(pass_cards).to_have_count(len(expected_pass_ids))
    assert set(pass_cards.evaluate_all('(cards)=>cards.map(card=>card.dataset.passId)'))==expected_pass_ids
    expect(pass_panel.locator('.pass-stage [data-pass-id]').first).to_be_visible()
    expect(pass_panel.locator('[data-open-quote-draft]')).to_have_count(0)
    wait_review_session(page,'passes','grid')
    sort_trigger=pass_panel.get_by_role('combobox',name='오더 패스 정렬: 최근 날짜순')
    frame_click(page,sort_trigger)
    # A body-portalled menu sits behind this top-layer account popover.
    sort_list=panel.get_by_role('listbox',name='오더 패스 정렬')
    expect(sort_list).to_be_visible()
    frame_click(page,sort_list.get_by_role('option',name='이전 날짜순'))
    expect(sort_list).to_be_hidden()
    expect(pass_panel.get_by_role('combobox',name='오더 패스 정렬: 이전 날짜순')).to_be_focused()
    frame_click(page,pass_panel.locator('[data-view="deck"]'))
    expect(pass_panel.locator('[data-view="deck"]')).to_have_attribute('aria-pressed','true')
    frame_click(page,pass_panel.locator('[data-action="deck-next"]'))
    expect(pass_panel.locator('.deck-position')).to_have_text(f'2 / {len(expected_pass_ids)}')
    expect(bell).to_have_attribute('aria-expanded','false')
    expect(panel.locator('[data-product-gooey]')).to_have_count(0)
    expect(frame.locator('[data-product-gooey]')).to_have_count(1)
    panel.locator('.obm-heading').press('Escape')
    expect(panel).to_be_hidden()
    wait_review_session(page,'onboarding','member-1')
    expect(bell).to_be_visible()
    expect(bell).to_be_focused()
    assert bell.evaluate('el=>el===window.__gooeyOriginalBell')
    assert bell.locator('.quick-unread').text_content()==unread
    frame_click(page,bell)
    frame_click(page,actions.nth(1))
    open_market_notifications(page, frame)
    expect(panel).to_be_visible()
    notice = panel.locator('button[data-action="research-open-notification"][data-notification-id="qa-notice-1"]')
    expect(notice).to_be_visible()
    expect(notice).to_have_attribute('data-read','false')
    snapshot = frame.locator('#order-single').evaluate('()=>window.ORDER_APP_ADAPTER.fixture.inspect()')
    envelope = pick_panel_point(page, frame, notice, '#r3-panel-state-account-notifications', native_popover=True, horizontal_fraction=.02)
    after = frame.locator('#order-single').evaluate('()=>window.ORDER_APP_ADAPTER.fixture.inspect()')
    assert after['data']['notifications'] == snapshot['data']['notifications'], 'Selecting the notification location must not open or mark it read'
    assert not any(call['method'] == 'POST' for call in after['calls'][len(after_cart['calls']):]), after['calls']
    expect(notice).to_have_attribute('data-read','false')
    expect(panel.locator('[data-notification-detail]')).to_have_count(0)
    panel.locator('.obm-heading').press('Escape')
    expect(panel).to_be_hidden()
    wait_review_session(page,'onboarding','member-1')
    frame_click(page,bell)
    frame_click(page,actions.nth(1))
    open_market_notifications(page, frame)
    restore_panel_point(page, envelope)
    expect(notice).to_be_focused()
    expect(notice).to_have_attribute('data-read','false')
    assert frame_identity(notice) == envelope['payload']['id']
    restored = frame.locator('#order-single').evaluate('()=>window.ORDER_APP_ADAPTER.fixture.inspect()')
    assert restored['data']['notifications'] == snapshot['data']['notifications']
    assert not any(call['method'] == 'POST' for call in restored['calls'][len(after_cart['calls']):]), restored['calls']
    panel.locator('.obm-heading').press('Escape')
    expect(panel).to_be_hidden()
    print('PASS three radial actions, purchase preview, real Order Pass and notification panels, pin restore and zero mutation')
    return typography


def check_archived_entry(page, origin):
    old_hash = "bf83c284c019ab7306cb6ca2c75f7344e50e3dae825b414f26d776b02c5de68c"
    # The private release has an existing 320px email review anchor on this exact document.
    query = {"view":"qa-lab","screen":"login/empty/email","width":320,
             "version":"recorded","artifactHash":old_hash}
    page.goto(origin + "/ia?" + urlencode(query))
    frame = page.frame_locator("#frame")
    frame.locator("#r3-veil").wait_for(state="attached")
    expect(page.locator("#version")).to_have_value("prior-r3")
    expect(page.locator("#version-mark")).to_have_text("이전 R3 검토판")
    for selector in ("#new","#general","#link-figma"):
        expect(page.locator(selector)).to_be_disabled()
    assert len(frame.locator('[data-action^="social-"] img').all()) == 0
    assert parse_qs(urlsplit(page.url).query)["artifactHash"] == [old_hash]
    page.reload()
    frame.locator("#r3-veil").wait_for(state="attached")
    expect(page.locator("#version")).to_have_value("prior-r3")
    query.pop("version"); query.pop("artifactHash")
    page.goto(origin + "/ia?" + urlencode(query))
    frame.locator("#r3-veil").wait_for(state="attached")
    expect(frame.locator('[data-action^="social-"] img')).to_have_count(3)
    expect(page.locator("#version")).to_have_value("current")
    print("PASS retained 320px prior email review, exact hash and reload; today's same email frame contains three native provider assets")


def check_direct_company_state(page, screens, width):
    # Choosing the company state directly must carry the same guest identity as
    # its authored header, rather than moving an authenticated mark into signup.
    frame = screens.screen('onboarding', 'company')
    expect(frame.locator('.ob.guest.footer-open')).to_be_visible()
    modal = frame.get_by_role('dialog', name='사업자 정보')
    expect(modal).to_be_visible()
    expect(frame.locator('.ob-stage')).to_have_js_property('inert', True)
    expect(frame.locator('#order-app-header .obm-brand')).to_have_attribute('data-authenticated', 'false')
    geometry = frame.locator('#order-app-header').evaluate("""async header=>{
        await document.fonts.ready;
        const rect=selector=>{const r=header.querySelector(selector).getBoundingClientRect();
            return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
        return {authenticated:window.ORDER_APP_ADAPTER.fixture.inspect().controls.authenticated,
            word:rect('.brand-word'),mark:rect('.obm-trigger svg'),signup:rect('[data-app-auth]')};
    }""")
    assert geometry['authenticated'] is False, geometry
    assert all(geometry[key]['width'] > 0 and geometry[key]['height'] > 0 for key in ('word', 'mark', 'signup')), geometry
    assert max(geometry['word']['right'], geometry['mark']['right']) < geometry['signup']['left'], geometry
    out = ROOT / 'artifacts' / 'qa-mvp'
    out.mkdir(parents=True, exist_ok=True)
    page.screenshot(path=str(out / f'company-direct-{width}.png'))
    modal.locator('[data-company-close]').press('Escape')
    expect(modal).to_be_hidden()
    expect(frame.locator('.ob-stage')).to_have_js_property('inert', False)
    expect(frame.locator('#order-app-header .obm-brand')).to_have_attribute('data-authenticated', 'false')
    return geometry


def check(page, origin, width):
    review_writes = []
    def record_write(request):
        if '/r3-qa/records' in request.url and request.method not in ('GET','HEAD'):
            review_writes.append({'method':request.method,'url':request.url})
    page.on('request', record_write)
    screens = ReviewScreens(page, origin, width)
    frame = screens.screen("onboarding", "guest-2")
    guest_typography = current_wordmark_typography(frame)
    illustration = frame.locator(".ob-art")
    expect(illustration).to_have_js_property("naturalWidth", 861)
    expect(illustration).to_have_js_property("naturalHeight", 689)
    expect(frame.get_by_role("button",name="회원가입")).to_be_visible()
    expect(frame.locator(".ob-pages [aria-current]")).to_have_attribute("data-mf-intro","2")

    check_auth_overlay(page, frame)
    drag_intro(page, frame, forward=False, expected_step=1)
    expect(frame.locator(".ob-art")).to_have_js_property("naturalWidth", 287)
    drag_intro(page, frame, forward=True, expected_step=2)
    expect(frame.locator(".ob-art")).to_have_js_property("naturalWidth", 861)
    frame_click(page, frame.get_by_role("button",name="소개 3페이지"))
    expect(frame.locator(".ob.guest")).to_have_attribute("data-intro-step","3")
    expect(frame.locator(".ob-art")).to_have_js_property("naturalWidth", 861)
    expect(frame.locator(".ob-art-caption")).to_have_count(0)
    frame.locator(".ob-main").press("ArrowRight")
    expect(frame.locator(".ob.guest")).to_have_attribute("data-intro-step","4")
    expect(frame.locator(".ob-art")).to_have_count(0)
    expect(frame.locator(".ob-pages [aria-current]")).to_have_attribute("data-mf-intro","4")
    expect(frame.locator(".ob-mode-grid small")).to_have_count(0)
    box = frame.locator(".ob-mode-grid button").first.bounding_box()
    assert box and abs(box["width"]-box["height"]) < 1.1, box
    company_geometry = check_direct_company_state(page, screens, width)

    # Keep the old quick-menu and sample notification behavior tied to its
    # immutable source. The current account menu is checked on a real document.
    archived = ArchivedBrandScreens(page, origin, width)
    frame = archived.screen("onboarding", "member-1")
    frame_click(page, frame.get_by_role("button",name="알림과 빠른 메뉴"))
    expect(frame.get_by_role("button",name="오더패스")).to_be_visible()
    frame.get_by_role("button",name="알림과 빠른 메뉴").press("Escape")
    expect(frame.get_by_role("button",name="오더패스")).to_be_hidden()
    profile = archived.screen("profile", "notification")
    archived.notices()
    for label in ("소식", "혜택"):
        toggle = profile.get_by_role("switch",name=label)
        old = toggle.get_attribute("aria-checked")
        frame_click(page, toggle)
        expect(toggle).to_have_attribute("aria-checked","false" if old=="true" else "true")
    expect(profile.locator(".terms-reading")).to_have_count(0)

    check_current_brand_menu(page, origin, "onboarding", "member-1")
    screens = ReviewScreens(page, origin, width)
    member_typography = check_notification_pin(page, screens)

    frame = screens.screen("onboarding", "member-4")
    expect(frame.locator(".ob-pages")).to_have_count(0)
    expect(frame.locator(".ob-tasks button")).to_have_count(0)
    expect(frame.locator(".ob-mode-grid button")).to_have_count(2)

    frame_click(page, frame.get_by_role("button",name="사업자 정보",exact=True))
    modal = frame.get_by_role("dialog",name="사업자 정보")
    expect(modal).to_be_visible()
    expect(frame.locator(".ob-stage")).to_have_js_property("inert",True)
    expect(modal.get_by_text("Cloudflare")).to_be_visible()
    frame_click(page, modal.get_by_role("button",name="배송·취소·환불"))
    expect(modal.get_by_role("button",name="문의하기")).to_be_visible()
    modal.get_by_role("button",name="문의하기").press("Escape")
    expect(modal).to_be_hidden()
    expect(frame.get_by_role("button",name="사업자 정보",exact=True)).to_be_focused()
    # The real onboarding CTA enters the same staging app. The regular original
    # remains a separate explicit comparison link, never the working journey.
    frame.locator('#order-single').evaluate("root=>window.__quoteEntry={root,header:document.getElementById('order-app-header'),app:window.ORDER_RESEARCH_APP,document}")
    windows=len(page.context.pages)
    navigations=[]
    on_navigation=lambda request: navigations.append(request.url) if request.is_navigation_request() and request.resource_type=='document' else None
    page.on('request',on_navigation)
    try:
        frame_click(page,frame.get_by_role('button',name='상세 견적',exact=True))
        wait_review_session(page,'q1')
        frame.locator('#order-app-quote').wait_for(state='visible')
        assert frame.locator('#order-single').evaluate("""root=>{
            const before=window.__quoteEntry,route=window.ORDER_RESEARCH_APP.snapshot().route;
            return before.root===root&&before.header===document.getElementById('order-app-header')&&
                before.app===window.ORDER_RESEARCH_APP&&before.document===document&&route.mode==='detailed';
        }"""), 'The detailed CTA must retain one app, header and document'
        assert len(page.context.pages)==windows and not navigations,navigations
    finally:
        page.remove_listener('request',on_navigation)
    target_url = urlsplit(page.url)
    assert target_url.netloc == urlsplit(origin).netloc and target_url.path == "/ia"
    assert parse_qs(target_url.query)['view'] == ['qa-lab']
    page.remove_listener('request', record_write)
    assert not review_writes, review_writes
    print(json.dumps({"width":width,"originalArtWidth":287,"authReturn":"guest-2","memberProduct":"same staging app / detailed quote",
                      "oldQuickMenu":"exact brand-history replay","currentBrand":"authenticated three-root menu",
                      "authOverlay":"same introduction, Escape/scrim/drag close","horizontalDrag":"2→1→2",
                      "wordTypography":{"guest":guest_typography,"member":member_typography},
                      "directCompanyHeader":company_geometry,
                      "panelPins":"auth email + real notification open control; restore without reading or comment save","reviewWrites":0}))


def capture_member_artboards(page, origin):
    """Capture the same 375 × 828 CSS viewport as the three preserved Figma artboards."""
    output = ROOT / 'artifacts' / 'qa-mvp'
    output.mkdir(parents=True, exist_ok=True)
    artboard = page.context.new_page()
    try:
        artboard.set_viewport_size({'width': 375, 'height': 828})
        for step in (2, 3, 4):
            state = f'member-{step}'
            query = urlencode({'id': f'onboarding/{state}/email', 'width': 375, 'version': 'current'})
            artifact = page.evaluate("""async path => {
                const response = await fetch(path, {credentials: 'same-origin'});
                if (!response.ok) throw Error('Artboard lookup failed: ' + response.status);
                return response.json();
            }""", '/api/ia/r3-qa/artifact?' + query)
            assert artifact['source']['kind'] == 'research-application'
            application = artifact['application']
            artboard.goto(origin + application['url'])
            expect(artboard.locator('html')).to_have_attribute('data-product-build', application['build'])
            scene = artboard.locator('.ob.member')
            expect(scene).to_have_attribute('data-intro-step', str(step))
            if step in (1, 2, 3):
                expect(scene.locator('.ob-art')).to_have_js_property('naturalWidth', 287 if step == 1 else 861)
            if step < 4:
                expect(scene.locator('.ob-pages [aria-current]')).to_have_attribute('data-mf-intro', str(step))
            else:
                expect(scene.locator('.ob-pages')).to_have_count(0)
                expect(scene.locator('.ob-mode-grid button')).to_have_count(2)
            artboard.evaluate('document.fonts.ready')
            artboard.screenshot(path=str(output / f'reference-{state}-375x828.png'))
    finally:
        artboard.close()


def main():
    host=subprocess.Popen(["node","tests/r3-browser-host.mjs"],cwd=ROOT,stdout=subprocess.PIPE,text=True)
    try:
        fixture=json.loads(host.stdout.readline())
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.environ.get("R3_BROWSER_BINARY") or shutil.which("chromium"))
            focused_auth = os.environ.get('R3_AUTH_TRANSITION_ONLY') == '1'
            for width in ((390,) if focused_auth else (320,375,390,1440)):
                context=browser.new_context(viewport={"width":width,"height":844},reduced_motion="reduce")
                page=context.new_page()
                page.goto(fixture["url"]+"/ia?view=qa-lab&screen=login%2Fempty%2Femail")
                page.locator("input[name=email]").fill(fixture["email"])
                page.locator("input[name=password]").fill(fixture["pass"])
                page.locator("button[type=submit]").click()
                page.wait_for_url("**/ia?view=qa-lab**")
                if width == 390:
                    page.emulate_media(reduced_motion="no-preference")
                    if not focused_auth:
                        for reduced_badge in (False, True):
                            badge_page = context.new_page()
                            try:
                                check_unread_number_changes(badge_page, fixture["url"], reduced_badge)
                            finally:
                                badge_page.close()
                        page.emulate_media(reduced_motion="no-preference")
                        check_auth_overlay_motion(page,fixture["url"],width)
                    check_auth_overlay_internal_transition(page,fixture["url"],width)
                    if not focused_auth:
                        check_guest_intro(browser, fixture["url"], context.storage_state())
                    context.close()
                    continue
                if width == 320:
                    check_archived_entry(page,fixture["url"])
                check(page,fixture["url"],width)
                if width == 375:
                    capture_member_artboards(page, fixture["url"])
                    page.emulate_media(reduced_motion="no-preference")
                    check_auth_overlay_motion(page,fixture["url"],width)
                    check_auth_motion(page,fixture["url"],width)
                context.close()
            browser.close()
    finally:
        host.terminate()
        host.wait(timeout=5)


if __name__ == "__main__":
    main()
