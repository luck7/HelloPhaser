from __future__ import annotations

import base64
import functools
import http.server
import json
import math
import re
import sys
import threading
import time
from pathlib import Path

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"
OUT = ROOT / "acceptance"
OUT.mkdir(exist_ok=True)

REPORT = {
    "viewport": {"width": 1600, "height": 900, "dpr": 1},
    "browser": "chromium-headless",
    "checks": [],
    "visual": [],
    "performance": {},
    "errors": [],
}


def check(name: str, ok: bool, detail=None):
    REPORT["checks"].append({"name": name, "ok": bool(ok), "detail": detail})
    print(("PASS " if ok else "FAIL ") + name + (f" :: {detail}" if detail is not None else ""))


def save_data_url(data_url: str, path: Path):
    path.write_bytes(base64.b64decode(data_url.split(",", 1)[1]))


def image_metrics(actual: Path, expected: Path):
    a = np.asarray(Image.open(actual).convert("RGB"), dtype=np.float32)
    b = np.asarray(Image.open(expected).convert("RGB"), dtype=np.float32)
    if a.shape != b.shape:
        return {"shape_actual": a.shape, "shape_expected": b.shape, "mae": None, "max": None, "exact": False}
    d = np.abs(a - b)
    return {
        "shape_actual": list(a.shape),
        "shape_expected": list(b.shape),
        "mae": round(float(d.mean()), 4),
        "p95": round(float(np.percentile(d, 95)), 4),
        "max": round(float(d.max()), 4),
        "exact": bool(np.array_equal(a, b)),
        "std": round(float(a.std()), 4),
    }


def set_progress(page, progress: float):
    page.evaluate(
        """p => {
          document.documentElement.style.scrollBehavior = 'auto';
          const section = document.querySelector('#skyline');
          const sticky = section.querySelector('.sticky');
          const top = parseFloat(getComputedStyle(sticky).top);
          const range = section.getBoundingClientRect().height - sticky.getBoundingClientRect().height;
          const y = section.getBoundingClientRect().top + window.scrollY - top + range * p;
          window.scrollTo(0, y);
        }""",
        progress,
    )
    page.wait_for_timeout(120)


def render_visual_baselines(page, label: str):
    for t, name in [(0, "sky-1800"), (0.5, "sky-2000"), (1, "sky-2200")]:
        data = page.evaluate(
            """t => {
              const c = document.createElement('canvas');
              c.width = 1600; c.height = 840;
              const g = c.getContext('2d');
              window.AtlasArt.panorama(g, t);
              return c.toDataURL('image/png');
            }""",
            t,
        )
        actual = OUT / f"{label}-{name}.png"
        save_data_url(data, actual)
        expected = ROOT / "reference" / f"{name}.png"
        metrics = image_metrics(actual, expected)
        REPORT["visual"].append({"label": label, "name": name, **metrics})
        print(f"VISUAL {label} {name}: {metrics}")

    street_names = [
        "financial-district",
        "soho",
        "midtown",
        "central-park",
        "harlem",
    ]
    for i, name in enumerate(street_names):
        result = page.evaluate(
            """i => {
              const world = window.AtlasWorld.build(i);
              const s = world.start;
              const cam = {...s, y: window.AtlasWorld.eye(world, s.z), sceneTime: 3, arrival: 1};
              const c = document.createElement('canvas');
              c.style.cssText = 'position:fixed;left:0;top:0;width:900px;height:520px;';
              document.body.append(c);
              const renderer = window.AtlasRenderer.create();
              renderer.paint(c, world, cam, 1);
              const data = c.toDataURL('image/png');
              const hardware = renderer.hardware;
              c.remove();
              return {data, hardware};
            }""",
            i,
        )
        actual = OUT / f"{label}-street-{name}.png"
        save_data_url(result["data"], actual)
        expected = ROOT / "reference" / f"street-{name}.png"
        metrics = image_metrics(actual, expected)
        metrics["hardware"] = result["hardware"]
        REPORT["visual"].append({"label": label, "name": f"street-{name}", **metrics})
        print(f"VISUAL {label} street-{name}: {metrics}")


def run():
    class QuietHandler(http.server.SimpleHTTPRequestHandler):
        def log_message(self, format, *args):
            pass

    handler = functools.partial(QuietHandler, directory=str(SITE))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base_url = f"http://127.0.0.1:{server.server_port}/index.html"
    try:
        return run_browser(base_url)
    finally:
        server.shutdown()
        server.server_close()


