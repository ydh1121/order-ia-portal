"""Exercise the pointer and keyboard entry points in the authenticated catalog."""
import json
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import expect
from r3_feedback_browser_support import ReviewScreens, frame_click, frame_pointer_position


def capture_password_meter(page, meter, path):
    # The review canvas scales the iframe. Capture the top-level pixels of the
    # visible meter using the same verified hit point as physical pointer tests.
    midpoint = frame_pointer_position(page, meter)
    area = meter.evaluate("""el=>{
        const box=el.getBoundingClientRect();
        return {width:box.width,height:box.height};
    }""")
    clip = page.locator("#frame").evaluate("""(frame,{midpoint,area})=>{
        const box=frame.getBoundingClientRect();
        const width=area.width*box.width/frame.offsetWidth;
        const height=area.height*box.height/frame.offsetHeight;
        const left=Math.max(0,Math.floor(midpoint[0]-width/2));
        const top=Math.max(0,Math.floor(midpoint[1]-height/2));
        return {x:left+scrollX,y:top+scrollY,
                width:Math.min(innerWidth,Math.ceil(midpoint[0]+width/2))-left,
                height:Math.min(innerHeight,Math.ceil(midpoint[1]+height/2))-top};
    }""", {"midpoint": midpoint, "area": area})
    page.screenshot(path=str(path), clip=clip, animations="allow")


