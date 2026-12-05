# Interaction markers + line-of-sight (branch claude/markers)

## Markers (src/markers.js, hooks in main.js)
- DOM overlay inside the `#hud` layer (`#markers`): 20px inline-SVG icons, brass `#b99a5a` at 0.78 opacity, 3.2 s gentle bob, drop-shadow for readability. No shaders, no draw calls.
- Shown when: `G.state==='play'`, not hiding, not in the opening lock; target within 10 m and within 14 deg of the view direction; occluder raycast camera->target clear (tolerance 0.4 m); scan throttled to 10 Hz, fade 0.2 s every frame (projection per frame for visible ones only). Pause/title/opening hide because `#hud` is hidden or state != play.
- Prompt duplication decision: the marker is **hidden for the object the interaction prompt/hold ring is currently showing** (prompt already names it). It comes back when you look slightly away but the object is still in the cone.
- Registry (`classify()` in markers.js, keyed by `userData.action`): clue (+tutorial plate/box) = magnifier; `tree` = gift; `stocking` = stocking; `ladder`/`ladder_take` = up arrow (ladder only while carried/placed, not during tutorial; while carrying only the lean spot); `fireplace` = chimney; `door`, `closet`, `cellar` (once key held) = door. Excluded: hiding spots, locked doors, pies, milk, dolls, mirror, key. Roof chimney already has its own prompt.
- Done state (opacity 0.35, grayscale): clue `G.clues[id]`, street box `G.streetLine`, plate `tut.T.plate`, tree `G.tree`, stocking `G.stocking`. Doors/ladders/chimney never dim.

## Line of sight for interaction
- `blockedBetween()` (exported from markers.js) raycasts `level.occluders` from the camera up to `dist - tol`. In `interact()` the first hit whose face is not blocked (tol 0.3 m, so the target's own surface / flush props still work) becomes the target; applies to all actions including hiding spots. `G.hitObj` records the chosen object (debug/tests).
- The street occluder set is whatever `level.occluders` holds; unchanged.

## Tests (`node detail_loop/markers_test.cjs <port> <shotdir>`)
Results: see bottom (filled after the run).

- Programs 556 / draw calls 257 identical with the marker layer shown vs hidden (same view); marker visible facing the tree, hidden when turned away, not wanted through the dining wall, wanted from the room side; examined clue stays and renders at 0.35 opacity grayscale.
- LOS: clue unusable from behind the dining wall (hitObj not clue), usable from the room; scripted loop over all 36 interactables (8 angles at 1.3 m): every one is usable from a clear spot, 0 of 10 wall-blocked samples usable (reference: occluder hit more than 0.6 m from the target's own box). Street-only actions (ladder, barrel, plate/box) are not in the loop.
- Screenshots: scratchpad/shots/mk_tree.png, mk_clue.png, mk_done.png.
- Opening: markers are off while `G.state==='opening'` and stay off after skip until the radio input-lock (`G.openLock`) ends, then work normally (tested). Shots use start()+opening.skip(); icon ~20px, readable but subtle (viewed).
- Window bug (found via screenshot): from the street the tree marker and the curtain hide prompt worked through the window glass, because panes were not occluders. Fix: `level.glass` (window panes) is added to the LOS list `LOS = occluders + glass` used by markers and interact() (Emily's sight list is untouched). Tests: outside at the bay window -> no tree marker, no hide prompt; inside -> curtain hide and tree marker work. Full 36-interactable loop re-run: pass. Shot: mk_window_out.png.
