# Offline texture painter for the props (needs Pillow; the PNGs are committed in tools/props_assets/, so Blender never needs Pillow).
#   python3 tools/make_props_textures.py
import os, random, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'props_assets'); os.makedirs(OUT, exist_ok=True)
FD = '/usr/share/fonts/truetype/liberation/'
def font(style, size):
    for f in (FD + 'LiberationSerif-%s.ttf' % style, '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'):
        if os.path.exists(f): return ImageFont.truetype(f, size)
    return ImageFont.load_default()
random.seed(5)

def paper(w, h):
    im = Image.new('RGB', (w, h), (232, 217, 180)); px = im.load()
    for y in range(h):
        for x in range(w):
            n = random.randint(-7, 7); px[x, y] = tuple(max(0, min(255, c + n)) for c in px[x, y])
    d = ImageDraw.Draw(im, 'RGBA')
    for _ in range(14):   # foxing stains
        x, y, r = random.randint(0, w), random.randint(0, h), random.randint(6, 22)
        d.ellipse((x - r, y - r, x + r, y + r), fill=(150, 110, 60, random.randint(14, 34)))
    for edge in range(10):   # darker, worn edges
        a = 70 - edge * 7; d.rectangle((edge, edge, w - 1 - edge, h - 1 - edge), outline=(110, 80, 45, max(a, 0)))
    return im.filter(ImageFilter.GaussianBlur(0.6))

def tag(name, lines):
    w, h = 256, 128; im = paper(w, h); d = ImageDraw.Draw(im); ink = (38, 26, 20)
    d.rectangle((6, 6, w - 7, h - 7), outline=ink, width=2); d.rectangle((10, 10, w - 11, h - 11), outline=ink, width=1)
    y = 14
    for text, style, size, spacing in lines:
        f = font(style, size); tw = sum(d.textlength(c, font=f) + spacing for c in text) - spacing
        x = (w - tw) / 2
        for c in text:
            d.text((x, y), c, font=f, fill=ink); x += d.textlength(c, font=f) + spacing
        y += size + 4
        if text == 'TOYMAKER': d.line((40, y - 2, w - 40, y - 2), fill=ink, width=1); y += 3
    im.save(os.path.join(OUT, name))

tag('tag_28.png', [('TOYMAKER', 'Bold', 26, 3), ('No. 28', 'Bold', 22, 1), ('LAST YEAR', 'Regular', 17, 3), ('MENDED', 'Italic', 17, 4)])
tag('tag_9.png', [('TOYMAKER', 'Bold', 32, 3), ('No. 9', 'Bold', 30, 1), ('THIS YEAR', 'Regular', 24, 3)])

# porcelain doll face, planar front projection: u = 0.5 + x/(1.9R), v = 0.5 + (z - 0.02R)/(2.3R); outer 8% is plain porcelain
S = 512; im = Image.new('RGB', (S, S), (243, 238, 230)); d = ImageDraw.Draw(im, 'RGBA')
U = lambda x: x * S; V = lambda v: (1 - v) * S
def ell(u, v, ru, rv, fill, outline=None, width=1): d.ellipse((U(u - ru), V(v + rv), U(u + ru), V(v - rv)), fill=fill, outline=outline, width=width)
random.seed(11)
for s in (-1, 1):
    cu = 0.5 + s * 0.158; ev = 0.535                                                                   # eyes sit at z = 0.1R on the sculpt
    ell(cu, ev + 0.045, 0.085, 0.03, (236, 200, 190, 120))                                              # lid shadow
    ell(cu, ev, 0.082, 0.062, (252, 250, 246), (60, 40, 34), 4)                                         # sclera, painted outline
    ell(cu, ev - 0.004, 0.051, 0.051, (63, 111, 150), (28, 56, 84), 4); ell(cu, ev - 0.004, 0.026, 0.026, (6, 8, 12))
    ell(cu + 0.017, ev + 0.02, 0.012, 0.012, (255, 255, 255)); ell(cu - 0.014, ev - 0.02, 0.006, 0.006, (255, 255, 255, 200))
    d.arc((U(cu - 0.092), V(ev + 0.085), U(cu + 0.092), V(ev - 0.07)), 195, 345, fill=(30, 20, 16), width=9)        # upper lashline
    for k in range(4):                                                                                  # lashes flicking outward
        a = math.radians(205 + k * 12 if s > 0 else 335 - k * 12); x0 = cu + 0.092 * math.cos(a) * (1 if s > 0 else 1); y0 = ev - 0.07 * math.sin(a) * 0 + 0.02
        d.line((U(cu + s * (0.07 + k * 0.006)), V(ev + 0.05 - k * 0.012), U(cu + s * (0.1 + k * 0.006)), V(ev + 0.06 - k * 0.018)), fill=(30, 20, 16), width=3)
    d.arc((U(cu - 0.09), V(ev + 0.13), U(cu + 0.09), V(ev + 0.03)), 200, 340, fill=(150, 105, 90, 200), width=3)   # lid crease
    d.arc((U(cu - 0.075), V(ev + 0.0), U(cu + 0.075), V(ev - 0.095)), 20, 160, fill=(120, 90, 80, 140), width=2)   # lower lid
    d.arc((U(cu - 0.1), V(0.72), U(cu + 0.1), V(0.58)), 205, 335, fill=(92, 60, 44), width=8)           # brow
    ell(0.5 + s * 0.2, 0.385, 0.078, 0.06, (232, 140, 132, 150))                                         # rosy cheek
    d.ellipse((U(0.5 + s * 0.022 - 0.008), V(0.352 + 0.008), U(0.5 + s * 0.022 + 0.008), V(0.352 - 0.008)), fill=(120, 80, 70, 200))   # nostril
ell(0.5, 0.375, 0.03, 0.026, (226, 188, 170, 130)); ell(0.5, 0.405, 0.008, 0.03, (255, 255, 255, 110))   # nose tip shade and highlight
ell(0.5, 0.282, 0.05, 0.02, (176, 50, 60)); d.line((U(0.452), V(0.282), U(0.548), V(0.282)), fill=(110, 25, 35), width=2)   # small painted mouth
ell(0.5, 0.272, 0.022, 0.009, (205, 90, 95))
for _ in range(8):   # hairline cracks (darker, longer)
    u, v = random.uniform(0.25, 0.75), random.uniform(0.15, 0.85); pts = [(U(u), V(v))]
    for k in range(random.randint(7, 12)):
        u += random.uniform(-0.03, 0.03); v += random.uniform(-0.05, 0.02); pts.append((U(u), V(v)))
    d.line(pts, fill=(60, 52, 48, 215), width=2 if _ % 3 == 0 else 1)
im = im.filter(ImageFilter.GaussianBlur(0.8)); im.save(os.path.join(OUT, 'doll_face.png'))
print('textures written to', OUT)
