# Far town, round 2: design blueprint

Target files:
- `src/cityscape.js`: almost everything.
- `src/snow.js` + one line in `src/main.js`: budget item B6 only.

Base: branch `claude/opening` @ b11ebdd.

Inputs:
- the "Round 2 goal update" in `goal.md`;
- the two round 1 scores, Opus 5.0 and Sonnet 5.5;
- the `r1_after_*` shots;
- a fresh per-object triangle breakdown (below).

Hard limits, unchanged:
- Programs stay at 556 in every state and quality. No new material objects; shader source edits to the 6 existing city materials are allowed, because they compile at prewarm.
- Medium: ≤ 450 calls and ≤ 500k triangles in the opening (0.25 s steps) and on the roof in every direction.
- No light changes, no shadows on the town, no window silhouettes.
- Street views stay byte-identical. The city hides below y 5, and B6 only acts while `city.group.visible`.

---

## 0. Measured baseline (medium, b11ebdd)

Script: `scratchpad/farcity/breakdown.cjs` (port 5201). It patches `renderer.renderBufferDirect` and sums calls and triangles per object.

| Frame | Total | Built map | City | City by mesh |
|---|---|---|---|---|
| **op10 (peak)** | 288 / **490.8k** | 251 / 385.5k | 105.2k | near 37.5, marks 26.0, mid 14.8, cot 12.3, far 10.6, smoke 2.4 |
| op9.5 | 149 / 251.1k | 153.8k | 97k | |
| roof path0 WNW (roofT 0) | 322 / **473.2k** | 408.5k | 64.7k | marks 26.0, mid 16.1, far 10.1, near 8.2 |
| roof ridge WNW | 304 / 464.9k | 396.9k | 68k | marks 26.0, mid 16.1, near 11.5, far 10.1 |
| roof ridge N | 257 / 447.7k | 386.9k | 61k | marks 26.0, mid 12.1, far 10.6, near 7.0 |
| roof ridge S | 167 / 329.5k | 264.8k | 65k | |

Key findings:

1. **The city draws only 61 to 105k triangles in any worst frame.** Freeing 80k from the city alone would mean deleting it. The plan therefore pairs city cuts (about 30 to 40k) with one map-side lever that only acts while the town shows (B6).
2. **`snowDust` costs 64.7k triangles in op10 and on the roof.** These are the merged ledge dustings from `snow.js`: `snowDust` 24.1k, `market/snowDust` 10.6k, `alleyS` 6.8k, `roadEnd` 6.1k, `alleyN` 4.6k, `stn` 4.5k, `road1`/`road2` 3.6k each, `road3` 0.8k. Ridges are built in 0.2 m columns with 6 tris per column. From 12 to 150 m up, most of that is sub-pixel.
3. **`csMarks` is a single uncullable mesh (26k), paid in every direction.** About 10.3k of it is the 6 gasholders (120 boxes each). Ships are ~5k, and the viaduct (5 boxes per bay) is ~5.5k.
4. Map-side extras seen on the roof only:
   - `interior/houseRoot`: 13 calls / 7.2k at roof path0;
   - the viewmodel: 5 calls / 12.2k.

---

## 1. Triangle budget plan: frees ≥ 80k in every worst frame

All figures are k triangles drawn per frame. "est." means not yet measured; the implementer measures each lever with `breakdown.cjs` before adding any content.

| Lever | op10 | path0 WNW | ridge WNW | ridge N | ridge S |
|---|---|---|---|---|---|
| B1 marks: sector split + LOD | −17 | −23 | −23 | −24 | −12 |
| B2 far ring: low-poly <700 m, painted ground + skyline strip beyond | −6.8 | −6.5 | −6.5 | −6.8 | −2.5 |
| B3 near/cot: 2 radial rings per wedge | −8.6 est. | 0 | 0 | 0 | −2 |
| B4 house geometry trims | −2.5 | −0.5 | −1 | −0.5 | −1.5 |
| B5 smoke rebuild (P1) | −1 | −1 | −1 | −1 | −1 |
| B6 snowDust distance twin (only while the town shows) | −44 | −44 | −44 | −44 | −44 |
| B8 ridge hide adds mid/far/cot in wedges N, NE | 0 | 0 | 0 | −11 | 0 |
| **Freed** | **≈ 80** | **≈ 76 (+7 with B7)** | **≈ 76** | **≈ 88** | **≈ 63** |
| Content spend (section 3) | +16 | +6 | +6 | +3 | +14 |
| **Projected total** | **≈ 427k** | **≈ 403k** | **≈ 395k** | **≈ 363k** | **≈ 281k** |

