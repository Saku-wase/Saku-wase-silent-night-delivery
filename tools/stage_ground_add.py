"""One-time migration (phase 2): puts the legacy ground items of tools/legacy/ground_table.json (made by tools/legacy/ground.mjs) into the existing stage/<area>.blend files
(collections 05_ground and 06_roads), without re-bootstrapping them. Then `npm run stage:export` writes the `ground` array into src/stage/<area>.json.
  bash tools/stage_run.sh tools/stage_ground_add.py [--area lane]"""
import json, os, sys
import bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage_common import ROOT, script_args, parse, registry
import stage_ground

A = parse(script_args(), {'--area': ''})
table = json.load(open(os.path.join(ROOT, 'tools/legacy/ground_table.json')))
for area, items in table.items():
    if A['--area'] and A['--area'] != area:
        continue
    cfg = registry()[area]
    bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, cfg['blend']))
    root = bpy.data.collections.get(area) or bpy.context.scene.collection.children[0]
    if '05_ground' in bpy.data.collections:
        raise SystemExit('%s: 05_ground already exists' % area)
    colls = {}
    names = ['05_ground'] + (['06_roads'] if any(it['type'] == 'roadStrip' for it in items) else [])
    for n in names:
        colls[n] = bpy.data.collections.new(n)
        root.children.link(colls[n])
    # keep the collection order of the bootstrap (05_ground, 06_roads, 10_buildings ... 90_reference)
    kids = [c for c in root.children if c.name not in names]
    for c in kids:
        root.children.unlink(c)
    for c in kids:
        root.children.link(c)
    # 05_ground / 06_roads first, in front of everything else
    for c in [colls[n] for n in names]:
        root.children.unlink(c)
    kids = list(root.children)
    for c in kids:
        root.children.unlink(c)
    for c in [colls[n] for n in names] + kids:
        root.children.link(c)
    for it in items:
        stage_ground.add_ground(colls, it)
    bpy.ops.wm.save_mainfile(compress=False)
    print('stage_ground_add:', area, len(items), 'ground items')
