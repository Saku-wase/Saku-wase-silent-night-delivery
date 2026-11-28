# Blueprint R1: remove the voxel / primitive-box look (street and house)

Shots read: all 14 graded in r0/, plus r0_raw ext_lane and int_hall. Characters (Emily, the stranger) are out of scope.
**Diagnosis:** every surface is a 32 px canvas with NearestFilter, stretched by BoxGeometry 0..1 UVs, on un-bevelled boxes. At 960x540 with the dither this reads as Minecraft. Two things fix most of it: filtered, metric-UV PBR surfaces, and real profiles (sills, cornices, sashes, mouldings) that catch the gas light. int_hall, int_landing, int_kitchen, int_study and int_playroom are ~90% black in the graded image, so detail there needs C8 (visibility) to count.

## Hard rules for every package
- **Visual only.** Never delete or resize a call that pushes to `colliders` or `occluders`, or one in `interact` or `hides`. To replace a box that has a collider, keep the `box(...)` call, give it `MeshBasicMaterial({visible:false})`, and add the new geometry next to it as decoration (`deco` in level.js; a plain `scene.add` with no collider push in exterior.js and lane.js). Raycasts still hit invisible meshes, so the interact targets keep working.
- **Draw calls.** Merge static detail per material with `BufferGeometryUtils.mergeGeometries` (three/examples/jsm/utils). Use `InstancedMesh` for repeats (pots, balusters, kerb stones, glazing bars, litter). Budget, from `renderer.info.render.calls`: **exterior view ≤ 400, interior view ≤ 300.** Today every box is its own mesh with its own material, so merging should *lower* the count.
- **Lights.** Add no `PointLight` and no shadow caster (there are ~17 already, and an integrated GPU pays for each one on every fragment). Fake light with emissive meshes, additive sprites and vertex-colour gradients.
- **Materials.** Keep `MeshLambertMaterial` (r160 supports map, normalMap, aoMap, emissiveMap). Use `MeshStandardMaterial` only for wet setts, puddles and glass. No envMap.
- **Download.** Poly Haven 1k JPG, diffuse + normal only (plus roughness for the ground). Re-encode at q80; normal maps for small parts at 512. About 1 MB per set. Budget: WP-A ≤ 6 MB, WP-B ≤ 5 MB, WP-C ≤ 5 MB, WP-D ≤ 3 MB of GLB. With today's 4.4 MB the total stays at 23 MB or less (the cap is 30).
- **Grading.** Keep post.js as it is. Detail must survive 540p, the 32-level quantise and the dither, so prefer silhouette and shadow lines (3–8 cm profiles) to micro texture. Judge each change in the graded capture: `node detail_loop/capture.cjs detail_loop/shots/r1_<pkg>` against vite on :5180.

## WP0 (lead, ~15 min, before dispatch): shared contract. Touches `tex()` in src/textures.js, new src/pbr.js, new tools/fetch_tex.sh
- **G1 Filtering (every shot; worst in ext_up, ext_shops and the int_hall stairs).** In `tex()`: Linear mag, LinearMipmapLinear min, `generateMipmaps=true`, `anisotropy=4`. An optional `{pixel:true}` keeps Nearest for UI. WP-C owns the rest of textures.js.
- **G2 `src/pbr.js`, the API every package codes against:** `pbr(slug,{tile=1,tint,normalScale=1,standard=false,rough=false})` returns a cached material. It loads `./tex/<slug>/diff.jpg` (sRGB), `nor.jpg` and optionally `rough.jpg`, with Repeat wrap. `tile` is the size of one texture repeat in metres.; `metricBox(w,h,d,tile)`: a BoxGeometry with UVs scaled per face to metres/tile, so one material serves any wall length without stretching. Today short wall pieces stretch because they share one `repeat` (a rubric 8 fault).; `metricUV(geo,tile,axis)`: planar metric UVs for Extrude and Plane geometries.; `soot(geo,{bottom,top,streakX[]})`: vertex colours, darker near the ground, under the eaves and below sills (the material sets `vertexColors:true`). Soot without per-facade textures.
- **G3 `tools/fetch_tex.sh <slug> [1k|512] [rough]`** uses the curl api.polyhaven.com/files/<slug>, then ImageMagick q80, into `public/tex/<slug>/`. It appends the slug to CREDITS.md (CC0). Each package fetches only its own slugs.

