# Blueprint R4: root causes first, every fix checked in a named frame
Inputs: STATE, blueprint_r3, both r3 scores, r3 and r3_raw shots, the code, plus raycast probes against the live build (`detail_loop/probe.cjs`, described below). R3 mean is 6.06, and items 1 and 4 (5.5) are the lowest. The target is a mean ≥ 8 with every item ≥ 7.

## Why the repeat defects never landed (probed in the live build, not guessed)
| defect | actual cause |
|---|---|
| Arm is "a red prism" | `main.js` sleeve: `sl.rotation.x = -Math.PI/2` turns the Lathe's +y into **−z**, so the cone (r 0.10 → 0.15) opens forward and swallows the hand and box. That cone is the prism in all 14 shots. |
| Chimney pots not in frame | Our stacks stand at z 2.6. The cornice at z −0.42, y 6.9 hides anything at z 2.6 lower than ≈ 12.3 m from every street camera (e.g. ext_house: y > 1.55 + 6.0 × 5.35/2.98). The probe found every pot (x −27.5…38.5) HIDDEN by the facade brick. Raising them 1.2 m (the r3 advice) still fails. Far-side tenement pots (y ≈ 19, z −5.1) are hidden by their own cornices. |
| Litter not in frame | The clusters exist, but dung is 7–10 cm wide at HSL lightness 0.07–0.14 on black setts, and paper is 16×12 cm. That is 2–4 px of black on black. Clusters within 3 m of a camera sit below the frame bottom (pitch 0.12 shows ground only at d > 3.2 m). |
| Arch vault "UV streaks" | The UVs are fine: repeat wrap, metric. The streaks are **painted into `tileTex`** (lane.js L69: 40 full-height grime gradients at 0.55 alpha). They run along v, which is along the tunnel on the vault and vertical on the piers. Every `metricUV` attempt was therefore a no-op. |
| Nursery "two cream boxes" and playroom "plinth" | **One object**: the `dollhouse` GLB at [2.6, nf, 6.4], with a white material and a 32 px map. The nursery sees it through the door at x 1.5. |
| Kitchen "lightbox" | The panel is the `kitchenrange` GLB's own back plate (flat cream, 32 px map; hit y 1.27–1.65, z 10.72). `lights.kitchen` (7.9, 0.45, 10.4) sits **inside** the range body, so it lights only that plate. |
| Dining black slab / flat white frame | The slab is a sideboard GLB sub-mesh (colour 0x6a7a82, hit y 1.29). The frame is the `smallgrate` GLB (white, 32 px map), with no register behind it, so wallpaper shows through. |
| Hall / landing blank end wall | Never built. The probe hits the back wall z = 11.0 at frame centre in both shots. |
| ext_up "garbled DOLLS sign", flat grey cards | The "sign" is `oakPl` (weathered planks) on the jetty joists, seen from below. The cards are lane.js tenement `clothM` planes (0.5×0.8, x 0.4). They also show top left in ext_house. |
| ext_house upper "blotchy reflection" | `glassMat` is roughness 0.12 with a ripple normal 0.2, and the lamp specular breaks up into blobs. |
| ext_lane "giant shop grid" (right) | The window is already 1.0×1.5 (plot −2 `smallG`), but cols 2 × rows 2 **per sash** gives 4-over-4, seen from 1.2 m away. |

## Verification tool (mandatory for every package)
`node detail_loop/probe.cjs '<json>'` drives the same camera poses as capture.cjs (it needs Vite on :5180).
- `{"only":["ext_lane"],"pts":{"ext_lane":[[x,y,z]]}}` prints VISIBLE px(x,y) in 1280×720, or HID by <material> at <point>.
- `{"only":[],"int":{"int_hall":[[px,py]]}}` names the mesh under an interior pixel.

A fix counts only if the probe says VISIBLE at the pixel listed below **and** it shows in the re-captured shot. Avoid the view-model zone (px x 840–1060, y > 520).

