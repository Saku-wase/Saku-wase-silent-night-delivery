"""Proxy meshes for stage/market.blend (bpy side). A proxy is the visual bounding shape of a prop in Blender local axes:
local -Y is the front (three +z), every proxy carries a small wedge (0.15 m) on its front so the facing is visible."""
import math
import bpy

COLORS = {   # viewport colour by type (Solid shading "Object")
    'stall': (0.45, 0.28, 0.14, 1), 'cart': (0.45, 0.28, 0.14, 1), 'crate': (0.75, 0.62, 0.38, 1), 'barrel': (0.75, 0.62, 0.38, 1), 'sack': (0.75, 0.62, 0.38, 1),
    'post': (0.5, 0.5, 0.5, 1), 'chestnut': (0.6, 0.4, 0.2, 1), 'hay': (0.8, 0.7, 0.3, 1), 'planks': (0.5, 0.4, 0.3, 1), 'cluster': (0.75, 0.62, 0.38, 1),
    'lamp': (1.0, 0.85, 0.2, 1), 'barrow': (0.6, 0.3, 0.8, 1), 'hideBarrel': (0.6, 0.3, 0.8, 1), 'npcStart': (0.2, 0.8, 0.3, 1), 'npcPost': (0.2, 0.8, 0.3, 1),
    'building': (0.45, 0.45, 0.47, 1), 'cover': (1.0, 0.5, 0.1, 1),
    'lbarrel': (0.75, 0.62, 0.38, 1), 'lcrate': (0.75, 0.62, 0.38, 1), 'handcart': (0.45, 0.28, 0.14, 1), 'litterLane': (0.5, 0.35, 0.2, 1),
    'lantern': (1.0, 0.85, 0.2, 1), 'unlit': (0.45, 0.4, 0.2, 1), 'stranger': (0.2, 0.8, 0.3, 1), 'stash': (0.6, 0.3, 0.8, 1),
    'trough': (0.5, 0.5, 0.45, 1), 'signPost': (0.5, 0.5, 0.5, 1), 'pillarBox': (0.7, 0.1, 0.1, 1), 'cab': (0.3, 0.25, 0.2, 1), 'dray': (0.6, 0.3, 0.8, 1), 'bench': (0.35, 0.25, 0.15, 1), 'churns': (0.6, 0.6, 0.62, 1),
    'litter': (0.5, 0.35, 0.2, 1), 'tutSpot2': (0.2, 0.8, 0.3, 1), 'tutSpot3': (0.2, 0.8, 0.3, 1),
}


# decal cards: type -> (params -> (width, height, z of the bottom edge)); the sizes follow src/stagedeco.js / stagekit.js (the builders), see structrules.js DECAL_TYPES
DECAL_SIZE = {
    'sign': lambda p: (float(p.get('w', 1.2)), float(p.get('h', 0.3)), 0.0),
    'timetable': lambda p: (float(p.get('w', 1.6)), float(p.get('h', 1.2)), 0.0),
    'wallClock': lambda p: (0.9, 0.9, -0.45),
    'plate': lambda p: (float(p.get('w', 1.2)), float(p.get('h', 0.17)), 0.0),
    'wallLamp': lambda p: (0.24, 0.34, 0.0),
    'numberPlate': lambda p: (0.34, 0.17, -0.085) if str(p.get('text', 'No. 9')) != '28' else (0.3, 0.15, -0.075),
    'notice': lambda p: (0.45, 0.62, -0.31),
    'bill': lambda p: (0.55, 0.55, -0.275),
    'billTorn': lambda p: ((0.5 + (int(p.get('cell', 0)) % 3) * 0.05) * float(p.get('scale', 1)), 0.7 * float(p.get('scale', 1)), -0.35 * float(p.get('scale', 1))),
}
DECAL_COLORS = {'sign': (0.1, 0.2, 0.45, 1), 'timetable': (0.3, 0.3, 0.35, 1), 'wallClock': (0.85, 0.8, 0.6, 1), 'plate': (0.7, 0.55, 0.2, 1), 'wallLamp': (1.0, 0.85, 0.2, 1),
                'numberPlate': (0.7, 0.55, 0.2, 1), 'notice': (0.9, 0.86, 0.7, 1), 'bill': (0.8, 0.72, 0.5, 1), 'billTorn': (0.8, 0.72, 0.5, 1)}
COLORS.update(DECAL_COLORS)


