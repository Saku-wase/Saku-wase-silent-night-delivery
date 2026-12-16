"""Structures in the area .blend files (phase 4a of the structure plan): the buildings of the chunk kit (station, market, alley, road). The bpy side shared by the bootstrap, the migration
(stage_struct_add.py) and the exporter.

A BLOCK is a box object in the collection 10_buildings: its footprint and height are x0 x1 z0 z1 h (move it with G, resize it in edit mode or with S, turn it by quarter turns with R Z 90; the box
is the solid collider unless the custom property `col` is 0). A block carries FACADES, child panels named `fac.*` (custom property type = facade): one wall of the block with the options of the
game's facade builder as custom properties:
    face (N E S W: the block's wall it stands on, in the block's own frame), u0 (start along the wall from the corner), len, off (the wall plane's offset from the block face, m),
    brick (brick | dkbrick), seed, tone, fh (storey height), spacing (window spacing), lit, boards, chimneys, wet, doorW, driftY, pool, steps, skip (all | shops)
    and the lists as JSON text: doors_json [[u, "#rrggbb", lit]], shops_json [[u, w, sign idx 0..15, "#awning1", "#awning2", awning?]], shopfronts_json (market style), litList_json, wreaths_json,
    windows_json, bigDoors_json, detail_json {pipes, litUpper}, drift_json [[u, len, depth, height, y, offset from the wall]].
The panel is drawn as an elevation of what the game builds (storeys, windows lit / dark / boarded, doors, shop bands, chimneys, pipes: the child objects `<id>.d.*`, regenerated on every Run).
Decals sit on a facade: their `host` is the facade's name and the cards are children of the panel, so they follow the wall. Move the block, press Run: the game follows.
Axes: Blender X = three x, Blender Y = -three z, Blender Z = three y. The panel's origin is the wall plane at u = 0, v = 0 (local +X runs along u, local -Y is the outward normal, +Z up)."""
import json, math, os, sys
import bpy
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage_common import to_bl, from_bl, refs, chunk_of
from stage_proxy import COLORS, M

COLORS.update({'block': (0.45, 0.45, 0.5, 1), 'facade': (0.62, 0.42, 0.3, 1)})
DRAW_COLORS = {'dark': (0.1, 0.14, 0.2, 1), 'lit': (1.0, 0.85, 0.3, 1), 'boards': (0.4, 0.26, 0.12, 1), 'door': (0.42, 0.1, 0.1, 1), 'shop': (0.1, 0.5, 0.25, 1), 'glass': (0.35, 0.45, 0.6, 1), 'trim': (0.82, 0.82, 0.78, 1)}
SCALARS = {'brick': str, 'seed': int, 'tone': float, 'fh': float, 'spacing': float, 'lit': float, 'boards': float, 'chimneys': int, 'doorW': float, 'driftY': float, 'pool': float}
BOOLS = ('wet', 'steps')
JSONS = ('doors', 'shops', 'shopfronts', 'litList', 'wreaths', 'windows', 'bigDoors', 'detail', 'drift')
STRS = ('skip',)
FACE_KEYS = ('type', 'face', 'u0', 'len', 'off')
BLOCK_KEYS = ('type', 'chunk', 'col')


def S():
    return refs()['structures']


def facing_deg(nx, nz):
    return math.degrees(math.atan2(nx, nz))


# ------------------------------------------------------------------ the rules (python twins of src/structrules.js; parity-tested by tools/stage_check.mjs through refs.layouts)
def face_frame(b, f):
    """frame of a facade on its block: {ox, oz, nx, nz, len, faceLen} (structrules.js facadeFrame)"""
    nx, nz = S()['faceNormal'][f['face']]
    ux, uz = nz, -nx
    L = (b['x1'] - b['x0']) if nx == 0 else (b['z1'] - b['z0'])
    cx = (b['x0'] + b['x1']) / 2 if nx == 0 else (b['x1'] if nx > 0 else b['x0'])
    cz = (b['z0'] + b['z1']) / 2 if nz == 0 else (b['z1'] if nz > 0 else b['z0'])
    u0, off = f.get('u0', 0) or 0, f.get('off', 0) or 0
    return {'nx': nx, 'nz': nz, 'ox': cx - ux * L / 2 + ux * u0 + nx * off, 'oz': cz - uz * L / 2 + uz * u0 + nz * off, 'len': f['len'], 'faceLen': L}


