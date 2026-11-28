# Blueprint R2: dark wet street, story density, real silhouettes, and a frame budget
Read: STATE, goal, blueprint_r1, both r1 scores, r1 + r1_raw shots, code. R1 = 5.06. Goal for R2: ≥ 6.8 mean, items 4/1/7/8 ≥ 6.5.
Lowest: 4 density 4.0, 1 silhouette 4.5, 5 light 5.0, 7 consistency 5.0. **Regressions first (R0 items), then the top gains.**

## Measured (renderer.info, 960x540, swiftshader, `node detail_loop/drawcalls.cjs`, one frame)
| view | calls | of which shadow | tris |
|---|---|---|---|
| ext_lane | **2039** | ~1300 | 739k |
| int_parlour | 1630 | ~1300 | 605k |
| int_kitchen | 1676 | ~1300 | 663k |
Scene: 1108 meshes, 30 instanced, 465 materials, **831 shadow casters**, 2 shadowed PointLights (6 cube faces each).
Root causes: (a) every `box/deco` in level.js and every GLB mesh casts shadows; (b) the whole interior (and its 17 lights)
renders while outside, and the exterior renders inside; (c) inline `L({color})` per call defeats per-material merging.
**This alone fails rubric 8 (perf) on integrated GPUs. It is P0.**

## Budget (hard, checked with drawcalls.cjs before hand-in; capture shots with `?nograde` for raw)
- **Draw calls per frame: exterior ≤ 450 total (main ≤ 350, shadow ≤ 100); interior ≤ 400 (main ≤ 250, shadow ≤ 150).**
- Triangles per frame ≤ 450k incl. shadow passes. Materials in scene ≤ 200. Programs ≤ 60 (do not add/remove lights: use `intensity=0`).
- Download: now 9.4 MB. R2 may add ≤ 4 MB (P-D ≤ 1.5 MB GLB, P-A/P-B/P-C ≤ 0.8 MB each new tex). Cap 30 MB.
- Colliders, occluders, interact, hides: untouched (same R1 rule: hide a box with `inv`, add deco beside it).
- No new PointLight, no new shadow caster light. Fake light with additive sprites, emissive and vertex colour.

## Merge plan (each package does its own part)
1. **Shadows (P-C, P-D):** `castShadow` only on meshes ≥ 0.5 m tall that sit in a shadowed light's room (parlour fire, tree):
   level.js L87 `o.castShadow = opt.cast === true` (default false); set `cast:true` only on sofa-area furniture, tree, settee.
   models.js `prep()` L44: `castShadow = spec.cast === true`; add `cast:true` to sofa, armchair, tree, fireplace only.
   level.js `pl()` L505: `shadow.mapSize 256`, `shadow.camera.far = dist`. Target: ≤ 60 casters, shadow calls ≤ 150.
2. **Phase culling (P-C):** level.js builds into `const root = new THREE.Group(); scene.add(root)` and passes `root` as the parent
   everywhere it now uses `scene`; return `root`. main.js (P-C owns these lines only): in `frame()` near L466 set
   `level.root.visible = G.phase === 'inside' || G.state === 'descend'`, and for each `level.lights.*` set `intensity` to 0 while outside
   (store base intensity in `userData.i0`; leave the flicker code multiplying `userData.i0`). Exterior stays visible inside (front windows).
3. **Static merging:** level.js: new `bake(root)` at the end of `buildLevel`: collect meshes with `userData.static` (set by `deco` when no
   parent, not tagged, not returned in refs/interact/hides/occluders) and merge per material with `mergeGeometries` (bake world matrix).
   Expect −150 calls. lane.js: replace every inline `L({color})` inside `put()` (L255 pots, L376 dead-end black, L386-388 church) with
   shared consts; merge all `signTex` fascias into one 1024x1024 atlas (4 rows) = 1 material. exterior.js: police notices + plate into
   one atlas mesh; road decals instanced. clutter.js: bills (6 materials) → one 1024 atlas.
4. Instancing stays `frustumCulled=false` only when the instance spread is > 20 m; otherwise compute `boundingSphere` and cull.

