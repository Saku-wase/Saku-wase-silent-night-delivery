"""stage/<area>.blend -> src/stage/<area>.json (deterministic). Works as the bpy module, under `blender -b`, and inside the Blender GUI.
  tools/stage_run.sh tools/stage_export.py [--area market|lane|all] [--blend stage/market.blend] [--out src/stage/market.json] [--save] [--check]
  --area   one area of tools/stage_areas.json (default market); `all` = every area whose .blend differs from its JSON (--check: every area).
           In the Blender GUI the area is the stem of the open file, so the same Run Script works in every area file.
  --save   refresh proxies, save the .blend, then export (the GUI run script does this)
  --check  export to memory, exit 1 with a diff if it differs from --out
"""
import difflib, hashlib, json, math, os, sys
import bpy
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else None
if HERE is None or not os.path.exists(os.path.join(HERE, 'stage_common.py')):   # run from the GUI text editor
    HERE = os.path.join(os.path.dirname(bpy.data.filepath), '..', 'tools')
sys.path.insert(0, HERE)
from stage_common import ROOT, script_args, parse, from_bl, TYPES, REQUIRED, PARAMS, registry, refs, chunk_of as _chunk_of, ANCHOR_X, LIGHT_STATES
from stage_proxy import proxy_mesh
import stage_json
import stage_decals
import stage_ground
import stage_struct

ROOT = os.path.abspath(os.path.join(HERE, '..'))
GUI = not bpy.app.background
A = parse(script_args(), {'--area': '', '--blend': '', '--out': '', '--save': False, '--check': False})
REG = registry()
ERR, WARN = [], []
err = ERR.append
warn = WARN.append


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        h.update(f.read())
    return h.hexdigest()


def need_open(blend):
    if GUI:
        return   # use the file that is open
    bpy.ops.wm.open_mainfile(filepath=blend)


PROXY_TYPES = set('stall cart crate barrel sack post chestnut hay planks cluster lamp hideBarrel lbarrel lcrate handcart litterLane lantern stranger stash litter trough signPost pillarBox cab dray bench churns'.split())


def decal_objects():
    return [o for o in bpy.data.objects if o.get('type') in stage_decals.type_names() and not o.name.startswith('ref.')]


def ground_objects():
    return [o for o in stage_ground.ground_objects() if not any(c.name.startswith('9') for c in o.users_collection)]


