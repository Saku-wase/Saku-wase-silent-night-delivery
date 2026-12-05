# Opening v2: implementation design (sleigh landing, about 45 s)

Branch `claude/opening`. Designer: Opus. Implementer: Sonnet. Status: design only. No `src/` changes have been made.
Replaces the 14 s `src/opening.js` described in `detail_loop/opening.md`.

---

## 0. Findings that come before any work

### 0.1 Blocker: the house interior is drawn outdoors (regression from commit 161458d)
`updateZones()` in `src/main.js:127` runs after the A1 phase culling in `frame()` (`main.js:946-962`). It ends with:
```js
interior.visible = G.state !== 'roof' || G.phase === 'inside';
```
This line overwrites the A1 result every frame. So the whole house, about 500 meshes and 187k tris, is drawn whenever the player is outside and not on the roof.

Measured at medium (headless, one full frame, `renderer.info` with `autoReset=false`):

| view | as is | interior forced hidden |
|---|---|---|
| play at START (-19.8,-2.3) facing E | **776 calls / 519k** | 273 / 332k |
| old opening t=10 | **861 / 584k** | 359 / 397k |
| old opening t=11 | 788 / 529k | 286 / 342k |

The intended rule is most likely "also hide it on the roof". Proposed fix (one line, owner: whoever holds `main.js`):
```js
if (G.state === 'roof' && G.phase !== 'inside') interior.visible = false;   // instead of the assignment
```
**All budgets in this doc assume this fix.** Without it, no opening can meet 450 calls / 500k. It is also a likely large part of the "カクカク" the user sees on real GPUs (see 0.2).

### 0.2 Why the current opening is jerky (measured)
Script: `scratchpad/opjerk.cjs`. It is pure camera maths: `opening.apply(i/60)` for 840 samples, non-tutorial, so it does not depend on the frame rate.

| metric (60 Hz samples) | current value | where |
|---|---|---|
| max speed | 33.9 m/s | t 7.5 |
| max \|Δv\|/dt (vector acceleration) | **444 m/s²** (7.4 m/s change in one frame) | t 8.2 (keyframe) |
| max jerk | **27,260 m/s³** | t 8.2 |
| max view angular velocity | **91 °/s** (65 °/s at 12.0, 48 °/s at 9.5) | t 12.5 |
| max angular acceleration | **5,002 °/s²** | t 10.0 (keyframe) |
| speed profile around the keys | 32.4 → 26.9 → 30.3 → **8.8** → 20.4 m/s | t 8.0 / 8.5 / 9.0 / 10.0 / 10.5 |

Causes, in order of weight:
1. **Velocity jumps at every keyframe.** `CatmullRomCurve3.getPoint(k)` is not arc-length parametrised: each span maps to an equal share of k, whatever its length. The centripetal tangents are scaled per span, so |dP/dk| jumps at each knot. `kOf(t)` (monotone Hermite through k = i/(n-1)) adds its own per-span slopes, which come from very uneven spans (14 m in 0.9 s, then 47 m in 1.8 s, then 4 m in 0.7 s). The result is that the speed drops at t=10 from 30 to 9 m/s and comes back to 20 m/s.
2. **Whip pans from the look-target spline.** The look target is interpolated between points 300 m away and points 20 m away (key 8.2: (-300,38,-40) → key 10: (-30,9,-26)). Angular velocity is about target speed divided by target distance, so the pan rate explodes when the target comes close (65-91 °/s at 12-12.5 s).
3. **Frame-time dependence.** `frame()` clamps dt to 0.05 and `opening.update` adds `min(dt,0.05)`. Below 20 fps the cinematic slows down, and at 30 m/s every frame steps more than 1.5 m. The 861-call frames from 0.1 make low fps likely. Draw counts also jump mid-flight (t 8: 102 calls → t 10: 861), which causes hitches when they happen.
4. Smaller items: `rotateZ(sin(πk)·0.05)` roll is driven by k, not t, so it inherits the k kinks. The FOV is also driven by k.

### 0.3 Framing finding: never look straight down at the built map
Test orbit: R 120 m, y 60, looking at the map centre (`scratchpad/s2_orb0.jpg`, `s2_orb180.jpg`). It shows the built map as a stage set: flat white slab tops, blank grey box walls, a bare snow ring around the map, and lit courtyards seen from above. Cost: 911 calls / 628k (about 410 / 440k without the interior).

Test orbit looking outward (`s3_pan*.jpg`): the far town to the horizon looks right in all 8 directions, at only **72-79 calls / 99-131k tris**.

Chase view from the north at 22 m (`s3_chaseN.jpg`): the station block's north side is a blank grey slab with a flat white top. That view is avoided below (see 3.4 and optional step S9).

The POV down Commercial St (`s3_pov45/pov77`) and the arch view (`s3_endE`) look good.

---

## 1. Map facts used (world metres, x east, z south, y up)

