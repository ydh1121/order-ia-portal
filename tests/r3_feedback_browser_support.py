"""Open a frame in the approved private sidebar and wait for that frame's ready receipt."""
import re

import json
from functools import lru_cache
from pathlib import Path
import subprocess
from urllib.parse import parse_qs, urlencode, urlparse
from uuid import uuid4
from playwright.sync_api import expect
from browser_predicate_support import wait_for_expression


def prepare_frame_pointer(page):
    if getattr(page, "_qa_pointer_installed", False):
        return
    page._qa_pointer_installed = True
    page.add_init_script("""if(window!==top){
        if(!window.__qaInstallPointerProbe){
            const types=new Set(['pointerdown','pointerup','pointercancel','click']),seen=new WeakSet();
            let controller;
            window.__qaPointerDocument=String(performance.timeOrigin)+':'+Math.random().toString(36).slice(2);
            window.__qaPointerReceipts=[];
            window.__qaPointerTimeline=[];
            const observe=(e,observer)=>{
                try{
                    if(!types.has(e.type)||seen.has(e))return;
                    seen.add(e);
                    const arm=window.__qaArmedPointer;
                    window.__qaPointerTimeline.push({phase:e.type,at:performance.now(),trusted:e.isTrusted,
                        armed:arm?.id||null,target:e.target?.id||e.target?.localName,observer});
                    if(window.__qaPointerTimeline.length>30)window.__qaPointerTimeline.shift();
                    if(!arm)return;
                    const receipt={
                        id:arm.id,phase:e.type,trusted:e.isTrusted,hit:arm.el.contains(e.target),
                        pointer:e.pointerType||'mouse',observer
                    };
                    window.__qaPointerReceipts.push(receipt);
                    console.debug('__qa_physical_pointer__'+JSON.stringify(receipt));
                    if(e.type===arm.last)window.__qaArmedPointer=null;
                }catch(error){window.__qaPointerObserverError=String(error);}
            };
            // Archived picking can stop later window-capture listeners. Observe that
            // same event without changing the native barrier or manufacturing a receipt.
            const descriptor=Object.getOwnPropertyDescriptor(Event.prototype,'stopImmediatePropagation');
            const nativeStop=descriptor.value;
            Object.defineProperty(Event.prototype,'stopImmediatePropagation',{...descriptor,value:function(...args){
                const result=Reflect.apply(nativeStop,this,args);
                observe(this,'capture-barrier');
                return result;
            }});
            window.__qaInstallPointerProbe=()=>{
                controller?.abort();
                controller=new AbortController();
                for(const type of types)window.addEventListener(type,e=>observe(e,'capture'),
                    {capture:true,signal:controller.signal});
                window.__qaPointerProbeInstalled=true;
            };
        }
        window.__qaInstallPointerProbe();
    }else if(window===top){
        window.__qaFrameTimeline=[];
        window.addEventListener('message',e=>{
            if(e.source!==document.getElementById('frame')?.contentWindow ||
               e.data?.scope!=='ORDER_R3_FRAME' ||
               !['ready','point','cancelPick','openPins'].includes(e.data.type))return;
            window.__qaFrameTimeline.push({type:e.data.type,at:performance.now(),artifact:e.data.artifact});
            if(window.__qaFrameTimeline.length>30)window.__qaFrameTimeline.shift();
        });
    }""")


def prepare_review_ready(page):
    """Observe the served source's real origin and authenticated ready receipt."""
    prepare_frame_pointer(page)
    if getattr(page, "_qa_ready_installed", False):
        return
    page._qa_ready_installed = True
    page.add_init_script("""if(window === top) window.addEventListener('message', event=>{
        const frame = document.getElementById('frame');
        const origin = frame?.hasAttribute('src') ? location.origin : 'null';
        if(frame && event.source===frame.contentWindow && event.origin===origin &&
           event.data?.scope==='ORDER_R3_FRAME' && event.data.type==='ready' &&
           /^[0-9a-f]{64}$/.test(event.data.artifact||'')) {
            frame.dataset.testReadyHash=event.data.artifact;
        }
    });""")


