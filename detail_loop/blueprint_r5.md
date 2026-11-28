# Blueprint R5 (final): repair the regressions, lift items 1/3/4/7/8 to 7, and get draw calls back under the caps
Inputs: STATE, blueprint_r4, score_r4_opus/sonnet, shots/r4, and live probes run this round (probe.cjs, plus two new helpers).
R4 mean was 6.63, with items 1 = 6.0, 3/4/7/8 = 6.5. Target: every item ≥ 7. Rule for this round: **only fixes that are certain to show up in the 14 frames.** No new hero work.

## Tools (Vite on :5180)
- `node detail_loop/probe.cjs '<json>'`: same as r4.
- `node detail_loop/q.cjs "<js>" [in]` (new): evaluates JS in the live build, with `T` = three.js. Pass `in` to run it inside the house.
- `node detail_loop/vm.cjs` (new): prints the screen bbox (1280×720) and the hand-space bbox of every view-model mesh, in the ext_lane pose.
- `PW=/opt/node-tools/node_modules/playwright node detail_loop/drawcalls.cjs`: caps check.

## Regression causes (each one probed in the live build this round)
| regression | probe evidence | verified cause |
|---|---|---|
| PAWNBROKER / CHANDLER fascias blank | probe ext_shops px (700,250) and ext_far px (100,150) hit `oak c24170e` at z −4.10. q.cjs: the signAtlas mesh's bbox z is −4.10 / −4.10. | `lane.js` L220: the sign plane at `front0+0.10` is **coplanar** with the front face of the backing board `rb(oak,…,0.06,…,front0+0.07)`, which ends at +0.10. The oak wins the depth test. |
| Doll's house is a huge blocky box | probe int_playroom px (1150,450) hits the facade box at (2.6, nf+0.95, 6.4). It is 1.0 m from the camera and cut by the right frame edge. | **Placement and scale.** The sawtooth comes from the quoin blocks in `dollFacade` (textures.js L326), which alternate 22/14 px at both edges. |
| Hand hidden / present floats | vm.cjs, hand space: box z −0.343…−0.057, but palm z −0.145…+0.140. On screen: box y 519–643; palm y 616–**780**, cuff 672–850, sleeve 698–1060. | The present sits **in front of the fingertips** (overlap ≤ 0.09 m). Hand group y −0.36 pushes the palm, cuff and sleeve below the frame. The palm colour 0x5a1a1a crushes to black. |
| Litter reads as white lumps | probe ext_far px (570,690) / (455,605) hit `IcosahedronGeometry` (dung). q.cjs instanceColor of the hard dung = **(0.31,0.24,0.17)**. | `setHSL` writes in the **linear** working space. So L 0.16–0.24 ends up as sRGB ≈ 0.55 (pale beige). Hard paper also gets instance colour ×1.5, and straw `#b89a50` at 0.6–0.9 m is pale. |
| Boards read as noise strips | exterior.js L227: `BG` = BoxGeometry, which has 0–1 UVs per face. `board` = pbr tile 0.6. | The planks map is squashed about 6× into a 0.18 m strip. Each board is centred at Fz−0.005 with 0.025 depth, so it stands only 7 mm proud: no depth and no edges. |
| Draw calls up (447/228/382/444) | drawcalls.cjs: shadow pass = 134–136 calls in every view. q.cjs: 183 casters, **79 of them < 0.12 m** (child.js GLB bits: blush, bowknot, buttons…). Live toggle test: castShadow=false on meshes < 0.12 m gives **403 / 228 / 338 / 400**, and ext_lane triangles 497.7k. | child.js L75 sets castShadow on every child sub-mesh. Characters stay out of scope for art; this is a technical flag only. |
| ext_up top-left "pixel-stepped awning" | probe ext_up px (300,90), (450,140), (550,170) hit cloth `Group<Group map512 vc1` at x 0.2, y 3.6. | It is the **r4 C5 washing line** (clutter.js L106) hanging directly over the ext_up camera and seen from below. |
| Hall back door invisible | probe int_hall px (660,300) hits the door box at z 10.94. The −z face carries hallDoorTex. | It exists, but the #2e1c10 texture sits on an unlit end wall. Value problem only. |
| Dining grate missing | probe int_dining px (60,380) hits `baked c0a0a0a` at x 10.57. | The r4 register deco (level.js L456) covers the GLB's basket. There is no mantel shelf. |

## Packages (disjoint files). Each fix lists where to verify it. Avoid the view-model zone (px x 840–1060, y > 520).

### P-A View-model, grade, shadow casters: `src/main.js` (hand block L33–76, L95), `src/post.js`, `src/child.js` (castShadow line only)
- **A1 Hand holds the box:**
  - `hand.position` (0.34,−0.36,−0.66) → (0.33,−0.30,−0.62).
  - `hand.rotation.x` 0.15 → −0.12. This lifts the cuff and sleeve and drops the box front.
  - `handPresent.position` (−0.06,0.125,−0.2) → (−0.07, 0.14, −0.02). Then fine-tune y until the box's hand-space min.y = the palm's max.y (0.056) ± 0.005.
  - Palm colour 0x5a1a1a → 0x7a2424, with emissive 0x1a0606. Thumb: translate to (−0.075, 0.03, −0.02), so it wraps the box's left side.
  - **Accept (vm.cjs):**
    - box screen y ≥ 440 and x 800–1060;
    - the palm extends ≥ 30 px beyond the box on its right or bottom, with palm maxY ≤ 715;
    - cuff minY ≤ 690;
    - box hand-space z centre inside the palm z range.
  - Re-capture ext_lane: the mitten and fur cuff must be visible under the box in the crop.
