# Headless Blender script: builds the game's custom props and exports each as GLB.
# Blender is Z-up with the front facing -Y; the glTF exporter turns that into Y-up with the front facing +Z.
import bpy, bmesh, math, random, os, sys
from mathutils import Vector, Euler

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '/tmp/out'
os.makedirs(OUT, exist_ok=True)
random.seed(7)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

MATS = {}
def mat(name, col, rough=0.6, metal=0.0, emit=None, strength=3.0, img=None):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = strength
    if img:
        t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(img)
        m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
    MATS[name] = m; return m

def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)

def finish(o, m, smooth=True, bevel=0.0, segs=2, sub=0):
    o.data.materials.append(m)
    if bevel:
        b = o.modifiers.new('bev', 'BEVEL'); b.width = bevel; b.segments = segs; b.limit_method = 'ANGLE'
    if sub:
        s = o.modifiers.new('sub', 'SUBSURF'); s.levels = sub; s.render_levels = sub
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
    return o

def box(name, size, loc, m, bevel=0.006, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    return finish(o, m, smooth=False, bevel=bevel)

def cyl(name, r, depth, loc, m, rot=(0, 0, 0), verts=16, r2=None, smooth=True):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name
    return finish(o, m, smooth=smooth)

def sphere(name, r, loc, m, scale=(1, 1, 1), rot=(0, 0, 0), seg=20, rings=12):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=r, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    return finish(o, m)

def torus(name, R, r, loc, m, rot=(0, 0, 0), maj=32, mn=8, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=maj, minor_segments=mn, location=loc, rotation=rot)
    o = bpy.context.object; o.name = name; o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    return finish(o, m)

def lathe(name, prof, m, seg=32, loc=(0, 0, 0), sx=1.0, sy=1.0):
    """Revolve a (radius, z) profile around Z."""
    me = bpy.data.meshes.new(name); bm = bmesh.new(); rings = []
    for (r, z) in prof:
        ring = []
        for i in range(seg):
            a = 2 * math.pi * i / seg
            ring.append(bm.verts.new((r * math.cos(a) * sx, r * math.sin(a) * sy, z)))
        rings.append(ring)
    for k in range(len(rings) - 1):
        for i in range(seg):
            j = (i + 1) % seg
            bm.faces.new((rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]))
    bm.normal_update(); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o.location = loc
    bpy.context.view_layer.objects.active = o
    return finish(o, m)

def tube(name, pts, r, m, res=8, closed=False):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 3; cu.use_fill_caps = True
    sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts): sp.points[i].co = (*p, 1)
    sp.use_cyclic_u = closed
    o = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.object
    return finish(o, m)

def boolean_sub(target, cutter):
    mod = target.modifiers.new('bool', 'BOOLEAN'); mod.operation = 'DIFFERENCE'; mod.object = cutter; mod.solver = 'EXACT'
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.modifier_apply(modifier='bool')
    bpy.data.objects.remove(cutter, do_unlink=True)

def empty(name, loc, parent=None):
    e = bpy.data.objects.new(name, None); e.location = loc; bpy.context.collection.objects.link(e)
    if parent: e.parent = parent
    return e

def parent_all(root, objs):
    for o in objs:
        if o is root or o.parent: continue
        o.parent = root

def export(name):
    root = bpy.data.objects.get(name) or empty(name, (0, 0, 0))
    parent_all(root, list(bpy.context.scene.objects))
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + '.glb'), export_format='GLB', use_selection=True, export_apply=True, export_yup=True)
    print('exported', name)

