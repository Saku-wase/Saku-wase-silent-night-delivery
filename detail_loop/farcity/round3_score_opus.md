# Far town, round 3: judge score (Opus, strict)

## Inputs and scale

- **Shots:** all 10 `r3_before_*` / `r3_after_*` pairs. `r3_before_*` is a copy of `r2_after_*`.
- **Crops:** 2x crops of op7.5 (left half: train and Tower Bridge), roof S (centre), roof SE, roof SW and roof E (skyline).
- **Scale:** a 9 means a premium game's matte-painting-quality backdrop.
- **Method:** scored from the pixels only, against the user's four complaints:
  1. No clutter (ごちゃごちゃ感).
  2. Weak landmarks.
  3. Boxy shapes.
  4. No signs of life.

## Scores

| # | Criterion | R2 | R3 | Evidence (after) |
|---|---|---|---|---|
| 1 | Crowded density | 6 | **6** | **Opening:** op5 and op7.5 are still packed edge to edge. **Roof S:** opening the vista adds real depth, with layered roofs to the horizon. **Roof SW:** unchanged. Four detached boxes stand on a wide flat snow field, the most suburban frame in the set. **Roof SE:** the foreground rows still float on open snow. **Missing everywhere:** no outriggers, yard walls, courts or privies. The ごちゃごちゃ complaint is not addressed at 12 m. |
| 2 | Roofline variety | 5 | **5** | **Roof S/SE:** these now show more roofs at more heights, because the vista is open and the walling-off blocks are gone. **Shapes:** every roof is still a plain pitched slab or flat parapet box. **Missing types:** no mansard, M-roof or dormer can be read in any frame. **Op7.5:** still a field of uniform gabled bars. |
| 3 | Chimney and smoke | 5 | **5** | **Gains:** a warm brown smog band now reads above the skyline in SE, SW and E, and is a real gain. A train steam puff reads in S and SE. **Domestic columns (new artefact A14):** they read as **dark lollipop trees or conifers** standing on the skyline. The roof SW and SE crops show dozens of them. Without context they look like a park behind the town, not smoke. **W/WNW:** two pale vertical pillars still hang in the sky, fainter than in round 2 but still reading as light beams. **Pots:** still ragged black "torn paper" (roof SE crop, centre right). **Net:** the band gain is cancelled by the tree artefact. |
| 4 | Landmark prominence | 6 | **6** | **Christ Church:** reads well in the opening (op5 about 80 px, op9.5 about 85 px, pale stone) and is clearly taller than St Paul's. This is the round's best fix. **St Paul's:** dark dome and hazed body read correctly. **Tower Bridge in op7.5:** reads as a dark rectangular office tower with a lit base, a modern skyscraper, not a lattice frame in scaffold. **Roof views:** Tower Bridge cannot be found in SW. Gasholders cannot be identified in E or SE: the candidates are dark boxes and poles. Christ Church in WNW and W is still only about 30 px, behind the chimney. **Rubric anchor:** Tower Bridge and the gasholders must read at 12 m. Not met. |
| 5 | Shape complexity | 5 | **5** | **Viaduct:** arches read in op7.5. **Near houses:** still extruded boxes with flat walls and a window grid. No lean-tos, back wings, bays, stair turrets or hoists. Roof SW in particular looks like a set of white-roofed shoeboxes. |
| 6 | Life and clutter | 5 | **6** | **Train:** now visible in op7.5 as a warm window strip with a steam plume, which meets the "one smoke trail" anchor. **Windows:** window variety and curtained panes help in roof S and SE. **Still missing:** no washing lines, carts, yard or court lamps, market glow or roof clutter. **Unlit panes:** these read as flat grey squares, less alive than round 2's dark glass. |
| 7 | Winter atmosphere | 6 | **6** | **Fixed:** the round-2 stipple is mostly gone, and walls are no longer crushed black. **New problem (A15), whole-image grey wash:** op9.5 and roof SE/SW lost contrast and warmth. Walls are uniform mid-grey cardboard, the glow pools are weaker, and the night reads as dusk. **Leftover stipple:** some lit and curtained windows show checkerboard noise (roof S crop: lower-left panes, and the pane under the E prompt). **Ridge (roof W, WNW, E):** still a bright continuous jagged white line down the player's ridge, so the "broken drift" does not read. **Smog band:** correct, warm brown. |
| 8 | Period detail | 6 | **6** | **St Paul's:** correct, with no floodlight. **Gas-lit window types:** plausible. **Tower Bridge:** reads as a modern tower block, an anachronism signal. **Gasholders:** still not readable as round column-guided frames. |

