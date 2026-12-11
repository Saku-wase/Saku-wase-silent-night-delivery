# Blender-managed stage layout, pilot area: the market ruin

Designer: Opus. Status: design only, no `src/` change. Code read at origin/main **8b12974**.
Implementer: one Sonnet pass, in the order of section 9.

## 0. Decisions in one screen

| Topic | Decision |
|---|---|
| Source of truth | `stage/market.blend` (binary, committed, uncompressed). |
| Game-readable file | `src/stage/market.json`: canonical JSON written by `tools/stage_export.py` (bpy). Not glTF. |
| Loading | `import MARKET_JSON from './stage/market.json'` in `src/stagedata.js`. Vite inlines it into `game.js` at build time, so there is no fetch and the single-file / artifact build keeps working. |
| Geometry | Unchanged. The same `P.*` / `D.*` / `facade()` calls, the same `Chunk` material keys and the same merge, now driven by data. Draw calls and programs (556) stay the same. |
| Colliders and covers | Derived in code (`src/stagerules.js`) from the type, the transform and an optional local `col` box. They follow the prop. Rotations snap to 90° steps for the box. |
| Axes | Blender X = three x; Blender Y = −three z; Blender Z = three y. 1 BU = 1 m. Blender rot Z (degrees) = three `ry`. An object's front is Blender −Y (= three +z), as in `tools/blender_models.py`. |
| Angles in JSON | Degrees, 4 decimals. Positions in metres, 4 decimals. |
| Blender for agents | `pip install bpy==<pinned>` in a uv venv. pypi.org and files.pythonhosted.org are allowed. download.blender.org is **blocked** (verified 403), so the official tarball is not an option. The apt package is not recommended. |
| Bootstrap | Legacy constants → `tools/stage_legacy_to_json.mjs` → `market.json` → `tools/stage_bootstrap.py` → `market.blend` → `tools/stage_export.py` → a byte-identical `market.json`. |

---

## 1. Inventory: every placement in the area that becomes data

All line numbers refer to origin/main 8b12974. Coordinates use three.js world metres (x east, z south). "Solid" is `c.solid(x0, z0, x1, z1, y1)`, which becomes the collider `{x0,x1,z0,z1,y0:0,y1}`. Angles in the JSON column are degrees.

### 1.1 Module constants (`src/stage.js`)

| Line | Name | Current value | Becomes |
|---|---|---|---|
| 9 | `TUT_START` | `{x:-30, z:-79, yaw:3π/4}` | `npc.tutStart {x:-30,z:-79,yaw:135}`. Blender: `npc.tut_start`, rotZ −45°. |
| 12 | `BARROW` | `{x:-40, z:-72, hx:0.75, hz:0.5, h:1.2}` | `tutorial.barrow` with `col [-0.75,0.75,-0.5,0.5,1.2]`. |
| 13 | `BARREL` | `{x:-56.0, z:-30.5, r:0.52}` (alley, outside the rectangle but part of the tutorial cover list) | `tutorial.barrel {r:0.52,h:1.5}`. |
| 18 | `DRUNK_WANDER` | `pts [[-57,-66],[-49,-66],[-49,-61],[-57,-61]]`, `speed 0.9`, `pause 2.4`, `half/range = VIEW` | `npc.drunkWander`. Blender: closed poly curve `path.drunk_wander`. `half` and `range` stay in code (`drunkview.js VIEW`). |
| 19 | `DRUNK_POST` | `{x:-53, z:-65, h:π}`. **Unused at runtime**: imported by tutorial.js L8, never read; the drunk spawns at `pts[0]` (tutorial.js L169). | `npc.drunkPost {h:180}`. Kept as data, no behaviour change. |
| 20 | `CZ0, CZ1` | −54.8, −54.0 | Implicit: the cover-line items sit at z −54.4 with a local depth of ±0.4. |
| 21-32 | `MARKET_COVERS` k1..k10 | See 1.3 | Props with `cover:true`. `MARKET_COVERS` is still exported, but derived. |

### 1.2 Buildings (`src/stage.js` L130-147)

| id | Facade call (L) | Frame origin, normal | len, H | Solid (L147) | JSON |
|---|---|---|---|---|---|
| bldg.N | L143 | (−72,−81), (0,1) faces S | 36, 12.5 | (−90,−97,−34.5,−81) | `x0 -90 x1 -34.5 z0 -97 z1 -81 h 12.5 front S u0 18 len 36` |
| bldg.W | L144 | (−72,−52), (1,0) faces E | 29, 13 | (−90,−81,−72,−52) | `… front E u0 0 len 29` |
| bldg.S1 | L145 | (−57,−52), (0,−1) faces N | 15, 12 | (−90,−52,−57,−50) | `… front N u0 0 len 15` |
| bldg.S2 | L146 | (−34.5,−52), (0,−1) faces N | 18.5, 12 | (−53,−52,−34.5,−50) | `… front N u0 0 len 18.5` |

The style data moves into the JSON verbatim:
- `style`: brick, seed, tone, lit, boards, chimneys, driftY. N: dkbrick/11/0.9/0.22/0.35/3/driftY 0. W: dkbrick/12/0.8/0.18/0.4/3. S1: dkbrick/13/0.85/0.25/0.3/2. S2: brick/14/0.8/0.22/0.3/2.
- `shops`: `SHOP.N/W/S1/S2`, L131-134, with colours written as `"#rrggbb"`.
- `pipes`: N [12.5,21.5,28.2], W [10.2,17.8], S1 [7.2], S2 [9.2].
- `extra`: S1 and S2 `{steps:false, pool:0.5}`.

`DOORC` (L136) and the `front()` helper (L137-142) stay in code.

### 1.3 Props (`src/stage.js` L149-178), with ids for the bootstrap

The `col` value is the local collider box `[lx0,lx1,lz0,lz1,h]` in the object frame, worked out from the legacy solid by the quarter-turn rule of section 4.3. "def" means the type default reproduces the legacy collider exactly. "—" means no collider.

