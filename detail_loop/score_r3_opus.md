# Score R3: Opus (rubric items 1–5)

I looked at all 14 r3 graded shots, each stacked above its r2 counterpart, and cropped int_kitchen and int_dining at full resolution. The scale is the same as rounds 1 and 2: 10 is the best small-team indie horror. The parlour breakage in r2 was a merge bug, so I judged the parlour on its r3 state, not as a gain against r2.

R3 is the first round where the global tells actually moved:
- The split-tone grade brings back a cold night with warm islands (ext_lane, ext_far, ext_arch).
- The shafts are gone.
- The floor speckles are gone (int_dining, int_parlour).
- The study now has a desk-lamp island.
- The parlour reads as a real room: a candle-lit cone tree, a marble chimneypiece with the clock and cards on the shelf, and no street-card leak.

What still holds the scores down:
- the blocky view-model arm;
- untextured box primitives (playroom plinth, nursery dresser);
- the dining chimneypiece, now a flat white frame;
- a kitchen "lightbox" panel;
- still no readable street litter, chimney pots or facade decay.

| # | Item | r1 | r2 | r3 |
|---|---|---|---|---|
| 1 | Silhouette and form | 4.5 | 5.0 | **5.5** |
| 2 | Surface materials | 5.5 | 6.0 | **6.5** |
| 3 | Architectural accuracy | 5.5 | 5.5 | **6.0** |
| 4 | Density and storytelling | 4.0 | 5.0 | **5.5** |
| 5 | Lighting and atmosphere | 5.0 | 5.5 | **6.5** |

Mean of items 1–5: **6.0** (r2 5.4). The blueprint expected 6.5–7.0. The gap comes from P1 rows that did not land in frame: hall back door, landing sash, chimney pots, litter, ext_lane glazing cap, Turkey rug, nursery jug and basin.

---

## 1. Silhouette and form: 5.5
**Why:** int_parlour has a proper cone tree with candles and a star, a fluted marble chimneypiece and a wing chair, and int_study has a lathe lamp and a pedestal desk. The present now has a bow. But the glove and sleeve are still a faceted oxblood box with a flat cream cuff in all 14 shots, and two rooms carry bare white box primitives.

