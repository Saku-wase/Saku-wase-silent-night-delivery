"""Test helper: move/rotate objects in a .blend headlessly (Blender axes: -dy = three +z) and save to --out.
  tools/stage_run.sh tools/stage_move.py [--area lane] --blend stage/market.blend --name prop.stall.p02 --dy -3 [--dx 0] [--drz 0] --out /tmp/rt.blend
  (a second object: --name2/--dx2/--dy2; any number: --moves "name:dx:dy;name:dx:dy"; one point of a path/string curve: --points "path.constable:1:dx:dy;..." (index from 0))"""
import math, os, sys
import bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage_common import ROOT, script_args, parse, registry
A = parse(script_args(), {'--area': 'market', '--blend': '', '--name': '', '--dx': 0.0, '--dy': 0.0, '--drz': 0.0,
                          '--name2': '', '--dx2': 0.0, '--dy2': 0.0, '--moves': '', '--points': '', '--out': ''})
A['--blend'] = A['--blend'] or os.path.join(ROOT, registry()[A['--area']]['blend'])
bpy.ops.wm.open_mainfile(filepath=A['--blend'])
MOVES = [(A['--name'], A['--dx'], A['--dy'], A['--drz']), (A['--name2'], A['--dx2'], A['--dy2'], 0.0)]
for m in [q for q in A['--moves'].split(';') if q]:   # --moves "name:dx:dy;name:dx:dy" (Blender axes)
    n_, dx_, dy_ = m.split(':'); MOVES.append((n_, float(dx_), float(dy_), 0.0))
for n, dx, dy, drz in MOVES:
    if not n:
        continue
    o = bpy.data.objects[n]
    o.location.x += dx; o.location.y += dy
    o.rotation_euler.z += math.radians(drz)
    print('moved', n, 'by', dx, dy, drz)
for m in [q for q in A['--points'].split(';') if q]:   # --points "name:index:dx:dy" (Blender axes; the curve objects sit at the origin)
    n_, i_, dx_, dy_ = m.split(':'); pt = bpy.data.objects[n_].data.splines[0].points[int(i_)]
    pt.co.x += float(dx_); pt.co.y += float(dy_)
    print('moved point', i_, 'of', n_, 'by', dx_, dy_)
bpy.ops.wm.save_as_mainfile(filepath=A['--out'] or A['--blend'], compress=registry()[A['--area']].get('kit') == 'house' or bool(registry()[A['--area']].get('compress')))
