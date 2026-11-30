# Headless Blender: detail props (WP-D). Furniture convention: width along X, depth along Y, front faces -Y, floor at z=0.
# run: python tools/blender_detail.py -- OUTDIR [name ...]
import bpy, bmesh, math, random, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blender_models import *   # helpers: mat, srgb, box, cyl, sphere, torus, lathe, tube, boolean_sub, empty, export, reset, MATS
import numpy as np
random.seed(11)
PI = math.pi

def W(name, hexc, rough=0.6, metal=0.0, emit=None, strength=3.0):
    return mat(name, srgb(hexc), rough, metal, emit=srgb(emit) if emit else None, strength=strength)

def finalize():
    """apply modifiers, then join meshes that share a material (fewer nodes)."""
    bpy.ops.object.select_all(action='DESELECT')
    meshes = [o for o in bpy.context.scene.objects if o.type in ('MESH', 'CURVE')]
    for o in meshes: o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.convert(target='MESH')
    groups = {}
    for o in bpy.context.scene.objects:
        if o.type == 'MESH' and o.parent is None and o.data.materials: groups.setdefault(o.data.materials[0].name, []).append(o)
    for k, os_ in groups.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in os_: o.select_set(True)
        bpy.context.view_layer.objects.active = os_[0]
        if len(os_) > 1: bpy.ops.object.join()

def uv_scale(o, su, sv):
    me = o.data
    if not me.uv_layers: return
    for d in me.uv_layers.active.data: d.uv = (d.uv[0] * su, d.uv[1] * sv)

def damask_img(path):
    n = 256; yy, xx = np.mgrid[0:n, 0:n] / n
    u = (xx * 4) % 1; v = (yy * 4) % 1
    d1 = np.abs(u - 0.5) + np.abs(v - 0.5)                      # diamond lattice
    lat = (np.abs(d1 - 0.42) < 0.03)
    # motif: small flower at the centre of each diamond
    r = np.hypot(u - 0.5, v - 0.5); a = np.arctan2(v - 0.5, u - 0.5)
    flower = r < 0.12 + 0.05 * np.cos(6 * a)
    weave = ((np.floor(xx * 128) + np.floor(yy * 128)) % 2) * 0.015
    base = np.array([0.80, 0.77, 0.69]); ink = np.array([0.68, 0.64, 0.55])
    m = (lat | flower).astype(float)[..., None]
    col = base * (1 - m) + ink * m - weave[..., None]
    img = bpy.data.images.new('damask', n, n)
    px = np.concatenate([col, np.ones((n, n, 1))], axis=2).astype(np.float32)
    img.pixels.foreach_set(px.ravel()); img.filepath_raw = path; img.file_format = 'PNG'; img.save()
    return path

def cloth_skirt(name, w, l, ztop, zbot, m, folds=7.0, amp=0.03, step=0.04):
    """hanging cloth skirt round a w x l rectangle (corners rounded), with soft folds; uv u=perimeter, v=drop."""
    pts = []; hw, hl, rc = w / 2, l / 2, 0.06
    def side(a, b, n):
        for i in range(n): t = i / n; pts.append(((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t), ((b[1] - a[1]) / max(abs(b[0] - a[0]) + abs(b[1] - a[1]), 1e-6), -(b[0] - a[0]) / max(abs(b[0] - a[0]) + abs(b[1] - a[1]), 1e-6))))
    nx, ny = int(w / step), int(l / step)
    side((-hw, -hl), (hw, -hl), nx); side((hw, -hl), (hw, hl), ny); side((hw, hl), (-hw, hl), nx); side((-hw, hl), (-hw, -hl), ny)
    # outward normals: front y- => (0,-1), right x+ => (1,0), back (0,1), left (-1,0)
    nrm = [(0, -1)] * nx + [(1, 0)] * ny + [(0, 1)] * nx + [(-1, 0)] * ny
    rows = 8; bm = bmesh.new(); uvl = bm.loops.layers.uv.verify(); grid = []; N = len(pts)
    per = 2 * (w + l)
    for r in range(rows + 1):
        t = r / rows; z = ztop + (zbot - ztop) * t; row = []
        for i, ((px, py), _) in enumerate(pts):
            nx_, ny_ = nrm[i]; s = i / N * per
            off = 0.012 + amp * t * (0.5 + 0.5 * math.sin(folds * 2 * PI * s / 1.0)) + 0.01 * math.sin(s * 23 + 1) * t
            row.append(bm.verts.new((px + nx_ * off, py + ny_ * off, z)))
        grid.append(row)
    for r in range(rows):
        for i in range(N):
            j = (i + 1) % N
            f = bm.faces.new((grid[r][i], grid[r][j], grid[r + 1][j], grid[r + 1][i]))
            for lp, (cu, cv) in zip(f.loops, [(i, r), (i + 1, r), (i + 1, r + 1), (i, r + 1)]): lp[uvl].uv = (cu / N * per * 1.0, cv / rows * (ztop - zbot) * 1.0)
    bm.normal_update(); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o
    o.data.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    return o

def knob(x, y, z, m, r=0.014, front=-1):
    sphere('knob', r, (x, y + front * r * 0.6, z), m, seg=8, rings=6)

# ---------------------------------------------------------------- D1
def diningtable():
    reset(); MATS.clear()
    wood = mat('mahog', srgb('#ffffff'), 0.45, img=wood_img('/tmp/mahog.png', (0.07, 0.03, 0.015), (0.2, 0.1, 0.05), 'mahog')); cm = mat('damask', srgb('#cfc6b0'), 0.9, img=damask_img('/tmp/damask.png'))
    top_w, top_l = 1.0, 2.4
    cube_uv([box('top', (top_w, top_l, 0.05), (0, 0, 0.755), wood, 0.0)], 0.5)
    for sx in (-1, 1):
        for sy in (-1, 1):
            lathe('leg', [(0, 0), (0.03, 0), (0.036, 0.04), (0.028, 0.08), (0.046, 0.2), (0.03, 0.31), (0.044, 0.43), (0.058, 0.55), (0.042, 0.66), (0.045, 0.73), (0, 0.73)], wood, seg=12, loc=(sx * 0.42, sy * 1.08, 0))
    ct = box('clothtop', (1.06, 2.46, 0.012), (0, 0, 0.786), cm, 0.004); uv_scale(ct, 1.06, 2.46)
    cloth_skirt('skirt', 1.06, 2.46, 0.786, 0.36, cm, folds=3.0, amp=0.035)
    finalize(); export('diningtable')

