# Round 1 score (Sonnet, items 6-8)

| Item | Score |
|---|---|
| 6 Scale & proportion | 5.5 |
| 7 Consistency | 5.0 |
| 8 Technical quality | 5.5 |

## Measurements
- public/models 5.1 MB, public/tex 4.3 MB (about 9.4 MB, well under the 30 MB budget).
- Playwright/SwiftShader, scene traversed via camera.parent (renderer not exposed): 767 visible meshes, about 334k triangles, 315 materials, 706 geometries, 180 textures.
- Outdoors and after __snd.inside() gave identical counts. Nothing is toggled off by phase, and frustum culling was not applied, so the real draw calls cannot be told from this. Upper bound is about 770 draw calls plus the post pass. renderer.info was not reachable.

## 6 Scale & proportion: 5.5
Good: the street width (about 3 m) reads right. Sashes, door fanlights, the ladder, the downpipe and the lamp-post height are plausible. The dining table, chairs and sideboard (int_dining) and the bed and nightstand (int_nursery) are well proportioned. The parlour fireplace and tree are fine.
Bad: the shop windows are far too big and low. In ext_lane the right-hand glazing runs about 3 m tall and wide, and the butcher and chandler panes are 2+ m. The hallway (int_hall) is narrow and the stair is steep, and the landing balustrade (int_landing) looks about 0.8 m tall and thin. The kitchen range is a floating white slab at about 1.5 m. The kitchen table is huge and has a tiny loaf and a box.
Top 3 defects:
1. ext_lane / ext_far: shop windows (butcher, chandler, public bar) are oversized and run to the ground. Fix: cap glazing at about 1.5 m high with a stallboard (0.7 m) and add mullion rhythm.
2. int_kitchen: the range is a white box with the wrong scale and no flue, and the table is far too big against the props. Fix: replace the range with a 1.2 x 0.9 m black-iron range, and scale the table to 1.8 x 0.9 m.
3. int_playroom / int_study: furniture is a bare placeholder box (the cream pedestals at 1 m in the playroom, 12 identical doll bust-on-block shelves). Fix: use the real doll and desk models at correct size, and vary the shelf heights.

## 7 Consistency: 5.0
Good: the brick/stone lane and the parlour/dining wallpaper are coherent, and the grade unifies the look.
Bad: three art languages coexist. High-detail PBR props (dining chairs, bed, tree) sit next to flat-colour primitives (kitchen range, playroom pedestals, gift box). Texel density varies: the arch (ext_arch) has stretched, streaky brick bands at about 4x the density of the wall beside it, and the ext_house stone course is coarse against fine brick. The Tudor half-timber pawnbroker (ext_shops) is out of era beside the stock-brick terrace. The stone arch (ext_shops) is rubble but the house is stock brick. The held gift box is very blocky and clashes with everything. The landing/nursery wallpaper is a coarse blotchy noise unlike the printed paper in the parlour.
Top 3 defects:
1. ext_shops vs ext_house: rubble stone and half-timber on the same street as stock brick. Fix: re-skin the shop upper storeys in brick and keep timber only for the shopfronts.
2. ext_arch: stretched brick UVs on the vault and the left wall. Fix: use world-space triplanar or UV scaling at 1/0.075 m per course.
3. int_landing / int_nursery vs int_parlour: noise-blob wallpaper versus the damask. Fix: use one wallpaper set (the decrepit_wallpaper tex) with per-room tint.

## 8 Technical quality: 5.5
Good: no black or missing textures. The raw and graded shots agree, and size and tri counts are modest.
Bad: floating shop and bay windows, a see-through window mullion pattern, spotty floor decals, and hard flat light cones.
Top 3 defects:
1. ext_lane / ext_far / ext_up: shop windows show a repeated building silhouette (stepped "city" texture in the chandler glass in ext_far; the black oval stains in ext_lane/ext_shops pawn window). They read as a texture bug. Fix: replace the glass-emissive atlas with a clean warm gradient plus a few props.
2. int_dining / int_parlour: the floor is covered in scattered white and black nail-like specks and an inconsistent plank direction (the dining floor shows bright pixel debris). Fix: lower the decal density and clear the noise-map peaks. The dining table is also unshaded white cloth with a clipped hem. The TV-like black rectangle over the sideboard and the one over the parlour mantel are flat black quads (empty picture frames). Fix: a painted canvas texture.
3. int_kitchen / int_playroom / int_study: the lantern cone is a hard-edged flat volumetric quad with a visible straight cut edge and a floating bulb, and the 1.5 m range plane floats in front of the wall. Fix: soften the cone with a gradient and distance fade, and pin the range to the wall.
Also: the ext_up street-level slab (a block floating at mid-air near the lamp) and the road drain strips (black stripe with oval blobs) show repetition and look like decals. The held gift box is cut by near-plane on the lower right. 767 meshes with no instancing is heavy for integrated GPUs, so merge static meshes by material.
