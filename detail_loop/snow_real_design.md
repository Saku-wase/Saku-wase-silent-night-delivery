# Realistic snow: design (branch `claude/snow-real`)

Ask: more realistic falling snow (shape, size spread, drift/sway, glints in gas-lamp light) and settled snow (soft, rounded, shaded instead of a ragged alpha cut-out), "a little more" of it, still dark and stealthy. Base `origin/main` 6b2df44. It merges after `claude/blender-road`, so all changes stay in `src/snow.js` plus a tuning block in `src/roofsnow.js`; no `SN.*` caller, `src/stage*`, `stage/` or `tools/stage_*` file changes. Shots: `detail_loop/snow_real/`, medium, 960×540, `?debug&nolock&q=medium&notutorial&noopening`, `snow_real/shots.cjs`.

## 1. Diagnosis: why the snow looks fake now

![lane](snow_real/before_lane.jpg) ![market](snow_real/before_market.jpg)
![ledge from below](snow_real/before_ledge_zoom.jpg) ![market drift](snow_real/before_drift_zoom.jpg)

### Settled snow (`snowMat`, `slab`, `drift`, `ridge`, `finishPart`)

| # | Cause in code | What you see |
|---|---|---|
| S1 | `powderTex` is binary noise (`n > 0.27 ? 255 : 0`) + `alphaTest: 0.5`. | Hard pixel-staircase edges with holes, eroded further by mips at distance; market drifts get a spiky "grass" fringe (`before_drift_zoom`). |
| S2 | `DoubleSide` + alpha holes + a 1.8 cm sheet. | Edge-on from below it is a white/black **zebra dash** (fanlight and window heads, `before_ledge_zoom`); white hexagons under the pawnbroker awning. |
| S3 | `slab` is `(o.h ‖ 0.012)·1.5` = 1.8–3.3 cm thick; the wedge is low at the **front**, 8 mm short of the edge. | Eye height is 1.55 m, so sills and lintels are seen from below and their snow is invisible: the facades read nearly snowless (`before_lane`). |
| S4 | `finishPart` runs `toNonIndexed()` then `computeVertexNormals()`, discarding `ridge`'s smooth normals. | Faceted snow: each 20 cm column is a flat plane. |
| S5 | `emissive: 0x8d9cb4` (~0.27 linear). | Even glow on top, front and underside: unshaded paper. ~10× brighter than roof snow (emissive ~0.02), so ledge and roof snow do not match. |
| S6 | Taper floor 0.35; open sheet ends. | Abrupt ends with a visible cross-section. |
| S7 | Column noise `0.75+0.5·vnoise` per 0.2 m; drift `gaps 0.38`. | Saw-tooth tops; drifts break into white tongues that look like road decals (`before_market`). |

### Falling snow (`makeFlakes`, `flakeLit`)

| # | Cause in code | What you see |
|---|---|---|
| F1 | `l.pts.position.set(cx, cy-7, cz)` every frame: the flake boxes are **camera-locked**. | The field travels with the player; flakes never stream past when walking or turning. The strongest fake cue. |
| F2 | `gl_PointSize` capped at `min(size+3, 8)` px; far flakes 0.6–1 px at full alpha. | No near/big flakes, no depth; far flakes are hard shimmering pixels. |
| F3 | One radial-gradient disc, one size per layer. | All flakes are the same ball; no clumps, no size spread. |
| F4 | `sin(t·0.6+ph)·sway + 0.12`, same frequency/amplitude for all; no gusts or turbulence. | The field sways in unison like a curtain. |
| F5 | Lamp term `exp(-d²/7)`: a 1.9 m sphere round the lamp head; sine twinkle on all. | Only flakes at the head light up (warm bokeh, `before_market`); none in the lit cone below; no back-lit sparkle or streak; the twinkle is a slow pulse, not a glint. |
| F6 | 2 `Points` (2 calls); a 1,640-flake JS loop uploads 20 KB per frame; `Math.min(1, f)` clamps high (1.4) to medium. | CPU cost; high = medium (bug). |
| F7 | `Math.random()` positions. | Before/after shots are not comparable. |

