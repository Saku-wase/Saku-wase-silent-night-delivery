#!/usr/bin/env python3
"""Subset the bundled OFL fonts to the characters the game actually uses.

  python3 scripts/subset-fonts.py           download originals (cached in scripts/.fontcache), subset -> src/fonts/*.woff2
  python3 scripts/subset-fonts.py --check   report Japanese characters used in src/ that are missing from a subset (exit 1 if any)

Needs: pip install fonttools brotli
Fonts whose OFL declares a Reserved Font Name (UnifrakturMaguntia, IM Fell DW Pica) get an internal
family rename ("SND Fraktur", "SND Fell Pica") as the OFL requires for modified versions.
"""
import glob, os, re, sys, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'scripts', '.fontcache')
OUT = os.path.join(ROOT, 'src', 'fonts')
RAW = 'https://raw.githubusercontent.com/google/fonts/main/ofl/'

# key: (google/fonts dir, source file, output file, script group, internal rename or None)
FONTS = {
  'fraktur':  ('unifrakturmaguntia', 'UnifrakturMaguntia-Book.ttf', 'fraktur.woff2',   'latin', ('SND Fraktur', 'Regular')),
  'fell':     ('imfelldwpica',       'IMFePIrm28P.ttf',              'fell-r.woff2',     'latin', ('SND Fell Pica', 'Regular')),
  'fell-i':   ('imfelldwpica',       'IMFePIit28P.ttf',              'fell-i.woff2',     'latin', ('SND Fell Pica', 'Italic')),
  'decol':    ('kaiseidecol',        'KaiseiDecol-Bold.ttf',         'decol-700.woff2',  'jp',    None),
  'zenantique': ('zenantique',       'ZenAntique-Regular.ttf',       'zenantique.woff2', 'jp',    None),
  'zen500':   ('zenoldmincho',       'ZenOldMincho-Medium.ttf',      'zen-500.woff2',    'jp',    None),
  'zen700':   ('zenoldmincho',       'ZenOldMincho-Bold.ttf',        'zen-700.woff2',    'jp',    None),
  'tegomin':  ('newtegomin',         'NewTegomin-Regular.ttf',       'tegomin.woff2',    'jp',    None),
}

def is_jp(c):
    o = ord(c)
    return (0x3000 <= o <= 0x30FF) or (0x4E00 <= o <= 0x9FFF) or (0xFF00 <= o <= 0xFFEF)

def source_chars():
    s = set()
    files = glob.glob(os.path.join(ROOT, 'src', '**', '*.js'), recursive=True) + [os.path.join(ROOT, 'index.html')]
    for ext in ('json', 'txt', 'md'):
        files += glob.glob(os.path.join(ROOT, 'src', '**', '*.' + ext), recursive=True)
    for f in files:
        if '.generated.' in f: continue
        s |= {c for c in open(f, encoding="utf8").read() if ord(c) > 127}
    return s

def base_set():
    s = {chr(i) for i in range(0x20, 0x7F)}
    s |= {chr(i) for i in range(0x3041, 0x3097)} | {chr(i) for i in range(0x30A1, 0x30FB)}   # hiragana, katakana
    s |= set('、。「」『』（）……！？・ー〜～ー　＋／：') | {'・', 'ー', '゛', '゜'}
    s |= {chr(i) for i in range(0xFF10, 0xFF1A)} | {chr(i) for i in range(0xFF21, 0xFF3B)} | {chr(i) for i in range(0xFF41, 0xFF5B)}
    return s

def charset(group):
    src = source_chars()
    s = base_set() | src
    if group == 'latin':
        s = {c for c in s if ord(c) < 0x3000}
    return s

def fetch(d, fn):
    os.makedirs(CACHE, exist_ok=True)
    p = os.path.join(CACHE, fn)
    if not os.path.exists(p):
        print('download', d + '/' + fn)
        urllib.request.urlretrieve(RAW + d + '/' + fn, p)
    return p

def rename(font, fam, sub):
    from fontTools.ttLib import TTFont
    n = font['name']
    ps = fam.replace(' ', '') + '-' + sub
    n.names = [r for r in n.names if r.nameID not in (1, 2, 3, 4, 6, 16, 17, 0, 7)]   # drop names carrying the RFN and the trademark
    for pid, eid, lid in ((3, 1, 0x409), (1, 0, 0)):
        n.setName(fam, 1, pid, eid, lid); n.setName(sub, 2, pid, eid, lid)
        n.setName(fam + ' ' + sub, 4, pid, eid, lid); n.setName(ps, 6, pid, eid, lid); n.setName(ps + ';subset', 3, pid, eid, lid)
        n.setName('Subset of an SIL OFL 1.1 font, renamed because the original declares a Reserved Font Name. See licenses/fonts/.', 0, pid, eid, lid)

