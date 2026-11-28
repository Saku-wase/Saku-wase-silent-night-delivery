# Score R5 (final): Opus (rubric items 1–5)

## Method
- I viewed all 14 r5 graded shots, each stacked above its r4 counterpart.
- I cropped these at full resolution: the view-model (ext_lane), the dining chimneypiece, the kitchen range, the ext_far litter, the CHANDLER fascia, the hall end wall, the ext_house cracked sash and the ext_arch vault.
- I checked r5_raw for the hall door and the arch vault.
- I measured mean RGB in the shadow regions the blueprint named.
- The scale is the same as rounds 1–4.

## Summary
R5 fixed most of the r4 regressions:
- the doll's house is now a small, whole, readable toy house (int_playroom);
- PAWNBROKER, CHANDLER and BUTCHER are lettered again;
- the litter reads as dark wet pats with paper, not snow-lumps;
- the No. 28 boards are real planks with battens;
- the overhead washing is gone from ext_up and ext_house, and sits mid-distance in ext_far;
- the pawnbroker's upper storey is brick with sashes;
- the dining table has rimmed plates, glasses and a decanter.

Five things still fall short:
- **View-model hand.** There is still no visible mitten. The box sits on a dark stub above a much larger fur cuff.
- **Dining grate.** It reads as a pink-salmon ladder.
- **Toe lift.** It did not reach target. The kitchen left half is RGB (13,9,8) against a target of ≥ (16,18,24). The playroom floor is (6,5,6).
- **Hall back door.** It is visible in raw but crushed to a blue-grey void in the graded shot.
- **Arch vault.** The new stock brick is graded into a featureless dark-brown wall.

| # | Item | r1 | r2 | r3 | r4 | r5 |
|---|---|---|---|---|---|---|
| 1 | Silhouette and form | 4.5 | 5.0 | 5.5 | 6.0 | **6.5** |
| 2 | Surface materials | 5.5 | 6.0 | 6.5 | 7.0 | **7.0** |
| 3 | Architectural accuracy | 5.5 | 5.5 | 6.0 | 6.5 | **7.0** |
| 4 | Density and storytelling | 4.0 | 5.0 | 5.5 | 6.5 | **7.0** |
| 5 | Lighting and atmosphere | 5.0 | 5.5 | 6.5 | 7.0 | **7.0** |

Mean of items 1–5: **6.9** (r4 6.6). The blueprint expected 7.0 / 7.5 / 7.0 / 7.0 / 7.5. Items 2 and 5 fell short by 0.5 each, because of the grate material, the crushed arch vault and the unmet toe lift. Item 1 is the only item below 7.

---

## 1. Silhouette and form: 6.5
**Why:** The doll's house is now a proportioned, whole toy house with a pitched roof and chimney (int_playroom centre). This is the largest form gain. But the view-model still reads as a box floating on a stub (ext_lane crop), and it is in every frame.

Top 3 defects:
1. **The hand still does not hold the box.** No mitten, palm or thumb is visible. A dark stub sits under the box, and below it is an oversized red sleeve with a fur cuff that fills about 12% of the bottom right of every shot (ext_lane, int_hall, int_dining).
   - File: `src/main.js`, hand block L33–76.
   - Fix:
     - Shrink the cuff and sleeve by 0.75.
     - Bring the mitten forward so the box's base sits *inside* the palm z range, with the palm and thumb wrapping the box's lower front-left edge.
     - Give the mitten a lighter red (0x8a2a2a), so it separates from the sleeve.
     - Accept only if vm.cjs shows ≥ 30 px of palm visible beyond the box outline.
2. **The dining basket grate is a thin pink ladder in front of the register.** It has no basket mass, and the tile cheek still floats proud of the jamb (int_dining left).
   - File: `src/level.js`, B2 grate.
   - Fix:
     - Iron bars at 0x1a1816, roughness 0.6, 0.02 thick.
     - Build a real basket: a front rail plus a 0.12 m-deep cradle.
     - Limit the fire-bed emissive to coals: 0x2a0802 with a few 0x8a2a06 specks.
     - Push the tile cheeks flush with the jambs at x 10.58.
