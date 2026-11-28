# Score R2: Opus (rubric items 1–5)

I looked at all 14 r2 graded shots, each stacked above its r1 counterpart, and checked r2_raw for int_parlour and ext_lane. The scale is the same as round 1: 10 is the best small-team indie horror.

R2 fixed most of the r1 regressions:
- The road is now wet setts with lamp streaks.
- The landing wallpaper is fixed.
- The parlour and kitchen windows show night again.
- The dolls are now lathe figures.
- The jetty brackets are curved.

But the parlour, the hero room, broke badly: the tree has collapsed and the fireplace is displaced. The moonlight shafts still show their geometry. Street litter and chimneys are still not readable. Net gain is modest.

| # | Item | r1 | r2 |
|---|---|---|---|
| 1 | Silhouette and form | 4.5 | **5.0** |
| 2 | Surface materials | 5.5 | **6.0** |
| 3 | Architectural accuracy | 5.5 | **5.5** |
| 4 | Density and storytelling | 4.0 | **5.0** |
| 5 | Lighting and atmosphere | 5.0 | **5.5** |

Mean of items 1–5: **5.4** (r1 4.9).

---

## 1. Silhouette and form: 5.0
**Why:** ext_shops now has curved knee braces with turned pendant drops, int_playroom has lathe bell-skirt dolls and a bonneted big doll, and int_kitchen has a lathe jug and cups. But in int_parlour the tree has collapsed into a flat ring-shaped heap on the floor. The jetty soffit in ext_up still reads as one floating slab.

Top 3 defects:
1. **The parlour tree has collapsed into a squashed heap with a glow blob at floor level** (int_parlour; r2_raw confirms it). The cone silhouette, the parlour's main read, is gone.
   - Files: `src/models.js` L20 (`tree` spec: `fit ['h',2.3]`), `prep()` and the fit code; `src/level.js` L371–388 (the TAG 'tree' placeholder cones are hidden by the GLB).
   - Fix:
     - Log `Box3` of the tree GLB before and after `fit`. Its height should be 2.3 m. The y scale is collapsing; suspect an axis swap when `front` and `face` are both `+z`, or the new static merge in `bake()` baking a matrix twice.
     - If the GLB cannot be fixed this round, keep the 5-cone fallback visible.
2. **The jetty soffit and the upper storeys still read as one floating slab from below** (ext_up, centre). There are no joists or bressummer lip, and the new washing-line sheet (upper left) is a flat grey plane on a black rod that adds another floating slab.
   - File: `src/lane.js` jetty block (~L196) and `floorUp` (~L177); `src/clutter.js` washing line.
   - Fix:
     - Apply B1 as written: a 0.03 m soffit board plus 0.10×0.14 m joists at 0.4 m centres, with ends 3 cm proud, and an ovolo sill beam.
     - Give the cloths alpha cut-outs and a hem gradient that are visible from below, and use the 6 mm rope, not a thick rod.
3. **Leftover box primitives remain:**
   - the white box on the nursery dresser (int_nursery right);
   - the held gift box and arm, which have no bevel or texture (every shot);
   - the kitchen bread board and knife, which are flat slabs (int_kitchen).

   Files: `src/level.js` (nursery washstand deco); `src/player.js` or `src/hud.js` (view-model).

   Fix:
   - Replace the nursery box with a jug-and-basin washstand set (lathe).
   - Give the view-model gift a 1 cm bevel, a paper texture and a ribbon bow, and give the sleeve cloth folds.

## 2. Surface materials: 6.0
**Why:** the road in ext_lane, ext_far and ext_house now reads as small wet setts with a specular sheen, the landing wallpaper is now a printed stripe (int_landing, int_nursery), and the kitchen table has grain. But the dining floor still has bright diamond speckles, and the graded road is still mid-beige rather than dark.

Top 3 defects:
1. **The dining floor still has high-contrast white and black diamond specks** across the boards (int_dining). They are worse in pattern than r1 and read as confetti or carpet tacks. The parlour floor shows the same black-chip pattern (int_parlour, foreground right).
   - File: `src/textures.js` `boardsTex` (L171–185 area), `paperAge`.
   - Fix:
     - Delete the speck pass entirely for floor use (`{floor:true}`).
     - Keep only the per-board tint at ±8%, and nail pairs at the board ends at no more than 15% contrast.
     - Check the dining floor actually uses the new texture and not a cached one.
2. **The graded road is still too bright and beige.** It is the brightest large surface in ext_lane and ext_far, yet raw is dark blue-grey. The sepia grade lifts it.
   - Files: `src/exterior.js` road vertex colour `k`; `src/post.js` grade.
   - Fix:
     - Cut the road base by about 25% more.
     - In `post.js`, protect low-luminance cool tones (a toe of 0.08 to 0.1 before the sepia mix) so the wet setts stay near-black, with only the lamp streaks bright.