def full_params(p):
    d = dict(S()['facadeP'])
    d.update(p or {})
    return d


def _hash(a, b):
    s = math.sin(a * 127.1 + b * 311.7) * 43758.5453
    return s - math.floor(s)


def r4(v):
    return math.floor(v * 1e4 + 0.5) / 1e4   # JS Math.round: half up


def facade_layout(p, ln, H):
    """structrules.js facadeLayout in python: storeys, courses, doors, windows, shops, chimneys, pipes"""
    p = full_params(p)
    fh, seed = p['fh'], p['seed']
    nf = max(1, int(math.floor((H - 0.8) / fh + 0.5)))
    n = max(1, int(math.floor((ln - 1.0) / p['spacing'])))
    step = ln / n
    fr = p['shopfronts'] or []
    if p['shopfronts']:
        doors = [[sh['u'], p['doorW'], 1 if sh.get('lit') else 0] for sh in fr]
        face_doors = [sh['u'] for sh in fr]
    else:
        doors = [[d[0], p['doorW'], d[2]] for d in (p['doors'] or [])]
        face_doors = [d[0] for d in (p['doors'] or [])]
    doors += [[d['u'], d['w'], 1 if d.get('lit') else 0, d['h']] for d in (p['bigDoors'] or [])]
    ranges = [[s['u'] - 0.95, s['u'] + 3.2] if s['side'] > 0 else [s['u'] - 3.2, s['u'] + 0.95] for s in fr]
    win = []
    for fl in range(nf):
        v = 1.0 if fl == 0 else fl * fh + 0.85
        wh = 1.5 if fl == 0 else 1.6
        for i in range(n):
            u = step * (i + 0.5)
            if fl == 0 and any(abs(d - u) < 1.35 for d in face_doors):
                continue
            if p['skip'] == 'all':
                continue
            if p['skip'] == 'shops' and fl == 0 and any(a < u < b for a, b in ranges):
                continue
            r = _hash(seed * 13.7 + i, fl * 3.1 + seed)
            lit = any(a == fl and b == i for a, b in p['litList']) if p['litList'] is not None else r < p['lit']
            boards = r > 0.82 and p['boards'] > 0 and _hash(i, seed) < p['boards']
            win.append([r4(u), r4(v), 0.95, wh, 'lit' if lit else 'boards' if boards else 'dark'])
    for w in (p['windows'] or []):
        win.append([r4(w[0]), r4(w[1]), r4(w[2]), r4(w[3]), 'lit' if w[4] else 'dark'])
    shops = [[r4(s[0] - s[1] / 2), r4(s[0] + s[1] / 2)] for s in (p['shops'] or [])]
    for s in fr:
        a = s['u'] - 0.85 if s['side'] > 0 else s['u'] - 3.15
        shops.append([r4(a), r4(a + 4.0)])
    chim = [r4(ln * (k + 0.5) / p['chimneys'] + (_hash(k, seed) - 0.5) * 1.5) for k in range(p['chimneys'] or 0)]
    return {'storeys': nf, 'courses': [r4((k + 1) * fh) for k in range(nf - 1)], 'doors': [[r4(x) for x in d] for d in doors], 'windows': win, 'shops': shops, 'chimneys': chim,
            'pipes': [r4(x) for x in ((p['detail'] or {}).get('pipes') or [])]}


def _fm(v):
    s = repr(math.floor(v * 1e4 + 0.5) / 1e4)
    if s.endswith('.0'):
        s = s[:-2]
    return '0' if s == '-0' else s


def layout_text(L):
    out = ['storeys %d' % L['storeys']]
    out += ['course ' + _fm(v) for v in L['courses']]
    out += ['door ' + ','.join(_fm(x) for x in d) for d in L['doors']]
    out += ['win ' + ','.join(_fm(x) for x in w[:4]) + ',' + w[4] for w in L['windows']]
    out += ['shop ' + ','.join(_fm(x) for x in s) for s in L['shops']]
    out += ['chim ' + _fm(c) for c in L['chimneys']]
    out += ['pipe ' + _fm(c) for c in L['pipes']]
    return '\n'.join(out)


