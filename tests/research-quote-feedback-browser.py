"""Native Q1/Q2 feedback checks and measured Q1–Q4 hifi capture.

The existing QA route chooses each original fixture. Its acknowledged iframe
remains inside the real review host at measured scale 1. No model injection,
QA status write, Figma write, build
generation or production operation occurs. Run in CI Chrome; compilation of
this file is not a native-browser pass.
"""
from hashlib import sha256
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import parse_qs, quote, urlencode, urljoin, urlsplit
import json
import os
import re
import shutil
import struct
import subprocess
from playwright.sync_api import sync_playwright, expect
from r3_feedback_browser_support import frame_click, prepare_review_ready, wait_review_session
from research_export_browser_support import research_snapshot_identity
from browser_predicate_support import wait_for_expression

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'artifacts/research-quote-feedback'
CAPTURE = (ROOT / 'tests/helpers/research-quote-capture.js').read_text()
STYLE_KEYS = ['display', 'visibility', 'opacity', 'font-family', 'font-size', 'font-weight',
              'line-height', 'letter-spacing', 'color', 'background-color', 'border-radius',
              'transform', 'overflow-x', 'overflow-y']
MOBILE = [('q1', state, mode, 390) for mode in ('simple', 'detailed') for state in ('before', 'selected', 'edit', 'error')]
MOBILE += [('q2', state, mode, 390) for mode in ('simple', 'detailed') for state in ('empty', 'filled', 'error')]
MOBILE += [('q2', 'unknown', 'simple', 390), ('q2', 'mixed', 'detailed', 390)]
MOBILE += [(screen, state, 'detailed', 390) for screen, states in (
    ('q3', ('closed', 'open', 'incomplete', 'long-name', 'address-search')), ('q4', ('closed', 'open', 'mixed', 'missing', 'missing-dialog'))) for state in states]
MOBILE += [(screen, state, 'simple', 390) for screen, states in (
    ('q3', ('closed', 'open')), ('q4', ('closed', 'open', 'missing'))) for state in states]
DESKTOP = [(screen, state, mode, 1280) for mode in ('simple', 'detailed') for screen, state in (('q1', 'before'), ('q2', 'filled'))]
DESKTOP += [('q3', 'closed', 'detailed', 1280), ('q4', 'open', 'detailed', 1280)]
RELATED = [('quote-wait', state, 'simple', 390) for state in ('entry', 'comparing', 'fast-response', 'slow-response', 'delayed', 'complete', 'offline', 'server-error')]
RELATED += [('quote-result', state, 'simple', 390) for state in ('expired', 'recompare', 'no-result', 'locked', 'locked-guest')]
RELATED += [(screen, state, 'simple', 390) for screen, state in (
    ('signature', 'empty'), ('proof', 'empty'), ('profile', 'notification'), ('notifications', 'list'),
    ('passes', 'loading'), ('drawer', 'closed'))]


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.name.endswith('.chrome-layout.json') and isinstance(value, dict) and 'uaShadowLayout' in value:
        sidecar_path = path.with_name(path.name.replace('.chrome-layout.json', '.ua-shadow-layout.json'))
        write_json(sidecar_path, value['uaShadowLayout'])
        value = {key: item for key, item in value.items() if key != 'uaShadowLayout'}
        value['uaShadowLayoutArtifact'] = file_identity(sidecar_path)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False) + '\n')


def screenshot_identity(path):
    raw = path.read_bytes()
    dimensions = struct.unpack('>II', raw[16:24])
    return {'file': path.name, 'bytes': len(raw), 'sha256': sha256(raw).hexdigest(),
            'observedAfterScreenshotAt': datetime.now(timezone.utc).isoformat(),
            'pngDimensions': {'width': dimensions[0], 'height': dimensions[1]}}


def file_identity(path):
    data = path.read_bytes()
    return {'file': str(path.relative_to(ROOT)), 'bytes': len(data), 'sha256': sha256(data).hexdigest()}


def build_identity():
    result = subprocess.run(['node', '--input-type=module', '-e',
        "import {researchBuild} from './src/server/research-app/assets.gen.mjs';import {productFontUrl,productFontSha256} from './src/server/product-fonts.mjs';console.log(JSON.stringify({build:researchBuild,font:{url:productFontUrl,sha256:productFontSha256}}));"],
        cwd=ROOT, text=True, capture_output=True, check=True)
    generated = json.loads(result.stdout)
    build, font = generated['build'], generated['font']
    assert re.fullmatch(r'[a-f0-9]{64}', build['digest'])
    stale = [path for path, digest in build['sources'].items() if not (ROOT / path).is_file() or sha256((ROOT / path).read_bytes()).hexdigest() != digest]
    assert not stale, 'Capture refuses a stale compiled build: ' + ', '.join(stale)
    for path in ('quote-form-style.mjs', 'quote-mode-presentation.mjs', 'quote-source-adapter.mjs', 'quote-workspace.mjs'):
        assert 'src/server/research-app/' + path in build['sources'], path
    if os.environ.get('R3_RESEARCH_BUILD'):
        assert os.environ['R3_RESEARCH_BUILD'] == build['digest']
    assert sha256((ROOT / 'public' / font['url'].lstrip('/')).read_bytes()).hexdigest() == font['sha256']
    return {'build': build, 'font': font, 'gitHead': subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip(),
            'runner': file_identity(Path(__file__)), 'reader': file_identity(ROOT / 'tests/helpers/research-quote-capture.js'),
            'fixtureOwner': {'file': 'src/server/research-app/quote-source-adapter.mjs', 'function': 'researchBridge.applyScenario',
                             'sha256': build['sources']['src/server/research-app/quote-source-adapter.mjs']},
            'relatedFixtureOwners': [{'file': file, 'sha256': build['sources'][file]} for file in
                ('src/server/research-app/environment.mjs', 'src/server/r3-ui/qa-fixture-adapter.mjs')],
            'allCompiledSourceHashesMatched': True}


class ProductSurface:
    """Operate the real same-origin QA frame without rewriting its shell."""
    def __init__(self, page, frame):
        self.native_page, self.frame = page, frame
        self.container = page.locator('#frame')
        self.context, self.mouse = page.context, page.mouse

    def locator(self, *args, **kwargs):
        return self.frame.locator(*args, **kwargs)

    def evaluate(self, *args, **kwargs):
        return self.frame.evaluate(*args, **kwargs)

    def wait_for_expression(self, expression, *, timeout=30000):
        # The CDP helper targets the real Page. Bind the read-only predicate's
        # three used globals to its actual same-origin product frame; do not
        # pass this wrapper to new_cdp_session or enable unsafe page eval.
        predicate = '''(() => {
            const frame=document.getElementById('frame'),doc=frame?.contentDocument;
            if(!doc)return false;
            return ((window,document,ORDER_RESEARCH_APP) => (''' + expression + '''))(
                frame.contentWindow,doc,frame.contentWindow.ORDER_RESEARCH_APP);
        })()'''
        return wait_for_expression(self.native_page, predicate, timeout=timeout)

    def close(self):
        # The next actual QA navigation disposes this app through its owner.
        pass

    def screenshot(self, path):
        self.container.screenshot(path=str(path), animations='allow')

    def parent_geometry(self):
        return self.container.evaluate('''frame=>({
            rect:frame.getBoundingClientRect().toJSON(),width:frame.contentWindow.innerWidth,height:frame.contentWindow.innerHeight,
            scaleX:frame.getBoundingClientRect().width/frame.contentWindow.innerWidth,
            scaleY:frame.getBoundingClientRect().height/frame.contentWindow.innerHeight,
            parentViewport:{width:innerWidth,height:innerHeight,devicePixelRatio},
            clipping:[...function*(node){for(;node;node=node.parentElement)yield node;}(frame.parentElement)].map(node=>({
                className:node.className,rect:node.getBoundingClientRect().toJSON(),overflowX:getComputedStyle(node).overflowX,
                overflowY:getComputedStyle(node).overflowY,borderRadius:getComputedStyle(node).borderRadius,transform:getComputedStyle(node).transform}))})''')



def chrome_ua_shadow_layout(cdp, page, root_backend):
    """Read the same product root's native control shadow text using this CDP client.

    No DOM/style/focus/input mutation. A deprecated-method failure is reported
    as unavailable evidence; it does not alter any pre-existing native gate.
    """
    before = datetime.now(timezone.utc).isoformat()
    identity = page.evaluate('''() => {
        const root=document.getElementById('order-single'),app=window.ORDER_RESEARCH_APP?.snapshot();
        return {rootPresent:!!root,build:document.documentElement.dataset.productBuild,
          appBuild:app?.build,route:app?.route,url:location.href,
          viewport:{width:innerWidth,height:innerHeight,scrollX,scrollY,devicePixelRatio}};
    }''')
    result = {'format':'order-chrome-native-control-shadow/v1',
        'observedBeforeSnapshotAt':before,'sourceIdentity':identity,
        'rootBackendNodeId':root_backend,'includeUserAgentShadowTree':True,
        'coordinates':'Native document CSS pixels; Range viewport rects include observed document scroll conversion',
        'captureSnapshotRetained':True,'domMutations':0,'focusWrites':0,
        'reader':file_identity(Path(__file__)),'nativeGateUnchanged':True,
        'layout':[],'unresolvedCharacterBounds':[]}
    keys = STYLE_KEYS + ['font-variant-numeric','font-feature-settings','text-align',
        'padding-top','padding-right','padding-bottom','padding-left','direction']
    try:
        raw = cdp.send('DOMSnapshot.getSnapshot', {'computedStyleWhitelist':keys,
            'includeUserAgentShadowTree':True,'includePaintOrder':True,
            'includeEventListeners':False})
        nodes, layouts, styles = raw['domNodes'], raw['layoutTreeNodes'], raw['computedStyles']
        roots = [i for i,n in enumerate(nodes) if n.get('backendNodeId')==root_backend]
        assert len(roots)==1, 'UA sidecar must retain the exact captureSnapshot product root'
        attrs = lambda n:{a['name']:a['value'] for a in n.get('attributes',[])}
        selected, parents, owners, stack = set(), {}, {}, [(roots[0],None,None)]
        while stack:
            index,parent,owner=stack.pop()
            if index in selected:continue
            selected.add(index);parents[index]=parent
            node=nodes[index]
            if node['nodeName'] in ('INPUT','TEXTAREA','SELECT'):
                owner=index
            owners[index]=owner
            children=node.get('childNodeIndexes',[])+node.get('pseudoElementIndexes',[])
            if 'contentDocumentIndex' in node:children.append(node['contentDocumentIndex'])
            stack.extend((child,index,owner) for child in reversed(children))
        for index,layout in enumerate(layouts):
            at=layout['domNodeIndex'];owner=owners.get(at)
            if at not in selected or owner is None:continue
            node,control=nodes[at],nodes[owner]
            control_attrs=attrs(control)
            if control_attrs.get('type','').lower()=='password':continue
            style_index=layout.get('styleIndex')
            record={'nativeLayoutIndex':index,'nodeIndex':at,'parentNodeIndex':parents.get(at),
                'backendNodeId':node['backendNodeId'],'tag':node['nodeName'],
                'domId':attrs(node).get('id'),'shadowRootType':node.get('shadowRootType'),
                'controlNodeIndex':owner,'controlBackendNodeId':control['backendNodeId'],
                'controlId':control_attrs.get('id'),'controlTag':control['nodeName'],
                'controlType':control_attrs.get('type'),'bounds':layout['boundingBox'],
                'text':layout.get('layoutText',''),'textBoxes':layout.get('inlineTextNodes',[]),
                'style':{p['name']:p['value'] for p in styles[style_index]['properties']} if style_index is not None else {},
                'paintOrder':layout.get('paintOrder')}
            if node['nodeType']==3 and record['text']:
                try:
                    obj=cdp.send('DOM.resolveNode',{'backendNodeId':node['backendNodeId'],
                        'objectGroup':'order-native-ua-text'})['object']
                    observed=cdp.send('Runtime.callFunctionOn',{'objectId':obj['objectId'],
                        'functionDeclaration':'''function(){
                          const doc=this.ownerDocument,win=doc.defaultView,text=this.nodeValue||'',ranges=[];
                          let offset=0;
                          for(const character of text){
                            const range=doc.createRange();range.setStart(this,offset);range.setEnd(this,offset+character.length);
                            const rects=[...range.getClientRects()].map(r=>({x:r.x+win.scrollX,y:r.y+win.scrollY,width:r.width,height:r.height}));
                            ranges.push({text:character,startUtf16:offset,lengthUtf16:character.length,rects});offset+=character.length;
                          }
                          const p=this.parentElement,css=p?win.getComputedStyle(p):null;
                          return {text,ranges,scroll:{x:win.scrollX,y:win.scrollY},
                            typography:css?{fontFamily:css.fontFamily,fontSize:css.fontSize,fontWeight:css.fontWeight,
                              lineHeight:css.lineHeight,letterSpacing:css.letterSpacing,color:css.color,
                              fontVariantNumeric:css.fontVariantNumeric,fontFeatureSettings:css.fontFeatureSettings,
                              opacity:css.opacity,visibility:css.visibility}:null,
                            method:'native-Range-on-actual-UA-shadow-text',domMutations:0};
                        }''','returnByValue':True})
                    if observed.get('exceptionDetails'):
                        raise RuntimeError(observed['exceptionDetails'].get('text','UA Range read unavailable'))
                    record['characterBounds']=observed['result']['value']
                    assert record['characterBounds']['text']==record['text'], 'Native control text changed during UA read'
                except Exception as error:
                    result['unresolvedCharacterBounds'].append({'backendNodeId':node['backendNodeId'],
                        'controlId':control_attrs.get('id'),'error':str(error).splitlines()[0]})
            result['layout'].append(record)
        result['status']='OBSERVED'
        result['nativeControlCount']=len({r['controlBackendNodeId'] for r in result['layout']})
        result['observedCharacterTextNodes']=sum('characterBounds' in r for r in result['layout'])
    except Exception as error:
        result.update(status='UNAVAILABLE',error=str(error).splitlines()[0])
    finally:
        try:cdp.send('Runtime.releaseObjectGroup',{'objectGroup':'order-native-ua-text'})
        except Exception:pass
    result['observedAfterSnapshotAt']=datetime.now(timezone.utc).isoformat()
    return result