# ---------------------------------------------------------------- fireplace
def fireplace():
    reset(); MATS.clear()
    marble = mat('marble', srgb('#e6e0d4'), 0.28); iron = mat('iron', srgb('#1c1b1a'), 0.5, 0.6); brass = mat('brass', srgb('#b08a3c'), 0.3, 1.0)
    tile = mat('tile', srgb('#2e5a48'), 0.2); brick = mat('firebrick', srgb('#3a1f16'), 0.95); slate = mat('slate', srgb('#2a2826'), 0.6)
    box('hearth', (1.95, 0.6, 0.05), (0, -0.2, 0.025), slate, 0.01)
    for s in (-1, 1):
        x = s * 0.79
        box('plinth', (0.28, 0.26, 0.12), (x, -0.06, 0.11), marble, 0.012)
        box('pilaster', (0.22, 0.2, 0.9), (x, -0.06, 0.62), marble, 0.01)
        for k in (-1, 0, 1): box('flute', (0.022, 0.012, 0.74), (x + k * 0.06, -0.166, 0.62), slate, 0.002)
        box('capital', (0.27, 0.24, 0.08), (x, -0.07, 1.11), marble, 0.012)
        cyl('scroll', 0.045, 0.2, (x, -0.13, 1.05), marble, rot=(math.pi / 2, 0, 0), verts=14)
    box('frieze', (1.36, 0.14, 0.2), (0, -0.05, 1.05), marble, 0.008)
    box('tablet', (0.34, 0.02, 0.13), (0, -0.13, 1.05), marble, 0.006)
    for s in (-1, 1): cyl('rosette', 0.035, 0.02, (s * 0.42, -0.125, 1.05), marble, rot=(math.pi / 2, 0, 0), verts=12)
    box('ogee', (1.84, 0.27, 0.035), (0, -0.07, 1.165), marble, 0.015)
    box('shelf', (1.95, 0.32, 0.05), (0, -0.08, 1.205), marble, 0.01)
    plate = box('insert', (1.32, 0.05, 0.92), (0, 0.0, 0.51), iron, 0.004)
    cut = box('cut', (0.62, 0.3, 0.52), (0, 0.0, 0.31), iron, 0)
    boolean_sub(plate, cut)
    arch = cyl('archcut', 0.31, 0.3, (0, 0.0, 0.56), iron, rot=(math.pi / 2, 0, 0), verts=24)
    boolean_sub(plate, arch)
    box('archrim', (0.7, 0.03, 0.04), (0, -0.04, 0.88), brass, 0.005)
    for s in (-1, 1): box('tiles', (0.13, 0.012, 0.78), (s * 0.48, -0.03, 0.47), tile, 0.003)
    box('fireback', (0.62, 0.05, 0.62), (0, 0.18, 0.36), brick, 0.0)
    for s in (-1, 1): box('cheek', (0.05, 0.22, 0.62), (s * 0.3, 0.08, 0.36), brick, 0.0)
    for k in range(5): cyl('bar', 0.011, 0.5, (0, -0.07, 0.17 + k * 0.045), iron, rot=(0, math.pi / 2, 0), verts=8)
    for s in (-1, 1): cyl('firedog', 0.02, 0.2, (s * 0.24, -0.1, 0.1), brass, verts=10)
    # curved brass fender
    pts = [(math.sin(a) * 0.86, -0.42 - math.cos(a) * 0.06 + 0.06, 0.07) for a in [i / 20 * math.pi - math.pi / 2 for i in range(21)]]
    tube('fender', pts, 0.012, brass)
    pts2 = [(p[0], p[1], 0.015) for p in pts]; tube('fenderbase', pts2, 0.018, brass)
    export('fireplace')

