# Score G1: Opus (rubric items 1–5)

## Method
- I stacked all 14 g1 graded shots under their baselines (exteriors from pud4, interiors from r5) at 960 px, and cropped these at full resolution: the view-model (ext_lane), the ext_up skyline, the ground in ext_lane and ext_far, the kitchen range, the arch vault, the ext_house sash, the playroom chest and the dining grate.
- I measured mean luma with PIL. The scale is the same as rounds 1–5.

| Crop | r5/pud4 | g1 | Blueprint target |
|---|---|---|---|
| int_kitchen, left half | 10.2 | **24.4** | ≥ 22 ✔ |
| int_playroom, bottom third | 7.7 | **25.5** | ≥ 18 ✔ |
| int_nursery floor (0–600, 500–720) | 13.5 | **19.3** | ≥ 18 ✔ |
| int_hall door region | 17.9 | 28.4 | outline visible ✔ |
| int_parlour, brightest 5% (p95) | 104 | **75 (−28%)** | change < 8% ✘ |
| ext_arch, left 40% | 29.0 | 39.5 | courses read ✘ (lighter, still featureless) |

| # | Item | r5 | **g1** |
|---|---|---|---|
| 1 | Silhouette and form | 6.5 | **7.0** |
| 2 | Surface materials | 7.0 | **7.0** |
| 3 | Architectural accuracy | 7.0 | **7.5** |
| 4 | Density and storytelling | 7.0 | **7.0** |
| 5 | Lighting and atmosphere | 7.0 | **7.0** |

Mean of items 1–5: **7.1** (r5 6.9).

---

## 1. Silhouette and form: 7.0 (+0.5)
**Why:** For the first time there is a real gloved hand, with a thumb and fingers around the present (ext_lane crop). That is the largest perceived gain. But the box hangs in front of the fingers rather than sitting in a palm, and the fur cuff is a lumpy white blob. ext_up still has floating masses.

Top 3 defects:
1. **The present floats in front of the hand instead of being held.** The fingertips rise behind the box's top edge, no palm sits under its base, and the box reads as about 30% too large for the hand (all shots, best seen in ext_lane px 700–960, 400–620).
   - File: `src/viewmodel.js` (`placePresentAtPalm`, `holdPos`).
   - Fix:
     - Scale the present by 0.8.
     - Seat its base on the palm top (D4 was not met visually), and rotate the fingers so they curl over the box's back-top edge.
     - Pull the box 0.02 back in z so the thumb overlaps its front-left face.
2. **The cuff is a shapeless white lump, with green glove polygons poking through it** (ext_lane crop, px 860–940, 560–640).
   - Files: `src/viewmodel.js`; `fparms.glb`.
   - Fix:
     - Push the glove's wrist verts inside the cuff radius, or shrink the wrist by 0.9.
     - Give the cuff a torus with fur-card noise and an off-white of 0xd8cfc0, not a near-white lump.
3. **ext_up: the tall detached slab (around px 540,230) is still there, and there is a new floating tan block at px 380–460, 160–230.** B10 was not done (ext_up).
   - File: `src/lane.js` (B5 back row and the jetty-stack masses).
   - Fix: run probe.cjs on both pixels, then ground each mass to y = 0 or delete it.

## 2. Surface materials: 7.0 (=)
**Why:**
- Gains:
  - The kitchen's left panelling and its plaster now read (int_kitchen).
  - The ext_house cracked pane is now crumpled newsprint, not a vent.
- Losses:
  - The arch vault is lighter but reads as smooth render, with no brick courses (ext_arch left).
  - The new puddle crust draws as pale chalk-like squiggle outlines across the pavement (ext_lane bottom left, ext_far bottom left).
  - The present ribbon is now a self-lit neon cross that is brighter than any lamp in the interiors.

