"""stage/house.blend <-> src/stage/house.json (phase 3, interiors). bpy side: the builder (JSON -> .blend) and the exporter (.blend -> JSON dict, written by stage_export.py).

What the file shows (Blender X = three x, Blender Y = -three z, Blender Z = three y; 1 BU = 1 m; `7` for the top view):
  10_shell_ground / 10_shell_first   REFERENCE, never exported: the walls (with the door and window openings), the staircases, the doors, the room names of the shell the game builds in code.
  20_furniture   fur.<name>   one Empty per placed piece (an instance of the REAL model: 99_models/mdl.<kind>, the GLB fitted and turned the way models.js does it) + an orange wire box of its
                              colliders. Move it with G (a piece with a code-built collider group takes its boxes, hit boxes and dressing along). Not editable: rotation (the colliders do not turn), the floor (y), the fixed
                              pieces (fireplaces, range: part of the walls). A piece with `back` (wall snap) only moves along the wall.
  25_hides       hid.<name>   green arrow = the hiding spot (x, z, yaw), its child `.exit` = where the player comes out; parented to the furniture, so they follow it.
  30_spots       spot.stocking, spot.treePresent   the stocking on the nursery chimney breast and the present under the tree.
  40_lights      lit.<role>   the ten room lights (position, custom props color / i / dist; the two shadow lights are fixed).
  90_reference   ref.nav.*    the walking graph of Emily (the nodes tied to a piece follow it; the rest is code), ref.room.*.
"""
import json, math, os, sys
import bpy
from mathutils import Matrix, Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage_common import ROOT, to_bl, from_bl, refs
from stage_proxy import M

T_FUR, T_HIDE, T_EXIT, T_LIGHT, T_SPOT, T_COL = 'house.furniture', 'house.hide', 'house.exit', 'house.light', 'house.spot', 'house.col'
COLORS = {'fur': (0.65, 0.45, 0.25, 1), 'hide': (0.2, 0.8, 0.3, 1), 'light': (1.0, 0.85, 0.2, 1), 'spot': (0.9, 0.3, 0.5, 1), 'col': (1.0, 0.5, 0.1, 1), 'shell': (0.45, 0.45, 0.5, 1), 'nav': (0.3, 0.6, 1.0, 1)}
CACHE = os.path.join(ROOT, 'stage', 'cache')
GLB_DIR = os.path.join(CACHE, 'house_glb')
CACHE_BLEND = os.path.join(CACHE, 'house_models.blend')   # the local display-mesh cache house.blend links (npm run stage:models)


def ref_data():
    with open(os.path.join(ROOT, 'tools', 'house_ref.json')) as f:
        return json.load(f)