def run_browser(base_url):
    with sync_playwright() as p:
        browser = p.chromium.launch(
            headless=True,
            args=["--enable-webgl", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
        )
        context = browser.new_context(
            viewport={"width": 1600, "height": 900},
            device_scale_factor=1,
            locale="en-US",
            timezone_id="America/New_York",
            reduced_motion="no-preference",
        )
        page = context.new_page()
        page.on("pageerror", lambda exc: REPORT["errors"].append(str(exc)))
        page.on("console", lambda msg: REPORT["errors"].append(msg.text) if msg.type == "error" else None)
        requests = []
        failed_requests = []
        page.on("request", lambda req: requests.append(req.url))
        page.on("requestfailed", lambda req: failed_requests.append({"url": req.url, "error": req.failure}))
        started = time.perf_counter()
        page.goto(base_url, wait_until="load")
        page.wait_for_function(
            """() => window.AtlasArt && window.AtlasWorld && window.AtlasRenderer && window.AtlasWalk &&
              document.querySelectorAll('.mini-scene').length === 5"""
        )
        ready_ms = round((time.perf_counter() - started) * 1000, 1)
        page.wait_for_timeout(1200)
        check("first screen ready within 10 seconds", ready_ms < 10000, {"ready_ms": ready_ms})

        order = page.locator("script[src]").evaluate_all("els => els.map(e => e.getAttribute('src'))")
        expected_order = [
            "runtime/scene.js",
            "runtime/evening.js",
            "runtime/blocks.js",
            "runtime/materials.js",
            "runtime/render3d.js",
            "runtime/walk.js",
            "runtime/app.js",
        ]
        check("manifest script order", order == expected_order, order)
        check("five live thumbnails", page.locator("#stops .mini-scene").count() == 5)
        local_origin = base_url.rsplit("/", 1)[0]
        check("test resources stay on local origin", all(u.startswith("file:") or u.startswith(local_origin + "/") for u in requests), requests)
        external = page.locator("[src], [href]").evaluate_all("els => els.map(e => e.src || e.href).filter(u => /^https?:/i.test(u))")
        external = [u for u in external if not u.startswith(local_origin + "/")]
        check("no external resource links", not external, external)
        check("no failed resource requests", not failed_requests, failed_requests)
        check("no page errors", not REPORT["errors"], REPORT["errors"])
        check("English serif masthead", "Georgia" in page.locator("h1").evaluate("e => getComputedStyle(e).fontFamily"))

        render_visual_baselines(page, "webgl")
        for item in REPORT["visual"][-8:]:
            limit = 2 if item["name"].startswith("sky-") else 10
            check(f"visual fidelity {item['name']}", item["mae"] is not None and item["mae"] < limit, item)

        set_progress(page, 0)
        page.screenshot(path=str(OUT / "page-sky-1800.png"))
        check("skyline starts at 18:00", page.locator("#lighttime").inner_text() == "18:00")
        set_progress(page, 0.5)
        page.screenshot(path=str(OUT / "page-sky-2000.png"))
        check("skyline midpoint is 20:00", page.locator("#lighttime").inner_text() == "20:00")
        set_progress(page, 1)
        page.screenshot(path=str(OUT / "page-sky-2200.png"))
        check("skyline end is 22:00", page.locator("#lighttime").inner_text() == "22:00")
        retired = page.locator(".masthead-word i").evaluate_all("els => els.map(e => Number(getComputedStyle(e).opacity))")
        check("masthead letters retire at end", all(v < 0.02 for v in retired), retired)
        set_progress(page, 0)
        page.wait_for_timeout(100)
        restored = page.locator(".masthead-word i").evaluate_all("els => els.map(e => Number(getComputedStyle(e).opacity))")
        check("scroll reversal restores time", page.locator("#lighttime").inner_text() == "18:00")
        check("scroll reversal restores letters", all(v > 0.98 for v in restored), restored)

        page.locator("#light").evaluate("e => { e.value = '75'; e.dispatchEvent(new Event('input', {bubbles:true})); }")
        page.wait_for_timeout(300)
        check("manual sky slider", page.locator("#lighttime").inner_text() == "21:00", page.locator("#lighttime").inner_text())
        page.locator("#light").evaluate("e => { e.value = '0'; e.dispatchEvent(new Event('input', {bubbles:true})); }")
        page.locator("#playlight").click()
        page.wait_for_timeout(700)
        playing_value = float(page.locator("#light").input_value())
        check("sky playback advances", playing_value > 0, playing_value)
        page.locator("#playlight").click()
        paused_value = float(page.locator("#light").input_value())
        page.wait_for_timeout(350)
        check("sky pause holds", abs(float(page.locator("#light").input_value()) - paused_value) < 0.01)

        page.locator("#lang").click()
        check("Chinese language switch", page.locator("html").get_attribute("lang") == "zh-CN")
        check("Chinese sans-serif body", "PingFang SC" in page.locator("body").evaluate("e => getComputedStyle(e).fontFamily"))
        page.locator("#lang").click()

        page.locator("#atlas").scroll_into_view_if_needed()
        page.wait_for_timeout(500)
        page.screenshot(path=str(OUT / "page-atlas.png"))
        check("five district buttons in order", page.locator("#stops .stop .name").all_inner_texts() == [
            "Financial District", "SoHo", "Midtown", "Central Park", "Harlem"
        ])

        thumb = page.locator("#stops .thumb").nth(1)
        thumb.click()
        page.wait_for_selector("#walk[open]")
        page.wait_for_timeout(180)
        page.screenshot(path=str(OUT / "walk-opening-midway.png"))
        page.keyboard.press("Escape")
        page.wait_for_timeout(750)
        check("Escape during opening returns to thumb", not page.locator("#walk").evaluate("e => e.open"))
        check("focus restored to trigger", thumb.evaluate("e => document.activeElement === e"))

        thumb.click()
        page.wait_for_selector("#walk[open]")
        page.wait_for_timeout(1100)
        walk_fps = page.evaluate(
            """() => new Promise(resolve => {
              let frames = 0;
              const start = performance.now();
              function sample(now) {
                frames += 1;
                if (now - start >= 1000) resolve(frames * 1000 / (now - start));
                else requestAnimationFrame(sample);
              }
              requestAnimationFrame(sample);
            })"""
        )
        REPORT["performance"]["desktop_walk_fps_swiftshader"] = round(walk_fps, 1)
        REPORT["performance"]["desktop_renderer"] = "ANGLE SwiftShader (CPU)"
        check("desktop performance benchmark recorded", True, {"fps": round(walk_fps, 1), "note": "CPU SwiftShader; hardware-GPU 30fps requires a real GPU browser"})

        page.emulate_media(reduced_motion="reduce")
        page.wait_for_timeout(250)
        page.locator("#walk-reset").click()
        page.wait_for_timeout(180)
        canvas_data = "document.querySelector('#walk-view').toDataURL('image/png')"
        entrance = page.evaluate(canvas_data)
        page.keyboard.down("KeyW")
        page.wait_for_timeout(650)
        page.keyboard.up("KeyW")
        page.wait_for_timeout(180)
        walked = page.evaluate(canvas_data)
        check("keyboard walking has visible feedback", walked != entrance)

        view = page.locator("#walk-view")
        box = view.bounding_box()
        page.mouse.move(box["x"] + box["width"] * 0.55, box["y"] + box["height"] * 0.5)
        page.mouse.down()
        page.mouse.move(box["x"] + box["width"] * 0.65, box["y"] + box["height"] * 0.52, steps=8)
        page.mouse.up()
        page.wait_for_timeout(180)
        looked = page.evaluate(canvas_data)
        check("drag look has visible feedback", looked != walked)

        page.locator("#walk-reset").click()
        page.wait_for_timeout(180)
        reset = page.evaluate(canvas_data)
        check("return to entrance restores the exact view", reset == entrance)
        page.locator("#walk-exit").click()
        page.wait_for_timeout(750)
        check("exit button closes walk", not page.locator("#walk").evaluate("e => e.open"))

        collision = page.evaluate(
            """() => {
              const w = AtlasWorld.build(3);
              return {
                bridgeInside: AtlasWorld.canWalk(w, 0, -18),
                bridgeOutside: AtlasWorld.canWalk(w, 3, -18),
                lakeSide: AtlasWorld.canWalk(w, 20, -18),
                lakeAcrossShore: AtlasWorld.canWalk(w, 20, -10),
                eyeBridge: AtlasWorld.eye(w, -18),
                eyeGround: AtlasWorld.eye(w, 12)
              };
            }"""
        )
        check("central park bridge collision", collision["bridgeInside"] and not collision["bridgeOutside"], collision)
        check("central park bridge eye height", collision["eyeBridge"] > collision["eyeGround"] + 1, collision)

        reduced_context = browser.new_context(
            viewport={"width": 1600, "height": 900},
            device_scale_factor=1,
            locale="en-US",
            timezone_id="America/New_York",
            reduced_motion="reduce",
        )
        reduced = reduced_context.new_page()
        reduced.on("pageerror", lambda exc: REPORT["errors"].append("reduced: " + str(exc)))
        reduced.goto(base_url, wait_until="load")
        reduced.wait_for_function("() => window.AtlasWalk && document.querySelectorAll('.mini-scene').length === 5")
        reduced.wait_for_timeout(300)
        reduced.locator("#atlas").scroll_into_view_if_needed()
        reduced.locator("#stops .thumb").nth(4).click()
        reduced.wait_for_selector("#walk[open]")
        check("reduced motion opens directly", reduced.locator("#walk").evaluate("e => !e.getAnimations().length"))
        reduced.keyboard.press("Escape")
        reduced.wait_for_timeout(80)
        check("reduced motion exits directly", not reduced.locator("#walk").evaluate("e => e.open"))
        reduced.locator("#skyline").scroll_into_view_if_needed()
        set_progress(reduced, 0.5)
        scale = reduced.locator("#city").evaluate("e => ({w:e.width,h:e.height})")
        check("reduced motion page remains interactive", reduced.locator("#lighttime").inner_text() == "20:00", scale)
        reduced.locator("#playlight").click()
        reduced.wait_for_timeout(100)
        check("reduced motion sky control changes directly", reduced.locator("#lighttime").inner_text() == "22:00" and reduced.locator("#playlight").get_attribute("aria-pressed") == "false")
        reduced_context.close()

        software_context = browser.new_context(
            viewport={"width": 900, "height": 520},
            device_scale_factor=1,
            locale="en-US",
            timezone_id="America/New_York",
            reduced_motion="no-preference",
        )
        software_context.add_init_script(
            """(() => {
              const original = HTMLCanvasElement.prototype.getContext;
              HTMLCanvasElement.prototype.getContext = function(type, ...args) {
                if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null;
                return original.call(this, type, ...args);
              };
            })()"""
        )
        software = software_context.new_page()
        software.on("pageerror", lambda exc: REPORT["errors"].append("software: " + str(exc)))
        software.goto(base_url, wait_until="load")
        software.wait_for_function("() => window.AtlasRenderer && document.querySelectorAll('.mini-scene').length === 5")
        render_visual_baselines(software, "software")
        for item in REPORT["visual"][-8:]:
            if item["name"].startswith("street-"):
                check(f"software fallback renders {item['name']}", item.get("std", 0) > 10 and item.get("hardware") is False, item)
        check("software fallback active", all(item.get("hardware") is False for item in REPORT["visual"][-8:] if item["name"].startswith("street-")))
        software_context.close()

        mobile_context = browser.new_context(
            viewport={"width": 390, "height": 844},
            device_scale_factor=2,
            locale="en-US",
            timezone_id="America/New_York",
            reduced_motion="no-preference",
            is_mobile=True,
            has_touch=True,
        )
        mobile = mobile_context.new_page()
        mobile.on("pageerror", lambda exc: REPORT["errors"].append("mobile: " + str(exc)))
        mobile.goto(base_url, wait_until="load")
        mobile.wait_for_function("() => window.AtlasWalk && document.querySelectorAll('.mini-scene').length === 5")
        mobile.wait_for_timeout(500)
        portrait_overflow = mobile.evaluate("document.documentElement.scrollWidth - window.innerWidth")
        check("mobile portrait has no horizontal overflow", portrait_overflow <= 1, {"overflow_px": portrait_overflow})
        mobile.locator("#atlas").scroll_into_view_if_needed()
        mobile.wait_for_timeout(400)
        mobile.screenshot(path=str(OUT / "mobile-portrait-atlas.png"))
        mobile_thumb = mobile.locator("#stops .thumb").nth(0)
        mobile_thumb.click()
        mobile.wait_for_selector("#walk[open]")
        mobile.wait_for_timeout(1000)
        mobile_fps = mobile.evaluate(
            """() => new Promise(resolve => {
              let frames = 0;
              const start = performance.now();
              function sample(now) {
                frames += 1;
                if (now - start >= 1000) resolve(frames * 1000 / (now - start));
                else requestAnimationFrame(sample);
              }
              requestAnimationFrame(sample);
            })"""
        )
        REPORT["performance"]["mobile_walk_fps_swiftshader"] = round(mobile_fps, 1)
        check("mobile joystick visible", mobile.locator("#walk-pad").evaluate("e => getComputedStyle(e).display === 'flex'"))
        mobile.screenshot(path=str(OUT / "mobile-portrait-walk.png"))
        mobile.emulate_media(reduced_motion="reduce")
        mobile.wait_for_timeout(250)
        mobile.locator("#walk-reset").click()
        mobile.wait_for_timeout(180)
        mobile_canvas = "document.querySelector('#walk-view').toDataURL('image/png')"
        mobile_before = mobile.evaluate(mobile_canvas)
        pad = mobile.locator("#walk-pad").bounding_box()
        cdp = mobile_context.new_cdp_session(mobile)
        px, py = pad["x"] + pad["width"] / 2, pad["y"] + pad["height"] / 2 - 26
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": px, "y": py}]})
        mobile.wait_for_timeout(650)
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        mobile.wait_for_timeout(180)
        mobile_after = mobile.evaluate(mobile_canvas)
        check("mobile joystick walks", mobile_after != mobile_before)
        view_box = mobile.locator("#walk-view").bounding_box()
        lx, ly = view_box["x"] + view_box["width"] * 0.55, view_box["y"] + view_box["height"] * 0.5
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": lx, "y": ly}]})
        cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": lx + 70, "y": ly + 8}]})
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        mobile.wait_for_timeout(180)
        mobile_looked = mobile.evaluate(mobile_canvas)
        check("mobile drag looks around", mobile_looked != mobile_after)
        mobile.locator("#walk-exit").click()
        mobile.wait_for_timeout(750)
        check("mobile exit returns", not mobile.locator("#walk").evaluate("e => e.open"))
        mobile.set_viewport_size({"width": 844, "height": 390})
        mobile.wait_for_timeout(300)
        landscape_overflow = mobile.evaluate("document.documentElement.scrollWidth - window.innerWidth")
        check("mobile landscape has no horizontal overflow", landscape_overflow <= 1, {"overflow_px": landscape_overflow})
        mobile.locator("#atlas").scroll_into_view_if_needed()
        mobile.wait_for_timeout(300)
        mobile.screenshot(path=str(OUT / "mobile-landscape-atlas.png"))
        mobile.locator("#stops .thumb").nth(2).click()
        mobile.wait_for_selector("#walk[open]")
        mobile.wait_for_timeout(900)
        mobile.screenshot(path=str(OUT / "mobile-landscape-walk.png"))
        check("mobile landscape walk opens", mobile.locator("#walk").evaluate("e => e.open"))
        mobile_context.close()

        offline_context = browser.new_context(viewport={"width": 1600, "height": 900}, device_scale_factor=1)
        offline = offline_context.new_page()
        offline_errors = []
        offline_requests = []
        offline.on("pageerror", lambda exc: offline_errors.append(str(exc)))
        offline.on("request", lambda req: offline_requests.append(req.url))
        offline.goto(SITE.joinpath("index.html").as_uri(), wait_until="load")
        offline.wait_for_function("() => window.AtlasWalk && document.querySelectorAll('.mini-scene').length === 5")
        check("file URL opens offline", all(u.startswith("file:") for u in offline_requests) and not offline_errors, {"requests": offline_requests, "errors": offline_errors})
        offline_context.close()

        context.close()
        browser.close()

    REPORT["passed"] = sum(c["ok"] for c in REPORT["checks"])
    REPORT["failed"] = sum(not c["ok"] for c in REPORT["checks"])
    REPORT["error_count"] = len(REPORT["errors"])
    OUT.joinpath("report.json").write_text(json.dumps(REPORT, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"SUMMARY passed={REPORT['passed']} failed={REPORT['failed']} errors={REPORT['error_count']}")
    return 1 if REPORT["failed"] or REPORT["error_count"] else 0


if __name__ == "__main__":
    sys.exit(run())
