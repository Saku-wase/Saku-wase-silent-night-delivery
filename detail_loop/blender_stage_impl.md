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
