# Far town, round 4: design blueprint

Base: `claude/opening` @ 161458d. Inputs: goal.md "Round 4 update", round3 design/impl, judges (Opus 5.6, Sonnet 6.4), `r3_after_*` shots, `cityscape.js` / `post.js` / `roofsnow.js`.
Aim: both judges >= 7.5. User complaints: no clutter, weak landmarks, boxy shapes, no life. Judges' blockers: A14 smoke-as-trees + W/WNW pillars, A15 grey dusk wash, no clutter at 12 m, Tower Bridge = office block, gasholders unreadable.

Files: `src/cityscape.js` (most), `src/post.js` (P1 only, every term x `farKeep`), `src/main.js` (one line, K2). Do not touch the cityscape API (`createCityscape` args, `api.update/setRoofHide/wedges/materials/freeze/stats`): the opening rewrite comes next.

Hard limits (unchanged): programs **556** in every state (no new material objects: all new meshes use `houseMat` or `landMat`, all new lights are `lampMat` points); no runtime light changes, no shadows; medium **<= 450 calls, <= 500k tris** at every 0.25 s of the opening and every roof yaw; street views unchanged (everything here is in the far-town group, which is hidden at street level, or gated by `farKeep`); window silhouettes: none added.

---

## Priority order (impact per cost)

| # | Item | Fixes | Cost | Tris | Calls |
|---|---|---|---|---|---|
| K1 | Smoke rebuilt as thin stems that fan into the band | A14 (trees) | shader + params | -1.6k | 0 |
| K2 | Kill W/WNW pillars | A12 | 1 line | 0 | 0 |
| P1 | Night contrast for the far town only | A15 (grey dusk) | post + house FS | 0 | 0 |
| C1 | `Ext` band: outriggers, lean-tos, privies, yard walls, bays, dormers | clutter, boxes | new instanced band, `houseMat` | +20.5k cap | <= 16 (8 wedges x 2 rings) |
| C2 | Life props in the landmark merges: washing, carts, barrels, cisterns, figures; walking lanterns + court lamps as points | life, clutter | `LM.add` + `addLamp` | +5.0k | 0 |
| C3 | Roofline: more mansards in S arc, clean pot clusters | roofline | params + FS | 0 | 0 |
| L1 | Tower Bridge: two open lattice towers, scaffold low, cranes, lamp-outlined frame | A16 | LM | +2.5k | 0 |
| L2 | Gasholders: low bell, paler drum, 24-lamp top ring + base ring | A13 | LM + points | +0.6k | 0 |
| L3 | Train brighter, plume lit | life | params | 0 | 0 |
| B | Budget cuts to pay for C1/C2 | | LOD | -12k | 0 |

---

## K1. Smoke: stems, not lollipops (`cityscape.js` smoke build + `SMOKE_VS/FS`)

Domestic columns:
- Count **220 -> 80** (55 in S/SE/SW at 50..260 m, 25 elsewhere); keep the gap rules (ESE window, Christ Church +-6 deg). Puffs per column **6 -> 10** (continuous stem). Net 220x6=1320 -> 80x10=800 quads (-1.0k tris). Factory: 7 puffs kept.
- `SMOKE_VS` dom branch: rise `14 + 6*rs` m (was 7..13). Sprite becomes **anisotropic**: replace scalar `sz` by `vec2 s2`:
  - `w = abs(aP.x) * (.22 + .55*ph)` with `abs(aP.x)` now `0.55 + rnd*.25` (stem 0.25..0.4 m at the pot; goal: < 0.3 m scaled at the pot).
  - `hgt = w * 2.2` below `ph .7` (vertical stretch, height:width >= 4:1 over the column since puffs overlap).
  - top spread: `s2.x = w * (1. + 5.*smoothstep(.65, 1., ph))`, `s2.y = w * (2.2 - 1.6*smoothstep(.65, 1., ph))`, and the top drifts sideways `+ vec3(.8,0,.6) * 4. * smoothstep(.6,1.,ph)` (shears into the band, no ball).
  - `wp = c + r*position.x*s2.x + u*position.y*s2.y`.
  - alpha `al = .55 * smoothstep(0., .08, ph) * (1. - .65*smoothstep(.55, 1., ph))` (no full-alpha head).