def kitchentable():
    reset(); MATS.clear()
    deal = mat('deal', srgb('#ffffff'), 0.85, img=wood_img('/tmp/deal.png', (0.38, 0.28, 0.16), (0.62, 0.5, 0.33), 'deal')); dark = W('deal_d', '#6a5538', 0.9); leg = W('legwood', '#5a4026', 0.8)
    crust = W('crust', '#9a5a22', 0.8); crumb = W('crumb', '#e0c690', 0.9); jug = W('jug', '#d8cfb8', 0.35); band = W('band', '#2c4a7a', 0.4)
    cube_uv([box('top', (1.4, 0.9, 0.05), (0, 0, 0.755), deal, 0.0)], 0.5)
    for k in range(1, 5): box('joint', (0.004, 0.9, 0.003), (-0.7 + k * 0.28, 0, 0.7815), dark, 0)
    box('apronF', (1.24, 0.03, 0.1), (0, -0.37, 0.67), leg, 0.004); box('apronB', (1.24, 0.03, 0.1), (0, 0.37, 0.67), leg, 0.004)
    box('apronL', (0.03, 0.72, 0.1), (-0.62, 0, 0.67), leg, 0.004); box('apronR', (0.03, 0.72, 0.1), (0.62, 0, 0.67), leg, 0.004)
    turned = [(0.0, 0.0), (0.028, 0.0), (0.034, 0.02), (0.026, 0.06), (0.03, 0.12), (0.036, 0.16), (0.03, 0.2), (0.026, 0.3), (0.03, 0.42), (0.027, 0.5), (0.034, 0.58), (0.037, 0.62), (0.032, 0.66), (0.034, 0.72), (0.034, 0.735), (0.0, 0.735)]
    for sx in (-1, 1):
        for sy in (-1, 1): lathe('leg', turned, leg, seg=14, loc=(sx * 0.6, sy * 0.38, 0.0))
    box('stretch', (1.2, 0.04, 0.04), (0, 0, 0.16), leg, 0.004)
    for sx in (-1, 1): box('stretchS', (0.03, 0.72, 0.035), (sx * 0.6, 0, 0.16), leg, 0.004)
    box('topedge', (1.42, 0.92, 0.012), (0, 0, 0.735), dark, 0.004)
    box('drawer', (0.4, 0.015, 0.09), (-0.2, -0.388, 0.67), dark, 0.003); torus('dkring', 0.016, 0.004, (-0.2, -0.402, 0.665), W('brass_k', '#b08a3c', 0.3, 1.0), rot=(PI / 2, 0, 0), maj=12, mn=5); sphere('dk', 0.012, (-0.2, -0.397, 0.67), W('brass_k', '#b08a3c', 0.3, 1.0), seg=8, rings=6)
    # loaf
    sphere('loaf', 0.1, (0.38, 0.05, 0.8), crust, scale=(1.5, 0.85, 0.7), seg=16, rings=10)
    for k in (-1, 0, 1): box('score', (0.01, 0.12, 0.012), (0.38 + k * 0.07, 0.05, 0.855), crumb, 0.003, rot=(0, 0, 0.5))
    # jug
    lathe('jug', [(0, 0), (0.05, 0), (0.07, 0.04), (0.075, 0.1), (0.06, 0.17), (0.045, 0.2), (0.06, 0.225), (0.05, 0.225), (0.04, 0.2), (0.0, 0.2)], jug, seg=16, loc=(0.55, 0.22, 0.78))
    lathe('jugband', [(0.0, 0.08), (0.0755, 0.095), (0.0755, 0.115), (0.0, 0.115)], band, seg=16, loc=(0.55, 0.22, 0.78))
    torus('handle', 0.04, 0.008, (0.55, 0.285, 0.9), jug, rot=(PI / 2, 0, PI / 2), maj=14, mn=6, scale=(1, 1, 1.2))
    finalize(); export('kitchentable')

def dresser():
    reset(); MATS.clear()
    pine = W('pine', '#6a4a2c', 0.6); dk = W('pine_d', '#3e2a18', 0.6); plate = W('plate', '#e8e4d8', 0.25); rim = W('rim', '#2a4a8a', 0.3); brass = W('brass', '#b08a3c', 0.3, 1.0)
    w, d = 0.7, 0.5
    box('plinth', (w, d, 0.08), (0, 0, 0.04), dk, 0.004)
    box('base', (w, d, 0.82), (0, 0, 0.49), pine, 0.006)
    for s in (-1, 1):
        box('door', (w / 2 - 0.03, 0.02, 0.7), (s * w / 4, -d / 2 - 0.004, 0.5), dk, 0.004)
        box('panel', (w / 2 - 0.12, 0.012, 0.56), (s * w / 4, -d / 2 - 0.016, 0.5), pine, 0.004)
        knob(s * 0.04, -d / 2 - 0.02, 0.55, brass, 0.016)
    box('worktop', (w + 0.04, d + 0.04, 0.03), (0, 0, 0.915), dk, 0.006)
    # rack
    ud = 0.26
    for s in (-1, 1): box('side', (0.03, ud, 1.15), (s * (w / 2 - 0.015), 0.1, 1.5), pine, 0.004)
    box('back', (w, 0.02, 1.15), (0, 0.22, 1.5), dk, 0.003)
    for z in (1.15, 1.6): box('shelf', (w, ud, 0.025), (0, 0.1, z), pine, 0.004)
    box('rackbar', (w, 0.03, 0.04), (0, -0.015, 1.99), pine, 0.004)
    box('cornice', (w + 0.06, 0.3, 0.07), (0, 0.08, 2.1 - 0.035), dk, 0.008)
    # plates
    for z0, n in ((1.16, 3), (1.61, 3)):
        for i in range(n):
            x = -0.22 + i * 0.22
            cyl('plate', 0.095, 0.014, (x, 0.02, z0 + 0.1), plate, rot=(-1.25, 0, 0), verts=18)
            cyl('rim', 0.07, 0.016, (x, 0.0185, z0 + 0.1), rim, rot=(-1.25, 0, 0), verts=18)
    for i in range(3): lathe('cup', [(0, 0), (0.03, 0), (0.04, 0.08), (0.035, 0.08), (0.0, 0.01)], plate, seg=10, loc=(-0.2 + i * 0.2, 0.0, 0.93))
    finalize(); export('dresser')

def sideboard():
    reset(); MATS.clear()
    wd = W('mahog', '#4a2a1a', 0.45); dk = W('mahog_d', '#2e1a10', 0.5); mir = W('mirror', '#6a7a82', 0.08, 0.9); brass = W('brass', '#b08a3c', 0.3, 1.0); marble = W('marble', '#d8d2c4', 0.3)
    w, d = 1.8, 0.5
    box('plinth', (w - 0.06, d - 0.06, 0.08), (0, 0, 0.04), dk, 0.004)
    box('carcass', (w, d, 0.74), (0, 0, 0.45), wd, 0.008)
    for i in range(3):
        x = (i - 1) * 0.58
        box('door', (0.54, 0.02, 0.62), (x, -d / 2 - 0.004, 0.45), dk, 0.005)
        box('panel', (0.4, 0.012, 0.48), (x, -d / 2 - 0.016, 0.45), wd, 0.004)
        knob(x, -d / 2 - 0.022, 0.55, brass, 0.016)
    box('top', (w + 0.06, d + 0.04, 0.035), (0, -0.01, 0.8175), dk, 0.008)
    box('backsplash', (w, 0.06, 0.12), (0, d / 2 - 0.05, 0.9), wd, 0.006)
    # mirror back
    box('mframe', (1.3, 0.05, 0.8), (0, d / 2 - 0.05, 1.3), brass, 0.012)
    box('mirror', (1.14, 0.02, 0.64), (0, d / 2 - 0.083, 1.3), mir, 0.002)
    box('mcrest', (0.5, 0.05, 0.1), (0, d / 2 - 0.05, 1.75), brass, 0.015)
    box('bracketL', (0.06, 0.1, 0.1), (-0.62, d / 2 - 0.08, 0.96), dk, 0.006); box('bracketR', (0.06, 0.1, 0.1), (0.62, d / 2 - 0.08, 0.96), dk, 0.006)
    finalize(); export('sideboard')

