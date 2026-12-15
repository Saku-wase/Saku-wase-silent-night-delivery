# Every stage object in Blender: structures as parameter boxes (design)

Designer: Opus. Status: design only, nothing implemented. Code read at main **6ed816f** (all five outdoor areas already in Blender for props, lamps, strings, litter, NPCs, routes and tutorial spots: `detail_loop/blender_areas_design.md`, `blender_areas_impl.md`, `stage/README.md`).
Implementer: one agent per phase of section 8, merging after each. Every phase merges with **zero visual and behaviour change** against its base.

## 0. Decisions in one screen

| Topic | Decision |
|---|---|
| Method | **Parameter boxes.** A structure is a box (or a thin panel, a strip, a card) in Blender with position, quarter-turn rotation, width/depth/height and custom properties. The game keeps every builder (`facade()`, `timberShop()`, `roadStrip()`, `viaduct()` ...) and feeds it the parameters. No modelled meshes are exported. |
| Scope | Outdoor: wall decals and signs, roads / kerbs / pavements / ground, building facades (chunk kit, lane far side, terrace plots), viaduct, railway arch, station canopy, cab shelter, dead end and church, shop-attached decor, the No. 28 ladder. Indoor: furniture, hides, clue spots, present and stocking spots, the child's settee, interior lights, creaky boards. **Excluded**: the far city (`cityscape.js`), both skylines (`stagedeco.js` 483 `skyline()`, `lane.js` 519-534 B5 back row), the sky, the opening's cine ground, gimmick ranges. |
| Files | Structures go **into the existing area file** that owns them (new collections in `stage/<area>.blend`, new arrays in `src/stage/<area>.json`). Interiors get **one new file** `stage/house.blend` -> `src/stage/house.json` (new area `house`, kit `house`). Reasons in 2.1. |
| Schema | `version: 3` adds `ground[]`, `structures[]`, `decals[]` (outdoor) and `furniture[]`, `lights[]`, `spots{}`, `clues[]` (house). v1 and v2 stay valid; the loader normalises in memory (market v1 `buildings` become `structures` of type `block`). |
| Dependents | Never placed by hand. Colliders, ledge / sill / cornice snow, wall-foot drifts, pavements in front, kerb drifts, decals on a wall, shop decor, lamp pools, puddles at downpipes, smoke anchors, hides, nav nodes tied to furniture, GI: all re-derived from the parameters at load (section 4). Legacy irregularities are kept as **host-relative overrides** that follow the host and are dropped (with an export warning) when the host is resized. |
| Determinism | Two seeded streams: `textures.js rnd()` (lane / exterior builders) and the private snow LCG in `snow.js` (one draw per ridge, everywhere). Every structure runs in a **slotted region** of both streams: its start seed is the legacy seed of its slot, the stream after the group is "legacy start + K". Editing one building never changes the randomness of another, nor of anything built later (section 6). |
| Budget | Programs **556** in every state (no new material type, PointLight count fixed). Draw calls outside **≤ 450** (now 442), inside **≤ 400** (now 394), triangles **≤ 500k** (now 494k at opening t 40.5). Headroom is 8 / 6 calls and ~6k triangles, so each phase adds a budget lint (section 7). |
| Order | **0** tooling → **1** decals and signs → **2** roads, kerbs, ground → **3** interiors → **4a** chunk-kit buildings → **4b** lane far side and terrace → **5** viaduct, arch and landmark structures. Interiors sit at 3 (justified in 8.0). |
| Locks | Unchanged: PR label `stage-blend:<area>`, plus `stage-blend:house`. Structure work in an area holds that area's lock (props and structures of one area are one file). |

---

## 1. Inventory per kind

Line numbers are main 6ed816f. **Phase** = the phase of section 8 that moves it. `c` = a stagekit `Chunk`, `F` = a wall `Frame`. "Stays" = stays in code (and is linted against).

### 1.1 Decals and signs (phase 1)

| File:L | What | Becomes (type) | Parameters (legacy value) |
|---|---|---|---|
| stage.js 132 | station enamel sign on the station facade | `sign`, host `face.stn` | `u` 6, `v` 4.2, `w` 4.15, `h` 1.05, `idx` 0 (SIGNS atlas), `d` 0.12 |
| stage.js 135 | timetable board (frame + `glassD` quad) | `timetable`, host `face.stn` | `u` 18.2..19.8, `v` 1.0..2.2 → `u` 19, `v` 1.0, `w` 1.6, `h` 1.2 |
| stage.js 136 | wall clock (dial, glass, hands) | `wallClock`, host `face.stn` | `u` 22.5, `v` 5.0, `r` 0.45 |
| stage.js 193 | street-name plate at the alley mouth | `plate`, host `face.alleyN.e` | `u` 2.2, `v` 2.85, `row` 9 (fascia atlas), `w` 1.2, `h` 0.17 |
| stage.js 210 | the bend's wall gas lamp (`D.wallLamp`, `LS.register('alley.bend')`, pushes into `stage.lamps`) | `wallLamp`, host `face.alleyS.b1` | `u` 0.5, `v` 3.0, `light` (leaves `src/lampcode.js` `CODE_LAMPS`) |
| stage.js 248 | house 2 enamel sign | `sign`, host `face.road3.h2` | `u` 9.5, `v` 2.78, `w` 1.2, `h` 0.3, `idx` 14, `d` 0.1 |
| stage.js 249-250 | house 2 "No. 9" plate (`textMesh`, own texture) | `numberPlate`, host `face.road3.h2` | `u` 10.7, `v` 1.45, `text` 'No. 9' |
| lane.js 449-455 | police notices on 4 shop doors, 2 bills on the next tenement | `notice`, `bill`, host `face.lane.far` | `x`, `y` 1.45, offset `d` 0.405 / 0.31, bill `rz` 0.05 |
| lane.js 457 | notice (3.0, 1.5) and bill (1.0, 1.2) on tenement 3 | `notice`, `bill` | `d` 0.305, bill `rz` -0.04 |
| lane.js 495 | 2 notices inside the railway arch | `notice`, host `face.arch.s` / `face.arch.n` | as legacy |
| clutter.js 196-205 | 22 torn bills (atlas cell, facing, low ones scaled 0.6); rotation `rr(-.05,.05)` | `billTorn`, host `face.lane.far` or `face.terrace` | `cell` 0-3, `scale` 1 / 0.6. Stays inside `rndRegion('clutter', 3941)` |
| exterior.js 346 | police notices on odd terrace plots (-3, -1, 3, 5) | `notice`, host `face.terrace` | `u` = x0 + 2.2, `v` 1.6 |
| exterior.js 459 | No. 28 number plate | `numberPlate`, host `face.no28` | `x` 5.5, `y` 2.45 (No. 28 itself stays fixed) |
| exterior.js 232-235 | 10 iron coal-hole covers (instanced, one call) | ground decal `coalHole` (phase 2, it lies on the pavement) | `x`, `z` |
| exterior.js 489-503 | chimney sweep's stash notice | **stays** (already follows `anchor.stash`) | — |

Host faces in phase 1 are **code-owned named frames** (registry `faces`, section 2.4). In phase 4 the same ids become structure ids, so decals follow their building from then on with no data change.

