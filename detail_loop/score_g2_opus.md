# Score G2: Opus (rubric items 1–5)

## Method
- I put the 14 fixed views side by side (g1 on the left, g2 on the right) at 800 px. I ignored the extra file `ext_house_vis.png`, except to use it for the A1 cull check.
- Full-resolution crops: the view-model (ext_lane 660–1060, 380–720), the ext_up skyline (300–800, 0–380), the ext_lane ground, the ext_far ground and washing, the ext_house sash (culled vs visible), and the dining grate.
- I measured luma with PIL, in 1280×720 space. The scale is the same as G1.

| Measure | G1 | **G2** | Blueprint target |
|---|---|---|---|
| int_parlour p95 | 75 | **83** | ≥ 98 ✘ (r5 104) |
| int_parlour R/B of the p90 pixels | 1.81 | **2.02** | ≥ 1.25 ✔ |
| int_study p95 | 83 | **97 (+17%)** | ≥ +15% ✔ |
| int_kitchen, left half / ceiling band | 24.4 / 14.8 | **27.9 / 18.0** | ≥ 22 / ≥ 12 ✔ |
| int_kitchen disc patch (560–740, 280–400) | 23.5 | 25.2 (+1.7) | ≥ G1 + 6 ✘ (the disc is still visible) |
| int_nursery floor | 19.3 | 21.5 | ≥ 18 ✔ |
| int_playroom, bottom third | 25.5 | 23.3 | ≥ 18 ✔ (but −2.2) |
| ext_lane lantern box (650–730, 200–420) | 39.1 | 41.6 (+2.5) | ≥ +10 ✘ (no cone reads) |
| ext_house: culled vs visible, pixels differing by > 8 | — | **1.77%** | < 1% ✘ |
| int_dining tablecloth p99 | 227 | **236** | — (it now clips) |

| # | Item | G1 | **G2** |
|---|---|---|---|
| 1 | Silhouette and form | 7.0 | **7.5** |
| 2 | Surface materials | 7.0 | **7.5** |
| 3 | Architectural accuracy | 7.5 | **7.5** |
| 4 | Density and storytelling | 7.0 | **7.0** |
| 5 | Lighting and atmosphere | 7.0 | **7.5** |

Mean of items 1–5: **7.4** (G1 7.1).

---

## 1. Silhouette and form: 7.5 (+0.5)
**Why:**
- The present is now about 20% smaller and actually sits in the glove: the fingers rise behind its back-top edge and the thumb laps the front (ext_lane crop).
- The floating tan block in ext_up is gone.
- But the cuff is still a lumpy blob, and green glove patches now show through it *more*. The tall detached stack frame in ext_up is still there.

Top 3 defects:
1. **Green glove polygons show through the cuff in large blotches,** worse than in G1 (all shots; ext_lane px 900–1000, 540–640).
   - File: `src/viewmodel.js` (D4 cuff shrink).
   - Fix:
     - Shrink the glove verts by ×0.85 in a 0.05 m band, not 0.03.
     - Or scale the cuff mesh up by 1.08 and give it `polygonOffset` / renderOrder priority.
     - Check this in vm.cjs at 3 wrist yaw angles.
2. **ext_up: a tall open "frame" stack still reads as detached from any roof,** and a pale grey-blue sheet hangs beside it (ext_up px 500–580, 140–310 and 440–500, 100–160).
   - File: `src/lane.js` (B1 stacks and B3 dormers).
   - Fix:
     - Probe both spots.
     - Close the frame's back face (it is currently 2 thin uprights).
     - Seat the dormer cheek on the roof plane, or delete it.
3. **The present has a dark slab at its base** that reads as a separate block, because its bottom faces are unlit (ext_lane crop, px 760–860, 520–560).
   - File: `src/viewmodel.js`.
   - Fix: give the bottom faces a hemisphere fill (Lambert `emissive` 0x0a0a0a, or a tiny rim). Alternatively, tilt the present 6° toward the camera so less of the underside shows.

## 2. Surface materials: 7.5 (+0.5)
**Why:**
- The chalk puddle crust is gone. The rims now read as darker wet silt (ext_lane and ext_far ground crops).
- The dung trails are irregular.
- The ribbon outdoors is now matte gold.
- But the ribbon still glows like neon indoors (int_hall, int_landing, int_study), the dining tablecloth clips to cream (p99 236), and the arch vault is still smooth render.

Top 3 defects:
1. **The ribbon still self-illuminates in the interiors.** It is the brightest object in int_hall, int_landing and int_study.
   - Cause: the interior keys plus amb 0.9 on the pale #e6c878. The glove light at 0.09 is not the only source.
   - File: `src/viewmodel.js` (ribbon material).
   - Fix: darken the ribbon base to 0x6e5320 and add a per-frame clamp (`ribbon.color.multiplyScalar` keyed to `G.inside`). Accept when the ribbon p95 is below the lamp glass p95 in int_hall.
2. **The dining tablecloth is blown out to flat cream,** so the drape folds are lost (int_dining px 350–850, 250–520, p99 236).
   - File: `src/gi.js` (dining room multiplier) or `src/level.js` (cloth albedo).
   - Fix: set the dining room alpha multiplier to 0.7, or the cloth albedo to 0xcfc6b2.
3. **The arch vault still reads as plaster, with no brick courses** (ext_arch left 40%, luma 41).
   - File: `src/lane.js` (`tileM`).
   - Fix: brick-scale UVs (about 4×8 per m²), plus the stockBrick normalMap at 0.6.
- Carry-over: there is still a faint pale ellipse at some puddle rims (ext_lane px 250–350, 590–650).

