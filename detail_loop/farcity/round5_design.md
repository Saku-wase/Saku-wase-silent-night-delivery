# Far town, round 5: design blueprint

Base: `claude/opening` @ 472e17b. The opening rewrite is editing `src/opening.js`, `src/sleigh.js` and `main.js` at the same time, so this round edits **only `src/cityscape.js` and `src/post.js`**.

Inputs:
- goal.md "Round 5 update". The render is 960x540 at **9 px/deg**.
- round4 design and impl notes, and the judge scores (Opus 6.1, Sonnet 6.7).
- The `r4_after_*` shots.

Target: both judges score 7.5 or more.

## Hard limits

- **Programs:** 556 in every state. No new materials and no new `onBeforeCompile` keys. Everything here reuses `houseMat`, `landMat`, `lampMat`, `smokeMat`, the ground material and the post shader, so only shader *code* inside existing programs changes. Those programs compile at prewarm.
- **Lights:** no runtime light changes and no shadows. Light comes only from emissive surfaces and `addLamp` points.
- **Draw calls:** medium stays at **450 or fewer outdoors**. This round adds 0 calls.
- **Triangles:** the opening peak is 483.5k now, and the sleigh will add about 7k. This round therefore has to come in at **net -8k or better**: the opening peak must be **478k or less before the sleigh**, so it stays at 485k or less with it.
- **Street view:** unchanged. Everything here is in the far-town group, or gated by `farKeep`.
- **Window silhouettes:** none added.
- **API:** `createCityscape`, `api.update`, `setRoofHide`, `wedges`, `materials`, `freeze` and `stats` stay stable.

## What the pixels say (r4_after)

- **Smoke:** the stalks rise to the top of the frame. The `SMOKE_VS` domestic rise is 14 to 20 m, and the stem stays dark above the band.
- **Grain:** the op7.5 and op5 skies and the walls are stippled. The sources are:
  - the film grain on lines 118 and 125 of `post.js` (only reduced by x.4 under `farKeep`);
  - per-pixel random rotation with no blur in bloom (line 28) and SSAO (line 40).
- **roofE crush:** the S-curve (line 91) floors at `y0*.45`, so dark stacks reach 0. The halation adds a brown rim.
- **Life:** the props sit 30 to 180 m out, mostly hidden behind houses or grey on grey. A 0.55 m shirt at 100 m is about 2.8 px.
- **Yards:** the yard pass drops privies on any free cell, so they read as crates on snow.
- **Tower Bridge:** two tall pylon frames. The pier BOX sits at y -4, so nothing shows at river level.

---

## Items (in priority order)

| # | Item | Fixes | Tris | Calls |
|---|---|---|---|---|
| S1 | Short smoke cone that smears into the band | stalks, palm trees | -0.6k | 0 |
| G1 | Grain, dither and crush clean-up (post) | grain, roofE crush | 0 | 0 |
| L1 | Lit life: lamp pools, shopfronts, doorways, bobbing lanterns, near props enlarged and made visible | sub-pixel life | +1.2k | 0 |
| Y1 | Walled terrace-back cells, trodden snow, no free-standing privies | crates on snow | +2.0k | 0 |
| R1 | Roof breakup on the near and mid roofs (FS only), more mansards and M-roofs in the S arc | clean snow planes | 0 | 0 |
| T1 | Tower Bridge: piers, timber staging, squat lattice, derrick jib, river reflections | pylons | +0.9k | 0 |
| B | Budget cuts | | -12.5k | 0 |

**Net: about -9k.**

---

## S1. Smoke (`SMOKE_VS` and `SMOKE_FS`, domestic branch)

**Count.** 80 columns, now with **6 puffs** each (was 10): -320 quads, about -0.6k tris.

**Rise (line 320).**
- `rise = 5.5 + 2.5*rs`, so each column rises 5.5 to 8 m.
- `lean = (.15 + .15*fract(aP.w*47.)) * rise`, so the column bends 15 to 30 %.

**Stem width (line 321).** `w = abs(aP.x) * (.25 + .9*ph)`. The cone widens about 1:3 from the pot to the top.

**Smear.**
- `tp = smoothstep(.55, 1., ph)`.
- Width: `s2.x = w*(1. + 4.*tp)`.
- Height: `s2.y = max(w*2.0, rise*.12)*(1. - .7*tp)`. The top becomes a flat smear 3 to 5 times the stem width.
- Drift: the top shifts `vec3(.8,0,.6)*2.5*tp`.
- Delete the `* 4. * smoothstep(.6,1.,ph)` term.
- No tuft.

