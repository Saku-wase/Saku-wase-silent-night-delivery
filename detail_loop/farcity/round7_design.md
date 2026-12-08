# Far town, round 7: design (bug-fix round)

Base: `claude/opening` @ 7fbaccb. The Opus judge has scored 6.4 for two rounds. This round **fixes root causes and adds almost nothing**.

## How the causes were found

- **Setup:** a copy of the repo in the scratchpad (`scratchpad/r7/exp`, vite on port 5251), with ablations made one at a time.
- **Port 5250 (main checkout):** keeps reloading because another session is editing `src/opening.js`. Use your own worktree.
- **Tools** (copy them into `r7_tools/`), all in `/tmp/claude-0/-home-user-saku-wase-silent-night-delivery/2d5c1803-429c-5713-8ca4-459dd1788a2d/scratchpad/r7/`:
  - `shot7.cjs <port> <tag> S,SE,N,E,WNW,SW,op5,op7.5,approach,circle`
  - `p10.py`
  - `chk.py "<box>"`
  - `blob.py "<box>"`
  - `probe7.cjs` and `probe8.cjs`
- **Two of the judge's guesses were wrong:**
  - the blobs are **not** caused by `roofsnow.js`;
  - the stipple is **not** caused by SSAO, Bayer dither, texture mips or the post pass.

## Hard limits (unchanged)

- Programs stay at 556. No new uniforms, materials or `onBeforeCompile` keys.
- No light changes at runtime.
- Draw calls (medium): 450 or fewer outside (opening peak 437), 400 or fewer inside.
- Triangles: 500k or fewer (peak 453k).
- The street view is unchanged: `street5.cjs` must stay inside the base-vs-base band.
- 2 to 3 window silhouettes, no new ones.
- **This round adds 0 calls and about 3k triangles.**

---

## Steps, in priority order

### S1. Hash jitter: the brick stipple and checker (cause found)

**Cause.** In `HOUSE_FS`, `float hs = vInst.x` reads a *varying*. Its value is constant per instance, but perspective interpolation adds per-pixel ULP noise. The noise is then fed into high-gain hashes:
- `h21(vec2(hs*13.,8.))`, which gives ±25 % albedo;
- `h21(vec2(hs*91.,3.))`;
- `floor(hs*97.)`.

As a result, every pixel gets a different per-house tone. That is the 2 px stipple, and it shows on the snow roofs too.

**Ablation** (roof SW mid gable, box (250,300,350,370), 37 m, mesh `csNear5`):

| Variant | checker | hp | Notes |
|---|---|---|---|
| base | 2.06 | 5.25 | |
| `aoOn=0` | 2.08 | | AO is not the cause |
| `bloomS=0` | 2.11 | | |
| `finish=0` | 2.07 | | |
| raw (no post) | | | hp/mean unchanged at .057, so not the post pass |
| flat wall albedo | 0.45 | | |
| **quantised `hs`** | **0.56** | **1.98** | |

**Fix.** Line 95: `float hs = floor(vInst.x * 4096. + .5) / 4096.;`. Apply the same quantisation to any other FS hash seeded from a varying instance id: the land/lamp/smoke shaders, `vSeed` and `aP`. Grep for `h21(` with varying arguments.

**Test (T3).** `chk.py "(250,300,350,370)"` on roof SW:
- checker 0.8 or less (now 2.06);
- the roof SE mid wall falls by 50 % or more.

### S2. Camouflage blobs on the mid roofs (cause found)

**Cause.** `cityscape.js` line 156, the parapet-coping snow:

```
if (vSh.z > 0. && vWall.y > vWall.z*(1.+vSh.z) - .4) snowK = max(snowK, step(.45, vn(vWall.xy*2.5 …)) * .9)
```

- This is a hard `step` on 0.4 m noise.
- The region it covers is the whole upper wall or roof face of houses with `par > 0`, not a coping strip. Those are `csNear4` and `csNear3`, 30 to 70 m away.
- Removing the line takes the blobs away: roof S dark-edge density goes from 14.8 % to 7.0 %, and roof SE from 22.6 % to 7.8 %.
- Forcing the slate-roof albedo to snow changed **nothing**, which rules out the roof branch and `roofsnow.js`.

**Fix.** Replace the line with:
- smooth full cover on faces that point up: `snowK = max(snowK, .9*smoothstep(.45,.7,N.y))`;
- a thin coping line on vertical faces only: `(1.-smoothstep(.25, .25+max(.15,1.5*fwidth(vWall.y)), vWall.z*(1.+vSh.z)-vWall.y))*.9`;
- melt breaks as 1 px gaps: `*step(.2, vn(vec2(vWall.x*.35+hs*5.,3.)))`.

**Test (T1).** `blob.py` dark-edge %:
- roof S (280,250,420,300): 7 or less;
- roof SE (650,250,780,310): 8 or less;
- snow coverage on those roofs: 80 % or more of the pixels have L above 110.

