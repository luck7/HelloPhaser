# The Drape Ledger

A self-contained English Three.js / WebGL 1 experience built from the supplied atelier asset package. The room, book, paper, cloth, feathers, lighting probes, shadows and effects are rendered as a real 3D scene; the reference JPGs are used only for validation. Hardware GPUs use the full supplied mesh and shader pipeline. Software renderers automatically switch to a code-generated low-poly atelier and reduced effect buffers so the core experience stays responsive.

## Run locally on Windows

1. Double-click `start.bat`.
2. The project starts a local server and opens `http://127.0.0.1:8000` in the default browser.
3. Keep the command window open while using the experience. Press `Ctrl+C` to stop.

Command-line equivalent:

```bat
py -3 serve.py --port 8000 --open
```

Requirements: Python 3 and a current browser with WebGL 1 and hardware acceleration enabled. There are no npm packages, CDNs, API keys or network requests after the page and local assets are loaded.

## Controls

- Drag: look around.
- `W A S D` or arrow keys: walk.
- `Shift`: walk faster.
- Click the floor: find a path.
- Click a visible book: cast from the current viewpoint.
- `E` or **Read the ledger**: open the reader when close enough and facing the book.
- **Explore**: choose one of seven destinations; routes use both navigation layers and the stair.
- **Autoplay / Exit autoplay**: start or stop the 30.8-second sequence.
- **End spell**: stop a manual spell early.
- **Sound off / Sound on**: Web Audio stays muted until enabled.
- Mobile: left joystick to walk, drag to look, tap the floor to path, tap the book to cast.

The reader contains the cover and all eight English pattern plates, with previous/next controls, keyboard arrows, swipe gestures and a **Cast from this page** action.

## Project layout

```text
index.html                 English page entry
css/style.css              Interface and responsive reader layout
js/main.js                 Experience state, input, camera and interaction
js/renderer.js             WebGL 1 specification renderer, shadows, picking and crossfades
js/three-runtime.js        Three.js real-time scene, materials, render targets and effects
js/procedural-atelier.js   Code-generated low-poly atelier for software GPUs
js/assets.js               Local asset, texture and GPU buffer loading
js/navigation.js           Two-layer A* and stair-aware movement
js/reader.js               Cover and eight-plate reader
js/audio.js                User-enabled Web Audio synthesis
assets/                    Supplied mesh, shaders, textures, probes and specs
vendor/                    Local Three.js ES module and MIT license
skills/                    WorkBuddy skills used for design and testing
serve.py                   Dependency-free local static server
start.bat                  Windows launcher
validation/                Test results and captured reference comparisons
```

All runtime asset paths are relative to the project root. The template uses the checked-in `assets/runtime/` JSON to load the original shader text and binary data through Studio's static preview. The browser reassembles the binary chunks and decompresses the gzip assets. The original files remain in `assets/` for editing. After changing a mesh, buffer or shader, run `python3 pack-runtime-assets.py` from this directory and commit the generated files with the source changes.

## Validation shortcuts

Append `?frame=<name>&capture=1` to render an exact recorded frame without interface overlays. Supported names:

`entrance`, `cover`, `unwind`, `assembly`, `release`, `burn`, `restore`.

Example: `http://127.0.0.1:8000/?frame=unwind&capture=1`.

See `validation/TESTING.md` for the actual desktop/mobile test results and remaining differences.

## 模板仓库接入（2026-12-04）

- 仓库入口：`index.html`。在本目录运行 `python3 -m http.server 8080`，访问 `http://localhost:8080/`。
- 作者原始入口和本地运行资源均已保留。
- 本作品为浏览器内交互演示，无业务后端。三维作品需支持 WebGL 的现代浏览器；本次桌面/手机视口检查不等同真机验收。
- 画廊素材固定为 `preview/cover.png` 与 `preview/video.mp4`；封面为当前版本真实运行截图，视频由作者实际录屏等比整理，原素材继续保留。
- 画廊中英文创作 prompt 根据 `PROMPT.md` 精简、翻译；去除工程交付和具体文件引用，原始 prompt 仍完整保留。
- 保留原包许可声明和第三方许可。没有补写或推定新的开源授权；原包未声明的使用范围请与作者确认。
- 当前核验结果和范围见 `IMPORT_VERIFICATION.md`。
