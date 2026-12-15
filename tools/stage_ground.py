"""Ground items in the area .blend files (phase 2 of the structure plan: roads, kerbs, pavements, ground planes, puddles): the bpy side shared by the bootstrap, the migration
(stage_ground_add.py) and the exporter.
A ground item is one object in the collection 05_ground (06_roads for road strips). Types and parameters come from tools/stage_refs.json `groundTypes` (written from src/structrules.js GROUND_TYPES):
  box types    a flat box: its footprint (the bounding rectangle of the mesh in world space) is x0 x1 z0 z1. Move it with G, resize it in edit mode (Tab) or with S. A road strip's x is the
               road (code), a lane street's z is the carriageway (code), a pavement keeps its 0.95 m band: the rest is exported as drawn, and the proxy is redrawn from the exported values
  point types  a puddle / small puddle / coal-hole cover: the object's location is x, z (a puddle's rotation about Z turns it)
  line types   a rut or a footprint trail: a poly curve with exactly 2 points (a, b); Tab edits the points
Custom properties are the parameters of the type; `type` is the type. Names are the ids."""
import math, os, sys
import bpy
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage_common import to_bl, from_bl, refs, chunk_of
from stage_proxy import COLORS, M

COLORS.update({
    'roadStrip': (0.2, 0.2, 0.23, 1), 'groundPlane': (0.3, 0.3, 0.32, 1), 'apron': (0.6, 0.6, 0.62, 1), 'poolField': (0.2, 0.3, 0.5, 1), 'patch': (0.55, 0.55, 0.57, 1),
    'driftField': (0.9, 0.9, 1.0, 1), 'breakup': (0.55, 0.45, 0.35, 1), 'rut': (0.4, 0.3, 0.2, 1), 'trail': (0.8, 0.8, 0.9, 1), 'clutterField': (0.4, 0.55, 0.3, 1),
    'channel': (0.12, 0.1, 0.09, 1), 'laneStreet': (0.18, 0.18, 0.2, 1), 'pavement': (0.65, 0.65, 0.68, 1), 'puddle': (0.2, 0.4, 0.8, 1), 'puddleSmall': (0.3, 0.5, 0.7, 1), 'coalHole': (0.5, 0.2, 0.1, 1),
})
WIRE = ('poolField', 'driftField', 'breakup', 'clutterField')   # fields: a wire box on the ground
HEIGHT = {'roadStrip': 0.01, 'groundPlane': 0.005, 'apron': 0.12, 'patch': 0.02, 'channel': 0.012, 'laneStreet': 0.01, 'pavement': 0.12, 'poolField': 0.02, 'driftField': 0.3, 'breakup': 0.02, 'clutterField': 0.02}
SZ = 2.0   # puddles.js: the radii are drawn twice as wide
TYPE_NAMES = None


def ground_types():
    return refs()['groundTypes']


def type_names():
    global TYPE_NAMES
    if TYPE_NAMES is None:
        TYPE_NAMES = set(ground_types())
    return TYPE_NAMES


def collection_of(t):
    return '06_roads' if t == 'roadStrip' else '05_ground'


def _setprops(o, d):
    for k, v in d.items():
        if isinstance(v, bool):
            o[k] = int(v)
        elif isinstance(v, list):
            o[k] = [float(a) for a in v]
        elif v is None:
            continue
        else:
            o[k] = v


def _mesh(name, m):
    me = bpy.data.meshes.get(name)
    if me is None:
        me = bpy.data.meshes.new(name)
    else:
        me.clear_geometry()
    me.from_pydata(m.v, [], m.f)
    me.update()
    return me


def ellipse(rx, rz, n=24, h=0.01):
    m = M()
    b = len(m.v)
    for k in range(n):
        a = 2 * math.pi * k / n
        m.v.append((rx * math.cos(a), rz * math.sin(a), 0.0))
    for k in range(n):
        m.v.append((rx * math.cos(2 * math.pi * k / n), rz * math.sin(2 * math.pi * k / n), h))
    m.f.append(tuple(reversed(range(b, b + n))))
    m.f.append(tuple(range(b + n, b + 2 * n)))
    for k in range(n):
        j = (k + 1) % n
        m.f.append((b + k, b + j, b + n + j, b + n + k))
    # a wedge on the +X side shows the rotation
    return m


def box_mesh(name, w, d, h):
    m = M()
    m.box(-w / 2, w / 2, -d / 2, d / 2, 0.0, h)
    return _mesh('px.' + name, m)


def free_params(t, p):
    """parameters with the type's defaults (a null default means none: roadStrip litterSeed = z0)"""
    return {**ground_types()[t].get('p', {}), **{k: v for k, v in (p or {}).items()}}


