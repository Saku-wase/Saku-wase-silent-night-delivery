# Emily rig: implementation notes

Script: `tools/blender_emily_rig.py` (plain bpy 4.5 headless, also written for the Blender 5.2 GUI). Output: `public/models/emily_rig.glb`.
Run: `/root/.cache/snd-bpy-4.5.17/bin/python tools/blender_emily_rig.py -- [--out f.glb] [--shots dir] [--no-render] [--all-bones] [--step N]`.
In the GUI it wipes the open file's objects/data first and skips the check renders.

## Method
- Rig: frame 30 of emily_look_around.bvh at x0.0068, pose applied as rest, rotated about Z (-2.2 deg, measured from hip/shoulder axis) so she faces -Y, Hips over x=y=0. 78 bones; only the 61 bones with weights are deform bones and exported.
- Mesh: one skinned mesh built from pure-data primitives (bmesh/tube/loft, no scene operators), 4 materials: skin, cloth (vertex colour: gown, lace, buttons, slippers), hair, accent (vertex colour: eyes, lips, brows, bow). Head, eyes and lids are the old Emily sculpt, built to the eye bones.
- Weights: own inverse-distance-to-bone-segment, top 3 bones, w = 1/(d+s)^p per part (s, p tuned per part; skirt has Hips bias so the front follows the pelvis, sides follow each thigh/shin).
- Retarget: BVH at same scale, source object given the same rotation/shift, COPY_ROTATION world on all bones and COPY_LOCATION on Hips, nla.bake (visual, POSE only, clear constraints), fake user, one NLA track per action. GLB exported with export_animation_mode NLA_TRACKS.

## Check results (headless 4.5.17)
- 0 errors; GLB: 6 animations (sleep_idle, wake_sit, walk_sleepy, look_around, tiptoe_camera, camera_shoot), 1 skin (61 joints), 1 mesh, 4 materials, 12178 tris, 1.489 MB, height 1.205 m, feet at z=0, 0 bad weights.
- Workbench renders in `detail_loop/shots/emily_rig/` (gitignored): rest, walk x2, shoot x2, sleep x2 (front + side) and a head close-up. Facing -Y correct; no candy-wrapper at elbows/wrists; skirt follows the legs when walking.

## Known issues
- GLB size is only 0.01 MB under the 1.5 MB budget (animation channels at 30 fps, 930 frames). Easy levers: `--step 2`, or drop fingers from export.
- The rest pose is the look_around frame 30: head tilted back, shoulders rounded, so it is not a neutral T/A pose.
- Sleep pose: skirt is a rigid cone over the legs (no cloth sim); inside of the skirt is visible from below.
- Hair ringlets are thin tubes; the front side ringlets can lie over the chest in some poses. Shoulder line of the sleeves is slightly pointed.
- Hips root motion is baked (walk travels about 1.75 m); the game may want in-place.
- The toy camera prop is not part of this mesh.
- Render checks use `evpos` from fcurves for camera centring: in background mode the depsgraph lagged behind NLA mute toggles.

## v2 changes
- Head rest levelled: Head subtree rest rotated 32 deg about the Head joint (frame 30 looked up); COPY_ROTATION world keeps the motions identical to the source up to the old constant offset.
- Ringlets: back ones end at neck level, side ones above the shoulders, weighted Head/Neck2/Neck1 (back also Chest). Capsule clearance vs shoulders/arms/chest over all actions (every 3rd frame), min (back, side), m: sleep -0.017/-0.016, wake -0.014/+0.005, walk -0.025/+0.006, look -0.027/-0.005, tiptoe -0.021/-0.025, shoot -0.026/-0.017. Capsules are generous (about 1 cm over the real surface); renders show no hair through sleeves.
- Skirt: hem narrowed (rx 0.215), Hips/Spine1 influence ramped out below z=0.3-0.62 so the lower skirt follows the shins, hem closed with a cap (legs pass through it).
- Face: rounder cheeks, soft nose, chin, shallower eye sockets, bigger eyes, warm skin (#efc9af) with vertex-painted cheek/nose blush (skin material now vertex-coloured).
- Walk and tiptoe in place (COPY_LOCATION use_x/y off on Hips, vertical bob kept). Source root travel is in `public/models/emily_rig_motion.json`: walk 1.76 m net / 1.82 m path in 3.97 s (0.44 m/s), tiptoe 2.55 m / 2.61 m in 3.97 s (0.64 m/s); other clips under 0.1 m.
- Finger channels removed from the actions (fingers keep the rest curl) to fit the GLB budget: 1.09 MB, 12632 tris.