# ---------------------------------------------------------------- christmas tree
def tree():
    reset(); MATS.clear()
    g1 = mat('needles', srgb('#1d3a24'), 0.85); g2 = mat('needles2', srgb('#27482e'), 0.85); bark = mat('bark', srgb('#3a2616'), 0.9)
    tub = mat('tub', srgb('#5a3a22'), 0.7); hoop = mat('hoop', srgb('#2a2a2a'), 0.5, 0.7); cloth = mat('cloth', srgb('#7a1a1a'), 0.9)
    wax = mat('wax', srgb('#ece2c8'), 0.6); clip = mat('clip', srgb('#c09a4a'), 0.3, 1.0)
    flame = mat('flame', srgb('#ffcf70'), 0.5, 0, emit=srgb('#ffc060'), strength=6)
    lathe('tub', [(0.22, 0.0), (0.25, 0.02), (0.27, 0.28), (0.29, 0.3), (0.0, 0.3)], tub, seg=24)
    for z in (0.06, 0.24): torus('hoop', 0.255 + z * 0.06, 0.008, (0, 0, z), hoop, maj=32, mn=6)
    lathe('skirt', [(0.27, 0.27), (0.34, 0.2), (0.0, 0.31)], cloth, seg=20)
    cyl('trunk', 0.045, 1.85, (0, 0, 1.1), bark, verts=10, r2=0.015)
    tips = []
    tiers = 10
    for t in range(tiers):
        z = 0.42 + t * 0.165; R = 0.86 * (1 - t / (tiers + 0.6)) + 0.06
        for layer in range(2):
            n = 13; rot = layer * math.pi / n + t * 0.4; Rl = R * (1 - layer * 0.1); zl = z + layer * 0.07
            me = bpy.data.meshes.new('tier'); bm = bmesh.new()
            top = bm.verts.new((0, 0, zl + 0.34)); ring = []
            for i in range(n * 2):
                a = rot + i * math.pi / n; r = Rl * (1.0 if i % 2 == 0 else 0.72) * (1 + random.uniform(-0.06, 0.06))
                droop = -0.07 if i % 2 == 0 else -0.02
                v = bm.verts.new((r * math.cos(a), r * math.sin(a), zl + droop + random.uniform(-0.02, 0.02))); ring.append(v)
                if i % 2 == 0 and layer == 0: tips.append((r * math.cos(a), r * math.sin(a), zl + droop))
            under = bm.verts.new((0, 0, zl + 0.08))
            for i in range(len(ring)):
                j = (i + 1) % len(ring)
                bm.faces.new((top, ring[i], ring[j])); bm.faces.new((under, ring[j], ring[i]))
            bm.normal_update(); bm.to_mesh(me); bm.free()
            o = bpy.data.objects.new('tier', me); bpy.context.collection.objects.link(o)
            finish(o, g1 if layer == 0 else g2, smooth=True)
    # candles on the tips, glass baubles between
    random.shuffle(tips)
    for i, (x, y, z) in enumerate(tips[:22]):
        k = 0.86
        cx, cy, cz = x * k, y * k, z + 0.04
        cyl('candle', 0.009, 0.07, (cx, cy, cz + 0.035), wax, verts=8)
        cyl('holder', 0.014, 0.012, (cx, cy, cz), clip, verts=8)
        cyl('flame', 0.007, 0.025, (cx, cy, cz + 0.085), flame, verts=6, r2=0.0)
    cols = [mat('red', srgb('#8a1c1c'), 0.25, 0.4), mat('gold', srgb('#c9a24a'), 0.2, 1.0), mat('silver', srgb('#b8bcc0'), 0.15, 1.0)]
    for i, (x, y, z) in enumerate(tips[22:50]):
        k = 0.78; sphere('bauble', 0.032, (x * k, y * k, z - 0.06), cols[i % 3], seg=12, rings=8)
    # tinsel garland: a spiral of gold beads
    pts = []
    for i in range(160):
        a = i * 0.27; zz = 0.5 + i * 0.0105; rr = 0.86 * (1 - (zz - 0.42) / (0.165 * (tiers + 0.6))) * 0.95 + 0.05
        pts.append((rr * math.cos(a), rr * math.sin(a), zz))
    tube('garland', pts, 0.004, mat('tinsel', srgb('#7a5e2a'), 0.55, 0.5))
    # star
    me = bpy.data.meshes.new('star'); bm = bmesh.new(); zc = 0.42 + tiers * 0.165 + 0.34
    c0 = bm.verts.new((0, -0.012, zc)); c1 = bm.verts.new((0, 0.012, zc)); ring = []
    for i in range(10):
        a = math.pi / 2 + i * math.pi / 5; r = 0.09 if i % 2 == 0 else 0.038
        ring.append(bm.verts.new((r * math.cos(a), 0, zc + r * math.sin(a))))
    for i in range(10):
        j = (i + 1) % 10; bm.faces.new((c0, ring[i], ring[j])); bm.faces.new((c1, ring[j], ring[i]))
    bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('star', me); bpy.context.collection.objects.link(o); finish(o, clip, smooth=False)
    export('tree')

