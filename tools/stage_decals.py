"""Decals in the area .blend files (phase 1 of the structure plan): the bpy side shared by the bootstrap, the migration (stage_decals_add.py) and the exporter.
A decal is a thin card object in the collection 15_decals: location = the card's position (the point (u, v, d) of its host face), rotation = the host's facing (set here, ignored on export), custom
properties `type`, `host` (a face id of 90_reference: ref.face.*) and the parameters of the type (tools/stage_refs.json decalTypes, from src/structrules.js). Moving the card moves it on the wall."""
import math, os, sys
import bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from stage_common import to_bl, from_bl, decal_types, faces_of, face_uv, face_pt
from stage_proxy import COLORS, proxy_mesh, M

TYPE_NAMES = None


def type_names():
    global TYPE_NAMES
    if TYPE_NAMES is None:
        TYPE_NAMES = set(decal_types())
    return TYPE_NAMES


def facing_deg(f):
    return math.degrees(math.atan2(f['nx'], f['nz']))


def _setprops(o, d):
    for k, v in d.items():
        if isinstance(v, bool):
            o[k] = int(v)
        else:
            o[k] = v


def add_decal(coll, it, faces):
    """one decal item of the JSON ({id, type, host, u, v, p}) -> an object in `coll`"""
    f = faces[it['host']]
    T = decal_types()[it['type']]
    p = {**T.get('p', {}), **(it.get('p') or {})}
    d = float(p.get('d', 0.0))
    x, z = face_pt(f, it['u'], d)
    o = bpy.data.objects.new(it['id'], proxy_mesh(it['type'], p))
    o.location = to_bl(x, it['v'], z)
    o.rotation_euler = (0, 0, math.radians(facing_deg(f)))
    o.color = COLORS[it['type']]
    coll.objects.link(o)
    _setprops(o, {'type': it['type'], 'host': it['host'], **p})
    attach(o, it['host'])
    return o


def attach(o, host):
    """a decal on a data facade is a child of its panel (keeps its world pose), so it follows the wall when the building moves"""
    panel = bpy.data.objects.get(host)
    if panel is not None and panel.get('type') == 'facade':
        bpy.context.view_layer.update()
        o.parent = panel
        o.matrix_parent_inverse = panel.matrix_world.inverted()


def add_face_refs(coll, faces):
    """the host faces as wire outlines (hide_select, never exported): ref.face.<id> = len x h in the wall's plane, origin at u = 0"""
    for fid, f in faces.items():
        name = 'ref.' + fid
        if name in bpy.data.objects:
            continue
        m = M(); m.box(0, f['len'], -0.01, 0.01, 0, f['h'])
        me = bpy.data.meshes.new('px.' + name); me.from_pydata(m.v, [], m.f); me.update()
        o = bpy.data.objects.new(name, me); o.display_type = 'WIRE'; o.hide_select = True; o.color = (0.4, 0.55, 0.8, 1)
        x, z = f['ox'], f['oz']
        o.location = to_bl(x, 0, z); o.rotation_euler = (0, 0, math.radians(facing_deg(f)))
        coll.objects.link(o)


def export_decals(area, objs, err, warn, extra_faces=None):
    """-> the `decals` list of the area JSON from the decal objects in `objs` (checks every rule of structrules.checkDecal in python)"""
    faces, types, out = {**faces_of(area), **(extra_faces or {})}, decal_types(), []
    for o in sorted(objs, key=lambda o: o.name):
        t = o.get('type')
        T = types[t]
        host = o.get('host')
        if host not in faces:
            err('%s: host "%s" is not a host face of %s (%s)' % (o.name, host, area, ', '.join(faces) or 'none'))
            continue
        f = faces[host]
        mw = o.matrix_world
        eul = mw.to_euler('XYZ')
        if abs(math.degrees(eul.x)) > 0.01 or abs(math.degrees(eul.y)) > 0.01:
            err('%s: rotation X/Y must be 0 (a decal faces its host; use the custom property rz for a roll)' % o.name)
        dz = (math.degrees(eul.z) - facing_deg(f) + 180) % 360 - 180
        if abs(dz) > 0.5:
            warn('%s: the rotation is ignored (a decal faces its host face %s, %+.1f deg); use the custom property rz for a roll' % (o.name, host, dz))
        x, y, z = from_bl(mw.translation)
        u, d = face_uv(f, x, z)
        allowed = set(T.get('p', {})) | {'type', 'host'}
        for k in o.keys():
            if not k.startswith('_') and k != 'cycles' and k not in allowed:
                err('%s: unknown custom property "%s" (allowed for %s: %s)' % (o.name, k, t, ', '.join(sorted(allowed))))
        p = {}
        for k, dv in T.get('p', {}).items():
            v = o[k] if k in o.keys() else dv
            if isinstance(dv, bool):
                v = bool(v)
            elif k in (T.get('enums') or {}):   # atlas indices are integers (idx, row, cell); every other number is a float (JSON cannot tell 0 from 0.0)
                v = int(round(float(v)))
            elif isinstance(dv, (int, float)):
                v = float(v)
            else:
                v = str(v)
            p[k] = v
        if 'd' in T.get('p', {}):
            p['d'] = round(d, 4)
            if d < -0.05 or d > 1.0:
                err('%s: the card is %.2f m from its host %s (must be -0.05 .. 1.0; move it back to the wall)' % (o.name, d, host))
            elif d > 0.5:
                warn('%s: the card floats %.2f m in front of %s' % (o.name, d, host))
        elif abs(d) > 0.3:
            if abs(d) > 1.0:
                err('%s: the card is %.2f m from its host %s' % (o.name, d, host))
            else:
                warn('%s: %.2f m from its host %s (its offset is fixed by the game; only u and v are exported)' % (o.name, d, host))
        if u < -0.01 or u > f['len'] + 0.01:
            warn('%s: u %.2f is outside %s (0..%g); clamped' % (o.name, u, host, f['len']))
            u = min(max(u, 0.0), f['len'])
        if y < -0.01 or y > f['h'] + 0.5:
            warn('%s: v %.2f is outside %s (0..%g)' % (o.name, y, host, f['h']))
        for k, n in (T.get('enums') or {}).items():
            if not 0 <= p[k] < n:
                err('%s: %s must be 0..%d (the atlas has %d cells), is %s' % (o.name, k, n - 1, n, p[k]))
        if T.get('texts') and p.get('text') not in T['texts']:
            err('%s: text must be one of %s (a texture of the game; a new text is a code change), is "%s"' % (o.name, ' / '.join(T['texts']), p.get('text')))
        if T.get('lamp') and p.get('light') not in ('steady', 'pulse', 'flicker', 'off'):
            err('%s: light must be steady / pulse / flicker / off (is "%s")' % (o.name, p.get('light')))
        out.append({'id': o.name, 'type': t, 'host': host, 'u': round(u, 4), 'v': round(y, 4), 'p': p})
    return out


def refresh_decal_proxies(objs):
    for o in objs:
        t = o.get('type')
        p = {k: o[k] for k in o.keys() if not k.startswith('_')}
        o.data = proxy_mesh(t, p)
