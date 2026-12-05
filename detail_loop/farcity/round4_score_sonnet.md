# Far town round 4: judge scores (Sonnet), AFTER state

Viewed r4_before/after op5, op7.5, roofS, roofWNW; r4_after roofSE, roofE, roofSW. Screenshot-only, strict, against the round 4 checklist.

| # | Criterion | R3 | R4 | Notes |
|---|-----------|----|----|-------|
| 1 | Crowded density / clutter | 7 | 7 | roofS and roofSW now show outriggers, lean-tos, yard cubes and barrels, so streets are no longer empty planes. The op9.5 and op5 carpet is unchanged. Far rows still read as repeated boxes. |
| 2 | Roofline variety | 6 | 6.5 | roofS has a pitched/gabled mix and a dormer-like row at left. No clear mansard or M-roof is legible. Facades are still flat grids. |
| 3 | Chimney and smoke | 6 | 6 | Steam puffs at the roofS/SE horizon read as smoke. Tall faint plumes in the sky (roofSE, roofE) are thin streaks, not clearly plumes. Band is brown-yellow at the horizon. Round heads are gone. Far stacks are still black blobs. |
| 4 | Landmark prominence | 7 | 7 | Tower Bridge towers now read as lattice in op5/op7.5 (about 45 px, a few sky gaps). Gasholders are visible as lattice frames in op5 left. In roofE the gasholder/lamp row is tiny. Spire is unchanged and still the best. St Paul's is still dim. |
| 5 | Shape complexity | 6 | 6.5 | Outriggers and lean-tos are seen in roofSW. Still extruded boxes, no bays at the scale seen. |
| 6 | Life and clutter | 6 | 6.5 | Lantern points along the roofE/SW roads, a figure silhouette in roofSW, steam. Washing, carts and the train are not legible in any frame. The "life" is mostly lights. |
| 7 | Winter atmosphere | 7 | 7.5 | Colour split is better: cooler blue snow, warmer horizon, darker walls. Contrast improved over the grey wash. Dithered noise grain is heavy at op5/op7.5 sky and some facades. |
| 8 | Period detail | 6 | 6.5 | Gasholder frames and bridge scaffold help. Board school, rail-lit train, wash lines are not readable. |

**Overall: 6.7 / 10** (R3 6.4). Palette and landmarks moved. Clutter is only partly visible at 12 m.

## Against the user's concerns
- **Clutter (ごちゃごちゃ):** partial. roofSW has the best court feel. roofS and roofSE foregrounds are still big clean snow planes with a few chimneys. Props are sub-pixel at distance.
- **Landmarks:** improved. Tower Bridge and gasholders are now legible in op5. roofE and roofSW are still too small for the gasholder target.
- **Boxy:** barely. Most volumes are still prisms.
- **Signs of life:** weak. No washing line, cart or train identifiable. Lamps and steam only.

## Regressions and artefacts
- Heavy noise or dither on the op5 and op7.5 sky and on dark facades. It makes the image coarser.
- roofE: near stack sides are crushed black with a brown colour fringe.
- Sky plumes (roofSE) look like faint vertical stripes.

## Top 5 remaining improvements (impact per cost)
1. Reduce sky and facade grain, since the new S-curve plus grain looks like a dither (cheap, whole-frame gain).
2. Make props legible: scale up washing lines, carts and figures by about 1.5x and put them in the near 60 to 120 m rings only (cheap).
3. Warm light spill on snow below lit windows and lamps, plus lit-window density on near outriggers (moderate, strong life cue).
4. A visible lit train and moving lantern (animated) on the viaduct in the roof views (moderate).
5. Break the roofS and SE foreground planes: a roof ridge with lean-tos or dormers and a tarp on the player-adjacent roofs, plus mansard shapes in the mid ring (moderate).