| thing | value | source |
|---|---|---|
| START (noopening / tests) | (-19.8, -2.3), yaw -π/2 (faces +x), inside the arch | exterior.js:14 |
| TUT_START | (-30, -79), yaw 3π/4 (faces SW), under the station canopy | stage.js:8 |
| player eye | 1.55 standing, fov 62 at hand-off | player.js, main.js:381 |
| railway arch (lane.js) | x -21.1..-16.9, z -4.6..0, crown 4.3 m | lane.js:460 |
| main road carriageway | x -32.4..-25.6 (centre -29), z -81..25; pavements to x -34.5 / -21.3 | stage.js ROAD |
| dropped-kerb apron at the arch | x -25.6..-24, z -3.6..-1.0 | stage.js roadStrip |
| viaduct | x -21.3..-16.9, 9 m (+ coping 9.76) | stage.js viaduct |
| station block | x -36..-6, z -97..-81, 11 m; canopy x -34..-26, z -81..-77.7 (posts at x -33.8 / -26.2, z -77.9; glass 3.72 m) | stage.js 84-120 |
| festoon across the road | z -41 (x -34.3..-25.4), 5.2 m, sag 0.9 | stage.js:244 |
| overturned dray (whole road) | z -50.15..-49.05, collider height 3 | stage.js DRAY |
| cab rank | x -27.9..-25.5, z 11..16.6 (1.8 m) | stage.js road3 |
| road end wall | z 25..29, 11 m | stage.js roadEnd |
| road lamps (3.3 m) | (-33.6,0.5) (-25.4,7.5) (-25.4,-9.5 unlit) (-25.4,-17) (-33.6,-28) (-25.2,-70.5) (-33.8,-77.2) | stage.js |
| town centre (cityscape C0) | (-17, -28) | cityscape.js |
| far town fog / visibility | `cityOn` while camera y > 5 (`cityK` 3.5..6.5) | main.js updateZones |
| puddles drawn | px > -25 && -20 < pz < 14 | main.js updateZones |

### 1.1 Landing pads (new constants in `src/sleigh.js`)
The sleigh reference point **R** is the centre of Santa's seat, projected to runner-bottom level.

| pad | R | heading | occupies (z) | approach | end pose of the cinematic |
|---|---|---|---|---|---|
| `lane` (normal start) | (-28.4, 0, -2.3) | +z (south) | -6.35 .. +3.65 | from the north, down Commercial St over the station | **OPENING_START = (-24.95, -2.3), yaw -π/2**: the apron at the arch mouth, facing the arch, sleigh 2.8 m behind |
| `tut` (tutorial start) | (-28.4, 0, -70.5) | -z (north) | -76.45 .. -66.45 | from the south, up the road over the end wall, festoon and dray | TUT_START, unchanged. The 8 m walk is covered by the black fade |

Why -24.95: puddles show only at px > -25, so nothing pops on the first step. The radio line 「高架をくぐった先が、28番地の家だ」 now fits literally. The frame `s3_endE.jpg` (arch with the lane beyond) is a strong first gameplay view. `?noopening` and `__snd.start({noOpening:true})` keep START, so existing test scripts do not change. Both natural end and skip land on OPENING_START.

Colliders while parked (pushed into `level.colliders` by `park()`, removed by `unpark()`). Lane pad: `{x0:-29.15,x1:-27.65,z0:-6.4,z1:1.5,y0:0,y1:1.4}` (sleigh + trailer) and `{x0:-29.25,x1:-27.55,z0:1.5,z1:3.7,y0:0,y1:1.9}` (team). Tut pad: the same boxes mirrored about R in z.

---

## 2. Timeline (45.0 s; both pads use the same times)

`d(t)` is the sleigh's path distance still to go before R stops. Positions are for the **lane** pad. For the tut pad, see 3.3.

| # | phase | t (s) | camera | sleigh | overlay / audio |
|---|---|---|---|---|---|
| 0 | title in the sky | 0.0-5.0 | at the orbit start O(180°) = (-17, 74→70, -138), yaw facing ENE (look dir (0.82,-0.57)), pitch **+28°** into the stars, fov 50 | hidden | stars canvas + cloud bands + title (as now, but the subtitle is removed). `openingBell(1)` at 1.2 |
| 1 | tilt down + orbit starts | 3.6-7.0 | pitch +28° → -10° (smootherstep 3.6-7.0); y 70 → 65 (smootherstep 2-7); orbit angular speed ramps in from 4.5 | hidden | title out 3.8-5.4 (fade + blur as now), stars out 3.8-6.5 |
| 2 | one full circle, looking outward | 4.5-22.0 | circle C0=(-17,-28), R 110, y 65, θ decreasing 540°→180° (one full turn, ends where it started), look = tangent rotated 35° outward, pitch -10°, fov 50 | from t 17 visible far NE (d 484 at (254,94,-326)) | **info card 8.0-14.5**. Wind 0.05→0.07. Exposure lift on (4-24) |
| 3 | sleigh reveal + break-off | 20.0-26.0 | 20-22: the orbit's last 2 s already looks almost at the sleigh (≤ 1° off at t 22, 199 m away). 21-26: blend from the orbit to the wide chase rig (w = smootherstep(21,26)) | A1 → A2, 25 m/s cruise, banking left | sleigh bells start at 20 (quiet, distance-scaled) |
| 4 | wide chase | 26.0-29.6 | rig offset O_wide → O_close (smootherstep 27.0-29.6) | turning onto x=-28.4 heading south (A3 → A4, d 259 → 169) | bells louder; exposure lift ramps down 24-31 |
| 5 | merge into Santa | 29.6-32.4 | O_close → eye (smootherstep), fov 55→72, head mesh hidden once the camera is < 0.9 m from the head centre (≈ t 31.9) | decel 25→20 m/s (29.4-32.4); d 174 → 106.5, now over the road north of the station: R (-28.4, 22.6, -108.8) | lift = 0 by 31 |
| 6 | first-person ride + landing | 32.4-41.7 | **attached**: eye = sleigh frame × eyeLocal; head stabilisation (§4.3) | glide decel 1.72 m/s² (20 → 8.5 m/s); over the station roof (z -97..-81 at y 20→16.5), down the canyon. Touch-downs: front pair ≈ 38.7, sleigh R **39.1** (d 11.05), trailer ≈ 39.6. Slide 3.27 m/s² to **stop at 41.7** (R = pad) | `hooves()` at front-pair touchdown, `scrape()` at sleigh touchdown, bells fade 39-42 |
| 7 | stand up + step off | 41.7-44.4 | 41.7-42.2 settle (rock); 42.2-44.4 stand, step off to the left (east), turn +90° to the arch, walk; ends **exactly** at the OPENING_START eye (-24.95, 1.55, -2.3), yaw -π/2, pitch 0, fov 62 | parked, legs settle by 41.9 | `step('walk',0.8)` at 42.9 and 43.6. **Fade 43.6 → 44.4** (smoothstep), hint hidden from 43 |
| 8 | black hold | 44.4-45.0 | static (end pose) | parked | `finish(false)` at 45.0 → `beginPlay` with `G.fadeIn` |

