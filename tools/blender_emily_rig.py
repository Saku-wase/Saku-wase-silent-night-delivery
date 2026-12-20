# Rigged, animated Emily (about seven, ankle-length front-button nightgown) -> public/models/emily_rig.glb
#
#   headless: <bpy python> tools/blender_emily_rig.py -- [--out file.glb] [--shots dir] [--no-render] [--step N]
#   GUI:      run the script from Blender's Text editor / MCP (no arguments needed; no 3D-view context required)
#
# Pipeline: (1) rig = Kimodo SOMA skeleton at frame 30 of emily_look_around.bvh (relaxed standing pose, x0.0068),
# (2) one skinned mesh built procedurally around that skeleton, weights computed by distance to bone segments,
# (3) every BVH retargeted by world-space COPY_ROTATION (+COPY_LOCATION on Hips) and baked to an action, one NLA track each,
# (4) GLB export, (5) Workbench ortho check renders.
# Blender is Z-up, the character faces -Y (the glTF exporter turns that into Y-up facing +Z).
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix

# ------------------------------------------------------------------ paths and args
try:
    HERE = os.path.dirname(os.path.abspath(__file__))
except NameError:
    HERE = os.path.join(os.getcwd(), 'tools')
ROOT = os.path.dirname(HERE)
ARGV = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(name, default=None):
    return ARGV[ARGV.index(name) + 1] if name in ARGV else default
OUT = arg('--out', os.path.join(ROOT, 'public', 'models', 'emily_rig.glb'))
SHOTS = arg('--shots', os.path.join(ROOT, 'detail_loop', 'shots', 'props_a2'))
RENDER = '--no-render' not in ARGV and bpy.app.background   # renders only headless (GUI keeps the user's scene)
DEF_ONLY = '--all-bones' not in ARGV
STEP = int(arg('--step', 1))                       # default bake step (1 = every frame)
MOTIONS = os.path.join(ROOT, 'art', 'motions')
SCALE = 0.0068                                     # BVH cm -> m x 0.68 (child)
STEPS = {}                                         # per-action bake step overrides, e.g. {'emily_sleep_idle': 2}
ACTIONS = ['emily_sleep_idle', 'emily_wake_sit', 'emily_walk_sleepy', 'emily_look_around', 'emily_tiptoe_camera', 'emily_camera_shoot']

def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c) + (1.0,)

def sstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)

# ------------------------------------------------------------------ scene cleanup
def clean():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.armatures, bpy.data.actions, bpy.data.materials, bpy.data.cameras, bpy.data.curves):
        for d in list(coll): coll.remove(d)
    for t in list(bpy.context.scene.collection.children): bpy.context.scene.collection.children.unlink(t)

def activate(o, only=True):
    vl = bpy.context.view_layer
    if only:
        for x in vl.objects: x.select_set(False)
    o.select_set(True); vl.objects.active = o

# ------------------------------------------------------------------ 1. rig
def import_bvh(name):
    bpy.ops.import_anim.bvh(filepath=os.path.join(MOTIONS, name + '.bvh'), global_scale=SCALE, rotate_mode='NATIVE',
                            axis_forward='-Z', axis_up='Y', update_scene_fps=True)
    return bpy.context.view_layer.objects.active

def build_rig():
    sc = bpy.context.scene
    src = import_bvh('emily_look_around'); sc.frame_set(30)
    rig_data = src.data.copy(); rig_data.name = 'emily_rig'
    rig = bpy.data.objects.new('emily_rig', rig_data); sc.collection.objects.link(rig)
    bpy.context.view_layer.update()
    for pb in rig.pose.bones:
        s = src.pose.bones[pb.name]; pb.rotation_mode = s.rotation_mode
        pb.location = s.location; pb.rotation_euler = s.rotation_euler; pb.rotation_quaternion = s.rotation_quaternion
    activate(rig)
    bpy.ops.object.mode_set(mode='POSE'); bpy.ops.pose.armature_apply(selected=False)
    bpy.ops.pose.select_all(action='SELECT'); bpy.ops.pose.transforms_clear()
    bpy.ops.object.mode_set(mode='OBJECT'); bpy.context.view_layer.update()
    bones = rig.data.bones
    # facing: lateral axis (left minus right, hips and shoulders), forward = left x up; Hips over x=y=0
    lat = (bones['LeftLeg'].head_local - bones['RightLeg'].head_local) + (bones['LeftArm'].head_local - bones['RightArm'].head_local)
    lat.z = 0; fwd = lat.cross(Vector((0, 0, 1))); fwd.normalize()
    ang = math.atan2(-1, 0) - math.atan2(fwd.y, fwd.x); REF['ang'] = math.atan2(fwd.y, fwd.x)
    h = bones['Hips'].head_local
    M = Matrix.Rotation(ang, 4, 'Z') @ Matrix.Translation((-h.x, -h.y, 0))
    bpy.ops.object.mode_set(mode='EDIT')
    for eb in rig.data.edit_bones: eb.transform(M)
    # level the head: rotate the Head subtree's REST about the Head joint so the gaze is horizontal (frame 30 looks up).
    # World-space COPY_ROTATION still gives the source's world orientation, and the mesh is bound to this level rest,
    # so every motion looks as it does in the source up to the same constant offset the old rest had.
    eb = rig.data.edit_bones; hj = eb['Head'].head.copy()
    up = eb['HeadEnd'].head - hj; up.normalize()
    xr = eb['LeftEye'].head - eb['RightEye'].head; xr -= up * xr.dot(up); xr.normalize(); yb = up.cross(xr)
    xl = Vector((xr.x, xr.y, 0)); xl.normalize(); zl = Vector((0, 0, 1)); yl = zl.cross(xl)
    Cm = Matrix(((xr.x, yb.x, up.x), (xr.y, yb.y, up.y), (xr.z, yb.z, up.z))); Lm = Matrix(((xl.x, yl.x, zl.x), (xl.y, yl.y, zl.y), (xl.z, yl.z, zl.z)))
    Q = Lm @ Cm.transposed(); pitch = math.degrees(math.acos(max(-1, min(1, up.dot(zl)))))
    Tq = Matrix.Translation(hj) @ Q.to_4x4() @ Matrix.Translation(-hj)
    for b in [eb['Head']] + list(eb['Head'].children_recursive): b.transform(Tq)
    print('head levelled, was tilted', round(pitch, 1), 'deg from vertical')
    bpy.ops.object.mode_set(mode='OBJECT')
    for pb in rig.pose.bones: pb.rotation_mode = 'QUATERNION'
    # the source object is placed with the same transform so world-space copies stay consistent
    bpy.data.objects.remove(src, do_unlink=True)
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
    for a in list(bpy.data.armatures):
        if a.users == 0: bpy.data.armatures.remove(a)
    rig.show_in_front = True
    print('rig built: facing was', tuple(round(x, 2) for x in fwd), 'rotated', round(math.degrees(ang), 1), 'deg; bones', len(rig.data.bones))
    return rig, M

# ------------------------------------------------------------------ geometry kit (pure data, no operators)
def tube(pts, radii, sides=8, aspect=(1.0, 1.0), caps=(True, True), closed=False, up=None):
    pts = [Vector(p) for p in pts]; n = len(pts)
    if isinstance(radii, (int, float)): radii = [radii] * n
    V = []; F = []; prev = None
    for i, p in enumerate(pts):
        t = (pts[(i + 1) % n] - pts[i - 1]) if closed else (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)])
        t.normalize()
        if up is not None:
            n2 = t.cross(up); n2.normalize(); n1 = n2.cross(t)
        else:
            if prev is None:
                ref = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
                n1 = ref - t * ref.dot(t)
            else:
                n1 = prev - t * prev.dot(t)
            n1.normalize(); prev = n1; n2 = t.cross(n1)
        r = radii[i]
        for k in range(sides):
            a = 2 * math.pi * k / sides
            V.append(p + n1 * (r * aspect[0] * math.cos(a)) + n2 * (r * aspect[1] * math.sin(a)))
    rings = n if closed else n - 1
    for i in range(rings):
        j = (i + 1) % n
        for k in range(sides):
            k2 = (k + 1) % sides
            F.append((i * sides + k, i * sides + k2, j * sides + k2, j * sides + k))
    if not closed:
        if caps[0]: F.append(tuple(reversed(range(sides))))
        if caps[1]: F.append(tuple(range((n - 1) * sides, n * sides)))
    return V, F

