# Blender structures: implementation report (phases 0 to 3; phases 0 and 1 first)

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

# Phase 3: house interiors

Branch `claude/blender-structures`, base main 1eecf04 (phases 0 to 2). Phases 4 to 7 are not done.

## What was built (phase 3)

| Part | Where |
|---|---|
| New `stage/house.blend` <-> `src/stage/house.json` (version 3): `furniture[]` (52 pieces: 49 GLB instances + plantstand, landingchair, sidetable built only by code), `hides[]` (5), `lights[]` (10), `spots{stocking, treePresent}`. Array order = legacy build order (writer sorts by `refs.house.order`; new ids go last) | `tools/stage_json.py` (`canonical_house`), `tools/stage_areas.json` |
| Pure derivation `deriveHouse` / `checkHouse` (`LEGACY_FUR`, `OWNED`, `FIXED`, `NAV_TIED`, offsets) and the shell constants + legacy nav tables | `src/houserules.js`, `src/houseconst.js`, `src/stagedata.js` (`HOUSE`) |
| Game side: `models.js` places the GLBs from `HOUSE.place` (the PLACE table is gone); `level.js` builds everything at the LEGACY position inside ownership spans (`OWN('id')` ... `OWN()`), then moves a span by `data - legacy` on x / z (zero offset = untouched, so legacy data is exact). Hides, lights, stocking and tree-present come straight from the data; nav nodes `settee`, `p_tree`, `n_stock` follow the sofa, the tree and the stocking; `refs.sx/sz/tx/tz` follow. A NEW piece carries its own colliders in `col` | `src/level.js`, `src/models.js` |
| Blender side: `20_furniture` (the real model as a collection instance + orange collider wire), `25_hides` (arrow + `.exit`, parented to the furniture), `30_spots`, `40_lights`, `90_reference` (nav graph, rooms), `10_shell_ground/first` (walls with openings, doors, stairs: reference only, never exported), `99_models` (excluded) | `tools/stage_house.py`, `stage_bootstrap.py`, `stage_export.py` |
| Measured reference (sizes, snapped positions, collider groups, wall runs) and the browser GLB export | `tools/house_ref.json` (committed), `detail_loop/house_measure.cjs`, `tools/house_glb_export.js`, `stage/cache/` (gitignored local cache: `house_glb/*.glb` + `house_models.blend`), `tools/stage_models.cjs` / `.py` (`npm run stage:models`) |
| Checks | `stage_check.mjs` (house branch), `stage_lint.mjs` (furniture vs walls and each other, nav nodes / edges blocked, hide exits, lights, spots, new-piece warnings), `stage_rules_test.mjs` house section |
| Tests | `stage_layout_test.cjs --scene house`, `house_trace.cjs` (Emily, 90 s, 4 noises), `stage_roundtrip_house.cjs` + `tools/stage_roundtrip_house.sh` |

Code-owned (not in JSON): the shell (walls, doors, stairs, rooms, windows), floors, clues, creaky boards, spawn, the dollhouse and the shelf dolls, the three fireplaces, the range, `hid.curtain`, `lit.kitchen`, ember fix-ups.
Determinism: object creation order is unchanged, so ids, draw order and seed 339365543 are unchanged. Light order = the code role list. Translation-only editing: rotation, y, scale and deleting an owned piece are refused by the exporter and `checkHouse`.
Blender cannot read the game's meshopt GLBs: `house_glb_export.js` re-exports uncompressed, texture-free GLBs (flat colours) per kind from the browser using the game's own `place()`; the meshes are NOT in `house.blend`: `npm run stage:models` writes them to the gitignored local cache `stage/cache/house_glb/*.glb` and bundles them into `stage/cache/house_models.blend`, which `house.blend` links (per kind a local `mdl.<kind>` collection with a placeholder wire box of the model bounds, plus the linked child `mdl.<kind>.mesh`). Without the cache the file opens with boxes only and exports identically (checked); saving without the cache keeps the link. `house.blend` is about 0.13 MB (saved compressed). The first version of phase 3 embedded the meshes (15.5 MB); that file was kept out of main's history (branch `claude/blender-house` is rebuilt from main, `claude/blender-structures` is not merged).

