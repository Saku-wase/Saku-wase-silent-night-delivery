# Score H1 (Opus)

Method: one contact sheet of the 14 views at Medium (`shots/h1`), plus ext_lane and ext_far at High (`shots/h1_high`).

## Verdict

The interiors improved. The exterior regressed badly.

| # | Item | G3 | H1 |
|---|---|---|---|
| 1 | Silhouette and form | 7.5 | 7.5 |
| 2 | Surface materials | 7.5 | 6.0 (facade blotches) |
| 3 | Architectural accuracy | 7.5 | 7.0 (facades hidden under blotches) |
| 4 | Density and storytelling | 7.0 | 7.5 (interiors: wallpaper, dado) |
| 5 | Lighting and atmosphere | 8.0 | 6.0 (blown-out bloom outdoors; High lane end white) |
| 6 | Scale | 7.5 | 7.5 |
| 7 | Consistency | 8.0 | 6.0 |
| 8 | Technical | 8.0 | 7.5 |

Mean: about 6.9 (G3 about 7.7).

## Defects, worst first

1. **Exterior facades are covered in glowing white leopard-spot blotches.** This shows in every exterior view.
   - Cause: `clingSnow` in `src/snow.js` paints noise patches on vertical masonry. Bloom then makes them glow.
   - Real snow does not cling to walls like this on a light, windless fall.
2. **Bloom is far too wide.** Snow, fog, the ribbon, the fur cuff and white walls all glow. Bloom should only come from real emitters: lamp glass, windows, fire and candles.
3. **High: the lane end and the street are blown out to white** by the volumetric shafts plus bloom. The "milky fog wall" defect has come back, worse.
4. **The present ribbon and the cuff glow** in the interiors (bloom).
5. C2: the tablecloth folds are still weak.

## What works

- The wallpaper, dado rails and wood in the interiors read well.
- The arch has brick.
- The parlour is warm.
- Snow on the sills and ledges, where it can be seen, is good.
