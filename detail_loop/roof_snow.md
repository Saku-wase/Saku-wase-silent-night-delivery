# claude/opening: snow on exterior roofs + opening slab fix

## Change
- `src/roofsnow.js` (new, no assets): `roofSnow(scene)` wraps `onBeforeCompile` + `customProgramCacheKey` (old key + `|roofsnow1`) of every exterior `MeshLambertMaterial` (chunk `vc`/atlas/brick/stone, lane slate/plaster/stone, house roof, lamp caps, ...). Materials used by `interior`, `dread` or the camera (viewmodel) are skipped, as are transparent / emissiveMap / alphaTest ones. Instanced meshes handled (`instanceMatrix`). No uniforms, no meshes, no lights.
- Shader (after `emissivemap_fragment`): world position varying `vRW`, world normal from the Lambert `normal`. `cover = smoothstep(0.55, 0.8, n.y)` (threshold jittered by value noise, so steep slate is ragged, flat tops blanket) x `smoothstep(2.3, 3.3, worldY)` (streets / pavements untouched). Albedo blends to dim blue-white (0.54,0.60,0.72 x grain), cover 0.74-0.96 so slate shows through; emissive floor ~2 % + rare frost glints, so it is lit by moon / lamps / windows and does not glow.
- `src/main.js`: `roofSnow(scene)` runs once in the `prewarmed` chain after `texPass()` and before `prewarm()`. Cinematic: the far `market` chunk (the floating black slab left of the glide path at t~5.6 s, a market-block wall 73 m away over the dark ground disc) is left out while the camera is above 7 m (`CINE_CHUNKS`).

## Verification (Playwright, 960x540, `?debug&nolock`, vite dev)
- Shader programs: 511 before -> 550 after (+39: materials that shared a program with interior-only twins now key differently). Constant 550 at ready, opening (24 samples), play, ext teleports, pause, roof, inside at low / medium / high. `?notex`: 556, also constant.
- 0 console errors in all four runs.
- Draw calls / tris (medium): opening max 222 / 316k (was 297 / <=358k; market chunk hidden); ext_lane 261, ext_far 175, ext_up 206; parlour 326 / 395k; kitchen 404 / 454k (same probe on the unmodified branch: parlour 328, kitchen 406 -> no change from this work; `drawcalls.cjs` reported 397 for the kitchen). Low: kitchen 339, opening 211. High: identical to medium here.
- Shots (scratchpad `shots/`): `sn_1..3` opening 5.6/6.4/7.2 s, `sn_4` street looking up at the roofline (streets unchanged, up-facing tops are not visible from below), `sn_5` / `sn_5b` roof by the chimney (flat roof and pitched roof snow-covered).
- Not covered: the far skyline backdrop (MeshBasic silhouettes) stays black by design.
- New asset files: none.