### S3. The lifted blacks (the R6 G2 regression)

**Cause.** In `post.js`, `c=max(c, vec3(.125,.137,.165)*farKeep*(1.-smoothstep(8.,30.,z1)))`:
- It is a slate-blue floor in display space, about 22 on the 8-bit scale.
- It erases the warm brick and fogs the frame.

**Fix (verified).**
- Replace the floor with a warm, small toe that keeps the hue: `{float yt=dot(c,vec3(.3,.59,.11)); c+=vec3(.030,.024,.020)*farKeep*(1.-smoothstep(8.,30.,z1))*(1.-smoothstep(0.,.06,yt));}`.
- Limit the rim to the sky and to 30 % strength: `rim=step(15.,zu2-z1)*step(.9999,texture2D(tDepth,vUv+vec2(0.,2.)/res).r)*.3`.

**Measured p10** (rows 150 to 540):

| View | R6 | Fixed | R5 |
|---|---|---|---|
| roof N | 22.1 | **12.0** | 10.8 |
| roof E | 22.0 | 12.3 | 11.9 |
| WNW | 22.7 | 13.1 | |
| SW | 24.0 | 18.9 | |

- The warm brick stacks come back.
- The R5 grain fix is untouched: there is no dither on the half-float path.
- p10 stays at 11 or more, so there is no return to the R4 crush.

**Test (T2).** p10 between 11 and 15 in roof N, E and WNW. Mean L for N, E and WNW sits within ±3 of R5.

### S4. The opening approach (`approach`, t=26)

- **The tan "warehouse" is the board school.**
  - Its brick is `0x8a7a62` (lines 762 to 768).
  - Change it to soot yellow-stock `0x5b4f42` and the trim to `0x6f685c`.
  - Give the main box `mode: 4` (a window-speck grid), so it stops reading as cardboard.
  - Do the same for any other pale set-piece in that frame.
- **Plaza.** In the ground shader, near roads: `snow*.62` → `snow*.42`. Make the cart ruts stronger (`.28` → `.4`) where `dcm` is under 420.
- **Market.** In the plaza (x -170 to 0, z -210 to -370; not walkable, and the city group is hidden below y 5):
  - 8 stalls, each 3 m by 2 m: a box, a striped awning prism, and one emissive lamp box (`em` 3, `fog .3`);
  - 4 carts with a lantern speck;
  - all into the existing `LM` merge, about +2k triangles and 0 calls.
- **Lamp orbs.** Shrink the lamp Points halo by 35 % beyond 80 m, so the orbs stop reading as balls on bare snow.

**Test (T4).** On `approach`, the largest bright-snow region (L above 150, connected) is 20 % of the frame or less (now 33 %). The school's mean L is at or below the median of its neighbour roofs.

### S5. Reflections and motion

- **Reflections (cause found).**
  - The streaks were added to `water` *before* the fog mix, at `.18` gain, so the fog at 600 to 1400 m ate them.
  - Fix: carry `rsO = rs*smoothstep(.02,.5,m.b)` and add it after the fog: `outC(mix(col,fogC(vW),fg) + vec3(1.,.62,.3)*.35*min(rsO,1.)*(1.-.5*fg))`.
  - Verified: a warm band appears in op5. At .5 it is too continuous, so use .35 and raise the `br` threshold from .35 to .5.
- **Flicker and sway** (all through `uTime`):
  - window flame amplitude: `.08*1.6` → `.2` (±20 %);
  - window events in 20 % of cells (was 10 %);
  - lamp shimmer: ±6 % → ±15 %;
  - lantern sway: .09 m → .25 m.
- **Capture.** `motion_r7.cjs` records **10 s of real time at 4 fps** (no `freeze`), with the snow Points hidden:
  - roof S, roof SW and circle;
  - output: a strip of 6 frames, a heat map of max minus min, and a GIF.

**Test (T5).**
- In op5, 4 or more separate streaks, each 2 px or more and 15 % or more over the water.
- At least 5 % of the lit-window pixels change by more than 8 levels within 10 s.

### S6. Set-pieces from altitude (only if S1 to S5 are done)

- Chapel spire, market hall glazed ridge and viaduct parapet: scale them up 1.25x vertically.
- Give the market hall ridge an `em` glow strip.
- Budget: about +1k triangles, 0 calls.

## Regression checks

- Programs are 556 in every state.
- Calls and triangles are logged as in R6.
- `street5` stays inside the band.
- Skip and the natural end match.
- `markers_test` gives 36/36.

## Expected scores

- **Opus: 6.4 → about 7.1.**
  - Roof variety +.5 (S2);
  - atmosphere +.5 (S1, S3);
  - density +.5 (S4);
  - landmarks +.5 (S5 reflections);
  - life +.5 (S5).
- **Sonnet: 7.6 → about 7.9.**
