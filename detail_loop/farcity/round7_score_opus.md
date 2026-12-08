# Far town, round 7: judge score (Opus, strict)

## Inputs and method
- **Shots:** all 11 `r7_before_*` / `r7_after_*` pairs (roof N/E/S/SE/SW/WNW, op5, op7.5, approach, circle, train), plus `r7_cmp_S_SE.png` and `r7_cmp_ap.png`.
- **Motion:** `r7_motion_{circle,S,SW}.png` (6-frame strips, uTime steps, not real time) and their `_heat` maps.
- **Crops:** 2x to 3x nearest of the op5 river and Tower Bridge, the roof SW left (gable, laundry, mid roofs) and right (St Paul's) halves, and full-frame before/after stacks of roof N, E, WNW, SE, circle, op7.5 and train.
- **Own luminance check:** frame mean and 10th percentile, rows 150 to 540.
- **Scale:** 9 px/deg. A 9 means a premium matte-painting backdrop.
- **Scoring:** from the pixels only, on the same rubric and scale as round 6.

## Own luminance (rows 150 to 540, before -> after)

| View | mean | p10 |
|---|---|---|
| roof N | 49.6 -> 38.5 | 22 -> **12** |
| roof E | 64.3 -> 58.0 | 21 -> **12** |
| roof WNW | 60.7 -> 54.7 | 23 -> **13** |
| roof SW | 67.2 -> 65.6 | 24 -> 19 |
| roof S | 66.0 -> 63.5 | 29 -> 27 |
| roof SE | 72.4 -> 69.1 | 28 -> 27 |
| approach | 91.4 -> 88.3 | 51 -> 49 |
| op5 | 87.4 -> 85.8 | 52 -> 51 |
| circle | 76.6 -> 74.6 | 30 -> 30 |

These match the impl's numbers. The R6 black lift is gone in the rooftop views. The aerial frames (approach, op5, circle) are almost unchanged in tone.

## Checks against round 6

| R6 item | Verdict | Evidence |
|---|---|---|
| Camouflage blobs (roof S x 280 to 420, roof SE x 650 to 780) | **Fixed** | `r7_cmp_S_SE`: the black-and-white camo roofs are gone in both views. The roofs now read as roofs. **Side effect:** those mid-ring pitched roofs are now mostly bare dark slate with a thin snow cap (the impl measured 24 % and 13 % snow pixels, against a target of 80 % or more). In roof SW-left the mid roofs went from patchy white to dark. The town reads less snowed-in at 30 to 70 m than the near roof and the far carpet do. |
| G2 black lift (R6-A) | **Fixed** | roof N: the near stack and the terrace wall are dark red-brown brick again, not slate-blue fog. roof E: the stacks on the left are warm brick with depth, and unlit glass reads dark. p10 is 12 to 13. The R6 "blue cardboard" stacks are gone. |
| Brick stipple | **Fixed** | roof SW gable at 2x: the 2 px salt-and-pepper is gone and the wall is a smooth, varied brick tone. The checker metric of 0.52 agrees with the eye. This was the most "cheap CG" artefact near the player. |
| Approach suburb look | **Unchanged (fail)** | `r7_cmp_ap`: before and after are almost identical. There is still a large bright snow plaza in the centre, detached blocks and lamp orbs on bare snow. The orbs are slightly smaller. The market (8 stalls, 4 carts) does not show at all. The board-school recolour cannot be picked out. In circle the big three-gabled block centre-top is still a pale tan "cardboard" mass. The user's first impression has not moved in three rounds. |
| Reflections | **Partial** | op5 at 3x: a new warm band of 8 to 10 short dashes now crosses the river under the far bank. But they are **horizontal dashes in one row**, so they read as a lit quay or a line of embankment lamps, not as vertical streaks under individual lights. The R5 §5 target (vertical streaks 2 to 3 times the light height, broken into segments) is not met. There is still nothing under the Tower Bridge lamps. |
| Tower Bridge op5 / St Paul's | **Unchanged** | op5: the pale stone stage boxes still read as bins and the towers look equal in height. St Paul's still sits on the dark elliptical pancake (op5, op7.5). |
| Smoke | **Unchanged, plus a visible artefact** | Far plumes are still pale grey stalks, lighter than or equal to the sky, with no brown band. New in the captures (possibly pre-existing, but now prominent): in `r7_motion_circle` frames 2 to 5 and `r7_after_train`, a **large opaque white puff** (about 100 x 60 px) drifts across the middle of the frame and in front of the locomotive wheels. It reads as a cotton ball or a lens smudge, not steam, and it is the brightest object in the opening circle shot. |
| Life in motion | **Present but hard to read** | Heat maps: lamp shimmer shows as rings on the circle and roof S lamps, and a few lit windows change in the roof S lower-left. The train steam band dominates roof S, and the big puff dominates circle. Snow is not fully masked in roof S (sky dots). The flicker is there by measurement; in the 6-frame strips no window event reads to the eye. From altitude, the town is still static apart from the puff. |
| Block types in the carpet (op5, op7.5) | **Unchanged** | Christ Church is still the only non-terrace block that resolves. S6 (set-piece scale-up) was not done. |
| Ridge stripe on the player roof | **Unchanged** | roof E and WNW: a continuous bright wavy ridge band with a black core, still the most artificial line in those frames. |

## New regressions
- **Mid-ring roof snow lost** (from the S2 fix): see above. Pitched roofs at 30 to 70 m now read as bare dark slate in roof S, SE and SW. This is a step towards the R6 goal (no blobs) but away from the R2/R6 goal (at least 80 % snow on near roofs, exposure only as lines).
- **White puff blob** in circle and train (see the smoke row). Not proven new, but it is now the most eye-catching artefact in the opening.
- Nothing else. Programs, calls and triangles are within limits per the impl, and the street check is borderline but not a visible change.

## Scores

| # | Criterion | R6 | R7 | Evidence |
|---|---|---|---|---|
| 1 | Crowded density | 6 | **6** | The approach plaza and the open carpet are unchanged. The market is invisible. |
| 2 | Roofline variety | 6 | **6.5** | The camo is gone, so mid roofs read as pitched slate gables. Against that: the ridge stripe stays, the set-pieces do not resolve, and the roofs are now uniformly bare. |
| 3 | Chimney and smoke | 6.5 | **6.5** | No change to the plumes. The white puff costs what the warm-brick stacks gain. |
| 4 | Landmark prominence | 7 | **7** | The river finally carries light, but as a quay row, not as reflections. Tower Bridge op5 and the St Paul's pancake are unchanged. |
| 5 | Shape complexity | 6 | **6** | Warm brick on the near stacks restores some depth. The mid and far rings are still extrusions. |
| 6 | Life and clutter | 6.5 | **6.5** | The flicker and sway exist in the heat maps but do not read in the frames. The market is invisible. The train is unchanged. |
| 7 | Winter atmosphere | 6.5 | **7.5** | The biggest win: soot-dark warm walls, near-black glass, no stipple and no fog lift. The roof views now look like a cold night, not a grey wash. Held back by the bare mid-ring roofs and the pale plumes. |
| 8 | Period detail | 7 | **7** | Unchanged. |

**Average: 53 / 8 = 6.6** (R1 5.0, R2 5.5, R3 5.6, R4 6.1, R5 6.4, R6 6.4).

**Overall: 6.6 / 10, up 0.2 from round 6.**
- **Real wins, all in the rooftop views:**
  - the camo blobs are gone;
  - the black lift is reverted;
  - the brick stipple is gone.
  Together these remove the three most "broken" artefacts at 12 m. Roof SE and roof N look clearly better at a glance.
- **Why not more:**
  - The aerial frames (approach, circle, op5, op7.5) are nearly pixel-identical, and they are the user's first impression.
  - S4 (market, school, plaza) produced no visible change.
  - The reflection fix landed as a horizontal dash row.
  - S6 was not done.
  - The design's +0.7 expectation assumed the S4 and S5 items would show. They do not.

## Top 3 remaining gaps (impact per cost)

1. **The opening aerial still reads as a suburb on a snow plaza (medium; first impression).**
   - The market at 3 to 6 px is below the R5 readability floor, so it adds nothing. Either scale the stalls and carts 2x and give each awning a warm emissive strip, or replace them with a market *glow*: a warm ground haze decal 30 to 50 m across over the plaza (the goal's "market glow ... warm orange haze") plus a ring of lit stall boxes along its edge.
   - Break the plaza: drop `snow*.42` further, to about .3, inside the plaza, with trodden grey-brown tracks wide enough to be 4 px or more at the t=26 camera.
   - Find and darken the pale three-gable block in circle and approach (the tan mass centre-top), or confirm it is the school and check why the recolour did not land.
   - Verify with a before/after crop of the plaza at 3x, not the connected-region metric (which changed definition between rounds).
2. **Restore snow on mid-ring pitched roofs without the blobs; kill the ridge stripe (cheap; shader).**
   - S2 removed the bad cover but left those roofs bare. Add smooth cover on roof planes by normal: `.85*smoothstep(.35,.55,N.y)` in the roof branch, so planes at about 40° pitch get snow. Use noise for a ±5 % tone only.
   - Put exposure only as a 1 px darker line at the eave and ridge, and a ring around the stacks.
   - Target: 70 % or more of the roof S (280,250,420,300) and roof SE (650,250,780,310) roof pixels at L above 110, with the blob dark-edge staying at 8 % or less.
   - Replace the player-roof ridge band (white ribbon with a black core in roof E and WNW) with a narrow, broken, lightly darker ridge.
3. **Make the smoke and the river read as soot and reflections (cheap to medium).**
   - **Puff:** clamp the near steam or smoke puff opacity and size, or fade it out within about 15 m of the camera. It should never be a 100 px opaque white disc in circle or train. Tint it warm grey and give the edge some noise.
   - **Plumes:** darker than or equal to the sky above the band, with a warm-brown base and a low brown haze band at 0.3 to 0.5 alpha (carried over from R6, still not done).
   - **Reflections:** turn the river dashes vertical. One streak per source, under the Tower Bridge staging lamps and 3 or more wharf lamps, 2 px wide and 2 to 3 times the lamp height, broken into 3 or more segments. Then fix the op5 Tower Bridge stage tone (wet dark stone) and replace the St Paul's pancake with a roof skyline and a haze glow.

**Verification asks for round 8:**
- a 3x plaza crop at approach t=26, before and after;
- the snow-pixel % on the two mid roofs;
- a vertical-streak count in op5 with source pairing;
- a circle and train frame with the puff at its largest.