Total 45.0 s. Skip is possible at any time after 0.35 s.

### 2.1 Speed profile of the sleigh, v(t) (m/s; R point)
| t | v | note |
|---|---|---|
| 17.0-29.4 | 25 | cruise |
| 29.4-32.4 | 25 → 20 | smootherstep blend |
| 32.4-39.1 | 20 → 8.5 linear (a = -1.716) | glide; the 0.3 s ends are rounded with smoothstep |
| 39.1-41.7 | 8.5 → 0 linear (a = -3.27) | slide; the last 0.3 s is rounded so a → 0 at the stop |
| ≥ 41.7 | 0 | parked |

`d(t) = ∫_t^41.7 v` (integrate numerically at 1 ms at `begin()`; table at 120 Hz). Check values: d(39.1)=11.05, d(32.4)=106.5, d(29.4)=174, d(17)=484. The path must be at least 484 m + 6 m (team offset) long. Any extra length at the far start is simply never reached.

---

## 3. Paths

### 3.1 Camera orbit (phases 0-2), closed form, no keyframes
```
θ(t) = θ_end + 2π·(1 - g(t)),  θ_end = 180° (lane) | 0° (tut)
g(t): 0 → 1 over [4.5, 22.0]; g' is a trapezoid with smootherstep ramps of 2.5 s at both ends
      (plateau 1/15 per s → 24 °/s peak, 20.6 °/s mean)
pos   = (C0.x + R·sinθ, y(t), C0.z + R·cosθ),   R = 110, y(t) = 74 → 65 (smootherstep 2-7)
T     = unit velocity direction = -(cosθ, -sinθ)   (θ decreasing)
O     = (sinθ, cosθ)                               (outward)
look  = normalize(T·cos35° + O·sin35°) in xz, pitch p(t) = +28° → -10° (smootherstep 3.6-7.0)
```
During 0-4.5 the camera has no orbital motion, only the y drift and the pitch. The look direction at θ_end is (0.82,-0.57) for lane and (-0.82,0.57) for tut. Each points to within 1-6° of the sleigh at t=22.

Measured cost at 8 orbit angles (interior hidden): **72-79 calls, 99-131k tris**.

### 3.2 Sleigh flight path (world), centripetal Catmull-Rom through these points, then arc-length resampled
Lane pad (heading +z). The air part comes from the NE over the far town. The road part is generated from a profile y(d) along x = -28.4, z = -2.3 - d:

| id | point | note |
|---|---|---|
| A0 | (260, 95, -330) | far NE, ~350 m from the orbit end |
| A1 | (150, 80, -250) | in the centre of the orbit-end view at t 22 |
| A2 | (60, 62, -195) | |
| A3 | (0, 46, -165) | bank left (heading SW → S) |
| A4 | (-24, 34, -148) | |
| road d=133 | (-28.4, 29.0, -135.3) | heading +z from here |
| d=110 | y 23.5 | |
| d=95 | y 20.0 | station north edge z -97.3 (roof 11 + stacks) |
| d=79 | y 16.5 | station south facade z -81.3 |
| d=65 | y 13.0 | |
| d=50 | y 9.6 | dray z -49.6 (3 m) far below |
| d=40 | y 6.6 | festoon z -41 is d=38.7 → y ≈ 6.4 (needs ≥ 5.5) |
| d=33 | y 4.6 | |
| d=26 | y 2.5 | |
| d=19 | y 0.9 | flare |
| d=14.5 | y 0.25 | |
| d=11 | y 0 | sleigh R touches down |
| d=0 | y 0 | stop (pad) |
| d=-8 | (-28.4, 0, +5.7) | run-out so the team (offset +5) has a path |

