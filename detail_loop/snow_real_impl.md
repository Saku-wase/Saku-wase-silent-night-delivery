# Realistic snow: implementation results (`claude/snow-real`)

Files changed: `src/snow.js`, `src/roofsnow.js` (tuning only). No layout/stage files, no `rnd()` added.

## Deviation from the design (settled snow)
A custom `snowsoft1` shader program added 6 programs (556 -> 562): the old `snowMat` shared 6 existing "Lambert + map + alphaTest + DoubleSide" programs.
To keep the hard 556 budget `snowMat` stays a plain Lambert with a fully opaque baked texture (no holes; v = profile parameter gives the contact darkening, u = grain), so
there is no lamp-wrap / sparkle term on ledges. Rounded 6-point profiles with front lip, smooth normals (kept through `finishPart`), 2.3x/2.0x thickness, smoothstep end taper,
softer column noise, emissive reduced 0x8d9cb4 -> 0x7a8aa4 (so far less bloom: market drift no longer glows into a mound). Falling snow and cling/roof tuning follow the design.
Flake sizes were raised (mid 0.052, far 0.060, near 0.034 m) and unlit alpha/colour lifted (0.8 / 0.7) after the first shots read too sparse.

## Results (medium, software GL)
| Check | Before | After |
|---|---|---|
| Programs (ready/opening/play/views/pause/roof/inside, both normal and tut) | 556 | 556 |
| Opening peak calls / tris | 442 / 461k | 441 / 487k (< 500k, <= 490k) |
| start_E / W / NW tris | 338k / 101k / 77k | 349k / 110k / 80k |
| lane_E, roof | 322k, 327k | 330k, 335k |
| parlour / kitchen calls, tris | 316/388k, 394/447k | 317/397k, 395/456k (<= 400 calls) |
| Tutorial opening max | - | 400 calls, 467k |
| ms/frame (25 frames, 3 spots, 2 runs) | 484/430/472 , 485/433/475 | 487/430/470 , 495/422/463 (no change) |
| Median frame luma lane/ledges/market | 31/47/50 | 31/49/50 |
| Seeded rnd after load (n, seed) | 23624, 2561802817 | 23624, 2561802817 (identical) |
| drunk_test, tut_train_test | - | ALL PASS |
| markers_test | - | 0 fails |
| op2_t7 and op2_t7 tut | - | skip == natural end, 0 mismatches |
| Console / shader errors | - | none |

Not run: `stage_layout_test --cmp` re-baseline (needs the blender-road merge); `perf.cjs` (its quality-button step is broken on this branch's base too).
Vertex counts of `snowDust` / `snowDustLod` change (expected).

## Screenshots (`detail_loop/snow_real/`)
before: `before_lane_shot.png`, `before_ledges_shot.png`, `before_market_shot.png`; after: `after_lane.png`, `after_ledges.png`, `after_market.png`.

## Round 2
- Programs stay 556 WITH a shader on `snowMat`: the old snowMat shared its programs with every plain Lambert+map+alphaTest material, so `roofSnow()` now applies the same
  `snowProgram` patch (same key `snowsoft1`, `uSnowOn = 0`, shading skipped) to all of those; each old program is replaced 1:1 (verified in every state, normal + tut, shots and op2_perf).
  Settled snow now has warm lamp wrap (`flakeLamps`), a blue darker shadow side and a faint sparkle.
- Ledges: `slabH` 3.4, `padH` 2.6, `lip` 3 cm, `lipDrop` 2.2 cm, emissive 0x8696b0: clear rounded white lips on sills, lintels and string courses (see `after_lane.png`, `after_ledge_close.png`).
- Near blob: it was the breath puff sprite (not a flake). Puff is now smaller and fainter (0.16 opacity, 0.12-0.32 scale). Flakes also fade in from 0.4-1.0 m and the point cap is 13 px (at 540p).
- Ground patches (item 3) NOT changed. Source: `src/stagedeco.js` `groundBreakup()` (hard-edged 7-9 sided `CircleGeometry` decals on the shared vertex-colour material; pale rut ridges 0x9aa0aa).
  They are stage files, outside this branch's allowed scope (and the road branch is working there), so I did not edit them. Suggested fix after the road merge: three stacked 12-gon discs (dim skirt, body, small crown) at +1.4 mm steps with darker tones, ruts ridge colour about 0x6e747e.
- Results: opening peak 442 calls / 487k tris; kitchen 394; all tests pass (drunk, tut_train, markers 0 fails, op2_t7 both, op2_perf both); seeded rnd identical (23624, 2561802817).
- Shots: `after_{lane,ledges,market,ledge_close}.png` (ledge_close is from the lane, 0.5,-2.1, yaw 0, pitch 0.4).

## Round 3: merge with main (1221988) + feathered ground patches
- `origin/main` merged into this branch (merge commit, no conflicts; lamp `slotK` hook untouched, snow not wired to lamp states).
- `src/stagedeco.js` `groundBreakup()` (redo after review: stacked discs still read as hard grey polygons): every patch is now `snowPatch()`, a 20-segment disc (crown centre, inner ring in body colour, jittered rim ring at 0.72-1.28 r) whose rim vertices carry the ground tone (0x34373e +- tiny jitter), so vertex-colour interpolation fades it into the cobbles. No alpha, same `vc` material, no new program. `Chunk.put` gained an optional `o.vcol` (per-vertex colours). Cobble-tone decals use it too (14 segments).
- Old-snow placement is biased to walls, the road kerb, stall legs (2 each) and corners (16 + stalls*2 + 3 corners), with only 4 in the open middle. Wall piles use the same patch. Footprint prints and `SN.drift` kerb lumps are unchanged.
- Note: the larger white blobs in the market centre (stage.js:170) are `SN.drift` ridges, not `groundBreakup()`; left alone.
- Results (medium): programs 556 in all states, normal and tut. Opening peak 441 calls / 494k tris (tut 400 / 474k); kitchen 394 calls / 455k; parlour 316; lane_E 262 / 330k. rnd seed 339365543 = main. drunk_test ALL PASS, tut_train_test ALL PASS, markers_test fails 0, op2_t7 lane + tut 0 mismatches, stage_patrol_trace identical to main (diff 0), `npm run stage:check` OK, `vite build` 0 errors.
- Shots: `detail_loop/snow_real/after_ground_{lane,market,market_close}.png`.