def sphere(center, radii=(1, 1, 1), basis=None, seg=12, rings=8):
    """UV sphere. basis = 3x3 Matrix whose columns are the local x, y, z axes in world space."""
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1.0)
    basis = basis if basis is not None else Matrix.Identity(3)
    V = [Vector(center) + basis @ Vector((v.co.x * radii[0], v.co.y * radii[1], v.co.z * radii[2])) for v in bm.verts]
    F = [tuple(v.index for v in f.verts) for f in bm.faces]
    bm.free(); return V, F

def loft(rings):
    """Closed rings (lists of Vectors, ordered counter-clockwise from above), top to bottom -> outward-facing quads."""
    V = [p for r in rings for p in r]; n = len(rings[0]); F = []
    for i in range(len(rings) - 1):
        for k in range(n):
            k2 = (k + 1) % n
            F.append((i * n + k, (i + 1) * n + k, (i + 1) * n + k2, i * n + k2))
    return V, F

def band(c, axis, r0, r1, length, n=24, wave=0.0, waves=14):
    """Short flared cylinder (collar, cuff lace): radius r0 at c, r1 at c + axis*length, edge frilled by `wave`."""
    a = Vector(axis).normalized(); u = a.cross(Vector((0, 0, 1)) if abs(a.z) < 0.9 else Vector((1, 0, 0))).normalized(); v = a.cross(u)
    rings = []
    for j in range(3):
        t = j / 2.0; r = r0 + (r1 - r0) * t; ring = []
        for k in range(n):
            ph = 2 * math.pi * k / n; rr = r + (wave * math.sin(waves * ph) * t if wave else 0)
            ring.append(Vector(c) + a * (length * t + (wave * 0.6 * math.cos(waves * ph) * t if wave else 0)) + u * (rr * math.cos(ph)) + v * (rr * math.sin(ph)))
        rings.append(ring)
    V, F = loft(rings); F = [tuple(reversed(f)) for f in F]   # flipped: outside faces away from the axis
    return V, F

class Acc:
    """Accumulates parts into one mesh: vertices, faces, per-face material + colour, per-vertex weights."""
    def __init__(s, weigher): s.V = []; s.F = []; s.M = []; s.C = []; s.W = []; s.weigher = weigher; s.tags = {}; s.ranges = {}
    def add(s, vf, mat, col, wspec, tag=None):
        V, F = vf; off = len(s.V)
        s.V += [Vector(v) for v in V]; s.F += [tuple(i + off for i in f) for f in F]
        s.M += [mat] * len(F); s.C += [col] * len(F); s.W += [s.weigher(v, wspec) for v in V]
        if tag: s.ranges.setdefault(tag, []).append((off, off + len(V)))
        if tag: s.tags[tag] = s.tags.get(tag, 0) + sum(len(f) - 2 for f in F)
    def tris(s): return sum(len(f) - 2 for f in s.F)

# ------------------------------------------------------------------ head sculpt (from the old Emily, bmesh version)
def sculpt_head(R, P, seg=48, rings=32):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1.0)
    G = lambda x, z, cx, cz, sx, sz: math.exp(-((x - cx) ** 2 / sx + (z - cz) ** 2 / sz))
    V = []
    for v in bm.verts:
        x, y, z = v.co
        x *= P['w']; y *= 0.95; z *= 1.05
        if y > 0: y *= 1.06
        if z < 0:
            t = sstep(0, -1.1, z); x *= 1 - P['jaw'] * t; y *= 1 - (0.25 if y > 0 else 0.06) * t
        f = -y; wf = sstep(0.1, 0.5, f)
        if f > 0.55: f = 0.55 + (f - 0.55) * 0.8
        d = 0.0
        d += P['nose'] * 0.8 * G(x, z, 0, -0.12, 0.012, 0.035) + P['nose'] * 0.85 * G(x, z, 0, -0.27, 0.014, 0.012)
        for s in (-1, 1):
            d -= P['socket'] * G(x, z, s * 0.3, 0.1, 0.018, 0.012)
            d += 0.035 * G(x, z, s * 0.3, 0.27, 0.045, 0.005)
            d += P['cheek'] * G(x, z, s * 0.38, -0.3, 0.05, 0.05)
            d -= 0.025 * G(x, z, s * 0.18, -0.5, 0.004, 0.004)
        d -= 0.02 * G(x, z, 0, -0.48, 0.03, 0.002)
        d += 0.075 * G(x, z, 0, -0.85, 0.04, 0.03)
        d += P.get('muzzle', 0.05) * G(x, z, 0, -0.45, 0.07, 0.06)
        d += P['nose'] * 0.4 * G(x, z, 0, 0.12, 0.004, 0.03)
        d -= 0.03 * G(x, z, 0, -0.68, 0.02, 0.006)
        f += d * wf
        V.append(Vector((x * R, (-f if wf > 0 else y) * R, z * R)))
    F = [tuple(v.index for v in f.verts) for f in bm.faces]; bm.free()
    pts = [p for p in V if p.y < 0]
    def front(xc, zc):   # front-surface depth (positive) at (x, z)
        near = sorted(pts, key=lambda p: (p.x - xc) ** 2 + (p.z - zc) ** 2)[:4]
        return sum(-p.y for p in near) / len(near)
    return V, F, front

def cap_region(vf, keep):
    """Keep only faces whose centroid passes keep(c)."""
    V, F = vf; out = []
    for f in F:
        c = sum((V[i] for i in f), Vector()) / len(f)
        if keep(c): out.append(f)
    return V, out

