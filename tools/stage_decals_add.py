"""One-time migration (phase 1): puts the legacy decals of tools/legacy/decals_table.json (made by tools/legacy/decals.mjs) into the existing stage/<area>.blend files
(collection 15_decals + the ref.face.* outlines), without re-bootstrapping them. Then `npm run stage:export` writes version 3 JSON.
  bash tools/stage_run.sh tools/stage_decals_add.py [--area lane]"""
import json, os, sys
import bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage_common import ROOT, script_args, parse, registry, faces_of
import stage_decals

A = parse(script_args(), {'--area': ''})
table = json.load(open(os.path.join(ROOT, 'tools/legacy/decals_table.json')))
for area, items in table.items():
    if A['--area'] and A['--area'] != area:
        continue
    cfg = registry()[area]
    bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, cfg['blend']))
    root = bpy.data.collections.get(area) or bpy.context.scene.collection.children[0]
    if '15_decals' in bpy.data.collections:
        raise SystemExit('%s: 15_decals already exists' % area)
    coll = bpy.data.collections.new('15_decals')
    root.children.link(coll)
    # keep the collection order of the bootstrap (15_decals before 20_props)
    kids = [c for c in root.children if c.name != '15_decals']
    for c in kids:
        root.children.unlink(c)
    for c in kids:
        root.children.link(c)
    faces = faces_of(area)
    for it in items:
        stage_decals.add_decal(coll, it, faces)
    stage_decals.add_face_refs(bpy.data.collections['90_reference'], faces)
    bpy.ops.wm.save_mainfile(compress=False)
    print('stage_decals_add:', area, len(items), 'decals,', len(faces), 'face outlines')