def strip_preview():
    """the optional preview ghosts (collection 95_preview, tools/stage_preview_import.py) never belong in the committed file"""
    c = bpy.data.collections.get('95_preview')
    if c is None:
        return
    for o in list(c.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.collections.remove(c)
    for me in [m for m in bpy.data.meshes if m.users == 0]:
        bpy.data.meshes.remove(me)


def struct_types():
    return ('block', 'facade', 'draw')


def refresh_proxies(name=None):
    """rebuild the proxy mesh of every prop so size params (w, s, h, r, col) show the real size"""
    for o in bpy.data.objects:
        t = o.get('type')
        if o.type != 'MESH' or t in (None, 'building', 'npcStart', 'npcPost', 'barrow') or o.name.startswith('ref.') or t not in PROXY_TYPES:
            continue
        p = {k: o[k] for k in ('w', 's', 'h', 'r', 'up', 'kind', 'n') if k in o.keys()}
        col = list(o['col']) if t == 'cluster' and 'col' in o.keys() and not isinstance(o['col'], (int, float)) else None
        if t == 'cluster' and col is None:
            continue
        o.data = proxy_mesh(t, p, col=col, unique=o.name if t == 'cluster' else None)
    stage_decals.refresh_decal_proxies(decal_objects())
    stage_ground.refresh_ground_proxies(ground_objects())
    for m in stage_struct.refresh(name, REG.get(name or '', {}), None):
        err(m)   # the walls follow their block, the elevation drawing follows the parameters (decals on a wall are its children)


def val(o, k, default):
    if k not in o.keys():
        return default
    v = o[k]
    if isinstance(default, bool):
        return bool(v)
    if isinstance(default, float):
        return float(v)
    if isinstance(default, int):
        return int(v)
    if isinstance(default, list):
        return [float(a) for a in v] if not isinstance(v, (int, float)) else [float(v)]
    return v


def custom(o, allowed):
    return {k: o[k] for k in o.keys() if not k.startswith('_') and k not in ('cycles',)}


def check_keys(o, t):
    allowed = set(PARAMS.get(t, {})) | {'type', 'col', 'cover', 'chunk'}
    if t in ('crate', 'stall') or t not in ('building',):
        pass
    for k in o.keys():
        if k.startswith('_') or k == 'cycles':
            continue
        if k not in allowed:
            err('%s: unknown custom property "%s" (allowed for %s: %s)' % (o.name, k, t, ', '.join(sorted(allowed))))


def pose(o, what='prop'):
    mw = o.matrix_world
    loc = mw.translation
    e = mw.to_euler('XYZ')
    sc = mw.to_scale()
    if what == 'prop':
        if abs(math.degrees(e.x)) > 0.01 or abs(math.degrees(e.y)) > 0.01:
            err('%s: rotation X/Y must be 0 (only Z rotation is allowed); undo the tilt' % o.name)
        if max(abs(sc.x - 1), abs(sc.y - 1), abs(sc.z - 1)) > 1e-4:
            err('%s: scale must be 1; change the size with the custom property w (stall) / s (crate) instead of scaling' % o.name)
    x, y, z = from_bl(loc)
    return x, y, z, math.degrees(e.z)


def hexs(v):
    return [s for s in str(v).split() if s]


def params_of(o, t, skip=()):
    defaults = PARAMS[t]
    out = {}
    for k, d in defaults.items():
        if k in skip or k not in o.keys():
            continue
        v = val(o, k, d)
        if k in ('stripes', 'goods'):
            v = hexs(v)
            if v:
                out[k] = v
            continue
        if isinstance(d, list):
            if v:
                out[k] = [round(a, 4) for a in v]
            continue
        if isinstance(d, str):
            v = str(v)
        if v != d:
            out[k] = v
    if t in ('lamp', 'lantern'):   # the look of the lamp: always written, so the JSON shows every state
        lv = str(val(o, 'light', 'steady'))
        if lv not in LIGHT_STATES:
            err('%s: light must be one of %s (now "%s")' % (o.name, ' / '.join(LIGHT_STATES), lv))
        out['light'] = lv
    return out


def prop_of(o, part=False):
    t = o.get('type')
    if t not in TYPES or t in ('building', 'festoon', 'lanternString', 'path', 'lamp', 'npcStart', 'npcPost', 'barrow', 'hideBarrel'):
        err('%s: type "%s" is not a prop type' % (o.name, t)); return None
    check_keys(o, t)
    x, y, z, ry = pose(o)
    d = {'type': t, 'x': x, 'y': y, 'z': z, 'ry': ry, 'p': params_of(o, t)}
    if not part:
        d['id'] = o.name
        seg = o.name.split('.')
        if len(seg) > 1 and seg[1] != t and not seg[1].isdigit():
            warn('%s: the type segment of the name differs from type "%s"' % (o.name, t))
        if 'col' in o.keys():
            c = o['col']
            if isinstance(c, (int, float)):
                if c == 0:
                    d['col'] = False
                else:
                    err('%s: col must be 5 numbers or 0' % o.name)
            else:
                c = [float(a) for a in c]
                if len(c) != 5:
                    err('%s: col must have 5 numbers [lx0,lx1,lz0,lz1,h]' % o.name)
                d['col'] = c
        if val(o, 'cover', False):
            d['cover'] = True
    if t == 'cluster':
        kids = [c for c in o.children if c.get('type')]
        if not kids:
            err('%s: a cluster needs child objects' % o.name)
        d['parts'] = [q for q in (prop_of(c, True) for c in kids) if q]
    return d


def building_of(o):
    check_keys(o, 'building')
    if o.mode == 'EDIT':
        o.update_from_editmode()
    mw = o.matrix_world
    e = mw.to_euler('XYZ')
    if abs(math.degrees(e.x)) > 0.01 or abs(math.degrees(e.y)) > 0.01:
        err('%s: building rotation X/Y must be 0' % o.name)
    rz = math.degrees(e.z)
    q = round(rz / 90.0)
    if abs(rz - 90 * q) > 0.01:
        err('%s: building rotation must be a multiple of 90 degrees (now %.3f)' % (o.name, rz))
    front = {0: 'S', 1: 'E', 2: 'N', 3: 'W'}[q % 4]
    ws = [mw @ v.co for v in o.data.vertices]
    xs = [v.x for v in ws]; ys = [v.y for v in ws]; zs = [v.z for v in ws]
    b = {'id': o.name, 'x0': min(xs), 'x1': max(xs), 'z0': -max(ys), 'z1': -min(ys), 'h': max(zs), 'front': front,
         'u0': val(o, 'u0', 0.0), 'len': val(o, 'len', 0.0), 'pipes': val(o, 'pipes', [])}
    try:
        b['style'] = json.loads(val(o, 'style_json', '') or '{}')
        b['shops'] = json.loads(val(o, 'shops_json', '') or '[]')
        b['extra'] = json.loads(val(o, 'extra_json', '') or '{}')
    except ValueError as ex:
        err('%s: style_json / shops_json / extra_json is not valid JSON (%s)' % (o.name, ex))
    return b


def curve_pts(o):
    sp = o.data.splines
    if len(sp) != 1:
        err('%s: needs exactly one spline' % o.name); return []
    return [from_bl(o.matrix_world @ Vector(p.co[:3])) for p in sp[0].points]


def export():
    objs = [o for o in bpy.data.objects if not o.name.startswith('ref.')]
    names = {o.name for o in objs}
    for n in REQUIRED:
        if n not in names:
            err('required object missing: ' + n)
    J = {'version': REG['market'].get('version', 3), 'area': 'market', 'source': {'blend': 'stage/market.blend', 'sha256': ''}, 'bounds': {'x0': -72, 'x1': -34.5, 'z0': -81, 'z1': -52},
         'props': [], 'lamps': [], 'strings': [], 'tutorial': {}, 'npc': {}, 'paths': {}, 'anchors': {}}
    # only objects under the market collection (not 9x)
    def in_market(o):
        for c in o.users_collection:
            if c.name.startswith('9'):
                return False
        return True
    for o in sorted(objs, key=lambda o: o.name):
        if not in_market(o):
            continue
        t = o.get('type')
        if t is None:
            warn('%s: no type property, ignored' % o.name)
            continue
        if t in stage_ground.type_names() or t in struct_types():
            continue   # ground items (05_ground) and the buildings (10_buildings) are exported below
        if t not in TYPES:
            err('%s: unknown type "%s"' % (o.name, t)); continue
        if o.parent is not None and o.parent.get('type') == 'cluster':
            continue
        if t == 'building':
            err('%s: the old `building` type was replaced by `block` + `facade` (version 3); run tools/stage_struct_add.py' % o.name)
        elif t == 'lamp':
            check_keys(o, t); x, y, z, ry = pose(o)
            J['lamps'].append({'id': o.name, 'x': x, 'z': z, 'p': params_of(o, t)})
        elif t in ('festoon', 'lanternString'):
            check_keys(o, t); pts = curve_pts(o)
            if len(pts) != 2:
                err('%s: a string needs exactly 2 points' % o.name); continue
            J['strings'].append({'id': o.name, 'type': t, 'a': list(pts[0]), 'b': list(pts[1]), 'p': params_of(o, t)})
        elif t == 'path':
            check_keys(o, t); pts = curve_pts(o)
            if len(pts) < 2:
                err('%s: the path needs at least 2 points' % o.name)
            J['paths']['drunkWander'] = {'pts': [[p[0], p[2]] for p in pts], 'speed': val(o, 'speed', 0.9), 'pause': val(o, 'pause', 2.4)}
        elif t == 'npcStart':
            x, y, z, ry = pose(o, 'npc'); J['npc']['tutStart'] = {'x': x, 'z': z, 'yaw': ry + 180}
        elif t == 'npcPost':
            x, y, z, ry = pose(o, 'npc'); J['npc']['drunkPost'] = {'x': x, 'z': z, 'h': ry}
        elif t == 'barrow':
            check_keys(o, t); x, y, z, ry = pose(o)
            c = [float(a) for a in o['col']] if 'col' in o.keys() else [-0.75, 0.75, -0.5, 0.5, 1.2]
            J['tutorial']['barrow'] = {'id': o.name, 'x': x, 'z': z, 'ry': ry, 'col': c}
        elif t == 'hideBarrel':
            err('%s: the hide barrel lives in stage/alley.blend now (tut.barrel)' % o.name)
        else:
            d = prop_of(o)
            if d:
                J['props'].append(d)
    if REG['market'].get('ground'):
        J['ground'] = stage_ground.export_ground('market', REG['market'], ground_objects(), err, warn)
    for n, key in (('tut.barrow', 'barrow'),):
        if key not in J['tutorial'] and n in names:
            err('%s has the wrong type' % n)
    J['structures'] = stage_struct.export_structs('market', REG['market'], [o for o in objs if in_market(o)], err, warn)
    for k in ('tutStart', 'drunkPost'):
        if k not in J['npc']:
            J['npc'][k] = {'x': 0, 'z': 0, 'yaw': 0, 'h': 0}
    if 'drunkWander' not in J['paths']:
        J['paths']['drunkWander'] = {'pts': [], 'speed': 0, 'pause': 0}
    lint(J)
    return J


def inside(k, x, z, pad=0.0):
    return k['x0'] - pad < x < k['x1'] + pad and k['z0'] - pad < z < k['z1'] + pad


def lint(J):
    sys.path.insert(0, HERE)
    B = J['bounds']
    cols = []
    for it in J['props']:
        if not (B['x0'] <= it['x'] <= B['x1'] and B['z0'] <= it['z'] <= B['z1']):
            warn('%s is outside the market bounds (chunk culling): %.2f, %.2f' % (it['id'], it['x'], it['z']))
        cols.append((it['id'], it))
    # colliders for the lints (python port of stagerules.worldBox)
    def box(it):
        if it.get('col') is False:
            return None
        c = it.get('col')
        if not c:
            return None
        q = round((it.get('ry', 0)) / 90) % 4
        cs, sn = [1, 0, -1, 0][q], [0, 1, 0, -1][q]
        xs = [it['x'] + lx * cs + lz * sn for lx in c[:2] for lz in c[2:4]]; zs = [it['z'] - lx * sn + lz * cs for lx in c[:2] for lz in c[2:4]]
        return {'x0': min(xs), 'x1': max(xs), 'z0': min(zs), 'z1': max(zs)}
    boxes = [(it['id'], box(it)) for it in J['props'] if box(it)]
    for b in J['structures']:
        if b.get('col') is not False:
            boxes.append((b['id'], {'x0': b['x0'], 'x1': b['x1'], 'z0': b['z0'], 'z1': b['z1']}))
    ts = J['npc'].get('tutStart')
    if ts:
        for n, k in boxes:
            if inside(k, ts['x'], ts['z']):
                err('npc.tut_start lies inside the collider of %s' % n)
    dw = J['paths'].get('drunkWander', {}).get('pts', [])
    for i in range(len(dw)):
        a, b = dw[i], dw[(i + 1) % len(dw)]
        for n, k in boxes:
            if any(inside(k, a[0] + (b[0] - a[0]) * t / 20, a[1] + (b[1] - a[1]) * t / 20) for t in range(21)):
                warn('the drunk path segment %d crosses the collider of %s' % (i, n))
    cov = sorted([(it['x'], it) for it in J['props'] if it.get('cover')], key=lambda a: a[0])
    ext = []
    for _, it in cov:
        pass
    for it in J['strings']:
        if it['type'] != 'festoon':
            continue
        for e in (it['a'], it['b']):
            near = [abs(e[0] - p['x']) + abs(e[2] - p['z']) for p in J['props'] if p['type'] == 'post']
            wall = [min(abs(e[0] - b[k]) for k in ('x0', 'x1')) if b['z0'] - 0.5 < e[2] < b['z1'] + 0.5 else 99 for b in J['structures']] + \
                   [min(abs(e[2] - b[k]) for k in ('z0', 'z1')) if b['x0'] - 0.5 < e[0] < b['x1'] + 0.5 else 99 for b in J['structures']]
            if min(near + wall + [99]) > 0.5:
                warn('%s: an end at (%.2f, %.2f) is more than 0.5 m from any post or wall' % (it['id'], e[0], e[2]))


def prop_v2(o, t, cfg):
    check_keys(o, t)
    x, y, z, ry = pose(o)
    p = params_of(o, t)
    d = {'id': o.name, 'type': t, 'x': x, 'y': 0 if t in ('lantern', 'litterLane') else y, 'z': z, 'ry': ry, 'p': p}
    seg = o.name.split('.')
    if len(seg) > 1 and seg[1] != t and not seg[1].isdigit():
        warn('%s: the type segment of the name differs from type "%s"' % (o.name, t))
    if t in ('lbarrel', 'litterLane', 'lantern') and abs(((ry + 180) % 360) - 180) > 0.01:
        warn('%s: rotation is ignored for %s (the game spins it itself)' % (o.name, t))
    if t == 'lantern':
        C = refs()['consts']
        side = 1 if z > C['LANE_ROAD_Z'] else -1
        wz = C['FZ'] - 0.55 if side > 0 else C['LANE_Z'] + 0.75 + 0.55
        if abs(z - wz) > 0.3:
            warn('%s: a lantern is mounted on a wall; it is %.2f m from the %s wall and was snapped to it (z %.2f)' % (o.name, abs(z - wz), 'near' if side > 0 else 'far', wz))
        d['z'] = wz; p['side'] = side
    if 'col' in o.keys():
        c = o['col']
        if isinstance(c, (int, float)):
            if c == 0:
                d['col'] = False
            else:
                err('%s: col must be 5 numbers or 0' % o.name)
        else:
            c = [float(a) for a in c]
            if len(c) != 5:
                err('%s: col must have 5 numbers [lx0,lx1,lz0,lz1,h]' % o.name)
            d['col'] = c
    return d


def chunk_of(cfg, z, o=None):
    """chunk of an item (kit chunk, several chunks): the custom property `chunk` of the object if it has one (membership that differs from the z rule, e.g. the road's pillar box
    is built in road2), else by z, the rectangles of the registry; the stage builds each chunk from its own items"""
    if o is not None and 'chunk' in o.keys():
        if not cfg.get('chunks') or str(o['chunk']) not in cfg['chunks']:
            err('%s: chunk "%s" is not a chunk of this area' % (o.name, o['chunk']))
        return str(o['chunk'])
    return _chunk_of(cfg, z)


def constable_ok(pts):
    """the shape tutorial.js updatePatrol walks: 0 spawn, 1 north end (z less), 2 south end (z beyond the spawn), 3 end of the bend east (same z as 2)"""
    if len(pts) != 4:
        err('path.constable needs exactly 4 points (spawn, north end, south end, end of the bend); it has %d' % len(pts)); return
    (x0, z0), (x1, z1), (x2, z2), (x3, z3) = [(q[0], q[2]) for q in pts]
    if max(abs(x1 - x0), abs(x2 - x0)) > 0.01:
        err('path.constable: points 1 and 2 must have the same x as point 0 (the constable walks straight up and down the alley)')
    if not z0 > z1:
        err('path.constable: point 1 (north end) must lie north (smaller z) of point 0 (the spawn)')
    if not z2 > z0:
        err('path.constable: point 2 (south end) must lie south (larger z) of point 0')
    if abs(z3 - z2) > 0.01 or not x3 > x2:
        err('path.constable: point 3 must have the same z as point 2 and lie east of it (the walk round the bend)')


def export_v2(name, cfg):
    """v2 area file (lane, alley): props, strings, lamps, npc / paths / anchors, the tutorial barrel"""
    objs = [o for o in bpy.data.objects if not o.name.startswith('ref.')]
    names = {o.name for o in objs}
    for n in cfg['required']:
        if n not in names:
            err('required object missing: ' + n)
    J = {'version': cfg.get('version', 2), 'area': name, 'source': {'blend': cfg['blend'], 'sha256': ''}, 'bounds': cfg['bounds'], 'props': [], 'strings': [], 'npc': {}, 'paths': {}, 'anchors': {}}
    if 'lamp' in cfg['types']:
        J['lamps'] = []
    allowed = set(cfg['types'])
    PROPS = {'lbarrel', 'lcrate', 'handcart', 'litterLane', 'lantern'}
    for o in sorted(objs, key=lambda o: o.name):
        if any(c.name.startswith('9') for c in o.users_collection):
            continue
        t = o.get('type')
        if t is None:
            warn('%s: no type property, ignored' % o.name); continue
        if o.parent is not None and o.parent.get('type') == 'cluster':
            continue   # a part of a cluster (read with its parent)
        if t in stage_decals.type_names() or t in stage_ground.type_names() or t in struct_types():
            continue   # decals (15_decals), ground items (05_ground / 06_roads) and buildings (10_buildings) are exported below
        if t not in allowed:
            err('%s: type "%s" is not allowed in %s (allowed: %s)' % (o.name, t, name, ', '.join(sorted(allowed)))); continue
        if t in PROPS:
            J['props'].append(prop_v2(o, t, cfg))
        elif t in ('cluster', 'litter', 'trough', 'signPost', 'pillarBox', 'cab', 'post', 'bench', 'churns', 'cart'):
            d = prop_of(o)
            if d:
                if t in ('litter', 'pillarBox', 'cab', 'bench', 'churns'):
                    if abs(((d['ry'] + 180) % 360) - 180) > 0.01:
                        warn('%s: rotation is ignored for %s' % (o.name, t))
                    d['ry'] = 0
                d['y'] = 0
                ch = chunk_of(cfg, d['z'], o)
                if ch:
                    d['chunk'] = ch
                J['props'].append(d)
        elif t == 'lamp':
            check_keys(o, t); x, y, z, ry = pose(o)
            d = {'id': o.name, 'x': x, 'z': z, 'p': params_of(o, t)}
            if chunk_of(cfg, z, o):
                d['chunk'] = chunk_of(cfg, z, o)
            J['lamps'].append(d)
        elif t in ('laundry', 'festoon'):
            check_keys(o, t); pts = curve_pts(o)
            if len(pts) != 2:
                err('%s: a string needs exactly 2 points' % o.name); continue
            d = {'id': o.name, 'type': t, 'a': list(pts[0]), 'b': list(pts[1]), 'p': params_of(o, t)}
            if chunk_of(cfg, pts[0][2], o):
                d['chunk'] = chunk_of(cfg, pts[0][2], o)
            J['strings'].append(d)
        elif t == 'hideBarrel':
            check_keys(o, t); x, y, z, ry = pose(o)
            J.setdefault('tutorial', {})['barrel'] = {'id': o.name, 'x': x, 'z': z, 'r': val(o, 'r', 0.52), 'h': val(o, 'h', 1.5)}
        elif t == 'tutSpot2':
            check_keys(o, t); x, y, z, ry = pose(o, 'npc'); J['npc']['tutSpot2'] = {'x': x, 'z': z, 'yaw': ry + 180}
        elif t == 'tutSpot3':
            check_keys(o, t); x, y, z, ry = pose(o, 'npc'); J['npc']['tutSpot3'] = {'x': x, 'z': z}
        elif t == 'constable':
            check_keys(o, t); pts = curve_pts(o)
            constable_ok(pts)
            J['paths']['constable'] = {'pts': [[q[0], q[2]] for q in pts], 'closed': False, 'p': params_of(o, t)}
        elif t == 'washLine':
            check_keys(o, t); pts = curve_pts(o)
            if len(pts) != 2:
                err('%s: a string needs exactly 2 points' % o.name); continue
            J['strings'].append({'id': o.name, 'type': t, 'a': list(pts[0]), 'b': list(pts[1]), 'p': params_of(o, t)})
        elif t == 'stranger':
            check_keys(o, t); x, y, z, ry = pose(o, 'npc'); J['npc']['stranger'] = {'x': x, 'z': z, 'h': ry}
        elif t == 'passerby':
            check_keys(o, t); pts = curve_pts(o)
            if len(pts) != 2:
                err('%s: the passer-by path needs exactly 2 points (from, to)' % o.name); continue
            J['paths']['passerby'] = {'pts': [[q[0], q[2]] for q in pts], 'closed': False, 'p': {}}
        elif t == 'dray':   # the overturned dray: only its z is data (x and the width are the road's)
            check_keys(o, t); x, y, z, ry = pose(o, 'npc')
            if abs(x - ANCHOR_X['dray']) > 0.01:
                warn('%s: x is fixed to the road (%g); only z is exported' % (o.name, ANCHOR_X['dray']))
            J['anchors']['dray'] = {'z': z}
        elif t == 'stash':
            check_keys(o, t); x, y, z, ry = pose(o, 'npc'); J['anchors']['stash'] = {'x': x, 'z': z}
        else:
            err('%s: no exporter for type %s' % (o.name, t))
    if cfg.get('structures'):
        J['structures'] = stage_struct.export_structs(name, cfg, [o for o in objs if not any(c.name.startswith('9') for c in o.users_collection)], err, warn)
    if cfg.get('decals'):
        J['decals'] = stage_decals.export_decals(name, [o for o in decal_objects() if not any(c.name.startswith('9') for c in o.users_collection)], err, warn, stage_struct.face_frames(name, cfg))
    if cfg.get('ground'):
        J['ground'] = stage_ground.export_ground(name, cfg, ground_objects(), err, warn)
    for k, v in (cfg.get('minCount') or {}).items():
        if sum(1 for p in J['props'] if p['type'] == k) < v:
            err('at least %d "%s" needed (an instanced mesh with 0 instances would drop a shader program)' % (v, k))
    lit = sum(1 for p in J['props'] if p['type'] == 'lantern' and p['p'].get('lit', True))
    if cfg.get('litLanterns') is not None and lit != cfg['litLanterns']:
        err('exactly %d lit lanterns are required (each lit lantern is a real PointLight and the count is part of every shader program); there are %d. Use the custom property lit = 0 to switch one off' % (cfg['litLanterns'], lit))
    B = cfg['bounds']
    for it in J['props']:
        if not (B['x0'] <= it['x'] <= B['x1'] and B['z0'] <= it['z'] <= B['z1']):
            warn('%s is outside the %s bounds (%.2f, %.2f)' % (it['id'], name, it['x'], it['z']))
    if not J.get('lamps'):
        J.pop('lamps', None)
    return J


def run_area(name, blend, out):
    """export one area; returns True when it failed"""
    cfg = REG[name]
    ERR.clear(); WARN.clear()
    need_open(blend)
    if A["--save"] or (GUI and not A["--check"]):
        strip_preview()
        refresh_proxies(name)
        bpy.ops.wm.save_mainfile(compress=bool(cfg.get('kit') == 'house' or cfg.get('compress')))   # compressed: small, deterministic files (the elevation drawings add geometry)
    path = bpy.data.filepath if GUI else blend
    if cfg.get('kit') == 'house':
        import stage_house
        J = stage_house.export_house(name, cfg, err, warn)
    else:
        J = export() if name == 'market' else export_v2(name, cfg)   # the market file has its own props (stalls, festoons, the drunk's path) and exports as version 3 since phase 4a
    for w in WARN:
        print('stage_export WARNING [%s]:' % name, w)
    if ERR:
        for e in ERR:
            print('stage_export ERROR [%s]:' % name, e)
        if GUI:
            raise RuntimeError('stage_export: %d error(s); see the system console / Info' % len(ERR))
        return True
    J['source']['sha256'] = sha256(path)
    text = stage_json.dumps(J)
    if A['--check'] and J.get('structures'):   # parity: the python layout of every facade equals the node layout of the committed data (tools/stage_refs.json layouts)
        want = refs().get('layouts', {})
        for fid, L in stage_struct.layouts_of(J['structures']).items():
            if want.get(fid) != L:
                print('stage_export ERROR [%s]: layout parity: %s python %s != node %s (tools/stage_struct.py facade_layout vs src/structrules.js facadeLayout)' % (name, fid, L, want.get(fid)))
                return True
    if A['--check']:
        old = open(out).read() if os.path.exists(out) else ''
        if old != text:
            sys.stdout.writelines(difflib.unified_diff(old.splitlines(True), text.splitlines(True), 'committed', 'exported'))
            print('stage_export: --check FAILED [%s] (the JSON does not match the .blend)' % name)
            return True
        print('stage_export: --check OK [%s]' % name)
        return False
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, 'w').write(text)
    print('stage_export: wrote', out, '(%d props)' % len(J.get('props', J.get('furniture', []))))
    return False


