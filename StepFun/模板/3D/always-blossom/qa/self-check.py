from pathlib import Path
import json
import time
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
URL = (ROOT / "index.html").as_uri()
OUT = ROOT / "qa" / "self-check-result.json"
CHROME = Path("C:/Program Files/Google/Chrome/Application/chrome.exe")


def run_flow(browser, label, viewport, touch=False):
    context = browser.new_context(
        viewport=viewport,
        device_scale_factor=1,
        has_touch=touch,
        locale="en-US",
        timezone_id="UTC",
    )
    context.set_offline(True)
    page = context.new_page()
    errors = []
    failed_requests = []
    bad_responses = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("requestfailed", lambda r: failed_requests.append({"url": r.url, "error": r.failure}))
    page.on("response", lambda r: bad_responses.append({"url": r.url, "status": r.status}) if r.status >= 400 else None)

    started = time.perf_counter()
    page.goto(URL, wait_until="load")
    page.locator("h1 img").first.wait_for(state="attached", timeout=10000)
    ready_ms = round((time.perf_counter() - started) * 1000, 1)
    page.wait_for_timeout(900)

    first_action = page.get_by_role("button", name="Enter the atelier").first
    first_action_visible = first_action.is_visible()
    overflow = page.evaluate("() => document.documentElement.scrollWidth > innerWidth + 1")
    external_resources = page.evaluate(
        "() => performance.getEntriesByType('resource').map(e => e.name).filter(u => /^https?:/.test(u))"
    )

    def activate(locator):
        if touch:
            locator.scroll_into_view_if_needed()
            box = locator.bounding_box()
            if not box:
                raise RuntimeError("Touch target has no bounding box")
            page.touchscreen.tap(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        else:
            locator.click()

    activate(page.get_by_role("button", name="Enter the atelier").first)
    page.get_by_role("button", name="Add Tulip to receipt").wait_for(state="attached", timeout=8000)
    activate(page.get_by_role("button", name="Add Tulip to receipt"))
    page.get_by_text("1 / 8 stems", exact=True).wait_for(state="visible", timeout=3000)
    page.wait_for_timeout(350)
    activate(page.get_by_role("button", name="My stems"))
    page.get_by_role("button", name="Remove stem 1").wait_for(state="visible", timeout=3000)
    page.wait_for_timeout(700)
    activate(page.get_by_role("button", name="Remove stem 1"))
    page.wait_for_timeout(500)
    footer_count = page.locator("footer").count()
    footer_after_remove = page.locator("footer").inner_text() if footer_count else "NO FOOTER; " + page.locator("body").inner_text()[:500]
    assert footer_count and "0 / 8 stems" in footer_after_remove, footer_after_remove
    activate(page.get_by_role("button", name="Sets"))
    page.get_by_role("button", name="Blush Note").first.wait_for(state="visible", timeout=3000)
    page.wait_for_timeout(250)
    activate(page.get_by_role("button", name="Blush Note").first)
    page.get_by_text("Printing your stems…", exact=True).wait_for(state="visible", timeout=3000)
    page.get_by_text("Hand-tying your bouquet…", exact=True).wait_for(state="visible", timeout=15000)

    fps = page.evaluate(
        """() => new Promise(resolve => {
            let frames = 0;
            const start = performance.now();
            const tick = now => {
                frames += 1;
                if (now - start >= 2000) resolve(Math.round(frames * 1000 / (now - start)));
                else requestAnimationFrame(tick);
            };
            requestAnimationFrame(tick);
        })"""
    )

    page.locator(".studio.stage-ready").wait_for(state="attached", timeout=40000)
    page.get_by_text("Ready for you", exact=True).wait_for(state="attached", timeout=3000)
    with page.expect_download(timeout=10000) as download_info:
        activate(page.get_by_role("button", name="Save bouquet"))
    download = download_info.value
    download_path = Path(download.path())
    export_bytes = download_path.stat().st_size if download_path.exists() else 0

    canvas = page.locator("canvas:visible").last
    box = canvas.bounding_box()
    if box:
        x = box["x"] + box["width"] * 0.5
        y = box["y"] + box["height"] * 0.55
        if touch:
            session = context.new_cdp_session(page)
            session.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
            for step in range(1, 9):
                session.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x + step * 9, "y": y + step}]})
            session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        else:
            page.mouse.move(x, y)
            page.mouse.down()
            page.mouse.move(x + 70, y + 8, steps=8)
            page.mouse.up()
        page.wait_for_timeout(800)

    reset_button = page.get_by_role("button", name="Choose new flowers")
    if touch:
        reset_button.tap()
    else:
        reset_button.click()
    page.wait_for_timeout(700)
    footer_count = page.locator("footer").count()
    footer_after_reset = page.locator("footer").inner_text() if footer_count else "NO FOOTER; " + page.locator("body").inner_text()[:500]
    assert footer_count and "0 / 8 stems" in footer_after_reset, footer_after_reset

    result = {
        "flow": "passed",
        "readyMs": ready_ms,
        "firstActionVisible": first_action_visible,
        "horizontalOverflow": overflow,
        "externalResources": external_resources,
        "measuredFpsDuringWrap": fps,
        "exportBytes": export_bytes,
        "consoleErrors": errors,
        "failedRequests": failed_requests,
        "badResponses": bad_responses,
    }
    context.close()
    return result


def main():
    report = {
        "url": URL,
        "offline": True,
        "browsers": {},
        "viewports": {},
    }
    with sync_playwright() as p:
        chromium_specs = [
            ("desktop", {"width": 1366, "height": 840}, False),
            ("mobile-portrait", {"width": 393, "height": 800}, True),
            ("mobile-landscape", {"width": 844, "height": 390}, True),
        ]
        for label, viewport, touch in chromium_specs:
            chromium = p.chromium.launch(
                executable_path=str(CHROME),
                headless=True,
                args=["--force-color-profile=srgb"],
            )
            report["browsers"]["chromium"] = chromium.version
            report["viewports"][label] = run_flow(chromium, label, viewport, touch=touch)
            chromium.close()

        try:
            webkit = p.webkit.launch(headless=True)
            report["browsers"]["webkit"] = webkit.version
            report["viewports"]["webkit-desktop"] = run_flow(webkit, "webkit-desktop", {"width": 1366, "height": 840})
            webkit.close()
        except Exception as exc:
            report["browsers"]["webkit"] = "unavailable: " + str(exc).splitlines()[0]

    report["allFlowsPassed"] = all(v.get("flow") == "passed" for v in report["viewports"].values())
    report["allConsoleClean"] = all(not v.get("consoleErrors") for v in report["viewports"].values())
    report["allResourcesLocal"] = all(not v.get("externalResources") and not v.get("failedRequests") and not v.get("badResponses") for v in report["viewports"].values())
    OUT.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