# ---------------------------------------------------------------- kitchen range
def kitchen_range():
    reset(); MATS.clear()
    iron = mat('iron', srgb('#1b1b1c'), 0.55, 0.55); polish = mat('steel', srgb('#6a6a6c'), 0.3, 1.0); brass = mat('brass', srgb('#b08a3c'), 0.3, 1.0)
    tile = mat('tile', srgb('#d8d0bc'), 0.25); ember = mat('ember', srgb('#ff6a20'), 0.6, 0, emit=srgb('#ff5a10'), strength=4)
    wood = mat('wood', srgb('#4a3020'), 0.8); plate = mat('plate', srgb('#e8e4dc'), 0.3); copper = mat('copper', srgb('#a85a30'), 0.3, 1.0)
    box('plinth', (1.44, 0.52, 0.06), (0, 0, 0.03), iron, 0.006)
    box('body', (1.4, 0.5, 0.8), (0, 0, 0.46), iron, 0.008)
    box('hob', (1.48, 0.58, 0.05), (0, -0.01, 0.885), polish, 0.006)
    for x in (-0.45, -0.18, 0.18, 0.45): cyl('lid', 0.1, 0.012, (x, -0.02, 0.915), iron, verts=20); cyl('knob', 0.015, 0.02, (x, -0.02, 0.93), brass, verts=8)
    # central fire behind bars, ash pan
    box('fireframe', (0.46, 0.04, 0.4), (0, -0.25, 0.5), polish, 0.006)
    box('glow', (0.38, 0.03, 0.22), (0, -0.23, 0.44), ember, 0)
    for k in range(7): cyl('bar', 0.01, 0.34, (-0.18 + k * 0.06, -0.28, 0.5), iron, verts=8)
    box('ashpan', (0.42, 0.04, 0.1), (0, -0.26, 0.13), polish, 0.004)
    for s in (-1, 1):
        box('ovendoor', (0.4, 0.04, 0.46), (s * 0.45, -0.26, 0.47), iron, 0.01)
        box('ovenpanel', (0.3, 0.02, 0.34), (s * 0.45, -0.285, 0.47), iron, 0.012)
        cyl('handle', 0.012, 0.18, (s * 0.45, -0.31, 0.62), brass, rot=(0, math.pi / 2, 0), verts=8)
        cyl('vent', 0.03, 0.01, (s * 0.45, -0.3, 0.36), polish, rot=(math.pi / 2, 0, 0), verts=12)
    tube('rail', [(-0.72, -0.33, 0.8), (0.72, -0.33, 0.8)], 0.012, brass)
    for s in (-1, 1): box('railbracket', (0.02, 0.08, 0.02), (s * 0.7, -0.29, 0.8), brass, 0)
    # tiled back and canopy, flue, plate rack, kettle
    box('back', (1.6, 0.06, 1.25), (0, 0.27, 1.5), tile, 0.004)
    box('canopy', (1.56, 0.4, 0.12), (0, 0.1, 2.0), iron, 0.01)
    cyl('flue', 0.08, 0.5, (0, 0.15, 1.3), iron, verts=16)
    box('rack', (1.5, 0.22, 0.03), (0, 0.15, 1.62), wood, 0.004)
    for i in range(7): cyl('plate', 0.09, 0.01, (-0.6 + i * 0.2, 0.18, 1.72), plate, rot=(math.pi / 2 - 0.25, 0, 0), verts=20)
    k = lathe('kettle', [(0.0, 0.0), (0.1, 0.0), (0.12, 0.05), (0.1, 0.13), (0.04, 0.17), (0.02, 0.19), (0.0, 0.19)], copper, seg=20, loc=(0.32, -0.02, 0.915))
    tube('spout', [(0.42, -0.02, 0.97), (0.5, -0.02, 1.03)], 0.012, copper)
    tube('khandle', [(0.24, -0.02, 1.06), (0.32, -0.02, 1.15), (0.4, -0.02, 1.06)], 0.008, copper)
    export('range')