## Prioritised list (expected gain ÷ effort; Δ = mean-score estimate)
1. **Arm sleeve sign flip and mitten** (P-A, ~10 lines; all 14 shots; items 1/6/7/8): Δ +0.25
2. **Dollhouse replaced by a procedural doll's house** (P-B + P-D; fixes 2 shots and 2 judge defects): Δ +0.15
3. **Kitchen: light out of the range, back plate blackleaded, ember plane** (P-B + P-D): Δ +0.12
4. **Arch: delete painted streaks, add vertex soot** (P-D, 2 lines): Δ +0.08
5. **Front-wall stacks with pots, verified in 5 cameras** (P-C): Δ +0.12
6. **Grade: grain down, blue-grey toe floor, ambient up** (P-A + P-B): Δ +0.10
7. **Dining: hide the mirror slab, add register and marble tint** (P-B + P-D): Δ +0.08
8. **Litter hard-placed in frustums, 2–3× bigger and lighter** (P-C): Δ +0.08
9. **Hall back door and landing sash with blind** (P-B): Δ +0.08
10. **Tenements re-skinned in stock brick; police notice back in ext_shops** (P-D): Δ +0.06
11. **Boarded, cracked and ROOMS TO LET windows in ext_house and ext_lane; glass de-blotched; 2-over-2** (P-C): Δ +0.08
12. **Pub glazing proportions; chandler and butcher emissive down; jetty joists dark oak; washing cards replaced** (P-C/P-D): Δ +0.06
13. **Turkey rug, encaustic contrast, dining place settings, doll variants and slate** (P-B): Δ +0.08

## P-A Frame & grade: `src/main.js` (hand block only), `src/post.js`
- **A1 sleeve** (main.js glove block):
  - Rotation: `sl.rotation.x = Math.PI / 2`, so the sleeve now runs from the cuff back toward the camera and out of the bottom right of the frame.
  - Profile: `[[0.075,0],[0.082,0.12],[0.09,0.24],[0.095,0.34]]`, 16 segments.
  - Folds: after building, perturb each vertex radius by `0.003*sin(angle*3 + y*22)`.
  - Colour 0xa82a2e, as now.
