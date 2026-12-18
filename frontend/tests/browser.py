"""Read-only smoke checks for the running console. Requires Playwright and Chrome."""

from playwright.sync_api import expect, sync_playwright


def run():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        page = browser.new_page(reduced_motion="reduce")
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.goto("http://localhost:5173/")
        # Client-side navigation must unmount the old page cleanly.
        page.locator(".hero a").first.click()
        expect(page.locator(".chart")).to_be_visible()
        for window in ("15m", "1h", "5m"):
            page.get_by_role("button", name=window, exact=True).click()
            expect(
                page.get_by_text("Error budget remaining · " + window)
            ).to_be_visible()
        page.get_by_text("View history", exact=False).first.click()
        expect(page.locator("h2")).to_have_text("Incidents")
        page.locator(".title a").click()
        expect(page.locator(".controls")).to_be_visible()
        page.locator(".brand").click()
        page.locator(".hero a").last.click()
        expect(page.locator(".controls")).to_be_visible()
        for name, selector in [
            ("Overview", ".hero"),
            ("Dashboard", ".chart"),
            ("Incidents", ".title"),
            ("Reliability Lab", ".controls"),
        ]:
            page.locator("nav").get_by_text(name).click()
            expect(page.locator(selector)).to_be_visible()
            expect(page.locator("nav .active")).to_have_text(name)
            for width in (1440, 768, 390, 320):
                page.set_viewport_size({"width": width, "height": 860})
                page.wait_for_function(
                    "document.documentElement.scrollWidth <= window.innerWidth"
                )
        page.route(
            "**/api/metrics/overview*",
            lambda route: route.fulfill(status=503, json={"detail": "Test outage"}),
        )
        page.locator("nav").get_by_text("Dashboard").click()
        expect(page.get_by_text("Test outage")).to_be_visible()
        assert not errors, errors
        browser.close()
        print("Navigation, window controls, layout and error visibility passed.")


if __name__ == "__main__":
    run()