class M:
    def __init__(self):
        self.v, self.f = [], []

    def box(self, x0, x1, y0, y1, z0, z1):
        b = len(self.v)
        self.v += [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
        self.f += [(b, b + 3, b + 2, b + 1), (b + 4, b + 5, b + 6, b + 7), (b, b + 1, b + 5, b + 4), (b + 1, b + 2, b + 6, b + 5), (b + 2, b + 3, b + 7, b + 6), (b + 3, b, b + 4, b + 7)]

    def cyl(self, r, h, n, z0=0.0, cx=0.0, cy=0.0):
        b = len(self.v)
        for z in (z0, z0 + h):
            for i in range(n):
                a = 2 * math.pi * i / n
                self.v.append((cx + r * math.cos(a), cy + r * math.sin(a), z))
        self.f.append(tuple(reversed(range(b, b + n))))
        self.f.append(tuple(range(b + n, b + 2 * n)))
        for i in range(n):
            j = (i + 1) % n
            self.f.append((b + i, b + j, b + n + j, b + n + i))

    def wedge(self, yfront, z0=0.0, z1=0.12):
        """small prism pointing out of the -Y face"""
        b = len(self.v)
        self.v += [(-0.15, yfront, z0), (0.15, yfront, z0), (0.0, yfront - 0.15, z0), (-0.15, yfront, z1), (0.15, yfront, z1), (0.0, yfront - 0.15, z1)]
        self.f += [(b, b + 1, b + 2), (b + 5, b + 4, b + 3), (b, b + 3, b + 4, b + 1), (b + 1, b + 4, b + 5, b + 2), (b + 2, b + 5, b + 3, b)]


def build(t, p, col=None):
    """-> (key, M) for a proxy of type t with params p (only the size params matter)"""
    m = M()
    if t == 'stall':
        w = float(p.get('w', 2.4)); key = 'stall.w%g' % w
        m.box(-w / 2, w / 2, -0.4, 0.4, 0, 1.05)
        for sx in (-1, 1):
            m.box(sx * (w / 2 - 0.05) - 0.03, sx * (w / 2 - 0.05) + 0.03, 0.34, 0.4, 0, 2.3)
        m.wedge(-0.4)
    elif t == 'cart':
        key = 'cart'; m.box(-0.7, 0.7, -0.46, 0.46, 0.34, 0.8); m.box(0.7, 2.0, -0.33, 0.33, 0.34, 0.39); m.wedge(-0.46, 0.34, 0.5)
    elif t == 'crate':
        s = float(p.get('s', 0.6)); key = 'crate.s%g' % s; m.box(-s / 2, s / 2, -s / 2, s / 2, 0, 0.9 * s); m.wedge(-s / 2, 0, min(0.12, 0.9 * s))
    elif t == 'barrel':
        h = float(p.get('h', 0.9)); key = 'barrel.h%g' % h; m.cyl(0.37, h, 8); m.wedge(-0.37)
    elif t == 'sack':
        key = 'sack'; m.box(-0.26, 0.26, -0.22, 0.22, 0, 0.34); m.wedge(-0.22, 0, 0.1)
    elif t == 'post':
        h, r = float(p.get('h', 4.5)), float(p.get('r', 0.05)); key = 'post.h%g.r%g' % (h, r); m.cyl(r, h, 5)
    elif t == 'lamp':
        key = 'lamp'; m.cyl(0.075, 3.2, 6); m.box(-0.11, 0.11, -0.11, 0.11, 3.1, 3.42); m.wedge(-0.11, 3.1, 3.2)
    elif t == 'chestnut':
        key = 'chestnut'; m.box(-0.5, 0.5, -0.34, 0.34, 0, 1.0); m.wedge(-0.34)
    elif t == 'hay':
        key = 'hay'; m.box(-0.4, 1.2, -0.25, 0.25, 0, 0.8); m.wedge(-0.25)
    elif t == 'planks':
        key = 'planks'; m.box(0, 2.0, -1.2, 0, 0, 0.1); m.wedge(-1.2, 0, 0.1)
    elif t == 'barrow':
        key = 'barrow'; m.box(-0.75, 0.75, -0.5, 0.5, 0, 1.2); m.box(0.75, 2.1, -0.4, 0.4, 0.3, 0.36); m.wedge(-0.5)
    elif t == 'hideBarrel':
        r, h = float(p.get('r', 0.52)), float(p.get('h', 1.5)); key = 'hide.r%g.h%g' % (r, h); m.cyl(r, h, 8); m.wedge(-r)
    elif t == 'litter':
        r = float(p.get('r', 3.0)); key = 'litter.r%g' % r; m.box(-r, r, -r, r, 0, 0.04); m.wedge(-r, 0, 0.04)
    elif t in ('npcStart', 'npcPost', 'tutSpot2', 'tutSpot3'):
        key = 'npc'; m.box(-0.25, 0.25, -0.15, 0.15, 0, 1.75); m.wedge(-0.15, 0.9, 1.1)
    elif t == 'lbarrel':
        key = 'lbarrel'; m.cyl(0.32, 0.8, 8); m.wedge(-0.32)
    elif t == 'lcrate':
        up = bool(p.get('up', False)); key = 'lcrate' + ('.up' if up else ''); m.box(-0.25, 0.25, -0.2, 0.2, 0, 0.4); m.wedge(-0.2, 0, 0.1)
    elif t == 'handcart':
        key = 'handcart'; m.box(-0.8, 0.5, -0.4, 0.4, 0.3, 0.9); m.box(0.5, 1.8, -0.3, 0.3, 0.3, 0.36); m.wedge(-0.4, 0.3, 0.5)
    elif t == 'litterLane':
        kind = str(p.get('kind', 'cluster')); key = 'litter.' + kind; r = {'cluster': 0.5, 'hard': 0.3, 'heap': 0.4, 'trail': 0.25}.get(kind, 0.4)
        m.box(-r, r, -0.12, 0.12, 0, 0.06); m.wedge(-0.12, 0, 0.06)
    elif t == 'lantern':
        key = 'lantern'; m.cyl(0.04, 3.0, 5); m.box(-0.13, 0.13, -0.13, 0.13, 2.95, 3.35); m.wedge(-0.13, 3.0, 3.2)
    elif t == 'stranger':
        key = 'npc'; m.box(-0.25, 0.25, -0.15, 0.15, 0, 1.95); m.wedge(-0.15, 0.9, 1.1)
    elif t == 'stash':
        key = 'stash'; m.box(-0.8, 1.8, -0.4, 0.4, 0, 0.1); m.cyl(0.05, 4.4, 5, 0, 0, 0)
    elif t == 'trough':
        key = 'trough'; m.box(-1.0, 1.0, -0.35, 0.35, 0, 0.8); m.wedge(-0.35, 0, 0.1)
    elif t == 'signPost':
        w = float(p.get('w', 0.9)); h = float(p.get('h', 0.28)); y = float(p.get('y', 2.3)); key = 'signPost.%g.%g.%g' % (w, h, y)
        m.cyl(0.04, y + h + 0.1, 6); m.box(-w / 2, w / 2, -0.04, 0.04, y, y + h)
    elif t == 'pillarBox':
        key = 'pillarBox'; m.cyl(0.3, 1.6, 10)
    elif t == 'cab':   # the cab (x +-0.9, z -1.1..+0.9 behind) and the horse towards -z (Blender +Y)
        key = 'cab'; m.box(-0.9, 0.9, -1.1, 1.0, 0, 2.3); m.box(-0.3, 0.3, 1.0, 4.5, 0, 2.3)
    elif t == 'bench':   # x +-1.2, z +-0.5; the back rest on the -z side (Blender +Y)
        key = 'bench'; m.box(-1.0, 1.0, -0.4, 0.1, 0, 0.48); m.box(-1.0, 1.0, 0.32, 0.4, 0, 1.1)
    elif t == 'churns':
        n = int(p.get('n', 3)); key = 'churns.n%d' % n
        for k in range(n):
            m.cyl(0.2, 0.7, 8, 0.0, k * 0.5, 0.0)
    elif t == 'dray':   # the whole road, wall to wall, collider 3 m high (z +-0.55)
        key = 'dray'; m.box(-6.5, 6.5, -0.55, 0.55, 0, 3.0)
    elif t in DECAL_SIZE:   # decal cards (phase 1): the card w x h, 2 cm thick, its front towards -Y; bottom-anchored (sign, timetable, plate, wallLamp) or centred on the object origin
        w, h, base = DECAL_SIZE[t](p)
        key = 'decal.%s.%g.%g' % (t, w, h)
        if t == 'wallLamp':
            m.box(-0.1, 0.1, -0.7, 0.0, 0, 0.34)
        else:
            m.box(-w / 2, w / 2, -0.02, 0.0, base, base + h)
        m.wedge(-0.02 if t != 'wallLamp' else -0.7, base + h * 0.4, base + h * 0.6)
    elif t == 'cluster':
        b = col
        key = 'cluster.' + ','.join('%g' % v for v in b)
        m.box(b[0], b[1], -b[3], -b[2], 0, b[4])
    else:
        raise ValueError('no proxy for type ' + t)
    return 'px.' + key, m


def proxy_mesh(t, p, col=None, unique=None):
    name, m = build(t, p, col)
    if unique:
        name = 'px.' + unique
    me = bpy.data.meshes.get(name)
    if me is None or unique:
        if me is None:
            me = bpy.data.meshes.new(name)
        else:
            me.clear_geometry()
        me.from_pydata(m.v, [], m.f)
        me.update()
    return me


def building_mesh(name, w, d, h, front_mat, wall_mat):
    """box w (local X) x d (local Y) x h, origin at the footprint centre at ground level; faces looking -Y use material slot 1 (front)"""
    me = bpy.data.meshes.new(name)
    m = M(); m.box(-w / 2, w / 2, -d / 2, d / 2, 0, h)
    me.from_pydata(m.v, [], m.f); me.update()
    me.materials.append(wall_mat); me.materials.append(front_mat)
    for poly in me.polygons:
        poly.material_index = 1 if poly.normal.y < -0.5 else 0
    return me
