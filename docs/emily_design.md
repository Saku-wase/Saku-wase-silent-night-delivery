# Emily: rebuild design (rigged, Kimodo motions)

## Look

- **Age and build:** 7 years old, about 1.2 m tall, with child proportions (a slightly larger head, short limbs). Pale skin with some colour (not porcelain).
- **Nightgown (ref C, Met 104351, ca. 1880):**
  - Plain off-white cotton (#e8e0cc), cut to ankle length.
  - Small standing collar with a frill.
  - Rectangular yoke panel with lace insertion (vertical lace stripes).
  - Front placket with 6 small white buttons.
  - Long sleeves with lace-edged cuffs.
  - The skirt is skinned to the thighs and shins so the legs read through it when tiptoeing or crouching.
- **Hair (ref E, Illustrated London News, Christmas 1882):**
  - Brown (#3a2416), gathered up at the back.
  - Ringlets falling to the shoulders.
  - The existing red ribbon bow (#8e1c22) sits at the back of the crown.
- **Feet:** dark red cloth slippers (#5a1a22). The ankles show under the hem.
- **Prop:** the toy camera can attach to the right hand (`RightHand` bone). It is a separate mesh so it can be hidden.

References: `art/refs/emily/` (see `SOURCES.md`; all are Met Open Access, CC0).

## Rig

- Bone names and hierarchy come from the Kimodo SOMA skeleton (77 joints; finger bones are kept).
- Rest pose is the relaxed standing pose: frame 30 of `emily_look_around.bvh`, scaled by 0.0068 (cm → m × 0.68).
- **Retarget:**
  1. Import the BVH at the same scale.
  2. Apply world-space Copy Rotation to every bone, and Copy Location to `Hips`.
  3. Bake.
  - This works because the rest orientations are the source bones' orientations at the reference frame.
- **Actions:**
  - `emily_sleep_idle`, `emily_wake_sit`, `emily_walk_sleepy`, `emily_look_around`, `emily_tiptoe_camera`, `emily_camera_shoot`.
  - The game names them `sleep`, `wake`, `walk`, `look`, `tiptoe`, `shoot`.

## Budget

- Under 15k triangles, 1 skinned mesh, at most 4 materials.
- GLB under 1.5 MB, including the actions.

## Build

- Script: `tools/blender_emily_rig.py`, which runs in plain bpy. It is tested headless here and will be run in the user's Blender 5.2 through the Blender Lab MCP add-on.
- Output: `public/models/emily_rig.glb`. The old `emily.glb` stays in place until the game is switched over (a later task).