def bookcase():
    reset(); MATS.clear()
    wd = W('oak', '#3a2416', 0.55); dk = W('oak_d', '#241509', 0.6); bk = [W('b%d' % i, h, 0.6) for i, h in enumerate(['#5a1a1a', '#1a3a2a', '#3a2a1a', '#2a2a4a', '#6a4a22', '#4a1e2a', '#22323a'])]
    gold = W('gilt', '#b8942c', 0.4, 0.8)
    w, d, h = 1.2, 0.4, 2.2
    for s in (-1, 1): box('side', (0.035, d, h), (s * (w / 2 - 0.0175), 0, h / 2), wd, 0.004)
    box('back', (w, 0.015, h), (0, d / 2 - 0.008, h / 2), dk, 0)
    box('plinth', (w + 0.04, d + 0.03, 0.12), (0, 0, 0.06), dk, 0.006)
    box('cornice', (w + 0.06, d + 0.05, 0.08), (0, 0, h - 0.04), dk, 0.008)
    box('cornice2', (w + 0.02, d + 0.01, 0.04), (0, 0, h - 0.1), wd, 0.004)
    zs = [0.12, 0.52, 0.92, 1.32, 1.72]
    for z in zs + [h - 0.1]: box('shelf', (w - 0.07, d - 0.02, 0.025), (0, 0.0, z), wd, 0.003)
    for z in zs[:-1] + [zs[-1]]:
        x = -w / 2 + 0.055
        top = z + 0.4 - 0.03 if z < 1.7 else z + 0.36
        while x < w / 2 - 0.07:
            bw = random.uniform(0.025, 0.06); bh = random.uniform(0.22, 0.34); m = random.choice(bk)
            tilt = 0.0
            if random.random() < 0.05: tilt = random.uniform(0.1, 0.25)
            box('book', (bw, d - 0.1, bh), (x + bw / 2, 0.02, z + 0.0125 + bh / 2), m, 0, rot=(0, tilt, 0))
            if random.random() < 0.5: box('band', (bw + 0.002, d - 0.098, 0.012), (x + bw / 2, 0.02, z + 0.0125 + bh * 0.7), gold, 0)
            x += bw + 0.003
    # glazed doors, 2, frames with muntins (open glass)
    for s in (-1, 1):
        cx = s * 0.3; fw = 0.57
        for z0, hh in ((0.14, 1.52),):
            pass
        box('stileo', (0.035, 0.03, 1.52), (cx - s * (fw / 2 - 0.0175), -d / 2 - 0.01, 1.0 - 0.0), wd, 0.003) if False else None
        box('stileL', (0.035, 0.03, 1.5), (cx - fw / 2 + 0.0175, -d / 2 - 0.01, 1.0), wd, 0.003)
        box('stileR', (0.035, 0.03, 1.5), (cx + fw / 2 - 0.0175, -d / 2 - 0.01, 1.0), wd, 0.003)
        box('railT', (fw, 0.03, 0.04), (cx, -d / 2 - 0.01, 1.74), wd, 0.003); box('railB', (fw, 0.03, 0.04), (cx, -d / 2 - 0.01, 0.27), wd, 0.003)
        for k in (1, 2): box('muntinH', (fw, 0.012, 0.012), (cx, -d / 2 - 0.01, 0.27 + k * 0.49), wd, 0)
        box('muntinV', (0.012, 0.012, 1.5), (cx, -d / 2 - 0.01, 1.0), wd, 0)
        knob(cx - s * 0.22, -d / 2 - 0.03, 1.0, gold, 0.014)
    box('lowdoorL', (0.56, 0.02, 0.12), (-0.3, -d / 2 - 0.004, 0.16 - 0.0), dk, 0.003) if False else None
    finalize(); export('bookcase')

def desk():
    reset(); MATS.clear()
    wd = W('oak', '#4a2e1a', 0.5); dk = W('oak_d', '#2a1a0e', 0.55); leather = W('leather', '#1e3a26', 0.55); brass = W('brass', '#b08a3c', 0.3, 1.0)
    w, d = 1.4, 0.8
    box('top', (w, d, 0.045), (0, 0, 0.7575), wd, 0.008)
    box('inlay', (w - 0.12, d - 0.12, 0.004), (0, 0, 0.782), leather, 0)
    for s in (-1, 1):
        cx = s * 0.5
        box('ped', (0.38, d - 0.06, 0.66), (cx, 0, 0.37), wd, 0.006)
        box('pplinth', (0.4, d - 0.04, 0.05), (cx, 0, 0.025), dk, 0.004)
        for k in range(3):
            z = 0.1 + k * 0.21 + 0.1
            box('drawer', (0.34, 0.02, 0.18), (cx, -d / 2 + 0.016, 0.1 + k * 0.2 + 0.12), dk, 0.004)
            box('dpan', (0.24, 0.012, 0.1), (cx, -d / 2 + 0.004, 0.1 + k * 0.2 + 0.12), wd, 0.003)
            box('pull', (0.07, 0.014, 0.014), (cx, -d / 2 - 0.004, 0.1 + k * 0.2 + 0.18), brass, 0.004)
    box('modesty', (0.62, 0.02, 0.5), (0, d / 2 - 0.1, 0.4), dk, 0.003)
    box('frieze', (0.62, 0.7, 0.07), (0, 0, 0.7), dk, 0.004)
    finalize(); export('desk')