Tut pad (heading -z, z = -70.5 + d): B0 (-280,92,300), B1 (-180,75,220), B2 (-90,58,150), B3 (-40,40,105), B4 (-29,30,80). Profile: d 133 y 24, 100 y 18.5 (end wall z 25-29 is d 95.5-99.5, needs ≥ 14), 80 y 15 (cab rank z 11-16.6 is d 81.5-87), 60 y 12, 40 y 8.6, 29.5 y 6.4 (festoon), 26 y 5.4, 21 y 3.6 (dray z -49.6 is d 20.9, needs ≥ 3.4), 17.5 y 1.6, 14 y 0.35, 11 y 0, 0 y 0, -8 y 0 (z -78.5: run-out only, never reached by the team).

Build:
1. `CatmullRomCurve3(pts, false, 'centripetal')`.
2. Sample 20,000 uniform u, accumulate length, and invert to a table `s → u` at 0.1 m.
3. Force y = 0 exactly for path points with d ≤ 11, and clamp y ≥ 0 everywhere.
4. Never call `getPoint(u)` with u = t-fraction. Always go through s.

Frames: position P(s); tangent T(s) = normalize(P(s+0.5) - P(s-0.5)); yaw from T.xz; pitch = asin(T.y); curvature κ(s) = |T(s+2) - T(s-2)| / 4, smoothed with a ±6 m box filter; bank roll = clamp(atan(v²κ/9.81)·0.7, ±0.35 rad) with the sign of the turn.

**Path following.** Each element sits on the same path at its own offset: front pair `s+4.9`, rear pair `s+2.9`, sleigh `s`, trailer `s-3.0`. Each gets the frame at its own point, so the chain bends through the A3 turn like a train, and the team touches down before the sleigh.

**Clearance test (numeric, required):** sample s every 0.1 m. For each element's bounding box (team: half-width 0.85, height 2.2; sleigh: 0.75, 1.5; trailer: 0.65, 1.6), check against every box in `level.colliders` plus the festoon segment. Minimum clearance ≥ 0.3 m except the ground (y ≥ 0).

### 3.3 Chase rig (phases 3-5)
Offsets are given in the sleigh's **yaw-only** frame at the eye anchor E = sleighFrame·eyeLocal. Local axes: **+x = Santa's left, +y up, +z forward**.

| key | offset from E | look at | fov |
|---|---|---|---|
| O_wide (26.0-27.0) | (+16, +4, -10): left, a bit behind and above | sleigh centre E + fwd·2.5 + (0,-0.6,0) | 50 |
| O_close (29.6) | (+0.9, +0.55, -2.2): over the left shoulder | E + fwd·12 + (0,-1.2,0) (the team and the road ahead) | 55 |
| eye (32.4) | (0,0,0) | POV direction (§4.3) | 72 |

Camera roll during the rig = 0.3 × sleigh bank. Wide-rig sample world pose at t 26: camera (68, 63, -181) looking WNW at the sleigh (52, 60, -191). The background is the NW far town. The built map lies SSW, more than 60° outside the frame (cost like `s3_sideApp`: 77 calls / 137k).

Orientation is always a quaternion from lookAt. Orbit → rig and rig → eye are **slerped** with the same smootherstep weights as the positions.

### 3.4 Built-map exposure along the way
The camera looks toward the built map only from 29.6 s, and only along the road. O_close is 35-38 m up, 50 m north of the station; the station's blank north wall is at -25° in the lower edge. From 32.4 the team and the dash cover the lower centre. Accepted, with a screenshot gate at t 31.5. If the gate fails, apply S9 (dress the station's north face).

### 3.5 Smoothness: how motion is made smooth and dt-independent
- **The whole cinematic is a pure function of t**: `poseAt(t)` for the camera and `sleighAt(t)` for each element. No state integrates over frames, so 30/60/144 fps give identical poses at the same t. Skip and test hooks just evaluate t.
- Positions come from (a) closed-form circles with C2 eases, (b) arc-length paths with a C1 speed profile, and (c) rig offsets blended with smootherstep (C2). Never use per-span keyframe timing.
- Look directions are never splined points at mixed distances. They are either analytic (orbit), "look at the sleigh" (the target moves smoothly), or the sleigh's own frame. Blends use quaternion slerp.
- **Safety-net low-pass:** at `begin()`, sample the raw camera pose at 120 Hz over 0-45 s (5,401 samples: pos, quat with the sign kept continuous, fov). Apply a zero-phase Gaussian with σ(t) = 0.25 s for t ≤ 29.6, falling linearly to 0 at 32.4 and staying 0 (attached POV must be exact). Use σ 0.06 s in the dismount (41.7-44.4). Normalise the quaternions after averaging. At runtime, interpolate the table: Catmull-Rom on positions, nlerp on quaternions. This is the deterministic form of a "critically damped follow": the same effect, without state or dt. Build cost is about 5-10 ms once.
- The endpoints are pinned: the sample at 45.0 is exactly the end pose.
- `opening.update(dt)`: `o.t += Math.min(dt, 0.1)`. The pose comes from the table, so a slow frame is a later sample, not a bigger step error.

---

## 4. Sleigh, Santa and the first-person view

