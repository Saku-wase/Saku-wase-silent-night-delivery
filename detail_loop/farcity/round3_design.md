# Far town, round 3: design blueprint

Base: `claude/opening` @ 144d665 (no verifier commit at time of writing; re-check `git log origin/claude/opening` before starting).

Target files:
- `src/cityscape.js`: most items.
- `src/post.js`: item R1 only. Every change there is multiplied by `farKeep` (0 at street level), so street views stay byte-identical.
- `src/main.js`: item S1 (one line).
- `src/snow.js` + `src/exterior.js` + `src/roofsnow.js`: item R4 (the ridge stripe) only.

Inputs:
- the "Round 3 goal update" in `goal.md`;
- the two round 2 scores, Opus 5.5 and Sonnet 6.4;
- the `r2_after_*` shots (2x crops of roofSE/roofS facades);
- a fresh per-mesh breakdown run in this session (`scratchpad/farcity/bd3.cjs`, medium, 960x540).

Aim: ≥ 7.5 from both judges.

Hard limits, unchanged:
- **Programs** stay at 556. No new material objects; the second train reuses `landMat`. Shader source edits are allowed, because they compile at prewarm.
- **Medium budget:** ≤ 450 calls outside and ≤ 500k triangles, at every 0.25 s step of the opening and on the roof in every direction.
- **Lighting:** no light changes, no shadows on the town, no window silhouettes.
- **Street views** (ext_lane, ext_far, play start, parlour, kitchen) stay byte-identical.

---

## 0. Root causes found while designing (read first)

### 0a. The stipple, the crushed-black walls and the black "shadow slabs" share one cause: a post-pass contrast stretch

`post.js:69`:

```glsl
float fw = smoothstep(10.,30.,L) * ... * fk;
... y1 = min(max(mix(y1, (y1-.22)*8.+.22, fw), 0.), y0*1.5+.03);
```

This is an **x8 luminance stretch around 0.22** for every surface 10 to 30 m from the camera. It exists for the street views.

`fk` (`post.js:58`) only releases it beyond 40 to 110 m, through `farKeep`. So on the roof (eye 10.1 m), everything 10 to 30 m away, which is the near city rows and the snow streets, goes through the stretch:
- **Below luma ≈ 0.19 it goes to black.** That gives the crushed walls (roofSW, roofW) and the black slabs on the snow streets (roofSW lower left, the roofSE oval).
- **Near 0.22, any dither or noise is amplified x8.** That gives the stipple. The 2x crop of roofSE shows binary on/off pixels exactly inside the gas-glow zone of the lower storeys, where luma sits around 0.2.

This also means the round 2 `uBounce = 1.6` was tuned *against* the crush.

### 0b. The ridge stripe belongs to the player's own roof, not the city

The ruler-straight white line in roofE, W, WNW and SE is the built roof's ridge. Two things make it:
- `exterior.js:398` `SN.slab(XL, 0.2, …, RIDGE_Y + .13, …, {pad:true})`, a continuous 0.2 m snow pad along the whole ridge;
- the up-facing top facets of the 120 ridge-tile cylinders (`exterior.js:399`), which `roofsnow.js` covers fully.

### 0c. The root `snowDust` mesh is drawn twice in op10 and on the roof (24.1k free)

`main.js:126` hides the full mesh when the twin shows. But the root `snowDust` (the scene child flushed by `exterior.js:462`) is also a lane item, and the lane-culling loop (`main.js:114`) sets `it.o.visible = v` every frame, after the swap ran once.

Measured: op10 draws `snowDust 24.1k` **and** `snowDustLod 20.7k`. Every roof frame does the same.

### 0d. Why the train is never seen

Three causes:
1. At `freeze = 41` it is on the east leg (about x 180, z 100), behind near roofs in every roof shot and outside the op5/op7.5 frames.
2. Its windows are separate 1 x 1.1 m boxes, which go sub-pixel and drop out beyond ~300 m.
3. Its plume uses domestic smoke colours, so it is invisible against the dark sky.

### 0e. Why Christ Church is only ~30 px from the ridge

Its predicted size is 7.2° ≈ 56 px. But in roofWNW the near parapets and roofs hide everything below about +3.5° elevation, so only about 3.7° ≈ 29 px shows. That matches the judges.

Raising it to 80 m would break the period proportions. The fix is distance: it moves closer on the same bearing. Bearings do not change with distance, so it stays in the WNW stack gap.