- `SMOKE_FS` coal branch: soft-edged ellipse (`r = length(vUv)` already per-axis since the quad is stretched) and noise erosion **.55 -> .3** (less ragged blob silhouette). Colour: stem `mix(vec3(.05,.042,.034), sg*.75, smoothstep(1.,6.,vK.y))`; top `mix(..., sg*.95, smoothstep(.6,1.,vK.z))` -> it merges into the band at band colour; above the band keep `col *= mix(1., .75, above)` (was .4: the dark heads were the "trees"). Target: plume luminance 0.7..0.9 of the sky at the same height above the band, equal to band inside it.
- 3 "lit kitchen" columns (goal 6): pick 3 S-arc columns, `aP.w += 2` flag -> FS adds `vec3(.10,.05,.02)*(1.-smoothstep(0.,4.,vK.y))` (warm stem foot only).
- Factory branch: same anisotropy (`s2.y = 1.6*s2.x` below ph .6, spread x3 at top); cap colour unchanged.

## K2. W/WNW pillars (`main.js`)
The built map's `chimneySmoke` planes: while the town shows set `visible = false` (now opacity .06). Street values untouched (restore on hide, same code path as round 3).

## P1. Night contrast, far town only (`post.js` + `HOUSE_FS`)
Round 3 zeroed the x8 stretch on the roof and nothing replaced it, and the existing sepia `keep` desaturates ~70 %. Fix with per-pixel terms only (no neighbour taps -> no stipple):
1. `post.js`, just before `vec3 tint=...` (line ~85), inside the outdoor branch:
   ```glsl
   if(farKeep>0.){float y0=dot(c,vec3(.3,.59,.11));float ys=max((y0-.11)*1.45+.11,y0*.45);c*=mix(1.,clamp(ys/max(y0,.003),.45,1.7),farKeep);}
   ```
   (S-curve pivot 0.11 linear, x1.45: walls darken, snow and glow lift.)
2. `keep += farKeep*.35;` after `keep=` (lit glass stays orange, snow stays blue; that is the warm/cool split).
3. Cool snow: `c*=mix(vec3(1.),vec3(.93,.98,1.08),farKeep*(1.-red)*smoothstep(.05,.25,l));`.
4. Grain: `(1.-.4*farKeep)` -> `(1.-.6*farKeep)` (both lines).
5. `HOUSE_FS` unlit glass: pane albedo `vec3(.028,.034,.05)*rf` -> `vec3(.008,.010,.016)*rf`; reflection emissive `vec3(.010,.014,.024)` -> `vec3(.004,.006,.012)`; carry `gk = cov*(1.-avg)*(1.-e)` and multiply the bounce and the cold-floor terms (lines 195/196) by `(1.-.9*gk)` so glass is not lifted. Lit pane emission x1.25 -> **x1.5**. `uBounce` 1.1 -> **0.9**. Per-house tone: `alb *= .75 + .5*h21(vec2(hs*13.,8.))` on walls (wall L* sd >= 8).
Street: `farKeep = 0` there and the town is hidden -> byte path unchanged.

