# Tutorial train over the viaduct (claude/tut-train)

Request: in the tutorial, a train passes overhead when the player goes under the railway viaduct; it starts coming as the player approaches the arch. The watchman near the viaduct is removed.

## Reading of the code (before deleting)
- Step 2 ("hide in the barrel") is the constable patrolling the straight alley (x -57..-53, z -52..-9, then east along z -11). This is the one-road (一本道) constable. Kept as is (`updatePatrol`, `constableSees`, `fail('cons')`).
- Step 3 had a second constable, the "watchman" at `WATCH` (-29, 6) on the main road with a lantern (`WATCH_R` 15 m) who turned his back for `WINDOW` 4.6 s. This is the viaduct one. It matched the user's description, so it is removed entirely: `updateWatch`, `spawnWatch`, `WINDOW`, `WATCH_R`, the T.sub `wait`/`go` states, the detection and fail path of step 3, and the step-3 retry in `resetStep`. `stage.js` still exports `WATCH` (unused now).
- Step 3 is now "run to the viaduct". Objective: 「高架まで走る（Shift）」. Radio: 「路地の出口まで進め。大通りの先、高架のアーチをくぐれば抜けられる。」 then at the main road 「大通りだ。高架のアーチまで走れ（Shift）。……上を見ろ、列車が来る。音に紛れろ。」

## Did the arch train already fire in the tutorial?
Yes, but uselessly late. The gate in main.js (`G.state==='play' && G.phase==='street'`) is true in the tutorial, and the passage zone starts at x -22.6, only 1.4 m before step 3 ends (x >= -21.2). The train needs 2.84 s from trigger to the arch, so the player was already in the lane when the engine arrived, and there was no approach.

## Change (src/archtrain.js, small hook in src/main.js)
- `update(dt, player, live, tutStep)`: while the tutorial runs (tutStep > 0) the zone trigger is off; instead, in step >= 3 and within `APPROACH` = 18 m of the arch centre (-19.1, -2.3), the train is released once (`tutDone`). The step-3 spawn (MOUTH) is 16.7 m out, so it comes as the player leaves the alley mouth onto the main road.
- Timing: lead = dist / 4.0 (SPEED.run in player.js), min 1.5 s. The engine starts at z = ARCH_Z + 17 * lead (cap 110), so it is over the arch about when a running player is at the arch centre. Rumble (`A.trainPass(lead+7, lead, 0.9)`) peaks at that moment; the arch lamp flicker is unchanged. A walking player simply sees the train go by earlier. No gameplay effect, no camera tremor (optional, left out).
- Re-arm: `tutStep === 1` clears `tutDone`, so a reset to step 1 (new run, `resetTut`, restart) fires it again. Step 2 fail retries do not matter (step 3 is not re-entered from a fail now).
- Main game after the tutorial: unchanged (`tutStep` 0 -> zone trigger, S0 46, `COOLDOWN` 75 s).
- `__snd.archTrain` exposed (state: passing, s, fired, tutDone, lead) and `__snd.sim` now also steps the arch train.
- Visibility: the group is added straight to the scene (not the far-town group, which is hidden at street level), `frustumCulled = false`. Deck is 9.76 m, the eye 1.55 m: the bottom edge is about 24 deg up from 18 m, inside the 62 deg vertical FOV at pitch 0; closer than ~14 m the player has to look up.

## Test results
- `npx vite build`: OK. Page console errors: 0 (tut_train_test and op2_perf).
- `detail_loop/tut_train_test.cjs` (`PORT=5360 node detail_loop/tut_train_test.cjs <shotdir>`, ?debug&tutorial&noopening, `__snd.sim`), ALL PASS:
  - Step 3 at run pace (Shift+W) from the alley bend to the lane: step 4 reached, no fail, `T.seen` max 0, constable never shown.
  - Train fired exactly once; first inside the camera frustum at pitch 0 when the player is 16.9 m from the arch centre (engine s = 68.9); the engine crosses the arch at t = 7.00 s, the player is in the passage zone t = 6.15 .. 7.95 s.
  - No second train in step 4; the pass ends and the mesh hides; a reset to step 1 re-arms it (fires once more).
  - Main game (tutorial skipped): zone trigger at S0 = 46, once, cooldown 75 s blocks the next.
  - Step 2: a standing player in the alley is detected by the patrol constable (fail); a hidden one is not, and the patrol ends into step 3.
- `detail_loop/drunk_test.mjs`: ALL PASS.
- `detail_loop/op2_perf.cjs medium tut`: programs 556 in every state (opening, play, playViews, pause, roof, inside); outside max 441 calls (opening t = 34 s, same as before), tutorial street views 51..119; inside 316 / 394 (<= 400).
- `detail_loop/markers_test.cjs` (ready timeout raised to 900 s because the page takes minutes to prewarm in swiftshader): fails 0.
- Screenshots (960x540, dpr 1): tt_approach.png (from the alley mouth, engine 9 m short of the arch, pitch 0.3: the locomotive and lit carriages on the viaduct) and tt_under.png (at the arch mouth, engine over the arch, looking up). Looking straight up from inside the passage shows only the brick soffit: the deck hides the train, so there the pass is heard (rumble) and seen as the arch-lamp flicker.