# ------------------------------------------------------------------ meshes
def _mesh(name, m):
    me = bpy.data.meshes.get(name)
    if me is None:
        me = bpy.data.meshes.new(name)
    else:
        me.clear_geometry()
    me.from_pydata(m.v, [], m.f)
    me.update()
    return me


def _quad(m, u0, u1, v0, v1, y):
    b = len(m.v)
    m.v += [(u0, y, v0), (u1, y, v0), (u1, y, v1), (u0, y, v1)]
    m.f.append((b, b + 1, b + 2, b + 3))


def draw_meshes(p, ln, H):
    """{category: M}: the elevation drawing in the panel's local axes (x = u, -y = out, z = v)"""
    L = facade_layout(p, ln, H)
    pp = full_params(p)
    cats = {k: M() for k in DRAW_COLORS}
    y = -0.07
    for v in L['courses']:
        _quad(cats['trim'], 0, ln, v - 0.06, v + 0.06, y)
    for u, v, w, h, st in L['windows']:
        _quad(cats['dark' if st == 'dark' else st], u - w / 2, u + w / 2, v, v + h, y - 0.01)
    for d in L['doors']:
        u, w = d[0], d[1]
        h = d[3] if len(d) > 3 else 2.2
        _quad(cats['door'], u - w / 2, u + w / 2, 0.12, h, y - 0.01)
        if d[2]:
            _quad(cats['lit'], u - w / 2, u + w / 2, h + 0.02, h + 0.28, y - 0.01)
    for a, b in L['shops']:
        _quad(cats['shop'], a, b, 2.72 if b - a >= 3.9 else 2.85, 3.28 if b - a >= 3.9 else 3.2, y - 0.01)
    for s in (pp['shopfronts'] or []):
        wu = s['u'] + 0.85 if s['side'] > 0 else s['u'] - 3.05
        _quad(cats['glass'], wu, wu + 2.2, 0.62, 2.28, y - 0.01)
    for u in L['chimneys']:
        _quad(cats['trim'], u - 0.5, u + 0.5, H + 0.4, H + 3.2, y)
    for u in L['pipes']:
        _quad(cats['trim'], u - 0.05, u + 0.05, 0.1, H - 0.7, y)
    return cats


def panel_mesh(name, ln, H):
    m = M()
    m.box(0.0, ln, -0.05, 0.0, 0.0, H)
    return _mesh('px.' + name, m)


def block_mesh(name, w, d, h):
    m = M()
    m.box(-w / 2, w / 2, -d / 2, d / 2, 0.0, h)
    return _mesh('px.' + name, m)


# ------------------------------------------------------------------ objects
def _setprops(o, d):
    for k, v in d.items():
        if isinstance(v, bool):
            o[k] = int(v)
        elif v is None:
            continue
        else:
            o[k] = v


def _put_params(o, p):
    for k, v in p.items():
        if k in SCALARS:
            o[k] = v
        elif k in BOOLS:
            o[k] = int(bool(v))
        elif k in STRS:
            o[k] = v
        elif k in JSONS:
            o[k + '_json'] = json.dumps(v, separators=(',', ':'), ensure_ascii=False)
        else:
            raise ValueError('unknown facade parameter ' + k)


def set_world(o, mw):
    """give a (parented) object a world matrix: the local basis is solved against its parent and the parent inverse"""
    if o.parent is not None:
        P = o.parent.matrix_world @ o.matrix_parent_inverse
        o.matrix_basis = P.inverted() @ mw
    else:
        o.matrix_basis = mw


def panel_world(fr):
    x, y, z = to_bl(fr['ox'], 0.0, fr['oz'])
    return Matrix.Translation(Vector((x, y, z))) @ Matrix.Rotation(math.radians(facing_deg(fr['nx'], fr['nz'])), 4, 'Z')