---
## WP-A: street surface, our terrace (No. 28 and the neighbours), the pub, lamps. Files: **src/exterior.js only** (+ its public/tex dirs)
Poly Haven: `square_cobblestone` (granite setts, tile ~1.0 m, rough); `stone_tiles_02` or `granite_tile_02` (flags); `slumped_mortar_brick` tinted 0xc8b088 to a London stock (fallback `brick_wall_006`; tile 1.0 m ≈ 13 courses); `roof_slates_02` (tile 1.2 m); `rusty_painted_metal` (512, cast iron).

**A1 (P1) Carriageway, kennel, kerbs, flags.** Problem (ext_lane, ext_arch, ext_far): the road reads as two flat grey strips. The cart-rut stripes and the three 5 cm gutter boxes look like tram rails. Snow is uniform noise, the flags are pixel squares, the kerb is a 10 cm stick, and the planes at y 0.001/0.003 z-fight.
Fix in `buildExterior`, ground block:
- Road: one `PlaneGeometry(56,2.4,224,24)`, displaced with a crown (+0.035 m) on each half falling to a 0.32 m kennel on the centreline (−0.04, rounded V). Metric UVs (setts ≈ 12 cm). Standard material with roughness.
- Vertex colours make a slush mask: pale in the joints near the kerbs, dark and wet in the wheel tracks. Drop the snow speckle canvas.
- Kennel strip: Standard, black-brown, roughness 0.12, so the lamp streak sprites read as wet.
- Kerbs: an extruded granite profile, 0.30×0.14 with a 2 cm arris, cut into 0.9–1.2 m stones with 6 mm gaps. One `InstancedMesh` per side, with ±3 mm and ±0.4° jitter.
- Pavement raised to **+0.12 m**: instanced bevelled flags (`RoundedBoxGeometry` 0.6×0.9×0.06, ~260) with ±4 mm settle and a dark 5 mm joint; a few cracked or missing. Lift the steps and wreaths by 0.12. The eye height is unchanged and 12 cm of sink is invisible in first person. Colliders are unchanged.
- Instanced iron coal-hole covers.
Improves 1, 2, 3, 6, 8 and checklist 1–3. Cost **M** (3–4 h).

**A2 (P1) Facade kit for the whole terrace (No. 28 and the 10 neighbours).** Problem (ext_house, ext_up, ext_lane right): the bricks are 30×8 cm purple blocks, the neighbours are painted canvases (20 px/m) with fake windows, and everything is flat.
Fix:
- `facadeKit(x0,variant,side)` emits into per-material buffers (brick, stone dressings, joinery ×3 paints, glass, door, iron). Merge them once at the end of `row()`, about 8 draw calls for the row.
- Brick walls are `metricBox`, with real openings in the same layout as `facX`, 0.16 thick. Each neighbour keeps its collider box with an invisible material, and the kit sits 1 cm in front.
- `soot()`: a black band from 0 to 0.9 m and under the parapet, and 0.25 m streaks below each sill and hopper (checklist 6–7).
- Stucco plinth with a chamfered top; a string course at 3.0 m as an extruded bead-and-fillet.
- Delete `facadeTex`.
Improves 1, 2, 3, 6, 7. Cost **L** (5–6 h).

