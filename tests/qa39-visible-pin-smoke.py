"""Read-count regression for the synthetic, loopback-only QA server."""
import importlib.util
import json
import os
from pathlib import Path
import shutil
import subprocess
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import sync_playwright

testfile = Path(__file__).with_name("r3-pin-restoration-browser.py")
spec = importlib.util.spec_from_file_location("restoration", testfile)
helpers = importlib.util.module_from_spec(spec)
spec.loader.exec_module(helpers)
root = testfile.parents[1]


def run():
    server = subprocess.Popen(["node", "tests/r3-browser-host.mjs"], cwd=root, stdout=subprocess.PIPE, text=True)
    try:
        fixture = json.loads(server.stdout.readline())
        origin = fixture["url"]
        assert urlsplit(origin).hostname in ("localhost", "127.0.0.1", "::1")
        with sync_playwright() as pw:
            binary = os.environ.get("R3_BROWSER_BINARY") or shutil.which("chromium")
            browser = pw.chromium.launch(executable_path=binary)
            page = browser.new_page(viewport={"width": 1280, "height": 980})
            helpers.install_probe(page)
            page.goto(helpers.url(origin))
            page.locator('input[name=email]').fill(fixture['email'])
            page.locator('input[name=password]').fill(fixture['pass'])
            page.locator('button[type=submit]').click()
            page.wait_for_url("**/ia?view=qa-lab**")
            endpoint = "/api/ia/r3-qa/artifact?id=login%2Fempty%2Femail&width=390&version="
            present = helpers.read_json(page, endpoint + "current")["hash"]
            prior = helpers.read_json(page, endpoint + "prior-r3")["hash"]
            assert prior != present
            for key, label in [(present, "now"), (prior, "archived")]:
                anchor = dict(id="anchor-"+label, instance="login", artifactHash=key,
                              x=.29, y=.46, viewport=dict(width=390, height=844),
                              scale=1, scroll=[], layers=[])
                helpers.store_pin(page, anchor, "Synthetic " + label, width=390)
            calls = []
            def observed(request):
                u = urlsplit(request.url)
                if request.method == "GET" and "/api/ia/r3-qa/" in u.path:
                    calls.append((u.path.rsplit("/", 1)[1], dict(parse_qs(u.query))))
            page.on("request", observed)
            page.goto(helpers.url(origin, width=390))
            helpers.ready(page, present)
            page.wait_for_function("!!document.getElementById('show-previous-pins')")
            page.wait_for_load_state("networkidle")
            projections = [(q.get("projection", [""])[0], q.get("view", [""])[0]) for p,q in calls if p=="records"]
            assert ("summary","") in projections, projections
            assert ("pins","login/empty/email/390") in projections, projections
            assert all(p in ("summary","pins") for p,_ in projections), projections
            def historical(calls):
                return sum(1 for p,q in calls if p=="artifact" and q.get("artifactHash")==[prior])
            assert historical(calls)==0, calls
            cold = len(calls)
            page.locator("#hide-pins").evaluate("el=>el.click()")
            page.wait_for_load_state("networkidle")
            assert not any(p in ("records","legacy","artifact") for p,_ in calls[cold:]), calls[cold:]
            page.locator("#hide-pins").evaluate("el=>el.click()")
            page.wait_for_load_state("networkidle")
            assert historical(calls)==0
            start = len(calls)
            with page.expect_response(lambda r: urlsplit(r.url).path.endswith('/artifact') and parse_qs(urlsplit(r.url).query).get("artifactHash")==[prior]) as loaded:
                helpers.show_previous_pins(page)
            assert loaded.value.status==200
            page.wait_for_load_state("networkidle")
            explicit = calls[start:]
            assert historical(explicit)==1, explicit
            assert all(q.get("view")==["login/empty/email/390"] for p,q in explicit if p in ("legacy","records")), explicit
            receipt = dict(browser=browser.version, currentPinQueries=projections.count(("pins","login/empty/email/390")),
                           defaultHistorical=0, hiddenAdditional=0, explicitHistorical=1, sqlite="loopback synthetic")
            path=root/"artifacts/qa39-visible-pins.json"
            path.parent.mkdir(parents=True,exist_ok=True)
            path.write_text(json.dumps(receipt,indent=2))
            print(json.dumps(receipt))
            browser.close()
    finally:
        server.terminate()
        server.wait(timeout=5)


if __name__ == "__main__":
    run()
