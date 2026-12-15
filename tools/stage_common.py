"""Shared helpers for the stage scripts (bpy side). Axes: Blender X = three x, Blender Y = -three z, Blender Z = three y; 1 BU = 1 m."""
import json, math, os, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
sys.path.insert(0, os.path.join(ROOT, 'tools'))


def script_args():
    a = sys.argv
    return a[a.index('--') + 1:] if '--' in a else []


def parse(argv, spec):
    """spec: {'--flag': default}; bool defaults are switches, others take one value."""
    out = dict(spec)
    i = 0
    while i < len(argv):
        k = argv[i]
        if k not in spec:
            raise SystemExit('unknown argument ' + k)
        if isinstance(spec[k], bool):
            out[k] = True
        else:
            i += 1
            out[k] = type(spec[k])(argv[i]) if spec[k] is not None else argv[i]
        i += 1
    return out


def registry():
    """tools/stage_areas.json: one entry per area (blend, json, kit, bounds, required ...)"""
    with open(os.path.join(ROOT, 'tools/stage_areas.json')) as f:
        return json.load(f)


def refs():
    """tools/stage_refs.json (written by tools/stage_refs.mjs from src/stageconst.js): constants and outlines for the 90_reference collection"""
    with open(os.path.join(ROOT, 'tools/stage_refs.json')) as f:
        return json.load(f)


def chunk_of(cfg, z):
    """chunk of an item by z (kit chunk with several chunks: the registry rectangles); None when the area has one chunk or none"""
    ch = cfg.get('chunks')
    if not ch or len(ch) < 2:
        return None
    for n, r in ch.items():
        if r['z0'] <= z < r['z1']:
            return n
    return list(ch)[-1]


def to_bl(x, y, z):      # three (x, y up, z south) -> Blender
    return (x, -z, y)


def from_bl(v):          # Blender -> three (x, y, z)
    return (v[0], v[2], -v[1])


TYPES = 'building stall cart crate barrel sack post chestnut hay planks cluster lamp festoon lanternString barrow hideBarrel npcStart npcPost path litter trough signPost pillarBox cab bench churns'.split()
REQUIRED = ['tut.barrow', 'npc.tut_start', 'npc.drunk_post', 'path.drunk_wander']   # (tut.barrel moved to alley.blend)
# params per type: name -> default (None = no default / list)
PARAMS = {
    'stall': {'w': 2.4, 'broken': False, 'cloth': '#5a3a2a', 'stripes': '', 'goods': '', 'lanterns': [], 'snowRing': False},
    'cart': {'hex': '#5a4632', 'snowRing': False},
    'crate': {'s': 0.6, 'hex': '#6a5438'},
    'barrel': {'h': 0.9, 'hex': '#4a3420', 'tilt': 0.0},
    'sack': {'hex': '#6a5a3a', 's': 1.0},
    'post': {'h': 4.5, 'r': 0.05},
    'lamp': {'pool': 7.0, 'lit': True, 'h': 3.2, 'light': 'steady'},
    'festoon': {'n': 5, 'sag': 0.5},
    'lanternString': {'n': 8, 'sag': 1.4, 'bunting': False},
    'cluster': {'kind': ''},
    'building': {'u0': 0.0, 'len': 0.0, 'style_json': '', 'shops_json': '', 'pipes': [], 'extra_json': ''},
    'path': {'speed': 0.9, 'pause': 2.4},
    'hideBarrel': {'r': 0.52, 'h': 1.5},
    'chestnut': {}, 'hay': {}, 'planks': {}, 'barrow': {}, 'npcStart': {}, 'npcPost': {},
}
COMMON = ('type', 'col', 'cover')
LIGHT_STATES = ('steady', 'pulse', 'flicker', 'off')   # custom property `light` of a lamp / lantern (looks only: see detail_loop/lamp_states.md)
# ---- v2 (lane kit) types: params per type; name -> default
PARAMS.update({
    'lbarrel': {'tilt': False},
    'lcrate': {'up': False},
    'handcart': {},
    'litterLane': {'kind': 'cluster', 'jit': False, 'dir': 1.0},
    'lantern': {'lit': True, 'light': 'steady'},
    'washLine': {'phase': 0.0},
    'stranger': {}, 'passerby': {}, 'stash': {},
})
# ---- alley (chunk kit, v2): litter patches, laundry lines, the constable's patrol (scan0/scanN: pauses in s, vN/v: speeds in m/s, sway: m), the tutorial spots
PARAMS.update({
    'litter': {'r': 3.0, 'n': 12, 'seed': 1},
    'laundry': {'seed': 1},
    'constable': {'scan0': 2.2, 'scanN': 2.6, 'vN': 2.0, 'v': 2.6, 'sway': 0.15},
    'tutSpot2': {}, 'tutSpot3': {},
})
# ---- road (chunk kit, v2): trough / sign post / pillar box / cab props, the overturned dray (anchor: only its z is data)
PARAMS.update({
    'trough': {}, 'pillarBox': {}, 'cab': {}, 'dray': {},
    'signPost': {'idx': 0, 'w': 0.9, 'h': 0.28, 'y': 2.3},
})
ANCHOR_X = {'dray': -28.0}   # an anchor that exports only z keeps this x (DRAY.x)
# ---- station (chunk kit, v2): the platform bench and the row of milk churns (n, 0.5 m apart along +x); the cart, litter and luggage cluster reuse the market / alley types
PARAMS.update({
    'bench': {}, 'churns': {'n': 3},
})


# ---- decals (phase 1): the types and the host faces come from tools/stage_refs.json (written by tools/stage_refs.mjs from src/structrules.js / src/stageconst.js: one source)
def decal_types():
    return refs()['decalTypes']


def faces_of(area):
    """{face id: {ox, oz, nx, nz, len, h, chunk}} of the host faces the area owns"""
    return refs()['areas'].get(area, {}).get('faces', {})


def face_uv(f, x, z):
    """three-space world (x, z) -> (u along the wall, d along the normal) in the face's frame (structrules.js faceUV)"""
    return (x - f['ox']) * f['nz'] - (z - f['oz']) * f['nx'], (x - f['ox']) * f['nx'] + (z - f['oz']) * f['nz']


def face_pt(f, u, d):
    return f['ox'] + u * f['nz'] + d * f['nx'], f['oz'] - u * f['nx'] + d * f['nz']
