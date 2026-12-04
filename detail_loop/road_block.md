# Road block: overturned brewer's dray (branch claude/road-block)

## Change
- `src/stage.js`: `DRAY` constant + `dray(c)` builder (in chunk `road1`, so the PVS rule is the existing one). Barrier line z = -49.6 (collider z -50.15..-49.05, x -34.8..-21.2, y 0..3, one continuous box: nothing to step over, crouch under or climb).
  Dray on its side (deck wall facing north, 8 boards with a broken gap, bearers, iron straps, stakes, two upper spoked wheels, leaning and snapped shafts), 2.2 m cask pyramids against the west wall (4+3+2... rows) and the viaduct (6+5+4), spilled casks, ale, straw in front. All `vc` merged geometry (atlas texture pass classes wood / iron / hessian by colour): no new material, no new draw call.
  The gas lamp that stood at (-33.6,-50) moved to (-33.6,-53.4).
- `src/tutorial.js`: once per page load, phase street, step <= 2, player north of the dray and < 8 m from (-28,-49.6): radio 「通りはビール馬車がひっくり返って塞がってる。広場を抜けて、路地から回れ。」
- `npm run fonts` / `fonts:check`: 0 missing.

## Tests (`detail_loop/road_block.cjs`, `detail_loop/poster_audit.cjs`)
- a) walk / run / crouch south from z -68 in 7 lanes (x -34.1..-21.7) plus 4 diagonal runs: max z = -50.40 (collider face -50.15 + radius 0.25) for every lane that reaches the barrier; the other lanes stop earlier on existing lamp / trough colliders. Diagonals slid west into the square and the alley (the intended route), none crossed.
- b) flood fill (0.1 m grid, R 0.25, standing and crouching): arch reachable; with the alley blocked arch/road-south NOT reachable; with the alley blocked and the dray removed arch reachable. So the alley is the only way and the dray is what closes the road. West road wall (x <= -34.5 solids z -52..-13) and viaduct collider (x >= -21.4) leave no gap.
- c) radio line shown once; leaving and returning 3x: still 1.
- d) programs 493 at start and after (constant); draw calls medium: station 81-89, looking at dray 115, at dray 94, road south 75. Dray adds 0 draw calls (merged into existing road1 vc mesh).
- e) shots in scratchpad/shots: rb_station.png, rb_close.png (+ rb_viaduct.png).

## Floating posters removed (clutter.js, merged bill mesh)
Audit: every quad of the 17 poster / bill / notice meshes raycast both ways along its normal; > 5 cm from any surface = floating.
- `src/clutter.js` bill at (9.4, 1.55, -4.27): wall 1.6 m behind it.
- `src/clutter.js` bills at (-22.45, 1.5, -0.428) and (-25.75, 1.35, -0.428): no surface at all (old plots removed when the road was built; loop index i = -5 dropped).
Total 3. Remaining flags are police notices on upper windows (glass 2.7 cm behind, excluded from the first pass) and interior non-poster textures.
