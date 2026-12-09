# Opening v4: one forward stroke, a camera that looks where it goes

Branch `claude/opening` (= origin/main b5c0717). Designer: Opus. Status: design only, no `src/` change.
Scripts (both node, no server; 0.4 s / 2 s to run):
- `detail_loop/op4_diag.mjs [lane|tut] [table]` measures any build of `src/opening.js` through `_buildProgram(key).poseAt` every 0.05 s.
- `detail_loop/op4_plan.mjs [lane|tut] [rows]` builds the v4 path of this document from its control points and speed keys, and checks it with the same metrics. It is a reference implementation of sections 3 to 6, not shipped code.

User complaint: the camera faces a different direction from the one it travels in, and it goes back and forth.
User decisions: face the direction of travel; look aside only at the express pass and at the sleigh approach, slowly, then return. Rebuild the path as one stroke with no reversal and no zig-zag. Keep the beat order and about 50 s. Stay at or under the v3 comfort numbers.

---

## 1. Diagnosis of v3 (measured, `node detail_loop/op4_diag.mjs lane|tut`)

### 1.1 Numbers
Forward-vs-velocity is the horizontal angle between the view direction and the camera's own velocity (central difference, 0.05 s steps). Positive means the camera looks left of where it is going.

| phase (v3 opening time) | lane: max angle (at) / mean | tut: max / mean | speed range (lane / tut) |
|---|---|---|---|
| circle 0-18 s | **68.3° (10.35 s)** / 40.9° | 35.4° / 34.7° | 0-46 / 0-40 m/s |
| circle to rig blend 18-31 s | **99.8° (25.85 s)** / 51.7° | **136.8° (27.0 s)** / 59.9° | **6.2-61** / 0.9-40 m/s |
| merge 31-35 s | 3.1° / 1.0° | 3.7° / 1.1° | 24-26 |
| first-person ride 35-47.2 s | **88.4° (46.25 s)** / 29.5° | 88.4° / 29.5° | 24 to 0 |
| dismount 47.2-50 s | 12.3° | 66.2° (at about 2 m/s) | < 3 |

The angle is above 20° for these windows: lane 2.15-6.75 s and **7.85-27.70 s** (20 s without a break) and 40.75-46.25 s; tut 2.20-27.15 s and 40.75-46.25 s.

Reversals and back-and-forth:

| metric | lane | tut |
|---|---|---|
| velocity more than 90° away from its direction 1 s earlier | 0 samples | **18 samples, 27.40-28.25 s** (a true U-turn) |
| largest swing of the travel direction in 2 s | **125.6°, ending 28.2 s** | **170.9°, ending 28.1 s** |
| speed dips (more than 8 m/s below the peak of the previous 4 s) | 32.5 → 12.9 m/s at 10.1 s; **58.4 → 6.2 m/s at 27.25 s** | 39.6 → 31.1 at 20.2 s; **38.9 → 0.9 m/s at 27.35 s** |
| top speed | **61.0 m/s at 22.4 s** | 39.8 m/s at 22.7 s |
| path turn direction flips (\|turn rate\| > 2°/s) | 5 (5.65, 7.25, 25.00, 37.35, 48.40 s) | 4 (26.65, 37.5-37.9 s) |
| view yaw-rate flips | 1 (22.75 s: the view stops turning right and turns left towards the sleigh) | 1 (21.30 s) |
| lateral velocity flips against the ±1.5 s chord (\|v\| > 0.5 m/s) | 10 | 4 |

Comfort, 60 Hz (same as `op3_tl.mjs`): view rate 18.7 / 18.9°/s, angular acceleration 47.4°/s² (47.83 s, the dismount pitch), linear acceleration 19.0 m/s² (lane, 25.2 s, the blend) / 16.1 m/s² (tut, 43.6 s), jerk 238 / 181 m/s³ (49.33 s, the end of the dismount).

Positions around the reversal (pose table, `prog.poseAt`):
- lane: 22 s at 60 m/s heading ENE while the view faces NNW. At 26.5-27.5 s, x goes 93 → 94 → 93 m and the speed is 6.7 m/s. The travel direction turns from yaw -61° to +43° in 2 s, then the camera flies back west.
- tut: at 27.0-27.5 s the speed falls to 1.9 m/s and the velocity yaw flips from +113° to -82°. The camera stops at (-146, 168) and comes back.

