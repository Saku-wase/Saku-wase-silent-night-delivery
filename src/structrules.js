// Structure rules (pure: no THREE, no DOM). blender_structures_design.md section 4: what the game derives from the structure data. Phase 1: decals (bills, notices, signs, plates, the wall lamp).
// A decal is a card on a code-owned host face (src/stageconst.js FACES): { id, type, host, u, v, p }. Its world pose is derived from the host frame, so it follows its wall.
import { FACES, ROAD } from './stageconst.js';
const r6 = v => Math.round(v * 1e6) / 1e6;

// per type: default params and the one fixed property that matters to the budget / the lints. `mats` = the chunk material keys the builder uses (stage_check lints them against
// the chunk's baseline in tools/stage_budget.json); `scene` = built into the lane scene (merged per material by src/decals.js) instead of a stage chunk.
// Enums (`enum`) are the existing atlases only: a new name or word is a code change (atlas redraw), never data (design Q10).
export const DECAL_TYPES = {
  sign:        { mats: ['vc', 'sign'],            p: { w: 1.2, h: 0.3, idx: 0, d: 0.1 }, enums: { idx: 16 } },                  // enamel shop sign from the SIGNS atlas (stagekit.js), on a dark board
  timetable:   { mats: ['vc', 'glassD'],          p: { w: 1.6, h: 1.2 } },                                                       // station timetable board (frame + dark glass)
  wallClock:   { mats: ['vc', 'lampG'],           p: {} },                                                                       // station wall clock (dial, glass, hands); u, v = the centre
  plate:       { mats: ['vc', 'fascia'],          p: { row: 9, w: 1.2, h: 0.17 }, enums: { row: 10 } },                        // street-name plate from the fascia atlas rows (stagedeco.js), on a bracket
  wallLamp:    { mats: ['vc', 'lampG', 'add', 'addSoft'], p: { light: 'steady' }, lamp: true },                                // wall-bracket gas lamp: registers a lampstate lamp, a light point and a post lampPos slot
  numberPlate: { mats: [],                        p: { text: 'No. 9', d: 0.12 }, texts: ['No. 9', '28'] },                      // brass house-number plate (own mesh, own texture)
  notice:      { scene: true, p: { d: 0.305, curl: true, rz: 0 } },                                                              // police notice (policeNotice texture, curled corner)
  bill:        { scene: true, p: { d: 0.305, rz: 0 } },                                                                          // layered torn bills card (billsTex)
  billTorn:    { scene: true, p: { d: 0.025, cell: 0, scale: 1 }, enums: { cell: 4 }, rnd: true },                              // low / high torn bills (clutter.js atlas); the tilt is drawn from the clutter stream in id order
};
export const LIGHT_STATES = ['steady', 'pulse', 'flicker', 'off'];
export const decalParams = (it) => ({ ...(DECAL_TYPES[it.type] ? DECAL_TYPES[it.type].p : {}), ...(it.p || {}) });