def check_email_message(page, screens):
    frame = screens.screen("login", "filled")
    email = frame.locator("[name=email]")
    password = frame.locator("[name=password]")
    submit = frame.locator("[data-action=submit-login]")
    email.evaluate("""el=>{
        window.__emailTyping=[];
        el.addEventListener('input',event=>window.__emailTyping.push({trusted:event.isTrusted,type:event.inputType}));
    }""")
    frame_click(page, email)
    page.keyboard.press("Control+A")
    page.keyboard.type("invalid-email.order.ooo", delay=12)
    frame_click(page, password)
    page.keyboard.press("Control+A")
    page.keyboard.type("NativeOnly!2026", delay=8)
    expect(email).to_have_value("invalid-email.order.ooo")
    expect(password).to_have_value("NativeOnly!2026")
    # Settle the scaled submit position before arming a frame-by-frame observer.
    # Its 5000ms message must be captured even if the click receipt is delayed.
    frame_pointer_position(page, submit)
    email.evaluate("""input=>{
        const field=input.closest('.field'),display=field.querySelector('.inline-field-state');
        if(!display)throw Error('The shared inline message hook is missing');
        const submit=document.querySelector('[data-action=submit-login]'),password=document.querySelector('[name=password]');
        const emailController=window.OrderEmailUI?.instance(input),syntax=window.OrderEmail?.parse(input.value);
        if(!emailController||input.type!=='text'||input.inputMode!=='email'||syntax?.valid!==false)
            throw Error('The original regular email editor and parser are not connected');
        const fixture=window.ORDER_APP_ADAPTER?.fixture,fixtureBefore=fixture?.inspect();
        if(!fixtureBefore)throw Error('The canonical QA fixture inspector is missing');
        const fixtureData=JSON.stringify(fixtureBefore.data),mutations=snapshot=>snapshot.calls.filter(call=>!['GET','HEAD','OPTIONS'].includes(call.method)).length;
        const controller=new AbortController(),armed=performance.now();
        const state=window.__emailMessage={armed,clickedAt:null,trustedClick:false,done:false,error:null,samples:[],
            before:{value:input.value,placeholder:input.placeholder,type:input.type,start:input.selectionStart,end:input.selectionEnd},
            typing:window.__emailTyping,firstVisible:null,hiddenAt:null};
        submit.addEventListener('click',event=>{state.clickedAt=performance.now();state.trustedClick=event.isTrusted;},{capture:true,signal:controller.signal});
        const transparent=color=>color==='transparent'||/^rgba\\([^)]*,\\s*0(?:\\.0+)?\\)$/.test(color);
        function sample(now){
            const cs=getComputedStyle(input),shown=getComputedStyle(display),box=display.getBoundingClientRect();
            const visible=field.classList.contains('shows-message')&&shown.display!=='none'&&shown.visibility!=='hidden'&&Number(shown.opacity)>0&&box.width>0&&box.height>0;
            if(state.clickedAt!==null){
                if(visible&&state.firstVisible===null)state.firstVisible=now-state.clickedAt;
                if(!visible&&state.firstVisible!==null&&state.hiddenAt===null)state.hiddenAt=now-state.clickedAt;
                state.samples.push({at:now-state.clickedAt,visible,message:display.textContent,value:input.value,
                    sameInput:document.querySelector('[name=email]')===input,invalid:input.getAttribute('aria-invalid'),
                    focused:document.activeElement===input,textHidden:transparent(cs.webkitTextFillColor),
                    passwordPreserved:password.value==='NativeOnly!2026'});
            }
            if(state.hiddenAt!==null&&now-state.clickedAt>=state.hiddenAt+100){
                const fixtureAfter=fixture.inspect();
                state.fixture={dataUnchanged:JSON.stringify(fixtureAfter.data)===fixtureData,
                    authenticatedUnchanged:fixtureAfter.controls.authenticated===fixtureBefore.controls.authenticated,
                    mutationCalls:mutations(fixtureAfter)-mutations(fixtureBefore),operations:fixtureAfter.operations.length-fixtureBefore.operations.length};
                state.after={value:input.value,placeholder:input.placeholder,type:input.type,start:input.selectionStart,end:input.selectionEnd,
                    sameInput:document.querySelector('[name=email]')===input,focused:document.activeElement===input,
                    invalid:input.getAttribute('aria-invalid'),messageHidden:!visible,textHidden:transparent(cs.webkitTextFillColor),
                    sameController:window.OrderEmailUI.instance(input)===emailController,
                    syntaxValid:window.OrderEmail.parse(input.value).valid,inputMode:input.inputMode};
                state.done=true;controller.abort();return;
            }
            if(now-armed>8500){state.error='Shared email message did not visibly appear and restore';state.done=true;controller.abort();return;}
            requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
    }""")
    writes = []
    def observe_request(request):
        if request.method not in ("GET", "HEAD", "OPTIONS"):
            writes.append({"method": request.method, "path": urlsplit(request.url).path})
    page.on("request", observe_request)
    try:
        frame_click(page, submit)
        receipt = email.evaluate("""el=>new Promise(resolve=>{
            function read(){if(window.__emailMessage.done)resolve(window.__emailMessage);else requestAnimationFrame(read);}read();
        })""")
    finally:
        page.remove_listener("request", observe_request)
    assert receipt["error"] is None and receipt["trustedClick"], receipt
    assert receipt["typing"] and all(event["trusted"] for event in receipt["typing"]), receipt
    visible = [sample for sample in receipt["samples"] if sample["visible"]]
    assert len(visible) >= 3 and all(sample["message"] == "이메일 양식을 확인해 주세요" and sample["textHidden"] for sample in visible), receipt
    assert 4950 <= receipt["hiddenAt"] <= 5900, receipt
    assert all(sample["sameInput"] and sample["value"] == "invalid-email.order.ooo" and sample["passwordPreserved"] for sample in receipt["samples"]), receipt
    after = receipt["after"]
    assert after["sameInput"] and after["focused"] and after["messageHidden"] and not after["textHidden"], receipt
    assert after["invalid"] == "true" and after["type"] == receipt["before"]["type"] == "text", receipt
    assert after["sameController"] and not after["syntaxValid"] and after["inputMode"] == "email", receipt
    assert (after["value"], after["placeholder"], after["start"], after["end"]) == tuple(receipt["before"][key] for key in ("value", "placeholder", "start", "end")), receipt
    assert receipt["fixture"] == {"dataUnchanged": True, "authenticatedUnchanged": True, "mutationCalls": 0, "operations": 0}, receipt
    assert writes == [], writes
    expect(email).to_have_value("invalid-email.order.ooo")
    expect(email).to_have_attribute("aria-invalid", "true")
    expect(email).to_be_focused()
    message = frame.locator(".field").filter(has=email).locator(".inline-field-state")
    expect(message).to_have_count(1)
    expect(message).to_be_hidden()
    receipt["mutationRequests"] = writes
    return receipt


def check_mode_paint(button, *, simple, hovered, card=True):
    """Outlined actions tint the text, outline and icon together without filling the button."""
    white, blue, hover = "rgb(255, 255, 255)", "rgb(49, 93, 230)", "rgb(40, 79, 189)"
    accent = hover if hovered else blue
    ink = accent if simple else white
    expect(button).to_have_css("background-color", white if simple else accent)
    expect(button.locator(":scope > span")).to_have_css("color", ink)
    if simple:
        expect(button).to_have_css("border-top-color", accent)
    if card:
        expect(button.locator("[data-intro-icon]")).to_have_css("stroke", ink)


