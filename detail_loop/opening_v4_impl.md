# Opening v4: implementation notes and measurements

Branch `claude/opening-v4` (from origin/main b5c0717). Design: `opening_v4_design.md`. Code: `src/opening.js`, `src/opentrain.js`.
Tools: `op4_diag.mjs` (acceptance metrics on the built program), `op4_plan.mjs` (reference model, updated to the shipped control points), `op4_entry.mjs` (new: where the sleigh is in the view during its entry), `op4_shots.cjs` (screenshots, `op4_*.png`), `op2_t7.cjs` / `op2_perf.cjs` (skip, draw calls, programs; times updated for DUR 52), `op3_parts.mjs` (seat / dis rates).

## 1. What changed in the code
- `opentrain.js`: `trainS(t, tp, sAbeam, v = PASS.vTrain)`. Nothing else (PASS.lat 11 / y 19 / loco / front and the viaduct line are untouched).
- `opening.js`
  - `DUR` 50 -> 52. `buildPath` now builds the stroke (design 3): control points `CP[key]` + `PROF[key]` joined by straight segments, road heights first, then the Gaussian low-pass (sigma 20 m, x/z faded out 70-100 m and y 30-60 m after the road start). `AIR` / `ARC` / Catmull-Rom are gone.
  - One camera function `seat(t)` replaces `orbit` / `rig` / `pov` / `mix` blending and `OG` / `BETA` / `PITCH_W` / the `__OPV` tuning hooks. `rawCam` = `seat` until 47.2 s, a 0.7 s cross-fade into `dis` (the v3 dismount path, stretched 2.4 -> 3.4 s) after.
  - Speed: camera keys + `VA` bisection (VA = 37.8 m/s lane, 28.0 m/s tut), then the unchanged v3 sleigh table from the join `tJ` (lane 27.5, tut 31). SH stays 5, stop at 46.7.
  - Look: yaw = tangent 4-15 m ahead + express offset (+22 deg, left) + sleigh offset (-20 deg, right) + `yawEnd` (final turn, 90 deg left, 44.6-51.9 s). Pitch = 0.325 x slope + tilt (+26 -> -10 -> -9 deg) + 0.5 x the (smoothed) sleigh pitch term. Roll, fov 50 -> 72 and the breath fade in with `m(t)` (merge 25.5 / 29.0, 3 s).
  - Sleigh entry: `frameAt(..., en)` places the sleigh and its elements 60 m right / 22 m above the stroke and brings them in with S5 (lane 17.5-24.0, tut 19.0-25.5), heading and bank from the entry motion. `prog.tSleighOn` replaces `17 + SH`.
  - Overlay: captions 4.6-10.8 s, exposure lift falls 28-38 s (lane) / 31-39 s (tut), wind keyed to the merge, steps at 48.4 / 49.3, black fade 51.1-51.9, hint fade at DUR - 4. `prog.phases`, `prog.setPieces` exported for the tools. Muse's runtime tremor (shT = t - (tp - loco)), `trainPass` and `whistle` code is unchanged; `tp = tAb + loco` now (lane 11.9, tut 18.0).

