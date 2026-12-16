"""JSON -> stage/<area>.blend (bpy). v1 (market) is built here, v2 areas by stage_bootstrap_v2.py. Builds collections, proxies, custom props, cluster parenting, curves, the reference collection and the
embedded run script (design sections 2.1-2.6). Also the rebuild-from-JSON tool for conflict recovery.
  tools/stage_run.sh tools/stage_bootstrap.py [--area market] [--json src/stage/market.json] [--out stage/market.blend]
"""
import json, math, os, sys
import bpy
from mathutils import Matrix, Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage_common import ROOT, script_args, parse, to_bl, registry
from stage_proxy import COLORS, proxy_mesh, building_mesh
import stage_ground

A = parse(script_args(), {'--area': 'market', '--json': '', '--out': ''})
CFG = registry()[A['--area']]
A['--json'] = A['--json'] or os.path.join(ROOT, CFG['json'])
A['--out'] = A['--out'] or os.path.join(ROOT, CFG['blend'])
J = json.load(open(A['--json']))
if CFG.get('kit') == 'house':
    import stage_house
    stage_house.build(A['--area'], CFG, J, A['--out'])
    raise SystemExit(0)
if J.get('version', 1) >= 2:   # v2 / v3 area files (lane ...) have their own builder
    import stage_bootstrap_v2
    stage_bootstrap_v2.build(A['--area'], CFG, J, A['--out'])
    raise SystemExit(0)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.unit_settings.system = 'METRIC'
sc.unit_settings.scale_length = 1.0
sc.unit_settings.length_unit = 'METERS'

# ---- collections
root = bpy.data.collections.new('market'); sc.collection.children.link(root)
COLL = {}
for n in ['05_ground', '10_buildings', '20_props', '21_coverline', '23_lamps', '30_strings', '40_npc', '50_tutorial', '90_reference']:
    c = bpy.data.collections.new(n); root.children.link(c); COLL[n] = c

wall = bpy.data.materials.new('wall'); wall.diffuse_color = (0.45, 0.45, 0.47, 1)
front = bpy.data.materials.new('front'); front.diffuse_color = (0.8, 0.15, 0.12, 1)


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


def color(o, key):
    o.color = COLORS[key]


def mkobj(name, me):
    return bpy.data.objects.new(name, me)


def pstr(v):   # JSON param -> custom prop value
    if isinstance(v, list) and v and isinstance(v[0], str):
        return ' '.join(v)
    return v


def params(it, always=()):
    p = {k: pstr(v) for k, v in (it.get('p') or {}).items()}
    for k, v in always:
        p.setdefault(k, v)
    return p


# ---- buildings
FRONT_ROT = {'S': 0, 'E': 90, 'N': 180, 'W': -90}
for b in J['buildings']:
    w, d = b['x1'] - b['x0'], b['z1'] - b['z0']
    rot = FRONT_ROT[b['front']]
    if rot in (90, -90):
        w, d = d, w
    me = building_mesh('px.' + b['id'], w, d, b['h'], front, wall)
    o = mkobj(b['id'], me)
    place(o, (b['x0'] + b['x1']) / 2, 0, (b['z0'] + b['z1']) / 2, rot, '10_buildings'); color(o, 'building')
    setprops(o, {'type': 'building', 'u0': b.get('u0', 0.0), 'len': b.get('len', 0.0), 'pipes': b.get('pipes', []),
                 'style_json': json.dumps(b.get('style', {}), separators=(',', ':'), sort_keys=True),
                 'shops_json': json.dumps(b.get('shops', []), separators=(',', ':')),
                 'extra_json': json.dumps(b.get('extra', {}), separators=(',', ':'), sort_keys=True)})


# ---- props
def make_prop(it, coll, parent=None):
    t = it['type']
    p = it.get('p') or {}
    always = [('w', 2.4)] if t == 'stall' else [('s', 0.6)] if t == 'crate' else []
    if t == 'cluster':
        col = it.get('col')
        if not col:   # union of the parts' bounding boxes in the cluster frame (no collider: still gives a handle to move)
            xs = [q['x'] - it['x'] for q in it['parts']]; zs = [q['z'] - it['z'] for q in it['parts']]
            col = [min(xs) - 0.3, max(xs) + 0.3, min(zs) - 0.3, max(zs) + 0.3, 1.0]
        me = proxy_mesh('cluster', p, col=col, unique=it['id'])
        o = mkobj(it['id'], me); o.display_type = 'WIRE'
    else:
        o = mkobj(it['id'] if parent is None else '%s.%s' % (parent['id'], it['type']), proxy_mesh(t, {**dict(always), **p}))
    place(o, it['x'], it.get('y', 0), it['z'], it.get('ry', 0), coll)
    color(o, 'cover' if it.get('cover') else t)
    d = {'type': t, **params(it, always)}
    if 'col' in it:
        if it['col'] is False:
            d['col'] = 0
        else:
            d['col'] = it['col']
    if it.get('cover'):
        d['cover'] = True
    setprops(o, d)
    return o