3. **The kitchen range is a box with a flat orange rectangle firebox.** The firebox has no bars in depth, there is no oven-door relief, and a faint arch shape remains on the back plate (int_kitchen centre).
   - File: `src/models.js`, range block L134.
   - Fix:
     - Recess the firebox 0.05 m and put 5 iron bars in front of the glow plane.
     - Add hinge and handle relief on the 2 oven doors.
     - Hide the remaining arch decal (probe px 640,330).

## 2. Surface materials: 7.0
**Why:**
- Gains:
  - The litter is dark brown pats with pale paper (ext_far, ext_arch bottom).
  - The No. 28 boards are planks with grain and battens (ext_house).
  - The pawnbroker upper storey is stock brick (ext_shops).
- Losses:
  - The grate reads as pink plastic (int_dining).
  - The new arch stock brick shows in raw but grades to a flat mud wall (ext_arch left).
  - The boards are near-uniform maroon.

Top 3 defects:
1. **The arch vault is a featureless dark-brown surface** in the graded shot (ext_arch left 40%). The brick courses only read in r5_raw.
   - Files: `src/lane.js` L413–418; `src/level.js` amb.
   - Fix:
     - Raise the vault map's albedo by about 1.4×, or add a 0.15 emissive lamp-wash from the lane lamp side.
     - Keep the soot ramp only on the upper third, so the courses survive the grade.
2. **The board planks are flat maroon with no weathering** (ext_house centre right).
   - File: `src/exterior.js`, the C2 block.
   - Fix:
     - Tint 0x6a5a48 → 0x5a5044, with ±10% per-plank value.
     - Add a lighter sawn top edge and a rain-streak gradient.
     - The nail heads are not visible, so make them 0.02 m and lighter (0x5a5a5a).
3. **The hall encaustic is still near-black and cream with saturated red diamonds** (int_hall floor). This r4 item was never done.
   - File: `src/textures.js`, `encaustic`.
   - Fix: red #5a2a20, black #3a2e26, ±8% per tile, plus a worn sheen path down the centre.

## 3. Architectural accuracy: 7.0
**Why:**
- Gains:
  - The pawnbroker is now brick with sashes over a timber shopfront, which matches the street period (ext_shops).
  - The fascias are restored (ext_shops, ext_far, ext_lane BUTCHER).
  - The dining mantel shelf is present.
  - The planks are battened into the reveal (ext_house).
- Losses:
  - The fascia lettering is partly hidden by brackets.
  - The hall door is still unreadable.

Top 3 defects:
1. **Fascia letters are cut by vertical brackets:** "CI ANDL R" (ext_far left) and "PAWNBI OKE" (ext_shops).
   - File: `src/lane.js` L215–225 (console brackets and signboard layout).
   - Fix:
     - Move the console brackets outboard of the lettering zone, to the board ends, or set them 0.02 behind the sign plane.
     - Alternatively, inset the text so it is laid out between the bracket x positions.
2. **The hall back door and fanlight are not readable in the graded shot** (int_hall centre, px 650,330). They show faintly in raw, so the grade crushes them.
   - Files: `src/level.js`, B3; `src/post.js`.
   - Fix:
     - Raise the fanlight to MeshBasic 0x6a5a40 with visible glazing bars.
     - Add a moonlit glint strip on the door glazing.
     - Alternatively, put a dim wall-sconce emissive beside it.
3. **The cracked sash's "missing pane" reads as a louvred vent, not a pane stuffed with newspaper** (ext_house top).
   - File: `src/exterior.js` L230.
   - Fix: replace the slatted texture with a crumpled newsprint canvas (column text, 0.9 opacity, a slight bulge), and keep the dark crack lines on the neighbouring pane.

## 4. Density and storytelling: 7.0
**Why:**
- Gains:
  - The table story reads: rimmed plates, wine glasses and a decanter (int_dining).
  - The litter reads as dung, ash and paper (ext_far, ext_arch, ext_lane).
  - The washing hangs as a mid-distance line (ext_far).
  - The doll's house and the tinted dolls make the playroom feel owned.
  - Boarded and cracked windows on No. 28 (ext_house).
- Limits:
  - The pawnbroker window is still a mostly blank cream glow.
  - The kitchen story props sit in black.

