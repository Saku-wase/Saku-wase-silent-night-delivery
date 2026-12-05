# Roof view of the far town (claude/opening)

## Findings
- The roof is on rails (`roofCamera`, `ROOF_PATH`): the player cannot walk, only look. Nothing to fall off. The pitched slopes have no parapet taller than the 0.3 m cornice coping at the front eave, so no parapet needed lowering and no invisible barrier was added.
- The real blockers (ray casts from the eye): at the old stop (eye 8.7 m on the slope) the neighbours' slopes and the cityscape's own rows (walls up to 13.5 m + roof) hid the horizon. From the ridge (eye 10.1 m) the arc az 140-260 deg (SW, S, E) is clear of built-map geometry. West is closed by No. 9's 10.6 m facade and the end wall 36-39 m away (top ~11.4 m, ~3 deg above the eye): lowering them would change the street view, so West stays blocked (only neighbours' roofs and stacks).

## Changes
- `src/main.js`: `ROOF_PATH` gets a 5th point on the ridge (x 1.9, z 5.5, eye y 10.13, facing south, t 9.0 s). The chimney radio line fires when the slope point near the chimney is reached (t 5.8); the E prompt appears on the ridge. On the ridge `G.roofFree` lets the head turn through 360 deg (was +-1.2 rad); the camera position stays on the rails. The descent into the chimney is unchanged (lerps to the chimney from wherever the camera is).
- `src/cityscape.js`: house height taper. Rows within ~110 m of the town centre are capped at 2.3 storeys (7.4 m walls + roof), rising back to the old heights by ~300 m (smoothstep). Layout, footprints, random sequence are unchanged (no extra `rnd()` calls); only `fl` is clamped, so from the 10 m eye the roofs sit below the horizon and the town reads to the horizon. The opening / title look at the town from far above, where the lower near rows are barely visible.
- City trigger unchanged (camera y > 5, `cityK` 3.5-6.5): the eye is now 10 m up.

## Numbers (medium; low/high within 1-10 calls)
- Programs 556 at low, medium, high, in play and roof (all path samples + 6 look directions).
- Roof max over the path and W/S/E/N/SW/SE: 257 calls (W), 472k tris (W). S 149, SW 163, E 209, N 240. Inside budgets are unaffected (no interior change). Low 245 / high 256.
- Collision: W/A/S/D + Shift held 1.5 s on the ridge: position identical, state stays `roof`.
- 0 console errors. No light, shader or mesh count change.
- Shots (scratchpad `shots/`): `rv_w`, `rv_s`, `rv_e`, `rv_n` (+ `rv_sw`, `rv_se`, `rv_w2`, `rv_w3`). S: rooftop sea to the horizon with Tower Bridge towers; SW: lit streets and the bridge towers; E: lamp-lit main road, spire, factory smoke.
