"""Check the live result renderer's two back-card affordances in Chromium."""
import json
import os
from pathlib import Path
import shutil
import subprocess
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SOURCE = """
import {gunzipSync} from 'node:zlib';
import {quoteFiles} from './src/server/r3-product-sources.mjs';
import {getResearchQuoteSource} from './src/server/research-app/quote-source-adapter.mjs';
import {researchQuoteCss} from './src/server/research-app/quote-style.mjs';
const file='web/quote-result-screen.mjs';
const source=getResearchQuoteSource(file,gunzipSync(Buffer.from(quoteFiles[file],'base64')).toString());
const bundled=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
console.log(JSON.stringify({script:String(bundled.mountQuoteResult),css:bundled.quoteResultScreenCss+researchQuoteCss}));
"""
assets = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', SOURCE], cwd=ROOT))
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('R3_BROWSER_BINARY') or shutil.which('chromium'))
    for width in [320, 390, 1280]:
        page = browser.new_page(viewport={'width':width,'height':844}, reduced_motion='reduce')
        page.set_content('<main id="order-single"><section id="fixture"></section></main>')
        page.add_style_tag(content=assets['css'])
        page.evaluate('''mount => {
          const result=eval('('+mount+')')(document.getElementById('fixture'),{brand:false});
          result.show({state:'saving',current:'12000',proposed:'10000',difference:'2000',
            issued:Date.now(),end:Date.now()+600000});
        }''', assets['script'])
        current = page.locator('.oq-series[data-kind=current]')
        offer = page.locator('.oq-series[data-kind=proposed]')
        assert page.locator('.oq-back-label:visible').count() == 0
        current.focus()
        current.press('Enter')
        for kind,control in [('proposed',offer),('current',current)]:
            back = control.locator('.oq-back-label')
            back.wait_for(state='visible')
            assert page.locator('.oq-back-label:visible').count() == 1
            assert control.evaluate("b=>b.dataset.front==='false' && !!b.getAttribute('aria-label')")
            paint = back.evaluate('''label => {
              const icon=getComputedStyle(label,'::after'),rect=label.getBoundingClientRect();
              return {size:[icon.width,icon.height],mask:icon.maskImage,color:icon.backgroundColor,
                inside:document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)?.closest('button')===label.closest('button')};
            }''')
            assert paint['size'] == ['13px','13px'] and 'svg+xml' in paint['mask'] and paint['inside'],paint
            assert paint['color'] == ('rgb(255, 255, 255)' if kind == 'proposed' else 'rgb(83, 95, 112)'),paint
            if kind == 'proposed':
                rect = back.bounding_box()
                page.mouse.click(rect['x']+rect['width']/2,rect['y']+rect['height']/2)
            else:
                control.focus()
                control.press('Space')
        assert current.get_attribute('data-front') == 'true'
        current.press('Enter')
        assert page.locator('.oq-back-label:visible').count() == 0
        print(width,'px graph → current → proposed → current → graph; 13px masked SVG on each exposed strip')
        page.close()
    browser.close()