3. **The jetty plaster and timber are a flat beige tone with blotchy stain decals** (ext_shops upper, ext_up left). The stock-brick shop re-skin (B3) is not visible on the BUTCHER and CHANDLER uppers (ext_far left is still plaster).
   - File: `src/lane.js` B3.
   - Fix: apply the `slumped_mortar_brick` re-skin and parapet to the BUTCHER and CHANDLER uppers. Give the timber `oak` a wood-grain PBR at tile 0.6 and soot vertex colour.

## 3. Architectural accuracy: 5.5
**Why:** ext_shops gains proper curved brackets and a reveal with clock goods, and the parlour now has a 2-over-2 sash with a meeting rail. But the parlour chimneypiece is displaced, the dining chimneypiece has vanished, notices are pasted on window glass, and there are still no chimney pots in the street shots.

Top 3 defects:
1. **The chimneypieces are broken:**
   - **int_parlour:** the mantel shelf floats at about 2.1 m with a white strip under it. Beneath it is a black, featureless box with the grate barely visible, and the clock and cards hang on the wall above it. The tall fireplace GLB looks scaled or offset in y, and the r1 marble surround is gone.
   - **int_dining:** the white surround is gone. Only a fender, a loose tiled cheek panel standing in space and a basket grate remain; there is no mantel, jambs or register.

   Files: `src/models.js` L19 (`fireplace`), L40–41 (`smallgrate`, `nurseryfire`/`diningfire`, `face '-x'`), L45 (`mantelclock` at y 1.215); `src/level.js` L356–369.

   Fix:
   - Verify the fireplace GLB bounding box. The mantel top must sit at 1.18–1.22 m so it matches `mantelclock` y 1.215 and the cards.
   - Re-export `smallgrate` as one assembly: jambs, mantel shelf, arched register and tiled cheeks, with the pivot at the floor and the back face.
   - Render a front ortho in Blender to confirm the front axis.
