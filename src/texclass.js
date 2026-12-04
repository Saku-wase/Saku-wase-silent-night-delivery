// Material classes for the "no flat colours" pass (pure data + rules, no imports: tools/inventory_textures.cjs groups its list with the same rules).
// Every class is a tintable low-contrast detail map (public/textures/<file>.jpg, built by tools/make_textures.py from CC0 photos / generated art).
// 'detail' maps are mean-normalised grey, the old flat colour is restored through material.color (colour / mean); 'pattern' maps carry their own colours.
export const CLASSES = {
  woodD:   { tile: 0.70, kind: 'detail',  mean: 0.70, label: 'wood-dark (mahogany / walnut / oak furniture)' },
  woodP:   { tile: 0.90, kind: 'detail',  mean: 0.70, label: 'wood-painted (faded paint on doors and joinery)' },
  woodB:   { tile: 0.90, kind: 'detail',  mean: 0.70, label: 'wood-black (black-painted boards, shop fascias)' },
  woodR:   { tile: 0.80, kind: 'detail',  mean: 0.70, label: 'wood-raw (pine planks, crates, barrels, ladders)' },
  iron:    { tile: 0.80, kind: 'detail',  mean: 0.70, label: 'iron (black-painted cast iron, rust at the edges)' },
  brass:   { tile: 0.40, kind: 'detail',  mean: 0.70, label: 'brass / gilt (tarnished)' },
  leather: { tile: 0.35, kind: 'detail',  mean: 0.70, label: 'leather' },
  velvet:  { tile: 0.40, kind: 'detail',  mean: 0.70, label: 'velvet / plush (red cloth, curtains, runner)' },
  wool:    { tile: 0.35, kind: 'detail',  mean: 0.70, label: 'wool / flannel / felt (coats, blankets, rags)' },
  hessian: { tile: 0.30, kind: 'detail',  mean: 0.70, label: 'hessian / jute / canvas (sacks, straw, rope)' },
  plaster: { tile: 1.20, kind: 'detail',  mean: 0.88, label: 'whitewash / limewash / plaster' },
  stone:   { tile: 1.60, kind: 'detail',  mean: 0.70, label: 'stone (Portland, granite, masonry)' },
  slate:   { tile: 1.20, kind: 'detail',  mean: 0.70, label: 'slate / lead / coal' },
  wicker:  { tile: 0.30, kind: 'detail',  mean: 0.70, label: 'wicker' },
  porcelain:{ tile: 0.70, kind: 'detail', mean: 0.88, label: 'porcelain / enamel / bone china' },
  lace:    { tile: 0.40, kind: 'detail',  mean: 0.88, label: 'lace / cotton' },
  damask:  { tile: 0.45, kind: 'detail',  mean: 0.70, label: 'damask upholstery / wrapping paper' },
  tartan:  { tile: 0.50, kind: 'pattern', mean: 0.32, label: 'tartan wool' },
  canvas:  { tile: 0.50, kind: 'pattern', mean: 0.55, label: 'striped canvas awning' },
};
export const ATLAS = ['woodD', 'woodP', 'woodB', 'woodR', 'iron', 'leather', 'velvet', 'wool', 'hessian', 'plaster', 'stone', 'slate', 'brass', 'wicker', 'damask', 'porcelain'];