def chrome_layout(page):
    """Retain Chrome's own layout/text boxes, including native-control text.

    Only nodes below the product root are exported; script contents, attributes
    outside the product and sign-in form state are omitted.
    """
    observed_before = page.evaluate('new Date().toISOString()')
    cdp = page.context.new_cdp_session(page.native_page)
    cdp.send('DOM.enable')
    cdp.send('CSS.enable')
    cdp.send('DOM.getDocument', {'depth': 0})
    raw = cdp.send('DOMSnapshot.captureSnapshot', {'computedStyles': STYLE_KEYS,
        'includePaintOrder': True, 'includeDOMRects': True})
    strings = raw['strings']
    string = lambda index: strings[index] if index >= 0 else ''
    candidates = []
    for candidate in raw['documents']:
        values = candidate['nodes'].get('attributes', [])
        if any(any(string(pair[i]) == 'id' and string(pair[i + 1]) == 'order-single' for i in range(0, len(pair), 2)) for pair in values):
            candidates.append(candidate)
    assert len(candidates) == 1, 'Only the current product iframe can supply native layout'
    document = candidates[0]
    nodes, layout, boxes = document['nodes'], document['layout'], document['textBoxes']
    attrs = lambda index: {strings[pairs[n]]: strings[pairs[n + 1]] for pairs in [nodes['attributes'][index]] for n in range(0, len(pairs), 2)}
    roots = [i for i in range(len(nodes['nodeName'])) if attrs(i).get('id') == 'order-single']
    assert len(roots) == 1, 'Exactly one retained product root is required'
    root = roots[0]
    selected = set()
    for index, parent in enumerate(nodes['parentIndex']):
        if index == root or parent in selected:
            selected.add(index)
    records, lookup, font_parents = [], {}, set()
    for index, node in enumerate(layout['nodeIndex']):
        if node not in selected:
            continue
        text = string(layout['text'][index])
        attrs_here = attrs(node)
        record = {'nativeLayoutIndex': index, 'nodeIndex': node, 'parentNodeIndex': nodes['parentIndex'][node],
                  'backendNodeId': nodes['backendNodeId'][node], 'tag': strings[nodes['nodeName'][node]],
                  'domId': attrs_here.get('id'), 'class': attrs_here.get('class'), 'text': text,
                  'bounds': layout['bounds'][index], 'style': {name: string(value) for name, value in zip(STYLE_KEYS, layout['styles'][index])},
                  'paintOrder': layout.get('paintOrders', [None] * len(layout['nodeIndex']))[index], 'textBoxes': []}
        if 'clientRects' in layout:
            record['clientRect'] = layout['clientRects'][index]
        if 'scrollRects' in layout:
            record['scrollRect'] = layout['scrollRects'][index]
        lookup[index] = record
        records.append(record)
        if text.strip():
            parent = nodes['parentIndex'][node] if strings[nodes['nodeName'][node]] == '#text' else node
            if parent >= 0:
                font_parents.add(nodes['backendNodeId'][parent])
    for offset, index in enumerate(boxes['layoutIndex']):
        if index in lookup:
            start, length = boxes['start'][offset], boxes['length'][offset]
            lookup[index]['textBoxes'].append({'bounds': boxes['bounds'][offset], 'startUtf16': start, 'lengthUtf16': length,
                'text': lookup[index]['text'].encode('utf-16-le')[start * 2:(start + length) * 2].decode('utf-16-le')})
    used, unresolved = [], []
    for backend in sorted(font_parents):
        try:
            node_id = cdp.send('DOM.pushNodesByBackendIdsToFrontend', {'backendNodeIds': [backend]})['nodeIds'][0]
            fonts = cdp.send('CSS.getPlatformFontsForNode', {'nodeId': node_id})['fonts']
            used.append({'backendNodeId': backend, 'fonts': fonts})
        except Exception as error:
            unresolved.append({'backendNodeId': backend, 'error': str(error).split('\n')[0]})
    ua_shadow = chrome_ua_shadow_layout(cdp, page, nodes['backendNodeId'][root])
    cdp.detach()
    actual_fonts = sorted({(f['familyName'], f.get('postScriptName', ''), f['isCustomFont']) for row in used for f in row['fonts'] if f['glyphCount'] > 0})
    assert actual_fonts, 'Chrome must report fonts that actually painted glyphs'
    return {'format': 'order-chrome-quote-layout/v1', 'observedBeforeSnapshotAt': observed_before,
            'observedAfterSnapshotAt': page.evaluate('new Date().toISOString()'), 'coordinates': 'document CSS pixels; native DOMSnapshot bounds',
            'uaShadowLayout': ua_shadow,
            'layout': records, 'platformFonts': used, 'unresolvedPlatformFonts': unresolved,
            'actualFontFamilies': [{'family': family, 'postScriptName': ps, 'isCustomFont': custom} for family, ps, custom in actual_fonts]}


def system_font_identity(font):
    if font['isCustomFont']:
        return {**font, 'fileSource': 'loaded-font-response; see resource hashes and @font-face rules'}
    if not shutil.which('fc-match'):
        return {**font, 'fileSource': 'unavailable', 'fileHashObserved': False}
    pattern = ':postscriptname=' + font['postScriptName'] if font['postScriptName'] else font['family']
    matched = subprocess.check_output(['fc-match', '--format', '%{file}\n%{family}\n%{postscriptname}', pattern], text=True).splitlines()
    path = Path(matched[0])
    exact = bool(len(matched) > 1 and font['family'] in matched[1].split(',')) or bool(font['postScriptName'] and len(matched) > 2 and font['postScriptName'] in matched[2].split(','))
    return {**font, 'fileSource': 'fontconfig', 'matchedFile': str(path), 'fontconfigExactFamilyOrPostScript': exact,
            'fileHashObserved': path.is_file(), **({'fileBytes': path.stat().st_size, 'fileSha256': sha256(path.read_bytes()).hexdigest()} if path.is_file() else {})}


def settle(page):
    page.evaluate('''async () => {
        await document.fonts.ready;
        // A view timeline on the order wheel tracks the scroll position.
        // Its finished promise need not resolve while the page is at rest.
        const pending=document.getAnimations().filter(a=>a.timeline===document.timeline &&
            a.playState==='running' && Number.isFinite(a.effect?.getTiming().iterations));
        await Promise.allSettled(pending.map(a=>a.finished));
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    }''')


def page_quote(page):
    return page.evaluate('ORDER_RESEARCH_APP.snapshot().quote')


def wait_error_controls(page, width, state):
    scene = page.locator('[data-wait-scene]')
    expect(scene).to_have_attribute('data-phase', 'offline' if state == 'offline' else 'error')
    seen = scene.evaluate("""el => {
        const avatar = getComputedStyle(el.querySelector('.mf-wait-avatar'));
        const visual = el.querySelector('.mf-wait-visual').getBoundingClientRect();
        const message = el.querySelector('.mf-wait-message').getBoundingClientRect();
        const mark = getComputedStyle(el.querySelector('.mf-wait-avatar'), '::after');
        const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches ||
            document.documentElement.hasAttribute('data-review-reduced');
        const footer = el.querySelector('.mf-actions');
        const buttons = [...footer.querySelectorAll('button')].map(button => {
            const box = button.getBoundingClientRect(), css = getComputedStyle(button);
            const center = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
            return {label: button.textContent.trim(), x: box.x, y: box.y, width: box.width,
                height: box.height, radius: css.borderTopLeftRadius, bg: css.backgroundColor,
                fontSize: css.fontSize, fontWeight: css.fontWeight, hit: button.contains(center)};
        });
        return {viewport: innerWidth, viewportHeight: innerHeight, outline: avatar.outlineStyle, opacity: avatar.opacity,
            captionOffset: message.top + message.height / 2 - visual.top - visual.height / 2,
            expectedOffset: Math.max(84, visual.height * .336),
            motionOK: reduced ? mark.animationName === 'none' :
                mark.animationName === 'research-result-error-enter' && mark.animationIterationCount === 'infinite',
            width: footer.getBoundingClientRect().width, buttons};
    }""")
    assert seen['viewport'] == width and seen['outline'] == 'none' and abs(float(seen['opacity']) - .72) < .001, seen
    assert seen['motionOK'], seen
    assert abs(seen['captionOffset'] - seen['expectedOffset']) < 1, seen
    back, retry = seen['buttons']
    assert [back['label'], retry['label']] == ['돌아가기', '다시 비교하기'], seen
    assert [back['bg'], retry['bg']] == ['rgb(241, 243, 246)', 'rgb(49, 93, 230)'], seen
    assert abs(retry['x'] - back['x'] - back['width'] - 10) < .1 and abs(back['y'] - retry['y']) < .1, seen
    for button in (back, retry):
        assert 0 <= button['y'] <= seen['viewportHeight'] - button['height'] + .1, seen
        assert button['hit'] and button['height'] >= 54 and abs(2 * button['width'] + 10 - seen['width']) < .1, seen
        assert button['radius'] == '12px' and button['fontWeight'] == '650', seen
        assert button['fontSize'] == ('16px' if width < 360 else '17px'), seen
    return seen


def qa_mode_navigation_checks(open_source, receipt):
    page, identity, _ = open_source('q1', 'before', 'simple', 390)
    try:
        host = page.native_page
        simple = host.locator('#catalog button[data-module="q1"][data-quote-mode="simple"]')
        detailed = host.locator('#catalog button[data-module="q1"][data-quote-mode="detailed"]')
        expect(simple).to_have_count(1)
        expect(detailed).to_have_count(1)
        assert '간편 견적' in simple.inner_text() and '상세 견적' in detailed.inner_text()
        observations = []
        for mode, control in [('detailed', detailed), ('simple', simple)]:
            with host.expect_response(lambda response: '/r3-qa/artifact?' in response.url and
                    'id=q1%2Fbefore%2Femail' in response.url and
                    ('mode=detailed' in response.url) == (mode == 'detailed')) as response:
                control.click()
            artifact = response.value.json()
            page.wait_for_expression('ORDER_RESEARCH_APP.snapshot().route.mode===' + json.dumps(mode) +
                '&&document.getElementById("order-single").__orderResearchInspector.inspect().session.artifact===' + json.dumps(artifact['hash']))
            expect(control).to_have_attribute('aria-current', 'page')
            for screen in ('q2', 'q3', 'q4'):
                expect(host.locator('#catalog button[data-module="' + screen + '"][data-quote-mode="' + mode + '"]')).to_have_count(1)
            observations.append({'mode': mode, 'artifactHash': artifact['hash'], 'url': host.url,
                'footerCount': host.locator('#open-total').inner_text()})
        # Check the current chips, direct access and an existing pin independently.
        probe = host.context.new_page()
        probe.goto(urljoin(host.url, '/login.css'))
        def request_artifact(params):
            return probe.evaluate("""async params=>{
              const url = new URL('/api/ia/r3-qa/artifact', location.origin);
              for(const [key, value] of Object.entries(params))url.searchParams.set(key,value);
              const response = await fetch(url, {credentials:'same-origin'});
              const body = await response.json();
              if(body.items) return {status:response.status,rows:body.items.filter(r=>r.screen==='q2')};
              return {status:response.status,hash:body.hash,error:body.error};
            }""", params)
        restored = []
        for mode, retired in [('simple', ['single', 'mixed']), ('detailed', ['unknown'])]:
            expected = {'empty', 'filled', 'single', 'unknown', 'error', 'mixed'} - set(retired)
            control = host.locator(f'#catalog button[data-module="q2"][data-quote-mode="{mode}"]')
            control.click()
            expect(control).to_have_attribute('aria-current', 'page')
            chips = host.locator('#state-buttons [data-state]')
            expect(chips).to_have_count(len(expected))
            assert set(chips.evaluate_all('buttons => buttons.map(b => b.dataset.state)')) == expected
            catalog = request_artifact({'mode': mode})
            assert catalog['status'] == 200, catalog
            rows = {row['state']: row for row in catalog['rows']}
            # Retain addresses for existing reviews while keeping unsupported
            # mode examples out of the current navigation.
            for state in retired + (['single'] if mode == 'detailed' else ['filled']):
                row = rows[state]
                query = {'id': row['id'], 'width': '390', 'mode': mode, 'version': 'current'}
                response = request_artifact(query)
                assert response['status'] == 200 and response['hash'] == row['hashes']['390'], response
                query.update(version='recorded', artifactHash=row['hashes']['390'])
                recorded = request_artifact(query)
                assert recorded['status'] == 200 and recorded['hash'] == query['artifactHash'], recorded
                if state in retired:
                    expect(host.locator(f'#state-buttons [data-state="{state}"]')).to_have_count(0)
                    restored.append({'mode': mode, 'state': state, 'retired': True, 'artifactHash': response['hash']})
                    continue
                target = host.locator(f'#state-buttons [data-state="{state}"]')
                target.click()
                expect(target).to_have_attribute('aria-pressed', 'true')
                page.wait_for_expression('ORDER_RESEARCH_APP.snapshot().route.mode===' + json.dumps(mode) +
                    '&&ORDER_RESEARCH_APP.snapshot().route.state===' + json.dumps(state) +
                    '&&document.getElementById("order-single").__orderResearchInspector.inspect().session.artifact===' + json.dumps(response['hash']))
                frame = host.frame_locator('#frame')
                expect(host.locator('#live')).not_to_contain_text('불러오지 못했습니다')
                expect(frame.locator('#section-q2')).to_have_attribute('data-open', 'true')
                expect(frame.locator('#q2-lines fieldset')).to_have_count(1)
                expect(frame.locator('#q2-lines [data-line-qty]')).to_have_value('100')
                expect(frame.locator('#q2-lines [data-line-price]')).to_have_value('5,000')
                if state == 'single':
                    expect(frame.locator('#q2-lines [data-q2-once]')).to_have_text('1회 주문')
                    allocations = host.locator('#frame').evaluate('f => f.contentWindow.ORDER_RESEARCH_APP.snapshot().quote.allocations')
                    assert len(allocations) == 1 and allocations[0]['mode'] == 'ONCE' and allocations[0]['modeExplicit']
                expect(frame.locator('#err-q2')).to_be_hidden()
                restored.append({'mode': mode, 'state': state, 'artifactHash': response['hash']})
        receipt['checks'].append({'check': 'Q2 chips mount requested current product, values and artifact', 'observed': restored})
        probe.close()
        assert observations[0]['artifactHash'] != observations[1]['artifactHash']
        assert observations[0]['footerCount'] == observations[1]['footerCount'], 'Changing calculator mode must not hide other review counts'
        receipt['checks'].append({'check': 'C624 separate QA menu buttons select distinct simple/detailed sources', 'initialSource': identity, 'observed': observations})
    finally:
        page.close()


