# claude/opening: gameplay opening cinematic

Plays every run start (Commence, tutorial, loading-screen start, restart -> Commence), ~12 s, skippable (Esc / Enter / Space / click; losing pointer lock also skips). `?noopening` or `__snd.start({noOpening:true})` bypasses it (old test scripts that call `__snd.start()` now get the cinematic first; wait for `__snd.G.state==='play'`).

## Files
- `src/opening.js` (new): timeline, camera path (7 Catmull-Rom keyframes, `progress(t)` eased), DOM overlay (stars canvas, cloud banks, veil, gold Fraktur title via `--f-black`, subtitle, "Esc スキップ" hint). No meshes/materials/lights.
- `src/main.js`: new state `'opening'` between startGame and `beginPlay` (old second half of startGame). `finishOpening` snaps the camera with `player.update(0,false)` so the handover pose is exactly the normal start (START (-19.8,-2.3,yaw -90 deg) or TUT_START (-30,-79,yaw 135 deg), eye 1.55, pitch 0, fov 62). Skip -> fade 1 + `G.fadeIn` (identical to the normal start fade); natural end -> no fade. updateZones: in `opening` the route is treated as "far" while y>6 (sky never writes depth, lamp slots), items/chunks are also drawn around the ground point the camera looks at (radius 58), ground disc `cineGround` (MeshBasicMaterial, same program key as the sky lid, depthWrite off, only visible during the cinematic while y>5). Exposure +0.9 while high. Hand (`vm.root`/fallback `hand`) rises in during 10.6-11.7 s.
- `src/dread.js`: `cine()` reuses the title-flythrough child silhouette (same meshes, no new figure): shown 9.2-11.7 s at a lit sash 13 m west of No. 28 as the camera glides out of the arch; `off()` hides it. Not permanent. (No. 28's own front window sits in a 2 m alley between 7-23 m walls; it cannot be seen from the air, hence the neighbouring sash.)
- `src/audio.js`: `openingBell()` (soft slowed, flat sleigh bell x2), `windLevel()`; wind from `A.wind(true)`. Carol / music box / midnight bells now start at `beginPlay` (after the cinematic).
- Reduced motion: 2.6 s still title card over the landing view, fading out; camera is already at the start pose.

## Timeline
0-3 s title in starry sky (camera slow drift, clouds/stars overlay); 3-10 s crane down through the cloud deck over the whole town, lane arch approach, text fades out 3.6-6; 10-12 s settle into first-person eye, hand fades in. Fog density follows altitude (0.0047 high -> 0.052 at eye height).

## Verification (Playwright, headless chromium, ?debug&q=..&nolock, 960x540)
- vite build OK; 0 console errors in every run.
- Programs: 511 before / during (sampled every 0.5 s over 0-12 s) / after at low, medium, high; tutorial mode too.
- Max draw calls / triangles during the cinematic (0.5 s steps + 0.1 s steps over the 6-7.3 s peak): low 390 / 374k, medium 402 / 374k, high 400 / 374k (limit 450 / 500k). Tutorial path peak 400, lower after 8 s.
- Skip with Escape, Enter, Space, click: state `play`, camera pos/yaw/pitch/fov identical to the natural end, player not frozen, fog density restored, overlay hidden. Restart (最初から -> restart-yes -> reload -> Commence) replays; tutorial start ends at TUT_START exactly.
- Shots: scratchpad `shots/op_1..4.png` (text in sky t=2, mid-descent t=6, arch/child t=10.8, landing t=11.95).
- No new asset files (fonts reused).

## Revision 2
Mid-descent now stays oblique (keyframes 2-3: y 46 then 30, looking toward the horizon, never straight down), thicker smog (fog density falls off slower with altitude), dark ground disc radius 125 (never a void/edge). Handover: exposure is set exactly (no lerp lag) during the cinematic; ground/far-mode only while y>5/6, so the landing frame equals normal play. Peak calls 313 at 6.2 s (medium), tris <=358k; programs 511.

## Revision 3
High part lowered: after the sky phase the camera drops through the cloud veil to 22 m over the main road (x ~ -29) and glides along it to the arch (peak 22 m, no top-down view); skyline blocks + haze hidden while y>7; moon/hemisphere lifted slightly; exposure exact. Roof snow caps NOT added: roofs are vertex-colour chunk materials (white vc), so no safe recolour; roofs stay dark but are seen at grazing angles. Peak calls 297 (medium), 511 programs.