## 3. Architectural accuracy: 7.5 (=)
**Why:**
- Gains:
  - The shop glazing is now split by piers into lights of a believable size, with a panelled stallriser (ext_far CHANDLER, ext_shops).
  - The PAWNBROKER window is lit.
  - Both signs are still legible.
- Remaining:
  - The dining grate is unchanged: a thin salmon ladder with a floating tile cheek. D5 was not done.
  - The kitchen range is still a box with a flat orange firebox.
  - The ext_house ground-floor sash is now an empty grey void.

Top 3 defects:
1. **The dining basket grate is still a pink ladder** (int_dining px 0–300, 380–540). This is the third round in a row.
   - File: `src/level.js` (D5).
   - Fix: iron 0x1a1816, a 0.12 m cradle, and the cheeks flush at x 10.58.
2. **The kitchen range firebox is a flat glowing rectangle, and the dark disc is still behind it** (int_kitchen px 520–760, 260–420). D1 was not resolved.
   - Files: `src/models.js` (range); `src/level.js`.
   - Fix:
     - Recess the firebox by 0.05 and put 5 bars in front of it.
     - Run D1's bisect table, which was never pasted.
3. **The ext_house ground-floor sash shows nothing behind the glass, because the interior is culled.** The culled and visible shots differ by 1.77%, against a target of < 1% (ext_house px 450–560, 400–580).
   - File: `src/main.js` (A1).
   - Fix: keep `level.root`'s front-room shell, curtains and lamp visible while the player is within 8 m of the façade (z > −8). Or put a cheap curtain/blind card behind each front sash.

## 4. Density and storytelling: 7.0 (=)
**Why:**
- The dung trails now read as organic.
- The washing is slightly bent but still mostly card-like (ext_far crop).
- There is still no passer-by, no window silhouette and no slumped doll (int_playroom: all 12 dolls stand upright).
- The culled ext_house sash removes a lived-in window.

Top 3 defects:
1. **No slumped or fallen doll** (int_playroom).
   - File: `src/level.js`.
   - Fix: rotate one shelf doll group by z +0.4, and lay one doll face-down 0.4 m in front of the chest.
2. **No passer-by and no lit window silhouette** (ext_lane, ext_far).
   - File: `src/lane.js` (B7, B8).
   - Fix: force `lit` on the tenement sash in ext_lane right (around px 1000,200), and phase-lock the passer-by to the capture time (about 7.5 s).
3. **The washing still reads as flat cards from 15 m** (ext_far px 620–900, 80–200).
   - File: `src/clutter.js` (C3).
   - Fix: raise the sag to 0.08, add a 2nd peg dip, and vary the garment width by ±25%.

## 5. Lighting and atmosphere: 7.5 (+0.5)
**Why:**
- Gains:
  - The warm key is back in the parlour (R/B 2.02; the mantel, rug and tree glow).
  - The study lamp and halo read again (p95 +17%).
  - The kitchen, nursery and ceilings are lifted.
  - The fog is warmer and has more depth.
- Shortfalls:
  - Parlour p95 is still 83, short of the target of 98.
  - The lamp cones are still not visible (+2.5 luma).
  - The lane ends in ext_lane, ext_far and ext_arch are now a flat milky fog wall that eats the skyline.

Top 3 defects:
1. **No visible lamp in-scatter cones** (ext_lane lantern box +2.5 against a target of +10; same for ext_far and ext_arch).
   - File: `src/post.js` (A4).
   - Fix: raise G .08 → .2 and cap at .35, and tighten K to 2.5 for a narrower cone. Verify `lampPos` in q.cjs.
2. **The lane-end fog is a uniform pale wall,** which kills the far silhouettes and the horror depth (ext_lane px 560–700, 220–320; ext_arch px 560–660, 200–300).
   - File: `src/post.js` (`warm` .6 / mist).
   - Fix: set `warm` to .45, and cap the far-fog luma via `min(fogAdd, .18)` so the far gable still silhouettes.
3. **The parlour hero room is still dimmer than r5** (p95 83 vs 104).
   - File: `src/gi.js` (parlour alpha .55).
   - Fix: raise the parlour multiplier to .75, or fire 7.5 → 9. Accept at p95 ≥ 98 without the R/B dropping below 1.6.

---

## Regressions vs G1
- **ext_house:** the ground-floor sash interior is now an empty grey void (A1 cull; 1.77% diff vs visible).
- **int_dining:** the tablecloth clips to flat cream (p99 227 → 236), so the drape detail is lost.
- **ext_lane / ext_far / ext_arch:** the lane end is a milky fog wall, which reduces skyline depth.
- **View-model cuff:** the green glove show-through is larger than in G1.
- **int_playroom:** the bottom third is slightly darker (25.5 → 23.3). This is minor.

## Next steps
1. **Fix the A1 cull leak:** keep the front-room shell visible near the façade, or add sash blinds. Accept when ext_house culled vs visible differs by < 1%.
2. **View-model:** fix the cuff show-through (shrink band 0.05 m, ×0.85), darken the interior ribbon so it falls below the lamp glass p95, and fill the present's underside.
3. **Lamp cones and fog:** A4 G .2 / K 2.5 for visible cones, and `warm` .45 with a far-fog cap so the lane-end silhouettes return.
4. **Long-standing architecture:** the iron dining grate (D5), the kitchen firebox recess and bars, the kitchen disc bisect (D1), and brick UVs and a normal map on the arch vault.
5. **Story props and balance:** the slumped doll, a lit window silhouette or passer-by, washing sag. Bring parlour p95 to ≥ 98, and set the dining multiplier to 0.7 to stop the tablecloth clipping.
