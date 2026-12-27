"""Exercise the mobile account price editor with a signed local SQLite fixture."""
import os
import shutil
import subprocess
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BINARY = os.getenv("R3_BROWSER_BINARY") or shutil.which("chromium") or shutil.which("google-chrome")


def check_layout(page, width):
    page.set_viewport_size({"width": width, "height": 844})
    metrics = page.evaluate("""() => {
      const rect = selector => document.querySelector(selector).getBoundingClientRect();
      const table = document.querySelector('.pw-cost-table');
      const inputs = [...table.querySelectorAll('input')];
      const first = rect('[data-cost=raw]');
      return {
        document: document.documentElement.scrollWidth,
        form: table.scrollWidth, available: table.parentElement.clientWidth,
        firstY: first.y, fields: inputs.length,
        visible: inputs.every(input => {
          const r = input.getBoundingClientRect();
          return r.left >= 0 && r.right <= innerWidth + 1 && r.height >= 44 &&
            parseFloat(getComputedStyle(input).fontSize) >= 16;
        }),
        overflow: [...document.querySelectorAll('.pw-toolbar-actions,.pw-cost-heading,.pw-range,.pw-cost-cell')]
          .some(box => box.scrollWidth > box.clientWidth + 1)
      };
    }""")
    assert metrics["document"] <= width + 1, metrics
    assert metrics["form"] <= metrics["available"] + 1, metrics
    assert metrics["visible"] and not metrics["overflow"], metrics
    assert metrics["fields"] == 19 * (3 + 5 * 2), metrics
    assert metrics["firstY"] < 700, metrics
    return metrics["firstY"]


def exercise(page):
    locate = page.locator
    raw = locate("[data-cost=raw]").first
    packing = locate("[data-cost=packing]").first
    total = locate("[data-total$='/king/packed']").first
    expect(raw).to_have_value("5980")
    expect(packing).to_have_value("210")
    positions = {w: check_layout(page, w) for w in (320, 360, 375, 430, 768, 390)}
    print("First editable price by width", positions)
    expect(locate("#pw-bulk")).to_be_hidden()
    locate("[data-action=bulk-tools]").tap()
    expect(locate("#pw-pg-rate")).to_be_visible()
    locate("[data-action=bulk-tools]").tap()

    save_state = locate("#pw-save-state")
    original_status = save_state.inner_text()
    raw.tap()
    raw.fill("7000")
    expect(save_state).to_have_text("저장하지 않은 변경")
    expect(total).to_have_text("7,210원")
    locate("[data-action=undo]").tap()
    expect(raw).to_have_value("5980")
    expect(total).to_have_text("6,190원")
    expect(save_state).to_have_text(original_status)
    packing.tap()
    locate("[data-action=redo]").tap()
    expect(raw).to_have_value("7000")
    expect(save_state).to_have_text("저장하지 않은 변경")
    packing.fill("320")
    locate("[data-discount]").first.fill("10")
    expect(total).to_have_text("6,620원")

    # Completing a range must not discard the tap that commits the previous field.
    upper = locate("[data-bound=max]").first
    upper.fill("9")
    raw.tap()
    expect(raw).to_be_focused()
    expect(raw).to_have_attribute("aria-label", "1~9판 왕란 원란")
    expect(locate("#pw-jump option").nth(1)).to_have_text("1~9판")
    upper.fill("10")
    raw.tap()
    expect(raw).to_be_focused()

    locate('[data-shell="2"]').tap()
    expect(raw).to_have_value("5980")
    locate("[data-grade=king]").tap()
    expect(locate("[data-cost]")).to_have_count(38)
    locate('[data-shell="1"]').tap()
    expect(raw).to_have_value("7000")
    expect(total).to_have_text("6,620원")
    locate("[data-grade=all]").tap()

    # Resizing preserves in-progress values. The same inputs are used on desktop.
    page.set_viewport_size({"width": 1440, "height": 900})
    expect(locate("#pw-jump")).to_be_hidden()
    expect(raw).to_have_value("7000")
    page.set_viewport_size({"width": 320, "height": 640})
    locate("#pw-jump").select_option(index=17)
    target = locate(".pw-cost-table tbody tr").nth(16)
    expect(target).to_be_in_viewport()
    sticky = locate(".pw-cost-heading").bounding_box()
    assert target.bounding_box()["y"] >= sticky["y"] + sticky["height"] - 1, sticky
    expect(locate("[data-action=draft]")).to_be_in_viewport()
    locate("[data-action=tools]").tap()
    expect(locate("[data-action=versions]")).to_be_in_viewport()
    locate("[data-action=tools]").tap()
    locate("[data-action=scope]").tap()
    expect(locate("[data-grade=all]")).to_be_in_viewport()
    locate("#pw-jump").select_option(index=19)
    last = locate(".pw-cost-table tbody tr").last.locator("[data-cost=raw]").first
    last.fill("06000")
    locate("[data-action=draft]").tap()
    expect(last).to_be_focused()
    expect(last).to_be_in_viewport()
    expect(last).to_have_attribute("aria-invalid", "true")
    expect(locate("#pw-cost-error")).to_contain_text("불필요한 0")
    last.fill("0.12345")
    expect(locate("#pw-cost-error")).to_contain_text("네 자리")
    last.fill("5133")
    expect(locate("#pw-cost-error")).to_have_count(0)
    expect(last).not_to_have_attribute("aria-invalid", "true")
    locate("[data-action=draft]").tap()
    expect(locate("#pw-notice")).to_contain_text("임시저장했습니다")
    page.reload()
    expect(raw).to_have_value("7000")
    expect(packing).to_have_value("320")
    expect(total).to_have_text("6,620원")
    expect(last).to_have_value("5133")

    for menu in ("products", "classification", "carriers", "costs"):
        locate("[data-section=" + menu + "]").first.tap()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), menu
        if menu == "products":
            for audience in ("store", "consumer"):
                locate("[data-product-audience=" + audience + "]").tap()
                if audience == "consumer":
                    preview = locate("[data-action=consumer-markup]")
                    expect(preview).to_be_disabled()
                    for width in (390, 320):
                        page.set_viewport_size({"width": width, "height": 640})
                        box = preview.bounding_box()
                        assert box["width"] >= 136 and 44 <= box["height"] <= 56, box
                        assert preview.evaluate("el => el.scrollWidth <= el.clientWidth")
                cell = locate("[data-product-price]").first
                expect(cell).to_be_visible()
                bounds = cell.bounding_box()
                assert 0 <= bounds["x"] and bounds["x"] + bounds["width"] <= 320, bounds
                region = locate(".pw-product-scroll")
                title = region.locator("tbody th").first
                before = title.bounding_box()["x"]
                assert region.evaluate("element => element.scrollWidth > element.clientWidth")
                region.evaluate("element => element.scrollLeft = element.scrollWidth")
                assert abs(title.bounding_box()["x"] - before) <= 1
    expect(raw).to_have_value("7000")
    expect(last).to_have_value("5133")


def main():
    host = subprocess.Popen(
        ["node", "tests/r3-business-browser-host.mjs", "--first-price"],
        cwd=ROOT, stdout=subprocess.PIPE, text=True,
    )
    try:
        base = host.stdout.readline().strip()
        assert base.startswith("http://127.0.0.1:")
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=BINARY, args=["--no-sandbox"])
            context = browser.new_context(
                viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
                extra_http_headers={"x-test-subject": "supplier"},
            )
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(base + "/ia?view=pricing-r3")
            exercise(page)
            assert not errors, errors
            browser.close()
    finally:
        host.terminate()
        host.wait(timeout=5)


if __name__ == "__main__":
    main()