## Verification (phase 3, branch against base 1eecf04)

| Check | Result |
|---|---|
| `npx vite build` | 0 errors |
| Programs | 556 in every state (normal and tutorial perf, layout runs) |
| `op2_perf.cjs medium` / `medium tut` | opening max 429 / 390 calls, 493 541 / 473 833 tris and `int_parlour` 312 / `int_kitchen` 389 identical to base (<= 450 outside, <= 400 inside, <= 500k). Four exterior play views differ by one draw call either way (lamp flicker on the wall clock), none higher than the 450 limit |
| `stage_layout_test --scene house --cmp` | 0 unmatched of 220 003 triangles; colliders, covers, lights, hides, refs, nav, spots, GI volume hash, Emily's head, seed equal |
| `stage_layout_test --scene lane ... --cmp` (no merge) | all PASS (with `--allow-merge` only the street-lamp glow meshes, which flicker, differ: the known base flake) |
| `house_trace --cmp` (Emily, 5400 frames, 3 stirs, walks to tree, landing, kitchen, nursery) | identical (max diff 0), nav graph and hides equal |
| `stage_patrol_trace --cmp`, `stage_ground_test --cmp` | identical |
| `drunk_test`, `tut_train_test`, `markers_test`, `op2_t7` (lane, tut) | see the handback |
| `npm run stage:check`, `npm run stage:test` | OK |
| House round trip (`tools/stage_roundtrip_house.sh`) | in a copy: `fur.desk` +0.3 m east and `spot.treePresent` moved: desk colliders, model, hit box and present group follow, `lit.study` (parented) follows, seed / programs unchanged; afterwards every `stage/*.blend` and `src/stage/*.json` is byte-identical |

## Deviations (phase 3)

- Furniture editing is translation-only (no rotation, no y, no deletion of owned pieces); fixed pieces: the three fireplaces, the range, `hid.curtain`, `lit.kitchen`.
- Creaky boards, spawn, clues and the nav graph (except the three nodes tied to furniture) stay in code; `settee` is derived from the sofa.
- `LEGACY_FUR`, the legacy nav tables and the shell constants live in code (`houserules.js`, `houseconst.js`) as the seed and the shell reference.
- The display models are uncompressed and texture-free (flat colours), because Blender 4.5 has no EXT_meshopt_compression; they live in a local gitignored cache that the .blend links, not in the .blend. `src/stage/house.json` differs from the one of 3ad32c3 only in the `source.sha256` of the (new, slim) blend.
- `stage_layout_test` ignores the exact height of 2 cm flame boxes (they bob with the wall clock) and the intensity of street lamps (flicker); the counts are still compared. `house_trace` compares hide values to 1e-9 (`hid.chest` y is 2.3499999999999996 in the old code, 2.35 in the data).

## Follow-up: slim house.blend (branch `claude/blender-house`, rebuilt from main 1eecf04)