def check_simple_consultation_and_regions(open_source, receipt):
    page, _, _ = open_source('q1', 'before', 'simple', 390)
    try:
        page.locator('#simple-spec-unknown').click()
        row = page.locator('.sku-manager > #simple-consultation-row')
        expect(row).to_be_visible()
        settle(page)
        gaps = row.evaluate("""row => {
          const rect = el => el.getBoundingClientRect();
          const panel = row.closest('.t-acc-panel-inner');
          return [rect(row).top - rect(panel.querySelector('#added-lines')).bottom,
                  rect(panel).bottom - rect(row).bottom];
        }""")
        assert gaps[0] > 0 and abs(gaps[0] - gaps[1]) < 1, gaps
        page.locator('#added-lines [data-edit]').first.click()
        dialog = page.locator('#sku-dialog')
        heading = dialog.get_by_role('heading', name='계란 규격 미확인')
        choose = dialog.get_by_role('button', name='규격 선택')
        expect(heading).to_be_visible()
        settle(page)
        bounds = dialog.evaluate('''el => [
          '#simple-unknown-selection h2','#simple-known-edit','#simple-consultation-row',
          '#cancel-sku','#commit-sku'
        ].map(s => el.querySelector(s).getBoundingClientRect().toJSON())''')
        title, action, option, cancel, save = bounds
        assert title['right'] < action['left']
        assert abs(title['y'] + title['height']/2 - action['y'] - action['height']/2) < 1.5
        assert option['top'] >= action['bottom'] and cancel['top'] > option['bottom']
        assert abs(cancel['width'] - save['width']) <= 1 and cancel['right'] < save['left']
        assert min(item['height'] for item in bounds[1:]) >= 43.5
        choose.click()
        dialog.locator('#commit-sku').click()
        expect(dialog.locator('.picks[aria-invalid=true]')).to_have_count(3)
        dialog.locator('#simple-spec-unknown').click()
        expect(choose).to_be_visible()
        expect(dialog.locator('.picks[aria-invalid=true]')).to_have_count(0)
        dialog.locator('#simple-consultation-row').click()
        dialog.locator('#cancel-sku').click()
        page.locator('[data-discard-confirm]').click()
        expect(dialog).to_be_hidden()
        expect(row.locator('input')).not_to_be_checked()
    finally:
        page.close()
    page, _, _ = open_source('q3', 'incomplete', 'simple', 390)
    try:
        region = page.locator('#simple-region-root')
        box = page.locator('[data-simple-region-level=root] .qa-combo-editable')
        pink, white = 'rgb(255, 240, 242)', 'rgb(255, 255, 255)'
        expect(box).to_have_css('background-color', pink)
        region.click()
        expect(box).to_have_css('background-color', white)
        expect(region).to_have_attribute('aria-invalid', 'true')
        page.locator('#simple-site-count').click()
        expect(box).to_have_css('background-color', pink)
        page.locator('[data-region-toggle=root]').click()
        expect(region).to_have_attribute('aria-expanded', 'true')
        expect(box).to_have_css('background-color', white)
        region.press('Escape')
        expect(box).to_have_css('background-color', pink)
        region.click()
        page.locator('#q3-next').click()
        expect(region).to_be_focused()
        expect(box).to_have_css('background-color', pink)
        receipt['checks'].append({'check': 'Simple Q1 consultation insets and Q3 edit / revalidation paint', 'gaps': gaps})
    finally:
        page.close()


def assert_q1_missing_group(page, group):
    choices = page.locator('#picks-' + group + ' [data-pick]')
    expect(choices.first).to_have_css('background-color', 'rgb(255, 240, 242)')
    if group == 'size':
        for egg in choices.locator('.q1-egg').all():
            expect(egg).to_have_css('fill', 'rgb(255, 255, 255)')
            expect(egg).to_have_css('stroke', 'rgb(180, 35, 50)')
            expect(egg.locator('.egg-shape')).to_have_css('stroke-width', '1px')
            expect(egg.locator('.egg-shape')).to_have_css('vector-effect', 'non-scaling-stroke')
    seen = page.locator('#picks-' + group).evaluate("""group => {
      const style = getComputedStyle(group);
      return {outer: [style.borderTopWidth, style.outlineWidth, style.boxShadow],
        choices: [...group.querySelectorAll('[data-pick]')].map(button => {
          const paint = getComputedStyle(button);
          return [button.getAttribute('aria-invalid'), button.getAttribute('aria-describedby'),
            paint.borderTopWidth, paint.borderTopStyle, paint.backgroundColor, paint.color];
        })};
    }""")
    assert seen['outer'] == ['0px', '0px', 'none'], seen
    assert seen['choices'] and all(choice == ['true', 'err-q1', '0px', 'none', 'rgb(255, 240, 242)', 'rgb(180, 35, 50)']
                                   for choice in seen['choices']), seen


def assert_q1_error_header(page):
    danger = 'rgb(211, 52, 67)'
    header = page.locator('#section-q1 > .accordion-trigger')
    expect(page.locator('#section-q1')).to_have_css('outline-color', danger)
    expect(header.locator('.ui-badge-label')).to_have_css('color', danger)
    expect(header.locator('.t-acc-chevron svg')).to_have_css('color', danger)
    expect(header.locator('.stage-check path')).to_have_css('stroke', danger)


def check_quote_numeric_motion(open_source, receipt):
    # Trusted typing flushes capture microtasks differently from dispatchEvent.
    for screen, state, mode, selector in [
            ('q2', 'filled', 'simple', '[data-line-qty]'),
            ('q2', 'filled', 'detailed', '[data-line-price]'),
            ('q3', 'open', 'simple', '#simple-site-count'),
            ('q4', 'open', 'simple', '#simple-preferred-date [data-order-date-part=day]'),
            ('q4', 'open', 'detailed', '#q4-regular-dialog input[data-qty]'),
            ('q4', 'missing-dialog', 'detailed', '#q4-regular-dialog input[data-qty="0:monthly"]')]:
        page, _, _ = open_source(screen, state, mode, 390)
        try:
            page.native_page.emulate_media(reduced_motion='no-preference')
            field = page.locator(selector + ':visible').first
            field.click()
            trace = field.evaluate_handle("""input=>{
                const check=document.querySelector('#section-q2 .stage-check');
                const retained=input.id==='simple-site-count'
                    ? [...document.querySelectorAll('#section-q1,#section-q2,#section-q3')] : [];
                const ink=()=>[getComputedStyle(check).backgroundColor,...retained.flatMap(section=>[
                    getComputedStyle(section).outlineColor,getComputedStyle(section.querySelector('.t-acc-chevron')).color,
                    getComputedStyle(section.querySelector('.t-acc-chevron svg')).color
                ])].join('|'),initial=ink();
                const report={spring:false,overlap:false,blink:false,values:[],counting:[],badOutput:false,nativeCaret:true,localDigits:true,maxDrift:0};
                const costs=input.closest('#section-q2')?.querySelectorAll('output.order-spinning-counter')||[];
                let frame;
                const sample=()=>{
                    const line=document.querySelector('.r3-input-glyphs');
                    if(line){
                        // A keyboard pan can move the field between animation
                        // frames. The numeric layer must share its local box.
                        const layer=line.closest('.r3-input-mirror');
                        const rect=layer.getBoundingClientRect(),field=input.getBoundingClientRect();
                        report.localDigits &&= !!input.offsetParent && layer.offsetParent===input.offsetParent;
                        report.maxDrift=Math.max(report.maxDrift,Math.abs(rect.top-field.top),Math.abs(rect.left-field.left));
                        // A mirrored caret starts at the old offset even when the
                        // formatted value and the native selection are correct.
                        report.nativeCaret &&= document.activeElement===input && !line.querySelector('.r3-input-caret')
                            && getComputedStyle(input).caretColor!=='rgba(0, 0, 0, 0)';
                        report.overlap ||= !!line.querySelector('[data-input-exit]') || line.textContent!==input.value;
                        report.spring ||= line.getAnimations({subtree:true}).length>0;
                        if(report.values.at(-1)!==input.value)report.values.push(input.value);
                    }
                    report.blink ||= ink()!==initial;
                    for(const cost of costs){
                        if(cost.hidden||cost.dataset.counterState!=='rolling')continue;
                        const reel=cost.querySelector('.t-reel'),target=cost.dataset.counterTarget;
                        report.badOutput ||= reel.childElementCount!==0||cost.querySelector('.order-counter-value').textContent!==target;
                        const name=cost.id==='q2-total'?'total':'line';
                        if(reel.textContent!==target&&!report.counting.includes(name))report.counting.push(name);
                    }
                    frame=requestAnimationFrame(sample);
                };
                sample();return ()=>{cancelAnimationFrame(frame);return report;};
            }""")
            if screen == 'q2':
                field.press('ControlOrMeta+a')
                field.press_sequentially('9999', delay=40)
                expect(field).to_have_value('9,999')
                page.wait_for_expression('!document.querySelector(".r3-input-mirror")')
            if state == 'missing-dialog':
                field.press_sequentially('1234', delay=40)
                expect(field).to_have_value('1,234')
                field.press('ArrowLeft')
                field.press('5')
                expect(field).to_have_value('12,354')
                assert field.evaluate('el=>[el.selectionStart,el.selectionEnd]') == [5, 5]
            before = field.input_value()
            field.hover()
            page.mouse.wheel(0, -100)
            expect(field).not_to_have_value(before)
            page.wait_for_expression('!document.querySelector(".r3-input-mirror")')
            observed = trace.evaluate('read=>read()')
            trace.dispose()
            assert observed['spring'] and observed['nativeCaret'] and not observed['overlap'] and not observed['blink'], observed
            assert observed['localDigits'] and observed['maxDrift']<1, observed
            assert field.input_value() in observed['values'], observed
            if screen == 'q2':
                assert '9,999' in observed['values'], observed
                assert sorted(observed['counting'])==['line','total'] and not observed['badOutput'], observed
                for output in page.locator('#section-q2 output.order-spinning-counter:visible').all():
                    expect(output.locator('.t-reel')).to_have_text(output.get_attribute('data-counter-target'))
                    expect(output.locator('.t-reel')).to_have_css('letter-spacing', output.evaluate('el=>getComputedStyle(el.parentElement).letterSpacing'))
            receipt['checks'].append({'check': 'Numeric spring and wheel', 'screen': screen, 'state': state, 'mode': mode, **observed})
        finally:
            page.native_page.emulate_media(reduced_motion='reduce')
            page.close()