def extent(t, it):
    """(x0, x1, z0, z1) of a box item including the fixed extents of the type"""
    T = ground_types()[t]
    R = refs()['consts']['ROAD']
    x0, x1, z0, z1 = it.get('x0'), it.get('x1'), it.get('z0'), it.get('z1')
    if T.get('xRoad'):
        x0, x1 = R['w0'], R['e1']
    if T.get('zFixed'):
        z0, z1 = T['zFixed']
    return float(x0), float(x1), float(z0), float(z1)


def add_ground(colls, it):
    """one ground item of the JSON ({id, type, x0.., p}) -> an object linked into the right collection of `colls` (a dict name -> collection)"""
    t = it['type']
    T = ground_types()[t]
    p = free_params(t, it.get('p'))
    shape = T['shape']
    if t == 'roadStrip' and p.get('litterSeed') is None:
        p['litterSeed'] = it['z0']
    coll = colls[collection_of(t)]
    if shape == 'box':
        x0, x1, z0, z1 = extent(t, it)
        h = float(p.get('h', HEIGHT.get(t, 0.01))) if t in ('apron', 'patch', 'channel') else HEIGHT.get(t, 0.01)
        o = bpy.data.objects.new(it['id'], box_mesh(it['id'], x1 - x0, z1 - z0, h))
        o.location = to_bl((x0 + x1) / 2, 0.0, (z0 + z1) / 2)
        if t in WIRE:
            o.display_type = 'WIRE'
    elif shape == 'point':
        x, z = it['x'], it['z']
        if t == 'puddle':
            o = bpy.data.objects.new(it['id'], _mesh('px.' + it['id'], ellipse(p['rx'] * SZ, p['rz'] * SZ)))
            o.rotation_euler = (0, 0, -float(p['rot']))
        elif t == 'puddleSmall':
            o = bpy.data.objects.new(it['id'], _mesh('px.' + it['id'], ellipse(p['sx'], p['sz'])))
            o.rotation_euler = (0, 0, math.pi if p.get('flip') else 0.0)
        else:   # coalHole
            o = bpy.data.objects.new(it['id'], _mesh('px.coalHole', ellipse(0.17, 0.17, 16, 0.02)))
        o.location = to_bl(x, 0.0, z)
    else:   # line: a poly curve with two points
        cu = bpy.data.curves.new(it['id'], 'CURVE')
        cu.dimensions = '3D'
        sp = cu.splines.new('POLY')
        sp.points.add(1)
        for pt, q in zip(sp.points, (it['a'], it['b'])):
            x, y, z = to_bl(q[0], 0.0, q[1])
            pt.co = (x, y, z, 1)
        cu.bevel_depth = 0.0
        o = bpy.data.objects.new(it['id'], cu)
    o.color = COLORS[t]
    colls[collection_of(t)].objects.link(o)
    props = {'type': t}
    for k, v in p.items():
        if t == 'roadStrip' and k == 'litterSeed' and v is None:
            continue
        props[k] = v
    if it.get('chunk'):
        props['chunk'] = it['chunk']
    _setprops(o, props)
    return o


def ground_objects():
    return [o for o in bpy.data.objects if o.get('type') in type_names() and not o.name.startswith('ref.')]


def _cast(v, dv, is_int=False):
    if isinstance(dv, bool):
        return bool(v)
    if isinstance(dv, list):
        return [float(a) for a in v] if not isinstance(v, (int, float)) else [float(v)]
    if is_int:   # the type lists its integer parameters (JSON cannot tell 0 from 0.0)
        return int(round(float(v)))
    if isinstance(dv, (int, float)) or dv is None:
        return float(v)
    return str(v)


def params_of(o, t, err):
    T = ground_types()[t]
    allowed = set(T.get('p', {})) | {'type', 'chunk'}
    for k in o.keys():
        if not k.startswith('_') and k != 'cycles' and k not in allowed:
            err('%s: unknown custom property "%s" (allowed for %s: %s)' % (o.name, k, t, ', '.join(sorted(allowed))))
    out = {}
    for k, dv in T.get('p', {}).items():
        if k in o.keys():
            v = _cast(o[k], dv, k in T.get('ints', []))
        elif dv is None:
            continue
        else:
            v = dv
        out[k] = v
    return out


def box_of(o, t, err):
    """the footprint of a box object, with the type's fixed extents applied -> (x0, x1, z0, z1)"""
    T = ground_types()[t]
    mw = o.matrix_world
    e = mw.to_euler('XYZ')
    if abs(math.degrees(e.x)) > 0.01 or abs(math.degrees(e.y)) > 0.01:
        err('%s: rotation X/Y must be 0 (a ground box lies flat)' % o.name)
    rz = math.degrees(e.z)
    if abs(rz - 90 * round(rz / 90.0)) > 0.01:
        err('%s: rotation must be a multiple of 90 degrees (now %.3f); resize the box instead' % (o.name, rz))
    if o.mode == 'EDIT':
        o.update_from_editmode()
    ws = [mw @ v.co for v in o.data.vertices]
    xs = [v.x for v in ws]
    ys = [v.y for v in ws]
    x0, x1, z0, z1 = min(xs), max(xs), -max(ys), -min(ys)
    R = refs()['consts']['ROAD']
    if T.get('xRoad'):
        x0, x1 = R['w0'], R['e1']
    if T.get('zFixed'):
        z0, z1 = T['zFixed']
    if T.get('band'):
        zc = (z0 + z1) / 2
        z0, z1 = zc - T['band'] / 2, zc + T['band'] / 2
    return round(x0, 4), round(x1, 4), round(z0, 4), round(z1, 4)