# ---------------------------------------------------------------- D2
def dollhouse():
    reset(); MATS.clear()
    wall = W('dh_wall', '#c8b896', 0.8); trim = W('dh_trim', '#e8e0d0', 0.7); roof = W('dh_roof', '#6a2a22', 0.8); door = W('dh_door', '#2e4a3a', 0.6); glass = W('dh_glass', '#2a3a4a', 0.2); base = W('dh_base', '#3a2a1c', 0.7); gold = W('dh_g', '#b08a3c', 0.3, 1.0)
    w, d, h = 1.1, 0.7, 0.85
    box('base', (w + 0.08, d + 0.08, 0.1), (0, 0, 0.05), base, 0.006)
    box('body', (w, d, h), (0, 0, 0.1 + h / 2), wall, 0.006)
    for z in (0.1, 0.1 + h / 2 + 0.01): box('string', (w + 0.03, 0.03, 0.025), (0, -d / 2 - 0.0, z + 0.12 if z > 0.2 else z), trim, 0.004) if False else None
    box('string', (w + 0.04, d + 0.04, 0.03), (0, 0, 0.1 + h / 2), trim, 0.004)
    fy = -d / 2 - 0.006
    for x in (-0.33, 0.33):
        for z in (0.36, 0.78):
            if z == 0.36 and x == 0.33: continue
            box('win', (0.2, 0.012, 0.26), (x, fy, z), trim, 0.004); box('glass', (0.16, 0.014, 0.22), (x, fy - 0.003, z), glass, 0)
            box('wb', (0.012, 0.016, 0.22), (x, fy - 0.005, z), trim, 0); box('wb2', (0.16, 0.016, 0.012), (x, fy - 0.005, z), trim, 0)
    box('door', (0.22, 0.014, 0.44), (0.33, fy, 0.32), door, 0.004); box('doorcase', (0.28, 0.01, 0.5), (0.33, fy + 0.003, 0.35), trim, 0.004); knob(0.4, fy - 0.01, 0.3, gold, 0.012)
    box('step', (0.34, 0.12, 0.04), (0.33, fy - 0.05, 0.12), trim, 0.004)
    # gable roof (prism along Y)
    rh = 0.4; ov = 0.06; y0, y1 = -d / 2 - 0.08, d / 2 + 0.08; zt = 0.1 + h
    bm = bmesh.new(); hw = w / 2 + ov
    v = [bm.verts.new(p) for p in [(-hw, y0, zt), (hw, y0, zt), (0, y0, zt + rh), (-hw, y1, zt), (hw, y1, zt), (0, y1, zt + rh)]]
    for f in [(0, 1, 2), (5, 4, 3), (0, 2, 5, 3), (1, 4, 5, 2), (0, 3, 4, 1)]: bm.faces.new([v[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new('roof'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('roof', me); bpy.context.collection.objects.link(o); o.data.materials.append(roof)
    sol = o.modifiers.new('s', 'SOLIDIFY'); sol.thickness = 0.02
    box('gable', (w - 0.04, 0.012, 0.3), (0, -d / 2 - 0.02, zt + 0.15), wall, 0) if False else None
    box('ridge', (0.04, y1 - y0 + 0.02, 0.03), (0, (y0 + y1) / 2, zt + rh + 0.005), trim, 0.004)
    for x in (-0.25,): box('chimney', (0.12, 0.12, 0.28), (x - 0.15, 0.1, zt + 0.3), wall, 0.004); box('chcap', (0.16, 0.16, 0.03), (x - 0.15, 0.1, zt + 0.45), trim, 0.004)
    box('attic', (0.16, 0.012, 0.16), (0, -d / 2 - 0.085 + 0.03, zt + 0.1), glass, 0)
    finalize(); export('dollhouse')

def toychest():
    reset(); MATS.clear()
    wd = W('chest', '#5a3a24', 0.7); iron = W('chest_iron', '#1c1b1a', 0.5, 0.6); brass = W('brass', '#b08a3c', 0.3, 1.0)
    w, d = 1.0, 0.55
    box('body', (w, d, 0.36), (0, 0, 0.2), wd, 0.008)
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=d / 2, depth=w, location=(0, 0, 0.38), rotation=(0, PI / 2, 0))
    lid = bpy.context.object; lid.scale = (0.5, 1, 1); bpy.ops.object.transform_apply(scale=True); lid.name = 'lid'
    bm = bmesh.new(); bm.from_mesh(lid.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < 0.38 - d / 2 * 0 - 0.001 and False], context='VERTS'); bm.to_mesh(lid.data); bm.free()
    # keep only the upper half: bisect
    bm = bmesh.new(); bm.from_mesh(lid.data)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0.38), plane_no=(0, 0, 1), clear_inner=True)
    bm.to_mesh(lid.data); bm.free()
    lid.data.materials.append(wd)
    for x in (-0.34, 0.34):
        box('strap', (0.07, d + 0.02, 0.37), (x, 0, 0.2), iron, 0.003)
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=d / 2 + 0.012, depth=0.07, location=(x, 0, 0.38), rotation=(0, PI / 2, 0))
        s = bpy.context.object; s.scale = (0.5, 1, 1); bpy.ops.object.transform_apply(scale=True)
        bm = bmesh.new(); bm.from_mesh(s.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0.38), plane_no=(0, 0, 1), clear_inner=True); bm.to_mesh(s.data); bm.free()
        s.data.materials.append(iron)
        for sy in (-1, 1): box('rivet', (0.03, 0.03, 0.03), (x, sy * (d / 2 + 0.01), 0.1), iron, 0.006)
    for sx in (-1, 1):
        box('foot', (0.07, d, 0.04), (sx * 0.46, 0, 0.02), iron, 0.003)
        box('hdl', (0.012, 0.1, 0.012), (sx * 0.505, 0, 0.3), iron, 0.003)
    box('lockplate', (0.08, 0.012, 0.1), (0, -d / 2 - 0.012, 0.3), brass, 0.004); box('hasp', (0.05, 0.012, 0.16), (0, -d / 2 - 0.01, 0.4), iron, 0.003); box('hasptab', (0.05, 0.02, 0.03), (0, -d / 2 - 0.02, 0.33), iron, 0.003)
    finalize(); export('toychest')

def bath():
    reset(); MATS.clear()
    enamel = W('enamel', '#e4e0d4', 0.2); iron = W('bath_iron', '#2a2824', 0.5, 0.5); brass = W('brass', '#b08a3c', 0.3, 1.0); water = W('wood', '#5a3a24', 0.6)
    body = box('shell', (0.75, 1.62, 0.5), (0, 0, 0.37), enamel, 0.14)
    body.modifiers['bev'].segments = 4
    cut = box('cut', (0.62, 1.5, 0.5), (0, 0, 0.5), enamel, 0.12); cut.modifiers['bev'].segments = 3
    boolean_sub(body, cut) if False else None
    # apply modifiers manually before boolean
    for o in (body, cut):
        bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='bev')
    mod = body.modifiers.new('bool', 'BOOLEAN'); mod.operation = 'DIFFERENCE'; mod.object = cut; mod.solver = 'EXACT'
    bpy.context.view_layer.objects.active = body; bpy.ops.object.modifier_apply(modifier='bool'); bpy.data.objects.remove(cut, do_unlink=True)
    for p in body.data.polygons: p.use_smooth = True
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * 0.26, sy * 0.68
            sphere('ball', 0.04, (x, y, 0.07), iron, seg=10, rings=6)
            tube('claw', [(x, y, 0.12), (x + sx * 0.02, y + sy * 0.02, 0.16), (x, y, 0.2)], 0.022, iron, res=6)
            box('toe', (0.05, 0.05, 0.02), (x + sx * 0.0, y + sy * 0.03, 0.01), iron, 0.005)
    cyl('tap', 0.015, 0.14, (0, 0.78, 0.76), brass, rot=(0, 0, 0)); cyl('tapspout', 0.012, 0.12, (0, 0.72, 0.84), brass, rot=(PI / 2, 0, 0))
    for s in (-1, 1): sphere('tapk', 0.022, (s * 0.07, 0.78, 0.76), brass, seg=8, rings=6)
    finalize(); export('bath')