# ------------------------------------------------------------------ 2. mesh
def build_mesh(rig):
    bones = rig.data.bones
    H = lambda n: bones[n].head_local.copy()
    # ---- weighting: inverse distance to bone segments (head -> first child head), top 3
    override = {'Hips': 'Spine1', 'Chest': 'Neck1', 'Head': 'HeadEnd'}
    seg = {}
    for b in bones:
        if b.name in override: e = H(override[b.name])
        elif b.children: e = sum((c.head_local for c in b.children), Vector()) / len(b.children)
        else: e = b.tail_local.copy()
        seg[b.name] = (b.head_local.copy(), e)
    def dist(p, a, b):
        ab = b - a; L = ab.length_squared
        t = 0.0 if L < 1e-12 else max(0.0, min(1.0, (p - a).dot(ab) / L))
        return (p - (a + ab * t)).length
    used = set()
    def weigher(p, w):
        if isinstance(w, str):
            used.add(w); return {w: 1.0}
        ws = {}
        for n in w['bones']:
            d = dist(p, *seg[n]) * w.get('bias', {}).get(n, 1.0)
            if 'ramp' in w and n in w['ramp'][0]:
                z0, z1, k = w['ramp'][1:]; d *= 1 + k * (1 - sstep(z0, z1, p.z))
            ws[n] = 1.0 / (d + w.get('s', 0.02)) ** w.get('p', 3)
        top = sorted(ws.items(), key=lambda kv: -kv[1])[:3]; tot = sum(v for _, v in top)
        out = {k: v / tot for k, v in top if v / tot > 0.03}; tot = sum(out.values())
        out = {k: v / tot for k, v in out.items()}; used.update(out); return out
    A = Acc(weigher)
    # materials: 0 skin, 1 cloth (vertex colour), 2 hair, 3 accent (vertex colour)
    SKIN, CLOTH, HAIR, ACC = 0, 1, 2, 3
    c_skin = srgb('#efc9af'); c_gown = srgb('#e8e0cc'); c_lace = srgb('#f7f2e6'); c_hair = srgb('#3a2416'); c_bow = srgb('#8e1c22')
    c_slip = srgb('#5a1a22'); c_white = srgb('#f4f0ea'); c_iris = srgb('#3f6f96'); c_pupil = srgb('#060404'); c_lip = srgb('#b8434a')
    c_lash = srgb('#1a0f0a'); c_brow = srgb('#5a3a26'); c_btn = srgb('#fbf8f0')
    sides = {'Left': 1, 'Right': -1}
    legs = ['Hips', 'LeftLeg', 'LeftShin', 'RightLeg', 'RightShin']
    spine = ['Hips', 'Spine1', 'Spine2', 'Chest', 'Neck1', 'Neck2']

    # ---- head frame from the eye bones: x = character right, z = up, front = -y
    R = 0.098
    eL, eR = H('LeftEye'), H('RightEye'); mid = (eL + eR) / 2
    up = H('HeadEnd') - H('Head'); up.normalize()
    xr = (eL - eR); xr = xr - up * xr.dot(up); xr.normalize()
    yb = up.cross(xr); yb.normalize()
    basis = Matrix(((xr.x, yb.x, up.x), (xr.y, yb.y, up.y), (xr.z, yb.z, up.z)))       # columns = local axes
    hv, hf, front = sculpt_head(R, dict(w=0.9, jaw=0.16, nose=0.12, socket=0.04, cheek=0.1))
    eyes_l = [Vector((s * 0.3 * R, -front(s * 0.3 * R, 0.1 * R), 0.1 * R)) for s in (-1, 1)]
    centre = mid - basis @ ((eyes_l[0] + eyes_l[1]) / 2)
    to_w = lambda v: centre + basis @ Vector(v)
    HW = lambda vf: ([to_w(v) for v in vf[0]], vf[1])          # head-local -> world
    f0 = len(A.F); A.add(HW((hv, hf)), SKIN, c_skin, 'Head', 'head')
    c_blush = srgb('#e49a8c'); bt = basis.transposed()
    for i in range(f0, len(A.F)):          # warm cheeks and nose tip, painted per face
        c = sum((A.V[j] for j in A.F[i]), Vector()) / len(A.F[i]); l = bt @ (c - centre) / R
        b = sum(math.exp(-((l.x - s * 0.4) ** 2 / 0.025 + (l.z + 0.27) ** 2 / 0.03)) for s in (-1, 1)) * 0.6 + 0.3 * math.exp(-(l.x ** 2 / 0.01 + (l.z + 0.27) ** 2 / 0.012)) * (1 if l.y < 0 else 0)
        b = min(b, 0.7) * (1 if l.y < 0.1 else 0)
        A.C[i] = tuple(a + (bb - a) * b for a, bb in zip(c_skin, c_blush))
    # eyes: ball, iris, pupil, lids
    for s, ep in zip((-1, 1), eyes_l):
        Re = R * 0.165; cb = ep + Vector((0, Re * 0.55, 0))
        A.add(HW(sphere(cb, (Re, Re, Re), None, 14, 10)), ACC, c_white, 'Head', 'eye')
        A.add(HW(sphere(ep + Vector((0, -Re * 0.36, 0)), (Re * 0.56, Re * 0.28, Re * 0.56), None, 14, 8)), ACC, c_iris, 'Head', 'eye')
        A.add(HW(sphere(ep + Vector((0, -Re * 0.55, 0)), (Re * 0.26, Re * 0.12, Re * 0.26), None, 10, 6)), ACC, c_pupil, 'Head', 'eye')
        up_l = cap_region(sphere(cb, (Re * 1.14, Re * 1.14, Re * 1.14), None, 16, 10), lambda c: c.z > cb.z + Re * 0.32 and c.y < cb.y + Re * 0.1)
        lo_l = cap_region(sphere(cb, (Re * 1.12, Re * 1.12, Re * 1.12), None, 16, 10), lambda c: c.z < cb.z - Re * 0.6 and c.y < cb.y + Re * 0.1)
        A.add(HW(up_l), SKIN, c_skin, 'Head', 'lid'); A.add(HW(lo_l), SKIN, c_skin, 'Head', 'lid')
        lash = [ep + Vector((Re * 1.12 * math.cos(a), -Re * 0.55 - Re * 0.05 * math.sin(a), Re * 1.12 * math.sin(a) * 0.32 + Re * 0.35)) for a in [math.pi * (0.06 + 0.88 * i / 8) for i in range(9)]]
        A.add(HW(tube(lash, R * 0.012, 4, caps=(False, False))), ACC, c_lash, 'Head', 'face')
        brow = [ep + Vector((-s * R * 0.12, -R * 0.0, R * 0.22)), ep + Vector((0, -R * 0.03, R * 0.27)), ep + Vector((s * R * 0.14, R * 0.0, R * 0.22))]
        brow = [Vector((p.x, -front(p.x, p.z) + R * 0.005, p.z)) for p in brow]
        A.add(HW(tube(brow, R * 0.013, 4)), ACC, c_brow, 'Head', 'face')
        A.add(HW(sphere((s * R * 0.83, R * 0.02, -R * 0.02), (R * 0.08, R * 0.2, R * 0.28), None, 10, 6)), SKIN, c_skin, 'Head', 'ear')
    lp = lambda x, z: Vector((x, -front(x, z) + R * 0.01, z))
    mouth = [lp(-R * 0.13, -R * 0.5), lp(-R * 0.05, -R * 0.465), lp(0, -R * 0.48), lp(R * 0.05, -R * 0.465), lp(R * 0.13, -R * 0.5)]
    A.add(HW(tube(mouth, R * 0.025, 5)), ACC, c_lip, 'Head', 'face')
    A.add(HW(sphere(lp(0, -R * 0.545), (R * 0.084, R * 0.025, R * 0.038), None, 10, 6)), ACC, c_lip, 'Head', 'face')

    # ---- hair: cap with a hairline, knot at the back of the crown, ringlets, red bow
    def hairline(x, y):   # z (in R units) below which there is no hair
        fr = max(0.0, min(1.0, -(y - 0.05) / 0.95))
        return -0.30 + 0.95 * fr ** 1.5 - 0.1 * abs(x) * fr
    cv, cf = sphere((0, R * 0.06, R * 0.12), (R * 0.93, R * 1.04, R * 1.12), None, 32, 20)
    cf = [f for f in cf if sum((cv[i] for i in f), Vector()).z / len(f) / R > hairline(sum((cv[i] for i in f), Vector()).x / len(f) / R, sum((cv[i] for i in f), Vector()).y / len(f) / R) - 0.25]
    cv = [Vector((v.x, v.y, max(v.z, hairline(v.x / R, v.y / R) * R))) if v.z / R < hairline(v.x / R, v.y / R) + 0.0 else v for v in cv]
    A.add(HW((cv, cf)), HAIR, c_hair, 'Head', 'hair')
    A.add(HW(sphere((0, R * 0.92, R * 0.72), (R * 0.3, R * 0.28, R * 0.3), None, 12, 8)), HAIR, c_hair, 'Head', 'hair')
    hw = {'bones': ['Head', 'Neck1', 'Chest'], 'p': 2, 's': 0.03, 'bias': {'Head': 0.5}}
    hs = {'bones': ['Head', 'Neck2', 'Neck1'], 'p': 2, 's': 0.03, 'bias': {'Head': 0.4}}
    nr = 13
    for k in range(nr):
        u = (k / (nr - 1)) * 2 - 1                                   # -1..1 across the back
        ph = k * 1.3; L = R * (1.15 - 0.35 * abs(u)); n = 11; pts = []; rad = []
        for i in range(n):
            t = i / (n - 1)
            cx = u * R * (0.12 + 0.85 * t); cy = R * (0.95 + 0.18 * t - 0.15 * t * t); cz = R * 0.7 - t * (L + R * 0.7)
            rho = R * 0.13 * (0.6 + t)
            pts.append((cx + rho * math.cos(ph + t * 11), cy + rho * math.sin(ph + t * 11), cz)); rad.append(R * (0.09 - 0.035 * t))
        A.add(HW(tube(pts, rad, 6)), HAIR, c_hair, hw, 'ringlet')
    for s in (-1, 1):
        for k in range(2):
            ph = k * 2.0 + (0 if s > 0 else 1); pts = []; rad = []; x0 = s * R * (0.9 + 0.05 * k); y0 = R * (0.12 + 0.3 * k)
            for i in range(9):
                t = i / 8.0
                pts.append((x0 + s * R * 0.06 * t + R * 0.1 * math.cos(ph + t * 10), y0 + R * 0.1 * math.sin(ph + t * 10), -R * 0.1 - t * R * (0.55 + 0.1 * k))); rad.append(R * (0.085 - 0.03 * t))
            A.add(HW(tube(pts, rad, 6)), HAIR, c_hair, hs, 'ringlet_side')
        # bow loops, tails
        loop = []
        for i in range(14):
            a = 2 * math.pi * i / 14
            loop.append((s * (R * 0.52 + R * 0.4 * math.cos(a)), R * 1.02 + R * 0.04 * math.sin(a), R * 0.78 + R * 0.26 * math.sin(a)))
        A.add(HW(tube(loop, R * 0.07, 5, aspect=(1, 1), closed=True, up=Vector((0, 1, 0)))), ACC, c_bow, 'Head', 'bow')
        A.add(HW(tube([(s * R * 0.12, R * 1.05, R * 0.7), (s * R * 0.32, R * 1.12, R * 0.15), (s * R * 0.4, R * 1.1, -R * 0.45)], [R * 0.075, R * 0.06, R * 0.045], 5)), ACC, c_bow, hw, 'bow')
    A.add(HW(sphere((0, R * 1.02, R * 0.78), (R * 0.2, R * 0.14, R * 0.17), None, 10, 6)), ACC, c_bow, 'Head', 'bow')

    # ---- neck
    nk = {'bones': ['Chest', 'Neck1', 'Neck2', 'Head'], 'p': 2, 's': 0.02}
    A.add(tube([H('Neck1') - Vector((0, 0, 0.06)), H('Neck1'), H('Neck2'), H('Head') + (centre - H('Head')) * 0.35], [0.034, 0.03, 0.029, 0.029], 10), SKIN, c_skin, nk, 'body')
    # torso under the gown (keeps the sleeves/gown from showing empty space when they deform)
    sp = [H('Hips') - Vector((0, 0, 0.03)), H('Spine1'), H('Spine2'), H('Chest'), H('Neck1') - Vector((0, 0, 0.03))]
    A.add(tube(sp, [0.06, 0.058, 0.058, 0.064, 0.04], 10, aspect=(1.0, 0.8)), SKIN, c_skin, {'bones': spine, 'p': 3, 's': 0.02}, 'body')

    # ---- gown: lofted from the spine line down to the hem
    spts = [H('Hips'), H('Spine1'), H('Spine2'), H('Chest'), H('Neck1')]
    def centre_xy(z):
        if z <= spts[0].z: return spts[0].x, spts[0].y
        for a, b in zip(spts, spts[1:]):
            if z <= b.z:
                t = (z - a.z) / (b.z - a.z); return a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t
        return spts[-1].x, spts[-1].y
    secs = [(0.99, 0.050, 0.046), (0.982, 0.078, 0.056), (0.972, 0.106, 0.064), (0.93, 0.101, 0.068), (0.88, 0.093, 0.068), (0.80, 0.088, 0.064), (0.72, 0.092, 0.068),
            (0.65, 0.125, 0.090), (0.55, 0.158, 0.114), (0.40, 0.185, 0.138), (0.25, 0.205, 0.152), (0.09, 0.265, 0.2)]
    def radii_at(z):
        for a, b in zip(secs, secs[1:]):
            if z >= b[0]:
                t = (z - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t
        return secs[-1][1], secs[-1][2]
    def gown_pt(z, ang, off=0.0):
        rx, ry = radii_at(z); cx, cy = centre_xy(z)
        return Vector((cx + (rx + off) * math.cos(ang), cy + (ry + off) * math.sin(ang), z))
    gw = {'bones': spine + ['LeftShoulder', 'RightShoulder'] + legs + ['LeftFoot', 'RightFoot'], 'p': 2.2, 's': 0.035, 'bias': {'Hips': 0.55, 'Spine1': 0.7, 'LeftFoot': 0.35, 'RightFoot': 0.35}, 'ramp': (['Hips', 'Spine1'], 0.3, 0.62, 6.0)}
    NR = 30
    rings = [[gown_pt(z, 2 * math.pi * k / NR) for k in range(NR)] for z, _, _ in secs]
    hem_start = len(A.V) + (len(secs) - 1) * NR
    A.add(loft(rings), CLOTH, c_gown, gw, 'gown')
    # yoke: lace stripes and border, centre placket seam, 6 buttons
    fa = -math.pi / 2
    def front_pt(z, dx, off=0.0):
        rx, ry = radii_at(z); cx, cy = centre_xy(z)
        return Vector((cx + dx, cy - (ry + off) * math.sqrt(max(0.0, 1 - (dx / rx) ** 2)), z))
    yoke = {'bones': ['Chest', 'Spine2', 'Neck1', 'LeftShoulder', 'RightShoulder'], 'p': 3, 's': 0.02}
    for dx in (-0.05, -0.03, -0.012, 0.012, 0.03, 0.05):
        zs = [0.96 - i * 0.03 for i in range(5)]
        A.add(tube([front_pt(z, dx, 0.002) for z in zs], 0.0026, 4, caps=(False, False)), CLOTH, c_lace, yoke, 'lace')
    A.add(tube([front_pt(0.838, dx, 0.002) for dx in (-0.062, -0.031, 0, 0.031, 0.062)], 0.003, 4, caps=(False, False)), CLOTH, c_lace, yoke, 'lace')
    seam = {'bones': spine + legs, 'p': 2.5, 's': 0.03, 'bias': {'Hips': 0.55, 'Spine1': 0.7}}
    A.add(tube([front_pt(z, 0, 0.002) for z in (0.965, 0.84, 0.7, 0.55, 0.4, 0.25, 0.1)], 0.0022, 4, caps=(False, False)), CLOTH, c_lace, seam, 'lace')
    for i in range(6):
        z = 0.93 - i * 0.072
        A.add(sphere(front_pt(z, 0, 0.0), (0.0075, 0.005, 0.0075), None, 8, 5), CLOTH, c_btn, seam, 'button')
    # hem lace (frilled ring) and a pin-tuck line above it
    hz = secs[-1][0]; hring = [gown_pt(hz + 0.004 + 0.007 * math.cos(8 * a), a, 0.004 + 0.008 * math.sin(8 * a)) for a in [2 * math.pi * i / 56 for i in range(56)]]
    A.add(tube(hring, 0.01, 4, closed=True, up=Vector((0, 0, 1))), CLOTH, c_lace, {'bones': legs + ['LeftFoot', 'RightFoot'], 'p': 2.5, 's': 0.03, 'bias': {'Hips': 1.4, 'LeftFoot': 0.35, 'RightFoot': 0.35}}, 'lace')
    hd_ = rings[-1]; cen = sum(hd_, Vector()) / len(hd_); cen.z += 0.012
    A.add(([Vector(v) for v in hd_] + [cen], [(k, (k + 1) % NR, NR) for k in range(NR)]), CLOTH, c_gown, {'bones': legs + ['LeftFoot', 'RightFoot'], 'p': 2.0, 's': 0.04, 'bias': {'Hips': 1.5, 'LeftFoot': 0.35, 'RightFoot': 0.35}}, 'hemcap')
    hring2 = [gown_pt(hz + 0.085, a, 0.0) for a in [2 * math.pi * i / 36 for i in range(36)]]
    A.add(tube(hring2, 0.0028, 4, closed=True, up=Vector((0, 0, 1))), CLOTH, c_lace, {'bones': legs, 'p': 2.5, 's': 0.03, 'bias': {'Hips': 0.8}}, 'lace')
    # standing collar with a frill
    cz = secs[0][0]; cx, cy = centre_xy(cz)
    colw = {'bones': ['Chest', 'Neck1', 'Neck2'], 'p': 2, 's': 0.02}
    A.add(band((cx, cy, cz - 0.004), (0, 0, 1), 0.046, 0.043, 0.032, n=24), CLOTH, c_gown, colw, 'collar')
    fr = [(cx + (0.046 + 0.006 * math.sin(12 * a)) * math.cos(a), cy + (0.043 + 0.006 * math.sin(12 * a)) * math.sin(a), cz + 0.03 + 0.004 * math.cos(12 * a)) for a in [2 * math.pi * i / 48 for i in range(48)]]
    A.add(tube(fr, 0.0075, 4, closed=True, up=Vector((0, 0, 1))), CLOTH, c_lace, colw, 'collar')

    # ---- arms: sleeves with lace cuffs, wrists, hands with weighted fingers
    for sd, sg in sides.items():
        sh, el, wr = H(sd + 'Arm'), H(sd + 'ForeArm'), H(sd + 'Hand')
        ad = (el - sh).normalized(); fd = (wr - el).normalized()
        end = wr - fd * 0.034
        arm_b = [sd + 'Shoulder', sd + 'Arm', sd + 'ForeArm', sd + 'Hand', 'Chest']
        aw = {'bones': arm_b, 'p': 2.2, 's': 0.025, 'bias': {'Chest': 1.6}}
        pts = [sh - ad * 0.02 - Vector((0, 0, 0.012)), sh + ad * 0.03, (sh + el) / 2, el, (el + end) / 2, end]
        A.add(tube(pts, [0.036, 0.04, 0.039, 0.036, 0.034, 0.031], 10), CLOTH, c_gown, aw, 'sleeve')
        A.add(tube([sh, el, wr + fd * 0.02], [0.02, 0.017, 0.014], 8), SKIN, c_skin, {'bones': arm_b[:4], 'p': 2.2, 's': 0.025}, 'body')
        cw = {'bones': [sd + 'ForeArm', sd + 'Hand'], 'p': 2, 's': 0.02}
        A.add(band(end - fd * 0.006, fd, 0.033, 0.041, 0.03, n=20, wave=0.0035, waves=10), CLOTH, c_lace, cw, 'cuff')
        # fingers + palm
        fing = {'Index': 'Index', 'Middle': 'Middle', 'Ring': 'Ring', 'Pinky': 'Pinky'}
        k1 = [H(sd + 'Hand' + f + '1') for f in fing]; knuckle = sum(k1, Vector()) / 4
        pd = (knuckle - wr).normalized(); sdv = (H(sd + 'HandIndex1') - H(sd + 'HandPinky1')).normalized()
        sdv = (sdv - pd * sdv.dot(pd)).normalized(); nv = pd.cross(sdv); nv.normalize()
        p0 = wr - pd * 0.03; p1 = knuckle + pd * 0.008; pc = (p0 + p1) / 2; half = (p1 - p0).length / 2
        pb = Matrix(((sdv.x, pd.x, nv.x), (sdv.y, pd.y, nv.y), (sdv.z, pd.z, nv.z)))
        A.add(sphere(pc, (0.021, half, 0.0115), pb, 12, 8), SKIN, c_skin, {'bones': [sd + 'ForeArm', sd + 'Hand'], 'p': 2, 's': 0.02}, 'hand')
        for f in ('Index', 'Middle', 'Ring', 'Pinky'):
            nm = [sd + 'Hand' + f + str(i) for i in (1, 2, 3, 4)]; ends = H(sd + 'Hand' + f + 'End')
            fp = [H(n) for n in nm] + [ends]
            A.add(tube(fp, [0.0072, 0.0066, 0.006, 0.0052, 0.0038], 5), SKIN, c_skin, {'bones': nm + [sd + 'Hand'], 'p': 2, 's': 0.006}, 'hand')
        nm = [sd + 'HandThumb' + str(i) for i in (1, 2, 3)]
        fp = [H(n) for n in nm] + [H(sd + 'HandThumbEnd')]
        A.add(tube(fp, [0.0085, 0.0078, 0.0068, 0.005], 5), SKIN, c_skin, {'bones': nm + [sd + 'Hand'], 'p': 2, 's': 0.006}, 'hand')

    # ---- legs and cloth slippers
    for sd, sg in sides.items():
        th, kn, an = H(sd + 'Leg'), H(sd + 'Shin'), H(sd + 'Foot')
        lw = {'bones': [sd + 'Leg', sd + 'Shin', sd + 'Foot', 'Hips'], 'p': 2.5, 's': 0.025, 'bias': {'Hips': 2.0}}
        A.add(tube([th + (th - kn).normalized() * 0.02, th, (th + kn) / 2, kn, (kn + an) / 2, an + Vector((0, 0, 0.004))], [0.042, 0.044, 0.04, 0.036, 0.03, 0.025], 9), SKIN, c_skin, lw, 'legs')
        tb, te = H(sd + 'ToeBase'), H(sd + 'ToeEnd'); fwd = Vector((te.x - an.x, te.y - an.y, 0)).normalized()
        sp_ = [an - fwd * 0.034 + Vector((0, 0, -0.012)), an + Vector((0, 0, -0.008)), (an + tb) / 2 + Vector((0, 0, 0.0)), tb + Vector((0, 0, 0.006)), te + fwd * 0.014 + Vector((0, 0, 0.008))]
        sw = {'bones': [sd + 'Foot', sd + 'ToeBase', sd + 'Shin'], 'p': 3, 's': 0.015}
        A.add(tube(sp_, [0.026, 0.031, 0.032, 0.027, 0.014], 10, aspect=(0.62, 1.0)), CLOTH, c_slip, sw, 'slipper')
    return A, dict(R=R, centre=centre, used=used, hem=(hem_start, NR))

# ------------------------------------------------------------------ materials + mesh object
def make_materials():
    def mat(name, col, rough, vcol=False, metal=0.0):
        m = bpy.data.materials.new(name); m.use_nodes = True
        b = m.node_tree.nodes.get('Principled BSDF'); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
        b.inputs['Base Color'].default_value = col; m.diffuse_color = col
        if vcol:
            n = m.node_tree.nodes.new('ShaderNodeVertexColor'); n.layer_name = 'Col'
            m.node_tree.links.new(n.outputs['Color'], b.inputs['Base Color'])
        return m
    return [mat('emily_skin', srgb('#ffffff'), 0.55, True), mat('emily_cloth', srgb('#e8e0cc'), 0.9, True),
            mat('emily_hair', srgb('#3a2416'), 0.5), mat('emily_accent', srgb('#ffffff'), 0.4, True)]

def make_mesh_object(A, rig):
    me = bpy.data.meshes.new('emily_body'); me.from_pydata([tuple(v) for v in A.V], [], A.F); me.update()
    mats = make_materials()
    for m in mats: me.materials.append(m)
    me.polygons.foreach_set('material_index', A.M)
    me.polygons.foreach_set('use_smooth', [True] * len(A.F))
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); cols = []
    for f, c in zip(me.polygons, A.C): cols += list(c) * f.loop_total
    ca.data.foreach_set('color', cols)
    me.color_attributes.active_color = ca
    ob = bpy.data.objects.new('emily', me); bpy.context.scene.collection.objects.link(ob)
    vgs = {}
    for i, w in enumerate(A.W):
        for b, x in w.items():
            if b not in vgs: vgs[b] = ob.vertex_groups.new(name=b)
            vgs[b].add([i], x, 'REPLACE')
    ob.parent = rig
    md = ob.modifiers.new('Armature', 'ARMATURE'); md.object = rig
    return ob

