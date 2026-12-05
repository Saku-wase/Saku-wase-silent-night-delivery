# Far town round 3: judge scores (Sonnet), AFTER state

Viewed r3_before/after op5, op9.5, roofS, roofSE, plus r3_after roofWNW. Screenshot-only, strict.

| # | Criterion | R2 | R3 | Notes |
|---|-----------|----|----|-------|
| 1 | Crowded density | 7 | 7 | Op9.5 carpet is dense, but the near rows are now sparse, separate boxes with wide grey snow streets (roofSE, op9.5 lower left). No courts or yards read. |
| 2 | Roofline variety | 6 | 6 | Op9.5 has hips and gables, but the near blocks are plain pitched prisms. The ridge stripe is now broken (roofWNW), which is a clear gain. No mansards or M-roofs visible. |
| 3 | Chimney and smoke | 6 | 6 | Pots on the player's roof are detailed (roofWNW). The city stacks are still black blobs. Smoke is a faint pale smudge or spikes (roofSE, op9.5 far left). The smog band is visible but weak. |
| 4 | Landmark prominence | 7 | 7 | Christ Church spire is larger and reads clearly in op9.5. St Paul's is a small dome, correct but dim. Tower Bridge frames are visible only at far left of op5, as small dark towers. Gasholders are unreadable in the roof views. |
| 5 | Shape complexity | 6 | 6 | Viaduct arches in op5 are good. Elsewhere the facades are flat grids with lintels. Still boxy: no bays, outriggers, lean-tos or stair turrets. |
| 6 | Life and clutter | 6 | 6 | More varied lit panes (roofSE right is good) and lamps. Still no washing, carts, people or visible train. The roofs and streets are empty. |
| 7 | Winter atmosphere | 7 | 7 | Walls are no longer crushed black and the stipple is gone, so this is cleaner. The lift made the scene flatter and greyer. Snow is uniform white slabs, with no soot or drift variation. |
| 8 | Period detail | 6 | 6 | Spire, viaduct and sashes are fine. Board school, gasholders and bridge scaffold are not legible. |

**Overall: 6.4 / 10** (R2 6.4). Technical artefacts were fixed (stipple, black slabs, white seam). Content density and clutter were not added, so the user's concerns are unchanged.

## Against the user's concerns
- **Clutter (ごちゃごちゃ):** not addressed. The roofS facade and street are large clean planes. The roofs have no props: no tarps, washing, pots in rows, water tanks, ladders or lean-tos. Streets are empty.
- **Landmarks:** only the spire is strong. Tower Bridge, the gasholders and the train are effectively invisible.
- **Boxy:** unchanged. Houses are extruded boxes with gabled lids. The roofSE facades are flat.
- **Signs of life:** lit windows improved. No washing, cart, figure or train is visible in any frame.

## Regressions and artefacts
- roofSE and roofS: smooth grey snow streets with a hard-edged dark wedge (roofSE, right of the glove). The overlay and glove obscure the mid-view.
- roofSE: some facades show a dither or noise texture at the bottom left (a coarse screen-door pattern).
- op9.5: the smoke smudge at far left looks like a pale blob, not a plume.
- Distant roofs are a uniform field of repeated houses.

## Top 5 remaining improvements (impact per cost)
1. **Roof clutter instancing** (cheap): wash lines with shirts, water tanks, tarps, ladders, extra chimney-stack variety and pots on every near-row roof. This is the biggest direct hit on "ごちゃごちゃ".
2. **Outrigger lean-tos, bays and step-backs** on near and mid houses (instanced extra geometry): breaks the boxes and fills the empty street gaps and yards.
3. **Street and yard clutter**: carts, barrows, barrels, fences and yard walls in the grey snow streets, plus 2 to 3 figures or lantern bearers. Fills the empty planes.
4. **Landmark readability**: lift Tower Bridge scaffold with lamps and a warm glow, gasholder drums with lit bases, and a train with a lit plume visible in op5 and op7.5. Moderate cost.
5. **Smoke and snow tone**: darker, thicker domestic plumes lit from below; add soot and drift variation to roof snow and walls.