def linen():
    reset(); MATS.clear()
    wd = W('pine', '#6a4a2c', 0.6); dk = W('pine_d', '#3e2a18', 0.6); brass = W('brass', '#b08a3c', 0.3, 1.0)
    w, d, h = 1.0, 0.45, 1.9
    box('plinth', (w + 0.03, d + 0.02, 0.1), (0, 0, 0.05), dk, 0.005)
    box('body', (w, d, h - 0.2), (0, 0, 0.1 + (h - 0.2) / 2), wd, 0.006)
    box('cornice', (w + 0.07, d + 0.06, 0.1), (0, -0.01, h - 0.05), dk, 0.01)
    for s in (-1, 1):
        box('door', (0.46, 0.02, 1.2), (s * 0.245, -d / 2 - 0.004, 1.1), dk, 0.005)
        box('panelU', (0.32, 0.012, 0.5), (s * 0.245, -d / 2 - 0.016, 1.45), wd, 0.004)
        box('panelL', (0.32, 0.012, 0.4), (s * 0.245, -d / 2 - 0.016, 0.87), wd, 0.004)
        knob(s * 0.03, -d / 2 - 0.02, 1.1, brass, 0.016)
    for k in range(2):
        z = 0.28 + k * 0.2; box('drawer', (0.94, 0.02, 0.17), (0, -d / 2 - 0.004, z), dk, 0.004); box('dpan', (0.8, 0.012, 0.1), (0, -d / 2 - 0.016, z), wd, 0.003)
        for sx in (-1, 1): knob(sx * 0.25, -d / 2 - 0.02, z, brass, 0.014)
    finalize(); export('linen')

def hallstand():
    reset(); MATS.clear()
    wd = W('oak', '#3a2416', 0.5); dk = W('oak_d', '#22140a', 0.55); mir = W('mirror', '#6a7a82', 0.08, 0.9); brass = W('brass', '#b08a3c', 0.3, 1.0)
    felt = W('hat1', '#18181a', 0.9); felt2 = W('hat2', '#4a3a2a', 0.9); band = W('hatband', '#701a1a', 0.7); iron = W('tray', '#1c1b1a', 0.5, 0.6)
    w, d = 0.8, 0.3
    box('base', (w, d, 0.7), (0, 0, 0.35), wd, 0.008)
    box('seatlid', (w + 0.02, d + 0.02, 0.04), (0, -0.0, 0.72), dk, 0.008)
    box('drawer', (0.6, 0.015, 0.12), (0, -d / 2 - 0.004, 0.58), dk, 0.004); knob(0, -d / 2 - 0.016, 0.58, brass, 0.014)
    for sx in (-1, 1): box('tray', (0.2, 0.2, 0.05), (sx * 0.28, -0.0, 0.28), iron, 0.004) if False else None
    box('trayL', (0.2, 0.26, 0.1), (-0.27, 0, 0.2), iron, 0.01); box('trayR', (0.2, 0.26, 0.1), (0.27, 0, 0.2), iron, 0.01)
    box('post', (0.06, 0.06, 1.1), (0, d / 2 - 0.05, 1.3), wd, 0.005) if False else None
    for s in (-1, 1): box('stile', (0.05, 0.05, 1.18), (s * 0.36, d / 2 - 0.04, 1.31), wd, 0.006)
    box('backpanel', (0.78, 0.03, 1.18), (0, d / 2 - 0.02, 1.31), dk, 0.004)
    box('mframe', (0.46, 0.04, 0.7), (0, d / 2 - 0.045, 1.35), brass, 0.012); box('mirror', (0.38, 0.02, 0.62), (0, d / 2 - 0.068, 1.35), mir, 0.002)
    box('crest', (0.5, 0.06, 0.12), (0, d / 2 - 0.04, 1.97), wd, 0.012)
    for s in (-1, 1):
        for z in (1.1, 1.55):
            cyl('hook', 0.01, 0.1, (s * 0.26, d / 2 - 0.09, z), brass, rot=(PI / 2, 0, 0), verts=8); sphere('hookk', 0.017, (s * 0.26, d / 2 - 0.145, z), brass, seg=8, rings=6)
    # hats on the upper hooks
    for x, m in ((-0.26, felt), (0.26, felt2)):
        cyl('crown', 0.075, 0.11, (x, d / 2 - 0.2, 1.62), m, verts=14); cyl('brim', 0.13, 0.012, (x, d / 2 - 0.2, 1.565), m, verts=16)
        cyl('hbd', 0.077, 0.025, (x, d / 2 - 0.2, 1.585), band, verts=14)
    finalize(); export('hallstand')

def nightstand():
    reset(); MATS.clear()
    wd = W('pine', '#5a3a22', 0.6); dk = W('pine_d', '#32200f', 0.6); brass = W('brass', '#b08a3c', 0.3, 1.0); glass = W('glass', '#c8d8d0', 0.1)
    chim = W('chimney', '#ffd890', 0.2, emit='#ffb050', strength=4.0); flame = W('flame', '#ffe0a0', 0.2, emit='#ffc060', strength=6.0)
    w = 0.4
    box('top', (w + 0.03, w + 0.03, 0.03), (0, 0, 0.535), dk, 0.006)
    box('body', (w, w, 0.5), (0, 0, 0.27), wd, 0.006)
    box('drawer', (0.34, 0.015, 0.14), (0, -w / 2 - 0.004, 0.45), dk, 0.004); knob(0, -w / 2 - 0.016, 0.45, brass, 0.014)
    box('door', (0.34, 0.015, 0.28), (0, -w / 2 - 0.004, 0.2), dk, 0.004); knob(0.12, -w / 2 - 0.016, 0.2, brass, 0.014)
    box('plinth', (w + 0.02, w + 0.02, 0.03), (0, 0, 0.015), dk, 0.004)
    zb = 0.55
    lathe('lampbase', [(0, 0), (0.06, 0), (0.065, 0.015), (0.03, 0.04), (0.025, 0.07), (0.045, 0.09), (0.05, 0.12), (0.04, 0.15), (0.015, 0.16), (0, 0.16)], brass, seg=14, loc=(0, 0, zb))
    lathe('chimney', [(0, 0.16), (0.016, 0.16), (0.03, 0.19), (0.03, 0.24), (0.022, 0.29), (0.02, 0.31), (0.0, 0.31)], chim, seg=14, loc=(0, 0, zb))
    sphere('wick', 0.013, (0, 0, zb + 0.2), flame, scale=(1, 1, 1.6), seg=8, rings=6)
    finalize(); export('nightstand')

def dollchair():
    reset(); MATS.clear()
    wd = W('bentwood', '#6a4220', 0.5); seat = W('cane', '#b89458', 0.8)
    cyl('seat', 0.22, 0.03, (0, 0, 0.45), seat, verts=20); torus('seatring', 0.22, 0.016, (0, 0, 0.45), wd, maj=24, mn=6)
    for k in range(4):
        a = PI / 4 + k * PI / 2; x, y = 0.17 * math.cos(a), 0.17 * math.sin(a)
        tube('leg', [(x * 1.35, y * 1.35, 0.0), (x * 1.05, y * 1.05, 0.22), (x, y, 0.45)], 0.014, wd, res=6)
    torus('legring', 0.2, 0.01, (0, 0, 0.18), wd, maj=24, mn=6)
    for s in (-1, 1):
        tube('post', [(s * 0.16, 0.16, 0.45), (s * 0.15, 0.2, 0.7), (s * 0.12, 0.2, 1.0)], 0.014, wd, res=6)
    pts = [(math.cos(a) * 0.17, 0.2 + 0.03 * math.sin(a), 0.97 + 0.07 * math.sin(a)) for a in [PI * 0.1 + i / 12 * PI * 0.8 for i in range(13)]]
    tube('toprail', [(-0.14, 0.2, 1.0), (0, 0.22, 1.05), (0.14, 0.2, 1.0)], 0.016, wd, res=6)
    tube('loop', [(-0.15, 0.2, 0.7), (-0.1, 0.22, 0.88), (0, 0.23, 0.92), (0.1, 0.22, 0.88), (0.15, 0.2, 0.7)], 0.011, wd, res=6)
    for x in (-0.05, 0.05): tube('spindle', [(x, 0.2, 0.46), (x, 0.21, 0.9)], 0.008, wd, res=6)
    finalize(); export('dollchair')

