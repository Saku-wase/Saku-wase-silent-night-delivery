# Score R4: Opus (rubric items 1–5)

I looked at all 14 r4 graded shots, each stacked above its r3 counterpart, and cropped these at full resolution:
- the view-model (ext_lane);
- the doll's house (int_playroom);
- the range (int_kitchen);
- the table and chimneypiece (int_dining);
- the hall end wall;
- the jetty sign (ext_up);
- the litter (ext_lane, ext_far);
- the No. 28 windows (ext_house).

I checked r4_raw for the fascia signs. The scale is the same as rounds 1–3.

R4 removed most of the named placeholders:
- the red sleeve prism;
- the nursery cream boxes;
- the kitchen lightbox;
- the dining black slab;
- the arch painted streaks;
- the crow-stepped gable.

It also landed the Turkey rug and chimney pots against the sky. But several fixes landed as new tells:
- the doll's house is a giant flat-shaded box with sawtooth quoins filling the right edge of int_playroom;
- the litter reads as pale snow-lumps or bread rolls, not dung, paper and straw;
- the boards are camouflage-noise strips stuck on the glass;
- two shop fascias (PAWNBROKER, CHANDLER) lost their lettering.

| # | Item | r1 | r2 | r3 | r4 |
|---|---|---|---|---|---|
| 1 | Silhouette and form | 4.5 | 5.0 | 5.5 | **6.0** |
| 2 | Surface materials | 5.5 | 6.0 | 6.5 | **7.0** |
| 3 | Architectural accuracy | 5.5 | 5.5 | 6.0 | **6.5** |
| 4 | Density and storytelling | 4.0 | 5.0 | 5.5 | **6.5** |
| 5 | Lighting and atmosphere | 5.0 | 5.5 | 6.5 | **7.0** |

Mean of items 1–5: **6.6** (r3 6.0). The blueprint expected 6.5 / 7.0 / 7.0 / 6.5 / 7.0. Items 1 and 3 fell short by 0.5 each, because of the doll's house, the fascias and the dining chimneypiece.

---

## 1. Silhouette and form: 6.0
**Why:**
- Gains:
  - The sleeve prism is gone in all 14 shots.
  - Chimney stacks and pots now break the sky (ext_house top left, ext_up centre right).
  - The nursery boxes are gone (int_nursery right).
- Losses:
  - The new doll's house is the largest blocky object in any interior (int_playroom right, ~25% of frame).
  - The present now floats above a detached dark stub with no visible hand (ext_lane crop).

Top 3 defects:
1. **The doll's house reads as a voxel box.** It is a flat black roof slab and a dark-red box with white sawtooth quoins, cut by the frame edge 0.6 m from the camera (int_playroom right).
   - File: `src/level.js`, the B1 doll's-house block (former L538–539).
   - Fix:
     - Move it to the back wall under the doll shelves, about (2.6, nf, 8.6) facing −z, so it is whole in frame at ~12% width.
     - Bevel the roof (a 2-slope prism with 0.03 eaves overhang), and paint slates and a ridge in the canvas.
     - Replace the sawtooth quoins with thin 4 px cream stones at 0.6 alpha.
     - Lift the canvas brick to #6a3a2a so the painted windows read.
     - Verify with probe px (700, 380).
2. **The view-model hand is gone and the box hovers.** Only a dark-red blob shows below the box, and the cuff is clipped at the frame bottom (ext_lane, int_dining, int_landing bottom right).
   - File: `src/main.js`, the glove block (A1–A3).
   - Fix:
     - Rotate the whole hand group x −0.25 and raise it 0.04 m, so the mitten palm and thumb are visible under the box and the fur cuff sits at frame y ≈ 690, not off-frame.
     - Give the mitten emissive 0x200808 so it does not crush to black under the grade.
     - Check that the box's base contacts the palm: zero visible gap in the ext_lane crop.
3. **The dining chimneypiece is still a flat white L-frame.** The register is now black, but the basket grate has vanished and the green tile cheek floats in front (int_dining left).
   - Files: `src/models.js` (smallgrate tint), `src/level.js` L454 region.
   - Fix:
     - Add a 0.06 m-proud mantel shelf box at y 1.22 with 0.04 m jamb returns, in the marble map tint 0x9a948a.
     - Re-show or re-seat the grate at x 10.55 inside the register.
     - Push the tile cheeks to x 10.58, flush with the jambs.

## 2. Surface materials: 7.0
**Why:**
- Gains:
  - The Turkey rug with octagonal guls replaces the flag rug (int_parlour, int_study). This is the biggest material gain this round.
  - The arch vault streaks are gone (ext_arch left).
  - The tenements read as stock brick (ext_shops left).
- Losses:
  - The litter, the boards and the kitchen back plate add new flat or noisy surfaces.