`stage/house.blend` is about 0.13 MB (was 15.5 MB with the embedded furniture meshes; that file is in no commit of this branch). The display meshes come from a local gitignored cache made by `npm run stage:models` (`tools/stage_models.cjs` writes `stage/cache/house_glb/*.glb` with the game's own `place()`, `tools/stage_models.py` bundles them into `stage/cache/house_models.blend`); the .blend links them. Without the cache the file opens with wire boxes and exports the same. `stage_export.py --save` and `stage_move.py` save house.blend compressed. Re-run on the slim file: stage:check, stage:test, stage_lint OK; JSON exported with and without the cache is identical to `src/stage/house.json` of 3ad32c3 except `source.sha256` (the blend is a new file); layout lane + house `--cmp` all PASS (0 unmatched of 219 811 triangles, programs 556); Emily trace, patrol trace, ground test identical; drunk, tut_train, markers (fails 0), op2_t7 lane + tut PASS; op2_perf calls / tris equal to base (tut opening max differs by 2 triangles, the known timing flake); house round trip all PASS and byte-identical with and without the cache.

# Phase 4a: buildings in market, alley, road and station

Branch `claude/blender-buildings`, base main a74cf9f (phases 0 to 3). Phase 4b (lane far side, terrace) and phase 5 are not done.

## What was built (phase 4a)

| Part | Where |
|---|---|
| `structures[]` in `src/stage/{market,alley,road,station}.json`: `block` items `{id, type, x0, x1, z0, z1, h, chunk, col?, facades[]}`; a facade is `{id, face N/E/S/W, u0, len, off?, p}` (`p` = the parameters of `stagekit.facade()` and the shop / station / drift dressing: brick, seed, tone, fh, spacing, lit, boards, chimneys, wet, doorW, driftY, doors, shops, shopfronts, skip, litList, wreaths, windows, bigDoors, detail, drift, pool, steps). Ids end in `.<n>.<tag>`, so natural id order = legacy build order (`bld.alleyS.2.e`, `fac.alleyS.3.b1`, `fac.road3.1.h2`, `fac.station.1.stn`, `fac.market.1.n`). 1 + 5 + 6 + 4 blocks, 1 + 6 + 5 + 4 facades |
| Pure derivation `deriveStructures`, `checkStructure`, `facadeFrame` (u axis = (nz, -nx), `off` along the normal), `facadeParams` (defaults), `facadeLayout` / `layoutText` (storeys, string courses, doors, windows with lit / dark / boards state, shop bands, chimneys, pipes), enums `BRICKS`, `SIGN_CELLS` 16, `FASCIA_ROWS` 10; the block collider is its box to y 30 | `src/structrules.js`; `deriveArea` / `deriveMarket` return `structs` (`blocks`, `facades`, `faces`, `inChunk`, `byId`) |
| Game side: every chunk (stn, market, alleyN, alleyS, road1, road2, road3, roadEnd) builds its walls from `structs.inChunk(chunk)`: `buildFacades`, `dressFacades` (shop fronts, drainpipes, the decals of the wall), `solids`, `driftsOf` in `src/stage.js`. The station canopy follows the wall (`F.pt`); house 2's door comes from its facade | `src/stage.js`, `src/stagekit.js` |
| Decals ride on the wall: their `host` is the facade id (`fac.alleyN.2.e`), the frame comes from the block. `faceOf(host, faces)`, `decalPose`, `checkDecal` take the derived faces; `FACES` keeps only the lane faces, the four chunk faces are in `LEGACY_FACES` (unused) | `src/structrules.js`, `src/stageconst.js` |
| Snow: one stream slot per facade (`fac.*`: facade, its explicit windows, big doors) and one per facade's literal wall-foot drifts (`fdrift.*`), K measured (`rndk_measure.cjs`, run twice, identical) into `src/stage/rndk.json`; same total, seed 339365543 and snow stream after the build (n 23624, seed 2561802817) as the legacy. A new facade has no K and draws from its own forked stream, so it never shifts another building's snow | `src/stage.js` (`slotted`, `snowAt`), `src/stage/rndk.json`, `src/rndmark.js` (`rndkOn`) |
| Blender: `10_buildings` holds a box per block (origin at the footprint centre, rotation a multiple of 90 degrees, size = the footprint and height) with one panel per facade as a child (origin on the wall plane, local +X = u, local -Y = outward normal) and the decals as children of the panel. Custom properties = the parameters (`<key>_json` for lists). The elevation drawing (`<id>.d.*`: courses, windows lit / dark / boards, doors, shop bands, chimneys, pipes) is regenerated on every Run / export from the Python port of the layout rules | `tools/stage_struct.py`, `stage_export.py`, `stage_json.py`, `stage_decals.py` |
| Migration of the four areas (and market to version 3: `paths.drunkWander`, `anchors`; the old `building` type is an error); `compress` flag in the registry keeps every .blend near 100 KB | `tools/stage_struct_add.py`, `tools/legacy/structures.mjs` (-> `structures_table.json`, self-checked against the legacy literals), `tools/stage_areas.json` |
| Parity: `stage:check` compares the Python layout with `facadeLayout` through `refs.layouts` (sha1 of `layoutText` per facade, `tools/stage_refs.json`); `stage_check` (ids, chunks, enums, sign cells, fascia rows), `stage_lint` (decals on facades, material keys), bootstraps build the blocks (`stage_bootstrap*.py`; a bootstrap of every area re-exports the committed JSON exactly) | `tools/` |
| Tests | `stage_layout_test.cjs` (market, stn, alleyN, alleyS, road1, road2, road3, roadEnd + the lane scene), `stage_roundtrip_struct.cjs` + `tools/stage_roundtrip_struct.sh` (building moved, parameter changed), `stage_rules_test.mjs` (structure frames equal the legacy ones) |

Code-owned (still): the lane faces (far side, terrace, no. 28, arch), the station canopy and its roof, the chimney snow caps' shapes, roads and kerbs; every parameter that is not in `FACADE_P`. A building cannot be added, deleted or rotated off the quarter turns by the game's rules: the exporter refuses (`stage_export.py`), `stage_check` checks.

## Verification (phase 4a, branch against base ee16fcb)

Branch = 306f2a1 + merges of origin/main up to ee16fcb (clean, no conflicts). Base built in a temporary worktree of ee16fcb (c59ca02 and 7c9da25 for the earlier runs); dev servers run one at a time.

| Check | Result |
|---|---|
| `npx vite build` | 0 errors |
| `npm run stage:check` (check, lint, export --check of 6 areas), `stage:test`, `stage_lint` | all OK (lint: the one known warning dcl.lane.tb09 / tb06, also on base) |
| `stage_layout_test.cjs` chunks market, stn, alleyN, alleyS, road1-3, roadEnd, `--allow-merge`, vs base | all PASS, programs 556/556 (first run of the c59ca02 comparison had 1 FAIL, the known flake; rerun all PASS; rerun again on ee16fcb all PASS) |
| layout `--scene lane` vs base c59ca02 | all PASS |
| `stage_roundtrip_struct.sh` scen 1 and 2 | all PASS, byte-identical afterwards (the pending fix in `stage_roundtrip_struct.cjs` is kept: it counts vertices in a band at the old / new wall plane instead of the nearest vertex, which the decals and neighbouring walls disturbed) |
| `stage_patrol_trace.cjs` --cmp (2455 frames) | max diff 0 |
| `house_trace.cjs` --cmp (5400 frames), on c59ca02 and again on ee16fcb | max diff 0 |
| drunk_test | 0 FAIL |
| tut_train_test | 0 FAIL |
| markers_test | fails 0 |
| op2_t7 lane / tut | skip == natural end, 0 mismatches |
| Perf `op2_perf.cjs medium` / `tut` | programs 556 everywhere; opening max 429 calls / 493 541 tris (tut 390 / 474 791); kitchen 389 / 390, parlour 312 / 313, roof 194 / 195 calls, tris equal to base (c59ca02 kitchen 455 232, parlour 396 550). Limits 450 / 400 / 500k kept; base opening max measured earlier at 441 / 493 543 (tut 400 / 473 829) |

Not run: `door_sight_test.cjs` (main's own test, needs its own setup).

## Deviations (phase 4a)

- `facade()` no longer marks `mb/me` itself; the marks sit around the new slots, so the old `facade.<chunk>.N` ids of `rndk.json` are gone (the sums are equal).
- Each facade's literal drifts have a slot of their own (`fdrift.*`) and run after the chunk's facades, not interleaved as the legacy code did; the measurement was redone in that order, and the layout test shows 0 unmatched triangles.
- `stage_areas.json`: a `compress` flag (market, station, alley, road) and an extra chunk `roadEnd` (rect at z 9999, reachable only through the explicit `chunk` of the block); both are bookkeeping.
- Market is version 3 and has its own exporter branch; the market `lint` reads `structures`.
- Python `r4` / `_fm` round half up like `Math.round` (a 1.40625 u-position differed in the last digit of the parity hash with Python's banker's rounding).
- `LEGACY_FACES` is kept (not used by the game) for the legacy decal tool `tools/legacy/decals.mjs`.
