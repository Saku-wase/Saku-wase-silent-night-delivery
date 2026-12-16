#!/usr/bin/env python3
"""Canonical writer for src/stage/market.json (pure Python, no bpy).

Used by tools/stage_export.py and by the bootstrap (`--canon FILE` rewrites a file canonically).
Rules: numbers rounded to 4 decimals (-0 -> 0, integral -> int); angles in (-180, 180];
fixed key order per object; arrays sorted by natural id; one element per line; no timestamps.
"""
import json, math, re, sys

PROP_KEYS = ['id', 'type', 'x', 'y', 'z', 'ry', 'chunk', 'p', 'col', 'cover', 'parts']
PART_KEYS = ['type', 'x', 'y', 'z', 'ry', 'p']
BLDG_KEYS = ['id', 'x0', 'x1', 'z0', 'z1', 'h', 'front', 'u0', 'len', 'style', 'shops', 'pipes', 'extra']
SHOP_KEYS = ['u', 'side', 'name', 'awn', 'lit']
LAMP_KEYS = ['id', 'x', 'z', 'chunk', 'p']
STR_KEYS = ['id', 'type', 'a', 'b', 'chunk', 'p']
DECAL_KEYS = ['id', 'type', 'host', 'u', 'v', 'p']
STRUCT_KEYS = ['id', 'type', 'x0', 'x1', 'z0', 'z1', 'h', 'chunk', 'col', 'facades']
FACADE_KEYS = ['id', 'face', 'u0', 'len', 'off', 'p']
GROUND_KEYS = ['id', 'type', 'x0', 'x1', 'z0', 'z1', 'x', 'z', 'a', 'b', 'chunk', 'p']
FUR_KEYS = ['id', 'kind', 'model', 'x', 'y', 'z', 'front', 'face', 'fit', 'back', 'cast', 'col']
HIDE_KEYS = ['id', 'fur', 'x', 'z', 'y', 'yaw', 'exit']
LIGHT_KEYS = ['id', 'x', 'y', 'z', 'color', 'i', 'dist', 'shadow']
ANGLES = {'ry', 'yaw', 'h_ang'}


def num(v):
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        return v
    v = round(float(v), 4)
    if v == 0:
        return 0
    return int(v) if v == int(v) else v


def ang(v):
    v = num(v)
    v = math.fmod(v, 360.0)
    if v <= -180:
        v += 360
    elif v > 180:
        v -= 360
    return num(v)


def natkey(s):
    return [int(t) if t.isdigit() else t for t in re.split(r'(\d+)', s)]


def clean(v):
    if isinstance(v, dict):
        return {k: clean(x) for k, x in v.items()}
    if isinstance(v, (list, tuple)):
        return [clean(x) for x in v]
    return num(v)


def ordered(d, keys):
    out = {k: d[k] for k in keys if k in d}
    extra = [k for k in d if k not in keys]
    assert not extra, 'unknown keys %s' % extra
    return out


def sorted_dict(d):
    return {k: clean(d[k]) for k in sorted(d)}


def prop(it):
    it = dict(it)
    for k in ('x', 'y', 'z'):
        it[k] = num(it[k])
    it['ry'] = ang(it.get('ry', 0))
    it['p'] = sorted_dict(it.get('p', {}))
    if 'col' in it and it['col'] is not False:
        it['col'] = [num(v) for v in it['col']]
    if not it.get('cover'):
        it.pop('cover', None)
    if 'parts' in it:
        parts = []
        for q in it['parts']:
            q = dict(q)
            for k in ('x', 'y', 'z'):
                q[k] = num(q.get(k, 0))
            q['ry'] = ang(q.get('ry', 0))
            q['p'] = sorted_dict(q.get('p', {}))
            parts.append(ordered(q, PART_KEYS))
        parts.sort(key=lambda q: (q['x'], q['z'], q['y'], q['type']))
        it['parts'] = parts
    return ordered(it, PROP_KEYS)


def building(b):
    b = dict(b)
    for k in ('x0', 'x1', 'z0', 'z1', 'h', 'u0', 'len'):
        if k in b:
            b[k] = num(b[k])
    b['style'] = sorted_dict(b.get('style', {}))
    b['shops'] = [ordered(clean(s), SHOP_KEYS) for s in b.get('shops', [])]
    b['pipes'] = [num(v) for v in b.get('pipes', [])]
    b['extra'] = sorted_dict(b.get('extra', {}))
    return ordered(b, BLDG_KEYS)


def lamp(l):
    l = dict(l)
    l['x'], l['z'] = num(l['x']), num(l['z'])
    l['p'] = sorted_dict(l.get('p', {}))
    return ordered(l, LAMP_KEYS)


def string(s):
    s = dict(s)
    s['a'] = [num(v) for v in s['a']]
    s['b'] = [num(v) for v in s['b']]
    s['p'] = sorted_dict(s.get('p', {}))
    return ordered(s, STR_KEYS)


