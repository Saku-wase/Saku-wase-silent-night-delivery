"""Hand tut.barrel over from market.blend to alley.blend (design 3.4, the alley step): removes one object from an area's .blend and saves it.
The receiving file is built from its JSON (src/stage/alley.json already holds the object), so only the removal runs here; export both afterwards (`npm run stage:export`).
  tools/stage_run.sh tools/stage_transfer.py --from market --name tut.barrel [--out FILE]
"""
import os, sys
import bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage_common import ROOT, script_args, parse, registry
A = parse(script_args(), {'--from': '', '--name': '', '--out': ''})
src = os.path.join(ROOT, registry()[A['--from']]['blend'])
bpy.ops.wm.open_mainfile(filepath=src)
o = bpy.data.objects[A['--name']]
mesh = o.data
bpy.data.objects.remove(o, do_unlink=True)
if mesh is not None and mesh.users == 0:
    bpy.data.meshes.remove(mesh)
bpy.ops.wm.save_as_mainfile(filepath=A['--out'] or src, compress=False)
print('stage_transfer: removed', A['--name'], 'from', A['--from'])
