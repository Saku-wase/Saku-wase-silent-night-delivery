# claude/combined verification
- vite build OK. Programs: 511 constant at q=low/medium/high across ready, title flythrough (49 s live + all 8 shots jumped), Commence, play, pause, resume, ext/int teleports. 0 console errors.
- Draw calls (medium): title shots 74-208; play start 81; ext_lane 261; ext_far 174; parlour 316; kitchen 397 (was 429; 344 w/o shadow per graphics agent).
- Fix: src/child.js shadow-caster threshold 0.12 -> 0.3 m (drops 14 hair ringlets from the 2 parlour shadow cubemaps that reach the kitchen). No light/program change.
- Screens (shots/cb_title1, cb_title_s5, cb_title_s7, cb_pause, cb_play): title/pause readable, fog does not wash out title.
- Assets: public/textures, tex, models identical to play/; only play/game.js replaced (dist/game.js, vite single-bundle output).
