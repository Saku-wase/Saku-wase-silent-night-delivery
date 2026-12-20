# Props batch A: toy_camera.glb, chimney_tag_28.glb, chimney_tag_9.glb, santa_doll.glb  (+ Workbench check renders)
#   headless: <bpy python> tools/blender_props_a.py -- [--out public/models] [--shots detail_loop/shots/props_a] [--no-render]
#   GUI: run from the Text editor (wipes the open file's objects; no renders). Units are metres; Blender -Y = front -> glTF +Z.
import bpy, bmesh, math, os, sys, json, struct
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else os.path.join(os.getcwd(), 'tools')
sys.path.insert(0, HERE)
from blender_emily_rig import tube, sphere, loft, band, sculpt_head, srgb, sstep   # geometry kit shared with the rig script
ROOT = os.path.dirname(HERE)
ARGV = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def arg(n, d=None): return ARGV[ARGV.index(n) + 1] if n in ARGV else d
OUT = arg('--out', os.path.join(ROOT, 'public', 'models'))
SHOTS = arg('--shots', os.path.join(ROOT, 'detail_loop', 'shots', 'props_a2'))
RENDER = '--no-render' not in ARGV and bpy.app.background
ASSETS = os.path.join(HERE, 'props_assets')

def clean():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
    for c in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.cameras):
        for d in list(c): c.remove(d)

def material(name, hexcol, rough=0.6, metal=0.0, image=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF'); col = srgb(hexcol)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Base Color'].default_value = col; m.diffuse_color = col
    if image and os.path.exists(image):
        t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(image); t.image.colorspace_settings.name = 'sRGB'
        m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
    return m

class PM:
    """Mesh accumulator: parts with material index, smooth/flat shading and optional per-vertex UVs."""
    def __init__(s): s.V = []; s.F = []; s.M = []; s.S = []; s.UV = []
    def add(s, vf, mat, smooth=True, uv=None):
        V, F = vf; o = len(s.V); s.V += [Vector(v) for v in V]; s.F += [tuple(i + o for i in f) for f in F]
        s.M += [mat] * len(F); s.S += [smooth] * len(F); s.UV += list(uv) if uv else [(0.0, 0.0)] * len(V)
    def tris(s): return sum(len(f) - 2 for f in s.F)
    def build(s, name, mats):
        me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in s.V], [], s.F); me.update()
        for m in mats: me.materials.append(m)
        me.polygons.foreach_set('material_index', s.M); me.polygons.foreach_set('use_smooth', s.S)
        uv = me.uv_layers.new(name='UVMap')
        for poly in me.polygons:
            for li in poly.loop_indices: uv.data[li].uv = s.UV[me.loops[li].vertex_index]
        ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); return ob

def preview_colors(ob):
    """Vertex colours = material colours, so Workbench's VERTEX mode shows them. Added AFTER export only (COLOR_0 would double-multiply in three.js)."""
    me = ob.data
    if 'Col' in me.color_attributes: return
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); cols = []
    for poly in me.polygons: cols += list(me.materials[poly.material_index].diffuse_color) * poly.loop_total
    ca.data.foreach_set('color', cols)

def box(c, size, bevel=0.0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2])) + Vector(c)
    if bevel: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=1, affect='EDGES')
    V = [v.co.copy() for v in bm.verts]; F = [tuple(v.index for v in f.verts) for f in bm.faces]; bm.free(); return V, F

def ring_pts(c, axis, r, n=12, ry=None):
    a = Vector(axis).normalized(); u = a.cross(Vector((0, 0, 1)) if abs(a.z) < 0.9 else Vector((1, 0, 0))).normalized(); v = a.cross(u)
    return [Vector(c) + u * (r * math.cos(2 * math.pi * i / n)) + v * ((ry or r) * math.sin(2 * math.pi * i / n)) for i in range(n)]

def export(objs, name):
    os.makedirs(OUT, exist_ok=True); path = os.path.join(OUT, name)
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_cameras=False, export_lights=False)
    return path