### 1.2 Roads, kerbs, pavements, ground (phase 2)

| File:L | What | Becomes | Parameters |
|---|---|---|---|
| stage.js 42-53 (`roadStrip`), called at 138, 220, 232, 244 | carriageway plane, west and east flags, kerbs, the lane apron cut z -3.6..-1.0 / -4.6..0, 2 ruts, wet discs (hash of z), kerb drifts, strip litter | `roadStrip` ×4 (`stn`, `road1`, `road2`, `road3`) | box z0..z1 (-81..-57, -57..-33, -33..-9, -9..25); `ruts` [-30.5, -27.6]; `litter` {r 3, n 10, seed = z0}; cut list derived from the lane mouth. x stays `ROAD` (Q2) |
| stage.js 147 | market ground plane | `groundPlane` | box -72..ROAD.w0 × -81..-52, `mat` ground |
| stage.js 149-150 | market flagged apron (north row, west column, south row cut at the alley mouth) | `apron` ×3 | boxes; the south row's cut = the alley mouth ± 2 (derived from `ALLEY_X`) |
| stage.js 151 | 10 dark ground pools | `poolField` | box, `n` 10, `seed` 21 |
| stage.js 152-153 | 2 cobble breaks | `patch` ×2 | boxes, `h` 0.02 |
| stage.js 170 | 7 loose drifts in the square | `driftField` | box, `n` 7, `seed` 3 (one snow draw each) |
| stage.js 175-177 | `groundBreakup` (tones, ruts, trails, wall bands) + `D.clutter` | `breakup` (box, `seed` 5, `ruts`, `trails` as polylines), `clutterField` (box, `seed` 9). `keepOut` and `walls` derived (4.2) |
| stage.js 188-189, 203-204 | alley ground planes and the central / bend channels | `groundPlane` ×3, `channel` ×3 | boxes, `hex` 0x14110e |
| exterior.js 141-186 | the lane carriageway (crowned 56 × 2.6 plane, 224 × 26 segments, lantern pools baked in vertex colour, wheel-track mask) and the kennel | `laneStreet` | x -24..32 (box), centre `LANE_ROAD_Z`; segments per metre fixed (4 / 10) |
| exterior.js 187-208 | wet streaks in the kennel and from each downpipe (texture draws `rnd()`) | derived from `laneStreet` + downpipes (4.6) | — |
| exterior.js 210-222 | granite kerbs (instanced, hash-jittered lengths) | derived from `laneStreet` (two runs at z -1.1 / -3.5) | — |
| exterior.js 223-231 | pavement beds + bevelled instanced flags (3 UV variants) | `pavement` ×2 | z bands -0.475 / -4.125, x -24..32 |
| puddles.js 16-34 | reflector puddle SITES: downpipe shoes, drip lines, kennel pools (14 listed), arch drips (3) | rules derived (4.6); the 17 listed pools become `puddle` items | `x`, `z`, `rx`, `rz`, `rot` |
| clutter.js 173-176 | 10 small pavement puddles (inside the clutter region) | `puddleSmall` | `x`, `z`, `sx`, `sz` |

### 1.3 Interiors (phase 3)

The house is world-aligned (x 0..11, z 0..11, floors y 0 and `FL2` 2.9). The **visible furniture is already Blender-modelled GLB** (`public/models/*.glb`), placed by `src/models.js` `PLACE` (16-49); `level.js` builds the colliders, hides, hit boxes and a procedural fallback that models.js hides (`level.props[tag]`, models.js 224).

| File:L | What | Becomes | Parameters |
|---|---|---|---|
| models.js 17-49 + level.js 542-791 | 30 furniture kinds: sofa, armchair, fireplace, tree, clock, wardrobe, bed, range, rockinghorse, diningtable, kitchentable, pantry (dresser), sideboard, bookcases (3), desk, toychest, bath, linen, hallstand, nightstand, dollchair, nurseryfire, diningfire, chairs (6, models.js 227-231), plantstand, dollhouse, gasbracket (3), gasolier (4), mantelclock, fireirons (3), coalscuttle (3), basket, frame_l (2), frame_s | `furniture` (one item per placed instance; clones become items) | `model`, `x y z`, `face` (quarter turn), `fit` [axis, size], `back` (wall snap axis), `tag`, `cast`, `col` (the legacy collider boxes in the item frame), `crouchPass` |
| level.js 617, 632, 694, 714, 756 | hides: curtain, clock, pantry, wardrobe, toy chest | `hide` param of the furniture (curtain: of the bay window) | spot (dx, dz, y, yaw), exit (dx, dz), in the furniture frame |
| level.js 561-579 | tree (`tx` 3.15, `tz` 0.95), candle flames, hit box, the present group under it | `spots.tree` + furniture `tree` | present offset (-0.5, +0.65) |
| level.js 702-706 | stocking (0.58, nf + 0.7, fz + 0.3), letter, the stocking present, hit box | `spots.stocking` | x, y, z, `scale` 1.4 |
| level.js 581-591, child.js 17 | Emily's settee (`sx` 1.75, `sz` 4.4), blanket, pillow, lying head | `spots.settee` (with the `sofa` furniture) | x, z |
| level.js 595-601 | side table, mince pies, sherry, hit box | furniture `sidetable` + `spots.pies` | — |
| level.js 794-891 | clues C1-C8 (note planes, shard parts, hit boxes) | `clues[]` id 1-8 | x, y, z, ry of the note / prop; hit box in the clue frame |
| level.js 892-912 | the four sack gifts | **stay** (built inside the stocking) | — |
| level.js 913-926 | 10 PointLights (+ amb) | `lights[]`, **count fixed at 10** | x, y, z, colour, intensity, distance, `shadow` (2 fixed) |
| level.js 20 | creaky boards (2) | `spots.creaky[]` | x, z, r, floor |
| level.js 1009 | spawn (1.0, fz) | `spots.spawn` | x, z, yaw |
| level.js 70-80 | nav nodes | room nodes **stay**; furniture-tied nodes (`settee`, `p_tree`, `p_fire`, `n_stock`) are derived (4.8) | — |
| level.js 12-54, 164-406 | shell: W, HW, D, FL2, rooms, doors, stairs, walls, windows, cellar, under-stair cupboard | **stays** (reference only, Q4) | — |

### 1.4 Buildings (phases 4a and 4b)

**4a, chunk kit** (stagekit `facade()` + `D.facadeDetail` + `D.shopfronts` / `shops` tuples; one solid per block):