def tile_img(path):
    n = 512; yy, xx = np.mgrid[0:n, 0:n] / n
    rng = np.random.RandomState(3)
    base = np.array([0.18, 0.36, 0.30]); col = np.ones((n, n, 3)) * base
    e = np.minimum(np.minimum(xx, 1 - xx), np.minimum(yy, 1 - yy))
    col *= (0.55 + 0.45 * np.clip(e / 0.06, 0, 1))[..., None]                       # bevelled edge darkens
    cx = np.hypot(xx - 0.5, yy - 0.5); col += (np.abs(cx - 0.28) < 0.012)[..., None] * 0.12 + (cx < 0.05)[..., None] * 0.1   # ring + boss motif
    col += (rng.rand(n, n, 1) - 0.5) * 0.03
    img = bpy.data.images.new('tile', n, n); px = np.concatenate([np.clip(col, 0, 1), np.ones((n, n, 1))], axis=2).astype(np.float32)
    img.pixels.foreach_set(px.ravel()); img.filepath_raw = path; img.file_format = 'PNG'; img.save(); return path

def wood_img(path, lo, hi, name):
    n = 512; yy, xx = np.mgrid[0:n, 0:n] / n; rng = np.random.RandomState(5)
    noise = np.cumsum(rng.randn(n, n), axis=0) * 0.0; 
    low = rng.rand(16, 16); k = np.kron(low, np.ones((32, 32)))                                 # blocky low-freq warp
    warp = (k - 0.5) * 0.6
    bands = 0.5 + 0.5 * np.sin((xx * 40 + warp * 6 + np.sin(yy * 6 + xx * 3) * 1.2) * 2 * PI * 0.5)
    fine = rng.rand(n, n) * 0.25
    t = np.clip(bands * 0.75 + fine, 0, 1)[..., None]
    lo = np.array(lo); hi = np.array(hi); col = lo * (1 - t) + hi * t
    img = bpy.data.images.new(name, n, n); px = np.concatenate([col, np.ones((n, n, 1))], axis=2).astype(np.float32)
    img.pixels.foreach_set(px.ravel()); img.filepath_raw = path; img.file_format = 'PNG'; img.save(); return path

def lin(h): return tuple(srgb(h))
def cube_uv(objs, size=0.6):
    for o in objs:
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.cube_project(cube_size=size); bpy.ops.object.mode_set(mode='OBJECT')

def smallgrate():
    """front -Y in Blender (+Z in glTF). The mantel shelf projects toward the front. Width 1.42 total."""
    reset(); MATS.clear()
    marble = W('marble', '#d8d2c4', 0.3); wd = W('mantel', '#2e1a10', 0.5); iron = W('iron', '#1c1b1a', 0.5, 0.6); slate = W('slate', '#2a2826', 0.6)
    brass = W('brass', '#b08a3c', 0.3, 1.0); fb = W('firebox', '#0a0908', 0.9)
    tile = mat('tile', srgb('#ffffff'), 0.2, img=tile_img('/tmp/tile512.png'))
    w = 1.3; d = 0.3
    box('hearth', (w + 0.2, 0.46, 0.12), (0, -0.2, 0.06), slate, 0.006)                      # 0.12 proud slab
    for s in (-1, 1):
        box('jamb', (0.2, d, 0.95), (s * 0.55, 0, 0.6), marble, 0.008)
        cheek = box('cheek', (0.14, 0.02, 0.6), (s * 0.43, -d / 2 + 0.01, 0.56), tile, 0.0)  # 5 tiles up each cheek
        cube_uv([cheek], 0.12)
        box('corbel', (0.24, 0.08, 0.08), (s * 0.55, -0.1, 1.1), marble, 0.01)
    box('frieze', (w, d, 0.14), (0, 0, 1.1), marble, 0.008)
    box('shelf', (w + 0.12, d + 0.1, 0.05), (0, -0.04, 1.2), wd, 0.012)
    box('firebox', (0.74, 0.04, 0.78), (0, d / 2 - 0.02, 0.6), fb, 0.0)                       # dark firebox back
    box('floorbox', (0.74, 0.28, 0.02), (0, 0, 0.21), fb, 0.0)
    # arched cast-iron register: 0.55 w x 0.7 h, round top
    bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.275, depth=0.06, location=(0, 0.0, 0.62), rotation=(PI / 2, 0, 0))
    arch = bpy.context.object; arch.name = 'archtop'; arch.scale = (1, 1, 1)
    bm = bmesh.new(); bm.from_mesh(arch.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0.62), plane_no=(0, 0, 1), clear_inner=True); bm.to_mesh(arch.data); bm.free()
    for p in arch.data.polygons: p.use_smooth = True
    arch.data.materials.append(iron)
    box('regL', (0.04, 0.06, 0.42), (-0.255, 0, 0.42), iron, 0.003); box('regR', (0.04, 0.06, 0.42), (0.255, 0, 0.42), iron, 0.003)
    box('regSill', (0.55, 0.06, 0.04), (0, 0, 0.23), iron, 0.003)
    for k in range(6): box('bar', (0.012, 0.014, 0.36), (-0.2 + k * 0.08, -0.02, 0.42), iron, 0.002)
    box('basket', (0.46, 0.18, 0.012), (0, 0.02, 0.3), iron, 0.003)
    box('fenderL', (0.9, 0.012, 0.09), (0, -0.46, 0.17), brass, 0.004)
    for s in (-1, 1): box('fenderend', (0.012, 0.24, 0.09), (s * 0.45, -0.34, 0.17), brass, 0.004)
    for i in range(8): sphere('coal', 0.04, (random.uniform(-0.18, 0.18), random.uniform(-0.02, 0.06), 0.33), slate, scale=(1, 1, 0.7), seg=8, rings=5)
    finalize(); export('smallgrate')

