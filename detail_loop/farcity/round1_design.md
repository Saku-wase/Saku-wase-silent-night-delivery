# Far town, round 1: design blueprint

Target: `src/cityscape.js` (+ small hooks in `src/main.js`). Branch `claude/opening` @ 190491e.
Shots: scratchpad `farcity/r1_before_*.png`. Script: scratchpad `farcity/shot_r1.cjs <tag>` (port 5200, `?debug&nolock&q=medium`, 960x540, DPR 1).
- Opening: `opening.paused = true; opening.t = 5 / 7.5 / 9.5`.
- Roof: `start({noOpening:true})`, `startRoof()`, `G.roofT = 9.5`, `G.lookPitch = -0.02`, `G.lookYaw`:
  - S 0, E +pi/2, N pi, W -pi/2, SW -pi/4, SE +pi/4;
  - WNW `1.2 - pi` (this looks along the ridge, so use -2.05 for a true 287 deg).

## 0. Before-scores (medium, from the shots)

| # | Criterion | Score | Evidence |
|---|---|---|---|
| 1 | Crowded density | 4 | Opening (op7.5): rows touch along streets, but bright snow ground lies between every row, so it reads as a suburb. Roof SW: detached near boxes with wide snow gaps. |
| 2 | Roofline variety | 4 | One roof: the same 0.28 pitch, gable ends and straight ridges everywhere. Only the patch rotation varies the ridge direction. |
| 3 | Chimney and smoke | 4 | Stack bumps are present but no pots read. Smoke comes only from the 25 factory chimneys, faint and far (E). There is no domestic smoke and no low haze layer. |
| 4 | Landmark prominence | 3 | St Paul's is a tiny dark bump (op5/op7.5) and is invisible from the roof. Tower Bridge is faint at the SW edge. There is no Christ Church. The gasholders are never seen from the roof or the opening. |
| 5 | Shape complexity | 3 | Plain extruded boxes, with no back extensions, dormers, parapets, lean-tos, viaduct or hoists. |
| 6 | Life and clutter | 4 | Lit windows and gas lamps are good. Nothing moves, and there are no shopfronts, market glow, carts, train or washing. |
| 7 | Winter atmosphere | 6 | Snow on roofs and the ground, and a haze to the horizon. No ledge or sill snow, and no cold inversion layer. |
| 8 | Period detail | 4 | St Paul's, the Tower Bridge frames, gasholders and ships exist but don't read. No viaduct, board schools or warehouses. |

Measured budget (medium):

| View | Calls | Tris |
|---|---|---|
| op5 | 58 | 170k |
| op7.5 | 71 | 187k |
| op9.5 | 122 | 236k |
| roof S | 150 | 347k |
| roof SE | 162 | 374k |
| roof SW | 165 | 371k |
| roof E | 219 | 379k |
| roof N | 245 | 469k |
| roof W | 260 | 473k |
| roof WNW | 284 | 478k |

- Programs: 556 everywhere. 0 console errors.
- City stats: 961 near, 498 mid and 745 far houses (~81k tris); marks 16k tris; 3838 lamps; 8 calls.
- **Every city mesh has `frustumCulled = false`**, so all ~100k city tris are paid in every direction. The worst roof views (N/W/WNW) look straight into the built map's facades, where the town is fully hidden anyway. That is the budget we reclaim.

## 1. Sightlines (where landmarks can read)

Eye on the ridge: (1.9, 10.13, 5.5). Bearing b deg, distance d: `x = 1.9 + d*sin b`, `z = 5.5 - d*cos b` (+x east, +z south).

- **W (~255-275 deg)**: the end wall / No. 9 coping sits only about +0.5 deg above the eye line (in rv_W it reaches y ~255 at screen centre, with the horizon at y ~260). Above it there is open sky, with the built-map chimney stacks at screen x ~280, 340, 435 and 515.
  - St Paul's (now x -935, z 55 → bearing 267 deg, top 76 m) peaks at about 4 deg. It is lost only because it is dark lead on dark sky, it is small, and the far fade (uFar0 600) eats it.
  - **Fix**: about 1.35x taller (top ~100 m → ~5.5 deg) and a pale floodlit dome. Re-aim it into the stack gap at screen x ~390, which is bearing ~262 deg: x ≈ -926, z ≈ 136.
  - Then the upper drum, the dome and the lantern clear the wall by ~40 px.
