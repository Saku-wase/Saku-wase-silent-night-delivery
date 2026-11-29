# Blueprint G3: clear the 6 remaining issues

Scope was decided with the user: only these 6 items. Checks are numeric and set in advance, followed by one Opus scoring pass.
Branch: `claude/graphics-fixes`, cut from `claude/graphics-pass`.
Baseline numbers come from `detail_loop/shots/g2`. New shots go to `detail_loop/shots/g3` (normal 14 views; `raw` only where needed).

| # | Issue | Main files | Fix outline | Acceptance (measured in 1280×720 space) |
|---|---|---|---|---|
| 1 | The ext_house front window looks empty because the interior is culled | `src/main.js`, `src/level.js` | Keep the front-room shell (curtains, lamp, back wall) visible while the player is within about 8 m of the front. Alternatively, put a cheap lit room card or blind behind each front sash. Keep the street draw-call saving. | ext_house culled vs `ext_house_vis`: fewer than 1% of pixels differ by more than 8. Street draw calls ≤ 290 (G2: 259). |
| 2 | Street-lamp light shafts barely visible | `src/post.js` (lamp in-scatter) | Check `lampPos` with `q.cjs`. Raise the gain (.08 → about .2, cap .35) and narrow the cone (K about 2.5). | ext_lane lantern box (650–730, 200–420): mean luma ≥ G2 + 10 (≥ 51.6). Box p99 < 250. |
| 3a | Kitchen: black wall and dark disc | `src/level.js`, `src/models.js`, `src/gi.js` | Find what makes the disc with a quick bisect: hide meshes in that area. Fix the cause. Recess the range firebox by 0.05 m and add 5 iron bars. | int_kitchen disc patch (560–740, 280–400) ≥ 29.5. Left half ≥ 27. The disc is no longer visible. |
| 3b | Dining grate looks pink | `src/level.js` (dining grate) | Iron 0x1a1816, a cradle about 0.12 m, cheeks flush with the wall. | Grate region (int_dining 0–300, 380–540): mean R/B ≤ 1.35 and no pink/salmon hue. Fire glow is allowed only inside the cradle. |
| 4 | Present large and blocky; glove shows through the cuff | `src/viewmodel.js` (`tools/blender_fparms.py` if needed) | Present: shrink to about 80% again, bevel/round the edges, and light the underside (no dark slab). Cuff: shrink the glove verts in a 0.05 m band ×0.85, or enlarge the cuff ×1.08 and give it render priority. | vm.cjs at 3 wrist yaw angles: green-dominant pixels (G > R + 15 and G > B + 15) inside the cuff bbox < 0.5%. Present bbox height on screen ≤ 85% of G2. |
| 5 | Lane end is a flat milky fog wall | `src/post.js` (`warm`, mist, fogAdd) | Set `warm` to about .45 and cap the far-fog add (min(fogAdd, .18)), so far gables still read as silhouettes. Keep the medium fog and ground mist the user approved. | ext_lane (560–700, 220–320) and ext_arch (560–660, 200–300): mean luma ≤ G2 − 8 and luma stddev ≥ G2 × 1.3. Near ground mist still visible (ext_lane bottom band mean within ±15% of G2). |
| 6 | A mass floats in the air when looking up | `src/lane.js` (stacks, dormers) | Probe ext_up spots 500–580/140–310 and 440–500/100–160. Seat the open stack frame on a roof (or close its back face), and seat the dormer cheek or the grey-blue sheet on the roof plane, or delete it. | Probe shows every mesh in those spots rests on a roof or wall (no gap > 0.05 m). Visual check on the ext_up crop: nothing hangs detached. |

## Global checks
- `npx vite build` passes, and there are no shader or console errors in the 14 views.
- Draw calls: street ≤ 290; interior ≤ 420.
- No regressions vs G2: parlour p95 ≥ 83; study p95 ≥ 95.