Top 3 defects:
1. **Puddle crusts read as white chalk outlines** that are scattered over the flags and setts (ext_lane px 0–500, 560–720; ext_far bottom left).
   - File: `src/puddles.js` (C3 outer crust).
   - Fix:
     - Drop the crust term to `vec3(.07,.065,.055)*.3`, as a multiply-darken rather than an add.
     - Widen it to m∈(−.2,.02) with soft noise, so it reads as a silt stain and not a line.
2. **The arch vault still has no brick courses** (ext_arch left 40%, crop). The luma rose from 29 to 39.5, but it reads as plaster.
   - File: `src/lane.js` (B9 `tileM`).
   - Fix:
     - Confirm that the vault mesh has UVs at a brick scale (repeat about 4×8 per m²). It appears to be stretched or untiled.
     - Add a normalMap from stockBrick with normalScale 0.6.
     - Make the mortar lighter (×1.3) in the emissiveMap.
3. **The present ribbon glows like neon** (int_kitchen, int_playroom, int_landing: the brightest object in frame).
   - File: `src/viewmodel.js` (ribbon material).
   - Fix: emissive 0 or ≤ 0.08, with metalness 0.6 and roughness 0.35 gold, so it catches the scene lights instead.
- Carry-over: the dining grate is still a pink-salmon ladder (int_dining left, crop). This was r5 defect 1.2 and was not addressed: `src/level.js` B2, iron 0x1a1816.

## 3. Architectural accuracy: 7.5 (+0.5)
**Why:**
- Gains:
  - "CHANDLER" (ext_far) and "PAWNBROKER" (ext_shops) are now fully legible, with the brackets outboard.
  - The hall back door, with its fanlight and glazing, is now readable at the end of the passage (int_hall).
  - The sash is now newsprint (ext_house).
  - There are chimneys and pots in ext_up and ext_house.

Top 3 defects:
1. **The kitchen range is still a box with a flat orange firebox rectangle**, and a dark circular disc sits behind the range on the window and chimney breast (int_kitchen crop, px 420–560, 250–380).
   - Files: `src/models.js` (range, L134); `src/level.js` (halo or fan disc).
   - Fix:
     - Recess the firebox 0.05 and add 5 bars in front of it.
     - Add oven-door hinges.
     - Find the dark disc: it is likely the ember-fan or halo plane rendered with normal blending. Set it to additive, or move it to the floor.
2. **The dining basket grate is still a thin pink ladder, and the tile cheek floats proud of the jamb** (int_dining left).
   - File: `src/level.js` B2.
   - Fix: as in r5: a 0.12 m cradle and iron bars, with the cheeks flush at x 10.58.
3. **The back-row skyline does not appear in ext_far.** The vista ends in a flat foggy wall at about px 430–520, 200–360. The B5 masses are visible only obliquely in ext_up.
   - File: `src/lane.js` B5.
   - Fix: add one tall stepped gable and a stack with pots on the lane axis behind the far-end wall, so it silhouettes against the sky in ext_far.

## 4. Density and storytelling: 7.0 (=)
**Why:**
- Gains:
  - The kitchen story now reads: a bread loaf, a jug, cups, a candle and a moon-pool on the floor (int_kitchen).
  - There are dung trails in ext_far.
- Limits:
  - Most of the F package is not visible in any shot: no passer-by, no window silhouette (ext_far and ext_lane), only one faint smoke puff (ext_up) and no slumped doll.
  - The dung trails are evenly spaced round dots in two lines, so they read as stamped decals.

Top 3 defects:
1. **The passer-by and the window silhouettes are absent from every shot** (ext_far, ext_lane). Accept B3 and B4 were not met.
   - File: `src/lane.js` B7, B8.
   - Fix:
     - Check the B8 phase against the capture time. ext_far is about 7.5 s after `start`.
     - Force `lit` on the tenement sash that is visible in ext_lane right (around px 1000,200), and check the card's depth against the glass.
2. **There is no slumped doll** (int_playroom). All 12 shelf dolls stand upright, and only a small round object lies by the chest. D5 was not done.
   - File: `src/level.js` B5/D5.
   - Fix: rotate the doll **group** z +0.4 on shelf k=3, and lay one doll face-down (rot x −π/2) on the floor in front of the chest at about 0.4 m.