Top 3 defects:
1. **The litter reads as white snow-lumps.** The hard-placed dung and straw render as pale grey-white pebbles with no shape or colour difference (ext_lane bottom left, ext_far bottom centre, ext_arch bottom centre).
   - File: `src/clutter.js` L116–140 (`hard` clusters).
   - Fix:
     - Dung: lightness 0.16–0.24 is lifted to about 0.6 by the lamp, so drop it to 0.08–0.12. Make it brown-olive #3a2e1e with roughness 0.4, so it reads as wet, and flatten each to 0.4 height.
     - Straw: thin crossed blades, #8a7038, not white.
     - Paper: keep #b4aa90, but crumple it (displace 4 verts) and lay it flat at ≤ 0.01 m.
     - Add a 0.3 m dark wet decal under each cluster.
2. **The boards are camouflage noise.** The No. 28 ground boards are three thin strips stuck on the glass, with green-black speckle and no plank edges, nails or depth (ext_house centre right).
   - File: `src/exterior.js` L227.
   - Fix:
     - Use 3–4 vertical planks of 0.22 × full window height, 0.025 thick, standing 0.03 proud of the reveal.
     - Use the `weathered_planks` map at metric UV, tint 0x6a5a48, with a lighter sawn end-grain on the top edges.
     - Add 2 nail-head dots per plank and a darker rain streak under the sill.
3. **The kitchen back plate is a flat red-brown slab with a pale halo arc** (int_kitchen centre crop). The hall checker is still near-black and cream with saturated red insets (int_hall), and B6 barely shows.
   - Files: `src/models.js` range block; `src/textures.js` `encaustic`.
   - Fix:
     - Plate: colour 0x1e1a18, roughness 0.55, with a vertical blackleaded gradient from 0.7 at the firebox to 1.0 at the top. Remove the halo sprite behind it.
     - Encaustic: the red diamonds go to #5a2a20, the black to #3a2e26, with ±8% per-tile brightness.

## 3. Architectural accuracy: 6.5
**Why:**
- Gains:
  - Pots on stacks against the sky (ext_house, ext_up).
  - A landing sash with a blind at the end wall (int_landing).
  - A 2-over-2 ROOMS TO LET sash (ext_lane right).
  - The pub lattice is gone and the glazing is shorter (ext_far right).
  - The crow-stepped gable is removed.
- Losses:
  - Two shop fascias are now blank boards (ext_shops, ext_far).
  - The hall back door is invisible.

Top 3 defects:
1. **Fascia lettering lost:** PAWNBROKER (ext_shops centre, blank even in r4_raw) and CHANDLER (ext_far left, blank).
   - File: `src/lane.js` L220–221.
   - Likely cause: the sign plane at `front0+0.1` is coplanar with the front face of the oak backing board `rb(oak, …, 0.06, …, front0+0.07)`, which also ends at +0.10.
   - Fix: move the sign plane to `front0 + 0.115`, or set `polygonOffset` on `signAtlas`. Verify both shots.
2. **The hall back door is not readable.** The end wall is still a blue-grey void, with only a faint rectangle at px ≈ 660, 330 (int_hall crop).
   - File: `src/level.js` B4 hall door.
   - Fix:
     - Lighten the door canvas to #4a3020 grain with cream panel moulding highlights.
     - Make the glazed upper panels #2a3448 with a moonlit glint.
     - Add a 0.6 m warm wall sconce or fanlight glow above it (emissive only, no new light), so it silhouettes.
3. **The dining chimneypiece has no depth, and the nursery grate is unverified** (int_dining left). See item 1, defect 3. Also, the ext_house upper "cracked" window shows as a yellow card behind bright blotchy glass, not a crack (ext_house top).
   - File: `src/exterior.js` L230, `crackTex`.
   - Fix:
     - Draw the crack as dark 1–2 px radiating lines on a transparent canvas, plus one missing pane filled with a newspaper square.
     - Drop the glass reflection there to opacity 0.85, colour 0x141a1a.

## 4. Density and storytelling: 6.5
**Why:**
- Gains:
  - Litter is finally in frame (ext_lane, ext_far, ext_arch).
  - The police notices are back on the pawnbroker pier (ext_shops left).
  - A boarded window and a ROOMS TO LET card (ext_house, ext_lane).
  - Place settings on the cloth (int_dining).
  - A slate on the rag rug (int_playroom).
- Limits:
  - Several of these beats are faint or read as the wrong thing.

Top 3 defects:
1. **The litter reads as the wrong thing.** See item 2, defect 1. Its storytelling value is about half while it looks like snow clumps.
   - File: `src/clutter.js`.
   - Fix: the same as above, plus one broken bottle (green Lathe shard, specular) by the ext_arch barrels and a horse-dung trail of 4–5 diminishing pats along the ext_far crown.
2. **The place settings are cream on cream and nearly invisible.** The plates only show as faint discs (int_dining crop), and the playroom dolls are still visibly clones (int_playroom shelves).
   - File: `src/level.js` B3 / B7.
   - Fix:
     - Plates: 0xf2eee4 with a 0.012 m dark rim ring, and the cutlery 0x6a6a6a so it reads against the cloth.
     - Add 4 wine glasses (Lathe, opacity 0.5) and a dark decanter.
     - Dolls: widen the tint variance (0x8a5a4a, 0x4a5a6a, 0xb0a8a0), and set 2 dolls slumped or leaning (rotation z ±0.4).