**Alpha.**
- `al = .45 * smoothstep(0., .1, ph) * (1. - smoothstep(.7, 1., ph))`. Alpha falls to 0 over the top 2 m.
- In the FS, **multiply alpha by `(1. - .85*above)`** instead of darkening the colour. Nothing above the band is drawn darker than the sky.

**Colour.**
- Stem foot: `vec3(.07,.06,.05)`.
- The colour goes to `sg` (band colour) by the middle of the column.
- The three lit-kitchen columns keep their warm foot.

**Factory columns.** Same alpha rule. Rise `11 -> 8 * aP.w`.

**Result:** at 1 km a plume is about 4 px tall and ends inside the band.

## G1. Grain and crush (`post.js`, outdoor branch only, every term multiplied by `farKeep`)

**1. Film grain (lines 119 and 125).**
- Factor `(1.-.6*farKeep)` becomes `(1.-farKeep)`.
- Add an ordered 4x4 Bayer dither at **±0.5/255**, weighted by `farKeep`:
  - `float bd=bayer4(px)/16.-.47; c+=bd/255.*farKeep;`
  - `bayer4` is an inline 16-entry const array. It adds no texture and no uniform.

**2. Bloom (line 28) and SSAO (line 40) rotations.**
- Replace `hash(px)` with `mix(hash(px), bayer4(px)/16., farKeep)` multiplied by 6.28. This gives a structured pattern that the 4x4 average hides.
- SSAO: `aoW *= 1. - farKeep*smoothstep(40.,90.,Lr)`. There is no AO on the far town, which kills the wall stipple.

**3. S-curve floor (line 91).**
- `ys = max((y0-.11)*1.45+.11, y0*.72)`.
- Clamp `.72 .. 1.6`.
- Dark stacks keep about 70 % of their value, so there is no crushed black.

**4. Brown fringe.**
- Scale the halation term by `(1. - .7*farKeep)`.
- Make it hue-neutral: `mix(halo, vec3(dot(halo,vec3(.33))), farKeep*.6)`.

**5. HOUSE_FS stipple.**
- Gate the wall-noise `vn` terms by a fade, `1. - smoothstep(.3,.8,fwidth(vWall.x*3.))`. The noise is smoothed out when it is sub-pixel.

## L1. Life that reads at 960x540

All new placement uses `rnd5 = mulberry(1895)`, placed after rnd4. The layout and the rnd2, rnd3 and rnd4 draws stay untouched; anything in rnd4 that is moved is re-placed by rnd5 instead.

**Visibility filter `seen(x,z,y)`.**
- Ray-march from `ROOF_EYE` to the point in 2 m steps against the occupancy and height grid: build `hgt[]` from the `near`, `cot` and `Ext` records in the same pass.
- A point passes when no step is taller than the ray, and the point is inside the yaw arcs of roof S, SE or SW (wedges 3 to 5).
- Every L1 and Y1 prop must pass `seen`.

**1. Lamp pools.**
- In the ground canvas, lamps within 160 m of the eye get a pool radius of 7 m (was about 4 m).
- Ground FS pool gain: `.55 -> .8` for `m.g`.
- About 10 px pools at 60 m, and 3 or more pools of 6 px or more in op5 (main roads).

**2. Shopfront glow.**
- Near houses with `shop > 0` within 200 m and `seen`: `lit` x2 on the ground-floor band.
- Paint a warm spill rect (4 m deep) in front of the shopfront into the ground mask's `g` channel.
- Target: 4 or more glowing fronts, 20 to 40 px wide, in roof S and SE.

**3. Open doorways.**
- 24 doorways on `seen` near and cot fronts within 120 m.
- Each is an `LM` BOX of `.9 x 1.9 x .05`, colour `0xffb060`, `em 2.4`, `fog .4`. Push it 0.06 m out from the wall.
- Add a mask spill of 2.5 x 3 m.
- 24 x 12 = 0.3k tris.

**4. Lanterns that move.**
- Lamp VS: walkers (`aV > 0`) add `y += .12*abs(sin(t*5.5 + seed))` to bob.
- Move 8 of the round-4 figures with lanterns onto `seen` street segments 30 to 90 m out. Each pairs with a lamp pool within 6 m.
- Body: `.6 x 1.7 x .45`, lifted 0.05 m. This is 1.35x size, about 5 px tall at 40 m.

**5. Washing.**
- Drop the round-4 washing lines that fail `seen` or lie beyond 70 m.
- Place **10 lines** in `seen` yards 25 to 60 m out. Each line is 5 to 7 m long, with a `.06` cord.
- Each line carries 5 or 6 shirts/sheets, `.8 x 1.0 x .05`, colour `0xe6e1d4`. One in 4 is `0xc9b9a0`.
- Hang them so they are seen against a dark wall or the yard (each line yawed perpendicular to the eye ray, ±25°).