def _mesh(name, m, edges=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata(m.v, edges or [], m.f); me.update()
    return me


def _box_bl(m, x0, x1, y0, y1, z0, z1):
    """a box given in three coordinates (x, y up, z south)"""
    m.box(x0, x1, -z1, -z0, y0, y1)


def snap(it, sizes):
    """display position of an item: the free axes from the data, the wall-snapped axis derived exactly like models.js place() (wall +- half the fitted size along that axis)"""
    x, y, z = it.get('x'), it.get('y'), it.get('z')
    b = it.get('back')
    if b and it.get('model'):
        s = sizes[it['kind']]
        if b[0] == 'x':
            x = b[1] + (s[0] / 2 if it['face'] == '+x' else -s[0] / 2)
        else:
            z = b[1] + (s[2] / 2 if it['face'] == '+z' else -s[2] / 2)
    return x if x is not None else 0.0, y or 0.0, z if z is not None else 0.0


# ------------------------------------------------------------------------------------------------ builder
def import_kind(kind, suffix=''):
    """the fitted GLB of one kind (made by tools/stage_models.cjs) as a collection mdl.<kind><suffix>: the meshes baked to world space at the origin, hide_select. Returns the (unlinked) collection."""
    path = os.path.join(GLB_DIR, kind + '.glb')
    if not os.path.exists(path):
        raise SystemExit('stage_house: %s is missing (run: npm run stage:models)' % path)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    c = bpy.data.collections.new('mdl.' + kind + suffix)
    for o in new:
        if o.type == 'MESH':
            mw = o.matrix_world.copy(); o.parent = None; o.matrix_basis = Matrix.Identity(4); o.data.transform(mw)
            for uc in list(o.users_collection):
                uc.objects.unlink(o)
            o.name = 'mdl.%s.%s' % (kind, o.name.split('.', 1)[-1]); c.objects.link(o)
            o.hide_select = True
    for o in new:
        if o.type != 'MESH' and o.name in bpy.data.objects:
            bpy.data.objects.remove(o, do_unlink=True)
    return c


def import_models(root, REF):
    """99_models (excluded from the view): per kind a LOCAL collection mdl.<kind> with a placeholder box (the bounds of the model, shown as a wire box) and, linked into it, the real meshes mdl.<kind>.mesh of the
    local cache stage/cache/house_models.blend (npm run stage:models). A link is only a path: house.blend never embeds the meshes, and without the cache only the boxes show. The cache GLBs are needed to BUILD."""
    coll = bpy.data.collections.new('99_models'); root.children.link(coll)
    out = {}
    cache = os.path.exists(CACHE_BLEND)
    if not cache:
        raise SystemExit('stage_house: %s is missing (run: npm run stage:models)' % CACHE_BLEND)
    with bpy.data.libraries.load(CACHE_BLEND, link=True, relative=False) as (src, dst):
        dst.collections = [n for n in src.collections if n.startswith('mdl.') and n.endswith('.mesh')]
    meshes = {c.name[4:-5]: c for c in dst.collections}
    for kind in sorted(REF['sizes']):
        lc = meshes.get(kind)
        if lc is None:
            raise SystemExit('stage_house: kind %s is missing in %s (run: npm run stage:models)' % (kind, CACHE_BLEND))
        pts = [o.matrix_world @ Vector(c) for o in lc.objects for c in o.bound_box]
        lo = [min(p[i] for p in pts) for i in range(3)]; hi = [max(p[i] for p in pts) for i in range(3)]
        c = bpy.data.collections.new('mdl.' + kind); coll.children.link(c)
        m = M(); m.box(lo[0], hi[0], lo[1], hi[1], lo[2], hi[2])
        o = bpy.data.objects.new('mdl.%s.box' % kind, _mesh('px.mdl.' + kind, m)); o.display_type = 'WIRE'; o.hide_select = True; o.color = COLORS['fur']
        c.objects.link(o)
        c.children.link(lc)
        out[kind] = c
    return coll, out


def build(area, cfg, J, out):
    REF, R = ref_data(), refs()['house']
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system = 'METRIC'; sc.unit_settings.scale_length = 1.0; sc.unit_settings.length_unit = 'METERS'
    root = bpy.data.collections.new('house'); sc.collection.children.link(root)
    COLL = {}
    for n in ['10_shell_ground', '10_shell_first', '20_furniture', '25_hides', '30_spots', '40_lights', '90_reference']:
        c = bpy.data.collections.new(n); root.children.link(c); COLL[n] = c
    models, MDL = import_models(root, REF)
    S = R['shell']; FL2, TW = S['FL2'], 0.14

    def setprops(o, d):
        for k, v in d.items():
            o[k] = int(v) if isinstance(v, bool) else v

    def adopt(o, parent):
        """parent without moving (the world pose stays)"""
        bpy.context.view_layer.update()
        o.parent = parent; o.matrix_parent_inverse = parent.matrix_world.inverted()

    # ---- the shell (reference, wire)
    def wall_pieces(w):
        """the solid runs of one wall (three coords x0 x1 z0 z1 y0 y1), the openings cut out like level.js wallX / wallZ"""
        y0 = FL2 if w['fl'] else 0.0
        cuts = [[w['a'], w['a']]] + [[o[0], o[1]] for o in w['openings']] + [[w['b'], w['b']]]
        res = []

        def put(a, b, ya, yb):
            res.append((a, b, w['pos'] - TW / 2, w['pos'] + TW / 2, ya, yb) if w['ax'] == 'x' else (w['pos'] - TW / 2, w['pos'] + TW / 2, a, b, ya, yb))
        for i in range(len(cuts) - 1):
            a, b = cuts[i][1], cuts[i + 1][0]
            if b - a > 0.01:
                put(a, b, y0, y0 + FL2)
        for a, b, yb, yt in w['openings']:
            if yb > 0.01:
                put(a, b, y0, y0 + yb)
            if yt < FL2 - 0.01:
                put(a, b, y0 + yt, y0 + FL2)
        return res

    def wirebox(name, coll, m, color, show_name=False):
        o = bpy.data.objects.new(name, _mesh('px.' + name, m)); o.display_type = 'WIRE'; o.hide_select = True; o.color = color
        coll.objects.link(o); o.show_name = show_name
        return o
    for fl, cn in ((0, '10_shell_ground'), (1, '10_shell_first')):
        m = M()
        for w in REF['walls']:
            if w['fl'] == fl:
                for p in wall_pieces(w):
                    m.box(p[0], p[1], -p[3], -p[2], p[4], p[5])
        for d in S['DOOR_DEFS']:
            if d['fl'] == fl:
                y0 = FL2 if fl else 0.0
                (m.box(d['pos'] - 0.04, d['pos'] + 0.04, -d['b'], -d['a'], y0, y0 + 2.2) if d['ax'] == 'z' else m.box(d['a'], d['b'], -(d['pos'] + 0.04), -(d['pos'] - 0.04), y0, y0 + 2.2))
        wirebox('ref.shell.' + ('first' if fl else 'ground'), COLL[cn], m, COLORS['shell'])
        floor = M(); y = FL2 if fl else 0.0; floor.box(0, S['HW'], -S['D'], 0, y - 0.02, y)   # the floor plate outline
        wirebox('ref.floor.' + ('first' if fl else 'ground'), COLL[cn], floor, (0.3, 0.3, 0.3, 1))
    for st in S['STAIRS']:
        me = bpy.data.meshes.new('px.ref.stair.' + st['name'])
        x0, x1, z0, z1 = st['x0'], st['x1'], st['z0'], st['z1']
        V = [to_bl(x0, 0, z0), to_bl(x1, 0, z0), to_bl(x0, 0, z1), to_bl(x1, 0, z1), to_bl(x0, FL2, z1), to_bl(x1, FL2, z1)]
        me.from_pydata(V, [], [(0, 1, 3, 2), (2, 3, 5, 4), (0, 1, 5, 4), (0, 2, 4), (1, 5, 3)]); me.update()
        o = bpy.data.objects.new('ref.stair.' + st['name'], me); o.display_type = 'WIRE'; o.hide_select = True; o.color = COLORS['shell']; COLL['10_shell_ground'].objects.link(o)
    for name, r in S['ROOMS'].items():
        o = bpy.data.objects.new('ref.room.' + name, None); o.empty_display_type = 'PLAIN_AXES'; o.empty_display_size = 0.2
        o.location = to_bl((r['x0'] + r['x1']) / 2, FL2 * r['fl'], (r['z0'] + r['z1']) / 2); o.show_name = True; o.hide_select = True
        COLL['10_shell_first' if r['fl'] else '10_shell_ground'].objects.link(o)

    # ---- furniture
    FUR = {}
    for it in J['furniture']:
        x, y, z = snap(it, REF['sizes'])
        o = bpy.data.objects.new(it['id'], None)
        o.location = to_bl(x, y, z)
        if it.get('model'):
            o.empty_display_type = 'PLAIN_AXES'; o.empty_display_size = 0.12
            o.instance_type = 'COLLECTION'; o.instance_collection = MDL[it['kind']]
        else:
            o.empty_display_type = 'CUBE'; o.empty_display_size = 0.3   # built by level.js only: the collider boxes show it
        o.color = COLORS['fur']
        COLL['20_furniture'].objects.link(o)
        d = {'type': T_FUR, 'kind': it['kind'], 'cast': bool(it.get('cast'))}
        if it.get('model'):
            d.update({'model': it['model'], 'front': it['front'], 'face': it['face'], 'fit_axis': it['fit'][0], 'fit_size': float(it['fit'][1])})
        if it.get('back'):
            d.update({'back_axis': it['back'][0], 'back_wall': float(it['back'][1])})
        if it.get('col'):
            d['col'] = [float(v) for b in it['col'] for v in b]
        if it['id'] in R['fixed']:
            d['fixed'] = 1
        setprops(o, d)
        FUR[it['id']] = o
    bpy.context.view_layer.update()
    for fid, cols in REF['own'].items():   # the colliders of the code-built group at its legacy position (wire, a child of the item)
        o = FUR.get(fid)
        if o is None:
            continue
        m = M(); P = o.location
        for c in cols:
            m.box(c[0] - P.x, c[1] - P.x, -c[3] - P.y, -c[2] - P.y, c[4] - P.z, c[5] - P.z)
        w = bpy.data.objects.new(fid + '.col', _mesh('px.' + fid + '.col', m)); w.display_type = 'WIRE'; w.color = COLORS['col']; w.hide_select = True
        COLL['20_furniture'].objects.link(w); w.parent = o; setprops(w, {'type': T_COL})

    # ---- hides, spots, lights
    for h in J['hides']:
        o = bpy.data.objects.new(h['id'], None); o.empty_display_type = 'SINGLE_ARROW'; o.empty_display_size = 0.5; o.color = COLORS['hide']
        o.location = to_bl(h['x'], h['y'], h['z']); o.rotation_euler = (0, 0, math.radians(h['yaw'])); COLL['25_hides'].objects.link(o)
        setprops(o, {'type': T_HIDE, 'fur': h.get('fur') or ''})
        e = bpy.data.objects.new(h['id'] + '.exit', None); e.empty_display_type = 'PLAIN_AXES'; e.empty_display_size = 0.25; e.color = COLORS['hide']
        e.location = to_bl(h['exit']['x'], h['y'], h['exit']['z']); COLL['25_hides'].objects.link(e); setprops(e, {'type': T_EXIT})
        if h.get('fur') and h['fur'] in FUR:
            adopt(o, FUR[h['fur']])
        adopt(e, o)
    for k, sp in J['spots'].items():
        o = bpy.data.objects.new('spot.' + k, None); o.empty_display_type = 'CUBE'; o.empty_display_size = 0.12; o.color = COLORS['spot']
        o.location = to_bl(sp['x'], sp.get('y', 0.0), sp['z']); COLL['30_spots'].objects.link(o)
        setprops(o, {'type': T_SPOT, **({'scale': float(sp['scale'])} if 'scale' in sp else {})})
        if k == 'treePresent' and 'fur.tree' in FUR:
            adopt(o, FUR['fur.tree'])
    LIGHT_PARENT = {'lit.tree': 'fur.tree', 'lit.dining': 'fur.diningtable', 'lit.study': 'fur.desk', 'lit.nursery': 'fur.nightstand'}
    for l in J['lights']:
        o = bpy.data.objects.new(l['id'], None); o.empty_display_type = 'SPHERE'; o.empty_display_size = 0.12; o.color = COLORS['light']
        o.location = to_bl(l['x'], l['y'], l['z']); COLL['40_lights'].objects.link(o)
        setprops(o, {'type': T_LIGHT, 'color': l['color'], 'i': float(l['i']), 'dist': float(l['dist']), 'shadow': bool(l['shadow'])})
        if l['id'] in LIGHT_PARENT and LIGHT_PARENT[l['id']] in FUR:
            adopt(o, FUR[LIGHT_PARENT[l['id']]])

    # ---- reference: Emily's walking graph (the nodes tied to a piece follow it)
    nodes = {}
    for name, x, z, f in refs_nav():
        o = bpy.data.objects.new('ref.nav.' + name, None); o.empty_display_type = 'PLAIN_AXES'; o.empty_display_size = 0.1; o.color = COLORS['nav']; o.hide_select = True
        o.location = to_bl(x, FL2 * f, z); COLL['90_reference'].objects.link(o); nodes[name] = o
    m = M(); idx = {}
    for name, o in nodes.items():
        idx[name] = len(m.v); m.v.append(tuple(o.location))
    ed = [(idx[a], idx[b]) for a, b in refs_edges()]
    ew = bpy.data.objects.new('ref.nav.edges', _mesh('px.ref.nav.edges', m, ed)); ew.display_type = 'WIRE'; ew.color = COLORS['nav']; ew.hide_select = True; COLL['90_reference'].objects.link(ew)
    for n, t in R['navTied'].items():
        par = FUR.get(t['fur']) if 'fur' in t else bpy.data.objects.get('spot.' + t['spot'])
        if par is not None:
            adopt(nodes[n], par)

    # ---- the embedded run script, the models excluded from the view, the top view
    txt = bpy.data.texts.new('stage_export_run.py')
    txt.write("import bpy, runpy\nrunpy.run_path(bpy.path.abspath('//../tools/stage_export.py'), run_name='__main__')\n")
    for lc in bpy.context.view_layer.layer_collection.children['house'].children:
        if lc.name == '99_models':
            lc.exclude = True
    for scr in bpy.data.screens:
        for ar in scr.areas:
            if ar.type == 'VIEW_3D':
                for sp in ar.spaces:
                    if sp.type == 'VIEW_3D':
                        sp.shading.type = 'SOLID'; sp.shading.color_type = 'OBJECT'
                        sp.region_3d.view_perspective = 'ORTHO'; sp.region_3d.view_rotation = (1, 0, 0, 0)
                        sp.region_3d.view_location = (5.5, -5.5, 0); sp.region_3d.view_distance = 22
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=out, compress=True)
    print('stage_house: wrote', out, 'objects', len(bpy.data.objects), 'models', len(MDL))