| id | type | L | x, z, ry° | params | legacy solid → col |
|---|---|---|---|---|---|
| prop.stall.p01 | stall | 149/150 | −66, −78.6, 0 | broken, lanterns [0.5], snowRing | (−67.2,−79.3,−64.8,−77.8,1.2) → [−1.2,1.2,−0.7,0.8,1.2] |
| prop.stall.p02 | stall | 149/150 | −60, −78.8, 0 | cloth #3a4a3a, lanterns [0.5], snowRing | (−61.2,−79.5,−58.8,−78.0,1.2) → [−1.2,1.2,−0.7,0.8,1.2] |
| prop.stall.p03 | stall | 149/150 | −70.2, −66, 90 | broken, lanterns [0.5], snowRing | (−71,−67.2,−69.4,−64.8,1.2) → [−1.2,1.2,−0.8,0.8,1.2] |
| prop.stall.p04 | stall | 166 | −53.2, −78.7, 0 | stripes #8a2a22 #c8b890, goods #6a3a22 #4a5a2a #8a6a3a, lanterns [−0.75,0.75], snowRing | (−54.4,−79.3,−52.0,−77.9,1.2) → [−1.2,1.2,−0.6,0.8,1.2] |
| prop.stall.p05 | stall | 167 | −43, −78.8, 0 | stripes #20405a #c8c0a0, goods #8a3a22 #6a4a2a, lanterns [−0.75,0.75], snowRing | (−44.2,−79.4,−41.8,−78.0,1.2) → [−1.2,1.2,−0.6,0.8,1.2] |
| prop.stall.p06 | stall | 168 | −70.3, −60, 90 | stripes #2a5a3a #c8b890, goods #4a5a2a #8a3a22, lanterns [−0.75,0.75], snowRing | (−71.1,−61.2,−69.5,−58.8,1.2) → [−1.2,1.2,−0.8,0.8,1.2] |
| prop.stall.p07 | stall | 169 | −36.2, −66, −90 | broken, snowRing | (−37.0,−67.2,−35.4,−64.8,1.2) → [−1.2,1.2,−0.8,0.8,1.2] |
| prop.cart.c01 | cart | 159 | −68, −57, 28.6479 (0.5 rad) | — | (−69,−58.2,−66.2,−55.8,1) → [−1,1.8,−1.2,1.2,1] |
| prop.cart.c02 | cart | 170 | −62.5, −61.5, 126.0507 (2.2 rad; snaps to 90° for the box) | snowRing | (−63.6,−62.6,−61.4,−60.4,1) → [−1.1,1.1,−1.1,1.1,1] |
| prop.crate.d01 | crate | 158 | −57.9, −52.7, 11.4592 | s 0.5 ("the drunk's crate") | (−58.2,−53.0,−57.6,−52.4,0.5) → [−0.3,0.3,−0.3,0.3,0.5] |
| prop.chestnut.01 | chestnut | 163/164 | −52, −67, 0 | — | (−52.4,−67.4,−51.6,−66.6,1) → def |
| prop.hay.01 | hay | 171 | −46, −70.6, 0 | (4 bales, internal layout in code) | (−46.5,−71,−44.7,−70.2,0.8) → [−0.5,1.3,−0.4,0.4,0.8] |
| prop.planks.01 | planks | 180 | −48, −68, 0 | (5 planks, internal layout in code) | — (`col:false`) |
| prop.post.01 | post | 173 | −62, −70, 0 | h 4.5, r 0.06 | (±0.1, 4.5) → def |
| prop.post.02 | post | 173 | −45.8, −64.4, 0 | h 4.5, r 0.06 | def |

Clusters: one collider, several parts. The parent sits at the collider centre and the parts are its children. In the JSON the parts are written in world coordinates.

| id | L | parent x, z | col | parts (type x z ry° params) |
|---|---|---|---|---|
| prop.cluster.cl01 | 160 | −70.25, −72.8 | [−0.65,0.65,−0.9,0.9,1.2] | crate −70.3 −73 11.4592 s.7; crate −70.2 −72.2 28.6479 s.55; crate −70.2 −73.1 5.7296 s.5 y.65 |
| prop.cluster.cl02 | 161 | −36.4, −56.9 | [−1,1,−1.1,1.1,1.2] | crate −36.4 −57.6 17.1887 s.65; crate −36.9 −56.8 −11.4592 s.5; barrel −36.0 −56.2 |
| prop.cluster.cl03 | 162 | −69.35, −77.3 | [−0.95,0.95,−0.9,0.9,1] | barrel −69.6 −77.5; barrel −68.9 −77.0 hex #3a2c1c; sack −68.4 −77.9 |
| prop.cluster.cl04 | 172 | −57, −71.7 | [−1,1,−0.9,0.9,1] | crate −57.4 −71.6 22.9183 s.6; crate −56.8 −72.1 −17.1887 s.5; barrel −56.4 −71.3 hex #3a2c1c |
| prop.cluster.cl05 | 178 | −46.1, −78.5 | [−1.1,1.1,−0.7,0.7,1] | barrel −46.5 −78.4 hex #4a3420; barrel −45.6 −78.6 |
| prop.cluster.cl06 | 177 | −38.2, −78.55 | `false` | sack −39 −78.7 #6a5a3a; sack −38.6 −78.4 #7a6a4a; sack −38.2 −78.7 #5a4a30; sack −37.8 −78.4 #6a5a3a; sack −37.4 −78.7 #7a6a4a |

The cover line (L21-32 built by L151-157). Every item has `cover:true` and z −54.4. Stalls use col [−1.2,1.2,−0.4,0.4,1.05]. Crate stacks and the cart use col [−0.8,0.8,−0.4,0.4,h] with h = 1.1 for crates and 1.2 for the cart.

| id | x | type / kind | params or parts |
|---|---|---|---|
| prop.stall.k1 | −36.8 | stall | cloth #6a3a2a |
| prop.cluster.k2 | −38.8 | cluster / crates | crate −39.2 2.8648 s.8; crate −38.4 −3.4377 s.8; crate −38.8 17.1887 s.6 y.72 hex #5a4630 |
| prop.stall.k3 | −40.8 | stall | cloth #5a4a2a |
| prop.cluster.k4 | −42.8 | cluster / cart | cart −42.8 180; crate −43.1 11.4592 s.55 y.75 hex #5a4630; crate −42.5 −17.1887 s.5 y.75 hex #6a5438 |
| prop.stall.k5 | −44.8 | stall | broken, cloth #3a4a3a |
| prop.stall.k6 | −48.2 | stall | cloth #5a4a2a (the gap x −47..−46 lies between k6 and k5) |
| prop.cluster.k7 | −50.2 | cluster / crates | crate −50.6 17.1887 s.8; crate −49.8 −20.6265 s.8; crate −50.2 17.1887 s.6 y.72 hex #5a4630 |
| prop.stall.k8 | −52.2 | stall | broken, cloth #3a4a3a |
| prop.cluster.k9 | −54.2 | cluster / crates | crate −54.6 22.9183 s.8; crate −53.8 −27.502 s.8; crate −54.2 17.1887 s.6 y.72 hex #5a4630 |
| prop.stall.k10 | −56.2 | stall | cloth #6a3a2a |

(The crate angles come from `0.05·i`, `−0.06·i` and `0.3`, and the stall flags from `i%3`, with i the array index. They are written out explicitly so the code no longer depends on the index.)

### 1.4 Lamps, strings and derived lanterns

| id | L | Value |
|---|---|---|
| lamp.01..04 | 191 | (−38.2,−66.5, pool 7); (−67,−75, pool 6); (−52.6,−53.4, pool 6); (−60,−68, lit false). The collider is the type default ±0.12, h 3, exactly as `lampAt` L48. The light pool stays `stage.lamps`. |
| str.festoon.01..04 | 174 | a→b (y, n, sag): (−62,−70)→(−71.8,−66) 4.4 4 .45; (−62,−70)→(−45.8,−64.4) 4.4 8 .7; (−45.8,−64.4)→(−45.0,−52.4) 4.2 5 .5; (−45.8,−64.4)→(−45.0,−80.6) 4.4 8 .8 |
| str.lanterns.01..05 | 185 | for x in [−68,−61,−52,−44.5,−38], i=0..4: a (x, 7.2, −80.9), b (x+(i odd ? .8 : −.8), 7.2, −52.1), n 4, sag 2.3/2.5/2.7/2.3/2.5, bunting T/F/T/F/T |
| stall lanterns | 182-184 | **Derived** from the stall param `lanterns` (list of local lx) and the stall's x, z, ry. Not separate objects. |
| groundBreakup `stalls` | 187 | **Derived**: [x,z] of every prop with `snowRing` (p01-p07, c02), in JSON order. |

### 1.5 Tutorial and NPC code (`src/tutorial.js`, `src/streetnpc.js`)