| File:L | Block (solid) | Facades on it | Notes |
|---|---|---|---|
| stage.js 119-125, 137 | station (-36,-97,-6,-80.75) | S face, len 30, H 11, `fh` 5.2, `skip` all, 5 + 10 explicit windows, lit back door u 6 (h 2.8), door glass | windows given as rows (`winRows`) instead of the spacing rule |
| stage.js 156-165 (market.json `buildings`) | 4 market blocks | 1 each, `shopfronts`, `pipes`, `extra` | already data (v1); normalised to v3 in memory, file migrated by script (Q11) |
| stage.js 190-194 | alleyN W (-90,-52,-57,-29), E (-53,-52,-34.5,-29) | FW len 22 H 13, FE len 22 H 12.5 | `shops` tuples without awning, `wet` |
| stage.js 205-211 | alleyS (-90,-30,-57,-8.4), (-53,-30,-34.5,-13), (-57,-9.4,-34.5,-8.4) | FW, FE, FB1 (S face of the second block), FB2 (N face of the third) | **two facades on one block** (FE + FB1) |
| stage.js 221-222, 233-234 | road1 (-53,-52,-34.5,-33), road2 (-53,-33,-34.5,-13) | E faces len 19 / 20, 3 shops each | |
| stage.js 246-252, 270 | house 2 (-46.5,-8.5,-34.5,13.5) | FH len 22 H 10.6, `fh` 3.4, door u 9.5 (`doorW` 1.1), explicit lit windows (`litFn`), wreath, `driftY` 0.12 | the door interaction box and `houseDoor` follow the door |
| stage.js 255-258 | roadEnd (-46.5,13.5,-34.5,26), (-35,25,-16.8,29), (-21.4,10,-16.8,29) | FSB (E, len 11.5), FEND (N, len 13.2) | chunk `roadEnd` |
| stage.js 140, 181, 196, 213, 224, 236, 266 | — | wall-foot drifts placed by literal | become facade-relative drift overrides (4.3) |

**4b, lane kit**:

| File:L | What | Becomes | Parameters |
|---|---|---|---|
| lane.js 438-458 | far side: 9 buildings in a row from x -17, kinds `ware` / `timber` / `stone`, width, shop name, goods, paint; collider per building (448); hanging round signs on even timber shops (445) | `laneBuilding` ×9 | `kind`, `w` (box x-extent), `name` (enum of the 4 `SIGN_NAMES`), `goods` (enum: clothes, meat, clocks, jars, dark), `paint`, `variant` (the legacy index `i`, which drives stairs, door sacks, dormers, lodging boards, silhouettes), `hang` (derived default `i % 2 === 0`) |
| lane.js 231-321 / 331-396 / 398-436 | `timberShop` / `stoneTenement` / `warehouse` | builders **stay**; read the item | the warehouse's painted "TRUMAN BREWERY STORES" (427) and the lodging boards (369) are building params `sign` / `boards` |
| exterior.js 330-347 | 8 terrace plots (i = -3, -2, -1, 2 pub, 3..6), variant `v = ((7i) mod 3)`, lit flags, notices | `terracePlot` ×8 | `i` (grid slot, x0 = i·W), `v`, `lit1`, `lit2`, `lintel`, `small`, `raised`, `boards`, `rooms`, `cracked`, `pub` |
| exterior.js 350-388 | the Bell pub: frontage, sign THE BELL, PointLight (386), collider (387) | `pub: true` on its plot | exactly one pub (the PointLight is in every program key) |
| exterior.js 390-436 | continuous plinth / string course / cornice / dentils / coping (with SN slabs), slate roof, ridge tiles (120 instances), stacks per plot boundary (i -3..7), pots (instanced, capacity 90), back stacks (5), smoke planes, dormer glows | derived from the plot row (4.5) | — |
| exterior.js 442-471 | No. 28 (plots 0-1): facade with the parlour openings, door `front_out`, plate | **stays fixed** (house-tied: interior windows, door, roof walk) | — |
| exterior.js 468-475 | wall-foot drifts broken at doors | derived from plots + No. 28 door | — |
| exterior.js 476-488; main.js 742-761 | the No. 28 ladder: foot `LADDER_FOOT` (3.3, -1.55), top (6.3, -0.45), hit box | `anchor.ladder28` in `lane.blend` (foot x along the No. 28 front, top derived from the wall and `ROOF_Y`) | `x` only (z and the lean stay derived from FZ and the climb code); lint: inside No. 28 x 0.6..10.4, clear of the door (4.8..6.2) |

### 1.5 Viaduct, arch and landmark structures (phase 5)

| File:L | What | Becomes | Parameters |
|---|---|---|---|
| stage.js 55-70, called at 138, 220, 232, 244 | viaduct west face: dkbrick slab x -21.3..-16.9, H `VIA_H`, girder band to `VIA_DECK`, blind arches on the **world 6 m grid** (`k·6 - 81`), piers, brackets | `viaductSeg` ×4 (-81..-57, -57..-33, -33..-10.3, 5.7..25) | box z0..z1; x and heights stay `stageconst` (train deck) |
| stage.js 272; lane.js 493-494 | viaduct solids (-82..-14, 10..30; lane -14..LANE_Z, 0..10) | derived per run with a legacy override (4.1) | — |
| lane.js 460-497 | railway arch: tiled vault, brick faces, voussoir rings (rnd shades 478), riveted girders, water stains (491, texture draws rnd), `archLamp` PointLight (496, also `lampPos` slot 5) | `arch` | position fixed by `ARCH_ZONE`/`START` (lint); `lamp` offset; editable: dressing only (Q8) |
| stage.js 126-131 | station canopy: 2 columns (+ colliders), beams, glazed roof, dead lantern, pool | `canopy` | box (u 1.9..10.1, depth 3.2, h 3.7), `cols` [2.2, 9.8] |
| stage.js 263-265 | cabbies' shelter against the viaduct (+ solid, snow slab) | `shelter` | box |
| lane.js 499-506 | dead end: coped wall, piers, gate, collider | `deadEnd` | x (30.6), gate on/off |
| lane.js 507-517 | church tower and spire, clock face | `church` | x, z (37, -3), `h` 22 |
| stage.js 292-363 | the overturned dray | **stays** (already `anchor.dray`) | — |

---

## 2. Files, collections, schema

### 2.1 Where structures live

**Inside each area's `.blend`**, in new collections; not in a separate structures file. Reasons:

1. Props depend on walls (lane wall band and lantern snap, laundry hooks, festoon ends, decals). With walls in the same file the editor sees and snaps to the real walls; a second file would need a cross-file read at export and a second lock per area.
2. Precedent: `market.blend` already holds `10_buildings`.
3. One lock per area stays the rule users already know. Cost: props and structures of one area cannot be edited at the same time. That is acceptable: structure edits are rare.

**Interiors get `stage/house.blend`** (area `house`): a different world (house root, culled separately, its own lights, AI and draw-call budget), a different builder, and nothing outdoors reads it.

**Cross-area structures** are split where the legacy code splits them: each `viaduct()` call is a segment in the file of its chunk (station, road ×3); the arch and the lane row are in `lane.blend`. A run lint checks continuity (segments abut, the only gap is the arch passage z -10.3..5.7).

### 2.2 Collections (outdoor area files)

| Collection | Content | Exported to |
|---|---|---|
| `05_ground` | ground planes, aprons, patches, pool / drift / breakup / clutter fields, channels, `laneStreet`, pavements, puddles | `ground[]` |
| `06_roads` | `roadStrip` | `ground[]` |
| `10_buildings` | blocks (box = solid) with facade panels as children; `laneBuilding`, `terracePlot` | `structures[]` |
| `12_structures` | `viaductSeg`, `arch`, `canopy`, `shelter`, `deadEnd`, `church` | `structures[]` |
| `15_decals` | decals (cards on a host face) | `decals[]` |
| `20_props` … `50_tutorial` | as today | as today |
| `90_reference` | code-owned outlines (road cross-section, lane walls, No. 28, arch zone, start points, flight corridor) | not exported |