- **A2 Shadow casters:**
  - child.js L75 and main.js L95: `o.castShadow = maxDim(Box3.setFromObject(o)) >= 0.12`.
  - **Accept:** drawcalls.cjs shows ext_lane ≤ 405, ext_far ≤ 230, parlour ≤ 340, kitchen ≤ 402, tris ≤ 498k. This is the round's cap budget: other packages may spend at most +20 calls per view.
- **A3 Toe lift:**
  - post.js L55 → `c+=vec3(.020,.024,.034)*(1.-smoothstep(.0,.14,l));`
  - Grain term → `(.035-l*.015+photo*.05)`.
  - **Accept:** int_kitchen left half and int_landing lower third average ≥ RGB(16,18,24) in the graded shot (crop check). Highlights stay unchanged: the ext_lane lamp is still the brightest patch.

### P-B Interior: `src/level.js`, `src/textures.js`
- **B1 Doll's house moved and rebuilt.** Placement probed with the int_playroom pose:
  - Move the collider (L546) and the build block to **X 0.42, Z 7.5**, facing +x.
  - It goes on the floor under the shelves. The lower shelf board is at nf+1.05 and x ≤ 0.65 (probed), so it must stay below that.
  - Facade box 0.40(x) × 0.55 × 0.80(z), on a 0.08 dark plinth (top nf+0.08).
  - Roof: a 2-slope prism 0.30 high with a 0.03 eave overhang, so the ridge sits at ≈ nf+0.95. Chimney 0.06×0.12.
  - Delete the stand legs and top.
  - `dollFacade`:
    - Delete the quoin blocks.
    - Draw 3 px cream (#a89a80, 0.6 alpha) quoin stones at both edges.
    - Brick base #6a3a2a.
    - 2×2 windows with the lit pane kept; door and fanlight kept.
    - Repaint for a 0.8:0.55 aspect (512×352).
  - **Accept:** projected corners are inside px x 680–1000, y 250–520 (the corners measured for z 7.5 fit). probe int_playroom px (900,420) names the facade mesh. The whole roof is visible in the shot. Nothing remains at px (1150,450).
- **B2 Dining chimneypiece (int_dining left):**
  - Mantel shelf `deco(0.34,0.05,1.55, M.marble, 10.45,1.22,1.0)`.
  - Basket grate in front of the register: 5 iron bars 0.012×0.22 plus a front rail and a fire bed 0.30×0.04×0.20 (emissive 0x3a1206). Merge all of it into one mesh at x 10.47, y 0.18–0.40.
  - **Accept:** probe px (90,400) names the grate mesh, and px (100,250) names the shelf.
- **B3 Hall back door (int_hall centre):**
  - hallDoorTex: base #4a3020, panel mouldings #8a6a48 highlight lines, glazed panels #2a3448 with a 0.6-alpha glint.
  - Add an emissive fanlight plane 0.8×0.25 above the door (y 2.25, `MeshBasic 0x3a3020`, plus a glazing-bar canvas). No light.
  - **Accept:** the door outline and fanlight are readable at px (650,330) in the graded shot.
- **B4 Table story (int_dining):**
  - Plates 0xf2eee4, each with a 0.012 dark rim ring (merged in).
  - Cutlery 0x5a5a5a.
  - 4 wine glasses (Lathe, opacity 0.5) and a decanter 0x2a0e10, merged into ≤ 2 meshes.
  - **Accept:** plates read as discs with rims in the crop.
- **B5 Dolls (int_playroom):**
  - Tints 0x8a5a4a / 0x4a5a6a / 0xb0a8a0.
  - Dolls k=3 and k=8 lean with rotation z ±0.4, with their heads moved to match.
- **Cap:** B1–B4 add ≤ 5 meshes. Check parlour and kitchen against the A2 numbers.

### P-C Street (our side): `src/exterior.js`, `src/clutter.js`
- **C1 Litter colour fix:**
  - Every `setHSL(...)` in clutter.js gets a 4th argument, `THREE.SRGBColorSpace`.
  - Hard dung: HSL(0.08, 0.35, 0.16–0.22) sRGB, y-scale 0.4.
  - Hard paper: instance colour ×1.5 → ×1.0.
  - `strawT` stroke → #8a7038, line width 1.5.
  - A wet decal under each hard cluster: one more instance in the `ash` mesh, colour via a new instanced circle 0x100e0c, r 0.3, y +0.003.
  - **Accept:** q.cjs instanceColor of the hard dung ≤ 0.06 linear. The ext_far crops at (570,690) and (455,605) and the ext_lane crop at (425,588) show brown/dark pats, not pale lumps.
- **C2 Boards (ext_house, px ≈ 850,480):**
  - Replace L227 with 4 vertical planks, each `metricBox(0.22, h+0.12, 0.03)` at Fz−0.03 (proud of the reveal).
  - Random rz ±0.02, plus 2 horizontal battens `metricBox(w+0.14, 0.1, 0.025)` at 25% and 75% height, Fz−0.055.
  - Board tint 0x6a5a48.
  - 2 nail heads per plank-batten crossing go into the `iron` bucket.
  - **Accept:** plank edges and grain run vertically, with no 6× squash, in the crop.
- **C3 Washing:**
  - Delete the x 0.25 line (L106). This fixes ext_up top-left and ext_house top-left.
  - Move the 14.1 line to `V(16.6,4.3,-0.4)`, `V(17.2,3.9,-3.2)`.
  - All cloth tints ×0.6.
  - Add a per-vertex z-bulge `0.04*sin(u·π)` with a droop of 0.05 at the hem.
  - **Accept:** probe ext_up px (300,90) is no longer cloth. In ext_far the washing sits in the upper centre at mid distance, not as near flat sheets.
- **C4 Cracked window (ext_house top):**
  - crackTex: delete the cream newspaper fill and draw the crack lines in dark (#0e0e0e, 1.5 px).
  - Add one missing pane: an opaque `newsTex`-like square on the pane (L230 plane), opacity 0.9.
- **Cap:** ext_lane ≤ A2 + 8 calls.

### P-D Far side & models: `src/lane.js`, `src/models.js`
- **D1 Fascia signs:**
  - L220 → `front0 + 0.115`, and set `polygonOffset:true, polygonOffsetFactor:-1` on signAtlas.
  - **Accept:** probe ext_shops px (700,250) and ext_far px (100,150) name the signAtlas mesh (map 1024, emissiveIntensity 0.45). PAWNBROKER and CHANDLER are readable in the graded and raw shots.
- **D2 Pawnbroker consistency (ext_shops):**
  - Add `'PAWNBROKER'` to `brickShop` (L223). The upper storey becomes stock brick with sashes, and the timber stays only at the fascia and pilasters.
  - Clock faces: scale 0.4 → 0.2 m in `shopWindow('clocks')`. Swap 4 of the 10 for goods silhouettes (watch chain, candlestick, flat-iron, ticket tag) in the same canvas.
  - **Accept:** ext_shops upper right shows brick and sashes, not rubble/timber.
- **D3 Arch consistency (ext_arch left):**
  - The vault and piers (L413–418) use `stockBrick` with metric UVs instead of `tileM`. Keep the vertex soot ramp.
  - Delete tileTex if it becomes unused.
  - **Accept:** probe ext_arch px (150,200) names the stock-brick mesh, and the vault course height matches the walls in the crop.
- **D4 Kitchen range (models.js L134 block):**
  - Back plate colour 0x1e1a18, with a vertex gradient 0.7 near the firebox to 1.0 at the top.
  - Remove the halo sprite or decal behind it (the "pale arc"). Find it with probe int_kitchen px (640,330), then hide it.
  - `lights.kitchen`: distance 6, intensity 2.0.
  - Add an additive floor fan 1.2×0.8 (0x5a2a10) in front of the range.
  - **Accept:** no arc in the crop, and a warm fan on the kitchen floor.
- **Cap:** ext_far ≤ 230 (D2 reuses existing buckets).

## Caps (drawcalls.cjs; A2 must land first, and every package re-measures before hand-in)
| view | r4 | after A2 (measured) | R5 cap |
|---|---|---|---|
| ext_lane | 447 | 403 | ≤ 430 |
| ext_far | 228 | 228 | ≤ 230 |
| int_parlour | 382 | 338 | ≤ 372 |
| int_kitchen | 444 | 400 | ≤ 433 |

- Triangles ≤ 500k in every view (497.7k after A2; the new geometry is under 1k tris). No new PointLight or shadow caster.
- Colliders, hides and interactions unchanged, except the doll's house collider, which moves.
- Download < 10 MB.

## Hand-in, per package
1. Capture `shots/r5_<pkg>_pre`.
2. Implement.
3. Run every listed probe, vm or q check.
4. Re-capture graded and `raw`.
5. Look at each item in its named shot. If it is not visible, it is not done.
6. Confirm there are no PAGEERR and the caps are met.

Order: A2 first (it frees the cap budget), then A1, B1, C1, C2, D1 (the regressions), then the rest.

## Expected R5
| 1 Silhouette & form | 2 Materials | 3 Architecture | 4 Density | 5 Lighting | 6 Scale | 7 Consistency | 8 Technical |
|---|---|---|---|---|---|---|---|
| 7.0 | 7.5 | 7.0 | 7.0 | 7.5 | 7.0 | 7.0 | 7.0 |

Mean ≈ 7.1: every item at or above 7, but still short of the ≥ 8 mean. The ≥ 8 mean would need hero-prop form work that is out of reach in one round.
