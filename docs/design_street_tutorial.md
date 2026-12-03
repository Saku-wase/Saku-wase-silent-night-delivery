# Design: street tutorial (phase 'street', before the ladder)

Walking is already known. The first walk down the lane teaches, in order: crouch (C), hide (E), run (Shift), inspect (E) + the ledger (Tab).
Code: `src/tutorial.js` (state machine, seeing, fail/reset), `src/streetnpc.js` (models, fake lantern light, props), hooks in `src/main.js`.

## Stage A: the night walk from the station (route >= 120 m)
Layout (x east, z south; code: `src/stagekit.js` = chunk/facade/prop kit, `src/stage.js` = the geometry and the layout constants):
- Viaduct x -21.3..-16.9 runs N-S (z -81..25), solid (collider x -21.4..-16.8) except the arch passage z -4.6..0 into the old lane. Blind arches on a 6 m pitch.
- Station building x -36..-6, z -96..-81: brick back wall at z=-81, glazed canopy, sign, a lit back door at x -30. START of the tutorial: (-30,-79) facing south-west (yaw 3pi/4).
- Market-square ruin x -72..-34.5, z -81..-52: setts, broken stalls, handcarts, crates, a dead brazier, buildings round it. Walls close the west (x=-72) and north (z=-81) sides; the south row at z=-52 has the alley gap x -57..-53.
- Alley x -57..-53, z -52..-13, then a bend east x -57..-34 at z -13..-9: few lamps, washing lines, barrels. Barrel hide spot (-56,-30.5).
- Main road ("Commercial St.") x -34.5..-21.3, z -81..25: kerbs, cab rank, cabbies' shelter, pillar box, gas lamps; end wall at z=25. Dropped kerb / apron joins the old lane ground at the arch.
- House 2 (exterior only) x -46.5..-34.5, z -8.5..13.5, "No. 9", wreath, two lit windows, door at z=4 (blocked: 「今夜はまだだ。28番地が先だ」, action `house2`, a street action).
- The old terrace now starts at x=-16.5 (the plots that stood in the new road were removed, as were the old "behind the start" collider and the back-row block k=0). Puddle sites west of the arch are dropped.

Performance: every stage chunk has a PVS rule (`vis(x,z)`) and its group is shown only near the player; the old lane meshes are hidden while the player is on the west side (`updateZones` in main.js: lane PVS + 46 m bbox check; puddle Reflector only near the lane). Lights are never hidden (hidden lights change the program key; a group holding a light is not culled, only its children). Lamps are emissive glass + additive ground pools + a Points halo: no new lights. The post-process `lampPos[6]` follows the nearest stage lamps while px < -22 (stable slots, original assignment restored in the lane). The sky cylinder follows the camera outside. Draw calls at q=medium: 46..263 along the route. Programs: 451 (was 439), constant during play. dist +150 kB.

Visual pass: shop signs come from one enamel-sign atlas (`SIGNS` in stagekit.js, material key `sign`, one draw call per chunk); striped awnings, festoons of emissive lanterns, litter, kerb snow, cart ruts, sill snow, gutters. The sky cylinder gets a dark lid and, on the long route, stops writing depth (otherwise the post pass puts lamp mist on it and the lit shafts looked like grey slabs hanging in the sky). The road's far end is its own chunk (`roadEnd`, shown only from z > -16) so fogged far walls do not hover at the end of the view.

## Flow (mentor lines are radio lines; the top HUD pill shows the key)
| Step | Where / cue | What happens | Pass | Fail (gentle: line, fade, back to this step's start) |
|---|---|---|---|---|
| 1 Crouch | Market ruin. 「路地の前に酔っぱらいがいる。立ったままじゃ丸見えだ。屋台や荷車の陰を、しゃがんで進め（C）」 (after ~9 s) | The drunk stands in front of the alley mouth inside a walled pocket (x -59..-51, z -57..-52, open to the north) and looks over the square: 150 deg cone, 18 m. Standing in the cone = seen (even behind cover); crouched in the open = seen; crouched behind the low cover line (c0 stall by the opening, crates, stall, handcart, running NE to the start side) = unseen. Once a crouched unseen player has been within 8 m for 1.2 s he nods off for 22 s (then only a standing player within 8 m is noticed), which lets the player crouch the last metres into the alley. | Reach the alley (|x+55|<2.4, z>-49.2) | 「おお？ サンタだぁ〜」 -> start (-30,-79); after 2 failures the mentor says 「屋台の陰をしゃがんで進め（C）」 |
| 2 Hide | Alley. 「巡査だ。しゃがむだけじゃ見つかる。そこの樽に隠れろ（E）」 | A constable (bullseye lantern) scans at the bend (-55,-14), patrols north to z -46, scans, comes back south, turns east along z -11 onto the main road and leaves. | He has left and has not seen you | 「おい、そこの赤いの！」 -> alley mouth (-55,-50.4) |
| 3 Run | Main road. Mentor: 「見ろ。ランタンの光が、通りを掃いている……」 then 「今だ、走れ（Shift）！」 | A second constable stands at (-29,6) with his beam (15 m) sweeping north. He turns his back for 4.6 s. | Reach the arch (x >= -21.2, |z+2.3|<2.4) | seen -> the alley mouth (-33.4,-11), then the cycle repeats |
| 4 Inspect | No. 28 | Nameplate (toast) and letterbox (a letter sticking out), as before. | Read the letter -> first ledger line, tutorial ends | - |

Step 3 distances: alley mouth to the arch is 15 m: running 3.75 s, walking 6.8 s. The window is 4.6 s and the beam swings back before the player has left it, so only running passes (tested: walking is caught ~1.5 m before the arch). The viaduct wall hides the player from him once x > -21.4.

Run without the tutorial: once `snd_tutorial_done` is set (or `?notutorial`) the game starts as before at the old START inside the arch (-19.8,-2.3), with the old objectives and no NPCs. `?tutorial` forces the long route.

## Seeing (no raycasts, a plain test per frame; being seen for >0.45 s (drunk) / >0.35 s (constable) fails)
- Hidden (`player.hidden`, i.e. in the barrel or any other hide spot): never seen.
- Drunk: +-55 deg cone. Standing: seen out to 9 m. Crouching: only from 2.2 m. Low cover (the barrow, 1.2 m) blocks the line while crouching. The barrel blocks any posture.
- Constable: the lit fan of the lantern (half-angle 23 deg, 9.5 m (15 m for the road watchman, the fan/cone are scaled), swinging +-24 deg around his heading, +-54 deg while scanning) sees the player in any posture and over low cover. Standing players are also seen within 4.5 m in front (+-57 deg).

## Lantern light
No real light (light count is constant). A ground fan (additive, canvas gradient, `fog:false`, polygon offset) and a faint open cone for the beam in the fog, both repositioned each frame at his hand. The detection sector is the same shape as the fan.

## Hide spot
The barrel is an outdoor hide spot using the same mechanic as the curtains (`enterHide` / `leaveHide`, `hideFrame`). Its hit box is only in `level.interact` while the tutorial runs. `OUTSIDE_ACTIONS` in main.js now lists `house2, front_out, ladder, hide_barrel, inspect_plate, inspect_box`, so the in/out filter keeps working (these never trigger inside the house).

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
- House 2 is a facade only (its door is blocked). The viaduct is a solid wall with painted blind arches except for the one arch passage.
- Drunk and constable have no voice recording: subtitles, a synthesised hiccup and footsteps only.