`stage/house.blend`: `10_shell` (reference, not exported: walls, doors, stairs, windows, room names), `20_furniture` (GLB instances + collider wires), `25_hides`, `30_spots` (tree, stocking, settee, pies, spawn, creaky boards), `35_clues`, `40_lights`, `90_reference` (nav nodes, rooms).

### 2.3 Schema v3

```jsonc
{ "version": 3, "area": "road", "source": {...}, "bounds": {...},
  "ground": [
    { "id": "gnd.road.r1", "type": "roadStrip", "z0": -57, "z1": -33, "chunk": "road1", "p": { "ruts": [-30.5, -27.6], "litter": { "r": 3, "n": 10, "seed": -57 } } } ],
  "structures": [
    { "id": "bld.road.r1", "type": "block", "x0": -53, "x1": -34.5, "z0": -52, "z1": -33, "h": 12, "chunk": "road1",
      "col": true,                                   // false = no solid; [x0,x1,z0,z1,h] = legacy override (host-relative, see 4.1)
      "facades": [ { "id": "fac.road.r1e", "face": "E", "u0": 0, "len": 19, "h": 12,
                     "p": { "brick": "brick", "seed": 31, "tone": 0.8, "fh": 3.5, "spacing": 2.6, "lit": 0.25, "boards": 0.25, "chimneys": 2,
                            "doors": [[7, "#1c2a22", 0], [14.5, "#3a1416", 1]],
                            "shops": [[7, 3.0, 2, "#7a2a22", "#c8b890"], [14.5, 3.0, 11, "#2a4a2a", "#c8c0a0"], [2.5, 2.6, 8, "#8a6a2a", "#d8c8a0", false]],
                            "detail": null, "drift": [[9.5, 19, 0.3, 0.06, 0.12, 0.05]] } } ] } ],
  "decals": [
    { "id": "dcl.road.h2sign", "type": "sign", "host": "fac.road.h2", "u": 9.5, "v": 2.78, "p": { "w": 1.2, "h": 0.3, "idx": 14, "d": 0.1 } } ],
  "props": [...], "lamps": [...], "strings": [...], "npc": {...}, "paths": {...}, "anchors": {...} }
```