### 4.1 Module `src/sleigh.js` (new). API (keep it so a GLB can replace the procedural build later)
```js
export const PADS = { lane: { x: -28.4, z: -2.3, dir: +1 }, tut: { x: -28.4, z: -70.5, dir: -1 } };
export const OPENING_START = { x: -24.95, z: -2.3, yaw: -Math.PI / 2 };
export const EYE_LOCAL = new THREE.Vector3(0, 1.46, -0.36);     // Santa's eye, sleigh-local (+x left, +y up, +z forward)
export function createSleigh({ scene, colliders }) → {
  root,                                   // THREE.Group named 'sleigh' (roofsnow BLOCK), child of scene
  parts: { body, head, team, trailer },   // 4 meshes
  setFrames(fr),                          // fr = { sleigh:{p,q}, trailer:{p,q}, pair:[{p,q},{p,q}] } world frames from the path
  setGait(t, amp),                        // leg/body cycle: pure function of t (2.2 Hz) and amplitude 0..1
  setBounce({ sleighY, sleighPitch, trailerY, teamY }),  // landing spring offsets (§4.4)
  headVisible(on),
  park(padKey), unpark(),                 // parked pose (legs standing, amp 0) + colliders; idempotent
  eyeWorld(out), headWorld(out),          // for the camera merge
  stats: { tris, calls: 4 },
};
```
Create it in `main.js` **after** `createCityscape()`. The city reserves the footprint of every mesh that exists when it is built, so a sleigh created earlier would cut a hole in the far town. Create it parked at the lane pad, before `roofSnow()` and `prewarm()`, so its program is compiled with everything else.

### 4.2 Geometry (rough, procedural, vertex colours, ≤ 7k tris total, 4 draw calls)
Build each part as non-indexed pieces with position, normal and colour only, then merge. Copy the `part()` / `limb()` helpers from `streetnpc.js` (do not import them; they are module-private).

**Material:** one `new THREE.MeshLambertMaterial({ vertexColors: true })` shared by all 4 meshes. No flatShading, no map. `castShadow = receiveShadow = false` (like chunk meshes). Add `'sleigh'` to `BLOCK` in `src/roofsnow.js`: if it got the roof-snow patch, its tops would turn white whenever y > 2.5 m, which means all the time in flight and never when parked. Expected programs: unchanged (556) if an unpatched Lambert+vertexColors program already exists (interior). Otherwise **557 in every state**, which is allowed (constant, prewarmed). Record it.

| part (mesh) | contents (local coords: +x left, +y up, +z fwd, origin R) | colours | tris |
|---|---|---|---|
| `body` | runners x ±0.62, z -1.35..+1.45, curl to y 0.55 at z 1.75 (6 segments), 3 struts per side; tub floor y 0.38, sides to 0.95, x ±0.68, z -1.15..+1.0; dash scroll to y 1.2 at z 1.15; seat (cushion y 0.62, z -0.85..-0.15), seat back to y 1.30 at z -1.15; gold trim on the top edges; shaft from the dash to the front pair (z 1.15 → 4.3, y 0.6). **Santa body:** hips (0,0.66,-0.5); torso 0.46×0.55×0.32 centred (0,0.98,-0.48) tilted back 6°; belly sphere r 0.24 at (0,0.88,-0.36); fur hem band, front placket, cuffs; belt + buckle; upper arms shoulders (±0.24,1.18,-0.48) → elbows (±0.26,1.0,-0.15); forearms → **hands (±0.16,1.08,+0.22)** (reins held at chest height, so they show in the POV); mittens r 0.06; thighs to knees (±0.13,0.66,-0.05), shins to boots (±0.13,0.40,+0.05) | lacquer 0x8c1a1a, gold 0xc09a48, cushion 0x2a4a32, coat **0xa82a2e** (= the photo avatar), fur 0xe6dfd2, belt 0x1a1410, mittens **0x4f8a4a** (the viewmodel glove under light), boots 0x141210 | ≈ 2.2k |
| `head` (separate, so it can hide) | face sphere r 0.115 at (0,1.43,-0.44); nose; moustache; beard ellipsoid r 0.13 at (0,1.30,-0.36); hat cone r 0.13 h 0.34 from y 1.52, flopped back; band r 0.135 h 0.05; pompom r 0.045 | skin 0xd9a58a, beard 0xeeeae2, hat 0xa82a2e | ≈ 0.5k |
| `team` (CPU-skinned, §4.4) | 2 pairs × 2 reindeer at pair-local x ±0.45. Body capsule r 0.25, length 1.2, centre y 1.05; neck to head (0,1.55,+0.85); snout; ears; **antlers** 5-7 thin cylinders each (the main silhouette); white tail; 4 legs per deer, each a rod hip→hoof (0.8 m) with a knee bend baked in; harness band + 3 gold bell spheres per collar. **Reins**: 2 thin boxes from the hands (bone 0 = sleigh) to the rear-pair collars (bone = rear pair); traces from the rear pair to the front pair the same way | brown 0x6a4a30, belly 0xb09070, antler 0xc8b89a, harness 0x7a1818, bells 0xd0a040, reins 0x2a1a10 | ≈ 3.2k |
| `trailer` | drawbar z -1.2..-1.9 (y 0.3); bed z -1.9..-4.0, x ±0.55, y 0.3-0.45; runners; rails; **presents**: 8 boxes (0.3-0.55 m) stacked to ≤ 1.45 m, ribbons as thin contrasting boxes; one burlap sack (lumpy sphere r 0.45, tie); a few white snow caps on the tops | green 0x2e6b3a, red 0x8a1c1c, blue 0x2a4a7a, gold 0xc9a24a, cream 0xe8e2d4, sack 0x6a5236 | ≈ 1.0k |

