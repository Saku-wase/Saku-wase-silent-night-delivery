# Round 3 score (Sonnet, items 6-8)

| Item | r1 | r2 | r3 |
|---|---|---|---|
| 6 Scale & proportion | 5.5 | 6.0 | 6.5 |
| 7 Consistency | 5.0 | 5.5 | 6.0 |
| 8 Technical quality | 5.5 | 5.5 | 6.0 |

Measured: public/models 5.5M + public/tex 4.3M = 9.8 MB (budget 30). About 500k tris on the street. Draw calls: ext_lane 430, ext_far 229, int_parlour 372, int_kitchen 433. SSAO 8-tap added. Draw calls are at the upper edge for integrated GPUs, and they rose slightly even though merging was meant to cut them.

## 6 Scale: 6.5
Better: the parlour tree is now a proper, plausible 1.5-2 m tree, and the fireplace (mantel, opening) is believable. Dining chairs and table, bed and nightstand, stair rise, door and sash sizes are all good. The study desk and bookcases are fine.
Defects:
1. ext_lane right wall, ext_far Public Bar and Chandler: glazing is still about 2.5-3 m tall and runs near the floor. Fix: stallboard 0.7 m, panes at most 1.5 m, mullions every 0.45 m.
2. int_kitchen: the range's glowing hood panel is oversized and reads as a slab. int_playroom: the white pillar plinth (right) is unscaled and the dolls are tiny. Fix: 1.0 m range, dolls at 0.35 m, remove or retexture the plinth.
3. Held gift box: still huge against the world and clipping the hand in every shot. Fix: scale it to about 0.6 and offset it further forward.

## 7 Consistency: 6.0
Better: wallpaper, dado and cornice read as one family across the hall, landing, parlour and study. Floor specks are gone. The brick lane is consistent in the ext_house and ext_arch right-hand wall.
Defects:
1. ext_shops: Tudor half-timber and rubble stone beside stock brick, out of era. Fix: re-skin it in brick and keep timber only on the shopfront.
2. ext_arch: the vault (top-left) and left wall are streaky, stretched brick UVs against crisp wall brick. Fix: world-space triplanar at 0.075 m per course.
3. int_playroom / int_kitchen / int_nursery: flat, untextured primitives (plinth, bare cabinets, white crib block) sit beside the PBR props. The dining TV-like dark panel is odd. Fix: use proper models and a single material set.

## 8 Technical quality: 6.0
Better: the light-shaft slabs are gone, the parlour tree renders cleanly, merged meshes are no longer shredded, and SSAO adds contact depth. No z-fighting is seen.
Defects:
1. ext_house upper window: blotchy bright reflection patches (texture bug). ext_lane / ext_far: the diamond pattern on the pub glass. Fix: a clean gradient glass env map.
2. int_kitchen: nearly black, with a flat emissive orange slab (range hood) with no gradient. int_landing / int_hall: crushed blacks and noticeable film grain/banding. Fix: raise the ambient floor, soften the emissive.
3. ext_up: awnings or clothes read as flat grey cards that hang with no sag, and the sign UV is garbled (the "DOLLS" sign). ext_far: the clothes are cards. Fix: use cloth meshes with alpha edges, and fix the sign UVs.

## Regressions since r2
- Kitchen reads darker than r2 (nearly unreadable).
- Draw calls are slightly up (ext_lane 422 to 430, ext_far 216 to 229, kitchen 420 to 433) and triangles are up to about 500k (+9%), so the gain from mergeStatic is not growing.
- Grain/noise in the grade is heavier in the dark interiors.
- Otherwise there are no new geometry regressions. The fixes (tree, shafts, specks) are real improvements.
