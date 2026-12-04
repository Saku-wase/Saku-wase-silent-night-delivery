# Textures on every surface (1888 Whitechapel)

Every mesh that used to be a flat colour now carries a texture. The mechanism is `src/texlib.js` (apply) + `src/texclass.js` (which class a colour / part belongs to) and the maps in `public/textures/`.

## How it works
- `texturize(scene)` runs once after the street, the house and the tutorial props are built, and again after the GLB furniture has loaded (before the shader prewarm). It is idempotent.
- Each flat material is given one of 19 **classes** (`woodD`, `woodP`, `woodB`, `woodR`, `iron`, `brass`, `leather`, `velvet`, `wool`, `hessian`, `plaster`, `stone`, `slate`, `wicker`, `porcelain`, `lace`, `damask`, `tartan`, `canvas`). The class comes from keywords in the mesh / parent / material names first, then an explicit table of the game's flat hex colours, then a hue / lightness rule.
- The maps are **mean-normalised, low-contrast grey "detail" maps**. The old flat colour is restored as `material.color = colour / mean`, so brightness and mood are unchanged and one wood map serves every tint. `tartan` and `canvas` keep their own (desaturated) colours.
- UVs are written onto the existing geometry (merged and instanced meshes included): box projection by the dominant normal axis, in metres, 256-512 px per tile (tile size per class in `texclass.js`); small props see the map denser (up to 12x) so grain stays readable. Nothing is split or added, so draw calls are unchanged.
- Vertex-coloured materials (the market / alley building kit, street NPCs) use one 1024 px atlas (`atlas.jpg`, 4x4 cells of 256 px) and a small shader hook (`textureGrad` on `fract(uv)` inside the cell, class cell and gain per vertex); the class per vertex is derived from the vertex colour.
- `?notex` switches the pass off (the old flat look, for before / after comparisons). `tools/inventory_textures.cjs` lists every mesh material without a map, grouped by class, with the intentional exclusions (hit boxes, glows, glass, sky, first-person hands).
- `tools/make_textures.py` rebuilds `public/textures/` from the source photos: keeps mid / high frequencies, clamps the contrast to a low sooty level, makes generated maps seamless (cross-blend of the half-shifted copy) and normalises the mean.

## Sources
Poly Haven (CC0): see `CREDITS.md`. Reused from earlier passes: `weathered_planks`, `rusty_painted_metal`, `worn_plaster_wall`, `old_stone_wall`, `roof_slates_02`. New: `dark_wood`, `distressed_painted_planks`, `black_painted_planks`, `hessian_380`, `brown_leather`, `velour_velvet`, `poly_wool_herringbone`.

AI-generated (model **FLUX.1-schnell**, Black Forest Labs, Apache-2.0, via the public Hugging Face space; 512 x 512, seed 7; all made seamless afterwards in PIL). Common suffix: `, flat even lighting, no shadows, orthographic top-down view, no perspective`.

| class | prompt |
|---|---|
| brass | seamless tileable texture, tarnished antique brass metal sheet, fine brushed scratches, dark patina spots, no reflections (centre 68 % cropped to remove screws) |
| wicker | seamless tileable texture, woven willow wicker basket weave, cane strands, brown |
| tartan | seamless tileable texture, Victorian coarse wool tartan plaid, muted dark green, navy and dull red, woven twill |
| damask | seamless tileable texture, Victorian damask upholstery fabric, tonal dark red, woven jacquard floral pattern |
| lace | seamless tileable texture, white cotton Nottingham lace curtain, Victorian floral lace pattern on plain black background (left 30 % cropped, mirrored) |
| canvas | seamless tileable texture, faded striped canvas awning, vertical stripes of cream and dull brick red, coarse woven cotton canvas, weathered |
| porcelain | seamless tileable texture, white crazed porcelain glaze, fine craquelure hairline cracks, slightly yellowed ivory |

Planned but not generated (the free ZeroGPU quota ran out): coal lumps and a William Morris wallpaper; coal falls back to `slate`, and the house keeps its existing procedural wallpapers.

## Shipping
Files that must sit next to `game.js` (relative URLs): `textures/*.jpg` (20 files + `atlas.jpg`, about 0.7 MB), plus the existing `tex/<slug>/*.jpg` and `models/*`.