# ------------------------------------------------------------------ 3. retarget
REF = {}                       # heading of the reference pose in BVH import space
INPLACE = {'emily_walk_sleepy', 'emily_tiptoe_camera'}     # horizontal Hips travel removed (vertical bob kept)
TRAVEL = {}
HEADING = {}

def source_travel(src, a0, a1):
    sc = bpy.context.scene; pts = []
    for f in list(range(a0, a1 + 1, 3)) + [a1]:
        sc.frame_set(f); bpy.context.view_layer.update()
        q = src.matrix_world @ src.pose.bones['Hips'].head; pts.append(Vector((q.x, q.y, 0)))
    path = sum((b - a).length for a, b in zip(pts, pts[1:])); net = (pts[-1] - pts[0]).length; secs = (a1 - a0) / 30.0
    return dict(frames=a1 - a0 + 1, seconds=round(secs, 2), net_m=round(net, 2), path_m=round(path, 2), speed_mps=round(net / secs, 2))

FINGER_KEYS = ('HandThumb', 'HandIndex', 'HandMiddle', 'HandRing', 'HandPinky')
def drop_fingers(act):
    """Fingers stay at the rest curl: their baked channels are ~60% of the animation data (GLB budget)."""
    try: groups = [cb.fcurves for cb in act.layers[0].strips[0].channelbags]
    except Exception: groups = [act.fcurves]
    n = 0
    for g in groups:
        for fc in list(g):
            if any(k in fc.data_path for k in FINGER_KEYS): g.remove(fc); n += 1
    return n