---

## 1. Measured baseline (medium, 144d665, this session)

| Frame | Calls / tris | Notable rows |
|---|---|---|
| op9.75 | 194 / 231.1k | map `Mesh` 25 / 37.8k |
| **op10 (peak)** | **303 / 487.7k** | map `Mesh` 122 / 235.3k, `snowDust` 24.1k + `snowDustLod` 20.7k, city near outer 32.5k (7o 9.2, 6o 7.9, 0o 6.4, 1o 5.6, 5o 3.4), cot outer 23.5k, marks S 7.3 / E 7.2 / W 4.6, smoke 1.8, train 0.7 |
| op10.25 | 255 / 403.4k | |
| roof path0 WNW | 328 / 455.9k | the double snowDust, viewmodel 12.2k, `interior/houseRoot` 13 / 7.2k |
| roof ridge WNW | 305 / 439.5k | |
| roof ridge W | 283 / 439.6k | |
| roof ridge N | 257 / 419.0k | |

`stats`:
- near 881, far 732, cot 650, mid 471;
- markTris 20.2k;
- smokeStacks 160;
- snowDustTris 64.8k full / 30.8k twin.

---

## 2. Savings first (land and measure before any content)

| ID | Lever | Technique | op10 | path0 WNW | ridge views | Calls |
|---|---|---|---|---|---|---|
| **S1** | Fix the double snowDust | Run the twin swap **every frame after the lane loop**, not only on change: `for (const m of snowDusts) { if (_lodOn) m.visible = false; if (m.userData.lod) m.userData.lod.visible = _lodOn; }`. Alternatively give the lane loop `&& !(_lodOn && it.o.userData.lod)`. | **−24.1k** | **−24.1k** | **−24.1k** | −1 |
| S2 | Outer rings without pot cards | `houseGeometry(stacks, pots=false)` for the near and cot **outer** (`o`) ring meshes, which were split at 90 m in round 2. The cards collapse to a solid row at that range anyway (`fwidth(fi) > .33`). The rnd streams are untouched: only the geometry passed to `mkInst` changes. | −3 to −4k (est.: 8 tris x ~450 outer houses drawn) | ~−0.5k | ~−0.5k | 0 |
| S3 | Hide `interior` on the roof path | `interior.visible = false` while `G.state === 'roof'`. Keep it only if a pixel diff of the 7 roof shots plus path0 shows 0 changed pixels (round 2's B7). | 0 | −7.2k | 0 | −13 |

Gate: measure with `bd3.cjs`.
- **op10 must be ≤ 462k and path0 ≤ 432k before content lands.**
- If S1 measures less than 20k, stop and find the remaining visible full mesh (log `m.visible` for every `snowDusts` entry at op10).

Street safety: the S1 swap is already gated on `cityOn`, so street frames take the old path. S2 only affects city meshes.

---

## 3. Items in priority order

### R1. Post: release the near-field crush whenever the town shows (P0; fixes stipple, crushed walls, black slabs)

**Technique** (`post.js`):
- Line 69: change `…*fk` to `…*fk*(1.-farKeep)`. With the town fully shown, there is no x8 stretch at any distance.
- Line 73: change the `.92` sink to `mix(1., .92, fk*(1.-farKeep))`.
- Film grain (lines 115 and 123):
  - multiply both grain amplitudes by `(1.-.4*farKeep)`;
  - the town is now in the tone range where the grain shows, and the far rows need less of it.
- SSAO:
  - leave it on;
  - check in the crops that there is no new speckle. If there is, the AO term gets `*(1.-farKeep*smoothstep(15.,30.,z))`, so the 12 m roof keeps AO on the built roof only.

All terms are multiplied by `farKeep`, which is 0 on the street. Street views are byte-identical by construction.

**Retune after R1** (`cityscape.js`):
- `uBounce` 1.6 → about 0.8 (tune). Target: a north-facing near wall is **10 to 15%** of the lit snow-street luminance in roofS (wall about x 150 y 380, street about x 470 y 470). Shadow sides stay darker than snow.
- Cold ambient floor in HOUSE_FS for walls: `col = max(col, alb * vec3(.55,.62,.75) * irr(vec3(0.,1.,0.)) * .35)`. Grimshaw: darks lean green-grey, not black.

**Cost:** 0 calls, 0 tris.

**Verify:**
- roofSE crop (430..620, 380..540) and roofS crop (0..240, 380..540): the mean |pixel − 3x3 box blur| falls **≥ 60%** vs `r2_after`.
- Pixels with luma < 8/255 inside the near-facade crops of roofS, SW and SE cover **< 10%** (now about 50%).
- In roofSW and SE, no snow-street region darker than 0.5x the surrounding snow is larger than 40 x 15 px.
- ext_lane, ext_far and play start: byte-identical (`cmp`).

### R2. Smoke: visible brown-grey columns, a real smog band, no light pillars (rubric 3, 7)

**a. One smog colour for sky, haze and smoke** (COMMON). Add:

```glsl
vec3 smogC(vec3 d){ float h=length(d.xz); float w=clamp(-d.x/max(h,1e-3)*.5+.5,0.,1.);
  return vec3(.030,.022,.014) + uWarm*vec3(.55,.42,.26)*(.5+.5*w); }
```

Corton: brown-yellow, lit from below by the town.
- It must sit **lighter than the zenith** (about .008) and **darker than the lit horizon glow**.
- `fogC()` uses `smogC(dir)` instead of the constant `vec3(.016,.013,.011)`, so geometry sinks into the same colour as the sky band, with no seam.

**b. The band** (DOME_FS, replacing the current L-integral block, `cameraPosition.y < 24` branch):

```glsl
float az = atan(d.x, d.z);
float top = .046 + .016*vn(vec2(az*7., 3.)) + .008*vn(vec2(az*23., uTime*.01));   // 2.6° ± 1°, a ragged soft top
float band = 1. - smoothstep(top - .014, top + .010, e);
col = mix(col, smogC(d), .72*band);
col += smogC(d) * .25 * (1. - smoothstep(top, top + .05, e));   // a faint glow above the top: soft, not a hard line
```

- Opening (camera above 24 m): keep a lid. `hazeT`'s colour becomes `smogC`, and the centre stays at 18 m.
- `uInv` stays at 0.0024. Tune only the band alpha.

**c. Domestic columns** (`SMOKE_VS`/`SMOKE_FS`):

| | Change |
|---|---|
| Count | 160 x 5 → **220 columns x 6 puffs**. Pick 150 in S/SE/SW at 50 to 260 m from the eye (`rnd3`, after the existing draws). Keep the ESE gasholder gap and add a **±6° gap round the Christ Church bearing (282°)**. |
| Size | `sz = abs(aP.x)*(1.1 + 1.1*ph)` with `aP.x` 1.1 to 1.8 m. Columns read 6 to 12 px wide at 100 to 200 m. |
| Alpha | `al = sin(ph*π)*.9*(1. - smoothstep(.7,1.,ph))`. In the FS: `a = smoothstep(1., .3, r + (n-.5)*.55) * vA`, noise-eroded and soft-edged. The core reaches about 0.7 near the pot. |
| Colour | `col = mix(vec3(.028,.022,.018) + under, smogC(dir), smoothstep(1., 7., hAbovePot))`, where `under = vec3(.06,.03,.012)*(1. - smoothstep(0.,2.5,hAbovePot))`, a warm glow only just over the pot. Then `col = mix(col, fogC(vW), fg*.8)`. |

- Pass `hAbovePot` as a varying: `ph*rise`.
- The result is darker than the horizon glow and lighter than the zenith: a grey-brown thread in both places, with no hard edges.

**d. Factory columns** (the "light pillars"):
- Emit all 7 puffs per stack (the draws already exist).
- Size x 0.8.
- Add a lean of 0.25 x rise toward +x/+z.
- Lateral jitter `sin(ph*4 + seed)*2 m`.
- Same colour rule as domestic.
- **Hard cap:** `col = min(col, smogC(dir)*1.05)` after fog. A pillar can never be brighter than the band behind it. This removes the beige bars in roofW and WNW.
- Any factory whose plume falls within ±6° of 282° from the ridge leans away: flip the lean sign by bearing.

**Cost:** 0 calls, about +1.2k tris (1320 + 175 puffs vs 908).

**Verify** (frozen t = 41):
- Count distinct columns in roofS, SE and SW: **≥ 12** in total, each ≥ 4 px wide, with no flat tops.
- For 10 smoke probe points at y < 230: luminance below the horizon glow 20 px beside; for 5 points at y < 150: above the zenith 20 px beside.
- roofW/WNW: every factory-plume pixel has luma ≤ the band luma at the same x ± 30 px. There is no vertical edge with a step > 12/255 over > 30 px.
- **Smog band:** in roofS, SE, SW, E and W, rows 5 to 25 px above the local skyline have (R−B) ≥ +6/255 vs the rows 60 px above. The top edge is visible and ragged: luma step ≥ 4/255 across ±6 px of `top`, varying ≥ 6 px in y across the frame.
- op7.5: the far third of the town sits in a brown sheet, mean (R−B) ≥ +5/255 in the crop (0..960, 250..300).

### R3. Near facades: no stickers, no stripes, readable brick (rubric 5, 7, 8)

HOUSE_FS. 0 calls, 0 tris.

**a. Distance fade on every noise term.** Use `float fz(float f, vec2 p){ return 1. - smoothstep(.3, .7, max(fwidth(p.x), fwidth(p.y))*f); }` and replace each `vn(p*f)` that modulates albedo with `mix(.5, vn(p*f), fz(f, p))`:
- the sill mask `vn(vWall.xy*3.)`;
- the parapet `vn(…*2.5)`;
- the stack `vn(vWall.xy*3.)`;
- the roof `vn(vW.xz*2.5)` and `vn(vW.xz*1.4)`;
- GROUND_FS `vn(vW.xz*1.6)`;
- LAND_FS has none at that frequency.

R1 is the main stipple fix; this keeps it from coming back as aliasing at grazing angles.

**b. Window frames per house, not cream decals.** Replace `alb = mix(alb, vCol*1.8, frame)` with `alb = mix(alb, paint, frame*.8)`. `paint` is chosen by `h21(vec2(hs*61.,2.))`:

| Paint | Share | Colour |
|---|---|---|
| sooty black | 35% | `vec3(.012)` |
| dark green | 20% | `vec3(.018,.03,.02)` |
| brown | 20% | `vec3(.035,.022,.014)` |
| bare / weathered | 15% | `alb*1.15` |
| dull cream | 10% | `vec3(.075,.068,.055)` |

The result is ≤ 1.3x the wall luminance in all but the cream houses.

- **Lintel:** `mix(alb, alb*1.35 + vec3(.01), …)` (gauged brick or stone). 40% of houses (by `hs`) have none.
- **Sill snow:** only on floors ≥ 1, 25% of windows (`step(.75, h21(...))`), with the existing breakup. No sill snow on the ground floor.

**c. Lit panes: curtains, blinds, variety.** A per-cell state `st = h21(cell*3.1 + hs*41.)`:

| `st` | Pane | Emissive |
|---|---|---|
| < .30 | drawn curtain | `e *= .35`, warm red-brown `vec3(.9,.45,.2)` |
| .30–.50 | blind down to `f.y > .55` | upper pane `e *= .25`, lower full |
| .50–.65 | curtain gap | bright slit `abs(f.x-.51) < .06`, sides `e *= .2` |
| .65–.70 | candle / red glass | `vec3(1.,.35,.15)*.6` |
| .70–.73 | blue glass | `vec3(.45,.6,1.)*.5` |
| else | open gas light | unchanged |

- Unlit panes: reflection x `(.6 + .6*h21(cell))`, and 25% are dark-curtained `vec3(.012)`.
- All the above fade with `avg`, as now.

**d. Soft street pools instead of black slabs** (GROUND_FS):

```glsl
float dc = length(vW.xz - cameraPosition.xz);
vec3 road = mix(snow*.62*vec3(.95,.93,.9), vec3(.075,.07,.08)*(.8+.4*n), smoothstep(120., 420., dc));
```

- Near streets are grey trodden snow; far streets stay dark, so the network still reads from the opening.
- Lamp pools are unchanged.

**e. Vista walled off (Opus A10).** Near houses whose centre is within bearing 168 to 200° and < 130 m from the eye skip the "+1 storey" and get height jitter ≤ 0. Use the same `rnd3` draws, so the streams are unchanged. The road vista and the board school at (40, 180) open up in roofS.

**Verify:**
- roofS/SE/SW 2x crops: frame luma ≤ 1.3x wall in ≥ 80% of windows; ≥ 3 frame colours visible across the near houses; lit windows show ≥ 3 different patterns.
- No continuous bright horizontal line > 2 windows long.
- roofS: the school gables and turret are visible above the roofline.

### R4. The ridge stripe (Sonnet's worst artefact; map-side, roof and opening only)

**a. Snow pad, broken** (`snow.js` + `exterior.js:398`):
- `ridge()`'s `build(step, ik)` takes an opts object. Add `o.lodAlt`: the twin is built **at full step** with `{gaps: .5, gapF: 1.4}` merged in, and with `h` x 0.7. The part is marked `force = true`.
- `makeLod` uses `p.coarse` when `p.force || !keep(...)`.
- Call: `SN.slab(XL, .2, XC, RIDGE_Y + .13, RIDGE_Z, {pad:true, h:.022, step:.25, ry:0, lodAlt:{gaps:.5, gapF:1.4}})`.
- The full mesh is unchanged and is what street views draw. The twin, shown only while the town shows (roof, or y > 12), carries a broken pad: snow drifts with 0.5 to 2 m gaps of bare dark ridge tile.

**b. Tile tops melt** (`roofsnow.js`, inside the snow block):

```glsl
float rm = step(5., cameraPosition.y) * smoothstep(8.25, 8.40, vRW.y) * step(vRW.y, 8.75)
         * (1. - smoothstep(.12, .24, abs(vRW.z - 5.5)));
cov *= 1. - rm * (.85 - .6*step(.62, rsN(vec2(vRW.x*1.1, 4.))));   // warm ridge: dark tile, 35% patches of thin snow
```

- Use the `RIDGE_Y` and `RIDGE_Z` constants via string interpolation.
- From the street (camera y < 5), `rm = 0`, so the shader output is unchanged. The source edit compiles at prewarm, and the cache key is unchanged.

**Cost:** 0 calls, +~1k tris in the twin (pad at full step).

**Verify:**
- roofE/W/WNW/SE: no bright run along the ridge longer than 60 px. The ridge reads as dark tile with ≥ 4 snow patches.
- ext_lane, ext_far and play start: byte-identical.
- Programs: 556.

### R5. Landmarks from the 12 m roof (rubric 4, 8)

**a. Christ Church ≥ 45 px in roofWNW.**
- Move it to **310 m on bearing 282°**: `CHURCH = { x: -301, z: -59 }`. Probe first; if the reserve fails, use 300 to 330 m along the same bearing.
- Visible height: atan(53.9/310) = 9.9°, minus the ~3.5° parapet ≈ 50 px.
- Keep the 64 m stack and the colour.
- Contrast:
  - spire and tower `fog .4 → .28`;
  - the stone gets `em −.06` on the lower 26 m only;
  - R2's ±6° smoke gap keeps the air behind it clear.
- `rnd` order is unchanged; the only effect is a local re-layout from the moved reserve.
- Verify:
  - roofWNW: spire visible ≥ 45 px above the near roofline, ≥ 10 px clear of both stacks;
  - op9.5: the spire is ≥ 1.6x St Paul's height.

**b. St Paul's: bigger read, still smaller than the spire.**
- Stand it on **Ludgate Hill**: base y +15 m (true about 17 m above the Thames).
- Scale the whole stack x 1.15 (artistic).
- **Haze the body:**
  - nave, transepts and portico `fog .25 → .9`, colour `0x6f6c66`;
  - drum, dome and lantern keep `fog .25`;
  - the dome lead darkens to `0x4a5260`, so the silhouette is dark lead with the snow crown pale.
- Add a **City glow** behind it in DOME_FS:
  - `col += uWarm*.45*exp(-pow((az - azSP)/.06, 2.))*exp(-max(e,0.)*30.)`, with `azSP` passed as a const;
  - the dome then reads against light instead of dark.
- Verify:
  - roofW: dome + lantern visible ≥ 24 px tall and ≤ 0.6x the Christ Church height in the same frame;
  - op5/op7.5: no pale box body under the dome (body luma within 10% of the band behind it).

**c. Tower Bridge: dark silhouette, not a pale ghost.**
- Iron `0x4a4d52 → 0x1d2024` and timber `0x6e5f48 → 0x2e2820`, with `F.fog .45 → .3`, so they are darker than the band behind.
- Corner columns 2.4 → 3.6 m; girders 2 → 3 m deep; X-brace thickness 1.2 → 1.8 m (≥ 2 px at 690 m).
- Each derrick jib rises to about 75 m with its brazier.
- Add a **row of 6 lamp points** along each pier deck at 4 m (caisson-work lights, size 2.2). The frames then stand over a lit base on the river.
- Tris: +0 (same boxes, rescaled).
- Verify:
  - roofSW: two frames whose mean luma is ≥ 15% below the band 30 px beside them, ≥ 3 girder bands each, ≥ 6 lit points;
  - op5: still reads at the upper left.

**d. Gasholders: a circular column ring.**

From a 12 m eye the rings are edge-on, so roundness has to come from cues other than the outline:
1. **Columns 2.4 m wide** (prism scale .8 → 1.2). At 480 m they are 2 px wide and bunch toward both silhouette edges: the cosine spacing is the round cue.
2. **The upper tier stands free against the sky.** The bell drops to 0.62H, and the columns run to H = 42 m.
3. **Cylindrical shading on the bell**, LAND_FS mode 6: `col *= .35 + 1.1*pow(max(dot(N, normalize(vec3(-1.,0.,-.3))), 0.), .8)`. The side toward the town glow is lit and the far side dark, with a smooth gradient.
4. **A ring of 12 lamp points round the base**, replacing the 4, at r + 3 m and 4 m high. It reads as an ellipse of lights.
5. Torus girders `(r, .9, 3, 48)`, so the rings curve at the silhouette ends.

- Tris: +0.9k (torus segments).
- Verify:
  - roofE: each of the 3 Stepney holders shows ≥ 8 base lights on an ellipse, the column density at both ends is visibly ≥ 2x the centre, the bell shows a ≥ 25% left-right luma gradient, and there are no flat-topped box outlines;
  - op5: drums still read.

### R6. Train: a warm window row with a steam plume, visible in the frozen shots (rubric 6)

**a. Windows as a continuous strip** (`TRAIN` Merge):
- Replace each carriage's 12 window boxes per side with **one strip** `BOX(9, 1.1, .12)` in mode 7.
- LAND_FS mode 7 draws 6 panes per strip: `fract(u*6/9)`, panes at .15 to .85, frames dark, fading to a uniform 0.7 average via `fwidth`.
- Strips `em 2.2, fog .3`, so the bloom catches them.
- Front: a firebox box under the cab, `0xff7a20, em 2.0`.
- Saves about 0.3k tris per train.

**b. Lamp points that move with the train** (LAMP_VS, source edit plus uniforms):
- Add `uniform vec3 uTr1P, uTr1D, uTr2P, uTr2D;`.
- Points with `aSpan < 0.` sit at `P + D*position.x + vec3(0., position.y, 0.)`; `aV.x` selects train 1 or train 2.
- Each train gets 6 points:
  - 1 firebox, size 4, orange;
  - 4 carriage glows, size 2.6, warm;
  - 1 tail red.
- Points never go below 2.4 px, so the train reads at any range.
- 0 tris.

**c. A second train** (down line, phase +0.5):
- A second Mesh sharing the TRAIN geometry and `landMat` (+1 call, +0.4k).
- A second 8-puff plume selected by `aP.w = 1` and a new uniform `uTrainP2`.

**d. A steam plume, not coal smoke** (SMOKE_FS, `vTr` varying):
- Colour `vec3(.10,.095,.09)` mixed with the firebox underlight `vec3(.22,.10,.035)*(1. - ph*1.6)`.
- Alpha .7, 10 puffs, rising 12 m and trailing back along −D.
- It is paler than the domestic smoke and lit from below: Carmichael's trail of steam.

**e. Placement at the frozen time:**
- Add `TRAIN_PH` (s) to `tt` for train 1. Pick it by probe so that at `freeze = 41`, **train 1 is on the west leg inside both the op5 and op7.5 frames** (target x −300 to −140).
- Train 2 then sits on the east leg. Check that its plume and points show above the roofs in roofSE or roofS. Do not move the camera or the freeze value.

**Verify:**
- op5 and op7.5: a warm window row ≥ 12 px long with ≥ 4 distinct bright clusters on the viaduct, plus a pale plume blob above the engine.
- ≥ 1 roof shot shows the plume or points of a train.
- Unfrozen: the train moves.

---

## 4. Budget and call plan

| | op10 | path0 WNW | ridge WNW | ridge W | ridge N |
|---|---|---|---|---|---|
| Baseline | 487.7k / 303 | 455.9k / 328 | 439.5k / 305 | 439.6k / 283 | 419.0k / 257 |
| S1 | −24.1 | −24.1 | −24.1 | −24.1 | −24.1 |
| S2 | −3.5 | −0.5 | −0.5 | −0.5 | −0.3 |
| S3 | 0 | −7.2 (−13 calls) | 0 | 0 | 0 |
| R2 smoke | +1.2 | +1.2 | +1.2 | +1.2 | +1.2 |
| R4 ridge twin | +1.0 | +1.0 | +1.0 | +1.0 | +1.0 |
| R5 gasholders (E mesh) | +0.9 | +0.9 | +0.9 | +0.9 | +0.9 |
| R6 trains | +0.4 (+1 call) | +0.4 | +0.4 | +0.4 | +0.4 |
| **Projected** | **≈ 463.6k / 303** | **≈ 427.6k / 315** | **≈ 418.4k / 305** | **≈ 418.5k / 283** | **≈ 398.1k / 257** |

- Headroom is ≥ 36k triangles and ≥ 135 calls everywhere.
- R1 and R3 are shader-only (0 / 0).
- Fallback if op10 comes in above 475k: hide the map's root `snowDust` twin as well while `G.state === 'opening' && camera.position.y > 18` (round 2's F3, about −20k). No ledges read from there.