| File:L | What | Treatment |
|---|---|---|
| tutorial.js 8 | imports TUT_START, MARKET_COVERS, DRUNK_POST, DRUNK_WANDER, BARROW, BARREL from stage.js | Same names, now derived from the data. |
| tutorial.js 20-21 | local BARROW / BARREL copies | Keep. They read the derived exports. |
| tutorial.js 24 | `SPOT[1]` = TUT_START | Follows automatically. |
| tutorial.js 25-27, 29 | SPOT 2 (ALLEY_X, −50.4), SPOT 3 (MOUTH), ALLEY_IN_Z −49.2 | Alley/road. **Stay in code** (phase 2). |
| tutorial.js 39-44 | barrow and barrel placement; `covers` = [barrow, ...MARKET_COVERS, barrel]; `colls` = first and last cover | Barrow: add `rotation.y`. Covers built from the derived boxes (section 4.4). |
| tutorial.js 47, 50 | barrel hit box 1.1×1.6×1.1 at the barrel; exit +0.15/+1.6; yaw −3π/4 | Stays relative to BARREL (follows it). |
| tutorial.js 100 | wander uses `W.speed`, `W.pause`, `W.pts` | Follows the data. |
| tutorial.js 167 | constable spawn (ALLEY_X, −14.2), patrol limits −46, bend z −11 → x −37.5 | Alley. **Stays in code** (phase 2). |
| tutorial.js 169 | drunk spawns at `pts[0]` | Follows the data (the first curve point). |
| tutorial.js 222-223, 264, 276 | show/hide and step trigger boxes | **Stay in code** (they are zones, not placements). |
| streetnpc.js 154, 169 | `buildBarrow`, `buildBarrel` geometry only (no positions) | Unchanged. |

### 1.6 Stays in code for this pilot (listed so nobody hunts for it)

L122-128 ground plane, flag aprons, puddles, cobble patches. L175 litter. L176 and L193 snow drifts. L186-189 `KEEP` corridor, groundBreakup `walls/ruts/trails`, clutter. Chunk `vis` (L121). Everything in the station chunk, including lamp (−33.8,−62). Phase 2 can attach these to buildings and props.

---

## 2. Blender scene convention (`stage/market.blend`)

### 2.1 Collections

```
Scene Collection
└─ market
   ├─ 10_buildings     bldg.N  bldg.W  bldg.S1  bldg.S2
   ├─ 20_props         prop.stall.p01 … prop.cluster.cl06 (+ cluster parts as children)
   ├─ 21_coverline     prop.stall.k1 … prop.stall.k10 / prop.cluster.k2 …   (cover:true)
   ├─ 23_lamps         lamp.01 … lamp.04
   ├─ 30_strings       str.festoon.01…04, str.lanterns.01…05   (2-point POLY curves)
   ├─ 40_npc           npc.tut_start  npc.drunk_post  path.drunk_wander
   ├─ 50_tutorial      tut.barrow  tut.barrel
   └─ 90_reference     ref.ground ref.road ref.alley ref.corridor ref.bounds  (hide_select, ignored by export)
```

The exporter walks every collection under `market` except names starting with `9`. Collection membership is only for organisation; the meaning comes from the `type` property.

### 2.2 Naming and custom properties

- The name is `<kind>.<type>.<tag>`. The name is the JSON `id`. **Required fixed names:** `tut.barrow`, `tut.barrel`, `npc.tut_start`, `npc.drunk_post` and `path.drunk_wander`. The exporter fails if any is missing. Any other name only has to be unique; Blender's `.001` suffix is fine. The exporter warns when the type segment of a name differs from `type`.
- `type` (string, required) decides everything else. Allowed values: `building stall cart crate barrel sack post chestnut hay planks cluster lamp festoon lanternString barrow hideBarrel npcStart npcPost path`.
- The optional params live as plain custom properties on the object (Object Properties → Custom Properties). Unknown keys are an **error**.