def core_checks(open_source, receipt):
    for mode, helper in [('simple', '계란 규격을 선택해 주세요.'), ('detailed', '계란 제품을 한 개 이상 선택해 주세요.')]:
        page, identity, _ = open_source('q1', 'before', mode, 390)
        try:
            # Tab moves the browser's native focus only. It must not add
            # an application picker, select an egg, or replace section state.
            def native_focus(button):
                expect(button).to_be_focused()
                expect(button).to_have_css('outline-style', 'auto')
                expect(button).to_have_css('outline-offset', '0px')
                expect(button).not_to_have_css('outline-color', 'rgb(137, 167, 255)')
            header = page.locator('#section-q1 > .accordion-trigger')
            first_egg = page.locator('[data-pick=size][data-value="왕란"]')
            next_egg = page.locator('[data-pick=size][data-value="특란"]')
            first_egg.press('Tab')
            native_focus(next_egg)
            expect(next_egg).to_have_attribute('aria-pressed', 'false')
            header.focus()
            native_focus(header)
            expect(page.locator('#section-q1')).to_have_css('outline-width', '1px')
            if page.evaluate("matchMedia('(hover:hover) and (pointer:fine)').matches"):
                egg_choice = page.locator('[data-pick=size][data-value="왕란"]')
                egg_choice.hover()
                expect(egg_choice).to_have_css('background-color', 'rgb(231, 236, 243)')
                expect(egg_choice).to_have_attribute('aria-pressed', 'false')
                page.mouse.move(0, 0)
                expect(egg_choice).to_have_css('background-color', 'rgb(241, 243, 246)')
            page.locator('#to-result').click()
            expect(page.locator('#err-q1')).to_have_text(helper)
            assert_q1_error_header(page)
            for group in ('housing', 'size', 'pack'):
                assert_q1_missing_group(page, group)
            page.locator('[data-pick=housing][data-value="1"]').click()
            assert page.locator('#picks-housing [aria-invalid=true]').count() == 0
            housing = page.locator('[data-pick=housing][aria-pressed=true]')
            expect(housing).to_have_css('border-top-width', '0px')
            if page.evaluate("matchMedia('(hover:hover) and (pointer:fine)').matches"):
                expect(housing).to_have_css('background-color', 'rgb(49, 93, 222)')
                page.mouse.move(0, 0)
            expect(housing).to_have_css('background-color', 'rgb(49, 93, 222)')
            expect(housing).to_have_css('color', 'rgb(255, 255, 255)')
            for group in ('size', 'pack'):
                assert_q1_missing_group(page, group)
            page.locator('[data-pick=size][data-value="대란"]').click()
            assert_q1_error_header(page)
            egg = page.locator('[data-pick=size][aria-pressed=true] .q1-egg')
            expect(egg).to_have_css('fill', 'rgb(255, 255, 255)')
            page.locator('[data-pick=pack][data-value="30"]').click()
            page.wait_for_expression('ORDER_RESEARCH_APP.snapshot().quote.lines.length===1')
            expect(page.locator('#err-q1')).to_be_hidden()
            expect(page.locator('#section-q1 .ui-badge-label')).to_have_css('color', 'rgb(32, 39, 42)')
            if mode == 'simple':
                edit = page.locator('#added-lines button[data-edit]')
                expect(edit).to_have_css('background-color', 'rgba(0, 0, 0, 0)')
                expect(edit).to_have_css('border-top-width', '0px')
            line = page_quote(page)['lines'][0]
            assert all(line[key] == value for key, value in [('housing', '1'), ('size', '대란'), ('pack', '30'), ('qty', '')])
            receipt['checks'].append({'check': 'Q1 real completion, individual missing-field exposure and per-group repair', 'mode': mode, 'initialSource': identity, 'line': line})
        finally:
            page.close()

    page, identity, _ = open_source('q2', 'empty', 'detailed', 390)
    try:
        gate=page.locator('#q2-prerequisite')
        expect(gate).to_be_visible()
        expect(gate.locator('.q2-preview-overlay')).to_have_css('background-color', 'rgba(255, 255, 255, 0.85)')
        gate.get_by_role('button',name='입력하기').click()
        wait_review_session(page.native_page, 'q1')
        expect(page.container).to_have_js_property('inert', False)
        expect(page.locator('#section-q1 > .accordion-trigger')).to_be_focused()
        page.native_page.keyboard.press('Tab')
        expect(page.locator('#sku-editor [data-pick="housing"]').first).to_be_focused()
        for field, value in [('housing','1'), ('size','대란'), ('pack','30')]:
            page.locator(f'#sku-editor [data-pick="{field}"][data-value="{value}"]').click()
        expect(page.locator('#added-lines .sku-entry')).to_have_count(1)
        stage=page.locator('#section-q2 > .accordion-trigger')
        if stage.get_attribute('aria-expanded') != 'true':
            stage.click()
        wait_review_session(page.native_page, 'q2')
        expect(page.container).to_have_js_property('inert', False)
        expect(gate).to_be_hidden()
        for selector, value in (('[data-line-qty]', '100'), ('[data-line-price]', '5000')):
            page.locator(selector).first.fill(value)
            page.locator(selector).first.press('Tab')
        page.wait_for_expression("(()=>{const l=ORDER_RESEARCH_APP.snapshot().quote.lines[0];return l.qty==='100'&&l.price==='5000';})()")
        page.locator('.accordion-trigger[data-open=q1]').first.click()
        wait_review_session(page.native_page, 'q1')
        expect(page.container).to_have_js_property('inert', False)
        row = page.locator('#added-lines [data-saved-row]').first
        expect(row.locator('.saved-quantity-tags > span').nth(0)).to_have_text('월 100판')
        expect(row.locator('.saved-quantity-tags > span').nth(1)).to_have_text('월 구매액 500,000원')
        assert row.locator('.saved-quantity-tags button').count() == 0
        before = page_quote(page)
        row.locator('[data-edit]').click()
        expect(page.locator('#sku-dialog')).to_be_visible()
        page.locator('#cancel-sku').click()
        expect(page.locator('#sku-dialog')).to_be_hidden()
        assert page_quote(page) == before
        box = row.bounding_box()
        assert box
        page.mouse.move(box['x'] + box['width'] * .75, box['y'] + box['height'] / 2)
        page.mouse.down()
        page.mouse.move(box['x'] + box['width'] * .2, box['y'] + box['height'] / 2, steps=8)
        page.mouse.up()
        expect(row).to_have_attribute('data-saved-open', 'true')
        row.locator('[data-remove]').click()
        expect(page.locator('#sku-delete-dialog')).to_be_visible()
        page.locator('#sku-delete-cancel').click()
        expect(page.locator('#sku-delete-dialog')).to_be_hidden()
        assert page_quote(page) == before
        receipt['checks'].append({'check': 'Q2 native numeric input -> regular Q1 tags; row edit and swipe-delete cancellation', 'initialSource': identity,
                                  'quantity': before['lines'][0]['qty'], 'price': before['lines'][0]['price'], 'cancelPreservedExactQuote': True})
    finally:
        page.close()


def check_saved_business_picker(open_source, receipt, parent):
    # Keep external DNS and the daily IANA feed out of the local directory
    # write test. Use the shipped TLD snapshot within its validity window
    # after the time-sensitive calendar and motion checks are finished.
    parent.clock.set_fixed_time('2026-12-03T03:00:00Z')
    domains = set()

    def answer_dns(route):
        params = parse_qs(urlsplit(route.request.url).query)
        name = params['name'][0]
        kind = params['type'][0]
        if kind == 'MX':
            assert name in ('gmail.com', 'example.com')
            domains.add(name)
            rrtype, answer = 15, '0 .' if name == 'example.com' else '10 mail.example.test.'
        else:
            assert name == 'mail.example.test'
            rrtype, answer = {'A': (1, '192.0.2.10'), 'AAAA': (28, '2001:db8::10')}[kind]
        route.fulfill(status=200, headers={'access-control-allow-origin': '*'}, content_type='application/dns-json',
                      json={'Status': 0, 'Question': [{'name': name + '.', 'type': rrtype}],
                            'Answer': [{'name': name + '.', 'type': rrtype, 'TTL': 60, 'data': answer}]})

    for endpoint in ('https://dns.google/resolve?**', 'https://cloudflare-dns.com/dns-query?**'):
        parent.route(endpoint, answer_dns)
    for state in ('no-sites', 'member-empty', 'new-site-save', 'duplicate-site', 'saved-picker'):
        page, _, _ = open_source('q3', state, 'detailed', 390)
        try:
            page.wait_for_expression("""document.querySelector('link[data-research-quote-style="styles.css"]')?.sheet != null""")
            if state in ('no-sites', 'member-empty'):
                expect(page.locator('#q3-sites .q3-site-accordion')).to_have_count(0)
                expect(page.locator('#add-site')).to_be_visible()
                launch = page.locator('[data-order-saved-business-open]')
                if state == 'member-empty':
                    expect(launch).to_be_hidden()
                else:
                    expect(launch).to_be_visible()
                insets = page.evaluate("""() => {
                    const box = selector => document.querySelector(selector).getBoundingClientRect();
                    const panel = box('#section-q3'), row = box('#section-q3 .r3-saved-business-actions');
                    const button = box('#add-site');
                    return [row.left-panel.left, panel.right-button.right, panel.bottom-button.bottom];
                }""")
                assert min(insets) > 0 and max(insets)-min(insets) <= 1, (state, insets)
            elif state in ('new-site-save', 'duplicate-site'):
                expect(page.locator('#site-editor-dialog')).to_be_visible()
                expect(page.locator('#site-directory-choice')).to_be_visible()
                expect(page.locator('#site-save-directory')).to_be_checked()
                if state == 'duplicate-site':
                    expect(page.locator('#site-directory-error')).to_contain_text('이미 저장된 사업장')
                    page.locator('#save-site').click()
                    expect(page.locator('#site-editor-dialog')).to_be_visible()
                else:
                    expect(page.locator('#site-directory-error')).to_be_hidden()
                    mail = page.locator('#site-email')
                    expect(mail).to_have_value('example+order-qa@gmail.com')
                    mail.fill('store@example.com')
                    mail.press('Tab')
                    expect(mail).to_have_attribute('data-domain-state', 'MAIL_DISABLED')
                    page.locator('#save-site').click()
                    expect(mail).to_have_attribute('aria-invalid', 'true')
                    expect(page.locator('#site-editor-dialog')).to_be_visible()
                    mail.fill('example+order-qa@gmail.com')
                    mail.press('Tab')
                    page.locator('#save-site').click()
                    expect(page.locator('#site-editor-dialog')).to_be_hidden()
                    page.locator('[data-order-saved-business-open]').click()
                    expect(page.locator('#saved-business-picker .q4-check-row')).to_have_count(2)
            else:
                picker = page.locator('#saved-business-picker')
                expect(picker).to_be_visible()
                guide = picker.locator('[data-directory-guide]')
                expect(guide).to_have_css('color', 'rgb(87, 101, 121)')
                expect(guide).to_have_css('white-space', 'pre-line')
                assert guide.inner_text().splitlines() == [
                    '견적에 사용할 사업장을 선택해 주세요.',
                    '이미 불러온 사업장은 최신 정보로 갱신하며,',
                    '납품 수량과 일정은 유지됩니다.']
                offsets = picker.locator('.q4-check-row').evaluate_all("""rows => rows.map(row => {
                    const center = selector => {
                        const box = row.querySelector(selector).getBoundingClientRect();
                        return box.top + box.height / 2;
                    };
                    return Math.abs(center('.q4-check-icon') - center('.q4-check-copy'));
                })""")
                assert offsets and max(offsets) <= 1, offsets
                receipt['checks'].append({'check': 'Q3 directory examples and vertically centered picker',
                                          'centerOffsets': offsets, 'guideLines': 3})
                expect(picker.locator('.qa-copy-target-heading')).to_be_hidden()
                expect(picker.locator('.q4-check-row')).to_have_count(8)
                expect(picker.locator('.directory-link')).to_have_css('color', 'rgb(49, 93, 230)')
                expect(picker.locator('.directory-link svg')).to_be_visible()
                sites = picker.locator('.directory-sites')
                assert sites.evaluate('e=>e.scrollHeight>e.clientHeight && getComputedStyle(e).overflowY==="auto"')
                height = picker.evaluate('e=>e.getBoundingClientRect().height')
                picker.locator('.directory-next').click()
                assert sites.evaluate('e=>e.scrollTop>0')
                scope = picker.locator('.directory-scope select')
                for folder, count in [('직영점', 3), ('가맹점', 4)]:
                    scope.select_option('f:' + folder)
                    choices = picker.locator('.q4-check-row:visible')
                    expect(choices).to_have_count(count)
                    choices.first.click()
                    assert abs(picker.evaluate('e=>e.getBoundingClientRect().height') - height) < 2
                expect(picker.locator('.directory-count')).to_have_text('2개 선택')
                expect(picker.locator('input:checked')).to_have_count(2)
                picker.locator('.directory-link').click()
                expect(picker).to_be_hidden()
                expect(page.locator('.directory-item')).to_have_count(8)
                expect(page.locator('dialog[open]')).to_have_count(0)
                frame_click(page.native_page, page.locator('[data-folder-create]'))
                expect(page.locator('[data-folder-name=move]')).to_be_focused()
                page.locator('[data-folder-name=move]').fill('테스트 매장')
                page.locator('.directory-move .btn.primary').click()
                expect(page.locator('.directory-location').first).to_have_text('테스트 매장')
                expect(page.locator('.directory-item:visible')).to_have_count(1)
                page.locator('[data-business-ref=business-add]').click()
                expect(page.locator('[data-folder-select=edit]')).to_have_value('f:테스트 매장')
                page.locator('[data-business-ref=business-name]').fill('테스트 신규점')
                page.locator('[data-business-ref=business-form] [type=submit]').click()
                expect(page.locator('.directory-item:visible')).to_have_count(2)
                expect(page.locator('.directory-item')).to_have_count(9)
                expect(page.locator('.directory-item:visible').filter(has_text='테스트 신규점')).to_have_count(1)
                # The retained quote still contains the closed picker and its
                # original eight rows. Check the return to Q3 and a real click
                # before counting the freshly opened directory.
                page.locator('[data-app-back]').click()
                wait_review_session(page.native_page, 'q3', 'saved-picker')
                expect(picker).to_be_hidden()
                frame_click(page.native_page, page.locator('[data-order-saved-business-open]'))
                expect(picker).to_be_visible()
                expect(picker.locator('.q4-check-row')).to_have_count(9)
                scope.select_option('f:테스트 매장')
                expect(picker.locator('.q4-check-row:visible')).to_have_count(2)
                expect(picker.locator('.q4-check-row:visible').filter(has_text='테스트 신규점')).to_have_count(1)
                receipt['checks'].append({'check': 'Q3 bounded cross-folder selection, page-only move and add, return to quote'})

        finally:
            page.close()


    page, _, _ = open_source('q3', 'saved-picker', 'simple', 390)
    try:
        picker = page.locator('#saved-business-picker')
        expect(picker).to_be_visible()
        expect(picker.locator('.directory-next')).to_have_count(0)
        expect(picker.locator('[role=status]')).to_be_empty()
        expect(picker.locator('.directory-link')).to_be_visible()
        expect(picker.locator('.directory-scope select')).to_be_hidden()
        trigger = picker.get_by_role('combobox', name='사업장 분류: 전체 (8)')
        expect(trigger).to_be_visible()
        trigger.click()
        menu = picker.get_by_role('listbox', name='사업장 분류')
        expect(menu).to_be_visible()
        expect(menu.get_by_role('option')).to_have_count(4)
        choice = picker.locator('.order-toolbar-trigger')
        choice.press('Escape')
        expect(picker).to_be_visible()
        expect(menu).to_be_hidden()
        expect(choice).to_be_focused()
        for folder, count in [('직영점', 3), ('가맹점', 4)]:
            choice.click()
            menu.get_by_role('option', name=folder+' ('+str(count)+')').click()
            rows = picker.locator('.q4-check-row:visible')
            expect(rows).to_have_count(count)
            rows.first.click()
        expect(picker.locator('.directory-count')).to_have_text('2개 선택')
        picker.locator('[data-copy-cancel]').click()
        expect(picker).to_be_hidden()
        page.locator('[data-order-saved-business-open]').click()
        expect(trigger).to_be_visible()
        expect(picker.locator('.directory-count')).to_have_text('0개 선택')
        receipt['checks'].append({'check': 'Q3 simple regular listbox, Escape, cross-folder selection and reset'})
    finally:
        page.close()

    assert domains == {'gmail.com', 'example.com'}, domains
    receipt['checks'].append({'check': 'Q3 rejects Null MX and accepts the example domain', 'dnsFixture': True})


