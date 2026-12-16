"""One-time migration (phase 4a): puts the legacy buildings of tools/legacy/structures_table.json (made by tools/legacy/structures.mjs) into the existing stage/<area>.blend files
(collection 10_buildings: a box per block with its facade panels), without re-bootstrapping them. The market file's old `building` objects (version 1) are replaced; the decals of the station,
alley and road files are re-hosted on the facades (their `host` becomes the facade id, the cards become children of the panel) and the old ref.face.* outlines of those walls are removed.
Then `npm run stage:export` writes `structures` into src/stage/<area>.json (market: version 3).
  bash tools/stage_run.sh tools/stage_struct_add.py [--area station]"""
import json, os, sys
import bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage_common import ROOT, script_args, parse, registry
import stage_struct
import stage_decals

A = parse(script_args(), {'--area': ''})
table = json.load(open(os.path.join(ROOT, 'tools/legacy/structures_table.json')))
HOSTS = {'face.stn': 'fac.station.1.stn', 'face.alleyN.e': 'fac.alleyN.2.e', 'face.alleyS.b1': 'fac.alleyS.3.b1', 'face.road3.h2': 'fac.road3.1.h2'}
for area, blocks in table.items():
    if A['--area'] and A['--area'] != area:
        continue
    cfg = registry()[area]
    bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, cfg['blend']))
    root = bpy.data.collections.get(area) or bpy.context.scene.collection.children[0]
    if any(o.get('type') == 'block' for o in bpy.data.objects):
        raise SystemExit('%s: blocks already exist' % area)
    coll = bpy.data.collections.get('10_buildings')
    if coll is None:
        coll = bpy.data.collections.new('10_buildings')
        root.children.link(coll)
        kids = sorted(root.children, key=lambda c: c.name)   # the collections are numbered: 05_ground 06_roads 10_buildings 15_decals 20_props ... 90_reference
        for c in list(root.children):
            root.children.unlink(c)
        for c in kids:
            root.children.link(c)
    for o in [o for o in bpy.data.objects if o.get('type') == 'building']:   # market (version 1): the old building boxes
        bpy.data.objects.remove(o, do_unlink=True)
    for b in blocks:
        stage_struct.add_block({'10_buildings': coll}, b)
    n = 0
    for o in list(bpy.data.objects):   # decals of this area: re-host on the facades
        if o.get('type') in ('sign', 'timetable', 'wallClock', 'plate', 'wallLamp', 'numberPlate') and o.get('host') in HOSTS:
            o['host'] = HOSTS[o['host']]
            stage_decals.attach(o, o['host'])
            n += 1
    for fid in HOSTS:
        r = bpy.data.objects.get('ref.' + fid)
        if r is not None:
            bpy.data.objects.remove(r, do_unlink=True)
    for me in [m for m in bpy.data.meshes if m.users == 0]:
        bpy.data.meshes.remove(me)
    bpy.ops.wm.save_mainfile(compress=bool(cfg.get('compress')))
    print('stage_struct_add:', area, len(blocks), 'blocks,', sum(len(b['facades']) for b in blocks), 'facades,', n, 'decals re-hosted')