def build():
    from fontTools import subset
    from fontTools.ttLib import TTFont
    os.makedirs(OUT, exist_ok=True)
    tot = 0
    for key, (d, fn, out, grp, ren) in FONTS.items():
        src = fetch(d, fn)
        chars = charset(grp)
        opt = subset.Options(); opt.flavor = 'woff2'; opt.layout_features = ['kern','liga','calt','locl','ccmp','vert','vrt2','palt','halt','vkrn','mark','mkmk']; opt.name_IDs = ['*']; opt.notdef_outline = True; opt.hinting = False
        opt.drop_tables += ['DSIG']
        f = subset.load_font(src, opt)
        sb = subset.Subsetter(opt); sb.populate(text=''.join(sorted(chars))); sb.subset(f)
        if ren: rename(f, *ren)
        dst = os.path.join(OUT, out)
        subset.save_font(f, dst, opt)
        sz = os.path.getsize(dst); tot += sz
        print(f'{key:8s} {out:18s} {sz/1024:7.1f} KiB  glyphs={len(f.getGlyphOrder())}')
    print(f'total {tot/1024:.1f} KiB')
    # Vite (assetsInlineLimit:0) would emit the woff2 as separate files, so also write them as base64 data URIs in a JS module
    import base64
    with open(os.path.join(OUT, 'fonts.generated.js'), 'w') as g:
        g.write('// generated by scripts/subset-fonts.py (npm run fonts); do not edit\nexport default {\n')
        for key, (d, fn, out, grp, ren) in FONTS.items():
            b = base64.b64encode(open(os.path.join(OUT, out), 'rb').read()).decode()
            g.write(f'  {key!r}: "data:font/woff2;base64,{b}",\n')
        g.write('};\n')

def canvas_strings():
    """string literals passed to fillText/strokeText in src/ (for the report only: the check below scans every character of src/ anyway)"""
    out = set()
    for f in glob.glob(os.path.join(ROOT, 'src', '**', '*.js'), recursive=True):
        if '.generated.' in f: continue
        for m in re.finditer(r"(?:fillText|strokeText)\(\s*(['\"`])(.*?)\1", open(f, encoding='utf8').read()): out.add(m.group(2))
    return out

def check():
    from fontTools.ttLib import TTFont
    allsrc = source_chars()
    cv = ''.join(canvas_strings())
    print(f'canvas strings scanned: {len(canvas_strings())} literals, {len({c for c in cv if ord(c) > 127})} non-ASCII chars (all non-ASCII chars of src/ are checked, canvas ones included)')
    bad = 0; absent = 0
    for key, (d, fn, out, grp, ren) in FONTS.items():
        # Japanese fonts must cover every Japanese char; the Latin faces must cover every non-ASCII Latin-range char (ASCII is always in the base set)
        src = {c for c in allsrc if is_jp(c)} if grp == 'jp' else {c for c in allsrc if 127 < ord(c) < 0x3000}
        cm = TTFont(os.path.join(OUT, out)).getBestCmap()
        miss = sorted(c for c in src | {chr(i) for i in range(0x20, 0x7F)} if ord(c) not in cm) if grp == 'latin' else sorted(c for c in src if ord(c) not in cm)
        orig = TTFont(fetch(d, fn)).getBestCmap() if miss else {}
        drop = [c for c in miss if ord(c) in orig]
        gone = [c for c in miss if ord(c) not in orig]
        for c in drop: print(f'MISSING {key}: U+{ord(c):04X} {c} (in the original font, dropped from the subset)')
        if grp == 'jp':
            for c in gone: print(f'note    {key}: U+{ord(c):04X} {c} has no glyph in the original font either (falls back to the next family in the stack)')
        bad += len(drop); absent += len(gone)
        print(f'{key}: {len(src)} {"Japanese" if grp == "jp" else "non-ASCII Latin"} chars in source, {len(drop)} missing from subset, {len(gone)} absent from original')
    print('TOTAL MISSING:', bad)
    return 1 if bad else 0

if __name__ == '__main__':
    if '--check' in sys.argv: sys.exit(check())
    build()