def retarget(rig, M):
    sc = bpy.context.scene; actions = []
    for name in ACTIONS:
        src = import_bvh(name)
        a0, a1 = src.animation_data.action.frame_range; a0, a1 = int(a0), int(a1)
        sc.frame_set(a0); bpy.context.view_layer.update(); pbs = src.pose.bones     # heading of this clip at its first frame
        lat = (pbs['LeftLeg'].head - pbs['RightLeg'].head) + (pbs['LeftArm'].head - pbs['RightArm'].head); lat.z = 0
        cf = lat.cross(Vector((0, 0, 1))); delta = REF['ang'] - math.atan2(cf.y, cf.x)
        delta = math.atan2(math.sin(delta), math.cos(delta)); print('heading correction', name, round(math.degrees(delta), 1), 'deg')
        src.matrix_world = M @ Matrix.Rotation(delta, 4, 'Z'); HEADING[name] = round(math.degrees(delta), 1)
        TRAVEL[name] = source_travel(src, a0, a1); TRAVEL[name]['in_place'] = name in INPLACE; sc.frame_set(a0)
        bpy.context.view_layer.update()
        for pb in rig.pose.bones:
            c = pb.constraints.new('COPY_ROTATION'); c.target = src; c.subtarget = pb.name; c.target_space = 'WORLD'; c.owner_space = 'WORLD'
            if pb.name == 'Hips':
                c = pb.constraints.new('COPY_LOCATION'); c.target = src; c.subtarget = 'Hips'; c.target_space = 'WORLD'; c.owner_space = 'WORLD'
                if name in INPLACE: c.use_x = False; c.use_y = False
        activate(rig)
        bpy.ops.object.mode_set(mode='POSE')
        bpy.ops.nla.bake(frame_start=a0, frame_end=a1, step=STEPS.get(name, STEP), only_selected=False, visual_keying=True, clear_constraints=True,
                         use_current_action=False, bake_types={'POSE'})
        bpy.ops.object.mode_set(mode='OBJECT')
        act = rig.animation_data.action; rig.animation_data.action = None
        sa = src.animation_data.action; sd = src.data
        bpy.data.objects.remove(src, do_unlink=True)
        if sa and sa.users == 0: bpy.data.actions.remove(sa)
        if sd.users == 0: bpy.data.armatures.remove(sd)
        act.name = name; act.use_fake_user = True
        drop_fingers(act)
        actions.append(act)
        for pb in rig.pose.bones:
            pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0)
        print('baked', name, a0, a1)
    ad = rig.animation_data
    for act in actions:
        tr = ad.nla_tracks.new(); tr.name = act.name
        tr.strips.new(act.name, int(act.frame_range[0]), act)
    sc.frame_start = 1; sc.frame_end = max(int(a.frame_range[1]) for a in actions)
    return actions