---
## P-A STREET: src/exterior.js, src/clutter.js (+ public/tex slugs it adds)
**A-R1 (regression) road reads as pale concrete; kennel = black slot with oval holes.** exterior.js L131-150.
- Vertex colour `k` (L139): base `0.42 + 0.1*n`, tracks `*(1 - 0.35*track)`, kerb slush only `+0.25*sm(1.05,1.3,s)` with a
  patch mask `hash(floor(x*0.7),side) > 0.55` (breaks into patches). Overall albedo ≈ −40%.
- Material: `pbr('square_cobblestone',{tile:0.6, normalScale:1.6, roughness:0.55})` → 15 cm setts. Dark grout that survives 540p:
  clone the material and in `onBeforeCompile` darken by 0.5 where the sampled tangent normal `z < 0.92` (joint edges).
  Wet wheel tracks: write the track mask to vertex `color.b` (keep r = g = k) and in the same hook `roughnessFactor *= mix(1.0, 0.45, mask)`, and feed `vColor.rrr` to diffuse.
- Kennel (L146-148): `kg = PlaneGeometry(56,0.3,224,1)` and displace each vertex to the road's own height minus 0.004 (reuse the
  crown formula) so it never floats; colour 0x0a0806, roughness 0.08. Remove the separate polygonOffset.
- **The ovals are the puddles** (clutter.js L88-96) at y 0.016 floating 4-5 cm above the kennel trough. Move every puddle to the wheel
  track (`z = -2.3 ± 0.62`), y = roadHeight(s=0.62) + 0.003 = −0.006+0.003 (export a `roadY(z)` helper from exterior.js? No: files are
  disjoint, so duplicate the 3-line crown formula in clutter.js with a comment). Sizes 0.5-1.2 m, irregular: alpha canvas of 3 blended
  ellipses, rim 0.25 opacity. 2 more puddles at the kerb by the pub step (x≈13.5) and under lamp x=2.9 so a lamp reflects in it.
**A-R2 (regression) police notice beside the pawnbroker gone**: lane.js owns that wall; P-B restores it (see B-R1).
**A1 lamp pools and reflections (item 5).** L397-399: delete the 0.9x5.5 streak at y 0.055. Instead per lamp: (a) a vertical
  stretched reflection sprite-plane on the road: 0.25 x 1.6 m, additive, opacity 0.35, `depthWrite:false`, oriented along z toward the
  camera-average (z from lamp to road centre), y = roadY + 0.004; (b) a warm vertex-colour pool baked into the flags and road colour:
  `k *= 1 + 0.9*exp(-(d/1.6)^2)` tinted (1.0,0.75,0.45) where d = xz distance to each lit lantern; between lamps tint (0.85,0.9,1.0).
**A2 our ground windows read as shop glazing with a double grid and a blown cream backing** (ext_lane right, ext_arch). Cause: the
  exterior 2-col sash (L188) plus the interior `win()` 3x3 bars (level.js L311) and 0.5 lace behind. Exterior part: glass L104 opacity
  0.5→0.82, colour 0x141a1a; No. 28 ground sashes (L304) → `cols 2, rows 2` (2-over-2, 0.9 m panes), reveal 0.10→0.15. Interior part in P-C.
**A3 chimneys and roofline invisible (items 1,3).** L323-330: stacks `BG(1.0,2.6,1.3)` → height 3.6, base +0.5 so pots clear the
  cornice line from street eye height (check ext_far, ext_lane: pots must silhouette against the sky band). Pots 4→3-5 per stack, heights
  0.3/0.45/0.6. Add per stack 1 smoke card (additive? no: normal blend, 0x6a6660, opacity 0.18, 1.2x2.5 m, billboard Y, slow uv scroll in
  `snow.update`). Rim-light stacks: 1 lit dormer per 3 plots (emissive 0x5a3a18 plane 0.6x0.8) in the front roof slope.
**A4 decay on facades (item 4).** `plot()` L256: `boards: i === -3` → boards on plots −3 and 4 (visible in ext_house/ext_far); add
  `cracked:true` on plot 3 upper (alpha canvas star crack + a newspaper patch pane, 512 px). Torn-bill clusters (3 layered sheets, atlas)
  beside every police notice and on No.26 at x≈−1.2. "ROOMS TO LET" card (0.3x0.2, ink on buff) in plot 5 ground sash, inside glass.
