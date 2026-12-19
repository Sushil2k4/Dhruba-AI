"""Read-only checks for operational views with and without WebGL. Requires Chrome."""

from playwright.sync_api import expect, sync_playwright


def run():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        errors = []
        for fallback in (False, True):
            page = browser.new_page(
                viewport={"width": 390 if fallback else 1280, "height": 860},
                reduced_motion="reduce" if fallback else "no-preference",
            )
            page.on("pageerror", lambda error: errors.append(str(error)))
            if fallback:
                page.add_init_script("""
                const context = HTMLCanvasElement.prototype.getContext;
                HTMLCanvasElement.prototype.getContext = function(type, settings) {
                  return type === "webgl2" ? null : context.call(this, type, settings);
                }
                """)
            page.goto("http://localhost:5173/dashboard")
            orbit = page.locator(".read-orbit")
            orbit.wait_for()
            if fallback:
                expect(page.locator(".wireframe")).to_be_visible()
                expect(page.locator("canvas.ready")).to_have_count(0)
                expect(page.locator(".hold")).to_be_hidden()
            else:
                page.get_by_role("button", name="Pause motion").click()
                expect(page.locator(".console")).to_have_attribute("data-paused", "")
                page.get_by_role("button", name="Resume motion").click()
            for label in ("P95 latency", "Throughput", "Budget left", "Success"):
                orbit.click()
                expect(page.locator(".orbit-caption small")).to_have_text(label)

            nav = page.locator("nav")
            nav.get_by_text("Reliability Lab").click()
            for name in ("Traffic", "Prometheus", "Commerce API"):
                node = page.locator(".target").filter(has_text=name)
                node.click()
                expect(node).to_have_attribute("aria-pressed", "true")
                expect(page.locator(".focused-data")).not_to_have_text("")

            nav.get_by_text("Incidents").click()
            page.locator(".history, .no-records").first.wait_for()
            if page.locator(".record-row").count():
                for selector in (".severity button", ".filter-by"):
                    chip = page.locator(selector).first
                    chip.click()
                    expect(chip).to_have_attribute("aria-pressed", "true")
                    chip.click()
                    expect(chip).to_have_attribute("aria-pressed", "false")
            if page.locator(".plot a").count():
                page.locator(".plot a").last.click()
                expect(page.locator(".timeline")).to_be_visible()
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            page.close()
        browser.close()
        assert not errors, errors
        print("Orbit, node selection, filters and fallback checks passed.")


if __name__ == "__main__":
    run()
