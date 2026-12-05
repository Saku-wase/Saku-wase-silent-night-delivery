# Far town, round 4: judge score (Opus, strict)

## Inputs and method

- **Shots:** all 10 `r4_before_*` / `r4_after_*` pairs. `r4_before_*` is a copy of `r3_after_*`.
- **Crops (2x to 3x):** roof SW (Tower Bridge and the yard area), roof SE sky, roof E sky, roof S (left and right halves), op7.5 left, and op9.5 courts.
- **Measured:** whole-frame L* mean, standard deviation and 5th/95th percentiles for every shot.
- **Scale:** a 9 means a premium game's matte-painting-quality backdrop.
- **Method:** scored from the pixels only, against the user's four complaints: no clutter (ごちゃごちゃ感), weak landmarks, boxy shapes, and no signs of life.

## Contrast measurement (L*, whole frame)

| Shot | Mean, before -> after | Sd, before -> after | p95, before -> after |
|---|---|---|---|
| roof S | 16.2 -> 23.0 | 12.7 -> 15.7 | 42 -> 56 |
| roof SE | 18.1 -> 23.0 | 13.3 -> 16.5 | 44 -> 55 |
| roof SW | 17.6 -> 21.5 | 12.9 -> 15.3 | 43 -> 51 |
| op9.5 | 29.1 -> 33.6 | 15.3 -> 17.9 | 59 -> 68 |

Contrast spread rose by 20 to 25 % in every frame. The p5 values barely moved, so the darks held while the highlights and snow lifted. All means are inside the 15 to 35 target, but op9.5 is close to the dusk ceiling.

## Checks the coordinator asked for

- **Smoke no longer tree-like: partly.**
  - The round-headed lollipop trees (A14) and the W/WNW light pillars (A12) are gone.
  - New artefact **A17**: the columns are now hair-thin stalks that rise close to the top of the frame, with a small fanned tuft at the head. In roof SE and E they read as **palm trees, bulrushes or telegraph poles**, not smoke. The short ones near the skyline (SE crop: centre-left and centre-right; E crop: right) are clearly palm trees.
  - They do not merge into a band. Each one ends as a separate tuft high in the clear sky, well above the inversion height.
- **Night contrast restored: mostly yes.**
  - The sepia grey wash is gone. Unlit glass is near-black navy, snow is cool blue-grey, lit panes stay warm orange, and the walls vary per house.
  - However, op7.5 and op9.5 now read as bright moonlit blue rather than a gas-lit night.
  - Heavy grain and stipple remain on the near walls (roof S, the panes under the prompt) and on all of op5.
- **Tower Bridge reads as a lattice, not an office block: yes, but as the wrong lattice.**
  - The frames have open X and K bracing with sky showing through, in op5, op7.5 and roof SW (2 frames, about 35 to 40 px, with lamps). A16 is fixed.
  - They read as **electricity pylons or oil derricks**: there is no tower mass, no visible scaffold and no river or pier context.
  - In op7.5 only one frame shows, standing on a pale lit block.

## Scores

| # | Criterion | R3 | R4 | Evidence (after) |
|---|---|---|---|---|
| 1 | Crowded density | 6 | **6** | **Outriggers:** lean-tos now hug the backs of the roof SW and S near houses (a real gain). **Open snow:** the big snow field in roof SW is still open. The privies and sheds stand as **isolated cubes scattered on open snow** (SW crop; op9.5 courts crop), not walled yards. **Yard walls:** none can be read in any frame. The ごちゃごちゃ feeling is still not there at 12 m. |
| 2 | Roofline variety | 5 | **6** | **Gains:** dormer rows read in op9.5 (top right of the courts crop), and lean-to mono-pitches add slopes in a second direction. **Missing:** no mansard or M-roof can be read in roof S, and the S-arc mix change is invisible at 12 m. The pots are still black torn cards (roof S, left crop). |
| 3 | Chimney and smoke | 5 | **5** | **Gains:** the trees and pillars are gone, and the warm horizon band is kept. **New problem:** the palm-tree and pole artefact (A17), the columns are 3 to 5 times too tall, and there is no lateral merge. This is still not a cold still-night smoke read. It is less wrong than round 3, but no closer to a 9. |
| 4 | Landmark prominence | 6 | **6.5** | **Tower Bridge:** a lattice that reads from op5, op7.5 and roof SW (a gain). **Gasholders:** the drums are just identifiable in roof E, but no lamp ring or round frame shows. **Christ Church:** in WNW it is still about 35 px and touching the chimney stack. **St Paul's:** a tiny pale dome that seems to float above the horizon in op5 and op7.5. |
| 5 | Shape complexity | 5 | **6** | **Gains:** outriggers, bays and dormers break some prisms near the eye. **Still boxy:** the new pieces are themselves plain boxes. Free-standing privies look like dropped crates. The mid ring and far field are unchanged extrusions. |
| 6 | Life and clutter | 6 | **6** | **Not visible:** none of the 45 washing lines, 29 carts or 23 figures can be found in any frame at 960x540. One dark figure or bollard shows in roof SW. **Train:** reads in op7.5. **Lit windows:** the front SW house has *fewer* lit panes than before, because outriggers hide them. Without washing and figures that resolve, "no signs of life" stands. |
| 7 | Winter atmosphere | 6 | **6.5** | **Fixed:** the warm/cool split, dark glass and wall variance (A15 fixed). **Remaining:** the bright continuous ridge stripe (roof E and W), wall stipple, and camouflage-patch snow on mid roofs (roof S, left crop). |
| 8 | Period detail | 6 | **6.5** | **Gains:** Tower Bridge is no longer a modern block, and the gasholder drums are there. **Problems:** the pylon look still reads as 20th century, and the palm-tree smoke is exotic. |