def check_guest_cards(page, screens):
    frame = screens.screen("onboarding", "guest-4")
    cards = frame.locator(".ob-mode.card")
    expect(cards).to_have_count(2)
    expect(frame.locator(".ob-mode-grid small")).to_have_count(0)
    receipts = []
    for index in range(2):
        card = cards.nth(index)
        # Both choices are actionable. The detailed route first opens login.
        expect(card).to_be_enabled()
        expect(card).to_have_css("cursor", "pointer")
        x, y = frame_pointer_position(page, frame.locator("#order-app-header"))
        page.mouse.move(x, y)
        expect(card).to_have_attribute("data-mf-go", "simple-r3/" if index == 0 else "login/empty")
        check_mode_paint(card, simple=index == 0, hovered=False)
        size = card.evaluate("el=>({width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height})")
        points = [frame_pointer_position(page, card, {"x": size["width"] * x, "y": size["height"] * y})
                  for x, y in ((.2, .25), (.8, .75), (.2, .75))]
        card.evaluate("""card=>{
            const icon=card.querySelector('[data-intro-icon]'),lens=icon?.querySelector('[data-icon-lens]');
            if(!icon||!lens)throw Error('The original introductory icon is missing');
            const label=card.querySelector('[data-magnetic-label]')||card.querySelector(':scope > span');
            const nodes={card,surface:card.querySelector('[data-magnetic-material]')||card,label,icon};
            const box=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};};
            const before=Object.fromEntries(Object.entries(nodes).map(([name,el])=>[name,box(el)]));
            const controller=new AbortController(),armed=performance.now();
            const state=window.__guestCard={icon:icon.dataset.introIcon,firstPointer:null,done:false,moves:[],
                magneticOwner:card.hasAttribute('data-magnetic-action'),magneticChildren:card.querySelectorAll('[data-magnetic-material],[data-magnetic-label]').length,
                reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,maxDelta:{card:0,surface:0,label:0,icon:0},
                iconMatrices:[],activeIconFrames:0,sameNodes:true};
            card.addEventListener('pointermove',event=>{
                state.firstPointer??=performance.now();state.moves.push({trusted:event.isTrusted,pointer:event.pointerType,x:event.clientX,y:event.clientY});
            },{capture:true,signal:controller.signal});
            function sample(now){
                if(state.firstPointer!==null){
                    for(const[name,el]of Object.entries(nodes)){
                        const next=box(el),original=before[name];
                        state.maxDelta[name]=Math.max(state.maxDelta[name],...Object.keys(original).map(key=>Math.abs(next[key]-original[key])));
                    }
                    state.sameNodes&&=card.isConnected&&card.querySelector('[data-intro-icon]')===icon&&icon.querySelector('[data-icon-lens]')===lens;
                    const matrix=getComputedStyle(lens).transform;if(!state.iconMatrices.includes(matrix))state.iconMatrices.push(matrix);
                    if(icon.getAnimations({subtree:true}).some(animation=>animation.playState==='running'))state.activeIconFrames++;
                }
                if(state.firstPointer!==null&&now-state.firstPointer>1150||now-armed>6000){state.done=true;controller.abort();return;}
                requestAnimationFrame(sample);
            }
            requestAnimationFrame(sample);
        }""")
        for x, y in points:
            page.mouse.move(x, y, steps=8)
            card.evaluate("""el=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))""")
        receipt = card.evaluate("""el=>new Promise(resolve=>{
            function read(){if(window.__guestCard.done)resolve(window.__guestCard);else requestAnimationFrame(read);}read();
        })""")
        check_mode_paint(card, simple=receipt["icon"] == "bolt", hovered=True)
        assert not receipt["reduced"] and not receipt["magneticOwner"] and receipt["magneticChildren"] == 0, receipt
        assert receipt["sameNodes"] and len(receipt["moves"]) >= 3, receipt
        assert all(event["trusted"] and event["pointer"] == "mouse" for event in receipt["moves"]), receipt
        assert max(event["x"] for event in receipt["moves"]) - min(event["x"] for event in receipt["moves"]) >= size["width"] * .4, receipt
        assert all(delta <= .5 for delta in receipt["maxDelta"].values()), receipt
        assert receipt["activeIconFrames"] >= 3 and len(receipt["iconMatrices"]) >= 3, receipt
        receipts.append(receipt)
    assert {receipt["icon"] for receipt in receipts} == {"bolt", "file-search"}, receipts
    frame = screens.screen("onboarding", "member-4")
    member = frame.locator(".ob-mode.card")
    expect(member).to_have_count(2)
    for index, card in enumerate(member.all()):
        expect(card).to_have_css("cursor", "pointer")
        page.mouse.move(*frame_pointer_position(page, frame.locator("#order-app-header")))
        check_mode_paint(card, simple=index == 0, hovered=False)
        page.mouse.move(*frame_pointer_position(page, card))
        check_mode_paint(card, simple=index == 0, hovered=True)
    frame = screens.screen("onboarding", "member-1")
    inline = frame.locator(".ob-tasks .ob-mode.simple")
    page.mouse.move(*frame_pointer_position(page, inline))
    check_mode_paint(inline, simple=True, hovered=True, card=False)
    return receipts


