# Blueprint H1: higher graphics quality (round 1 of 2)

Decided with the user:
- Areas: A (light & post effects), B (Christmas snow), C (materials & models).
- Snow style: light snow over the wet street. The puddles stay.
- A Low/Medium/High quality setting, shown in the title and pause menus.
- 2-round loop: score after round 1, fix failures in round 2.

Base: `main`. Integration branch: `claude/graphics-hq`.
Two work packages run in parallel, each in its own git worktree:

| Package | Branch | Worktree | Dev port | Owns files |
|---|---|---|---|---|
| WP1: light, post, quality | `claude/graphics-hq-a` | `/home/user/snd-a` | 5181 | `src/post.js`, `src/main.js` (renderer/quality hooks only), `index.html` / `src/hud.js` (menu), new `src/quality.js` |
| WP2: snow, materials | `claude/graphics-hq-b` | `/home/user/snd-b` | 5182 | `src/lane.js`, `src/exterior.js`, `src/clutter.js`, `src/level.js`, `src/models.js`, `src/pbr.js`, new `src/snow.js`, textures/models |

WP2 must not touch `post.js`. Snow and frost are done in materials and geometry. If WP2 needs a quality flag, it reads `window.__quality` (`'low'|'medium'|'high'`, default `'medium'`). WP1 sets that flag.

## WP1: light, post effects, quality setting

1. **Quality setting** (`src/quality.js`)
   - Levels: `low`, `medium`, `high`.
   - Saved in localStorage, with every access wrapped in try/catch.
   - First run: start at medium. Measure the average fps over the first 4 s of play; drop to low if below 25, and raise to high if above 55 on a GPU that is not SwiftShader.
   - Buttons in the title screen and the pause menu (Low / Medium / High). The setting applies live, without a reload.
   - `?q=low|medium|high` overrides the setting, for tests.

   | | Low | Medium (≈ today) | High |
   |---|---|---|---|
   | Render scale | 0.75 | 1.0 | 1.0 (dpr up to 1.5) |
   | SSAO | off | on | on, more samples |
   | Shadow maps | off (or 512) | as now | 2048, PCFSoft |
   | Puddle reflection | 240×135 | 480×270 | 960×540 |
   | Light shafts | cheap analytic (current) | analytic, tuned | raymarched volumetric |
   | Bloom | off | on (small) | on |
   | SMAA | off | on | on |

2. **Volumetric lamp shafts** (High only)
   - In the grade shader, march about 16 steps along the view ray up to the depth. For each step, sum the in-scatter from the 6 `lampPos` lights as a downward cone (lantern glass → ground), times the mist density and noise.
   - Medium keeps the analytic version, with the cone tuned to read.
3. **Bloom**: a cheap 2-level downsample bloom on pixels above the threshold (lamp glass, windows, fire). Use UnrealBloomPass or a custom pass; keep it light.
4. **SMAA**: the three/examples `SMAAPass` after the grade, or FXAA if SMAA costs too much.
5. **Film grain and vignette**: subtle, built into the grade.

## WP2: snow, materials, models

1. **Light snow** (new `src/snow.js` plus edits where the geometry is built)
   - Snow strips (5–20 mm, white-blue, slightly rough, with ragged edges via alphaTest noise) on:
     - window sills and ledges;
     - cornices, the parapet top and the stallriser tops;
     - roof slopes: lower edge and ridge, a light dusting;
     - lamp tops, the lantern hood and sign tops;
     - railings and the doorstep edges.
   - Ground: only small drifts against walls and in the setts away from the puddles and the wheel ruts. The road stays wet, and the puddles stay exactly as they are (`src/puddles.js` is untouched).
   - Frost on window glass: a corner/edge frost pattern (canvas texture) on the glass materials, outside only.
   - Breath: a soft white puff from the camera every ~3 s while outside. Use a few sprites, faded.
   - The falling snow (`exterior.js` points) becomes slightly larger, soft round flakes with 2 depth layers.
2. **Materials**
   - Arch vault: brick UVs (about 4×8 courses per m²) plus a normal map.
   - Tablecloth: a fold normal map or real drape geometry, and its albedo brought down so it does not clip.
   - Wood: grain textures (Poly Haven CC0) on the floors, doors and furniture that are still flat.
   - Wallpaper: Victorian patterned wallpaper per room (canvas-generated or CC0 texture), plus a dado rail.
3. **Models**: refine the 2–3 most visible pieces of flat furniture in Blender, for example the dining chairs, the parlour armchair and the kitchen range. Use bevels and real legs. Each model ≤ 5k tris and ≤ 512 px textures.
4. Add any new texture to `CREDITS.md`.

## Acceptance (measured with `detail_loop/capture.cjs` at `?q=medium`, plus extra High shots)

| # | Check | Target |
|---|---|---|
| A1 | ext_lane lantern box (650–730, 200–420) at High | mean ≥ 61 (G3: 53.2), and the cone reads: luma along the cone axis ≥ 1.25× the luma 60 px beside it |
| A2 | Bloom | lamp glass halo: luma 20 px outside the glass ≥ +12 vs `?q=low` |
| A3 | SMAA | on at Medium/High; edge-pixel stair count on a vertical gutter pipe ↓ ≥ 40% vs Low |
| A4 | Frame time (SwiftShader, ext_lane, 60 frames) | Low ≤ 0.7× Medium; High ≤ 1.8× Medium |
| A5 | Quality UI | buttons in title and pause; the setting is saved and applied live; `?q=` works |
| B1 | Snow on facades | ext_lane and ext_far: snow-white pixels (luma > 170, saturation < 0.12) in the top 60% of the frame ≥ 1.2% |
| B2 | Road stays wet | bottom 30% of ext_lane: snow-white ≤ 0.8%; puddle reflections still there (puddle region differs from G3 by < 10%) |
| B3 | Breath and frost | a breath sprite is visible in at least 1 of 4 frames taken 1 s apart outside; frost on the ext_house sash edges |
| C1 | Arch vault | ext_arch left 40%: local luma stddev ≥ 1.5× G3 (brick courses) |
| C2 | Tablecloth | int_dining cloth p99 ≤ 225, and fold contrast stddev ≥ 1.3× G3 |
| C3 | Wallpaper and wood | int_parlour, int_hall: wall region stddev ≥ 1.3× G3 |
| G1 | Draw calls | street ≤ 320, interior ≤ 450 (Medium) |
| G2 | Download | dist total ≤ 11.5 MB (now about 9.0) |
| G3 | Build | `npx vite build` passes; no shader or console errors at all 3 levels |
| G4 | No regressions | parlour p95 ≥ 90; puddles and fog approved look kept |