def check_quote_phone(open_source, receipt):
    page, _, _ = open_source('q3', 'open', 'detailed', 390)
    try:
        shell = page.locator('[data-phone-for="site-store-phone"]')
        first = page.locator('#site-store-phone')
        second = page.locator('#site-store-phone-part2')
        bounds = shell.bounding_box()
        assert bounds
        position = {'x': bounds['width'] - 5, 'y': bounds['height'] / 2}
        shell.click(position=position)
        expect(first).to_be_focused()
        first.press_sequentially('15881234')
        expect(first).to_have_value('1588')
        expect(second).to_have_value('1234')
        visible = first.evaluate("""input => {
            const style = getComputedStyle(input), canvas = document.createElement('canvas');
            const context = canvas.getContext('2d');
            context.font = [style.fontWeight, style.fontSize, style.fontFamily].join(' ');
            const space = input.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
            return context.measureText(input.value).width <= space && input.scrollWidth <= input.clientWidth + 1;
        }""")
        assert visible, 'The entire four-digit representative prefix must fit before the separator'
        expect(page.locator('#site-store-phone-part3')).to_be_hidden()
        shell.click(position=position)
        expect(second).to_be_focused()
        assert second.evaluate('input => input.selectionStart') == 4
        # The required contact field and optional store field share the parser
        # but their prefix widths used to differ. Check after losing focus too.
        contact = page.locator('#site-contact-phone')
        contact.click()
        contact.press('Control+a')
        contact.press_sequentially('15881234')
        page.locator('#site-contact-phone-part2').press('Tab')
        expect(contact).to_have_value('1588')
        expect(page.locator('#site-contact-phone-part2')).to_have_value('1234')
        expect(page.locator('#site-contact-phone-part3')).to_be_hidden()
        assert contact.evaluate('input => input.scrollWidth <= input.clientWidth + 1')
        receipt['checks'].append({'check': 'Q3 whole phone field entry, representative number and suffix caret'})
    finally:
        page.close()


def check_editor_close(page, button_id):
    result = page.locator('#' + button_id).evaluate("""button => {
        const dialog = button.closest('dialog'), frame = dialog.getBoundingClientRect();
        const body = parseFloat(getComputedStyle(dialog.querySelector('.q4-regular-scroll')).paddingRight);
        const box = button.getBoundingClientRect(), path = button.querySelector('svg path');
        const ink = path.getBoundingClientRect(), stroke = parseFloat(getComputedStyle(path).strokeWidth)/2;
        return {id:button.id, width:box.width, height:box.height, body,
            top:ink.top-frame.top-stroke, right:frame.right-ink.right-stroke,
            hit:button.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2))};
    }""")
    assert result['hit'] and min(result['width'], result['height']) >= 44, result
    assert all(abs(result[edge] - result['body']) <= 1 for edge in ('top', 'right')), result


def address_geometry(page):
    expect(page.locator('#site-editor-dialog[open]')).to_be_visible()
    expect(page.locator('#address-editor-dialog[open]')).to_be_visible()
    check_editor_close(page, 'address-close')
    expect(page.locator('#address-query')).to_have_accessible_name('소재지 검색')
    expect(page.locator('label[for="address-query"]')).to_have_count(0)
    seen = page.evaluate("""() => {
        const get = id => document.getElementById(id);
        const rect = id => get(id).getBoundingClientRect();
        const parent = rect('site-editor-dialog'), child = rect('address-editor-dialog');
        const scroll = rect('address-scroll');
        const controls = ['address-query', 'address-cancel', 'address-confirm'].map(id => {
            const box = rect(id), clip = id === 'address-query' ? scroll : child;
            const hit = document.elementFromPoint(box.left + box.width/2, box.top + box.height/2);
            return {id, height:box.height, hit:get(id).contains(hit),
                inside:box.top >= clip.top && box.bottom <= clip.bottom &&
                    box.left >= clip.left && box.right <= clip.right};
        });
        return {parentWidth:parent.width, width:child.width, height:child.height, controls};
    }""")
    assert 0 < seen['width'] < seen['parentWidth'], seen
    assert all(c['hit'] and c['inside'] and c['height'] >= 40 for c in seen['controls']), seen
    return seen


def check_quote_address(open_source, receipt):
    page, _, _ = open_source('q3', 'open', 'detailed', 390)
    # Exercise the real sandboxed frame and host. Stop at the external map
    # boundary: CI neither contacts Kakao nor asserts provider availability.
    context = page.native_page.context
    target = 'https://map.kakao.com/link/search/' + quote('서울 종로구 세종대로 175')
    def map_destination(route):
        route.fulfill(status=200, content_type='text/html', body='<title>Map destination</title>')
    context.route(target, map_destination)
    try:
        assert 'allow-popups' not in page.native_page.locator('#frame').get_attribute('sandbox')
        link = page.locator('#q3-view-map')
        expect(link).to_have_attribute('href', target)
        with context.expect_page() as opened:
            link.click()
        popup = opened.value
        try:
            popup.wait_for_load_state()
            assert popup.url == target and popup.evaluate('window.opener===null')
        finally:
            popup.close()
        receipt['checks'].append({'check': 'Q3 trusted sandboxed map link opens only the example road', 'destinationIntercepted': True})
    finally:
        context.unroute(target, map_destination)
        page.close()
    for mode, width in [('detailed', 390), ('simple', 320)]:
        page, _, _ = open_source('q3', 'closed', mode, width)
        page.native_page.locator('#state-buttons [data-state="address-search"]').click()
        page.wait_for_expression("""ORDER_RESEARCH_APP.snapshot().route.state==='address-search' &&
            document.querySelector('link[data-research-quote-style="styles.css"]')?.sheet != null""")
        settle(page)
        first = address_geometry(page)
        draft = page_quote(page)
        page.locator('#address-query').click()
        expect(page.locator('#address-query')).to_be_focused()
        page.locator('#address-cancel').click()
        expect(page.locator('#address-editor-dialog')).to_be_hidden()
        check_editor_close(page, 'site-editor-close')
        page.locator('#q3-address-slot').click()
        settle(page)
        reopened = address_geometry(page)
        assert abs(first['height'] - reopened['height']) < 1, (first, reopened)
        assert draft == page_quote(page)
        receipt['checks'].append({'check': 'Q3 address search after state selection and reopen',
                                  'mode': mode, 'viewport': width, 'first': first, 'reopened': reopened})
        page.close()


def check_expired_result_clearance(page, receipt):
    # Check both sides of the short viewport breakpoint without resizing the QA frame.
    probe = page.context.new_page()
    try:
        probe.goto(page.frame.url)
        result = probe.locator('[data-order-result][data-state=expired]')
        expect(result).to_be_visible()
        probe.evaluate('document.fonts.ready')
        for width, height in [(320, 568), (360, 720), (360, 721), (375, 786), (390, 844)]:
            probe.set_viewport_size({'width': width, 'height': height})
            gaps = result.evaluate("""root=>{
                const box=selector=>root.querySelector(selector).getBoundingClientRect();
                const plot=box('.oq-plot'), dates=box('.oq-notice'), details=box('.oq-expired-details');
                return [dates.top-plot.bottom, details.top-dates.bottom, box('.oq-actions').top-details.bottom];
            }""")
            assert min(gaps) >= 8, (width, height, gaps)
            receipt['checks'].append({'check': 'Expired prices clear dates and actions',
                                      'viewport': [width, height], 'gaps': gaps})
    finally:
        probe.close()


def check_saved_ticket_edge(open_source, receipt):
    for state, kind, color in [('list', 'active', 'rgb(49, 93, 230)'), ('expired', 'expired', 'rgb(166, 180, 203)')]:
        page, source, _ = open_source('saved-quote', state, 'simple', 390)
        try:
            ticket = page.locator(f'.sq-ticket[data-saved-pass="{kind}"]').first
            expect(ticket).to_be_visible()
            ticket.hover()
            edge = ticket.evaluate("""ticket=>{
                const rim=getComputedStyle(ticket,'::after'),notch=getComputedStyle(ticket.querySelector('.sq-stub'),'::after');
                return {inset:rim.inset,shadow:rim.boxShadow,notch:notch.backgroundImage,hit:rim.pointerEvents};
            }""")
            assert edge['inset']=='0px' and edge['hit']=='none', edge
            assert color in edge['shadow'] and color in edge['notch'], edge
            receipt['checks'].append({'check': 'Saved pass hover covers the full ticket', 'pass': kind, 'source': source})
        finally:
            page.close()


def check_mobile_quote_fields(open_source, receipt):
    # Measure the actual editable controls at the smallest supported width.
    # This guards against tiny pre-focus text and clipping, not device zoom.
    for screen, state, mode, selector, count in [
            ('q3', 'open', 'simple', '#section-q3 input[data-region-query]', 2),
            ('q3', 'saved-picker', 'detailed', '#saved-business-picker .directory-scope select', 1),
            ('q4', 'open', 'simple', '#simple-preferred-date input[data-order-date-part]', 3),
            ('q4', 'missing-dialog', 'detailed', '#q4-regular-dialog input[data-order-date-part]', 3)]:
        page, _, _ = open_source(screen, state, mode, 320)
        try:
            if state == 'missing-dialog':
                check_editor_close(page, 'q4-regular-close')
                group = page.locator('#q4-contact-global')
                expect(group).to_have_accessible_name(re.compile('연락 수단.*한 가지 이상 필수'))
                assert group.get_attribute('aria-required') is None
                page.locator('#q4-regular-dialog [data-choice=delivery][data-value=ONCE]').click()
            fields = page.locator(selector + ':visible')
            expect(fields).to_have_count(count)
            for edited in (False, True):
                if edited:
                    if screen == 'q4':
                        fields.last.fill('28')
                    elif mode == 'simple':
                        fields.first.fill('전남광주통합특별시')
                    else:
                        fields.first.focus()
                boxes = fields.evaluate_all("""fields=>fields.map(field=>{
                    const rect=field.getBoundingClientRect();
                    return [parseFloat(getComputedStyle(field).fontSize), field.scrollWidth-field.clientWidth,
                        rect.left,rect.right];
                })""")
                assert len(boxes) == count and all(size >= 16 and clip <= 1 and 0 <= left < right <= 320
                                                   for size, clip, left, right in boxes), boxes
            receipt['checks'].append({'check': 'Mobile quote input size and fit', 'viewport': 320,
                                      'screen': screen, 'mode': mode, 'fields': boxes})
        finally:
            page.close()


