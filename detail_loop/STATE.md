# Detail loop — state

Goal: remove the toy/voxel look from the Whitechapel lane (exterior) and the house (interior architecture, furniture, props). Characters out of scope.

## Decisions (agreed with the user)
- Budget: 30 fps+ on an ordinary integrated-GPU laptop; total download ≤ 30 MB.
- Models: Blender (bpy, `/tmp/.../scratchpad/sf/bvenv/bin/python`) or Sketchfab CC BY / CC0 / Free Standard picked automatically (credit in CREDITS.md + clear screen). Sketchfab API: api.sketchfab.com (rate-limits; pause 60 s on 429).
- Textures: Poly Haven CC0 (api.polyhaven.com / dl.polyhaven.org reachable; ambientCG is blocked). Otherwise high-res procedural.
- Keep the post grade (sepia, grain, fringing). Judges look at graded shots; raw shots (?raw) as reference.
- Rubric (each /10; 10 = best small-team indie horror):
  1 Silhouette & form, 2 Surface materials, 3 Architectural accuracy, 4 Density & storytelling, 5 Lighting & atmosphere → judged by **Opus**
  6 Scale & proportion, 7 Consistency, 8 Technical quality (floating/intersecting, z-fighting, stretching, perf/size) → judged by **Sonnet**
- Stop: mean of 8 items ≥ 8.0 AND no item < 7, or after 5 rounds.
- Each round: (1) Haiku research → goal.md (2) Opus blueprint (3) Sonnet implements (4) judges. Report to the user after each round.

## Rounds

## Token-saving rules (user request: save tokens without losing quality)
- The lead does NOT view screenshots; judges/designers read image files themselves.
- Every agent writes full output to detail_loop/ files and returns only a ≤150-word summary.
- Haiku research is done once (goal.md); later rounds only patch it if judges flag missing references.
- Implementation by Sonnet; Opus only for blueprint + rubric items 1–5.
- Reports to the user: short score table + key changes.

### Round 1 (blueprint_r1.md; WP-A exterior, WP-B lane+clutter, WP-C interior shell, WP-D 14 Blender props)
Scores: 1=4.5 2=5.5 3=5.5 4=4.0 5=5.0 (Opus) | 6=5.5 7=5.0 8=5.5 (Sonnet) → mean 5.06. Not done.
Size: models 5.1MB + tex 4.3MB. ~334k tris, 767 meshes, 315 materials.
Regressions: moonlight shafts (hard grey slabs), parlour window blown out, road reads as pale concrete, dining grate rotation, floor speckles.
Details: score_r1_opus.md, score_r1_sonnet.md. Note: `?raw` conflicts with Vite → use `?nograde`.

### Round 2 (blueprint_r2.md; P-A street, P-B far side, P-C interior + culling, P-D models)
Lead: mergeStatic() in models.js (one mesh per material per GLB prop) → draw calls ext_lane 945→422, parlour 828→363, kitchen 873→420.
BUG found after capture: mergeStatic applied the matrix to quantized (meshopt) attributes → tree/fireplace shredded in r2 shots. Fixed (convert to float first). r2 scores for the parlour are depressed by this.
Scores: 1=5.0 2=6.0 3=5.5 4=5.0 5=5.5 (Opus) | 6=6.0 7=5.5 8=5.5 (Sonnet) → mean 5.5 (r1 5.06). Not done.
Size 9.8MB, 457k tris. Remaining (judges): dining chimneypiece missing, street card leak (level.js ~L319), shaft bars, notices on glass, shop glazing ~3m, arch brick UV streaks, floor specks, litter not visible near cameras, re-grade cool shadows/warm islands.

### Round 3 (blueprint_r3.md; P-A grade+SSAO+hand, P-B interior lights/moon-pool/speckle fix, P-C street, P-D lane+models)
Scores: 1=5.5 2=6.5 3=6.0 4=5.5 5=6.5 (Opus) | 6=6.5 7=6.0 8=6.0 (Sonnet) → mean 6.06 (r2 5.5). Not done.
Draw calls 430/229/372/433, ~500k tris street, 9.8MB.
Remaining: arm/gift box primitive+clipping, playroom plinth & nursery dresser boxes, dining chimneypiece depth, kitchen firebox glowing panel + near-black kitchen, black slab on sideboard, flat sky, chimney pots/litter/boarded window not in frame, shop/pub glazing ~3m, pawnbroker Tudor/rubble clash, arch vault UV streaks, flat washing/awning cards, police notice missing, grain up.