Roof snow (`roofsnow.js`) is already a soft shader blanket that reads well (round 8); it only gets a small amount bump (§3.5).

## 2. Falling snow: techniques

Everything stays one `PointsMaterial` patched in `flakeLit` (key `flakelit2`), and the two layers become **one `Points` object**. Motion moves to the vertex shader, so the geometry is static and nothing is uploaded per frame.

### 2.1 Buffers (built once, with their own LCG, not the shared `rnd`)

Add `let fs = 90210; const frnd = () => …` (a private LCG, the same formula as `rnd`) so that flakes are reproducible and never touch the ridge/frost stream. The puff texture keeps using `rnd()`: its 36 draws stay first in the stream.

- `position` = base point in the band's box `[0,R)×[0,H)×[0,R)`.
- `aF` (vec4) = `(phase 0..1, fallSpeed m/s, sizeMul, band R)`.
- `aG` (vec4) = `(atlasCell 0..3, spin rad/s, flutterAmp m, band H)`.

There are three bands. The buffer order interleaves them (near, mid, far, mid, far, …) so that any `drawRange` prefix keeps the band ratio.

| band | R (m) | H (m) | count (high buffer) | base size (m) | notes |
|---|---|---|---|---|---|
| near | 5 | 5 | 180 | 0.030 | defocused, soft, alpha 0.35–0.5 |
| mid | 16 | 12 | 960 | 0.040 | main read |
| far | 30 | 16 | 1,320 | 0.045 | min 1.5 px, alpha energy-scaled |

