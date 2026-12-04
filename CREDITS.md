# Credits

## 3D models (Sketchfab)

- 居間のソファ: “Victorian Lounge Sofa” by Jamie McFarlane (https://sketchfab.com/3d-models/victorian-lounge-sofa-c7b7999b5c3d425bae23e74b669e97d6) — CC Attribution (https://creativecommons.org/licenses/by/4.0/)
- アームチェア: “Victorian Armchair” by Graham (https://sketchfab.com/3d-models/victorian-armchair-8ab8caf90a0b4d47ac2dc7911febfa66) — CC Attribution (https://creativecommons.org/licenses/by/4.0/)
- 柱時計: “Grandfather Clock” by Lyskilde (https://sketchfab.com/3d-models/grandfather-clock-cef39f1bd3df43578236f273f273a873) — CC Attribution (https://creativecommons.org/licenses/by/4.0/)
- 衣装だんす: “Antique Wooden Wardrobe” by Kuutti Siitonen (https://sketchfab.com/3d-models/antique-wooden-wardrobe-a3c221e5504d40a8ba019f8f1bf5ab0e) — CC Attribution (https://creativecommons.org/licenses/by/4.0/)
- 子ども部屋のベッド: “Victorian Bed” by Abdullah Mohammed (https://sketchfab.com/3d-models/victorian-bed-c56b0776992041648ba5c1615f6e1fed) — CC Attribution (https://creativecommons.org/licenses/by/4.0/)
- 食堂の椅子: “Victorian Dining Chair” by Jamie McFarlane (https://sketchfab.com/3d-models/victorian-dining-chair-0b1cc9e5688c4c5e9f4cd2f5e7d0fa15) — CC Attribution (https://creativecommons.org/licenses/by/4.0/)

暖炉、クリスマスツリー、台所のかまど、木馬、サンタ、エミリーは本作のために Blender で制作しました。
食堂・台所・書斎・子ども部屋・遊戯室・浴室の家具小物（食卓、台所の机、食器棚、サイドボード、本棚、机、人形の家、おもちゃ箱、浴槽、リネン棚、ホールスタンド、ナイトスタンド、人形の椅子、小さな暖炉）も Blender で制作しました（tools/blender_detail.py）。ダマスク柄のテーブルクロス、卓の木目、暖炉のタイルのテクスチャは同スクリプトで生成しています。台所のかまど、ガス灯（壁付けと吊り下げ）、置き時計、額縁、石炭入れ、炉格子、火かき棒、籠も同スクリプトで制作しました。外部素材は使っていません。

## Fonts

All fonts are licensed under the SIL Open Font License 1.1 (full texts in `licenses/fonts/`). They are subset to the characters the game uses and inlined into the build (`npm run fonts` regenerates the subsets; see `scripts/subset-fonts.py`). UnifrakturMaguntia and IM Fell DW Pica declare a Reserved Font Name, so their subsets are renamed internally ("SND Fraktur", "SND Fell Pica").

- UnifrakturMaguntia — j. 'mach' wust (blackletter display: title and large headings) — https://github.com/google/fonts/tree/main/ofl/unifrakturmaguntia — SIL OFL 1.1
- IM Fell DW Pica (Roman, Italic) — Igino Marini (Latin text and small labels) — https://github.com/google/fonts/tree/main/ofl/imfelldwpica — SIL OFL 1.1
- Kaisei Decol (Bold) — The Kaisei Project Authors (Japanese, festive headings and menus) — https://github.com/Font-Kai/Kaisei , https://github.com/google/fonts/tree/main/ofl/kaiseidecol — SIL OFL 1.1
- Zen Antique (Regular) — The Zen Antique Project Authors (Japanese, fear and alert headings) — https://github.com/googlefonts/zen-antique , https://github.com/google/fonts/tree/main/ofl/zenantique — SIL OFL 1.1
- Zen Old Mincho (Medium, Bold) — The Zen Old Mincho Project Authors (Japanese subtitles and body text) — https://github.com/googlefonts/zen-oldmincho , https://github.com/google/fonts/tree/main/ofl/zenoldmincho — SIL OFL 1.1
- New Tegomin (Regular) — The New Tegomin Project Authors (handwriting: ledger and notes) — https://github.com/nagamaki008/NewTegomin , https://github.com/google/fonts/tree/main/ofl/newtegomin — SIL OFL 1.1

## Music

“Silent Night”, “Jingle Bells”, “God Rest Ye Merry, Gentlemen” — traditional (public domain), performed by Web Audio synthesis in the game.
- Texture `square_cobblestone` — Poly Haven (CC0), https://polyhaven.com/a/square_cobblestone
- Texture `stone_tiles_02` — Poly Haven (CC0), https://polyhaven.com/a/stone_tiles_02
- Texture `slumped_mortar_brick` — Poly Haven (CC0), https://polyhaven.com/a/slumped_mortar_brick
- Texture `worn_plaster_wall` — Poly Haven (CC0), https://polyhaven.com/a/worn_plaster_wall
- Texture `roof_slates_02` — Poly Haven (CC0), https://polyhaven.com/a/roof_slates_02
- Texture `old_stone_wall` — Poly Haven (CC0), https://polyhaven.com/a/old_stone_wall
- Texture `rusty_painted_metal` — Poly Haven (CC0), https://polyhaven.com/a/rusty_painted_metal
- Texture `dark_brick_wall` — Poly Haven (CC0), https://polyhaven.com/a/dark_brick_wall
- Texture `weathered_planks` — Poly Haven (CC0), https://polyhaven.com/a/weathered_planks
- Texture `decrepit_wallpaper` — Poly Haven (CC0), https://polyhaven.com/a/decrepit_wallpaper
- Texture `old_wood_floor` — Poly Haven (CC0), https://polyhaven.com/a/old_wood_floor
- Texture `worn_cracked_plaster` — Poly Haven (CC0), https://polyhaven.com/a/worn_cracked_plaster
- Texture `worn_tile_floor` — Poly Haven (CC0), https://polyhaven.com/a/worn_tile_floor
- Texture `slate_floor` — Poly Haven (CC0), https://polyhaven.com/a/slate_floor
- First-person hand base mesh: "Female hand" by 3dmakerman (CGTrader, https://www.cgtrader.com/designers/3dmakerman), item https://www.cgtrader.com/items/2484738. Royalty Free License. Modified for this game: mirrored to a right hand, re-rigged, knit glove, sleeve and fur cuff added. Embedded in the game only, never distributed as a standalone file.
- Texture `dark_wood` — Poly Haven (CC0), https://polyhaven.com/a/dark_wood
- Texture `distressed_painted_planks` — Poly Haven (CC0), https://polyhaven.com/a/distressed_painted_planks
- Texture `black_painted_planks` — Poly Haven (CC0), https://polyhaven.com/a/black_painted_planks
- Texture `hessian_380` — Poly Haven (CC0), https://polyhaven.com/a/hessian_380
- Texture `brown_leather` — Poly Haven (CC0), https://polyhaven.com/a/brown_leather
- Texture `velour_velvet` — Poly Haven (CC0), https://polyhaven.com/a/velour_velvet
- Texture `poly_wool_herringbone` — Poly Haven (CC0), https://polyhaven.com/a/poly_wool_herringbone
- AI-generated textures (`public/textures/brass`, `wicker`, `tartan`, `damask`, `lace`, `canvas`, `porcelain`): FLUX.1-schnell (Black Forest Labs, Apache-2.0); prompts in `docs/textures.md`. Processed into tintable low-contrast maps by `tools/make_textures.py`.
