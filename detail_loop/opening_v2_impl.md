# Opening v2: implementation notes and measured numbers (branch claude/opening)

Spec: `opening_v2_design.md`. Files: `src/sleigh.js` (new), `src/opening.js` (rewritten), `src/main.js`, `src/roofsnow.js` (BLOCK += 'sleigh'), `src/fonts/*` (regenerated; 年 深 etc. render). Tests: `detail_loop/op2_*.cjs` (`op2_lib.cjs` shared; `PORT=...`).
S0: the interior fix (0.1) was already in (`main.js:127`); measured: play at START facing E 283 calls / 334k, `interior.visible` false.

## What was built
- 45 s cinematic, every time a run starts; skip (Esc / Enter / Space / click) and natural end run the same `finish()`: camera = table end pose, `sleigh.park(pad)`, fade 1, `G.fadeIn = true`, player placed at OPENING_START (lane: (-24.95,-2.3) yaw -90 deg, eye 1.55) or TUT_START. `?noopening` keeps START but also parks the sleigh.
- Camera = pure function of t: closed-form orbit (R 110, y 74 -> 65, 1 turn over 4.5-22 s, smootherstep ramps of 3.2 s), chase rig on the sleigh (blend 20-28 s, rig offsets 25-30 s), merge into Santa 30-32.4 s, attached POV 32.4-41.7 s, dismount 41.7-44.4 s, fade 43.6-45 s. 120 Hz table, zero-phase Gaussian (sigma 0.25 s, S5 ramp to 0 over 28.4-32.4, 0 while attached, 0.06 s in the dismount), CR interpolation. dt, seek and skip independent.
- Sleigh path: arc-length table (0.1 m), speed profile v(t) from an acceleration profile with smooth ramps (A1 solved so it stops exactly at 41.7: 1.785 m/s2; d(17)=483.4, d(22)=358.4, d(32.4)=105.9, d(39.1)=10.2). Touch-down times from the table: front pair 38.46, rear 38.67, sleigh 39.00, trailer 39.38 s. Landing springs have a smooth onset (velocity stays continuous).
- Overlay: title (no subtitle) 0.5-5.4 s; info card 8-14.5 s lower left: 「1888年12月24日　深夜」「ロンドン・ホワイトチャペル」 + small English line. Reduced motion: still title + info card 3.2 s over the end pose, sleigh parked, same finish().
- `src/sleigh.js`: 4 meshes / 4 calls, 6,077 tris, one shared Lambert vertexColors material (no shadows), CPU-skinned team (23 bones, pure function of t), API as in the design except `setBounce` (springs are added by opening.js before `setFrames`) and `flush()`. Parked colliders: 2 boxes, removed by `unpark()`.

## Deviations from the design (all deliberate, measured)
1. Flight path air part: the design's A3/A4 turn gave 50-56 deg/s view rotation. Replaced by one straight leg (bearing 70 deg through the old A1) plus a circular arc R 71 m (70 deg, ~20 deg/s) onto x = -28.4 ending at z -135.3 (= d 133). Tut pad = point reflection of it with its own heights.
2. Road heights: C2 spline through the profile points, times smootherstep(d-11)/8 so slope and curvature are 0 at touch-down (the kink gave 100+ deg/s one-frame spikes). Sleigh pitch = 65 % of the path slope. Tut profile raised a little (d21: 4.3 m) for the dray.
3. Orbit blend into the rig is 20-28 s (not 21-26): a 21-26 blend gave 46 m/s2. Rig offsets move over 25-30 s, merge 30-32.4 s (not 29.6-32.4).
4. Flare is 1.5 s long (37.7-39.2, sin^4) and the camera takes 100 % of the sleigh frame (no 0.7 factor), so attachment is exact.
5. Tut dismount ends facing west (yaw 90 deg), because 135 deg gave 138 deg/s.
6. N1-N3 (spray, trail, bells) not done. Footsteps/hooves/scrape/bell cues are triggered by time crossing in update().

## Numbers
T1 camera (60 Hz samples of `poseAt`, old = `opjerk` of the 14 s opening: max accel 444 m/s2, jerk 27,260, view rate 91 deg/s, angular accel 5,002 deg/s2):