// a host is the id of a facade of a data building (derived from the structures: `faces`) or a code-owned face of FACES (the lane). `faces` = deriveStructures(J).faces
export const faceOf = (host, faces) => { const f = (faces && faces[host]) || FACES[host]; if (!f) throw new Error('structrules: unknown host face ' + host); return f; };
// face frame -> world: u along the wall, d along the normal (stagekit.js Frame.pt)
export const facePt = (f, u, d) => [r6(f.ox + u * f.nz + d * f.nx), r6(f.oz - u * f.nx + d * f.nz)];
// world -> face frame (the inverse; used by the Blender exporter's python twin)
export const faceUV = (f, x, z) => ({ u: r6((x - f.ox) * f.nz - (z - f.oz) * f.nx), d: r6((x - f.ox) * f.nx + (z - f.oz) * f.nz) });
// the world pose of a decal: position of the card (x, y, z), the facing angle about y (the plane's +z turned to the host normal: atan2(nx, nz)), the roll about its own normal (rz, radians)
export function decalPoseOn(f, it) {   // on an explicit face frame (a moved wall: the decal follows)
  const p = decalParams(it), [x, z] = facePt(f, it.u, p.d || 0);
  return { x, y: it.v, z, ry: Math.atan2(f.nx, f.nz), rz: (p.rz || 0) * Math.PI / 180, nx: f.nx, nz: f.nz };
}
export const decalPose = (it, faces) => decalPoseOn(faceOf(it.host, faces), it);
// validation shared by the node lints and the game (throws on a broken item): host exists and belongs to the area, enums in range, texts known
export function checkDecal(it, area, faces) {
  const T = DECAL_TYPES[it.type]; if (!T) throw new Error(`${it.id}: unknown decal type ${it.type}`);
  const f = faceOf(it.host, faces); if (area && f.area !== area) throw new Error(`${it.id}: host ${it.host} belongs to ${f.area}, not ${area}`);
  const p = decalParams(it);
  for (const [k, n] of Object.entries(T.enums || {})) if (!Number.isInteger(p[k]) || p[k] < 0 || p[k] >= n) throw new Error(`${it.id}: ${k} must be an integer 0..${n - 1} (the atlas has ${n}), is ${p[k]}`);
  if (T.texts && !T.texts.includes(p.text)) throw new Error(`${it.id}: text must be one of ${T.texts.join(' / ')} (an atlas / texture of the game), is ${JSON.stringify(p.text)}`);
  if (T.lamp && !LIGHT_STATES.includes(p.light)) throw new Error(`${it.id}: light must be one of ${LIGHT_STATES.join(' / ')}`);
  for (const k of Object.keys(it.p || {})) if (!(k in T.p) && k !== 'rz') throw new Error(`${it.id}: unknown parameter ${k} for ${it.type}`);
  return true;
}
// decals of one area file (v3), with their poses; v1 / v2 files have none
export function deriveDecals(J, area, faces) {
  const list = (J.decals || []).map(it => { checkDecal(it, area || J.area, faces); return { ...it, p: decalParams(it), face: faceOf(it.host, faces), pose: decalPose(it, faces) }; });
  const byHost = (h) => list.filter(d => d.host === h), byType = (t) => list.filter(d => d.type === t);
  return { list, byHost, byType };
}

