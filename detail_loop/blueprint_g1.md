# Blueprint G1: graphics pass, round 1 of 2 (scope A, D, C, E, F, G; B is out of scope)
Inputs: STATE.md, score_r5_opus/sonnet, shots pud4 (ext_far, ext_up, ext_lane, ext_arch, int_kitchen, int_hall), and the source at 74e6af1.
Baseline: draw calls 396/181 (ext_lane/ext_far), 331/397 (parlour/kitchen); ≤490k tris; about 10 MB dist.
Caps: **ext ≤ 470, int ≤ 420, tris ≤ 520k, dist ≤ 30 MB**, 30 fps on an integrated GPU, so post.js may add at most ~1.5 ms at 960×540.
Tools: `node detail_loop/capture.cjs <dir>`, `PW=… node detail_loop/drawcalls.cjs`, `probe.cjs`, `q.cjs`, `vm.cjs`. Measure crops with `python3` + PIL (available).

## Observations that set priorities (from current shots and code)
- **Interior shadows go to pure black.**
  - Interior lighting is one flat `AmbientLight(0x262630,1.25)` plus falloff from 10 PointLights (level.js L600–611). There is no spatial fill.
  - int_kitchen: the left 40% and the floor read as RGB ≈ (10,8,8). `lights.kitchen` sits at y 0.5 inside/behind the range (7.9,0.5,10.4), so it barely reaches the room.
  - int_hall: the back door reads as a blue-grey void.
  - The toe `c+=vec3(.020,.024,.034)*…` (post.js) runs **before** the vignette, which multiplies it away.
- **Lamp light is round blobs, not shafts.**
  - The lamps are additive glow sprites (exterior.js L447, scale 1.12) plus a 12-tap bloom at only 2 radii (3 and 8 px), which causes the "ghosted double halos".
  - The mist warm term samples lamps only at the ray midpoint `pm`, so the fog has no lamp shafts.
- **Skyline.**
  - Timber shops have gables but no chimneys. The brick shops have a bare parapet with nothing behind it.
  - Nothing stands behind the far side, so the sky meets the roof edge.
  - ext_up has a floating tall slab above the jetty (around px 540,230).
- **CHANDLER is cut by brackets.** lane.js L255 places the knee brackets at `bxp=-wd/2+0.2+k*1.2`, y 2.94→2.44, at z 0.4–1.25. The sign sits at y 2.41–2.83, z 0.515, so the brackets stand in front of the lettering.
- **Arch vault.** `tileM` (lane.js L408) multiplies the albedo by a vertex ramp `1-0.4*|x|/R`. After the grade this is a flat brown wall.
- **View-model.** pud4 predates the rigged arm (fparms.glb, 11:01), so judge it only with vm.cjs. `holdPos (0.012,-0.056,0)` (viewmodel.js L165) ignores the present's bbox.

## Package A: interior irradiance volume, lamp shafts, grade (`src/post.js`, `src/main.js`, new `src/gi.js`)
**A1. Baked irradiance volume (P0; ends crushed floors; 0 MB, 0 draw calls).** New `src/gi.js`, `export function bakeIrradiance(level, ROOMS)`.
- **Grid:** x 0..11, z 0..11, cell 0.5 m (22×22), 2 layers (y 0.6 and FL2+0.6). Store in a `THREE.Data3DTexture` RGBA HalfFloat, linear filter, clamp.
- **Per cell:** sum over the house PointLights in `level.lights` (skip `amb`; use `userData.i0 ?? intensity`): `col*I*0.35/(1+d²*0.6)`. This is a one-bounce approximation.
  - Set a light's contribution to 0 if the segment cell→light crosses a wall. Wall = a `level.colliders` AABB with `y1 > 1.5` and thickness < 0.4. Use a slab test: about 968×10 rays, < 30 ms on the CPU.
  - Add a cool sky term 0.012·(0.55,0.62,0.8) for cells within 1.2 m of the front or back wall.
