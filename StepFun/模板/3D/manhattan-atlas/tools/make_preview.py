from __future__ import annotations

import functools
import http.server
import subprocess
import threading
import time
from pathlib import Path

import imageio_ffmpeg
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / "site"
OUT = ROOT / "submission"
OUT.mkdir(exist_ok=True)


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def set_progress(page, progress: float):
    page.evaluate(
        """p => {
          document.documentElement.style.scrollBehavior = 'auto';
          const section = document.querySelector('#skyline');
          const sticky = section.querySelector('.sticky');
          const top = parseFloat(getComputedStyle(sticky).top);
          const range = section.getBoundingClientRect().height - sticky.getBoundingClientRect().height;
          window.scrollTo(0, section.getBoundingClientRect().top + window.scrollY - top + range * p);
        }""",
        progress,
    )


def main():
    handler = functools.partial(QuietHandler, directory=str(SITE))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/index.html"
    video_dir = OUT / "raw"
    video_dir.mkdir(exist_ok=True)

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            context = browser.new_context(
                viewport={"width": 1280, "height": 720},
                device_scale_factor=1,
                locale="en-US",
                timezone_id="America/New_York",
                reduced_motion="no-preference",
                record_video_dir=str(video_dir),
                record_video_size={"width": 1280, "height": 720},
            )
            page = context.new_page()
            page.goto(url, wait_until="load")
            page.wait_for_function("() => window.AtlasWalk && document.querySelectorAll('.mini-scene').length === 5")
            page.wait_for_timeout(900)

            set_progress(page, 0)
            page.wait_for_timeout(700)
            for step in range(1, 41):
                set_progress(page, step / 40)
                page.wait_for_timeout(95)
            page.wait_for_timeout(900)

            page.locator("#atlas").scroll_into_view_if_needed()
            page.wait_for_timeout(1300)

            page.locator("#stops .thumb").nth(4).click()
            page.wait_for_selector("#walk[open]")
            page.wait_for_timeout(1000)
            page.keyboard.down("KeyW")
            page.wait_for_timeout(1000)
            page.keyboard.up("KeyW")
            page.wait_for_timeout(250)
            view = page.locator("#walk-view")
            box = view.bounding_box()
            page.mouse.move(box["x"] + box["width"] * 0.52, box["y"] + box["height"] * 0.48)
            page.mouse.down()
            page.mouse.move(box["x"] + box["width"] * 0.63, box["y"] + box["height"] * 0.50, steps=10)
            page.mouse.up()
            page.wait_for_timeout(900)
            page.locator("#walk-exit").click()
            page.wait_for_timeout(900)

            page.screenshot(path=str(OUT / "preview-poster.png"))
            context.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()

    raw_videos = sorted(video_dir.glob("*.webm"), key=lambda f: f.stat().st_mtime)
    if not raw_videos:
        raise RuntimeError("No recorded video found")
    raw = raw_videos[-1]
    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    output = OUT / "Manhattan-Atlas-Preview.mp4"
    subprocess.run(
        [
            ffmpeg,
            "-y",
            "-i",
            str(raw),
            "-t",
            "14.8",
            "-vf",
            "scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,fps=30",
            "-an",
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            "20",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            str(output),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    poster = Image.open(OUT / "preview-poster.png").convert("RGB")
    poster = poster.resize((1280, 720), Image.Resampling.LANCZOS)
    poster.save(OUT / "Manhattan-Atlas-Cover.png", quality=92)
    print(output)
    print(OUT / "Manhattan-Atlas-Cover.png")


if __name__ == "__main__":
    main()
