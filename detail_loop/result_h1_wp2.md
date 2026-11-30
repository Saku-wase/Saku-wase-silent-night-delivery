# Result H1 WP2 (branch claude/graphics-hq-b): light snow, materials, models

Measured in 1280x720 with `detail_loop/capture_b.cjs` (port 5182, PW swiftshader). "Baseline" = the same script on the branch start (b5a2c6d), because `detail_loop/shots/g3*` is not in this checkout. Draw calls: `drawcalls_b.cjs`. Breath: `breath_b.cjs`.

| # | Check | Baseline | Value | Result |
|---|---|---|---|---|
| B1 | snow-white (luma>170, sat<0.12) in top 60%: ext_lane / ext_far | 0.31% / 0.26% | 1.91% / 1.21% | PASS (ext_far marginal) |
| B2 | ext_lane bottom 30% snow-white | 0.00% | 0.41% (limit 0.8) | PASS |
| B2 | puddle bbox (400-470, 580-610) vs baseline | - | mean abs diff 2.1% (limit 10) | PASS |
| B3 | breath puff: 8 frames 1 s apart, mean luma of lower-centre crop | 107 flat | 4 consecutive frames at 118-133 | PASS |
| B3 | frost on ext_house window glass edges, white px in window box | 0.00% | 0.86% / 8.33% (two windows) | PASS |
| C1 | ext_arch left 40%, mean 16px-block luma stddev | 5.49 | 13.38 (2.4x) | PASS (partly from snow patches on the arch face; vault brick tile 0.55 m + normal 1.6) |
| C2 | int_dining cloth skirt p99 (<=225) | 199.5 | 160.3 | PASS |
| C2 | cloth fold contrast, 8px-block stddev (>=1.3x) | 5.02 | 5.75 (1.15x) | FAIL: global stddev fell 53.5 to 39.7 because the albedo was lowered to stop clipping; folds are geometry in diningtable.glb, a Blender change was out of budget |
| C3 | parlour wall region (0,0,420,300), local stddev | 4.92 | 7.72 (1.57x) | PASS (global stddev 14.9 to 16.3 = 1.09x) |
| C3 | hall wall region (60,110,440,400), local stddev | 5.59 | 9.40 (1.68x) | PASS (global 12.7 to 18.7 = 1.47x) |
| G1 | draw calls ext_lane / ext_far / parlour / kitchen | 227 / 142 / 332 / 400 | 228 / 144 / 332 / 400 | PASS (<=320 street, <=450 interior) |
| G1 | triangles kitchen (<=500k) | 459k | 486k | PASS |
| G2 | dist without json copies | 10.04 MB | 10.10 MB | PASS (<=11.5) |
| G3 | `npx vite build`; console/page errors, quality low/high/medium events | - | build OK, 0 errors | PASS |
| G4 | parlour p95 (>=90) | 82.5 | 82.2 | FAIL on baseline too: the branch start already measures 82.5 here (G3 recorded 96); not changed by WP2, needs the WP1 light work |
| G4 | puddles, fog | - | untouched (`puddles.js`, `post.js` not edited, snow not on reflection layer 2) | PASS |

## What changed
- `src/snow.js` (new): ragged powder material, merged ledge dusting (one mesh, about 27k tris), small wall drifts, frost glass (alpha + emissive map), masonry cling shader (`clingSnow`, shrinks near the camera), two-layer soft flakes, breath puffs. Reads `window.__quality` and the `qualitychange` event (flake count x0.5 / x1 / x1.4).
- `exterior.js`, `lane.js`: dusting on sills, lintels, hoods, steps, stallriser, string course, cornice, parapet, ridge, chimney caps, lamp hoods, sign tops, tenement and warehouse ledges; wall-base drifts that stop at doors; frost on the near-side glass.
- `main.js`: one-line change, the camera is passed to `ext.snow.update` (breath direction).
- `level.js`: wallpaper print contrast and normal strength up; grain texture (weathered_planks, already credited) on wood, woodL and doors.
- `models.js`: dining cloth darker and rougher with a fold normal map.
- `kitchenrange.glb`, `kitchentable.glb` rebuilt (`tools/blender_detail.py`): turned legs, ball feet, framed oven door with hinges and rivets, hob rings, steel trim. Optimised with meshopt and webp 512.
- `pbr.js`: removed a needless `needsUpdate` that printed "Texture marked for update" warnings.
- No new textures, so `CREDITS.md` is unchanged.
