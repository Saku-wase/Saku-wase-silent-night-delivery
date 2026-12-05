# Far town round 4: implementation notes

Base 161458d on `claude/opening`. Files: `src/cityscape.js`, `src/post.js`, `src/main.js`. Shots in scratchpad `farcity/`: `r4_before_*` (copy of `r3_after_*`, same commit) and `r4_after_*` (10 poses, `city.freeze = 41`, 960x540, DPR 1, medium).

## Blocker found by the coordinator: interior drawn outdoors
`main.js` updateZones had `interior.visible = G.state !== 'roof' || G.phase === 'inside'`, overriding the A1 culling in `frame()` (the line came from my round 3 S3). Fixed: `if (G.state === 'roof' && G.phase !== 'inside') interior.visible = false;` (the roof hides it; elsewhere A1 decides; inside/kitchen views still show it).
Draw calls (medium, renderer.info, one frame; base 161458d vs now):
| view | base | now (bug fixed, R4 content) |
|---|---|---|
| ready (title) | 76 | 75 |
| play START | 83 | 82 |
| ext lane (-9,-1.6) | **764 / 510k** | 262 / 322k |
| ext main (12,-2.3) | 176 / 295k | 175 / 290k |
| opening peak | 303 / 468.4k (t 10) | 311 / 483.5k |
| roof peak | 315 / 426.8k | 318 / 436.0k |
| inside / parlour / kitchen | 531 / 316 / 394 | 531 / 316 / 394 (unchanged, <= 400) |
My round 3 budget numbers (opening 304 / 468.7k, roof 316 / 427.4k) were measured with the bug present, but the opening and roof views were not affected (the opening poses and the roof already hid it); only lane-style street views were (764 -> 262). The 861-call figure of the opening designer was not reproduced in the paused-time sweep (303); it probably needs the live frame path.

## Built
- **K2** the built map's `chimneySmoke` planes are `visible = false` while the town shows (W/WNW pillars).
- **K1** domestic smoke: 80 columns (55 S/SE/SW), 10 puffs each, rise 14..20 m, anisotropic sprites (stem 0.25..0.4 m, height >= 4x width, top fans sideways 5x and shears into the band), alpha `.55 * ...` with no full-alpha head, noise erosion .3, stem colour to band colour, above-band dimming .75 (was .4), three lit-kitchen columns (warm foot). Factory columns: same anisotropy.
- **P1** `post.js`: farKeep S-curve (pivot .11, x1.45), keep +.35 farKeep, cool snow tint, grain x(1-.6 farKeep). `HOUSE_FS`: glass albedo `.008/.010/.016`, reflection `.004/.006/.012`, glass not lifted by bounce/floor (`gk`), lit pane x1.5, `uBounce` .9, per-house wall tone x(.75..1.25).
- **C1** new instanced band `Ext` (`houseMat`, one 22-tri geometry, 2 rings x 8 wedges, hidden when camera y > 60, same wedge hide rule as Near). Shader: `ty 5` lean-to, `aInst.w = 4` plain wall (warehouse branch now limited to `|w| < 3.5`). Placed after all landmarks from a new stream `rnd4` (layout untouched). Counts: **outriggers 300**, bays 51, dormers 150, yard walls 220, privies/sheds 144, +38 court cottages (`Ext` total 865). Outriggers fall back to 1.7 m depth in the 1 m back-to-back gap.
- **C2** merged into the landmark meshes (zero calls): 45 washing lines (4..6 shirts), 29 carts (10 with lanterns), 55 barrels/cisterns, 25 ladders, 14 tarps, 23 figures (14 lanterns, 8 walking), 11 court lamps, 10 walking lanterns on main roads (150..400 m).
- **C3** zone-0 S-arc roof mix `[.40,.58,.68,.90]`, mansards from 2.4 storeys, pot cards: solid row at `fwidth > .2`, outline only when `< .1`, snow caps 6 %.
- **L1** Tower Bridge x1.25 high, x1.3 plan, 2.4 m columns, 1.4 m girders, X-braces below 46 m only, K above, scaffold to 24 m, steam cranes, 16 lamp-outline points per tower, member colour `0x3a3e44`, fog .22, dark low piers.
- **L2** gasholders: bell .45H, paler drum `0x56585a`, rim em .7, girders r1.1 `0x5a5e64`, 24-lamp top ring, 16 base lamps size 2.2. **Not done:** moving the docks pair (changing `reserve` reshuffles the whole layout stream).
- **L3** train windows em 3.1, plume foot `(.32,.15,.05)`.
- B2 (mid LOD cut) was not needed.

## Numbers (medium; low and high same program count)
- Build ok; **0 console errors**; programs **556** at low/medium/high in ready, opening (every 0.25 s), play, roof (4 t x 7 yaw), inside, parlour, kitchen.
- Opening peak **311 calls / 483.5k tris** (t 10; limit 450 / 500k). Roof peak **318 / 436.0k**. Low: 302 / 483.7k and 308 / 436.0k. Outside max 311, inside max 394 (kitchen).
- Street (lane, main road, shops) vs 161458d: **5.97 / 8.77 / 8.90 %** pixels > 8 levels; base-vs-base noise (same build twice) 8.67 / 6.01 / 6.12 %. Inside the band.
- Skip state == natural end (state, phase, camera, fov, fog, near/far identical).
- No lights or shadows added (only lamp points); no new window silhouettes; no new assets.
- Whole-frame mean L*: roofS 16.2 -> 23.0, SE 18.1 -> 23.0, SW 17.6 -> 21.5, op9.5 29.1 -> 33.6 (target 15..35). Roof S lower-frame L* sd 16.8.
- HF energy roughly unchanged (SE 3.3 -> 3.7). Pixels < 8/255 in the lower third: S 0.4 %, SE 0.0 %, SW 0.1 %.
- Counts vs targets: outriggers 300 (>= 150), yard walls 220 (>= 120), washing lines 45 (>= 30), figures 23 (target 26, street placement misses), court lamps 11.

## Not measured / known gaps
- Smoke H/W blob metric, Tower Bridge sky-gap count, gasholder ring pixel width and the Christ Church clearance were judged by eye only (the round 3 band metric script breaks on the HUD text).
- Docks gasholder pair not moved; ESE trio unchanged.