- **Smoothing and clamp:** blur 2×3×3 passes, **only between cells with the same `roomAt()`**, so no light leaks through walls. Clamp to 0.09 linear per channel; the darkest corners stay about luma 0.03 after the grade.
- **Shader injection:** at boot, before any material compiles (main.js, before `buildLevel`), patch `THREE.ShaderChunk`.
  - Add `varying vec3 vGiW` in `common`. Set it in `worldpos_vertex`, including the instanceMatrix case under `USE_INSTANCING`.
  - In `lights_fragment_maps`, append: `if(uGiOn>.5){vec3 g=clamp((vGiW-uGiMin)/uGiSize,0.,1.);irradiance+=texture(uGi,g).rgb*mix(.75,1.,wN.y*.5+.5)*uGiScale;}` with `wN=inverseTransformDirection(normal,viewMatrix)`.
  - Add the uniforms to `ShaderLib.lambert/phong/standard/physical.uniforms` before the first compile.
  - Sanity check: q.cjs `renderer.info.programs.length` must not double.
- **Switching:** `uGiOn` = 1 inside (main.js L408) and 0 outside. When it is on, lower `lights.amb` 1.25 → **0.7**, so the contrast comes from spatial variation instead of a flat lift.
- **Bake** once, after `buildLevel`, using D's light positions.
- **Fallback (if the chunk patch fails on r160):** one `THREE.LightProbe` whose SH is set from the volume's room mean, lerped over 0.5 s on `roomAt(player)`.

**A2. Grade toe and halos (P0), post.js.**
- Move the toe *after* the vignette and before the grain, as `c+=vec3(.026,.03,.04)*(1.-smoothstep(0.,.16,l))*(1.-photo)`.
- Bloom: 3 radii (2, 5, 9 px)·kk, 8 taps each, rotated per pixel by `hash(px)*6.28`. Weights .5/.33/.17, threshold .45, gain .16 → .14.

**A3. Volumetric lamp shafts in the mist (P0; 0 draw calls), post.js.** Inside `if(mist>.01)`, after `fm`:
- March **10 steps** from `cp` to `min(L,28.)`, jittered by `bayer(px)`.
- For each of `lampPos[6]`:
  - `d=p-lamp`;
  - `cone=smoothstep(-.15,.55,-d.y/length(d))`, so the light goes down and out and the cap shades above;
  - `inten=cone/(1.+dot(d,d)*1.1)`;
  - `dens=exp(-.9*max(p.y,0.))*(.55+.9*nz)`;
  - `sh+=inten*dens`.
- Then `c+=vec3(1.,.66,.34)*min(sh*stepLen*.055*mist,.35)`. Keep the old midpoint `warm` only for the colour of `mc`, at 0.4 weight.
- **Cost:** if frame time goes up by more than 1.5 ms, march 6 steps with a stronger jitter.
- **main.js:** `lampPos` = the 5 `ext.lamps` plus `scene.getObjectByName('archLamp')` (B names it), with a fallback of world (-18.5,3.2,-2.3). The array grows from 5 to 6.

**A4.** main.js L84: raise `glove` light 0.12 → 0.2 if the arm reads as a dark stub.

**Accept A:**
1. int_kitchen left-half mean luma is **≥ 22** (was ≈ 9). The int_playroom bottom third and the int_nursery floor are ≥ 18.
2. The brightest 5% of pixels in int_parlour change by < 8%.
3. int_hall: the back door's outline is visible.
4. ext_lane, ext_far, ext_arch: warm cones under each lit lamp fade into the fog, with no hard edges at walls.
5. No double halo rings in ext_lane or int_parlour.
6. Draw calls change by no more than ±2.

## Package B: far-side silhouettes and signs of life (`src/lane.js` only)
- **B1. Brackets (P0):** keep only `k=0` and `k=last`, at `bxp=±(wd/2-0.18)`, outboard of the 0.9·wd sign. Pendants follow them.
- **B2. Chimney stacks on every timber shop:** at a party wall, alternating sides with i.
  - Stack `bx(stockBrick,0.75,1.8,0.9,±(wd/2-0.4),8.05+gh*0.55,0.6)`, plus a `dress` cap 0.85×0.1×1.0.
  - 2–3 `potM` pots (0.1/0.13 radius, h 0.5, 6 segments), with heights varied by ±0.08.