| type | params (default) |
|---|---|
| stall | `w` 2.4, `broken` false, `cloth` "#5a3a2a", `stripes` "#a #b", `goods` "#a #b …", `lanterns` float[] [], `snowRing` false |
| cart | `hex` "#5a4632", `snowRing` |
| crate | `s` 0.6, `hex` "#6a5438" (the height comes from location Z = y0) |
| barrel | `h` 0.9, `hex` "#4a3420", `tilt` 0 |
| sack | `hex` "#6a5a3a", `s` 1 |
| post | `h` 4.5, `r` 0.05 |
| lamp | `pool` 7, `lit` true, `h` 3.2 |
| festoon | `n` 5, `sag` 0.5 (y = the curve points' Z) |
| lanternString | `n` 8, `sag` 1.4, `bunting` false |
| cluster | `kind` ("crates", "cart", "") |
| building | `u0` 0, `len` 0 (= to the end of the face), `style_json`, `shops_json`, `pipes` float[], `extra_json` |
| path | `speed`, `pause` |
| hideBarrel | `r` 0.52, `h` 1.5 |
| chestnut, hay, planks, barrow, npcStart, npcPost | none |

Common to all props: `col` float[5] (local collider override) **or** `col` = 0 (no collider), and `cover` bool. Colours are `"#rrggbb"` strings, and lists of colours are space separated.

`seed` / `variant` are not needed in this pilot: every procedural variation that depended on an array index (`i%3`, `0.05*i`) is written out as explicit params (1.3). Phase 2 can add `seed` for groundBreakup.

### 2.3 Proxy meshes (what the user sees and moves)

- Props, lamps, NPC markers and buildings are **mesh objects with a proxy mesh**, not empties. A proxy is the visual bounding shape of the prop, so the user sees the real size. The mesh datablock is shared per (type, size key), for example `px.stall.w2.4`, so Shift+D gives a correct proxy.
- **Local frame.** The proxy is built in Blender local axes, where local −Y is the front (three +z, the stall counter front, the drunk's facing direction). Every proxy has a small wedge (0.15 m) on its −Y face so the facing is visible.
- **Sizes** (X × Y × Z, m):

  | Proxy | Size |
  |---|---|
  | stall | w × 0.8 × 1.05 counter, plus a 0.06 × 0.06 × 2.3 back post at each end |
  | cart | body 1.4 × 0.92 × 0.8 (Z 0.34-0.8), shafts X 0.7…2.0 |
  | crate | s × s × 0.9 s, at Z = y0 |
  | barrel | 8-sided cylinder r 0.37, height h |
  | sack | 0.52 × 0.44 × 0.34 |
  | post | 5-sided r × h |
  | lamp | r 0.075 × 3.2 post, plus a 0.22 box lantern |
  | chestnut | 1.0 × 0.68 × 1.0 |
  | hay | X −0.4…1.2 × 0.5 × 0.8 |
  | planks | X 0…2.0 × Y 0…−1.2 × 0.1 |
  | barrow | 1.5 × 1.0 × 1.2 + shafts to X 2.1 |
  | hideBarrel | cylinder r × h |
  | npc markers | 0.5 × 0.3 × 1.75 with a nose |

- **Cluster parent.** A mesh in `display_type='WIRE'` that is the `col` box (or the union of its parts when `col` is absent). Parts are its children (`obj.parent`), each with its own proxy. Moving or rotating the parent carries the parts and the collider.
- **Buildings.** A box mesh of the footprint × h, origin at the footprint centre at ground level. The front face (local −Y) uses material slot 1, `front` (red); all other faces use `wall` (grey). Use materials, not extra geometry, so the bbox stays the footprint.
- **Viewport colour by type** (`obj.color` + Solid shading "Object"): stalls brown, crates and barrels tan, cover-line items orange, lamps yellow, tutorial purple, NPC green, buildings grey.
- **Stale proxies.** When a param such as `w` or `s` changes, the proxy goes stale until the next export with `--save`, or until the export is run from the GUI. Both rebuild proxies (2.6).

### 2.4 Paths and string lights: curves

- `path.drunk_wander`: a curve with one POLY spline, `use_cyclic_u=True`, points at Z=0, in walk order. Point 0 is the spawn point. Custom props `speed` 0.9, `pause` 2.4. The user edits it with Tab and G; E adds a point.
- Strings: one POLY spline with exactly 2 points. Festoons have both points at Z = y. Lantern strings have Z = y0 and y1.
- Curves are preferred over chains of empties: one object, native point editing, and the order is explicit.

### 2.5 Axis and unit conversion (the only place it happens is `tools/stage_export.py` / `stage_bootstrap.py`)

```
three.x = B.X          three.y = B.Z          three.z = -B.Y
ry (deg, three rotateY)  = degrees(B.rot_z)    # same sense: verified with the stagekit wp() mapping
prop/building front      = local -Y (B)        = local +z (three)
drunk h (atan2(dx,dz))   = ry                  # h=180 -> faces north (three -z)
player yaw (faces -z at 0) = ry + 180          # TUT_START yaw 135  <->  B.rot_z = -45
```

- Scene units are Metric with scale_length 1.0.
- Props: rotation X and Y must be 0 (|·| < 0.01°) and scale must be 1 (±1e-4). Anything else is an export error; the error message tells the user to change `w` or `s` instead.
- Buildings: scale is allowed, and so is Edit-mode resizing. rot_z must be a multiple of 90° (±0.01°). The footprint is the world bbox of the evaluated vertices.

### 2.6 Embedded run script

The bootstrap writes a Text datablock `stage_export_run.py` containing:

```python
import bpy, runpy
runpy.run_path(bpy.path.abspath('//../tools/stage_export.py'), run_name='__main__')
```

Running it from the Scripting tab rebuilds stale proxies, saves the .blend, then exports. Manual "Run Script" works with auto-run disabled.

---

## 3. Export format

### 3.1 Why JSON and not glTF extras

- `buildStage()` is synchronous. glTF would need an async GLTFLoader, a fetch from `public/`, and the base64 fallback (`make_json.sh`) for the artifact build.
- glTF extras need exporter flags. Floats come out in float32 noise, and the node order is the exporter's.
- JSON is diffable in a PR, so reviewers (and Ono) see "stall p02 moved 1.5 m". It is tiny (about 15 KB) and Vite inlines it.

### 3.2 Files

| Path | Role |
|---|---|
| `stage/market.blend` | Source of truth. `.gitattributes`: `stage/*.blend binary`. `.gitignore`: `*.blend1`, `*.blend@`. |
| `src/stage/market.json` | Generated; committed; imported by `src/stagedata.js`. |
| `src/stagerules.js` | Pure functions (no THREE, no DOM): type defaults, `worldBox`, `deriveMarket(json)`. |
| `src/stagedata.js` | `import J from './stage/market.json'; export const MARKET = deriveMarket(J);` |

### 3.3 Exact schema (v1)

```jsonc
{
  "version": 1,
  "area": "market",
  "source": { "blend": "stage/market.blend", "sha256": "<64 hex of the .blend bytes at export>" },
  "bounds": { "x0": -72, "x1": -34.5, "z0": -81, "z1": -52 },          // lint only
  "buildings": [
    { "id": "bldg.N", "x0": -90, "x1": -34.5, "z0": -97, "z1": -81, "h": 12.5,
      "front": "S", "u0": 18, "len": 36,                               // front: S|E|N|W = facing direction (S = +z)
      "style": { "boards": 0.35, "brick": "dkbrick", "chimneys": 3, "driftY": 0, "lit": 0.22, "seed": 11, "tone": 0.9 },
      "shops": [ { "u": 8, "side": 1, "name": 0, "awn": ["#2a5a3a", "#c8c0a0"], "lit": 1 }, … ],
      "pipes": [12.5, 21.5, 28.2], "extra": {} }
  ],
  "props": [
    { "id": "prop.stall.p01", "type": "stall", "x": -66, "y": 0, "z": -78.6, "ry": 0,
      "p": { "broken": true, "lanterns": [0.5], "snowRing": true }, "col": [-1.2, 1.2, -0.7, 0.8, 1.2] },
    { "id": "prop.stall.k1", "type": "stall", "x": -36.8, "y": 0, "z": -54.4, "ry": 0,
      "p": { "cloth": "#6a3a2a" }, "col": [-1.2, 1.2, -0.4, 0.4, 1.05], "cover": true },
    { "id": "prop.cluster.k2", "type": "cluster", "x": -38.8, "y": 0, "z": -54.4, "ry": 0,
      "p": { "kind": "crates" }, "col": [-0.8, 0.8, -0.4, 0.4, 1.1], "cover": true,
      "parts": [ { "type": "crate", "x": -39.2, "y": 0, "z": -54.4, "ry": 2.8648, "p": { "s": 0.8 } }, … ] },
    { "id": "prop.planks.01", "type": "planks", "x": -48, "y": 0, "z": -68, "ry": 0, "p": {}, "col": false }
  ],
  "lamps":   [ { "id": "lamp.01", "x": -38.2, "z": -66.5, "p": { "pool": 7 } }, … ],
  "strings": [ { "id": "str.festoon.01", "type": "festoon", "a": [-62, 4.4, -70], "b": [-71.8, 4.4, -66], "p": { "n": 4, "sag": 0.45 } }, … ],
  "tutorial": {
    "barrow": { "id": "tut.barrow", "x": -40, "z": -72, "ry": 0, "col": [-0.75, 0.75, -0.5, 0.5, 1.2] },
    "barrel": { "id": "tut.barrel", "x": -56, "z": -30.5, "r": 0.52, "h": 1.5 }
  },
  "npc": {
    "tutStart":    { "x": -30, "z": -79, "yaw": 135 },
    "drunkPost":   { "x": -53, "z": -65, "h": 180 },
    "drunkWander": { "pts": [[-57, -66], [-49, -66], [-49, -61], [-57, -61]], "speed": 0.9, "pause": 2.4 }
  }
}
```

Rules:
- `col` is absent (use the type default), `false` (no collider), or 5 numbers.
- `cover` is omitted when false.
- `p` holds only non-default params.
- Cluster `parts` are in **world** coordinates (the exporter uses `matrix_world`). Parts carry no `col` and no `cover`.

### 3.4 Canonical writer (`tools/stage_json.py`, pure Python, shared by export and bootstrap tests)

- Numbers: `v = round(v, 4)`, and `-0.0` becomes `0`. A value that is integral is written as an int (`-66`, not `-66.0`); anything else uses `repr(v)`. Angles are normalised to (−180, 180].
- Key order: a fixed list per object, `id type x y z ry p col cover parts` (buildings: `id x0 x1 z0 z1 h front u0 len style shops pipes extra`). Keys inside `p`, `style` and `extra` are alphabetical. Shop keys follow the order `u side name awn lit`.
- Arrays are sorted by natural sort of `id`: `buildings`, `props`, `lamps`, `strings`. `parts` are sorted by (x, z, y, type). Path points keep curve order.
- Layout: top-level keys one per line; each array element on one line (`", "` / `": "` separators); a final newline. One prop per line gives readable PR diffs.
- No timestamps, no Blender version, no absolute paths. `source.sha256` is the only field that changes when the .blend is merely re-saved.
- `python3 tools/stage_json.py --canon FILE` rewrites a file canonically (used in bootstrap step 1).

---

## 4. Game side

### 4.1 `src/stagerules.js` (new, pure)

```js
export const R = d => d * Math.PI / 180;
export const hex = h => typeof h === 'string' ? parseInt(h.slice(1), 16) : h;
const r6 = v => Math.round(v * 1e6) / 1e6;
export const quarter = ry => ((Math.round(ry / 90) % 4) + 4) % 4;
// local box [lx0,lx1,lz0,lz1,h] -> world AABB, rotated by the nearest quarter turn of ry (stagekit wp(): wx = x + lx*c + lz*s, wz = z - lx*s + lz*c)
export function worldBox(x, z, ry, b) {
  const q = quarter(ry), c = [1, 0, -1, 0][q], s = [0, 1, 0, -1][q], xs = [], zs = [];
  for (const lx of [b[0], b[1]]) for (const lz of [b[2], b[3]]) { xs.push(x + lx * c + lz * s); zs.push(z - lx * s + lz * c); }
  return { x0: r6(Math.min(...xs)), x1: r6(Math.max(...xs)), z0: r6(Math.min(...zs)), z1: r6(Math.max(...zs)), y0: 0, y1: b[4] };
}
export const TYPES = {          // default local collider (null = none); p = params with defaults applied, it = item
  stall:    p => [-p.w / 2, p.w / 2, -0.7, 0.8, 1.2],
  cart:     () => [-0.8, 2.0, -0.55, 0.55, 1.0],
  crate:    (p, it) => [-p.s / 2, p.s / 2, -p.s / 2, p.s / 2, (it.y || 0) + 0.9 * p.s],
  barrel:   p => [-0.37, 0.37, -0.37, 0.37, p.h],
  sack:     () => null,
  post:     p => [-(p.r + 0.04), p.r + 0.04, -(p.r + 0.04), p.r + 0.04, p.h],
  lamp:     () => [-0.12, 0.12, -0.12, 0.12, 3],
  chestnut: () => [-0.4, 0.4, -0.4, 0.4, 1],
  hay:      () => [-0.5, 1.3, -0.4, 0.4, 0.8],
  planks:   () => null,
  barrow:   () => [-0.75, 0.75, -0.5, 0.5, 1.2],
  cluster:  (p, it) => unionOfParts(it),   // local AABB (quarter-turn) of the parts' own default boxes; null if every part has none
};
export const DEFAULTS = { stall: { w: 2.4 }, crate: { s: 0.6, hex: '#6a5438' }, barrel: { h: 0.9, hex: '#4a3420', tilt: 0 }, sack: { hex: '#6a5a3a', s: 1 }, post: { h: 4.5, r: 0.05 }, lamp: { pool: 7, lit: true, h: 3.2 }, cart: { hex: '#5a4632' }, festoon: { n: 5, sag: 0.5 }, lanternString: { n: 8, sag: 1.4, bunting: false } };
export function colliderOf(it) { if (it.col === false) return null; const p = { ...(DEFAULTS[it.type] || {}), ...(it.p || {}) }; const b = it.col || TYPES[it.type](p, it); return b ? worldBox(it.x, it.z, it.ry || 0, b) : null; }
export function deriveMarket(J) { … }   // returns the object below
```

`deriveMarket(J)` returns:

```
{ buildings: [{...b, ox, oz, nx, nz, len, collider}],      // frame origin computed below
  props, lamps, strings, tutorial, npc,                      // J copies with colours converted by hex() at use sites
  propColliders: [...],                                      // one per prop with a collider, JSON order
  lampColliders: [...],
  covers: [{ id: last id segment, kind, x0,x1,z0,z1, h, full:false }],   // props with cover:true
  snowRing: [[x,z], ...],
  TUT_START: { x, z, yaw: R(yaw) },
  DRUNK_POST: { x, z, h: R(h) },  DRUNK_WANDER: { pts, speed, pause },
  BARROW: { x, z, ry: R(ry), hx, hz, h, box }, BARREL: { x, z, r, h } }
```

`kind` comes from the prop: `type` for a stall, `p.kind` for a cluster.

**Building frame.** For a building with footprint x0..z1:
- normal n: S (0,1), E (1,0), N (0,−1), W (−1,0); u = (nz, −nx).
- face line: S z=z1, N z=z0, E x=x1, W x=x0.
- L = face length; face centre C; origin = C − u·L/2 + u·u0; len = `b.len || L − u0`.
- Collider: `{x0,x1,z0,z1,y0:0,y1:30}`, the same as `c.solid` (y1 30 keeps it out of `inBox`).

This reproduces all four legacy frames (checked: N origin −72, W −52, S1 −57, S2 −34.5).

### 4.2 `src/stage.js` changes (market block L119-195 and constants L9-32)

Constants:

```js
import { MARKET as MK } from './stagedata.js';
export const TUT_START = MK.TUT_START;
export const BARROW = MK.BARROW, BARREL = MK.BARREL;
export const DRUNK_WANDER = { ...MK.DRUNK_WANDER, half: VIEW.half, range: VIEW.range };
export const DRUNK_POST = { ...MK.DRUNK_POST, half: DRUNK_WANDER.half, range: DRUNK_WANDER.range };
export const MARKET_COVERS = MK.covers;   // same shape as before: {id, kind, x0, x1, z0, z1, h}
```

ROAD, DRAY, MOUTH, WATCH, ARCH_X, HOUSE2 and ALLEY_X are unchanged.

The market block keeps L121-128 and L130-142 (`SHOP` goes; `front()` stays). After that, the **phase order is mandatory**, because `D.groundBreakup`/`D.clutter` read `c.colliders` through `inBox`, and in the legacy code the lamp colliders were pushed *after* clutter:

1. **Buildings**: for each `b`, `front(Frame(c, b.ox, b.oz, b.nx, b.nz), b.id, b.len, b.h, styleWithHex(b.style), shopsWithHex(b.shops), b.pipes, b.style.seed, b.extra)`. Then push every building collider (all 4 solids, as L147).
2. **Props**: for each `it` in `MK.props`, call `buildProp(c, it)`, then `if (col) c.colliders.push(col)`. `buildProp` switches on the type and calls exactly the legacy functions with `ry` in radians (`R(it.ry)`) and `hex()` colours:
   - stall → `P.stall(c,x,z,ry,{w,broken,cloth,stripes,goods})`
   - cart → `P.cart(c,x,z,ry,hex)`
   - crate → `P.crate(c,x,z,s,ry,y,hex)`
   - barrel → `P.barrel(c,x,z,h,hex,tilt)`
   - sack → `P.sack(c,x,z,hex,s)`
   - post → `P.post(c,x,z,h,r)`
   - chestnut → `D.chestnutStand(c,x,z)` (warn once if ry ≠ 0)
   - hay → the L171 loop with `g.rotateY(0.15*k + ry)` and its offset rotated by ry about (x,z)
   - planks → the L180 loop, likewise
   - cluster → `buildProp` for each part (parts never push colliders)
3. **Decor in code**: L174's festoons and L185's lantern strings from `MK.strings`; L175 litter; L176 drifts; stall lanterns from each stall's `p.lanterns` via the existing `stallLamp`; `D.groundBreakup` with `stalls: MK.snowRing` (other params unchanged); `D.clutter`.
4. **Lamps**: for each `MK.lamps`, `lampAt(c, x, z, {pool, lit, h})`. `lampAt` already pushes its ±0.12 collider and the `lamps` light point.
5. L193 drifts, then `done(c)`.

Draw calls and programs: every prop still goes through `Chunk.put` into the same keys (`vc`, `lampG`, `add`, `sign`, …), so the merged mesh set of `market` is identical. No material or program is added. `buildProp` must not create materials; new types in phase 2 must reuse existing keys. Triangle counts only change when the user adds props.

### 4.3 How colliders and covers derive (summary of the rule)

- **Collider** = `worldBox(x, z, ry, col ?? TYPES[type](params))`, which is the local box turned by the nearest quarter turn of `ry` and translated. Colliders stay AABBs, as the player physics and `inBox` need. A prop at 30° keeps the 0° box, and a prop at 60° gets the 90° box. This is the documented approximation; widen `col` if needed.
- **Legacy hand-tuned solids** are kept exactly through per-object `col` (computed once in bootstrap step 1 with the inverse of the same rule).
- **Cover** (`drunkSees` line blocking) = the same world box as the collider, with `h` = box height, `full:false`. Only props with `cover:true` are covers. `tut.barrel` is `full:true`.

### 4.4 `src/tutorial.js` changes (minimal)

- L40: add `barrow.group.rotation.y = BARROW.ry;`.
- L41: the barrow cover is `{ ...BARROW.box (x0,x1,z0,z1), full:false }` instead of `BARROW.x ± hx`.
- L42-44: unchanged (they already map `MARKET_COVERS` and BARREL; `colls` keeps first/last). Keep the y1 values: `BARROW.h` for the barrow and `BARREL.h` (1.5) for the barrel, replacing the literal 1.5 on L44 and L62.
- DRUNK_WANDER, DRUNK_POST and TUT_START need no edit (same names).
- `streetnpc.js`: no change.

### 4.5 `src/main.js`

No change. It imports `TUT_START` from stage.js.

---

## 5. Bootstrap (one time) and the exactness proof

The steps are, in order:

1. **`tools/stage_legacy_to_json.mjs`** (node, run once, committed for provenance). It holds the legacy numbers of section 1 as a JS table: positions, params and **world** solids. It converts each world solid to a local `col` with the inverse quarter-turn: `q = quarter(ry)`, then rotate `(box − pos)` by −q·90°. It writes `src/stage/market.json`, which is then canonicalised with `python3 tools/stage_json.py --canon`.
   - Self-check inside the script: `worldBox(pos, ry, col)` must equal the legacy solid to within 1e-9 for every prop. Otherwise the script exits 1.
2. **Refactor the game** (section 4) to read the JSON. Then run **Test L** (section 7.2): the market chunk geometry, the colliders, the covers, the lamps and the NPC values equal the origin/main baseline.
3. **`tools/stage_bootstrap.py`** (bpy). It reads `src/stage/market.json`, starts from `read_factory_settings(use_empty=True)`, sets metric units, and builds the collections, proxies, custom props, cluster parenting, curves, the reference collection and the embedded run script (sections 2.1-2.6). It saves `stage/market.blend` with `compress=False`. Flags: `--json PATH`, `--out PATH`. The same script is the **rebuild-from-JSON** tool used for conflict recovery (section 8).
   - Object creation: `bpy.data.objects.new(name, mesh)` and `coll.objects.link()`. Location `(x, -z, y)` and `rotation_euler = (0, 0, radians(ry))`.
   - Clusters: create the parent, then `bpy.context.view_layer.update()`. For each part, set `part.parent = parent` and `part.matrix_world = Matrix.Translation((x,-z,y)) @ Matrix.Rotation(radians(ry), 4, 'Z')`.
   - Curves: `bpy.data.curves.new(n,'CURVE')`, `dimensions='3D'`, `splines.new('POLY')`, `points.add(k-1)`, `co=(X,Y,Z,1)`, and `use_cyclic_u` for the path.
   - Buildings: a box mesh of half-sizes (L/2 along local X, D/2 along local Y, height h) with the origin at the footprint centre. rot_z is S 0, E 90, N 180, W −90 (front = local −Y). Face material slot 1 = front.
   - Custom props: as in 2.2, with `col` as a float array or the int 0.
4. **`tools/stage_export.py`** (bpy) writes `market.json` again. **Acceptance:**
   - (a) `git diff --exit-code src/stage/market.json`, ignoring `source.sha256` (step 1 writes the sha as an empty string; the export fills it in, and that one-field change is committed).
   - (b) Test L still passes.
   - (c) Pixel diff of 4 views within the noise band (7.3).

Why the round trip is exact: float32 storage in Blender has an error of ≤ 8e-6 m at |x| ≤ 97 and ≤ 3e-6° for the angles. Both are far below the 5e-5 rounding half-step. All legacy values have ≤ 4 decimals.

---

## 6. Tooling

### 6.1 Getting Blender (container: Python 3.11/3.12/3.13 and `uv` present; no Blender)

| Route | Verdict |
|---|---|
| **pip `bpy`** (recommended) | Works headless with no GUI. Hosts: `pypi.org` and `files.pythonhosted.org` (package registries, allowed). Verified with `pip index versions bpy`: Python 3.13 sees 5.1.0-5.3.1; Python 3.11 sees 4.2.x, 4.5.0-4.5.17 and 5.0.x. About 350 MB download, about 1 GB on disk. |
| Official tarball | `download.blender.org` and its mirrors are **blocked** (403, verified). It is only possible if the user allows the host. |
| apt `blender` | Old distro build, pulls X/GL stacks, and its version won't match the user's. Not recommended. |

**Version pin = the user's local Blender major.minor** (Q1 in section 10). A .blend saved by a newer Blender may not open in an older one. If the user has no preference, use **Blender 4.5 LTS** with `bpy==4.5.17` on Python 3.11. The file `tools/stage_bpy_version` holds `4.5.17 3.11`.

`tools/stage_env.sh` is idempotent:

```bash
#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
read -r VER PYV < tools/stage_bpy_version
ENV="${SND_BPY_ENV:-$HOME/.cache/snd-bpy-$VER}"
if [ ! -x "$ENV/bin/python" ]; then
  uv venv --python "$PYV" "$ENV"
  uv pip install --python "$ENV/bin/python" "bpy==$VER"
fi
"$ENV/bin/python" -c "import bpy; print('bpy', bpy.app.version_string)"
```

If `import bpy` fails with a missing `libX*.so`/`libGL`, run `apt-get install -y libxrender1 libxi6 libxkbcommon0 libsm6 libxxf86vm1 libxfixes3 libgl1` (apt mirrors are allowed).

`tools/stage_run.sh SCRIPT [args]`:
- If `$BLENDER` is set: `"$BLENDER" -b --factory-startup --python SCRIPT -- args`.
- Otherwise it ensures the env and runs `$ENV/bin/python SCRIPT -- args`.
- The scripts parse arguments after `--` and work in three modes:
  - (1) bpy module: open the file with `bpy.ops.wm.open_mainfile`.
  - (2) `blender -b`: same as (1).
  - (3) GUI (`not bpy.app.background`): use the open file, rebuild proxies, save, export.

### 6.2 Scripts and npm entries

| File | What |
|---|---|
| `tools/stage_json.py` | Canonical writer and `--canon` (no bpy). |
| `tools/stage_legacy_to_json.mjs` | One-time legacy table → JSON, with the self-check. |
| `tools/stage_bootstrap.py` | JSON → .blend (also the rebuild-from-JSON tool). |
| `tools/stage_export.py` | .blend → JSON. Flags: `--blend` (default `stage/market.blend`), `--out` (default `src/stage/market.json`), `--save` (refresh proxies and save first), `--check` (export to memory; exit 1 with a unified diff if it differs from `--out`). It validates names, types, params, scale, rotation and required objects. Lints (warnings): items outside `bounds`; cover-line gaps > 0.05 m listed (the gap x −47..−46 is intended); drunk path segments crossing a collider; `npc.tut_start` inside a collider (error); festoon endpoints > 0.3 m from any post or wall. |
| `tools/stage_move.py` | Test helper: `--name N --dx --dy --drz` moves an object in Blender axes and saves to `--out`. |
| `tools/stage_check.mjs` | No-Blender check: the JSON parses; `deriveMarket` runs; `sha256(stage/market.blend) === source.sha256` (otherwise "re-export"); every `type` is in `TYPES`; required ids are present. |
| `.gitattributes` | `stage/*.blend binary` |

`package.json` scripts:

```json
"stage:env": "bash tools/stage_env.sh",
"stage:bootstrap": "bash tools/stage_run.sh tools/stage_bootstrap.py",
"stage:export": "bash tools/stage_run.sh tools/stage_export.py --save",
"stage:check": "node tools/stage_check.mjs && bash tools/stage_run.sh tools/stage_export.py --check",
"stage:check:fast": "node tools/stage_check.mjs",
"stage:test": "node detail_loop/stage_rules_test.mjs"
```

Agents run `npm run stage:check` before every push that touches `stage/` or `src/stage/`. Muse, if it has no bpy, runs at least `stage:check:fast`.

### 6.3 ユーザーガイド（日本語）

**準備（最初の1回だけ）**
- Blender ○.○（`tools/stage_bpy_version` に書いてあるバージョン）を入れます。違うバージョンで保存すると、エージェント側で開けなくなることがあります。
- リポジトリを pull して、`stage/market.blend` を Blender で開きます（File > Open）。

**画面の見方**
- テンキーの `7` で真上から見下ろせます。右上のアウトライナーに、次のコレクションが並んでいます。
  - `10_buildings`：市場を囲む建物の箱です。赤い面が通り側の正面です。
  - `20_props`：屋台、荷車、木箱、樽などです。
  - `21_coverline`：南側の、しゃがんで隠れる列です（オレンジ）。
  - `23_lamps`：ガス灯です。
  - `30_strings`：吊りランタンの紐です。
  - `40_npc`：チュートリアルの開始位置、酔っぱらいの立ち位置、酔っぱらいの巡回路（線）です。
  - `50_tutorial`：手押し車と隠れ樽です。
- 灰色の `90_reference` は地面、道、路地の目印です。選べないようにしてあり、書き出しにも含まれません。
- 物の小さな三角の出っ張りが「正面」です。NPC の場合は、向いている方向を表します。

**動かしてよいもの**
- 物（20/21/23/50 の物）：`G` で移動し、`R` `Z` で水平に回転します。当たり判定と、隠れ判定（遮蔽）も一緒についてきます。
  - 当たり判定は 90° 単位でしか回りません。斜めに置いたものは、近い向きの箱になります。
- 箱の大きさ：屋台の幅はカスタムプロパティ `w`、木箱は `s` で変えます（オブジェクトのプロパティ → カスタムプロパティ）。物を `S` で拡大縮小すると、書き出しのときにエラーになります。
- 木箱の山など（`prop.cluster.*`、ワイヤーの箱）：親を動かすと中身がまとめて動きます。中身を1つずつ動かしても、当たり判定の箱は変わりません。
- 建物：`G` で移動し、`S` や編集モードで大きさを変えます。回転は 90° 単位だけです。
- 巡回路 `path.drunk_wander`：選んで `Tab` を押し、点を `G` で動かします。1番目の点が出発点です。点の追加は `E` です。
- 紐：`Tab` で両端の点を動かします。柱を動かしたときは、紐の端も合わせてください。
- 開始位置 `npc.tut_start` と酔っぱらい `npc.drunk_post`：`G` で動かし、`R` `Z` で向きを変えます。

**増やす・消す**
- `Shift+D` で、同じ種類の物を複製できます。名前の後ろに `.001` が付いても大丈夫です。
- 種類はカスタムプロパティ `type` で決まります。名前ではありません。
- 消すときは `X` を押します。ただし `tut.barrow` `tut.barrel` `npc.tut_start` `npc.drunk_post` `path.drunk_wander` の5つは消したり名前を変えたりしないでください。

**触らないもの**
- X 軸・Y 軸の回転
- `90_reference`
- カスタムプロパティの `col`（当たり判定の微調整用です。消すと標準の大きさに戻ります）

**書き出しと push**
1. 上のタブの **Scripting** を開き、テキスト `stage_export_run.py` を選んで ▶（Run Script）を押します。これで保存と書き出しが一度に行われ、`src/stage/market.json` が更新されます。エラーがあると、下の Info 欄に理由が出ます。
2. ターミナル（または GitHub Desktop）で、次を実行します。
   ```
   git checkout -b claude/stage-<内容>
   git add stage/market.blend src/stage/market.json
   git commit -m "Stage: <変えたこと>"
   git push -u origin HEAD
   ```
3. Claude に「stage を確認して」と伝えてください。ビルド、当たり判定、チュートリアルのテストを回して、結果を報告します。

**注意**
- `.blend` は同時に二人が編集すると統合できません。編集を始める前に、PR に `stage-blend` ラベルが付いた作業が残っていないか確認してください（Claude に聞けば確認します）。
- 書き出しを忘れて `.blend` だけを push すると、検査（`stage:check`）で止まります。
- 壊してしまったときは `git checkout -- stage/market.blend src/stage/market.json` で元に戻せます。

---

## 7. Tests for the implementer

These run on a branch `claude/blender-stage`. The baseline is a worktree of 8b12974:

```
git worktree add <scratch>/snd-base 8b12974 && cd <scratch>/snd-base && npm ci && npx vite --port 5181 --strictPort &
```

The branch dev server runs on port 5180.

### 7.1 Build
`npm install && tools/make_json.sh && npx vite build`. Pass: exit 0, and `grep -c '"prop.stall.p01"\|prop.stall.p01' dist/game.js` ≥ 1 (the JSON is inlined; no `market.json` in `dist/`).

### 7.2 Layout equality

**Test R**, `detail_loop/stage_rules_test.mjs` (node, pure). It reads `src/stage/market.json` with `fs` and imports `src/stagerules.js`. It holds the legacy expectations of section 1 as literals and asserts, to 1e-6:
- all 29 prop colliders: 7 stalls, 2 carts, crate d01, chestnut, hay, 2 posts, 5 clusters with a collider (cl01-cl05; cl06 has none), and the 10 cover-line colliders;
- the 4 building solids;
- the 4 lamp colliders;
- the 10 covers with their h, plus the barrow and barrel boxes;
- the 4 building frames (origin, normal, len);
- TUT_START (yaw 3π/4 ±1e-9), DRUNK_WANDER pts/speed/pause and DRUNK_POST;
- snowRing list (8 positions);
- the stall-lantern world positions (9 = 3×2 + 3×1).

**Test L**, `detail_loop/stage_layout_test.cjs --port P (--save FILE | --cmp FILE)` (Playwright, `?debug&nolock&q=medium&tutorial&noopening`, wait for `__snd.ready`). It dumps:
- `__snd.stage.chunks.find(c => c.name === 'market')`:
  - its `colliders` (multiset);
  - for every child mesh and Points of its `group` (sorted by name): name, vertex count, and the triangle list (positions, plus colours if present);
- `__snd.stage.lamps` filtered to x < −34.5, z < −52;
- `__snd.tut.covers`, `__snd.tut.spots[1]`, `__snd.tut.BARROW`, `__snd.tut.BARREL`, `__snd.tut.LOOP`.

`--save` on the baseline (5181), `--cmp` on the branch (5180). Pass criteria:
- the mesh name set is equal;
- the counts are equal per mesh;
- **0 unmatched triangles**: each branch triangle is matched to an unused baseline triangle in a 0.05 m spatial hash on the centroid, with all 9 coordinates within 1e-4 and colours within 1/255. This makes the test independent of merge order;
- the collider multisets are equal within 1e-6;
- the lamps, covers, spots, BARROW (x, z, hx, hz, h), BARREL and LOOP are equal within 1e-6.

Also run it after step 4 of section 5 (the .blend round trip).

### 7.3 Pixel diff

`detail_loop/stage_shots.cjs --port P --tag T` takes 4 views at 960×540, `q=medium`, `__snd.tp(x,z,yaw,0)`, pitch 0, waiting 2.5 s:
- `mk_south` (−36,−53.2, yaw π/2)
- `mk_nw` (−45,−58, yaw π/4)
- `mk_east` (−68,−60, yaw −π/2)
- `mk_north` (−55,−77, yaw π)

`detail_loop/stage_pixdiff.py A B` reports the % of pixels with a max channel diff > 8 (the same metric as `farcity/r6_tools/stdiff.py`). Noise band: baseline vs a second baseline run = n per view. Pass: branch vs baseline ≤ max(1.5·n, n + 0.2 %) per view.

### 7.4 Programs and draw calls

In Test L, after the dump, record `renderer.info.programs.length` and the draw calls / triangles (the `calls()` helper of `markers_test.cjs`) at the 4 views. Pass: programs == 556 and == baseline; calls and triangles == baseline per view. Also run `node detail_loop/drawcalls.cjs` (ext_lane 261, ext_far 175 unchanged).

### 7.5 Tutorial

- `node detail_loop/drunk_test.mjs`: pure; it must stay all PASS.
- `PORT=5180 node detail_loop/tut_train_test.cjs <shots>`: all PASS.
- `node detail_loop/markers_test.cjs 5180 <shots>`: all PASS. Note: markers_test has no tutorial steps; its only tutorial dependency is the interactable exclusion list (`hide_barrel`, `inspect_plate`, `inspect_box`). The barrel hit box is still created at BARREL, so it must not error.
- `node detail_loop/road_block.cjs` (walks from TUT_START and runs the reachability flood fill): the same verdicts as the baseline.

### 7.6 Round trip (`tools/stage_roundtrip_test.sh` + `detail_loop/stage_roundtrip.cjs`)

1. `tools/stage_move.py --blend stage/market.blend --name prop.stall.p02 --dy -1.5 --out <scratch>/rt.blend` (Blender −Y 1.5 = three z +1.5). Also `--name tut.barrow --dx 2` in the same file.
2. `bash tools/stage_run.sh tools/stage_export.py --blend <scratch>/rt.blend --out src/stage/market.json`. Restart or let HMR reload the dev server.
3. `stage_roundtrip.cjs` asserts:
   - (a) `market.colliders` contains (−61.2,−58.8,−78.0,−76.5, y1 1.2) and not (…,−79.5,−78.0);
   - (b) a ray straight down from y 5 at (−60, −77.3) hits a `market:*` mesh at y > 0.9, and at the old centre (−60, −79.2) it hits nothing above y 0.9;
   - (c) the player is blocked: `tp(-60,-74.5,0)`, hold W for 3 s, final z ≥ −76.5 + player radius − 0.05 (the baseline would reach −78.0 + r);
   - (d) `tut.BARROW.x === -38`, `tut.covers[0]` is shifted by +2 in x, and the barrow mesh is at x −38;
   - (e) programs == 556.
4. Restore with `git checkout -- src/stage/market.json`.
5. Determinism: run `stage_export.py --check` twice on the committed .blend; both exit 0.

---

## 8. Risks and mitigations

| Risk | Mitigation |
|---|---|
| **Binary .blend merge conflicts** | One writer at a time (next row). On a conflict, never hand-merge. Take `main`'s .blend, then re-apply the other side's change. Either re-run that side's bpy edit script, or take that side's JSON, `stage_bootstrap.py --json theirs.json` to regenerate, and re-export. The JSON diff is the review surface. `.gitattributes` binary. Keep the .blend uncompressed (smaller git deltas, about 1-2 MB). |
| **Muse / Claude / user editing at once** | Protocol: before touching `stage/`, check `gh pr list --label stage-blend --state open`. If any PR is open, wait or coordinate. Open the PR with the `stage-blend` label. Rebase on `origin/main` and confirm `git diff origin/main -- stage/` is empty before starting. Agents keep their edit as a re-runnable bpy script (`tools/stage_move.py` or a one-off in the PR body) so it can be replayed on a new base. Muse logs the change in `MUSE_LOG.md` as usual. |
| **Non-deterministic export** | Sort by natural id; fixed key order; round to 1e-4; normalise −0 and angles; no timestamps or versions; read only transforms and custom props, never mesh data (buildings use the bbox only). `--check` twice in 7.6. |
| **Stale JSON** (.blend saved, not exported) | `source.sha256` and `stage:check:fast` catch it without Blender; `stage:check` catches it with Blender. |
| **Blender version skew** | Pinned in `tools/stage_bpy_version`. The exporter warns if `bpy.data.version` (file) > `bpy.app.version`. The guide tells the user which version to use. |
| **Float32 noise** | 4-decimal rounding (the float32 error is ≤ 8e-6 m in this area). |
| **Gameplay breakage from free edits** (cover gap closed, drunk path through a stall, start inside a collider) | Exporter lints (6.2); `road_block.cjs` reachability; tutorial tests in 7.5. |
| **Clutter and ground breakup reshuffle** when any prop moves (`inBox` reads colliders) | Expected, not a regression. Pixel diffs after edits will show changes beyond the moved prop. Note it in the PR. |
| **Decor that does not follow** (litter, drifts, festoon ends at posts, groundBreakup walls/trails, `KEEP` corridor) | Listed in 1.6; festoon lint; phase 2 attaches decor to its owner. |
| **Chunk culling** (`market` vis `z<-34 && x<-18`) | `bounds` lint. Buildings and props must stay inside. |
| **Collider rotation approximation** (quarter turns) | Documented in the guide. `col` can be widened. |
| **Draw calls or programs creep** if someone adds a type with a new material | `buildProp` may only use existing Chunk keys; the 7.4 test is in the checklist. |
| **bpy size** (about 1 GB) / blocked blender.org | pip route only, cached in `~/.cache`; a cloud env setup script can install it later (`bash tools/stage_env.sh`). |
| **Blender auto-renames on duplicate** | Ids are free-form except the 5 required names. Covers take their id from the last name segment. |

---

## 9. Implementation order (one Sonnet pass)

1. Add `src/stagerules.js`, `tools/stage_json.py` and `tools/stage_legacy_to_json.mjs`. Generate and canonicalise `src/stage/market.json`; the self-check passes.
2. Add `src/stagedata.js`. Refactor `src/stage.js` (L9-32, L119-195) and `src/tutorial.js` (L40-44, L62) as in section 4. Add `detail_loop/stage_rules_test.mjs` and `stage_layout_test.cjs`. Run 7.1, 7.2, 7.4 and 7.5 against the baseline.
3. Add `tools/stage_bpy_version`, `stage_env.sh`, `stage_run.sh`, `stage_bootstrap.py`, `stage_export.py`, `stage_move.py`, `stage_check.mjs`, `.gitattributes`, `.gitignore` lines and the npm scripts. Run `stage:env`, `stage:bootstrap` and `stage:export`. The JSON diff is only `source.sha256`. Test L again; 7.3.
4. Add `stage_shots.cjs`, `stage_pixdiff.py` and the round-trip files; run 7.3 and 7.6.
5. Commit `stage/market.blend` and the JSON. Push `claude/blender-stage`. Report in ≤ 150 words (CLAUDE.md).

## 10. Open questions for the user (with defaults)

1. **Which Blender version is installed locally?** Default: pin to it. If there is none, Blender 4.5 LTS (`bpy==4.5.17`, Python 3.11).
2. Include `tut.barrel` (in the alley, z −30.5) in the market file? Default: yes, as tutorial data.
3. Let DRUNK_POST drive the drunk's spawn point (today it is unused and he spawns at path point 0)? Default: no behaviour change in this pilot.