for it in J['props']:
    coll = '21_coverline' if it.get('cover') else '20_props'
    o = make_prop(it, coll)
    if it['type'] == 'cluster':
        bpy.context.view_layer.update()
        for k, q in enumerate(it['parts']):
            c = make_prop({**q, 'id': '%s.part%d' % (it['id'], k + 1)}, coll)
            c.name = '%s.%s%d' % (it['id'], q['type'], k + 1)
            c.parent = o
            c.matrix_world = Matrix.Translation(to_bl(q['x'], q.get('y', 0), q['z'])) @ Matrix.Rotation(math.radians(q.get('ry', 0)), 4, 'Z')

# ---- lamps
for l in J['lamps']:
    o = mkobj(l['id'], proxy_mesh('lamp', {}))
    place(o, l['x'], 0, l['z'], 0, '23_lamps'); color(o, 'lamp')
    setprops(o, {'type': 'lamp', **params(l)})


# ---- strings and the drunk's path: curves
def curve(name, pts, coll, cyclic=False):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'
    sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
    for pt, (x, y, z) in zip(sp.points, pts):
        pt.co = (x, y, z, 1)
    sp.use_cyclic_u = cyclic
    cu.bevel_depth = 0.0
    o = mkobj(name, cu); COLL[coll].objects.link(o); o.color = COLORS['lamp']
    return o


for s in J['strings']:
    a, b = s['a'], s['b']
    o = curve(s['id'], [to_bl(*a), to_bl(*b)], '30_strings')
    setprops(o, {'type': s['type'], **params(s)})

# ---- npc + tutorial
n = J['npc']
o = mkobj('npc.tut_start', proxy_mesh('npcStart', {})); place(o, n['tutStart']['x'], 0, n['tutStart']['z'], n['tutStart']['yaw'] - 180, '40_npc'); color(o, 'npcStart'); setprops(o, {'type': 'npcStart'})
o = mkobj('npc.drunk_post', proxy_mesh('npcPost', {})); place(o, n['drunkPost']['x'], 0, n['drunkPost']['z'], n['drunkPost']['h'], '40_npc'); color(o, 'npcPost'); setprops(o, {'type': 'npcPost'})
dw = n['drunkWander']
o = curve('path.drunk_wander', [to_bl(x, 0, z) for x, z in dw['pts']], '40_npc', cyclic=True)
setprops(o, {'type': 'path', 'speed': dw['speed'], 'pause': dw['pause']})
T = J['tutorial']
bw = T['barrow']
o = mkobj('tut.barrow', proxy_mesh('barrow', {})); place(o, bw['x'], 0, bw['z'], bw.get('ry', 0), '50_tutorial'); color(o, 'barrow'); setprops(o, {'type': 'barrow', 'col': bw['col']})
# (tut.barrel lives in stage/alley.blend since the alley step)

for g in J.get('ground', []):   # phase 2: ground planes, aprons, fields, ruts and trails (the file stays version 1)
    stage_ground.add_ground(COLL, g)


# ---- reference (hide_select, ignored by the export)
def ref(name, x0, z0, x1, z1, h=0.02):
    from stage_proxy import M
    m = M(); m.box(x0, x1, -z1, -z0, 0, h)
    me = bpy.data.meshes.new('px.' + name); me.from_pydata(m.v, [], m.f); me.update()
    o = mkobj(name, me); o.display_type = 'WIRE'; o.hide_select = True; o.color = (0.4, 0.4, 0.4, 1)
    COLL['90_reference'].objects.link(o)
    return o


B = J['bounds']
ref('ref.ground', B['x0'], B['z0'], B['x1'], B['z1'], 0.0)
ref('ref.road', B['x1'], B['z0'], -21.3, B['z1'])
ref('ref.alley', -57, B['z1'], -53, -30)
ref('ref.corridor', B['x0'], -56.5, B['x1'], B['z1'], 0.02)
ref('ref.bounds', B['x0'], B['z0'], B['x1'], B['z1'], 14.0)

# ---- embedded run script
txt = bpy.data.texts.new('stage_export_run.py')
txt.write("import bpy, runpy\nrunpy.run_path(bpy.path.abspath('//../tools/stage_export.py'), run_name='__main__')\n")

# ---- viewport: top view, colour by object (best effort; no UI in headless)
for scr in bpy.data.screens:
    for area in scr.areas:
        if area.type == 'VIEW_3D':
            for sp in area.spaces:
                if sp.type == 'VIEW_3D':
                    sp.shading.type = 'SOLID'; sp.shading.color_type = 'OBJECT'
                    sp.region_3d.view_perspective = 'ORTHO'
                    sp.region_3d.view_rotation = (1, 0, 0, 0)
                    sp.region_3d.view_location = (-53, 66, 0); sp.region_3d.view_distance = 60

os.makedirs(os.path.dirname(A['--out']), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=A['--out'], compress=False)
print('stage_bootstrap: wrote', A['--out'], 'objects', len(bpy.data.objects))
