# Blender-managed layout for every playable outdoor area

Designer: Opus. Status: design only. Code read at origin/main **a235824** (market pilot merged: `detail_loop/blender_stage_design.md`, `blender_stage_impl.md`).
Implementer: one agent per step of section 2, merging after each.

## 0. Decisions in one screen

| Topic | Decision |
|---|---|
| Areas | `market` (done), `lane`, `alley`, `road`, `station`. One `.blend` + one JSON each: `stage/<area>.blend` → `src/stage/<area>.json`. |
| Order | G (generalise, market untouched) → **lane** (riskiest: different builder, global RNG, real lights) → alley (tutorial step 2) → road (+ house 2 frontage, dray) → station. |
| In Blender | Props, lamps/lanterns, strings (festoons, laundry, washing lines), litter patches, NPC markers, NPC routes, tutorial spots. |
| Stays in code | Buildings/facades, road, kerbs, viaduct, arch, ground planes, snow drifts and ledges, wall decals (bills, notices, signs), shop-attached decor, zone triggers, the No. 28 ladder, the far city. |
| Colliders / covers | Derived, as in the market (`colliderOf` = type box or `col`, quarter-turn). New rule for the lane: **wall band** (no own collider while the centre sits against a wall). |
| Market file | **Not rewritten** in G. It stays `version: 1`; the loader accepts v1 and v2. Muse/user can keep editing `market.blend` during G. |
| Registry | `tools/stage_areas.json` (one entry per area) read by node and Python. |
| Shared constants | New pure module `src/stageconst.js` (ROAD, VIA_H, VIA_DECK, ARCH_X, ALLEY_X, LANE_Z, FZ, START, OPENING_START, PADS). Old exports re-export it. Lints import it in node. |
| Determinism | Item order = natural id order = legacy order. Every data-driven builder that draws from the global `rnd()` stream runs inside `rndRegion(K, fn)`, which restores the stream to "legacy start + K" afterwards. |
| Locks | PR label per file: `stage-blend:<area>`. Two people may edit two areas at once. |

---

## 1. Inventory per area

Line numbers are origin/main a235824. **D** = becomes data in the area's `.blend`. **C** = stays in code. **S** = procedural scatter, stays in code but must re-derive from data when anchors move. `solid` = `c.solid(x0,z0,x1,z1,h)`.

### 1.0 Playable outdoor zones found

| Zone | Source | Area file |
|---|---|---|
| Market ruin | stage.js market chunk | `market` (done) |
| Station apron + north road strip | stage.js `stn` chunk L75-107 | `station` |
| Alley N + S + the bend east | stage.js `alleyN` L168-185, `alleyS` L188-207 | `alley` |
| Main road z −57..26, house 2, road end | stage.js `road1` L210-221, `road2` L224-235, `road3`/`roadEnd` L238-272, `dray()` L294-365 | `road` |
| Arch, the lane, our terrace pavement | lane.js, clutter.js, exterior.js (one walkable street, z −4.6..0) | `lane` |
| Roof (state `roof`) | exterior.js roof, house geometry | **excluded**: building-tied |
| Sleigh pads, opening flight | sleigh.js, opening.js | **excluded**: camera/flight data; linted against (5.2) |
| House interiors, child | level.js, child.js | out of scope |

`lane.js` and `exterior.js` share one street (lanterns on both walls, the barrel at our door, washing lines across), so they are **one area**. Splitting them would put the two halves of one lantern row in two files.

### 1.1 `lane` (lane.js, clutter.js, exterior.js, main.js)