def curve_ab(o, err):
    sp = o.data.splines
    if len(sp) != 1 or len(sp[0].points) != 2:
        err('%s: a rut / trail needs exactly one spline with 2 points' % o.name)
        return None
    pts = [from_bl(o.matrix_world @ Vector(p.co[:3])) for p in sp[0].points]
    return [round(pts[0][0], 4), round(pts[0][2], 4)], [round(pts[1][0], 4), round(pts[1][2], 4)]


def export_ground(area, cfg, objs, err, warn):
    """-> the `ground` list of the area JSON from the ground objects in `objs` (the rules of structrules.checkGround in python)"""
    types, out = ground_types(), []
    B = cfg['bounds']
    for o in sorted(objs, key=lambda o: o.name):
        t = o.get('type')
        T = types[t]
        if area not in T['areas']:
            err('%s: %s is not allowed in %s (allowed in %s)' % (o.name, t, area, ' / '.join(T['areas'])))
            continue
        p = params_of(o, t, err)
        it = {'id': o.name, 'type': t}
        if T['shape'] == 'box':
            x0, x1, z0, z1 = box_of(o, t, err)
            if x1 - x0 < 0.05 or z1 - z0 < 0.05:
                err('%s: the box is smaller than 5 cm' % o.name)
            if not T.get('xRoad'):
                it['x0'], it['x1'] = x0, x1
            if not T.get('zFixed'):
                it['z0'], it['z1'] = z0, z1
            zc = (z0 + z1) / 2
            if t == 'roadStrip' and p.get('litterSeed') is None:
                p['litterSeed'] = z0
        elif T['shape'] == 'point':
            x, y, z = from_bl(o.matrix_world.translation)
            it['x'], it['z'] = round(x, 4), round(z, 4)
            zc = z
            if not (B['x0'] - 1 <= x <= B['x1'] + 1 and B['z0'] - 0.5 <= z <= B['z1'] + 0.5):
                warn('%s lies outside the %s bounds (%.2f, %.2f)' % (o.name, area, x, z))
            if t == 'puddle':
                rot = -o.matrix_world.to_euler('XYZ').z   # Blender turns about Z the other way (Y = -z); the property keeps the exact legacy value until the object is rotated
                d = (rot - p['rot'] + math.pi) % (2 * math.pi) - math.pi
                if abs(d) > 1e-3:
                    p['rot'] = round(rot, 4)
        else:
            ab = curve_ab(o, err)
            if ab is None:
                continue
            it['a'], it['b'] = ab
            zc = (ab[0][1] + ab[1][1]) / 2
        ch = chunk_of(cfg, zc)
        if 'chunk' in o.keys():
            if not cfg.get('chunks') or str(o['chunk']) not in cfg['chunks']:
                err('%s: chunk "%s" is not a chunk of this area' % (o.name, o['chunk']))
            else:
                ch = str(o['chunk'])
        if ch and t in ('roadStrip', 'groundPlane', 'channel'):
            it['chunk'] = ch
        it['p'] = p
        out.append(it)
    for k, n in (cfg.get('groundMin') or {}).items():
        if sum(1 for q in out if q['type'] == k) < n:
            err('at least %d "%s" needed (an instanced mesh with 0 instances would drop a shader program; the lane street is the road)' % (n, k))
    return out


def refresh_ground_proxies(objs):
    """redraw every box proxy from the values the exporter would write (a road strip shows the road's x, a pavement its 0.95 m band) and the ellipses from their radii"""
    errs = []
    for o in objs:
        t = o.get('type')
        T = ground_types()[t]
        if T['shape'] == 'box':
            x0, x1, z0, z1 = box_of(o, t, errs.append)
            p = params_of(o, t, errs.append)
            h = float(p.get('h', HEIGHT.get(t, 0.01))) if t in ('apron', 'patch', 'channel') else HEIGHT.get(t, 0.01)
            o.data = box_mesh(o.name, x1 - x0, z1 - z0, h)
            o.scale = (1, 1, 1)
            o.rotation_euler = (0, 0, 0)
            o.location = to_bl((x0 + x1) / 2, 0.0, (z0 + z1) / 2)
        elif t == 'puddle':
            p = params_of(o, t, errs.append)
            o.data = _mesh('px.' + o.name, ellipse(p['rx'] * SZ, p['rz'] * SZ))
        elif t == 'puddleSmall':
            p = params_of(o, t, errs.append)
            o.data = _mesh('px.' + o.name, ellipse(p['sx'], p['sz']))
