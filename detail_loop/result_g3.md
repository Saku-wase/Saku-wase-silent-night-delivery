# Result G3 (branch claude/graphics-fixes)

All values are measured in 1280x720 space on `detail_loop/shots/g3` (G2 values from `shots/g2`). Measuring scripts: `cap_pick.cjs`, `house_cmp.cjs`, `vm_g3.cjs`, `drawcalls.cjs`.

| # | Acceptance item | G2 | G3 | Result |
|---|---|---|---|---|
| 1 | ext_house culled vs visible, pixels differing by > 8 (< 1%) | 1.77% | 0.67% | PASS |
| 1 | Street draw calls (<= 290): ext_lane / ext_far / ext_house | 259 / - / - | 227 / 143 / 272 | PASS |
| 2 | ext_lane lantern box (650-730, 200-420) mean luma (>= 51.6) | 41.6 | 53.2 | PASS |
| 2 | Same box, p99 (< 250) | 94 | 134 | PASS |
| 3a | int_kitchen disc patch (560-740, 280-400) (>= 29.5) | 25.2 | 33.6 | PASS (a faint lit ring is still visible on the range front) |
| 3a | int_kitchen left half (>= 27) | 27.9 | 28.2 | PASS |
| 3b | int_dining grate region mean R/B (<= 1.35) | 2.20 | 1.33 | PASS |
| 4 | Green-dominant pixels in cuff bbox, 3 wrist yaws (< 0.5%) | 0.00% | 0.00% | PASS, but see note |
| 4 | Present bbox height vs G2 (<= 85%), 3 yaws | 172 / 159 / 157 px | 136 / 126 / 125 px (79% / 79% / 80%) | PASS |
| 5 | ext_lane (560-700, 220-320) mean luma (<= G2 - 8 = 48.3) | 56.3 | 45.7 | PASS |
| 5 | ext_lane same region stddev (>= G2 x 1.3 = 22.6) | 17.4 | 37.8 | PASS |
| 5 | ext_arch (560-660, 200-300) mean luma (<= 50.4) | 58.4 | 36.8 | PASS |
| 5 | ext_arch same region stddev (>= 35.1) | 27.0 | 36.0 | PASS |
| 5 | ext_lane bottom band (rows 620-720) mean, within +-15% | 40.5 | 39.2 (-3%) | PASS |
| 6 | ext_up probe: every mesh rests on a roof or wall (no gap > 0.05 m) | - | no gap found | NOT FIXED (see note) |
| G | Interior draw calls (<= 420): parlour / kitchen | 331 / 399 | 331 / 400 | PASS |
| G | int_parlour p95 (>= 83) | 83 | 96 | PASS |
| G | int_study p95 (>= 95) | 97 | 97 | PASS |
| G | `npx vite build`, console / page errors in the 14 views | - | build OK, none | PASS |

## What changed
- **1** `main.js`: when the camera is within 8 m of the house and the house box is in the view frustum, the interior is shown in a "front only" mode. Only the ground-floor shell within 1.9 m of the facade and the upper-floor shell within 1.6 m are visible (x < 4.7). The `shadow.autoUpdate` of the two shadow lights is off outside the house. These lights have intensity 0 outside, so this also removes about 32 street draw calls.
- **2** `post.js`: the lamp in-scatter now has a narrower cone (K 3), gain 15 (cap .6) and a distance weight. It is zero for rays looking well below the horizon. Without that gate the ground mist in the bottom band rose by 30%.
- **5** `post.js`: `warm` .6 to .45. The far fog mix for buildings is capped at .15 beyond about 20 m (the sky keeps .8). Far non-sky pixels get a luma contrast stretch (pivot .22, x8), switched off when the ray points up (ext_up).
- **3a** `models.js`: the range back plate albedo 0x1e1a18 to 0x3a3631 (it was the black wall). Added 5 iron bars across the firebox. Cause of the disc: the firebox PointLight pooled on the near-black plate. A bisect over all transparent planes near the range had no effect. Hiding that light dropped the patch to 12.8.
- **3b** `level.js`, `models.js`: the grate has no warm emissive. It has a darker fire bed and a neutral slate hearth slab. The dining marble is darker.
- **4** `viewmodel.js`: present scale .34 to .27, faint emissive so the underside is not a black slab. The glove band shrink is x0.8 over a wider range. The fur cuff is x1.08 with polygonOffset.

## Notes and open points
- **4 metric:** the G > R+15 and G > B+15 test reads 0.00% in G2 as well. The grade desaturates the knit to olive (79,81,55), so the test cannot detect it. Visually a green wrist patch is still seen through the cuff opening. It is smaller at the edges but not gone.
- **6 not fixed:** probes show the open frame is a 0.5 m thick upper facade slab sitting on the shopfront canopy (5.75 m). The "grey-blue sheet" is the slate roof prism end. Both rest on the body, so there is no geometric gap. They look detached because their faces are as dark as the sky. I tried lifting the `dark` bucket material, which had no visible effect, and reverted it. A real fix needs sky or rim lighting on the lane silhouettes, outside this blueprint.
- **5:** the arch stddev passes by a small margin (36.0 vs 35.1).
- **3b:** the dining fire is now a dark, flat grate.