| | lane | tut | limit |
|---|---|---|---|
| max vector accel | 27.5 m/s2 (t 6.2, orbit ramp) | 27.6 | 30 |
| max jerk | 359.5 m/s3 | 366.5 | 400 |
| max view rate, t < 41.7 | 39.3 deg/s | 39.0 | 45 |
| max view rate, dismount | 92.9 deg/s | 92.9 | 110 |
| max angular accel, t < 41.7 | 144.7 deg/s2 | 203.8 | 250 |
| max angular accel, dismount | 242.9 | 242.9 | 450 |
| max camera speed | 48 m/s (orbit, 24 deg/s on R 110) | | |
| fov rate max | 13.3 deg/s | | |

Old values are 15x lower accel, 76x lower jerk, 35x lower angular accel. T2 (30 / 60 / 144 Hz grids) max pose difference 0. T3 attachment |camera - eyeWorld| = 0.004 mm for t 32.4-41.7. End pose = (-24.95, 1.55, -2.3), yaw -90 deg, pitch 0, fov 62 exactly.
T4 clearance (per-triangle test of every static mesh in the road corridor, element boxes + 0.3 m margin, pitched): lane 0 hits; festoon 0.30 m (lane) / 1.36 m (tut). Tut: 0 intersections, but at t 38.35 / 38.65 the runner passes within 0.3 m of 0.4-0.8 m tall ground clutter at z -52 while flaring. y after touch-down: spring only (max 0.029 m).
T5 programs: 556 at ready, title, every 0.25 s of the opening, play, play views, pause, roof, inside, at low, medium, high, lane and tut (the unpatched Lambert+vertexColors program already existed: no new program).
T6 (medium, every 0.25 s, 0-45 s): opening peak 429 calls (t 31.25), 456.1k tris (t 35.5); phases: orbit 72-81 calls / 91-144k, chase 57-79 / 91-161k, 30-34 s 410-429 / 440-453k, landing 185-369, dismount 97-230. Low: 419 calls / 455.9k; high: 429 / 455.9k (t 29-36). Tut path (1 s steps): 429 / 465.3k (t 30). Old opening peaked at 483.5k tris. Play: START view facing E 285 calls (was 283), facing W 84 (was 80), lane E 262, roof 192; inside 393 / 448k (low 338, high 393), tut start 85, tut_E 51.
T7: skip at 0.4, 3, 12, 22, 30, 33, 39.5, 43, 44.8 s equals the natural end in both pads (state, camera pos/quat/fov/near/far, player, frozen, fadeIn, sleigh matrices/visibility, team vertices, collider count (290), parked pad, overlay hidden, glove offset, exposure after 1.7 s, fog). `fade` itself is a wall-clock decay after the start, so only its start value (1, fadeIn true) is identical by construction.
T8: parked in play on both pads and with noOpening; hidden on title, inside; the 70 m visibility rule works; walking into the side is blocked at 1.02 m from the pad centre. T12: grid reachability from TUT_START is unchanged by the sleigh colliders (same max z -50.5; only its own 15 m2 footprint is lost).
T9 `scripts/subset-fonts.py --check` exit 0. T10: 0 console errors (full runs, skips, reduced motion). Build ok.
Not measured: T11 (swiftshader frame times are not representative).

## Known rough edges
- Sleigh/reindeer are rough procedural models; antlers and the dash scroll are crude.
- Orbit at t 10.5 looks at the viaduct/centre of the map from 65 m (screenshot `op2_info`): fine but not the pure outward view of the design.
- aim at the sleigh at t 22 is 18 deg off (the orbit-end view does not centre it; the blend starts at 20 s); the sleigh is in frame from ~24 s.

## Parked sleigh without Santa (merge with claude/markers)
Santa's body is now its own mesh (`sleighSanta`, 5 calls in the opening); `park()` hides it and the head (the player is Santa and stepped off); `headVisible` re-shows aboard-Santa during the opening only. Re-run: skip == natural end 0 mismatches; programs 556 in all states; opening peak 430 calls / 452k tris; play start_E 285 / 338k; markers_test fails 0.
