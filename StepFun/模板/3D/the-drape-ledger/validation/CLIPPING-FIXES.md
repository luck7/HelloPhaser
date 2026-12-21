# Clipping and camera-transition fixes

## Root causes found

- The navigation grid prevented crossing blocked cells but did not include furniture volumes, so the player could walk through tables, mannequins and shelves.
- The supplied Cutting tables destination was inside the table footprint.
- Arrival views changed yaw/pitch instantly, producing a sharp camera snap.
- Drag-look did not stop an active path, so pathfinding auto-turn fought the player's camera input.
- Low-performance mode chose arrival views using the full-mesh picker, which could select a direction blocked by the procedural room.

## Fixes applied

- Added ground-floor obstacle volumes for the bookstand, cutting tables, rear table, bookshelves and four mannequins.
- Moved the Cutting tables arrival to a clear adjacent position while keeping the table as the look target.
- Added a 680 ms shortest-angle yaw/pitch transition for destination arrivals.
- Drag-look now cancels the active path and any arrival transition, giving immediate manual control.
- Low-performance arrival selection now raycasts the actual procedural Three.js room.
- Pattern archive and Rear workroom prefer a clearly open arrival direction; other destinations keep their intended target view when it is at least 1.2 m away.

## Verification

- All seven destinations are reachable after adding obstacles.
- Pattern archive roundtrip still changes from layer 0 to layer 1 at z = 2.72 m and returns to layer 0.
- Holding movement into the Cutting tables obstacle stops the player at the table edge instead of passing through.
- Arrival yaw changes interpolate smoothly over about 680 ms; no instant flip remains.
- Dragging during a route cancels the route and preserves the player's chosen view.
- Pattern archive now opens onto the upper gallery instead of a blank wall.
- No console errors were observed during the regression routes.

See `destinations-fixed.jpg` for the final seven arrival views.