---

## 5. Shot and measurement protocol (same shot list)

- Copy `scratchpad/farcity/shot_r2.cjs` to `shot_r3.cjs`. Same port 5201, `?debug&nolock&q=medium`, 960x540, DPR 1, and the **same 10 views at `city.freeze = 41`**:
  - op5, op7.5, op9.5;
  - roof S, E, N, WNW, W, SW, SE at `roofT 9.5`, `lookPitch −0.02`.
- **Before set:** the existing `r2_after_*`, which were frozen with the same hook.
- **Metrics:** add `metrics_r3.py`, which prints every number in the Verify lines above from the PNGs: crop HF energy, black fraction, band (R−B), luma probes. The judges get the shots; `round3_impl.md` gets the numbers.
- **Budget:** `bd3.cjs` (op9.75/10/10.25, path0, ridge WNW/W/N) and `sweep.cjs medium` (opening at 0.25 s steps, roof 4 t x 7 yaw), plus `low`/`high` for programs.
- **Street:** shoot ext_lane, ext_far and play start before and after, then `cmp` them. Animated flakes make this flaky, so freeze `snow.update` time with `?debug` or compare 3 runs.

## 6. Order of work

| Step | Items | Gate |
|---|---|---|
| 1 | S1, S2, S3 | `bd3`: op10 ≤ 462k, path0 ≤ 432k |
| 2 | R1 (post) + the `uBounce` retune | street byte-identical; roofS/SW/SE black fraction < 10% |
| 3 | R4 ridge | street byte-identical |
| 4 | R2 smoke + band | |
| 5 | R5 landmarks | |
| 6 | R3 facades | |
| 7 | R6 trains | probe `TRAIN_PH` |
| 8 | Acceptance, then `r3_after_*` | |

