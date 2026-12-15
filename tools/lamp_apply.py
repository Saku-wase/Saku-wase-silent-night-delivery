"""Write the custom property `light` (steady / pulse / flicker / off) onto every lamp object of every area .blend, from tools/lamp_states.json
(made by tools/lamp_assign.mjs). A lamp not in the table (a dead lamp, lit = 0) gets 'steady'. Run once; the user then edits `light` in Blender.
  bash tools/stage_run.sh tools/lamp_apply.py
then `npm run stage:export` writes it into src/stage/<area>.json."""
import json, os, sys
import bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage_common import ROOT, registry
ST = json.load(open(os.path.join(ROOT, 'tools', 'lamp_states.json')))['states']
for name, cfg in registry().items():
    bp = os.path.join(ROOT, cfg['blend'])
    bpy.ops.wm.open_mainfile(filepath=bp)
    n = 0
    for o in bpy.data.objects:
        if o.get('type') in ('lamp', 'lantern', 'wallLamp'):
            o['light'] = ST.get(o.name[4:] if o.name.startswith('dcl.') else o.name, 'steady')   # a wall lamp decal `dcl.alley.bend` is the lamp `alley.bend`
            n += 1
    if n:
        bpy.ops.wm.save_mainfile(compress=False)
    print('lamp_apply:', name, n, 'lamp objects')