def wait_review_frame(page, artifact):
    expect(page.locator("#frame")).to_have_attribute("data-test-ready-hash", artifact["hash"], timeout=30000)
    frame = page.frame_locator("#frame")
    frame.locator("#r3-veil").wait_for(state="attached")
    expect(page.locator("#frame")).to_have_js_property("inert", False)
    if artifact.get("application"):
        assert page.locator("#frame").get_attribute("src"), "The current app must execute its build URL"
        assert page.locator("#frame").get_attribute("srcdoc") is None
        page.wait_for_function("""hash=>{
            const f=document.getElementById('frame'), root=f?.contentDocument?.getElementById('order-single');
            const state=root?.__orderResearchInspector?.inspect();
            return state?.active&&state.session.artifact===hash&&f.contentWindow.ORDER_RESEARCH_APP;
        }""", arg=artifact["hash"])
    else:
        assert "allow-same-origin" not in (page.locator("#frame").get_attribute("sandbox") or "")
    return frame


def wait_review_session(page, screen=None, state=None):
    """Wait until the actual app route and host inspection identity agree."""
    predicate = """expected=>{
        const frame=document.getElementById('frame'),doc=frame?.contentDocument;
        // The review host briefly has an opaque initial/archived frame. Access
        // the application Window only after a same-origin Document exists.
        if(!doc)return false;
        const win=frame.contentWindow,root=doc.getElementById('order-single');
        const inspected=root?.__orderResearchInspector?.inspect(),route=win?.ORDER_RESEARCH_APP?.snapshot().route;
        return inspected?.active&&route&&(!expected.screen||route.screen===expected.screen)&&
            (!expected.state||route.state===expected.state)&&inspected.session.screen===route.screen&&
            inspected.session.state===route.state&&inspected.session.variant===route.variant&&
            (inspected.session.mode||'simple')===(route.mode||'simple')&&
            frame.dataset.testReadyHash===inspected.session.artifact&&
            document.getElementById('focus-unit')?.dataset.module===route.screen;
    }"""
    wait_for_expression(page, '(' + predicate + ')(' + json.dumps({"screen":screen,"state":state}) + ')')
    return page.locator("#frame").evaluate("f=>f.contentDocument.getElementById('order-single').__orderResearchInspector.inspect().session")


class ReviewScreens:
    def __init__(self, page, origin, width):
        self.page = page
        self.origin = origin
        prepare_review_ready(page)
        self.width = width
        page.goto(f"{origin}/ia?view=qa-lab&width={width}")
        expect(page.locator("#frame")).to_have_attribute("data-test-ready-hash", re.compile(r'^[0-9a-f]{64}$'), timeout=30000)
        self.current_module = None

    def screen(self, module, state):
        page = self.page
        target = f"{module}/{state}/email"
        # Galleries are intentionally absent from the customer review menu.
        # Test both that exclusion and the actual retained deep link + frame.
        if module in ('common', 'drawer', 'component-library'):
            expect(page.locator(f'#catalog [data-module="{module}"]')).to_have_count(0)
            def retained(res):
                query = parse_qs(urlparse(res.url).query)
                return "/r3-qa/artifact?" in res.url and query.get("id") == [target] and query.get("width") == [str(self.width)]
            with page.expect_response(retained) as pending:
                page.goto(f"{self.origin}/ia?view=qa-lab&width={self.width}&screen={target.replace('/', '%2F')}")
            assert pending.value.ok, (target, self.width, pending.value.status)
            frame = wait_review_frame(page, pending.value.json())
            expect(page.locator("#focus-unit")).to_have_attribute("data-module", module)
            self.current_module = module
            return frame
        # App-owned navigation also changes the focused module. A cached Python
        # field cannot choose the right state buttons after that navigation.
        if page.locator("#focus-unit").get_attribute("data-module") == module:
            control = page.locator(f'#state-buttons [data-state="{state}"]')
        else:
            if page.locator("#open").is_visible() and "nav-open" not in (page.locator("#lab").get_attribute("class") or ""):
                page.locator("#open").click()
            page.locator("#catalog-search").fill(target)
            mode = parse_qs(urlparse(page.url).query).get('mode', ['simple'])[0]
            suffix = f'[data-quote-mode="{mode}"]' if module in ('q1', 'q2', 'q3', 'q4') else ''
            control = page.locator(f'#catalog [data-module="{module}"]{suffix}')
        expect(control).to_have_count(1)
        def requested(res):
            query = parse_qs(urlparse(res.url).query)
            return "/r3-qa/artifact?" in res.url and query.get("id") == [target] and query.get("width") == [str(self.width)]
        with page.expect_response(requested) as pending:
            control.click()
        response = pending.value
        assert response.ok, (target, self.width, response.status)
        frame = wait_review_frame(page, response.json())
        self.current_module = module
        return frame