def _draw_objects(panel, p, ln, H, coll):
    cats = draw_meshes(p, ln, H)
    for k, m in cats.items():
        name = '%s.d.%s' % (panel.name, k)
        o = bpy.data.objects.get(name)
        if not m.v:
            if o is not None:
                bpy.data.objects.remove(o, do_unlink=True)
            continue
        me = _mesh('px.' + name, m)
        if o is None:
            o = bpy.data.objects.new(name, me)
            o.color = DRAW_COLORS[k]
            o.hide_select = True
            o['type'] = 'draw'
            coll.objects.link(o)
            o.parent = panel
        else:
            o.data = me


def add_block(colls, b):
    """one block item of the JSON ({id, type, x0.., h, chunk, col?, facades}) -> the box object (collection 10_buildings) with its facade panels as children"""
    coll = colls['10_buildings']
    w, d = b['x1'] - b['x0'], b['z1'] - b['z0']
    o = bpy.data.objects.new(b['id'], block_mesh(b['id'], w, d, b['h']))
    o.location = to_bl((b['x0'] + b['x1']) / 2, 0.0, (b['z0'] + b['z1']) / 2)
    o.color = COLORS['block']
    o.show_wire = True
    coll.objects.link(o)
    props = {'type': 'block'}
    if b.get('chunk'):
        props['chunk'] = b['chunk']
    if b.get('col') is False:
        props['col'] = 0
    _setprops(o, props)
    bpy.context.view_layer.update()
    for f in b.get('facades', []):
        add_facade(coll, o, b, f)
    return o


def add_facade(coll, blk, b, f):
    fr = face_frame(b, f)
    H = b['h']
    o = bpy.data.objects.new(f['id'], panel_mesh(f['id'], f['len'], H))
    p = f.get('p') or {}
    o.color = (0.3, 0.25, 0.22, 1) if p.get('brick') == 'dkbrick' else COLORS['facade']
    coll.objects.link(o)
    o.parent = blk
    o.matrix_parent_inverse = blk.matrix_world.inverted()
    set_world(o, panel_world(fr))
    props = {'type': 'facade', 'face': f['face'], 'u0': float(f.get('u0', 0) or 0), 'len': float(f['len']), 'off': float(f.get('off', 0) or 0)}
    _setprops(o, props)
    _put_params(o, p)
    _draw_objects(o, p, f['len'], H, coll)
    bpy.context.view_layer.update()
    return o


def block_objects(objs=None):
    return [o for o in (objs if objs is not None else bpy.data.objects) if o.get('type') == 'block']


def facade_objects(objs=None):
    return [o for o in (objs if objs is not None else bpy.data.objects) if o.get('type') == 'facade']


# ------------------------------------------------------------------ export
def aabb(o, err=None):
    """(x0, x1, z0, z1, h) of a block object in three axes from its world vertices (any quarter turn, any scale)"""
    if o.mode == 'EDIT':
        o.update_from_editmode()
    mw = o.matrix_world
    e = mw.to_euler('XYZ')
    if err is not None:
        if abs(math.degrees(e.x)) > 0.01 or abs(math.degrees(e.y)) > 0.01:
            err('%s: block rotation X/Y must be 0 (a building stands upright)' % o.name)
        rz = math.degrees(e.z)
        if abs(rz - 90 * round(rz / 90.0)) > 0.01:
            err('%s: block rotation must be a multiple of 90 degrees (now %.3f); resize the box instead' % (o.name, rz))
    ws = [mw @ v.co for v in o.data.vertices]
    xs = [v.x for v in ws]
    ys = [v.y for v in ws]
    zs = [v.z for v in ws]
    if err is not None and abs(min(zs)) > 0.01:
        err('%s: a block stands on the ground (its lowest point is at z %.3f)' % (o.name, min(zs)))
    return round(min(xs), 4), round(max(xs), 4), round(-max(ys), 4), round(-min(ys), 4), round(max(zs), 4)


def world_face(o, letter):
    """the facade's face letter in the world: the block's quarter turn applied to the local letter (o = the block object)"""
    nx, nz = S()['faceNormal'][letter]
    th = o.matrix_world.to_euler('XYZ').z
    c, s = math.cos(th), math.sin(th)
    wx, wz = nx * c + nz * s, nz * c - nx * s
    for k, (a, b) in S()['faceNormal'].items():
        if abs(a - wx) < 0.01 and abs(b - wz) < 0.01:
            return k
    return None