# ------------------------------------------------------------------ 4. export
def export(rig, ob):
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    activate(rig); ob.select_set(True)
    for nm in set(SOCKETS.values()):
        so = bpy.data.objects.get(nm)
        if so: so.select_set(True)
    kw = dict(filepath=OUT, export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_skins=True, export_def_bones=DEF_ONLY,
              export_animations=True, export_animation_mode='NLA_TRACKS', export_optimize_animation_size=True,
              export_cameras=False, export_lights=False, export_morph=False)
    while True:
        try:
            bpy.ops.export_scene.gltf(**kw); break
        except TypeError as e:
            bad = str(e).split('"')[1] if '"' in str(e) else None
            if bad in kw: print('exporter option dropped:', bad); kw.pop(bad)
            else: raise
    print('exported', OUT, os.path.getsize(OUT), 'bytes')

def verify(A, ob):
    """Budget checks on the written GLB and on the weights."""
    import json, struct
    d = open(OUT, 'rb').read(); n, = struct.unpack('<I', d[12:16]); j = json.loads(d[20:20 + n])
    tris = sum(j['accessors'][p['indices']]['count'] // 3 for m in j['meshes'] for p in m['primitives'])
    bad = [i for i, w in enumerate(A.W) if not w or abs(sum(w.values()) - 1) > 1e-4 or len(w) > 4]
    zs = [v.z for v in A.V]
    res = dict(animations=len(j['animations']), names=[a['name'] for a in j['animations']], skins=len(j['skins']), joints=len(j['skins'][0]['joints']),
               meshes=len(j['meshes']), materials=len(j['materials']), tris=tris, bytes=len(d), bad_weights=len(bad), height=round(max(zs) - min(zs), 3), zmin=round(min(zs), 3))
    ok = res['animations'] == 6 and res['skins'] == 1 and res['meshes'] == 1 and res['materials'] <= 4 and tris <= 15000 and len(d) <= 1500000 and not bad
    print('CHECK', 'PASS' if ok else 'FAIL', res)
    return ok

# ------------------------------------------------------------------ 5. check renders
def clearance(rig, A, actions):
    """Minimum clearance of the hair ringlets to shoulder/arm/torso capsules over all actions (CPU skinning of the rest vertices)."""
    sc = bpy.context.scene; bones = rig.data.bones
    idx = [i for t in ('ringlet', 'ringlet_side') for a, b in A.ranges.get(t, []) for i in range(a, b)]
    side = {i for a, b in A.ranges.get('ringlet_side', []) for i in range(a, b)}
    caps = []
    for sd in ('Left', 'Right'):
        caps += [(sd + 'Shoulder', sd + 'Arm', 0.045), (sd + 'Arm', sd + 'ForeArm', 0.045), (sd + 'ForeArm', sd + 'Hand', 0.04)]
    caps += [('Chest', 'Neck1', 0.07), ('Spine2', 'Chest', 0.07)]
    worst = {}
    for act in actions:
        for t in rig.animation_data.nla_tracks: t.mute = (t.name != act.name)
        f0, f1 = int(act.frame_range[0]), int(act.frame_range[1]); sc.frame_set(f0 + 1); sc.frame_set(f0)
        m = 9.0; ms = 9.0
        for f in range(f0, f1 + 1, 3):
            sc.frame_set(f); bpy.context.view_layer.update()
            skin = {n: rig.pose.bones[n].matrix @ bones[n].matrix_local.inverted() for n in bones.keys()}
            hd = {n: rig.pose.bones[n].head.copy() for n in bones.keys()}
            for i in idx:
                p = Vector()
                for n, w in A.W[i].items(): p += w * (skin[n] @ A.V[i])
                for a_, b_, r in caps:
                    ab = hd[b_] - hd[a_]; t_ = max(0.0, min(1.0, (p - hd[a_]).dot(ab) / max(ab.length_squared, 1e-9)))
                    c_ = (p - (hd[a_] + ab * t_)).length - r
                    if i in side: ms = min(ms, c_)
                    else: m = min(m, c_)
        worst[act.name] = (round(m, 3), round(ms, 3))
    for t in rig.animation_data.nla_tracks: t.mute = False
    print('RINGLET CLEARANCE (back, side) (m, <0 = inside capsule)', worst)
    return worst

def feet_end_check(rig, A, info, act):
    """Seen along the leg axis (feet end): how far do slipper vertices stick out past the hem outline? Returns (max cm, % of verts outside)."""
    sc = bpy.context.scene; bones = rig.data.bones
    sl = [i for a, b in A.ranges['slipper'] for i in range(a, b)]; h0, NR = info['hem']; hem = list(range(h0, h0 + NR))
    for t in rig.animation_data.nla_tracks: t.mute = (t.name != act.name)
    f0, f1 = int(act.frame_range[0]), int(act.frame_range[1]); sc.frame_set(f0 + 1); sc.frame_set(f0)
    worst = 0.0; out = 0; tot = 0
    for f in range(f0, f1 + 1, 12):
        sc.frame_set(f); bpy.context.view_layer.update()
        skin = {n: rig.pose.bones[n].matrix @ bones[n].matrix_local.inverted() for n in bones.keys()}
        pos = lambda i: sum((w * (skin[n] @ A.V[i]) for n, w in A.W[i].items()), Vector())
        hp = {n: rig.pose.bones[n].head for n in ('Hips', 'LeftFoot', 'RightFoot')}
        d = ((hp['LeftFoot'] + hp['RightFoot']) / 2 - hp['Hips']).normalized()
        u = d.cross(Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((1, 0, 0))).normalized(); v = d.cross(u)
        poly = [(pos(i).dot(u), pos(i).dot(v)) for i in hem]
        def inside(q):
            c = False
            for (x1, y1), (x2, y2) in zip(poly, poly[1:] + poly[:1]):
                if (y1 > q[1]) != (y2 > q[1]) and q[0] < (x2 - x1) * (q[1] - y1) / (y2 - y1) + x1: c = not c
            return c
        def edge(q):
            m = 9.0
            for (x1, y1), (x2, y2) in zip(poly, poly[1:] + poly[:1]):
                ex, ey = x2 - x1, y2 - y1; t = max(0, min(1, ((q[0] - x1) * ex + (q[1] - y1) * ey) / max(ex * ex + ey * ey, 1e-9)))
                m = min(m, math.hypot(q[0] - x1 - ex * t, q[1] - y1 - ey * t))
            return m
        for i in sl:
            p = pos(i); q = (p.dot(u), p.dot(v)); tot += 1
            if not inside(q): out += 1; worst = max(worst, edge(q))
    for t in rig.animation_data.nla_tracks: t.mute = False
    r = (round(worst * 100, 1), round(100.0 * out / max(tot, 1), 1)); print('FEET-END (slipper past hem: max cm, % verts outside)', r); return r

PEAK = {}
SOCKETS = {'emily_camera_shoot': 'socket_camera', 'emily_tiptoe_camera': 'socket_camera'}   # which socket each clip uses (written to the motion json)

def socket_check(rig):
    """Each socket must be a child of RightHand in the GLB, at the rest pose we set in Blender."""
    import json, struct
    from mathutils import Quaternion
    d = open(OUT, 'rb').read(); n, = struct.unpack('<I', d[12:16]); j = json.loads(d[20:20 + n]); nodes = j['nodes']
    parent = {c: i for i, nd in enumerate(nodes) for c in nd.get('children', [])}
    def local(nd):
        if 'matrix' in nd: return Matrix([nd['matrix'][r::4] for r in range(4)])
        t = nd.get('translation', [0, 0, 0]); q = nd.get('rotation', [0, 0, 0, 1]); sc_ = nd.get('scale', [1, 1, 1])
        return Matrix.Translation(t) @ Quaternion((q[3], q[0], q[1], q[2])).to_matrix().to_4x4() @ Matrix.Diagonal((*sc_, 1))
    def world(i):
        m = local(nodes[i])
        while i in parent: i = parent[i]; m = local(nodes[i]) @ m
        return m
    conv = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1))); allok = True
    for nm in sorted(set(SOCKETS.values())):
        si = next((i for i, nd in enumerate(nodes) if nd.get('name') == nm), None)
        if si is None: print('SOCKET CHECK FAIL: no node', nm); allok = False; continue
        par = nodes[parent[si]].get('name') if si in parent else None
        exp = conv @ bpy.data.objects[nm].matrix_basis @ conv.inverted()   # node frames are swizzled too, so a mesh parented to the node lands correctly
        got = world(si); err = (exp.translation - got.translation).length
        ang = math.degrees(exp.to_quaternion().rotation_difference(got.to_quaternion()).angle)
        ok = par == 'RightHand' and err < 0.002 and ang < 1.0; allok &= ok
        print('SOCKET CHECK', nm, 'PASS' if ok else 'FAIL', 'parent', par, 'pos err cm', round(err * 100, 3), 'rot err deg', round(ang, 2))
    return allok

