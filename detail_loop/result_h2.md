# Result H2

Changes: `clingSnow` limited to near-horizontal surfaces (|face normal.y| > 0.7); bloom keyed on luminance plus warmth (only warm bright emitters bloom, thresholds raised, High bloomW 2.4 -> 1.6); volumetric shaft add capped (0.9 -> 0.1 in the High path, 0.6 -> 0.3 otherwise, coneK 80 -> 20); present ribbon and fur cuff darkened; fold normal map strength raised 1.5x (a normal map already existed on the dining cloth).

| # | Check | Target | Result |
|---|---|---|---|
| 1 | house snow-white mid band | <= 1.0% | 0.31% PASS |
| 1 | lane top-60% snow | >= 0.6% | 0.78% PASS |
| 2 | house mean luma | <= 55.8 | 54.8 PASS |
| 2 | lantern box (Medium) | >= 51 | 61.1 PASS |
| 3 | High - Medium mean, lane / far | <= +6 | -4.9 / +3.7 PASS |
| 3 | lane-end box High | <= 70 | 48.2 PASS |
| 3 | cone axis vs 60 px beside | >= 1.2x | 1.48x PASS |
| 4 | ribbon p95 <= lamp glass p95 | | 109 vs 62 FAIL (ribbon is lit paint, no longer bloomed; hall lamp is a dim disc) |
| G | draw calls street / interior | <= 320 / 450 | 239 / 411 PASS |
| G | parlour p95 | 90-110 | 92.6 PASS |
| G | build, console errors | | pass, none |
