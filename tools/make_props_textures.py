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
for s in (-1, 1):
    cu = 0.5 + s * 0.158
    ell(cu, 0.45, 0.085, 0.075, (250, 248, 244), (70, 48, 40), 3)                    # eye white (painted, big and round)
    ell(cu, 0.448, 0.05, 0.05, (63, 111, 150)); ell(cu, 0.448, 0.025, 0.025, (8, 8, 10)); ell(cu + 0.016, 0.468, 0.011, 0.011, (255, 255, 255))
    d.arc((U(cu - 0.09), V(0.54), U(cu + 0.09), V(0.37)), 200, 340, fill=(40, 26, 20), width=6)   # upper lid line
    d.arc((U(cu - 0.09), V(0.60), U(cu + 0.09), V(0.54)), 205, 335, fill=(90, 60, 50), width=5)    # brow
    ell(0.5 + s * 0.215, 0.30, 0.08, 0.06, (232, 150, 140, 140))                                      # rosy cheek
ell(0.5, 0.345, 0.012, 0.016, (225, 190, 175, 150))                                                   # nose shade
d.arc((U(0.41), V(0.31), U(0.59), V(0.19)), 20, 160, fill=(170, 45, 55), width=9)                    # small painted smile
random.seed(11)
for _ in range(7):   # hairline cracks
    u, v = random.uniform(0.25, 0.75), random.uniform(0.2, 0.8); pts = [(U(u), V(v))]
    for k in range(random.randint(5, 9)):
        u += random.uniform(-0.03, 0.03); v += random.uniform(-0.04, 0.02); pts.append((U(u), V(v)))
    d.line(pts, fill=(70, 62, 58, 170), width=1)
im = im.filter(ImageFilter.GaussianBlur(0.8)); im.save(os.path.join(OUT, 'doll_face.png'))
print('textures written to', OUT)