**6. Carts.**
- Keep the 10 lantern carts. Re-place them at `seen` court mouths and streets 30 to 100 m out.
- Scale 1.4: bed `3.1 x .7 x 1.7`.
- Drop the 19 unlit carts.

**7. Train.**
- On a train facing the roof view, window strip `em 3.1 -> 4.0`.
- At op7.5 it must show 3 or more lit panes (it already reads there; verify only).

## Y1. Walled yard cells (Ext band, `houseMat`)

**Terrace-back walls.** For every near or cot rec in 25..140 m that has an outrigger (or `rnd5 < .6`):
- A rear wall parallel to the row at `D/2 + 5.2`, length `L`, `.35` thick, 2.2 m high. Use `ty 4`, `aInst.w 4` (plain wall), `par .08`.
- A party wall perpendicular to the row at one end, length 5.2.
- The result is a chain of walled cells about 5 x L. Back-to-back rows share the rear wall: skip it if `rectFree` fails.

**Privies.**
- Each cell with `rnd5 < .5` gets a privy, `1.3 x 1.3 x 2.2`, lean-to, **at the rear-wall corner**, 0.2 m from both walls.
- **Delete the yard-pass privies and sheds** (`cn.priv`, 144) **and the stand-alone wall pieces that are not in a 2x2 block**.
- Keep the 2x2-block walls and close them into U-cells: 3 sides each, with the gap on the street side.

**Trodden snow.**
- In the ground canvas, every walled cell and alley fills `rgb(110,0,0)` (yards were 80).
- Ground FS yard albedo: `snow*.55*vec3(.92,.88,.84)`, plus `vn` patches lighter in the corners.
- Target: yard L* at least 30 % below open-street snow L*.
- Alleys (back-to-back gaps of 1 to 3 m) are painted `rgb(140,0,0)` (darker).

**Counts.**
- Cap: terrace-back walls **320**, privies **110**.
- Net Ext change: +110 walls and +110 privies, minus 144 old privies and about 60 orphan walls. That is about +16 instances, but the walls are longer. Use the 22-tri geometry: about **+0.4k**.
- The washing and figure re-placement is in L1.

**Est. tris:** about +2.0k, including the extra cot outriggers needed in the SW apron.

**SW snow apron.**
- Add one court terrace of 2 facing rows of 6 cottages at the open field in roof SW: the largest free 30 x 40 m block within 40..110 m in wedge 5.
- Front-to-front 4 m court, with a pump (CYL) and 1 court lamp.

## R1. Roof breakup (HOUSE_FS roof branch, near/cot/mid; FS only)

**1. Soot and thaw.**
- Below each stack, along the slope, add a dark streak `0.6 x 3` m: `mix(snowCol, slate*.6, s)`.
- `s = smoothstep(.0,.2, 1.-abs(dx)/0.6) * (1.-smoothstep(0.,3.,dDown))`. Use stack positions from the existing stack mph data, or `fract` of the roof-u at stack spacing.

**2. Exposed slate.**
- Patches where `vn(roofUV*.7 + hs*9.) > .62`, edge-softened, give 15 to 25 % of the roof area. They are stronger on the lower 0.8 m above the eave (a wet line) and along the hips and valleys.
- Slate colour `vec3(.08,.085,.10)`, with course lines kept.

**3. Ridge stripe.**
- Ridge snow capped and interrupted every 3 to 5 m with `step(.35, vn(u*.4))`.
- This kills the continuous bright stripe (roofE and W).

**4. More mansards and M-roofs.**
- In wedges 3 to 5, zone 0 roof mix `[.30,.46,.62,.88]`: mansards about 26 %, M-roofs about 16 %.
- `ty 3` from `fl >= 2.2`.
- The M-roof valley gutter is drawn dark (`slate*.5`, 0.4 m) so the double ridge reads.

**5. Pot cards.**
- Pot count per stack 2 to 4. Card width x1.3 when `fwidth(fi) > .2`, so the pots read as round dark pots against the band.

**Est. tris:** 0.

## T1. Tower Bridge under construction (LM block lines 691 to 718, `BR`)

Per tower (`ti`):

**Pier.**
- `mat(x, 2.5, tz, 34, 7, 42)` (top at +6 m above the water), colour `0x3b3631`, `fog .25`.
- Add a cutwater wedge at both ends (`pr` prism).
- The pier is wider than the frame.