| File:L | What | Treatment |
|---|---|---|
| clutter.js 29-31 | `barrelsAt` 9 barrels `[x,z,tilt]`; rotation `rr(0,6)` (tilt: `rr(0,3)`) | D type `lbarrel` `{tilt}`. Keeps its `rr` call (rnd parity). |
| clutter.js 40-42 | 7 crates `[x,z,r,up]` | D type `lcrate` `{up}`; `ry` = r. |
| clutter.js 52-56 | handcart (12.0, −4.05, ry 0.35, tipped) | D type `handcart`. |
| clutter.js 109-110 | 2 washing lines a→b (Vector3), phase | D string `washLine` `{phase}` (y at both ends). |
| clutter.js 113-115 | dung/straw clusters: 11 from `xs` (jitter `rr(-.3,.3)`, alternating z), extras every 3rd, 3 fixed | D type `litterLane` `{kind:'cluster', jit}`. Code keeps the jitter call when `jit`. |
| clutter.js 120 | `hard` 10 litter spots in camera frustums | D `litterLane {kind:'hard'}`. |
| clutter.js 129 | pub step heap (13.5, −1.18) | D `litterLane {kind:'heap'}`. |
| clutter.js 132 | 4 dung trails `[z, x, dir]` | D `litterLane {kind:'trail', dir}`. |
| clutter.js 144 | wet patches under `hard` | **S** (from the hard spots). |
| clutter.js 168-169 | 10 small pavement puddle quads | C (ground). |
| clutter.js 191-195 | torn bills | C (wall decals). |
| exterior.js 132-134 | 7 wall lanterns `[x, side, lit]` | D type `lantern` `{side, lit}`; z snaps to the wall of `side`. |
| exterior.js 135, 513-523 | lamp pools baked into road colour, streaks, cones, PointLights (lit only), instance counts 7 | **S** (from lanterns). Instance counts = data length. |
| main.js 60 | `ext.lamps.slice(0,5)` → post `lampPos` slots | **S** (order = lantern id order). |
| exterior.js 479-489 | chimney-sweep stash (27.9, LANE_Z+1.35): ladder, bucket, sack, brushes, notice, `ladder_take` box | D anchor `anchor.stash` (x, z; ladder top stays on the wall). |
| exterior.js 471-476; main.js 740-759 | No. 28 ladder foot (3.3, −1.55) and climb | C (house-tied). |
| exterior.js 374 | pub PointLight | C (pub is a building). |
| lane.js 585 | the stranger (25.6, −2.6, ry −π/2) | D `npc.stranger` `{x,z,h}`. |
| lane.js 570, 578-579 | passer-by: x 19.5, z −4.0 → −0.8, timing 0-7 / 7-9 / 9-16 / wait | D `path.passerby` (2 points). Code lerps x and z (equal today: same x). Timing C. |
| main.js 745 | stranger2 at (LAD.x+1.2, −7.5) during the climb | C (climb staging). |
| main.js 1010 | stranger vanishes when `player.x > 10.5` | C zone; lint: stranger x ≥ 18.5. |
| main.js 1029 | arrival hint zone x 1.5..10, z > −3.5 | C zone. |
| lane.js 433-434 | warehouse door sacks/bucket (i = 0) | C (building decor). |
| lane.js 450-456, 495 | police notices, bills | C (decals). |
| lane.js 496 | `archLamp` PointLight | C. |
| lane.js 448, 493-494, 506 | shop-strip, viaduct, dead-end colliders | C (buildings). |
| puddles.js 16-32 | puddle SITES (pipes, kennel, arch drips) | C (ground). |

Colliders today: **none** of the lane props has one; they sit in the shop-strip collider (z ≤ −3.9) or our facade strip (z ≥ −0.3).

### 1.2 `alley` (stage.js alleyN/alleyS, tutorial.js)