def changed(name):
    """the .blend differs from the sha256 recorded in its JSON (or the JSON is missing)"""
    cfg = REG[name]; jp = os.path.join(ROOT, cfg['json']); bp = os.path.join(ROOT, cfg['blend'])
    if not os.path.exists(jp) or not os.path.exists(bp):
        return True
    return json.load(open(jp))['source']['sha256'] != sha256(bp)


def main():
    if GUI:
        area = os.path.splitext(os.path.basename(bpy.data.filepath))[0]
        if area not in REG:
            raise RuntimeError('stage_export: "%s" is not an area of tools/stage_areas.json (%s); open stage/<area>.blend' % (area, ', '.join(REG)))
        names = [area]
    elif A['--area'] == 'all':
        names = [n for n in REG if A['--check'] or changed(n)]
        if not names:
            print('stage_export: no .blend changed since its JSON was written (nothing to do)')
    else:
        names = [A['--area'] or 'market']
    failed = False
    for n in names:
        cfg = REG[n]
        blend = A['--blend'] if (A['--blend'] and len(names) == 1) else os.path.join(ROOT, cfg['blend'])
        out = A['--out'] if (A['--out'] and len(names) == 1) else os.path.join(ROOT, cfg['json'])
        failed = run_area(n, blend, out) or failed
    if failed:
        sys.exit(1)


main()