## 2. Deviations from the design (and why)
1. **Eye height at the pass.** The design puts the camera 2.2 m above and 0.6 m left of the stroke plus the 1.46 m seat eye, so with the stroke at y 19 the camera flew at y 22.7, 3.7 m above PASS.y 19 and the engine slid off the bottom of the frame. The control points on the viaduct line were lowered by 3.7 m (lane `LN(55..-95)` y 17.3 / 15.3 / 15.3 / 15.6 / 16.1; tut 17.3 / 15.8 / 15.3 / 15.3 / 15.3 / 15.8), so the eye is at PASS.y as in v3. The sleigh follows the same stroke but at 11 m lateral it never meets the viaduct.
2. **Express look window moved +1.0 s** (lane 7.0-14.8, tut 12.5-21.5; amplitude 22 deg and ramp 4.2 s unchanged). The express overtakes from behind (32 vs 22 m/s), so the engine is out of frame until it passes abeam; with the peak at the abeam moment (about 68 deg off the view axis) it was invisible. With the window 1 s later the engine comes in at the left edge just after abeam (10.5-11.5 s) and sits left of centre at 12-13 s. It is a quiet pass, not v3's engine across the whole frame: the design's 22 deg limit and the comfort numbers cannot show more. The lane ramp-out now ends at 14.8 s, 0.3 s into the start of the right turn (line end x -80 at 14.5 s); the measured rates are unaffected.
3. **Merge offsets are functions of time, not of the gap.** The gap closes at 12 -> 0 m/s, so `S5(g/6)` and `S5(g/2)` lowered the camera 2.2 m in about 0.5 s (15 m/s^2, jerk 328 m/s^3). Now `2.2 (1 - S5((t - tJ + 3) / 3))` and `0.6 (1 - S5((t - tJ + 2.5) / 2.5))`: both are 0 at the join. Over the trailer (gap 1.5-4 m) the eye is still about 0.8-1.6 m above the seat (lane; checked from the weights, see the merge shots).
4. **Pose-table filter radius 3 sigma -> 4.5 sigma.** The truncated Gaussian of the 120 Hz table left 0.6 mm steps while sigma changed (jerk 328 m/s^3 at 25.9 s); at 4.5 sigma the jerk is 163 m/s^3.
5. **Pitch term of the sleigh (flare, landing kick, slide, rock) is averaged over +-0.6 s** (the v3 `PTAP` weights) before it is added to the camera pitch. Without it the touch-down gave 41 / 46 deg/s^2.
6. **Final turn ramp 2.0 -> 1.5 s** (peak 15.5 deg/s instead of 17.0): with the dismount pitch and the rock the view rate was 18.3 deg/s at 47.7 s.
7. **Tutorial road profile.** `PROF.tut` takes the lane's descent below dd 79 (start `[87.8, 18.0]`, `[79, 16.5]`, then the lane points). With the design's v3 tail the tut touch-down was 18.8 m/s^2 in the plan; the built program now gives 12.4 (the maximum is at t = 0.05 s, the start under the black frame; the touch-down itself peaks at 6.9 m/s^2 tut, 7.7 lane, 43-44.6 s). `op4_plan.mjs` has the same profile.
8. Control points: lane west leg `[-196, 20, 34] [-207, -60, 40]` (the design's script had -192 / -203), `LN(55)` as in the document.

## 3. Acceptance (built program, `op4_diag.mjs` + `op3_tl.mjs`)
| metric | v3 lane / tut | limit | **v4 lane / tut** |
|---|---|---|---|
| forward vs velocity, outside set pieces, v >= 4 m/s | 99.8 / 136.8 deg | <= 8 | **5.7 / 5.3 deg** |
| inside express set piece | n/a | <= 30 | 21.5 / 21.8 |
| inside sleigh set piece | n/a | <= 28 | 21.4 / 20.0 |
| velocity > 90 deg from its direction 1 s ago | 0 / 18 samples | 0 | **0 / 0** |
| progress reversals (moving against the +-1.5 s chord) | n/a | 0 | **0 / 0** |
| largest 2 s swing of the travel direction | 125.6 / 170.9 deg | <= 40 | **32.9 / 31.6 deg** |
| path turn-rate sign flips (> 2 deg/s) | 5 / 4 | 0 | **0 / 0** |
| view yaw-rate flips | 1 / 1 | <= 5, in set pieces | 5 / 5 (7.95 11.2 24.15 25.3 45.1; 13.45 17.8 25.3 30.55 45.1; the last of the tut list is the turn from the sleigh look-back to the quarter-turn) |
| top speed | 61.0 / 39.8 m/s | <= 40 | **37.8 / 28.0** |
| speed dips | 58 -> 6 / 39 -> 1 m/s | planned ones only | lane 37.7 -> 24.1 (27.5 s) and 35.8 -> 24.1 (29 s): the catch-up VA -> 25; tut 16.5 -> 7.9 at 43.5: the touch-down braking (v3 table) |
| view rate (60 Hz) | 18.7 / 18.9 deg/s | <= 17.5 | **16.9 / 16.9** |
| angular acceleration | 47.4 / 47.4 deg/s^2 | <= 40 | **24.5 / 26.7** |
| linear acceleration | 19.0 / 16.1 m/s^2 | <= 19, target <= 16 | **14.5 / 12.4** |
| jerk | 238 / 181 m/s^3 | <= 200 | **163 / 163** |
| gap sleigh - camera from entry | n/a | monotone, 0 at tJ | yes (`op4_entry.mjs`: 78 m at 17.5 s lane, 23 m at 21.5 s tut, 0 at tJ) |
| sleigh off the view axis at its entry | n/a | >= 60 deg | 63.6 deg (lane 17.5 s), 100 deg (tut 19 s) |
| stroke length / stop | n/a | n/a | lane 1077 m, tut 907 m; stop 46.7 s |

## 4. Tests
- `npx vite build`: passes. Console errors 0 in every browser run below.
- Skip == natural end (`op2_t7.cjs`, skips at 0.4, 5, 10, 16, 22, 27, 33, 40, 46, 50, 51.9 s, natural end at 51.95 s): **0 mismatching cases on both pads** (pose, fov, player, fade, sleigh parts, parked state, state).
- `op2_perf.cjs` (opening sampled every 0.25 s, 0-52 s): medium lane **442 calls / 461k tris** (at 34.0 s, the first-person glide), medium tut 401 / 453k; low lane 432 / 461k, low tut 391 / 453k; high lane 442 / 461k, high tut 401 / 453k. Programs **556** in every state (ready, opening, play, play views, pause, roof, inside) for all six runs. v3 peak was 439 calls.
- Screenshots (960x540, dsf 1): `scratchpad/shots/op4_circle.png` (6.5 s), `op4_train.png` (12.3 s), `op4_sleigh.png` (23.5 s), `op4_s20.png` / `op4_s21.png` (the sleigh coming in from the upper right), `op4_merge.png` (26.8 s), `op4_landing.png` (44 s), `op4_tut_circle.png`, `op4_tut_train.png`, `op4_tut_sleigh.png`, `op4_tut_merge.png`, `op4_tut_landing.png`.
- `markers_test.cjs`: see section 5. `drunk_test.mjs`: ALL PASS.

## 5. Notes for the next session
- The express is overtaking from behind, so the abeam moment is out of frame by design. If it should be bigger, the choices are a larger look-left amplitude (each +10 deg costs about +4.5 deg/s peak and needs a longer ramp) or a slower express (v 32 -> 28, camera 22 -> 20 shows it for longer ahead of the camera).
- The lane catch-up at 37.8 m/s (VA) is the fastest moment; it is on the straight west leg, so the view does not turn.
- `op4_plan.mjs` models the same stroke and keys; its numbers agree with the program before the join (lane 16.9 deg/s, tut 15.7 deg/s) but it does not model the landing springs, the pitch term, the offsets or the dismount.