# ---------------------------------------------------------------- rocking horse
def rocking_horse():
    reset(); MATS.clear()
    from PIL import Image, ImageDraw
    img = Image.new('RGB', (256, 128), (196, 196, 190)); d = ImageDraw.Draw(img)
    for _ in range(140):
        x, y, r = random.randint(0, 255), random.randint(0, 127), random.randint(3, 9)
        d.ellipse((x - r, y - r, x + r, y + r), fill=(150, 150, 146))
    for x in range(256): pass
    p = os.path.join(OUT, '_dapple.png'); img.save(p)
    dapple = mat('dapple', (1, 1, 1), 0.45, img=p)
    dark = mat('darkhair', srgb('#2a2018'), 0.8); red = mat('saddle', srgb('#7a1a1a'), 0.5); gold = mat('gold', srgb('#c09a4a'), 0.3, 1.0)
    wood = mat('rockerwood', srgb('#6a3a20'), 0.5); hoof = mat('hoof', srgb('#151515'), 0.4); eye = mat('eye', srgb('#0a0a0a'), 0.1)
    # bow rockers
    Rr = 1.6
    for s in (-1, 1):
        me = bpy.data.meshes.new('rocker'); bm = bmesh.new(); top, bot = [], []
        for i in range(25):
            x = -0.62 + i * 1.24 / 24; z = Rr - math.sqrt(Rr * Rr - x * x)
            for k, (zz, lst) in enumerate([(z + 0.06, top), (z, bot)]):
                lst.append((bm.verts.new((x, s * 0.2 - 0.02, zz)), bm.verts.new((x, s * 0.2 + 0.02, zz))))
        for i in range(24):
            a, b, c, d_ = top[i], top[i + 1], bot[i], bot[i + 1]
            bm.faces.new((a[0], b[0], b[1], a[1])); bm.faces.new((c[1], d_[1], d_[0], c[0]))
            bm.faces.new((a[0], c[0], d_[0], b[0])); bm.faces.new((b[1], d_[1], c[1], a[1]))
        bm.normal_update(); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('rocker', me); bpy.context.collection.objects.link(o); finish(o, wood, smooth=False)
    for x in (-0.42, 0.0, 0.42): box('slat', (0.05, 0.44, 0.03), (x, 0, Rr - math.sqrt(Rr * Rr - x * x) + 0.075), wood, 0.004)
    # body, neck, head
    sphere('body', 1.0, (0, 0, 0.62), dapple, scale=(0.36, 0.15, 0.16), seg=24, rings=14)
    cyl('neck', 0.1, 0.36, (0.3, 0, 0.78), dapple, rot=(0, math.radians(40), 0), verts=16, r2=0.07)
    sphere('horsehead', 1.0, (0.47, 0, 0.93), dapple, scale=(0.17, 0.065, 0.075), rot=(0, math.radians(28), 0), seg=20, rings=12)
    sphere('muzzle', 1.0, (0.6, 0, 0.86), mat('muzzle', srgb('#6a6a66'), 0.5), scale=(0.06, 0.055, 0.05), seg=14, rings=8)
    for s in (-1, 1):
        cyl('ear', 0.022, 0.07, (0.4, s * 0.035, 1.02), dapple, rot=(0, math.radians(-15), 0), verts=8, r2=0.0)
        sphere('eye', 0.013, (0.51, s * 0.058, 0.95), eye, seg=8, rings=6)
        torus('stirrup', 0.03, 0.005, (0.0, s * 0.17, 0.45), gold, rot=(math.pi / 2, 0, 0), maj=12, mn=4)
        tube('leather', [(0.0, s * 0.155, 0.76), (0.0, s * 0.17, 0.48)], 0.005, red)
    torus('bridle', 0.06, 0.006, (0.58, 0, 0.87), red, rot=(0, math.radians(70), 0), maj=16, mn=4)
    tube('reins', [(0.56, 0.06, 0.88), (0.25, 0.08, 0.82), (0.1, 0, 0.8)], 0.004, red)
    # legs splayed to the rockers
    for sx in (-1, 1):
        for sy in (-1, 1):
            x0, y0, z0 = sx * 0.22, sy * 0.08, 0.56; x1, y1 = sx * 0.4, sy * 0.2; z1 = Rr - math.sqrt(Rr * Rr - x1 * x1) + 0.09
            tube('leg', [(x0, y0, z0), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2 + 0.02), (x1, y1, z1 + 0.04)], 0.028, dapple)
            cyl('hoof', 0.03, 0.04, (x1, y1, z1 + 0.02), hoof, verts=10)
    # mane and tail
    for i in range(10):
        t = i / 9; x = 0.24 + t * 0.18; z = 0.82 + t * 0.15
        cyl('mane', 0.018, 0.12, (x - 0.03, 0, z + 0.02), dark, rot=(0, math.radians(-60 + random.uniform(-10, 10)), 0), verts=6, r2=0.0)
    for i in range(7): cyl('tail', 0.02, 0.32, (-0.42, random.uniform(-0.03, 0.03), 0.55), dark, rot=(0, math.radians(-25 + random.uniform(-12, 12)), 0), verts=6, r2=0.003)
    box('saddle', (0.2, 0.22, 0.04), (0.0, 0, 0.78), red, 0.02)
    box('cloth', (0.28, 0.33, 0.01), (0.0, 0, 0.765), mat('cloth', srgb('#3a1a3a'), 0.8), 0.003)
    export('rockinghorse')