- **WNW (287 deg) / NW**: the parapets are at about 0 to +1 deg, with open sky above (rv_WNW left half).
  - Christ Church Spitalfields at d = 430 → **x ≈ -409, z ≈ -120**. Whitechapel Rd is at z ≈ -172 there; the church sits 50 m south of it.
  - A 72 m spire gives 8.2 deg, so it is the tallest thing in the W half of the sky.
  - The opening looks west (op5 and op7.5 centre on St Paul's), so the same spire sits left of the dome in every high frame.
- **N (330-30 deg)**: fully blocked by the lane's north facades to the top of the frame (rv_N). Nothing can read here. Do not spend there; cull there (item P0).
- **E (90 deg)**: the left half of the frame is north-side facades, up to ~25 deg, so ENE (Bow, 68 deg) is blocked. The right half, bearing ~92-140 deg, opens over the roofs.
  - Put the gasholder cluster at **bearing ~105 deg (ESE), d ≈ 520**: centre x ≈ 504, z ≈ 140.
  - Period cover: the Commercial Gas Co. works at Stepney (Harford St) lies ESE of Whitechapel. Keep one small holder at ENE for the opening only.
- **S / SE / SW (120-250 deg)**: wide open, the town runs to the horizon.
  - Tower Bridge (222 deg) already sits here.
  - The viaduct + train, the board school and the London Docks warehouses + masts (SSE) go here.
  - All new tall props belong in this arc, where triangles are cheapest (roof S is 347k).

Apparent-size check:

| Landmark | Elevation from the ridge |
|---|---|
| Christ Church | 8.2 deg (tallest) |
| St Paul's | 5.5 deg (pale, clearly smaller, as the goal wants) |
| Tower Bridge towers | ~4 deg |
| Gasholders | ~3.5 deg wide drums |

## 2. Budget plan

| | Now | After round 1 (target) |
|---|---|---|
| City tris (total built) | ~100k | ~215k |
| City tris drawn, roof S/SE/SW | 100k | ≤ 125k (sector cull) |
| City tris drawn, roof N/W/WNW | 100k | ≤ 60k (sector cull + roof wedge hide) |
| Roof WNW total | 478k | ≤ 445k |
| Roof S total | 347k | ≤ 380k |
| Opening peak | 236k at 9.5 s (brief: 468k max over the timeline) | must stay < 495k; re-measure in 0.25 s steps |
| City calls | 8 | ≤ 40 built, ≤ 22 drawn in any one view |
| Programs | 556 | 556 (no new materials; every new mesh uses houseMat / landMat / lampMat / smokeMat) |

Rules for the implementer:
- **InstancedMesh uses houseMat only.** It is a RawShaderMaterial: its program key is the source, and it expects `instanceMatrix`.
- Plain meshes use landMat.
- A second Points object may reuse `lampMat`, and a second smoke mesh may reuse `smokeMat` (same material object, so no new program).
- Never `new` a material. Never `.clone()` one unless it is added to `api.materials` and it is verified that `renderer.info.programs.length` stays 556 in ready/opening/roof at all 3 qualities.

---

## P0. Sector split + roof occlusion wedges (budget enabler; do first)

What:
- Partition every instanced list (near, mid, far, and the new kits/bits below) into **8 azimuth wedges around ROOF_EYE (1.9, 5.5)** (45 deg each, wedge 0 starting at bearing 337.5 deg).
- Each (band x wedge) list becomes its own InstancedMesh: up to 24 house meshes + 16 kit meshes. Skip empty lists.
- Set `frustumCulled = true` and call `im.computeBoundingSphere()` after the matrices are filled (r160 Frustum.intersectsObject uses `object.boundingSphere` for InstancedMesh).
- The geometry is shared per band (the attributes `aInst`/`aCol`/`aShape` are per mesh, so give each mesh its own geometry clone that shares position/normal/kind attributes).

Roof wedge hide:
- In `updateZones`, while `G.state === 'roof' && G.roofT >= 8.9` (on the ridge), hide the **near and kit meshes of the wedges whose centre bearing is in 225-45 deg going through N** (W, NW, N, NE).
- The built map's facades occlude everything below ~1 deg there.
- Keep mid/far and the landmarks (St Paul's, the spire) on.
- Restore on any other state.
- Expose `city.wedges` and `city.setRoofHide(bool)`.

Cost:
- 0 tris added.
- Saves ~35-50k tris in N/W/WNW and ~40k in S/E (half the town is off-frustum).
- Calls: +6 to +14 per view (only the visible wedges are drawn).

Verify:
- Roof W/WNW/N at medium: a pixel diff vs before ≤ 0.3% of pixels (the hide is invisible). Tris drop by ≥ 35k.
- Opening at 0.25 s steps: max calls < 300, programs 556.
- Log `city.stats.wedgeTris`.

## 1. Landmarks that assert themselves (rubric 4: 3 → 7). Highest impact per cost.

Shader/attribute groundwork (0 calls, 0 programs; the same landMat object, the source is edited before the first compile):
- `Merge.add(geo, m, hex, {fog = 1, em = 0})` writes two extra float attributes, `aFog` and `aEm`.
- LAND_VS passes them through.
- LAND_FS:
  - `fg = fogF(vW, uFogK * aFog)`, with the hard far-ring term scaled by `aFog` too. That lets a landmark keep contrast at 900 m: today `smoothstep(600, 1500, d)` kills St Paul's.
  - Floodlight / emissive: `col += vC * aEm * vec3(1., .86, .66) * (0.35 + 0.65 * smoothstep(0., 30., vW.y - base))`, or just `vC * aEm` for window strips. Emissive is not fogged by more than 50%.
- Set `stats.markTris` before and after.

Landmarks:

**a. St Paul's**
- Move to bearing ~262 deg from the ridge (x ≈ -926, z ≈ 136); tune so the dome sits between the built-map stacks in rv_W.
- Scale the whole group 1.35x: drum base 38 m, lantern cross top ~100 m.
- Stone `0x9a968e`. Dome lead `0x7c8492`: pale, cold.
- `aFog` 0.3 on the dome and drum, 0.45 on the body.
- `aEm` 0.18 on the drum colonnade and the lower dome (floodlit from below).
- Add 6 warm lamp points round the drum base (addLamp, size 2.4) as the floodlight sources.
- Tris unchanged (~2.6k).

**b. Christ Church Spitalfields** (new, replaces one of the 9 random spires)
- At x ≈ -409, z ≈ -120, long axis E-W, west front facing the main road. Call `reserve(x, z, 60, 34)` before the streets.
- Merge parts (base-anchored BOX/CYL/Cone helpers):
  - nave box 52 x 20 x 18 m;
  - portico (4 CYL(8) columns 1.4 m dia, 12 m) plus a pediment as a 3-sided prism;
  - tower: stage 1, 12 x 12 m to 30 m; stage 2, a 9 x 9 m belfry to 42 m with a buttressed corner (4 thin boxes); stage 3, an 8-sided broach spire `ConeGeometry(4.6, 30, 8)` to 72 m, with 4 small pinnacle cones at the stage-2 corners.
- Colour Portland stone `0xa49f95` (the palest thing in the town). `aFog` 0.45. `aEm` 0.12 on the spire's lower half (lit by Commercial St).
- Add 2 lamp points at its foot.
- ~450 tris.
- Verify: rv_WNW (yaw -2.05) shows a pale spire ≥ 60 px tall above the parapets. op5/op7.5 show the spire left of the dome, taller on screen than the dome.

**c. Tower Bridge**
- Raise the masonry shafts to 30 m + the steel frame to 62 m (the real towers are 65 m).
- Stone `0x8a8274`, scaffold `0x8a7a5c`, `aFog` 0.5.
- Add a warm brazier `aEm` box on each derrick top.
- ~0 extra tris.
- Verify in rv_S and rv_SW: two frames clearly above the roofline, with the lit derricks readable.

**d. Gasholders**
- Replace the 6 scattered holders with **3 big ones at ESE**: (470, 120, r 36), (545, 160, r 30), (520, 85, r 26), H = 40-46 m (the guide frames). Lattice: 24 columns + 4 ring girders + a diagonal cross brace per bay, drawn as thin boxes.
- Add **2 smaller ones** at the docks (SSE ~ (120, 470)) and 1 at ENE (Bow, opening only).
- Bell colour `0x3a3e44` with `aEm` 0 and a lit rim ring (`aEm` 0.25 thin torus-like box ring at the bell top).
- Add 4 lamp points per holder base.
- Tris: about the same as now (~6k).
- Verify: rv_E right half and rv_SE show 2-3 latticed drums standing above the roofs at ~3 deg.

**e. Board schools** (3, in the S/SE arc at 160-320 m: bearings 150, 175, 200 deg)
- A 3-storey 15 m block 40 x 16 m, with 3 street-facing steep gables (prisms), a tall window grid (`aEm` 0.08 strips, mostly dark on Christmas Eve) and a bell cote (a box + a small pyramid) at 24 m.
- ~250 tris each.
- Verify: rv_S/SE show a tall gabled block clearly above the 2-storey terraces.

Cost of section 1: +~1.5k tris net; 0 calls; 0 programs.

## 2. Roof morph variants: one geometry, many silhouettes (rubric 2: 4 → 7, rubric 5: +2)

What: replace `houseGeometry()` with a **profile house**.
- Roof rows across the depth at z = ±.52 (eave), ±.30 (break), 0 (centre). Columns along x at -.5, `-.5+hip`, `.5-hip`, .5. Build the column positions in the vertex shader from a per-vertex `col` attribute (0..3) so the hip is per instance.
- The end faces are profile pentagons (4 tris each).
- The front/back wall top vertices carry `top = 1` so the shader can raise them into a **parapet**.

New per-instance `aShape` vec4: (type, hip, parapet, sag). The vertex shader sets the row heights per type:

| Type | Row heights (eave / break / centre) | Notes |
|---|---|---|
| 0 pitched | 1 / 1+RF·.42 / 1+RF | |
| 1 hipped | as pitched | hip .15-.35: the ridge ends move in and the ends become slate slopes |
| 2 London butterfly (M) | parapet front + back raised by .12; break 1+RF·.95; centre 1+RF·.3 (the valley) | for the 2-3 storey terrace rows in the black/blue Booth streets |
| 3 mansard | break at z ±.40, 1+RF·1.7 (steep); centre 1+RF·2.0 | the tallest 4-5 storey blocks and the major-road rows |
| 4 flat + parapet | all rows 1.02; parapet .06·h | warehouses and the river-bank rows |

- `sag` (near band only): the centre row's y drops `sag · RF · (1 - (2x)²)`. Old roofs, 0-0.12.
- **Normals**: the fragment shader computes the flat normal `N = normalize(cross(dFdx(vW), dFdy(vW)))` (the morph breaks the attribute normals). Roof vs wall shading is then picked by `N.y > .35` for the auto faces (end pentagons/hips), so `kind` stays only for stacks/caps/cards.
- **Mansard dormers for free**: on slate faces with `.25 < N.y < .7`, draw a dormer window grid with the existing `cvr()` + `lit` logic (pitch 2.7 m, height 1.2 m, dark frame plus a lit pane at `vInst.y·.5`).
- **Ridge direction mix**: for 18% of the near/mid rows, on a corner plot (the first or last house of a run, or when `rnd() < .18` at s = 0), add a *cross-gable* house rotated 90 deg (L = D, D = L·.6) at the row end. Ridges then run in both directions inside every block.

Assignment (deterministic: use a second stream `rnd2 = mulberry(1889)` so the existing `rnd()` sequence and the layout stay identical):

| Band / row | Type mix |
|---|---|
| Near | 40% pitched, 20% hipped, 25% M, 10% mansard (only if fl > 2.8), 5% flat |
| Mid | 35 / 15 / 25 / 20 / 5 |
| Far | 60 pitched / 40 M (no hips) |
| Rows on Wapping Wall (major index 6) | all type 4 |

Cost:

| Band | Tris per house | Count | Tris |
|---|---|---|---|
| Near | ~40 + stacks 20 | 961 | ~58k |
| Mid | ~40 + 30 | 498 | ~35k |
| Far | ~26 | 745 | ~19k |
| Houses total | | | ~112k (was ~81k; +31k) |

0 extra calls.

Verify:
- rv_S and rv_SW show at least 4 distinct roof silhouettes in the first 3 rows: a butterfly V behind a parapet, a hip, a mansard with lit dormers, a flat warehouse.
- op9.5 shows ridges in two directions inside one block.
- Pixel-probe a mansard and check the dormer pane is lit.

## 3. Chimney pots, domestic smoke and the inversion haze (rubric 3: 4 → 7)

**a. Pot cards**
- Each near/mid stack gets a crossed pair of quads (two-faced: 8 tris, `kind` 5) standing on the cap, 0.9 m tall, as wide as the stack.
- HOUSE_FS kind 5: draw 2-6 pot silhouettes procedurally from `hs` + the stack index (a column of width .14-.2 with a flared rim and a random height of .6-1.0; some cowls with a hook, some tall "tallboy" pots) and `discard` outside.
- Colour terracotta/soot `vCol·.5 + vec3(.06, .03, .02)`, with a snow cap on the top 8%.
- This raises the stack count per house's skyline from 2 bumps to 6-15 pots.
- Cost: near 2 stacks x 8 = 16 tris; mid 3 x 8 = 24 tris → +27k tris. 0 calls.
- Note: `discard` in houseMat costs early-Z on the house draws. If the GPU timing worsens >0.5 ms, move the cards to their own InstancedMesh with houseMat (+1 call per wedge).

**b. Domestic smoke**
- Pick ~260 random near/mid stack tops (`rnd2`, at least 60% in the S/E/SE wedges and 40 within 150 m of the roof).
- Add 4 puffs each to the existing smoke geometry: the same `csSmoke` mesh and smokeMat, 0 calls.
- `aP.w` (drift) 0.04-0.12, so the columns rise almost vertically.
- New `aC.w`-like flag via `aP.x < 0` (store the size negated) → in SMOKE_VS, domestic puffs:
  - rise 9-14 m;
  - above `ph > .6` spread sideways x3 and flatten y x.4 (they hit the inversion);
  - are thinner (alpha .35).
- +2.1k tris.

**c. Inversion haze band**
- In COMMON `fogF`, add `tau += uInv * d * exp(-pow((wp.y + cameraPosition.y)*.5 - 22., 2.) / 60.)` (a layer centred ~22 m, applied along the mean ray height).
- In `fogC`, blend toward a brown-grey `vec3(.016, .013, .012)` by that term's share.
- uInv 0.0016. Tune so St Paul's (`aFog` scaled) still reads.
- 0 cost.

Verify:
- rv_S: ≥ 40 pot clusters readable against the sky glow in the first 300 m.
- ≥ 15 thin vertical smoke columns in rv_S/rv_E bending flat into a brown layer just above the roofs.
- op7.5: a thin brown band at roof height over the whole town.

## 4. Density: back extensions, yards, infill courts (rubric 1: 4 → 7, rubric 5)

**a. Back extensions ("outriggers") + privies**
- A kit InstancedMesh per band x wedge, houseMat, kinds 0/2.
- **Near kit geometry**, in unit house space behind the back wall (z from -.5 to -1.15): a 2-storey back wing, .35 wide x .55 h, with a monopitch roof; a privy box, .15 x .2 h, at the yard end; a yard wall strip, .18 h, single quad pair along the back line. The kit uses the parent house's matrix with the same L/D scale but its own h scale (stored in the matrix y = parent h x .55/.55), so 1 instance per house.
- **Mid kit**: the same, pre-tiled 5 times along x (each 1/5 of L) with jitter baked into 3 geometry variants, chosen by wedge index.
- Tris: near ~26 x 961 = 25k; mid ~110 x 498 = 55k. That is too much for the mid band, so give the mid kit only 3 wings per run (~70 tris) → 35k. Total ~60k tris.
- Calls: 2 bands x 8 wedges, ≤ 8 visible.

**b. Yard ground**
- In the ground canvas, before the roads, fill each house's back-yard rectangle (depth 5 m behind the row) with `rgb(80,0,0)`, and the court voids found in (c) with `rgb(150,0,0)`.
- The `lighter` compositing keeps the roads at 255. The ground shader already mixes snow → road by `m.r`, so the yards become trodden, sooty grey and the bright snow gaps disappear.
- 0 cost.

**c. Infill courts**
- After `placeRows`, scan the occupancy grid for free cells farther than 30 m from any street but inside the town (BFS clusters of ≥ 12 cells).
- Drop 1-3 small 2-storey "court cottages" (5 x 4 m, types 0/2) per cluster, rotated randomly 0/90 deg relative to the nearest patch. This creates the back-to-back courts.
- Cap at 700 instances, into the near/mid lists.
- ~45 tris each → +31k.

**d. Street walls**
- Optional: raise `placeRows`'s gap probabilities' use (`rnd() < .06` gaps) only for the far band, so the near/mid rows read continuous.
- This must not consume new `rnd()` calls: gate it with `rnd2`.

Verify:
- op7.5: no bright white strips between rows. The snow reads only on roofs and the streets. Yards are visible as dark grey slots with wing roofs.
- rv_SW: the near detached boxes now have back wings and walls joining them.

## 5. Life and clutter (rubric 6: 4 → 7)

All of these are 0 calls unless noted.

**a. Shopfronts**
- `aInst.w = 1` (now unused) for front-row (r = 0) houses on major streets. Store the front-face sign: front is local +z.
- HOUSE_FS kind 0, `vWall.y < 3.2` and front: a lit shop window band (`cvr` 0.15-0.85 of each 2.7 m bay, warm `vec3(1.1, .7, .3)·.9`, some blue/red glass by `h21`), plus a dark fascia at 3.2-3.6 m.
- Whitechapel High St reads as Booth's red shop street from the opening.

**b. Moving lanterns (cabs, carts, costers)**
- 90 extra lamp points along the major streets (the same `csLamps` geometry) with new attributes `aV` (vec3: the street tangent x speed 1.2-3 m/s) and `aSpan` (float, 40-120 m).
- LAMP_VS: `p = position + aV * ((fract(uTime*|aV|/aSpan + seed) - .5) * aSpan / |aV|)`. The static lamps have `aV = 0`.
- Size 1.0, warm. This is "carts with lanterns" at night.

**c. Market glow**
- 25 big soft points (aS 30-45, colour (.16, .08, .025)) at y 5 along Whitechapel Rd (z ≈ -160, x -200…200) and in a cluster at Spitalfields market (around x -330, z -150, near Christ Church).
- LAMP_VS clamp: `ps = clamp(px, 2.4, aS > 10. ? 260. : 26.)`, with alpha x .35 for the big ones.
- Verify that the additive glow doesn't band (the dither is in outC for the meshes; add `h21` jitter to the alpha).

**d. Railway viaduct + lit train** (London & Blackwall Rly type; period-correct)
- Path: a straight line from (-420, 160) to (520, 95), crossing the main road ~130 m S of the roof. Skip bays where `inEx()` is true.
- Merged into LM: per 9 m bay, 2 piers (1.6 x 1.6 x 10 m) plus a deck slab (9 x 8 x 1.6 m at 10-11.6 m) plus a parapet strip, all in brick `0x4a3a32`. The arch openings are the gaps between the piers; under each deck add a thin 3-box stepped soffit for the curve.
- ~100 bays x 40 tris = 4k tris.
- `reserve()` a 12 m corridor before `placeRows` so houses stop at the arches (the arches double as "roofed passages").
- Train: a separate Mesh (landMat, 1 call): an engine + 4 carriages (boxes) with `aEm` 0.9 window strips and a lamp point pair on the front.
- `api.update` moves it along the line (period 70 s, visible only when `city.group.visible`). One loco smoke puff stream: 6 puffs whose `aC` is updated via a uniform offset, or just skip the smoke.
- +1 call, +0.2k tris.

**e. Washing lines**
- In the near kit: one line quad pair across the yard (kind 6: frozen pale cloth patches drawn procedurally, discarded between them), 4 tris per house.
- Visible from the opening glide (22-30 m) and in the roof SW near rows.
- +4k tris.

Verify:
- op7.5/op9.5: a lit shop band along the main roads, lanterns moving between two shots taken 1 s apart, an orange haze over Whitechapel Rd.
- rv_S: a train of warm window dots crossing over the roofs, on arches.

## 6. Winter and period touches (rubric 7: 6 → 8, rubric 8: 4 → 7)

**a. Ledge and sill snow** (HOUSE_FS kind 0/1)
- A thin bright band under each window cell (`f.y` .27-.30, fwidth AA) and on the parapet coping (top 3% of the wall when `aShape.z > 0`).
- Fade it to the average with distance, the same way as the windows.
- 0 cost.

**b. Soot streaks**
- Strengthen the existing eave soot below each stack position: `vn` in x around the stack x.
- 0 cost.

**c. Warehouses with hoists**
- Type-4 rows along Wapping Wall, plus the 2-3 rows behind them: fl 5-6.
- The front wall gets a vertical loading-door stripe (dark doors, lit lowest), with `aInst.w = 2`.
- Add a jib per warehouse to the near/mid "kit" as an extra block, only for `aInst.w == 2`, using a separate variant geometry (`kitWare`, 1 more mesh per wedge in the S arc only).
- ~30 tris x ~120.

**d. St Katharine / London Docks masts**: keep the ships. Add 12 more masts (CYL(5)) behind the warehouses at SSE (bearing 160-200, d 420-500).

Verify:
- rv_S: white sills dotting the near facades and a row of tall dark warehouses with door stripes and jibs on the river side.

---

## Order of work and expected scores

| Step | Items | Δ tris (drawn, worst view) | Δ calls (worst) | Expected after |
|---|---|---|---|---|
| 1 | P0 sector + wedge hide | -40k | +10 | (enabler) |
| 2 | §1 landmarks | +2k | 0 | Landmarks 7 |
| 3 | §2 roof morph + cross-gables | +20k | 0 | Roofline 7, Shape 5 |
| 4 | §3 pots, smoke, haze | +15k | 0 | Chimney 7, Winter 7 |
| 5 | §4 kits, yards, courts | +35k | +6 | Density 7, Shape 6 |
| 6 | §5 shopfronts, lanterns, glow, viaduct, train | +4k | +1 | Life 7, Period 6 |
| 7 | §6 ledges, warehouses, masts | +3k | +2 | Winter 8, Period 7 |

Projected:
- **Roof WNW**: ~478 - 45 + 25 ≈ 458k tris, ~300 calls.
- **Roof S**: ≈ 347 - 40 + 70 ≈ 377k, ~175 calls.
- **Opening peak**: re-measure. The city is fully in frustum while it looks down, so add ≈ +110k to the brief's 468k peak only if that peak frame sees the whole city. If it does, cap it with the far-band LOD below.

Fallback if the opening peak > 495k:
- Draw the far band (> 440 m) with the old 14-tri box (no pots/kits) and drop the mid kit when the camera y > 60 (an `updateZones` toggle; the mid kits are invisible at that height).
- Or set `im.count` to 0 for the kit meshes whose wedge-distance to the camera is > 350 m.

## Acceptance checks (each round)

1. `npx vite build` OK. 0 console errors.
2. `renderer.info.programs.length === 556` in ready / opening (0.5 s steps) / play / roof (all wedges) / inside, at low, medium and high.
3. Medium:
   - roof max over S, SE, SW, E, N, W, WNW and the path: ≤ 450 calls, ≤ 500k tris;
   - opening in 0.25 s steps: the same limits;
   - ext_lane / ext_far / parlour / kitchen unchanged (the city is hidden below y 5).
4. No `castShadow` on any city object. No light added or changed. No new asset files.
5. Shots: `r1_after_{op5, op7.5, op9.5, roofS, roofE, roofSE, roofSW, roofWNW (-2.05), roofW}`, scored against the rubric beside the before set.