`frustumCulled` stays true. Give `team` and `trailer` a fixed, padded bounding sphere (radius +1 m). Never recompute it per frame.

### 4.3 Camera merge and the first-person view
- Phase 5 (29.6-32.4): camera position = slerp/lerp(rigPose(O_close), eyePose) with w = smootherstep(29.6, 32.4). The eye pose uses the **full** sleigh frame (yaw, pitch, roll) multiplied by EYE_LOCAL. The straight-line path from O_close to the eye passes over the seat back (+0.36 m) and the torso (+0.5 m) and into the head volume.
- `head.visible = camera.position.distanceTo(headWorld) > 0.9`. It switches off around t 31.9, when the camera is still behind the hat.
- POV orientation (≥ 32.4): yaw = sleigh yaw, pitch = 0.5·sleigh pitch - 9°, roll = 0.4·sleigh bank. This is head stabilisation: people hold the horizon. Add a ±0.6° slow drift (0.3 Hz) for life; it is a pure function of t.
- What the player sees (fov 72): the mittens and reins at the bottom centre (about 33° below the view axis), the dash scroll, and the two pairs ahead (rear backs about 2° below the horizon, antlers about 2° above). The road canyon opens ahead. Over the station roof (32.4-34) the dash and the team cover the station's back wall.
- **Near plane:** `updateZones` sets near 0.3 while y > 5 (cityOn) and 0.05 below. The hands are 0.7 m away and the shoulders are behind the camera, so nothing clips.
- `vm.root` and `hand` stay hidden for the whole cinematic (`opening.hand = 0`). The first-person glove appears with the fade-in at play start.

### 4.4 Animation and landing feel (all pure functions of t)
- **Gallop:** the phase of leg j of deer k is φ = 2π(2.2·t + o_k + o_j), with deer offsets o_k = 0, .25, .5, .75 and leg offsets FL 0, FR .1, HL .5, HR .6. Leg angle = A·(25° in flight | 35° on the ground)·sin φ about the hip x-axis. Body bob y += 0.04·A·sin 2φ, pitch ±3°·A. Amplitude: A = 0.7 in flight; from each pair's touchdown A = clamp(v/8.5, 0, 1) blended over 0.3 s; A → 0 by 41.9.
- **CPU skinning:** keep a rest-position and rest-normal Float32Array plus a Uint8 bone id per vertex. Bones: 0 = sleigh (identity in team-mesh space), 1-2 = pairs (relative frames from the path), 3..34 = legs (hip pivot × leg rotation × pair). The rein and trace end vertices carry the pair bone, so they stretch between the hands and the collars. Update only while the sleigh is visible and not parked (about 2k vertices, about 48 KB upload per frame). When parked, write the standing pose once.
- **Flare:** the path flattens over d 26→11. Extra sleigh pitch +3°·bump(38.5..39.2).
- **Touch-down springs:** y_off(τ) = -A·e^{-ζωτ}·sin(ω_d τ), with τ = t - t_td(element), ω = 2π·2.0, ζ = 0.4. A: team 0.04, sleigh 0.07, trailer 0.09. Sleigh pitch kick -1.2°·(same envelope). The camera gets 0.7 × sleigh y_off and the pitch kick (through the attachment).
- **Slide and stop:** nose-down -1.5°·D(t) while decelerating (D = smoothstep in at 39.1-39.4, out at 41.4-41.7). Then a rock: +0.9°·e^{-2.5τ}·sin(2π·1.4τ) from 41.4. Both are continuous.
- **Optional nice-to-haves (each ≤ 1 call; reuse an existing PointsMaterial instance, so no new program):**
  - N1: runner snow spray, 2 × 40 points for 1.2 s at the sleigh and trailer touchdowns.
  - N2: a faint sparkle trail, 120 points, 17-32 s.
  - N3: `A.sleighBells(vol)` in `audio.js` (5 short sines 2.6-4.2 kHz + a highpass noise burst) at the gallop cadence, vol = clamp(30/dist, 0, 1)·0.6. Audio only: no render cost.
  - Do not use `A.jingle()`: it is the looping music track and calls `stopMusic`.

### 4.5 Dismount (phase 7, lane pad)
Camera eye path (centripetal Catmull-Rom + arc length; speed = smoothstep-shaped, with a 2 cm vertical step bob at 1.8 Hz scaled by speed):

| t | eye (world) | yaw | pitch |
|---|---|---|---|
| 41.7 | seated eye ≈ (-28.4, 1.46, -2.66) | π (faces +z) | -9° |
| 42.2 | same (rock settles) | π | -9° |
| 42.7 | standing in the tub (-28.25, 1.93, -2.6) | π + 20° | -14° |
| 43.2 | stepped down onto the road (-27.25, 1.60, -2.45) | π + 60° | -8° |
| 43.6 | (-26.4, 1.55, -2.35) | π + 85° | -3° |
| 44.4 | **(-24.95, 1.55, -2.3) = OPENING_START eye** | 3π/2 (= -π/2) | 0 |

Yaw is smootherstep over 42.2-44.0: +90°, peak about 94 °/s. Fov 72 → 62 over 42.2-44.2.

