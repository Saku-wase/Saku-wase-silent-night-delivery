"""House furniture display meshes, step 2 of `npm run stage:models`: stage/cache/house_glb/<kind>.glb -> stage/cache/house_models.blend (gitignored LOCAL cache).
The cache file holds one collection mdl.<kind>.mesh per kind (the fitted model, baked to world space at the origin). stage/house.blend LINKS it (nothing of it is saved in house.blend), so house.blend stays small,
and without the cache the file still opens (the placeholder boxes show) and exports the same.
  bash tools/stage_run.sh tools/stage_models.py"""
import os, sys
import bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage_common import ROOT
import stage_house

if __name__ == '__main__':
    kinds = sorted(f[:-4] for f in os.listdir(stage_house.GLB_DIR) if f.endswith('.glb')) if os.path.isdir(stage_house.GLB_DIR) else []
    if not kinds:
        raise SystemExit('stage_models: no GLBs in %s (run: node tools/stage_models.cjs)' % stage_house.GLB_DIR)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for kind in kinds:
        c = stage_house.import_kind(kind, '.mesh')
        bpy.context.scene.collection.children.link(c)
    out = stage_house.CACHE_BLEND
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=out, compress=True)
    print('stage_models: wrote', out, len(kinds), 'kinds', round(os.path.getsize(out) / 1e6, 2), 'MB')