def glb_stats(path):
    d = open(path, 'rb').read(); n, = struct.unpack('<I', d[12:16]); j = json.loads(d[20:20 + n])
    tris = sum(j['accessors'][p['indices']]['count'] // 3 for m in j['meshes'] for p in m['primitives'])
    return dict(tris=tris, materials=len(j.get('materials', [])), images=len(j.get('images', [])), bytes=len(d))

# ------------------------------------------------------------------ toy camera (12 x 8 x 9 cm, lens toward -Y, origin at box centre)
def toy_camera():
    wood = material('cam_wood', '#4a2a1c', 0.35); brass = material('cam_brass', '#b08a3a', 0.3, 1.0); leather = material('cam_leather', '#3a1a16', 0.7)
    P = PM(); W, D, H = 0.12, 0.08, 0.09
    P.add(box((0, 0, 0), (W, D, H), 0.003), 0, False)
    P.add(box((0, 0.0, H / 2 + 0.004), (W + 0.004, D + 0.004, 0.009), 0.0015), 0, False)                # lid, slightly oversize (crude joinery)
    P.add(box((0.001, -D / 2 - 0.0013, -0.002), (0.104, 0.003, 0.068), 0.001), 0, False)                # front plate, a touch off square
    for sx in (-1, 1):
        for sz in (-1, 1): P.add(sphere((sx * 0.045, -D / 2 - 0.003, -0.002 + sz * 0.027), (0.0032, 0.002, 0.0032), None, 8, 5), 1)
    lens_c = Vector((0, 0, -0.002))
    P.add(tube([lens_c + Vector((0, -D / 2, 0)), lens_c + Vector((0, -D / 2 - 0.005, 0))], [0.029, 0.029], 20), 1)   # bezel ring
    P.add(tube([lens_c + Vector((0, -D / 2 - 0.004, 0)), lens_c + Vector((0, -D / 2 - 0.016, 0)), lens_c + Vector((0, -D / 2 - 0.021, 0))], [0.023, 0.021, 0.0235], 20), 1)
    P.add(sphere(lens_c + Vector((0, -D / 2 - 0.0185, 0)), (0.0165, 0.006, 0.0165), None, 14, 8), 2)              # dark glass
    P.add(tube([(-0.032, 0, H / 2 + 0.0085), (-0.032, 0, H / 2 + 0.0105), (-0.032, 0, H / 2 + 0.0185)], [0.007, 0.011, 0.021], 16, caps=(True, False)), 1)   # flash reflector dish
    P.add(sphere((-0.032, 0, H / 2 + 0.0125), (0.0045, 0.0045, 0.0045), None, 8, 5), 1)
    P.add(tube([(0.04, 0.012, H / 2 + 0.0085), (0.04, 0.012, H / 2 + 0.0165)], [0.0105, 0.0105], 14), 1)             # brass cap
    P.add(tube([(-0.027, -0.002, H / 2 + 0.0085), (-0.026, -0.002, H / 2 + 0.022), (0, -0.002, H / 2 + 0.027), (0.026, -0.002, H / 2 + 0.022), (0.027, -0.002, H / 2 + 0.0085)],
               [0.004] * 5, 4, aspect=(0.5, 1.8)), 2)                                                              # carrying handle (leather)
    P.add(box((W / 2 + 0.0015, 0.0, 0.012), (0.003, 0.022, 0.028), 0.0008), 1, False)                              # shutter plate
    P.add(tube([(W / 2 + 0.003, 0.002, 0.012), (W / 2 + 0.009, -0.006, 0.018)], [0.0025, 0.0022], 6), 1)
    P.add(sphere((W / 2 + 0.0095, -0.0065, 0.0185), (0.0055, 0.0055, 0.0055), None, 8, 5), 1)
    P.add(sphere((W / 2 + 0.0005, 0.016, -0.02), (0.003, 0.008, 0.008), None, 10, 6), 1)                            # round button
    sx = -W / 2
    strap = [(sx - 0.001, 0.03, 0.034), (sx - 0.004, 0.028, 0.012), (sx - 0.006, 0.018, -0.022), (sx - 0.0065, 0.0, -0.034), (sx - 0.006, -0.018, -0.022), (sx - 0.004, -0.028, 0.012), (sx - 0.001, -0.03, 0.034)]
    P.add(tube(strap, [0.0028] * 7, 4, aspect=(0.45, 1.9)), 2)                                                    # leather strap hanging as a loop along the side
    for z_ in (0.034,): 
        for y_ in (0.03, -0.03): P.add(sphere((sx - 0.001, y_, z_), (0.0035, 0.0035, 0.0035), None, 6, 4), 1)         # brass lugs
    ob = P.build('toy_camera', [wood, brass, leather]); return [ob], P

# ------------------------------------------------------------------ chimney tag (12 x 6 cm board, 2 holes, label, twine)
def chimney_tag(png, name):
    wood = material('tag_wood', '#8a6a48', 0.9); paper = material('tag_paper', '#e8d9b4', 0.95, image=os.path.join(ASSETS, png)); twine = material('tag_twine', '#b09a5a', 0.95)
    P = PM(); T = 0.003; w, h = 0.12, 0.06
    # outline: clipped top corners, one rounded bottom-right corner, counter-clockwise
    r = 0.012; pts = [(-w / 2 + 0.006, h / 2), (w / 2 - 0.006, h / 2), (w / 2, h / 2 - 0.006), (w / 2, -h / 2 + r)]
    for k in range(1, 4): a = math.radians(90 * k / 4); pts.append((w / 2 - r + r * math.cos(-a * 0 + 0) * math.cos(a), 0))   # placeholder replaced below
    pts = [(-w / 2 + 0.006, h / 2), (w / 2 - 0.006, h / 2), (w / 2, h / 2 - 0.006), (w / 2, -h / 2 + r)]
    for k in range(1, 4): a = math.radians(90 * k / 4); pts.append((w / 2 - r + r * math.cos(a), -h / 2 + r - r * math.sin(a)))
    pts += [(w / 2 - r, -h / 2), (-w / 2 + 0.006, -h / 2), (-w / 2, -h / 2 + 0.006), (-w / 2, h / 2 - 0.006)]
    holes = [[(cx + 0.004 * math.cos(2 * math.pi * i / 6), cz + 0.004 * math.sin(2 * math.pi * i / 6)) for i in range(6)] for cx, cz in ((-0.047, 0.015), (-0.047, -0.015))]
    from mathutils.geometry import tessellate_polygon
    polys = [[Vector((x, z, 0)) for x, z in pts]] + [[Vector((x, z, 0)) for x, z in hp] for hp in holes]
    tris = tessellate_polygon(polys); flat = [p for pl in polys for p in pl]
    V = [Vector((p.x, -T / 2, p.y)) for p in flat] + [Vector((p.x, T / 2, p.y)) for p in flat]; n = len(flat); F = []
    for t in tris: F.append((t[0], t[2], t[1])); F.append((n + t[0], n + t[1], n + t[2]))        # front (-Y) and back (+Y)
    off = 0
    for pl, flip in zip(polys, [False, True, True]):
        m = len(pl)
        for i in range(m):
            a, b = off + i, off + (i + 1) % m
            F.append((a, b, n + b, n + a) if not flip else (a, n + a, n + b, b))
        off += m
    P.add((V, F), 0, False)
    lw, lh = 0.092, 0.046; lx, lz = 0.0125, 0.0; y = -T / 2 - 0.0004
    LV = [Vector((lx - lw / 2, y, lz - lh / 2)), Vector((lx + lw / 2, y, lz - lh / 2)), Vector((lx + lw / 2, y, lz + lh / 2)), Vector((lx - lw / 2, y, lz + lh / 2))]
    P.add((LV, [(0, 3, 2, 1)]), 1, False, uv=[(0, 0), (1, 0), (1, 1), (0, 1)])
    P.add(tube([Vector((-0.047, 0.0, 0.015 + 0.0035 * math.cos(a) - 0.021 + 0.021 * 0)) for a in [0]] if False else
             [Vector((-0.047 + 0.009 * math.sin(2 * math.pi * i / 12), 0.0075 * math.cos(2 * math.pi * i / 12), 0.015 + 0.024 + 0.026 * math.sin(2 * math.pi * i / 12) - 0.0)) for i in range(12)], 0.0019, 4, closed=True, up=Vector((1, 0, 0))), 2)
    P.add(tube([Vector((-0.047, 0.0, 0.0605)), Vector((-0.043, 0.001, 0.071)), Vector((-0.046, 0.0, 0.078))], 0.0016, 4), 2)    # twine tail
    ob = P.build(name, [wood, paper, twine]); return [ob], P

# ------------------------------------------------------------------ porcelain Santa doll (25 cm, static)
def santa_doll():
    por = material('doll_porcelain', '#f1ece4', 0.12); face = material('doll_face', '#f1ece4', 0.1, image=os.path.join(ASSETS, 'doll_face.png')); hair = material('doll_hair', '#3a2416', 0.5)
    red = material('doll_wool', '#8e1c22', 0.92); fur = material('doll_fur', '#ece6da', 1.0); black = material('doll_boot', '#161212', 0.3); green = material('doll_glove', '#3f5f34', 0.95)
    P = PM(); R = 0.033; hz = 0.21
    # head: Emily's face shape (same sculpt), planar-projected painted face
    hv, hf, _ = sculpt_head(R, dict(w=0.9, jaw=0.16, nose=0.12, socket=0.04, cheek=0.1), seg=24, rings=16)   # Emily's head parameters
    V = [Vector((v.x, v.y, v.z + hz)) for v in hv]; uv = []
    for v in hv:
        u = 0.5 + v.x / (1.9 * R); vv = 0.5 + (v.z - 0.02 * R) / (2.3 * R)
        if v.y > -0.05 * R: u = 0.0 if v.x < 0 else 1.0       # back of the head samples the plain porcelain edge strips
        uv.append((max(0.0, min(1.0, u)), max(0.0, min(1.0, vv))))
    P.add((V, hf), 1, True, uv=uv)
    P.add(tube([(0, 0, hz - 0.025), (0, 0, hz - 0.045)], [0.011, 0.011], 8), 0)
    # Emily's brown hair: cap with her hairline, so a fringe peeks out under the hood
    def hairline(x, y):
        fr = max(0.0, min(1.0, -(y - 0.05) / 0.95)); return -0.30 + 0.95 * fr ** 1.5 - 0.1 * abs(x) * fr
    cv, cf = sphere((0, R * 0.06, hz + R * 0.12), (R * 0.95, R * 1.06, R * 1.14), None, 20, 12)
    cf = [f for f in cf if (lambda c: c.z - hz > (hairline(c.x / R, c.y / R) - 0.25) * R)(sum((cv[i] for i in f), Vector()) / len(f))]
    cv = [Vector((v.x, v.y, max(v.z, hz + hairline(v.x / R, v.y / R) * R))) if v.z - hz < hairline(v.x / R, v.y / R) * R else v for v in cv]
    P.add((cv, cf), 6)
    # robe: ellipse sections, open hem and neck
    secs = [(0.028, 0.056, 0.046), (0.07, 0.047, 0.039), (0.11, 0.039, 0.032), (0.15, 0.037, 0.03), (0.175, 0.036, 0.027), (0.188, 0.024, 0.02), (0.194, 0.016, 0.015)]
    ringsr = [[Vector((rx * math.cos(2 * math.pi * k / 16), ry * math.sin(2 * math.pi * k / 16), z)) for k in range(16)] for z, rx, ry in secs]
    P.add(loft(ringsr), 2)
    def rp(z, dx=0.0, off=0.0):
        for a, b in zip(secs, secs[1:]):
            if a[0] <= z <= b[0]:
                t = (z - a[0]) / (b[0] - a[0]); rx = a[1] + (b[1] - a[1]) * t; ry = a[2] + (b[2] - a[2]) * t; return Vector((dx, -(ry + off) * math.sqrt(max(0, 1 - (dx / rx) ** 2)), z))
    P.add(tube([Vector((0.056 * math.cos(2 * math.pi * i / 20), 0.046 * math.sin(2 * math.pi * i / 20), 0.03)) for i in range(20)], 0.0055, 5, closed=True, up=Vector((0, 0, 1))), 3)   # hem fur
    P.add(tube([rp(z, 0, 0.002) for z in (0.03, 0.08, 0.13, 0.175)], 0.0042, 5, caps=(False, False)), 3)                        # front fur strip
    P.add(tube([Vector((0.0355 * math.cos(2 * math.pi * i / 20), 0.0315 * math.sin(2 * math.pi * i / 20) * 0.85, 0.12)) for i in range(20)], 0.0028, 5, closed=True, up=Vector((0, 0, 1))), 4)   # belt
    P.add(tube([Vector((0.02 * math.cos(2 * math.pi * i / 14), 0.019 * math.sin(2 * math.pi * i / 14), 0.19)) for i in range(14)], 0.006, 5, closed=True, up=Vector((0, 0, 1))), 3)   # collar fur
    # hood: back half shell, fur rim, drooping tip
    hs = sphere((0, 0.006, hz + 0.004), (R * 1.28, R * 1.32, R * 1.34), None, 14, 10); hc = hs[0]
    keep = [f for f in hs[1] if sum((hc[i] for i in f), Vector()).y / len(f) > -0.003 and sum((hc[i] for i in f), Vector()).z / len(f) > hz - 0.026]
    P.add((hc, keep), 2)
    P.add(tube([Vector((0.0345 * math.cos(math.radians(a)), -0.0035, hz + 0.004 + 0.036 * math.sin(math.radians(a)))) for a in range(-25, 206, 20)], 0.0046, 6), 3)
    P.add(tube([(0, 0.02, hz + 0.036), (0, 0.04, hz + 0.036), (0, 0.055, hz + 0.02), (0, 0.058, hz + 0.004)], [0.011, 0.009, 0.007, 0.005], 6), 2)
    P.add(sphere((0, 0.058, hz - 0.002), (0.0065, 0.0065, 0.0065), None, 8, 6), 3)
    # arms: stiff A-pose, wool sleeves, fur cuffs, green knitted gloves, porcelain fingertips
    for s in (-1, 1):
        sh = Vector((s * 0.034, 0, 0.172)); el = Vector((s * 0.053, -0.004, 0.14)); wr = Vector((s * 0.066, -0.01, 0.112)); d = (wr - el).normalized()
        P.add(tube([sh, el, wr], [0.0115, 0.0098, 0.0085], 8), 2)
        P.add(tube(ring_pts(wr - d * 0.002, d, 0.0092, 10), 0.0034, 5, closed=True, up=d), 3)
        pc = wr + d * 0.011; bx = d.cross(Vector((0, 1, 0))).normalized(); by = bx.cross(d).normalized()
        P.add(sphere(pc, (0.0088, 0.0066, 0.0125), Matrix(((bx.x, by.x, d.x), (bx.y, by.y, d.y), (bx.z, by.z, d.z))), 8, 6), 5)
        for k in (-1, 0, 1):
            fb = pc + d * 0.01 + bx * (k * 0.0034); P.add(tube([fb, fb + d * 0.0125], [0.0029, 0.0023], 5), 0)
        P.add(sphere(pc + bx * (-s * 0.0075) + d * 0.004 + by * 0.0, (0.0035, 0.0035, 0.0055), None, 6, 5), 5)   # thumb
    for s in (-1, 1):   # boots
        P.add(tube([(s * 0.017, 0.004, 0.046), (s * 0.017, 0.004, 0.02), (s * 0.017, -0.004, 0.011), (s * 0.017, -0.022, 0.0085)], [0.0125, 0.0135, 0.0125, 0.011], 8, aspect=(1, 1)), 4)
        P.add(box((s * 0.017, -0.006, 0.003), (0.027, 0.056, 0.006), 0.002), 4, False)
    ob = P.build('santa_doll', [por, face, red, fur, black, green, hair]); return [ob], P

# ------------------------------------------------------------------ check renders
def shoot_props(ob, name, size, centre, shots=SHOTS, views=None):
    preview_colors(ob); sc = bpy.context.scene; os.makedirs(shots, exist_ok=True)
    sc.render.engine = 'BLENDER_WORKBENCH'; sc.render.resolution_x = 400; sc.render.resolution_y = 400
    sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'TEXTURE'; sh.show_cavity = False
    w = sc.world or bpy.data.worlds.new('w'); sc.world = w; w.color = (0.55, 0.57, 0.6)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); cam.data.type = 'ORTHO'; cam.data.ortho_scale = size * 1.25; sc.camera = cam
    c = Vector(centre)
    for tag, loc in (views or (('front', Vector((0, -3, 0))), ('q', Vector((1.6, -2.2, 1.3))))):
        cam.location = c + loc; cam.rotation_euler = (c - cam.location).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = os.path.join(shots, '%s_%s.png' % (name, tag)); bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam, do_unlink=True)