3. **Shop windows stay uniform.** The pawnbroker is still 10 identical clock discs (ext_shops), the chandler is a bright cream grid (ext_far left), and the overhead washing in ext_far is still flat cards.
   - Files: `src/lane.js` `shopWindow('clocks'|'jars')`; `src/clutter.js` L105 hangLine.
   - Fix:
     - Pawnbroker: 3–4 goods silhouettes (watch chain, candlestick, flat-iron, ticket tags).
     - Chandler: vary the jar sizes and add hanging candle bundles.
     - Washing: sag the cloth planes with 4×4 segments and a sine droop, and tint them darker (0x6a6458).

## 5. Lighting and atmosphere: 7.0
**Why:**
- Gains:
  - The kitchen lightbox is gone, and the firebox now glows at the bars (int_kitchen).
  - Pots and stacks silhouette against a sky with some gradient (ext_house, ext_up).
  - The street keeps its cold night and warm islands.
- Losses:
  - The playroom and kitchen floors and the ext_lane left side still drop to near-black, and the toe lift is barely perceptible.

Top 3 defects:
1. **Black voids remain** (int_playroom floor and the doll's house, int_kitchen left half, int_landing lower third, ext_lane left butcher frontage). The toe lift adds ~1–2 RGB levels, which is too little to read.
   - Files: `src/post.js` (A4 toe), `src/level.js` amb / moonPool.
   - Fix:
     - Raise the toe term to `vec3(.020,.024,.034)` over `smoothstep(0,.12,l)`.
     - Add moon-pool quads on the floor under the playroom window and the kitchen window. They exist in code, so verify each with probe px.
     - ext_lane: give the butcher fascia a 0.25 emissive lamp-wash gradient.
2. **The No. 28 upper glass is still a bright blotchy reflection** (ext_house top, ext_up right window). The roughness change did not reach these sashes.
   - File: `src/exterior.js` `glassMat` and the upper-sash material.
   - Fix: if the upper sashes use another material, set it to roughness 0.35 and normalScale 0.05, and clamp the env/specular there to 0.4.
3. **The kitchen is still mostly black.** The ember plane lights nothing outward, and the table props sit in darkness (int_kitchen).
   - File: `src/models.js` range block (lights.kitchen position).
   - Fix:
     - Confirm that `lights.kitchen` sits at minZ − 0.15 in front of the firebox. The floor shows no warm fan, which suggests it did not move.
     - Raise the distance to 6 and the intensity to 2.0.
     - Add an orange floor decal fan (additive, 1.2 × 0.8) in front of the range.

---

## Regressions since r3
- **ext_shops / ext_far:** the PAWNBROKER and CHANDLER fascia lettering are gone, leaving blank dark boards (they were readable in r3). This happens in r4_raw too, so it is geometry or depth, not the grade.
- **int_playroom:** the doll's house replaced the cream plinth, but it is now a much larger, close, blocky box cut by the frame edge, which is a worse placeholder read than the r3 plinth.
- **All shots:** the view-model lost its visible hand and cuff. The present hovers over a dark stub. This is better than the prism, but it reads as a floating box.
- **int_dining:** the basket grate inside the chimneypiece is no longer visible. The opening is now an empty black rectangle.
- **ext_lane, ext_far, ext_arch:** the new litter reads as white lumps. Pale blobs on the road draw the eye more than clean setts did.
- **int_kitchen:** a pale semicircular halo arc now sits on the red-brown back plate above the range.

## Single most valuable package for round 5
**"Fix what R4 broke, then finish the landed beats in frame."** One Sonnet pass, verified with probe.cjs per named px:
1. **Restore and reposition** (largest Δ for the effort, about +0.3 mean):
   - fascia sign z-offset (`lane.js` L220);
   - doll's house moved to the back wall, whole in frame, with a bevelled roof and no sawtooth quoins (`level.js` B1);
   - view-model hand rotated up so the mitten and cuff show and the box rests on the palm (`main.js`);
   - dining mantel shelf, jambs and grate (`level.js` L454, `models.js`).
2. **Re-material the new story props:**
   - litter dark, brown and wet with straw blades and a decal (`clutter.js` hard list);
   - boards as real planks with nails (`exterior.js` L227);
   - crack as dark lines (`crackTex`);
   - plates with rims and cutlery contrast (`level.js` B3);
   - kitchen back plate blackleaded, with the halo removed (`models.js`).
3. **Lift the voids:**
   - stronger toe in `post.js`;
   - moon-pools verified under the playroom and kitchen windows;
   - kitchen light confirmed in front of the firebox, plus a floor ember fan;
   - upper-sash glass de-blotched.

This package targets 6.5 / 7.5 / 7.0 / 7.0 / 7.5 (mean about 7.1 for items 1–5) without new geometry budgets. Hero-prop form work (MeshStandard props, jetty and tenement silhouettes) should only follow if all of the above are VISIBLE in the shots.
