"""v2 area file (lane ...) JSON -> stage/<area>.blend. Called from stage_bootstrap.py. Collections, proxies, custom props, curves, anchors, the reference outlines (from
tools/stage_refs.json) and the embedded run script. Also the rebuild-from-JSON tool for conflict recovery."""
import json, math, os, sys
import bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage_common import ROOT, to_bl, refs
from stage_proxy import COLORS, proxy_mesh, M

COLLS = ['20_props', '22_litter', '23_lamps', '30_strings', '40_npc', '45_anchors', '90_reference']


def build(area, cfg, J, out):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system = 'METRIC'; sc.unit_settings.scale_length = 1.0; sc.unit_settings.length_unit = 'METERS'
    root = bpy.data.collections.new(area); sc.collection.children.link(root)
    COLL = {}
    for n in COLLS:
        c = bpy.data.collections.new(n); root.children.link(c); COLL[n] = c

    def setprops(o, d):
        for k, v in d.items():
            if isinstance(v, bool):
                o[k] = int(v)
            elif isinstance(v, list):
                if v:
                    o[k] = [float(a) for a in v]
            else:
                o[k] = v

    def place(o, x, y, z, ry, coll):
        o.location = to_bl(x, y, z)
        o.rotation_euler = (0, 0, math.radians(ry))
        COLL[coll].objects.link(o)
        return o

    for it in J['props']:
        t, p = it['type'], it.get('p') or {}
        coll = '22_litter' if t == 'litterLane' else '23_lamps' if t == 'lantern' else '20_props'
        o = bpy.data.objects.new(it['id'], proxy_mesh(t, p))
        place(o, it['x'], it.get('y', 0), it['z'], it.get('ry', 0), coll)
        o.color = COLORS['unlit' if t == 'lantern' and p.get('lit', True) is False else t]
        d = {'type': t, **{k: v for k, v in p.items() if not (t == 'lantern' and k == 'side')}}   # a lantern's side is derived from its z
        if t == 'litterLane':
            d['kind'] = p.get('kind', 'cluster')
        if 'col' in it:
            d['col'] = 0 if it['col'] is False else it['col']
        setprops(o, d)

    def curve(name, pts, coll, cyclic=False):
        cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'
        sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
        for pt, (x, y, z) in zip(sp.points, pts):
            pt.co = (x, y, z, 1)
        sp.use_cyclic_u = cyclic; cu.bevel_depth = 0.0
        o = bpy.data.objects.new(name, cu); COLL[coll].objects.link(o); o.color = COLORS['lantern']
        return o

    for s in J.get('strings', []):
        o = curve(s['id'], [to_bl(*s['a']), to_bl(*s['b'])], '30_strings')
        setprops(o, {'type': s['type'], **(s.get('p') or {})})

    for name, n in J.get('npc', {}).items():       # npc.<name> (stranger ...): x, z, h
        t = name
        o = bpy.data.objects.new('npc.' + name, proxy_mesh(t, {})); place(o, n['x'], 0, n['z'], n.get('h', 0), '40_npc'); o.color = COLORS[t]
        setprops(o, {'type': t})
    for name, pth in J.get('paths', {}).items():   # path.<name>: poly curve, y 0
        o = curve('path.' + name, [to_bl(x, 0, z) for x, z in pth['pts']], '40_npc', cyclic=bool(pth.get('closed', False)))
        setprops(o, {'type': name, **(pth.get('p') or {})})
    for name, a in J.get('anchors', {}).items():   # anchor.<name>
        o = bpy.data.objects.new('anchor.' + name, proxy_mesh(name, {})); place(o, a['x'], 0, a['z'], a.get('ry', 0), '45_anchors'); o.color = COLORS[name]
        setprops(o, {'type': name})

    # ---- reference (hide_select, ignored by the export): outlines + points from tools/stage_refs.json
    R = refs()['areas'].get(area, {})
    def ref_box(name, x0, z0, x1, z1, h=0.02):
        m = M(); m.box(x0, x1, -z1, -z0, 0, h)
        me = bpy.data.meshes.new('px.' + name); me.from_pydata(m.v, [], m.f); me.update()
        o = bpy.data.objects.new(name, me); o.display_type = 'WIRE'; o.hide_select = True; o.color = (0.4, 0.4, 0.4, 1)
        COLL['90_reference'].objects.link(o)
    for name, r in R.get('outlines', {}).items():
        ref_box(name, r['x0'], r['z0'], r['x1'], r['z1'])
    for name, pt in R.get('points', {}).items():
        ref_box(name, pt['x'] - 0.2, pt['z'] - 0.2, pt['x'] + 0.2, pt['z'] + 0.2, 0.05)

    txt = bpy.data.texts.new('stage_export_run.py')
    txt.write("import bpy, runpy\nrunpy.run_path(bpy.path.abspath('//../tools/stage_export.py'), run_name='__main__')\n")
    b = J['bounds']
    for scr in bpy.data.screens:
        for ar in scr.areas:
            if ar.type == 'VIEW_3D':
                for sp in ar.spaces:
                    if sp.type == 'VIEW_3D':
                        sp.shading.type = 'SOLID'; sp.shading.color_type = 'OBJECT'
                        sp.region_3d.view_perspective = 'ORTHO'; sp.region_3d.view_rotation = (1, 0, 0, 0)
                        sp.region_3d.view_location = ((b['x0'] + b['x1']) / 2, -(b['z0'] + b['z1']) / 2, 0); sp.region_3d.view_distance = 40

    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=out, compress=False)
    print('stage_bootstrap:', area, 'wrote', out, 'objects', len(bpy.data.objects))