### 1.2 Where in the code
1. **`orbit()` looks outward on purpose.** `bet = (35 + BETA*w)`: the view is 35° outward of the circle's tangent for the whole circle (2-27 s), and 47° during the train pass. This explains the 35-41° baseline. It was added in v2 for framing and the draw-call budget: the views outward are cheap.
2. **The train detour moves only z.** `o.p.set(gx, ..., lerp(gz, lineZ(gx), w))`: x stays on the circle while z is pulled 20 m onto the line beside the track and back. So the velocity bends towards the track and back (turn flips at 5.65 / 7.25 s), and its speed swings 16 → 32 → 13 m/s. The look is turned further out at the same time, which gives the 68° at 10.35 s.
3. **The circle and the sleigh fly in opposite directions.** The lane circle ends at its north point heading east; the sleigh comes in heading south-west (from the north-east). The tut circle ends in the south heading west; the sleigh comes in heading north-east. `rawCam` then blends `mix(orbit, rig, S5)` over u 13-27 (t 18-32). A position lerp between two points that move in opposite directions, 200-300 m apart, makes a third motion: 61 m/s across the town in neither direction, while the view (slerped) faces 60-137° away from it. When the blend weight saturates, the camera must take on the sleigh's velocity, which is opposite. It brakes to 6 m/s (lane) or 0.9 m/s (tut) and turns round: the 126° / 171° swing in 2 s. **This is the back-and-forth the user sees.**
4. **The house turn happens while the sleigh still moves.** `yawOff` (YA 38 → YB 47.2 s) turns the first-person view 90° towards the arch while the sleigh is still sliding forward at 24 → 0 m/s. The angle is 20° at 40.75 s and 88° at 46.25 s.
5. The other flips (37.35 s: the arc onto the road; 48.4 s: the dismount) are small.

The v3 comfort limits were met by slowing everything down, but the motion itself is not one stroke. v4 removes causes 1-4 by construction.

---

## 2. Rules of v4
- **R1 One stroke.** The camera and the sleigh fly the same path `C(s)`, a single curve whose turns all go **right** (clockwise from above), from the title to the touch-down. The camera's progress `s_cam(t)` is strictly increasing until the stop, and its speed never dips except where planned (section 4).
- **R2 Forward look.** The view yaw is the tangent of `C` with a short look-ahead, plus a set-piece offset that is zero outside the two set pieces. Pitch is a fixed share of the path slope plus a scripted tilt (title sky-look, town view).
- **R3 Merge by catching up.** The sleigh is put on the same stroke ahead of the camera. The camera is faster and closes the gap to 0 at the seat, so there is no position blend between two paths and nothing to reverse.
- **R4 Turn after stopping.** The 90° turn to the end facing happens only when the sleigh is slower than about 6 m/s and through the stop and dismount. The dismount step goes in the end direction, so the view turns towards the way the camera then moves.
- Unchanged: a pure function of t, the 120 Hz table with a zero-phase Gaussian and CR read-back, skip == natural end (`finish()`), Muse's PASS.lat 11 / PASS.y 19, the runtime tremor, `trainPass` and `whistle`.

---

## 3. The stroke

### 3.1 Construction (both pads)
1. Take the control points of 3.2 / 3.3 (x, z, y; z points south), then the road profile points `PROF[key]` on x = -28.4.
2. Join them with **straight segments**. Every corner turns right. Sample them by arc length every 0.1 m.
3. Road heights first: from the road start on, y is the C2 natural spline through `PROF` with S5 easing at the touch-down. This is the `buildPath` code as it stands, blended in over the first 15 m of the road.
4. **Low-pass along the length**: a Gaussian with σ = 20 m, radius 3σ. x and z are fully smoothed until 70 m after the road start, then blended out by 100 m after it. This is needed because the last corner sits at the road start, and its rounding must be complete before the blend ends. y is smoothed until 30 m after the road start and blended out by 60 m.
5. Build the arc-length table, `sStop`, `tan()` and `kappaAt()` as `buildPath` does now.

