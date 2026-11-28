# Round 2 score (Sonnet, items 6-8)

| Item | r1 | r2 |
|---|---|---|
| 6 Scale & proportion | 5.5 | 6.0 |
| 7 Consistency | 5.0 | 5.5 |
| 8 Technical quality | 5.5 | 5.5 |

Size: public/models 5.5 MB + public/tex 4.3 MB = 9.8 MB (budget 30 MB). About 457k tris. Draw calls: ext_lane 422, ext_far 216, int_parlour 363, int_kitchen 420. 400+ draws on an integrated GPU is the upper edge of acceptable for 30 fps. The triangle count rose 37% since r1 (334k), but the visible improvement is smaller than that.

## 6 Scale & proportion: 6.0
Better: ext_house sashes, ext_up windows, the ladder, the downpipe and the lamp are believable. The dining chairs, bed and nightstand are fine. The hall stair and the checker floor read right. The landing balustrade is now a believable height.
Still wrong: the shop and bay glazing in ext_lane (right wall) is about 3 m tall and runs almost to the floor. The kitchen table is enormous. The playroom dolls are tiny on shelves. The held gift box is huge against the world.
Top 3 defects:
1. ext_lane (right glazing), ext_far (Public Bar): oversize panes. Fix: cap them at about 1.5 m tall, add a 0.7 m stallboard and mullions every 0.45 m.
2. int_kitchen: the table is oversized and reads as a slab. Fix: 1.8 x 0.9 m, with props scaled to it.
3. int_parlour: the tree is far too wide, about 2 m across. Fix: scale it to about 1.4 m wide and use a proper mesh.

## 7 Consistency: 5.5
Better: the lane brick is consistent, and the wallpaper is now one family in the hall, landing and parlour.
Still wrong: the pawnbroker's half-timber and rubble stone (ext_shops) are out of era beside the stock brick. The ext_arch vault has streaky, stretched brick UVs against crisp brick on the walls. The stone and brick courses on ext_house differ in scale. Flat primitives (gift box, kitchen furniture, playroom) sit next to PBR props (dining chairs, bed).
Top 3 defects:
1. ext_arch: the vault and left wall are streaky. Fix: use world-space triplanar at 0.075 m per course.
2. ext_shops: Tudor and rubble mismatch. Fix: re-skin it in brick, keeping timber only on the shopfront.
3. int_playroom / int_study / int_kitchen: bare furniture next to the detailed props. Fix: use the proper models and one material set.

## 8 Technical quality: 5.5
Measured perf and size are OK (see above), but the visible artifacts persist.
Top 3 defects:
1. int_kitchen / int_study / int_playroom: the light-shaft quad shows a hard grid and slab edges. It is the cut, tilted plane, not a volume. Fix: use a soft cone with a gradient fade, or remove it.
2. int_parlour: the tree is a broken, transparent, shard-like mess with ghosted rings. int_dining / int_parlour: the floor has dense white and black speck decals. Fix: replace the alpha-card tree and lower the decal density.
3. ext_house: the upper window has bright blotchy reflections (a texture bug). The ext_lane/ext_far glass shows a diamond pattern. Fix: use a clean glass gradient. Also reduce the draw calls by merging static meshes by material.

## Regressions vs r1
- int_parlour: the tree is worse, a transparent shard mess.
- Kitchen and study: moonlight slabs now show visible grid lines and a hard edge.
- Triangles +37% (334k to 457k), draw calls about 420 in the heavy views, with no matching gain in quality.
- Gift-box near-plane clipping persists.
- No new geometry regressions in the exteriors, and ext_house and the wallpaper improved.
