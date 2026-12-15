# Lamp states: mixed looks for the outdoor street lamps

Branch `claude/lamp-states` (base 932af44). Looks only: no game logic reads lamp positions or intensities that this changes.

## Design

Every outdoor street lamp has a `light` state: `steady` (as before), `pulse` (0.55..1.0, period 2.5..5 s per lamp), `flicker` (wanders 0.6..0.95 with a fast jitter; every 3..9 s a dropout of 0.1..0.5 s to 0, 40 % double blinks, 35 ms fall / 180 ms recovery), `off` (glass dark, no halo, no pool, light intensity 0).

- `src/lampstate.js` is the one small module. `update(t)` computes ONE factor `f` per lamp per frame. Phase, period, wander frequencies and the dropout schedule come from a hash of the lamp id (own mulberry generator). The shared `rnd` of snow.js / layout is never called.
- Everything of a lamp follows that factor through sinks. No new material, no `customProgramCacheKey`, no new light, no new draw call.

| Visual | How it follows `f` |
|---|---|
| Glass of post lamps and the bend wall lamp (`lampG`) | per-vertex colour (`vertexColors` on the existing material), floor 5 % when out |
| Halo points (`halo`, `haloSm`) | per-point vertex colour |
| Ground pool, wall wash (`add`, `addSoft`, `addFaint`) | per-vertex colour of the lamp's quads (chunks tag what is built while a lamp is made) |
| Lane lanterns: glass, mantle | `instanceColor` |
| Lane lanterns: halo sprite, streak on the road, fog cone | sprite opacity, instance scale, `uK[gl_InstanceID]` in the existing cone shader |
| Lane lanterns: real PointLights | `intensity = 8 f` (the light stays; count and shaders unchanged) |
| Lane road pool (baked in the road's vertex colour) | road colours repainted from the same formula with the factors (f = 1 gives the old values) |
| Post pass glow (ground glow, warm mist, cones) | new uniform `lampK[6]` (the factor of the lamp in each slot), multiplied in post.js |
| Flake glow (`flakeLamps`) | now a copy of the post slots; a slot whose lamp is below 0.3 sits at y -99 (switched off) |
| `gi.js` | bakes only the house's interior PointLights: no outdoor lamp feeds it, so nothing to follow |

Hook for `claude/snow-real` (not touched here): `slotK` (exported by `lampstate.js`, a `Float32Array(6)`, also the post uniform `lampK`) is the smooth factor of the lamp in `flakeLamps.value[i]`; multiply it into the wrap strength there. `lampF.value[lamp.index]` is a uniform-ready per-lamp array, `LS.factor(lamp, t)` the pure function.

Where the state lives: custom property `light` on every `lamp` / `lantern` object of market, alley, road, lane and station `.blend`; exported into `p.light` of every lamp / lantern in `src/stage/*.json` (always written); validated by `tools/stage_export.py` (error for any other value), `tools/stage_check.mjs` and the default in `src/stagerules.js`. Only the alley's wall lamp at the bend is built in code (the station lamps `stn.01..03` moved to `stage/station.blend`): table `CODE_LAMPS` in `src/lampcode.js`. `stage/README.md` (Japanese) says how to change it.

Assignment: `node tools/lamp_assign.mjs [--write]` (seeded search, 300k arrangements, lamps in the order a player meets them: station, market, alley, road, lane). Cost: no two `off` lamps adjacent (in order or within 15 m), no same non-steady neighbours (within 8 m), a mix in every area, no long steady or non-steady runs, evenly spaced. `--write` stores `tools/lamp_states.json` and the `src/lampcode.js` states; `tools/lamp_apply.py` writes them to the five `.blend` files; `npm run stage:export` writes the JSON.

## Exclusions (always `steady`)

- the arch lamp (`archLamp` in lane.js; archtrain.js already flickers it with the train);
- `lamp.r03`: the title flythrough (dread.js) puts this lamp out on a script;
- lamps near tutorial text / markers: none point at a lamp (the text names stalls, the barrel, the viaduct, the plate on No. 28); the script also keeps any lamp within 2.5 m of a tutorial landmark steady: none qualified;
- interior lamps (out of scope);
- dead lamps (`lit = 0`: `lamp.04`, `lamp.r05`, lantern `l2`, `l5`): never lit, not counted;
- not street lighting: stall lanterns, lantern strings and festoons, the fallen lantern at the dray, the station clock face, campfire coals.

## Lamp table (included lamps: 23)

```
lamp               area           x       z  state
stn.01             station    -33.8   -77.2  pulse
stn.02             station    -25.2   -70.5  steady
stn.03             station    -33.8   -62.0  flicker
lamp.01            market     -38.2   -66.5  steady
lamp.03            market     -52.6   -53.4  off
lamp.02            market     -67.0   -75.0  steady
lamp.a1            alley      -53.5   -43.0  pulse
lamp.a2            alley      -56.5   -19.5  steady
lamp.a3            alley      -45.0   -12.6  pulse
alley.bend         alley      -52.5   -12.4  steady
lamp.a4            alley      -36.3    -9.6  flicker
lamp.r01           road       -33.6   -53.4  steady
lamp.r02           road       -25.4   -44.0  flicker
lamp.r03           road       -33.6   -28.0  steady   (excluded: the title flythrough (dread.js) puts this lamp out on a script)
lamp.r04           road       -25.4   -17.0  steady
lamp.r06           road       -33.6     0.5  off
lamp.r07           road       -25.4     7.5  steady
lamp.r08           road       -33.6    17.0  pulse
lamp.r09           road       -25.4    21.5  steady
prop.lantern.l1    lane       -13.5    -3.3  flicker
prop.lantern.l3    lane         2.9    -3.3  steady
prop.lantern.l4    lane         8.2    -1.0  pulse
prop.lantern.l6    lane        21.5    -1.0  steady
prop.lantern.l7    lane        26.2    -3.3  flicker
arch lamp (lane.js archLamp)  steady (excluded: the arch lamp: archtrain.js already shudders it when the train passes)
dead lamps (lit = 0, never lit, not counted): lamp.04, lamp.r05, prop.lantern.l2, prop.lantern.l5
included lamps 23 counts {"steady":11,"pulse":5,"flicker":5,"off":2} shares steady 47.8%, pulse 21.7%, flicker 21.7%, off 8.7% cost 10.0
  station  p s f
  market   s oF s
  alley    p s p s f
  road     s f s oF s p s
  lane     f s p s f
```

Counts: steady 11 (47.8 %), pulse 5 (21.7 %), flicker 5 (21.7 %), off 2 (8.7 %) against 11.5 / 4.6 / 4.6 / 2.3 ideal. Outside the 23: the arch lamp, `lamp.r03` (excluded, steady) and 4 dead lamps.

## Results (swiftshader, medium)

| # | Test | Result |
|---|---|---|
| 1 | `npx vite build` | 0 errors; no console / shader errors in any run |
| 2 | Programs | 556 at ready, openingStart, play, playViews, pause, roof, inside; normal and tutorial |
| 3 | Draw calls / triangles (`op2_perf.cjs medium`) | outside max 442 (<= 450), inside kitchen 394 (<= 400), tris max 461k (<= 500k); tutorial 401 / 395, 454k |
| 4 | `drunk_test` ALL PASS; `tut_train_test` ALL PASS; `markers_test` fails 0; `op2_t7` lane and tut: skip == natural end, 0 mismatches; `stage_patrol_trace` identical to base 932af44 (max diff 0, 2455 frames) | PASS |
| 5 | rnd seed after build 339365543 (equal to base);  `npm run stage:check` OK for market, lane, alley, road; `npm run stage:test` PASS | PASS |
| 6 | State counts: table above | within rounding |
| 7 | Time series over 20 s, one lamp per mode (`LS.factor`): steady 1.00 constant; pulse (`prop.lantern.l4`) 0.55..1.00; flicker (`prop.lantern.l1`) wanders about 0.6..0.93, dropouts to 0 at 6.55 s (0.15 s), 9.70 s (0.35 s), 17.05 s (0.20 s); off (`lamp.03`) 0 throughout | as specified |
| 8 | Screenshots in the scratchpad `lamps/` folder: `shot_market_*` (off lamp `lamp.03` dark, no halo or pool, next to lit windows), `shot_road_*` (dark `lamp.r06` beside lit lamps), `shot_station_*` (pulse and flicker lamps), `shot_lane_*`, `shot_alley_*` | see critique |

Critique of the screenshots: the off lamps read clearly as dead (dark glass, no halo, no pool), and the lit neighbours keep their look. Pulse and flicker are subtle in a still (0.55 is only about a third dimmer); they have to be judged moving. The flicker dropouts are not caught by two stills.

Not done: a pixel diff of steady lamps against base (the lamp glass now goes through vertex colour 1.0, the same colour as before).
