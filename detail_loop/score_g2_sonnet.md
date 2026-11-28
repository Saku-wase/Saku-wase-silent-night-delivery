# g2 score (Sonnet, items 6-8, strict)
| Item | g1 | g2 |
|---|---|---|
| 6 Scale | 7.5 | 7.5 |
| 7 Consistency | 7.0 | 7.5 |
| 8 Technical | 7.0 | 8.0 |
Measured: `du -ch public/models/*.glb` 4.7M + public/tex 4.3M = 9.0 MB (budget 30). Draws ext_lane 259 (g1 459), ext_far 175 (228), parlour 331, kitchen 398. Tris ext_lane 384k, kitchen 459k, both under 520k cap.

## 6 Scale 7.5
Better: BUTCHER/CHANDLER/THE PUBLIC BAR signs legible at plausible size; ext_lane right window panes ~1.2 m, no longer a wall; dollhouse ~0.5 m, dolls proportionate; study desk/bookcases/clock correct.
Defects: 1) all shots: gift box ~0.4 m, blocky, covers glove/dollhouse (int_playroom, ext_lane) - scale 0.6, lower/right in frame, bevel. 2) ext_far left Chandler glazing still two-storey continuous panes and pub window ~2.5 m - add transom/mullions at 1 m, lower sill. 3) ext_far washing cards oversized/flat; int_playroom wallpaper lozenges and rug oversized, rug reads like a floor patch.
## 7 Consistency 7.5
Better: kitchen now has readable cool-grey walls, range glow and bulb, closer to parlour exposure; lane lamps/shopfronts one family; study/parlour/playroom share warm-lamp, dark-ceiling language.
Defects: 1) int_kitchen left wall/cabinets and right door remain near-black vs bright parlour; lift ambient on those. 2) int_parlour empty black picture frames, saturated red rug vs muted walls, heavy vignette/brown wash darker than other rooms; add print textures, desaturate rug 15%. 3) ext_far/ext_up flat card washing and awnings; ext_up ladder and balcony look like lower-detail cards vs PBR brick.
## 8 Technical 8.0
Better: perf regression fully reversed (ext_lane draws -44%, tris 587k->384k); size small; no z-fighting or shredding; ghost moon halo gone.
Defects: 1) int_kitchen: table cloth stripes alias/shimmer, wall stipple, ceiling and left wall crushed (kitchen 398 draws, 459k tris is the heaviest; merge/cull). 2) ext_up: stacked balcony/tower mass floats mid-air with no support, hard-edged; ground it or cut. 3) int_parlour grade: heavy vignette crushes corners; gift box clips into glove fingers in every shot (check int_playroom); ext_lane left upper storey crushed to black.
## Regressions vs G1
None significant. Minor: parlour darker/muddier overall; ext_up floating mass persists (was in g1); gift box/glove overlap unchanged.