@lru_cache(maxsize=None)
def preserved_review_identity(target, width):
    """Resolve and verify one explicitly retained authored-document identity."""
    script = """import {preservedReviewArtifact} from './tests/helpers/preserved-review-artifact.mjs';
    const a=await preservedReviewArtifact(process.argv[1],{width:Number(process.argv[2])});
    console.log(JSON.stringify({hash:a.hash,source:{contentHash:a.source.contentHash},version:a.version}));"""
    result = subprocess.run(["node", "--input-type=module", "-e", script, target, str(width)],
                            cwd=Path(__file__).resolve().parents[1], capture_output=True, text=True, check=True)
    return json.loads(result.stdout)


class PreservedReviewScreens:
    """Historical component gates only; never substitutes for current app checks."""
    def __init__(self, page, origin, width):
        self.page, self.origin, self.width = page, origin, width
        prepare_review_ready(page)

    def screen(self, module, state):
        target = f"{module}/{state}/email"
        identity = preserved_review_identity(target, self.width)
        query = urlencode({"view":"qa-lab", "screen":target, "width":self.width,
                           "version":"recorded", "artifactHash":identity["hash"]})
        self.page.goto(f"{self.origin}/ia?{query}")
        return wait_review_frame(self.page, identity)


def open_version_controls(page):
    if not page.locator("#drawer").is_visible():
        page.locator("#points").click()
    page.locator('[data-drawer-tab="settings"]').click()
    details = page.locator("#version").locator("xpath=ancestor::details[1]")
    if details.count() and details.get_attribute("open") is None:
        details.locator("summary").click()
    expect(page.locator("#version")).to_be_visible()