Why this cannot zig-zag: smoothing a polyline with a positive kernel spreads each corner's turn over about ±2σ. The curvature becomes a sum of non-negative bumps, so a polyline whose corners all turn right gives a curve that only turns right. Catmull-Rom does not have this property. In trials, CR through the same points made left wiggles of 0.2-1.2°/m at the viaduct kink and at the road join. With the polyline method, `op4_plan.mjs` reports **0 left-turn samples** on both pads.

`lineZ(x)` (opentrain.js) is the line beside the track, 11 m north at y 19. The control points `L(x, y) = [x, lineZ(x), y]` put the camera on it. The 12° kink is itself a right turn when flying west, so it is in keeping with the rule.

### 3.2 Lane (normal start): east → viaduct heading west with the express → west → a right half-turn over the north → down Commercial St heading south
```
[172,-5,76] [164,50,63] [134,87,45] [90,103,28]           start over the east, heading S; curving onto the viaduct line
L(55,21) L(10,19) L(-29,19) L(-60,19.3) L(-95,19.8)        the pass line (straight, kink at -29)
[-148,106,24] [-175,68,29]                                 right turn W -> N
[-196,20,34] [-207,-60,40]                                 west leg heading N (the sleigh approach)
arc(c = (-116.4,-135.3), R 88, angles 180,202.5,...,337.5; y 43,44,45,45,44,42,38,33.5)   the half-turn N -> E -> S, POV
PROF.lane (unchanged, dd 133 -> -8)                       Commercial St, glide over the station, touch-down, stop
```
(The `arc()` angle 0 points east and 90 points south: x = cx + R cos a, z = cz + R sin a.) The stroke is 1075 m long and stops at s = 1066.6.
The half-turn radius is 88 m, so 25 m/s gives 16.3°/s. R 88 is the smallest radius that stays at or under the 17°/s target at the sleigh's 25 m/s cruise.

### 3.3 Tutorial: the north-east sky → a right turn of 135° over the far east → the viaduct's east leg heading west (express, then the sleigh) → a right quarter-turn up the main road heading north
```
[512,-124,80] arc(c = (460,-34.8), R 100, angles -45..67.5 step 22.5; y 77,70,59,47,35,26)
L(440,21) L(380,19.5) L(330,19) L(270,19) L(210,19) L(150,19.5)
arc(c = (61.6, lineZ(61.6)-90), R 90, angles 90,112.5,135,157.5; y 20.5,20.5,20,19.5)
PROF.tut from dd 87.8: [[87.8,18.5],[80,16.5],[60,12],[40,9.2],[29.5,7.2],[26,6.3],[21,4.3],[17.5,2.3],[14,0.6],[11,0],[0,0],[-8,0]]
```
The stroke is 907 m long.
**Why the tutorial differs.** The tut pad lands heading north at z -70.5, and its road starts right behind the viaduct (z ≈ 105), so a clockwise stroke can only reach it from the viaduct line heading west. For the pass, the sleigh approach and the merge to fit on that line *before* the quarter-turn, the line must start far east (x 440, the leg runs to 520). So the tut "circle" is a 135° sweep over the far east of the town, not round the built map. The road part is 88 m instead of 133 m: the quarter-turn ends at z 17.3, and it passes over the road end wall (z 25-29, 11 m) at y about 19.
The other options do not work:
- Landing tut heading south: it would touch down inside the station block.
- Running the train east with a counter-clockwise stroke: this is the mirror image and has the same length problem.
- A second lap: too long.

---

## 4. Speed and the timing per beat

### 4.1 Speed program
- From the join on (lane t ≥ 27.5, tut t ≥ 31), camera and sleigh follow **the v3 sleigh speed table unchanged** (`speedTables()`: 25 m/s cruise, 25 → 20 m/s at u 29.4-32.4, glide, touch-down, stop at u 41.7). SH stays 5, so the stop is at t 46.7, as in v3.
- Before the join, the camera has its own C1 speed keys (S5 between keys). One key value `VA` (the catch-up cruise) is solved by bisection, as `A1` is now, so that `s_cam(tJ) = s_sl(tJ)`. The camera then reaches the sleigh exactly when its speed comes back to 25 m/s.

