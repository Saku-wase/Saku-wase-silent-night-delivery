# Blender-managed layout for every outdoor area: implementation report (steps G and lane)

Implements steps 1 (G, generalise the tooling) and 2 (the `lane` area) of `detail_loop/blender_areas_design.md`. Branch `claude/blender-areas`, base origin/main a235824. Alley, road and station are not done.

## Commits

1. `Generalise the Blender stage tooling to N areas` (G): `market.json` and `market.blend` untouched (byte-identical; `stage_export.py --area all --check` OK).
2. `Lane area in Blender` (lane): `stage/lane.blend`, `src/stage/lane.json`, game wiring, tests, README.

## What was built

| Piece | File |
|---|---|
| Registry | `tools/stage_areas.json` (market v1, lane v2) |
| Shared constants (ROAD, VIA_*, ARCH_X, ALLEY_X, LANE_Z, FZ, START, OPENING_START, PADS, ARCH_ZONE, LADDER_FOOT; `VIA_CX` = archtrain's old `ARCH_X`) | `src/stageconst.js`; stage.js, lane.js, exterior.js, sleigh.js, archtrain.js re-export or import it; lane.js no longer imports stage.js; `player.place(TUT_START)` for the title; unused `STREET`, `WATCH`, `HOUSE2` deleted |
| `rndRegion(name, K, fn)`, `getSeed`, `rndCalls` | `src/textures.js` |
| Loader: `normalise` (v1 `npc.drunkWander` -> `paths.drunkWander` in memory), generic `deriveArea(J, rules)`, `rules.noColBands`, lane types | `src/stagerules.js`, `src/stagedata.js` (`LANE`, `AREAS`), `src/stage/rules.json` |
| Derived reference data | `tools/stage_refs.mjs` -> `tools/stage_refs.json`, `src/stage/rules.json` (`stage:check` fails when stale) |
| Area-aware export / bootstrap / move / check / lint | `tools/stage_export.py` (`--area name|all`, GUI uses the file stem), `stage_bootstrap.py` + `stage_bootstrap_v2.py`, `stage_move.py` (`--area`, `--moves`), `stage_check.mjs`, `stage_lint.mjs`, `stage_json.py` (v2 writer) |
| Legacy table -> JSON with self-check (every derived lane collider is null) | `tools/legacy/lane.mjs` |
| Lane data | 57 props (9 barrels, 7 crates, handcart, 33 litter items, 7 lanterns), 2 washing lines, `npc.stranger`, `path.passerby` (2 points), `anchor.stash` |
| Game wiring | `clutter.js` (barrels, crates, handcart, wash lines, litter from data, whole body in `rndRegion('clutter', 3941)`), `exterior.js` (lanterns, instance counts, stash, derived colliders pushed to `level.colliders`), `lane.js` (stranger, passer-by lerps x and z) |
| Tests | `stage_layout_test.cjs` (`--chunks`, `--scene lane`), `stage_rules_test.mjs` (lane section), `stage_roundtrip_lane.cjs` + `tools/stage_roundtrip_test.sh AREA PORT`, `stage_shots.cjs --views lane`, `stage_pixdiff.py ... lane` |
| Docs | `stage/README.md` (Japanese: area table, how to open lane.blend, lane rules) |

## Deviations from the design

- The design said `rndRegion` is needed for lane.js, clutter.js and exterior.js. Only `buildClutter` draws from the lane data: lantern `SN.add` calls draw nothing (only `SN.slab/drift` do, and they use snow.js's own stream), so the lantern block needs no region. `K_CLUTTER = 3941` (measured under `?debug`, `window.__rndK`).
- Lanterns: the exporter derives `side` from z (> -2.3 is the near wall) and snaps z to the wall; `side` is not a custom property in Blender.
- Layout test: the page clock is frozen after load and the two washing-line swing groups are compared in their rest pose (their sway depends on the last rendered frame); `MeshBasicMaterial` colour is left out of the material signature (an animated glow colour differs from run to run). The baseline was the origin/main worktree with two debug-only lines (`laneRoots`, `rndSeed`) added so it can be dumped; the same lines are in the branch.
- `stage_roundtrip_test.sh` now takes the area first (`AREA PORT [shotdir]`).

## Results (swiftshader, q=medium, baseline = origin/main a235824)

| # | Test | Result |
|---|---|---|
| 1 | `npx vite build` | 0 errors |
| 2 | Layout equality (`stage_layout_test.cjs --chunks market,stn,alleyN,alleyS,road1,road2,road3,roadEnd --scene lane`): 302 meshes, **0 unmatched of 247 878 triangles** (1e-4), colliders 290/290, stage lamps (19, in order), `lampPos` slots, 23 lights in order, 40 interact boxes, stranger pose, stash anchor, tut covers/spots, **rnd seed after the build equal (339365543)**, programs 556, 0 console errors. Also run after step G alone: all PASS | PASS |
| 2b | Pixel diff, 4 lane views 960x540. Noise band (baseline vs second baseline): 8.6 / 11.0 / 20.9 / 16.6 %. Branch vs baseline 0.6 / 5.7 / 17.0 / 12.8 %, vs the second baseline 8.5 / 8.8 / 14.8 / 10.0 % | inside the band |
| 3 | Market unchanged: `market.json`, `market.blend` byte-identical to origin/main; `stage_export.py --check` OK; market chunk part of test 2 | PASS |
| 4 | Programs 556 in ready / openingStart / play / playViews / pause / roof / inside (lane run and tut run). `op2_perf.cjs medium`: outside max 442 calls (<= 450), inside kitchen 394 (<= 400); tut run 401 / 395 | PASS |
| 5 | `drunk_test.mjs` ALL PASS; `tut_train_test.cjs` ALL PASS; `markers_test.cjs` fails 0; `op2_t7.cjs` lane and tut: skip == natural end, 0 mismatching cases | PASS |
| 6 | Lane round trip (`tools/stage_roundtrip_test.sh lane 5180`): `prop.lbarrel.b08` (-0.1,-0.3) -> (2.0,-2.3): collider (1.68..2.32, -2.62..-1.98, h 0.8) exists and none at the old spot, a horizontal ray hits the barrel only at the new spot, the player walking east along z -2.3 stops at x 1.42 (walks to 6.10 along z -1.6), lit lantern l3 +1 m: its PointLight and a `lampPos` slot move, 5 lights still, `npc.stranger` x 25.6 -> 24.0, rnd seed after the build still equals the baseline, programs 556; then restored (JSON restored by the script, `git status` clean) | PASS |
| 7 | `npm run stage:check` (check + lint + export --check for market and lane, twice), `npm run stage:test` | PASS |

Lane rules covered by `stage_rules_test.mjs`: the 17 legacy props have no collider or cover (wall band), a barrel moved into the street gets `[-.32,.32,-.32,.32,.8]`.

## Not done / next

- alley, road, station (design steps 3 to 5) and `tools/stage_transfer.py`.
- A lit-lantern edit still needs exactly 5 lit lanterns (exporter error otherwise).
- Litter index-based picks stay index-based (`ash` every 2nd cluster, glass on clusters 2 and 6): adding clusters shifts them, harmless.

---

# Step 3: the `alley` area

Implements design step 3 (`alley`, with `tut.barrel` moved out of `market`). Branch `claude/blender-alley`, base origin/main d8f0ea9 (G + lane merged). Road and station are not done.

## What was built

| Piece | File |
|---|---|
| Registry entry (`kit chunk`, v2, bounds x -57..-34.5 z -52..-9, chunks alleyN z < -30 / alleyS z >= -30, required `tut.barrel npc.tut_spot2 npc.tut_spot3 path.constable`) | `tools/stage_areas.json` |
| Legacy table -> JSON with self-check (every derived cluster collider equals the legacy `c.solid` within 1e-9, no cover) | `tools/legacy/alley.mjs` -> `src/stage/alley.json` |
| Data: 7 clusters `prop.cluster.a01..a07` (barrels, crates, sacks; `col` = the legacy solid in the cluster frame), 4 `litter` `{r,n,seed}`, 4 lamps `lamp.a1..a4` `{pool,h}`, 7 `laundry` strings `{seed}`, `tutorial.barrel`, `npc.tutSpot2 {x,z,yaw}`, `npc.tutSpot3 {x,z}`, `paths.constable` (4 points + params) | `src/stage/alley.json` (v2; every item carries its `chunk`) |
| Loader | `src/stagerules.js` (`litter`, `laundry`, `constable` defaults, `inChunk`), `src/stagedata.js` (`ALLEY`) |
| Game wiring | `src/stage.js`: `buildProp(c, it)` is now shared by the market and alley data; `alleyProps(c, chunk)` builds clusters (+ derived colliders), litter, laundry and lamps of a chunk; the wall plate, bend lamp, facades, drifts stay code. `BARREL`, `MOUTH`, `ALLEY_SPOT2`, `CONSTABLE` come from the data. `src/tutorial.js`: spot 2, the patrol points and its speeds / pauses / sway read `CONSTABLE`; the mode machine is unchanged |
| Blender side | `stage_bootstrap_v2.py` (clusters with children, lamps, litter, laundry, spots, constable curve, `50_tutorial`), `stage_export.py` (v2 export of the new types, chunk by z, constable shape check), `stage_proxy.py`, `stage_common.py`, `stage_json.py` (`chunk`, `lamps`, `tutorial` keys; `anchors` only when present), `stage_move.py --points`, `stage_transfer.py` |
| Checks | `stage_check.mjs` (`tut.*` required, chunk validity, snake_case required names vs camelCase keys), `stage_lint.mjs` (constable shape, x inside the alley floor, point 0 south of `tut.barrel.z + 6`, spots and barrel not inside a collider), `stage_refs.mjs` (alley outlines for `90_reference`) |
| Tests | `stage_rules_test.mjs` (alley section), `stage_patrol_trace.cjs` (new), `stage_roundtrip_alley.cjs` (new), `tools/stage_roundtrip_test.sh alley PORT` |
| Docs | `stage/README.md` (area table, section for `alley.blend`, in plain Japanese) |

## market.json / market.blend: why they changed

`tut.barrel` lived in the market file although it stands in the alley (-56, -30.5). It is now `tut.barrel` in `alley.blend` / `alley.json` (`tutorial.barrel`). The market diff is exactly: the `tutorial.barrel` line is gone and `source.sha256` is new (the `.blend` lost the object). `stage/market.blend` was **not** re-bootstrapped: a bootstrap from the JSON is not byte-identical to the committed file (the committed one was re-saved by the exporter), so the object was removed from the existing file with `tools/stage_transfer.py --from market --name tut.barrel` and `npm run stage:export` rewrote the JSON; both steps are deterministic scripts. `stage_bootstrap.py` (market) no longer creates the barrel, `stage_export.py` (market) rejects a `hideBarrel` and no longer requires it, `deriveMarket` has no `BARREL`. The market layout is otherwise unchanged (market chunk part of test 2).

## Deviations from the design

- The design wrote `laundry {y, seed}`: `y` is the height of both end points (`a`, `b` are 3D), so only `seed` is a parameter.
- `chunk` is not a custom property in Blender: the exporter derives it from z (registry `chunks`), so a prop moved across z -30 changes chunk by itself. The JSON still holds it explicitly, as designed.
- The constable's numbers (`scan0 2.2, scanN 2.6, vN 2.0, v 2.6, sway 0.15`) are parameters of `path.constable` with these defaults (written only when they differ), as for every other param.
- `stage_transfer.py` only removes the object from the source file (alley.blend is built from its JSON, which already contains the barrel); copying between two `.blend` files was not needed and is not implemented.

## Results (swiftshader, q=medium, baseline = origin/main d8f0ea9 in a second worktree)

| # | Test | Result |
|---|---|---|
| 1 | `npx vite build` | 0 errors |
| 2 | Layout equality (`stage_layout_test.cjs --chunks market,stn,alleyN,alleyS,road1,road2,road3,roadEnd --scene lane`): 302 meshes, **0 unmatched of 247 878 triangles** (1e-4), colliders 290/290 (multiset), 19 stage lamps in order, `lampPos` slots, 23 lights in order, 40 interact boxes, tut covers / spots / BARROW / BARREL / LOOP, stranger, stash, rnd seed after the build equal (339365543), programs 556, 0 console errors. Patrol trace (`stage_patrol_trace.cjs`, tutorial step 2 with the player far away, 2455 frames until the constable leaves): C.x, C.z, C.h and the mode per frame **identical** (max difference 0), spots equal | PASS |
| 2b | Pixel diff, 4 in-game alley views 960x540 (`stage_shots.cjs --views alley --play`, `?debug&nolock&q=medium&notutorial&noopening`). Baseline vs baseline (3 runs): 1.1 / 4.9 / 0.6 / 1.8 % and up to 10.4 / 7.2 / 6.7 / 8.4 % (the snow and the sway depend on load time, so the band is wide). Branch vs baseline: 2.8-10.4 / 5.2-6.5 / 4.6-6.5 / 5.5-7.5 % | inside the band |
| 3 | Lane unchanged (lane chunk / scene part of test 2, `lane.json` and `lane.blend` untouched). Market: layout part of test 2; `market.json` differs only by the removed `tutorial.barrel` line and the new sha256, `market.blend` only by the missing `tut.barrel` object | PASS |
| 4 | Programs 556 in ready / openingStart / play / playViews / pause / roof / inside (lane run and tut run). `op2_perf.cjs medium`: outside max 442 calls (<= 450), inside kitchen 394 (<= 400); with `tut`: 401 / 395 | PASS |
| 5 | `drunk_test.mjs` ALL PASS; `tut_train_test.cjs` ALL PASS (includes "a standing player in the alley is seen by the patrol constable" and "hidden player is not seen; patrol ends and step 3 begins"); `markers_test.cjs` fails 0 (36 interactables); `op2_t7.cjs` and `op2_t7.cjs tut`: skip == natural end, 0 mismatching cases. There is no other constable test; `stage_patrol_trace.cjs` is the new one | PASS |
| 6 | Round trip (`tools/stage_roundtrip_test.sh alley 5392`): `prop.cluster.a02` +2 m in z, `tut.barrel` +1 m in x, `path.constable` point 1 z -46 -> -44, exported. Collider (-53.95..-53, -39.65..-38, h 1.2) exists and the old one is gone; a ray at the new crates hits them (y 1.08), at the old spot only low litter (0.14); the barrel's full cover (x -55.52..-54.48), hide spot, exit point (x -54.85) and hit box follow; the player walking south along x -53.5 from z -42.3 passes the old spot and stops at z -39.94 (the new box starts at -39.65); the constable turns at z -44.00 (never beyond) and still finishes the route round the bend; rnd seed equals the baseline, programs 556, 0 errors. JSON restored by the script, `git status` clean | PASS |
| 7 | `npm run stage:check` (check + lint + `export --check` for market, lane, alley), `npm run stage:test` | PASS |

Notes: a failed export of the constable shape (a point moved off the straight line, point 3 not east of point 2, ...) stops the Blender export with the reason; the same rules are in `stage_lint.mjs`. The first version of the round trip walked along x -53.5 from z -44.5 and was stopped by lamp `lamp.a1` (-53.55, -43), which is correct; the test now starts past it.

## Not done / next

- road and station (design steps 4 and 5).
- The constable's speeds, pauses and sway are read from `path.constable`'s parameters (defaults in `src/stagerules.js`); the Blender curve has no custom properties for them until someone adds `scan0 scanN vN v sway` by hand (the exporter accepts them).
- Litter and laundry draw from the stage's own hash streams (no global `rnd`), so no `rndRegion` was needed here: the seed after the build is unchanged.

---

# Step 4: the `road` area

Implements design step 4 (`road`: main road z -57..26, house 2 frontage, the overturned dray). Branch `claude/blender-road`, base origin/main 6b2df44 (G + lane + alley merged). Station is not done.

## What was built

| Piece | File |
|---|---|
| Registry entry (`kit chunk`, v2, bounds x -34.5..-21.3 z -57..26, chunks road1 z < -33 / road2 / road3 z >= -9, required `anchor.dray`) | `tools/stage_areas.json` |
| Legacy table -> JSON with self-check (every derived collider equals the legacy `c.solid` within 1e-9, no cover) | `tools/legacy/road.mjs` -> `src/stage/road.json` |
| Data: 2 troughs, 2 sign posts, pillar box, 2 cabs, post, litter, 2 clusters (`r01`, `r02`), 9 lamps `lamp.r01..r09`, festoon `str.festoon.r01`, `anchors.dray {z}` | `src/stage/road.json` (v2) |
| New types `trough signPost pillarBox cab` (default boxes; `col` only where the legacy solid differs: trough r01 turned 90 deg, cab 2, post) | `src/stagerules.js`, `tools/stage_common.py`, `stage_proxy.py` |
| Game wiring | `src/stage.js`: `buildProp` gained the 4 types, `roadProps(c, chunk)` builds props + derived colliders, festoon and lamps for road1/2/3; `DRAY.z` = `anchor.dray` (x, width, hint stay code); `dray()`, `cab()`, roadStrip, viaduct, house 2 facade, shelter stay code. `src/stagedata.js`: `ROADA` |
| Blender side | bootstrap v2 (chunk custom prop where it differs from the z rule, anchor x default), exporter (new types, festoon, `anchor.dray` z only, custom prop `chunk` override: the pillar box is built in road2 although z -7.4), `stage_json.py` (empty `npc`/`paths` omitted), `stage_refs.mjs` (road outlines), `stage_lint.mjs` (dray z range, nothing in the dray band, off-road items) |
| Tests | `stage_rules_test.mjs` (road), `stage_roundtrip_road.cjs`, `stage_roundtrip_test.sh road`, `stage_shots.cjs --views road`, `stage_pixdiff.py ... road` |
| Docs | `stage/README.md` (road.blend section, plain Japanese) |

## NPCs and routes

There are none on the road at origin/main. The "second constable" `WATCH` was unused and deleted in step G; step 3 of the tutorial has no watchman. So `road.json` has no `npc` / `paths`; the only constable data is `path.constable` in alley.json (patrol trace below covers it). The road has no constable trace to take.

## Results (swiftshader, q=medium, baseline = origin/main 6b2df44 in a second worktree)

| # | Test | Result |
|---|---|---|
| 1 | `npx vite build` | 0 errors |
| 2 | Layout equality (`--chunks market,stn,alleyN,alleyS,road1,road2,road3,roadEnd --scene lane`): 302 meshes, **0 unmatched of 247 878 triangles**, colliders 290/290, 19 lamps in order, lampPos, 23 lights, 40 interact boxes, covers, spots, stranger, stash, **rnd seed 339365543 equal**, programs 556, 0 errors | PASS |
| 2b | Pixel diff, 4 road views 960x540. Noise band baseline vs baseline 2.9 / 7.3 / 8.8 / 5.7 %. Branch vs baseline 2.1 / 5.1 / 5.5 / 7.2 %, vs second baseline 2.1 / 6.2 / 5.6 / 7.1 % | inside the band |
| 3 | Market, lane, alley unchanged (`market.json`, `lane.json`, `alley.json` and their .blends untouched; their chunks are part of test 2; `stage:check` exports all four and matches) | PASS |
| 4 | Programs 556 in ready / openingStart / play / playViews / pause / roof / inside (plain and `tut`). `op2_perf.cjs medium`: outside max 442 calls, inside kitchen 394; `tut`: kitchen 395 | PASS |
| 5 | `drunk_test.mjs` ALL PASS; `tut_train_test.cjs` ALL PASS; `markers_test.cjs` 0 fails; `op2_t7.cjs` and `tut`: skip == natural end, 0 mismatches; `stage_patrol_trace.cjs` (alley constable): 2455 frames, max difference 0, spots equal | PASS |
| 5b | `road_block.cjs` (port edited): FLOOD verdicts and all lines identical to the baseline run (the road stays shut, the alley route is open) | PASS |
| 6 | Round trip (`tools/stage_roundtrip_test.sh road PORT`): `prop.trough.r01` +2 m in x, `anchor.dray` z -49.6 -> -47.6. Trough collider (-31.8..-30.8, -57.4..-55, h 0.9) exists, old one gone, a ray hits it at the new spot only, the player walking south along x -31.3 stops at z -57.67. Dray wall collider z -48.15..-47.05 and the 4 cask colliders follow, old ones gone, a ray hits the top rail (y 2.02) only at the new z, the player on x -30 passes the old barrier and stops at z -48.41. Seed equal, programs 556, 0 errors. JSON restored by the script | PASS |
| 7 | `npm run stage:check` (check + lint + `export --check` for 4 areas), `npm run stage:test` | PASS |

## Notes

- The container restarted mid-run; the servers and the long tests were re-run. `walk` trials of `road_block.cjs` do not move the player in this headless setup (also at the baseline, equal output); the flood fill is the real reachability test.
- Not done: station (step 5).

---

# Step 5: the `station` area (the last one)

Implements design step 5 (`station`: the `stn` chunk's props and lamps). Branch `claude/blender-station`, base origin/main cba2f75 (G + lane + alley + road + lamp states merged). All five areas are now in Blender.

## What was built

| Piece | File |
|---|---|
| Registry entry (`kit chunk`, v2, one chunk `stn`, bounds x -36..-21.3 z -81..-57, no required names, types `bench churns litter cluster cart lamp`) | `tools/stage_areas.json` |
| Legacy table -> JSON with self-check (every derived prop collider equals the legacy `c.solid(...)` within 1e-4, in the legacy order bench, churns, luggage; the cart has none) | `tools/legacy/station.mjs` -> `src/stage/station.json` |
| Data: `prop.bench.s01` (-22.6, -80.3), `prop.churns.s01` (-35, -80.2, `n` 3), `prop.litter.s01` (r 4, n 12, seed 3), `prop.cluster.s01` (3 crates, barrel, 2 sacks, `col` = the luggage solid), `prop.cart.s01` (`col: false`), lamps `stn.01` (pool 8, pulse), `stn.02` (steady), `stn.03` (flicker) | `src/stage/station.json` (v2, no `chunk` keys: one chunk) |
| New types `bench`, `churns` (default boxes `[-1.2,1.2,-.5,.5,1.1]`, `[-.4, .5 n, -.3,.3,.8]`); `churns.n` default 3 | `src/stagerules.js`, `tools/stage_common.py`, `stage_proxy.py` |
| Game wiring | `src/stage.js`: `buildProp` gained `bench` / `churns` (built relative to the origin, unrotated), `stnProps(c)` builds the five types in the legacy order (bench, churns, litter, cluster, cart) and pushes the derived colliders, the 3 lamps go through `lampAt(..., l.id, 'station')`. `src/stagedata.js`: `STATION`. The canopy columns and their colliders, the dead lantern, pool, sign, clock, timetable board and the station solid stay code |
| Lamps | the three `stn.*` entries left `CODE_LAMPS` (`src/lampcode.js` keeps only `alley.bend`); the lamp ids are unchanged, so the per-lamp hash (phase, flicker schedule) and the states are the same; `tools/lamp_assign.mjs` reads them from `station.json`; `lamp_apply.py` and `stage:export` cover the fifth file with no change |
| Blender side | `stage_bootstrap_v2.py` (`churns.n` always explicit), `stage_export.py` (`bench churns cart` through the generic prop exporter; rotation of bench / churns ignored with a warning), `stage_refs.mjs` (station outlines for `90_reference`) |
| Tests | `stage_rules_test.mjs` (station section), `stage_roundtrip_station.cjs`, `tools/stage_roundtrip_test.sh station`; `stage_layout_test.cjs` now sets `__snd.G.t = 0` after freezing the clock |
| Docs | `stage/README.md` (area table, section `station.blend の開き方（駅）`, plain Japanese), `lamp_states.md` |

## NPCs

There are none in the station area at origin/main (the tutorial start `npc.tut_start` stands under the canopy but is `market.blend`'s). `station.json` has no `npc` / `paths`. The patrol trace (alley constable) is unchanged.

## Deviations and notes

- No `rndRegion` was needed: bench, churns, `P.litter`, crate, barrel, sack and cart draw nothing from the global `rnd()` (stagekit / stagedeco never call it), so the seed after the build is unchanged without a region. Verified: seed 339365543 equals the baseline.
- Part order inside the cluster follows the canonical JSON order (sorted by x, z), not the legacy call order; the geometry is the same multiset (0 unmatched triangles) and nothing draws randomness in between.
- The `stage_layout_test.cjs` change: since the lamp-states commit the lamp glass / halo / pool vertex colours and the PointLight intensities follow `G.t`, which differs between two page loads (the clock froze at a different `G.t`), so the test flagged every lamp in every area. It now sets `G.t = 0` after the freeze; with that, base against branch is equal.
- Two dev servers on one `node_modules/.vite` cache (the worktrees share it by symlink) break each other ("504 Outdated Optimize Dep", the page never loads): run the base and the branch server one after the other (`--force`).
- `markers_test.cjs` takes longer than ten minutes here; in the foreground the tool call ended it ("browser disconnected", fails 2); run in the background it ends with fails 0.
- The opening perf sweep reports a triangle maximum of 494k at t 40.5 (the previous report said 461k; ground patches and snow work landed since): still <= 500k, and the geometry of this step equals the baseline's triangle for triangle.

## Results (swiftshader, q=medium, baseline = origin/main cba2f75 in the worktree snd-snow)

| # | Test | Result |
|---|---|---|
| 1 | `npx vite build` | 0 errors |
| 2 | Layout equality (`stage_layout_test.cjs --chunks market,stn,alleyN,alleyS,road1,road2,road3,roadEnd --scene lane`): 302 meshes, **0 unmatched of 254 790 triangles**, colliders 290/290 (multiset), 19 stage lamps in order, lampPos, 23 lights in order, 40 interact boxes, covers, spots, stranger, stash, **rnd seed 339365543 equal**, programs 556, 0 errors | PASS |
| 3 | Other areas: `market.json`, `lane.json`, `alley.json`, `road.json` and the four .blend files untouched (byte-identical; `git status` shows no change) | PASS |
| 4 | Programs 556 in ready / openingStart / play / playViews / pause / roof / inside (plain and `tut`). `op2_perf.cjs medium`: outside max 442 calls (<= 450), inside kitchen 394 (<= 400), tris max 494k (<= 500k); `tut`: 401 / 395, 474k | PASS |
| 5 | `drunk_test.mjs` ALL PASS; `tut_train_test.cjs` ALL PASS; `markers_test.cjs` fails 0; `op2_t7.cjs` and `op2_t7.cjs tut`: skip == natural end, 0 mismatches; `stage_patrol_trace.cjs --cmp` identical to base (max diff 0, 2455 frames), spots equal | PASS |
| 6 | `npm run stage:check` (check + lint + `export --check` for market, lane, alley, road, station), `npm run stage:test` | PASS |
| 7 | Round trip (`tools/stage_roundtrip_test.sh station 5602`): `prop.bench.s01` +3 m in z, lamp `stn.02` +1 m in x. Bench collider (-23.8..-21.4, -77.8..-76.8, h 1.1) exists, the old one is gone, a ray hits the seat at the new spot (0.48) and not at the old (0.12); the lamp's collider, light point and `lampPos` slot moved, the three states stay pulse / steady / flicker; the player walking east along z -77.3 stops at x -24.10; seed equal, programs 556, 0 errors. JSON restored by the script | PASS |

Scratchpad: the built bundle is `scratchpad/station/game.js`.

## Not done / next

- Nothing is left of design steps 1-5. Code-side positions that stay lint inputs (canopy columns, dead lantern, station solid, the tutorial start under the canopy) are unchanged.