## 7. Acceptance

1. `npx vite build` passes; 0 console errors.
2. Programs are 556 in ready, opening (0.25 s), play, roof (4 t x 7 yaw) and inside, at low, medium and high.
3. Medium: opening and roof max ≤ 450 calls and ≤ 500k tris. op10 is expected at about 464k.
4. Street and inside pixels are byte-identical (`farKeep` = 0, the swap is gated on `cityOn`, and `roofsnow` gates on `cameraPosition.y > 5`).
5. No `castShadow`, no light added or changed, no asset files, no window silhouettes.
6. 10 frozen shots, `r3_after_*`, plus the `metrics_r3.py` output in `round3_impl.md`.

Expected scores (both judges):

| # | Criterion | R2 Opus / Sonnet | R3 target | Driver |
|---|---|---|---|---|
| 1 | Density | 6 / 7 | 7 | R1 removes the black slab gaps; R3e opens the vista |
| 2 | Roofline | 5 / 6 | 6.5 | R4 kills the stripe; existing variety now readable without crush |
| 3 | Smoke | 5 / 6 | **8** | R2 |
| 4 | Landmarks | 6 / 7 | **8.5** | R5 |
| 5 | Shape | 5 / 6 | 7 | gasholder ring, TB members, train |
| 6 | Life | 5 / 6 | 7.5 | R6 trains, curtains and blinds |
| 7 | Winter | 6 / 7 | **8** | R1, R3a, R4 |
| 8 | Period | 6 / 6 | 8 | R3b, R5, R6 |
| | **Average** | 5.5 / 6.4 | **≈ 7.6** | |
