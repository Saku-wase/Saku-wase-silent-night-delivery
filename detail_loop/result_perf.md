# Perf pass (claude/perf): hitches and wasted work

Measured with `detail_loop/perf.cjs` (SwiftShader, 1280x720 window, q=medium; frames take about 1.4 s in software, so JS stalls and shader link counts are the reliable signals). `alloc.cjs` is a sampling heap profile; `capture_det.cjs` is a deterministic capture for A/B pixel diffs.

| metric | before | after |
|---|---|---|
| programs after load -> end of path | 66 -> 243 (+177 compiled mid-play) | 421 -> 421 (0 links after load, incl. quality switches) |
| frames > 3x median (all segments) | 4 | 0 (0 in all 360-degree turns) |
| JS stalls > 50 ms | 7 (max 3931 ms) | 0 (max 20 ms) |
| idle heap growth, outdoors | 4.5 MB / 10 s | 0.05 MB / 10 s |
| median frame (street, 30 frames, A/B, software) | ~1.70 s | ~1.45 s |
| draw calls / triangles | 271 / 332k out, 234 / 391k in | identical |
| console / page errors | none | none |
| prewarm (software GL) | n/a | about 100 s behind the title screen; Start is disabled ("Preparing...") until done |

Visual identity (`capture_det.cjs raw`, 14 views, mean abs pixel diff before vs after): all <= 0.93; 10 views <= 0.09, interiors 0.00 except parlour 0.51 and study 0.17; ext_arch 0.93 is one breath puff (random). The plain `capture_q.cjs` has a noise floor of about 2.4 between two runs of the same build (film grain, flicker phase, snow, breath), so it cannot show <= 1.5; the deterministic variant is the proper test.

## Waste found and fix
1. Emily's candle PointLight sat under a hidden group, so the light count changed whenever she got up or the house was culled; every lit shader recompiled (seconds). Light moved to scene root, follows the body, intensity 0 when off (child.js).
2. Scene fog swaps (street / house) and the three quality levels (shadowMap on/off, PCF / PCFSoft) each need their own programs, compiled on first sight. Prewarm in main.js: `compileAsync` for every level x fog with everything visible, one tiny real draw per level x fog (shadow-depth programs, driver first-draw), and post / bloom / SMAA once per level.
3. The puddle Reflector rendered inside the main pass (nested render state), so every shared material saw a different lights version twice per frame and rebuilt its program parameters (about 1 MB garbage per frame, plus CPU). Reflection now renders before the main pass; lights not previously in the reflection stay in it at intensity 0 so counts match and the picture is unchanged (puddles.js, post.js).
4. Quality switch reallocated render targets and SMAA. post.js now owns one set per level, created once and swapped; the puddle target resizes only if the size changed; materials are re-resolved only when the shadow variant changes.
5. Per-frame garbage: Emily sight test (clones, sorted raycast results) now uses temporaries and first-hit; `eyePos` / `headPos` take an output; hoisted Vector2, flicker closure, forEach closures (child.js, player.js, main.js).
6. Emily's voice route (A* over the nav graph, node scan, new Vector3) ran every frame: now about 5 Hz, memoised by node pair, AudioParam automation only on change (audio.js).
7. HUD wrote the DOM every frame (prompt innerHTML, ring, eye, noise): now only on change (hud.js).
8. Snow / frost patches: checked, each has a unique `customProgramCacheKey` (cling + amount, roadwet2, paperc1); no duplicate programs. No per-frame traverse / whole-scene raycast found (interaction uses `level.interact`, sight uses `occluders`).

Not changed: shadow maps are re-allocated at 1024 when switching to High (VRAM, not a compile); caster list left alone to keep the look. Debug note: `window.__snd` now has `ready`; scripts wait for it.