def frame_pointer_position(page, locator, position=None):
    """Find the visible child control in both documents, accounting for the review scale."""
    # The veil is attached before the host accepts the matching frame-ready receipt.
    # The host clears inert only after that receipt; wait for the usable document.
    expect(page.locator("#frame")).to_have_js_property("inert", False)
    expect(locator).to_be_visible()
    locator.element_handle().wait_for_element_state("stable")
    point = locator.evaluate("""async (el, relative) => {
        el.scrollIntoView({block:'center', inline:'nearest', behavior:'instant'});
        // A native vertical swipe may still be scrolling the document even when a fixed modal is stable.
        const chain=[];for(let p=el;p;p=p.parentElement)chain.push(p);
        let previous='',still=0;
        for(let tick=0;tick<100&&still<5;tick++){
            await new Promise(requestAnimationFrame);
            const r=el.getBoundingClientRect();
            const now=[r.x,r.y,r.width,r.height,scrollX,scrollY,...chain.flatMap(p=>[p.scrollLeft,p.scrollTop])].join(',');
            still=now===previous?still+1:0;previous=now;
        }
        if(still<5)throw Error('Target or ancestor scroll is still moving');
        const r=el.getBoundingClientRect();
        const clip={left:0, top:0, right:innerWidth, bottom:innerHeight};
        // A native top-layer element escapes the overflow of ancestors above it.
        // Its own scroll container and descendants still clip the target.
        const clippingRoot=el.closest(':modal, :popover-open')?.parentElement||document.documentElement;
        for(let p=el.parentElement;p&&p!==clippingRoot;p=p.parentElement){
            const cs=getComputedStyle(p), b=p.getBoundingClientRect();
            if(/auto|scroll|hidden|clip/.test(cs.overflowX)){
                clip.left=Math.max(clip.left,b.left);clip.right=Math.min(clip.right,b.right);
            }
            if(/auto|scroll|hidden|clip/.test(cs.overflowY)){
                clip.top=Math.max(clip.top,b.top);clip.bottom=Math.min(clip.bottom,b.bottom);
            }
        }
        const left=Math.max(r.left,clip.left),right=Math.min(r.right,clip.right);
        const top=Math.max(r.top,clip.top),bottom=Math.min(r.bottom,clip.bottom);
        const x=relative?r.left+relative.x:(left+right)/2;
        const y=relative?r.top+relative.y:(top+bottom)/2;
        const hit=document.elementFromPoint(x,y);
        if(!hit||!el.contains(hit)||left>=right||top>=bottom)
            throw Error('Child hit for '+el.outerHTML.slice(0,130)+' at '+[x,y]+' intercepted by '+(hit?.outerHTML||'outside viewport').slice(0,190));
        return {x,y};
    }""", position)
    result = page.locator("#frame").evaluate("""async (frame, point) => {
        function mapped(){
            const b=frame.getBoundingClientRect();
            return {x:b.left+(frame.clientLeft+point.x)*b.width/frame.offsetWidth,
                    y:b.top+(frame.clientTop+point.y)*b.height/frame.offsetHeight};
        }
        for(let p=frame.parentElement;p;p=p.parentElement){
            const topLevel=p===document.scrollingElement,cs=getComputedStyle(p);
            const r=topLevel?{left:0,top:0,right:innerWidth,bottom:innerHeight}:p.getBoundingClientRect();
            const {x,y}=mapped();
            const dx=x<r.left+3||x>=r.right-3?x-(r.left+r.right)/2:0;
            const dy=y<r.top+3||y>=r.bottom-3?y-(r.top+r.bottom)/2:0;
            if(dx&&(topLevel||/auto|scroll/.test(cs.overflowX)))p.scrollLeft+=dx;
            if(dy&&(topLevel||/auto|scroll/.test(cs.overflowY)))p.scrollTop+=dy;
        }
        // The outer stage can move a 1920px canvas by more than a screen width.
        // Let that real scroll reach the rendered frame before physical hit testing,
        // just as we already do for the child document above. Do not retry the tap.
        const chain=[];for(let p=frame;p;p=p.parentElement)chain.push(p);
        let previous='',still=0;
        for(let tick=0;tick<100&&still<5;tick++){
            await new Promise(requestAnimationFrame);
            const r=frame.getBoundingClientRect(),v=visualViewport;
            const now=[r.x,r.y,r.width,r.height,scrollX,scrollY,v?.offsetLeft,v?.offsetTop,v?.scale,
                ...chain.flatMap(p=>[p.scrollLeft,p.scrollTop])].join(',');
            still=now===previous?still+1:0;previous=now;
        }
        if(still<5)throw Error('Host frame or ancestor scroll is still moving');
        if(!frame.isConnected||frame.inert)throw Error('Review frame changed before the physical pointer');
        const pointAt=mapped(),hit=document.elementFromPoint(pointAt.x,pointAt.y);
        if(hit!==frame)
            throw Error('Outer hit at '+[pointAt.x,pointAt.y]+' intercepted by '+(hit?.outerHTML||'outside viewport').slice(0,190));
        return pointAt;
    }""", point)
    return result["x"], result["y"]