| key | lane [t, v] | tut [t, v] |
|---|---|---|
| title / circle | [0,15] [3.5,26] [6.5,26] | [0,13] [3,21] [10,21] |
| pass (slow, alongside the express) | [8.5,22] [17.5,22] | [12,15] [20,15] |
| catch-up | [21,VA] [24,VA] → **VA = 37.3 m/s** | [22.5,VA] [28,VA] → **VA = 28.0 m/s** |
| join (same speed as the sleigh) | [27.5,25] → v3 table | [31,25] → v3 table |

- Express speed per pad (`trainS` gains a speed argument): **lane 32 m/s** (camera 22, so it overtakes at 10 m/s), **tut 24 m/s** (camera 15, overtakes at 9 m/s). PASS.lat / PASS.y / loco / front are unchanged.
- The sleigh's own progress on the stroke is `s_sl(t) = sStop - d(t - SH)` at all times. The gap `s_sl - s_cam` falls **monotonically** from the sleigh's entry to 0: lane 64.7 m at 20.5 s → 21.6 m at 24 s → 0.5 m at 26.5 s → 0; tut 22.8 m at 21.5 s → 4.5 m at 28 s → 0 at 30.5 s. `op4_plan.mjs` prints this and checks it.

### 4.2 Lane timing (DUR 52)
| t (s) | beat | where (x, z, y) / speed | camera |
|---|---|---|---|
| 0-5.4 | 1 title (fade-in 0-1.2) | (171, 3, 74) heading S, 7.5 → 26 m/s | tilt +26° (sky), title 0.5-5.4 as now |
| 4.6-10.8 | 2 circle + captions | curving S → W over the south-east, down to the line at 8.0 s (x 62, y 24) | tilt to -10° over 2-11 s |
| 6.0-13.8 | 3 express pass | line x 62 → -65, 22 m/s, **engine abeam 10.4 s at x 9.5** (just east of the kink) | look-left offset, peak 22° near 10 s |
| 13.8-20.5 | (turn) | right turn W → N (x -95 → -186), up to y 32 | forward |
| 17.5-24.0 | 4 sleigh entry | the sleigh comes in from the right (over the town), 60 m → 0 lateral, 22 m → 0 above, onto the stroke ahead | look-right offset 20° over 20.5-26.5 |
| 20.5-27.0 | 4 catch-up | west leg heading N at 37 m/s, gap 65 → 0 m; camera comes down onto the seat | forward, sleigh dead ahead from about 24 s |
| 25.5-28.5 | 5 merge | on the seat; fov 50 → 72, roll and breath fade in | forward (same rule) |
| 25.2-36.1 | 5 first-person | half-turn N → E → S (R 88, 16.3°/s), descending 45 → 28 m | forward |
| 36.1-44.0 | 6 glide and landing | Commercial St, station roof, touch-down about 44.0 | forward |
| 44.6-51.9 | 6 final turn | **90° left over 7.3 s** (trapezoid, ramps 2.0 s, 17.0°/s peak), starting at 6.5 m/s | |
| 46.7 | stop | (-28.4, -2.3) | |
| 47.2-50.6 | dismount | eye path as v3, stretched 2.4 → 3.4 s, steps east | yaw from the final turn |
| 51.1-51.9 | 7 fade to black | | end pose = (-24.95, 1.55, -2.3), yaw -90° (E) |
| 52.0 | game start | beside the parked sleigh | |

### 4.3 Tut timing (DUR 52)
| t (s) | beat | where / speed |
|---|---|---|
| 0-5.4 | 1 title | (518, -118, 79) heading SE, 6.5 → 21 m/s |
| 4.6-10.8 | 2 circle + captions | the 135° right sweep over the far east, down to y 33 |
| 11.5-20.5 | 3 express pass | line x 492 → 366, 15 m/s, **engine abeam 16.5 s at x 426**; look-left peak 22° |
| 19.0-25.5 | 4 sleigh entry | from the right (north, the town side) |
| 21.5-28.0 | 4 look right 20° | |
| 22.5-31.0 | 4 catch-up | VA 28 m/s, x 330 → 88 |
| 29-32 | 5 merge | on the line; fov 50 → 72 |
| 32.1-38.3 | 5 first-person | quarter-turn W → N (R 90), over the end wall |
| 38.3-44.0 | 6 landing | main road heading N, touch-down about 44.0 |
| 44.6-51.9 | final turn | 90° left (end facing W, TUT_END_YAW), dismount 47.2-50.6 steps W |
| 51.1-52 | fade | |

