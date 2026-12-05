# Far town round 1: implementation notes
Files: `src/cityscape.js` (all of it), `src/main.js` (one line: `city.setRoofHide(G.state === 'roof')` in `updateZones`).

## Built
- **P0 sector split**: every house band is split into 8 azimuth wedges around the ridge (x 1.9, z 5.5) and into gable / hipped variants; frustum-culled InstancedMeshes with shared geometry attributes. On the roof the near and cottage meshes of W, NW, N and NE are hidden (the built map's facades cover them). `city.wedges`, `city.setRoofHide`, `stats.wedgeTris`.
- **Landmarks**: `aLm` (fog scale, emissive / floodlight) attribute on the landMat geometry. St Paul's moved to (-926, 136), 1.35x, pale stone and lead dome, floodlit, 6 floodlight points. New Christ Church Spitalfields (portico, nave, 72 m tower and broach spire) at (-409, -120). Tower Bridge: paler colours, lower fog, lit derrick braziers. Gasholders: 3 big latticed ones ESE (bearing about 104 deg), 2 at the docks, 1 at Bow, lit rims. 3 board schools in the S / SE arc with gables, bell cote and a few lit windows.
- **Roof morph**: one profile house; vertex shader builds pitched, hipped, M/butterfly, mansard and flat+parapet roofs from per-instance `aShape`; flat normals from derivatives; mansard dormer windows; cross-gable houses (16% of near, ridge back from the street); parapet and window-sill snow; soot.
- **Chimneys and smoke**: pot cards (3-6 pots cut out in the fragment shader) on the first stack of every near house; 260 domestic smoke columns (same smoke mesh, rise then lie flat); cold-night inversion haze in `fogF` / `fogC` (`uInv`).
- **Density**: yard fill in the ground mask (sooty ground instead of clean snow between rows); 380 court cottages in the voids (own band); landmark-reserved ground also keeps streets out.
- **Life**: shopfronts on 55% of front-row major-street houses (lit bays, dark fascia), warehouse door stripes on Wapping Wall rows, 60+ moving cab / coster lanterns, market glow over Whitechapel Road and Spitalfields, railway viaduct with arches and a lit moving train (one call), 12 dock masts.
- Layout stream `rnd` order is unchanged; all new randomness uses `rnd2` (the layout shifts slightly only where landmarks now reserve ground).

## Skipped
Back-extension kits / privies and washing lines (tri budget: the opening peaks at 491k), warehouse jibs, roof sag, per-street lit-window colours. Roof N / W are still dominated by the built map.

## Numbers (medium; low is the same, high identical)
- Programs 556 in ready, opening (0.25 s steps), play and all roof samples at low, medium and high. 0 console errors. No new materials, lights, shadows or assets.
- City: 59 calls built (about 30 drawn per view), 133k tris before culling. Opening peak 287 calls / 491k tris (t = 10 s). Roof peak (path x 7 directions) 323 calls / 473k tris (roofT 0, yaw -2.05). Ridge views: S 170/330k, E 237/356k, N 257/448k, WNW 304/465k, W 274/453k, SW 181/352k, SE 182/360k. Inside views are unchanged (the town is hidden below y 5); I did not re-measure them.
- Skip of the opening: the same code path; play starts at (-30, 1.55, -79).

## Shots (scratchpad `farcity/`, 960x540, DPR 1)
`r1_after_{op5, op7.5, op9.5, roofS, roofE, roofN, roofWNW, roofW, roofSW, roofSE}.png`, from `shot_r1c.cjs`. Sweeps: `sweep.cjs <q>`.