def check_q4_order_fields(open_source, receipt):
    for state, width in [('missing', 320), ('missing', 390), ('missing-dialog', 390)]:
        page, source, _ = open_source('q4', state, 'detailed', width)
        try:
            dialog = page.locator('#q4-regular-dialog')
            if state == 'missing':
                expect(dialog).to_be_hidden()
                row = page.locator('.q4-body-item[data-error=true][data-expanded=true]')
                expect(row).to_be_visible()
                badges = row.locator('[data-q4-summary-fields][aria-invalid=true] [data-unset]')
                expect(badges).to_have_text(['주문 방식 : 미설정', '월 수량 : 미설정', '회당 수량 : 미설정'])
                expect(badges.first).to_have_css('background-color', 'rgb(255, 240, 242)')
                geometry = badges.evaluate_all("""tags=>tags.map(tag=>{
                    const range=document.createRange();range.selectNodeContents(tag);
                    const rect=tag.getBoundingClientRect(),line=tag.closest('.q4-summary-line').getBoundingClientRect();
                    return {top:rect.top,lines:range.getClientRects().length,fits:rect.left>=line.left-1&&rect.right<=line.right+1};
                })""")
                assert all(b['lines']==1 and b['fits'] for b in geometry), geometry
                if width == 320:
                    assert geometry[0]['top']==geometry[1]['top']<geometry[2]['top'], geometry
                    continue
                row.locator('[data-q4-edit-line]').click()
            expect(dialog).to_be_visible()
            expect(dialog.locator('[data-choice=delivery][aria-invalid=true][aria-pressed=false]')).to_have_count(3)
            expect(dialog.locator('[data-qty][aria-invalid=true]')).to_have_count(2)
            expect(dialog).not_to_contain_text('주문 방식을 선택해 주세요.')
            expect(dialog).to_contain_text('월 주문 수량을 입력해 주세요.')
            expect(dialog.locator('[data-section=results]')).to_have_count(0)
            closure = dialog.locator('.qa-closure-field')
            days = closure.locator('[data-day]')
            expect(days).to_have_count(7)
            expect(days.first).to_have_css('background-color', 'rgb(255, 240, 242)')
            expect(closure.locator('.qa-error')).to_have_text('매장 정기 휴무일을 선택해 주세요.')
            expect(closure.locator('.qa-error')).to_be_visible()
            days.first.click()
            expect(closure).to_have_attribute('data-error', 'false')
            expect(closure.locator('.qa-error')).to_be_hidden()
            days.first.click()
            expect(closure).to_have_attribute('data-error', 'true')
            expect(closure).to_have_css('animation-name', 'none')
            closure.locator('[data-no-closure]').check()
            expect(closure.locator('[data-day][aria-invalid=true]')).to_have_count(0)
            dialog.locator('[data-choice=delivery][data-value=ONCE]').click()
            expect(dialog.locator('[data-card-kind=once]')).to_be_visible()
            expect(dialog.locator('[data-card-kind=monthly]')).to_have_count(0)
            receipt['checks'].append({'check': 'Q4 incomplete delivery method and quantities', 'source': source})
        finally:
            page.close()
    page, _, _ = open_source('q4', 'missing', 'simple', 390)
    try:
        expect(page.locator('#simple-order-kinds .period-placeholder')).to_have_text('주문 유형을 선택해주세요')
        expect(page.locator('#simple-flex-basis [role=listbox]')).to_have_text('')
        expect(page.locator('#simple-preferred-date input[aria-invalid=true]')).to_have_count(1)
        for part in ('year', 'month', 'day'):
            field = page.locator(f'#simple-preferred-date [data-order-date-part={part}]')
            expect(field).to_have_attribute('aria-invalid', 'true' if part == 'day' else 'false')
        assert page.locator('#simple-preferred-date').evaluate('''field=>{
            const [year,month,day] = [...field.querySelectorAll('input')].map(input=>getComputedStyle(input).color);
            return year===month && year!==day;
        }''')
    finally:
        page.close()
    observed = {}
    for mode in ('simple', 'detailed'):
        page, _, _ = open_source('q4', 'open', mode, 390)
        try:
            if mode == 'detailed':
                check_editor_close(page, 'q4-regular-close')
                choices = page.locator('#q4-regular-fields [data-section=delivery] > .qa-mode-choices')
                expect(choices).to_be_visible()
                expect(choices.locator('button')).to_have_count(3)
                observed[mode] = choices.evaluate("""choices=>{
                    const css=getComputedStyle(choices), button=getComputedStyle(choices.firstElementChild);
                    return [css.backgroundColor, css.paddingLeft, css.columnGap, button.borderTopLeftRadius, button.minHeight];
                }""")
                assert observed[mode] == ['rgba(0, 0, 0, 0)', '0px', '8px', '999px', '44px'], observed[mode]
            if mode == 'simple':
                expect(page.locator('#simple-date-clear')).to_have_count(0)
                methods = page.locator('#simple-order-kinds [role=listbox]')
                picker = page.locator('#simple-flex-basis [role=listbox]')
                expect(page.locator('.simple-order-picker button, .simple-order-picker .period-label')).to_have_count(0)
                expect(methods).to_have_accessible_name('주문 방식')
                expect(picker).to_have_accessible_name('소진 시 주문 주기')
                assert not re.search(r'기간 단위|\d+\s*/\s*\d+', page.locator('.simple-order-picker').inner_text())
                for wheel in (methods, picker):
                    expect(wheel).to_be_visible()
                    expect(wheel).to_have_attribute('aria-orientation', 'vertical')
                    guide = wheel.evaluate("""el => {
                        const css = getComputedStyle(el.closest('.period-track'), '::before');
                        return [css.backgroundColor,css.borderTopWidth,css.borderBottomWidth];
                    }""")
                    assert guide == ['rgba(0, 0, 0, 0)', '1px', '1px'], guide
                expect(methods.locator('[role=option]')).to_have_text(['소진 시 주문','정기 주문','1회 주문'])
                expect(picker.locator('[role=option]')).to_have_text(['매일','2 ~ 3일','1주 단위','2주 단위','월 단위'])
                expect(picker.locator('[aria-selected=true]')).to_have_text('매일')
                observed[mode] = page.locator('.simple-order-picker').evaluate("""root=>{
                    return [...root.querySelectorAll('[role=listbox]')].map(wheel=>{
                        const row=wheel.querySelector('[aria-selected=true]').getBoundingClientRect();
                        const box=wheel.getBoundingClientRect();
                        return {x:box.x, width:box.width, offset:row.y+row.height/2-box.y-box.height/2};
                    });
                }""")
                assert all(abs(col['offset']) < 1 for col in observed[mode]), observed[mode]
                left, right = observed[mode]
                assert left['x'] + left['width'] <= right['x']+1, observed[mode]
                picker.evaluate('list => list.scrollTop = list.scrollHeight')
                expect(picker.locator('[aria-selected=true]')).to_have_text('월 단위')
                picker.press('ArrowUp')
                expect(picker.locator('[aria-selected=true]')).to_have_text('2주 단위')
                picker.press('Home')
                expect(picker.locator('[aria-selected=true]')).to_have_text('매일')
                picker.press('ArrowDown')
                expect(picker.locator('[aria-selected=true]')).to_have_text('2 ~ 3일')
                page.locator('#simple-preferred-date [data-order-calendar-open]').click()
                calendar = page.locator('#order-common-calendar')
                expect(calendar).to_be_visible()
                expect(calendar).to_have_css('width', '304px')
                expect(calendar.locator('.qa-calendar-grid')).to_have_css('column-gap', '3px')
                expect(calendar.locator('[data-order-calendar-nav="1"]')).to_have_css('background-color', 'rgba(0, 0, 0, 0)')
                calendar.locator('[data-order-calendar-close]').click()
                expect(calendar).to_be_hidden()
                # Drag the method wheel by one row. A period specific to the
                # previous method must never commit after this transition.
                methods.scroll_into_view_if_needed()
                rect = methods.bounding_box()
                x, y = rect['x'] + rect['width']/2, rect['y'] + rect['height']/2
                page.mouse.move(x,y)
                page.mouse.down()
                page.mouse.move(x,y-rect['height']/3,steps=5)
                page.mouse.up()
                expect(methods.locator('[aria-selected=true]')).to_have_text('정기 주문')
                expect(picker.locator('[role=option]')).to_have_text(['1주 단위','2주 단위','월 단위'])
                expect(picker.locator('[aria-selected=true]')).to_have_text('1주 단위')
                methods.focus()
                picker.hover()
                page.mouse.wheel(0, 100)
                page.native_page.wait_for_timeout(300)  # Include scroll snap and the 115 ms settle fallback.
                expect(picker.locator('[aria-selected=true]')).to_have_text('1주 단위')
                picker.press('Home')
                picker.hover()
                page.mouse.wheel(0, 100)
                expect(picker.locator('[aria-selected=true]')).to_have_text('2주 단위')
                methods.locator('[data-simple-kind=ONCE]').click()
                expect(methods.locator('[aria-selected=true]')).to_have_text('1회 주문')
                expect(picker).to_have_attribute('aria-disabled', 'true')
                expect(picker).to_have_text('')
                expect(picker.locator('[role=option]')).to_have_count(0)
            if mode == 'detailed':
                pair = page.locator('.qa-order-quantity-pair').first
                measure = pair.evaluate("""row=>{
                    function baseline(node) {
                        const range=document.createRange();range.selectNodeContents(node);
                        const bounds=range.getBoundingClientRect(), css=getComputedStyle(node);
                        const context=document.createElement('canvas').getContext('2d');
                        context.font=css.fontWeight+' '+css.fontSize+' '+css.fontFamily;
                        const measure=context.measureText('가Mg');
                        return bounds.top+(bounds.height+measure.fontBoundingBoxAscent-measure.fontBoundingBoxDescent)/2;
                    }
                    return {unit:baseline(row.querySelector('.qa-unit')), frequency:baseline(row.querySelector('[data-frequency-value]'))};
                }""")
                assert abs(measure['unit'] - measure['frequency']) < 2, measure
        finally:
            page.close()
    receipt['checks'].append({'check': 'Q4 simple uses linked vertical wheels, detailed keeps buttons and a shared quantity baseline',
                              'choices': observed, 'baseline': measure})


def check_delivery_insets(open_source, receipt):
    page, source, _ = open_source('q4', 'mixed', 'detailed', 320)
    try:
        expect(page.locator('#section-q3 > .accordion-trigger > .stage-check')).to_have_attribute('data-state', 'draft-valid')
        sites = page_quote(page)['locations']
        assert len(sites) == 2 and all(s['road'] and s['email'] and not s['providerId'] for s in sites)
        item = page.locator('#section-q4 .q4-body-item').first
        toggle = item.locator('.q4-body-toggle')
        expect(toggle).to_have_attribute('aria-expanded', 'false')
        toggle.click()
        expect(toggle).to_have_attribute('aria-expanded', 'true')
        lines = item.locator('.q4-body-site').first.locator('.q4-summary-line')
        expect(lines).to_have_count(2)
        ready = lines.first.locator('.q4-summary-tag, .saved-quantity-tag')
        expect(ready).to_have_text(['소진 시 주문', '1회 10판'])
        pending = lines.last.locator('[data-unset]')
        expect(pending).to_have_text('월 수량 : 미설정')
        for tag in ready.all():
            expect(tag).to_have_css('color', 'rgb(52, 68, 91)')
            expect(tag).to_have_css('background-color', 'rgb(223, 230, 239)')
        expect(pending).to_have_css('background-color', 'rgb(232, 237, 243)')
        top, next_top, bottom = item.locator('.q4-body-site').first.locator(
            '.q4-summary-line :is(.q4-summary-tag, .saved-quantity-tag)').evaluate_all(
                'tags => tags.map(tag => tag.getBoundingClientRect().top)')
        assert top == next_top < bottom, (top, next_top, bottom)
        controls = item.locator('.q4-item-controls')
        edit = controls.get_by_role('button', name='수정하기')
        reassign = controls.get_by_role('button', name='납품 사업장 변경')
        expect(edit).to_be_visible()
        expect(reassign).to_be_visible()
        expect(reassign).to_have_css('background-color', 'rgb(224, 233, 255)')
        expect(item.locator('button[data-delete-allocation]')).to_have_count(2)
        before = page_quote(page)
        item.locator('.allocation-summary-copy').first.click()
        expect(page.locator('#q4-regular-dialog')).to_be_hidden()
        edit.click()
        expect(page.locator('#q4-regular-dialog')).to_be_visible()
        expect(page.locator('#q4-regular-title .q4-spec-badge')).to_have_count(3)
        assert '·' not in page.locator('#q4-regular-title').inner_text()
        page.locator('#q4-regular-close').click()
        expect(page.locator('#q4-regular-dialog')).to_be_hidden()
        assert page_quote(page) == before
        settle(page)
        offsets = item.evaluate("""card => {
          const bounds = selector => card.querySelector(selector).getBoundingClientRect();
          const outer = card.getBoundingClientRect(), action = bounds('.q4-item-controls button:first-child'), rightAction = bounds('[data-q4-select-sites]');
          return {title: bounds('.q4-body-heading-copy').left - outer.left,
            indicator: outer.right - bounds('.q4-body-chevron').right,
            site: bounds('.allocation-summary-copy').left - outer.left,
            action: action.left - outer.left, right: outer.right - rightAction.right, bottom: outer.bottom - action.bottom};
        }""")
        assert all(abs(offsets[key] - 16) < 1 for key in ('title', 'indicator', 'site', 'action', 'right')), offsets
        assert abs(offsets['bottom'] - 12) < 1, offsets
        toggle.click()
        expect(toggle).to_have_attribute('aria-expanded', 'false')
        expect(item.locator('.q4-body-panel-inner')).to_have_js_property('inert', True)
        receipt['checks'].append({'check': 'Q4 nested order details keep consistent insets', 'source': source, 'offsets': offsets})
    finally:
        page.close()


def confirmation_presentation(page, reference=False):
    return page.evaluate("""reference=>{
        const surface=document.querySelector(reference?'#quote-mode-dialog':'dialog.oq-dialog[open]'),
          panel=reference?surface.querySelector('.q1-confirm'):surface,
          title=panel.querySelector(reference?'h2':'.oq-dialog-title'),
          group=reference?panel.querySelector('.ui-transaction-group'):panel,
          css=getComputedStyle(surface),inside=getComputedStyle(panel),heading=getComputedStyle(title);
        const buttons=[...panel.querySelectorAll(reference?'.ui-transaction-action':'.oq-choice')].map(node=>{
          const c=getComputedStyle(node);return {height:node.getBoundingClientRect().height,
            radius:c.borderRadius,background:c.backgroundColor,color:c.color,fontSize:c.fontSize,
            fontWeight:c.fontWeight,lineHeight:c.lineHeight};
        });
        return {width:surface.getBoundingClientRect().width,radius:reference?inside.borderRadius:css.borderRadius,
          background:inside.backgroundColor,padding:[inside.paddingTop,inside.paddingRight,inside.paddingBottom,inside.paddingLeft],
          title:{fontSize:heading.fontSize,fontWeight:heading.fontWeight,lineHeight:heading.lineHeight},
          gap:getComputedStyle(group).columnGap,buttons};
    }""", reference)


