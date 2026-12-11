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
