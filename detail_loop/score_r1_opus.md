# Score R1: Opus (rubric items 1–5)

I looked at all 14 graded shots in r1 and in r0, stacked one above the other. I also checked r1_raw/ext_lane.
The bar is strict: 10 is the best small-team indie horror. R1 is a real step up from r0. The brick, stone, sash and moulding work now reads as a place rather than voxels. But silhouettes up close are still boxy, the street surface reads as concrete, and the new interior light fakes add visible artefacts of their own.

| # | Item | r1 | (r0 est.) |
|---|---|---|---|
| 1 | Silhouette and form | **4.5** | 3 |
| 2 | Surface materials | **5.5** | 2.5 |
| 3 | Architectural accuracy | **5.5** | 3 |
| 4 | Density and storytelling | **4.0** | 3 |
| 5 | Lighting and atmosphere | **5.0** | 3.5 |

Mean of items 1–5: **4.9**

---

## 1. Silhouette and form: 4.5
**Why:** ext_house and ext_up now have real profiles: sash reveals with horns, a dentil cornice, a round downpipe with collars, and a fanlight door case. But ext_shops' jetty brackets and overhang slab are still raw wedges and boxes, and the kitchen and playroom props are still primitives.

Top 3 defects:
1. **The jetty brackets and pent roof are still blocky wedges** (ext_shops, ext_far left, ext_lane left). `bracketShape()` makes a straight-sided trapezoid, and the pent/awning is a 0.1 m slab with square ends.
   - File: `src/lane.js` (`bracketShape` ~L104, jetty block ~L195–200).
   - Fix: make the bracket a true quarter-curve: a `Shape` with `quadraticCurveTo`, 12+ curve segments, extruded with a 1 cm bevel. Give the bressummer an ovolo lip. Replace the awning slab with a slate or lead pent: a thin tilted plane with a timber fascia board and a drip edge.
2. **The kitchen table and milk are untextured boxes** (int_kitchen). The `kitchentable` GLB is either not replacing the placeholder or renders as a flat white slab with no legs or edge visible. The milk is `deco(0.08,0.2,0.08)`, a cuboid "carton", which is anachronistic for 1888.
   - Files: `src/level.js` L443–446; `src/models.js` L26.
   - Fix: confirm the GLB loads and the tag hides the box. Give the top a scrubbed-deal texture with a visible 4 cm edge and an apron. Replace the milk with a lathe stoneware jug or a tin milk can.
3. **The playroom dolls are white cubes with sphere heads, and the toy chest or column is a plain cream box** (int_playroom). The background buildings beyond the windows are still flat cut-out boxes (int_study, int_playroom, int_parlour).
   - Files: `src/level.js` L474–490 (doll shelf, bigDoll); the window backdrop in `level.js`.
   - Fix: build the doll bodies with Lathe: a bell-shaped skirt and arms, 12 segments, in an instanced mesh. Model the tagged toy chest via WP-D, with straps. Make the window backdrop a painted 1024 px roofline card with chimney pots, instead of boxes.

## 2. Surface materials: 5.5
**Why:** the London stock brick, the rubble ashlar and the plaster read convincingly at 540p (ext_house, ext_shops left wall, ext_up). The hall wallpaper, panelling and encaustic floor (int_hall) are a huge jump. But the road reads as smooth pale concrete, and several interior maps show noise.

Top 3 defects:
1. **The carriageway shows no setts.** At 540p it reads as a uniform beige concrete strip with a black slot down the middle (ext_lane, ext_arch, ext_far, ext_house). The 12 cm sett joints are lost after the quantise, and the slush mask is too pale and even. The goal wants a damp, dark mottle with wet and dry contrast.
   - File: `src/exterior.js`, road plane (A1).
   - Fix:
     - Drop the overall albedo about 35%.
     - Enlarge the setts to the upper bound: 15 cm, with a tile of about 0.6 m per texture repeat on a 4×4 sett pattern.
     - Bake a darker joint AO into vertex colours, or add a second multiplied canvas with 2–3 px dark grout lines.
     - Lower roughness to 0.35 in the wheel tracks.
     - Break the slush into patches along the kerbs only.