Top 3 defects:
1. **The view-model arm still reads as boxes.** The sleeve is a red prism, the cuff a flat cream slab, and it is about 6% of every frame (all shots, bottom right; clearest in ext_lane and int_study).
   - File: `src/main.js` L57–66.
   - Fix:
     - Make the sleeve a 12-segment Lathe tapering from r 0.055 to 0.045, with 3 soft fold rings at about 3 mm.
     - Make the cuff a `TorusGeometry(0.05, 0.022, 8, 16)` with vertex-noise radius ±4 mm and a fur canvas (#bdb4a2 with short dark strokes).
     - Make the hand visibly a mitten: a thumb lobe on the Lathe, rotated 20°.
     - Push the arm 4 cm further right and down, so only the cuff edge shows.
2. **Bare white primitives:**
   - int_playroom right: a tall untextured cream plinth, now lit by the night-light, so it reads as a placeholder.
   - int_nursery right: two stacked cream boxes on the washstand, larger and brighter than in r2.

   File: `src/level.js`, the playroom block (~L506–536) and the nursery deco.

   Fix:
   - Replace the plinth with a dark-stained doll's-house or a rocking horse (GLB), or delete it.
   - Replace the nursery boxes with a Lathe jug and basin on a marble-topped washstand (`M.marble` top 0.03 m, wood carcass 0x3a2414). This was blueprint P1, and it did not land.
3. **The dining chimneypiece is a flat white L-frame with no depth** (int_dining left). There are no jambs, no projecting shelf and no black firebox; wallpaper shows inside the opening, and the basket grate and tile cheek sit loose in front of the frame.
   - Files: `src/level.js` L454 (the `diningfire` marble `deco` box 0.3×1.0×1.4 and the dark box 0.25×0.6×0.7); `src/models.js` L41.
   - Fix:
     - Hide the L454 placeholder boxes when the GLB loads, the same way the tree placeholder is hidden.
     - If the smallgrate GLB is what shows, add a 0.02 m black-iron register plane (0x0a0a0a) flush in the opening at x 10.59, and a 0.06 m-proud mantel shelf at y 1.22.
     - Confirm the result in the int_dining crop.

## 2. Surface materials: 6.5
**Why:**
- The diamond speckles are gone from both floors (int_dining, int_parlour).
- The road is now dark wet setts with lamp streaks, no longer the brightest surface (ext_lane, ext_far).
- Removing the posterise smoothed the halos and the fog.
- The study bookcase spines read as real.

But the parlour and study rug is still a flag-like medallion, the arch vault keeps its UV streaks, and the hall checker is still harsh.

Top 3 defects:
1. **The rug still reads as a flag or doormat:** a red field, a cream diamond and a red disc, with cartoon border dots (int_parlour centre, int_study under the desk). It is the largest flat graphic in two interiors.
   - File: `src/textures.js` `rugTex` / `carpetTex` (~L61).
   - Fix:
     - Make it a 1024² Turkey-pattern canvas: a madder field #6a1e18, 3 border bands (indigo, ivory, madder), two rows of octagonal guls, and ±6% abrash drift by row.
     - Add a worn path: a desaturated ellipse at 0.25 alpha from the door to the hearth.
     - Cap the contrast so the brightest pixel is about #b8a888, not white.
2. **The arch vault and the left pier still have vertical brick streaks**, smeared stretched texels (ext_arch left). This was unchanged from r2; P1 `metricUV` after the rotate did not land.
   - File: `src/lane.js` L337–347 (arch vault and pier faces).
   - Fix:
     - Run `metricUV(geo, 'x')` after `rotateY`/`rotateZ`, not before, at tile 1.2.
     - For the curved soffit, use cylindrical UVs (u = arc length, v = depth).
     - Add vertex soot 0.6 toward the crown.
3. **The hall encaustic checker is still high-contrast cream and black diamonds** (int_hall). It reads as a board game, not worn Minton tiles. The kitchen right wall is a tall flat board texture with about 30 cm planks (int_kitchen right).
   - Files: `src/level.js` L123 (`tiles` tint 0x8a8070 is applied, but the `encaustic()` source contrast is too high); `src/textures.js` `encaustic`.
   - Fix:
     - In `encaustic()`, change the cream to #9a8a70 and the black to #2a1e18, and add a 0.15-alpha grime pass along the grout.
     - Rescale the kitchen boards to 9 cm planks (metric repeat).

## 3. Architectural accuracy: 6.0
**Why:**
- The parlour chimneypiece now sits correctly with the mantel at about 1.2 m, holding the clock and cards (int_parlour).
- The notices are off the glass, onto brick and piers (ext_house, ext_lane, ext_far, ext_shops).
- The PUBLIC BAR lattice is muted.

But there are still no chimney stacks or pots against the sky in any street shot, our side's ground glazing in ext_lane is still a giant 4×4 grid, and the dining chimneypiece is flat.

Top 3 defects:
1. **There are no chimney pots visible against the sky** (ext_lane, ext_far, ext_house, ext_up). The pots exist in code but sit below the eye-line, behind the cornice. This was flagged in both r1 and r2.
   - File: `src/exterior.js` L360–373 (`base + 3.3` pot y; stack height).
   - Fix:
     - Raise the stack bases 1.2 m and push them 0.4 m toward the street, onto the front slope, so the pots clear the parapet from 1.6 m eye height at 6 m.
     - Verify in ext_house: at least 3 pots must break the sky band top left.
     - Do the same for the far side in `lane.js` (ext_far, ext_up).
2. **Our side's ground window in ext_lane is still a 2.4 m-high flush 4×4 shop grid with a bare pendant** (ext_lane right). A terrace house of 1888 has a 2-over-2 sash about 1.0×1.6 m with a stone sill and a 0.15 m reveal. Blueprint P1 (cap gW for plots −2/−1) did not land.
   - File: `src/exterior.js` `sashWin` (~L293) for plots −2/−1.
   - Fix: replace it with two 2-over-2 sashes, 1.0×1.55 m, with sill 0.85 m, a stone sill and lintel, and the glass recessed 0.15 m.
3. **The dining chimneypiece is flat and loose.** See item 1, defect 3. Also, the hall end wall still has no back door (blueprint P1), and the landing end wall has no sash with a blind (int_hall, int_landing: both end in a blank blue-grey wall).
   - Files: `src/level.js` L454 (dining); the hall and landing end-wall blocks.
   - Fix:
     - Hall: add a 4-panel back door, with the upper 2 panels glazed onto the yard card, plus a barometer.
     - Landing: add a 2-over-2 sash with the yard card and a holland blind pulled two-thirds down.

## 4. Density and storytelling: 5.5
**Why:**
- New story beats: a lit desk with a leather inset (int_study), a top hat on the hall shelf (int_hall), a toy chest and night-light (int_playroom), a candle-lit tree with presents on the clock mantel (int_parlour), and a runner on the landing.

But:
- The street is still clean: no dung, paper, straw or glass near any exterior camera.
- The pawnbroker lost its police notice, so ext_shops has less story than r2.
- No boarded or cracked window appears anywhere.

Top 3 defects:
1. **Street litter is still invisible** (ext_lane, ext_far, ext_arch, ext_house). The roads are clean wet setts. The single puddle in ext_shops (right) is a black oval, not a mirror. This is the third round running.
   - File: `src/clutter.js` (A5 clusters, puddles L88–96).
   - Fix:
     - Log the cluster count and positions, then hard-place within each camera frustum:
       - ext_lane: a dung and straw heap at the left kerb 4 m ahead, plus 2 paper scraps (#8a8270);
       - ext_far: straw at the PUBLIC BAR step;
       - ext_arch: a broken bottle and an ash pile by the barrels.
     - Use MeshStandard puddles, roughness 0.05, with a stretched lamp-streak sprite inside.
2. **No facade decay anywhere in frame:** no boarded window, no star-cracked pane, no "ROOMS TO LET" card (ext_house, ext_lane, ext_far).
   - Files: `src/exterior.js` A4 (`boards`, `cracked`); `src/lane.js` B6.
   - Fix:
     - Put the boarded sash on the No. 28 first-floor window (ext_house top centre, which today is a blotchy reflective glass).
     - Put a cracked pane in the ground sash next to the WANTED bill.
     - Put a LODGINGS card in the far-side window seen in ext_far.
3. **The interior story layer is thin outside the parlour and study:**
   - int_kitchen: the table is in darkness with 3 props.
   - int_dining: no laid places, only one candle.
   - int_nursery: no blanket on the cot rail.
   - int_playroom: identical cloned dolls with no slate or chalk.
   - ext_shops: the window is 10 identical white clock discs.

   Files: `src/level.js` C5 deco; `src/lane.js` (pawnbroker goods).

   Fix:
   - Dining: lay 4 place settings (a plate disc, 2 cutlery strips, a glass Lathe).
   - Nursery: drape a blanket over the cot rail.
   - Playroom: put a slate and chalk on the floor, and break the doll clones with ±10% scale and 3 tint variants.
   - Pawnbroker: mix the clocks with 3 other goods silhouettes (a watch chain, a candlestick, a flat-iron) and restore a police notice on the pier beside the window.

## 5. Lighting and atmosphere: 6.5
**Why:**
- The split-tone grade turns the street into a cold blue night with warm lamp islands and dark wet setts (ext_lane, ext_arch, ext_far). This is the largest single gain this round.
- The shafts are gone.
- The study desk lamp and the parlour tree candles read as motivated sources.

But the kitchen key light makes a flat glowing panel, and the playroom and landing still fall to near-black floors.

Top 3 defects:
1. **The kitchen range reads as a lightbox.** The firebox light at (7.9, 0.45, 10.4) blasts the flat splashback above the range into a uniform peach rectangle, while the firebox itself shows no glow (int_kitchen centre, crop). It is the brightest surface in the frame and looks like a backlit sign.
   - Files: `src/level.js` L572 (`lights.kitchen`); the range and splashback deco.
   - Fix:
     - Move the light into the firebox mouth (z +0.25 toward the room, y 0.35) and cut the intensity to 1.8.
     - Add an emissive ember plane (0xff5010, a flicker uniform) behind the firebox bars.
     - Give the splashback a tile or soot-gradient canvas so the light falls off visibly from the bottom.
2. **The black floor voids remain** (int_playroom, int_landing, int_nursery left half, int_kitchen left). The floors drop to pure #000 a metre from the light, so the rag rug and runner float in nothing.
   - Files: `src/level.js` `amb` and `pl()` (~L559–576); `src/post.js` toe.
   - Fix:
     - Raise `amb` to 1.25.
     - In `post.js`, lift the toe floor to 0.018 so shadows bottom out at blue-grey #0e1118, not black.
     - Add moon floor-pools under the playroom and landing windows (P0-4 pools are not visible in either shot).
3. **The sky and upper street are flat** (ext_up, ext_house top left). The sky is a uniform pale wedge with no chimney smoke, cloud gradient or moon glow, so the roofline has nothing to silhouette against. The No. 28 first-floor glass (ext_house top) is still a blotchy bright reflection.
   - File: `src/exterior.js` skyTex (~L444), the upper window glass.
   - Fix:
     - Make skyTex a vertical gradient (#1a2230 at the zenith to #3a4256 at the horizon), with a moon-lit cloud band of 0.15 alpha noise.
     - Add 3 smoke wisp sprites rising from the pots once they are visible.
     - Make the upper glass a flat 0x141a1a at opacity 0.85, with no map (P1 ext_house, which did not land).

---

## Regressions since r2
- **int_kitchen:** the new firebox key light turns the splashback into a flat glowing peach rectangle, a lightbox. The table and its props are now in near-black, where r2 showed the table top.
- **int_dining:** a large black slab stands on the sideboard. It reads like a flat-screen TV or a blank mirror and partly hides the portrait. The chimneypiece is now a white L-frame with an empty, wallpaper-filled opening, which is more conspicuous than r2's missing one.
- **int_nursery:** the washstand white box has become two larger, brighter stacked cream boxes.
- **int_playroom:** the night-light now lights an untextured cream plinth (right). It was hidden in darkness in r2.
- **ext_shops, ext_lane:** taking the notices off the glass also removed them from frame entirely (pawnbroker, BUTCHER). The story beat is lost rather than moved onto the pier.

## Three most important fixes for round 4
1. Kill the remaining placeholders and the view-model boxes:
   - a Lathe and torus sleeve with a fur cuff (`main.js` L57–66);
   - the playroom plinth and the nursery boxes replaced with real props (`level.js` ~L506–536, nursery deco);
   - the dining chimneypiece placeholder hidden, with an iron register added (`level.js` L454);
   - the sideboard black slab removed or given a gilt mirror frame.
2. Fix the light artefacts and the voids:
   - the kitchen key light moved into the firebox, with an ember plane and a splashback falloff (`level.js` L572);
   - an ambient and toe lift so floors bottom out blue-grey, not black (`level.js` amb, `post.js`);
   - a sky gradient with cloud and smoke (`exterior.js` skyTex).
3. Land the street story and roofline in frame, verified per camera:
   - chimney pots breaking the sky (`exterior.js` L360–373, `lane.js`);
   - litter and mirror puddles hard-placed in each frustum (`clutter.js`);
   - one boarded and one cracked window, and a police notice back on the pawnbroker pier;
   - the ext_lane ground glazing capped to 2-over-2 sashes (`exterior.js` ~L293).