def decal(d):
    d = dict(d)
    d['u'], d['v'] = num(d['u']), num(d['v'])
    d['p'] = sorted_dict(d.get('p', {}))
    return ordered(d, DECAL_KEYS)


def ground(g):
    g = dict(g)
    for k in ('x0', 'x1', 'z0', 'z1', 'x', 'z'):
        if k in g:
            g[k] = num(g[k])
    for k in ('a', 'b'):
        if k in g:
            g[k] = [num(v) for v in g[k]]
    g['p'] = sorted_dict(g.get('p', {}))
    return ordered(g, GROUND_KEYS)


def structure(b):
    b = dict(b)
    for k in ('x0', 'x1', 'z0', 'z1', 'h'):
        b[k] = num(b[k])
    fl = []
    for f in b.get('facades', []):
        f = dict(f)
        f['u0'], f['len'] = num(f.get('u0', 0)), num(f['len'])
        if f.get('off'):
            f['off'] = num(f['off'])
        else:
            f.pop('off', None)
        f['p'] = sorted_dict(f.get('p', {}))
        fl.append(ordered(f, FACADE_KEYS))
    b['facades'] = fl
    return ordered(b, STRUCT_KEYS)


def canonical(J):
    out = {
        'version': 1,
        'area': J['area'],
        'source': {'blend': J['source']['blend'], 'sha256': J['source'].get('sha256', '')},
        'bounds': ordered(clean(J['bounds']), ['x0', 'x1', 'z0', 'z1']),
        'buildings': sorted((building(b) for b in J['buildings']), key=lambda b: natkey(b['id'])),
        'props': sorted((prop(p) for p in J['props']), key=lambda p: natkey(p['id'])),
        'lamps': sorted((lamp(l) for l in J['lamps']), key=lambda l: natkey(l['id'])),
        'strings': sorted((string(s) for s in J['strings']), key=lambda s: natkey(s['id'])),
    }
    if J.get('ground'):   # phase 2: the ground planes, aprons, fields, ruts and trails of the market (the file stays version 1)
        out['ground'] = sorted((ground(g) for g in J['ground']), key=lambda g: natkey(g['id']))
    t = J['tutorial']
    bw = dict(t['barrow'])
    bw['ry'] = ang(bw.get('ry', 0))
    if bw.get('col') is not None:
        bw['col'] = [num(v) for v in bw['col']]
    out['tutorial'] = {'barrow': ordered(clean(bw), ['id', 'x', 'z', 'ry', 'col'])}   # tut.barrel moved to alley.json
    n = J['npc']
    out['npc'] = {
        'tutStart': {'x': num(n['tutStart']['x']), 'z': num(n['tutStart']['z']), 'yaw': ang(n['tutStart']['yaw'])},
        'drunkPost': {'x': num(n['drunkPost']['x']), 'z': num(n['drunkPost']['z']), 'h': ang(n['drunkPost']['h'])},
        'drunkWander': {'pts': [[num(a), num(b)] for a, b in n['drunkWander']['pts']],
                        'speed': num(n['drunkWander']['speed']), 'pause': num(n['drunkWander']['pause'])},
    }
    return out


def _deep(v, key=None):
    """numbers rounded (angles wrapped), dict keys sorted (used for the v2 npc / paths / anchors blocks)"""
    if isinstance(v, dict):
        return {k: _deep(v[k], k) for k in sorted(v)}
    if isinstance(v, (list, tuple)):
        return [_deep(x, key) for x in v]
    if key in ('ry', 'yaw', 'h') and isinstance(v, (int, float)) and not isinstance(v, bool):
        return ang(v)
    return num(v)


def canonical_v2(J):
    """v2 area file: props (+ lanterns, litter ...), strings, npc / paths / anchors blocks; item arrays sorted by natural id"""
    out = {
        'version': J.get('version', 2),
        'area': J['area'],
        'source': {'blend': J['source']['blend'], 'sha256': J['source'].get('sha256', '')},
        'bounds': ordered(clean(J['bounds']), ['x0', 'x1', 'z0', 'z1']),
        'props': sorted((prop(p) for p in J.get('props', [])), key=lambda p: natkey(p['id'])),
    }
    if J.get('lamps'):   # alley: wall-free street lamps (id, x, z, chunk, p)
        out['lamps'] = sorted((lamp(l) for l in J['lamps']), key=lambda l: natkey(l['id']))
    out['strings'] = sorted((string(s) for s in J.get('strings', [])), key=lambda s: natkey(s['id']))
    if J.get('decals'):   # v3: bills, notices, signs, plates, the wall lamp (id, type, host face, u, v, p)
        out['decals'] = sorted((decal(d) for d in J['decals']), key=lambda d: natkey(d['id']))
    if J.get('ground'):   # v3: roads, kerbs, pavements, ground planes, puddles (id, type, extent, chunk, p)
        out['ground'] = sorted((ground(g) for g in J['ground']), key=lambda g: natkey(g['id']))
    if J.get('structures'):   # v3: the buildings of the chunk kit (blocks with their facades, natural id order = the legacy build order)
        out['structures'] = sorted((structure(b) for b in J['structures']), key=lambda b: natkey(b['id']))
    if J.get('tutorial'):   # alley: the hide barrel {id, x, z, r, h}
        out['tutorial'] = _deep(J['tutorial'])
    if J.get('npc'):
        out['npc'] = _deep(J['npc'])
    if J.get('paths'):
        out['paths'] = _deep(J['paths'])
    if J.get('anchors'):
        out['anchors'] = _deep(J['anchors'])
    return out