2. **The landing wallpaper reads as lumpy cellular blobs** (int_landing walls, int_nursery left wall). The `decrepit_wallpaper` normal or diffuse is scaled about 3× too large, so it looks like stucco or skin.
   - File: `src/level.js`, landing and nursery wall material; `src/textures.js` `hallPaper` / `nurseryPaper`.
   - Fix:
     - Set the normal map tile to 0.5 m and `normalScale` to about 0.35.
     - Use a printed stripe or trellis diffuse (as in int_hall) on the landing, not the raw scan.
3. **The dining floor has white speckle noise.** Scattered bright dots read as salt or nail heads (int_dining). The kitchen deal table and the playroom props are flat albedo with no grain.
   - Files: `src/textures.js` `boardsTex`; `src/level.js` dining floor.
   - Fix: remove or darken the "nail" or knot specks to under 20% contrast and keep them to the board ends. Lay 9 cm boards with a slight per-board tint variation.

## 3. Architectural accuracy: 5.5
**Why:** ext_arch and ext_house now show period-correct elements: a gauged-brick arch ring, 2-over-2 sashes with stone lintels and sills, a fanlight door with a wreath, a kerb and kennel, and a cast-iron downpipe. Inside, int_hall has a dado rail, fielded dado panelling, a cornice, skirting and Minton tiles. But the shopfronts and the far buildings are still generic.

Top 3 defects:
1. **The giant ground-floor window on our side has no depth or stallriser** (ext_lane right, ext_arch right). It is a 4×4 grid about 2.5 m wide, flush, with thin bars, a dark frame and a bright flat backing. It is not a sash and not a moulded shopfront. It also shows a pendant gas globe inside, which reads modern.
   - File: `src/exterior.js` (No. 28 / neighbour ground floor in the facade kit; `sashWin`).
   - Fix:
     - If it is a shop, give it a 0.15 m reveal, a panelled stallriser about 0.6 m high, a pilaster on each side, a fascia, and 2 cm bars with 5 cm stiles.
     - If it is a house, use two 1.5×0.9 m sashes per bay, as the goal specifies.
2. **No chimney pots, slate roof or eaves are readable in any shot** (ext_up, ext_far, ext_house). The terrace ends at a cornice line against the black sky, so checklist items 13–14 are invisible.
   - File: `src/exterior.js` (A5 roof and stacks).
   - Fix: raise the stacks so they silhouette against the sky band in ext_far and ext_lane. Give them a lit rim: emissive orange specks for a lit upstairs window, plus faint smoke cards. Use clustered pots 0.3–0.6 m high.
