# Ladder carry: both hands, waist height

**Request.** Carry the No. 28 ladder in both hands, held horizontally at waist height. The present is put away while carrying and returns to the right hand after the ladder is leaned. Short motions: pick up (about 0.6 s) and lean (push forward and away, hands return). No movement during these motions.

## Implementation
- `src/viewmodel.js`
  - The ladder pose is owned by the viewmodel. State `L.mode`: none, lift, hold, lean.
  - API: `setLadderHold(on)`, `liftLadder()`, `leanLadder(midCb)`, `ladderState()`.
  - The ladder mesh (`vm.ladderMesh`, a camera child created in `main.js`) is posed here:
    - base pose: `LB = (0, -0.31, -1.15)`, yaw 12 degrees, so the rails run left-right and the far (right) end leaves the frame;
    - walk bob and sway use `kLoco` / `bobPh`; crouch lowers and tilts it;
    - lift: rises from below over 0.6 s;
    - lean: 0.5 s push forward and up (rotation.z 0.9 rad), the mesh disappears at 0.5 s and `midCb` fires (`setLadder('placed')`); then 0.45 s while the hands return; then the present is drawn back up (existing `draw` timeline).
  - Both gloves are aimed at the near rail with `aimArm` (same frame as the climb arms: palm down, forearm running back to the shoulder) and blended from the normal carry pose by `lk`. Bones slerp to `wShut` (GRIP curl).
  - The left hand is a mirrored `skClone` of the rig (`scale.x = -1`) under `vm.root`. It shares materials, so no new shader programs.
  - While lk > 0 the glove meshes get renderOrder 1000, so they draw after the ladder (which has `depthTest:false`, renderOrder 999).
  - `vm.locked` is true during lift and lean. The present is invisible whenever `L.mode !== 'none'`.
- `src/main.js`
  - The ladder geometry is rebuilt with rails along local x (near rail +z).
  - `setLadder` drives `vm.setLadderHold`; `takeLadder` calls `vm.liftLadder()`; `placeLadder` calls `vm.leanLadder(ladderPlaced)`. E is ignored while `vm.locked`.
  - `texSkip` is unchanged (the ladder is not skipped).
  - Fallback hand (model failed): the ladder sits at waist height, `handPresent` is hidden while carrying, and `placeLadder` places immediately.
  - `__snd` now also exposes `takeLadder`, `placeLadder`, `vm`, `G`, `camera` and `handPresent`.

## Tests
1. `npx vite build`: passes.
2. Shader programs (medium): 556 at ready / start / lift / carry / lean / placed / inside. Draw calls: outside 264 (no ladder), 265 (carry), 264 (placed); inside 318 (parlour), 396 (kitchen). Tris 324k to 450k. All within budget (outside <= 450, inside <= 400, tris <= 500k).
3. Numeric, via `__snd.sim` in a single evaluate (no real frames interleaved):

   | after `takeLadder` | locked | present | ladder mesh |
   |---|---|---|---|
   | +0.05, +0.30, +0.55 s | true | hidden | visible |
   | +0.70 s and later | false | hidden | visible |

   | after `placeLadder` | locked | present | G.ladder | mesh |
   |---|---|---|---|---|
   | +0.05, +0.30 s | true | hidden | carry | visible |
   | +0.60, +0.90 s | true | hidden | placed | hidden |
   | +1.00 s | false | drawing back | placed | hidden |
   | +1.7 s | false | visible | placed | hidden |

   Console errors: 0.
4. Screenshots (960x540): `shots/lad_carry.png`, `shots/lad_lift.png`. Both gloves grip the near rail and the ladder is horizontal. The ladder band is about 35 % of the screen at the far rail's top edge (the near rail and hands sit below it), slightly over the 30 % target.
5. `detail_loop/markers_test.cjs`: fails 0 (all PASS).

## Fix pass
- The ladder material is now `transparent: true, opacity: 1` (still `depthTest:false`, renderOrder 999), so it draws after the shop glass. Programs stay at 556. The glove materials are now always `transparent: true` (opacity 1) with renderOrder 1000 while carrying, so the gloves draw after the ladder (a toggle at carry time had added 2 programs). Programs: 556 at title, ready, start, before and after the first carry, lean, placed and inside; the carry compiles nothing.
- Grip: hands at x +-0.20, wrist cocked up (`ladG`, w pitch +28), scale 1.3, steeper forearm. Fingers now wrap over the rail.
- Ladder: narrower (rails +-0.17), yaw 7 degrees, y -0.40, z -1.25, so the band is about 30 % of the screen.
- Lift: the ladder starts 0.7 m lower (mostly below the frame). Lift screenshot taken at 0.35 s.
- Sleeves come in from the bottom corners at an angle (shoulder anchor at x 0.75). Re-checked: programs 556 in all states, calls outside 265/267/265, inside 318/396; lock/present sequence unchanged.

## Vertical carry (user change)
The ladder is now held upright with one glove on each side rail (the earlier horizontal carry above is superseded).
- Mesh: rails along local y (x = +-0.2), rungs along x, origin at the grip height. Pose `LB = (0.1, -0.16, -0.8)`, pitched back 0.06 rad; the bottom is below the frame and the top above it.
- Hands: grip points at local (+-0.2, 0, 0). `aimArm` now keeps the palm facing inward (`LPALM`), and the forearm runs back to a shoulder anchor at the bottom corner (`LSH = (0.62, -0.75, 0.3)`). `ladG` has no wrist bend.
- Lift: the ladder rises from 1.7 m lower (0.6 s). Lean: pushed 0.9 m forward and tipped 0.9 rad away over 0.5 s, then the hands return and the present is drawn back (lock and present logic unchanged).
- Walk bob and roll sway (about 1.7 degrees) and crouch lowering still use `kLoco`, `bobPh`, `crouchK`.
- Checks: programs 556 at title / ready / start / before and after the first carry / lift / lean / placed / inside; calls outside 265 / 267 / 265, inside 319 / 397; lock and present sequence unchanged; screenshots show an upright ladder, both hands on the rails and the street visible between the rungs.

## Outside grip
Each glove now grips its rail from the outside: grip points at local x +-0.27 (rails at +-0.2), palm facing inward, forearm coming from the bottom corner outside the rails, ladder centred at x 0.04. Programs 556 in every state, unchanged at the first carry; calls 265/267/265 outside, 319/397 inside; lock/present checks unchanged.

Grip tightened: grip points at local x +-0.185. Projected (960x540): rails at x 390 / 615; left glove bones span 377-419, right 585-631, so each fist extends about 29 px past its rail on the inner side (glove width about 45 px).

Palm orientation: the rig palm now faces the ladder centre (back of each hand outward, `LPALM` = +x in the right-hand frame, the left clone is mirrored). Palm normals in camera space: right [-0.95, -0.15, 0.28], left [0.93, -0.18, 0.33]. Grip points at local x +-0.16; projected overlap about 37 px past each rail (rails at x 390 / 615, left bones 351-427, right 578-657).