def _chunk(cfg, o, zc, err):
    ch = cfg.get('chunks') or {}
    if 'chunk' in o.keys():
        if str(o['chunk']) not in ch:
            err('%s: chunk "%s" is not a chunk of this area (%s)' % (o.name, o['chunk'], ', '.join(ch)))
        return str(o['chunk'])
    if len(ch) == 1:
        return list(ch)[0]
    return chunk_of(cfg, zc)


def facade_p(o, err):
    """the parameters written on a panel -> the `p` of the JSON (only keys that are present)"""
    p = {}
    allowed = set(FACE_KEYS) | set(SCALARS) | set(BOOLS) | set(STRS) | {k + '_json' for k in JSONS}
    for k in o.keys():
        if k.startswith('_') or k == 'cycles':
            continue
        if k not in allowed:
            err('%s: unknown custom property "%s" (allowed: %s)' % (o.name, k, ', '.join(sorted(allowed))))
    for k, t in SCALARS.items():
        if k in o.keys():
            v = o[k]
            p[k] = str(v) if t is str else int(round(float(v))) if t is int else float(v)
    for k in BOOLS:
        if k in o.keys():
            p[k] = bool(o[k])
    for k in STRS:
        if k in o.keys() and str(o[k]) != '':
            p[k] = str(o[k])
    for k in JSONS:
        if k + '_json' in o.keys():
            try:
                p[k] = json.loads(str(o[k + '_json']))
            except ValueError as ex:
                err('%s: %s_json is not valid JSON (%s)' % (o.name, k, ex))
    return p


def export_structs(area, cfg, objs, err, warn):
    """-> the `structures` list of the area JSON from the block objects in `objs` (the rules of structrules.checkStructure in python)"""
    out = []
    S_ = S()
    blocks = block_objects(objs)
    for fo in facade_objects(objs):
        if fo.parent is None or fo.parent.get('type') != 'block':
            err('%s: a facade must be a child of a block (parent it to its building box)' % fo.name)
    for o in sorted(blocks, key=lambda o: o.name):
        x0, x1, z0, z1, h = aabb(o, err)
        b = {'id': o.name, 'type': 'block', 'x0': x0, 'x1': x1, 'z0': z0, 'z1': z1, 'h': h}
        if x1 - x0 < 0.5 or z1 - z0 < 0.5 or h < 0.5:
            err('%s: the block is smaller than 0.5 m' % o.name)
        for k in o.keys():
            if not k.startswith('_') and k != 'cycles' and k not in BLOCK_KEYS:
                err('%s: unknown custom property "%s" (allowed: %s)' % (o.name, k, ', '.join(BLOCK_KEYS)))
        ch = _chunk(cfg, o, (z0 + z1) / 2, err)
        if ch:
            b['chunk'] = ch
        if 'col' in o.keys():
            if int(o['col']) == 0:
                b['col'] = False
            elif int(o['col']) != 1:
                err('%s: col is 0 (no solid) or 1' % o.name)
        fl = []
        for fo in sorted([c for c in o.children if c.get('type') == 'facade'], key=lambda c: c.name):
            letter = str(fo.get('face', ''))
            if letter not in S_['faceNormal']:
                err('%s: face must be N / E / S / W' % fo.name)
                continue
            wl = world_face(o, letter)
            if wl is None:
                err('%s: the block is not turned by a quarter turn' % fo.name)
                continue
            f = {'id': fo.name, 'face': wl, 'u0': round(float(fo.get('u0', 0.0)), 4), 'len': round(float(fo.get('len', 0.0)), 4)}
            off = round(float(fo.get('off', 0.0)), 4)
            if off != 0:
                f['off'] = off
            if not f['len'] > 0:
                err('%s: len must be > 0' % fo.name)
            f['p'] = facade_p(fo, err)
            fl.append(f)
        # legacy order inside one block: by id (natural)
        b['facades'] = fl
        out.append(b)
    for b in out:
        for f in b['facades']:
            fr = face_frame(b, f)
            if f['u0'] < -1e-6 or f['u0'] + f['len'] > fr['faceLen'] + 0.5:
                warn('%s: the wall (u0 %.2f + len %.2f) reaches past its block face (%.2f m)' % (f['id'], f['u0'], f['len'], fr['faceLen']))
        if b['facades'] and any(f['p'].get('brick') not in S_['bricks'] for f in b['facades']):
            err('%s: brick must be %s' % (b['id'], ' / '.join(S_['bricks'])))
        for f in b['facades']:
            p = full_params(f['p'])
            for s in (p['shops'] or []):
                if not (isinstance(s[2], int) and 0 <= s[2] < S_['signCells']):
                    err('%s: shop sign idx must be an integer 0..%d (the SIGNS atlas), is %s' % (f['id'], S_['signCells'] - 1, s[2]))
            for s in (p['shopfronts'] or []):
                if not (isinstance(s['name'], int) and 0 <= s['name'] < S_['fasciaRows']):
                    err('%s: shop name must be an integer 0..%d (the fascia atlas rows), is %s' % (f['id'], S_['fasciaRows'] - 1, s['name']))
            if p['shopfronts'] and p['skip'] != 'shops':
                err('%s: shopfronts need skip = shops' % f['id'])
    return out