### Round 4 (blueprint_r4.md, causes probed in live build; probe.cjs added)
Scores: 1=6.0 2=7.0 3=6.5 4=6.5 5=7.0 (Opus) | 6=7.0 7=6.5 8=6.5 (Sonnet) → mean 6.63 (r3 6.06). Not done.
Draw calls 447/228/382/444, ~505k tris, 9.8MB.
Regressions: PAWNBROKER/CHANDLER signs blank (lane.js ~L220 flush), dollhouse huge blocky box in playroom, hand hidden/present floats, litter white lumps, boards noise strips, draw calls up.

### Round 5 (final; blueprint_r5.md)
Scores: 1=6.5 2=7.0 3=7.0 4=7.0 5=7.0 (Opus) | 6=7.5 7=7.0 8=7.5 (Sonnet) → mean 7.06 (r4 6.63). Max rounds reached → loop stopped.
Draw calls 396/181/331/397, ≤490k tris, 9.8MB, itch zip 7.7MB.
Open: silhouette 6.5 (first-person mitten/box), dining grate reads pink ladder, kitchen too dark, hall door crushed, arch vault flat after grade, CHANDLER lettering cut by brackets, gift box overlaps glove. Future work: score_r5_opus.md.

### Graphics pass G1 (blueprint_g1.md; A gi.js+shafts, B lane skyline/signs/life, C street ground, D kitchen/hall/present)
Scores: 1=7.0 2=7.0 3=7.5 4=7.0 5=7.0 (Opus) | 6=7.5 7=7.0 8=7.0 (Sonnet) → mean 7.13 (r5 7.06).
Draw calls ext_lane 459, ext_far 228, parlour 332, kitchen 398; ext_lane ~587k tris.
Regressions: parlour warm highlights lost, study flatter, lamp shafts not visible, chalky puddle rims, floating masses in ext_up, present floats/ribbon glows, perf up.

### Graphics pass G2 (final; blueprint_g2.md)
Scores: 1=7.5 2=7.5 3=7.5 4=7.0 5=7.5 (Opus) | 6=7.5 7=7.5 8=8.0 (Sonnet) → mean 7.5 (G1 7.13).
Draw calls ext_lane 259 / ext_far 175 / parlour 331 / kitchen 398; ext_lane 384k tris; real size 9.0 MB.
Open: ext_house window empty after interior cull, dining tablecloth blown out, lane end flat milky fog, glove shows through cuff, lamp cones weak (+2.5 luma), kitchen disc/black wall, pink dining grate, present still big/blocky, ext_up floating mass, ribbon glow indoors.

## G3: the 6 remaining issues (blueprint_g3.md, result_g3.md)
- All 6 pass their numeric checks.
- One Opus visual check on the final crops:
  - cuff show-through fixed in the ext_lane crop (the ext_house/kitchen shots were taken before the cuff fix);
  - ext_up stack now has a solid body under it;
  - the kitchen disc is gone, with a faint ring left on the range front.
- Estimated score: about 7.7. Items 1, 5 and 7 go up by 0.5 each.

## H1–H2: light/post, snow, materials, quality setting (2-round loop)
- H1 (Opus): mean about 6.9.
  - The interiors improved: wallpaper, dado, wood, arch brick.
  - The exterior regressed: the wall cling snow and the over-wide bloom glowed as blotches, and High blew out to white.
- H2: cling snow limited to horizontal faces; bloom only from emitters; High shafts capped. Every numeric check passes except ribbon vs the hall lamp glass. The ribbon is lit gold paint, not bloom, and visually fine.
- Opus score H2 from the contact sheet: 1=7.5 2=8.0 3=7.5 4=7.5 5=8.0 6=7.5 7=8.0 8=8.0, mean about 7.75.
  - Left for later: the near-window frost is quite dense; tablecloth folds are still mild.