**Average: 48.5 / 8 = 6.1** (R1 5.0, R2 5.5, R3 5.6).

**Overall: 6.1 / 10.** This is the first round that moved the user's complaints at all. Night contrast, the Tower Bridge lattice and the outriggers are real gains. But two of the four complaints (clutter and life) are still unmet in the pixels. Almost all of the C2 life props are sub-pixel or off-frame. The new smoke swaps one silhouette artefact for another. The design's 7.5 target was not reached.

## Regressions and artefacts

- **A17 (new). Smoke as palm trees or poles.** Thin stalks with a fan-shaped tuft, rising far above the band. They appear in roof SE, E and S.
- **A18 (new). Isolated yard cubes.** Privies and sheds float on open snow with no walls tying them to houses. They read as scattered crates.
- **A19 (new, minor). Lit panes hidden.** Outriggers cover the lit ground-floor windows in roof SW, so the near frame lost warm light.
- **Carried over:**
  - A5 (torn pot cards).
  - The ridge stripe.
  - Wall stipple.
  - Christ Church clearance in WNW.
  - St Paul's floating above the horizon.
- **Fixed:** A12 pillars, A14 trees, A15 grey wash, and A16 office-block Tower Bridge.

## Top 5 improvements for round 5 (ranked by visual impact per cost)

1. **Fix the smoke silhouette** (cheap, params and shader).
   - Cap the rise at about 6 to 8 m above the pot, so the columns end inside the band.
   - Widen the stem with height (a cone, about 1:3, not a hair).
   - Drop the fan tuft and dissolve the top into a long horizontal smear 3 to 5 times as wide, at band alpha.
   - Fade the alpha so nothing above the band is darker than the sky.
2. **Make life resolve at 12 m** (cheap, scale and placement).
   - Move 6 to 10 washing lines and 4 carts, each with a lantern, into the **visible** roof S, SE and SW foregrounds (under 60 m).
   - Scale the shirts to read (white, about 2 to 3 px each).
   - Put lantern figures on the lit street in roof S and SE.
   - Keep the near-house ground-floor lit panes clear of outriggers, or light the outrigger windows.
3. **Tie the yard pieces into walled yards** (medium).
   - Run continuous 2 m yard walls between outriggers, back to back, so the snow field becomes a grid of small walled cells.
   - Attach every privy to a wall corner, with none free-standing.
   - Fill the remaining roof SW snow apron with a court terrace.
   - This is the ごちゃごちゃ fix.
4. **Make Tower Bridge read as a bridge under construction, not pylons** (medium).
   - Add a dark river strip and the two pier masses at water level, with both towers visible in op7.5.
   - Add a solid lower stone or scaffold mass on the bottom third (timber colour, warmer).
   - Make the upper frame slightly wider and squatter, with a crane jib clearly angled off the top.
5. **Clean up the near-field surface** (medium).
   - Fix the pot cards so they read as 2 to 4 round pots.
   - Break the ridge stripe.
   - Remove the wall stipple.
   - Pull Christ Church clear of the WNW chimney: move the eye, or drop the stack's height in that yaw.
   - Ground St Paul's on the horizon haze.
