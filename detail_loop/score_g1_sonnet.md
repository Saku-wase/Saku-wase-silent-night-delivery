# g1 score (Sonnet, items 6-8, strict)
| Item | r5 | g1 |
|---|---|---|
| 6 Scale | 7.5 | 7.5 |
| 7 Consistency | 7.0 | 7.0 |
| 8 Technical | 7.5 | 7.0 |
Measured: models 11M (du) + tex 4.3M = ~15 MB (budget 30). Draws ext_lane 459 (r5 396), ext_far 228 (181), parlour 332 (331), kitchen 398 (397). ext_lane ~587k tris (cap 520k, r5 <=490k).

## 6 Scale 7.5
Better: BUTCHER sign fully legible; CHANDLER/THE/PUBLIC BAR fascias readable at plausible size; hand/glove now reads as a glove with mitten cuff, dollhouse ~0.5 m, dolls on shelves proportionate.
Defects: 1) all shots: gift box still ~0.4 m and occludes the glove/dollhouse (int_playroom, ext_far) - scale 0.6, lower in frame. 2) ext_lane/ext_far left shopfront glazing still a continuous 2.5 m+ window wall to pavement; ext_lane right pane grid ~1.8 m. 3) int_nursery/playroom wallpaper medallions oversized; ext_far hanging washing oversized vs lane.
## 7 Consistency 7.0
Better: lamp bloom halos tighter in ext_lane; shopfront family consistent.
Defects: 1) int_kitchen near-black beside bright parlour (exposure language); 2) flat card washing/notices/awnings among PBR props (ext_far); 3) parlour picture frames empty black, saturated rug vs muted walls; ext_shops/arch mixed-era rubble vs flat brick unchanged.
## 8 Technical 7.0
Defects: 1) perf regression: ext_lane draws 396->459 (+16%), tris 490k->587k (over 520k cap) for no visible gain; cull/merge the added props. 2) int_kitchen: left wall and ceiling crushed to black, stipple/grain on walls and table cloth shimmer (aliasing noise) - raise ambient/floor. 3) ext_lane: left shopfront crushed, ghost halo on lane-end moon sprite; flat clothes cards.
No z-fighting or geometry shredding seen. Size fine.
## Regressions vs r5
Draw calls +16% ext_lane, ext_far +26% (181->228); tris above cap; kitchen still unfixed; gift box/glove occlusion persists (glove now more visible, mildly better).