def frame_click(page, locator, position=None, *, activation="click"):
    x, y = frame_pointer_position(page, locator, position)
    request_id = uuid4().hex
    armed = locator.evaluate("""(el,arg)=>{
        window.__qaInstallPointerProbe();
        window.__qaPointerReceipts=[];window.__qaArmedPointer={el,id:arg.id,last:arg.last};
        return {document:window.__qaPointerDocument,at:performance.now(),
            veilHidden:document.getElementById('r3-veil')?.hidden,
            recentEvents:window.__qaPointerTimeline||[]};
    }""", {"id":request_id,"last":activation})
    touch = page.evaluate("navigator.maxTouchPoints>0")
    def is_receipt(message):
        return message.text.startswith('__qa_physical_pointer__') and request_id in message.text
    def event_for(phase):
        return lambda m:is_receipt(m) and f'"phase":"{phase}"' in m.text
    try:
        with page.expect_console_message(predicate=event_for("pointerdown"), timeout=5000) as down:
            with page.expect_console_message(predicate=event_for(activation), timeout=5000) as result:
                if touch:
                    page.touchscreen.tap(x, y)
                else:
                    page.mouse.click(x, y)
    except Exception:
        # Report observed trusted phases and both hit surfaces without retrying,
        # synthesizing a click or accepting an incomplete physical interaction.
        details={"request":request_id,"activation":activation,"touch":touch,"point":[x,y],"armed":armed}
        try:
            details["host"]=page.evaluate("""point=>{
                const frame=document.getElementById('frame'),hit=document.elementFromPoint(point.x,point.y);
                return {hit:hit?.id||hit?.localName,frameInert:frame?.inert,
                    drawerHidden:document.getElementById('drawer')?.hidden,
                    pointMode:document.getElementById('new')?.getAttribute('aria-pressed'),
                    frameEvents:window.__qaFrameTimeline||[],
                    viewport:{scale:visualViewport?.scale,x:visualViewport?.offsetLeft,y:visualViewport?.offsetTop}};
            }""",{"x":x,"y":y})
            child=page.locator("#frame").element_handle().content_frame()
            details["child"]=child.evaluate("""()=>({
                probeInstalled:window.__qaPointerProbeInstalled===true,
                document:window.__qaPointerDocument,
                armedRequest:window.__qaArmedPointer?.id||null,
                receipts:window.__qaPointerReceipts||[],
                recentEvents:window.__qaPointerTimeline||[],
                observerError:window.__qaPointerObserverError||null,
                veilHidden:document.getElementById('r3-veil')?.hidden,
                activeElement:document.activeElement?.id||document.activeElement?.localName
            })""")
        except Exception as diagnostic_error:
            details["inspectionError"]=str(diagnostic_error)
        try:
            out=Path(__file__).resolve().parents[1]/'artifacts'/'frame-pointer'
            out.mkdir(parents=True,exist_ok=True)
            (out/(request_id+'.json')).write_text(json.dumps(details,ensure_ascii=False,indent=2),encoding='utf-8')
            page.screenshot(path=str(out/(request_id+'.png')))
        except Exception as artifact_error:
            details["artifactError"]=str(artifact_error)
        print('PHYSICAL_POINTER_FAILURE '+json.dumps(details,ensure_ascii=False),flush=True)
        raise
    for captured in (down,result):
        receipt=json.loads(captured.value.text.removeprefix('__qa_physical_pointer__'))
        assert receipt["trusted"] and receipt["hit"], "Physical "+receipt["phase"]+" did not reach the requested child control"
    down_receipt=json.loads(down.value.text.removeprefix('__qa_physical_pointer__'))
    assert down_receipt["pointer"]==("touch" if touch else "mouse")
    if not getattr(page, "_qa_reported_frame_pointer", False):
        print(f"PASS scaled frame {down_receipt['pointer']}: parent iframe hit, child control hit, trusted pointerdown and {activation}",flush=True)
        page._qa_reported_frame_pointer = True