def mode_motion_checks(open_source, receipt):
    for mode, other in [('simple', 'detailed'), ('detailed', 'simple')]:
        page, identity, provenance = open_source('q1', 'selected', mode, 390)
        try:
            page.native_page.emulate_media(reduced_motion='no-preference')
            settle(page)
            before = page_quote(page)
            page.evaluate('''() => {
                const dialog=document.getElementById('quote-mode-dialog'),panel=dialog.querySelector('.q1-confirm');
                const trace=window.__quoteModeNative={samples:[],done:false};let start=null;
                const sample=()=>{
                    if(dialog.open&&start===null)start=performance.now();
                    if(start!==null){const css=getComputedStyle(panel),m=new DOMMatrixReadOnly(css.transform);
                        trace.samples.push({elapsed:performance.now()-start,x:m.a,y:m.d,transform:css.transform,
                            backdrop:getComputedStyle(dialog,'::backdrop').backdropFilter,dialogOpen:dialog.open});
                        if(performance.now()-start>650){trace.done=true;return;}}
                    requestAnimationFrame(sample);
                };requestAnimationFrame(sample);
            }''')
            page.locator('#research-order-trigger').click()
            page.locator('#research-order-mode-' + other).click()
            expect(page.locator('#quote-mode-dialog')).to_be_visible()
            expect(page.locator('#quote-mode-dialog [data-mode-option]')).not_to_be_checked()
            page.wait_for_expression('window.__quoteModeNative?.done===true')
            trace = page.evaluate('window.__quoteModeNative')
            assert any(sample['x'] > 1.001 and sample['y'] < .999 for sample in trace['samples']), trace
            assert any(sample['y'] > 1.001 and sample['x'] < .999 for sample in trace['samples']), trace
            assert trace['samples'][-1]['backdrop'] == 'blur(4px)', trace['samples'][-1]
            label = 'q1-mode-' + mode + '-to-' + other + '-390'
            captured = page.evaluate(CAPTURE, {'expected': identity, 'label': label})
            captured.update(provenance=provenance, interaction=['retained header selector', other + ' mode row'],
                            motionPreference='no-preference; capture after actual entry motion')
            write_json(OUT / (label + '.dom-paint.json'), captured)
            write_json(OUT / (label + '.chrome-layout.json'), chrome_layout(page))
            page.screenshot(OUT / (label + '.viewport.png'))
            screenshot = screenshot_identity(OUT / (label + '.viewport.png'))
            page.evaluate('''() => {
                const dialog=document.getElementById('quote-mode-dialog'),panel=dialog.querySelector('.q1-confirm');
                const trace=window.__quoteModeCloseNative={samples:[],done:false};let start=null;
                const sample=()=>{
                    if(dialog.classList.contains('is-closing')&&start===null)start=performance.now();
                    if(start!==null){const m=new DOMMatrixReadOnly(getComputedStyle(panel).transform);
                        trace.samples.push({elapsed:performance.now()-start,x:m.a,y:m.d,dialogOpen:dialog.open});
                        if(!dialog.open){trace.done=true;return;}}
                    requestAnimationFrame(sample);
                };requestAnimationFrame(sample);
            }''')
            page.locator('#quote-mode-dialog [data-mode-cancel]').click()
            expect(page.locator('#quote-mode-dialog')).to_be_hidden()
            page.wait_for_expression('window.__quoteModeCloseNative?.done===true')
            close_trace = page.evaluate('window.__quoteModeCloseNative')
            assert any(sample['dialogOpen'] and sample['y'] < .65 for sample in close_trace['samples']), close_trace
            expect(page.locator('#research-order-trigger')).to_be_focused()
            assert page_quote(page) == before
            page.native_page.emulate_media(reduced_motion='reduce')
            page.locator('#research-order-trigger').click()
            page.locator('#research-order-mode-' + other).click()
            expect(page.locator('#quote-mode-dialog')).to_be_visible()
            reduced = page.locator('#quote-mode-dialog>.q1-confirm').evaluate('''panel=>({
                transform:getComputedStyle(panel).transform,activeAnimations:panel.getAnimations().filter(a=>a.playState==='running').length})''')
            assert reduced['activeAnimations'] == 0 and reduced['transform'] in ('none', 'matrix(1, 0, 0, 1, 0, 0)'), reduced
            appearance = confirmation_presentation(page, reference=True)
            if 'commonConfirmation' in receipt:
                assert appearance == receipt['commonConfirmation'], 'Simple and detailed modes must consume one common confirmation style'
            else:
                receipt['commonConfirmation'] = appearance
            page.locator('#quote-mode-dialog [data-mode-cancel]').click()
            expect(page.locator('#quote-mode-dialog')).to_be_hidden()
            expect(page.locator('#research-order-trigger')).to_be_focused()
            receipt['checks'].append({'check': 'C631 retained Popup 6 anisotropic entry, softfocus, opt-in defaults, cancel focus and reduced motion',
                'initialSource': identity, 'mode': mode, 'trace': trace, 'closeTrace': close_trace, 'reducedMotion': reduced, 'cancelPreservedExactQuote': True,
                'reference': 'https://drive.google.com/file/d/1Rv5rgxmTdxA72snoo6lNZHBqqs6MjPSY/view',
                'geometry': label + '.dom-paint.json', 'nativeLayout': label + '.chrome-layout.json', 'screenshot': screenshot})
        finally:
            page.native_page.emulate_media(reduced_motion='reduce')
            page.close()