## C1. `Ext` band: break the prisms, fill the yards (`cityscape.js`)
One new instanced band `wedges.Ext` built by `mkInst` (`houseMat`, 2 rings at 90 m, 8 wedges, **one** geometry `houseGeometry([], false, false)` = 22 tris; no hipped variant). Keep 'Ext' out of `setRoofHide`'s Near/Cot hide rule only for the same wedges as Near (copy Near's rule).
Shader additions (`HOUSE_VS/FS`, no new program, it compiles at prewarm):
- `ty = 5` **lean-to** (mono-pitch): in the roof branch `if (ty > 4.5) h = RF*1.8*(.52 - zr)/1.04;` (high at -z, the house side; 0 at +z); `pk = 0`.
- `aInst.w = 4` **plain wall** (no window grid, no shopfront): in FS skip the window block when `vInst.w > 3.5`; parapet coping snow kept (yard-wall tops read white).
Placement (new `rnd4 = mulberry(1891)` stream; layout/rnd2/rnd3 untouched), all within **25..170 m of ROOF_EYE**, priority S/SE/SW (wedges 3..5), test each with `rectFree` and `rectMark`:
1. **Outriggers**: every near/cot rec with `rnd4() < .55`: at the back face (`-n` side of the row; for cottages random side), offset along L to one party wall (`+-(L/2 - w/2)`, pairs mirror), `w = max(2.2, .4L)`, depth `3.5..4.5` (fallback 2.5), `h = 3.4` (1 storey, 60 %) or `6.4` (2 storeys), `ty 5` lean-to, `lit .06`, same colour x.9. Cap **300**.
2. **Bays**: near rec on a major street with `rnd4() < .35`: front face, `w 2.4`, depth `.8`, `h 3.2 or 6.3`, `ty 4` with `par .15/h`, `lit` = house lit x1.2 (windows come from the shader). Cap **110**.
3. **Dormer rows** on mansards (`ty 3`) and 20 % of `ty 0` near houses: 2..4 dormers, each `1.3 x 1.4 x 1.6` gabled box sitting on the front slope at wall top + `RF*.9*h`, set back `.35 D` from the front, `lit` x1.5. Cap **150**.
4. **Yard pass** (fills the SW snow field): scan free cells (2.5 m) 30..170 m from the eye, 2x2 free blocks, `rnd4() < .5`: a yard wall (`L 5, D .35, h 2.0, ty 4, par .08, aInst.w 4`, on the block edge nearest a house) 55 %; a privy/wash-house (`1.4 x 1.4 x 2.3`, lean-to) 25 %; a shed (`3 x 2.2 x 2.6`, lean-to) 20 %. Caps walls **220**, privy/sheds **150**.
5. **Narrower courts**: second cottage infill pass at 2-cell step for 40..170 m from the eye, `rnd2` replaced by `rnd4`, cap **+90** cottages (in the `Cot` band).
Totals cap: 930 Ext x 22 = 20.5k + 90 cot x ~38 = 3.4k. Hide the whole Ext band when `camera.position.y > 60` (aerial frames: sub-pixel there) in `api.update`.

## C2. Life props (`LM.add`, zero calls) and lights (`addLamp`, zero tris)
All placed by `rnd4`, 30..180 m from the eye unless noted, on free cells / yards, `landMat`:
- **Washing lines**: 45 lines between an outrigger and the yard wall / next outrigger (span 4..7 m at 2.6 m): line BOX `.04` + 4..6 shirts/sheets BOX `.55 x .7 x .04` (`0xb9b3a6`, 1 in 4 `0x8b8d93`), slight yaw jitter. ~45 x 6 x 12 = 3.2k.
- **Carts / barrows**: 30 in streets and court mouths: bed BOX `2.2 x .5 x 1.2` at .7 m, 2 wheels BOX `.08 x 1.2 x 1.2`, shafts BOX; 10 with a lantern lamp point (`1.0, 2.2,1.2,.5`). ~1.1k.
- **Barrels / water butts / cisterns**: 50 CYL(6) (`.35 x .9`) in yards, 20 roof cisterns BOX `1.6 x 1.2 x 1.2` on flat/parapet roofs. ~1.4k.
- **Roof clutter (near ring)**: 25 ladders (2 rails + 4 rungs) and 15 tarps (thin dark BOX on slopes) on S-arc roofs. ~0.9k.
- **Figures**: 26 (2..4 per roof frame): body BOX `.5 x 1.25 x .35` `0x1a1714`, head BOX `.25`, 14 carry a lantern = lamp point at 1.0 m (`1.0, 2.4,1.3,.5`); 8 of those are **walking lanterns** (`aV` 1.1 m/s along the street tangent, `aSpan` 18 m, as the ship/train lamps already do). Place on lit streets near lamps. ~0.4k.
- **Court lamps**: 1 per court entrance (yard-pass block adjacent to a street), max 40 within 200 m, size 1.8 (goal: lamp per court mouth, none deeper).
- **op5**: 10 extra walking lanterns on the main road / Commercial Rd 150..400 m (points read from altitude, satisfies "2 figures/3 lamps in op5").