**A3 (P1) Sash windows, sills, lintels** (in the kit and in No. 28's openings). Problem (ext_lane, ext_house): 4 huge panes with 6 cm black bars, flat cream glass, and 2 m white-plank sills.
Fix `sash(w,h,panes)`:
- Box frame set back 0.10 m (the reveal shows the wall's depth). Two sashes, the upper 2 cm proud; on 1 in 4 the lower sash is raised 10–20 cm.
- 2-over-2 on No. 28 and 6-over-6 on older neighbours. Bars 2.5 cm (instanced), stiles 5 cm.
- Glass: Standard 0x1c2622 with a 256 px crown-glass ripple normal canvas (goal: green and wavy). Lit rooms get a curtain-and-gasolier back card 0.25 m behind, for parallax.
- Stone sill: extruded, 0.14 tall, 70 mm projection, 8° weathering, drip groove, end returns.
- Head: a gauged-brick flat arch (instanced soldier bricks) or a 0.2 m stone lintel with a keystone, by variant.
- Two neighbours get a cracked pane (alpha canvas) or nailed boards (checklist 19).
Improves 1, 3, 6 and checklist 8, 9, 19. Cost **M** (3 h).

**A4 (P2) Doors and door cases.** Problem (ext_house): a flat 1.0×2.3 slab, and the porch is three white boxes.
Fix `door4()`:
- Four fielded panels 15 mm proud, bevelled.
- Semicircular fanlight (`ShapeGeometry` with 5 radial bars; amber when lit).
- Brass knocker (torus with a lathe boss), letter plate and knob.
- Door case: fluted extruded pilasters, consoles and a cyma cornice hood (0.18 projection).
- Three stone steps at 0.17/0.25 with bullnose (checklist 10–11).
- Keep the `door` mesh and its interact data; it can sit invisible behind the new leaf.
Improves 1, 3, 6. Cost **M** (2–3 h).

**A5 (P2) Parapet, cornice, roof, chimneys.** Problem (ext_up, ext_far): a 66 m box parapet, a slab roof with striped snow, box stacks and 6-sided pots.
Fix:
- Cornice: an extruded profile with an instanced dentil course and a coping jointed every 0.9 m.
- Roof: `roof_slates_02` with metric UVs, a 0.35 m eaves with a timber fascia, and instanced half-round ridge tiles. Add lead flashings at the party walls, a few slipped slates, and snow on the lower 40% only (vertex colour).
- Stacks: PBR brick with 2 oversailing courses and a cap.
- Pots: `LatheGeometry` with a crowned rim, 12 segments, heights 0.3/0.45/0.6, instanced (~100), with a soot gradient (checklist 13–14).
Improves 1, 2, 3. Cost **M** (2–3 h).

**A6 (P2) Rainwater goods.** Problem: the drainpipe is a 12 cm square stick.
Fix:
- Pipe: Ø9 cm, 12 segments, collars every 1.8 m, an ogee hopper head and a shoe.
- Gutter: an extruded ogee profile along the eaves.
- Soot-streak decals under the hoppers and sills (alpha planes, `polygonOffset`, `depthWrite:false`).
Improves 3 and checklist 7. Cost **S** (1 h).

**A7 (P3) No basement areas** (they would need new colliders). Instead: low wrought-iron guards on the ground-floor sills, boot scrapers, and a spear-top railing only by the pub cellar flap (inside the pub collider, z −0.7..0). Deliberate; note it for the judges. Cost **S**.

**A8 (P2) The Bell pub** (ext_far, right). Problem: a green box with a canvas.
Fix: moulded pilasters with capitals and bases; panelled stall risers; mullioned and transomed etched glass (canvas at 512); a deep fascia with cornice and gilded letters at 1024×128; a scrolled console for the sign (`TubeGeometry`).
Improves 1, 3, 4. Cost **M** (2 h).

**A9 (P2) Gas lanterns, ladder, wreaths.** Problem (ext_lane): the lantern is a glowing cube on a stick.
Fix:
- Lantern: a tapered 4-pane box (`CylinderGeometry(.16,.11,.36,4)`) with glass faintly emissive and a bright mantle inside, a crown cap with a finial, and a curled `TubeGeometry` bracket. Merged, instanced ×7 (checklist 15).
- Ladder: chamfered rails and round rungs.
- Wreaths: 8×16 segments plus instanced holly berries.
Improves 1, 5. Cost **S** (1 h).

---
## WP-B: far side of the lane, arch, dead end, street clutter. Files: **src/lane.js and new src/clutter.js** (+ its public/tex dirs)
Poly Haven: `worn_plaster_wall` or `rough_plaster_03` (infill, tinted ochre-grey); `old_stone_wall` or `stone_block_wall` (ashlar, soot-dark); `dark_brick_wall` (warehouse, arch); `weathered_planks` (512, oak and crates). The glazed tile is procedural at 1024 px.

**B1 (P1) Jettied timber shops** (ext_shops, ext_lane left, ext_far left). Problem: the jetty brackets are giant blocky wedges, the half-timbering is painted at 20 px/m on a tilted box, and the gables are 3-sided cylinder prisms.
Fix in `buildLane`, `kind==='timber'`:
- Framing: posts, rails and curved braces from `RoundedBoxGeometry` (1 cm radius), 3 cm proud of `metricBox` plaster infill.
- Jetty: a moulded bressummer (extruded ovolo) and curved brackets (an extruded quarter-round cut) at 1.2 m centres.
- Upper floors: leaded diamond-quarry casements (alpha canvas at 512).
- Gable: a `ShapeGeometry` infill with scalloped barge boards and a lathe drop finial.
- Shopfront: pilasters, a stallriser panel, 6×3 glazing with 2 cm bars (the goods canvases at 512), a recessed door with fanlight, and a cornice fascia (text at 1024×128).
- Keep the 0.03 rad lean on each merged group. Merge per material across all the shops.
Improves 1, 2, 3, 7. Cost **L** (5 h).

**B2 (P1) Stone tenements** (ext_far back wall, ext_arch). Problem: a flat soot slab with painted windows.
Fix:
- PBR ashlar via `metricBox` with `soot`.
- Windows: a 0.2 m reveal, dressed margins, sills, 4- or 6-pane sashes (a local `sash()`; do not import from exterior.js), and a string course per floor.
- Edinburgh cues: crow-stepped gable ends on one tenement; a stone forestair with an iron rail on another, kept inside the existing collider strip.
- Close entrance: a real arched opening (the arch's extrude-with-hole method) into a 1.4 m black passage with a far emissive glimmer (goal item 4).
Improves 1, 3, 4. Cost **M–L** (4 h).

**B3 (P2) Warehouse.** Problem: painted arched windows.
Fix: pilaster strips; segmental arches of instanced voussoirs; iron multi-pane windows; loading doors with a hoist beam and pulley; "TRUMAN BREWERY STORES" painted on the brick (canvas at 1024, flaking alpha).
Improves 1, 3, 4. Cost **M** (2 h).

**B4 (P2) Railway arch** (ext_arch, the opening shot). Problem: 32 px tiles, a box brick face, a flat girder.
Fix: a ring of 3 header courses of instanced wedge voussoirs; PBR brick; a vault of 1024 px white glazed tile with grime streaks; a riveted I-beam (extruded, instanced rivets); water stains down from the girder.
Improves 1, 2, 5. Cost **M** (2 h).

**B5 (P3) Dead end and church.**
Fix: a coped wall with piers; an arched wrought-iron gate with a scroll top; a tower with buttresses and louvred belfry; a 16-segment spire with lucarnes.
Cost **S–M**.

**B6 (P1) Street clutter: `src/clutter.js` `buildClutter(scene)`**, called at the end of `buildLane`. All procedural and instanced or merged.
- **Placement rule:** big items only inside the far-side collider strip z∈[−4.6,−3.9] or against our facades at z∈[−0.37,−0.22]. Small items (<0.15 m) may go on the pavement or the road edge. The kennel takes litter only.
- Barrels Ø0.6×0.8 (lathe staves plus 3 hoops); crates 0.5×0.4×0.4 (gapped planks); a handcart with Ø0.4 spoked wheels, tipped against a wall (checklist 16).
- Washing line at 2.8 m from our first floor (x≈14) to a jetty: a sagging `TubeGeometry` rope with 6 damp cloths (4×6-segment planes with sag, double-sided) (checklist 17).
- Horse dung (instanced squashed icospheres Ø6–9 cm), straw (alpha cards), ash, broken glass and newspaper, clustered at kerbs and doorways, not uniform (checklist 18).
- Puddles: Standard planes, roughness 0.05, a radial alpha and a pale salt rim, at kennel low points.
- Torn bills: layered posters with alpha-cut edges and curled corners, on the arch and two shops (checklist 19).
Improves 4, 6, 2. Cost **M** (3 h).

**B7 (P3) Hanging signs.**
Fix: scrolled iron brackets, moulded sign frames, and the pawnbroker's three balls.
Cost **S**.

---
## WP-C: house interior architecture and surfaces. Files: **src/level.js (except the placeholders in WP-D) and src/textures.js** (+ its public/tex dirs)
Poly Haven: `decrepit_wallpaper` (normal only, for the paper and peel relief); `old_wood_floor` or `wood_floor_worn` (the one whose boards scale to 9 cm); `worn_cracked_plaster` (512, ceilings); `worn_tile_floor` (normal for the encaustic tiles); `slate_floor` (kitchen).

**C1 (P1) Wallpaper and walls** (int_parlour, int_nursery, int_dining, int_hall raw). Problem: pixel diamonds and crosses, the 32 px "panel" texture tiled tiny in the hall, and stretch that differs per wall piece.
Fix:
- Redraw the wallpaper bases in textures.js as 1024 px patterns with a 0.53 m repeat (a real roll width): parlour: sage stripe with a damask; nursery: faded rose trellis; dining: oxblood flock; kitchen: limewash.
- Bake yellowing toward the top and around the fireplaces.
- `wallX/wallZ` use `metricBox` plus the `decrepit_wallpaper` normal.
- The hall gets real panelling (C2) instead of the panel texture.
Improves 2, 7, 8 (stretch) and checklist 20. Cost **M** (2 h).

**C2 (P1) Mouldings.** Problem: there are none; walls meet the floor and ceiling at a hard line.
Fix: a new `runMouldings()` walks each `ROOMS` rectangle and extrudes along each wall run, cut at the `DOOR()` openings:
- skirting 0.18 (torus-and-ogee);
- dado rail at 0.95 (hall, dining, stair);
- picture rail 0.30 below the ceiling;
- cornice 0.14×0.14 (cove plus a stepped bed mould). Also: fielded dado panelling in the hall and stair; lathe ceiling roses Ø0.45 in the parlour, dining, hall and nursery; 9 cm ogee architraves round every door and window reveal; window boards. Merge into one paint material and one dark-wood material, about 2 draw calls.
Improves 1, 3, 20. Cost **M** (3 h).

**C3 (P1) Floors.** Problem (int_parlour, int_dining): 32 px planks with uneven widths; the hall and kitchen are a black-and-white checker.
Fix:
- 9 cm pine boards via `pbr`, with a vertex-colour wear path at the doors and the hearth.
- Hall: Minton encaustic geometric tiles (1024 canvas of red, buff and black with a border) with the `worn_tile_floor` normal.
- Kitchen: slate flags.
- Rugs: a 1024 Turkey-carpet canvas, 6 mm thick, with fringe strips (replaces `rugTex`).
Improves 2, 3, 6. Cost **S–M** (1.5 h).

**C4 (P2) Ceilings.**
Fix: a light plaster map, soot halos above the gas fittings, and a water stain in the playroom.
Cost **S**.

**C5 (P1) Staircases** (int_hall: a stepped pile of boxes).
Fix:
- Treads with a 25 mm bullnose nosing (extruded) and separate risers.
- A closed string with a moulded capping, extruded along the slope.
- Turned balusters (`LatheGeometry`, 2 per tread, instanced), a moulded mahogany handrail, and a turned newel with a ball cap.
- A red runner with brass rods.
- The `rail()` landing guards keep their colliders (made invisible) and get the same balustrade.
Improves 1, 3, 6. Cost **M** (2.5 h).

**C6 (P2) Interior doors, windows, curtains.** Problem: flat door slabs; the curtains are 0.35 m boxes.
Fix: four-panel doors (shared merged geometry) with brass knobs and finger plates; inner sashes with glazing bars (re-implemented locally); panelled shutter boxes; pleated curtains (a plane with a 40-segment sine displacement and a tie-back pinch), a pelmet with fringe, and lace nets at alpha 0.5. Keep `curtainHide` and its hide data as they are.
Improves 1, 3, 4. Cost **M** (2 h).

**C7 (P2) Plaster damage and soot decals.**
Fix: curled peeling wallpaper corners, damp tide marks in the kitchen and hall, soot on the chimney breasts, and a pale "ghost" rectangle where a picture was removed. Use `polygonOffset`; never stack two decals at the same depth.
Improves 4, 2. Cost **S** (1 h).

**C8 (P1) Visibility of the dark rooms** (rubric 5). Problem: int_hall, int_landing, int_kitchen, int_study and int_playroom are almost black.
Fix, editing only the existing `pl()` calls and adding no lights:
- Hall and landing go from blue 0x4a6a96 to warm 0xffa860 (a gas bracket left low), at the same intensity.
- `amb` from 0.6 to 0.8.
- Emissive gas globes at the light positions (they become D3 models later) with additive halo sprites.
- Additive moonlight-shaft planes at the back windows.
- An alpha contact-shadow strip along the skirtings. main.js keeps its flicker logic.
Improves 5, and lets 1–4 be seen. Cost **S** (1 h).

**Tag contract for WP-D.** Wrap these existing boxes in `TAG='<name>'` … `TAG=null`, with geometry and colliders unchanged: `sideboard`, `diningtable` (top, legs and cloth), `kitchentable` (top, legs and cloth), `bookcases` (the cases and the books), `desk`, `pantry`, `hallstand`, `plantstand`, `nightstand` (with the lantern), `dollhouse`, `toychest`, `dollchair` (not the doll), `bath`, `linen`, `landingchair`, `nurseryfire`, `diningfire`.

---
## WP-D: Blender props replacing the remaining placeholder boxes. Files: **tools/blender_detail.py (new), src/models.js, public/models/<new>.glb, CREDITS.md**
Problem: int_kitchen has a box table with a white cube; int_dining has a solid white box cloth and a box sideboard; int_playroom has a box doll's house, chest and doll bodies; the study has box bookcases.
Fix: a headless bpy script in the style of `tools/blender_models.py`: a 5–10 mm bevel modifier on every hard edge, weighted normals, AO baked into the base colour, and export plus meshopt the way the existing pipeline does. Each GLB is ≤ 150 KB, ≤ 3 MB in total. Add each to `PLACE` (at/back/fit) and hide its placeholder through the tags.
- **D1 (P1):** `diningtable` with turned legs and a cloth-sim damask cloth, baked; `kitchentable`: scrubbed deal with a loaf and a jug; `dresser` with plates (at `pantry`); `sideboard` with a mirror back; `bookcase`: glazed, with array-modifier books, ×3; `desk`: pedestal.
- **D2 (P2):** `dollhouse` (gabled); `toychest`, iron-strapped; `bath`: claw-foot; `linen` press; `hallstand` with a mirror and hats; `nightstand` with an oil lamp (emissive chimney); `dollchair`: bentwood; `smallgrate`: a cast-iron register grate with tiled cheeks and a mantel, for `nurseryfire` and `diningfire`.
- **D3 (P2) Gas fittings and storytelling props:** `gasbracket`: brass swan-neck with an etched shade, at the C8 positions; `gasolier`: 3-arm, in the parlour and dining room; `mantelclock`, and `frame_l`/`frame_s` (gilt profile with a dark "oil" canvas, ×6); `coalscuttle`, `fender`, `fireirons`, `basket` (knitting), `newspaper`, `vase`.
Improves 1, 4, 6, 3. Cost **L** (5–6 h). No Sketchfab is needed.

---
## Priority (cut from the bottom)
1. G1 + G2 filtering and metric PBR. 2. A1 street surface. 3. A2 + A3 facade kit. 4. C1–C3 + C8 interior shell, with visibility. 5. B1 + B6 timber shops and clutter. 6. C5, D1, B2, A5. 7. A4, A6, A8, A9, B3, B4, C4, C6, C7, D2, D3.
8. A7, B5, B7.

## File ownership (no overlaps; main.js and post.js are edited by nobody)
| Package | Edits | Depends on |
|---|---|---|
| WP0 lead | src/pbr.js (new), tools/fetch_tex.sh (new), `tex()` in textures.js | none |
| WP-A | src/exterior.js; public/tex/{square_cobblestone,stone_tiles_02,slumped_mortar_brick,roof_slates_02,rusty_painted_metal} | WP0 |
| WP-B | src/lane.js, src/clutter.js (new); public/tex/{worn_plaster_wall,old_stone_wall,dark_brick_wall,weathered_planks} | WP0 |
| WP-C | src/level.js, src/textures.js (after WP0); public/tex/{decrepit_wallpaper,old_wood_floor,worn_cracked_plaster,worn_tile_floor,slate_floor} | WP0; publishes the tags |
| WP-D | src/models.js, tools/blender_detail.py, public/models/<new>.glb, CREDITS.md | the tag names (a missing tag only leaves the placeholder visible) |
If a slug is already fetched, reuse it read-only.

## Risks
- Capture uses swiftshader: keep each package at +150k triangles or less.
- Check that the raised pavement does not clip the hand in ext_house and ext_shops.
- exterior.js says 1866; the setting is 1888, so fix the comment. Keep the light snow, but let slush and wet setts carry the goal's damp, dark ground.