Tut pad: mirror the step to the west side (Santa's left is -x when heading -z). Walk 1.2 m toward the station door. At 44.4 the camera is wherever the walk ended, and `finish()` places the player at TUT_START under the black frame.

---

## 5. Fade, hand-off and skip

### 5.1 `finish(skipped)`: one path for both
Natural end at t = 45.0 and skip at any t ≥ 0.35 run the **same** code:
1. `sleigh.park(padKey)`: parked pose, legs standing, head visible, colliders in.
2. `o.apply(45.0)`: camera at the end pose (the table's last sample). Overlay hidden, info card hidden, `dread.off()`.
3. `post.uniforms.fade.value = 1`. Stop the bells. Set wind to 0.06.
4. Callback → `finishOpening()` in main.js. It **always** does `fade = 1; G.fadeIn = true` (today skip and natural end differ). Then `player.place(end.x, end.z, end.yaw)`, where end = OPENING_START (lane) or TUT_START (tut). Then `player.update(0,false)`, fov 62, `beginPlay()`.

So "skip == natural end" holds by construction. The test still checks it numerically (§7).

`startGame()` changes: `S0 = doTut ? TUT_START : (opening plays ? OPENING_START : START)`. Call `sleigh.park(doTut ? 'tut' : 'lane')` on **every** start, including `noOpening`, so the sleigh is parked in play either way. During the cinematic, `opening.begin` calls `sleigh.unpark()` (colliders out) and drives the sleigh.

Reduced motion: no flight. A 3.2 s still card (title, then the info card) over the end pose with the sleigh parked, then the same `finish()`.

### 5.2 Sleigh visibility rule (per frame, main.js)
- `opening`: visible iff t ≥ 17.0.
- `title` and `epilogue`: hidden.
- Otherwise: visible iff `G.phase !== 'inside'` and the camera is within 70 m of the pad.

Cost when visible: 4 calls, ≤ 7k tris.

---

## 6. Overlay UI

- **Language:** UI text is Japanese (radio, HUD, prompts); diegetic period text is English (signage, photo caption). The title stays English Fraktur. The new info card is Japanese, with a small English period line under it.
- **Title card** (0-5.4 s): as now, but drop `<p>Whitechapel · 24th December 1888</p>`. Date and place move to the info card. Keep h1 + rule.
- **Info card** `#opening .op-info` (8.0-14.5 s), lower left: `left: max(24px, 6vw); bottom: max(28px, 9vh)`, text-align left:
  ```html
  <div class="op-info"><div class="d">一八八八年十二月二十四日　深夜</div><div class="r"></div>
  <div class="p">ロンドン　ホワイトチャペル</div><div class="e">Whitechapel, London — 24th December 1888</div></div>
  ```
  - `.d`: `font: 500 clamp(14px,1.6vw,20px) var(--f-roman)` (Zen Old Mincho via the stack); letter-spacing .2em; colour #d9c9a2.
  - `.p`: `font: 700 clamp(20px,2.5vw,32px) var(--f-roman)`; letter-spacing .16em; colour #f0e2bd.
  - `.r`: 140 px × 1 px, `linear-gradient(90deg, #b89a5e, transparent)`, margin 8px 0.
  - `.e`: `italic 400 clamp(11px,1.1vw,14px) var(--f-roman)`; .12em; rgba(230,220,196,.55).
  - All text: `text-shadow: 0 1px 6px rgba(0,0,0,.9), 0 0 24px rgba(0,0,0,.6)`.
  - Animation (t-driven, not CSS transitions, so skip and tests stay deterministic): opacity smoothstep in 8.0-9.2 and out 13.3-14.5; translateY 10px → 0 and letter-spacing +.08em → 0 over the fade-in; the English line lags by 0.4 s.
  - Kanji numerals read as period. Arabic numerals 「1888年12月24日　深夜」 also fit; choose one.
- **Glyph subset (required):** 年 and 深 are not in the current Zen Old Mincho / Kaisei / Zen Antique subsets (checked with fontTools). With the kanji-numeral form, 八, 十 and 四 are missing as well. After the text is in `src/opening.js`, run `python3 scripts/subset-fonts.py` (originals are cached in `scripts/.fontcache`, so no network is needed). Then `python3 scripts/subset-fonts.py --check` must exit 0. Commit the regenerated `src/fonts/*.woff2` + `fonts.generated.js`.
- Skip hint 「Esc スキップ」: unchanged, hidden from 43.0.
- Stars canvas, cloud bands and veil: keep them for 0-6.5 s (the title in the sky).

---

## 7. Test plan (numbers first, then a minimal set of screenshots)
Run headless chromium (`chromium.launch()`, no options), `?debug&nolock&q=medium`, on a free port ≥ 5205. Wait for `__snd.ready`. Put the scripts in `detail_loop/op2_*.cjs`.

| # | check | method | pass |
|---|---|---|---|
| T1 | camera smoothness | `opening.begin(...)`, `paused=true`, `apply(i/60)` for i=0..2700. Record p, the forward vector and fov. Compute v, a = \|p[i+1]-2p[i]+p[i-1]\|·60², jerk, ω (°/s), α (°/s²) | a ≤ 30 m/s² everywhere; jerk ≤ 400 m/s³; ω ≤ 45 °/s for t < 41.7 and ≤ 110 °/s in 41.7-44.4; α ≤ 250 °/s² (≤ 450 in the dismount). Report the same table as §0.2 (old: 444 / 27,260 / 91 / 5,002) |
| T2 | dt independence | evaluate at 30, 60 and 144 Hz grids and compare common t | pose identical to 1e-6 |
| T3 | attachment | for t ≥ 32.4: \|camera - eyeWorld\| | ≤ 1 mm |
| T4 | path clearance | §3.2 clearance test, both pads | ≥ 0.3 m; y == 0 for d ≤ 11 |
| T5 | programs | `renderer.info.programs.length` in ready, title, opening (every 0.5 s), play, roof, pause, inside, at low / medium / high | one constant value (556, or 557 if the sleigh material is new) |
| T6 | draw calls / tris | opening every 0.25 s at medium (plus the peak ±1 s at low / high); play at OPENING_START facing E and W (sleigh in view); inside | outside ≤ 450 calls, inside ≤ 400, tris ≤ 500k. Expected peaks: about 400 calls / 414k (t 30-34); orbit about 80 / 135k |
| T7 | skip == natural | skip at t ∈ {0.4, 3, 12, 22, 30, 33, 39.5, 43, 44.8} vs natural end. After 2 frames compare: G.state, camera pos/quat/fov/near/far, player pos/yaw/pitch/frozen, fade + G.fadeIn, sleigh root/part matrices + visibility + collider count, exposure after 1.5 s, fog density, overlay hidden, `vm.root.position.y`. Both pads | all equal (pos 1e-6) |
| T8 | sleigh rules | parked in play (both pads, also with `noOpening`); hidden inside / title / epilogue; walking into it is blocked (tp next to it, `sim(1)` pushing W) | pass |
| T9 | glyphs | `python3 scripts/subset-fonts.py --check` | exit 0 |
| T10 | errors | console errors over a full run + a skip run | 0 |
| T11 | perf | `detail_loop/perf.cjs`-style segment stats over the opening | report med / p99 / hitch3x (no hard gate in swiftshader) |
| T12 | tutorial | full tutorial step test still passes with the sleigh parked at the tut pad (no blocked route, no LOS change) | pass |

Screenshots (960×540 JPEG q60; only these, checked against the stated criteria):
- t 10: orbit with the info card. No built-map slab tops in view; text readable.
- t 22: the sleigh visible near the centre against the sky or horizon.
- t 28: wide chase. Team, sleigh and trailer read as such; the built map is not in frame.
- t 31.5: over the shoulder. Station back wall ≤ 10% of the frame; otherwise apply S9.
- t 36: POV down the canyon. Mittens and reins visible, team ahead, no clipping.
- play start + turn 180°: the parked sleigh in the road, lit by the lamps.

---

## 8. Steps for the Sonnet implementer (in order; build + numeric gate after each)
**S0.** Confirm the interior fix (§0.1) is in. If not, coordinate with the main.js owner (another agent is editing src/ for far town round 3) before measuring anything.

**S1.** `src/sleigh.js`: geometry (§4.2), shared Lambert vc material, CPU skinning, API (§4.1), PADS / OPENING_START / EYE_LOCAL. Add `'sleigh'` to `BLOCK` in `src/roofsnow.js`.
Gate: T5, and the sleigh parked at the lane pad renders (1 screenshot).

**S2.** `main.js`: create the sleigh after `createCityscape()` and before roofSnow/prewarm. Park it in `startGame` (both pads, also `noOpening`). Add the visibility rule (§5.2).
Gate: T5, T6 play views, T8.

**S3.** `src/opening.js` rewrite, maths only:
- `buildSleighPath(pad)` (§3.2) and the arc-length table;
- v(t) / d(t) tables (§2.1);
- `sleighAt(t)` → element frames, gait amplitude, springs;
- `rawCam(t)` with orbit, rig, merge, POV, dismount (§3.1, 3.3, 4.3, 4.5);
- the 120 Hz table with variable-σ Gaussian (§3.5);
- `apply(t)` reads the tables, drives the sleigh, the head visibility, the exposure/lift ramps and the fov.

Gate: T1-T4.

**S4.** Overlay: title (no subtitle), info card (§6), hint. Run the font subset.
Gate: T9 + the t 10 screenshot.

**S5.** `finish()` single path + `finishOpening` always fades in. `begin()` unparks the sleigh. Reduced-motion card. Remove `dread.cine` from the opening (keeps the silhouette count unchanged).
Gate: T7.

**S6.** Audio cues: openingBell 1.2 s, bells (N3 or skip), hooves at touchdown, scrape, steps, wind levels. No `jingle()`.

**S7.** Full gates T5, T6 (every 0.25 s at medium + low/high peaks), T10-T12. Then the 6 screenshots.

**S8.** Update `detail_loop/opening.md`: timeline, numbers, and the new program baseline if it changed.

**S9 (only if the t 31.5 gate fails).** Dress the station's north face in the `stn` chunk using `facade()` with the chunk's existing material keys. That adds 0 draw calls and about 3k tris. Re-run T6.

Optional, in this order: N3 bells, N1 spray, N2 trail. Each must re-pass T5 and T6.

**Do not:**
- add lights, change light intensities beyond the existing `lift`, or add window silhouettes;
- create materials outside sleigh.js;
- use `getPoint(u)` with time-fractions;
- use stateful per-frame smoothing for the camera.