Rule: no content item lands until the freed figure is measured. Keep ≥ 25k headroom in op10 and path0 WNW.

### B1. Landmarks split into 4 frustum-culled meshes, plus LOD

- **Split:** build 4 `Merge`s instead of 1, all on landMat (same material: no program).
  - `csMarksW`: St Paul's, Christ Church, the 3 western spires, the western factories.
  - `csMarksS`: Tower Bridge, ships, dock masts, the dock holders, the schools, the viaduct.
  - `csMarksE`: the Stepney gasholders, eastern factories, Bow.
  - `csMarksN`: the rest.
- Each mesh is frustum culled with `computeBoundingSphere()`. Calls go +3 built and about +1 drawn.
- **Gasholders:**
  - Columns become open 3-sided prisms (`CYL(3)` without caps, 6 tris).
  - The 3 ring girders become `TorusGeometry(r, .6, 3, 24)`.
  - Drop the per-bay diagonal braces. At 480 m they are 1 px and alias.
  - Add the snow-capped bell (see P2d).
  - Result: ~1.0k per holder instead of ~1.7k. Saves ~4.4k built.
- **Viaduct:** a painted arcade instead of 5 boxes per bay (P2f). ~10 tris per bay instead of ~60, saving ~5k built.
- **Ships:** 38 → 26 ships.
  - Masts become open `CYL(3)`.
  - Drop the lower yard.
  - Saves ~2.5k.
- Verify: `stats.markTris` drops from 26.0k to ≤ 14k. In op10, `csMarksE` and `csMarksW` are not drawn (breakdown shows 0).

### B2. Far ring: low-poly houses inside 700 m; painted ground and a skyline strip beyond

1. **Far-lite geometry** for far houses 440 to 700 m from C0:
   - walls (8 tris), a 2-quad gable roof straight from eave to ridge with no break row (4), and 1 triangle per gable end (2): 14 tris instead of 22;
   - a second `houseGeometry` flag `lite`;
   - the VS morph needs no change: use rows 0, 2 and 4 only.
2. **Far houses beyond 700 m are not instanced.** They are still placed, so the `rnd` order and occupancy are unchanged; they are only skipped in `mkInst`. That is ~480 instances, saving 10.6k built.
3. **Painted roof field in GROUND_FS** (0 calls, 0 tris), when `d(C0) > 700`, `m.r < .25`, there is no river, and the point is inside `R_TOWN`:
   - draw roofs on a 6 x 8 m cell grid rotated by `vn(vW.xz*.002)*PI` (a slow patch drift);
   - cells have 1 m dark gaps, a ridge line along the cell long axis, and snow on the moon-side half with `vn` break-up;
   - 5% of cells get a 1 px warm window speck on the street-facing edge, through `fwidth` coverage;
   - the existing streets (red channel) stay as they are, so the painted field continues the real network;
   - beyond the canvas (`d(C0) > 1200`, up to 1700), add procedural streets every 60 to 90 m on the same rotated grid;
   - match the seam: tune `uPaintK` so the mean luminance of a 40 x 20 px crop either side of the 700 m line differs by ≤ 8% in op5 and op7.5.