def hand_track(rig, act):
    """Per-frame hand/eye data of a clip (via the NLA, one track unmuted)."""
    sc = bpy.context.scene; pbs = rig.pose.bones; out = []
    for t in rig.animation_data.nla_tracks: t.mute = (t.name != act.name)
    f0, f1 = int(act.frame_range[0]), int(act.frame_range[1]); sc.frame_set(f0 + 1); sc.frame_set(f0)
    for f in range(f0, f1 + 1):
        sc.frame_set(f); bpy.context.view_layer.update()
        RH, LH = pbs['RightHand'].head.copy(), pbs['LeftHand'].head.copy(); eyes = (pbs['LeftEye'].head + pbs['RightEye'].head) / 2
        fw = eyes - pbs['Head'].head; fw.z = 0; fw.normalize()
        out.append(dict(frame=f, RH=RH, LH=LH, mid=(RH + LH) / 2, fwd=fw, eyes=eyes, mat=pbs['RightHand'].matrix.copy()))
    for t in rig.animation_data.nla_tracks: t.mute = False
    return out

def cam_world(d):
    y = -d['fwd']; z = Vector((0, 0, 1)); x = y.cross(z).normalized(); z = x.cross(y)
    return Matrix(((x.x, y.x, z.x, d['mid'].x), (x.y, y.y, z.y, d['mid'].y), (x.z, y.z, z.z, d['mid'].z), (0, 0, 0, 1)))

def fit(local, track):
    """Camera (RightHand-relative `local`) vs the hands over a clip: cm. err = camera centre to hand midpoint, lh = to the left hand."""
    errs = []; lh = []; eyes = []; sep = []
    for d in track:
        c = (d['mat'] @ local).translation; errs.append((c - d['mid']).length); lh.append((c - d['LH']).length); eyes.append((c - d['eyes']).length); sep.append((d['RH'] - d['LH']).length)
    r = lambda v: round(v * 100, 1)
    return dict(err_mean_cm=r(sum(errs) / len(errs)), err_max_cm=r(max(errs)), to_left_hand_mean_cm=r(sum(lh) / len(lh)), to_left_hand_max_cm=r(max(lh)),
                to_eyes_mean_cm=r(sum(eyes) / len(eyes)), hand_sep_min_cm=r(min(sep)), hand_sep_max_cm=r(max(sep)))

def add_socket(rig, name, local):
    b = rig.data.bones['RightHand']
    so = bpy.data.objects.new(name, None); so.empty_display_type = 'ARROWS'; so.empty_display_size = 0.03
    bpy.context.scene.collection.objects.link(so)
    so.parent = rig; so.parent_type = 'BONE'; so.parent_bone = 'RightHand'
    so.matrix_parent_inverse = (rig.matrix_world @ b.matrix_local @ Matrix.Translation((0, b.length, 0))).inverted()
    so.matrix_basis = b.matrix_local @ local
    return so