2. **Police and wanted notices are pasted on shop and house glazing** (ext_house: two bills overlap the No. 28 sash glass; ext_lane and ext_far: notices over the BUTCHER and CHANDLER windows; ext_shops: inside the pawnbroker's glass). Bills went on brick, pilasters and hoardings, not on glass. In ext_lane the notice is also oversized, about 0.9 m.
   - Files: `src/lane.js` (B-R1 notice placement); `src/exterior.js` (A4 torn-bill clusters on No. 26/28).
   - Fix:
     - Place notices on the pilaster or stallriser wall between windows.
     - Scale them to 0.45×0.6 m.
     - Do a z-test against window rectangles before placing.
3. **There are still no chimney stacks or pots against the sky** (ext_lane, ext_far, ext_house, ext_up). Our-side No. 28 ground window (ext_lane right) is still a flush 4×4 shop grid with a pendant globe; A2's 2-over-2 sash and 0.15 m reveal were not applied there.
   - File: `src/exterior.js` A3 (stacks L323–330) and the No. 28 ground sash (~L304).
   - Fix:
     - Raise the stacks so the pots clear the cornice from eye height. Verify in ext_lane that the pots break the sky band.
     - Convert the No. 28 ground window to two 2-over-2 sashes with stone sill and lintel.

## 4. Density and storytelling: 5.0
**Why:** there is now a real story layer:
- a police notice restored at the pawnbroker (ext_shops), and wanted and reward bills (ext_arch, ext_house);
- clocks in the window (ext_shops);
- oil portraits (int_parlour, int_dining, int_hall);
- a mantel clock and Christmas cards (int_parlour);
- cups and a jug (int_kitchen);
- a fallen doll (int_playroom);
- a washing line with garment shapes (ext_far, ext_arch).

But street litter is still near-invisible and the facades show no boarding or cracks.

Top 3 defects:
1. **Street litter is still unreadable** (ext_lane, ext_arch, ext_far, ext_house). At most there is one straw tuft (ext_far, bottom right). There is no dung, paper, peel or glass at the kerbs or the pub step, and the puddles read only as one dark oval (ext_lane centre-left).
   - File: `src/clutter.js` (A5 clusters).
   - Fix:
     - Verify the clusters spawn at all: log the count and positions.
     - Darken the dung to 0x2a2016 and paper to #8a8270 with a 0.6 multiplier, so they read against the bright graded road, or lift them out of the road's fog.
     - Put a 0.6 m dung and straw heap at the pub step (x 13.4) and 2 paper scraps within 4 m of the ext_lane camera.
     - Make puddles mirror-like (roughness 0.05, envMap or a lamp-streak sprite inside them), not dark blots.
2. **There is no visible decay on the facades** (ext_house, ext_lane, ext_far): no boarded window, no star-cracked pane and no "ROOMS TO LET" card. A4 and B6 (shutters, broken panes, LODGINGS board, coal sacks) do not show in any shot.
   - Files: `src/exterior.js` A4 (`boards: i === -3` and plot 4, `cracked` on plot 3); `src/lane.js` B6.
   - Fix: place at least one boarded and one cracked window inside the ext_house and ext_lane frames, and the hanging shutter on the tenement visible in ext_far.
3. **The parlour story props float with the displaced mantel** (int_parlour): the clock and cards sit about 30 cm below the shelf, against bare wallpaper. The playroom still has no slate or chalk, and the nursery no cot blanket (C5).
   - Files: `src/level.js` C5; `src/models.js` (`mantelclock`).
   - Fix: re-seat the props on the fixed mantel top. Add the C5 props in shot view: the knitting basket by the settee (visible in int_parlour), the slate on the playroom floor, the blanket over the cot rail in int_nursery.

## 5. Lighting and atmosphere: 5.5
**Why:** the lamps now cast stretched warm reflections on the wet road (ext_lane, ext_far, ext_house). This is the best atmospheric gain this round. The parlour and kitchen windows read as night with a cold street card, and gasoliers add believable sources. But the shafts still show plane seams and a grid, and the sepia grade flattens the raw cold-warm contrast.

Top 3 defects:
1. **The moonlight shafts still read as glass slabs** (int_study, int_playroom, int_kitchen):
   - hard straight edges where the two crossed planes intersect;
   - a visible X and a rectangular pane grid from the `destination-out` bars;
   - a bright uniform sheet cutting through the room.

   Better than r1, but still the most immersion-breaking element indoors.

   Files: `src/textures.js` L266–277 (`shaftTex`); `src/level.js` L597–606.

   Fix:
   - Drop the hard `fillRect` sash bars and the centre bar; use soft 8–12 px blurred bars at 0.25 alpha.
   - Lower the opacity to 0.12 per plane.
   - Fade by view angle: `abs(dot(normal, viewDir))` so a plane seen edge-on vanishes.
   - Add an `onBeforeCompile` depth-fade against the scene depth (or at least `smoothstep` by fragment distance to the plane edges in UV). The straight intersection lines must disappear.
2. **The sepia grade turns the raw night (cool blue fog, cold sky, warm lamps) into one beige-brown tone** (compare r2_raw/ext_lane with r2/ext_lane). The islands-of-light look is lost on the exterior, so the street reads as dusk, not a December night.
   - File: `src/post.js` (grade).
   - Fix:
     - Split-tone instead of a full sepia mix: keep shadows cool (blue-grey 0x1a2230) and apply the warm tint only above mid luminance.
     - Raise the shadow crush so the road and fog sit about 20% darker.
     - Keep `exposure`; tune per phase (exterior lower).
3. **Interior light artefacts:**
   - int_parlour: a hot orange glow blob sits on the floor where the collapsed tree's candles are, and a pale rectangle floats right of the curtain (a lace or street card leaking beside the window frame).
   - int_kitchen: the wall gas-bracket and pendant halos are large flat discs.

   Files: `src/level.js` L315–319 (street card size `(x1-x0)*2.4` is wider than the reveal), L562 (tree light); `src/textures.js` `haloTex`.

   Fix:
   - Clip the street card to the window opening (×1.1, not ×2.4) or put it behind the facade wall.
   - Once the tree is fixed, re-seat the tree light at candle height.
   - Shrink the halo sprites by 40% and give them a radial falloff that goes to 0 before the quad edge.

---

## Regressions vs r1
- **int_parlour:**
  - The tree has collapsed into a flat ring-shaped heap with a floor glow. The r1 cone tree was the room's best silhouette.
  - The fireplace surround is gone, and the mantel shelf floats high above a black box.
  - The mantel clock and cards float on the wall.
  - A pale card leaks beside the window.
- **int_dining:** the chimneypiece (surround and mantel) has vanished. Only a fender, a grate and a free-standing tile panel remain. The floor speckles persist and are now a regular diamond pattern.
- **ext_house, ext_lane, ext_far, ext_shops:** the restored notices are pasted onto window glass. They are oversized in ext_lane and cover the BUTCHER fascia read.
- **ext_up:** the new washing-line sheet adds a second flat floating slab under a thick black rod.
- **int_study, int_playroom:** the shafts are softer but now show a crossed-plane X and pane-grid lines (a new artefact type).

## Three most important fixes for round 3
1. Repair the parlour: the tree GLB scale or axis, the fireplace GLB height so the mantel top is at about 1.2 m with the clock and cards on it, and the street card leak. Restore the dining chimneypiece (`models.js` L19–20, L40–41; `level.js` L315–388).
2. Make the shafts invisible as geometry: no hard bars, an edge-on fade, opacity 0.12. Re-grade the exterior to cool shadows with warm islands only, plus a darker road (`textures.js` `shaftTex`, `level.js` L597, `post.js`, `exterior.js` road `k`).
3. Make the street story readable: visible litter, dung and mirror puddles near the cameras; chimney pots against the sky; one boarded and one cracked window; notices moved off the glass onto the walls (`clutter.js` A5, `exterior.js` A3/A4, `lane.js` B-R1/B6).