## C3. Roofline
- Zone 0 roof mix in wedges 3..5: `[.40, .58, .68, .90]` (mansard 13 % -> 22 %, M-roof 10 %); allow `ty 3` from `fl >= 2.4` there.
- Pot cards (`HOUSE_FS kind 5`): solid-row switch at `fwidth(fi) > .2` (was .33); dark outline only when `fwidth(fi) < .1`; snow cap 12 % -> 6 %. Clean 2..4 pot clusters, no torn paper.

## L1. Tower Bridge (LM block, `BR`)
- Scale the frame **x1.25 in height** (`top = 78 - ti*3`, derrick heads ~95 m) and **x1.3 in plan** (corner columns at +-9.4, frame 18.8 m): legal artistic licence, goal >= 40 px in roofSW.
- Corner columns `2.4` (was 3.6), girders `1.4` deep at y 30/46/62/top (was 3 m at 4 levels), X-braces **only below 46 m** and `1.0` thick, single K-brace above (2 members/face) -> >= 3 sky gaps per face at 45 px.
- Timber scaffold to **24 m** only (lower third), 4 poles/face, ledgers every 6 m.
- Cranes: per pier one steam crane (mast BOX `1.2 x 26`, jib 24 m at 40 deg, counterweight box) + the two derricks on top (heads raised with `top`).
- **Lamp outline**: 4 corners x 4 girder levels = 16 small points/tower (`1.3, 2.2,1.1,.45`) + brazier at each derrick head (exists): the lattice reads as a lit open frame against the band and the dark sky.
- Member colour `0x3a3e44`, fog .3 -> .22 (keeps the silhouette over the band). Piers: low dark mass `0x2a2724`, 6 deck lamps kept.

## L2. Gasholders
- Bell height `.62H` -> **.45H**, colour `0x34383e` -> `0x56585a`, mode 6 shading kept; lit rim em .25 -> **.7**, torus `.45 -> .7`.
- Ring girders torus radius `.9 -> 1.1`, colour `0x5a5e64`.
- **Top lamp ring**: 24 points per holder on the top girder (`1.4, 2.0,1.1,.5`) -> a dotted ellipse in the sky = round frame from roof E/SE; base ring 12 -> 16, size 1.6 -> 2.2.
- Move the docks pair nearer the S view: `[120,468] -> [95,380]`, `[188,498] -> [170,410]` (still inside town, ~400 m) if `reserve` succeeds (fallback: old spots). ESE trio unchanged (~485 m, already 40 px across).

## L3. Train
Window strip em x1.4, plume `vec3(.22,.10,.035)` -> `(.32,.15,.05)` foot glow; train 1 phase unchanged (op5/op7.5).

## B. Budget (opening peak 304 calls / 468.7k at op10; roof peak 316 / 427.4k)
Adds: C1 +20.5k, cot +3.4k, C2 +5.0k, L1 +2.5k, L2 +0.6k = **+32k worst case** (all in view; Ext and C2 are local so a frame sees ~half).
Cuts, apply in order until op10 <= **490k** (10k margin):
- B1 smoke -1.6k (K1).
- B2 `gMidO`: Mid houses > 300 m from the eye use `houseGeometry(sM1 = one middle stack)`: about -6k.
- B3 Ext hidden above y 60 (aerial).
- B4 if still over: Near outer ring (> 90 m) one stack instead of two (-5k); then ships 26 -> 16 (-1.5k).
Calls: +<= 16 (Ext) -> worst ~322 roof / ~318 opening, well under 450.

