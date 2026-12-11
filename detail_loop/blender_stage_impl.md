# Blender-managed stage layout: implementation report (market ruin pilot)

Implements `detail_loop/blender_stage_design.md` as written. Branch `claude/blender-stage`, based on origin/main bc91105 (8b12974 plus two merged PRs; the market code is unchanged since).

## What was built

| Piece | File |
|---|---|
| Source of truth (Blender 4.5, v405 header, uncompressed) | `stage/market.blend` |
| Game data (canonical, deterministic) | `src/stage/market.json` (31 props, 4 buildings, 4 lamps, 9 strings, tutorial, npc) |
| Pure rules: type defaults, quarter-turn collider boxes, covers, building frames | `src/stagerules.js` |
| Data module (JSON inlined by Vite) | `src/stagedata.js` |
| Game switched to the data | `src/stage.js` (constants + market block, same P.* / D.* calls and Chunk keys), `src/tutorial.js` (barrow rotation and cover box, barrel height) |
| One-time legacy table -> JSON with a self-check (col from legacy solids, 1e-6) | `tools/stage_legacy_to_json.mjs` |
| Canonical JSON writer | `tools/stage_json.py` |
| .blend from JSON / JSON from .blend | `tools/stage_bootstrap.py`, `tools/stage_export.py` (+ `stage_proxy.py`, `stage_common.py`) |
| bpy env (pinned `bpy==4.5.17`, py3.11, uv) and runner | `tools/stage_env.sh`, `tools/stage_run.sh`, `tools/stage_bpy_version` |
| No-Blender check (parse, derive, types, required ids, sha256 of the .blend) | `tools/stage_check.mjs` |
| Headless move helper, round-trip driver | `tools/stage_move.py`, `tools/stage_roundtrip_test.sh`, `detail_loop/stage_roundtrip.cjs` |
| Tests | `detail_loop/stage_rules_test.mjs` (R), `stage_layout_test.cjs` (L), `stage_shots.cjs` + `stage_pixdiff.py` |
| Japanese user guide | `stage/README.md` |
| npm | `stage:env stage:bootstrap stage:export stage:check stage:check:fast stage:test` |

Bootstrap chain run: legacy constants -> `market.json` -> `stage_bootstrap.py` -> `market.blend` -> `stage_export.py --save`. The export of the bootstrap .blend is byte-identical to the legacy-derived JSON except `source.sha256`.

## Deviations and notes

- `MARKET_COVERS` is sorted by natural id (k1..k10) so its order equals the legacy array.
- `p` holds only non-default params (the legacy script strips defaults the same way the exporter does), which is what makes the round trip byte-identical.
- Stripes and goods are colour arrays in the JSON and space-separated strings in Blender.
- Festoon lint threshold is 0.5 m (not 0.3): two legacy festoon ends sit 0.4 m from the wall.
- `stage_export.py --save` re-saves the .blend and hashes the saved file, so a committed .blend and JSON always agree (`stage:check`).
- `snowDust` / Points are random particle clouds: Test L compares their vertex counts only.
- The `.blend1` backup Blender writes is git-ignored.

## Results

All runs on the branch dev server (swiftshader, q=medium) against a baseline worktree of origin/main bc91105.

| # | Test | Result |
|---|---|---|
| 1 | `npx vite build` | passes; `dist/game.js` contains the inlined JSON; 0 console errors in every browser run |
| 2a | Test R `stage_rules_test.mjs` (29 colliders, 4 building solids/frames, 4 lamps, 10 covers, barrow/barrel, snow ring 8, lanterns 9, NPC values) | all PASS |
| 2b | Test L `stage_layout_test.cjs` (market chunk vs baseline): 27 meshes, equal counts, **0 unmatched triangles** (100 870 verts, 1e-4), 37/37 colliders, lamps, tut covers, spot 1, BARROW, BARREL, LOOP | all PASS (snowDust / Points compared by count: they are random) |
| 2c | Pixel diff, 4 views 960x540 (`mk_south mk_nw mk_east mk_north`). Noise band (baseline vs second baseline, falling snow dominates): 8.5 / 13.0 / 18.6 / 10.1 %. Branch vs baseline 7.1 / 10.9 / 8.6 / 5.4 % and vs the second baseline 5.1 / 5.9 / 16.8 / 8.6 % | inside the band in every view (geometry equality is proved by 2b) |
| 3 | Programs 556 in ready / opening / play / pause / roof / inside, lane and tut runs. `op2_perf.cjs medium`: outside max 442 calls (<=450), inside kitchen 394 (<=400); tut run 401 / 395 | PASS |
| 4 | `drunk_test.mjs` ALL PASS; `tut_train_test.cjs` ALL PASS; `markers_test.cjs` fails 0 (the first run had 1 fail, the tree marker fade at a=0.5, while a vite build and another test ran on the 4-core box; rerun alone: fails 0); `op2_t7.cjs` lane and tut: 0 mismatches, tut ends at TUT_START | PASS |
| 5 | Round trip (`tools/stage_roundtrip_test.sh`): `prop.stall.p02` moved 3 m in the .blend (Blender -Y, three z -78.8 -> -75.8), `tut.barrow` +2 m x. Collider (-61.2,-58.8,-76.5,-75,1.2) present and the old one gone; ray hits the stall at the new centre (y 2.22) and nothing above 0.9 at the old one; the player walking north from z -72 stops at -74.70 (blocked), from z -77.5 walks through to -80.36; barrow data and mesh at x -38, its cover +2; programs 556. Screenshot: `roundtrip_moved_stall.png` (in the scratchpad `blender/`). Then restored: `git status` clean, committed .blend and JSON equal the bootstrap state | PASS |
| 6 | `npm run stage:check`: JSON parses, derives, sha256 matches the .blend, and `stage_export.py --check` (bpy 4.5.17) exits 0, twice | PASS |

## Environment

- `bpy==4.5.17` (Python 3.11) installed in `~/.cache/snd-bpy-4.5.17` with `uv` from pypi.org; about 1 GB. No apt packages were needed.
- The .blend header is `BLENDER-v405`, so it opens in a local Blender 4.5 LTS.

## Not done / next

- Phase 2 (alley, road, station, decor attached to owners) is out of scope; decor in code (litter, drifts, KEEP corridor, ground breakup walls/trails) does not follow moved props (design 1.6).
- The design's open questions kept their defaults: `tut.barrel` is in the market file, and `DRUNK_POST` is data only.
