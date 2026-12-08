# Far town round 7 (bug-fix round): implementation notes

Base 2c0e80a (`claude/opening`, opening v3 = 50 s with the train pass). Files: `src/cityscape.js`, `src/post.js`; tools in `r7_tools/` (shot7 [approach now t=26, `train` = t 11.9], shott, look, proj, motion_r7 + .py, chk / blob / p10, fk*.cjs probes). Shots in scratchpad `farcity/`: `r7_before_*` (worktree of 2c0e80a, port 5271) / `r7_after_*` (6 roof views, op5, op7.5, approach, circle, train), `r7_op_train.png`, `r7_motion_{circle,S,SW}.png` (6-frame strips), `_heat.png` (max-min x8), `.gif`.

## Built (design spec ported)
- **S1** `HOUSE_FS`: `hs = floor(vInst.x*4096+.5)/4096` (the varying's per-pixel ULP noise fed the high-gain hashes); smoke FS seed `vSeed` quantised the same way. Other FS hashes are seeded by cell / world position, not by a varying id.
- **S2** parapet-coping line replaced. The design's thin vertical coping line plus smooth up-face cover measured 9.8 / 8.8 % dark edge (roof S / SE); cover on up-facing faces only measured 7.1-7.5 / 3.0-5.6 %, so only that is kept (`.9*smoothstep(.45,.7,N.y)` when `vSh.z>0`).
- **S3** post: warm toe `+(.030,.024,.020)` fading with luminance (0 .. .06) and z (8..30 m) replaces the slate-blue floor; rim only against sky (depth at +2 px is far) at 30 %.
- **S4** board school brick `0x5b4f42`, trim `0x6f685c`, main box `mode:4`; lodging set-piece colour `0x8a7a62 -> 0x6e6050`; plaza road `snow*.62 -> .42`, cart ruts `.28 -> .4` under 420 m; market in the plaza (8 stalls: box + two awning prisms + lamp box em 3; 4 handcarts with lantern box) merged into LM (0 calls); lamp Points halo -35 % from 80 to 120 m (not for the big scaffold / haze points, `aS>10`).
- **S5** river streaks added after the fog mix (`rsO`, .35 gain, x(1-.5 fog)), segment threshold .35 -> .5; window flame `.2` amplitude, events in 20 % of cells, lamp shimmer +-15 %, lantern sway .25 m.
- S6 not done.

## Numbers (medium, dist build)
- Build ok; 0 console errors in shots, perf, t7, motion. Programs **556** at low / medium / high (ready, opening, play, views, pause, roof, inside) and in the tutorial pad.
- Opening peak medium **439 calls** (455.2k tris; limit 450 / 500k), low 429, high 439, tutorial pad 441 / 468.3k. Inside kitchen 393-394 calls / 447.7k (limit 400). Play outside 262-284.
- T1 (roof S / SE dark edge, before -> after): 13.8 -> 7.1 %, 23.5 -> 3.0 % (target <= 7 / 8). **Snow coverage target (>= 80 % of pixels L > 110) not met**: 47 -> 24 % and 31 -> 13 % (those roofs are mostly wall faces; the bright blobs were the bug).
- T3 (S1) roof SW checker 2.08 -> 0.52 (target <= .8), hp 5.25 -> 1.93; roof SE checker 1.79 -> 0.82.
- T2 (S3) p10 rows 150-540: N 22.1 -> 12.0, E 21.1 -> 12.3, WNW 22.6 -> 13.1, SW 24.0 -> 19.1 (in 11-15 for the three). Mean L N 49.6 -> 38.6 (more than 3 below the design's R5 band: darker rooftop N), E 64.3 -> 58.5, WNW 60.7 -> 54.7. R5 mean not re-measured.
- T4 approach: largest connected L>150 region 2.0 -> 1.6 % of the frame (the R6 33 % measure counted differently); the market stalls are 3-6 px from the opening camera and are only visible in low passes.
- T5 reflections: not counted. Motion (41 -> 51 s of uTime in .25 s steps, snow Points hidden; real-time 4 fps is not possible with software-GL screenshots at 2.4 s each): warm static lit pixels changing > 8 levels: circle 57 %, S 94 %, SW 76 % (target 5 %). Heat maps include the viaduct train, smoke and the HUD text.
- Street (lane / main / shops) vs 2c0e80a: 11.4-11.7 / 6.5 / 6.0-6.5 % pixels > 8 levels; same build twice 5.3 / 5.4 / 5.5 (after) and 4.4 / 0.95 / 5.0 (before). The street is time-varying by itself: the base build's lane differs 7.5 % over 2.5 s, the new build's 11.7 %, so the check is **borderline** (lane slightly above, no street code changed; farKeep is 0 there).
- Skip == natural end: 0 mismatches (lane and tutorial pads). No light, shadow or window-silhouette changes.
- `markers_test.cjs`: fails 0; `drunk_test.mjs`: ALL PASS.

## Honest gaps
Snow-coverage target, roof N mean L, approach-frame market visibility, reflection streak count, S6.