---

## Steps (implementer, in order; measure after each block)
1. K2, K1 -> shots roofSW/SE/W only, check: no round heads.
2. P1 -> roof S/SE/SW metrics (below). Street pixel check.
3. B2 -> breakdown op10.
4. C1 (shader ty5/plain wall, then placement 1-5) -> breakdown op10 + roof all yaws.
5. C2, C3.
6. L1, L2, L3.
7. Full numeric run, then shots.

## Test plan (numeric first)
1. Build passes, 0 console errors. Programs **556** at low/medium/high in ready, opening (every 0.25 s), play, roof (4 t x 7 yaw).
2. Breakdown (`bd3.cjs`, medium 960x540): opening every 0.25 s <= 450 calls / <= 500k (target <= 490k); roof all yaws <= 450 / <= 470k. Record op10, path0 WNW.
3. Street: lane, main road, shops/station front vs 161458d: diff within the base-vs-base noise (<= 13 % pixels > 8 levels).
4. Metrics (extend `metrics_r3.py`), roof S/SE/SW unless noted:
   - whole-frame mean L* 15..35 (roof S/SE/SW, op9.5);
   - lit windows R/B >= 1.8, unlit glass L* < 15 (sample 20 panes), snow hue 200..230 deg sat >= .08, ground snow lum >= 4x wall lum, wall L* sd >= 8;
   - smoke: every connected dark blob above the skyline has H/W >= 4 (no round head); band hue 35..50 deg, sat .15..3;
   - W/WNW: no pixel column brighter than sky +6 levels above the skyline (pillars gone);
   - Tower Bridge in roofSW: height >= 40 px, >= 3 sky gaps on a horizontal scan at mid-height;
   - gasholder lamp ring in roofE/SE >= 20 px across; Christ Church spire clear of the chimney in WNW >= 45 px (report only).
   - counts (stats): Ext outriggers >= 150 in 25..170 m, yard walls >= 120, washing lines >= 30, figures 26.
5. Shots: `r4_before_*` = copy of `r3_after_*`; `r4_after_*` with `shot_r3_p.cjs` renamed, same 10 poses (op5, op7.5, op9.5, roofS/SE/SW/E/N/W/WNW), `city.freeze = 41`, 960x540, DPR 1, medium. 2x crops: roofSW (TB + yards), roofSE (smoke + yards), roofE (gasholders), op7.5 left (TB, train).

## Expected scores (after)
| # | Criterion | Opus R3 -> R4 | Sonnet R3 -> R4 | Why |
|---|---|---|---|---|
| 1 | Crowded density | 6 -> 7.5 | 7 -> 8 | yards filled, outriggers, narrower courts |
| 2 | Roofline variety | 5 -> 7 | 6 -> 7.5 | lean-tos, dormer rows, 22 % mansards, clean pots |
| 3 | Chimney and smoke | 5 -> 8 | 6 -> 7.5 | thin stems fanning into band, pillars gone |
| 4 | Landmarks | 6 -> 7.5 | 7 -> 8 | lattice TB with lamp outline, gasholder lamp rings |
| 5 | Shape complexity | 5 -> 7 | 6 -> 7.5 | outriggers/bays/dormers break every near prism |
| 6 | Life and clutter | 6 -> 7.5 | 6 -> 7.5 | washing, carts, figures, walking lanterns, train |
| 7 | Winter atmosphere | 6 -> 8 | 7 -> 8 | night contrast back, warm/cool split, dark glass |
| 8 | Period detail | 6 -> 7.5 | 6 -> 7.5 | TB under construction reads, holders, privies |
| | **Average** | **7.5** | **7.7** | |

Risk: Opus sits on the line; the biggest swing items are K1 + P1 (cheap, do first) and C1 in roofSW. If C1 must be cut for budget, keep outriggers + yard walls in wedges 3..5 only.
