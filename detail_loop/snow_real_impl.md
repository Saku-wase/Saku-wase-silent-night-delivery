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
