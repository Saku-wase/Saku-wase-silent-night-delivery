"""Optional preview ghosts, the Blender side: imports stage/preview/<area>.glb (made by `npm run stage:preview`) into the collection 95_preview of the open file (or of a copy).
The ghost is what the GAME builds around the area (facades, ground, viaduct ...), flat and translucent: hide_select, wire display, never exported, stripped from the .blend on every export.
  In Blender: Scripting > Open this file > Run Script (the area is the stem of the open .blend)
  CLI (a separate copy, nothing in the committed file changes):  bash tools/stage_run.sh tools/stage_preview_import.py --area lane --out stage/preview/lane_preview.blend
The GLB holds three's axes (x, y up, z south); the importer maps them to Blender (x, -z, y). Only POSITION is read (this file parses the GLB itself: no glTF add-on needed)."""
import json, os, struct, sys
import bpy
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.path.join(os.path.dirname(bpy.data.filepath), '..', 'tools')
sys.path.insert(0, HERE)
from stage_common import ROOT, script_args, parse, registry
GUI = not bpy.app.background
A = parse(script_args(), {'--area': '', '--out': ''})


def read_glb(path):
    b = open(path, 'rb').read()
    assert b[:4] == b'glTF', 'not a GLB'
    n = struct.unpack_from('<I', b, 12)[0]
    J = json.loads(b[20:20 + n])
    off = 20 + n + 8
    binb = b[off:]
    out = []
    for me, nd in zip(J['meshes'], J['nodes']):
        acc = J['accessors'][me['primitives'][0]['attributes']['POSITION']]
        bv = J['bufferViews'][acc['bufferView']]
        vals = struct.unpack_from('<%df' % (acc['count'] * 3), binb, bv['byteOffset'])
        out.append((nd.get('name', 'ghost'), vals, acc['count']))
    return out


def import_preview(area):
    path = os.path.join(ROOT, 'stage/preview', area + '.glb')
    if not os.path.exists(path):
        raise SystemExit('stage_preview_import: %s is missing (run: npm run stage:preview)' % path)
    root = bpy.data.collections.get('95_preview')
    if root:
        for o in list(root.objects):
            bpy.data.objects.remove(o, do_unlink=True)
    else:
        root = bpy.data.collections.new('95_preview')
        bpy.context.scene.collection.children.link(root)
    for name, vals, count in read_glb(path):
        verts = [(vals[i], -vals[i + 2], vals[i + 1]) for i in range(0, len(vals), 3)]   # three (x, y, z) -> Blender (x, -z, y)
        faces = [(i, i + 1, i + 2) for i in range(0, count, 3)]
        me = bpy.data.meshes.new('preview.' + name); me.from_pydata(verts, [], faces); me.update()
        o = bpy.data.objects.new('preview.' + name, me)
        o.display_type = 'WIRE'; o.hide_select = True; o.hide_render = True; o.color = (0.4, 0.5, 0.7, 0.3)
        root.objects.link(o)
    root.hide_render = True
    print('stage_preview_import:', area, 'ghosts in 95_preview (not exported, not saved by the export)')


if GUI:
    area = os.path.splitext(os.path.basename(bpy.data.filepath))[0]
    import_preview(area)
else:
    reg = registry()
    area = A['--area'] or 'market'
    bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, reg[area]['blend']))
    import_preview(area)
    out = A['--out'] or os.path.join(ROOT, 'stage/preview', area + '_preview.blend')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=out, compress=False)
    print('stage_preview_import: wrote', out)