# ---------------------------------------------------------------- apprentice Father Christmas (for the photograph)
def santa():
    reset(); MATS.clear()
    robe = mat('robe', srgb('#9a2222'), 0.85); fur = mat('fur', srgb('#ece6da'), 1.0); leather = mat('leather', srgb('#3a2414'), 0.6)
    brass = mat('brass', srgb('#c09a4a'), 0.3, 1.0); sack = mat('sack', srgb('#6a5236'), 0.95); beard = mat('beard', srgb('#e8e4dc'), 1.0)
    lathe('robe', [(0.0, 0.0), (0.36, 0.0), (0.35, 0.08), (0.3, 0.5), (0.25, 0.95), (0.22, 1.2), (0.2, 1.33), (0.13, 1.42), (0.0, 1.43)], robe, seg=28)
    torus('hem', 0.355, 0.045, (0, 0, 0.04), fur, maj=40, mn=8)
    box('placket', (0.09, 0.04, 1.3), (0, -0.27, 0.68), fur, 0.02, rot=(math.radians(-5), 0, 0))
    torus('belt', 0.255, 0.028, (0, 0, 0.9), leather, maj=32, mn=6)
    box('buckle', (0.08, 0.02, 0.07), (0, -0.28, 0.9), brass, 0.004)
    lathe('cape', [(0.0, 1.48), (0.17, 1.45), (0.27, 1.3), (0.32, 1.15), (0.0, 1.16)], robe, seg=28)
    # startled arms: raised, palms out
    for s in (-1, 1):
        tube('arm', [(s * 0.22, 0, 1.3), (s * 0.36, -0.06, 1.15), (s * 0.4, -0.16, 1.3)], 0.065, robe)
        torus('cuff', 0.065, 0.025, (s * 0.4, -0.17, 1.33), fur, rot=(math.radians(70), 0, 0), maj=16, mn=6)
        sphere('mitten', 0.055, (s * 0.41, -0.2, 1.41), leather, scale=(0.9, 0.6, 1.2))
    # hood with a drooping tip and pompom; the face sphere is added in the game at the "head" node
    head = empty('head', (0, 0, 1.6))
    hood = sphere('hood', 0.19, (0, 0.04, 0.02), robe, scale=(1, 1.05, 1.05), seg=24, rings=14)
    cut = box('hoodcut', (0.5, 0.3, 0.42), (0, -0.2, -0.02), robe, 0); boolean_sub(hood, cut); hood.parent = head
    tip = tube('hoodtip', [(0, 0.08, 1.76), (0, 0.16, 1.82), (0, 0.27, 1.78), (0, 0.33, 1.68)], 0.05, robe); tip.parent = head; tip.location = (0, 0, -1.6)
    pom = sphere('pompom', 0.05, (0, 0.33, 0.06), fur); pom.parent = head
    b = sphere('beard', 1.0, (0, -0.1, -0.1), beard, scale=(0.13, 0.08, 0.15), seg=16, rings=10); b.parent = head
    torus('hoodfur', 0.17, 0.03, (0, -0.05, 0.0), fur, rot=(math.radians(80), 0, 0), maj=24, mn=6).parent = head
    lathe('sack', [(0.0, 0.0), (0.18, 0.04), (0.22, 0.25), (0.15, 0.45), (0.06, 0.52), (0.0, 0.53)], sack, seg=18, loc=(0.18, 0.28, 0.75))
    export('santa')