- **B3. Behind the brick-shop parapets:** a `slate` prism from y 8.6 with a 2.2 m ridge, depth 5, at z −0.5. Plus one flat-roof dormer per shop: a 1.1×1.0×0.9 box in `slateP` with a `sash()` front.
- **B4. Tenements:** a 0.75 m `stockBrick` parapet above the cornice with a `dress` coping 0.12×0.4. On i=5, a 3-step gable end.
- **B5. Back-row skyline (P0 for ext_far/ext_up):**
  - 8 masses at z = LANE_Z−7…−11, x −20…30, heights 11–21 m, in the **`dark` material** (same bucket: +0 draw calls).
  - Alternate pitched and parapet tops, with 1–3 stacks with pots each.
  - 6 lit window quads (lit `glassM` colours, 0.5×0.8).
  - Under 3k tris.
- **B6. Chimney smoke:** one InstancedMesh of 7 planes (0.9×3.5) on pots visible in ext_up and ext_far, billboarded about y.
  - Shader: 2-octave scrolling noise; colour (.34,.36,.4); opacity ≤ .28; `depthWrite:false`; fog on.
  - 1 draw call.
- **B7. Window silhouettes (F):** 2 alpha cards, a head and shoulders plus a woman with a candle (canvas 128×256, #050404, alpha .9).
  - Place one between a lit `leadedLit` glass and its bars (zp+0.035) on BUTCHER's first floor, and one in a lit tenement `sash()` (force `lit` there).
  - ±0.06 m drift with a 9 s period. One material.
- **B8. Passer-by (F):** a shawled woman with a basket, as an alpha card 0.55×1.62 (#060506), billboarded about y, with a 2-frame UV walk at 0.45 s.
  - She crosses at x 19.5 from z −4.0 to −0.8 in 7 s, pauses 2 s, returns, then waits 25 s (wall-clock time).
  - **Never in the stranger's band, x 24–27.** Smaller and lighter than the stranger.
- **B9. Arch vault (G):**
  - `tileM` ramp `1-0.4*` → `1-0.22*`; `color.setScalar(1.35)`; `emissive 0x120c07` with `emissiveMap=tileM.map`.
  - `archLamp` distance 7 → 9, intensity 3.5 → 4.2, and `name='archLamp'`.
- **B10.** Probe ext_up px (540,230). If the slab is a detached mass or chimney, ground it or delete it.

**Accept B:**
1. ext_far: "CHANDLER" is fully legible. ext_shops: "PAWNBROKER" is fully legible.
2. ext_far and ext_up: a broken skyline (stacks, pots, dormer, back row) and at least 2 smoke plumes.
3. ext_far or ext_lane: one window silhouette.
4. ext_far: the passer-by is visible deep in the lane. Set her phase so she is mid-crossing when capture reaches ext_far, about 7.5 s after `start`.
5. ext_arch: the vault brick courses read in the left 40%.
6. ext_lane ≤ 430 draw calls; tris ≤ 505k.

## Package C: ground storytelling (`src/clutter.js`, `src/exterior.js`, `src/puddles.js`)
- **C1. Mud in sett joints (P0):** in `roadMat.onBeforeCompile` (exterior.js L158), where `nj.z<.93` (a joint), mix the diffuse toward `vec3(.16,.11,.07)*.55`.
  - Weight: joint × (.5+.5·world noise at 0.7 m) × (1+.8·nearKerb), with nearKerb from world z via `s`.
  - Joints by the kennel: roughness ×0.6.
- **C2. Wet kennel streaks:** one merged decal mesh (MeshStandard, transparent, polygonOffset −2, roughness .12, 0x0d0b09, alpha from a 64×512 streak canvas). It lies on `roadH` along the kennel and from each downpipe foot to the kerb channel. 1 call, on layer 2.
- **C3. Puddle rims (puddles.js shader):**
  - Inner silt ring: `a=sm(0,.18,m)*(1-sm(.18,.45,m))`, then `col*=1.-.35*a`.
  - Outer crust: at m∈(−.12,.02) with noise > .2, add `vec3(.13,.12,.1)*.5`.
  - Shape noise amplitude .12 → .2, plus a 13× octave, to kill the stamped discs. **Keep `puddleAt` in step.**
- **C4. Dung trails:** 4 trails of 8–14 pats along the wheel tracks (z −2.0/−2.6, x −12…20, 0.35–0.9 m apart, tapering), plus straw. Put them in the existing dung InstancedMesh: +0 draw calls.
- **C5. Low posters:** 8 bills at 0.35–0.9 m, torn, with a mud-splash band in the atlas. Place them on the far-side stallrisers (z −4.27/−4.58) and our side (−0.428). Same mesh.
- **C6. Lamp sprites** (exterior.js L447): scale 1.12 → **.62**, opacity .7 → .5. This depends on A3.
- **C7.** ext_house cracked sash: the "louvred vent" → a crumpled newsprint pane (exterior.js L230).

**Accept C:**
1. ext_lane, ext_far, ext_arch: brown joints near the kerbs and a continuous wet kennel streak.
2. ext_lane, ext_house: irregular puddle edges with a dark rim and a pale crust.
3. ext_far: a dung trail.
4. ext_lane or ext_shops: posters below 1 m.
5. ext_lane: smaller lamp blobs.
6. Draw calls up by ≤ 3.

## Package D: interior lights, hall and kitchen, view-model (`src/level.js`, `src/viewmodel.js`)
- **D1. Kitchen (P0):**
  - `lights.kitchen` → `pl(0xff8a40,2.6,6.5,7.9,0.95,9.9)`, in front of the firebox. No new PointLight.
  - A table candle: a MeshBasic flame 0xffc070 plus a 0.4 m additive halo 0x8a5020 at .35 opacity.
  - The D4 ember fan as additive 0x8a3a10 at .5 with a radial falloff.
  - A `poolM` moon-pool on the floor under the kitchen window.
- **D2. Hall door:** fanlight → MeshBasic 0x6a5a40 with 3 bars (0x1a1410), plus a 0.03×1.2 glint strip 0x55607a on the door glazing. `lights.hall` distance 8 → 10.
- **D3. GI-safe lights:** every house light must sit inside its ROOMS AABB and at least 0.15 m off the walls; A1 treats a light inside a wall as occluded. Move `lights.street` z 0.5 → 0.7.
- **D4. Present seat (G), in `placePresentAtPalm`:**
  - Compute `Box3.setFromObject(present)` in holder space.
  - `holdPos.y = palmTopY − box.min.y + 0.004`, with palmTopY from the palm mesh bbox. Centre x over the palm, with the thumb about 0.01 inside the front-lower edge.
  - Re-apply after `draw`.
- **D5.** int_playroom: tilt one doll group z +0.4 and lay one face-down by the chest. This is placement only.

**Accept D:**
1. int_kitchen: the range, the table props and a warm floor falloff are visible, plus the moon-pool at the right edge.
2. int_hall: the fanlight bars and the door glint.
3. int_playroom: a slumped doll.
4. vm.cjs: the present overlaps the glove by ≤ 6 mm, and ≥ 30 px of the glove shows in the ext_lane pose (paste the numbers).
5. int_kitchen ≤ 405 draw calls.

## Integration
- Run the packages in parallel; their files are disjoint. Merge in the order D → A → B → C.
- Contracts between packages:
  - B names `archLamp`.
  - D keeps `level.lights` and `level.colliders` in the same shape.
  - C6 depends on A3; revert C6 if A3 is dropped.
- Then:
  - capture the 14 views into `shots/g1/`;
  - run `drawcalls.cjs` (ext ≤ 470, int ≤ 420; tris ≤ 520k);
  - `npx vite build`; dist ≤ 30 MB.
- Risks:
  - **A1 patches every material:** gate it with `uGiOn`. ext_lane with GI off must match pud4.
  - **A3 cost:** drop to 6 steps.
  - **B8 must not read as a gameplay threat.**
- G2 is reserved for the judges' flags and for leftovers from C7/D5.
