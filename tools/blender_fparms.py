# First-person arms: green knitted glove (from the supplied femalehand.blend) + red Santa sleeve + white fur cuff, rigged.
# Run from a neutral cwd with the bpy Python:  python blender_fparms.py -- /path/femalehand.blend out.glb
# Then:  npx @gltf-transform/cli optimize out.glb public/models/fparms.glb --compress meshopt --texture-compress webp \
#          --texture-size 512 --simplify false --flatten false --join false --prune false
# Rig frame (Blender): +Y = forward along the arm, -Z = palm side, -X = thumb side (a RIGHT hand).
# The source mesh is a left hand (thumb at +x with the palm on -z once looked at from the dorsal side), so it is mirrored.
import bpy, bmesh, math, os, sys, random
import numpy as np
from mathutils import Vector
from PIL import Image

SRC, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
TMP = os.path.join(os.environ.get('TMPDIR', '/tmp'), 'fparms_tex'); os.makedirs(TMP, exist_ok=True)
random.seed(7); np.random.seed(7)
TRI_TARGET = 9000

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

# ---------------------------------------------------------------- source hand
with bpy.data.libraries.load(SRC) as (a, b):
    b.objects = ['hand']
src = b.objects[0]; sc.collection.objects.link(src)
for m in src.modifiers:
    if m.type == 'MULTIRES':
        m.levels = m.sculpt_levels = m.render_levels = 2
ev = src.evaluated_get(bpy.context.evaluated_depsgraph_get())
me = bpy.data.meshes.new_from_object(ev)
bpy.data.objects.remove(src)
for v in me.vertices:               # mirror (flip y): palm stays on -z, fingers now +y, thumb on -x
    v.co.y = -v.co.y
me.flip_normals()
glove = bpy.data.objects.new('glove', me); sc.collection.objects.link(glove)
bpy.context.view_layer.objects.active = glove
dec = glove.modifiers.new('dec', 'DECIMATE'); dec.ratio = TRI_TARGET / (len(me.polygons) * 2)
me2 = bpy.data.meshes.new_from_object(glove.evaluated_get(bpy.context.evaluated_depsgraph_get()))
glove.modifiers.remove(dec); glove.data = me2; me = me2
bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.update()
# slight padding: push the skin out along its normals so it reads as a thick knitted glove
me.calc_normals() if hasattr(me, 'calc_normals') else None
for v in me.vertices:
    v.co += v.normal * 0.0016
print('glove tris', len(me.polygons))

# ---------------------------------------------------------------- finger geometry (from the mesh itself)
P = np.array([tuple(v.co) for v in me.vertices])
Y0 = P[:, 1].min(), P[:, 1].max()
MCP_Y = 0.045
fing_names = ['idx', 'mid', 'rng', 'pnk']
sl = P[(P[:, 1] > 0.078) & (P[:, 1] < 0.084)]
xs = np.sort(sl[:, 0]); cl = [[xs[0]]]
for x in xs[1:]:
    (cl[-1].append(x) if x - cl[-1][-1] < 0.0007 else cl.append([x]))
ec = [np.mean(c) for c in cl if len(c) > 5 and np.mean(c) > -0.04]   # each finger shows up as two edge clusters
assert len(ec) == 8, ec
cx = [(ec[2 * i] + ec[2 * i + 1]) / 2 for i in range(4)]
print('finger centres', cx)
fingers = {}
for n, c in zip(fing_names, cx):
    sel = P[(abs(P[:, 0] - c) < 0.009) & (P[:, 1] > MCP_Y)]
    tip = sel[np.argmax(sel[:, 1])]
    zc = float(np.mean(P[(abs(P[:, 0] - c) < 0.006) & (P[:, 1] > 0.06)][:, 2]))
    base_x = float(np.mean(P[(abs(P[:, 0] - c) < 0.008) & (abs(P[:, 1] - MCP_Y) < 0.004)][:, 0]))
    fingers[n] = (Vector((base_x, MCP_Y, zc)), Vector((tip[0], tip[1] - 0.0015, zc)))
th = P[P[:, 0] < -0.045]
th_tip = th[np.argmin(th[:, 0])]
th_z = float(np.mean(th[:, 2]))
thumb_base = Vector((-0.026, -0.03, th_z + 0.004)); thumb_tip = Vector((th_tip[0] + 0.003, th_tip[1] - 0.002, th_z))
print('thumb', thumb_base, thumb_tip)

def chain_pts(a, b, fr=(0.45, 0.75)):
    return [a, a.lerp(b, fr[0]), a.lerp(b, fr[1]), b]