**Average: 45 / 8 = 5.6** (round 1: 5.0; round 2: 5.5).

**Overall: 5.6 / 10.** This round mostly repaired defects (stipple, crushed walls, the walled-off vista, the invisible train, the Christ Church scale). None of the user's four complaints moved: clutter, landmarks at 12 m, boxy shapes and life all stand where they were. In the roof views the town still reads as a clean grey toy village.

## Regressions and artefacts

- **A14 (new, severe). Smoke as trees.** The 220 domestic columns read as dark round-headed trees on the skyline in SW, SE, S and E. This is worse than no smoke, because it changes what the place reads as.
- **A15 (new). Global grey wash.** Removing the contrast stretch flattened every frame.
  - Near walls are mid-grey and uniform.
  - Unlit panes are grey squares with no reflection.
  - Snow, wall and roof tones bunch together.
  - op9.5 has lost the sparkle of round 2.
- **A12 (partly carried over).** Faint pale pillars remain in the W and WNW sky.
- **A13 (carried over).** The gasholders cannot be identified from the roof.
- **A16 (new).** Tower Bridge in op7.5 reads as a modern tower block. It is a dark solid box: the lattice gaps do not resolve.
- **A5 (carried over).** The pot cards are still ragged.
- **Ridge stripe (carried over).** It is now jagged-edged but still continuous and bright.
- **Seams and floating objects:** none seen.

## Top 5 improvements for round 4 (ranked by visual impact per cost)

1. **Kill the "trees" and make smoke read as smoke** (cheap, shader and params; whole skyline).
   - Shrink the puff radius near the pot and stretch the columns tall and thin with sideways drift at the top, merging into the band, not ending in a ball.
   - Lower the alpha of the top puffs.
   - Tint them a lighter grey-brown than the band, not darker than the sky.
   - Fewer columns (60 to 80) but taller.
   - Remove the remaining W/WNW pillars.
2. **Restore the night contrast without the stipple** (cheap, post and material).
   - Bring back a gentle near-field S-curve (about x1.5, not x8) after the `fz` noise fade.
   - Darken unlit glass to near black with a faint sky reflection.
   - Raise the strength of the window and lamp glow pools.
   - Target: wall albedo variance per house, and a lit-to-dark window ratio that reads as night.
3. **Back-yard clutter in the near ring** (medium; instanced, roof S, SE and SW only, under 120 m). This answers ごちゃごちゃ directly.
   - One-storey outriggers with lean-to roofs on every second house.
   - Yard walls and privies filling the snow gaps.
   - Washing lines with frozen shirts.
   - 2 or 3 court lamps, and a cart with a lantern.
   - Fill the open snow field in roof SW first.
4. **Landmarks at 12 m** (medium).
   - Tower Bridge: an open lattice with sky showing through, two separate tower frames, scaffold, and a crane jib at the top. Move it or scale it so it clears the near roofs in SW by at least 40 px.
   - Gasholders: a pale snow ellipse on the bell, a lit base ring and visible ring girders, so each reads as a drum from roof E and SE.
   - Christ Church: get it at least 45 px clear of the chimney in WNW.
5. **Break the boxes** (medium; near ring only).
   - Mansards with lit dormers on the tallest blocks.
   - Sagging or broken ridges, and thinner snow on steep slopes.
   - Clean 2 to 4 pot clusters in place of the torn cards.
   - Shopfront bays on the main road.
   - A hoist beam on one warehouse.