3. **The dung trails are uniform** (ext_far px 380–470, 560–720): identical round dots at a regular pitch.
   - File: `src/clutter.js` C4.
   - Fix:
     - Jitter the spacing ±40% and the lateral offset ±0.15.
     - Vary the scale 0.6–1.4 with a non-uniform xz stretch.
     - Skip 30% of the pats, and put straw tufts only on every third.

## 5. Lighting and atmosphere: 7.0 (=)
**Why:**
- Gains:
  - The black voids are gone: kitchen 24, playroom 25.5, nursery 19.
  - The hall door reads.
  - The ghost double halos are gone.
- Losses:
  - The A3 lamp shafts are not visible in any exterior. There are no warm cones in the fog (ext_lane, ext_far, ext_arch), so the street lost its warm glow pools.
  - The parlour's warm key collapsed: p95 dropped from 104 to 75, the fire and chandelier glow are gone, and the rug and mantel are dull (int_parlour).
  - The study is also flatter.
  - Net: the floors are readable, but the horror contrast and warmth are lost.

Top 3 defects:
1. **The parlour and study have lost their warm highlights**, so the hero room reads as flat and grey (int_parlour p95 −28%; int_study lamp and chandelier glow gone).
   - Files: `src/post.js` (A2 bloom threshold and gain); `src/main.js` (amb 1.25 → 0.7).
   - Fix:
     - Restore the bloom gain to .16 with threshold .38.
     - Set the parlour and study light intensities ×1.25 in `level.js`, so the irradiance volume adds fill rather than replacing the key.
     - Accept only at parlour p95 ≥ 98.
2. **There are no volumetric lamp shafts** (ext_lane, ext_far, ext_arch). The smaller sprites (C6) shipped without A3's cones, so the lamps now read as dimmer and colder.
   - Files: `src/post.js` A3; `src/exterior.js` C6.
   - Fix:
     - Verify that `lampPos[6]` is filled. It may be zero or in the wrong space; log it in q.cjs.
     - Raise the term to `min(sh*stepLen*.09*mist,.4)`.
     - If A3 cannot be shown, revert C6 to 1.12/.7, as the blueprint contract requires.
3. **The nursery floor and the playroom far floor still read near-black**, because the GI floor term is weak against the wall term (int_nursery px 200–500, 560–720).
   - File: `src/gi.js`.
   - Fix:
     - Raise the floor-facing weight (`mix(.75,1.,…)` → `mix(.9,1.,…)`).
     - Raise the clamp from 0.09 to 0.11 in the bedrooms only, keyed by `roomAt()`.

---

## Regressions vs pud4/r5
- **int_parlour:** the warm key is lost (p95 104 → 75). The fire glow, the chandelier halo and the rug saturation are gone, and the room reads flat.
- **int_study:** the lamp and pendant glow are lost, and the scene is flatter and greyer.
- **Exterior lamps:** the halos shrank but no shafts replaced them, so the street lost its warm pools (ext_lane, ext_far, ext_arch).
- **ext_lane, ext_far:** pale chalk-like puddle-crust squiggles now cover the flags.
- **View-model:** the ribbon is self-lit neon, the brightest thing in the dark interiors, and the green glove clips through the cuff.
- **int_kitchen:** a dark disc is now visible behind the range.

## Top 3 fixes for G2
1. **Restore the warm keys.** Parlour and study lights ×1.25, bloom gain .16, accept at parlour p95 ≥ 98. Then make A3's lamp shafts visible, or revert C6.
2. **Seat the present in the hand.** Scale 0.8, base on the palm, fingers curled over the back edge; hide the glove inside the cuff; ribbon emissive ≤ 0.08.
3. **Kill the stamped ground marks.** Puddle crust as a darkening silt stain, and jittered dung trails. Then fix the ext_up floating masses, and add the dining iron grate and the slumped doll.
