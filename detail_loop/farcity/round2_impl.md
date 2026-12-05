# Far town round 2: implementation notes
Files: `src/cityscape.js`, `src/snow.js` + `src/main.js` (B6 twin, ridge hide flag). Shots in scratchpad `farcity/r2_before_*` (copy of r1_after) and `r2_after_*` (`shot_r2.cjs`, `city.freeze = 41`, 960x540 DPR 1).

## Built
- B6: every snowDust mesh gets a coarse twin (same snowMat, no new program), built at load; ridges within 14 m of the roof path stay full. Shown only while the town shows and (roof or y > 12). snowDust tris 64.8k full / 30.8k twin. Full meshes unchanged.
- B1: landmarks split into 4 culled quadrant meshes (csMarksN/E/S/W); gasholders open prisms + torus girders; viaduct painted-arch geometry; ships 38 -> 26 drawn (layout draws kept). Marks 26.0k -> 20.2k built.
- B3: near and cottage wedges split at 90 m (rings). B8: ridge hides Mid/Far/Cot in N/NE.
- P1: thin dark leaning smoke columns (160 x 5 puffs, 70% S/SE/SW, ESE window clear), no flat caps; darker-than-sky colours; low smog layer in dome shader and hazeT; engine plume (`uTrainP`).
- P2: St Paul's true size at 1500 m (bearing 258), no floodlight; Christ Church 64 m at 282 deg; Tower Bridge open steel frames, scaffold, derricks; gasholders 44/40/34 m with snow crowns; board schools (pale, three gables, turret), nearest moved to (40,180); viaduct with 12 deg kink, dark arches, no-snow deck (mode 3), lit train + tail lamp.
- P3: snow bounce (`uBounce` 1.6, walls ~8-10% of roof snow), brick coursing, per-house soot, soot streaks, stucco ground floors, sash frames, lintels, bricked-up windows, broken sill/coping snow, per-bay shopfronts, warehouse door grid.
- P5: pot cards rewritten (2-4 pots, solid row when small), per-house pitch (`aShape.w`), height jitter, +1 storey in S wedges, roof type mix, 3 model dwellings. P6: cottages 650 within MID_R+60. P7: 20 more rolling lanterns. B2: skyline strip (ring r 980 + arc r 1600 behind St Paul's, window specks, mode 4).
- `aLm` is now vec3 (fog, em, mode). All new randomness uses `rnd3`.

## Skipped
P4 kits (rows are back to back with a 1 m gap, no room for wings); B2 far-lite and painted roof field; B4; B7; P8 melt; yard lamps. Reason: budget and layout.

## Numbers (medium; low/high identical)
- Programs 556 everywhere (ready, opening 0.25 s, play, roof 4 t x 7 yaw), 0 console errors, build passes.
- Opening peak 302 calls / 487.7k tris at t = 10 s (was 490.8k; headroom only 12k). Roof peak 328 calls / 455.9k (path0 WNW, was 473.2k).
- Roof rows (calls/tris): S 176/334k, E 240/356k, N 257/419k, WNW 304/440k, W 283/440k, SW 187/351k, SE 190/361k.
- snowDust twin saved about 34k; marks ~6k. Play start (-30, 1.55, -79) and skip use the same code path as r1.
- Street/inside views: city hidden below y 5, twin swap gated on cityOn; not pixel-diffed (flakes animate).
- Known: opening headroom is thin; gasholder crowns read weakly in roof E; St Paul's is small from the roof.