3. **The interior fireplaces are inaccurate or broken** (int_dining left). The `smallgrate` reads as a white flat surround with a tilted grey panel sticking out; it looks mis-rotated or intersecting. The parlour mantel has no register grate detail visible.
   - Files: `src/models.js` L38–39 (`diningfire`/`nurseryfire` face and back); `tools/blender_detail.py`, smallgrate.
   - Fix: correct the `face` to `+x` (or check the model's front axis) and set `back` so it sits flush with the chimney breast. Add a cast-iron arched register with tiled cheeks and a dark firebox.

## 4. Density and storytelling: 4.0
**Why:** new barrels, crates, coal-hole covers, posters and a washing line appear (ext_arch, ext_far, ext_house). Interiors gain a loaf and a jug (int_kitchen) and a toy crib (int_nursery). But the street is still clean: no dung, straw, litter, puddles with salt rims, broken panes or boarded windows are readable in any shot.

Top 3 defects:
1. **The street litter from B6 is not visible** (ext_lane, ext_arch, ext_far): there is no dung, straw, newspaper or glass at the kerbs or doorways. The goal checklist 18 fails.
   - File: `src/clutter.js`.
   - Fix:
     - Raise the counts and scale: dung clusters of 5–9 pieces at 8 cm, straw cards 0.3 m, and darker paper.
     - Put clusters in camera view, at the kerb line within 6–15 m of the ext_lane and ext_arch cameras and at the base of the pub step.
     - Add 2–3 reflective puddles with pale rims in the road.
2. **The washing line reads as floating cream cards** (ext_far top). The cloths are perfectly flat, opaque and evenly lit rectangles. No rope sag is visible, and they look like UI panels or bunting.
   - File: `src/clutter.js` (washing line).
   - Fix:
     - Give each cloth a distinct shape: a shirt with sleeves, a sheet, a long-johns cut-out via an alpha canvas.
     - Add a vertical drape gradient (darker and wet at the hem) and a 10–15 cm sag.
     - Show visible pegs and a 6 mm rope.
     - Darken them about 40%, since they hang in shadow between jetties.
3. **There is no decay or story on the facades:** no broken or boarded window, no torn layered bills, no "rooms to let" card is readable (ext_house, ext_lane). Interiors lack the goal's small props (mantel clock, knitting basket, newspaper, picture frames): int_parlour's frame is an empty dark box, and int_dining's sideboard mirror is just a black panel.
   - Files: `src/exterior.js` (A3 boarded or cracked panes); `src/models.js` D3 (mantelclock, frames, basket, newspaper).
   - Fix: board one ground-floor window of a neighbour that is visible in ext_house. Add a layered torn-bill cluster beside the police notice. Implement the D3 props, giving each frame a dark oil-portrait canvas instead of a flat black or grey slab.

## 5. Lighting and atmosphere: 5.0
**Why:** int_hall went from about 90% black to readable warm gaslight, and the exterior fog and depth falloff are good (ext_lane, ext_far). But the C8 moonlight shafts render as hard-edged, opaque grey slabs (int_kitchen, int_playroom, int_study), and the parlour window is now a blown-out flat cream card.

Top 3 defects:
1. **The moonlight shafts look like solid grey boards** (int_kitchen, int_playroom, int_study). The additive plane has hard rectangular edges, uniform density and too high an intensity, and it cuts through tables and props. This is the single most immersion-breaking artefact in R1.
   - File: `src/level.js` L542–546; `src/textures.js` `shaftTex`.
   - Fix:
     - Make `shaftTex` fade on all four edges, with a soft gaussian falloff along the length and the width.
     - Bake in dusty streaks and break it into window-pane bars.
     - Cut the opacity to about 25%.
     - Split it into 2–3 crossed planes so it has volume, and set the near end to fade by `vPosition` distance.
     - Tint it cold blue-grey, 0x6c7a90.
2. **The parlour window is a blown, flat cream rectangle** (int_parlour). It replaced r0's dark night window, and the sense of night outside is lost. It looks like a lit projector screen.
   - File: `src/level.js` (C6 lace nets or the window backing in the parlour).
   - Fix:
     - Lower the lace net to about 0.35 alpha and darken it.
     - Show the cold blue street beyond, with a distant lamp glow.
     - The only warm light should come from inside the room.
3. **The exterior ground lacks wet specular and the lamps have no ground pools** (ext_lane, ext_arch). The road is evenly lit beige. Lamp glows sit on the kennel slot as elliptical blobs that read as holes (ext_lane: the black ovals with a light below them). The goal wants wet, dark, glinting setts.
   - File: `src/exterior.js` (road material, lamp-streak sprites).
   - Fix:
     - Darken the base.
     - Use stretched vertical additive streak sprites under each lantern on the road (reflections), not round blobs on the kennel.
     - Add a radial warm vertex-colour pool on the flags under each lamp, falling to cold blue-grey between lamps.

---

## Regressions vs r0
- **int_parlour:** the window went from a moody night view to a blown, flat cream rectangle.
- **int_kitchen, int_playroom, int_study:** the new moonlight-shaft planes read as solid grey slabs intersecting the props. They were not in r0.
- **ext_lane, ext_arch, ext_far:** the road lost its cobble read (r0 was noisy but recognisably stone) and now looks like smooth pale concrete. The kennel reads as a black slot with oval holes.
- **ext_far:** the washing line reads as floating white cards, a new visual-noise element.
- **int_dining:** the fireplace is now a mis-oriented white frame with a protruding panel; r0's was dark but coherent. The floor has bright speckle noise.
- **int_landing:** the wallpaper is lumpy and blob-like (worse than r0's dark but flat wall).
- **ext_shops:** the POLICE NOTICE beside the pawnbroker's window is gone, a small storytelling loss.

## Three most important fixes for round 2
1. Rework the moonlight shafts (soft edges, low opacity) and the parlour window back to night (`level.js` L542, `shaftTex`).
2. Make the street read as dark, wet setts, with lamp-reflection streaks and visible litter, dung and puddles (`exterior.js` A1, `clutter.js`).
3. Replace the remaining primitive silhouettes: curved jetty brackets and pent roofs (`lane.js`), the kitchen table and milk, the dolls and toy chest, and the dining grate orientation (`level.js`, `models.js`).