// ============================================================ ground (phase 2): roads, kerbs, pavements, ground planes, puddles
// `ground[]` of an area file (collection 05_ground / 06_roads in Blender): flat items on the floor, each a box (x0 x1 z0 z1), a point (x, z) or a 2-point line (a, b); `p` = the parameters of the type.
// The game keeps every builder and feeds it these values; the derived dependents (kerbs, flags, wet streaks, keep-out zones, drift runs, puddle sites) are rules (stage.js, exterior.js, puddles.js).
// shape: 'box' = x0 x1 z0 z1 (a roadStrip is a z range: its x extent is the road, ROAD in stageconst.js; a pavement is x0 x1 and the z of its centre); 'point' = x z; 'line' = a, b (x, z pairs).
// `areas` = the area files that may hold the type; `mats` = the chunk material keys the builder uses (stage_lint checks them against the chunk's baseline in tools/stage_budget.json).
export const GROUND_TYPES = {
  roadStrip:   { shape: 'box',   areas: ['station', 'road'], mats: ['ground', 'flags', 'stone', 'vc'], xRoad: true, ints: ['litterN'], p: { ruts: [-30.5, -27.6], litterR: 3, litterN: 10, litterSeed: null } },   // carriageway, pavements, kerbs, ruts, wet discs, kerb drifts, litter (x is the road: ROAD)
  groundPlane: { shape: 'box',   areas: ['market', 'alley'], mats: ['ground'], p: {} },                                                  // the walkable ground plane of a zone
  apron:       { shape: 'box',   areas: ['market'], mats: ['flags'], p: { h: 0.12, alleyCut: false } },                                  // worn flagged apron round the market (alleyCut: leaves the alley mouth open and caps its east end)
  poolField:   { shape: 'box',   areas: ['market'], mats: ['vc'], ints: ['n', 'seed'], p: { n: 10, seed: 21 } },                                              // n dark ground pools scattered in the box
  patch:       { shape: 'box',   areas: ['market'], mats: ['flags'], p: { h: 0.02 } },                                                  // a paving patch
  driftField:  { shape: 'box',   areas: ['market'], mats: [], snow: true, ints: ['n', 'seed'], p: { n: 7, seed: 3 } },                                      // n loose snow drifts along the box (x: evenly, z: hashed); one snow draw each
  breakup:     { shape: 'box',   areas: ['market'], mats: ['vc'], ints: ['seed'], p: { seed: 5 } },                                                     // cobble tones, old snow, trails, ruts, wall piles (rut and trail items belong to it)
  rut:         { shape: 'line',  areas: ['market'], mats: ['vc'], p: { bend: 0 } },                                                     // a wheel rut of the breakup: a to b, bend = the phase of its sideways swing
  trail:       { shape: 'line',  areas: ['market'], mats: ['vc'], p: {} },                                                              // a footprint trail of the breakup: a to b
  clutterField:{ shape: 'box',   areas: ['market'], mats: ['clutter0', 'clutter1', 'clutter2', 'clutter3'], ints: ['seed'], p: { seed: 9 } },           // scattered leaves, straw, planks and baskets (four instanced meshes)
  channel:     { shape: 'box',   areas: ['alley'], mats: ['vc'], p: { hex: '#14110e', h: 0.012 } },                                      // a dark drainage channel on the alley floor
  laneStreet:  { shape: 'box',   areas: ['lane'], mats: [], zFixed: [-3.6, -1.0], p: {} },                                                  // the lane's crowned carriageway + kennel + wet streaks + granite kerbs (x0 x1; z is the lane)
  pavement:    { shape: 'box',   areas: ['lane'], mats: [], p: {}, band: 0.95 },                                                         // a pavement bed with its bevelled flags (x0 x1, z = the centre of the band)
  puddle:      { shape: 'point', areas: ['lane'], mats: [], p: { rx: 0.45, rz: 0.24, rot: 0 } },                                          // a listed reflecting puddle (rx, rz: radii before the x2 of puddles.js; rot in radians)
  puddleSmall: { shape: 'point', areas: ['lane'], mats: [], p: { sx: 0.5, sz: 0.14, flip: false } },                                     // a small non-reflective pavement / kerb puddle (clutter.js)
  coalHole:    { shape: 'point', areas: ['lane'], mats: [], p: {} },                                                                     // an iron coal-hole cover on the pavement (instanced, one call)
};
// a roadStrip's x is the road (ROAD, code-owned), a laneStreet's z is the carriageway: the items carry only the free extent, the derived item all four
export const withExtent = (it) => { const T = GROUND_TYPES[it.type] || {}; return { ...it, ...(T.xRoad ? { x0: ROAD.w0, x1: ROAD.e1 } : {}), ...(T.zFixed ? { z0: T.zFixed[0], z1: T.zFixed[1] } : {}) }; };
export const groundParams = (it) => { const D = (GROUND_TYPES[it.type] || {}).p || {}, o = { ...D, ...(it.p || {}) }; if (it.type === 'roadStrip' && o.litterSeed === null) o.litterSeed = it.z0; return o; };
const nat = id => id.split(/(\d+)/).map(t => /^\d+$/.test(t) ? +t : t);
export const natCmpId = (a, b) => { const x = nat(a.id), y = nat(b.id); for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1; return x.length - y.length; };
const fin = (...v) => v.every(Number.isFinite);
export function checkGround(it, area) {
  const T = GROUND_TYPES[it.type]; if (!T) throw new Error(`${it.id}: unknown ground type ${it.type}`);
  if (area && !T.areas.includes(area)) throw new Error(`${it.id}: ${it.type} is not allowed in ${area} (allowed in ${T.areas.join(' / ')})`);
  const p = groundParams(it);
  for (const k of Object.keys(it.p || {})) if (!(k in T.p)) throw new Error(`${it.id}: unknown parameter ${k} for ${it.type}`);
  if (T.shape === 'box') {
    const e = withExtent(it); if (!fin(e.x0, e.x1, e.z0, e.z1)) throw new Error(`${it.id}: needs numbers ${T.xRoad ? '' : 'x0 x1 '}${T.zFixed ? '' : 'z0 z1'}`.trim());
    if (!(e.x1 > e.x0)) throw new Error(`${it.id}: x1 must be larger than x0`); if (!(e.z1 > e.z0)) throw new Error(`${it.id}: z1 must be larger than z0`);
  }
  else if (T.shape === 'point') { if (!fin(it.x, it.z)) throw new Error(`${it.id}: needs numbers x, z`); }
  else if (!(Array.isArray(it.a) && it.a.length === 2 && fin(...it.a) && Array.isArray(it.b) && it.b.length === 2 && fin(...it.b))) throw new Error(`${it.id}: needs a and b as [x, z]`);
  const int = (k, lo, hi) => { if (!Number.isInteger(p[k]) || p[k] < lo || p[k] > hi) throw new Error(`${it.id}: ${k} must be an integer ${lo}..${hi}, is ${p[k]}`); };
  if (it.type === 'poolField') int('n', 0, 60);
  if (it.type === 'driftField') int('n', 1, 40);
  if (it.type === 'roadStrip') { int('litterN', 0, 200); if (!Array.isArray(p.ruts) || !p.ruts.every(Number.isFinite)) throw new Error(`${it.id}: ruts must be a list of x`); if (!(p.litterR > 0)) throw new Error(`${it.id}: litterR must be > 0`); if (!Number.isFinite(p.litterSeed)) throw new Error(`${it.id}: litterSeed must be a number`); }
  if (['poolField', 'driftField', 'breakup', 'clutterField'].includes(it.type)) int('seed', 0, 9999);
  if (it.type === 'puddle' && !(p.rx > 0 && p.rz > 0 && Number.isFinite(p.rot))) throw new Error(`${it.id}: rx, rz must be > 0 and rot a number (radians)`);
  if (it.type === 'puddleSmall' && !(p.sx > 0 && p.sz > 0)) throw new Error(`${it.id}: sx, sz must be > 0`);
  return true;
}
// the ground items of one area file, in the natural id order (= the legacy build order)
export function deriveGround(J, area) {
  const list = (J.ground || []).map(it => { checkGround(it, area || J.area); return { ...withExtent(it), p: groundParams(it) }; }).sort(natCmpId);
  const byType = (t, chunk) => list.filter(g => g.type === t && (chunk === undefined || g.chunk === chunk));
  const inChunk = (chunk) => list.filter(g => g.chunk === chunk);
  return { list, byType, inChunk };
}
// The market breakup's derived options (design 4.2): `keepOut` = the road side and the market's south cover corridor, `walls` = the building faces bounding the box (legacy: the station
// face on the north, the west block on the west). The same numbers the legacy literals had for the legacy box.
export const keepOutOf = (b) => (x, z) => z > b.z1 || x > b.x1 - 0.2;
export const breakupOptions = (b, ruts, trails, stalls) => ({
  x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, seed: b.p.seed, keepOut: keepOutOf(b), stalls,
  walls: [[b.x0, b.z0 - 0.5, b.x1, b.z0 - 0.5, 0, 1], [b.x0 - 0.5, b.z0 + 0.5, b.x0 - 0.5, b.z1 - 0.5, 1, 0]],
  ruts: ruts.map(r => [r.a[0], r.a[1], r.b[0], r.b[1], r.p.bend]), trails: trails.map(t => [t.a[0], t.a[1], t.b[0], t.b[1]]),
});
// the loose drifts of a driftField: [x, z-hash index] helpers (builder in stage.js): x steps evenly from x0 to x1
export const driftStep = (g) => g.p.n > 1 ? r6((g.x1 - g.x0) / (g.p.n - 1)) : 0;

