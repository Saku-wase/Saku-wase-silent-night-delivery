# Stage A viaduct, lowered (claude/viaduct-low)

Request: the railway viaduct is too tall; keep the arch, lower everything above it, so the arch and the passing train are in view together.

## Heights (m)
| part | before | after |
|---|---|---|
| arch openings (lane.js real passage / stage.js blind arches) | spring 2.0 R 2.3, crown 4.3 / spring 3.4 R 2.0, crown 5.4 | unchanged |
| brick top (spandrel) | 9.0 | 6.4 (VIA_H) |
| girder band | 8.84..9.76 (stage), 8.9..9.7 (lane) | 6.24..6.9 (stage), 6.4..6.9 (lane) |
| deck / train DECK_Y | 9.76 | 6.9 (VIA_DECK) |
Brick band over the crown: 2.1 m over the real passage, 1.0 m over the blind arches.

One source of truth: `VIA_H`, `VIA_DECK` exported from `src/stage.js`, used by `stage.js viaduct()`, `lane.js` (arch face extrusion, brick block, girder, flanges, rivets, stain planes) and `archtrain.js` (DECK_Y).

## Dependency check
- colliders (`y1 20`, lane.js / stage.js): solid walls, not height-keyed; unchanged.
- snow: shaders are normal/world-based, no viaduct height constant (snow.js `hm` is a generic fog-height ramp). Roof snow: the train material is flagged `roofSnow`. Unchanged.
- lamps / posters: arch lamp 3.2 m, notices 1.55 m, post.uniforms.lampPos[5] reads the archLamp position: all below the arch, unchanged.
- station canopy (stage.js stn, x -36..-26): not attached to the viaduct; unchanged.
- tutorial train timing: depends on horizontal distance only (APPROACH, SPEED, RUN); unchanged.
- far town viaduct (cityscape.js / opentrain.js): separate geometry, NOT touched.

## Measurement (real camera: fov 62, 960x540, eye 1.55, pitch 0, yaw to the arch centre; engine over the arch, s = -2.3)
Screen y in px (0 top, 540 bottom), approach straight along z -2.3 (mouth line in brackets for the alley-mouth path):
| d to arch centre | chimney top | wheel bottom | arch top | arch bottom |
|---|---|---|---|---|
| 12 m | -158 (-262) | 27 (12) | 146 (150) | 340 (338) |
| 14 m | -90 | 66 | 167 | 328 |
| 16 m | -41 (-93) | 94 (86) | 182 (184) | 320 (319) |
| 19 m | ~ 0 | ~123 | ~197 | ~311 |
Before (deck 9.76), straight approach: wheel bottom at -93 px at 12 m, 6 px at 16 m, 63 px at 20 m, i.e. the whole train was out of frame (above the top edge) at every distance up to 16 m. Even at 20 m the chimney was still above the top edge.
The arch is always fully in frame (top 146..184, bottom 320..340, margins >= 146 px top and 200 px bottom).

Full chimney-to-wheel height in frame at pitch 0 needs d >= ~19 m. For 10..16 m it cannot be met with any deck above the crowns: it would need deck <= 4.9 m (below the 5.4 blind-arch crown). So 6.9 is the lowest sensible deck (1.0 m of brick over the blind crowns + 0.5 m girder band); the wheels, bogies, carriage sides and lit windows are in frame from 12 m, the chimney cap and cab roof are above the top edge at pitch 0 (look up ~10 degrees).

## Tests (all on the new build, medium quality)
- `npx vite build`: OK; page console errors 0 in every test.
- tut_train_test.cjs: ALL PASS (train visible on approach at pitch 0 from 16.9 m, engine over the arch at t 7.0 s inside the zone 6.15..7.95 s).
- op2_perf.cjs medium / medium tut: programs 556 in every state; opening max 443 / 401 calls (<= 450); inside 394 / 395 (<= 400).
- op2_t7.cjs (lane) and op2_t7.cjs tut: skip == natural end, mismatching cases 0.
- markers_test.cjs: fails 0 (run with the ready timeout raised, the page takes minutes to prewarm in swiftshader).
- Screenshots: scratchpad shots via_before.png / via_after.png (960x540, dpr 1, 12 m on the alley-mouth line, pitch 0, engine over the arch). In the after shot the arch and the lit carriage windows are in frame together; before, the train was fully above the frame.
