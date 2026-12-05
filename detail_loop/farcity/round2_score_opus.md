# Far town, round 2: judge score (Opus, strict)

## Inputs and scale

- **Shots:** all 10 before/after pairs (op5, op7.5, op9.5, roof S, SW, SE, E, W, WNW, N).
- **Crops:** 2x to 4x crops of op5 (left), op7.5, op9.5 (landmarks), roof S, SW (Tower Bridge), SE, E (gasholders), W and WNW (spires).
- **Scale:** a 9 means a premium game's matte-painting-quality backdrop.
- **Method:** the AFTER state is scored from the pixels only.
- **Protocol note:** `r2_before_*` is a copy of `r1_after_*` and was not re-shot with `city.freeze`. Framing matches in all 10 pairs, so A6 is fixed.

## Scores

| # | Criterion | R1 | R2 after | Evidence (after) |
|---|---|---|---|---|
| 1 | Crowded density | 5 | **6** | **op5/op7.5:** the field is now packed edge to edge, and the bright snow strips between midground rows are mostly gone. **Roof SW/SE:** the near houses still stand as detached blocks on wide flat snow. **Roof S:** a clear snow street separates the near rows. There are no outriggers, yard walls or courts anywhere, because P4 was skipped. |
| 2 | Roofline variety | 5 | **5** | **Heights:** height jitter shows in roof S/SE, with 3- and 4-storey near blocks. **Roof shapes:** the near roofs are still large plain pitched slabs with one pitch and unbroken ridges. **Missing types:** no mansard, M-roof or dormer can be read at any distance. **Opening:** op7.5 still reads as a field of uniform gabled bars. |
| 3 | Chimney and smoke | 5 | **5** | **Gains:** the mushroom discs (A1) are gone, the biggest single fix. **Domestic smoke:** now almost invisible. Roof S/SE/SW show no distinct thin columns (target ≥ 12); at most 1 or 2 faint wisps. **Smog layer:** no continuous dark band reads above the skyline in any roof view. The sky just above the roofs is the same plain gradient as before. **Factory smoke:** the factory columns in W and WNW are still pale warm *light pillars*, brighter than the sky, so they read as searchlight beams. **Pots:** the cards are still spiky "torn paper" silhouettes in the roof S crop. |
| 4 | Landmark prominence | 5 | **6** | **St Paul's vs Christ Church:** in op9.5 St Paul's is now clearly smaller than the spire, so the rubric anchor is met. In roof W the spire is about 30 px and St Paul's about 15 px. **Christ Church in WNW:** about 30 px, short of the 45 px target. It is pale and low-contrast, and half hidden behind a warm factory smoke pillar. **Tower Bridge:** reads well in op5 as a lattice tower at the upper left. In roof S/SW it is a ghost: about 35 px of near-sky-tone frame, readable only by its two derrick lamp pairs. **Gasholders:** visible in roof E/SE, but as flat-topped *rectangular* lattice cages, not drums. No pale snow crown can be seen. **St Paul's in the opening:** still a pale lit box body under the dome. |
| 5 | Shape complexity | 4 | **5** | **Viaduct:** now a dark brick arcade with a clear arch rhythm (op5/op7.5 crops show more than 10 arches): a real fix of A3. **Landmarks:** the Tower Bridge lattice and the gasholder cages add frame silhouettes. **Near houses:** still plain extrusions, with no lean-tos, stair turrets, hoists or back wings. **School:** the board school cannot be identified in roof S. |
| 6 | Life and clutter | 5 | **5** | **Gains:** more lit windows, the lantern rows and the lit model-dwelling block in SE. **Train:** not visible in any frozen shot. The op5/op7.5 viaduct deck is empty, with no warm window chain and no plume. **Missing:** no washing, carts, yard lamps or roof clutter. **Market glow:** unchanged. |
| 7 | Winter atmosphere | 6 | **6** | **Gains:** sill and coping snow is now broken per window, so the LED-strip look (A4) is fixed. The near walls are lifted out of pure black. **New artefact (A8):** a heavy stippled grain over the near facades, see below. **Haze:** no cold haze or smog band. **Roof snow:** reads as uniform flat white on every slope, with no melt near the stacks. |
| 8 | Period detail | 5 | **6** | **Gains:** St Paul's has lost its electric floodlight, and the dome now reads as lead and snow, though the body is still pale. The viaduct reads as sooty brick arches. Tower Bridge shows piers and frames. **Gasholder shape:** the gasholders read as square cages. Column-guided holders are round, which makes this a shape error. **School:** the board school is not identifiable. **Window grid:** every near window carries the same cream frame, which reads more Georgian-modern than sooty 1888. |

**Average: 44 / 8 = 5.5** (round 1: 5.0; the design expected 6.6).