Top 3 defects:
1. **The pawnbroker window reads as empty cream glass.** The clocks shrank to tiny dots, and the goods silhouettes are illegible (ext_shops centre).
   - File: `src/lane.js`, `shopWindow('clocks')`.
   - Fix:
     - Lower the backlight to 0.5.
     - Draw goods at 0.25–0.4 m scale in 2 shelves (a mantel clock, candlesticks, a flat-iron, boots, a ticket-tagged bundle).
     - Add dark shelf boards, so the glass is about 60% filled.
2. **The dolls are now all upright, and the r4 slumped doll is gone** (int_playroom shelves). The planned k=3 and k=8 leans are not visible.
   - File: `src/level.js`, B5.
   - Fix: apply rotation z ±0.4 to the doll group (not the body mesh only), and lay one doll face-down on the floor by the chest.
3. **The kitchen table props are lost in black.** The floor ember fan is a barely visible dark ellipse (int_kitchen bottom centre).
   - File: `src/models.js`, D4 fan.
   - Fix:
     - Make the fan additive 0x8a3a10 at 0.5 opacity with a radial falloff.
     - Add a candle stub on the kitchen table, emissive only, so the bread, jug and cups read.

## 5. Lighting and atmosphere: 7.0
**Why:**
- Gains:
  - The street keeps its strong cold-and-warm contrast.
  - The lit BUTCHER fascia now lifts the ext_lane left frontage.
  - The kitchen halo arc is mostly gone.
- Losses:
  - The A3 toe lift did not meet its accept criterion:
    - kitchen left half: RGB (13,9,8);
    - playroom floor: (6,5,6);
    - landing lower third: (35,22,14).
  - The graded shot crushes the new arch brick and the hall door.

Top 3 defects:
1. **Black voids persist** (int_playroom floor and lower half, int_kitchen left half, int_nursery floor).
   - File: `src/post.js` L55.
   - Fix:
     - Apply the toe *after* the tonemap and vignette. Measured blacks barely moved, so it is likely applied before the vignette multiplies it away.
     - Raise it to `vec3(.03,.034,.046)` over `smoothstep(0,.16,l)`.
     - Accept only on the measured crops.
2. **The kitchen is still black outside the firebox** (int_kitchen).
   - Files: `src/models.js`, `src/level.js`.
   - Fix:
     - Confirm that `lights.kitchen` (intensity 2, distance 6) is actually in front of the range. The floor shows no warm falloff.
     - Add a cool moon-pool under the kitchen window at the right edge.
3. **The No. 28 upper glass still has a blown, blotchy highlight** (ext_up right window, ext_house top).
   - File: `src/exterior.js`, upper-sash material.
   - Fix: clamp envMapIntensity to 0.4, roughness to 0.35, and normalScale to 0.05 on that material specifically.

---

## Regressions since r4
- **ext_arch:** the vault switched from pale tile to stock brick. The material is right, but the graded shot crushes it to a flat dark-brown wall, and the police notice now floats on a void. There is also a stray red pixel speck at about px (25,195).
- **ext_far / ext_shops:** the restored fascias are partly hidden by brackets ("CI ANDL R", "PAWNBI OKE").
- **int_playroom:** the slumped doll from r4 is gone, so all the dolls stand upright. This is a small storytelling loss.
- **int_dining:** the new grate reads as pink plastic, which draws the eye more than the empty r4 opening did.
- **View-model, all shots:** the cuff and sleeve are now larger and closer, and they occupy more of the frame without showing a hand.

## Future work: the five highest-value improvements beyond this loop
1. **A real hero view-model:** a skinned mitten and sleeve mesh with a grip pose and a sway or breathing idle. It is on screen 100% of the time and is the single biggest perceived-quality lever.
2. **A lighting pass with baked or probe GI for the interiors:** lightmaps or light probes plus per-room fill. This would replace the post toe hack and end the black floors while keeping horror contrast.
3. **Hero-prop form work:** replace the box-built ranges, grates, desks and shopfront goods with modelled, bevelled MeshStandard props (kitchen range, dining chimneypiece, pawnbroker window dressing).
4. **Far-side silhouettes:** jettied upper storeys, tenement rooflines with parapets, dormers and smoke, and volumetric fog shafts from the lamps, to sell the Whitechapel skyline in ext_up and ext_far.
5. **Ground storytelling layer:** decal-based wet kennel streaks, setts with mud-filled joints, puddle reflections with salt rims, horse-dung trails and posters layered at street height, plus 1–2 period figures or silhouettes in windows for life and dread.