def main():
    jobs = [('toy_camera', lambda: toy_camera(), 'toy_camera.glb', 0.13, (0, 0, 0.01), 1500),
            ('chimney_tag_28', lambda: chimney_tag('tag_28.png', 'chimney_tag_28'), 'chimney_tag_28.glb', 0.13, (0, 0, 0.02), 300),
            ('chimney_tag_9', lambda: chimney_tag('tag_9.png', 'chimney_tag_9'), 'chimney_tag_9.glb', 0.13, (0, 0, 0.02), 300),
            ('santa_doll', lambda: santa_doll(), 'santa_doll.glb', 0.27, (0, 0, 0.125), 3000)]
    for name, fn, fname, size, centre, budget in jobs:
        clean(); objs, P = fn(); path = export(objs, fname); st = glb_stats(path)
        zs = [v.z for v in P.V]; ys = [v.y for v in P.V]; xs = [v.x for v in P.V]
        print('PROP', name, st, 'bbox cm', round((max(xs) - min(xs)) * 100, 1), round((max(ys) - min(ys)) * 100, 1), round((max(zs) - min(zs)) * 100, 1), 'OK' if st['tris'] <= budget else 'OVER BUDGET %d' % budget)
        if RENDER:
            shoot_props(objs[0], name, size, centre)
            if name == 'toy_camera': shoot_props(objs[0], name + '_left', size, centre, views=(('q', Vector((-1.6, -2.2, 1.3))),))
            if name == 'santa_doll': shoot_props(objs[0], name + '_face', 0.085, (0, 0, 0.21), views=(('front', Vector((0, -3, 0))),))

if __name__ == '__main__':
    main()
