# Blender structures: implementation report (phases 0 and 1)

Implements phases 0 (tooling and baselines) and 1 (decals and signs as data) of `detail_loop/blender_structures_design.md`. Branch `claude/blender-structures`, base main 6ed816f. Phases 2 to 7 are not done.

## What was built

| Part | Where |
|---|---|
| Schema v3 (`decals[]`), loader and pure derivation (`decalPose`, host frames) | `src/structrules.js`, `src/stagerules.js`, `src/stagedata.js` |
| Host faces (code-owned wall frames the decals sit on) | `FACES` in `src/stageconst.js`; `tools/stage_areas.json` lists them per area |
| Game side | `decalsOn` in `src/stage.js` (signs, timetable, clock, plates, wall lamp on a chunk), `src/decals.js` (lane notices / bills merged per material), `clutter.js` (torn bills, inside its rnd region) |
| Blender side | `tools/stage_decals.py`, `stage_decals_add.py`, `stage_proxy.py`, `stage_export.py`, `stage_json.py`; collection `15_decals` and blue `ref.face.*` frames in `90_reference` of `lane / alley / road / station.blend` (4 migrated files; `market.blend` has none). Counts: lane 37, alley 2, road 2, station 3 |
| Legacy table | `tools/legacy/decals.mjs`, `decals_table.json` (the original values, used by bootstrap) |
| Phase 0 tools | `src/rndmark.js` (`mb()` / `me()` marks, only with `?rndk`), `detail_loop/rndk_measure.cjs` -> `src/stage/rndk.json`; `detail_loop/budget_measure.cjs` -> `tools/stage_budget.json`; `tools/stage_tris.mjs`; `tools/stage_preview.cjs` + `stage_preview_import.py` (ghost `95_preview`, not exported); `tools/stage_lint.mjs` budget checks; `rndSlots` / `snowSlots` in `textures.js` / `snow.js` |
| Tests | `stage_rules_test.mjs` (decal section), `stage_layout_test.cjs --allow-merge`, `stage_roundtrip_decals.cjs` + `tools/stage_roundtrip_test.sh decals PORT` |

README section: `stage/README.md` (decals, types, editing, budget, preview).

## Baselines (main 6ed816f, q=medium)

Measured on base in a detached worktree (separate dev server): `op2_perf.cjs medium` opening max 441 calls / 493 543 tris, kitchen 394, programs 556; with `tut`: 400 calls / 473 829 tris, kitchen 395. Written to `tools/stage_budget.json` (chunk material keys, per-chunk triangles, limits, perf). `src/stage/rndk.json` (K per slot, rnd seed after the build 339365543, snow stream after the build n 23624) is written by `rndk_measure.cjs --write` and was run twice: byte-identical.

## Verification (branch, against base)

| Check | Result |
|---|---|
| `npx vite build` | 0 errors (game.js 2 714 kB) |
| Programs | 556 in ready / openingStart / play / playViews / pause / roof / inside, normal and tutorial |
| Draw calls (`op2_perf.cjs medium`) | outside max **429** (base 441), kitchen **389** (base 394); tut: **390** (base 400) / **390** (base 395). All <= 450 / <= 400 and not above base. The notices and bills of the lane merge per material, hence fewer calls |
| Triangles | max 493 541 (base 493 543), tut 473 831 (base 473 829); <= 500k |
| Layout equality (`stage_layout_test.cjs --chunks market,stn,alleyN,alleyS,road1,road2,road3,roadEnd --scene lane --allow-merge`) | **0 unmatched of 254 790 triangles**, vertex counts per (group, material) equal, colliders 290/290, 19 stage lamps in order, lampPos, 23 lights in order, 40 interact boxes, tut covers / spots / BARROW / BARREL / LOOP, stranger, stash, **rnd seed 339365543 equal**, programs 556, 0 errors. Mesh count 290 vs 302 (skipped by `--allow-merge`) |
| `drunk_test.mjs` | ALL PASS |
| `tut_train_test.cjs` | ALL PASS |
| `markers_test.cjs` | fails 0 (run in the background) |
| `op2_t7.cjs` (lane) and `op2_t7.cjs tut` | skip == natural end, 0 mismatching cases |
| `stage_patrol_trace.cjs --cmp` | identical to base (max diff 0, 2455 frames), spots equal |
| `npm run stage:check`, `npm run stage:test` | OK (stage_check, stage_lint with 1 warning about `dcl.lane.tb09` lying on `dcl.lane.tb06`, which is the legacy placement; `--check` of all five .blend files; rules test all PASS) |
| Decal round trip (`tools/stage_roundtrip_test.sh decals 5702`) | in a copy of `station.blend` the sign `dcl.station.sign` +3 m east (u 6 -> 9) and the timetable `dcl.station.timetable` +2 m (u 19 -> 21), exported: a horizontal ray hits the cards at the new spots only (z -80.88 / -80.85 against the wall at -81.00), the old spots are bare wall, the unmoved clock stays, seed equal, programs 556, 0 errors. The script works on a copy and restores the JSON; `stage/*.blend` and `src/stage/*.json` are byte-identical to the committed ones (sha256 compared before and after) |

## Deviations from the design

