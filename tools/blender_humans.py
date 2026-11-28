# Human-proportioned Emily and Santa. Run with the bpy Python: python humans.py -- outdir
import bpy, bmesh, math, random, os, sys
sys.path.insert(0, os.path.dirname(__file__))
import models as B   # reuse helpers (mat, srgb, sphere, tube, lathe, torus, box, cyl, empty, export, reset, boolean_sub)
from mathutils import Vector
OUT = sys.argv[sys.argv.index('--') + 1]
random.seed(3)

def sstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)

def sculpt_head(name, R, m, P):
    """Unit sphere pushed into a human head. Blender: x right, -y front, z up. Returns (obj, eye_positions)."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=72, ring_count=48, radius=1)
    o = bpy.context.object; o.name = name
    G = lambda x, z, cx, cz, sx, sz: math.exp(-((x - cx) ** 2 / sx + (z - cz) ** 2 / sz))
    for v in o.data.vertices:
        x, y, z = v.co
        x *= P['w']; y *= 0.94; z *= 1.1
        if y > 0: y *= 1.06                         # fuller back of the skull
        if z < 0:                                   # jaw and chin taper
            t = sstep(0, -1.1, z); x *= 1 - P['jaw'] * t; y *= 1 - (0.25 if y > 0 else 0.06) * t
        f = -y; wf = sstep(0.1, 0.5, f)
        if f > 0.55: f = 0.55 + (f - 0.55) * 0.65   # flatter face plane
        d = 0.0
        d += P['nose'] * G(x, z, 0, -0.1, 0.008, 0.06) + P['nose'] * 0.45 * G(x, z, 0, -0.3, 0.012, 0.008)
        for s in (-1, 1):
            d -= P['socket'] * G(x, z, s * 0.3, 0.1, 0.018, 0.012)
            d += 0.035 * G(x, z, s * 0.3, 0.27, 0.045, 0.005)
            d += P['cheek'] * G(x, z, s * 0.4, -0.25, 0.03, 0.03)
            d -= 0.025 * G(x, z, s * 0.18, -0.5, 0.004, 0.004)   # mouth corners
        d -= 0.02 * G(x, z, 0, -0.48, 0.03, 0.002)
        d += 0.05 * G(x, z, 0, -0.85, 0.03, 0.02)                # chin
        d += P.get('muzzle', 0.08) * G(x, z, 0, -0.45, 0.07, 0.06)  # the mouth area sits forward
        d += P['nose'] * 0.4 * G(x, z, 0, 0.12, 0.004, 0.03)       # nose bridge
        d -= 0.03 * G(x, z, 0, -0.68, 0.02, 0.006)               # under the lip
        f += d * wf
        v.co = (x, -f if wf > 0 else y, z)
    pts = [tuple(v.co) for v in o.data.vertices if v.co.y < 0]
    def F(xc, zc):   # front surface depth (positive, in metres) at (xc, zc) given in metres
        xu, zu = xc / R, zc / R
        near = sorted(pts, key=lambda p: (p[0] - xu) ** 2 + (p[2] - zu) ** 2)[:4]
        return R * sum(-p[1] for p in near) / len(near)
    o.scale = (R, R, R); bpy.ops.object.transform_apply(scale=True)
    B.finish(o, m)
    eyes = [(s * 0.3 * R, -F(s * 0.3 * R, 0.1 * R), 0.1 * R) for s in (-1, 1)]
    return o, eyes, F

def strand(name, pts, r0, r1, m, parent=None):
    """A smooth tapering lock (NURBS curve with per-point radius)."""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1.0; cu.bevel_resolution = 3; cu.use_fill_caps = True; cu.resolution_u = 8
    sp = cu.splines.new('NURBS'); sp.points.add(len(pts) - 1); sp.order_u = 3; sp.use_endpoint_u = True
    for i, p in enumerate(pts): sp.points[i].co = (*p, 1); sp.points[i].radius = r0 + (r1 - r0) * i / (len(pts) - 1)
    o = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.convert(target='MESH'); o = bpy.context.object; o.select_set(False)
    B.finish(o, m)
    if parent: o.parent = parent
    return o

def skin_limb(name, verts, edges, radii, m, sub=2):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, edges, []); me.update()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    sk = o.modifiers.new('skin', 'SKIN'); sk.branch_smoothing = 0.6
    for i, r in enumerate(radii):
        o.data.skin_vertices[0].data[i].radius = (r, r)
    o.data.skin_vertices[0].data[0].use_root = True
    s = o.modifiers.new('sub', 'SUBSURF'); s.levels = sub
    bpy.ops.object.modifier_apply(modifier='skin'); bpy.ops.object.modifier_apply(modifier='sub')
    o.select_set(False)
    return B.finish(o, m)

def hand(name, at, m, scale=1.0, spread=0.25, curl=0.15, up=(0, 0, -1), side=1):
    """A small hand on a skin skeleton: wrist, palm, four fingers and a thumb. up = direction the fingers point."""
    ux, uy, uz = up; L = scale
    V = [(0, 0, 0), (ux * 0.04 * L, uy * 0.04 * L, uz * 0.04 * L)]; E = [(0, 1)]; Rr = [0.022 * L, 0.026 * L]
    px, py, pz = V[1]
    for k in range(4):
        a = (k - 1.5) * spread
        off = (side * math.sin(a) * 0.022 * L * 1.0, 0, 0)
        base = (px + off[0] + ux * 0.035 * L, py + uy * 0.035 * L, pz + uz * 0.035 * L)
        tip = (base[0] + side * math.sin(a) * 0.01 * L + ux * 0.05 * L, base[1] - curl * 0.03 * L + uy * 0.05 * L, base[2] + uz * 0.05 * L * (1 - 0.15 * abs(k - 1.5)))
        i = len(V); V += [base, tip]; E += [(1, i), (i, i + 1)]; Rr += [0.007 * L, 0.006 * L]
    i = len(V); V += [(px - side * 0.022 * L, py - 0.012 * L, pz), (px - side * 0.04 * L + ux * 0.02 * L, py - 0.03 * L, pz + uz * 0.02 * L)]
    E += [(1, i), (i, i + 1)]; Rr += [0.009 * L, 0.0075 * L]
    o = skin_limb(name, [(a + at[0], b + at[1], c + at[2]) for a, b, c in V], E, Rr, m, sub=1)
    return o

def eye(parent, pos, Rr, white, iris, pupil, lid, prefix, iris_r=0.48, gaze=(0, 0)):
    x, y, z = pos
    e = B.sphere(prefix + 'eyeball', Rr, (x, y + Rr * 0.55, z), white, seg=16, rings=10); e.parent = parent
    fx, fz = gaze
    ir = B.sphere(prefix + 'iris', Rr * iris_r, (x + fx * Rr, y - Rr * 0.38, z + fz * Rr), iris, scale=(1, 0.35, 1), seg=16, rings=8); ir.parent = parent
    pu = B.sphere(prefix + 'pupil', Rr * iris_r * 0.45, (x + fx * Rr, y - Rr * 0.47, z + fz * Rr), pupil, scale=(1, 0.3, 1), seg=12, rings=6); pu.parent = parent
    ld = B.sphere('lidL' if x < 0 else 'lidR', Rr * 1.12, (x, y + Rr * 0.5, z), lid, scale=(1.05, 1, 1.0), seg=16, rings=10); ld.parent = parent
    return e

# ---------------------------------------------------------------- Emily (about seven, porcelain-doll pale, lace nightgown)
def emily():
    B.reset(); B.MATS.clear()
    S = B.srgb
    skin = B.mat('porcelain', S('#eee2d4'), 0.28); gown = B.mat('gown', S('#e6dfd0'), 0.85); lace = B.mat('lace', S('#f3eee3'), 0.9)
    hairm = B.mat('hair', S('#3a2416'), 0.5); ribbon = B.mat('ribbon', S('#8e1c22'), 0.4); white = B.mat('eyewhite', S('#f4f0ea'), 0.1)
    iris = B.mat('iris', S('#3f6f96'), 0.08); pupil = B.mat('pupil', S('#060404'), 0.05); lips = B.mat('lips', S('#b8434a'), 0.35)
    blush = B.mat('blush', S('#e6a8a2'), 0.4); lash = B.mat('lash', S('#1a0f0a'), 0.6); slipper = B.mat('slipper', S('#5a1a22'), 0.6)
    HZ = 1.06; R = 0.1
    # nightgown: long, A-line, elliptical section, yoke and pin-tucks
    B.lathe('gown', [(0.0, 0.035), (0.235, 0.035), (0.245, 0.06), (0.215, 0.25), (0.175, 0.5), (0.14, 0.68), (0.128, 0.78), (0.132, 0.84), (0.122, 0.885), (0.085, 0.915), (0.04, 0.94), (0.0, 0.94)], gown, seg=40, sy=0.78)
    for z, Rr, amp, n in [(0.04, 0.245, 0.014, 16), (0.13, 0.226, 0.01, 16)]:
        pts = [((Rr + amp * math.sin(n * a)) * math.cos(a), (Rr + amp * math.sin(n * a)) * math.sin(a) * 0.78, z + 0.007 * math.cos(n * a)) for a in [i / 120 * 2 * math.pi for i in range(120)]]
        B.tube('ruffle', pts, 0.012, lace, closed=True)
    pts = [((0.05 + 0.008 * math.sin(12 * a)) * math.cos(a), (0.05 + 0.008 * math.sin(12 * a)) * math.sin(a) * 0.85, 0.935) for a in [i / 72 * 2 * math.pi for i in range(72)]]
    B.tube('collar', pts, 0.011, lace, closed=True)
    for k in range(-2, 3): B.tube('tuck', [(k * 0.018, -0.1, 0.9 - abs(k) * 0.004), (k * 0.02, -0.108, 0.76)], 0.003, lace)
    for k in range(4): B.sphere('button', 0.0055, (0, -0.111, 0.89 - k * 0.04), lace, seg=8, rings=6)
    # slippers peeping out under the hem
    for s in (-1, 1): B.sphere('slipper', 1.0, (s * 0.06, -0.13, 0.025), slipper, scale=(0.035, 0.065, 0.025), seg=14, rings=8)
    # neck
    skin_limb('neck', [(0, 0, 0.9), (0, 0, 0.99)], [(0, 1)], [0.03, 0.028], skin, sub=1)
    # arms in sleeves on pivots (the game swings armL / armR)
    for s, nm in ((-1, 'armL'), (1, 'armR')):
        piv = B.empty(nm, (s * 0.125, 0, 0.885))
        sh = (0, 0, 0); el = (s * 0.03, -0.02, -0.2); wr = (s * 0.035, -0.06, -0.38)
        sl = skin_limb('sleeve', [sh, el, wr], [(0, 1), (1, 2)], [0.042, 0.032, 0.03], gown, sub=2); sl.parent = piv
        puff = B.sphere('puff', 0.05, (s * 0.005, 0, -0.01), gown, scale=(1, 1, 0.9), seg=14, rings=8); puff.parent = piv
        cf = B.torus('cuff', 0.031, 0.009, (wr[0], wr[1], wr[2] + 0.005), lace, maj=14, mn=5); cf.parent = piv
        h = hand('hand', (wr[0], wr[1], wr[2] - 0.01), skin, scale=0.85, spread=0.18, side=s); h.parent = piv
    # head
    head = B.empty('head', (0, 0, HZ))
    P = dict(w=0.82, jaw=0.32, nose=0.09, socket=0.075, cheek=0.055)
    hm, eyes, F = sculpt_head('skin', R, skin, P); hm.parent = head
    for s, ep in zip((-1, 1), eyes):
        eye(head, ep, R * 0.135, white, iris, pupil, skin, 'e_', iris_r=0.55)
        B.tube('lashline', [(ep[0] + R * 0.14 * math.cos(a), ep[1] - R * 0.02 - R * 0.06 * math.sin(a), ep[2] + R * 0.1 * math.sin(a)) for a in [math.pi * (0.1 + 0.8 * i / 10) for i in range(11)]], R * 0.012, lash).parent = head
        B.tube('brow', [(ep[0] - s * R * 0.12, ep[1] - R * 0.03, ep[2] + R * 0.22), (ep[0], ep[1] - R * 0.06, ep[2] + R * 0.26), (ep[0] + s * R * 0.14, ep[1] - R * 0.02, ep[2] + R * 0.22)], R * 0.012, B.mat('browc', S('#5a3a26'), 0.6)).parent = head
        bl = B.sphere('blush', R * 0.12, (s * R * 0.4, -F(s * R * 0.4, -R * 0.26) + R * 0.02, -R * 0.26), blush, scale=(1, 0.25, 0.7), seg=12, rings=6); bl.parent = head
    # painted rosebud mouth, a fixed little smile
    lp = lambda x, z: (x, -F(x, z) + R * 0.01, z)
    B.tube('lipU', [lp(-R * 0.13, -R * 0.5), lp(-R * 0.05, -R * 0.465), lp(0, -R * 0.48), lp(R * 0.05, -R * 0.465), lp(R * 0.13, -R * 0.5)], R * 0.025, lips).parent = head
    B.sphere('lipL', R * 0.07, lp(0, -R * 0.545), lips, scale=(1.2, 0.35, 0.55), seg=12, rings=6).parent = head
    for s in (-1, 1): B.sphere('ear', 1.0, (s * R * 0.83, R * 0.02, -R * 0.02), skin, scale=(R * 0.08, R * 0.2, R * 0.28), seg=12, rings=8).parent = head
    # hair: cap with a centre parting, long ringlets down the back and sides, ribbon bow
    cap = B.sphere('haircap', R * 1.07, (0, R * 0.06, R * 0.12), hairm, scale=(0.86, 1.0, 1.04), seg=28, rings=18)
    cut = B.box('cut', (R * 2.4, R * 1.2, R * 1.5), (0, -R * 0.85, -R * 0.35), hairm, 0); B.boolean_sub(cap, cut)
    cut2 = B.box('cut2', (R * 2.4, R * 1.4, R * 1.2), (0, -R * 0.2, -R * 0.95), hairm, 0); B.boolean_sub(cap, cut2)
    cap.parent = head
    B.tube('parting', [(0, -R * 0.55, R * 0.98), (0, R * 0.2, R * 1.16)], R * 0.01, B.mat('scalp', S('#c9b4a0'), 0.6)).parent = head
    for k in range(14):
        a = math.pi * (0.05 + 0.9 * k / 13)
        x0, y0 = math.cos(a) * R * 0.82, math.sin(a) * R * 0.85 + R * 0.05
        L = R * (2.2 + 0.6 * random.random()) if 3 < k < 11 else R * 1.6
        pts = [(x0 + R * 0.13 * math.cos(t * 1.4) * (1 + t * 0.03), y0 + R * 0.13 * math.sin(t * 1.4), -R * 0.1 - t * L / 16) for t in range(17)]
        B.tube('ringlet', pts, R * 0.07, hairm).parent = head
    for s in (-1, 1):
        B.torus('bowloop', R * 0.42, R * 0.13, (s * R * 0.48, R * 0.75, R * 0.85), ribbon, rot=(0, math.radians(s * 65), math.radians(20)), maj=18, mn=6, scale=(1, 0.55, 1)).parent = head
        B.tube('bowtail', [(s * R * 0.1, R * 0.85, R * 0.75), (s * R * 0.3, R * 1.0, R * 0.2), (s * R * 0.35, R * 1.05, -R * 0.3)], R * 0.06, ribbon).parent = head
    B.sphere('bowknot', R * 0.18, (0, R * 0.85, R * 0.82), ribbon, seg=12, rings=8).parent = head
    B.export('emily')

# ---------------------------------------------------------------- the apprentice Father Christmas, startled (for the photograph)
def santa():
    B.reset(); B.MATS.clear()
    S = B.srgb
    skin = B.mat('skin', S('#e2b49a'), 0.55); robe = B.mat('robe', S('#9a2222'), 0.85); fur = B.mat('fur', S('#ece6da'), 1.0)
    leather = B.mat('leather', S('#3a2414'), 0.55); brass = B.mat('brass', S('#c09a4a'), 0.3, 1.0); sack = B.mat('sack', S('#6a5236'), 0.95)
    beardm = B.mat('beard', S('#e9e5dd'), 1.0); white = B.mat('eyewhite', S('#f2eee8'), 0.15); iris = B.mat('iris', S('#5a3a22'), 0.1)
    pupil = B.mat('pupil', S('#060404'), 0.05); mouth = B.mat('mouth', S('#3a1210'), 0.6); cheek = B.mat('cheek', S('#d88a7a'), 0.5)
    HZ = 1.66; R = 0.112
    # robe with a bit of a belly, fur trims, belt, boots
    B.lathe('robe', [(0.0, 0.03), (0.36, 0.03), (0.355, 0.08), (0.32, 0.4), (0.3, 0.75), (0.315, 0.92), (0.3, 1.05), (0.27, 1.2), (0.245, 1.36), (0.225, 1.44), (0.14, 1.5), (0.06, 1.53), (0.0, 1.53)], robe, seg=40, sy=0.78)
    pts = [(0.36 * math.cos(a), 0.36 * 0.78 * math.sin(a), 0.06) for a in [i / 60 * 2 * math.pi for i in range(60)]]; B.tube('hem', pts, 0.045, fur, closed=True)
    B.tube('placket', [(0, -0.255, 0.08), (0, -0.25, 0.75), (0, -0.25, 0.92), (0, -0.215, 1.2), (0, -0.17, 1.42)], 0.035, fur)
    pts = [(0.31 * math.cos(a), 0.31 * 0.78 * math.sin(a), 0.92) for a in [i / 60 * 2 * math.pi for i in range(60)]]; B.tube('belt', pts, 0.026, leather, closed=True)
    B.box('buckle', (0.08, 0.02, 0.07), (0, -0.25, 0.92), brass, 0.004)
    for s in (-1, 1): B.sphere('boot', 1.0, (s * 0.12, -0.2, 0.05), leather, scale=(0.06, 0.12, 0.05), seg=14, rings=8)
    skin_limb('neck', [(0, 0, 1.5), (0, -0.01, 1.58)], [(0, 1)], [0.05, 0.045], skin, sub=1)
    # arms thrown up in surprise, gloved hands spread
    for s in (-1, 1):
        sh = (s * 0.21, 0, 1.43); el = (s * 0.38, -0.06, 1.27); wr = (s * 0.43, -0.16, 1.45)
        skin_limb('sleeve', [sh, el, wr], [(0, 1), (1, 2)], [0.075, 0.065, 0.06], robe, sub=2)
        B.torus('cuff', 0.062, 0.024, wr, fur, rot=(math.radians(65), 0, s * math.radians(15)), maj=18, mn=6)
        hand('glove', (wr[0], wr[1] - 0.01, wr[2] + 0.02), leather, scale=1.3, spread=0.35, curl=-0.2, up=(s * 0.25, -0.2, 0.95), side=s)
    B.lathe('cape', [(0.0, 1.5), (0.16, 1.49), (0.27, 1.36), (0.3, 1.24), (0.0, 1.25)], robe, seg=36, sy=0.85)
    # head
    head = B.empty('head', (0, 0, HZ))
    P = dict(w=0.8, jaw=0.22, nose=0.17, socket=0.085, cheek=0.06)
    hm, eyes, F = sculpt_head('skin', R, skin, P); hm.parent = head
    sp = lambda x, z, out=0.0: (x, -F(x, z) - out, z)
    for s, ep in zip((-1, 1), eyes):
        eye(head, ep, R * 0.12, white, iris, pupil, skin, 'e_', iris_r=0.38)   # wide eyes, small irises: startled
        B.tube('brow', [(ep[0] - s * R * 0.12, ep[1] - R * 0.02, ep[2] + R * 0.25), (ep[0], ep[1] - R * 0.07, ep[2] + R * 0.34), (ep[0] + s * R * 0.16, ep[1] - R * 0.02, ep[2] + R * 0.28)], R * 0.045, beardm).parent = head
        B.sphere('cheek', R * 0.14, sp(s * R * 0.4, -R * 0.24, -R * 0.02), cheek, scale=(1, 0.3, 0.8), seg=12, rings=6).parent = head
        B.sphere('ear', 1.0, (s * R * 0.81, R * 0.02, -R * 0.03), skin, scale=(R * 0.09, R * 0.22, R * 0.3), seg=12, rings=8).parent = head
        # moustache sweeping out from under the nose
        strand('moustache', [sp(s * R * 0.03, -R * 0.36, R * 0.06), sp(s * R * 0.2, -R * 0.43, R * 0.07), sp(s * R * 0.38, -R * 0.42, R * 0.05), sp(s * R * 0.52, -R * 0.3, R * 0.02), sp(s * R * 0.58, -R * 0.18, -R * 0.02)], R * 0.1, R * 0.03, beardm, head)
    B.sphere('mouthO', R * 0.11, sp(0, -R * 0.6, R * 0.0), mouth, scale=(0.75, 0.45, 1.0), seg=12, rings=8).parent = head
    # beard: a full mass from the cheeks down over the chest, with a few strands for texture
    # beard: a ring of locks from the cheeks round the chin, hanging down over the chest (mouth left open)
    vol = B.sphere('beardvol', 1.0, (0, -F(0, -R * 0.9) * 0.55, -R * 1.25), beardm, scale=(R * 0.72, R * 0.55, R * 0.95), seg=24, rings=16); vol.parent = head
    for k in range(17):
        a = math.pi * (0.04 + 0.92 * k / 16); x0 = -math.cos(a) * R * 0.64; z0 = -R * 0.12 - math.sin(a) * R * 0.6
        p0 = sp(x0, z0, -R * 0.01); L = R * (0.8 + 1.1 * math.sin(a)); w = R * 0.04 * (1 if k % 2 else -1)
        strand('lock', [p0, (x0 * 1.08 + w, p0[1] - R * 0.14, z0 - L * 0.3), (x0 * 1.0 - w, p0[1] - R * 0.16, z0 - L * 0.65), (x0 * 0.8 + w, p0[1] - R * 0.06, z0 - L)], R * (0.12 + 0.05 * math.sin(a)), R * 0.03, beardm, head)
    # hood up, framing the face, fur trim, drooping tip and pompom
    hood = B.sphere('hood', R * 1.16, (0, R * 0.14, R * 0.12), robe, scale=(0.92, 1.0, 1.05), seg=28, rings=18)
    cut = B.box('hoodcut', (R * 3, R * 1.4, R * 3), (0, -R * 0.95, -R * 0.55), robe, 0); B.boolean_sub(hood, cut); hood.parent = head
    pts = [(R * 0.98 * math.cos(a), -R * 0.28, R * 0.1 + R * 1.08 * math.sin(a)) for a in [math.pi * (-0.1 + 1.2 * i / 30) for i in range(31)]]
    B.tube('hoodfur', pts, R * 0.12, fur).parent = head
    B.tube('hoodtip', [(0, R * 1.0, R * 1.05), (0, R * 1.6, R * 1.0), (0, R * 2.2, R * 0.55), (0, R * 2.4, -R * 0.1)], R * 0.28, robe).parent = head
    B.sphere('pompom', R * 0.32, (0, R * 2.42, -R * 0.3), fur, seg=12, rings=8).parent = head
    B.lathe('sack', [(0.0, 0.0), (0.18, 0.04), (0.22, 0.25), (0.15, 0.45), (0.06, 0.52), (0.0, 0.53)], sack, seg=18, loc=(0.24, 0.3, 0.7))
    B.export('santa')

if __name__ == "__main__":
 for f in (emily, santa):
     try: f()
     except Exception:
         import traceback; traceback.print_exc(); print('FAILED', f.__name__)
