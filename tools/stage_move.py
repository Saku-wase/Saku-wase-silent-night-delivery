"""Test helper: move/rotate objects in a .blend headlessly (Blender axes: -dy = three +z) and save to --out.
  tools/stage_run.sh tools/stage_move.py [--area lane] --blend stage/market.blend --name prop.stall.p02 --dy -3 [--dx 0] [--drz 0] --out /tmp/rt.blend
  (repeat the whole move by giving --name2/--dx2/--dy2 for a second object)"""
import math, os, sys
import bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage_common import ROOT, script_args, parse, registry
A = parse(script_args(), {'--area': 'market', '--blend': '', '--name': '', '--dx': 0.0, '--dy': 0.0, '--drz': 0.0,
                          '--name2': '', '--dx2': 0.0, '--dy2': 0.0, '--out': ''})
A['--blend'] = A['--blend'] or os.path.join(ROOT, registry()[A['--area']]['blend'])
bpy.ops.wm.open_mainfile(filepath=A['--blend'])
for n, dx, dy, drz in ((A['--name'], A['--dx'], A['--dy'], A['--drz']), (A['--name2'], A['--dx2'], A['--dy2'], 0.0)):
    if not n:
        continue
    o = bpy.data.objects[n]
    o.location.x += dx; o.location.y += dy
    o.rotation_euler.z += math.radians(drz)
    print('moved', n, 'by', dx, dy, drz)
bpy.ops.wm.save_as_mainfile(filepath=A['--out'] or A['--blend'], compress=False)