def canonical_house(J):
    """stage/house.blend -> src/stage/house.json: furniture / hides / lights in the legacy build order (tools/stage_refs.json house.order lists the legacy ids; new ids follow in natural order)"""
    from stage_common import refs
    H = refs().get('house', {})

    def order(items, legacy):
        pos = {k: i for i, k in enumerate(legacy)}
        return sorted(items, key=lambda it: (pos.get(it['id'], len(pos)), natkey(it['id'])))

    def fur(f):
        f = dict(f)
        for k in ('x', 'y', 'z'):
            f[k] = num(f[k]) if f.get(k) is not None else None
        if f.get('fit'):
            f['fit'] = [f['fit'][0], num(f['fit'][1])]
        if f.get('back'):
            f['back'] = [f['back'][0], num(f['back'][1])]
        if f.get('col'):
            f['col'] = [[num(v) if not isinstance(v, bool) else v for v in b] for b in f['col']]
        else:
            f.pop('col', None)
        f['cast'] = bool(f.get('cast'))
        return ordered(f, FUR_KEYS)

    def hide(h):
        h = dict(h)
        h['x'], h['z'], h['y'] = num(h['x']), num(h['z']), num(h['y'])
        h['yaw'] = ang(h['yaw'])
        h['exit'] = {'x': num(h['exit']['x']), 'z': num(h['exit']['z'])}
        return ordered(h, HIDE_KEYS)

    def light(l):
        l = dict(l)
        for k in ('x', 'y', 'z', 'i', 'dist'):
            l[k] = num(l[k])
        l['shadow'] = bool(l['shadow'])
        return ordered(l, LIGHT_KEYS)

    sp = J['spots']
    return {
        'version': 3, 'area': 'house',
        'source': {'blend': J['source']['blend'], 'sha256': J['source'].get('sha256', '')},
        'bounds': ordered(clean(J['bounds']), ['x0', 'x1', 'z0', 'z1']),
        'furniture': [fur(f) for f in order(J['furniture'], H.get('order', []))],
        'hides': [hide(h) for h in order(J['hides'], H.get('hideOrder', []))],
        'lights': [light(l) for l in order(J['lights'], H.get('lightOrder', []))],
        'spots': {k: sorted_dict(sp[k]) for k in sorted(sp)},
    }


def _line(v):
    return json.dumps(v, separators=(', ', ': '), ensure_ascii=False)


def dumps(J):
    C = canonical_house(J) if J.get('area') == 'house' else canonical_v2(J) if J.get('version', 1) >= 2 else canonical(J)
    lines = ['{']
    keys = list(C)
    for i, k in enumerate(keys):
        v = C[k]
        tail = ',' if i < len(keys) - 1 else ''
        if k == 'structures':   # one block per line group: the block, then its facades one per line
            lines.append('"structures": [')
            for j, b in enumerate(v):
                fl = b['facades']
                head = _line({kk: vv for kk, vv in b.items() if kk != 'facades'})[:-1]
                if fl:
                    lines.append('  ' + head + ', "facades": [')
                    for q, f in enumerate(fl):
                        lines.append('    ' + _line(f) + (',' if q < len(fl) - 1 else ''))
                    lines.append('  ]}' + (',' if j < len(v) - 1 else ''))
                else:
                    lines.append('  ' + head + ', "facades": []}' + (',' if j < len(v) - 1 else ''))
            lines.append(']' + tail)
        elif k in ('buildings', 'props', 'lamps', 'strings', 'decals', 'ground', 'furniture', 'hides', 'lights'):
            lines.append('"%s": [' % k)
            for j, e in enumerate(v):
                lines.append('  ' + _line(e) + (',' if j < len(v) - 1 else ''))
            lines.append(']' + tail)
        elif k in ('tutorial', 'npc', 'paths', 'anchors', 'spots'):
            lines.append('"%s": {' % k)
            sub = list(v)
            for j, s in enumerate(sub):
                lines.append('  "%s": %s%s' % (s, _line(v[s]), ',' if j < len(sub) - 1 else ''))
            lines.append('}' + tail)
        else:
            lines.append('"%s": %s%s' % (k, _line(v), tail))
    lines.append('}')
    return '\n'.join(lines) + '\n'


if __name__ == '__main__':
    if len(sys.argv) == 3 and sys.argv[1] == '--canon':
        with open(sys.argv[2]) as f:
            J = json.load(f)
        with open(sys.argv[2], 'w') as f:
            f.write(dumps(J))
    else:
        print('usage: stage_json.py --canon FILE')
        sys.exit(2)