def kitchenrange():
    reset(); MATS.clear()
    iron = W('blacklead', '#17171a', 0.45, 0.6); steel = W('steel', '#7a7a7c', 0.28, 1.0); brass = W('brass', '#b08a3c', 0.3, 1.0)
    ember = W('ember', '#6a2a10', 0.6, 0, emit='#6a2a10', strength=1.5); wood = W('wood', '#4a3020', 0.8); plate = W('plate', '#e8e4dc', 0.3)
    fb = W('firebox', '#0a0908', 0.9); tile = W('tile', '#cfc8b4', 0.25)
    box('plinth', (1.2, 0.58, 0.08), (0, 0, 0.04), iron, 0.006)
    box('body', (1.18, 0.56, 0.78), (0, 0, 0.47), iron, 0.01)
    box('hob', (1.2, 0.6, 0.045), (0, -0.005, 0.89), steel, 0.006)
    for x, y in ((-0.1, 0.0), (0.1, 0.0), (0.4, -0.05)): cyl('plate', 0.085, 0.012, (x, y, 0.92), iron, verts=20); cyl('hk', 0.014, 0.02, (x, y, 0.935), brass, verts=8)
    # oven door (left), firebox with bars (centre), boiler (right)
    box('ovendoor', (0.4, 0.04, 0.5), (-0.38, -0.3, 0.5), iron, 0.012); box('ovenpanel', (0.3, 0.02, 0.38), (-0.38, -0.325, 0.5), iron, 0.012)
    cyl('ovenhandle', 0.012, 0.22, (-0.38, -0.35, 0.74), brass, rot=(0, PI / 2, 0), verts=8)
    box('fbhole', (0.32, 0.04, 0.34), (0.0, -0.29, 0.56), fb, 0.0); box('glow', (0.26, 0.03, 0.16), (0.0, -0.285, 0.45), ember, 0)
    for k in range(6): cyl('bar', 0.008, 0.3, (-0.125 + k * 0.05, -0.31, 0.56), iron, verts=8)
    box('ashpan', (0.32, 0.04, 0.1), (0.0, -0.3, 0.2), steel, 0.004)
    cyl('boiler', 0.09, 0.04, (0.4, -0.3, 0.5), steel, rot=(PI / 2, 0, 0), verts=20); cyl('tap', 0.016, 0.08, (0.4, -0.34, 0.36), brass, rot=(PI / 2, 0, 0), verts=8)
    tube('rail', [(-0.58, -0.34, 0.82), (0.58, -0.34, 0.82)], 0.012, brass)
    for s in (-1, 1): box('rb', (0.02, 0.06, 0.02), (s * 0.58, -0.31, 0.82), brass, 0)
    # flue hood into the wall, tiled back, over-mantel shelf with plate rack
    box('back', (1.2, 0.04, 1.2), (0, 0.29, 1.5), tile, 0.004)
    box('hood', (0.9, 0.6, 0.1), (0, 0.1, 1.95), iron, 0.01); cyl('flue', 0.09, 0.45, (0, 0.25, 2.2), iron, verts=16)
    box('mantelshelf', (1.2, 0.2, 0.04), (0, 0.15, 1.5), wood, 0.004)
    for s in (-1, 1): box('rackpost', (0.02, 0.02, 0.22), (s * 0.5, 0.15, 1.63), wood, 0.002)
    box('rackrail', (1.0, 0.02, 0.02), (0, 0.15, 1.74), wood, 0.002)
    for i in range(3): cyl('plate', 0.1, 0.012, (-0.32 + i * 0.32, 0.17, 1.62), plate, rot=(PI / 2 - 0.3, 0, 0), verts=20)
    # refinement: ball feet, framed oven door with hinge lugs + rivet rows, hob rings, steel trim, door vents
    for sx in (-1, 1):
        for sy in (-1, 1): sphere('foot', 0.035, (sx * 0.55, sy * 0.25, 0.035), iron, scale=(1, 1, 0.8), seg=10, rings=6)
    box('kick', (1.16, 0.02, 0.07), (0, -0.285, 0.115), steel, 0.004)
    for z in (0.28, 0.72):
        box('ovenframeH', (0.44, 0.012, 0.025), (-0.38, -0.325, z), steel, 0.003)
    for x in (-0.585, -0.175): box('ovenframeV', (0.025, 0.012, 0.47), (x, -0.325, 0.5), steel, 0.003)
    for z in (0.3, 0.7): cyl('hinge', 0.014, 0.05, (-0.6, -0.31, z), steel, rot=(PI / 2, 0, 0), verts=8)
    for k in range(4): box('vent', (0.14, 0.006, 0.01), (-0.38, -0.332, 0.62 + k * 0.025), fb, 0)
    for x in (-0.55, -0.2):
        for z in (0.3, 0.38, 0.46, 0.54, 0.62, 0.7): sphere('rivet', 0.007, (x, -0.33, z), steel, seg=6, rings=4)
    for x, y in ((-0.1, 0.0), (0.1, 0.0), (0.4, -0.05)): torus('hobring', 0.095, 0.007, (x, y, 0.918), steel, maj=20, mn=5)
    box('fbtrimT', (0.38, 0.012, 0.02), (0.0, -0.322, 0.745), steel, 0.003); box('fbtrimB', (0.38, 0.012, 0.02), (0.0, -0.322, 0.375), steel, 0.003)
    for s in (-1, 1): box('fbtrimS', (0.02, 0.012, 0.38), (s * 0.18, -0.322, 0.56), steel, 0.003)
    box('hobedge', (1.22, 0.62, 0.012), (0, -0.005, 0.92), steel, 0.004)
    finalize(); export('kitchenrange')

def gasbracket():
    reset(); MATS.clear()
    brass = W('brass', '#b08a3c', 0.3, 1.0); glass = W('glassgas', '#ffd9a0', 0.3, 0, emit='#ffd9a0', strength=2.0)
    cyl('wall', 0.04, 0.02, (0, 0.01, 0), brass, rot=(PI / 2, 0, 0), verts=12)
    tube('neck', [(0, 0.02, 0), (0, 0.12, -0.02), (0, 0.2, 0.05), (0, 0.22, 0.16)], 0.011, brass, res=8)
    box('key', (0.05, 0.012, 0.012), (0, 0.1, -0.03), brass, 0.002); sphere('keyk', 0.014, (0.03, 0.1, -0.03), brass, seg=8, rings=6)
    cyl('burnercup', 0.025, 0.04, (0, 0.22, 0.2), brass, verts=8)
    lathe('tulip', [(0.02, 0), (0.045, 0.04), (0.06, 0.1), (0.07, 0.17), (0.058, 0.2), (0.04, 0.2), (0.04, 0.17), (0.02, 0.05)], glass, seg=8, loc=(0, 0.22, 0.2))
    finalize(); export('gasbracket')

def gasolier():
    reset(); MATS.clear()
    brass = W('brass', '#b08a3c', 0.3, 1.0); glass = W('glassgas', '#ffd9a0', 0.3, 0, emit='#ffd9a0', strength=2.0)
    cyl('rose', 0.1, 0.03, (0, 0, 0.7), brass, verts=16)
    cyl('stem', 0.016, 0.4, (0, 0, 0.5), brass, verts=8); sphere('ball', 0.04, (0, 0, 0.3), brass, seg=10, rings=6)
    cyl('hub', 0.045, 0.06, (0, 0, 0.26), brass, verts=10)
    for k in range(3):
        a = k * 2 * PI / 3; c, s_ = math.cos(a), math.sin(a)
        tube('arm', [(0, 0, 0.26), (c * 0.12, s_ * 0.12, 0.22), (c * 0.24, s_ * 0.24, 0.24), (c * 0.28, s_ * 0.28, 0.3)], 0.01, brass, res=6)
        lathe('tulip', [(0.02, 0), (0.04, 0.03), (0.055, 0.08), (0.062, 0.14), (0.05, 0.17), (0.035, 0.17), (0.035, 0.14), (0.02, 0.04)], glass, seg=8, loc=(c * 0.28, s_ * 0.28, 0.3))
    for i in range(6): sphere('chain', 0.008, (0.0, 0.0, 0.7 - 0.0), brass, seg=6, rings=4) if False else None
    tube('chain', [(0.03, 0, 0.7), (0.06, 0, 0.55), (0.07, 0, 0.45)], 0.004, brass, res=4); sphere('weight', 0.025, (0.07, 0, 0.43), brass, seg=8, rings=6)
    finalize(); export('gasolier')

