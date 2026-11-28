# Round 4 score (Sonnet, items 6-8)

| Item | r1 | r2 | r3 | r4 |
|---|---|---|---|---|
| 6 Scale & proportion | 5.5 | 6.0 | 6.5 | 7.0 |
| 7 Consistency | 5.0 | 5.5 | 6.0 | 6.5 |
| 8 Technical quality | 5.5 | 5.5 | 6.0 | 6.5 |

Mean of my 3 = 6.67. Measured: public/models 5.5M + public/tex 4.3M = 9.8 MB (budget 30). Draw calls ext_lane 447, ext_far 228, int_parlour 382, int_kitchen 444. About 505k tris on the street. The draw calls rose again from r3 (430/229/372/433); only ext_far is flat.

## 6 Scale and proportion: 7.0
Better: the pub and chandler glazing is now split into smaller panes with a stallboard (ext_far, ext_lane). The kitchen range is now a believable 1 m range with a small firebox (the oversized glowing hood is gone). The playroom plinth is gone and the dolls are on shelves at a sensible size. The gift box is smaller. Parlour tree, fireplace, chairs, bed, study desk and bookcases are good. Doors and sashes are good. The ladder and police notice are plausible.
Defects:
1. ext_far and ext_lane: the lane glazing is still about 2.5 m tall at the left shopfront, with a window wall running down to the pavement and no sill. Fix: stallboard 0.7 m, max pane height 1.5 m, bulkhead under it.
2. Held gift box (all shots): still about 0.5 m at arm length and sits in the lower-right of every frame, partly clipping the glove. Fix: scale 0.6 and push 10 cm further forward and down, or clip-plane it.
3. int_playroom and int_nursery: the right-edge dollhouse/plinth block is huge and reads as a wall, and the crib and wallpaper pattern scales are large against the bed. ext_shops: the clock-shop pane grid is 3 m wide with huge clock faces (about 0.4 m). Fix: dollhouse 0.8 m, clock faces 0.2 m.

## 7 Consistency: 6.5
Better: the lane brick, stone dressings, lanterns and notices are consistent from ext_arch through ext_house. The kitchen range now matches the style of the other props. The police notice and boarded window match the lane's language. Interior trim (dado, cornice, skirting) is consistent across the hall, landing, study and parlour.
Defects:
1. ext_shops: the timber-frame shopfront with rubble stone and arch, next to flat stock brick, is still out of era. Clock windows are flat cards. Fix: brick the upper storey, keep timber only at the fascia.
2. ext_arch: the vault top-left is stretched tile-like brick (different scale from wall brick); the left wall is dark brick with bright mortar, the right wall is flat. Fix: world-space triplanar at 0.075 m per course, one brick palette.
3. int_playroom, int_nursery: voxel/stair-stepped dollhouse (right, playroom) and flat cards (curtain/pillar) mixed with PBR props. ext_up: pixel-stepped awning and flat cloth (top-left). Fix: replace with beveled meshes and cloth meshes.

## 8 Technical quality: 6.5
Better: the kitchen is now readable (r3 near-black); the firebox glow has a gradient and a soft light. The pub-glass diamond pattern is gone. The blotchy window in ext_house is mostly fixed. The ext_up sign UV is no longer garbled. No z-fighting, no shredded meshes, no floating shafts. The r4_raw shots show the grade does heavy lifting (raw is posterised), but the final is clean. Download size 9.8 MB is well under budget. 505k tris is acceptable on desktop.
Defects:
1. ext_far: clothes line cards are flat, unlit, hard-edged paper sheets with no sag (top). ext_up: awning upper-left is a flat pixel-stepped card. Fix: cloth meshes with sag and alpha edges.
2. int_kitchen, int_landing, int_hall, int_study: crushed blacks, with visible grain/banding on walls and an almost black ceiling; kitchen left half is unreadable. The r4_raw kitchen shows aliased red stipple on the table and curtain. Fix: ambient floor +30%, lower grain in dark areas, dither only once.
3. Draw calls ext_lane 447, kitchen 444 (rising since r2's 422 and 420) and 505k tris: marginal for integrated GPUs. Lamp bloom halos look square/ghosted on the parlour chandelier and study lamp (multi-image). Fix: merge static props by material across the whole street (aim for under 300), and use a round soft sprite for bloom.

## Regressions vs r3
- Draw calls up: ext_lane 430 to 447, parlour 372 to 382, kitchen 433 to 444. Triangles about 500k to 505k. Only ext_far is flat (229 to 228).
- ext_far: the left "CHANDLER" fascia sign is gone (lane left shopfront now blank dark panel).
- int_playroom: the right-hand dolls are cut off by a large dark dollhouse block (new); the plinth is gone, but it is replaced by something bigger.
- Heavy dark crush on the kitchen left and landing/hall ceilings is similar to r3 (not fixed).
- Otherwise there are no geometry regressions. The net change is improvement.