# ---------------------------------------------------------------- Emily: a porcelain-doll girl in a lace nightgown
def emily():
    reset(); MATS.clear()
    gown = mat('gown', srgb('#e6dfd0'), 0.8); lace = mat('lace', srgb('#f2ede2'), 0.9); skin = mat('porcelain', srgb('#efe4d6'), 0.25)
    hair = mat('hair', srgb('#3a2416'), 0.55); ribbon = mat('ribbon', srgb('#8e1c22'), 0.4)
    lathe('gown', [(0.0, 0.0), (0.27, 0.0), (0.285, 0.03), (0.26, 0.12), (0.21, 0.4), (0.16, 0.64), (0.135, 0.76), (0.13, 0.84), (0.0, 0.85)], gown, seg=32)
    # ruffled hem and lace collar
    for z, R, amp, n in [(0.02, 0.285, 0.016, 14), (0.13, 0.262, 0.012, 14)]:
        pts = [((R + amp * math.sin(n * a)) * math.cos(a), (R + amp * math.sin(n * a)) * math.sin(a), z + 0.008 * math.cos(n * a)) for a in [i / 96 * 2 * math.pi for i in range(96)]]
        tube('ruffle', pts, 0.014, lace, closed=True)
    pts = [((0.11 + 0.01 * math.sin(10 * a)) * math.cos(a), (0.11 + 0.01 * math.sin(10 * a)) * math.sin(a), 0.84) for a in [i / 60 * 2 * math.pi for i in range(60)]]
    tube('collar', pts, 0.016, lace, closed=True)
    for k in range(4): sphere('button', 0.008, (0, -0.15 + k * 0.003, 0.72 - k * 0.07), lace, seg=8, rings=6)
    # arms on their own pivots so the game can swing them
    for s, nm in ((-1, 'armL'), (1, 'armR')):
        piv = empty(nm, (s * 0.15, 0, 0.8))
        sl = sphere('sleeve', 0.075, (0, 0, 0), gown, scale=(1, 1, 1.1)); sl.parent = piv
        a = tube('arm', [(s * 0.15, 0, 0.78), (s * 0.165, -0.01, 0.62), (s * 0.17, -0.02, 0.48)], 0.026, skin); a.parent = piv; a.location = (-s * 0.15, 0, -0.8)
        c = torus('cuffl', 0.03, 0.01, (s * 0.02, -0.01, -0.17), lace, maj=12, mn=4); c.parent = piv
        h = sphere('hand', 0.03, (s * 0.02, -0.02, -0.34), skin, scale=(0.8, 0.6, 1.1)); h.parent = piv
    # head node: the game puts the painted porcelain face here; hair and ribbon ride with it
    head = empty('head', (0, 0, 0.99))
    cap = sphere('haircap', 0.188, (0, 0.025, 0.02), hair, seg=24, rings=16)
    cut = box('facecut', (0.42, 0.25, 0.26), (0, -0.16, -0.06), hair, 0)
    boolean_sub(cap, cut); cap.parent = head
    fr = sphere('fringe', 1.0, (0, -0.115, 0.105), hair, scale=(0.15, 0.06, 0.055)); fr.parent = head
    for k in range(7):
        a = math.pi * (0.15 + k * 0.7 / 6) ; x, y = 0.17 * math.cos(a + math.pi), 0.12 * math.sin(a) + 0.03
        pts = [(x + 0.028 * math.cos(t * 2.4), y + 0.028 * math.sin(t * 2.4), -0.02 - t * 0.03) for t in range(9)]
        rl = tube('ringlet', pts, 0.016, hair); rl.parent = head
    for s in (-1, 1):
        lp = torus('bowloop', 0.05, 0.016, (s * 0.06, 0.08, 0.17), ribbon, rot=(0, math.radians(s * 70), 0), maj=16, mn=6, scale=(1, 0.6, 1)); lp.parent = head
    kn = sphere('bowknot', 0.025, (0, 0.09, 0.17), ribbon); kn.parent = head
    export('emily')

if __name__ == "__main__":
  for f in (fireplace, tree, kitchen_range, rocking_horse, santa, emily):
      try: f()
      except Exception as e:
          import traceback; traceback.print_exc(); print('FAILED', f.__name__)