def check_lookup_prompt(dialog):
    # Replace only the isolated QA client boundary. No real device or owner
    # enrollment in CI. Back/close must cancel pending credential requests.
    dialog.evaluate("""el=>{
        el.attempts=[];el.savedClient=window.ORDER_QA_DEVICE;el.registered=false;
        const run=(action,{signal})=>new Promise((resolve,reject)=>{
            el.attempts.push({action,signal,resolve,reject});
        });
        window.ORDER_QA_DEVICE=()=>({
            getStatus:async()=>({registered:el.registered}),
            registerPasskey(){throw Error('Enrollment is forbidden in recovery')},
            recoverPasskey:opts=>run('recover',opts)
        });
    }""")
    try:
        choose = dialog.locator("[data-choose=passkey]")
        choose.press("Enter")
        pending = dialog.locator("[data-check]")
        expect(dialog.locator("[data-qa-register]")).to_have_count(0)
        expect(dialog.locator("[data-step=passkey] .lookup-note")).to_contain_text("다른 방법")
        expect(pending).to_be_hidden()
        assert dialog.evaluate("""el=>{
            const box=sel=>el.querySelector(sel).getBoundingClientRect();
            const header=box('header'),close=box('[data-close]'),title=box('header h2');
            const icon=box('[data-step=passkey] .lookup-symbol'),text=box('[data-step=passkey] .lookup-title');
            const info=box('[data-step=passkey] .lookup-note');
            return !el.attempts.length && icon.top-header.bottom>=16 && info.top>=text.bottom
                && box('[data-back]').top>=info.bottom && close.width>=40 &&
                Math.abs(title.top+title.height/2-close.top-close.height/2)<1;
        }""")
        dialog.locator("[data-back]").press("Enter")
        dialog.evaluate("el=>{el.registered=true}")
        choose.press("Enter")
        expect(pending).to_be_visible()
        pending.press("Enter")
        expect(pending).to_be_disabled()
        assert dialog.evaluate("el=>el.attempts[0].action==='recover'")
        dialog.evaluate("el=>el.attempts[0].reject(new DOMException('Canceled','NotAllowedError'))")
        dialog.locator("[data-step=failed] button").press("Enter")
        pending.press("Enter")
        expect(pending).to_be_disabled()
        dialog.evaluate("el=>el.attempts[1].resolve({maskedEmail:'qa***@example.com'})")
        address = dialog.locator(".lookup-address")
        expect(address).to_have_text("qa***@example.com")
        assert address.evaluate("""el=>parseFloat(getComputedStyle(el).fontSize)>=20 &&
            el.nextElementSibling.getBoundingClientRect().top-el.getBoundingClientRect().bottom>=20""")
        back = dialog.locator("[data-back]")
        back.press("Enter")
        choose.press("Enter")
        pending.press("Enter")
        back.press("Enter")
        assert dialog.evaluate("el=>el.attempts.length===3 && el.attempts[2].signal.aborted")
        dialog.evaluate("el=>el.attempts[2].resolve({maskedEmail:'qa***@example.com'})")
        dialog.locator("[data-choose=social]").press("Enter")
        assert dialog.locator("[data-step=social]").evaluate("""el=>{
            const buttons=[...el.querySelectorAll('[data-provider]')].map(b=>b.getBoundingClientRect());
            return buttons.length===3 && buttons.every(b=>b.width>=44 &&
                Math.abs(b.width-b.height)<1 && Math.abs(b.top-buttons[0].top)<1) &&
                el.querySelector('.lookup-note').getBoundingClientRect().top>buttons[0].bottom;
        }""")
        back.press("Enter")
    finally:
        dialog.evaluate("el=>{window.ORDER_QA_DEVICE=el.savedClient;delete el.savedClient;delete el.registered;delete el.attempts;}")