- **A2 cuff:** `TorusGeometry(0.088, 0.03, 10, 20)`.
  - Same vertex noise.
  - Map: a 256² fur canvas (#bdb4a2 base, 600 short strokes of #8a8070 and #e0d8c8, 1 px × 3–6 px, at random angles).
  - Position: the same as the sleeve start, (0.04, −0.03, 0.14).
- **A3 mitten:**
  - Palm Lathe goes to 16 segments.
  - Add a thumb, `CapsuleGeometry(0.022, 0.05, 4, 8)`, rotated z 0.35, at (−0.055, 0.0, −0.03). **Merge** it into the palm geometry, so the hand stays one mesh.
  - `handPresent.position.y` 0.10 → 0.125, so the box rests on the palm instead of intersecting it.
  - Mesh count stays at 5.
- **A4 grade** (post.js main shader):
  - Grain `(.07-l*.035…)` → `(.045-l*.02+photo*.05)`.
  - Dither `/32.` → `/64.`.
  - After the S-curve line, add `c += vec3(.010,.012,.018)*(1.-smoothstep(.0,.08,l));`. Shadows then bottom out blue-grey, not #000.
- **Verify:** ext_lane has no red cone wider than the box (red ≤ 3% of frame, bottom right); int_kitchen/int_landing floor pixels ≥ RGB(12,14,20).

## P-B Interior: `src/level.js`, `src/textures.js`
- **B1 Doll's house** (replaces L538–539).
  - Keep `TAG='dollhouse'` off, and keep a collider `box(1.1,0.9,0.8,…)` with `opt` to make it invisible (or `mesh.visible=false`). P-D deletes the GLB entry.
  - Build two merged meshes, facing +x, at (2.6, nf, 6.4):
    - (a) A wood material (0x3a2414): a stand top of 1.0×0.04×0.6 at y nf+0.55, 4 legs of 0.04×0.55, a roof prism 0.95 w × 0.35 h × 0.55 d coloured 0x2a2a30 (vertexColors), and a chimney of 0.08×0.18×0.08.
    - (b) A 512² canvas on a box 0.9×0.75×0.5 at y nf+0.95: a +x face with red-brown brick courses, 2×2 white sashes with dark panes and one warm-lit pane, a green door with a fanlight, cream quoins, and a dark side colour on the other faces.
  - Verify: int_playroom probe px (1130, 420) and int_nursery px (940, 300, through the door) name the new mesh; the shot shows a roof and windows, not a cream column.
- **B2 Kitchen:**
  - `lights.kitchen = pl(0xff7a30, 1.6, 5, 7.9, 0.5, 10.4)`. P-D moves its position in front of the range at load.
  - `amb` 1.0 → 1.25.
  - Two warm `deco` props on the kitchen table, (8.0, ~0.8, 8.0): a loaf (squashed sphere, 0x8a5a2a) and an enamel jug (Lathe, 0xd8d0c0).
- **B3 Dining:**
  - Register: `deco(0.03, 0.78, 0.82, L({color:0x0a0a0a}), 10.585, 0.39, 1.0)` behind the grate. The same at (0.415, nf+0.39, 2.6) for the nursery.
  - Delete the L454 marble and dark placeholder decos if they still render after the GLB loads (probe int_dining px (200, 330) must hit the GLB, not a BoxGeometry).
  - Lay 4 places on the cloth (y 0.79):
    - a plate `CircleGeometry(0.12, 16)` 0xe8e2d4;
    - knife and fork boxes 0.01×0.003×0.2, 0x9a9a9a;
    - all merged into one mesh;
    - at z 2.1/3.7 and x 8.6/9.2.
- **B4 Hall back door** (int_hall centre, px ≈ 660, 330):
  - Box 0.9×2.1×0.05 at (5.5, 1.05, 10.97) with a 256×512 canvas: 4-panel door, dark grain 0x2e1c10, upper 2 panels glazed #1a2230 with a moon glint and 6 px bolection shadow; 0.08 architrave merged in; brass knob sphere 0.03. ≤ 2 draws.
- **B5 Landing sash** (int_landing centre, px ≈ 620, 300):
  - Plane 0.9×1.4 with the `winYard` material at (5.5, FL2+1.6, 10.97), facing −z; 0.05 M.paint frame (merged) and stone sill; holland blind 0.94×0.55, 0xb8a888, at the top, with pull cord; moon-pool quad 0.9×1.2 on the runner at z 10.2 (existing moonPool material).
- **B6 Textures:**
  - `rugTex` becomes a Turkey pattern: madder #6a1e18 field, indigo, ivory and madder borders, two rows of octagonal guls, ±6% abrash by row, a worn ellipse at 0.25 alpha, and nothing brighter than #b8a888.
  - `encaustic`: cream #9a8a70, black #2a1e18, grout grime at 0.15.
  - Kitchen wall boards at a 9 cm plank repeat.
- **B7 Playroom:**
  - Dolls get ±10% scale and 3 tint variants: index k%3 sets the dress to 0xb0a8a0, 0x8a9aa8 or 0xa89080.
  - Add a slate plus chalk on the rag rug at (2.1, nf+0.012, 8.2).
- **Cap:** int_kitchen ≤ 433. B2 adds 2 meshes; offset them by merging the loaf and jug into one, and by dropping one kitchen halo sprite.

## P-C Street (our side): `src/exterior.js`, `src/clutter.js`
- **C1 Front-wall stacks** (in the roof block, after the existing stack loop).
  - x ∈ {8.25, 13.75, 19.25, 24.75, 30.25} (skip x < 8: the roof camera runs at x 1.7–3). Each: `put('brick', BG(0.9, 2.7, 0.6), x, 7.85, -0.15)`; oversail courses y 9.0/9.12 (1.0/1.06 wide); stone cap `BG(1.12, 0.1, 0.72)` at 9.3; 3–4 pots from the same InstancedMesh at y 9.35, z −0.15±0.12.
  - Raise the instance count `13*5` → `13*5+25`.
  - Push 2 smoke planes per stack into `smokeG`.
  - Probe (pots y 9.6, z −0.15), all VISIBLE: ext_house x8.25 px(366,93), 13.75 (294,190), 19.25 (251,249); ext_lane 8.25 (620,164), 13.75 (608,226), rest in the sky slot; ext_up 8.25 (608,391), 13.75 (546,514); ext_arch 8.25 (684,241), 13.75 (677,268); ext_far 30.25 (708,164), 24.75 stack body (736,103).
  - Do **not** move our-side stacks at z 2.6 (gameplay chimney at x 0).
- **C2 Facade story** (`plot()`):
  - i = −1 ground sash: `boards: true` (ext_house px ≈ 860, 480). Board colour 0x3a3026 → 0x5a4a38, and use `pbr('weathered_planks')`.
  - i = −1 upper uW: `cracked: true` (ext_house px ≈ 821, 178, the blotchy window).
  - i = −2 ground: `rooms: true` plus 2-over-2, i.e. `smallG ? 2 : cols, smallG ? 1 : rows` (ext_lane right).
  - `glassMat` roughness 0.12 → 0.32, normalScale 0.2 → 0.05.
- **C3 Pub** (ext_far right):
  - Frost panes 1.52 → 1.15 high, centred y 1.6.
  - Riser panels to 0.95 high: move the brass rail to 0.97, and the bottom transom from 0.65 to 1.0.
  - Delete the diagonal lattice loop in `frost`.
  - emissiveIntensity 0.55 → 0.35.
- **C4 Litter** (clutter.js): keep the clusters, add a `hard` list (x, y, z → probe px): ext_lane (−3.0, road, −2.9)→(425,600) dung/straw/paper, (−4.5, .125, −3.6)→(265,645) kerb paper+straw, (−2.0, .125, −1.25)→(597,559) paper; ext_arch (−16.5, road, −2.6)→(590,669), (−15.5, .125, −3.7)→(457,595) glass+ash by barrels, (−14.5, road, −1.9)→(683,576); ext_far (16.5, .125, −3.7)→(447,617) straw at chandler, (17.0, .125, −1.3)→(764,597), (15.5, road, −2.7)→(568,701); ext_house (1.5, .125, −1.2)→(412,678).
  - Hard clusters only: dung scale 0.07–0.11, lightness 0.16–0.24; paper 0.28×0.2, #b4aa90; straw planes 0.6–0.9, #c8a858.
  - Puddle at (2.9, −3.15): add an additive lamp-streak quad of 0.15×0.9, 0x6a5030.
- **C5 Washing:** `hangLine(V(0.25, 4.1, -4.0), V(0.25, 3.9, -2.4), 1.3)` replaces the lane.js cards that P-D deletes (ext_up top left, ext_house top left).
- **Cap:** ext_lane ≤ 430 and ext_far ≤ 230. C1 and C2 use existing buckets, C5 adds 2 draws, and P-D removes 1 to 2.

## P-D Far side & models: `src/lane.js`, `src/models.js`, `public/models/*`, `tools/*`, `CREDITS.md`
- **D1 Arch** (ext_arch left):
  - `tileTex` L69: 40 streaks at .55 → 6 streaks at .12, ≤ 40% height.
  - `tileM` gets `vertexColors:true`. Colourize the vault 1.0 at the springing → 0.6 at the crown, and the piers 0.75 at the bottom → 1.0.
  - Verify ext_arch px (150, 200) and (100, 500): no line longer than one tile.
- **D2 Tenements → London stock brick** (ext_shops left, ext_up):
  - `stoneTenement`: `put(stone, slab)` → `put(stockBrick, slab)`.
  - Dressings stay `dress`.
  - Delete the crow-stepped gable (`i===3` block). It is Scottish.
- **D3 Notice:** a police notice plus a bill on the tenement beside the pawnbroker: notice at (3.0, 1.5, −4.27), bill at (2.45, 1.4, −4.27) (ext_shops px 475, 461).
- **D4 Jetty and laundry:**
  - Joists and lip `oakPl` → `oak` (removes the "garbled sign" in ext_up px 470, 420).
  - Delete the tenement laundry pole and the 2 `clothM` planes (else-branch of the shutters block).
- **D5 Shop glass:** `goodsMat` emissiveIntensity 0.35 → 0.2. Add a vertical dark-to-clear glass gradient plane 1 cm in front (`glassM` vertexColors, opacity via colour), and use the same on the chandler and the butcher.
- **D6 models.js:**
  - Delete `dollhouse` from PLACE. Leave the GLB file in place, unloaded.
  - **range:** after placement, compute the world bbox.
    - Every mesh whose world bbox min.y > 1.0 m (the back plate): `color 0x2b2622, map null`.
    - Ember plane: `MeshBasic 0xff5a18`, 0.34×0.16, at (7.9, 0.3·h, minZ − 0.004).
    - `level.lights.kitchen.position.set(7.9, 0.5, minZ - 0.15)`.
    - Verify int_kitchen px (640, 300): no peach panel, and a glow at the firebox.
  - **sideboard:** hide sub-meshes with material colour ≈ 0x6a7a82 (int_dining px 460, 190 must then hit the wall or portrait).
  - **smallgrate (both):** marble material colour → 0x9a948a, and `map = level.M.marble?.map` if present.

## Draw-call and triangle caps (`node detail_loop/drawcalls.cjs` before hand-in)
| view | r3 | R4 cap |
|---|---|---|
| ext_lane | 430 | ≤ 430 |
| ext_far | 229 | ≤ 230 |
| int_parlour | 372 | ≤ 372 |
| int_kitchen | 433 | ≤ 433 |

- Triangles ≤ 500k in any view (stacks ≈ 5k, view-model < 2k, dollhouse GLB removed). No new PointLight or shadow caster; colliders/hides/interact unchanged (dollhouse collider kept); download < 10 MB.

## Hand-in, per package
`capture.cjs` → `shots/r4_<pkg>_pre`; implement; `probe.cjs` on every listed px; re-capture graded + raw; check each item in its named shot (not visible = not done); no page errors; caps met.

## Expected R4 scores
| 1 Silhouette & form | 2 Materials | 3 Architecture | 4 Density | 5 Lighting | 6 Scale | 7 Consistency | 8 Technical |
|---|---|---|---|---|---|---|---|
| 6.5 | 7.0 | 7.0 | 6.5 | 7.0 | 7.0 | 7.0 | 7.0 |

Mean ≈ 6.9. R5 then targets form: hero props on MeshStandard, and the jetty and tenement silhouettes.