def refs_nav():
    return _nav()[0]


def refs_edges():
    return _nav()[1]


def _nav():
    d = refs()['house']
    return d['nav']['nodes'], d['nav']['edges']


# ------------------------------------------------------------------------------------------------ exporter
def export_house(name, cfg, err, warn):
    REF, R = ref_data(), refs()['house']
    leg = {f['id']: f for f in R['legacy']['furniture']}
    legh = {h['id']: h for h in R['legacy']['hides']}
    J = {'version': 3, 'area': 'house', 'source': {'blend': cfg['blend'], 'sha256': ''}, 'bounds': cfg['bounds'], 'furniture': [], 'hides': [], 'lights': [], 'spots': {}}
    EDIT = ('20_furniture', '25_hides', '30_spots', '40_lights')
    objs = [o for o in bpy.data.objects if any(c.name in EDIT for c in o.users_collection)]

    def world(o):
        mw = o.matrix_world
        x, y, z = from_bl(mw.translation)
        return x, y, z, math.degrees(mw.to_euler('XYZ').z), mw
    for o in sorted(objs, key=lambda o: o.name):
        t = o.get('type')
        if t is None:
            warn('%s: no type property, ignored' % o.name)
            continue
        if t in (T_COL, T_EXIT):
            continue
        x, y, z, rz, mw = world(o)
        if t == T_FUR:
            if not o.name.startswith('fur.'):
                err('%s: furniture objects are named fur.<name>' % o.name); continue
            e = mw.to_euler('XYZ')
            if abs(math.degrees(e.x)) > 0.01 or abs(math.degrees(e.y)) > 0.01 or abs(rz) > 0.01:
                err('%s: rotation must be 0 (turning furniture is not editable: its colliders and fallback boxes do not turn; change the custom property face for a NEW piece instead)' % o.name)
            sc = mw.to_scale()
            if max(abs(sc.x - 1), abs(sc.y - 1), abs(sc.z - 1)) > 1e-4:
                err('%s: scale must be 1 (the size comes from fit_axis / fit_size)' % o.name)
            it = {'id': o.name, 'kind': str(o.get('kind', '')), 'model': str(o['model']) if 'model' in o.keys() else None, 'x': x, 'y': y, 'z': z, 'cast': bool(o.get('cast', 0))}
            if it['model']:
                it['front'] = str(o['front']); it['face'] = str(o['face']); it['fit'] = [str(o['fit_axis']), float(o['fit_size'])]
            else:
                it['front'] = it['face'] = it['fit'] = None
            it['back'] = [str(o['back_axis']), float(o['back_wall'])] if 'back_axis' in o.keys() else None
            if it['back'] and it['model']:   # the wall-snapped axis is derived by the game: not stored
                ax = it['back'][0]
                s = REF['sizes'].get(it['kind'])
                if s:
                    want = it['back'][1] + ((s[0] if ax == 'x' else s[2]) / 2 * (1 if it['face'] == ('+x' if ax == 'x' else '+z') else -1))
                    got = x if ax == 'x' else z
                    if abs(got - want) > 0.01:
                        warn('%s: the %s axis is snapped against the wall (%.3f): your move along it is ignored' % (o.name, ax, want))
                it[ax] = None
            if 'col' in o.keys():
                v = [float(a) for a in o['col']]
                if len(v) % 7:
                    err('%s: col needs 7 numbers per box (x0 x1 z0 z1 y0 y1 crouchPass, in the item frame)' % o.name)
                else:
                    it['col'] = [v[i:i + 7] for i in range(0, len(v), 7)]
            if it['model'] and it['kind'] and it['kind'] not in REF['sizes']:
                err('%s: kind "%s" has no model collection (known: %s)' % (o.name, it['kind'], ', '.join(sorted(REF['sizes']))))
            J['furniture'].append(it)
        elif t == T_HIDE:
            e = [c for c in o.children if c.get('type') == T_EXIT]
            if len(e) != 1:
                err('%s: needs exactly one child exit Empty' % o.name); continue
            ex, ey, ez, _, _ = world(e[0])
            J['hides'].append({'id': o.name, 'fur': str(o.get('fur', '')) or None, 'x': x, 'z': z, 'y': y, 'yaw': rz, 'exit': {'x': ex, 'z': ez}})
        elif t == T_LIGHT:
            col = str(o.get('color', '#ffffff'))
            if not (col.startswith('#') and len(col) == 7):
                err('%s: color must be like #ffb060' % o.name); continue
            J['lights'].append({'id': o.name, 'x': x, 'y': y, 'z': z, 'color': col.lower(), 'i': float(o.get('i', 1)), 'dist': float(o.get('dist', 5)), 'shadow': bool(o.get('shadow', 0))})
        elif t == T_SPOT:
            k = o.name[5:]
            J['spots'][k] = {'x': x, 'z': z, **({'y': y, 'scale': float(o.get('scale', 1))} if k == 'stocking' else {})}
        else:
            err('%s: no exporter for type %s' % (o.name, t))
    # checks the node side repeats (tools/stage_check.mjs / stage_lint.mjs run houserules.js checkHouse): the ones worth saying at export time
    ids = {f['id'] for f in J['furniture']}
    for fid in R['owned']:
        if fid not in ids:
            err('%s is missing: level.js builds colliders, hit boxes and dressing for it (it cannot be deleted)' % fid)
    for fid in R['fixed']:
        if fid.startswith('fur.'):
            it = next((f for f in J['furniture'] if f['id'] == fid), None)
            lg = leg[fid]
            if it is None:
                err('%s is missing' % fid)
            else:
                for k in ('x', 'z'):
                    if it[k] is not None and lg[k] is not None and abs(it[k] - lg[k]) > 0.005:
                        err('%s: moved along %s; it is part of the shell (chimney breast, opening, embers) and fixed' % (fid, k))
    for f in J['furniture']:
        lg = leg.get(f['id'])
        if lg and abs(f['y'] - lg['y']) > 0.005:
            err('%s: y %.3f differs from %.3f (floors are fixed)' % (f['id'], f['y'], lg['y']))
    for h in J['hides']:
        lg = legh.get(h['id'])
        if lg and abs(h['y'] - lg['y']) > 0.005:
            err('%s: y is fixed' % h['id'])
        if h['id'] == 'hid.curtain' and (abs(h['x'] - lg['x']) > 0.005 or abs(h['z'] - lg['z']) > 0.005):
            err('hid.curtain is fixed (its interaction mesh belongs to the bay window)')
    if len(J['lights']) != 10:
        err('exactly 10 lights are required (each PointLight is part of every shader program key); there are %d' % len(J['lights']))
    for k in ('stocking', 'treePresent'):
        if k not in J['spots']:
            err('spot.%s missing' % k)
    return J
