# Props batch A + Emily sleep/socket fixes

Scripts: `tools/blender_props_a.py` (camera, tags, doll; imports the geometry kit from `tools/blender_emily_rig.py`), `tools/make_props_textures.py` (Pillow, offline; PNGs committed in `tools/props_assets/`), `tools/blender_emily_rig.py`.
Run: `<bpy python> tools/blender_props_a.py -- [--out dir] [--shots dir] [--no-render]`. Units metres, Blender -Y front (glTF +Z), all built from bmesh data, no scene operators except export/render.

## Checks (defined first, then run)
| check | target | result |
|---|---|---|
| toy_camera.glb | <=1500 tris, 2-3 materials | 1254 tris, 3 materials, 41 KB; body 12 x 8 x 9 cm (bbox 15 x 10.6 x 12.5 with handle, lever, strap) |
| chimney_tag_28 / _9 | <=300 tris each, 256x128 label | 214 tris each, 3 materials, 1 embedded 256x128 PNG, board 12 x 6 cm |
| santa_doll.glb | <=3000 tris, ~25 cm | 2856 tris, 6 materials (1 textured face), 26.1 cm incl. hood tip |
| sleep feet end | slippers inside the hem outline when seen along the leg axis | max 1.4 cm past the hem, 8.5% of slipper verts (was 6.2 cm / 27%) |
| socket in GLB | node `socket_camera` child of `RightHand`, same rest pose | PASS (pos err 0.0 cm, rot err 0.0 deg) |
| Emily budgets | <=15k tris, <=1.5 MB, 6 anims, 1 skin | 12632 tris, 1.09 MB, PASS |

## Emily changes
- Sleep: hem widened (rx 0.265), hem ring, lace ring and hem cap also weighted to `LeftFoot`/`RightFoot` (bias 0.35) so the hem follows the feet; slippers slightly slimmer; arm/torso skin tubes thinner (no pink patches through sleeves). From the feet end you see the closed cap with the toes poking through. Walk/tiptoe renders still show the legs under the hem.
- `socket_camera`: empty child of RightHand, placed so a camera (lens along the character's forward, upright) sits at the midpoint between the hands at the shoot peak (frame 54): hands 18.1 cm apart, camera 18.3 cm from the eyes, socket 9.1 cm from the palm joint (hands grip the sides of the 12 cm box). The camera GLB origin is the box centre, lens toward -Y (glTF +Z): parent it to the socket node with identity transform. Not exported inside emily_rig.glb (only the socket node).
- Tiptoe (peak frame 115): hands 14.9 cm apart, camera 27 cm from the eyes and 12.8 cm from the left hand: the right-hand socket holds it low in front of the chest; the left hand is near but not on the side of the box, and the camera tilts with the right wrist. One socket cannot fit both clips; if tiptoe needs a better fit, add a second socket or tweak the offset per action in the game.
- Fingers are still static (see v2 notes).

## Props notes
- Camera: dark varnished wooden box with oversize lid and a slightly off-square front plate, brass bezel + lens tube, 4 rivets, flash dish and cap on top, leather handle, shutter plate with lever and button on the +X side, leather strap tail on -X.
- Tags: clipped top corners, one rounded corner, two hexagonal holes, label quad with the texture, twine loop through the upper hole plus a tail. Variants differ only in the label PNG (Liberation Serif, ink on stained paper).
- Doll: Emily's head sculpt (same face shape), planar-projected painted face texture (blue #3f6f96 eyes, rosy cheeks, smile, hairline cracks); hood, fur trims, belt, A-pose sleeves with green gloves and porcelain fingertips, black boots. Static mesh.
- Renders: `detail_loop/shots/props_a/` (props front + 3/4, `cam_hold_*` camera on the socket at the shoot/tiptoe peaks, `sleep_idle_0_front` = feet end).