function hsl(hex) {
  const r = ((hex >> 16) & 255) / 255, g = ((hex >> 8) & 255) / 255, b = (hex & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0, s = 0;
  if (d > 1e-5) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
  return [h, s, l];
}
// hint keywords (mesh / parent names) beat colour rules
const KEY = [
  [/coal|ash\b|soot/, 'slate'],
  [/lockplate|\btap\b|knob|\brose\b|bezel|gasbracket|brass|frame_[ls].*top|top.*frame|candle|fringe/, 'brass'],
  [/strap|iron|\brod\b|grate|hoop|girder|rivet|\bball\b|kettle|pipe|gutter|rail|bars?\b/, 'iron'],
  [/\bshell\b|\bdial\b|porcelain|jug|milk|plate|bowl|cup/, 'porcelain'],
  [/\brags?\b|blanket|coat|scarf/, 'wool'],
  [/basket|wicker/, 'wicker'],
  [/clutter0/, 'wool'], [/clutter1|straw|rope|sack/, 'hessian'], [/clutter2|crate|barrel|stave|plank/, 'woodR'], [/clutter3/, 'wicker'],
  [/curtain|drape|cushion/, 'damask'],
  [/lace/, 'lace'],
  [/book|\bbag\b|boot|shoe|saddle|strop/, 'leather'],
  [/awning|canopy|tarp/, 'canvas'],
];
// explicit colour decisions where the plain colour rule would guess wrong (hex = the flat colour the game used)
const OVR = {
  0x6b7a6a: 'tartan', 0xd8d0c2: 'lace', 0x4a1618: 'damask', 0x7a1c20: 'velvet', 0x4a1c1e: 'damask', 0x381416: 'damask',
  0x2c2622: 'stone', 0x8a8070: 'plaster', 0xe0d8c8: 'plaster', 0x6a6252: 'woodP', 0x24180f: 'woodD', 0x3a2414: 'woodD', 0x3a3630: 'plaster',
  0x9a2228: 'wool', 0xa82a2e: 'damask', 0x1a2a20: 'woodB', 0x1d2a22: 'woodP', 0x2c3a30: 'woodP', 0x4a2222: 'woodP', 0x3a1416: 'woodP', 0x0e0d0c: 'woodB',
  0x9a1a1a: 'woodP', 0x1e3a20: 'wool', 0x1e3220: 'wool', 0x16261a: 'wool', 0x1f4a2e: 'damask', 0xd8b060: 'brass',
  0x111215: 'slate', 0x14120f: 'stone', 0x8a8576: 'stone', 0x7a7568: 'stone', 0x6a5a3a: 'hessian', 0x9a9484: 'plaster',
};
// hex: 0xRRGGBB (sRGB); hint: lower-case names of the mesh and its parents; dim: largest dimension in metres
export function classify(hex, hint = '', dim = 1) {
  for (const [re, c] of KEY) if (re.test(hint)) return c;
  if (OVR[hex]) return OVR[hex];
  const [H, S, L] = hsl(hex);
  if (L < 0.075 && S < 0.4) return dim > 8 ? 'slate' : 'iron';
  if (S < 0.2) {
    if (L < 0.2) return dim > 3 ? 'slate' : 'iron';
    if (L < 0.55) return dim > 3 ? 'stone' : (/cloth|sheet|bed/.test(hint) ? 'wool' : 'iron');
    return L > 0.8 ? 'plaster' : (dim > 3 ? 'stone' : 'wool');
  }
  if (H >= 36 && H <= 56 && S > 0.45 && L > 0.22) return 'brass';
  if (H < 16 || H > 335) return L < 0.12 ? 'woodD' : (dim < 0.4 && L < 0.3 ? 'leather' : (L > 0.32 && S < 0.45 ? 'wool' : 'velvet'));
  if (H < 50) {                                   // brown / tan / ochre
    if (L < 0.125) return 'woodD';
    if (L < 0.2) return dim > 1.5 ? 'woodP' : 'woodD';
    if (L < 0.5) return 'woodR';
    return dim < 0.6 ? 'hessian' : 'plaster';
  }
  if (H < 70) return L > 0.55 ? 'plaster' : 'hessian';       // dull yellow / straw
  if (H < 175) return dim > 1.2 ? 'woodP' : (dim < 0.4 && L < 0.25 ? 'leather' : 'wool');          // green: painted joinery, book cloth, felt
  if (H < 270) return dim > 1.2 ? 'slate' : (dim < 0.4 && L < 0.25 ? 'leather' : (L > 0.5 ? 'porcelain' : 'wool'));   // blue / grey-blue
  return 'damask';
}