The buffer holds 2,460 flakes, sized for high quality. `drawRange` is 1.0 on high, 0.78 on medium (1,920, **+17 % over today's 1,640**, "a little more"), and 0.4 on low (985). This also fixes the high-quality clamp. Medium is the reference tier.

**Size distribution:** `sizeMul = 0.55 + 1.7·u³` (u uniform). Most flakes are small and a few are large clumps.

**Shapes** (share; fall speed in m/s, wet snow near 0 °C falls at about 1 m/s; flutter amplitude):

| Shape (atlas cell) | Share | Fall speed | Flutter |
|---|---|---|---|
| Soft disc (0) | 45 % | 0.6 + 0.25·sizeMul | 0.04–0.10 m |
| Clump (1) | 35 % | 0.75 + 0.2·sizeMul | 0.06–0.14 m |
| Pellet / graupel (2) | 12 % | 1.3–1.7 | 0.01 m |
| Star (3) | 8 % | 0.5–0.7 | 0.12 m |

### 2.2 Sprite atlas (replaces `flakeTex`)

A 128×128 canvas: 2×2 cells of 64 px with 3 px transparent padding, built with `hash()` only (no `rnd`), `generateMipmaps = false`, `minFilter = LinearFilter` (no cell bleed).
- Cell 0, soft disc: Gaussian, σ ≈ 0.22 of the cell, slightly brighter core.
- Cell 1, clump: 4–6 overlapping small soft discs offset by `hash(k, …)` (the dominant real shape near 0 °C).
- Cell 2, pellet: small dense disc, σ 0.12, opaque core.
- Cell 3, star: faint six-armed dendrite (3 lines at 60°, 1.5 px, fading) over a soft disc; reads only near and lit.

### 2.3 Vertex shader (replace `#include <begin_vertex>`, then patch after `#include <project_vertex>`)

New uniforms: `uCam` (camera pos), `uFT` (time), `uWind` (vec2, integrated wind offset, m), `uLamps[6]` (the existing `flakeLamps`), `uPx` (vec2: min 1.5 px, max `22·res.y/540` px), `uQ` (0/1/2).

```glsl
vec3 p = position; float R = aF.w, H = aG.w, ph = aF.x, sp = aF.y;
p.y -= sp * uFT;                                   // fall
p.xz += uWind * (0.7 + 0.3 * aF.z);                // shared gusting wind (bigger clumps catch more)
float w = 1.3 + 2.2 * fract(ph * 7.13);            // per-flake helical flutter (1.3-3.5 rad/s)
p.x += aG.z * sin(uFT * w + ph * 6.283); p.z += aG.z * cos(uFT * w * 0.9 + ph * 4.1);
p.x += 0.22 * sin(p.y * 0.8 + uFT * 0.7 + p.z * 0.35);   // cheap divergence-free-ish turbulence
p.z += 0.22 * sin(p.y * 0.7 - uFT * 0.6 + p.x * 0.30);
vec3 c0 = uCam - vec3(R, H, R) * 0.5;
p = c0 + mod(p - c0, vec3(R, H, R));                // WORLD-anchored field, wrapped round the camera (fixes F1)
vec3 e3 = min(p - c0, c0 + vec3(R, H, R) - p);     // distance to the wrap boundary
vEdge = smoothstep(0.0, 0.12 * R, min(min(e3.x, e3.z), e3.y));
vec3 transformed = p;
```

The `Points` object stays at the origin (identity matrix), `frustumCulled = false`. `uFT` is not wrapped: float32 at t = 10⁴ s is ~1 mm.

After `project_vertex`:

```glsl
float vz = -mvPosition.z;
// lamp light: falloff over the lit pool (not just the head), stronger below the lamp, plus forward scatter when back-lit
float lg = 0.; vec3 vd = normalize(p - cameraPosition);
for (int i = 0; i < 6; i++) { vec3 d = uLamps[i] - p; float d2 = dot(d, d);
  float cone = 0.35 + 0.65 * smoothstep(-0.2, 0.6, d.y * inversesqrt(d2 + 1e-4));
  float fwd = pow(max(dot(vd, d * inversesqrt(d2 + 1e-4)), 0.), 6.);
  lg += step(0., uLamps[i].y) * cone * (1. + 2.5 * fwd) / (1. + d2 * 0.30); }
vLg = min(lg, 2.0);
float px = gl_PointSize * aF.z;                               // size attenuation already applied by three
float nearK = 1. - smoothstep(0.6, 1.8, vz);                  // defocus band
px *= 1. + 0.8 * nearK;
vStr = (uQ > 0.5) ? clamp(vLg - 0.25, 0., 1.) * clamp(sp * 0.9, 0., 1.4) : 0.;   // 1/30 s shutter streak, lit flakes only
float pxc = clamp(px * (1. + 1.4 * vStr), uPx.x, uPx.y);
vA = vEdge * smoothstep(0.25, 0.7, vz) * min(1., (px * px) / (uPx.x * uPx.x)) * (1. - 0.55 * nearK);   // near fade, sub-pixel energy, bokeh dimming
vRot = ph * 6.283 + aG.y * uFT; vCell = aG.x;
vGl = (uQ > 0.5) ? pow(max(0., sin(uFT * (3. + 5. * fract(ph * 3.7)) + ph * 40.)), 24.) : 0.;   // facet glint: short, rare flashes
gl_PointSize = pxc;
```

### 2.4 Fragment shader (replace `#include <map_particle_fragment>`)

```glsl
vec2 pc = gl_PointCoord - 0.5;
pc.x *= 1. + 1.4 * vStr;                         // the point grew by (1+1.4 vStr): squeeze x back -> a vertical streak
float cr = cos(vRot), sr = sin(vRot); vec2 q = mat2(cr, -sr, sr, cr) * pc;
vec2 cell = vec2(mod(vCell, 2.), floor(vCell / 2.));
vec4 mc = texture2D(map, (clamp(q + 0.5, 0.03, 0.97) + cell) * 0.5);
float lit = clamp(vLg, 0., 1.);
diffuseColor.rgb *= mc.rgb;
diffuseColor.rgb = mix(diffuseColor.rgb * 0.55, vec3(1.0, 0.84, 0.55), lit * 0.8);   // unlit flakes are dim blue-grey (dark mood), lit ones warm
diffuseColor.rgb += vec3(1.0, 0.92, 0.75) * vGl * lit * 1.5;
diffuseColor.a *= mc.a * vA * (0.55 + 0.6 * lit) / (1. + 0.6 * vStr);                  // streaks keep their energy
```

Unlit flakes get **dimmer** (×0.55); they come alive only in lamp light, which keeps the street dark (the stealth read). `opacity` 0.9, `depthWrite: false`, `transparent`, fog as before.

### 2.5 CPU side (`root.update`)

The per-flake loop and `needsUpdate` are deleted. Per frame: `uCam ← (cx,cy,cz)`, `uFT ← t`, `uQ` from `window.__quality`, `uWind += wind·dt` with `wind = (0.14, 0.04) + 0.32·(vn1(t·0.13) − 0.5)·(1, 0.4)` (`vn1`: 1D smooth noise from `hash`; a gentle gust every ~8 s). `uPx.y` from `innerHeight·devicePixelRatio`, re-read once per second. Breath puffs unchanged.

Not done (budget): occlusion under awnings/arches/viaduct, accumulation, screen-space motion blur.

## 3. Settled snow: techniques

`snowMat` and every ridge stay **one merged mesh per flush** (`snowDust` and its `snowDustLod` twin), so draw calls do not change. All tuning lives in one exported block at the top of `snow.js`:

```js
export const SNOW = {
  slabH: 2.3,      // was the hard-coded 1.5: sill/lintel thickness multiplier -> 2.8-5 cm
  padH: 2.0,       // pads / chimney caps / flat tops
  lip: 0.014,      // front lip overhang past the ledge edge (m)
  lipDrop: 0.010,  // how far the lip curls below the ledge top (m) -> visible from the street
  driftH: 1.3, driftD: 1.15, driftGaps: 0.30,   // drifts a little taller/deeper, fewer gaps (was gaps 0.38)
  colNoise: 0.30,  // per-column height noise (was 0.5)
  slabStep: 0.25,  // column step for slab ridges (was 0.2): smooth normals hide the coarser columns
  cling: 1.2,      // multiplier on clingSnow amount (uniform only; the cache key keeps the passed amount)
};
```

### 3.1 Rounded profiles instead of alpha holes

In `slab()`, the full-resolution profile uses 6 points (5 bands, was 4 points). Smooth normals make 5 bands read round. Here `H = h·slabH`, `l = SNOW.lip`, `dr = SNOW.lipDrop`, and the front is `+d/2`:
- **Ledge (wind-packed against the wall, rounded front lip):**
  `[-d/2,0] [-d/2+0.006,0.8H] [-d/6,H] [d/2-0.012,0.74H] [d/2+l,0.32H] [d/2+0.6l,-dr]`
- **Pad (`o.pad`):** a symmetric pillow with a small lip on both sides:
  `[-d/2-0.6l,-dr] [-d/2,0.5H] [-0.3d,H] [0.3d,H] [d/2,0.5H] [d/2+0.6l,-dr]`

In `drift()`, the profile uses 6 points (was 5), with a wall meniscus, a convex body and a feathered toe. Here `H = h·driftH`, `D = d·driftD`:
`[0,0] [0.01,0.9H] [0.15D,H] [0.45D,0.7H] [0.75D,0.25H] [D,0]`

The opening peak has only about 40k triangles of headroom (§4.1), so do **not** go to 7 points.

End points sit on the surface, so the strip closes onto the ledge or ground without alpha. The lip wraps over the ledge front and shows from 1.55 m eye height as a rounded white bead under every sill, lintel and string course (fixes S3).
- **Distance twin:** `ridge` gains `o.coarsePts`; `slab`/`drift` pass a 4-point version (`[first, 0.4 back, front-lip top, last]`) to the `coarse` build only, so `snowDustLod` tris stay put (opening peak).
- **Ends (S6):** taper `a *= t*t*(3-2t)` to 0 (was 0.35 + 0.65t) over `min(0.25, len/4)`.
- **Noise (S7):** `a = 1 - colNoise/2 + colNoise·vnoise(k·0.5 + off, 3.1)`, `f = 0.92 + 0.16·vnoise(…)`. Gaps stay geometric, never alpha; `hard` gaps (ridge-pad LOD) unchanged.
- **Smooth normals (S4):** in `finishPart` drop `ng.computeVertexNormals()` (`applyMatrix4` transforms `ridge`'s indexed normals and `toNonIndexed` copies them); keep `if (!ng.attributes.normal) ng.computeVertexNormals()`.
- **UV:** `uv = (x·1.6 + off, j/(P-1))`: `v` is the **profile parameter** used for contact darkening. `add()` cone caps keep their cylinder UVs (v 0→1 bottom to top, same effect).

### 3.2 `snowMat`: soft shading, no alpha

```js
export const snowMat = new THREE.MeshLambertMaterial({ color: 0xdfe6f2, emissive: 0x000000, side: THREE.DoubleSide });
snowMat.userData.roofSnow = true;   // MUST: without alphaTest, roofSnow() would otherwise patch it a second time
snowMat.onBeforeCompile = (sh) => { sh.uniforms.uLamps = flakeLamps; /* vertex: varying vSW (world pos); fragment below */ };
snowMat.customProgramCacheKey = () => 'snowsoft1';
```

- No `map`, no `alphaTest`; delete `powderTex`.
- `DoubleSide` stays: same variants, and three flips back-face normals so undersides shade dark.
- The `snowsoft1` key keeps the program distinct; a plain Lambert could otherwise share another material's program and the count would *drop* to 555 (also a break).

Fragment code goes after `#include <emissivemap_fragment>`, the same hook as `roofsnow.js`, where `normal` and `diffuseColor` exist:

```glsl
vec3 wn = normalize(normal * mat3(viewMatrix));           // world normal (already flipped on back faces)
float up = clamp(wn.y, 0., 1.);
float t = vSnowV;                                          // profile parameter, from uv.y (see note)
float contact = smoothstep(0., 0.14, t) * smoothstep(1., 0.86, t);
float grain = 0.92 + 0.08 * svn(vSW.xz * 38. + vSW.y * 11.);
diffuseColor.rgb *= grain * mix(0.62, 1.0, contact);       // thin edges darken into the stone: soft contact, no hard rim
// soft top-lighting: a cold sky fill that is strong on top, weak on fronts and faint on undersides -> blue shadow side
totalEmissiveRadiance += vec3(0.024, 0.030, 0.046) * (0.25 + 0.75 * up) * contact;
// lamp wrap (subsurface-like): warm light leaks round the curve, so lamp-side snow glows softly instead of cutting off at n.l = 0
float lw = 0.; vec3 V = normalize(cameraPosition - vSW);
for (int i = 0; i < 6; i++) { vec3 d = uLamps[i] - vSW; float d2 = dot(d, d);
  lw += step(0., uLamps[i].y) * (0.55 + 0.45 * dot(wn, d * inversesqrt(d2))) / (1. + d2 * 0.22); }
totalEmissiveRadiance += vec3(1.0, 0.70, 0.40) * 0.030 * lw;
// sparkle: sparse world-space cells that flash as the view direction changes; stronger near lamps, faded with distance (no shimmer far away)
vec3 cl = floor(vSW * 55.); float hh = fract(sin(dot(cl, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
float fc = fract(hh * 13.7 + dot(V, vec3(3.1, 1.7, 2.3)) * 1.6);
float spk = step(0.986, hh) * smoothstep(0.92, 1., fc) * up * (1. - smoothstep(3., 11., length(cameraPosition - vSW)));
totalEmissiveRadiance += vec3(0.85, 0.92, 1.0) * spk * (0.05 + 0.9 * min(lw, 1.));
```

`svn`/`sh2` are `clingSnow`'s value-noise helpers (copy inline). Without `map`, `vUv` is not defined, so the vertex shader adds `varying float vSnowV; … vSnowV = uv.y;` (the `uv` attribute is always declared in three's vertex prefix) and `varying vec3 vSW` (world position).

**Brightness target:** moonlit ledge snow about 1.2–1.5× roof-snow luma (not ~10×). In the 3-spot shots, snow-pixel median luma ≤ before while snow-pixel **area** goes up: more snow, not brighter.

Wetness: the contact term takes a drift's toe to 0.62× albedo, which reads as slush against the wet cobbles; no extra code.

### 3.3 Cling snow on walls (`clingSnow`)

Key unchanged (`'cling' + amount`); uniform `amount·SNOW.cling`; softer patches `smoothstep(0.50+nb, 0.70+nb, sn)` (was 0.52/0.64); emissive `vec3(0.78,0.84,0.96)` → `vec3(0.30,0.33,0.40)` so lamps shade it like the ledges.

### 3.4 Ground edges

Drifts get the new profile and amount (§3.1). `stagedeco.js` `groundBreakup` decals and lumps are **not** touched (clear of the road work); revisit after the merge if they clash.

### 3.5 Roofs (`roofsnow.js`, a tuning change only)

Cover ramp `smoothstep(0.55…, 0.8…)` → `(0.50…, 0.76…)`; albedo `(0.54,0.60,0.72)` → `(0.60,0.66,0.78)`; emissive floor 0.020/0.024/0.034 → 0.024/0.029/0.040; `KEY` unchanged. The round-8 roof-plane snow share should rise 3–8 points without clipping.

## 4. Budget plan

Baseline values are measured on this branch before any change. They come from `op2_perf.cjs medium` (opening step 2 s) plus the 3-spot script. See §4.1.

| Budget | Now | After (planned) | How |
|---|---|---|---|
| Programs | 556 everywhere | **556** | Programs replaced in place: `snowMat` → key `snowsoft1`, excluded from `roofSnow`; the two flake materials (already one program) → one material `flakelit2`; cling/roofsnow keep keys. No new materials, lights or variants. |
| Calls outside (medium) | max 442 (≤ 450) | **441** | Flake layers merge into one `Points`; settled snow stays one mesh per flush. |
| Calls inside | max 394 (≤ 400) | ≤ 394 | |
| Triangles | opening peak 459k at t = 34 s (step 2 s); street ≤ 338k; kitchen 447k | opening peak ≤ 482k; street +≤ 15k | Slab bands 3→5 with column step 0.2→0.25 gives ×1.33. Drift bands 4→5 gives ×1.25. The LOD twin keeps 4-point profiles, so it does not change. Fallback if the peak exceeds 490k at step 0.25: drift step 0.24→0.30, then the ledge back point `[-d/2+0.006,0.8H]` is dropped. |
| Settled snow tris (all chunks, full) | 63.5k (LOD 29.4k) | ≤ 85k (LOD ≤ 31k) | Read from `__snd.city.stats.snowDustTris`. |
| CPU / frame | 1,640-flake loop + 20 KB upload | ~0 (uniforms) | Motion on the GPU. |
| GPU | 2 point draws ≤ 8 px | 1 draw ≤ 22 px; near band worst case 180×22² ≈ 87k px; 6-lamp loop per vertex (2.5k) and per snow fragment | FPS within 10 % (§5). |
| Memory | textures 64 + 16 KB | atlas 64 KB | −16 KB |
| Determinism | 1 `rnd()` per ridge, puff 36, frost | **unchanged** | No new `rnd()`; variation from `hash()` or the ridge's `off`; flakes use own LCG `frnd`; `textures.js` `rnd` untouched. |

### 4.1 Measured baseline (this branch, medium, software GL)

`op2_perf.cjs medium`, opening sampled every 2 s. Re-run at step 0.25 in step 1 of §6, because the true peak may be a little higher.

| State / view | calls | tris |
|---|---|---|
| opening max (t = 34 s) | 442 | 459.5k |
| opening t = 36 / 38 / 40 | 439 / 435 / 410 | 452k / 445k / 426k |
| start_E / start_W / start_NW | 285 / 86 / 65 | 338k / 101k / 77k |
| lane_E | 263 | 322k |
| roof | 194 | 327k |
| parlour / kitchen | 316 / 394 | 388k / 447k |
| programs | 556 in ready, openingStart, play, playViews, pause, roof, inside | |
| `snowDustTris` [full, LOD] | 63,462 / 29,442 | |
| 3-spot fps (10 frames, SwiftShader) | lane 1.97, ledges 2.04, market 2.28 | |

Settled snow by chunk, full/LOD tris: lane 22.8k/19.4k, market 10.6k/2.9k, alleyS 6.8k/2.4k, roadEnd 6.1k/1.6k, alleyN 4.6k/1.3k, stn 4.5k/0.6k, road1 and road2 3.6k/0.7k each, road3 0.8k/0.04k.

The opening peak (442 calls, 459k triangles) is the binding constraint for both draw calls (8 spare) and triangles (about 40k spare).

### 4.2 Determinism and the Blender stage pipeline

- `snow.js`'s `rnd` is private, but its **order** is shared: puff texture (36 draws, module load), frost crystals (`frostGlass`, exterior L103), then one draw per `slab`/`drift` across exterior, lane, stage and stagekit. Rule: **exactly one `rnd()` per `ridge()`, including `o.none`**, none anywhere else (flakes included). Frost and every ridge's `off` then stay identical.
- `stage_layout_test.cjs` records `snowDust` meshes as `{count}` only (L38) and skips `ext.snow` (the flakes, L20). The `snowDust`/`snowDustLod` vertex counts **will change**, so re-baseline cleanly: on `main` after `claude/blender-road` merges, `--save` the market chunks and `--scene lane`; on the snow branch `--cmp`. The only allowed diffs are `count` entries of `snowDust`/`snowDustLod` (list them in the impl doc). Every other triangle, collider, lamp, cover, NPC value and `rndSeed`/`rndCalls` must compare equal. Do **not** edit the test to hide snow.
- `stage_check.mjs` / `stage_roundtrip*.cjs` read JSON and colliders only; run them anyway.
- Merge: rebase on `main` after the road branch. `stage.js` (road drifts, L49) is not edited, so no conflict; if the road work moves those `SN.drift` calls into data code, the new shape still applies (it lives in `drift()`).

## 5. Test list

Dev server `npx vite --port P --strictPort`; headless Playwright, long timeouts (`ready` ≈ 2 min on software GL).

1. **Build:** `npx vite build` with 0 errors. 0 console errors in every script below.
2. **Programs:** `PORT=P op2_perf.cjs medium` and `… medium tut`: 556 in ready / openingStart / play / playViews / pause / roof / inside; `low` and `high` once each.
3. **Calls/tris** (same runs, step 0.25): outside ≤ 450 and ≤ baseline (expect −1); inside ≤ 400; every view ≤ 500k, opening peak ≤ 490k; `snowDustTris` ≤ [85k, 31k].
4. **Behaviour:** `drunk_test.mjs` ALL PASS; `PORT=P tut_train_test.cjs` ALL PASS; `markers_test.cjs P` 0 fails (snow is no occluder, but the lips stick out 1.4 cm); `PORT=P op2_t7.cjs` and `op2_t7.cjs tut`: skip == natural end, 0 mismatches.
5. **Layout:** `stage_layout_test.cjs --cmp` against the re-baseline: only `snowDust` `count` diffs (§4.2). `node tools/stage_check.mjs` OK.
6. **Screenshots**, before/after, medium, `node detail_loop/snow_real/shots.cjs P DIR before|after` (flakes are reproducible once `frnd` exists). Spots: `ledges` (4, −2.2), yaw π, pitch 0.35 (No. 28's door, fanlight and window heads from below = `before_ledges_below.jpg`); `lane` = lamp (2.9, 3, −3.3) seen from 7 m; `market` = (−30, −79), yaw 135°. Also a `roof` shot (`startRoof`, `roofT = 60`).
   - **Pass:** sills and lintels show a continuous rounded lip from the street; no zebra dashes, pixel staircase or spiky fringe; top brighter than front, lamp side warm; whole-frame median luma within 4 % (PIL); flakes stream past when `tp` moves the camera 1 m between two frames 0.5 s apart (they did not before).
7. **FPS:** `PORT=P perf.cjs before|after`, 2 runs each, median: per-segment mean frame time ≤ +10 %; `tickJs` should drop (no flake loop). `shots.cjs` also prints per-spot fps.
8. **Quality tiers:** `?q=low` about 985 flakes, no streak or glint, same snow shading; `?q=high` 2,460 flakes (more than medium; the clamp bug is fixed); live `setQuality` changes the count with no new program.

## 6. Implementation steps (for a Sonnet agent)

Work in `/home/user/snd-snow` on `claude/snow-real`. Touch only `src/snow.js` and `src/roofsnow.js`, plus a new `detail_loop/snow_real/shots.cjs` and `detail_loop/snow_real_impl.md`. Commit after each numbered step that passes `npx vite build`.

1. **Baseline:** `shots.cjs` (before), `op2_perf.cjs medium` at step 0.25, `stage_layout_test.cjs --save` (market chunks, `--scene lane`), `snowDustTris`.
2. **`SNOW` block** (§3) at the top of `snow.js`, wired into `slab`/`drift`/`ridge`. Callers' `o.h`/`o.step`/`o.gaps` still win; `h` is multiplied by `slabH` instead of 1.5.
3. **Smooth normals** in `finishPart` (§3.1).
4. **Profiles.**
   - Replace the profile arrays in `slab` (ledge and pad) and `drift` with the 6-point versions of §3.1.
   - Add `o.coarsePts` (a 4-point version) to the `coarse` build only.
   - Change the taper to smoothstep to 0, and the column noise as §3.1.
   - Set `uv.y = j/(P-1)`.
   - **Do not add or remove any `rnd()` call.** Expose a counter `window.__snowRnd` under `?debug`; it must equal the step-1 value.
5. **`snowMat`** as §3.2 (move the `flakeLamps` declaration above it). Check 556 programs.
6. **`clingSnow` tweak** (§3.3) and **`roofsnow.js` tuning** (§3.5). Check 556.
7. **Flake atlas** (§2.2), built with `hash()` only.
8. **`makeFlakes` rewrite** (§2.1, §2.3–2.5):
   One `Points`, attributes `aF`/`aG`, private `frnd`, `drawRange` 1 / 0.78 / 0.4, key `flakelit2`. No per-flake JS loop. Keep the puffs, `root.name = 'flakes'` and the `root.update` signature (`main.js` unchanged).
9. **Measure:**
   Run all of §5. Opening peak > 490k or a street view +15k: §4 fallback. FPS > 10 % worse: `uPx.y` 16, near band 120.
10. **Tune by eye** (screenshots only, no new code paths): the lip reads from the street; frame median luma within 4 %; unlit flakes form no grey veil (else unlit factor 0.55 → 0.45).
11. **Write `detail_loop/snow_real_impl.md`.** It holds the before/after table (programs, calls, tris, `snowDustTris`, fps, luma) and the list of layout `count` diffs. Commit with the session trailers and push `claude/snow-real`. Never force-push or merge. Stop the dev servers.

Guard rails:
- Do not edit `src/stage*`, `src/stage/*.json`, `stage/*.blend`, `tools/stage_*` or `detail_loop/farcity/goal.md`.
- Do not add materials, lights or `Points`/`Mesh` objects.
- Do not call `rnd()` anywhere new.