def face_frames(area, cfg, objs=None):
    """{facade id: {area, chunk, ox, oz, nx, nz, len, h}} of the facades of the open file (the host frames of its decals), from the same rules the exporter uses"""
    errs = []
    out = {}
    for b in export_structs(area, cfg, objs if objs is not None else list(bpy.data.objects), errs.append, lambda m: None):
        for f in b['facades']:
            fr = face_frame(b, f)
            out[f['id']] = {'area': area, 'chunk': b.get('chunk'), 'ox': fr['ox'], 'oz': fr['oz'], 'nx': fr['nx'], 'nz': fr['nz'], 'len': f['len'], 'h': b['h']}
    return out


def faces_from_json(J, area):
    """the same frames from a JSON structures list (bootstrap / migration)"""
    out = {}
    for b in J.get('structures', []):
        for f in b.get('facades', []):
            fr = face_frame(b, f)
            out[f['id']] = {'area': area, 'chunk': b.get('chunk'), 'ox': fr['ox'], 'oz': fr['oz'], 'nx': fr['nx'], 'nz': fr['nz'], 'len': f['len'], 'h': b['h']}
    return out


def layouts_of(structs):
    """{facade id: sha16 + counts} of exported structures (compared with tools/stage_refs.json layouts by --check)"""
    import hashlib
    out = {}
    for b in structs:
        for f in b['facades']:
            L = facade_layout(f['p'], f['len'], b['h'])
            out[f['id']] = {'storeys': L['storeys'], 'windows': len(L['windows']), 'doors': len(L['doors']), 'sha': hashlib.sha1(layout_text(L).encode()).hexdigest()[:16]}
    return out


# ------------------------------------------------------------------ refresh (every Run): panels follow their block, the drawing follows the parameters
def refresh(area, cfg, coll_of):
    """redraw every facade panel (pose from the block's current box and its parameters, brick colour, elevation); decals that are children of a panel move with it"""
    errs = []
    bpy.context.view_layer.update()
    for blk in block_objects():
        x0, x1, z0, z1, h = aabb(blk)
        b = {'x0': x0, 'x1': x1, 'z0': z0, 'z1': z1, 'h': h}
        for fo in [c for c in blk.children if c.get('type') == 'facade']:
            f = {'face': world_face(blk, str(fo.get('face', 'S'))) or 'S', 'u0': float(fo.get('u0', 0.0)), 'len': float(fo.get('len', 1.0)), 'off': float(fo.get('off', 0.0))}
            p = facade_p(fo, errs.append)
            fr = face_frame(b, f)
            fo.data = panel_mesh(fo.name, f['len'], h)
            fo.color = (0.3, 0.25, 0.22, 1) if p.get('brick') == 'dkbrick' else COLORS['facade']
            set_world(fo, panel_world(fr))
            bpy.context.view_layer.update()
            _draw_objects(fo, p, f['len'], h, fo.users_collection[0])
    bpy.context.view_layer.update()
    return errs