def main():
    OUT.mkdir(parents=True, exist_ok=True)
    receipt = {'format': 'order-research-quote-feedback/v1', 'status': 'RUNNING', 'nativeExecution': False,
               'checks': [], 'captures': [], 'reviewHoldUnchanged': True, 'userAcceptance': False, 'figmaWrite': False,
               'limits': ['Captures cover their listed fixtures and viewports.', 'User review of Q1/Q2 remains on HOLD.',
                          'No deployment, production integration or Figma acceptance is implied.']}
    cfg, host, browser, driver, log = {}, None, None, None, None
    phase, errors, responses, documents, resources, forbidden_writes, http_errors = 'prepare', [], [], [], {}, [], []

    def safe(value):
        text = str(value)
        for key in ('email', 'pass'):
            if cfg.get(key):
                text = text.replace(cfg[key], '[throwaway-owner]')
        return text

    def request_sent(request):
        if request.method in ('GET', 'HEAD', 'OPTIONS'):
            return
        parts = urlsplit(request.url)
        if parts.netloc != urlsplit(cfg['url']).netloc or (parts.path.startswith('/api/') and not parts.path.startswith('/api/ia/auth/')):
            forbidden_writes.append({'phase': phase, 'method': request.method, 'url': safe(request.url)})

    def observe(page):
        page.on('pageerror', lambda error: errors.append({'phase': phase, 'error': safe(error)}))
        page.on('console', lambda message: errors.append({'phase': phase, 'consoleError': safe(message.text),
            'location': {key: safe(value) if isinstance(value, str) else value for key, value in message.location.items()}})
            if message.type == 'error' else None)
        page.on('request', request_sent)
        page.on('response', lambda response: http_errors.append({'phase': phase, 'url': safe(response.url),
            'status': response.status, 'type': response.request.resource_type}) if response.status >= 400 else None)
        page.on('response', lambda response: responses.append(response) if response.request.resource_type in ('font', 'stylesheet', 'script') else None)
        page.on('response', lambda response: documents.append(response) if response.request.resource_type == 'document' else None)

    def resource_hashes():
        while responses:
            response = responses.pop(0)
            url = safe(response.url)
            if resources.get(url, {}).get('sha256'):
                continue
            try:
                raw = response.body()
                entry = {'url': url, 'status': response.status, 'type': response.request.resource_type,
                         'bytes': len(raw), 'sha256': sha256(raw).hexdigest(), 'buildHeader': response.headers.get('x-order-research-build')}
                if entry['type'] == 'font' and response.ok:
                    suffix = Path(urlsplit(url).path).suffix
                    suffix = suffix if suffix in ('.woff2', '.woff', '.ttf', '.otf') else '.font'
                    target = OUT / 'fonts' / (entry['sha256'] + suffix)
                    target.parent.mkdir(exist_ok=True)
                    target.write_bytes(raw)
                    entry['artifactFile'] = str(target.relative_to(OUT))
                resources[url] = entry
            except Exception as error:
                resources[url] = {'url': url, 'type': response.request.resource_type, 'bodyHashObserved': False, 'error': safe(error)}

    try:
        identity = build_identity()
        receipt['source'] = identity
        binary = os.environ.get('R3_BROWSER_BINARY') or shutil.which('google-chrome') or shutil.which('chromium')
        assert binary and Path(binary).is_file(), 'A real Chrome/Chromium binary is required; no simulated native pass is allowed'
        log = (OUT / 'host.stderr.log').open('w')
        host = subprocess.Popen(['node', 'tests/r3-browser-host.mjs'], cwd=ROOT, stdout=subprocess.PIPE, stderr=log, text=True)
        cfg = json.loads(host.stdout.readline())
        assert re.fullmatch(r'http://127\.0\.0\.1:\d+', cfg['url'])
        driver = sync_playwright().start()
        browser = driver.chromium.launch(executable_path=binary, args=['--no-sandbox'])
        receipt.update(nativeExecution=True, browserVersion=browser.version, browserBinary=str(binary), executionEnvironment='CI' if os.environ.get('CI') else 'explicit-native-run')
        context = browser.new_context(viewport={'width': 2000, 'height': 1300}, device_scale_factor=1, reduced_motion='reduce')
        parent = context.new_page()
        observe(parent)
        prepare_review_ready(parent)
        phase = 'throwaway-owner-login'
        parent.goto(cfg['url'] + '/ia?view=research-r3&screen=onboarding&state=guest-2')
        parent.locator('input[name=email]').fill(cfg['email'])
        parent.locator('input[name=password]').fill(cfg['pass'])
        parent.locator('#submit').click()
        parent.wait_for_url('**/ia?view=research-r3**')

        def open_source(screen, state, mode, width):
            nonlocal phase
            phase = '/'.join((screen, state, mode, str(width)))
            query = urlencode({'view': 'qa-lab', 'screen': f'{screen}/{state}/email', 'width': width, 'mode': mode})
            parent.goto(cfg['url'] + '/ia?' + query)
            wait_review_session(parent, screen, state)
            parent.locator('#points').click()
            parent.locator('[data-drawer-tab=settings]').click()
            parent.locator('#scale-fit').set_checked(False)
            parent.locator('#close-drawer').click()
            assert parent.locator('#focus-unit .preview-canvas').evaluate(
                'el=>new DOMMatrixReadOnly(getComputedStyle(el).transform).a') == 1
            frame = parent.frame_locator('#frame')
            source = research_snapshot_identity(frame)
            assert source['build'] == identity['build']['digest'] and source['version'] == 'current'
            assert source['route'] == {'screen': screen, 'state': state, 'variant': 'email', 'mode': mode}
            source_url = urljoin(cfg['url'], parent.locator('#frame').get_attribute('src'))
            assert urlsplit(source_url).netloc == urlsplit(cfg['url']).netloc
            parent_observation = parent.locator('#frame').evaluate('''frame=>({
                src:frame.src,rect:frame.getBoundingClientRect().toJSON(),width:frame.contentWindow.innerWidth,
                height:frame.contentWindow.innerHeight,rootCount:frame.contentDocument.querySelectorAll('#order-single').length,
                session:frame.contentDocument.getElementById('order-single').__orderResearchInspector.inspect()})''')
            assert parent_observation['rootCount'] == 1 and parent_observation['width'] == width
            page = ProductSurface(parent, parent.locator('#frame').element_handle().content_frame())
            page.container.scroll_into_view_if_needed()
            geometry = page.parent_geometry()
            assert abs(geometry['scaleX'] - 1) < .0001 and abs(geometry['scaleY'] - 1) < .0001, geometry
            assert geometry['parentViewport']['devicePixelRatio'] == 1
            matching = [response for response in documents if response.url == source_url]
            assert matching, 'Capture must hash the actually loaded iframe document response'
            response = matching[-1]
            assert response.ok
            source_html = response.body()
            source_predicate = '''expected=>{
                const root=document.getElementById('order-single'),app=window.ORDER_RESEARCH_APP;
                const inspected=root?.__orderResearchInspector?.inspect(),state=app?.snapshot();
                return inspected?.active&&!inspected.pendingRoute&&state?.build===expected.build&&
                    inspected.session.artifact===expected.artifactHash&&state.route.screen===expected.route.screen&&
                    state.route.state===expected.route.state&&state.route.mode===expected.route.mode;
            }'''
            page.wait_for_expression('(' + source_predicate + ')(' + json.dumps(source) + ')', timeout=30000)
            if screen == 'q3' and state == 'address-search':
                page.wait_for_expression("""document.querySelector('link[data-research-quote-style="styles.css"]')?.sheet != null""")
            settle(page)
            page.evaluate('scrollTo(0,0)')
            resource_hashes()
            documents.clear()
            return page, source, {
                'qaPath': '/ia?' + query, 'sourceUrl': source_url, 'sourceHtmlSha256': sha256(source_html).hexdigest(),
                'sourceHtmlBytes': len(source_html), 'parent': parent_observation, 'parentGeometry': geometry,
                'sameQaIframeRetained': True, 'sourceMutatedForCapture': False}

        qa_mode_navigation_checks(open_source, receipt)
        check_quote_phone(open_source, receipt)
        check_quote_address(open_source, receipt)
        check_mobile_quote_fields(open_source, receipt)
        check_q4_order_fields(open_source, receipt)
        check_delivery_insets(open_source, receipt)
        check_saved_ticket_edge(open_source, receipt)
        check_quote_numeric_motion(open_source, receipt)
        core_checks(open_source, receipt)
        mode_motion_checks(open_source, receipt)
        check_simple_consultation_and_regions(open_source, receipt)
        for screen, state, mode, width in MOBILE + DESKTOP + RELATED:
            page, source, provenance = open_source(screen, state, mode, width)
            try:
                label = f'{screen}-{state}-{mode}-{width}'
                captured = page.evaluate(CAPTURE, {'expected': source, 'label': label})
                native = chrome_layout(page)
                # Preserve native observations even if validation rejects this
                # capture; failed receipts never authorize Figma synchronization.
                write_json(OUT / (label + '.chrome-layout.json'), native)
                write_json(OUT / (label + '.dom-paint.json'), captured)
                page.screenshot(OUT / (label + '.viewport.png'))
                if screen in ('q1', 'q2', 'q3', 'q4'):
                    if screen == 'q3' and state == 'address-search':
                        address_geometry(page)
                    if screen == 'q1' and state == 'error':
                        assert_q1_error_header(page)
                        for group in ('housing', 'size', 'pack'):
                            assert_q1_missing_group(page, group)
                    if screen == 'q1' and mode == 'simple':
                        expect(page.locator('#q1-step-actions')).to_be_hidden()
                        if state == 'before':
                            gap = page.locator('#simple-spec-unknown').evaluate('b => b.closest(".t-acc-panel-inner").getBoundingClientRect().bottom-b.getBoundingClientRect().bottom')
                            assert abs(gap - 16) < 1, gap
                    if screen == 'q2' and state == 'error':
                        expect(page.locator('#section-q2')).to_have_css('outline-color','rgb(211, 52, 67)')
                        missing = page.locator('#q2-lines input[aria-invalid=true]')
                        expect(missing).to_have_count(1 if mode == 'simple' else 2)
                        for field in missing.all():
                            assert field.evaluate("el => getComputedStyle(el, '::placeholder').color") == 'rgb(243, 170, 180)'
                        if mode == 'simple':
                            expect(page.locator('#err-q2')).to_have_text('월 구매량을 확인해 주세요.')
                            expect(page.locator('#err-q2')).to_have_css('margin-top','4px')
                        else:
                            expect(page.locator('#err-q2')).to_have_css('clip-path','inset(50%)')
                    if screen == 'q2' and state == 'filled':
                        for group in page.locator('#section-q2 :is(.line-subtotal,#q2-aggregate)').all():
                            offset = group.evaluate("""el => {
                                const mid = node => {const r=node.getBoundingClientRect(); return r.top + r.height/2;};
                                return mid(el.querySelector(':scope > span'))-mid(el.querySelector('.t-reel'));
                            }""")
                            assert abs(offset) < 1, offset
                    assert captured['anchors']['duplicateModeSwitchVisible'] is False, 'C622 duplicate switch must be absent from paint'
                    form = captured['anchors']['form']
                    assert form['background'] == 'rgba(0, 0, 0, 0)', 'C623 calculator shares the plain white page'
                    assert form['paddingLeft'] == form['paddingRight'] == form['border'] == '0px' and form['boxShadow'] == 'none', 'No second calculator surface'
                    if width == 390:
                        assert abs(form['rect']['x'] - 24) < .1 and abs(form['rect']['width'] - 342) < .1, ('Same 24px page inset as other product screens', form)
                    for closed in captured['anchors']['closedAccordions']:
                        assert abs(closed['rect']['height'] - 52) < .1, ('Original closed accordion height is 52px', closed)
                        assert abs(closed['header']['height'] - 52) < .1 and closed['body']['height'] == 0, 'Closed content contributes no phantom padding'
                    assert page.locator('header.header').count() == 0
                if screen == 'quote-wait' and state in ('offline', 'server-error'):
                    checks = receipt.setdefault('waitErrorControls', {})
                    checks[label] = wait_error_controls(page, width, state)
                if screen == 'profile' and state == 'notification':
                    assert captured['source']['route']['panel'] == 'notifications', 'Direct notification entry must retain its actual panel'
                    expect(page.locator('[data-obm-page="notifications"] .obm-heading')).to_have_text('알림')
                    expect(page.locator('[data-notification-preferences]')).to_be_visible()
                if screen == 'quote-result' and state == 'expired':
                    expired = page.locator('[data-order-result][data-state=expired]').first
                    bars = expired.locator('.oq-series:visible').evaluate_all("""nodes=>nodes.map(n=>({
                        height:n.getBoundingClientRect().height,width:n.getBoundingClientRect().width,
                        color:getComputedStyle(n).backgroundColor,price:n.querySelector('.oq-price').textContent,disabled:n.disabled
                    }))""")
                    assert [bar['price'] for bar in bars] == ['12,540,000 원', '11,940,000 원']
                    assert all(bar['disabled'] and bar['width'] == 53 for bar in bars)
                    assert bars[0]['height'] > bars[1]['height'] and bars[0]['color'] != bars[1]['color']
                    expect(expired.locator('.oq-expired-details')).to_be_visible()
                    check_expired_result_clearance(page, receipt)
                    captured['expiredGraph'] = {'kind':'original issued prices and colors', 'bars':bars}
                if screen == 'quote-wait' and state in ('entry', 'comparing', 'delayed', 'fast-response', 'slow-response'):
                    expect(page.locator('#order-app-header [data-app-back]')).to_be_hidden()
                if screen == 'quote-result' and state == 'recompare':
                    expect(page.locator('dialog[open]')).to_have_accessible_name('어떤 조건으로 다시 비교할까요?')
                    appearance = confirmation_presentation(page)
                    expect(page.locator('dialog[open] .oq-dialog-title')).to_have_css('text-align', 'center')
                    assert appearance['width'] == min(width - 32, 320) and appearance['gap'] == '10px'
                    assert appearance['padding'] == ['28px', '24px', '24px', '24px']
                    assert all(button['height'] >= 48 for button in appearance['buttons'])
                    captured['commonConfirmation'] = appearance
                assert page.locator('#order-app-header').count() == 1
                assert captured['viewport']['devicePixelRatio'] == 1
                assert captured['viewport']['documentWidth'] <= width + 1, 'Form must not overflow the native viewport'
                fonts = native['actualFontFamilies']
                captured['fonts']['platform'] = fonts
                captured['fonts']['files'] = [system_font_identity(font) for font in fonts]
                captured['fonts']['pretendardActuallyUsed'] = any('pretendard' in font['family'].lower() and font['isCustomFont'] for font in fonts)
                assert captured['fonts']['pretendardActuallyUsed'], 'Native glyphs did not use the retained Pretendard font'
                if screen in ('q1', 'q2', 'q3', 'q4'):
                    visible_text = [item for item in captured['texts'] if item.get('text', '').strip()]
                    legacy_families = sorted({item.get('css', {}).get('fontFamily', '') for item in visible_text
                        if item.get('css', {}).get('fontFamily') and 'pretendard' not in item['css']['fontFamily'].lower()})
                    assert not legacy_families, {'legacyTextFamilies': legacy_families}
                font_resources = [entry for entry in resources.values() if entry.get('type') == 'font' and entry.get('sha256')]
                captured['fonts']['loadedResources'] = font_resources
                assert any(entry['sha256'] == identity['font']['sha256'] and urlsplit(entry['url']).path == identity['font']['url'] for entry in font_resources), 'Actual official Pretendard response bytes must match the retained hash'
                captured['provenance'] = provenance
                captured['nativeLayoutFile'] = label + '.chrome-layout.json'
                captured['motionPreference'] = 'reduce; actual observed state without screenshot animation overrides'
                scrolls = [0]
                if page.locator('dialog[open]').count() == 0:
                    height, content_height = captured['viewport']['height'], captured['viewport']['documentHeight']
                    scrolls += list(range(height, content_height, height))
                for index, offset in enumerate(scrolls):
                    page.evaluate('y=>scrollTo(0,y)', offset)
                    settle(page)
                    tile = captured if index == 0 else page.evaluate(CAPTURE, {'expected': source, 'label': label + '-scroll-' + str(index)})
                    parent_geometry = page.parent_geometry()
                    assert abs(parent_geometry['scaleX'] - 1) < .0001 and abs(parent_geometry['scaleY'] - 1) < .0001
                    path = OUT / (label + ('.viewport' if index == 0 else '.scroll-' + str(index)) + '.png')
                    page.screenshot(path)
                    screenshot = screenshot_identity(path)
                    assert screenshot['pngDimensions'] == source['viewport'], screenshot['pngDimensions']
                    captured.setdefault('screenshots', []).append({**screenshot,
                        'kind': 'viewport' if index == 0 else 'scroll-tile', 'nativeScreenshot': True, 'viewportUnchanged': True,
                        'scroll': {'x': tile['viewport']['scrollX'], 'y': tile['viewport']['scrollY']}, 'parentGeometry': parent_geometry})
                    if index:
                        tile_name = label + '.scroll-' + str(index) + '.dom-paint.json'
                        write_json(OUT / tile_name, tile)
                        captured['screenshots'][-1]['domPaint'] = tile_name
                write_json(OUT / (label + '.chrome-layout.json'), native)
                write_json(OUT / (label + '.dom-paint.json'), captured)
                receipt['captures'].append({'label': label, 'route': source['route'], 'viewport': source['viewport'],
                    'artifactHash': source['artifactHash'], 'build': source['build'], 'domPaint': label + '.dom-paint.json',
                    'nativeLayout': label + '.chrome-layout.json', 'screenshots': captured['screenshots'],
                    'elementCount': len(captured['elements']), 'rangeTextCount': len(captured['texts']), 'platformFonts': fonts})
                if screen == 'drawer' and state == 'closed':
                    opener = page.locator('[data-action=consult-ticket-detail]').first
                    expect(opener).to_be_visible(timeout=30000)
                    selection = page.locator('[name=consult-pass]').evaluate_all('nodes=>nodes.map(node=>({id:node.dataset.id,checked:node.checked}))')
                    opener.click()
                    expect(page.locator('.consult-pass-dialog')).to_be_visible()
                    settle(page)
                    detail_label = 'drawer-closed-pass-detail-simple-390'
                    detail = page.evaluate(CAPTURE, {'expected': source, 'label': detail_label})
                    detail.update(provenance=provenance, interaction=['actual consult-ticket-detail click'], sourceState='drawer/closed/email')
                    write_json(OUT / (detail_label + '.dom-paint.json'), detail)
                    write_json(OUT / (detail_label + '.chrome-layout.json'), chrome_layout(page))
                    page.screenshot(OUT / (detail_label + '.viewport.png'))
                    detail_screenshot = screenshot_identity(OUT / (detail_label + '.viewport.png'))
                    page.locator('.consult-pass-close').click()
                    expect(page.locator('.consult-pass-dialog')).to_be_hidden()
                    expect(opener).to_be_focused()
                    assert page.locator('[name=consult-pass]').evaluate_all('nodes=>nodes.map(node=>({id:node.dataset.id,checked:node.checked}))') == selection
                    receipt.setdefault('derivedCaptures', []).append({'label': detail_label, 'from': label,
                        'interaction': 'trusted detail-button click, close and return focus; selection unchanged',
                        'domPaint': detail_label + '.dom-paint.json', 'nativeLayout': detail_label + '.chrome-layout.json',
                        'screenshot': detail_screenshot})
                if screen == 'quote-result' and state == 'expired':
                    page.evaluate('scrollTo(0,0)')
                    opener = page.locator('.oq-expired-details')
                    expect(opener).to_have_text('견적 상세보기')
                    opener.click()
                    dialog = page.locator('dialog[open]')
                    expect(dialog).to_have_accessible_name('견적 상세보기')
                    expect(dialog.locator('.oq-dialog-copy')).to_contain_text('2026.11.14 ~ 2026.11.21')
                    expect(dialog.locator('.oq-dialog-copy')).not_to_contain_text('가격을 표시하지 않아요')
                    # The expired pass may repeat the two already disclosed bar amounts.
                    shown = dialog.locator('.oq-pass-amount').all_text_contents()
                    assert len(shown) == len(bars) and all(line.endswith(bar['price']) for line, bar in zip(shown, bars)), shown
                    expect(dialog.get_by_role('button', name='닫기', exact=True)).to_be_visible()
                    expect(dialog.locator('.oq-pass-flip')).to_have_count(0)
                    expect(dialog.locator('.oq-pass-consult')).to_have_text('상담 예약')
                    expect(dialog.locator('.oq-pass-cta')).to_have_text('동일한 견적 재검색')
                    settle(page)
                    edges = dialog.evaluate('''el=>{
                        const head=el.querySelector('.oq-pass-head').getBoundingClientRect();
                        const brand=el.querySelector('.oq-pass-brand').getBoundingClientRect();
                        const close=el.querySelector('.oq-pass-close'), box=close.getBoundingClientRect();
                        const offset=(box.width-parseFloat(getComputedStyle(close,'::before').width))/2;
                        return [brand.left-head.left,box.top-head.top+offset,head.right-box.right+offset];
                    }''')
                    assert max(edges) - min(edges) <= 1, edges
                    detail_label = 'quote-result-expired-details-simple-390'
                    detail = page.evaluate(CAPTURE, {'expected': source, 'label': detail_label})
                    detail.update(provenance=provenance, interaction=['actual previous-quote detail click'], sourceState='quote-result/expired/email')
                    write_json(OUT / (detail_label + '.dom-paint.json'), detail)
                    write_json(OUT / (detail_label + '.chrome-layout.json'), chrome_layout(page))
                    page.screenshot(OUT / (detail_label + '.viewport.png'))
                    detail_screenshot = screenshot_identity(OUT / (detail_label + '.viewport.png'))
                    dialog.get_by_role('button', name='닫기', exact=True).click()
                    expect(dialog).to_have_count(0)
                    expect(opener).to_be_focused()
                    receipt.setdefault('derivedCaptures', []).append({'label':detail_label, 'from':label,
                        'interaction':'trusted previous-quote detail click, previously disclosed amounts and dates, close and return focus',
                        'domPaint':detail_label + '.dom-paint.json', 'nativeLayout':detail_label + '.chrome-layout.json',
                        'screenshot':detail_screenshot})
                write_json(OUT / 'receipt.json', receipt)
            finally:
                page.close()
        narrow, _, _ = open_source('quote-wait', 'offline', 'simple', 320)
        try:
            receipt['waitErrorControls']['quote-wait-offline-simple-320'] = wait_error_controls(narrow, 320, 'offline')
        finally:
            narrow.close()
        check_saved_business_picker(open_source, receipt, parent)
        resource_hashes()
        assert not forbidden_writes, forbidden_writes
        assert not errors, errors
        receipt['status'] = 'PASS'
        receipt['checks'].append({'check': 'Measured Q1/Q2, affected Q3/Q4 and requested related source states', 'count': len(receipt['captures']),
                                  'actualSourceIdentityChecked': True, 'oneRetainedHeader': True, 'fontsVerifiedByChrome': True})
    except Exception as error:
        receipt.update(status='FAIL', failure={'phase': phase, 'message': safe(error), 'type': type(error).__name__})
        raise RuntimeError(receipt['failure']['message']) from None
    finally:
        receipt.update(errors=errors, forbiddenWrites=forbidden_writes, httpErrors=http_errors)
        resource_hashes()
        write_json(OUT / 'resources.json', list(resources.values()))
        write_json(OUT / 'receipt.json', receipt)
        if browser:
            browser.close()
        if driver:
            driver.stop()
        if host:
            host.terminate()
            try:
                host.wait(timeout=5)
            except subprocess.TimeoutExpired:
                host.kill()
        if log:
            log.close()
        print(json.dumps({'status': receipt['status'], 'captures': len(receipt['captures']), 'artifact': str(OUT.relative_to(ROOT)), 'nativeExecution': receipt['nativeExecution']}))


if __name__ == '__main__':
    main()