**Stone stub.** `mat(x, 10, tz, 24, 8, 30)`, colour `0x5a544a`, to 14 m.

**Timber staging.**
- A deck at y 14.5: `mat(x,14.5,tz, 40,1.0,48)`, colour `0x6b4a30`, `em .15` (lit by braziers).
- 2 rows of 7 piles each side: BOX `.6 x 14` at y 7, colour `0x3e2c1e`.
- Add 4 lamp points on the deck rim (`1.6, 2.2,1.2,.5`).

**Lattice frame.**
- From the staging to `top = 62 - ti*3` (was 78). Half-width `H = 11`, so the frame is 22 m wide on 48 m of height: **about 1:2.2 squat**.
- Corner columns 2.6. Girders at `[28, 40, 52, top-1]`, 1.6 deep.
- X-braces in the bay at 16..40 only. The upper bays are open, which gives 2 or more sky gaps per face.
- Remove the round-4 scaffold-to-24 m poles. The staging replaces them.

**Derrick.**
- On tower 0 only: a mast BOX `1.0 x 14` on the top girder, plus a **jib** BOX `.9 x .9 x 30` from the mast foot at **+38°**, overhanging the river.
- A hook line BOX `.15 x 10`, with a hook block of `1.2` at the jib tip.
- A brazier lamp at the tip.
- Tower 1 keeps one stubby derrick.
- Drop the per-pier steam cranes (round-4 L1). They added the pylon noise.

**Lamp outline.** 16 points become 8 (corners at 2 levels). Same size.

**Est. tris:** +0.9k net, after removing the scaffold poles and cranes (about -1.4k).

**River reflections (ground FS, river branch, line 250).**
- For lamps along the wharves (x step 32, both banks) and TB lamps, add a streak.
- Find the nearest wharf lamp x for this fragment: `lx = floor((vW.x - GO.x - 40.)/32.+.5)*32. + GO.x + 40.`, on both banks. Lamp z comes from `riverZ`: pass it as a 16-entry uniform array? **No new uniform.** Instead, use the analytic `riverZ`/`riverHW` re-coded in GLSL. That is constant code: no new program, the same ground material.
- Streak axis: from the lamp toward the camera xz.
  - Width `w = 1.2 + .03*dist`.
  - Length 35 m.
  - Broken by `step(.45, fract(t*.25 + along*.09 + vn(...)))`, which gives segments of 3 to 8 px.
- Colour: `vec3(1.,.6,.28) * .18`, multiplied by the falloff along the streak.
- For TB, run the same code with the BR x, using the brazier and deck lamps (4 extra points).

**Target:** 4 or more broken streaks in roof S/SW or op7.5.

## B. Budget (opening peak 483.5k at t10, target ≤ 478k before the sleigh)

| Cut | Tris |
|---|---|
| B2 (planned round 4, not done): Mid houses > 300 m from the eye use the single-stack `houseGeometry` | -6.0k |
| S1 smoke 10 -> 6 puffs | -0.6k |
| Drop the C2 props that fail `seen` or lie beyond 70 m: about 35 washing lines, 19 unlit carts, 55 -> 20 barrels, 25 -> 10 ladders | -3.6k |
| Ext dormers beyond 120 m dropped (about 60) | -1.3k |
| Ships 26 -> 18 | -1.0k |
| **Total cuts** | **-12.5k** |
| Adds (L1 +1.2, Y1 +2.0, T1 +0.9) | +4.1k |
| **Net** | **-8.4k**, about 475k opening peak; about 482k with the sleigh |

If the result is still over 478k: Near outer ring (more than 90 m out) uses one stack (-5k).

---

## Steps (implementer, measure after each block)

1. **G1** (post only). Take the numeric grain metric on op7.5 and roofE, and run the street check.
2. **S1.** Shots: roofSE and roofS. Run the smoke metric.
3. **B2**, then the C2 prop cull. Take the breakdown at op10 and the roof sweep of all yaws.
4. **Y1** (walls, privies, trodden mask, SW court), then **L1** (the `seen` filter first).
5. **R1** (FS).
6. **T1**, including the reflections.
7. Full numeric run, then the shots.

## Test plan (numeric first)

**1. Build and programs.**
- The build passes with 0 console errors.
- Programs **= 556**, or 556 plus whatever the sleigh adds as measured on the HEAD build, at low, medium and high in:
  - ready;
  - the opening at every 0.25 s;
  - play;
  - roof (4 t x 7 yaw);
  - inside, parlour and kitchen.