// ============================================================ structures (phase 4a): the buildings of the chunk kit
// `structures[]` of an area file (collection 10_buildings in Blender): a BLOCK is a box (x0 x1 z0 z1, height h; its solid collider) and carries FACADES, each a wall of the block with the options of
// stagekit.js facade() / stagedeco.js (storeys, window spacing, brick, doors, shop fronts, signs, awnings, drifts ...). The game keeps every builder and feeds it these values;
// the frame of a facade (origin, normal, u axis) is derived from the block, so the decals on it, its snow, its colliders and its dressing all follow when the block moves.
//   facade: { id, face: 'N'|'E'|'S'|'W' (outward normal), u0 (start along the wall from the block corner), len, off (the facade plane's offset from the block face along the normal; legacy walls
//   sit inside or in front of their solid), p: options }.  u runs with (nz, -nx) (textures are never mirrored): S -> +x, E -> -z, N -> -x, W -> +z, starting at the corner given by that direction.
export const FACE_NORMAL = { S: [0, 1], E: [1, 0], N: [0, -1], W: [-1, 0] };
export const BRICKS = ['brick', 'dkbrick'];
export const SIGN_CELLS = 16, FASCIA_ROWS = 10;   // the atlases of stagekit.js signAt (SIGNS) and stagedeco.js shopfronts (fascia): enums only, a new name is a code change (design Q10)
export const SHOP_DOOR_COLOURS = [0x1a1a18, 0x2a1c14, 0x1c2a22, 0x3a1416, 0x20303a];   // market shop doors: colour by (shop index + facade seed) % 5
export const STRUCT_TYPES = { block: { areas: ['market', 'alley', 'road', 'station'] } };
// facade options. `ints` are integers (JSON cannot tell 0 from 0.0); everything else is a number / list as listed. Unlisted keys are an error.
export const FACADE_P = {
  brick: 'brick', seed: 1, tone: 1, fh: 3.5, spacing: 2.4, lit: 0.15, boards: 0, chimneys: 0, wet: false, doorW: 1.0, driftY: null,
  doors: null, shops: null, shopfronts: null, skip: null, litList: null, wreaths: null, windows: null, bigDoors: null, detail: null, drift: null, pool: null, steps: null,
};
export const FACADE_INTS = ['seed', 'chimneys'];
const hx = (h) => typeof h === 'string' ? parseInt(h.slice(1), 16) : h;
export const FACE_LETTERS = Object.keys(FACE_NORMAL);
// the frame of a facade on its block: origin (ox, oz), normal (nx, nz), u axis (nz, -nx), len. The block's face line is the one on the side of the normal, u starts at the corner the u axis comes from.
export function facadeFrame(b, f) {
  const [nx, nz] = FACE_NORMAL[f.face], ux = nz, uz = -nx;
  const L = nx === 0 ? b.x1 - b.x0 : b.z1 - b.z0, cx = nx === 0 ? (b.x0 + b.x1) / 2 : (nx > 0 ? b.x1 : b.x0), cz = nz === 0 ? (b.z0 + b.z1) / 2 : (nz > 0 ? b.z1 : b.z0);
  const u0 = f.u0 || 0, off = f.off || 0;
  return { nx, nz, ox: r6(cx - ux * L / 2 + ux * u0 + nx * off), oz: r6(cz - uz * L / 2 + uz * u0 + nz * off), len: f.len, faceLen: r6(L) };
}
export const facadeParams = (f) => ({ ...FACADE_P, ...(f.p || {}) });
const num = (v) => typeof v === 'number' && Number.isFinite(v), isHex = (v) => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
export function checkStructure(b, area, chunks) {
  const T = STRUCT_TYPES[b.type]; if (!T) throw new Error(`${b.id}: unknown structure type ${b.type}`);
  if (area && !T.areas.includes(area)) throw new Error(`${b.id}: ${b.type} is not allowed in ${area} (allowed in ${T.areas.join(' / ')})`);
  if (!['x0', 'x1', 'z0', 'z1', 'h'].every(k => num(b[k]))) throw new Error(`${b.id}: needs numbers x0 x1 z0 z1 h`);
  if (!(b.x1 > b.x0 && b.z1 > b.z0)) throw new Error(`${b.id}: x1 > x0 and z1 > z0 required`); if (!(b.h > 0)) throw new Error(`${b.id}: h must be > 0`);
  if (b.col !== undefined && b.col !== false) throw new Error(`${b.id}: col is false (no solid) or absent`);
  if (chunks && (!b.chunk || !chunks.includes(b.chunk))) throw new Error(`${b.id}: chunk "${b.chunk}" is not a chunk of ${area} (${chunks.join(' / ')})`);
  for (const f of b.facades || []) {
    const id = f.id;
    if (!FACE_NORMAL[f.face]) throw new Error(`${id}: face must be N / E / S / W`);
    if (!num(f.len) || !(f.len > 0)) throw new Error(`${id}: len must be a number > 0`); if (f.u0 !== undefined && !num(f.u0)) throw new Error(`${id}: u0 must be a number`); if (f.off !== undefined && !num(f.off)) throw new Error(`${id}: off must be a number`);
    for (const k of Object.keys(f)) if (!['id', 'face', 'u0', 'len', 'off', 'p'].includes(k)) throw new Error(`${id}: unknown key ${k}`);
    const p = facadeParams(f);
    for (const k of Object.keys(f.p || {})) if (!(k in FACADE_P)) throw new Error(`${id}: unknown parameter ${k} (allowed: ${Object.keys(FACADE_P).join(' ')})`);
    if (!BRICKS.includes(p.brick)) throw new Error(`${id}: brick must be ${BRICKS.join(' / ')}`);
    for (const k of FACADE_INTS) if (!Number.isInteger(p[k]) || p[k] < 0) throw new Error(`${id}: ${k} must be an integer >= 0, is ${p[k]}`);
    for (const k of ['tone', 'fh', 'spacing', 'lit', 'boards', 'doorW']) if (!num(p[k])) throw new Error(`${id}: ${k} must be a number`);
    if (!(p.fh >= 1) || !(p.spacing >= 0.8)) throw new Error(`${id}: fh must be >= 1 and spacing >= 0.8`);
    if (p.skip !== null && !['all', 'shops'].includes(p.skip)) throw new Error(`${id}: skip must be all / shops`);
    for (const d of p.doors || []) if (!(Array.isArray(d) && num(d[0]) && isHex(d[1]) && (d[2] === 0 || d[2] === 1))) throw new Error(`${id}: doors are [u, "#rrggbb", lit 0|1]`);
    for (const s of p.shops || []) { if (!(Array.isArray(s) && s.length >= 5 && num(s[0]) && num(s[1]) && isHex(s[3]) && isHex(s[4]))) throw new Error(`${id}: shops are [u, w, sign idx, "#awning1", "#awning2", awning?]`);
      if (!Number.isInteger(s[2]) || s[2] < 0 || s[2] >= SIGN_CELLS) throw new Error(`${id}: shop sign idx must be an integer 0..${SIGN_CELLS - 1} (the SIGNS atlas has ${SIGN_CELLS}), is ${s[2]}`); }
    for (const s of p.shopfronts || []) { if (!(num(s.u) && (s.side === 1 || s.side === -1))) throw new Error(`${id}: shopfronts need u and side 1 | -1`);
      if (!Number.isInteger(s.name) || s.name < 0 || s.name >= FASCIA_ROWS) throw new Error(`${id}: shop name must be an integer 0..${FASCIA_ROWS - 1} (the fascia atlas has ${FASCIA_ROWS} rows), is ${s.name}`);
      if (s.awn && !(Array.isArray(s.awn) && s.awn.length === 2 && s.awn.every(isHex))) throw new Error(`${id}: awn is two "#rrggbb"`); }
    if (p.shopfronts && p.skip !== 'shops') throw new Error(`${id}: shopfronts need skip: "shops" (the plain ground windows give way to the shop windows)`);
    for (const w of p.windows || []) if (!(Array.isArray(w) && w.length === 5 && w.slice(0, 4).every(num) && (w[4] === 0 || w[4] === 1))) throw new Error(`${id}: windows are [u, v, w, h, lit 0|1]`);
    for (const w of p.bigDoors || []) if (!(num(w.u) && num(w.w) && num(w.h) && isHex(w.hex))) throw new Error(`${id}: bigDoors are { u, w, h, hex, lit, glass }`);
    for (const d of p.drift || []) if (!(Array.isArray(d) && d.length === 6 && d.every(num))) throw new Error(`${id}: drift entries are [u, len, depth, height, y, offset from the wall]`);
    for (const w of p.wreaths || []) if (!(Array.isArray(w) && w.length === 2 && w.every(num))) throw new Error(`${id}: wreaths are [u, v]`);
    for (const w of p.litList || []) if (!(Array.isArray(w) && w.length === 2 && w.every(Number.isInteger))) throw new Error(`${id}: litList is [[storey, window index]...]`);
    if (p.detail !== null) { if (typeof p.detail !== 'object' || Array.isArray(p.detail)) throw new Error(`${id}: detail is null or { pipes, litUpper }`); for (const k of Object.keys(p.detail)) if (!['pipes', 'litUpper'].includes(k)) throw new Error(`${id}: unknown detail key ${k}`); }
  }
  return true;
}
// the options the stagekit.js facade() takes, from a facade item's parameters (only what the data states: the builder's own defaults stay the builder's)
export function facadeOptions(f) {
  const p = f.p || {}, o = {};
  for (const k of ['brick', 'fh', 'seed', 'spacing', 'lit', 'boards', 'chimneys', 'tone', 'wet', 'doorW', 'driftY']) if (p[k] !== undefined && p[k] !== null) o[k] = p[k];
  if (p.doors) o.doors = p.doors.map(([u, c, l]) => [u, hx(c), l]);
  if (p.shops) o.shops = p.shops.map(([u, w, idx, a1, a2, aw]) => aw === undefined ? [u, w, idx, hx(a1), hx(a2)] : [u, w, idx, hx(a1), hx(a2), aw]);
  if (p.shopfronts) { o.doors = p.shopfronts.map((sh, i) => [sh.u, SHOP_DOOR_COLOURS[(i + (p.seed || 0)) % 5], sh.lit ? 1 : 0]); }   // the market: a door per shop, painted by (index + seed) % 5
  if (p.skip === 'all') o.skip = () => true;
  if (p.litList) { const L = p.litList; o.litFn = (fl, i) => L.some(([a, b]) => a === fl && b === i); }
  if (p.wreaths) o.wreaths = p.wreaths;
  return o;
}
// shop fronts of a market facade, with the awning colours as numbers (stagedeco.js shopfronts)
export const shopfrontList = (f) => (f.p.shopfronts || []).map(s => ({ ...s, ...(s.awn ? { awn: s.awn.map(hx) } : {}) }));
// options of stagedeco.facadeDetail (the litUpper default of the builder stays 0.18)
export const detailOptions = (f) => { const p = f.p, d = p.detail, o = { seed: p.seed }; if (d.pipes) o.pipes = d.pipes; if (d.litUpper !== undefined) o.litUpper = d.litUpper; if (p.pool !== undefined && p.pool !== null) o.pool = p.pool; if (p.steps !== undefined && p.steps !== null) o.steps = p.steps; return o; };
export const shopExtra = (f) => { const o = {}; if (f.p.pool !== undefined && f.p.pool !== null) o.pool = f.p.pool; if (f.p.steps !== undefined && f.p.steps !== null) o.steps = f.p.steps; return o; };
// the blocks of an area file with their facades' frames, colliders and the host faces the decals sit on; natural id order = the legacy build order
export function deriveStructures(J, area, chunks) {
  const blocks = (J.structures || []).map(b => {
    checkStructure(b, area || J.area, chunks);
    const facades = (b.facades || []).map(f => ({ ...f, p: facadeParams(f), pp: f.p || {}, block: b.id, chunk: b.chunk, area: area || J.area, h: b.h, frame: facadeFrame(b, f) }));
    return { ...b, facades, collider: b.col === false ? null : { x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, y0: 0, y1: 30 } };
  }).sort(natCmpId);
  const facades = blocks.flatMap(b => b.facades).sort(natCmpId);
  const ids = [...blocks.map(b => b.id), ...facades.map(f => f.id)]; if (new Set(ids).size !== ids.length) throw new Error('structures: duplicate ids');
  const faces = {}; for (const f of facades) faces[f.id] = { area: f.area, chunk: f.chunk, ox: f.frame.ox, oz: f.frame.oz, nx: f.frame.nx, nz: f.frame.nz, len: f.len, h: f.h };
  const inChunk = (chunk) => ({ blocks: blocks.filter(b => b.chunk === chunk), facades: facades.filter(f => f.chunk === chunk) });
  return { blocks, facades, faces, inChunk, byId: (id) => facades.find(f => f.id === id) };
}

