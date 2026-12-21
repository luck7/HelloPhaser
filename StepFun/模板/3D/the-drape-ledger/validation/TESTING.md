# Validation record

## Environment

- Windows, Python 3.14 local static server.
- Chromium through Playwright with ANGLE/SwiftShader software WebGL.
- WebKit through Playwright with Apple GPU.
- Exact-frame viewport: 960 × 600, device scale factor 1.
- Mobile viewports: 390 × 844 portrait and 844 × 390 landscape, touch enabled.

## Rendering architecture

- High-quality mode: Three.js renders the supplied 1.88-million-triangle mesh, 32 projection textures, depth atlas, shadow target and GPU effect buffers.
- Software-GPU mode: Three.js renders a code-generated low-poly atelier, disables real-time shadow casters and reduces effect-buffer draw counts. This mode is automatic when SwiftShader / llvmpipe / software rendering is detected.
- Both modes use the same camera, navigation, picking, reader, UI and logical effect clock.
- The native WebGL specification renderer remains available for exact recorded-frame validation.

## Seven reference frames

The exact specification renderer was replayed at 960 × 600. Mean absolute RGB error on a 0–255 scale, excluding the reference UI bands:

| Frame | Error |
| --- | ---: |
| entrance | 2.04 / 1.52 / 2.30 |
| cover | 1.31 / 0.88 / 1.58 |
| unwind | 1.89 / 1.22 / 2.37 |
| assembly | 1.49 / 0.97 / 1.84 |
| release | 1.10 / 0.77 / 1.45 |
| burn | 1.14 / 0.63 / 1.49 |
| restore | 1.86 / 1.36 / 2.19 |

The high-quality Three.js runtime was also sampled at the seven logical times. Results are in `three-reference-comparison.json` and `three-captures/`. The opening autoplay sample remains slightly wider than `spec/entrance.json` because the supplied trajectory uses a different first camera; free exploration uses the exact entrance camera.

## Review-standard audit

| Check | Result |
| --- | --- |
| First screen ready | Chromium 1.78 s; WebKit 3.62 s; mobile 1.82–1.85 s |
| Console errors | None in Chromium, WebKit or mobile runs |
| HTTP 404 / failed resources | None |
| External runtime requests | None; Three.js and all assets are local |
| Chromium software-GPU FPS | 59.8 fps at entrance; 37.2 fps at cover; 41.1 fps at assembly; about 60 fps in other sampled stages |
| WebKit Apple-GPU FPS | 34.0 fps at entrance |
| Mobile portrait FPS | 60.3 fps |
| Mobile landscape FPS | 60.4 fps |
| Complete autoplay | 30.77 s in software-GPU mode |
| Direct book click / tap | Passed on desktop and both mobile orientations |
| Manual camera takeover | Passed; effect clock continues |
| End spell / Exit autoplay / replay | Passed |
| Reader | Cover plus eight plates, Previous / Next, keyboard, swipe and page cast passed |
| Sound | Default muted; user toggle passed |
| Floor-click pathfinding | Passed |
| Seven destinations | Passed |
| Upper archive roundtrip | Reached layer 1 at z = 2.72 m and returned to layer 0 |
| Walking visibility | No blank frames across entrance, cutting tables, rear workroom, dress forms, stair and archive routes |
| Mobile layout | No horizontal overflow; joystick visible; landscape reader keeps pagination in view |
| Recovery | Close, End spell and Exit autoplay restore usable exploration |

Detailed machine-readable results are in `review-audit-chromium.json`, `review-audit-webkit.json` and `review-audit-mobile.json`.

## Remaining differences and limits

- The high-quality autoplay opening camera is the supplied trajectory camera and is slightly wider than the entrance reference. The default free-exploration camera matches the entrance spec.
- Software-GPU mode is intentionally more stylized than the full mesh, but preserves the room layout, signature spell, all interactions and the 30 fps target.
- Safari macOS was not available directly; WebKit was tested on the same engine family. A final device check on macOS Safari is still recommended before public submission.

## Narrative bubble regression

- Added an introductory ledger cue and six sparse time-based story cues from the opening through restoration.
- Manual spell cues were checked at 6.1, 10.6, 19.2, 25.9, 30.0, 35.6 and 39.5 seconds.
- The bubble hides while the reader, Explore panel or Controls panel is open.
- After End spell it changes to a recovery cue: read the eight plates or keep exploring.
- Desktop and phone layouts were checked; the bubble stays clear of primary actions and uses reduced-motion-aware transitions.
- Bubble contrast, background opacity, glow and motion were reduced after density feedback.
- The 14.8-second submission preview was re-recorded with the narrative bubbles visible.

## Clipping and manual-camera regression

- Added furniture obstacle volumes and moved the Cutting tables arrival to a clear adjacent position.
- Destination arrivals now use a smooth 680 ms shortest-angle camera transition instead of an instant snap.
- Drag-look cancels active pathfinding and arrival transitions, preventing camera fighting.
- Low-performance mode raycasts its actual procedural room when choosing an open arrival view.
- All seven destinations, the upper archive roundtrip, table-edge collision and manual drag takeover passed again with no console errors.
- Details and the final arrival contact sheet are in `CLIPPING-FIXES.md` and `destinations-fixed.jpg`.