4. **Skyline strip** `csSkyline`, landMat, 1 call:
   - a vertical inward-facing ring at r = 980 m around C0, plus a second arc at r = 1450 m from bearing 230° to 300° (the City behind St Paul's);
   - 6 m segments; the top vertex height is 8 to 16 m from `rnd2`; every ~4th segment gets a 1.5 m chimney notch, 3 tris per segment, ~3.9k tris built, about 1.3k drawn;
   - LAND_FS gets mode `aLm.z = 4` (the `aLm` attribute becomes vec3; see the shader notes in section 4):
     - window specks on a 2.7 x 3.05 m hash grid, 4% lit;
     - a 0.6 m snow line at the top;
     - fog scale 0.8.
   - It gives the 12 m views a continuous jagged horizon, and gives St Paul's a base to stand on.

Verify:
- op5/op7.5: no visible ring seam at 700 m (judge crop at 2x). The horizon is continuous to St Paul's.
- `stats.far` shows the instanced count, about 280.

### B3. Tighter wedge culling: near and cot get 2 radial rings

- Split each near and cot wedge list at 90 m from ROOF_EYE (inner and outer), so a wedge's bounding sphere is no longer half the town.
- In op10 the camera is at (−30, 22, −50) looking south, so the outer rings of N, NW and NE drop out of the frustum (est. −8.6k).
- Calls: about +16 built and +4 drawn.
- `setRoofHide` applies to both rings.
- Verify: op10 breakdown, near + cot ≤ 41k (now 49.8k).

### B4. House geometry trims (0 calls)

- The hipped variants no longer carry the 6 degenerate gable-fan triangles.
- **Mid-terrace near variant:** no end walls and no gable fans (−10 tris). Use it when both neighbours in the row are within 0.4 m and are not lower than the house. Record `left`/`right` at placement in `placeRows`, using the previous `rec` of the same run.
  - Expected ~55% of non-hipped near houses: −4k built.
- Verify: `stats.tris` before/after, and the roof SW/SE pixel diff on terrace ends.

### B5. Smoke

See P1. 160 domestic columns x 5 puffs; the flat caps are removed.

### B6. snowDust distance twin (map-side, only while the town shows; street views untouched)

- In `snow.js` `ridge()`, build a second, coarse index/position set alongside the full one, at `step * 4`. Keep the same `off` and the same single `rnd()` call, so the layout and the rest of the seeded sequence are identical.
- `place()` transforms both. `flush()` returns the full mesh and attaches `mesh.userData.lod`: a second Mesh with the **same `snowMat`** (same program), added to the scene with `visible = false`.
- **Keep full detail near the roof.** A ridge whose centre lies within 30 m of the roof path (x −6…10, z −2…14) or of ROOF_EYE goes into the coarse twin at full resolution, so the parapet and stack ledges the player sees at 1 to 5 m keep their raggedness.
- `main.js` `updateZones`, right after `city.group.visible = cityOn`:

  ```js
  const lod = cityOn && (G.state === 'roof' || camera.position.y > 12);
  for (const m of snowDusts) { m.visible = !lod; m.userData.lod.visible = lod; }
  ```

  The opening descent below y 12 uses the full mesh, so the street-level glide is unchanged.
- Cost: 0 calls (one of the pair is drawn), +~20% memory for that geometry, −44k est.
- Verify:
  - log `snowDustTris` full vs twin;
  - roof WNW/W/SW pixel diff vs before ≤ 0.5% of pixels outside the frame centre's 200 px;
  - ext_lane / ext_far / play start byte-identical;
  - programs 556.

### B7 (optional). `interior` on the roof

- `interior.visible = false` while `G.state === 'roof'` and `G.roofT > 0` (7.2k, 13 calls at path0).
- Only if a pixel diff of the 7 roof shots shows 0 changed pixels. The interior may show through the front windows on the path; drop the item if it does.

### B8. Ridge hide extends to mid, far and cot in N/NE

- On the ridge (`G.roofT ≥ 8.9`), wedges 0 and 1 also hide Mid/Far/Cot (ridge N shows nothing of them, per r1).
- Verify: roof N pixel diff ≤ 0.3%, −11k.

### Fallbacks, if a measured lever under-delivers

| ID | Fallback | Effect |
|---|---|---|
| F1 | Kits (P4) only in wedges S/SE/SW/E | −5k op10 |
| F2 | Pot cards only on near houses < 150 m from the ridge | −3k op10 |
| F3 | During opening t 9.6 to 10.6 only, hide `snowDust` meshes entirely while y > 18 (no ledges read from there) | further −20k op10 |
| F4 | Last resort: shrink the opening's `CINE_R` from 58 to 46 for t 9.8 to 10.4 | map-side; check for pop-in at 0.1 s steps |

---

## 2. Shot protocol (same list as r1, made reproducible)

- **Script:** copy `scratchpad/farcity/shot_r1c.cjs` to `shot_r2.cjs`. Same port (5201), `?debug&nolock&q=medium`, 960x540, DPR 1, the same 10 views:
  - opening `op5`, `op7.5`, `op9.5` (`opening.paused = true; opening.t = …`);
  - roof `S` 0, `E` π/2, `N` π, `WNW` −2.05, `W` −π/2, `SW` −π/4, `SE` π/4, at `G.roofT = 9.5`, `G.lookPitch = −0.02`.
- **New debug hook (commit first):** `city.freeze = t | null`.
  - While set, `api.update` uses `t` for `U.uTime` and the train clock, so smoke phase, lanterns and the train sit at fixed spots.
  - The shots use `freeze = 41.0`, the train time that puts it on bays visible in roof S/SE and op7.5. The implementer picks the exact value and records it in `round2_impl.md`.
- **Order:** shoot `r2_before_*` with the hook on b11ebdd + hook only (replaces `r1_after` as the before set; fixes Opus A6 framing drift). Then `r2_after_*`.
- **Budget:**
  - `sweep.cjs medium` (opening 0.25 s, roof 4 t x 7 yaw), plus `low` and `high` for programs;
  - `breakdown.cjs` for op10, path0 WNW, ridge WNW/N/S.

---

## 3. Visual items, in priority order

Rubric targets: from 5.0/5.5 to ≥ 7.

### P1. Smoke: thin dark columns into one low smog layer (rubric 3; unblocks the roof E gasholders)

**Technique.**

`SMOKE_VS`, domestic branch (`aP.x < 0`):
- Delete the `sp` flatten and the widening (`1. + 2.4 * sp`).
- Columns:
  - size 0.7 to 1.3 m growing to x1.8;
  - rise 7 to 13 m from `aP.w` (per column);
  - lean = (0.05 to 0.15) x rise toward +x/+z, per column, from `fract(aP.w * 31.)`;
  - a slight sinuous `sin(ph*5 + seed)` x 0.6 m offset.
- `al = sin(ph*PI) * .55 * (1. - smoothstep(.6, 1., ph))`, so each column fades out as it enters the layer instead of capping.

`SMOKE_FS`:
- Base colour `vec3(.022, .019, .017)`.
- The warm underlight `vec3(.05, .026, .01) * (1. - smoothstep(4., 12., vW.y - GY))` lights only the lowest puffs near the street.
- Above roof height, mix 35% toward `fogC(vW) * .55`, so smoke is **darker than the sky**, never lit.
- Alpha x 0.8.

Factory smoke:
- the same colours;
- puff size x 0.75;
- 7 → 5 puffs.

Count:
- 160 domestic columns x 5 puffs (was 260 x 4), 1.3k tris;
- 70% in the S/SE/SW wedges at 40 to 330 m;
- **none at bearings 85 to 130 deg beyond 120 m** (the gasholder window);
- the size, phase and speed jitter ranges double, so no two columns match.

**The layer** (0 tris), in two shader terms:
- *DOME_FS* (the sky never got `hazeT`):

  ```glsl
  L = clamp((24. - cam.y) / max(d.y, .02), 0., 1500.) * step(cam.y, 24.);
  tau = uInv * 1.4 * L * (.75 + .5 * vn(vec2(atan(d.x, d.z) * 9., uTime * .02)));
  col = mix(col, vec3(.017, .014, .012) + uWarm * .6, 1. - exp(-tau));
  ```

  - This gives a dark brown band lying on the skyline from the 12 m roof, densest at the horizon and fading by ~6 deg.
  - For a camera above the layer (the opening), use `d.y < 0` with path `(cam.y - 24.) / -d.y`, so the layer reads as a lid over the town.
- *COMMON hazeT*:
  - centre 22 → 18 m, thickness 90 → 60;
  - `uInv` 0.0016 → 0.0024;
  - colour `vec3(.019, .015, .013)` → `vec3(.016, .013, .011)`, so op7.5 shows a brown sheet at roof level.

**Cost.** 0 calls, −1k tris.

**Verify.**
- In roof S/SE/SW/E (frozen t): **0 flat-topped discs**, ≥ 12 distinct thin columns, and a continuous dark band above the skyline across the full frame width.
- Mean RGB of smoke pixels (probe 10 points above y = 200) is below the mean of the sky 20 px beside them.
- Roof E: the gasholder rectangle (x 540 to 680, y 200 to 260) has smoke alpha < 0.15 (judge crop).

### P2. Landmarks at true proportions and bearings, readable from 12 m (rubric 4, 5, 8)

Apparent sizes are checked from the ridge eye (1.9, 10.1, 5.5). The roof W view gives ~7.8 px per deg (measured: Christ Church at 287 deg sits at x 612).

**a. St Paul's: real dimensions, moved out to 1500 m.**
- Bearing 258 deg: **x ≈ −1465, z ≈ 317**. In roof W this lands in the stack gap at x 350 to 420. It is within camera far 1700 from every opening and roof camera; check op0 at (60, 150, 40), 1550 m.
- Remove the `reserve(ST_PAUL…)` in town, so houses fill that ground. The layout shifts locally; `rnd` order is unchanged.
- Stack, in metres:
  - nave + choir: 158 x 30 x 34;
  - transept: 38 x 30 x 76;
  - west front portico: 2 tiers of 8 columns, CYL(6), 10 m each, with a pediment at 34 m;
  - west towers: 9 x 9 to 50 m, plus open lantern stages to 67 m (2 stages + cupola);
  - drum: 30 → 50 m, peristyle 43 m dia (24 columns as one 24-sided `CYL` shell with dark slots painted via mode `aLm.z = 5`: vertical stripes);
  - attic: 50 → 55 m;
  - dome lathe: 34 m dia, 55 → 85 m;
  - lantern: 85 → 106 m;
  - ball and cross: to 111 m.
- **No floodlight:** `em` 0 on the dome and drum. Delete the 6 floodlight lamp points. The body gets `em −.04` on the lowest 12 m only (gas glow from the City streets). Dome lead `0x8a93a2`, `fog .25`, so the snow on the dome crown (N.y > .55 snow in LAND_FS) is the pale read.
- Size from the ridge: top (111 − 10)/1465 = 3.9 deg ≈ 31 px; dome 2.1 deg tall x 1.3 deg wide.
- ~2.0k tris.

**b. Christ Church: 64 m, re-aimed into the open WNW gap.**
- Bearing 282 deg, 430 m: **x ≈ −419, z ≈ −80**.
  - True is 287 deg. In roof WNW the 287 line sits behind the near stack (x 390 to 480), and in roof W behind the stacks at x 555 to 720. At 282 deg it lands in the WNW gap at x 345 to 390.
  - Optional: tune ±2 deg by probe so the spire axis is ≥ 10 px from both stacks.
- Height 72 → 64 m:
  - tower stage 1 to 26 m, belfry 26 → 36 m;
  - octagonal broach `ConeGeometry(4.2, 26, 8)` 36 → 62 m, with the vane to 64 m.
- Colour: keep the palest stone `0xa49f95`, `fog .4`, no floodlight (`em −.06`, lower 20 m).
- Read: (64 − 10)/430 = 7.2 deg ≈ 56 px. That is ~50 px above the parapets and **1.8x the St Paul's height** in the same view: rubric anchor met.

**c. Tower Bridge 1888: piers, open steel frames, timber scaffold, derricks.**
- Per tower:
  - pier 26 x 8 x 32 at the river;
  - masonry stub to 18 m;
  - then an **open frame** to 62 m:
    - 4 corner columns, 2.4 m square (≥ 2 px at 700 m);
    - girders 2 m deep at 28/40/52/62 m;
    - one X brace (1.6 m) per bay on the 2 faces toward the ridge;
  - timber scaffold only to 40 m: 5 poles per face at 1.2 m plus ledgers every 8 m, colour `0x6e5f48`;
  - 2 derricks: mast 1.4 m x 28 m, jib 22 m at +25 deg, a brazier box `em 1.2`, and lamp points size 5.
- Drop the solid shaft and the solid steel box: those were the "flat pale boxes".
- ~1.2k tris per tower.
- Read in roof SW (centre bearing 225 deg = TB): two ladder-like frames 82 m apart, (62 − 10)/690 → 4.3 deg ≈ 34 px, with lit derrick tips at ~50 px.

**d. Gasholders: wide drums with snow-capped bells, in a clear ESE window.**
- Keep the 3 at bearing ~104 deg. Raise the radii to 22/20/17 m, i.e. 44/40/34 m diameter, per the goal's 40 to 50 m.
- Guide frame:
  - two tiers: 24 columns (B1 prisms, 1.6 m) to H = 30 m and on to 42 m;
  - ring girders at 15/30/42 m.
- Bell:
  - raised to 0.8 H (winter evening, full of gas);
  - side `0x34383e`;
  - **dome crown** as a 24-seg spherical cap 2.5 m rise, which takes the LAND_FS snow and is pale;
  - lit rim `em .25` kept.
- Read in roof E: 3 overlapping drums ~70 px wide x 30 px tall. The pale snow ellipses are the cue. The lamp points at the base are kept.

**e. Board schools: taller, paler, unmistakable.**
- A London School Board "three-decker":
  - 42 x 16 m block to 20 m eaves;
  - pale yellow stock brick `0x8a7a62` (vs terrace `0x4a3b32`…) with stone bands;
  - 3 Queen Anne shaped gables to 28 m;
  - a steep slate roof (snowy) to 27 m;
  - a cupola bell turret to 36 m;
  - 2 tall stacks to 32 m;
  - tall stair windows, 2 of 5 lit.
- Move the nearest school (24, 242) to ~(40, 180), so it sits 175 m S of the ridge beside the main road.
- Read in roof S: (36 − 10)/175 = 8.5 deg ≈ 66 px. It is the tallest near mass on the left of the road vista. ~600 tris each.

**f. Viaduct: dark arcade with a kink, and a train you can see.**
- **Path:** 2 straight legs joined by a 12 deg kink at the main road, e.g. (−420, 160) → (−29, 128) → (520, 70). The train follows the polyline.
- **Painted arcade:** per 9 m bay, 2 side quads 0 to 11.6 m tall, plus the deck top, plus inner parapet faces. All carry mode `aLm.z = 2`; LAND_FS draws:
  - dark sooty brick `0x3a2c26`;
  - an elliptical arch opening `(u − 4.5)²/3.7² + y²/8.6² < 1` in near-black `vec3(.006)`;
  - a 0.5 m lighter voussoir ring;
  - 8% of arches warm-lit (railway-arch stables/workshops, `em .5` lower 3 m).
- Deck top and parapets use mode `aLm.z = 3` (**no snow**: sooty ballast), which kills the pale "runway" stroke.
- ~10 tris per bay, ~1k total.
- **Train:** the loco gets a smoke plume: 8 puffs in the smoke mesh, flagged `aP.x == 0`, offset by a new uniform `uTrainP` (vec3) set in `api.update`.
  - The window strips get `em .95 → 1.4`, `fog .9 → .6`.
  - It also gets a lamp-point pair at the front and a red rear lamp.

**Cost of P2 (net, built):**
- tris: St Paul's +0.7k, Christ Church 0, Tower Bridge +0.3k, gasholders −4.4k (B1), schools +1k, viaduct −4.5k, skyline (B2);
- calls 0;
- programs 0 (`aLm` vec2 → vec3 is a source edit).

**Verify** (frozen shots):
- roof W: St Paul's dome + lantern ≥ 25 px tall, between stacks, no box body visible above the parapet;
- roof WNW: Christ Church spire ≥ 45 px above the parapet, clear of both stacks;
- op9.5: the spire's screen height ≥ 1.4x St Paul's total;
- roof SW: two open frames with ≥ 3 visible girder bands each and 2 lit tips;
- roof E: 3 drums with pale crowns;
- roof S: the school's gables + cupola above the roofline;
- op5/op7.5: the viaduct reads as a dark band with an arch rhythm (≥ 10 dark arch shapes in a 2x crop), plus the lit train with a plume.

### P3. Near facades at 12 m: no more black cut-outs (Sonnet's top item; rubric 7, 5)

All changes go in HOUSE_FS. 0 tris, 0 calls.

**a. Snow bounce lift.**
- Add `col += alb * irr(vec3(0,1,0)) * uBounce * (1. - max(N.y, 0.)) * (.6 + .4 * (1. - smoothstep(0., 9., vW.y - GY)))` with `uBounce = 0.55`.
- Tune so a north-facing near wall's luminance is 8 to 12% of the lit snow street in roof S. Measure at 3 probe points (wall at x 150, y 380; street at x 470, y 470).
- Shadow sides stay darker than snow (the goal's rule).

**b. Brick and soot variety.**
- Faint coursing within 60 m: `vn(vWall.xy * vec2(3.5, 13.))` x 0.12, faded by `fwidth`.
- Per-house soot: `vInst.x`-seeded, 0 to 0.45 darkening, increasing upward.
- **Soot streaks** under each window head and down from the stack positions (x-bands, `vn` in y).
- 20% of near houses get a **stucco ground floor**, `0x8a8274` x tint, 0 to 3.3 m: the Booth pink/purple streets.

**c. Readable window grid.**
- Unlit panes `vec3(.028, .034, .05)`, a cold sky reflection, lighter than the wall.
- A 7%-of-cell light **sash frame** `vCol * 1.8`.
- A **stone lintel** band `0x7a7266` x 0.6 above each window, 0.25 m.
- 12% of cells bricked up (no window): breaks the grid.

**d. Sills that read as snow, not LED strips.**
- Per window only, x .29 to .73 (was .15 to .87).
- Height 0.06 of the cell.
- Brightness `.36 → .26` x `irr(up)`, i.e. lit like snow, not constant.
- Breakup `step(.45, vn(vWall.xy * 3.))`.
- On 60% of windows; faded to 0 by `avg`.
- Parapet coping snow gets the same `vn` breakup (coverage 55%).
- The **shopfront** (Sonnet: "pasted strips") becomes per-bay:
  - pilasters (dark 0.35 m between bays);
  - a glazing bar grid (2 x 3 panes);
  - a lit bay `on` 70%;
  - the fascia a lighter painted `vCol * 1.6`;
  - glow strength x 0.7.
- **Warehouse doors** (Sonnet: "texture error"): stacked loading doors 1.8 x 2.4 m centred per 6 m bay at every floor, with a lighter timber frame and a lit lowest door 15%. This replaces the full-height stripe.

**Verify.** In roof S/SW/SE crops:
- near facades show a brick tone (mean R > G > B, luminance 2 to 4x the r1 value);
- windows are visible as a grid with lintels;
- no continuous horizontal line longer than 2 windows;
- the judge question "do the near walls read as brick?" gets yes.

### P4. Back extensions, yard walls and privies (rubric 1, 5; skipped in r1)

**Technique.**
- **Kit InstancedMesh per wedge x ring:** houseMat, near band only, 1 instance per near house, the parent matrix.
- Geometry in unit-house space behind the back wall:
  - **outrigger wing**: x .1 to .45, z −.5 to −1.1, y 0 to .62, with a monopitch roof falling away (kind 2, `mph.y = −1` so the VS skips the morph); walls kind 0 with windows; 1 stack;
  - **privy**: .14 x .14 x .3 at the yard end;
  - **yard walls**: two 0.25-tall strips along the yard sides and back (kind 1, 2 faces).
  - Total 28 tris.
- Mirror half the instances: `aShape.w` sign flips x in the VS for the kit geometry only (`kind` stays). Wings then pair up against party walls (the notched plan).
- **Optional washing line:** in the same kit, 1 two-faced quad (kind 6) across the yard at 0.35 h; the FS draws 3 to 6 frozen pale cloth patches and discards between them. +4 tris.
- **Yards:** the yard fill `rgb(80,0,0)` → `rgb(150,0,0)`, so they read as sooty trodden ground between walls.

**Cost.**
- Built: 882 x 28 = 24.7k (+3.5k with washing).
- Drawn: op10 +9k, roof S/SE/SW +3 to 5k, roof N/W/WNW ~0 (ridge hide).
- Calls: +8 drawn max.
- F1 fallback halves it.

**Verify.**
- Roof SW: the left-hand near houses show back wings and walls joining them; there is no snow gap wider than 1 house depth between front rows.
- op9.5: notched block plans in the near field.

### P5. Roofline legibility and clean pots (rubric 2, 3)

All 0 tris unless noted.

**a. Per-house pitch scale.**
- `aShape.w` = rise multiplier 0.75 to 1.6 (`rnd2`), applied to `b`/`c`/`pk` in the VS.
- Cross-gables get 1.4 to 1.8.
- Broken ridges along every row. (`aShape.w` sign is reserved for the kit mirror; houses store a positive value.)

**b. Height jitter.**
- ±0.5 m per house within a row.
- In the S/SE/SW wedges, 1 in 6 near houses at 60 to 180 m from the ridge gets +1 storey. The goal says near roofs should break the skyline from 12 m.

**c. Model dwellings.**
- 3 tall blocks (Rothschild/Katharine Buildings type, 1885–87) as house records: L 40, D 12, h 17 (5 storeys), type 4 flat + parapet with snow coping, `lit .35`.
- At about (60, 120), (−80, 150) and (150, 90), checked with `rectFree` and moved in 10 m steps.
- +0.2k.

**d. Roof type mix.**
- Near M-roof share 25 → 10%. A parapet hides the V, so it read as a flat slab. Pitched becomes 50%.
- Cross-gables 16 → 30% in wedges 3 to 5.
- The mid band keeps mansards, with dormers lit at `vInst.y * 1.6`.

**e. Pot cards rewritten.**
- 2 to 4 pots per stack; width 0.34 to 0.42 of the slot.
- A flared rim, 1 px dark outline via `fwidth`.
- Snow cap at 12%.
- **Collapse to a solid pot row** when a slot is under 3 px (`fwidth(fi) > .33`), which ends the scribble noise.
- Cowls only 10%.

**Verify.**
- Roof S/SW: in the first 3 rows, ≥ 3 different ridge heights per row; ≥ 1 three-storey house and 1 model-dwelling block breaking the skyline.
- Pots read as 2 to 4 distinct shapes per stack in a 2x crop, with no single-pixel fragments.

### P6. Midground fill (rubric 1)

- Court cottages: the cap goes 380 → 650 and the band limit `MID_R − 80` → `MID_R + 60`.
- Beyond 300 m from the ridge they use the far-lite geometry.
- The mid band's `rnd() < .06` gap skip is unchanged (layout stream). Instead, a `rnd2` fill pass drops one far-lite house into any front-row gap > 6 m.
- Cost: +8k built, +3 to 4k drawn.
- Verify: op7.5 crop of the midground (y 300 to 420) has no bright snow strip longer than 40 px between rows.

### P7. Life polish (rubric 6)

- The train is visible in the frozen shots (P2f). Its plume rises into the layer.
- 20 more rolling lanterns on non-major streets within 300 m (size 0.9).
- 6 lit yard lamps at court entrances near the roof (static points, size 1.6).
- Snowy carts are not modelled (too small at 12 m).
- Verify: roof S/SE has ≥ 1 moving warm point in the street between two shots taken 1 s apart, unfrozen.

### P8. Winter read (rubric 7)

The work is covered by P3d (sill and coping breakup) and P1 (the dark layer).

Additions:
- Roof snow coverage near the stacks is reduced (heat melt: `cov *= smoothstep(.0, 1.2, distance to stack in m)`).
- Snow on south-facing slopes is 15% thinner.

Verify: the judge criterion 7 anchor says no continuous bright bars.

---

## 4. Implementation notes (shared)

- **`aLm` becomes vec3** (fog, em, mode). Mode values:

  | Mode | Use |
  |---|---|
  | 0 | normal |
  | 2 | arcade |
  | 3 | no snow |
  | 4 | skyline windows |
  | 5 | colonnade slots |

  `Merge.add(…, {mode})`. Use the same landMat object everywhere, edited before the first compile.
- **SMOKE sentinel values on `aP.x`:** `< 0` domestic, `== 0` train plume (uses `uTrainP`), `> 0` factory.
- **New uniforms go into `U`** before the materials are built: `uBounce`, `uPaintK`, `uTrainP`. That is a uniform-only change, so the program count is unchanged.
- **Kit mesh:** reuse the `mkInst` pattern. Bucket by wedge x ring, `frustumCulled = true`, `boundingSphere.radius += 14`.
- **Determinism:** all new randomness comes from `rnd2`, called after every existing `rnd2` use. The far-ring skip and the snow twin do not touch `rnd`/`seed`.
- **New stats:**
  - `stats.markTris` per group;
  - `stats.farInst`;
  - `stats.kitTris`;
  - `stats.snowDustTris {full, lod}`;
  - `stats.skylineTris`.

## 5. Order of work

| Step | Items | Gate |
|---|---|---|
| 1 | Freeze hook, then shoot `r2_before_*` | |
| 2 | B6, B1, B3, B8 (budget) | measure: op10 ≤ 415k, path0 WNW ≤ 400k, else apply F2/F3 |
| 3 | P1 smoke + layer | |
| 4 | P2 landmarks + B2 far ring | |
| 5 | P3 facades | |
| 6 | P4 kits | re-measure op10 |
| 7 | P5 roofline, P6 fill | |
| 8 | P7, P8 | |
| 9 | Acceptance (below), then `r2_after_*` | |

## 6. Acceptance

1. `npx vite build` passes, with 0 console errors.
2. Programs are 556 in ready, opening (0.25 s), play, roof (4 t x 7 yaw) and inside, at low, medium and high.
3. Medium budget:
   - opening max and roof max ≤ 450 calls and ≤ 500k tris, with **≥ 20k headroom** expected (op10 ≈ 427k);
   - record the `breakdown.cjs` rows for op10, path0 WNW and ridge WNW/N/S in `round2_impl.md`.
4. ext_lane / ext_far / parlour / kitchen / play-start pixels are byte-identical to before (the city is hidden; the B6 swap is gated on `cityOn`).
5. No `castShadow`, no light added or changed, no asset files.
6. 10 frozen shots, `r2_after_*`, scored by the judges against `r2_before_*`.

Expected scores:

| # | Criterion | Expected |
|---|---|---|
| 1 | Crowded density | 6.5 |
| 2 | Roofline variety | 6 |
| 3 | Chimney and smoke | 7 |
| 4 | Landmark prominence | 7 |
| 5 | Shape complexity | 6 |
| 6 | Life and clutter | 6 |
| 7 | Winter atmosphere | 7 |
| 8 | Period detail | 7 |
| | **Average** | **≈ 6.6** |