**2. Budget (`bd3.cjs`, medium 960x540).**
- Opening at every 0.25 s: **450 calls or fewer, 478k tris or fewer** (before the sleigh) or 485k (with it).
- Roof at all yaws: 450 calls or fewer, 460k tris or fewer.
- Report op10 and the roof peak.

**3. Street.** Lane, main road and shops: compare with 472e17b. The difference must stay within base-vs-base noise.

**4. Metrics** (extend `metrics_r3.py`; mask the HUD rows y < 135 and y > 440).

*Grain:*
- In flat sky patches (op7.5 and roofE, 8 patches of 24 x 24), the mean absolute 3x3 Laplacian residual must be **1.0 levels or less** (r4 baseline: measure it; goal 0.5). The before/after ratio must be **0.4 or less**.
- No step of 2 or more levels over 20 px in a sky gradient.

*Crush:*
- roofE: pixels < 4/255 in the lower half must be **0.5 % or less**.
- In the 6 px around the stacks, the hue spread must be under 15° (no brown fringe).

*Brightness and colour:*
- Whole-frame L* 15..35 on roof S/SE/SW and op9.5.
- Lit windows R/B ≥ 1.8.

*Smoke:*
- Every connected dark blob above the skyline must have height **8 px or less** in roof S/SE/E.
- Above the band, no pixel is darker than the sky median at the same row minus 2 levels.

*Yards:*
- On 10 yard samples in roof S/SW, yard snow L* must be at least 30 % below open-street snow L*.
- Stats: free-standing privies **= 0**, `walls ≥ 250`.

*Life (stats + projection):*
- Project each prop's bounding box with the roof cameras and count only the props that are `seen` and at least the minimum pixel size:
  - 6 or more washing lines of 30 px or more;
  - 4 or more lantern carts of 6 px or more;
  - 2 or more figures of 2 x 5 px or more within 3 px of a lamp;
  - 3 or more lamp pools of 6 px or more in op5;
  - 4 or more shopfronts and 6 or more doorways visible in roof S+SE+SW.

*Tower Bridge (roofSW and op7.5):*
- Pier strip wider than the frame.
- At least 2 sky gaps on horizontal scans at 2 heights.
- Jib present: a diagonal run of 8 px or more.

*Reflections:* 4 or more broken streaks (3 or more segments each) on the river rows of roof S/SW and op7.5.

**5. Shots.**
- `r5_before_*`: take these from **HEAD before any cityscape edit**, with the same 10 poses (op5, op7.5, op9.5, roof S/SE/SW/E/N/W/WNW), using `shot_r3_p.cjs`, `city.freeze = 41`, 960x540, DPR 1 and medium. If the opening rewrite moves the op poses, take both sets with the same script on the same day.
- `r5_after_*`: the same poses.
- 2x crops: roofSW (TB, yards, washing), roofSE (smoke, shopfronts), roofE (crush), op7.5 sky (grain), op7.5 left (TB, river).

## Expected scores (after)

| # | Criterion | Opus R4 -> R5 | Sonnet R4 -> R5 | Driver |
|---|---|---|---|---|
| 1 | Crowded density | 6 -> 7.5 | 7 -> 8 | walled terrace cells, SW court, no crates |
| 2 | Roofline variety | 6 -> 7.5 | 6.5 -> 7.5 | slate breakup, soot, broken ridge, 26 % mansards, M-valleys, pots |
| 3 | Chimney and smoke | 5 -> 7.5 | 6 -> 7.5 | short bent cones smear into band, no stalks |
| 4 | Landmarks | 6.5 -> 7.5 | 7 -> 8 | TB piers/staging/jib + reflections |
| 5 | Shape complexity | 6 -> 7 | 6.5 -> 7 | walls tie the boxes, roof texture, cutwaters |
| 6 | Life and clutter | 6 -> 7.5 | 6.5 -> 8 | lamp pools, shopfronts, doorways, bobbing lanterns, near washing |
| 7 | Winter atmosphere | 6.5 -> 8 | 7.5 -> 8 | grain gone, no crush, trodden vs clean snow |
| 8 | Period detail | 6.5 -> 7.5 | 6.5 -> 7.5 | TB construction reads, privies in yards, cart lanterns |
| | **Average** | **7.5** | **7.7** | |

**Risk.** Opus sits on the line.

- The highest-leverage items are G1 (whole frame, cheap), S1 and L1 (`seen` placement is the whole fix: round 4 had the props but placed them out of sight).
- If the budget is short, cut T1 reflections last, and never cut G1, S1 or the L1 `seen` placement.
- The R1 FS noise must not reintroduce stipple: everything in it fades when `fwidth` is above 0.5 texel.