- `face` is the outward normal (N/E/S/W, as the market's `front`). The facade frame is `buildingFrame()` (stagerules.js) generalised to any face of a block: origin at the face's u = 0 corner so that `u` runs with `(nz, -nx)` (textures never mirrored), `u0`/`len` select the facade's part of the face.
- Facade `p` keys are exactly the `facade()` options (`brick fh spacing lit boards chimneys doors doorW shops wreaths driftY tone wet seed noLitGround`), plus `litList` (house 2's `litFn` as explicit [floor, index] pairs), `winRows` (the station's explicit windows), `shopfronts` (market style), `detail` ({`pipes`, `litUpper`, `steps`, `pool`} = `D.facadeDetail` options; `null` = no detail call), `drift` (override, 4.3). Derived, not stored: storeys `nf = round((H-0.8)/fh)`, window count per storey `floor((len-1)/spacing)`.
- Lane kit: `{ "type": "laneBuilding", "x0", "x1", "p": { "kind", "name", "goods", "paint", "variant", "hang", "sign", "boards" } }` (z fixed to the lane wall: `LANE_Z - 6 .. LANE_Z + 0.7`). `{ "type": "terracePlot", "i": -3, "p": { "v", "pub", ... } }` (x0 = i·W, width W).
- House: `furniture[] { id, model, x, y, z, face, fit, back, tag, cast, col: [[lx0,lx1,lz0,lz1,y0,y1,crouchPass]...], hide?, hit? }`, `lights[] { id, x, y, z, color, i, dist, shadow }`, `spots { settee, tree, stocking, pies, spawn, creaky[] }`, `clues[] { id, x, y, z, ry }`.
- Canonical writer (`stage_json.py`): unchanged rules (4 decimals, fixed key order, natural id sort, one item per line); `facades` nested one per line; empty arrays omitted. **Natural id order = legacy build order** (the bootstrap assigns ids in that order), because both rnd streams and `stage.lamps` are order-sensitive.
- Loader (`stagerules.js`): `normalise()` lifts v1 `buildings` to `structures` of type `block` with one facade (`front` → `face`), v2 files get empty arrays. New pure `deriveStructures(J, rules)` returns blocks with frames, solids, decal world poses, derived drifts / pavements / puddle sites, chunk membership. The game never reads `tools/`.

### 2.4 Registry additions (`tools/stage_areas.json`)

```jsonc
"lane": { ..., "faces": { "face.lane.far": {"plane": "z", "at": -4.6, "nz": 1}, "face.terrace": {"plane": "z", "at": -0.42, "nz": -1}, "face.no28": {...}, "face.arch.n": {...}, "face.arch.s": {...} },
          "fixed": ["face.no28", "arch"], "structTypes": ["laneBuilding", "terracePlot", "arch", "deadEnd", "church"],
          "budget": { "calls": 0, "tris": 0 } },        // headroom per area, filled in phase 0 from the perf baseline
"house": { "blend": "stage/house.blend", "json": "src/stage/house.json", "kit": "house", "version": 3, "bounds": {"x0":0,"x1":11,"z0":0,"z1":11},
           "required": ["spots.settee", "spots.tree", "spots.stocking", "spots.spawn"], "lights": 10, "hides": ["curtain","clock","pantry","wardrobe","chest"] }
```

`faces` holds the code-owned host frames of phase 1 (written by `stage_refs.mjs` from the existing Frame calls). In phase 4 every `face.*` id that belongs to a data building is replaced by its facade id in one scripted rename (decal `host` strings move with it).

---

## 3. How proxies look in Blender

Same conventions as today (1 BU = 1 m, Blender Y = -three z, `7` for top view, a 0.15 m wedge marks the front). Proxies are generated by `tools/stage_proxy.py` from the parameters and regenerated by the run script before every export (`refresh_proxies`), so changing a custom property and pressing Run updates the shape.

| Kind | Proxy | Recognisable by |
|---|---|---|
| `block` | grey box = the solid, editable by `G`, `S`, edit mode; rotation quarter turns only | grey, 50 % alpha in Solid view so props behind show |
| facade | child panel 0.05 m thick on its face, coloured by `brick` (ochre / dark brown), carrying an **elevation drawing** generated from the parameters: string courses per storey, window rectangles (lit yellow, dark blue-grey, boarded brown), doors (dark red, lit fanlight yellow), shopfronts (fascia band green with the shop name as the object name suffix, awning stripes), chimney boxes on top, drainpipe lines | looks like a flat sketch of the real front; storeys and windows count visibly change when `fh` / `spacing` change |
| `laneBuilding` | box with a gable (timber), flat top (stone, 16-19 m) or sawtooth (ware) silhouette, front panel with the kind colour | silhouette by kind |
| `terracePlot` | 5.5 m slot box on the terrace grid, door and window rectangles per variant, the pub in green with a sign card | fixed grid ticks in `90_reference` |
| `roadStrip`, `laneStreet`, `pavement`, `groundPlane`, `apron` | flat planes 1 cm high: carriageway dark grey, flags light grey, kerb lines white, cuts drawn as gaps | colour by surface |
| fields (`breakup`, `driftField`, `poolField`, `clutterField`) | wire box on the ground; ruts / trails as curves (`Tab` edits points) | wire, labelled |
| `viaductSeg` | dark box with the blind-arch outlines drawn at the world 6 m grid | arches stay on the grid when the segment moves |
| `arch`, `canopy`, `shelter`, `deadEnd`, `church` | simple boxes / prisms with their openings outlined | shape |
| decals | cards 2 cm proud of the host face, coloured by kind (notice cream, bill beige, sign navy, plate brass, wall lamp yellow with its arm), arrow on the visible side | snap to the nearest host face within 0.3 m on export (warning beyond, error beyond 1 m) |
| furniture | **the real GLB** from `public/models/` linked once per model as a collection instance (Empty with instance), plus the collider boxes as orange wires | what you see is the game's model |
| hides / spots / lights / clues | green arrows (hide spot + exit), coloured spheres (lights, with radius = distance as wire circle), small labelled cubes | labels in the outliner names |

The elevation drawing needs the facade layout rules in Python. To keep them identical to the game, `src/structrules.js` (pure) exports `facadeLayout(p, len, H)` (windows, doors, shops, storeys); `tools/stage_proxy.py` ports it, and `stage:check` runs a **parity test** (node and bpy write the layouts of every facade, they must be equal). Optional preview ghosts: Q6.

---

## 4. Derive rules for dependents

Every rule runs at load from the data; legacy data reproduces legacy geometry exactly. Where the legacy code placed a dependent by literal (not by a rule), the item stores a **host-relative override** (in the host's frame); it follows a move, and it is **dropped with an export warning when the host is resized** (the rule takes over). This is the only way a hand value survives, and it is never absolute.

### 4.1 Colliders
- `block`: its box, `y1` 30 (`col: true`), or the override, or none (`col: false`). The station canopy columns, the shelter and the dead end derive their own boxes (legacy sizes as type defaults).
- `laneBuilding`: `[x0, x1] × [LANE_Z - 6, LANE_Z + 0.7]`, y1 30 (lane.js 448).
- pub plot: `[x0, x0 + W] × [-0.7, 0]`, y1 4.
- viaduct: one box per contiguous run of segments (+ arch) split at the arch passage, legacy margins kept as a run override: (-82..-14), (-14..LANE_Z), (0..10), (10..30). A segment edit that changes the run's extent drops the override and derives the run boxes.
- Interiors: furniture `col` boxes in the item frame (quarter turn), `crouchPass` kept; stair, wall and shell colliders stay code.
- Structures make **no covers** (lint: no structure overlaps a cover box or the tutorial corridors).

### 4.2 Ground
- `roadStrip`: pavement boxes, kerbs, ruts, wet discs (`hash(z)`), kerb drifts (one snow draw per 11 m run), strip litter (seed = z0) as today. Pavement bands are the **union** of the strip's own extent and the projection of every facade fronting it (legacy: equal to the strip extent).
- Apron cut at the alley mouth: `ALLEY_X ± 2` (stage.js 150).
- `breakup.keepOut` = the cover corridor of the market props (stage.js 175) and `walls` = the block faces bounding the box; `stalls` = `MK.snowRing` (as today).
- `laneStreet`: kerbs at the two road edges (z -1.1 / -3.5), pavement flag runs (hash-jittered, as today), lantern pools baked from the lantern props (already), wet streaks from the street + the downpipe list (4.6).

### 4.3 Snow
- Sills, lintels, cornices, parapets, chimney caps, jetties, coping and string courses: produced by the builders from the parameters (`windowAt` 75 % sills by `hash(u, v)`, facade cornice / parapet slabs, lane `sn()` calls, terrace plinth / string course / cornice slabs). Nothing stored.
- Roof snow: the `roofsnow.js` shader (world normal + height): automatic.
- Wall-foot drifts: rule = along the facade foot, at the ground height under it (0, or 0.12 on a pavement), broken ± 0.9 m at every door (the `driftY` rule of `facade()`, stagekit 237-241). Legacy literal drifts (stage.js 140, 181, 196, 213, 224, 236, 266) are facade overrides `drift: [[uCentre, len, d, h, y, dd]]` (dd = offset from the wall plane).
- Market loose drifts: `driftField` (n, seed).

### 4.4 Decals on walls
- World pose = host frame (`u`, `v`, `d` offset of the decal kind, facing = host normal). Host moved → decal follows. Host deleted → export error. Host resized so that `u` falls outside → clamped to the face, warning.
- Phase 1 hosts are the code frames of 2.4; phase 4 rebinds them to facades.
- `wallLamp`: also registers its light id, pushes into `stage.lamps` at its legacy slot (order kept: the alley bend lamp comes after the alleyS facades), adds its ground pool and wall spill.

### 4.5 Buildings' own dressing (shop-attached decor)
- From `shops` / `shopfronts`: fascia boards and names (atlas row), awnings, bulkheads, goods windows, ground glow pools (`addSoft`), wall wash, pawn balls (`name` 2), tailor sign (`name` 0) (stagedeco 119-150).
- Lane: hanging round signs (default on even timber shops), door sacks and bucket (`variant` 0), lodging boards (`variant` 5, 8 → `boards`), brewery lettering (`sign`), silhouettes (first qualifying timber floor, as today).
- Terrace: doors, sashes, pipes, wreaths, notices from the plot variant; plinth / cornice / roof / ridge tiles / stacks / pots / smoke planes / dormer glows span the plot row (X0 = min plot x0, the end 38.5 = max plot x1). Capacities (ridge tiles 120, pots 90) are checked by the exporter.

### 4.6 Water
- Puddle SITES: downpipe shoes and kerb-channel pools from the downpipe list (No. 28 pipes 0.18 / 10.82 + `i·W + 0.18` for every terrace plot i -5..6 except 0, 1: puddles.js 18); drip lines and kennel / rut rules from the `laneStreet` extent; the 17 listed pools are `puddle` items.
- Wet streaks (exterior 187-208) from the same downpipe list.

### 4.7 Lamps, lights, smoke
- Lamp pools and halos follow their lamps (existing).
- Chimney smoke anchors (lane `smokeSpots`, terrace `smokeG`) from the chimneys built; the smoke InstancedMesh count = their number (one call).
- Fixed counts (each PointLight is in every program key): lane lit lanterns 5 (existing), pub 1, `archLamp` 1, interior 10 (+ Emily's candle).

### 4.8 Interiors
- GLB placement: `models.js place()` with the item's `face`, `fit`, `at` = (x, y, z) and `back` (the free axis is snapped against the wall from the model bounds, as today).
- Fallback boxes and colliders from `col`; `TAG` = `tag` (models.js hides `level.props[tag]`); `cast` → castShadow.
- Hides: spot and exit from the furniture frame. Hit boxes (`fireplace`, `tree`, `milk`, `pies`, `dolls`, `bigdoll`, `stocking`, clue `chit`s) from their owner.
- Nav: `settee` = settee + (0.75, -0.85); `p_tree` = tree + (-0.75, +0.75); `p_fire` = fireplace front + 0.68; `n_stock` = stocking + (0.47, 0). Other nodes stay code. Lint: every derived node keeps line of sight to its graph neighbours (no collider crossing the edge).
- Child: lying head / blanket / pillow from `spots.settee`; `refs.sx/sz/tx/tz/fz` from spots.
- GI volume (`gi.js bakeIrradiance`): re-baked at load from colliders and light positions (automatic).

### 4.9 Chunk membership and culling
- Chunk of a structure / decal / ground item: by its centre with the registry rectangles; explicit `chunk` override where legacy differs (as the pillar box). Lint: the item's box must stay inside its chunk's `vis` region (otherwise it pops), and a chunk must not gain a material key (section 7).

---

## 5. Constants and code that stay

`src/stageconst.js` stays the code-owned frame and lint input: `ROAD` (cross-section, Q2), `VIA_H`, `VIA_DECK`, `VIA_CX`, `ARCH_X`, `ARCH_ZONE`, `ALLEY_X`, `LANE_Z`, `FZ`, `LANE_ROAD_Z`, `START`, `OPENING_START`, `PADS`, `LADDER_FOOT` (becomes the default of `anchor.ladder28`). Also code: `ROOF_Y`, `RIDGE_Y`, `RIDGE_Z`, `CHIMNEY` (roof walk), No. 28, the house shell, `DRAY`, chunk `vis` functions, zones and triggers, opening / flythrough / sleigh paths. Lints (`tools/stage_lint.mjs`) gain: start points and the No. 28 door not inside a structure; arch passage free; sleigh corridor (x -31.4..-25.4) free of new roofs above the flight height; flythrough `SHOTS` segments ≥ 0.5 m from any structure; opening camera samples (op4) not inside a structure; lane fronts at `LANE_Z`; terrace on the W grid without overlapping No. 28.

---

## 6. Determinism

### 6.1 The two streams

| Stream | Where it is drawn | Today | Exposure |
|---|---|---|---|
| `textures.js rnd()` (Park-Miller, seed 7) | lane.js (16 sites: timber lean, tenement height, lit windows, pot heights, voussoir shades, textures `shopWindow`, `paintedSign`, `billsTex`, `lodgingTex`, `stainTex`), exterior.js (5: sky, wet streak texture, crack texture, smoke texture), clutter.js (inside `rndRegion('clutter', 3941)`), level.js textures (position independent) | seed after the full build **339365543**; `K_CLUTTER = 3941` | one more window in a lane building shifts every texture built later |
| snow LCG (`snow.js`, seed 1337) | `ridge()`: one draw per `SN.slab` / `SN.drift` (also with `none`), frost and sprite textures | `window.__snowRnd()` = {n, seed} under `?debug` | any sill / drift count change (a window, a door, a longer facade) shifts every later ridge offset in the game |

Stagekit / stagedeco / chunk builders use `hash()` only (position keyed), so chunk-kit facades are exposed only through the snow stream. Brick shading (`shadeBrick`) hashes world x, z: moving a building changes its own brick tone pattern slightly; that is the building's own look, accepted.

### 6.2 Slotted regions

New in phase 0: `snow.js` gets `getSnowSeed()`, `snowRegion(name, K, fn)` (skip-ahead of the LCG, K iterations) and `textures.js` gets `rndSlots(group, table, items, build)` / `snowSlots(...)`:

```js
// table = legacy slots in build order: [{ id, K }] (K = draws of that item with legacy data); items = the data in natural id order
export function rndSlots(group, table, items, build) {
  const s0 = seed, c0 = calls; let at = s0; const byId = new Map(items.map(it => [it.id, it]));
  for (const { id, K } of table) { const it = byId.get(id); seed = at; if (it) build(it); at = skip(at, K); byId.delete(id); }   // a deleted legacy item still advances by its K (tombstone)
  for (const it of byId.values()) { seed = forkSeed(group + ':' + it.id); build(it); }       // new items: their own stream, never the shared one
  seed = at; calls = c0 + table.reduce((a, t) => a + t.K, 0);                                 // = legacy start + K_group
}
```

Each item starts from exactly its legacy seed, whatever the other items did; new items draw from a fork keyed by their id; the stream after the group equals legacy. With legacy data every slot draws exactly K, so the wrap is a no-op (seed parity test). Under `?debug` a slot that drew ≠ K logs, as `rndRegion` does.

### 6.3 Regions and K values

K values are **measured once in phase 0** on base 6ed816f by `detail_loop/rndk_measure.cjs` (debug counters at the region boundaries, `window.__rndK` / `__snowK`) and committed as `src/stage/rndk.json` (`{ "rnd": { group: [[id, K]...] }, "snow": {...} }`). `stage:check` fails when a legacy id has no slot or a slot table changed. Known today: `clutter` K 3941 (stays a plain `rndRegion`); global seed after the build 339365543.

| Group | Stream(s) | Slots (legacy order) | Phase |
|---|---|---|---|
| `ext.ground` | rnd (streak texture), snow (none) | `laneStreet`, streaks | 2 |
| `stage.ground.<chunk>` | snow | each `roadStrip` (kerb drifts), `driftField` | 2 |
| `ext.terrace` | rnd + snow | plots -3, -2, -1, 2, 3, 4, 5, 6, then `row` (plinth, cornice, roof, stacks), `drifts` | 4b |
| `lane.far` | rnd + snow | `bld.lane.b0` … `b8` (includes the timber lean draw before each builder) | 4b |
| `stage.<chunk>` | snow | every facade (sills, cornice, parapet, `driftY` drifts) and every drift override, in chunk build order | 4a |
| `lane.arch` | rnd + snow | `arch` (voussoir shades, stain texture) | 5 |
| `lane.end` | rnd + snow | `deadEnd`, `church` | 5 |
| `stage.<chunk>.struct` | snow | `canopy`, `shelter` (its slab) | 5 |
| decals | none | decals draw nothing (torn bills stay inside `clutter`) | 1 |
| house | none | furniture builders must not draw `rnd()` (lint by type table); textures are created position-independently | 3 |

Known limitation (documented in the README): lazily created shared textures (`goodsMat(goods)` shop windows, lane.js 191) are drawn in the slot of the **first** building that uses that goods kind. Changing building 2's goods can change the painted window of another building with the same goods. Fixing it (pre-creating every goods texture) would change the baseline, so it is a separate, visible commit if wanted.

---

## 7. Performance budget

| Measure | Limit | Base (6ed816f, swiftshader, q=medium) | Rule |
|---|---|---|---|
| Shader programs | **556** in ready / openingStart / play / playViews / pause / roof / inside, plain and `tut` | 556 | no new material type; builders may only use existing material keys / materials; PointLight counts fixed (5 lanterns, pub, arch, 10 interior, candle); no InstancedMesh may reach 0 instances (`minCount`) |
| Draw calls outside | **≤ 450** | max 442 (tut 401) | chunk: a structure may not add a material key to its chunk (lint against the base key set per chunk); lane: one call per material bucket, new materials only from `goods` / warehouse `sign` (each adds a call, counted); decals: each lane / exterior decal mesh is a call today → phase 1 first merges them per material (one commit, calls go down) |
| Draw calls inside | **≤ 400** | 394 (kitchen) | each GLB instance adds its material count; the house file carries `maxFurniture` per model = legacy count; adding one needs a perf run in the PR |
| Triangles | **≤ 500k** | 494k (opening t 40.5); tut 474k | node estimator `tools/stage_tris.mjs` (per kind: windows × cost, shops × cost, …, calibrated in phase 0 against the real counts); `stage:check` warns at +2k per area over base and errors when the projected max > 495k |

Every phase runs `op2_perf.cjs medium` and `op2_perf.cjs medium tut` and reports the three numbers next to the base.

---

## 8. Phases

### 8.0 Order and why interiors are phase 3

0 tooling → 1 decals and signs → 2 roads, kerbs, ground → **3 interiors** → 4a chunk-kit buildings → 4b lane far side and terrace → 5 viaduct, arch, landmarks.

Interiors go third, between the two easy outdoor kinds and the buildings:
- **Difficulty**: furniture is prop-like (a model, a pose, collider boxes), which is the proven pipeline; the models are already Blender GLBs. It is easier than buildings (procedural generators, two rnd streams, snow, decor, budget pressure).
- **Independence**: separate root, file, builder (`level.js`, `models.js`, `child.js`), no outdoor code reads it; it may even run in parallel with phase 2 (different files, different lock).
- **Risk spreading**: it tests the derive machinery (hides, nav nodes, hit boxes, GI rebake) on a small, well-tested scope before the large building phase, and it gets the most gameplay-sensitive scope (Emily) done while the stage code is otherwise quiet.
- Not first: phases 1-2 establish the v3 schema, host frames and the budget lints it reuses.

### 8.1 Shared test list (every phase)

Base = a worktree of the phase's merge base on its own port; run the two dev servers one after the other (shared `node_modules/.vite`, use `--force`). swiftshader, `q=medium`, 0 console errors in every run.

1. `npx vite build`: 0 errors.
2. **Layout equality** `stage_layout_test.cjs --chunks market,stn,alleyN,alleyS,road1,road2,road3,roadEnd --scene lane` (+ `--scene house` from phase 0): **0 unmatched triangles** (1e-4), colliders multiset (1e-6), `stage.lamps` in order, `lampPos` slots, lights in order, interact boxes, hides, covers, spots, stranger, stash, `__snd.rndSeed` equal (339365543 at base), **snow stream `{n, seed}` equal**.
3. Pixel diff (`stage_shots.cjs`, `stage_pixdiff.py`, 4 views per touched area) inside the base-vs-base noise band, only where triangles cannot cover (textures, instanced detail).
4. Programs 556 in every state; `op2_perf.cjs medium` (+ `tut`): outside ≤ 450, inside ≤ 400, tris ≤ 500k, each ≤ base + 0.
5. Behaviour: `drunk_test.mjs`, `tut_train_test.cjs`, `markers_test.cjs` (background run), `op2_t7.cjs` and `tut` (skip == natural end), `stage_patrol_trace.cjs --cmp`, `road_block.cjs` verdicts equal.
6. `npm run stage:check` (check, lint, parity, budget, `export --check` twice for every area), `npm run stage:test`.
7. Other areas' JSON and `.blend` byte-identical unless the phase migrates them (then: the diff is exactly the new arrays + sha).

### 8.2 Phase 0: tooling (no data change)

Build: schema v3 in loader / writer / exporter / bootstrap (empty arrays), `structrules.js` (frames, facade layout, decal poses, derive rules as pure functions), `snowRegion` / `rndSlots` / `snowSlots`, `rndk_measure.cjs` + `src/stage/rndk.json`, `stage_tris.mjs`, per-chunk material key baseline, proxies + parity test, `--scene house` in the layout test, `__snowRnd` in the layout dump, `house.blend` skeleton (shell reference only).
Tests: 8.1 all; plus every slot wrapper in place around the legacy code (no data yet) with seed and snow parity; `rndk.json` regenerated twice → identical; parity test node vs bpy on the current code-owned facades.

### 8.3 Phase 1: decals and signs

Scope 1.1 (+ the lane / exterior decal merge commit first, its own PR commit: triangles equal, calls ≤ base, programs 556).
Tests: 8.1; decal list per host equal to legacy (positions 1e-6, facing, atlas cell / idx); `alley.bend` lamp: same `LS` id, same slot in `stage.lamps`, `lampcode.js` keeps no stage lamp.
Round trip (`stage_roundtrip_test.sh lane|alley|road|station`): lane notice on shop door 2 `u` +0.5 (mesh moved, still on the door plane); a torn bill moved from `face.lane.far` to `face.terrace` (now faces -z, rotation draw unchanged, seed equal); `alley.bend` wall lamp `u` +1 (light point, pool, `lampPos` / flake slot follow; state unchanged); station sign `idx` 0 → 12 (atlas UV changes, no new call); one decal added in a chunk (calls unchanged) and in the lane (calls +0 after the merge); restore, `git status` clean.

### 8.4 Phase 2: roads, kerbs, ground

Scope 1.2. Water rules (4.6) use the code-owned terrace plots until 4b.
Tests: 8.1; `road_block.cjs`; `drawcalls.cjs` ext_lane / ext_far equal; puddle SITES list equal (order and values); kerb / flag instance matrices equal.
Round trip: `roadStrip` road2 `z1` -9 → -11 (kerb drifts and litter follow, snow seed after the chunk equal, road3 strip unchanged); market `breakup` trail point moved 2 m (only the market's breakup decals move); `laneStreet` x1 32 → 30 (kerbs, flags, pools end at 30; lane lantern pools unchanged); a `puddle` moved; restore.

### 8.5 Phase 3: interiors (`house.blend`)

Scope 1.3. `level.js` reads `HOUSE` (new `stagedata.js` export) for furniture boxes, hides, hits, spots, lights, clues; `models.js` `PLACE` is built from `HOUSE.furniture`; `child.js` reads `spots.settee`; nav nodes derived (4.8).
Tests: 8.1 (with `--scene house`: houseRoot meshes + every placed GLB's world matrix); `house_trace.cjs` (new: Emily, scripted noises at 4 spots, 90 s at dt 1/60, pos / state / facing per frame equal to base, max diff 0); hides test (enter / exit pose per hide equal); GI texture bytes equal (`GI.uGi.value.image.data`); inside draw calls per room equal (`op2_perf` inside views); `house_cmp.cjs` screenshots in the band.
Round trip: bookcase 2 +0.5 m z (GLB, collider, fallback box follow; GI equal because it is not a wall); wardrobe +0.6 m z (hide spot / exit follow, entering works, Emily's sight test from the landing still blocked by the closed door); settee 0.3 m x (lying head, blanket, `settee` nav node follow; the code zone "behind the settee" in main.js 697 does not, so the lint warns), stocking 0.4 m z (hit box, `n_stock`, present); nursery light +0.5 m x (GI re-bakes, count 10, programs 556); restore.

### 8.6 Phase 4a: chunk-kit buildings

Scope 1.4 chunk kit, shop decor (4.5), drifts (4.3), market `buildings` migrated to v3 by script, decal hosts rebound from `face.*` to facade ids.
Tests: 8.1 (snow seed per chunk equal); collider multiset; house 2 door interaction box and `houseDoor` equal; title flythrough shot screenshots (`canopy`, `market`, `alley`, `road`, `door`) in the band; per-chunk material keys equal.
Round trip: road1 facade `spacing` 2.6 → 2.2 (more windows, more sills: the chunk's later snow ridges unchanged, seed after the chunk equal; calls unchanged); house 2 door `u` 9.5 → 8.0 (sign, plate, door box, wreath, drift gap follow; the `house2` action fires at the new door); alleyN W block moved 0.5 m west (solid, facade, plate decal, drift override follow); market bldg.S2 `len` -2 (drift override dropped with a warning, rule drift present); restore.

### 8.7 Phase 4b: lane far side and terrace

Scope 1.4 lane kit, terrace plots, pub, roof row, `anchor.ladder28`.
Tests: 8.1 (rnd seed **and** snow seed equal; `__rndK` per slot = table); `drawcalls.cjs` ext_lane / ext_far; ladder take / carry / place / climb (`op2_perf` roof state, programs 556 in `roof`); lane round trip of the areas phase still passes (lantern snap, wall band).
Round trip: lane building b3 `kind` stone → timber (collider, notices on it follow; buildings b4-b8 identical triangle for triangle; global seed after `lane.far` equal); b1 `w` 4.2 → 4.6 with b2..b8 shifted (row lint OK); terrace plot 4 variant 0 → 2; `anchor.ladder28` x 3.3 → 8.5 (hit box, climb axis, stranger2 at x + 1.2 follow; climb reaches the roof); restore.

### 8.8 Phase 5: viaduct, arch, landmarks

Scope 1.5.
Tests: 8.1; arch train (`createArchTrain`) trigger and pass with the player in `ARCH_ZONE` unchanged; `lampPos` slot 5 = `archLamp`; `op2_t7` lane pad; road_block.
Round trip: viaduct road2 segment z1 -10.3 → -12 (girders, piers; blind arches stay on the world 6 m grid; run colliders re-derive, the train still rides `VIA_DECK`); canopy column moved 0.5 m (collider; TUT_START lint passes); church moved 2 m east; restore.

---

## 9. Risks

| # | Risk | Mitigation |
|---|---|---|
| 1 | **Two rnd streams.** A window, door or length change shifts the global `rnd()` (lane / exterior) or the snow LCG (everywhere), and with it every later texture and ridge in the game. | Slotted regions per structure with legacy K tables and tombstones (6.2); seed and snow parity in every test; `?debug` logs per slot. |
| 2 | **Budget headroom is tiny**: 8 calls outside, 6 inside, ~6k triangles. One new material key in a chunk, a new goods kind, or 3 extra decals breaks it. | Per-chunk key lint, decal merge in phase 1, furniture caps, triangle estimator, perf run in every PR. |
| 3 | **Gameplay coupling to structure positions**: tutorial corridors, `road_block` routing, sleigh corridor, opening camera and title shots, roof walk on the terrace, No. 28 / house alignment, lane wall band, train deck. | Frame constants stay code (section 5); lints for every dependent path; No. 28, the arch passage and the road cross-section fixed in this plan. |
| 4 | **Legacy irregularities** (drifts by literal, solids larger than facades, viaduct colliders with margins, pavements longer than facades) force overrides; too many overrides make data opaque. | Overrides are host-relative, listed per item, dropped on resize with a warning; a later optional "normalise" commit (visual change, separate approval) can remove them. |
| 5 | **Blender legibility**: a box does not show what the game builds. | Elevation drawings from the real layout rules (parity tested), GLB instances indoors, optional preview ghosts (Q6). |
| 6 | **Interiors**: Emily's sight / nav / hides, GI, shadows, `bake()` merge, the GLB `back` snap and literal zones in main.js (noise multipliers by distance to the tree / fireplace via `refs`, the "behind the settee" box at 697) are all position-sensitive. | Furniture-tied nav nodes derived, room nodes fixed; trace test at max diff 0; GI bytes compared; shell fixed. |
| 7 | **Order dependence inside builders** (`silDone` silhouette goes to the first qualifying timber shop, lazily created goods textures, `stage.lamps` order, merge order) | Natural id order = legacy order; documented limitations; ordered comparisons in the layout test. |
| 8 | **File migrations**: market v1 → v3, `face.*` → facade id renames, and concurrent edits by the user or Muse. | Scripted migrations under the area lock; never hand-merge a `.blend` (rebuild from JSON); README tells users to pull before structure phases. |
| 9 | **Python layout port drifts** from `structrules.js`. | Parity test in `stage:check`; the game never reads the Python output. |

---

## 10. Open questions (recommendation in bold)

1. Structures in the area files, not a separate file? **Yes** (2.1); interiors in `stage/house.blend`.
2. Make the road cross-section (`ROAD`) editable? **Not in this plan.** Strips are editable in z and dressing only; `ROAD` feeds the dray, sleigh, lints and station. A follow-up can move `ROAD` into `road.json` with `stageconst.js` reading it.
3. Terrace extent and No. 28? **No. 28 and the W grid fixed**; plots editable in variant / pub flag / lit flags, and may be removed or added on free grid slots (row lint).
4. Interior shell (walls, doors, stairs, rooms, windows) in Blender? **No, reference only.** ROOMS, DOOR_DEFS, STAIRS, the nav graph, GI, the voice model and the No. 28 facade holes all depend on it.
5. Nav nodes editable? **Only the furniture-tied ones follow their furniture**; editing the graph is a later step with its own trace tests.
6. Preview ghosts (a GLB of what the game builds, exported per area from a headless browser into a hidden `95_preview` collection)? **Yes, optional tool in phase 0**, generated locally (`npm run stage:preview`), gitignored, never exported.
7. Lane row gaps? **Contiguous row**: overlap is an error, a gap is a warning (the far side would show the dark back block).
8. Arch editable beyond dressing? **No**: `START`, `OPENING_START`, `ARCH_ZONE`, the train trigger and the opening's last shot depend on it.
9. Merge lane / exterior decal meshes per material in phase 1 (fewer calls, identical triangles)? **Yes, first commit of phase 1.**
10. Shop names and sign texts? **Enums of the existing atlases only** (`SIGNS` 16, fascia 10 rows, lane `SIGN_NAMES` 4); a new name is a code change (atlas redraw).
11. Market file to v3? **By script in phase 4a** under `stage-blend:market`; until then it stays v1.
12. Keep legacy drift / collider overrides forever? **Yes until the user asks** for a "normalise" pass (it changes the look slightly).
13. Rotation of structures? **Quarter turns only** (frames and colliders are axis-aligned); decals take their host's facing.
14. Pre-create goods textures to remove the shared-texture limitation (6.3)? **Not in the equality phases**; a separate commit after 4b if the user wants it.