- `wallClock` has no `r`: the radius 0.45 stays in code (`stagedeco`), the decal has only `u` and `v`.
- `d` (the offset from the wall) is stored per decal (`p.d`), because the legacy values differ (0.12, 0.1, 0.405, 0.31, 0.305 ...). The Blender plate floats at `d` and the exporter derives `u v d` from the pose.
- The host frames (`FACES`) live in `src/stageconst.js` (code), not in `stage_areas.json` alone; the registry only names them.
- `stage_layout_test.cjs` skips the mesh count with `--allow-merge` because the lane notices and bills are merged per material (302 -> 290 meshes); all other checks, including triangle-for-triangle equality, stay.
- `rndSlots` / `snowSlots` exist (phase 0) but nothing uses them yet: no phase 1 decal draws from the global stream outside the clutter region, so the seed is unchanged without a slot.
- `rndk_measure.cjs` and `budget_measure.cjs` read the marks and chunk keys from the dev server; the budget was measured on base, the rndk marks on the branch (they live in the branch's legacy code and draw nothing).
- A dedicated decal round trip (`stage_roundtrip_decals.cjs`) was added; the earlier round trips cover props only.


# Phase 2: roads, kerbs, pavements, ground planes, puddles

Branch `claude/blender-structures`, base main 44313af (phases 0 and 1). Phases 3 to 7 are not done.

## What was built (phase 2)

| Part | Where |
|---|---|
| Schema: `ground[]` (boxes `x0 x1 z0 z1`, points `x z`, 2-point lines `a b`; `p` params; optional `chunk`; id `gnd.<area>.<name>`, natural order = legacy build order). `market.json` stays version 1 and carries `ground[]`; the other areas stay version 3 | `src/stage/*.json`, `tools/stage_json.py` |
| Pure derivation: `GROUND_TYPES` (16 types), `deriveGround`, `keepOutOf`, `breakupOptions`, `driftStep` | `src/structrules.js`, `src/stagerules.js` |
| Game side | `stage.js` (road strips, kerbs and drifts, market ground, alley ground), `exterior.js` (lane street, kerb, pavement, coal holes), `puddles.js` (listed pools), `clutter.js` (small puddles) |
| Blender side | collections `05_ground` and `06_roads` in all five .blend; `tools/stage_ground.py`, `stage_ground_add.py` (migration, already run), `stage_export.py`, `stage_bootstrap*.py` |
| Legacy table | `tools/legacy/ground.mjs`, `ground_table.json` |
| Checks | `stage_check.mjs` (ids, chunks, `groundMin`), `stage_lint.mjs` (strip continuity, material keys, laneStreet x0, coal holes on a pavement, puddle bounds, band 0.95, `groundTris`), `stage_tris.mjs --write`, `stage_rules_test.mjs` ground section |
| Tests | `detail_loop/stage_ground_test.cjs` (seed, snow stream, puddle sites, reflector geometry, per-chunk counts), `stage_roundtrip_ground.cjs` + `tools/stage_roundtrip_ground.sh` |

Code-owned (not in JSON): `ROAD` and the cross-section, the road x range, laneStreet z (-3.6..-1.0), the 0.95 m pavement band, `LANE_APRON`, `LANE_DROP`, the puddle site filter (`x > laneStreet.x0 + 0.8`).
Determinism: the strip kerb drifts and the market drift field draw from the snow stream through slots `strip.<chunk>` (K 6/6/6/9) and `drift.market` (K 7) in `rndk.json`; the lane street streak texture uses an `ext.ground` rnd slot (K 156). Seed 339365543 and snow stream n 23624 are unchanged.

## Verification (phase 2, branch against base 44313af)

| Check | Result |
|---|---|
| `npx vite build` | 0 errors |
| Programs | 556 in every state, normal and tutorial |
| Draw calls / triangles (`op2_perf.cjs medium`) | identical to base: outside max 429, kitchen 389, tut 390 / 390; tris 493 541 / tut 473 831 (<= 450 / 400 / 500k) |
| Layout equality (`stage_layout_test.cjs --chunks market,stn,alleyN,alleyS,road1,road2,road3,roadEnd --scene lane --cmp`, no `--allow-merge`) | 0 unmatched of 254 790 triangles; colliders, covers, lights, seed equal (see deviation on a flake) |
| `stage_ground_test.cjs --cmp` | seed, snow stream, 106 puddle sites, reflector geometry, per-chunk counts identical |
| `drunk_test`, `tut_train_test`, `markers_test` (fails 0), `op2_t7` (lane and tut) | all pass |
| `stage_patrol_trace --cmp` | identical (max diff 0, 2455 frames) |
| `npm run stage:check`, `npm run stage:test` | OK (lint has the same 1 legacy warning) |
| Ground round trip (`tools/stage_roundtrip_ground.sh`) | in copies, pavement `pave1` moved 0.3 m, puddle `pd05` +1 m, market `patch2` +2 m: the flags, the puddle site and the patch follow, seed / snow / programs unchanged; after the restore every `stage/*.blend` and `src/stage/*.json` is byte-identical (sha256) |

## Deviations (phase 2)

- `market.json` stays version 1 (with `ground[]`); the other areas stay version 3.
- Pavement bands are not yet unioned with the facades (deferred to phase 4a); the band is a fixed 0.95 m around the box centre.
- The puddle rule sites (the drip-line draws) remain in code; `puddle` items only list the pools. `puddleSmall` is data only: legacy built the matrices but never drew them.
- The strip litter is flattened to `litterR / litterN / litterSeed`; ruts and trails are separate line items; `flip` and `rot` stay as properties (`rot` follows the object only if it is rotated by more than 1e-3 rad).
- Integer params are listed per type (`ints`) because JSON cannot tell 0 from 0.0.
- `snowAt` draws straight from the stream when a slot has no K yet, so `rndk_measure` can measure it; run `rndk_measure --write` twice (identical output) after adding a slot.
- The `groundTris` estimate in `stage_budget.json` is rough (a regression guard, not a count).
- The lint check of laneStreet x0 uses `ARCH_ZONE.x0` (not `OPENING_START.x`).
- `stage_layout_test` is flaky on base too (a run of 5 against base's own dump failed twice on `lights equal` and one mesh pool): not caused by this phase; repeated branch runs pass in the same proportion.