def check_login_recovery(page, screens):
    frame = screens.screen("login", "limited")
    sheet = frame.locator(".product-auth-sheet")
    frame_click(page, sheet.locator("[data-action=reset-password]"))
    expect(sheet.get_by_role("heading", name="비밀번호 재설정")).to_be_visible()
    expect(sheet.get_by_role("dialog", name="비밀번호 재설정")).to_be_visible()
    expect(sheet.get_by_role("group", name="복구 방법")).to_be_visible()
    submit = sheet.locator("[data-action=send-reset]")
    methods = {
        "send-login-code": "인증코드 전송",
        "send-temporary-password": "임시 비밀번호 받기",
        "send-reset": "재설정 안내 받기",
    }
    # Exercise the original physical pointer path and keyboard form. An empty
    # address stops in the shared contact editor, before DNS or mail services.
    for value, caption in methods.items():
        radio = sheet.locator(f'input[value="{value}"]')
        frame_click(page, radio)
        expect(radio).to_be_checked()
        expect(submit).to_have_text(caption)
    frame_click(page, submit)
    expect(sheet.locator("[name=email]")).to_have_attribute("aria-invalid", "true")
    expect(sheet).to_have_attribute("data-auth-state", "request")
    expect(sheet.locator("[value=send-reset]")).to_be_checked()
    lookup = sheet.get_by_role("button", name="가입한 이메일을 모르겠어요")
    lookup.press("Enter")
    dialog = sheet.get_by_role("dialog", name="가입 이메일 찾기")
    expect(dialog).to_be_visible()
    captions = dialog.locator("[data-choose]>span:last-child")
    expect(captions).to_have_count(3)
    sizes = captions.evaluate_all("""nodes=>nodes.map(n=>{
       const box=n.getBoundingClientRect(),parent=n.parentElement.getBoundingClientRect();
       return [box.height/parseFloat(getComputedStyle(n).lineHeight), box.width-parent.width,box.top];
    })""")
    assert all(abs(lines-1)<.08 and extra<=-10 and abs(y-sizes[0][2])<1 for lines,extra,y in sizes), sizes
    # Desktop uses an account PIN. Keep the platform credential ceremony on
    # mobile and exercise its cancellation path in a fresh auth sheet.
    pin = dialog.get_by_role("button", name="간편 비밀번호로 찾기")
    # Stub the isolated status endpoint only. No active reviewer PIN is ever
    # read or mutated in this browser test, including after a regression.
    dialog.evaluate("""el=>{
        const saved=window.fetch;
        window.__restorePinFetch=()=>{window.fetch=saved;delete window.__restorePinFetch};
        window.fetch=async (path,opts)=>{
            if(path==='/api/ia/qa-device/status')return Response.json({csrf:'local-only'});
            if(path==='/api/ia/qa-device/pin'){
                if(JSON.parse(opts.body).action!=='status')throw Error('Unexpected PIN operation');
                return Response.json({registered:false});
            }
            return saved.call(window,path,opts);
        };
    }""")
    try:
        pin.press("Enter")
        box = frame.locator("#order-app-page .quick-pin")
        expect(box).to_have_attribute("data-pin-state", "missing")
        expect(frame.locator("dialog[open],.product-auth-sheet .quick-pin,.obm-panel .quick-pin")).to_have_count(0)
        expect(box.locator("input")).to_have_count(0)
        expect(box.get_by_role("button", name="간편 비밀번호 등록")).to_have_count(0)
        box.get_by_role("button", name="다른 방법 선택").press("Enter")
        expect(box).to_have_count(0)
        expect(pin).to_be_visible()
        pin.press("Escape")
        expect(dialog).to_be_hidden()
        expect(lookup).to_be_focused()
    finally:
        frame.locator("body").evaluate("()=>window.__restorePinFetch?.()")
    frame = screens.screen("login","limited")
    sheet = frame.locator(".product-auth-sheet")
    sheet.evaluate("()=>{const orig=window.ORDER_RECOVERY_DEVICE;window.ORDER_RECOVERY_DEVICE=()=>({...orig(),mobile:true,label:'Face ID',by:'Face ID로'})}")
    frame_click(page,sheet.locator("[data-action=reset-password]"))
    lookup = sheet.get_by_role("button", name="가입한 이메일을 모르겠어요")
    lookup.press("Enter")
    dialog = sheet.get_by_role("dialog", name="가입 이메일 찾기")
    check_lookup_prompt(dialog)
    dialog.get_by_role("button", name="Face ID로 찾기").press("Escape")
    expect(dialog).to_be_hidden()
    expect(lookup).to_be_focused()
    return {"methods": list(methods), "emptyAddressRejected": True,
            "providerDeliveryVerified": False}