| L | Items | Becomes (cluster solid → `col`) |
|---|---|---|
| 177 | barrel (−56.5,−47.6); barrel (−56.4,−46.6, #3a2c1c); solid (−57,−48.2,−55.9,−46.0,1) | `prop.cluster.a01` |
| 178 | crates (−53.6,−41.2,s.7,0.1), (−53.5,−40.4,s.55,−0.2), (−53.6,−41.1,s.5,0.2,y.63); solid (−53.95,−41.65,−53,−40,1.2) | `a02` |
| 179 | barrel (−56.5,−36.7); sack (−56.0,−35.8); solid (−57,−37.3,−55.9,−35.4,1) | `a03` |
| 180 | laundry ×3 (a, b, y, seed): (−56.96,−45)→(−53.04,−45.3) 4.7 s1; (…,−38.3)→(…,−37.9) 5.4 s2; (…,−33.7)→(…,−33.3) 4.9 s6 | strings `laundry` `{y, seed}` |
| 181 | litter (−55,−42, r2.2, n22, s4), (−55,−34, 2, 16, 5) | `litter` `{r,n,seed}` |
| 182 | lamp (−53.55,−43, pool 5.5, h 3) | `lamp.a1` |
| 199 | barrel (−56.5,−25.6); crate (−56.4,−24.6,s.6,0.3); solid (−57,−26.2,−55.9,−24,1) | `a04` |
| 200 | crates (−53.6,−21.5,s.65,.2), (−53.5,−20.8,s.5,.1,y.58); barrel (−53.6,−19.7,#3a2c1c); solid (−53.95,−22,−53,−19.2,1.2) | `a05` |
| 201 | laundry ×4: (−56.96,−28.5)→(−53.04,−28.2) 4.7 s3; (…,−17)→(…,−16.8) 4.4 s4; (−48,−12.96)→(−48.2,−9.04) 4.6 s5; (−41,−12.96)→(−41.2,−9.04) 5.2 s7 | strings |
| 202 | litter (−55,−22, 2.2, 22, 6), (−45,−11, 3, 14, 7) | `litter` |
| 203 | barrels (−44.5,−12.55), (−43.7,−12.5,#3a2c1c); solid (−45.1,−13,−43.1,−12,1) | `a06` |
| 204 | crate (−38.5,−9.6,s.6,.2); sack (−37.8,−9.6); solid (−39,−10.2,−37.4,−9,1) | `a07` |
| 205 | lamps (−56.5,−19.5, 5.5, h3), (−45,−12.6, 6, h3), (−36.3,−9.6, 6, h3) | `lamp.a2..a4` |
| 175, 197 | street-name plate, wall lamp at the bend (facade-attached; pushes `lamps`) | C |
| 183, 202 | wall drifts | C |
| tutorial.js 25 | SPOT 2 (ALLEY_X, −50.4, yaw π) | D `npc.tut_spot2` |
| tutorial.js 26; stage.js 24 | SPOT 3 = MOUTH (−33.4, −11), yaw toward the arch (computed) | D `npc.tut_spot3` (x, z only; yaw stays computed) |
| tutorial.js 150-167 | constable: spawn (ALLEY_X, −14.2) scan 2.2 s; north at 2.0 m/s to z −46; scan 2.6 s; south at 2.6 to z −11 (clamped); east to x −37.5; sway `ALLEY_X + 0.15 sin(0.6 t)` | D `path.constable`, open poly, 4 points `[[−55,−14.2],[−55,−46],[−55,−11],[−37.5,−11]]`, params `{scan0 2.2, scanN 2.6, vN 2.0, v 2.6, sway 0.15}`. The **mode machine stays in code**; it reads its numbers from the points. |
| tutorial.js 158 | "out" cue at `C.z > BARREL.z + 6` | Follows BARREL. |
| market.json | `tut.barrel` (−56, −30.5) sits in the alley | **Moved to alley.json** in the alley step (5.1). |
| tutorial.js 29, 264 | ALLEY_IN_Z −49.2; step-1 done box | C zones; lint (5.2). |

### 1.3 `road` (stage.js road1/road2/road3/roadEnd)

| L | Items | Becomes |
|---|---|---|
| 215 | lamps (−33.6,−53.4,7), (−25.4,−44,7); trough (−33.3,−56.2, ry 90°) + solid (−33.8,−57.4,−32.8,−55,0.9) | lamps; `trough` |
| 216 | festoon (−34.3,−41)→(−25.4,−41.5) y5.2 n6 sag.9 (wall to viaduct) | string `festoon` |
| 217 | crates (−23.4,−52,s.6,.2), (−23.1,−51.3,s.5,−.1); solid (−23.8,−52.4,−22.7,−50.8,1) | `cluster.r01` |
| 23, 219, 294-365 | the overturned dray: DRAY `{x −28, z −49.6, hint 8, x0/x1 = road walls}`; full-width collider z ±0.55 h3; 4 cask colliders | D `anchor.dray` (**z only**; x and width stay ROAD). Geometry and colliders C, derived from z. |
| 229 | lamps (−33.6,−28,7), (−25.4,−17,7), (−25.4,−9.5,6, lit false) | lamps |
| 230 | signPost (−33.1,−13.4, idx12, ry π, w.9, h.24, y2.6) + solid (…,3) | `signPost` `{idx,w,h,y}` |
| 231 | pillarBox (−33.7,−7.4) + solid (−34.1,−7.9,−33.3,−6.9,1.7) | `pillarBox` (chunk road2 although z > −9) |
| 232 | barrel (−22.4,−22); crate (−22.3,−21.2,s.55,.2); solid (−22.8,−22.5,−21.7,−20.8,1) | `cluster.r02` |
| 258 | 2 cabs (x −26.7+hx, z 16.6 / 11.0, hx 0 / .15); solids (−27.9, z−3.6, −25.5, z+1.6, 1.8) | `cab` (no ry) |
| 259 | post (−25.3,13.5, h1, r.06) + solid | `post` |
| 260 | signPost (−25.3,8.6, idx13, π, .9, .24, 2.4) + solid | `signPost` |
| 261 | trough (−27,22.4, 0) + solid (−28.1,21.9,−25.9,22.9,.9) | `trough` |
| 262 | litter (−27,14, 3, 16, 9) | `litter` |
| 264-266 | cabbies' shelter | C (small building) |
| 267 | lamps (−33.6,0.5), (−25.4,7.5), (−33.6,17), (−25.4,21.5), pool 7 | lamps |
| 242-249, 272 | house 2 facade, plate, door interaction (from the facade frame) | C |
| 52 (roadStrip) | litter per strip, ruts, wet patches, kerb drifts | C (road-anchored) |
| tutorial.js 257, 276 | dray hint radius; step-3 cue `px ≥ −37.2 && pz > −16` | C (dray hint follows DRAY). |

### 1.4 `station` (stage.js stn chunk)

| L | Items | Becomes |
|---|---|---|
| 92 | bench (−23.6..−21.6, z −80.7..−79.9) + solid (−23.8,−80.8,−21.4,−79.8,1.1) | `bench` (origin −22.6, −80.3) |
| 95 | 3 milk churns from (−35.0, −80.2) step 0.5 + solid (−35.4,−80.5,−33.5,−79.9,.8) | `churns` `{n:3}` |
| 96 | litter (−29,−78, 4, 12, 3) | `litter` |
| 98-99 | luggage: crates (−24.6,−79.4,.7,.3), (−24.0,−78.7,.55,−.2), (−24.5,−79.2,.5,.6,y.63); barrel (−23.2,−79.5); sacks (−22.4,−79.3,#7a6a4a), (−22.0,−78.8,#6a5a3a); solid (−25.3,−80.3,−22.6,−78.5,2) | `cluster.s01` |
| 101 | cart (−33.0,−79.6, ry 90°+11.46°) — **no collider today** | `cart`, `col:false` (keeps equality; see 6, Q3) |
| 104 | lamps (−33.8,−77.2,8), (−25.2,−70.5,7), (−33.8,−62,7) | lamps |
| 84, 88-90, 93-94, 102 | canopy columns (+colliders), dead lantern, pool, sign, clock, station solid | C (structure) |

### 1.5 Constants and code that depend on positions (stay code, become lint inputs)

| Constant / code | Where | Note |
|---|---|---|
| `ROAD`, `VIA_H`, `VIA_DECK`, `ARCH_X` −21.2, `ALLEY_X`, `MOUTH`, `DRAY` | stage.js 12-28 | lane.js imports VIA_H/VIA_DECK from stage.js; DRAY.x0/x1 = road walls. |
| `WATCH`, `HOUSE2`, `STREET` | stage.js 25, 27; exterior.js 13 | **Unused**. Delete in G (no behaviour change). |
| archtrain `ARCH_X` −19.1, `ARCH_Z`, `ZONE` | archtrain.js 12-15 | A second "ARCH_X" (viaduct centre line, not the trigger). Rename to `VIA_CX` when moved to stageconst. |
| `LANE_Z`, `Fz`, `START`, roof constants | lane.js 15, exterior.js 14-19 | |
| `PADS`, `OPENING_START` | sleigh.js 8-9 | tut pad (−28.4, −70.5) lands on the station/road strip. |
| `SHOTS` (title flythrough) | flythrough.js 7-14 | canopy, market, alley (x −55 down the alley centre), dray, road, window, door shots fly through prop space. |
| `player.place(-30, -79, 0)` | main.js 54 | Literal copy of TUT_START for the title. Read TUT_START in G. |
| `CINE_CHUNKS`, chunk `vis` fns | main.js 112, stage.js | Rectangles mirrored in the registry for lint. |
| `VIEW`, `SUS` | drunkview.js 4-5 | NPC tuning, code. |

### 1.6 Procedural scatter that must follow data (S)

| What | Reads | Re-derives by |
|---|---|---|
| Market groundBreakup/clutter | `c.colliders` via `inBox` | already (phase order kept) |
| Lane wet patches | `litterLane` hard spots | built from data |
| Lane lamp pools in the road colour, reflection streaks, light cones, PointLights, post `lampPos` | lanterns | built from data |
| Lane `_laneItems` culling boxes | object bounds at load | computed after build, so free |
| Stall lanterns, `snowRing` | stall params | already |
| Cluster colliders | parts / `col` | already |
| Constable mode machine, SPOT 2/3, MOUTH, passer-by, stranger | npc/path data | read at load |
| Dray geometry + 5 colliders, `DRAY.z` for the hint | `anchor.dray.z` | `dray(c, z)` |

Not re-derived (accepted, documented): snow drifts, ledges and roadStrip litter (wall/road-anchored), laundry hook positions on walls (lint), festoon ends (lint, as market).

---

## 2. Area split, files, order

| Step | Mergeable unit | Files added | Risk |
|---|---|---|---|
| **G** | Generalise tooling; `stageconst.js`; `rndRegion`; loader v1+v2; registry; area-aware export/bootstrap/check. **No layout change, market.json/.blend byte-identical.** | `tools/stage_areas.json`, `tools/stage_refs.mjs`, `tools/stage_lint.mjs`, `src/stageconst.js` | low |
| **1 lane** | lane.js + clutter.js + exterior.js street items | `stage/lane.blend`, `src/stage/lane.json`, `tools/legacy/lane.mjs` | **high**: non-Chunk builder (buckets, InstancedMesh), global `rnd()`, PointLights, wall-band colliders. Most-seen area (every run ends here, opening end, ladder stash). |
| **2 alley** | alleyN/alleyS props, constable path, spots 2/3, `tut.barrel` moved from market | `stage/alley.blend`, `alley.json`, `tools/legacy/alley.mjs`, `tools/stage_transfer.py` | medium-high: tutorial step 2, a market.blend touch |
| **3 road** | road1-3 + roadEnd props, dray anchor, house-2 frontage props | `stage/road.blend`, `road.json` | medium: road_block reachability, sleigh corridor |
| **4 station** | stn chunk props | `stage/station.blend`, `station.json` | low |

Each step: one branch `claude/stage-<area>`, one PR with the `stage-blend:<area>` label, merged before the next starts (G before all). Steps 3 and 4 do not depend on each other and may run in parallel once 2 is merged.

---

## 3. Tooling generalisation

### 3.1 Registry `tools/stage_areas.json`

```jsonc
{ "market": { "blend": "stage/market.blend", "json": "src/stage/market.json", "kit": "chunk", "version": 1,
              "bounds": {"x0":-72,"x1":-34.5,"z0":-81,"z1":-52},
              "chunks": { "market": {"x0":-999,"x1":-18,"z0":-999,"z1":-34} },
              "required": ["tut.barrow","npc.tut_start","npc.drunk_post","path.drunk_wander"],   // tut.barrel leaves in step 2
              "types": ["stall","cart","crate","barrel","sack","post","chestnut","hay","planks","cluster","lamp","festoon","lanternString","barrow","hideBarrel","npcStart","npcPost","path","building"] },
  "lane":   { "kit": "lane", "version": 2, "bounds": {"x0":-23,"x1":31,"z0":-4.6,"z1":0},
              "noColBands": [ {"z0":-99,"z1":-3.85}, {"z0":-0.35,"z1":99} ],
              "required": ["npc.stranger","path.passerby","anchor.stash"],
              "minCount": {"lbarrel":1,"lcrate":1,"lantern":1}, "litLanterns": 5, … },
  "alley": { "kit": "chunk", "chunks": {"alleyN": {…}, "alleyS": {…}}, "required": ["tut.barrel","npc.tut_spot2","npc.tut_spot3","path.constable"], … },
  "road": { …, "required": ["anchor.dray"] }, "station": { … } }
```

`chunks` holds rectangles equal to the `vis` functions of stage.js (lint only; `alleyS` is two rectangles). `tools/stage_refs.mjs` writes `tools/stage_refs.json` (road/alley/lane outlines, walls, keep-out points) from `src/stageconst.js` for the bootstrap's `90_reference` collection; `stage:check` fails when it is stale.

### 3.2 Schema v2 (new areas; v1 stays valid)

```jsonc
{ "version": 2, "area": "alley", "source": {"blend": "stage/alley.blend", "sha256": "…"}, "bounds": {…},
  "props":   [ {"id","type","x","y","z","ry","chunk","p","col","cover","parts"} ],     // as v1 + optional chunk
  "lamps":   [ {"id","x","z","chunk","p":{"pool","lit","h"}} ],
  "strings": [ {"id","type","a":[x,y,z],"b":[x,y,z],"chunk","p"} ],                   // festoon lanternString laundry washLine
  "npc":     { "tutSpot2": {"x","z","yaw"}, "stranger": {"x","z","h"} },               // fixed keys per area (camelCase of the object name)
  "paths":   { "constable": {"pts":[[x,z]…], "closed": false, "p": {…}} },
  "anchors": { "dray": {"z"}, "stash": {"x","z"} },
  "tutorial": { "barrel": {…} } }
```

- `chunk` is written only for kit `chunk` areas with more than one chunk. The bootstrap writes the legacy membership explicitly (the road2 pillar box sits at z −7.4). If absent, the exporter assigns it by the registry rectangles. Blender: custom prop `chunk` (string).
- Canonical writer rules unchanged (stage_json.py): 4 decimals, fixed key order (`chunk` after `ry`), natural id sort, one item per line. `npc`/`paths`/`anchors` keys alphabetical.
- Loader: `normalise(J)` turns v1 `npc.drunkWander` into `paths.drunkWander` **in memory**; the market file is not rewritten.

### 3.3 New types (stage_common.py `PARAMS`, stagerules.js `TYPES`/`DEFAULTS`, stage_proxy.py)

| type | kit | params (default) | default local collider | builder |
|---|---|---|---|---|
| trough | chunk | — | from the legacy solid via `col` | `P.trough(c,x,z,ry)` |
| signPost | chunk | idx 0, w .9, h .28, y 2.3 | [−.1,.1,−.1,.1,3] | `P.signPost` |
| pillarBox | chunk | — (no ry) | [−.4,.4,−.5,.5,1.7] | `P.pillarBox` |
| bench | chunk | — | [−1.2,1.2,−.5,.5,1.1] | the L92 boxes, local frame |
| churns | chunk | n 3 | from `col` | the L95 loop |
| cab | chunk | — (no ry; faces −z) | [−1.2,1.2,−3.6,1.6,1.8] | `cab(c,x,z)` moved to stagekit |
| litter | chunk | r 3, n 12, seed 1 | none | `P.litter` |
| laundry (string) | chunk | y, seed 1 | none | `D.laundry` |
| lbarrel | lane | tilt false | [−.32,.32,−.32,.32,.8] unless wall band | instanced (clutter.js) |
| lcrate | lane | up false | [−.25,.25,−.2,.2,.4/.8] unless wall band | instanced |
| handcart | lane | — | [−.8,1.8,−.45,.45,.9] unless wall band | group (clutter.js) |
| litterLane | lane | kind cluster/hard/heap/trail, jit, dir | none | instanced |
| lantern | lane | side ±1 (from z), lit true | none (wall-mounted) | instanced + PointLight |
| washLine (string) | lane | phase 0 | none | `hangLine` |
| anchor | both | per name | per name (dray: from z) | code |

Rules: a builder may only use material keys/materials that already exist (no new program). Types without `ry` warn when rotated (as `chestnut`). Wall band (lane): `colliderOf` returns null when the item's centre z lies in a `noColBands` range, so all 17 legacy lane props stay collider-free and a prop moved into the street gets its box. Lane props never become covers.

### 3.4 Export and bootstrap take an area

- `tools/stage_export.py --area NAME [--blend] [--out] [--save] [--check]`. Defaults come from the registry. In the GUI the area is the open file's stem (`market.blend` → `market`), so the run script embedded in today's `market.blend` keeps working with **no re-save**.
- `--area all` (npm default): exports every area whose `.blend` sha differs from its JSON's `source.sha256`; `--check` checks all.
- Validation per area: allowed `types`, `required` ids, `minCount`, `litLanterns` (lane: exactly 5 lit, otherwise an error: the PointLight count is part of every program key), path shape (constable: points 0-2 share x ±0.01, z0 > z1, z2 > z0, point 3 has z = z2 and x > x2), `side` snap (lantern more than 0.3 m from its wall: warning, then snapped).
- `tools/stage_bootstrap.py --area NAME [--json] [--out]` builds collections `10_*…90_reference` from the registry (no `10_buildings` for v2 areas), proxies for the new types, the run script.
- `tools/legacy/<area>.mjs` holds the legacy table of section 1 and runs the market self-check (every derived collider equals the legacy solid within 1e-9; for the lane, every derived collider is null). `tools/stage_legacy_to_json.mjs --area NAME` dispatches.
- `tools/stage_move.py` gains `--area`; new `tools/stage_transfer.py --from market --to alley --name tut.barrel` (moves one object between two .blend files, re-exports both).

### 3.5 `stage:check` across all areas

`tools/stage_check.mjs` (no Blender) loops over the registry: parse, derive, known types, required ids, sha256 per `.blend`, registry ↔ `stagedata.js` imports ↔ files agree. Then `tools/stage_lint.mjs` (also no Blender) runs cross-area lints (5.2). `stage:check` = that + `stage_export.py --area all --check`.

### 3.6 `src/stagerules.js` and `src/stagedata.js`

```js
// stagerules.js (pure): TYPES/DEFAULTS gain the new types; colliderOf(it, rules) honours rules.noColBands
export function deriveArea(J, rules = {}) {   // generic: props (+_col), propColliders, covers, lamps, lampColliders, strings, npc, paths, anchors, byChunk
  …
}
export function deriveMarket(J) { const A = deriveArea(normalise(J)); return { ...A, TUT_START: …, BARROW: …, … }; }   // output unchanged
// stagedata.js (Vite inlines each JSON; one import line per area, added by that area's step)
import MARKET_JSON from './stage/market.json';
import LANE_JSON from './stage/lane.json';
import { deriveMarket, deriveArea, RULES } from './stagerules.js';
export const MARKET = deriveMarket(MARKET_JSON);
export const LANE = deriveArea(LANE_JSON, RULES.lane);
export const AREAS = { market: MARKET, lane: LANE };
```

`RULES` (noColBands) is copied from the registry by `stage_refs.mjs` into `src/stage/rules.json` so the game never reads `tools/`. Static imports only (no `import.meta.glob`): node tests read the files with `fs`.

Game side per step: `stage.js` builds each chunk's data items through the existing `buildProp` (moved out of the market block, takes `c`), lamps via `lampAt`, strings via the matching decor call; the chunk's code part (facades, drifts) is unchanged. `lane.js`/`clutter.js`/`exterior.js` read `LANE` for their lists (same loops, the literal arrays replaced).

### 3.7 RNG parity (`src/textures.js`)

```js
export const getSeed = () => seed, setSeed = (s) => { seed = s; };
const MOD = 2147483647, A = 16807n;
export function rndRegion(K, fn) { const s0 = seed; const r = fn(); seed = Number(BigInt(s0) * (A ** BigInt(K) % BigInt(MOD)) % BigInt(MOD)); return r; }
```

`K` is the legacy number of `rnd()` calls in that region, counted once in G with a debug counter and kept as a code constant. Wrap `buildClutter` (`K_CLUTTER`), the exterior lantern block and any other region that reads lane data. With legacy data the region uses exactly K calls, so the wrap is a no-op (proved by the seed-parity test). After edits only that region's own randomness changes; the bills, textures and snow after it stay identical. Under `?debug`, log a warning if a region used ≠ K calls. Chunk areas use `hash()` (position-keyed) only, but `SN.drift/slab` call `rnd()`; data items in chunk areas must not call SN (lint by type table).

### 3.8 README (`stage/README.md`, Japanese) update

- Table of files: ファイル / 場所 / 動かせるもの / 消してはいけない名前 (the registry `required` list per area).
- Lock rule per file: `stage-blend:<area>` label; two areas can be edited at once; the same file cannot.
- New types and their custom properties; wall lanterns snap to a wall; 灯りの数は5つのまま (lit count fixed); lane props against a wall have no collider, moved into the street they get one.
- Paths: `path.constable` keeps its shape (north, back south, then east); `path.passerby` has 2 points.
- Export: the same Run Script in any area file; `npm run stage:export` exports every changed area.
- Developer notes: `--area`, `stage:check`, `stage_transfer.py`, rebuild from JSON per area.

---

## 4. Tests per step

Baseline: a worktree of the merge base, served on 5181; branch on 5180; swiftshader, `q=medium`. All runs report 0 console errors.

### 4.0 Shared harness (added in G)

- `stage_layout_test.cjs --chunks a,b` (generalised from `market`) and `--scene lane` (dumps every Mesh/InstancedMesh under the lane roots, which main.js exposes as `__snd.laneRoots` in debug: material signature + world triangles with instance matrices applied, matched by the market's spatial hash, 1e-4). Both also compare: the full collider multiset (all areas, 1e-6), `stage.lamps` **in order**, `post.uniforms.lampPos` slots, `interact` boxes (positions, actions), `__snd.rndSeed` after the build (must equal baseline: RNG parity).
- `stage_rules_test.mjs --area X`: legacy expectations of section 1 as literals (colliders, covers, npc, paths, anchors).
- `stage_roundtrip.cjs --area X` driven by `tools/stage_roundtrip_test.sh X`.
- Budgets: programs **556** in ready / opening / play / pause / roof / inside, lane and tut runs, and equal to baseline; `op2_perf.cjs medium` outside max ≤ 450 calls, inside ≤ 400; `drawcalls.cjs` ext_lane / ext_far equal baseline.
- Behaviour: `drunk_test.mjs`, `tut_train_test.cjs`, `markers_test.cjs` ALL PASS; `op2_t7.cjs` skip == natural end on both pads (pos 1e-6); `road_block.cjs` verdicts equal baseline.
- Determinism: `stage_export.py --area X --check` twice, exit 0; `stage:check` OK.

### 4.1 Per step

| Step | Layout equality | Extra | Round trip (move, export, assert, restore) |
|---|---|---|---|
| G | `--chunks market,stn,alleyN,alleyS,road1,road2,road3,roadEnd` and `--scene lane`: 0 unmatched, all lists equal, seed parity | market.json **byte-identical** (`--check`); the existing market round trip still passes; Test R unchanged; `K_*` counters printed | market: the pilot's stall p02 / barrow trip |
| 1 lane | `--scene lane` 0 unmatched; colliders equal (wall band: no new ones); 5 PointLights at the same positions; lampPos slots equal; rnd seed equal | `drawcalls.cjs` equal; programs 556 incl. the opening (lane pad) and the ladder climb | `prop.lbarrel.b08` (−0.1,−0.3) → (2.0,−2.3): a new collider exists, the player walking along z −2.3 stops at it, ray hit at the new spot; lit lantern 3 x +1: its PointLight and lampPos slot move; `npc.stranger` x 25.6 → 24.0; seed after the build still equals baseline; programs 556 |
| 2 alley | `--chunks alleyN,alleyS,market`; tut covers list equal (barrel now from alley.json); SPOT 2/3, MOUTH, patrol trace equal (sim `updatePatrol` 30 s at dt 1/60: C.x, C.z, C.h per frame vs baseline, 1e-9) | tut_train_test, road_block; `market.json` differs **only** by the removed `tut.barrel` line + sha | `cluster.a02` +1.5 m z (collider and mesh follow); `path.constable` point 1 z −46 → −44 (the constable turns at −44); `tut.barrel` x +1 (cover, hit box, exit point follow) |
| 3 road | `--chunks road1,road2,road3,roadEnd`; dray colliders equal | road_block (walks from TUT_START, flood fill), dray hint fires once | `trough` (−33.3,−56.2) +2 m z; `anchor.dray` z −49.6 → −47.6: the five colliders move, road_block still finds the road shut and the alley route open |
| 4 station | `--chunks stn` | op2_t7 tut pad, flythrough `canopy` shot screenshot within the noise band | `bench` 1 m west: collider follows, the player is blocked |

Pixel diffs (as the pilot's 7.3, 4 views per area) only where triangle equality does not cover a change (the lane's instanced textures).

---

## 5. Risks

### 5.1 Interactions between areas

| Risk | Mitigation |
|---|---|
| **Shared constants** (`ROAD`, `ARCH_X`, `VIA_DECK`, `VIA_H`, `LANE_Z`, `Fz`, `ALLEY_X`) used by several files, and two different `ARCH_X` (−21.2 trigger in stage.js, −19.1 viaduct centre in archtrain.js) | `src/stageconst.js` is the one source; stage.js, lane.js, exterior.js, sleigh.js re-export (imports unchanged); archtrain's becomes `VIA_CX`. Not editable in Blender. lane.js stops importing stage.js (circular import gone). |
| **Items owned by the wrong file**: `tut.barrel` (market file, alley floor); TUT_START (market) on the station apron; `alleyS` chunk reaching x −17 on the road; area borders at the alley mouth (z −52), road/station (z −57), road/lane (the arch) | `tut.barrel` moves to alley in step 2 with `stage_transfer.py` under **both** locks. Lint: an item outside its area's `bounds` warns and names the file that owns that spot. TUT_START stays market (it is the drunk step's start). |
| **Chunk membership**: a prop moved out of its chunk's `vis` rectangle is culled while still visible | `chunk` stored explicitly; lint warns when a centre leaves its chunk rectangle. |
| **New material key in a chunk** adds a draw call (e.g. a lamp in a chunk with no `lampG`) | Static type → keys table; lint errors when a chunk would gain a key. |
| **Lamp order**: `stage.lamps` order and `ext.lamps.slice(0,5)` feed the post lamp slots | Build order = legacy (ids natural-sorted in legacy order); layout test compares ordered lists. |
| **Concurrent edits** (user, Muse, agent) | One file per area; `stage-blend:<area>` label; never hand-merge a .blend (rebuild from JSON, as the pilot). |

### 5.2 Tutorial and opening camera paths depend on positions

The code keeps these paths and zones. `tools/stage_lint.mjs` checks the data against them (node only, imports `stageconst.js` and `flythrough.js` SHOTS):

| Dependent | Check |
|---|---|
| TUT_START, SPOT 2/3, START (−19.8,−2.3), OPENING_START (−24.95,−2.3), tut pad end eye, No. 28 door, house-2 door, ladder foot (3.3,−1.55), stash take box | **error** if a collider covers the point (or within 0.35 m) |
| Arch passage (x −22.6..−15.6, z −5.2..0.6, archtrain ZONE) | **error** if a collider is inside |
| Sleigh tut pad corridor (x −31.4..−25.4, z −72..−40, the low part of the flight) | warning for any collider except the dray |
| Title SHOTS segments (`canopy`, `market`, `alley` at x −55, `dray`, `road`, `door`) | warning if a collider lies within 0.5 m of the camera segment |
| Step-1 done box, ALLEY_IN_Z, step-3 cue box, dray hint radius | warning if a required route cell is blocked; `road_block.cjs` flood fill is the real test |
| Constable path | shape rule (3.4); x inside the alley floor (−57..−53); point 0 south of `tut.barrel`.z + 6 |
| Stranger | x ≥ 18.5 (the vanish trigger is x > 10.5) |
| Laundry, festoon, washing-line ends | within 0.1 m of a wall or a post (warning) |

Moving a prop next to these paths also changes the opening's last frames and the title shots; the step's screenshots are part of the PR.

### 5.3 Determinism

| Risk | Mitigation |
|---|---|
| **Global `rnd()` stream** (textures.js LCG) is drawn by lane.js (16 sites), clutter.js (9), exterior.js (5) and snow ridges (`SN.drift/slab`, one per call, also from stage.js). One added barrel would shift every later texture and snow ridge in the game. | `rndRegion(K, fn)` per data-driven region (3.7); seed-parity test in every step; chunk-kit types may not call SN. |
| Iteration order changes merge order and rnd order | Items sorted by natural id = legacy order; the bootstrap assigns ids in legacy order; Blender `.001` copies sort after. Layout test is order-independent for triangles, order-sensitive for lamps. |
| Export noise | Pilot rules (4 decimals, fixed keys, sha only changes on re-save); `--check` twice. |
| `Math.random` | Only snow flakes and runtime timers (not layout). |

### 5.4 Programs and draw calls

- **PointLights**: the lane's lit lanterns are real lights. Their count is in every program key. Exactly 5 lit (export error otherwise). Stage-kit lamps are not lights (`lamps` Vector3 only), so they are free.
- **InstancedMesh with 0 instances** is never drawn, so its program would not be compiled and the count would drop. `minCount` per lane instanced type.
- **Collider quarter-turn approximation** and the station cart without a collider (equality keeps it; fix in a follow-up commit, Q3).

---

## 6. Open questions (defaults in bold)

1. Lane and exterior as one file `lane.blend`? **Yes** (one street).
2. Move `tut.barrel` to `alley.blend` in step 2? **Yes**, by script, holding both locks.
3. Give the station cart (L101) a collider after the station step? **Yes, separate commit** (gameplay change, not part of equality).
4. Dray editable in z only? **Yes**; the width stays the road's.
5. Market phase 2 (litter, drifts, groundBreakup trails as data)? **Not in this plan**; the market file stays v1 until someone asks.