**A5 litter in camera (item 4; clutter.js L72-87).** Cluster centres move into view lines: kerb at z −1.2 and −3.45, x ∈ {−14,−11,−7.5,
  −4,0.5,3,6,9.5,13.4,16,20}. Per cluster: dung 5-9 pieces (`IcosahedronGeometry(1,1)`, s 0.035-0.05, flattened 0.45), straw 3-5 cards
  0.3-0.45 m with 2 crossed planes (stand 2 cm), paper 1-2 darker (#8a8270) crumpled (PlaneGeometry 4x4 with random z ±1 cm), glass
  shards at 2 clusters, ash 1. Add a horse-dung + straw heap 0.6 m at the pub step and a cabbage-leaf/peel scatter at the butcher.
  All y = local road/pavement height + 0.005 (pavement top = 0.12).
**A6 washing line = floating cards (ext_far).** clutter.js L57-70: cloths get cut-outs via one 512x256 alpha atlas (shirt with sleeves,
  long-johns, sheet, apron, stockings pair) mapped per cloth; vertical gradient darker/wetter at hem (×0.55), overall ×0.6; sag 0.35→
  0.15 m per span and rope Ø 6 mm (`TubeGeometry(...,0.006,5)`); 2 pegs per cloth (instanced 0.012x0.06 boxes, 0x5a4a30); cloths
  swing 1-2° with `Math.sin(t)` in an onBeforeRender (cheap, 1 mesh). Second line between jetties at x≈−6 (no cloth over the camera).
**A7** the ext_up "floating slab" is the timber jetty soffit: fixed by P-B (B1/B2). The held gift box near-plane clip is out of scope.
Gains: 2 +1.0, 4 +1.5, 5 +1.0, 8 +0.5.

## P-B FAR SIDE: src/lane.js (+ public/tex slugs it adds)
**B-R1 (regression) restore the POLICE NOTICE beside the pawnbroker:** L328 `i % 3 === 1` skips i=4 (PAWNBROKER). Change to
  `[1,2,4,6].includes(i)`, z offset +0.43 for timber; add layered torn bills next to two of them (own atlas, 1 material).
**B1 jetty brackets and pent slab still blocky (item 1 top defect).** L97 `alongX` curveSegments 4 → 16. L104 `bracketShape` →
  real knee brace: outer edge straight on wall and under beam, inner edge concave quarter-ellipse (`absellipse` centre (D,−V), radii
  D−0.12, V−0.12, 16 segs), plus a 6 cm bead on the soffit; extrude 0.12 with `bevelEnabled:true, bevelSize 0.008, bevelThickness
  0.008, bevelSegments 1`. Add a turned pendant drop (Lathe, 0.25 m, 8 segs) under each bracket tip.
  L196 jetty joist slabs `bx(oak, wd+0.25, 0.22, 1.4)` → soffit board 0.03 thick + joists 0.10x0.14 at 0.4 m centres with exposed
  ends 3 cm proud of the bressummer. Same for the 2nd jetty (L196 second call). This removes the floating-slab read in ext_up/ext_shops.
**B2 upper storeys float; flat underside / tall boxes (ext_up).** `floorUp` L177: give each upper floor a sill beam 0.18x0.2 with
  ovolo, and close the plaster box underside by the joist soffit above. Gable prism L203: add 0.3 m eaves overhang with a fascia board and
  slate texture (`pbr('roof_slates_02',{tile:1.2,tint:0x6a6e78})`, metricUV) instead of flat `slate` Lambert.
**B3 consistency: half-timber/rubble vs stock brick (item 7, Sonnet defect 1).** Keep timber for CLOTHIER and PAWNBROKER only (old
  Tudor survivors are period-plausible). BUTCHER and CHANDLER: re-skin uppers as 3-storey London stock brick shops: `brickP` →
  `pbr('slumped_mortar_brick',{tile:1, tint:0xa89070, vertexColors:true})` (same slug/tile as our terrace, read-only reuse) with
  sash windows (local `sash()`), stone sills, parapet + cornice; keep their timber shopfronts. Stone tenements: tint 0x77706a → 0x5e5852,
  soot strength 0.55→0.7 so ashlar reads as soot-black, not rubble beige; set `old_stone_wall` normalScale 0.6.
**B4 shop windows oversized and texture-bug "city"/oval glass (items 6, 8).** L163-170: glazing height 1.6 → 1.25 m over a 0.7 m
  panelled stallriser (two fielded panels, rb oak), sill 0.06 proud; glazing bars 6 cols x 2 rows (transom at 0.35 from top) with
  2 cm bars and 5 cm stiles. `shopWindow()` L13: remove the stepped/ellipse silhouettes at `g.scale(8,8)` (they render as building/oval
  blotches). Draw at 512x320 native: warm gradient #c8904a→#4a2a10 at emissiveIntensity 0.35 (was 0.6), soft 2-3 shelf lines, 6-10 small
  goods with highlights (meat: hooks + hanging joints at 1/3 size with darker red; clocks: dials with rims; jars: glints). Add a 0.15 m
  reveal (glass set back) and a gas bracket glow sprite inside top (shared additive material).
**B5 arch brick stretching (Sonnet 7.2).** L337-347: vault/side tile UVs are fine; the stretch is the brick `faceGeo` Extrude (UVs in
  shape units at tile 1.2 but `ExtrudeGeometry` side walls get length UVs) and the `metricBox(LEN, …, 16)` slab. Run `metricUV(geo,'x')`
  on `faceGeo` after the rotateY, and on the top slab use metricBox (already) but tile 1.2 → keep one `brick` material (no `brickP`).
**B6 density on the far side (item 4).** Shutters on 2 tenement ground windows (one hanging off one hinge, 12° rotated); 1 broken
  pane per tenement (dark shape + cardboard); laundry poles (2 m rod + 2 cloths, reuse P-A's look locally) from 2 tenement windows;
  a "LODGINGS 4d" painted board at the close entrance; coal sacks (3, squashed spheres 0.4 m) by the warehouse door; a pail and broom.
Gains: 1 +1.5, 3 +1.0, 6 +1.0, 7 +1.5, 4 +0.5.

## P-C INTERIOR: src/level.js, src/textures.js, src/main.js (only the phase/light lines of Merge plan 2)
**C-R1 (regression, item 5 top defect) moonlight shafts = grey slabs.** level.js L542-547 + textures.js L224 `shaftTex`:
  256x512 texture with gaussian falloff on all 4 edges (`exp(-((u-0.5)/0.28)^2)` x `exp(-((v-0.15)/0.6)^2)`), 2-3 dark sash-bar
  stripes, 40 faint dust streaks; colour rgba(108,122,144). Material opacity 0.22, `fog:true`. Per window 2 crossed planes (±25° about
  the shaft axis), plane widths ×0.85, end 0.4 m before the floor and fade out where it meets props (`onBeforeCompile`: multiply by
  `smoothstep(0.0,0.6, distance to camera)` so close-up shafts vanish instead of cutting the view). Keep renderOrder 3.
**C-R2 (regression) parlour window blown cream.** L409 lace: `L({color:0x8a8478, transparent, opacity:0.3, depthWrite:false})`, no
  emissive; front `win()` glass L311 `opacity 0.32 → 0.55`, colour 0x0e1622. Add a cold street card 1.2 m behind the front windows
  (outside the facade, z −1.4) only visible from inside: `windowTex('street')` at 512x384 with a distant lamp glow, `fog:false`, 0x6a7a90.
  Interior front windows: inner sashes 2-over-2 (cols 2, only the meeting rail) to match P-A's exterior sash so the street sees one grid.
**C-R3 (regression) dining floor speckles.** textures.js `boardsTex` L171-185: boards 9 cm at 0.72 m tile → 8 boards ✓; remove the
  `rgba(255,220,170,.05)` highlight strip and any `rnd()` 1-2 px specks in `paperAge` when used for floors (add `paperAge(g,S,S,{floor:true})`
  that skips specks). Per-board tint ±8%, nail heads only at board ends, contrast ≤ 20%. Mipmaps on.
**C-R4 (regression) landing/nursery wallpaper blobs.** L99 `nrmPaper` tile 1.06 → 0.5, normalScale 0.7 → 0.3 (L102). Landing and
  first-floor hall (`wallP`, L177-178) → `paper(hallPaper())` with a per-room tint (multiply 0.9), playroom → `nurseryPaper` tinted
  0x9a9080. One wallpaper family for the house (fixes Sonnet 7.3).
**C1 dolls and toy chest primitives (item 1).** L476-486: doll bodies → one `LatheGeometry` bell skirt (r 0.03→0.075, 0.18 h, 12 seg)
  + arms (2 capsules) merged, as one InstancedMesh (12) with per-instance dress colour (4 faded tints) and a lace collar ring; heads stay
  spheres (refs.dollHeads animation keeps working). Vary shelf heights 1.15/1.75 → 1.05/1.6 and stagger dolls (lean ±6°, one fallen).
  bigDoll same lathe at 2x with a bonnet (half sphere + brim). The cream "pedestal column" in playroom = the `dollhouse` box when the GLB
  fails: check console; P-D re-exports.
**C2 milk (anachronistic carton).** L446: `deco(0.08,0.2,0.08,M.cream)` → Lathe stoneware jug (profile 8 pts, r 0.05, h 0.18, 12 seg,
  0xc8bfa8 with darker lip) + a tin can lid; keep `milk` ref (the same object, swap geometry so refs/hit keep working).
**C3 window backdrops are boxes (int_study/playroom/parlour).** textures.js `windowTex('yard')` L71: 1024x768 painted roofline card:
  slate roofs, 6-10 chimney stacks with pots, 2-3 dim lit windows, sky gradient #1a2433→#0a0f18, moon haze; use for the yard windows (L326).
**C4 empty black frames / mirror (item 4).** Frames over parlour mantel and dining sideboard: replace flat black quads with a 256x320
  "oil portrait" canvas (dark varnish brown, vignette, a pale face oval, craquelure lines) in a gilt frame (4 extruded ogee sticks).
  Landing mirror L493: colour 0x2a3340 → MeshStandard 0x1a2026 roughness 0.15 so lamps glint. Add 2 more frames on the hall stair.
**C5 small story props (item 4), all `deco`/merged:** knitting basket with needles by the settee; newspaper on the hall stand (paper
  canvas, folded 2 planes); 3 Christmas cards on the parlour mantel; a half-eaten mince pie plate; a coal scuttle by each grate; boots
  by the back door; a child's slate and chalk in the playroom; a cot blanket hanging off the rail. Each ≤ 300 tris.
**C6 kitchen range/table scale (Sonnet 6.2).** Table fit stays 1.4 wide (correct for a 1.4x0.9 deal table); move props onto it to
  sell scale: loaf, bread knife, 3 cups, the new jug, a candle stub. Range: P-D replaces the GLB; keep the TAG box and collider.
**C7 lantern cone hard edge (Sonnet 8.3)** = the shafts (C-R1). Contact-shadow strips: alpha 0.35 → 0.25, depthWrite false.
Gains: 5 +1.5, 2 +1.0, 4 +1.0, 1 +0.5, 7 +1.0, 8 +1.0 (with the budget).

## P-D MODELS: tools/blender_detail.py, src/models.js, public/models/*.glb|json, CREDITS.md
**D-R1 (regression) dining grate mis-rotated / panel sticks out.** models.js L36-37 `smallgrate`: verify the file's front in Blender
  (render a front ortho to scratchpad). If the mantel shelf projects along −z in the file, set `front:'-z'`. Re-export with the firebox
  as a separate dark material, an arched cast-iron register (Ø-top 0.55x0.7), tiled cheeks (5 tiles each side, 512 px tile canvas),
  hearth slab 0.12 proud. Fit `['w',1.4]`, back `['x',10.6]` dining / `0.4` nursery stays.
**D1 kitchen range is a floating white slab (Sonnet 6.2, 8.3).** New `kitchenrange()` in blender_detail.py: black-leaded range 1.2 w
  x 0.9 h x 0.6 d, oven door left, firebox with bars centre (emissive 0x6a2a10 strength 1.5), boiler right, brass rail, hob plates,
  over-mantel shelf at 1.5 m with a plate rack and 3 plates, iron hood 0.9 x 0.6 into the flue. PLACE `range: {file:'kitchenrange',
  front:'+z', face:'-z', fit:['w',1.2], at:[7.9,0,null], back:['z',10.95]}`; delete range.glb if unused (saves 79 KB).
**D2 kitchen/dining tables flat white (item 2).** In `kitchentable()` and `diningtable()`: bake a 512 px wood albedo (Wave texture,
  bands 40, distortion 6, colour ramp #b8a07a→#8a7050 for scrubbed deal, #4a2a16→#2a160a mahogany) into the base colour with the AO,
  UV-unwrap with Smart Project 0.02 m margin; 4 cm visible top edge + 10 cm apron. Re-export both.
**D3 gas fittings (they read "modern globe"; item 3/5).** `gasbracket()`: brass swan-neck 0.35 m, cock key, etched-glass tulip
  shade (emissive 0xffd9a0 strength 2, faceted 8). `gasolier()`: 3-arm, 0.7 m drop, ball-and-chain counterweight. PLACE:
  gasbracket at the 5 C8 pendant positions (level.js L536 list) as `clones`, gasolier in parlour (1.8,·,2.6) and dining (8.9,·,2.9).
  P-C hides its sphere globes by giving them `userData.tag='gasglobe'` and `level.props.gasglobe` (P-C adds the TAG wrapper
  `TAG='gasglobe'` around L537; a missing GLB only leaves the sphere).
**D4 storytelling props (item 4):** `mantelclock` (black slate, 0.3 m), `frame_l`/`frame_s` gilt ogee frames with a dark portrait
  material slot (P-C supplies the canvas by material name `portrait`), `coalscuttle`, `fender`, `fireirons`, `basket`. PLACE without tags
  (new entries need no placeholder): clock on parlour mantel (0.55,1.2,2.6 face +x), fender + irons at each grate, scuttles beside.
  `toychest` re-export with iron straps + hasp; `dollhouse`: make sure it is not a cream column (check playroom shot); fit h 1.35.
**D5 shadows/size:** `prep()` per Merge plan 1; `cast` flag in PLACE. Each GLB ≤ 120 KB, meshopt, ≤ 4k tris; drop the duplicate
  `.json` fallbacks? No (some hosts need them): but regenerate them so they match the new GLBs.
Gains: 1 +1.0, 3 +0.5, 4 +0.5, 7 +1.0, 8 +0.5.

---
## Order inside each package
P0 budget items (Merge plan rows owned) → regressions (A-R1, B-R1, C-R1..R4, D-R1) → silhouette (B1, B2, C1, D1) → density (A4, A5, A6,
B6, C4, C5, D4) → the rest. Hand-in requires: `node detail_loop/drawcalls.cjs` numbers inside the budget, `node detail_loop/capture.cjs
detail_loop/shots/r2_<pkg>` with no new page errors, colliders count unchanged (`level.colliders.length`, exterior colliders length logged).

## Ownership (disjoint)
| Package | Files | Notes |
|---|---|---|
| P-A Street | src/exterior.js, src/clutter.js, public/tex new slugs | duplicates the crown formula in clutter.js; imports nothing new from lane.js |
| P-B Far side | src/lane.js | reuses `slumped_mortar_brick` read-only |
| P-C Interior | src/level.js, src/textures.js, src/main.js (phase/light lines only) | adds TAG `gasglobe`, material name `portrait` canvas via `level.portraitTex` |
| P-D Models | tools/blender_detail.py, src/models.js, public/models/*, CREDITS.md | reads `level.portraitTex` if present |
pbr.js, post.js, child.js: edited by nobody. Shared contract only: `level.root`, `level.props.gasglobe`, `level.portraitTex`, PLACE `cast`.

## Expected R2 scores
1 → 6.5, 2 → 6.5, 3 → 6.5, 4 → 6.5, 5 → 6.5, 6 → 6.5, 7 → 6.5, 8 → 7.0 (with the budget met). Mean ≈ 6.6. R3 then pushes 7→8.
