# Far town round 3: implementation notes

Base 144d665 on `claude/opening`. Files: `src/cityscape.js`, `src/post.js`, `src/snow.js`, `src/exterior.js`, `src/roofsnow.js`, `src/main.js`.
Shots in scratchpad `farcity/`: `r3_before_*` (copy of `r2_after_*`) and `r3_after_*` (`shot_r3`, `city.freeze = 41`, 960x540, DPR 1, medium).

## Built (design order)
- **S1** `main.js`: the twin swap now runs every frame while the twin shows (the lane loop was re-showing the root `snowDust`). op10 -24.5k tris.
- **S2** near outer ring uses `houseGeometry(sN, false, ...)` (no pot cards beyond 90 m). Instance data unchanged.
- **S3** `interior.visible = false` on the roof (not inside). Pixel check: hide vs show differs only by noise and the animated glove (hid-vs-hid2 floor equals hid-vs-vis in S and path0; E/N/W/SW/SE show +1% only in the glove block).
- **R1** `post.js`: the 10..30 m x8 contrast stretch and the 0.92 sink are multiplied by `(1 - farKeep)`; grain x `(1 - .4 farKeep)`. Stipple and crushed walls gone. Cold ambient floor in HOUSE_FS. `uBounce` 1.6 -> 1.1 (not 0.8: the walls stay readable).
- **R4** ridge: `lodAlt` twin pad built at full step with hard gaps (`hard: true`, width goes to 0 in a gap) in `snow.js` and `exterior.js`; roofsnow melts the tile tops (only above y 5, band +-0.07..0.16 m). Ridge reads as a broken drift.
- **R2** smoke: shared `smogC()` for the dome band, fog and smoke; ragged smog band 2.6 deg +- 1 in DOME_FS; 220 columns x 6 puffs (150 in S/SE/SW, 50..260 m, +-6 deg gap round the Christ Church bearing); factory columns emit 7 puffs, lean, capped below the band colour and thinned above it. Extra find: the pale "light pillars" in W/WNW were the built map's own chimney smoke planes (`exterior.js`), not factory smoke. They are now named `chimneySmoke` and main.js sets opacity .06 and a darker colour only while the town shows (street values unchanged).
- **R5** Christ Church moved to 310 m on bearing 282 (fog .28). St Paul's: Ludgate Hill (+15 m, a no-snow dark mound), x1.15, hazed body (0x6f6c66, fog .9), dark lead dome, City glow in the dome shader. Tower Bridge: dark iron/timber, thicker members, derrick heads at ~75 m, 6 pier lamps each. Gasholders: 2.4 m columns, bell at .62H with cylindrical shading (LAND_FS mode 6), 12 base lamps, torus girders (r, .9, 3, 48).
- **R3** facades: `fz()` distance fade on every albedo noise term (in COMMON); per-house window paint (5 kinds), gauged lintels on 60%, sill snow only on floors >= 1 (25%), lit panes as curtain / blind / gap / candle / blue glass / open gas, dark-curtained panes, soft grey trodden-snow streets within 120 m, vista walled off removed (bearing 168..200, < 130 m: no extra storey, jitter <= 0).
- **R6** trains: window strip (mode 7, 6 panes, `vP` object-space varying in LAND_VS), firebox box, per-train lamp points riding with the train (`aSpan < 0`, uniforms `uTr1P/D`, `uTr2P/D`), a second train (shares geometry and `landMat`, +1 call, runs the other way), steam plume (10 puffs, pale, lit from below). `TRAIN_PH .618`: train 1 on the west leg at the frozen time (visible in op5 and op7.5); `TRAIN_PH2 .976`: train 2 near the kink 120 m south, its plume shows above the roofs in roofS and roofSE (the carriages are hidden behind the near roofs).

## Numbers (medium; low and high give the same counts)
- Programs **556** at low, medium and high in ready, opening (every 0.25 s), play and roof (4 t x 7 yaw). 0 console errors. Build passes; dist 19 MB.
- Opening peak **304 calls / 468.7k tris** at t = 10 s (op10 was 303 / 487.7k; ceiling 450 / 500k). Gate "op10 <= 462k before content" was 463.2k after S1 to S3 (design projected 463.6k): met within 1.2k, final content adds only 5.5k.
- Roof peak **316 calls / 427.4k tris** (path0 WNW); ridge WNW 305 / 418.2k, W 283 / 417.5k, N 262 / 406.2k; roof S 179 / 315k, E 229 / 326k, SW 186 / 329k, SE 181 / 331k. Inside views untouched (interior is not hidden indoors).
- Street: lane, main road, shops/station front vs 144d665: base-vs-base noise 7.9 / 12.3 / 13.0 % of pixels > 8 levels, base-vs-after 5.7..11.7 %. Inside the noise (the swiftshader flakes here are heavier than the 5..6.5 % quoted). By construction street frames are unchanged: `farKeep`, `cityOn` and `cameraPosition.y > 5` gate every edit.
- No lights, no shadows, no window silhouettes, no new assets.

## Metrics (r3_after vs r3_before)
- HF energy (mean |pixel - 3x3 blur|): roofSE crop 8.17 -> 3.32 (-59 %), roofS crop 5.00 -> 2.09 (-58 %); target -60 %.
- Pixels < 8/255 in the lower third: roofS 8.4 -> 0.7 %, SE 7.0 -> 0.0 %, SW 9.5 -> 0.1 % (< 10 %).
- Smog band (rows 220..240 minus rows 160..180, mean R-B): roofS +9.3, SE +14.5, SW +6.7, E +5.9, W +6.1 (before +10.2, +12.5, +4.8, +7.3, +1.3). Mostly met; E is a little under +6 and S unchanged.
- Roof W: pale pillars gone (chimney smoke planes darkened); the factory-plume check could not be run because no factory lies in the W view.

## Known gaps
- Tower Bridge frames in roofSW are faint (dark on a dark sky above the band), pier lamps hide behind near roofs.
- Gasholders from the roof: the upper column tier shows as thin poles; no clear drums.
- Domestic columns read as thin dark spikes (a little like conifers) against the band.
- St Paul's from the roof is about 20 px tall (true size at 1500 m).
