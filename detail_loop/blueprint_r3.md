# Blueprint R3: fix what the 14 cameras see, grade it, then add detail
Inputs: STATE, goal, blueprint_r2, both r2 scores, all r2 + r2_raw shots, and the code. R2 mean = 5.5 (target 8.0). Lowest items: 1 = 5.0, 3/7/8 = 5.5.

## Why R1–R2 moved slowly, and what changes
- R1 and R2 spread effort over the whole 56 m lane and 18 rooms, but judges only score 14 frames. Much of the R2 work, such as B6 coal sacks, the second jetty, and the shutters, lands off-frame or as a few pixels.
- **Every frame has the same three or four tells, and fixing them lifts all 14 shots at once:**
  1. the untextured gift box and glove, the brightest object in every shot, about 8% of the frame, lit by its own PointLight;
  2. hard-edged geometry with no contact shading: no AO, Lambert everywhere, objects look pasted on;
  3. flat black voids in study, playroom, kitchen and landing, plus 32-level posterising in `post.js` L43, which turns halos and fog into stepped discs;
  4. the grade turns the cool night into beige dusk (post.js L29–36), and the road becomes the brightest surface.
- **So the order for R3 is:**
  - (P0) four global fixes that touch every shot;
  - (P1) a hero-dressing list per camera, only for what is inside each frustum;
  - (P2) remaining tells such as notices on glass, speckles and shafts;
  - (P3) Sketchfab swaps, only where a prop still fails after P0 to P2.
- **Rejected:**
  - Hiding the view-model in `capture.cjs`. It games the judges, and players see it.
  - A full MeshStandard and envmap conversion. Too many files, and it adds programs.
  - New lights. Use the existing 10 PointLights, re-aimed.

## Draw-call budget (hard; `node detail_loop/drawcalls.cjs` before hand-in)
| view | now | R3 cap | where the savings come from |
|---|---|---|---|
| ext_lane | 422 | ≤ 430 | notice and bill atlas merges, view-model 7 → 5 meshes |
| int_parlour | 363 | ≤ 365 | shafts −8 (removed), duplicate fenders −3 GLB groups |
| int_kitchen | 420 | ≤ 420 | shafts and halos, scut primitives merged |

- The post AO pass is 1 draw and full-screen. Its cost is budgeted as ≤ 1.5 ms at 960×540: 8 taps, no blur.
- Triangles stay ≤ 460k. Download may grow ≤ 2 MB, cap 30 MB.
- No new PointLight and no new shadow caster. Colliders, interact, hides and occluders stay as they are.

