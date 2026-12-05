# Far town (src/cityscape.js)

An endless lit Victorian town to the horizon for the opening descent, the title roof shot and the roofs. Hidden at street level (camera y < 5).

## Design
- Procedural, no new assets. Houses are an InstancedMesh with a per-vertex `kind` attribute and per-instance attributes; windows are drawn in the fragment shader (fwidth anti-aliased, fading to an average with distance).
- Layout: occupancy grid (2.5 m cells) from the built map's mesh bounding boxes (+7 m), roads, river and landmarks. Voronoi-owned rotated grid patches plus curving major roads; houses in rows along streets.
- Landmarks (+x east, +z south): St Paul's dome (west), Tower Bridge under construction with scaffolded towers (south-west), the Thames as a dark band with moored ships (south), factory chimneys with smoke and gasholders (east, north-east).
- Ground: dark snowy canvas mask (roads, lamp pools, river), no disc edge. Lamps are additive Points. Smoke is camera-facing puffs in the vertex shader. Custom exponential height fog (scale 7 m) matched to the sky colour, so no horizon seam; triangular dither against 8-bit banding.
- RawShaderMaterial (GLSL3): the program key does not depend on lights/shadows, so only +6 programs (550 -> 556), constant in every state and quality.
- main.js: `updateZones` shows the whole built map and the town above y=5, raises near/far (0.3/1700), follows fog density/colour with camera height, hides old backdrop and opening disc. post.js: `farKeep` uniform and AO limited to z < 90 m so the far town is not crushed.
- opening.js: 14 s (was 12), keyframed Hermite time->k over Catmull-Rom curves; skip and reduced motion unchanged.
- Budget: <=12 draw calls, <=150k triangles, no shadows, no new lights.
- Kitchen: interior props < 1.3 m no longer cast shadows into the two shadow point lights (404 -> 393 calls).

## Numbers (medium)
Opening (0.25 s steps) max 258 calls / 468k tris; roof max 218 calls / 409k tris. City hidden at street level (near .05/far 200, fog .052, farKeep 0); skip via Esc/Enter/Space/click lands the identical state as the natural end. Programs 556 at low, medium, high in ready/opening/play/ext/pause/roof/inside. Opening max 258 calls / 468k tris. ext_lane 261, ext_far 175, parlour 315, kitchen 393 (was 404). 0 console errors.
