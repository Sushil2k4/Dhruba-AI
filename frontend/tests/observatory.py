"""Read-only regression checks for the overview and console. Requires Chrome."""

from playwright.sync_api import expect, sync_playwright


def run():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        page = browser.new_page(reduced_motion="reduce")
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto("http://localhost:5173/")
        expect(page.locator("canvas.painted")).to_have_count(0)
        page.get_by_role("button", name="Go to Architecture").click()
        stations = page.locator(".station")
        expect(stations).to_have_count(7)
        for station in stations.all():
            station.focus()
            expect(page.locator(".node-info h3")).to_have_text(station.inner_text())
        page.get_by_role("button", name="Go to Error budget").click()
        slider = page.get_by_label("Failed requests", exact=True)
        for key, budget, burn in [
            ("Home", "100% left", "0.0×"),
            ("End", "100% over", "2.0×"),
        ]:
            slider.press(key)
            expect(page.get_by_text(budget, exact=True)).to_be_visible()
            expect(page.get_by_text(burn, exact=True)).to_be_visible()
        page.get_by_role("button", name="Go to Incident response").click()
        for step in page.locator(".milestone button").all():
            step.click()
            expect(step).to_have_attribute("aria-expanded", "true")

        page.locator("nav").get_by_text("Dashboard").click()
        for window in ("5m", "15m", "1h"):
            page.get_by_role("button", name=window, exact=True).click()
            expect(
                page.get_by_text("Error budget remaining · " + window)
            ).to_be_visible()
            page.locator(".recharts-area-curve").first.wait_for(state="attached")
            labels = page.locator(".chart .recharts-cartesian-axis-tick-value")
            percentages = [s for s in labels.all_text_contents() if s.endswith("%")]
            assert percentages and all(len(s) <= 7 for s in percentages), percentages

        page.locator("nav").get_by_text("Incidents").click()
        page.locator(".record, .history, .panel h3").first.wait_for()
        if page.locator(".record").count():
            record = page.locator(".record").first
            incident = record.locator("small").inner_text().split(" · ")[0]
            search = page.get_by_label("Search incidents")
            search.press_sequentially("nonexistent incident")
            expect(search).to_have_value("nonexistent incident")
            page.get_by_text("Clear filters").click()
            search.press_sequentially(incident)
            expect(search).to_have_value(incident)
            expect(page.locator(".record")).to_have_count(1)
            record.click()
            expect(page.get_by_text("Incident timeline")).to_be_visible()
            page.get_by_text("Incident history", exact=True).click()
            expect(search).to_have_value(incident)
        assert not errors, errors
        browser.close()
        print("Overview controls, chart labels and incident history passed.")


if __name__ == "__main__":
    run()