---
## P0: global, every shot (largest gain per unit of work)
**P0-1 View-model present and glove** (`src/main.js` L31–40). Today these are 7 Lambert boxes plus `glove` PointLight 0.4.
- Present:
  - `RoundedBoxGeometry(0.2, 0.16, 0.2, 3, 0.012)`.
  - Map: one 512² canvas with deep green marbled paper (#1d3a28), fold creases at about 0.06 alpha, and the satin ribbon painted into the UV (a gold band #b8923e with a highlight line).
  - Bow: two flattened `TorusGeometry(0.035, 0.01, 6, 12)` loops and two tail planes, merged into 1 mesh.
- Glove:
  - Lathe hand: 8-point profile, dark oxblood wool #5a1a1a, roughness by `MeshLambert` color only.
  - Cuff: `TorusGeometry` with the fur colour #bdb4a2 and vertex-noise radius ±4 mm.
  - Sleeve: a Lathe tapered tube, not a box.
- `glove` light intensity 0.4 → 0.12 and distance 0.8, so the box sits in the scene's light instead of glowing.
- `hand.position` (0.3, −0.3, −0.62) → (0.34, −0.36, −0.66) and scale 0.65 → 0.55, so it takes ≤ 4% of the frame.
- If the lead counts the glove as a character, do only the present and the light.
- Gains: item 1 +0.5, item 6 +0.5, item 7 +0.5 across all 14 shots. Sonnet's scores list it in items 6 and 8.

**P0-2 Grade** (`src/post.js`):
- **L32–35, split-tone instead of sepia.**
  - `vec3 tint = mix(vec3(.74,.84,1.0), vec3(1.12,.95,.72), smoothstep(.06,.42,l)); vec3 sep = vec3(l)*tint;`
  - Keep `keep` as is, but add `+ (1.-hl)*.15`, so cool shadows keep their blue.
  - L35 shadow multiplier `vec3(.9,.82,.7)` → `vec3(.82,.86,.95)`.
- **L36, toe.** Change `c-.05` to `c-.035`, and add `c = c*c*(3.-2.*c)*.25 + c*.75` (a mild S-curve) after the exp.
- **L43, delete the posterise** `floor(c*32.+.5)/32.`. It causes the halo and fog discs that Opus 5.3 and Sonnet 8.1 complain about. Keep the Bayer dither at `/64.`.
- **New SSAO-lite, before the grade** (the largest "CG" tell):
  - Setup:
    - `rt.depthTexture = new THREE.DepthTexture(RES_W, RES_H)`.
    - Uniforms `tDepth`, `cn`, `cf`, set from `camera.near` and `camera.far` in `render()`.
    - `linZ(d) = cn*cf/(cf-d*(cf-cn))`.
  - Per pixel:
    - `z = linZ(center)`. Skip if d > 0.9999 (sky).
    - Take 8 spiral taps at radius `r = clamp(28./z, 2., 22.)*kk` px.
    - A tap occludes when `dz = z - linZ(tap)` is in (0.03, 0.6 m), with weight `1 - dz/0.6`.
    - `ao = 1 - .6*occ/8`, then `c *= mix(1., ao, smoothstep(.0,.5,1.-l))`, so it never darkens lamps.
  - Gives contact shadows under furniture, in corners, at kerbs, under jetties and at mouldings.
  - With samples:4, check that three resolves depth (r160 does). If the depth reads 0, drop `samples` to 0 and keep FXAA-free.
- **Exposure and fog** (`src/main.js` L18, L473; P-A owns these lines):
  - Exterior exposure 1.75 → 1.5.
  - `fogOut` = `Fog(0x141b28, 3.5, 30)`, so near surfaces keep contrast and the far end still dissolves.
  - `fogIn` far 11 → 14.
- Gains: item 5 +1.0, item 2 +0.5, item 8 +0.5.

**P0-3 Interior: one warm motivated source per dark room** (`src/level.js` L559–571; re-aim, do not add):
- `pl()`: decay 1.6 → 1.25.
- `amb`: 0x2a2018 0.8 → 0x262630 1.0. A cool fill, so voids read as dark grey-blue, not #000.
- `lights.study`: re-aim to an oil lamp on the desk, (2.4, 1.15, 8.6), colour 0xffb060, intensity 2.4, distance 6. Add an emissive green-glass shade (Lathe) on the desk as the source.
- `lights.playroom`: re-aim to a night-light on the toy chest, (1.4, nf + 0.8, 10.3), colour 0xffa050, intensity 1.6.
- `lights.kitchen`: re-aim to the range firebox, (7.9, 0.45, 10.4), colour 0xff7a30, intensity 2.6, distance 6.
- The moon stays as the emissive window cards plus P0-4 floor pools.
- `lights.landing`: distance 8 → 10, intensity 3.0.
- Gains: item 5 +0.5, item 4 +0.5. A lit desk or chest reads as story.

**P0-4 Remove the moonlight shafts** (`src/level.js` L597–606; `textures.js` `shaftTex` L266 becomes unused).
- Delete them. Two rounds of tuning failed, and three shots lose a point to them.
- Replace with a **floor moon-pool**:
  - One merged mesh of planes on the floor in front of the 4 yard windows, each projected 1.4 m into the room and skewed (a parallelogram), y + 0.004.
  - Additive, opacity 0.16, `polygonOffset`.
  - Texture: a 256² canvas with the 2-over-2 sash pane shapes, blurred 6 px (`g.filter='blur(6px)'`), colour rgba(120,140,170).
  - Add a faint matching pool on the sill and reveal.
- Saves about 8 draws and kills Sonnet's top defect 8.1.

## P1: hero dressing per camera (only what is inside the frame; check every item in the shot)
| shot | fix (file) |
|---|---|
| ext_lane | Notice moves off the BUTCHER glass (lane.js L390). Our-side giant ground glazing on the right: cap at 1.5 m h and 1.0 m w, 2-over-2 (exterior.js `sashWin` gW for plots −2/−1, L293). The thin diagonal pole mid-frame is the ladder or a rope: check, and drop it or make it read as a ladder. 2 dung and straw clusters plus a paper within 4 m of the camera (clutter.js). |
| ext_far | Washing cloths become alpha-cut atlas cloths with a hem gradient (clutter.js L57–70). The PUBLIC BAR glass becomes etched: frosted lower half plus a dim interior card with a gas glow; the diamond lattice drops to 25% contrast (exterior.js `pub()` ~L300). |
| ext_house | Notices and bills move off the No.28 sash glass (exterior.js L296 x0+2.2 → x0+0.55 on brick; clutter.js L163 matching x). The upper window blotch goes: glass map off, flat 0x141a1a, opacity 0.85. A stack and pots must break the sky in this frame (exterior.js L356–369, base +0.5). |
| ext_up | Jetty soffit: joists 0.10×0.14 at 0.4 m with a bressummer lip (lane.js jetty ~L196). Cloth on the black rod: rope 6 mm (clutter.js). Sky band: lift skyTex at the zenith to #1a2230 so roofs silhouette (exterior.js L444). |
| ext_arch | Vault and pier brick streaks: run `metricUV(faceGeo,'x')` after the rotate, tile 1.2 (lane.js L337–347). Darken the arch soffit with vertex soot 0.6. |
| ext_shops | The left arched door's flat white rectangle becomes a dim lit-passage card with a figure-free gradient and door bars (lane.js). The rubble wall gets `old_stone_wall` normalScale 0.6 and tint 0x5e5852 (B3 never landed). |
| int_parlour | Tree: after the merge-bug fix, check width ≤ 1.4 m; if wider, fit `['w',1.4]` (models.js L20). The street-card leak goes: L319 `*2.4,*2.2` → `*1.15,*1.15`, z −0.6. Rug: replace with a 1024² Turkey-pattern canvas (border bands, two rows of guls, abrash drift, a worn path); today the medallion reads as a flag (textures.js `rugTex` L61 / `carpetTex`). |
| int_dining | Chimneypiece (models.js L41, see P2-4). The tablecloth gets a drape: a 12×4 subdivided skirt with sin folds of 2 cm, or a 0.15 AO band at the hem. The floor speckles (P2-1). |
| int_kitchen | Range firebox glow is the key light (P0-3). The halos shrink (L595 scale 0.7 → 0.4). The table top gets a scrubbed-deal canvas plus props. The tall vertical boards on the right: check scale; planks 9 cm, not 30. |
| int_study | The desk lamp island (P0-3). Desk top: green leather inset canvas, ledger, inkwell and pen. The black slab in the centre: check the desk GLB material; lift albedo to 0x4a2e1a. |
| int_playroom | Night-light (P0-3). A rag rug on the black floor (canvas, 1.2×0.8). Shelf backs: a 1 cm lip and shadow strip so the dolls sit on them. |
| int_nursery | The white box on the dresser becomes a Lathe jug and basin (level.js nursery deco). The black round rug gets a braided rag-rug canvas. |
| int_hall | The blank end wall gets the back door (4-panel, upper glazed with the yard card), a barometer and coat hooks. Floor tiles: tint 0xa89c88 → 0x8a8070 to cut the checker contrast (level.js L123). Ceiling: cornice shadow (AO handles it). |
| int_landing | End wall: a sash with the yard card plus a holland blind. A runner carpet on the black floor (`carpetTex`, 0.7 m wide). The ceiling stain decals read as black blobs: opacity 0.35 (L582). |

## P2: remaining tells
- **P2-1 Floor speckles** (dining and parlour; not in `boardsTex`, which has no speck pass now).
  - Bisect in `?debug`: toggle `M.floor.map`, the shadow maps, `ext` root visibility and the snow Points (exterior.js L452).
  - The likely culprits are exterior Points or decals rendering through the floor, or shadow acne from the 256² maps (`level.js` `pl()`, bias −0.004 → −0.0005 plus `normalBias 0.02`).
  - Fix at the source, then confirm in int_dining.
- **P2-2 Notices on glass, everywhere:**
  - Before placing, test each notice against the window rectangles; move it to brick, a pier or a hoarding at 0.45×0.62 m.
  - Places to change: lane.js L390–391 and L430 (arch is fine); exterior.js L296; clutter.js L162–163.
- **P2-3 Street road and puddles:** exterior.js L148 `k = 0.42 + 0.1*n` → `0.32 + 0.08*n`. Puddles become MeshStandard roughness 0.05 with a stretched lamp-streak sprite inside (clutter.js L88–96).
- **P2-4 Dining chimneypiece** (checked in models.js):
  - Correct as written:
    - `diningfire` back `['x',10.6]` matches the breast face (level.js L451: box 0.4 at x 10.8 gives a face at 10.6).
    - Width 1.5 on a breast 1.6 wide.
    - The mantel lands at about 1.29 m (smallgrate GLB: shelf top 1.225 × fit scale 1.056).
  - **Bugs:**
    1. The `fender` clones at [10.1,0,1.0] and [0.9,nf,2.6] overlap the smallgrate's own `fenderL`, and [0.82,0,2.6] overlaps fireplace.glb's own `fender`/`fenderbase`. That is z-fighting. Delete the `fender` entry (L45) entirely.
    2. The `coalscuttle` clone [10.3,0,0.0] sits half inside the front wall. Use [10.25,0,2.2], and delete the primitive `scut(10.6,0,2.15)` in level.js L472, which duplicates it.
    3. The soot decal at level.js L583 sits at `10.6-0.2+0.001` = 10.401, floating 0.2 m in front of the breast. Use `10.6-0.001`, y 1.9.
    4. Parlour `fireplace` back 0.24 is behind the breast face 0.45: the jambs sink 0.21 m into the piers. Verify in int_parlour that the mantel top is at about 1.2 m (`mantelclock` y 1.215); if not, set back 0.45 and fit `['w',1.7]`.
- **P2-5 Halos:** `haloTex` falloff reaches 0 at r 0.85, and the kitchen and study sprites go to 0.4 m. Together with removing the posterise, this fixes the discs.

## P3: Sketchfab (only if still weak after capture; CC BY or CC0, ≤ 400 KB each, credit in CREDITS.md)
- Christmas tree, if the fixed GLB still reads poorly: a "victorian christmas tree" with candles, ≤ 8k tris.
- Desk (study) and kitchen table, only if the P1 dressing fails.
- A pub etched-glass panel is not needed; use the canvas instead.

---
## Packages (disjoint files; run in parallel)
| pkg | files | items |
|---|---|---|
| **P-A Frame & grade** | src/post.js, src/main.js (hand L31–40, fog L18, exposure L473 only) | P0-1, P0-2 |
| **P-B Interior** | src/level.js, src/textures.js | P0-3, P0-4, P1 int_* rows (not the models.js parts), P2-1, P2-4 items 2–3 (level side), P2-5 |
| **P-C Street (our side)** | src/exterior.js, src/clutter.js | P1 ext_lane / ext_far / ext_house / ext_up (clutter and exterior parts), P2-2 (exterior and clutter), P2-3 |
| **P-D Far side & models** | src/lane.js, src/models.js, tools/blender_detail.py, public/models/*, CREDITS.md | P1 ext_arch, ext_shops, ext_up jetty, lane notices; P2-4 items 1, 2 and 4 (models side), tree check, P3 |

Shared contracts:
- P-B's `level.lights.*` keep their names. P-A's AO needs no scene changes.
- P-C and P-D both move notices, each only in its own file.
- P-B owns the `scut` removal; P-D owns the coalscuttle move.

## Order and hand-in, per package
1. Capture the baseline: `node detail_loop/capture.cjs detail_loop/shots/r3_<pkg>_pre`.
2. Do P0 items, then P1 rows, then P2.
3. Re-capture both graded and `raw`. **Check each changed item visually in the shot it targets**; if you cannot see it, it does not count.
4. Run `drawcalls.cjs` within the caps. No new page errors. Collider counts unchanged.

## Expected R3 scores
| item | expected | main reasons |
|---|---|---|
| 1 Silhouette & form | 6.5 | AO, view-model, jetty, tree |
| 2 Surface materials | 6.5 | |
| 3 Architectural accuracy | 6.5 | notices, chimneypiece, glazing |
| 4 Density & storytelling | 6.5 | lit desk, rugs, hall and landing dressing |
| 5 Lighting & atmosphere | 7.0 | grade, no shafts, motivated sources |
| 6 Scale & proportion | 6.5 | |
| 7 Consistency | 6.5 | |
| 8 Technical quality | 7.0 | |

Mean ≈ 6.6. R4 then targets materials and form, using MeshStandard on hero surfaces only, to get past 7.
