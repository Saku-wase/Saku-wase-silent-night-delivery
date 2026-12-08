# Far town round 7: judge scores (Sonnet), AFTER state

Viewed r7_before/after circle, approach, op5, op7.5, roofN, roofSW; r7_cmp_S_SE, r7_cmp_ap; r7_motion_circle strip. Screenshot-only, strict. Same rubric as round 6.

| # | Criterion | R6 | R7 | Notes |
|---|-----------|----|----|-------|
| 1 | Crowded density / clutter | 7.5 | 7.5 | Unchanged. Market stalls (S4) are not visible in approach/op frames (impl admits 3-6 px). op carpet still a tiled field. |
| 2 | Roofline variety | 7.5 | 8 | The camouflage blobs are gone (cmp_S_SE: before has black-and-white cow-patch roofs, after has clean snow planes and small dormers). Real fix, visible. Far rows still gabled prisms. |
| 3 | Chimney and smoke | 8 | 8 | Same. Smoke plumes still good. |
| 4 | Landmark prominence | 7.5 | 7.5 | Spire and St Paul's dome read in op5/op7.5; Tower Bridge still a small gantry. S6 skipped. Circle still has one large flat tan block (not the school) that reads as cardboard. |
| 5 | Shape complexity | 7 | 7 | Houses are still prisms. Wall stipple is gone (roofN wall is clean, brick/windows read), a quality gain but not shape. |
| 6 | Life and clutter | 7.5 | 7.5 | Strip frames show no visible window/lamp flicker; the only change is a large soft white steam blob that looks like a pasted sprite. River streaks in op5 are a faint band, not 4 broken streaks. Impl's "57-94 % changed" is contaminated by smoke, train and HUD, and the street is borderline. |
| 7 | Winter atmosphere | 8.5 | 8.7 | Blacks no longer a slate-blue fog; roofN has warm brick, deep but readable. Snow roofs cleaner. Left-foreground wall in roofN is still near-black. |
| 8 | Period detail | 7.5 | 7.7 | Cleaner brick and sash windows in roofN help; washing in roofSW still good. School recolour not visible from the camera. |

**Overall: 7.9 / 10** (R6 7.6, +0.3). This is a bug-fix round and the gain is exactly there: blobs, stipple and lifted blacks. Nothing new was added for life or landmarks, so those criteria did not move.

## Against the goal
- Snow roofs: cleaner and consistent, but coverage target missed (24 % and 13 % of pixels L>110 against 80 %). The roofs are mostly wall faces, so this is a measurement mismatch, not a visual fail.
- Mid walls: stipple fixed (checker 2.08 -> 0.52).
- Life: not met. No visible flicker in the strips; reflections weak.
- Landmarks: Tower Bridge not met; set-pieces still unreadable at range.

## Top 3 remaining gaps and fixes
1. **Life is invisible.** Window and lamp flicker, and the river streaks, are not perceivable in strips or op5. Fix: make flicker readable (per-window on/off events of 1 in 8 with a 1.5-3 s ease, warm-to-dim by 40-60 %, non-periodic hash on floor(uTime*.4+cell)); raise the river streak gain to about .6 with 6-10 distinct segments below the bridge, and check by diffing op5 frames 2 s apart. Also remove the oversized steam sprite blob: scale it to 40 % with a soft alpha falloff.
2. **Tower Bridge and set-pieces still small.** Apply the skipped S6: scale the chapel spire, market-hall ridge and viaduct parapet 1.25x vertically; make Tower Bridge towers about 1.6x taller with a lit staging band and em ridge glow, so it is above 60 px in op5. Replace the flat tan block seen in circle with a darker soot-brick, windowed mode-4 box (same fix as the school).
3. **Near-black foregrounds and unseen market.** The roofN left wall and roofSW lower-left stay crushed. Add a faint warm bounce (about .02 toe on lit-side walls, or a rim from the nearest lamp) and some lit windows on near walls. For the market, move the stalls to a spot the opening path actually faces (or add a warm glow disc and awning colour contrast at 100 m) so they are visible in approach/op7.5.
