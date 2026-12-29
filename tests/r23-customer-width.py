"""Measure actual customer and staff route geometry before sealing an IA build."""
import os
import shutil
import subprocess
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BINARY = os.getenv("R3_BROWSER_BINARY") or shutil.which("chromium") or shutil.which("google-chrome")

# Use the same source renderer and private module provider as the release builder.
# Loopback only, with no live account, API, remote assets or persisted data.
SOURCE_HOST = """
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {productFontUrl} from './src/server/product-fonts.mjs';
import {renderResearchApplication,serveResearchAsset} from './src/server/research-app/page.mjs';
const server=createServer(async(req,res)=>{
  try {
    const host='127.0.0.1:'+server.address().port;
    if(req.headers.host!==host||req.method!=='GET'){res.writeHead(400);res.end();return;}
    const url=new URL(req.url,'http://'+host);
    if(url.pathname===productFontUrl){
      res.setHeader('Content-Type','font/woff2');
      res.end(await readFile('public'+productFontUrl));
    }else if(url.pathname==='/ia'){
      res.setHeader('Content-Type','text/html; charset=utf-8');
      res.end(await renderResearchApplication('local',url.searchParams));
    }else if(url.pathname.startsWith('/ia/research-assets/')){
      const asset=await serveResearchAsset(url.pathname);
      res.writeHead(asset.status,Object.fromEntries(asset.headers));
      res.end(Buffer.from(await asset.arrayBuffer()));
    }else{
      res.writeHead(url.pathname==='/favicon.ico'?204:404);
      res.end();
    }
  }catch(error){
    console.error(error.message);
    res.writeHead(500);
    res.end();
  }
});
server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port));
"""


def measure(page, width, content=None, desk=False):
    page.set_viewport_size({"width": width, "height": 900})
    # Let the shared dial react to resizing before measuring the settled row.
    page.evaluate("() => new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))")
    metrics = page.evaluate("""selector=>{
      const box=x=>{const r=x.getBoundingClientRect();return [r.left,r.right]};
      const node=s=>document.querySelector(s);
      const visible=s=>[...document.querySelectorAll(s)].find(x=>x.getBoundingClientRect().width>0);
      const back=visible('[data-app-back] svg path, [data-app-back] svg polyline');
      const dial=visible('.ob-quick,.research-quick');
      const action=visible('.form-primary-actions #to-result,.oq-actions,.oq-lock-consult');
      return {
        route:document.documentElement.dataset.productScreen,
        root:box(node('#order-single')),header:box(node('#order-app-header')),
        brand:box(node('[data-app-brand]')),content:selector?box(visible(selector)):null,
        back:back?box(back):null,dial:dial?box(dial):null,action:action?box(action):null,
        separateRows:action&&dial&&(action.getBoundingClientRect().bottom<=dial.getBoundingClientRect().top||
          action.getBoundingClientRect().top>=dial.getBoundingClientRect().bottom),
        documentWidth:document.documentElement.scrollWidth
      };
    }""", content)
    margin = 0 if desk else max(0, (width - 480) / 2)
    outer = [margin, width - margin]
    assert metrics["root"] == outer and metrics["header"] == outer, metrics
    assert metrics["documentWidth"] <= width + 1, metrics
    if desk:
        return
    if width <= 480:
        # The original 390px quote form has a 24px inset.
        assert metrics["content"] == [24, width - 24], metrics
        return
    inner = [margin + 24, width - margin - 24]
    assert metrics["brand"][0] == inner[0], metrics
    if content:
        assert metrics["content"] == inner, metrics
    if metrics["back"]:
        assert abs(metrics["back"][0] - inner[0]) <= 2, metrics
    if content == "#page-form":
        assert metrics["action"], metrics
    if metrics["dial"]:
        assert metrics["dial"][1] == inner[1], metrics
        if metrics["action"]:
            assert metrics["separateRows"] or metrics["dial"][0] - metrics["action"][1] >= 10, metrics


def visit(page, screen, state, mode="simple"):
    route = {"screen": screen, "state": state, "mode": mode}
    assert page.evaluate("next=>ORDER_RESEARCH_APP.inspectRoute(next)", route) is not False, route
    expect(page.locator("html")).to_have_attribute("data-product-screen", screen)
    page.evaluate("document.fonts.ready")


def check(page, url):
    page.goto(url + "/ia?view=research-r3&screen=onboarding&state=guest-2")
    page.wait_for_function("window.ORDER_RESEARCH_APP && document.documentElement.dataset.productScreen")
    page.set_viewport_size({"width": 320, "height": 664})
    visit(page, "store-home", "normal")
    documents = page.locator('.mf-metric-row [data-mf-go="trade-documents/list"] strong')
    expect(documents).to_have_text("문서 보기")
    assert documents.evaluate("""e=>{
        const r = document.createRange();
        r.selectNodeContents(e);
        return r.getClientRects().length === 1 && e.scrollWidth <= e.clientWidth;
    }""")
    visit(page, "help-center", "home")
    row = page.locator(".sc-row").first
    row.hover()
    page.mouse.down()
    assert row.evaluate("""e=>e.matches(':active') && getComputedStyle(e).scale === '1' &&
        getComputedStyle(e,'::after').translate === '0px'""")
    page.mouse.move(0, 0)
    page.mouse.up()
    page.set_viewport_size({"width": 390, "height": 844})
    visit(page, "customer-orders", "list")
    page.locator(".cu-order-open").last.click()
    expect(page.locator("html")).to_have_attribute("data-product-screen", "order-detail")
    assert page.evaluate("scrollY") == 0
    for state in ("guest-2", "member-4"):
        visit(page, "onboarding", state)
        for width in (768, 1280, 1366, 1920):
            measure(page, width, ".ob-main")
    for screen, state, mode in (("q1", "before", "simple"), ("q3", "closed", "detailed")):
        visit(page, screen, state, mode)
        for width in (390, 768, 1366, 1920):
            measure(page, width, "#page-form")
    for screen, state, selector in [
        ("quote-result", "locked", None),
        ("quote-result", "new-detail", None),
        ("customer-orders", "list", ".page-title"),
        ("passes", "grid", ".passes-page .pass-stage"),
        ("notifications", "list", ".research-notifications-heading"),
    ]:
        visit(page, screen, state)
        measure(page, 1366, selector)
    for screen, state in (("price-workspace", "costs"), ("admin-overview", "normal"), ("supplier-home", "normal")):
        visit(page, screen, state)
        measure(page, 1366, desk=True)


def main():
    host = subprocess.Popen(["node", "--input-type=module", "-e", SOURCE_HOST],
                            cwd=ROOT, stdout=subprocess.PIPE, text=True)
    try:
        url = host.stdout.readline().strip()
        assert url.startswith("http://127.0.0.1:")
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=BINARY, args=["--no-sandbox"])
            page = browser.new_page(viewport={"width": 1366, "height": 900}, reduced_motion="reduce")
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            check(page, url)
            assert not errors, errors
            browser.close()
    finally:
        host.terminate()
        host.wait(timeout=5)


if __name__ == "__main__":
    main()