def mantelclock():
    reset(); MATS.clear()
    slate = W('slate', '#1e1e20', 0.35); brass = W('brass', '#b08a3c', 0.3, 1.0); face = W('face', '#e8e0c8', 0.4)
    box('base', (0.3, 0.1, 0.04), (0, 0, 0.02), slate, 0.004); box('body', (0.26, 0.09, 0.2), (0, 0, 0.14), slate, 0.006)
    cyl('dial', 0.075, 0.01, (0, -0.048, 0.16), face, rot=(PI / 2, 0, 0), verts=24); cyl('bezel', 0.082, 0.008, (0, -0.045, 0.16), brass, rot=(PI / 2, 0, 0), verts=24)
    box('hand1', (0.006, 0.004, 0.05), (0, -0.056, 0.18), slate, 0); box('hand2', (0.04, 0.004, 0.006), (0.015, -0.057, 0.16), slate, 0)
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.13, depth=0.09, location=(0, 0, 0.24), rotation=(PI / 2, 0, 0)); c = bpy.context.object; c.scale = (1, 1, 0.3); bpy.ops.object.transform_apply(scale=True)
    c.data.materials.append(slate)
    for sx in (-1, 1): box('foot', (0.03, 0.08, 0.02), (sx * 0.12, 0, 0.0), brass, 0.003); sphere('fin', 0.016, (sx * 0.12, 0, 0.3), brass, seg=8, rings=6)
    finalize(); export('mantelclock')

def frame(name, w, h):
    reset(); MATS.clear()
    gilt = W('gilt', '#b8923a', 0.35, 0.9); port = W('portrait', '#2a2018', 0.6)
    t = 0.045
    box('portrait', (w - 2 * t, 0.012, h - 2 * t), (0, 0.006, 0), port, 0)
    box('top', (w, 0.035, t), (0, 0, h / 2 - t / 2), gilt, 0.006); box('bot', (w, 0.035, t), (0, 0, -h / 2 + t / 2), gilt, 0.006)
    box('l', (t, 0.035, h), (-w / 2 + t / 2, 0, 0), gilt, 0.006); box('r', (t, 0.035, h), (w / 2 - t / 2, 0, 0), gilt, 0.006)
    for sx in (-1, 1):
        for sz in (-1, 1): sphere('corner', 0.03, (sx * (w / 2 - 0.02), -0.012, sz * (h / 2 - 0.02)), gilt, scale=(1, 0.5, 1), seg=8, rings=6)
    sphere('crest', 0.045, (0, -0.012, h / 2 + 0.01), gilt, scale=(1.3, 0.5, 1), seg=8, rings=6)
    # the file's front is -Y; the picture must sit slightly behind the frame lip
    finalize(); export(name)
def frame_l(): frame('frame_l', 0.55, 0.7)
def frame_s(): frame('frame_s', 0.28, 0.36)

def coalscuttle():
    reset(); MATS.clear()
    iron = W('iron', '#1e1c1a', 0.5, 0.5); coal = W('coal', '#0c0c0e', 0.4); brass = W('brass', '#b08a3c', 0.3, 1.0)
    lathe('body', [(0.0, 0.0), (0.12, 0.0), (0.16, 0.05), (0.2, 0.3), (0.17, 0.34), (0.0, 0.34)], iron, seg=16)
    lathe('coal', [(0.0, 0.3), (0.17, 0.33), (0.1, 0.4), (0.0, 0.42)], coal, seg=8)
    box('scoopfront', (0.2, 0.12, 0.2), (0, -0.22, 0.2), iron, 0.01).rotation_euler = (-0.5, 0, 0)
    tube('handle', [(-0.18, 0, 0.33), (0, 0, 0.5), (0.18, 0, 0.33)], 0.008, iron, res=6)
    finalize(); export('coalscuttle')

def fender():
    reset(); MATS.clear()
    brass = W('brass', '#b08a3c', 0.3, 1.0)
    box('front', (1.0, 0.014, 0.12), (0, -0.25, 0.08), brass, 0.005)
    for s in (-1, 1): box('end', (0.014, 0.26, 0.12), (s * 0.5, -0.12, 0.08), brass, 0.005)
    for k in range(9): box('slat', (0.01, 0.018, 0.08), (-0.4 + k * 0.1, -0.25, 0.08), W('brass_d', '#6a5222', 0.5, 0.6), 0)
    finalize(); export('fender')

def fireirons():
    reset(); MATS.clear()
    iron = W('iron', '#2a2826', 0.4, 0.7); brass = W('brass', '#b08a3c', 0.3, 1.0)
    for i, x in enumerate((-0.05, 0.0, 0.05)):
        tube('rod', [(x, 0, 0.0), (x, 0.0, 0.5)], 0.007, iron, res=6); sphere('knob', 0.015, (x, 0, 0.52), brass, seg=8, rings=6)
    box('shovel', (0.07, 0.01, 0.08), (-0.05, 0, 0.02), iron, 0.002)
    box('stand', (0.18, 0.1, 0.02), (0, 0, 0.01), iron, 0.003); tube('stem', [(0, 0.04, 0.0), (0, 0.04, 0.4)], 0.008, iron, res=6)
    finalize(); export('fireirons')

def basket():
    reset(); MATS.clear()
    wk = W('wicker', '#7a5a30', 0.85); dk = W('wicker_d', '#4a3418', 0.9); cloth = W('cloth', '#c8bca0', 0.9)
    lathe('body', [(0.0, 0.0), (0.2, 0.0), (0.26, 0.2), (0.27, 0.26), (0.0, 0.26)], wk, seg=20)
    torus('rim', 0.265, 0.014, (0, 0, 0.26), dk, maj=24, mn=6)
    for k in range(4): torus('weave', 0.16 + k * 0.03, 0.007, (0, 0, 0.05 + k * 0.05), dk, maj=24, mn=4)
    lathe('rags', [(0.0, 0.22), (0.24, 0.24), (0.2, 0.32), (0.0, 0.36)], cloth, seg=12)
    finalize(); export('basket')

ALL = [diningtable, kitchentable, dresser, sideboard, bookcase, desk, dollhouse, toychest, bath, linen, hallstand, nightstand, dollchair, smallgrate, kitchenrange, gasbracket, gasolier, mantelclock, frame_l, frame_s, coalscuttle, fender, fireirons, basket]
if __name__ == '__main__':
    only = sys.argv[sys.argv.index('--') + 2:] if '--' in sys.argv else []
    for f in ALL:
        if only and f.__name__ not in only: continue
        try: f()
        except Exception:
            import traceback; traceback.print_exc(); print('FAILED', f.__name__)