**DUR 50 → 52.** A 90° turn at ≤ 17°/s with 2 s ramps needs 7.3 s, and it may only start once the sleigh is slow. The flight itself cannot be shorter: about 270-360° of turning at ≤ 16°/s, plus the pass and the 133 m glide. If the user insists on exactly 50 s, the only change is to start the final turn at 42.6 s (about 11 m/s, a mild breach of R4), with the fade at 49.1-49.9. Not recommended.

---

## 5. Look-direction rule

### 5.1 Yaw
```
la(t)   = clamp(0.6 * v_cam(t), 4, 15) m                                  look-ahead distance
yawT(t) = yaw of C(s_cam + la) - C(s_cam)  (xz only; yaw = atan2(-dx,-dz))
yaw(t)  = yawT(t) + OFF(t) + yawEnd(t)
OFF(t)  = Σ amp_k * S5((t - a_k)/r_k) * S5((b_k - t)/r_k)               set-piece offsets (+ = left)
```
| set piece | lane a, b, ramp r, amp | tut a, b, r, amp | why |
|---|---|---|---|
| express (left, towards the track) | 6.0, 13.8, 4.2, **+22°** | 11.5, 20.5, 4.2, **+22°** | The ramp-in (rotating left) overlaps the end of the right turn onto the line, so the rates cancel. The ramp-out (rotating right) ends before the next right turn starts: lane 13.8 s at x -65, tut 20.5 s on the straight line. |
| sleigh (right, the town side) | 20.5, 26.5, 3.0, **-20°** | 21.5, 28.0, 3.0, **-20°** | The ramp-in (rotating right) is on the straight leg. The ramp-out (rotating left) overlaps the start of the right half-turn (lane) or the straight line (tut). |

The peak offset rate is 1.875·amp/r: 9.8°/s (express), 12.5°/s (sleigh). Keep the rule: **a ramp that rotates the view right never overlaps a right turn of the path.** If timings change, move the windows, not the amplitudes.
With an h-fov of about 79° (fov 50, 16:9), the express at 11-12 m is in frame from about 13 m before the engine draws abeam, and it fills the left third of the frame as it pulls ahead and the gaze comes back forward. Muse's "startle" is kept.

`yawEnd(t)` is the final turn: 0 → ±90° (towards `yaw1`, left on both pads). It is the v3 trapezoid `yawOff` (I(x) ramps) with T0 = 44.6, T1 = 51.9, YR = 2.0, so the peak is 90/(7.3 - 2.0) = **17.0°/s** and the ramp acceleration ≈ 16°/s².

### 5.2 Pitch, roll, fov
- `pitch = 0.325·slope(la) + tilt(t) + 0.5·pitchExtra` (0.325 = v3 POV: half of the sleigh pitch, which is 65 % of the slope).
- `tilt` = +26° → -10° (S5, 2-11 s) for the title sky-look, then -10° → -9° over the merge. The 0.6° breath sine from the merge on is as v3.
- Roll `0.4·bank` and fov 50 → 72 come in with the merge weight `m(t) = S5((t - tM0)/3)`, tM0 = 25.5 (lane) / 29.0 (tut). Outside the merge, fov is 50 (flight) and 72 (first person). The dismount fov goes 72 → 62 as in v3.
- The table filter keeps the v3 sigmas: 0.25 s until tJ - 2, falling to 0.03 s at tJ, 0.06 s in the dismount. The last sample is the exact end pose.

