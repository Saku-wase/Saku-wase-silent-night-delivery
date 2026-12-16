# Train fixes (branch claude/train-fixes, base a74cf9f)

## Bug 1: the express blinks off in the opening (lane pad)

Cause: src/cityscape.js `place()` shows the far town's train only when `leg.idx.has(floor(sl / 9))`, where `idx` holds the bay indices built by
`for (i = 0; i * 9 < len - 9; i++)`. Leg 0 is 392.3 m long, so its last bay is i = 42 (378..387) and the final 5.3 m before the 12 degree kink
(sl 387..392.3, index 43) has no bay. When the engine origin crosses that stretch the whole train is hidden: at 32 m/s (lane) that is about 5 frames,
and it falls at opening t = 11.9..12.1, inside the lane set piece [7, 14.8] where the camera runs alongside the train. Not frustum culling
(`finish()` sets frustumCulled = false), not `trainS` (monotonic), not CINE_CHUNKS, not LOD or fog.
Fix: `leg.last` = the final bay index; the remainder of the leg belongs to it (`min(floor(sl/9), leg.last)`).

Trace (detail_loop/train_trace.cjs; opening paused at t, one render per step; csTrain2 visible / opS):
- before, lane medium, t 4..26 step 0.25: hidden inside the set piece at t=12.0 (opS 387.6, x -33.7, z 128.4). After: 0 hidden frames in [7, 14.8].
- tut pad (set piece [12.5, 21.5]): the express enters from the east end of the viaduct (opS 944, off screen); no mid-run hole in the window (the kink falls at t about 36, after the set piece, and is covered by the same fix).
- lane, q=low, t 0..52 step 0.5: continuously visible until it runs off the west end of the viaduct at t about 24.3 (the camera has left it by then).
Screenshots: scratchpad/train/before_t12.png (train off) and after_t12.png (train on), 960x540, deviceScaleFactor 1.

## Fix 2: the first pass under the arch always brings a train

Cause (src/archtrain.js): without the tutorial only the zone trigger existed, and it needs `armed`, which is set only once the player has been outside ARCH_ZONE.
`?noopening` starts at START (-19.8, -2.3), inside the arch: the train never came for the first pass (only after leaving and re-entering).
The opening start (-24.95) is outside the zone, so that case worked but with a fixed 2.84 s lead regardless of the player's pace.
Fix: a one-off first pass (`st.firstDone`). When the tutorial is off (tutStep 0), the player is within FIRST_R = 9 m of the arch centre (on foot, y < 2.5) and walking towards it
(or already under it), the train is released with lead = d / player pace (clamped 1.5..4 m/s, min lead 1.5 s), the same rule as the tutorial approach trigger, so the engine is over the arch
as the player passes under it. The tutorial's own train also sets `firstDone`, so a tutorial run gets exactly one train and none extra afterwards. After the first pass the zone trigger
and the 75 s cooldown apply as before. Skipped and natural opening end both go through finishOpening, so they behave identically (checked).

Test: detail_loop/train_first_pass.cjs <noop|tut|skip|natural> (headless, __snd.sim): exactly one train on the first pass; engine 2.2 m from ARCH_Z when the player is under it (walking, opening start);
2nd pass inside the cooldown: none; pass after 80 s: one. noop: the train launches at game start (the player starts inside the arch, 1.5 s lead).
Tutorial: one train in step 3 (engine 4 m from ARCH_Z at the pass).
