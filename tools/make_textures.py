#!/usr/bin/env python3
"""Builds public/textures/*.jpg (tintable detail maps, bright/dark mean-normalised) and the stage atlas from source photos.
usage: python3 -I tools/make_textures.py <ph_dir> <flux_dir> <out_dir>
 ph_dir   : Poly Haven 1k diffuse jpgs named <id>.jpg (CC0), plus the repo's public/tex/<id>/diff.jpg are used for the reused ones
 flux_dir : FLUX.1-schnell generations named <name>.webp/png (see docs/textures.md for the prompts)
Every map is made seamless (cross-blend of the half-shifted copy), resized, mean-normalised to a fixed sRGB mean and contrast-scaled, so a flat
material colour can be restored with material.color = colour / mean (see src/texlib.js). 'pattern' maps keep their own colours."""
import sys, os, json
import numpy as np
from PIL import Image
ph, flux, out = sys.argv[1:4]
repo = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
os.makedirs(out, exist_ok=True)

def load(p):
    return np.asarray(Image.open(p).convert('RGB'), dtype=np.float32) / 255.0

def seamless(a, edge=0.18):
    h, w, _ = a.shape
    b = np.roll(np.roll(a, h // 2, 0), w // 2, 1)
    def ramp(n):
        t = np.minimum(np.arange(n), np.arange(n)[::-1]) / (n * edge)   # 0 at the border -> 1 inside
        return np.clip(t, 0, 1) ** 1.0
    m = (ramp(h)[:, None] * ramp(w)[None, :])[..., None]
    m = m * m * (3 - 2 * m)
    return a * m + b * (1 - m)

def lum(a):
    return a[..., 0] * 0.2126 + a[..., 1] * 0.7152 + a[..., 2] * 0.0722

# name: (source, size, kind, contrast, mean_srgb, hue_keep, make_seamless)
SPEC = {
  'woodD':    ('ph:dark_wood',                 512, 'detail', 0.85, 0.70, 0.0, False),
  'woodP':    ('ph:distressed_painted_planks', 512, 'detail', 0.28, 0.70, 0.0, False),
  'woodB':    ('ph:black_painted_planks',      512, 'detail', 0.65, 0.70, 0.0, False),
  'woodR':    ('tex:weathered_planks',         512, 'detail', 0.80, 0.70, 0.0, False),
  'iron':     ('tex:rusty_painted_metal',      512, 'detail', 0.80, 0.70, 0.0, False),
  'leather':  ('ph:brown_leather',             256, 'detail', 0.80, 0.70, 0.0, False),
  'velvet':   ('ph:velour_velvet',             256, 'detail', 0.85, 0.70, 0.0, False),
  'wool':     ('ph:poly_wool_herringbone',     256, 'detail', 0.85, 0.70, 0.0, False),
  'hessian':  ('ph:hessian_380',               256, 'detail', 0.90, 0.70, 0.0, False),
  'plaster':  ('tex:worn_plaster_wall',        512, 'detail', 0.42, 0.88, 0.0, False),
  'stone':    ('tex:old_stone_wall',           512, 'detail', 0.60, 0.70, 0.0, False),
  'slate':    ('tex:roof_slates_02',           512, 'detail', 0.75, 0.70, 0.0, False),
  'brass':    ('flux:brass',                   256, 'detail', 0.55, 0.70, 0.0, True),
  'wicker':   ('flux:wicker',                  256, 'detail', 0.90, 0.70, 0.0, True),
  'porcelain':('flux:porcelain',               256, 'detail', 0.35, 0.88, 0.0, True),
  'lace':     ('flux:lace',                    256, 'detail', 0.70, 0.88, 0.0, True),
  'damask':   ('flux:damask',                  256, 'detail', 0.80, 0.70, 0.0, True),
  'tartan':   ('flux:tartan',                  256, 'pattern', 0.80, 0.32, 1.0, True),
  'canvas':   ('flux:canvas',                  256, 'pattern', 0.40, 0.55, 1.0, True),
}
ATLAS = ['woodD', 'woodP', 'woodB', 'woodR', 'iron', 'leather', 'velvet', 'wool', 'hessian', 'plaster', 'stone', 'slate', 'brass', 'wicker', 'damask', 'porcelain']

def src_path(s):
    k, n = s.split(':')
    if k == 'ph': return os.path.join(ph, n + '.jpg')
    if k == 'tex': return os.path.join(repo, 'public', 'tex', n, 'diff.jpg')
    for e in ('webp', 'png', 'jpg'):
        p = os.path.join(flux, n + '.' + e)
        if os.path.exists(p): return p
    raise FileNotFoundError(s)

# per-map crop (fractions x0,y0,x1,y1) and horizontal mirror, applied before the seamless blend (removes screws / vignettes / lace gaps)
CROP = {'brass': (0.16, 0.16, 0.84, 0.84), 'lace': (0.0, 0.0, 0.30, 1.0)}
MIRROR = {'lace'}
made = {}
meta = {}
for name, (src, size, kind, k, mean, hk, sl) in SPEC.items():
    a = load(src_path(src))
    if name in CROP:
        x0, y0, x1, y1 = CROP[name]; H, Wd, _ = a.shape; a = a[int(y0 * H):int(y1 * H), int(x0 * Wd):int(x1 * Wd)]
        n = min(a.shape[:2]); a = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize((max(n, a.shape[1]), n), Image.LANCZOS), dtype=np.float32) / 255.0
    if name in MIRROR: a = np.concatenate([a, a[:, ::-1]], 1); a = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize((a.shape[0], a.shape[0]), Image.LANCZOS), dtype=np.float32) / 255.0
    if sl: a = seamless(a)
    im = Image.fromarray((a * 255).astype(np.uint8)).resize((size, size), Image.LANCZOS)
    a = np.asarray(im, dtype=np.float32) / 255.0
    y = lum(a)
    if kind == 'detail':
        # keep mid/high frequency detail (grain, weave, scratches); damp the photo's large blotches, then fix the contrast to a low, sooty level
        F = np.fft.fft2(y); fy = np.fft.fftfreq(size)[:, None] * size; fx = np.fft.fftfreq(size)[None, :] * size
        r = np.sqrt(fx * fx + fy * fy); lowmask = 1.0 / (1.0 + (r / 3.0) ** 4)
        lowp = np.real(np.fft.ifft2(F * lowmask)); hp = y - lowp
        v = hp + 0.25 * (lowp - lowp.mean())
        v = (v - v.mean()) / max(1e-4, v.std())
        v = np.tanh(v / 1.3) * 1.3; v = v - v.mean()               # soft-clip the heavy tails (peeling patches, chips) so no blot goes black
        v = v / max(1e-4, v.std())
        g = np.clip(mean + v * 0.125 * k, 0, 1)
        o = np.stack([g, g, g], -1)
    else:
        yy = lum(a)[..., None]; sat = 0.62
        a2 = yy + (a - yy) * sat                                    # desaturated: sooty and faded, not photo-clean
        a2 = a2 * (mean / max(1e-3, float(lum(a2).mean())))
        o = np.clip(a2.mean((0, 1)) + (a2 - a2.mean((0, 1))) * k, 0, 1)
    made[name] = o
    meta[name] = {'mean': float(lum(o).mean()), 'kind': kind, 'size': size}
    Image.fromarray((o * 255).astype(np.uint8)).save(os.path.join(out, name + '.jpg'), quality=80, optimize=True)

# stage atlas: 4x4 cells of 256px (detail classes only, all with the same mean so cell bleeding is invisible)
at = Image.new('RGB', (1024, 1024))
for i, n in enumerate(ATLAS):
    c = Image.fromarray((made[n] * 255).astype(np.uint8)).resize((256, 256), Image.LANCZOS)
    at.paste(c, ((i % 4) * 256, (i // 4) * 256))
at.save(os.path.join(out, 'atlas.jpg'), quality=80, optimize=True)
meta['_atlas'] = ATLAS
json.dump(meta, open(os.path.join(out, 'meta.json'), 'w'), indent=1)
print({k: round(v['mean'], 3) for k, v in meta.items() if k != '_atlas'})
tot = sum(os.path.getsize(os.path.join(out, f)) for f in os.listdir(out) if f.endswith('.jpg'))
print('total jpg bytes', tot)
