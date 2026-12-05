# Far town, round 1: judge score (Opus, strict)

Inputs: all 10 before/after pairs (op5, op7.5, op9.5, roof S, E, N, SE, SW, W, WNW), with 2x crops of op7.5, op9.5, roof S, roof SW and roof E.
Scale: 9 means it could pass for a premium game's matte-painting-quality backdrop. Every score is for the AFTER state and comes from the pixels only.

## Scores

| # | Criterion | Before (design) | After | Evidence (after) |
|---|---|---|---|---|
| 1 | Crowded density | 4 | **5** | op7.5/op9.5: the yard fill dims the snow between rows, so the town reads denser. White snow strips still separate many rows in the midground, though, and the blocks still read as parallel terrace bars. Roof SW: the near houses are still detached boxes standing on wide bright snow. There are no visible courts or back extensions. |
| 2 | Roofline variety | 4 | **5** | Roof SE shows hips, cross gables and a few steeper roofs. Roof S/SW: the near skyline is still mostly the same pitch. From the opening (op5/op7.5) the field still reads as uniform pitched slabs. No butterfly V or mansard is legible at any distance, and no dormers are visible. |
| 3 | Chimney and smoke | 4 | **5** | Pot cards add busy silhouettes on the stacks (roof S crop), but they read as scribbly noise rather than distinct pots. The domestic smoke is present but fails visually (see A1). There is no low brown inversion band in op7.5. |
| 4 | Landmark prominence | 3 | **5** | Opening: St Paul's and the Christ Church spire now read at once (op5, op7.5, op9.5). Roof views: St Paul's is a small white "marquee" peeking between stacks (W, WNW, SW). The spire is a few px tall in W and nearly invisible in WNW, so the ≥ 60 px target failed. Tower Bridge is two flat pale boxes at the right of roof S. The gasholders are not identifiable in roof E/SE, because the smoke covers the ESE sky. Relative size is wrong in op9.5: the St Paul's mass is wider and brighter than Christ Church, which is 2.4x closer. |
| 5 | Shape complexity | 3 | **4** | Still plain extrusions. The viaduct reads in op5/op7.5 as a pale, perfectly straight line or wall, with no arches visible. There are no lean-tos, outriggers, turrets or hoists. Christ Church is a box with a spire on it. The St Paul's body is a single floodlit block. |
| 6 | Life and clutter | 4 | **5** | The market glow (orange smears along Whitechapel Rd in op7.5) and the shopfront and lantern dots are a real gain. The train cannot be identified in any shot. There is no washing, no carts and no roof clutter. |
| 7 | Winter atmosphere | 6 | **6** | Sill and parapet snow lines appear on the near facades (roof S, SW, SE). They read as thin horizontal *light bars* rather than snow: too uniform, too continuous and too bright. The haze is unchanged. The smoke adds murk, but it reads as warm clouds, not cold air. |
| 8 | Period detail | 4 | **5** | The viaduct, Christ Church and the board schools exist. The schools are not identifiable in any roof shot. A floodlit St Paul's is anachronistic for 1888, since there was no electric floodlighting. A soft gas-lit glow would fit better than a uniformly lit facade. |

**Average: 40 / 8 = 5.0** (before: 4.0). This is a real improvement in the opening. The roof views gained less and gained one major new artefact.

## Regressions and artefacts

- **A1 (severe). Mushroom smoke.** The domestic smoke columns rise and then flatten into wide, flat-topped *discs* ("mushroom clouds"). They are bright warm beige and all the same shape, repeated 15 to 25 times across roof S, SE, SW and E, so they read as a repeating sprite. They are the most eye-catching thing in the sky. In roof E they form a wall that hides the gasholders. Real still-night coal smoke is dark grey-brown, thin, and merges into one continuous low layer, not one cap per column.
- **A2. St Paul's scale and lighting.** The floodlit body block is flat and evenly lit, with no articulation (op7.5/op9.5). It reads as a lit warehouse at about 600 m, not a cathedral at 2.6 km. From the roof the dome reads as a white circus tent (WNW, SW).
- **A3. Viaduct as a light stroke.** In op5/op7.5 the viaduct is a pale, ruler-straight band that cuts the frame diagonally, with no arch rhythm and no darker brick tone. It reads like a modern road or wall. The train is not visible.
- **A4. Sill snow as light strips.** On the near facades in roof S, SE and SW, the continuous bright horizontal lines look like lit window bands or LED strips.
- **A5. Pot-card noise.** The cut-out pots are visually noisy (aliasing and fragments) when seen against the sky at 12 m.
- **A6. Framing drift.** The roof WNW after shot is framed differently from the before shot (the ridge line is shifted). The pairs are not strictly comparable. Lock the camera for future rounds.
- Not regressed: roof N (fully occluded, identical), roof W foreground.
- No floating objects found. The Tower Bridge boxes at the right of roof S sit plausibly but read as plain blocks.

## Top 5 improvements for round 2 (ranked by visual impact)

1. **Fix the smoke (A1).**
   - Kill the per-column flat cap.
   - Make the columns thin, dark, cool grey-brown and low-alpha, with varied height and lean.
   - Let them fade into one continuous, very soft inversion band, a screen-wide brown-grey haze layer at about 20 to 30 m, rather than one disc per column.
   - Cut the column count visible from the roof by about 50% and randomise the size and phase so no two match.
   - Keep the ESE sector clear enough that the gasholders read.
2. **Make the landmarks read from the 12 m roof, at correct relative scale.**
   - Christ Church needs ≥ 60 px above the parapets in WNW. Raise it, move it into the open WNW gap, or both.
   - St Paul's: shrink the body or hide it behind the haze, so only the drum, dome and lantern read as a soft gas-glow silhouette. Remove the uniform floodlight.
   - Tower Bridge: give it visible lattice and scaffold silhouette and two lit braziers.
   - Gasholders: lattice frames silhouetted against a lit base, in a smoke-free ESE window.
3. **Density at the roof view.**
   - Add the skipped back-extension wings, privies and yard walls to the near band, so the roof SW and S foregrounds stop being detached boxes on snow.
   - Fill the bright snow strips between midground rows with roofs and court cottages, not only darker ground.
   - The budget can come from fewer smoke puffs and the far-band LOD.
4. **Roofline legibility.**
   - Push the type contrast so that mansards (a steep lower slope and lit dormers), butterfly Vs behind parapets and 4 to 5 storey blocks visibly break the skyline in the first 3 rows of roof S and SW.
   - Add height jitter per house within a row, and broken ridges.
   - Replace the noisy pot cards with 2 to 4 clean, solid pot shapes per stack, with a snow cap.
5. **Viaduct, train and period polish.**
   - Give the viaduct a dark brick tone and visible arch openings (a light/dark rhythm), and a slight curve or kink.
   - Make the train a readable chain of warm windows with a smoke plume.
   - Recolour the sill snow so it is broken and dimmer, fades with distance and is not continuous.
   - Make one board school readable in roof S/SE (a tall gabled block with a bell cote).
