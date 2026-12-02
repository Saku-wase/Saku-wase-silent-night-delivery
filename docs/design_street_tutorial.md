# Design: street tutorial (phase 'street', before the ladder)

Walking is already known. The first walk down the lane teaches, in order: crouch (C), hide (E), run (Shift), inspect (E) + the ledger (Tab).
Code: `src/tutorial.js` (state machine, seeing, fail/reset), `src/streetnpc.js` (models, fake lantern light, props), hooks in `src/main.js`.

## Flow (mentor lines are radio lines; the top HUD pill shows the key)
| Step | Cue | What happens | Pass | Fail (gentle: line, fade, back to this step's start) |
|---|---|---|---|---|
| 1 Crouch | 「誰か来る。そこの荷車の陰でしゃがめ（C）」 | A drunk staggers west down the lane, mutters at x -5 (「ひっく……メリー……くりすま……」), carries on under the railway arch. | He is gone and has not seen you | 「おお？ サンタだぁ〜」 -> start (arch) |
| 2 Hide | 「巡査だ。しゃがむだけじゃ見つかる。そこの樽に隠れろ（E）」 | A constable with a bullseye lantern walks the same way, sweeps the beam, scans at x -9. | He has left under the arch and has not seen you | 「おい、そこの赤いの！」 -> x -11.4 facing the barrel |
| 3 Run | 「巡査が去った。今だ、走れ（Shift）！」 | 8 s window. At 6.2 s he comes back under the arch (lantern first). | Reach x >= 2.2 (the front of No. 28) | window over / seen -> out of the barrel at x -16 |
| 4 Inspect | 「玄関の表札と、郵便受けを調べろ（E）」 | Nameplate (toast) and letterbox (a letter sticking out). | Read the letter -> first ledger line, mentor explains Tab, tutorial ends | - |

Distances: barrel exit to the zone is 18.2 m: running 4.6 s + 0.7 s exit animation, walking 8.3 s + 0.7 s, so only running fits the 8 s window (walking test: constable returns, reset).

## Seeing (no raycasts, a plain test per frame; being seen for >0.45 s (drunk) / >0.35 s (constable) fails)
- Hidden (`player.hidden`, i.e. in the barrel or any other hide spot): never seen.
- Drunk: +-55 deg cone. Standing: seen out to 9 m. Crouching: only from 2.2 m. Low cover (the barrow, 1.2 m) blocks the line while crouching. The barrel blocks any posture.
- Constable: the lit fan of the lantern (half-angle 23 deg, 9.5 m, swinging +-24 deg around his heading, +-54 deg while scanning) sees the player in any posture and over low cover. Standing players are also seen within 4.5 m in front (+-57 deg).

## Lantern light
No real light (light count is constant). A ground fan (additive, canvas gradient, `fog:false`, polygon offset) and a faint open cone for the beam in the fog, both repositioned each frame at his hand. The detection sector is the same shape as the fan.

## Hide spot
The barrel is an outdoor hide spot using the same mechanic as the curtains (`enterHide` / `leaveHide`, `hideFrame`). Its hit box is only in `level.interact` while the tutorial runs. `OUTSIDE_ACTIONS` in main.js now lists `front_out, ladder, hide_barrel, inspect_plate, inspect_box`, so the in/out filter keeps working (these never trigger inside the house).

## Ledger: the street line is kept apart from the 8 house clues
`G.streetLine` (bool) renders one extra row at the top of the ledger (「住人　エミリー（7さい）／ハートリー家」). It is not in `G.ledger`, so `N_CLUES`, the HUD count "x / 8", the verdict logic and the score sheet are unchanged. It survives a house restart (it is knowledge from the street); a page reload clears it. Tab opens the ledger on the street once the line exists; the verdict stamps are hidden there (`#ledger.street .verdict`) and `stamp()` ignores the street phase.

## Skip / replay
- `localStorage['snd_tutorial_done'] = '1'` when step 4 is read. Every storage access is in try/catch. Done -> NPCs/props absent, objectives and radio lines exactly as before (including 「走るなよ」).
- `?tutorial` forces on, `?notutorial` forces off (query beats the flag). Debug automation that does not care should add `&notutorial`.
- Title screen and pause menu have 「チュートリアルをもう一度」 which clears the flag (title: effective at the next Start, pause: next launch).
- While the tutorial runs the ladder prompt is blocked ("まだ、準備の途中だ"); climbing in any other way ends the tutorial silently.

## Budget
Models are procedural (no new files), vertex-coloured, one shared `MeshLambertMaterial` (flat shaded) + one Basic glow + two additive Basic beam materials; drunk ~0.9k tris, constable ~1.3k tris, barrow ~0.6k, barrel ~0.5k. All objects exist from load (prewarm covers them), visibility toggled per tutorial state. Programs and lights never change mid-play. `__snd.tut` / `__snd.sim(seconds)` are debug helpers (`sim` runs player + tutorial logic without rendering).

## Known compromises
- There is no real side street to "turn the corner" into: the NPCs leave west under the railway arch into the fog (the arch's far side is open sky/backdrop).
- Drunk and constable have no voice recording: subtitles, a synthesised hiccup and footsteps only.
