# Blueprint G2: graphics pass, final round (fix G1 regressions first, then leftovers, then perf)
Inputs: STATE.md (G1), blueprint_g1.md, score_g1_opus/sonnet.md, shots/g1 (ext_up, ext_lane, int_parlour, int_kitchen, int_study, r5/int_parlour), source at 5cbd004.
Caps: **ext_lane ≤ 430 calls, ≤ 520k tris**; ext_far ≤ 230; int ≤ 405. Post ≤ +0.5 ms vs G1. dist ≤ 30 MB.
Tools: capture.cjs, drawcalls.cjs, probe.cjs (**pixel args are in 1280×720 space**, `cast(px/640-1,…)`), vm.cjs, q.cjs, new **`dcsplit.cjs`** (per-object log of one frame: main / reflector / shadow pass, world pos, tris).

## Probe-verified causes (this round)
- **Perf: the whole house interior renders while outside.** dcsplit at the ext_lane pose, 458 calls / 587k tris:
  - interior main pass: 168 calls, 160k tris (bed, pillows, chairs, the child's ringlets, houseRoot);
  - interior shadow pass: 86 calls, 159k tris (2 shadow PointLights, fire and tree, each with 6 cube faces);
  - street main pass: 143 calls, 182k tris; puddle Reflector pass: 59 calls, 87k tris.
  - A grid raycast (64×36) in all 6 exterior views hits **0 houseRoot pixels**, so the interior is never seen from outside.
  - The same build at 74e6af1 (r5 code) measures **452 / 591k** today. "396" was stale. G1 itself added only +6 calls and −4k tris.
- **Parlour and study look grey (gi.js):** the bake clamps **per channel** at 0.09. The fire (I=6) gives ≈ 0.89 r and 0.17 g, so the clamp turns it into (0.09, 0.09, 0.03)·6. The result is a neutral flat fill everywhere in the room, plus amb 1.25 → 0.7.
  - Bloom is about 58% of r5's: r5 = avg·12·.16 = 1.92·avg; G1 = avg·1.12, with threshold .40 → .45.
- **Black ground-floor ceilings (gi.js):** there are 2 layers with texel centres at y 0.6 and 3.5. The ceiling (y 2.75) samples 74% of the **upstairs** layer, so it gets the wrong room.
- **No lamp shafts (post.js):** `dens=exp(-.9y)` is about .07 at lamp height. With 10 steps over 28 m, about 1 sample falls near a lamp, so the added light is ≈ 0.012, which is invisible. `warm` was also cut from .8 to .32, which removed the old fog pools.
- **ext_up floating masses (lane.js B2):** timber-shop stacks.
  - probe px (440,190), (420,210) and (400,170) hit a stockBrick **underside at y = 8.00** (x 3.4–3.9, z −3.7…−4.2). Px (540,180) and (545,300) hit stockBrick/dress at z −2.1…−2.6, over the road.
  - Cause: `stackPots(stockBrick, sx*(wd/2-0.4), 0.6, 8.0, …)` puts the stack at local z 0.6 (the jettied front) with its bottom at 8.0, and no roof under it.
- **The ribbon glows (main.js L84):** it is Lambert with no emissive. The cause is the glove PointLight, raised 0.12 → 0.2 at 0.3 m (decay 2), on the pale #b8923e/#e6c878 ribbon.
- **Kitchen dark disc:** the ray at px (640,330) hits nothing translucent except an *invisible* `M.dark` box. So the disc is either screen-space (SSAO or bloom) or a sprite. Bisect it (D1).
- **Chalky puddle crust:** `col+vec3(.13,.12,.1)*.5` with alpha `max(al,crust*.5)` and `step()` noise at 60 cells/m, so pale squiggles are painted onto dry stone.

## Package A: light and perf core (`src/main.js`, `src/post.js`, `src/gi.js`)
**A1. Interior cull outside (P0 perf).**
- After the models and the child load, build `interiorSet`:
  - `level.root`;
  - every `scene.children[i]` whose world Box3 is fully inside x 0.05–11.5, z 0.3–11.5 with max.y < 6.5 (the façade and roof fail this test);
  - the child root.
- Set `visible=false` while `!G.inside`, unless the player is at x −0.5–11.5 and z > −1.0 (pressed against the front windows).
- Set it visible at the `G.inside=true` line (main.js L412, under the fade) and on any resetWorld path that puts the player inside.
- Keep the PointLights in the scene, so no shader recompile. Shadow passes with no casters cost 0 calls.
- Expected result: ext_lane ≈ 205 calls / ≈ 270k tris.
**A2. GI warmth (gi.js).**
- Replace the per-channel clamp with a **luminance clamp**: `Y=.2126r+.7152g+.0722b; if(Y>.05) rgb*=.05/Y`, which keeps the hue.
- Store a per-room multiplier in alpha, using `roomAt`: parlour .55, study .6, others 1.0. Shader: `*texture(...).a`.
- **No vertical interpolation:** add `uniform float uGiFl2` (=FL2) and use `g.y=(step(uGiFl2-.05,vGiW.y)+.5)*.5`.
**A3. Keys and bloom.**
- main.js L412: amb 0.7 → **0.9**.
- L489 flicker bases: fire 6 → **7.5**, tree 5 → **6**.
- At inside entry, set `lights.study.intensity=3.0`.
- post.js bloom: threshold `.45` → `.40`. Final line `c+=bl*.14*8.` → `c+=bl*.24*8.`. Keep the 3 rings and the rotation, so no double halos.
**A4. Analytic lamp in-scatter (replaces the 10-step march; cheaper).** For each of the 6 lamps:
  - `o=lampPos[i]-cp; t0=dot(o,rd); h2=max(dot(o,o)-t0*t0,0.); a=sqrt(1.+K*h2); I=(atan(sk*(sl-t0)/a)+atan(sk*t0/a))/(sk*a)`, with K=1.1, sk=sqrt(K) and sl=min(L,30.).
  - Weight by the cone at the closest point `q=cp+rd*clamp(t0,0.,sl)`: `smoothstep(-.2,.5,-(q-lamp).y/len)`.
  - Weight by the density `(.35+exp(-.9*max(q.y,0.)))*(.55+.9*nz)`.
  - `c+=vec3(1.,.66,.34)*min(sh*G*mist,.3)`, starting at G=.08.
  - Restore `warm` weight .32 → **.6**.
- **A5.** Glove light 0.2 → **0.09**, distance 0.6.
**Accept A** (capture to shots/g2, then measure with PIL):
1. drawcalls.cjs: **ext_lane ≤ 430 (target ≤ 260), tris ≤ 520k (target ≤ 320k)**; ext_far ≤ 230; parlour ≤ 340; kitchen ≤ 405. Paste the dcsplit summary.
2. int_parlour p95 luma **≥ 98** (G1 75, r5 104). The mantel, rug and fire area are visibly warm, and the R/B ratio of the p90 pixels is ≥ 1.25.
3. int_study: the lamp, globe and halo read; p95 ≥ G1 + 15%.
4. int_kitchen left-half luma ≥ 22, and the ceiling band (y 0–80 px) ≥ 12. int_nursery floor ≥ 18; int_playroom bottom third ≥ 18.
5. ext_lane: the box under the near lantern (px 650–730, 200–420) is **≥ +10 luma** vs `G=0`, with a soft falloff and no hard edge at walls. Same for ext_far and ext_arch.
6. With the house hidden, a toggled-visible screenshot of ext_house differs by < 1% of pixels.

## Package B: far side (`src/lane.js` only)
- **B1. Stacks (P0):**
  - Move every timber-shop stack to the party wall **behind the front**: cz = local −1.6 (the roof slope).
  - Set y0 = the roof surface at cz minus 0.3, so it buries into the roof, not 8.0.
  - Re-probe px (440,190), (420,210), (540,180) and (545,300). None may hit an underside (normal.y < −0.5) or land at z > −3.9.
  - Run the same check on the B3 dormers and the tenement step-gable.
- **B2. Shop glazing:**
  - Split `ww=wd*.55` into **two lights**, each ≤ 0.95 m, either side of a 0.16 m oak pier.
  - Stallriser 0.7 → 0.8: oak panels with the `dark` inset only 0.02 deep, and no full-black stallriser.
  - Transom bar at gy0+gh0−0.35 stays. Glass top ≤ 2.0 m.
- **B3. Notices (cheap):**
  - `noticeM`: give each plane 3 verts of curl (lift the corner 0.02, as in the level.js flap) and a darker paste margin in the canvas.
  - No new materials.
- **B4.** Keep the draw-call count: no new materials or meshes beyond merged `put` buckets.
**Accept B:**
1. ext_up: no detached block or slab in px 360–600, 40–330 (probe as in B1; paste the hits).
2. ext_lane left and ext_far: no glazed run > 1.4 m wide, and the stallriser panel reads (band mean luma ≥ 20).
3. ext_far: "CHANDLER" and ext_shops: "PAWNBROKER" are still legible.
4. ext_lane calls change by ≤ +2 vs the A-only build.

## Package C: ground (`src/puddles.js`, `src/clutter.js`, `src/exterior.js`)
- **C1. Crust → silt stain:**
  - Delete the additive crust and the `al=max(al,crust*.5)` boost.
  - Outside the edge, for m∈(−.2,.03), use a smooth low-freq noise (vW.xz·3, no `step`, no 60/m cells): `col*=1.-.18*s`, and output alpha `max(al,.25*s)` with a darkened col.
  - Inner silt ring: .35 → .25.
- **C2. Dung trails (clutter.js C4):**
  - Spacing jitter ±40%, lateral ±0.15, scale 0.6–1.4, non-uniform xz stretch 0.7–1.3, random yaw.
  - Skip 30% of the pats, and put straw on every 3rd.
  - Trail density fades along x.
- **C3. Washing (cheap):** bend each garment card about its vertical axis, with 3×4 segments and a 0.04 sag/curve, plus a 2nd darker back face via the same atlas. 0 draw calls.
- **C4. Lamp sprites:** 0.62/.5 → **0.8/.6** (exterior.js L478), a middle value that pairs with A4.
**Accept C:**
1. ext_lane bottom-left and ext_far bottom-left: no pale outlines. Pixels above the stone mean +25 inside the puddle rims < 0.3% of the crop.
2. ext_house: the rims read as darker wet silt.
3. ext_far: the trail reads as irregular, with no repeated pitch.
4. ext_far: the washing reads as cloth, not flat cards.
5. Calls change by ±0.

## Package D: kitchen and view-model (`src/level.js`, `src/textures.js`, `src/viewmodel.js`)
- **D1. Kitchen disc:** in the int_kitchen pose, toggle the candidates one at a time and measure the mean luma of px 560–740, 280–400:
  - the `ef` fan;
  - the `hs` halo;
  - the pendant halo sprites (L645);
  - the soot decals (L631);
  - SSAO, via `?nograde`.
  - Fix the one that raises it by ≥ 6. Paste the table.
- **D2. Stipple:** `limewash()` in textures.js: halve the high-frequency noise amplitude and double its scale. Clamp the speck contrast to ±6/255. Check the cloth texture used on the kitchen table for the same thing.
- **D3. Present (viewmodel.js):**
  - `present.scale` .42 → **.34**.
  - Seat it so the **fingers wrap the back-top edge**: the glove finger verts within the box footprint lie 0–4 mm outside its top or back faces, and the thumb overlaps the front-left face by ≤ 4 mm.
  - Move holdPos z −0.02.
  - On load, darken the present: box `material.color` 0xb8b8b8; bow 0x8a6a2a, roughness-like Lambert.
- **D4. Cuff:** at load, pull the glove-skin verts within 0.03 m of the cuff ring inward ×0.9 toward the wrist axis, so nothing green pokes through. Set the cuff to off-white 0xd8cfc0.
- **D5 (stretch, level.js):** dining basket grate in iron 0x1a1816, cradle 0.12, cheeks flush at x 10.58.
**Accept D:**
1. int_kitchen: no dark disc (patch luma ≥ G1 + 6), no visible wall stipple at 100% crop, and the range and window read.
2. vm.cjs: the present's screen bbox width is ≤ 150 px (G1 ≈ 190), overlap ≤ 6 mm, and ≥ 3 fingertips sit within 4 mm of the box faces.
3. ext_lane and int_playroom: the ribbon is no longer the brightest object. Ribbon p95 < lamp glass p95.
4. int_kitchen ≤ 405 calls.

## Integration (lead)
- The file sets are disjoint. Merge in the order D → A → B → C.
- Contracts between packages:
  - A owns all light intensities except `lights.kitchen`.
  - C4 assumes A4. If A4 fails accept 5, set C4 back to 1.12/.7.
- Then:
  - `node detail_loop/capture.cjs detail_loop/shots/g2`;
  - run `drawcalls.cjs` and `dcsplit.cjs` (ext_lane);
  - `npx vite build`, dist ≤ 30 MB.
- Judges re-score all 14 views. The regression watch list: int_parlour p95, int_study, ext_lane lamp cones, ext_up skyline, the view-model.
- Risk: A1 must never hide the house while the player is inside, or at the roof/chimney descent. Test `__snd.inside()` → int_parlour renders, and `startRoof()` → the house is not needed.