// The layout of a facade as the builders (stagekit.js facade(), stagedeco.js shopfronts) place it, as plain numbers: storeys, string courses, doors, windows (state dark / lit / boards), shop bands,
// chimneys, drainpipes. The Blender elevation drawing (tools/stage_struct.py) ports these rules; `stage:check` compares the two (parity: tools/stage_refs.json `layouts` vs the python layout).
const hashS = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };   // stagekit.js hash()
const r4 = (v) => Math.round(v * 1e4) / 1e4;
export function facadeLayout(f) {
  const p = f.p, len = f.len, H = f.h, fh = p.fh, seed = p.seed, nf = Math.max(1, Math.round((H - 0.8) / fh)), n = Math.max(1, Math.floor((len - 1.0) / p.spacing)), step = len / n;
  const fr = p.shopfronts || [], doors = (p.shopfronts ? fr.map(sh => [sh.u, p.doorW, sh.lit ? 1 : 0]) : (p.doors || []).map(d => [d[0], p.doorW, d[2]])).concat((p.bigDoors || []).map(d => [d.u, d.w, d.lit ? 1 : 0, d.h]));
  const faceDoors = (p.shopfronts ? fr.map(sh => sh.u) : (p.doors || []).map(d => d[0]));
  const ranges = fr.map(s => s.side > 0 ? [s.u - 0.95, s.u + 3.2] : [s.u - 3.2, s.u + 0.95]);
  const win = [];
  for (let fl = 0; fl < nf; fl++) {
    const v = fl === 0 ? 1.0 : fl * fh + 0.85, wh = fl === 0 ? 1.5 : 1.6;
    for (let i = 0; i < n; i++) {
      const u = step * (i + 0.5); if (fl === 0 && faceDoors.some(d => Math.abs(d - u) < 1.35)) continue;
      if (p.skip === 'all') continue; if (p.skip === 'shops' && fl === 0 && ranges.some(([a, b]) => u > a && u < b)) continue;
      const r = hashS(seed * 13.7 + i, fl * 3.1 + seed), lit = p.litList ? p.litList.some(([a, b]) => a === fl && b === i) : r < p.lit, boards = r > 0.82 && p.boards > 0 && hashS(i, seed) < p.boards;
      win.push([r4(u), r4(v), 0.95, wh, lit ? 'lit' : boards ? 'boards' : 'dark']);
    }
  }
  for (const w of p.windows || []) win.push([r4(w[0]), r4(w[1]), r4(w[2]), r4(w[3]), w[4] ? 'lit' : 'dark']);
  const shops = (p.shops || []).map(s => [r4(s[0] - s[1] / 2), r4(s[0] + s[1] / 2)]).concat(fr.map(s => { const a = s.side > 0 ? s.u - 0.85 : s.u - 3.15; return [r4(a), r4(a + 4.0)]; }));
  const chim = []; for (let k = 0; k < (p.chimneys || 0); k++) chim.push(r4(len * (k + 0.5) / p.chimneys + (hashS(k, seed) - 0.5) * 1.5));
  return { storeys: nf, courses: Array.from({ length: nf - 1 }, (_, k) => r4((k + 1) * fh)), doors: doors.map(d => d.map(r4)), windows: win, shops, chimneys: chim, pipes: (p.detail && p.detail.pipes || []).map(r4) };
}
// one line per element, numbers with at most 4 decimals: the text both sides hash for the parity check
const fm = (v) => { const s = (Math.round(v * 1e4) / 1e4).toString(); return s === '-0' ? '0' : s; };
export function layoutText(L) { return [`storeys ${L.storeys}`, ...L.courses.map(v => 'course ' + fm(v)), ...L.doors.map(d => 'door ' + d.map(fm).join(',')), ...L.windows.map(w => 'win ' + w.slice(0, 4).map(fm).join(',') + ',' + w[4]), ...L.shops.map(s => 'shop ' + s.map(fm).join(',')), ...L.chimneys.map(c => 'chim ' + fm(c)), ...L.pipes.map(c => 'pipe ' + fm(c))].join('\n'); }