### 5.3 No orbit, rig or pov blend
`rawCam(t)` becomes one function:
```
s_cam = keys/VA before tJ, s_sl after;   g = s_sl - s_cam   (>= 0)
E     = seat eye on the stroke at s_cam  (EYE_LOCAL in the sleigh frame evaluated at s_cam)
pos   = E + Y_UP * 2.2*S5(g/6) + LEFT * 0.6*S5(g/2)            (above, then over Santa's left shoulder in the last 2 m)
q     = from yaw(t), pitch(t), roll m(t)*0.4*bank;  fov = lerp(50, 72, m(t))
t > 47.2: the dismount eye path (v3 dis(), stretched to 3.4 s), yaw from yawEnd
```
Before the sleigh enters, `g` is large, so the camera rides 2.2 m above and 0.6 m left of the stroke: a constant offset, invisible. The only position change in the merge is that single descent of 2.2 m and 0.6 m sideways in the last 6 m of gap. Clearance: over the trailer (gap 1.5-4 m) the eye is ≥ 1.9 m above the path, and the trailer top is 1.6 m. `headVisible` (> 0.9 m) hides the head as now. Check 0.1 s shots over the last 3 s of the gap for near-plane clipping of Santa's body.

---

## 6. The sleigh in v4
- `R(t) = C(s_sl) + RIGHT(s_sl)·Lat(t) + Y_UP·Hgt(t)`, with `Lat = 60·(1 - S5((t - e0)/(e1 - e0)))`, `Hgt = 22·(same)`. The entry window e0-e1 is lane 17.5-24.0 and tut 19.0-25.5. Set `prog.tSleighOn = e0` (replaces `17 + SH`). At e0 the sleigh is ≥ 60° off the view axis: verify it is out of frame.
- The frames come from the sleigh's actual motion. Forward = dR/dt (±0.05 s). Bank is from the signed turn rate of that forward vector, as in `frameAt`. The trailer and the pairs use s ± OFF with the same Lat/Hgt.
- After e1, `frameAt(path, s_sl, …)` as now. The landing springs, gaits, `tTD`, hooves and scrape are unchanged: the tail is the v3 table.

---

