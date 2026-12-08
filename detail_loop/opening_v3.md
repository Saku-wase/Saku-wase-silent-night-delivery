# Opening v3 (branch claude/opening): calmer camera, the express train pass, a less strict drunk

Files: `src/opening.js` (camera program), `src/opentrain.js` (new, pure geometry of the pass), `src/cityscape.js` (train model + opening hook), `src/main.js` (2 lines), `src/tutorial.js`, `src/drunkview.js` (new), `src/stage.js` (DRUNK_WANDER), tools `detail_loop/op3_tl.mjs` (camera metrics in node, 0.3 s), `op3_shots.cjs`, `drunk_test.mjs`.

## A. Camera (length 45 -> 50 s)
Everything stays a pure function of t (120 Hz table, zero-phase Gaussian, CR read-back); skip == natural end (same finish()). The sleigh sequence of v2 is shifted by `SH = 5 s` (sleigh time u = t - 5), the circle takes the extra time.

| piece | v2 | v3 |
|---|---|---|
| circle | 360 deg, R 110, t 4.5-22, peak 20 deg/s on the circle (39 deg/s with the chase) | 260 deg, R 120 (centre -17,-25), t 1.5-28, smootherstep ramps 4.5 s, slow-down for the train, peak 15.3 deg/s; pitch 28 -> -10 over 7.5 s (was 3.4 s) |
| flight arc of the sleigh | R 71 m, 20 deg/s | R 95 m, 15 deg/s, and the path is low-passed along its length (sigma 12 m) so the Catmull-Rom curvature steps do not flutter the yaw rate |
| chase / merge | orbit -> rig blend u 20-28, rig offsets 25-30, merge 30-32.4 | blend u 13-27, offsets close up u 14-19, merge u 26-30: the camera is already on the seat when the arc starts |
| POV view | yaw / pitch = sleigh frame | the same, smoothed over +-0.6 s (position stays on the seat); the sideways turn to the house (90 deg) is spread over the last 9.2 s of the ride (13 deg/s peak) instead of 1.8 s of dismount (93 deg/s) |
| dismount | 2.2 s | pitch keys stretched (5 s^-1 max), end pose unchanged (-24.95, 1.55, -2.3), yaw -90 deg, fov 62 |
| table filter | sigma 0 while attached | sigma >= 0.03 s (removes sub-mm steps of the path table that read as jerk spikes; 1 mm lag at the seat) |

## B. The train pass (opening phase 2)
`src/opentrain.js`: one engine + 4 carriages ("the express", train 2 of the cityscape) runs west at 24 m/s as a function of the opening time (`city.opT`, `city.opS` set by main.js while the opening runs; in play the normal 70 s schedule is back). The camera keeps its circle (x, angle program) but z moves to a line 20 m north of the track (`lineZ`, kink rounded) and y to 23 m (deck 12-16 m) with smootherstep ramps of 5 / 6 s; the circle slows to 45 % while it does (so the camera runs ~14 m/s along the track, the train overtakes at ~10 m/s). tp (centre of the pass) = the time the circle angle is 0.3 rad east of the south point: lane 11.9 s, tutorial 23.1 s (the tutorial circle ends in the south). The engine is abeam at tp - 1.5 s, the tail at about tp + 3.5 s. A whistle (audio.js `whistle()`) sounds 1.2 s before.
Model (cityscape `TRAIN`, one mesh/call per train, same geometry for both): boiler with brass bands, smokebox, chimney with flared cap, two domes, whistle, cab (roof, glowing windows, firebox glow), tender with coal, 3 driving wheels a side with rods, buffer beam and buffers, headlamp; carriages with roof + clerestory, underframe, doors, six lit panes a side (mode 7), 2 bogies; the model now faces +x (the old one had the cab at the front). Steam plume origin = the new chimney (x + 4.4, y 16.3).

## C. Drunk (tutorial)
| | old | new |
|---|---|---|
| view range | 16 m | 10.5 m (-34 %) |
| half angle | 75 deg (cone 150) | 50 deg (cone 100) |
| near radius (always seen) | 1.2 m | 1.2 m |
| detection | `T.seen` > 0.45 s (decay 1.5 / s) | suspicion meter fills 1 / s, he sees you at 1.5 s; drains 1.2 / s when out of view |
| indicator | none (HUD eye was for Emily) | a '?' above his head that grows and brightens with the meter (> 0.2 s) |
Crouch / cover / hidden rules are unchanged (`src/drunkview.js` holds the pure test). `node detail_loop/drunk_test.mjs`: sprint across the cone (0.9 s in view) not detected, 0.9 s in view then out not detected, standing in view detected at 1.5 s, in 2 s detected, in/out/in drains, crouched behind low cover never suspicious, standing behind it detected, hidden not detected, range and angle limits.

## Measured (node harness `op3_tl.mjs`, 60 Hz; lane / tutorial pad; v2 values in brackets)
| | v3 | v2 |
|---|---|---|
| max yaw/pitch rate | 18.7 / 18.9 deg/s | 39 |
| max linear accel | 19 / 16.1 m/s^2 | 27.5 |
| max angular accel | 47 deg/s^2 | 145-243 |
| max jerk | 238 / 181 m/s^3 | 360-367 |
The train pass turns the heading 12 deg more towards the track (`BETA`) and pitches down 8 deg (`PITCH_W`) so the engine sits in frame; larger BETA (33) pushed the rate to 25 deg/s on the ramp out, so 12 is the cap-compatible value.

## Checks (medium, dist served on :5262)
- shader programs 556 in every state (low / medium / high, both pads); 0 console errors
- medium draw calls: opening peak 439 (tris 455k, at the landing, not at the train: the pass frames are 77-80 calls / ~105k tris); inside max 393 (kitchen); outside play 262; tris <= 449k everywhere
- skip at 0.4, 9, 14, 23, 28, 36, 44, 48.5, 49.8 s == natural end on both pads (op2_t7)
- `node detail_loop/drunk_test.mjs`: 12/12
