"""v2 area file (lane ...) JSON -> stage/<area>.blend. Called from stage_bootstrap.py. Collections, proxies, custom props, curves, anchors, the reference outlines (from
tools/stage_refs.json) and the embedded run script. Also the rebuild-from-JSON tool for conflict recovery."""
import json, math, os, sys
import bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Matrix
from stage_common import ROOT, to_bl, refs, chunk_of, ANCHOR_X
from stage_proxy import COLORS, proxy_mesh, M
import stage_decals
import stage_struct
import stage_ground
from stage_common import faces_of

COLLS = ['05_ground', '06_roads', '10_buildings', '15_decals', '20_props', '22_litter', '23_lamps', '30_strings', '40_npc', '45_anchors', '50_tutorial', '90_reference']


def build(area, cfg, J, out):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system = 'METRIC'; sc.unit_settings.scale_length = 1.0; sc.unit_settings.length_unit = 'METERS'
    root = bpy.data.collections.new(area); sc.collection.children.link(root)
    COLL = {}
    for n in COLLS:
        if n == '50_tutorial' and not J.get('tutorial'):
            continue   # lane has none
        if n == '10_buildings' and not J.get('structures'):
            continue
        if n == '15_decals' and not J.get('decals'):
            continue
        if n == '05_ground' and not J.get('ground'):
            continue
        if n == '06_roads' and not any(g['type'] == 'roadStrip' for g in J.get('ground', [])):
            continue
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

    def pstr(v):   # JSON param -> custom prop value
        return ' '.join(v) if isinstance(v, list) and v and isinstance(v[0], str) else v

    for it in J['props']:
        t, p = it['type'], it.get('p') or {}
        if t == 'churns':
            p = {'n': 3, **p}   # always explicit: the proxy shows the count
        coll = '22_litter' if t in ('litterLane', 'litter') else '23_lamps' if t == 'lantern' else '20_props'
        if t == 'cluster':   # alley: a wire box (the collider) with the parts as children; moving the box moves the parts
            col = it.get('col') or [min(q['x'] - it['x'] for q in it['parts']) - 0.3, max(q['x'] - it['x'] for q in it['parts']) + 0.3,
                                    min(q['z'] - it['z'] for q in it['parts']) - 0.3, max(q['z'] - it['z'] for q in it['parts']) + 0.3, 1.0]
            o = bpy.data.objects.new(it['id'], proxy_mesh('cluster', p, col=col, unique=it['id'])); o.display_type = 'WIRE'
        else:
            o = bpy.data.objects.new(it['id'], proxy_mesh(t, p))
        place(o, it['x'], it.get('y', 0), it['z'], it.get('ry', 0), coll)
        o.color = COLORS['unlit' if t == 'lantern' and p.get('lit', True) is False else t]
        d = {'type': t, **{k: pstr(v) for k, v in p.items() if not (t == 'lantern' and k == 'side')}}   # a lantern's side is derived from its z
        if t == 'litterLane':
            d['kind'] = p.get('kind', 'cluster')
        if 'col' in it:
            d['col'] = 0 if it['col'] is False else it['col']
        if it.get('chunk') and it['chunk'] != chunk_of(cfg, it['z']):
            d['chunk'] = it['chunk']   # membership that differs from the z rule (road: the pillar box is built in road2)
        setprops(o, d)
        if t == 'litter':
            o.display_type = 'WIRE'
        if t == 'cluster':
            bpy.context.view_layer.update()
            for k, q in enumerate(it['parts']):
                qp = dict(q.get('p') or {})
                if q['type'] == 'crate':
                    qp.setdefault('s', 0.6)   # always explicit: the proxy shows the size
                c = bpy.data.objects.new('%s.%s%d' % (it['id'], q['type'], k + 1), proxy_mesh(q['type'], qp))
                COLL[coll].objects.link(c); c.color = COLORS[q['type']]
                setprops(c, {'type': q['type'], **{kk: pstr(v) for kk, v in qp.items()}})
                c.parent = o
                c.matrix_world = Matrix.Translation(to_bl(q['x'], q.get('y', 0), q['z'])) @ Matrix.Rotation(math.radians(q.get('ry', 0)), 4, 'Z')

    for l in J.get('lamps', []):   # alley street lamps (a post with a pool of light)
        o = bpy.data.objects.new(l['id'], proxy_mesh('lamp', {}))
        place(o, l['x'], 0, l['z'], 0, '23_lamps'); o.color = COLORS['lamp']
        setprops(o, {'type': 'lamp', **(l.get('p') or {}), **({'chunk': l['chunk']} if l.get('chunk') and l['chunk'] != chunk_of(cfg, l['z']) else {})})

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
        setprops(o, {'type': s['type'], **(s.get('p') or {}), **({'chunk': s['chunk']} if s.get('chunk') and s['chunk'] != chunk_of(cfg, s['a'][2]) else {})})

    snake = lambda n: ''.join('_' + ch.lower() if ch.isupper() else ch for ch in n)   # tutSpot2 -> tut_spot2 (the object names)
    for name, n in J.get('npc', {}).items():       # npc.<name> (stranger, tut_spot2 ...): x, z, h (spot 2: yaw = rotation + 180, spot 3: x, z only)
        t = name
        ry = n['yaw'] - 180 if 'yaw' in n else n.get('h', 0)
        o = bpy.data.objects.new('npc.' + snake(name), proxy_mesh(t, {})); place(o, n['x'], 0, n['z'], ry, '40_npc'); o.color = COLORS[t]
        setprops(o, {'type': t})
    for name, pth in J.get('paths', {}).items():   # path.<name>: poly curve, y 0
        o = curve('path.' + snake(name), [to_bl(x, 0, z) for x, z in pth['pts']], '40_npc', cyclic=bool(pth.get('closed', False)))
        setprops(o, {'type': name, **(pth.get('p') or {})})
    br = (J.get('tutorial') or {}).get('barrel')   # tut.barrel (the hide barrel of tutorial step 2)
    if br:
        o = bpy.data.objects.new('tut.barrel', proxy_mesh('hideBarrel', {'r': br['r'], 'h': br['h']})); place(o, br['x'], 0, br['z'], 0, '50_tutorial'); o.color = COLORS['hideBarrel']
        setprops(o, {'type': 'hideBarrel', 'r': br['r'], 'h': br['h']})
    for name, a in J.get('anchors', {}).items():   # anchor.<name>
        o = bpy.data.objects.new('anchor.' + name, proxy_mesh(name, {})); place(o, a.get('x', ANCHOR_X.get(name, 0.0)), 0, a['z'], a.get('ry', 0), '45_anchors'); o.color = COLORS[name]
        setprops(o, {'type': name})

    for b in J.get('structures', []):   # v3 (phase 4a): the blocks and their facade panels, before the decals (a decal is a child of its panel)
        stage_struct.add_block(COLL, b)

    for d in J.get('decals', []):   # v3: decals (bills, notices, signs, plates, the wall lamp) on the host faces
        stage_decals.add_decal(COLL['15_decals'], d, {**faces_of(area), **stage_struct.faces_from_json(J, area)})

    for g in J.get('ground', []):   # v3: roads, kerbs, pavements, ground planes, puddles
        stage_ground.add_ground(COLL, g)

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

    if J.get('decals'):
        stage_decals.add_face_refs(COLL['90_reference'], {k: v for k, v in faces_of(area).items() if not k.startswith('fac.')})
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