def check_sheet_edge(sheet, grip_start):
    # Inspect the visible edge while a real drag is in progress. A shadow,
    # overlay or matching document tint cannot satisfy the hit test.
    result = sheet.evaluate("""el=>{
        const css = getComputedStyle(el), rect = el.getBoundingClientRect();
        const y = innerHeight - 1;
        const hits = [.15,.5,.85].map(fraction =>
            el.contains(document.elementFromPoint(rect.left + rect.width*fraction,y)));
        const grip=el.querySelector('.ob-grip,.sheet-handle').getBoundingClientRect();
        return {gap:innerHeight-rect.bottom, pull:css.transform==='none'?0:new DOMMatrix(css.transform).m42,
            gripTop:grip.top,
            hits, corners:[css.borderBottomLeftRadius,css.borderBottomRightRadius]};
    }""")
    assert abs(result['gripTop']-grip_start) <= .5, (grip_start, result)
    assert abs(result['pull']) <= .5 and result['gap'] <= .5, result
    assert all(result['hits']) and result['corners'] == ['0px','0px'], result
    return result


def check_auth_motion(page, origin, width):
    screens = ReviewScreens(page, origin, width)
    frame = screens.screen("onboarding", "guest-2")
    header = frame.locator("#order-app-header")
    brand_trigger = header.locator(".obm-trigger")
    brand_svg = brand_trigger.locator("svg.brand-mark[data-code1-jelly]")
    expect(frame.locator(".ob-pages .ob-active-pill")).to_be_visible()
    expect(brand_svg).to_have_count(1)
    expect(brand_svg.locator("g > path")).to_have_count(3)
    # Figma 2009173058 requires random original motion on a guest click. The
    # shared trigger selects CODE1 idle/play or gather; neither is a fake event
    # nor an account-menu action. Arm observations before the physical click so
    # its synchronous event cannot be lost while waiting for an assumed kind.
    # The shared header also contains navigation-arrow SVGs. Observe only the
    # original CODE1 owned by the button receiving the trusted physical click.
    brand_svg.evaluate("""svg=>{
        window.__savedBrand=svg;
        const paths=[...svg.querySelectorAll('g > path')],before=paths.map(p=>p.getAttribute('d'));
        window.__guestMotion={trusted:false,started:[],changed:new Set(),paths};
        svg.closest('.obm-trigger').addEventListener('click',event=>{
            window.__guestMotion.trusted=event.isTrusted;
        },{capture:true,once:true});
        svg.addEventListener('code1:motionstart',event=>{
            if(window.__guestMotion.trusted)window.__guestMotion.started.push({...event.detail});
        });
        window.__guestMotionObserver=new MutationObserver(()=>{
            if(!window.__guestMotion.started.length)return;
            paths.forEach((path,index)=>{if(path.getAttribute('d')!==before[index])window.__guestMotion.changed.add(index);});
        });
        window.__guestMotionObserver.observe(svg,{subtree:true,attributes:true,attributeFilter:['d']});
    }""")
    expect(frame.locator(".obm-brand")).to_have_attribute("data-authenticated", "false")
    expect(brand_trigger).to_have_accessible_name("Order 로고")
    assert brand_trigger.get_attribute("aria-haspopup") is None
    frame_click(page, brand_trigger)
    expect(header).to_be_visible()
    expect(frame.locator(".obm-panel")).to_be_hidden()
    guest_motion=frame.locator(".ob.guest").evaluate("""el=>new Promise((resolve,reject)=>{
        const receipt=window.__guestMotion,start=performance.now();
        function check(){
            const motion=receipt.started[0];
            if(receipt.trusted&&motion&&receipt.changed.size===3){
                window.__guestMotionObserver.disconnect();
                return resolve({trustedClick:receipt.trusted,kind:motion.kind,seed:motion.seed,
                    changedPathCount:receipt.changed.size,pathCount:receipt.paths.length,
                    samePaths:receipt.paths.every((path,index)=>window.__savedBrand.querySelectorAll('g > path')[index]===path)});
            }
            if(performance.now()-start>2000){
                window.__guestMotionObserver.disconnect();
                return reject(Error('guest CODE1 did not animate all three original paths after trusted click: '+JSON.stringify({trusted:receipt.trusted,started:receipt.started,changed:[...receipt.changed]})));
            }
            requestAnimationFrame(check);
        }
        check();
    })""")
    assert guest_motion['trustedClick'] and guest_motion['samePaths'],guest_motion
    assert guest_motion['kind'] in ('idle','gather'),guest_motion
    assert isinstance(guest_motion['seed'],int) and 0<=guest_motion['seed']<=0xffffffff,guest_motion
    assert guest_motion['pathCount']==guest_motion['changedPathCount']==3,guest_motion
    expect(frame.locator(".obm-panel")).to_be_hidden()
    frame_click(page, frame.locator("[data-mf-intro='3']"))
    expect(frame.locator(".ob")).to_have_attribute("data-intro-step", "3")
    assert brand_svg.evaluate("el=>el===window.__savedBrand")
    x3, y3 = frame_pointer_position(page, frame.locator("[data-mf-intro='3']"))
    x1, y1 = frame_pointer_position(page, frame.locator("[data-mf-intro='1']"))
    page.mouse.move(x3, y3)
    page.mouse.down()
    page.mouse.move(x1, y1, steps=7)
    page.mouse.up()
    expect(frame.locator(".ob.guest")).to_have_attribute("data-intro-step", "1")
    assert brand_svg.evaluate("el=>el===window.__savedBrand")
    frame_click(page, frame.locator("[data-company-open]"))
    expect(frame.locator(".ob-stage")).to_have_js_property("inert", True)
    grip = frame.locator(".ob-grip")
    drawer = frame.locator(".ob-drawer")
    scale = page.locator("#frame").bounding_box()["width"] / drawer.evaluate("el=>window.innerWidth")
    def start_drag():
        x, y = frame_pointer_position(page, grip)
        page.mouse.move(x, y)
        page.mouse.down()
        return x, y
    x, y = start_drag()
    grip_start = grip.evaluate("el=>el.getBoundingClientRect().top")
    page.mouse.move(x, y - 30 * scale, steps=5)
    company_edge = check_sheet_edge(drawer, grip_start)
    page.mouse.up()
    expect(drawer).to_have_attribute("data-sheet-snap", "open")
    x, y = start_drag()
    page.mouse.move(x, y + 78 * scale, steps=5)
    page.mouse.up()
    expect(drawer).to_have_attribute("data-sheet-snap", "peek")
    x, y = start_drag()
    page.mouse.move(x, y + 98 * scale, steps=8)
    page.mouse.up()
    expect(drawer).to_be_hidden()
    expect(frame.locator("[data-company-open]")).to_be_focused()

    guest_cards = check_guest_cards(page, screens)
    email_message = check_email_message(page, screens)
    recovery = check_login_recovery(page, screens)

    frame = screens.screen("otp", "error")
    otp = frame.locator(".otp-wrap")
    reason = frame.locator("[data-otp-feedback]")
    expect(otp.locator("input")).to_have_count(6)
    expect(otp.locator("input").first).to_have_attribute("aria-invalid", "true")
    assert reason.inner_text().strip()
    assert reason.evaluate("el=>getComputedStyle(el).clipPath==='inset(50%)'")
    assert otp.evaluate("el=>['none','normal','\"\"'].includes(getComputedStyle(el,'::after').content)")
    before = otp.bounding_box()["height"]
    otp.locator("input").first.fill("1")
    expect(otp.locator("input").first).to_have_attribute("aria-invalid", "false")
    assert abs(otp.bounding_box()["height"] - before) <= 1
    out = Path(os.getenv("R3_AUTH_MOTION_ARTIFACT_DIR", "artifacts/r3-auth-motion"))
    out.mkdir(parents=True, exist_ok=True)
    evidence = {"width": width, "source": "private signed QA browser fixture",
                "guestClick": "Figma 2009173058: trusted shared trigger → random original CODE1 idle/play or gather, all three original paths change; no account dropdown",
                "guestMotion":guest_motion,"guestAllowedKinds":["idle","gather"],
                "headerNodeSurvived": True, "pagination": "click 2→3, physical drag 3→1",
                "stationaryGripUp30": company_edge["gripTop"], "peekAndDragClose": True,
                "guestCardsStationary": guest_cards, "emailValidationMessage": email_message,
                "loginRecovery": recovery,
                "otpHeightBeforeAndAfter": [before, otp.bounding_box()["height"]]}
    frame = screens.screen("signup", "empty")
    meter = frame.locator(".password-meter")
    password = frame.locator("[name=password]")
    password.fill("a")
    expect(meter).to_have_attribute("data-level", "1")
    # The canonical sheet stops input bubbling; observe on this same input after
    # its already-mounted meter handler, before the enclosing sheet barrier.
    password.evaluate("""el=>el.addEventListener('input',()=>{
       const bars=document.querySelector('.password-meter');
       window.__boundary=bars.getAnimations({subtree:true}).filter(a=>a.effect.target?.localName==='em');
       for(const animation of bars.getAnimations({subtree:true})){animation.pause();animation.currentTime=133;}
    },{once:true})""")
    password.fill("abcdefg")
    expect(meter).to_have_attribute("data-level", "2")
    active = meter.evaluate("""el=>({edges:window.__boundary.length,
        alpha:Number(getComputedStyle(el.querySelectorAll('em')[1]).opacity),
        time:window.__boundary[0]?.currentTime})""")
    assert active["edges"] == 1 and active["alpha"] > .8, active
    capture_password_meter(page, meter, out / "password-06-liquid-link-133ms.png")
    settled = meter.evaluate("""el=>{for(const a of el.getAnimations({subtree:true}))a.currentTime=202;
        return Number(getComputedStyle(el.querySelectorAll('em')[1]).opacity);}""")
    assert settled < .05, settled
    capture_password_meter(page, meter, out / "password-06-liquid-link-202ms.png")
    evidence["video6Boundary"]={"strengthFrom":1,"strengthTo":2,"activeNecks":active["edges"],
                                "neckOpacity133ms":active["alpha"],"neckOpacity202ms":settled}
    # Check the reverse motion on the same new-password field.
    password.evaluate("""el=>{
        const meter=el.closest('form')?.querySelector('.password-meter')||document.querySelector('.password-meter');
        for(const a of meter.getAnimations({subtree:true}))a.finish();
        el.addEventListener('input',()=>{
            for(const a of meter.getAnimations({subtree:true})){a.pause();a.currentTime=100;}
        },{once:true});
    }""")
    password.fill("")
    dropping = meter.evaluate("""el=>[...el.querySelectorAll('i b')].slice(0,2).map(b=>({
        width:b.getBoundingClientRect().width,visible:getComputedStyle(b).visibility==='visible'
    }))""")
    assert all(row["visible"] for row in dropping) and 0 < dropping[1]["width"] < dropping[0]["width"], dropping
    meter.evaluate("el=>el.getAnimations({subtree:true}).forEach(a=>a.finish())")
    # Unlike sign-in, the empty sign-up field keeps its four neutral tracks.
    expect(meter).to_have_attribute("data-level", "0")
    expect(meter.locator(".liquid-segments")).to_be_visible()
    expect(meter.locator(".liquid-segments i")).to_have_count(4)
    expect(meter.locator(".liquid-segments i.filled")).to_have_count(0)
    assert meter.evaluate("""el=>[...el.querySelectorAll('i b')].every(
        b=>b.getBoundingClientRect().width < .1 || getComputedStyle(b).visibility === 'hidden')""")
    evidence["video6Clear100ms"]=dropping
    frame = screens.screen("login", "empty")
    password = frame.locator("[name=password]")
    meter = frame.locator(".password-meter")
    expect(password).to_be_visible()
    sheet = frame.locator(".product-auth-sheet .auth-sheet")
    handle = sheet.locator(".sheet-handle")
    x, y = frame_pointer_position(page, handle)
    grip_start = handle.evaluate("el=>el.getBoundingClientRect().top")
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x, y - 90 * scale, steps=6)
    evidence["pullUp"] = {"company": company_edge, "login": check_sheet_edge(sheet, grip_start)}
    page.mouse.up()
    expect(sheet).to_have_attribute("data-sheet-snap", "open")
    expect(meter).to_have_count(0)
    password.focus()
    expect(meter).to_have_count(0)
    password.fill("abcdefg")
    expect(meter).to_have_count(0)
    password.fill("")
    expect(meter).to_have_count(0)
    evidence["loginMeterAbsent"] = ["empty", "focused", "filled", "cleared"]
    (out / f"auth-motion-{width}.json").write_text(json.dumps(evidence, ensure_ascii=False, indent=2))