The opening gained most: the viaduct, the relative landmark scale and the density. The roof views gained the end of the mushroom smoke, but lost atmosphere: there is now almost no smoke at all, and the near facades carry new artefacts.

## Regressions, seams and artefacts

- **A8 (new, severe at 12 m). Wall grain.** The near facades in roof S, SE and SW are covered in a high-frequency stipple, worst on the lower floors.
  - It reads as dithering or salt-and-pepper noise, not brick.
  - The likely cause is undersampled noise from the coursing, soot or bounce `vn` terms at pixel scale, without `fwidth` fade.
  - It flickers in motion.
- **A9 (new). Sticker windows.** The same cream sash frame, pale lintel and white sill sit on every window of every near house (roof S, SE, SW).
  - The frames are much brighter than the wall.
  - The result reads as a pasted repeating decal grid.
  - There is no variety in frame tone, curtain or glazing between houses.
- **A10 (new). Roof S vista walled off.** The +1 storey and height jitter put two tall near blocks squarely across the street vista. The road and the depth of the town are now mostly hidden in roof S, and the board school placed at (40, 180) cannot be seen.
- **A11. Smoke disappeared.** The domestic columns are too dark and too faint against a dark sky, so the town looks smokeless. Darker-than-sky is right, but the columns still need to read: they need rim contrast against the skyline glow, or occlusion of the lit windows behind them. No smog layer can be seen.
- **A12. Factory light pillars (carried over).** The tall smoke columns in W and WNW are bright warm vertical bands with hard sides, brighter than the sky. They clash with P1 and hide the Christ Church spire.
- **A13. Gasholders are square.** In roof E and SE the guide frames read as boxes with flat tops. They are probably too few columns, or seen at an angle where the torus girders read as straight bars.
- **A5 (carried over). Pot cards.** In the roof S 2x crop the stacks still show ragged fragments (the "torn paper" look), not 2 to 4 clean pots.
- **A2 (partly carried over). St Paul's body.** In op5, op7.5 and op9.5 the nave and front still read as a pale lit block under the dome.
- **Seams:** no visible seam at the far ring and no skyline-strip seam in the opening. In roof SE and E the skyline strip reads as a soft band of grey blocks, which is acceptable.
- **No floating objects.**
- **Scale:** relative landmark scale is now correct in the opening. The near houses in roof SE/S at 4 storeys plus a tall roof look slightly overscaled against the 12 m eye.
- **Roof N:** identical before and after (occluded), as expected.

## Top 5 improvements for round 3 (ranked by visual impact)

1. **Make the smoke visible and add the layer** (A11, A12).
   - Domestic columns: keep the dark colour, but give each puff a soft rim lit by the skyline glow. Raise the alpha to about 0.7 near the pot, so 12 or more columns read as dark threads against the lighter horizon band.
   - Smog layer: make it actually visible as a brown-grey lid 1 to 3 degrees above the skyline from 12 m. Measure it: the band at 5 to 20 px above the roofline should be at least 6% darker or browner than the sky 60 px above.
   - Factory columns: give them the same dark palette, softer edges, and a lean that clears the Christ Church gap.
2. **Fix the near facades** (A8, A9).
   - Fade all wall noise terms by `fwidth`/distance, so there is no sub-pixel stipple. Replace it with low-frequency soot and patching variation.
   - Window frames: dim them to about 1.2x the wall, vary them per house (dark green, black or brown paint, some bare), and add curtains or blinds to the lit panes.
   - Drop the white sill on most unlit windows.
3. **Landmarks from 12 m.**
   - Christ Church: at least 45 px in WNW. Raise its contrast against the sky with a slight stone lift and darker sky behind it, and move the factory plume out of the gap.
   - Tower Bridge: darken the steel frames so they read as silhouettes against the river haze, rather than as near-sky-tone ghosts.
   - Gasholders: round them with 24 or more columns and visible curved girders, add a pale snow ellipse on the bell, and add a lit base so each one reads as a drum.
   - St Paul's: darken or haze the body box so that only the drum, dome and lantern read.
4. **Density and complexity at the roof view** (P4, done another way).
   - Rows are back to back, so put the back additions *between* rows by trimming the main house depth: use about 70% depth plus a one-storey outrigger, and add yard walls along the snow gaps in SW and SE.
   - Add lean-to roofs and privies, and a washing line in 2 to 3 yards near the roof.
   - Remove or relocate the 2 tall blocks that wall the roof S vista, and put the board school (gables and bell cote) into the open view.
5. **Roofline variety and life.**
   - Near band: add mansards with lit dormers and parapet fronts, broken and sagging ridges, snow melt near the stacks, and thinner snow on south-facing slopes.
   - Fix the pot cards so they show clean shapes.
   - Train: make it visible in the frozen shots with a warm window chain and a dark plume on the op5/op7.5 viaduct. Check that `freeze` actually places it on visible bays.
   - Add a few yard lamps at court entrances.