chains = {n: chain_pts(*fingers[n]) for n in fing_names}
chains['thm'] = chain_pts(thumb_base, thumb_tip, (0.4, 0.72))

# ---------------------------------------------------------------- knit texture + materials
def save(img, name):
    p = os.path.join(TMP, name + '.png'); Image.fromarray(img).save(p); return p

def knit_tex():
    S = 512; N = 28
    yy, xx = np.mgrid[0:S, 0:S] / S * N
    fx, fy = xx % 1, yy % 1
    def seg(ax, ay, bx, by):
        dx, dy = bx - ax, by - ay; t = np.clip(((fx - ax) * dx + (fy - ay) * dy) / (dx * dx + dy * dy), 0, 1)
        return np.hypot(fx - (ax + t * dx), fy - (ay + t * dy))
    d = np.minimum(seg(0.02, 1.0, 0.5, 0.02), seg(0.98, 1.0, 0.5, 0.02))
    yarn = np.exp(-(d / 0.17) ** 2)
    cell = np.random.rand(N, N); tint = cell[(yy.astype(int)) % N, (xx.astype(int)) % N] * 0.18
    fib = np.random.rand(S, S) * 0.25
    k = 0.30 + 0.70 * yarn
    col = np.array([0.10, 0.34, 0.14])[None, None, :] * (k * (0.85 + tint) * (0.85 + fib))[..., None] * 1.5
    return save((np.clip(col, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8), 'knit')

def wool_tex():
    S = 512; yy, xx = np.mgrid[0:S, 0:S]
    tw = 0.5 + 0.5 * np.sin((xx + yy) * 2 * math.pi / 8)
    fib = np.random.rand(S, S) * 0.3
    col = np.array([0.55, 0.07, 0.09])[None, None, :] * (0.7 + 0.3 * tw + fib)[..., None]
    return save((np.clip(col, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8), 'wool')

def fur_tex():
    S = 512; im = np.zeros((S, S, 3)); im[:] = (0.62, 0.59, 0.53)
    for _ in range(5200):
        x, y, an, l = random.random() * S, random.random() * S, random.random() * 6.28, 6 + random.random() * 12
        c = (0.95, 0.92, 0.86) if random.random() < 0.55 else (0.40, 0.37, 0.32)
        for t in np.linspace(0, 1, 7):
            px, py = int(x + math.cos(an) * l * t) % S, int(y + math.sin(an) * l * t) % S; im[py, px] = c
    return save((np.clip(im, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8), 'fur')

def mat(name, path, rough=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    n = m.node_tree.nodes; bsdf = n['Principled BSDF']; bsdf.inputs['Roughness'].default_value = rough
    t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path); t.image.pack()
    m.node_tree.links.new(t.outputs['Color'], bsdf.inputs['Base Color']); return m
m_glove, m_sleeve, m_fur = mat('glove_knit', knit_tex()), mat('santa_wool', wool_tex()), mat('santa_fur', fur_tex())

# glove UVs: planar, picked by face normal (knit ribs run along the fingers)
me.materials.append(m_glove)
uv = me.uv_layers.new(name='UV')
for poly in me.polygons:
    n = poly.normal; ax = max(range(3), key=lambda i: abs(n[i]))
    for li in poly.loop_indices:
        c = me.vertices[me.loops[li].vertex_index].co
        uv.data[li].uv = ((c.x + 0.4) / 0.08, (c.y + 0.4) / 0.08) if ax == 2 else ((c.z * 1.2 + 0.4 + (0.13 if n.x > 0 else 0)) / 0.08, (c.y + 0.4) / 0.08)

# ---------------------------------------------------------------- sleeve + fur cuff
def grid_mesh(name, verts, nu, nv, closed_u=True, uvs=None):
    me_ = bpy.data.meshes.new(name); faces = []
    for j in range(nv - 1):
        for i in range(nu if closed_u else nu - 1):
            a = j * nu + i; b = j * nu + (i + 1) % nu; c = (j + 1) * nu + (i + 1) % nu; d = (j + 1) * nu + i
            faces.append((a, b, c, d))
    me_.from_pydata(verts, [], faces); me_.update()
    me_.polygons.foreach_set('use_smooth', [True] * len(me_.polygons))
    return me_

def sleeve():
    nu, nv = 32, 26; vs = []; y0, y1 = -0.075, -0.46
    for j in range(nv):
        t = j / (nv - 1); y = y0 + (y1 - y0) * t
        rx = 0.034 + 0.026 * t ** 0.8; rz = 0.024 + 0.030 * t ** 0.8
        bunch = 1 + 0.07 * math.sin(t * 38) * math.exp(-t * 3.5)       # cloth gathering near the cuff
        for i in range(nu):
            a = i / nu * 2 * math.pi
            fold = 1 + 0.045 * math.sin(3 * a + t * 5.0) + 0.03 * math.sin(7 * a - t * 9.0)
            r = bunch * fold
            vs.append((rx * r * math.cos(a), y, rz * r * math.sin(a)))
    m_ = grid_mesh('sleeve', vs, nu, nv)
    m_.materials.append(m_sleeve); u = m_.uv_layers.new(name='UV')
    for poly in m_.polygons:
        for li in poly.loop_indices:
            vi = m_.loops[li].vertex_index; i, j = vi % nu, vi // nu
            u.data[li].uv = ((i if not (poly.vertices[1] == (vi // nu) * nu and i == nu - 1) else nu) / nu * 5, j / (nv - 1) * 4)
    return m_

def fur():
    nu, nv = 28, 12; vs = []; rng = random.Random(3)
    cy = -0.052; Rx, Rz, rt = 0.040, 0.027, 0.0155
    noise = [[rng.uniform(-1, 1) for _ in range(nu)] for _ in range(nv)]
    for j in range(nv):
        b = j / nv * 2 * math.pi
        for i in range(nu):
            a = i / nu * 2 * math.pi; k = 1 + 0.12 * noise[j][i]
            rr = rt * k
            ex = (Rx + rr * math.cos(b)) * math.cos(a); ez = (Rz + rr * math.cos(b)) * math.sin(a)
            vs.append((ex, cy + rr * 1.15 * math.sin(b), ez))
    m_ = grid_mesh('fur', vs, nu, nv * 1 + 1) if False else None
    # closed torus
    faces = []
    for j in range(nv):
        for i in range(nu):
            faces.append((j * nu + i, j * nu + (i + 1) % nu, ((j + 1) % nv) * nu + (i + 1) % nu, ((j + 1) % nv) * nu + i))
    m_ = bpy.data.meshes.new('fur'); m_.from_pydata(vs, [], faces); m_.update()
    m_.polygons.foreach_set('use_smooth', [True] * len(m_.polygons))
    m_.materials.append(m_fur); u = m_.uv_layers.new(name='UV')
    for poly in m_.polygons:
        for li in poly.loop_indices:
            vi = m_.loops[li].vertex_index; i, j = vi % nu, vi // nu
            u.data[li].uv = (i / nu * 4, j / nv * 2)
    return m_

sleeve_o = bpy.data.objects.new('sleeve', sleeve()); fur_o = bpy.data.objects.new('fur', fur())
for o in (sleeve_o, fur_o): sc.collection.objects.link(o)

# ---------------------------------------------------------------- armature
arm_d = bpy.data.armatures.new('fparms'); arm = bpy.data.objects.new('fparms', arm_d); sc.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm; arm.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
eb = arm_d.edit_bones
def bone(name, h, t, parent=None, connect=False):
    b = eb.new(name); b.head, b.tail = Vector(h), Vector(t); b.roll = 0
    if parent: b.parent = eb[parent]; b.use_connect = connect
    return b
bone('forearm', (0, -0.47, 0), (0, -0.055, 0))
bone('hand', (0, -0.055, 0), (0, MCP_Y, -0.002), 'forearm', True)
bone('palm', (0, 0.0, -0.016), (0, 0.03, -0.016), 'hand')       # present is held here
for n, pts in chains.items():
    for k in range(3):
        bone(f'{n}{k + 1}', pts[k], pts[k + 1], 'hand' if k == 0 else f'{n}{k}', k > 0)
bpy.ops.object.mode_set(mode='OBJECT')

# ---------------------------------------------------------------- weights
def sstep(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def seg_d(p, a, b):
    ab = b - a; t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared)); return (p - (a + ab * t)).length, t * ab.length
def poly_d(p, pts):
    best = (9, 0); acc = 0
    for k in range(3):
        d, s = seg_d(p, pts[k], pts[k + 1]); best = min(best, (d, acc + s)); acc += (pts[k + 1] - pts[k]).length
    return best

def skin_glove(o):
    for v in o.data.vertices:
        co = v.co; w = {}
        # chain shares
        cand = {}
        for n, pts in chains.items():
            d, s = poly_d(co, pts)
            if n == 'thm':
                axial = (co - pts[0]).dot((pts[3] - pts[0]).normalized())
                reg = sstep(0.0, 0.025, axial) * (1.0 if co.x < -0.03 else sstep(-0.026, -0.036, co.x))
            else:
                reg = sstep(MCP_Y - 0.012, MCP_Y + 0.010, co.y)
            cand[n] = (d, s, reg)
        inv = {n: 1.0 / (c[0] + 5e-4) ** 5 for n, c in cand.items()}; tot = sum(inv.values())
        rest = 1.0
        for n, (d, s, reg) in cand.items():
            wc = reg * inv[n] / tot
            if wc < 1e-3: continue
            pts = chains[n]; l1 = (pts[1] - pts[0]).length; l2 = l1 + (pts[2] - pts[1]).length
            bw = 0.006
            w3 = sstep(l2 - bw, l2 + bw, s); w1 = 1 - sstep(l1 - bw, l1 + bw, s); w2 = 1 - w1 - w3
            for k, ww in enumerate((w1, w2, w3)):
                if ww > 1e-3: w[f'{n}{k + 1}'] = w.get(f'{n}{k + 1}', 0) + wc * ww
            rest -= wc
        fa = 1 - sstep(-0.075, -0.035, co.y)            # wrist: forearm -> hand
        out = {k: x * (1 - fa) for k, x in w.items()}
        out['hand'] = rest * (1 - fa); out['forearm'] = fa
        yield v.index, out

bpy.ops.object.select_all(action='DESELECT')
for o in (glove, sleeve_o, fur_o):
    for b in arm_d.bones: o.vertex_groups.new(name=b.name)
for vi, w in skin_glove(glove):
    tot = sum(w.values())
    for k, x in sorted(w.items(), key=lambda kv: -kv[1])[:4]:
        if x / tot > 0.01: glove.vertex_groups[k].add([vi], x / tot, 'REPLACE')
for o in (sleeve_o, fur_o):
    o.vertex_groups['forearm'].add(list(range(len(o.data.vertices))), 1.0, 'REPLACE')

# join the three meshes into one skinned mesh
bpy.ops.object.select_all(action='DESELECT')
for o in (glove, sleeve_o, fur_o): o.select_set(True)
bpy.context.view_layer.objects.active = glove
bpy.ops.object.join()
body = glove; body.name = 'arms'
mod = body.modifiers.new('Armature', 'ARMATURE'); mod.object = arm
body.parent = arm
print('total tris', sum(len(p.vertices) - 2 for p in body.data.polygons), 'mats', [m.name for m in body.data.materials])

# ---------------------------------------------------------------- bend check (curl every finger and look for stretch)
def evalpos():
    e = body.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh()
    r = np.array([tuple(v.co) for v in m.vertices]); e.to_mesh_clear(); return r
rest_pos = evalpos()
edges = np.array([(e.vertices[0], e.vertices[1]) for e in body.data.edges])
def stretch():
    p = evalpos(); l0 = np.linalg.norm(rest_pos[edges[:, 0]] - rest_pos[edges[:, 1]], axis=1) + 1e-9
    l1 = np.linalg.norm(p[edges[:, 0]] - p[edges[:, 1]], axis=1); return (l1 / l0)
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='POSE')
for pb in arm.pose.bones: pb.rotation_mode = 'XYZ'
for n in fing_names:
    for k, a in enumerate((70, 80, 55)): arm.pose.bones[f'{n}{k + 1}'].rotation_euler.x = -math.radians(a)
for k, a in enumerate((20, 35, 40)): arm.pose.bones[f'thm{k + 1}'].rotation_euler.y = math.radians(a)
bpy.context.view_layer.update(); r = stretch()
print('curl: edge stretch min %.2f max %.2f  p1 %.2f p99 %.2f' % (r.min(), r.max(), np.percentile(r, 1), np.percentile(r, 99)))
if os.environ.get('FPARMS_PLOT'):
    p = evalpos(); S = 900
    for nm, h, v in (('curl_side', 2, 1), ('curl_top', 0, 1)):
        im = np.zeros((S, S), np.uint8); x = ((p[:, h] + 0.2) / 0.4 * S).astype(int); y = (S - 1 - (p[:, v] + 0.2) / 0.4 * S).astype(int)
        im[y.clip(0, S - 1), x.clip(0, S - 1)] = 255; Image.fromarray(im).save(os.path.join(TMP, nm + '.png'))
for pb in arm.pose.bones: pb.rotation_euler = (0, 0, 0)
bpy.ops.object.mode_set(mode='OBJECT')

# ---------------------------------------------------------------- export
bpy.ops.object.select_all(action='DESELECT'); arm.select_set(True); body.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_skins=True, export_animations=False,
                          export_yup=True, export_apply=False, export_image_format='AUTO', export_materials='EXPORT')
print('exported', OUT, os.path.getsize(OUT))
