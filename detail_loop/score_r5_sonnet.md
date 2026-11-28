# Round 5 score (Sonnet, items 6-8, strict)

| Item | r1 | r2 | r3 | r4 | r5 |
|---|---|---|---|---|---|
| 6 Scale & proportion | 5.5 | 6.0 | 6.5 | 7.0 | 7.5 |
| 7 Consistency | 5.0 | 5.5 | 6.0 | 6.5 | 7.0 |
| 8 Technical quality | 5.5 | 5.5 | 6.0 | 6.5 | 7.5 |

Mean of my 3 = 7.33. Measured: models 5.5M + tex 4.3M = 9.8 MB (budget 30). Draw calls ext_lane 396 / ext_far 181 / parlour 331 / kitchen 397 (all down from r4 447/228/382/444). Tris <= 490k.

## 6 Scale: 7.5
Better: the playroom dollhouse is now a small 0.5 m brick model held/placed sensibly (the huge block is gone). The lane shopfront glazing is now a gridded stallboard shopfront (Butcher, Chandler, Pawnbroker, Public Bar) at plausible height. Clock faces are small. The nursery bed, side table, crib and parlour props are believable.
Defects:
1. Held gift box: still about 0.4 m, bottom right in every frame and overlapping the glove. Scale 0.6 or clip.
2. ext_lane/ext_far: the left shopfront glazing is still a continuous 2.5 m+ window wall down to the pavement. The right ext_lane window pane grid is about 1.8 m wide with large panes (ground-floor sash scale is off).
3. int_nursery: the wallpaper medallion and diamond pattern is oversized next to the bed. ext_far: the hanging lanterns and clothes are oversized against the lane width.
## 7 Consistency: 7.0
Better: the voxel dollhouse was replaced by a beveled brick model. The shopfronts now share a family (dark green/red fascia, gold lettering, stallboard). Arch brick is now world-scaled in ext_arch. The lamp fixtures are consistent.
Defects:
1. ext_shops: the timber-braced canopy and rubble stone arch against flat stock brick still looks mixed-era. ext_arch: the left wall is dark flat colour against the high-contrast brick on the right.
2. Clock-shop window cards and the flat paper notices/clothes are still 2D cards among the PBR props. The sky reads as flat grey blocks beyond the lane end.
3. The kitchen is almost black next to the well-lit parlour and nursery, so the exposure language is not consistent. Stair carpets and tiles are saturated against the muted walls.
## 8 Technical: 7.5
Better: draw calls are about 11-20% lower (ext_far 228 to 181, lane 447 to 396). The tris are under 490k. Download 9.8 MB. There is no z-fighting or shredded geometry, and the pixel-stepped dollhouse is gone. The kitchen firebox reads. The hall and the nursery are clean.
Defects:
1. int_kitchen: the left half and ceiling are crushed to black, the walls have visible grain/stipple, and raw shows posterised red banding that the grade hides. Raise the floor and ambient.
2. Lamp bloom shows ghosted double halos (parlour chandelier, playroom lamp, ext_lane lamps), plus floating bright rings at the lane end (bloom sprites).
3. Clothes line and awnings are flat cards with no sag. In ext_lane the left shopfront and ceiling are heavily crushed. Draw calls are still about 400 on the street (aim for 300).

## Regressions since r4
- The held gift box is larger in frame than in r4 and it clips the glove/dollhouse in the playroom.
- The ext_lane left side is darker (crushed): the butcher's sign is partly lost ("BUTCHER" with a letter missing).
- The ext_far fascia "CHANDLER" is partly cut by the awning (the R is dim).
- The playroom dolls are now on shelves, but the shelves are slightly different. No geometry breaks. Net: improvement.