def make_socket(rig, actions):
    """socket_camera: camera at the midpoint between the hands at the shoot peak. If it does not also fit the tiptoe clip
    (hands at the chest all through), socket_camera_chest is fitted to the tiptoe hand track."""
    byname = {a.name: a for a in actions}
    sh_t = hand_track(rig, byname['emily_camera_shoot']); ti_t = hand_track(rig, byname['emily_tiptoe_camera'])
    pk = min(sh_t, key=lambda d: (d['mid'] - (d['eyes'] + d['fwd'] * 0.17 + Vector((0, 0, -0.03)))).length)
    local = pk['mat'].inverted() @ cam_world(pk); add_socket(rig, 'socket_camera', local)
    f1 = fit(local, ti_t); rep = dict(shoot_peak_frame=pk['frame'], shoot=fit(local, [pk]), shoot_clip=fit(local, sh_t), tiptoe_with_shoot_socket=f1, socket_local_cm=[round(c * 100, 1) for c in local.translation])
    sockets = {'socket_camera': local}
    if f1['err_max_cm'] > 3.0 or f1['to_left_hand_max_cm'] > 11.0:
        ts = [d['mat'].inverted() @ cam_world(d) for d in ti_t]
        tr = sum((m.translation for m in ts), Vector()) / len(ts)
        lc = Matrix.Translation(tr) @ ts[len(ts) // 2].to_3x3().to_4x4()      # mean position, orientation of the middle frame
        add_socket(rig, 'socket_camera_chest', lc); sockets['socket_camera_chest'] = lc; SOCKETS['emily_tiptoe_camera'] = 'socket_camera_chest'
        rep['tiptoe_with_chest_socket'] = fit(lc, ti_t); rep['socket_chest_local_cm'] = [round(c * 100, 1) for c in lc.translation]
    rep['sockets'] = dict(SOCKETS)
    # frames for the hold renders: shoot peak, tiptoe at 25 % and 75 %
    PEAK.update(report=rep, shoot=[pk], tiptoe=[ti_t[len(ti_t) // 4], ti_t[3 * len(ti_t) // 4]])
    print('SOCKET', rep); return rep

def rest_pose(rig):
    for pb in rig.pose.bones:
        pb.location = (0, 0, 0); pb.rotation_quaternion = (1, 0, 0, 0); pb.scale = (1, 1, 1)
    bpy.context.view_layer.update()

def render_shots(rig, ob, actions):
    sc = bpy.context.scene; os.makedirs(SHOTS, exist_ok=True)
    sc.render.engine = 'BLENDER_WORKBENCH'; sc.render.resolution_x = 360; sc.render.resolution_y = 480
    sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'VERTEX'; sh.show_cavity = False
    w = bpy.data.worlds.new('w') if not sc.world else sc.world; sc.world = w; w.color = (0.55, 0.57, 0.6)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); cam.data.type = 'ORTHO'; sc.camera = cam
    cur = {'act': None}
    def hips():   # Hips world position from the baked fcurves (the live depsgraph lags behind mute toggles in background mode)
        act = cur['act']; hb = rig.data.bones['Hips']
        if act is None: return hb.head_local.copy()
        try: fcs = [fc for cb in act.layers[0].strips[0].channelbags for fc in cb.fcurves]
        except Exception: fcs = list(act.fcurves)
        loc = Vector(tuple(next((fc.evaluate(sc.frame_current) for fc in fcs if fc.data_path == 'pose.bones["Hips"].location' and fc.array_index == i), 0.0) for i in range(3)))
        return hb.head_local + hb.matrix_local.to_3x3() @ loc
    def shoot(tag, view, zoom=1.45, centre=None):
        hp = hips(); c = Vector((hp.x, hp.y, max(hp.z - 0.06, 0.3 if cur['act'] is None else 0.25))) if centre is None else Vector(centre); cam.data.ortho_scale = zoom
        if view == 'front': cam.location = c + Vector((0, -4, 0)); cam.rotation_euler = (math.pi / 2, 0, 0)
        elif view == 'side': cam.location = c + Vector((4, 0, 0)); cam.rotation_euler = (math.pi / 2, 0, math.pi / 2)
        else:
            cam.location = c + Vector((2.3, -2.3, 1.8)); cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(SHOTS, '%s_%s.png' % (tag, view)); bpy.ops.render.render(write_still=True)
    for t in rig.animation_data.nla_tracks: t.mute = True
    rest_pose(rig); shoot('rest', 'front'); shoot('rest', 'side')
    hp = rig.data.bones['Head'].head_local; cam.data.ortho_scale = 0.5
    cam.location = Vector((hp.x, hp.y - 4, hp.z + 0.05)); cam.rotation_euler = (math.pi / 2, 0, 0)
    sc.render.resolution_x = 480; sc.render.resolution_y = 480; sc.render.filepath = os.path.join(SHOTS, 'head_front.png'); bpy.ops.render.render(write_still=True)
    sc.render.resolution_x = 360; sc.render.resolution_y = 480
    for name, fr, views in (('emily_walk_sleepy', (0.25, 0.6), ('front', 'side')), ('emily_camera_shoot', (0.5,), ('front', 'side')), ('emily_tiptoe_camera', (0.4,), ('front',)), ('emily_sleep_idle', (0.5,), ('front', 'side', 'q'))):
        for t in rig.animation_data.nla_tracks: t.mute = (t.name != name)
        a = bpy.data.actions[name]; f0, f1 = a.frame_range; cur['act'] = a
        for i, f in enumerate(fr):
            sc.frame_set(int(f0 + (f1 - f0) * f)); bpy.context.view_layer.update()
            for v in views: shoot('%s_%d' % (name[6:], i), v)
    if PEAK and bpy.data.objects.get('socket_camera'):   # toy camera on its socket at the shoot peak and two tiptoe frames
        try:
            import blender_props_a as PR
            cobs, _ = PR.toy_camera(); cam_ob = cobs[0]; PR.preview_colors(cam_ob); sc.render.resolution_x = 400; sc.render.resolution_y = 400
            for name, key in (('emily_camera_shoot', 'shoot'), ('emily_tiptoe_camera', 'tiptoe')):
                cam_ob.parent = bpy.data.objects[SOCKETS[name]]
                for t in rig.animation_data.nla_tracks: t.mute = (t.name != name)
                for i, pk in enumerate(PEAK[key]):
                    sc.frame_set(pk['frame'] - 1); sc.frame_set(pk['frame']); bpy.context.view_layer.update()
                    for v in ('front', 'side'): shoot('cam_hold_%s_%d' % (key, i), v, zoom=0.75, centre=(pk['mid'].x, pk['mid'].y, pk['mid'].z - 0.05))
        except Exception:
            import traceback; traceback.print_exc()
    for t in rig.animation_data.nla_tracks: t.mute = False

# ------------------------------------------------------------------ main
def main():
    clean()
    rig, M = build_rig()
    A, info = build_mesh(rig)
    for b in rig.data.bones: b.use_deform = b.name in info['used']
    ob = make_mesh_object(A, rig)
    print('mesh: verts', len(A.V), 'tris', A.tris(), 'parts', A.tags)
    actions = retarget(rig, M)
    srep = make_socket(rig, actions)
    clr = clearance(rig, A, actions)
    fe = feet_end_check(rig, A, info, next(a for a in actions if a.name == 'emily_sleep_idle'))
    ob.hide_set(False)
    export(rig, ob)
    verify(A, ob)
    socket_check(rig)
    import json
    with open(os.path.splitext(OUT)[0] + '_motion.json', 'w') as fh: json.dump(dict(fps=30, in_place=sorted(INPLACE), source_root_travel=TRAVEL, heading_correction_deg=HEADING, camera_sockets=SOCKETS, camera_hold_fit=PEAK['report']), fh, indent=1)
    print('TRAVEL', TRAVEL)
    if RENDER:
        try: render_shots(rig, ob, actions)
        except Exception as e:
            import traceback; traceback.print_exc(); print('render failed', e)
    print('DONE tris', A.tris(), 'verts', len(A.V), 'actions', [a.name for a in actions], 'materials', len(ob.data.materials))

if __name__ == '__main__':
    main()