## 7. Train, tremor and sound (Muse)
- `TP = t_abeam + PASS.loco` (lane 10.4 + 1.5 = 11.9, coincidentally v3's lane tp; tut 16.5 + 1.5 = 18.0). `S_ABEAM = nearVia(camera at t_abeam).s`. `trainS(t, TP, S_ABEAM, vTrain[key])`.
- The tremor in `apply()` (`shT = t - (P.tp - PASS.loco)`), `once('train', tp - loco - 2.6, trainPass(9.5, 2.6))` and `once('whistle', tp - loco - 1.2)` stay as they are. They then follow the new tp.
- Tut: the express enters the viaduct's east end (x 520) at about 12.7 s, behind the camera. Lane: at t 0 the express is on the east leg near x 350, far ahead-left of the camera. Both are fine, but verify that the train never pops in inside the frame.

## 8. Overlay, audio, light
Captions 4.6-10.8 s (in 1.2 s, out 9.6 → 10.8) on both pads, replacing 8-14.5. The title is unchanged. Hint fade at DUR - 4. Black fade `smooth((t - 51.1)/0.8)`. Steps s1 / s2 at 48.4 / 49.3. Wind: 0.05 → 0.07 until the merge, rising towards the landing, then 0.12 → 0.06 after 47. The exposure / lift ramp holds while high and falls over 28 → 38 s (lane) / 31 → 39 s (tut). `maxT = DUR`. The reduced-motion path is unchanged.
Opening.js exports, for the tools: `prog.phases` (name, t0) and `prog.setPieces` = [[train a, b], [sleigh a, b], [44.6, DUR]]. `op4_diag.mjs` reads them.

---

## 9. Acceptance metrics (both pads, built program, `node detail_loop/op4_diag.mjs lane|tut` + `op3_tl.mjs`)
| metric | v3 (lane / tut) | v4 limit | plan (lane / tut) |
|---|---|---|---|
| forward vs velocity, horizontal, outside `setPieces`, v ≥ 4 m/s | 99.8° / 136.8° | **≤ 8°** | 5.4° / 4.8° |
| the same inside a set piece | n/a | ≤ amp + 8° (express 30°, sleigh 28°) | 22° / 20° |
| velocity > 90° from its direction 1 s earlier | 0 / 18 samples | **0** | 0 / 0 |
| largest 2 s swing of the travel direction (before the stop) | 126° / 171° | **≤ 40°** | ≤ 33° |
| path turn direction: left-turn samples (tangent turn > 0.05°/m, before the road) | many | **0** | 0 / 0 |
| path turn-rate sign flips (\|.\| > 2°/s) | 5 / 4 | **0** before the stop | 0 / 0 |
| view yaw-rate sign flips | 1 / 1 | only inside the set pieces, ≤ 5 in total | 4 + 1 expected (not modelled) |
| speed dips not in the plan (section 4.1) | 58 → 6 / 39 → 1 m/s | **none** | none |
| top speed | 61 / 40 m/s | ≤ 40 m/s | 37.3 / 28.4 |
| view rate (60 Hz) | 18.7 / 18.9°/s | **≤ 17.5°/s** | 16.9 / 15.7 (final turn 17.0) |
| angular acceleration | 47.4°/s² | **≤ 40°/s²** | 14 / 34 |
| linear acceleration | 19.0 / 16.1 m/s² | **≤ 19, target ≤ 16** | 11.1 / 18.8 (tut touch-down, see 10) |
| jerk | 238 / 181 m/s³ | **≤ 200** | 49 / 177 (springs / dismount not modelled) |
| gap sleigh - camera from the sleigh's entry | n/a | monotone, ≥ 0, = 0 at tJ | yes / yes |
| skip == natural end (`op2_t7`, skip at 0.4, 5, 10, 16, 22, 27, 33, 40, 46, 50, 51.9 s) | ok | **identical pose, sleigh parked, state** | n/a |
| medium draw calls, opening peak (sample every 0.5 s) | 439 | **≤ 450** (also at the far-east tut pass and the lane north half-turn) | n/a |
| shader programs (low / medium / high, both pads) | 556 | **556** | n/a |
| tremor at the abeam second, `trainPass` and `whistle` fire once | ok | **ok** | n/a |
| console errors | 0 | 0 | n/a |

## 10. Risks and notes for the implementer
- **Lane catch-up at 37 m/s.** This is the price of 52 s: the west leg is straight, so it is no yaw cost, and the speed ramps are 3 s (about 7 m/s²). If it reads as a rush, slow the pass (22 → 21) and raise `vTrain` to 31. Do not shorten the half-turn radius.
- **Tut touch-down** (plan: 18.8 m/s² and 34°/s² at 43.5 s) comes from the shorter road part, which starts at dd 87.8 and 18.5 m. Keep v3's PROF.tut below dd 80 and tune only the first two points. Acceptance applies to the built program.
- **Framing and budget.** The forward look is no longer "outward" (cause 1). At pitch -10° from 20-45 m, the ground point under the view is 110-250 m ahead. The lane east/south-east curve and the tut far-east pass look across the far town, which costs 77-80 calls in v3's pass frames. The lane north half-turn looks at the built map from the north during the descent, as v3 already did. Run `op2_perf.cjs` every 0.5 s.
- **The R8 S1 market** was built "to read from the t=26 camera (~150 m)". That shot no longer exists. The first-person glide down Commercial St still passes it.
- The far town east of x 460 (tut circle) is inside the 980 m skyline ring, but nobody has looked at it from 80 m yet. Take screenshots at 2, 6 and 10 s.
- The plan script models the yaw/pitch rule, the speed program and the Gaussian, but not the landing springs, pitchExtra, the breath or the dismount. Use it to tune points and keys, and use `op4_diag` + `op3_tl` for acceptance.

## 11. Implementation order
1. `opentrain.js`: `trainS(t, tp, sAbeam, v = PASS.vTrain)`. Lane passes 32 (comment). No other change.
2. `opening.js`: `buildStroke(key)` (section 3, replaces `AIR`/`ARC`), speed keys + VA bisection + v3 tail (section 4), one `rawCam` (section 5.3), the sleigh entry offsets (section 6), `yawEnd` replaces `yawOff`, DUR 52, the timings of section 8, exports `phases` / `setPieces`. Delete `orbit` / `rig` / `wP` / `OG` / `BETA` / `PITCH_W` / `mix` blending.
3. Run `op4_plan.mjs` vs `op4_diag.mjs` on the built program. They should agree to within a few percent before the join.
4. Shots (`op3_shots.cjs` with new times), `op2_t7` skip, `op2_perf` calls, programs.
5. Append the measured table to this file and add a line to `MUSE_LOG.md`-style notes if Muse's tremor or sound timing moved.
