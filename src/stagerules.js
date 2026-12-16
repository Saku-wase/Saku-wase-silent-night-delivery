// Stage rules (pure: no THREE, no DOM). Turns the exported layout (src/stage/market.json, written by tools/stage_export.py from stage/market.blend)
// into what the game needs: building frames, colliders, low covers, the NPC start values. Colliders and covers FOLLOW the props:
// collider = the prop's local box (type default, or the per-prop `col`) turned by the nearest quarter turn of its ry and moved to its x, z.
import { deriveDecals, deriveGround, deriveStructures } from './structrules.js';
export const R = d => d * Math.PI / 180;
export const hex = h => typeof h === 'string' ? parseInt(h.slice(1), 16) : h;
const r6 = v => Math.round(v * 1e6) / 1e6;
export const quarter = ry => ((Math.round(ry / 90) % 4) + 4) % 4;
// local box [lx0,lx1,lz0,lz1,h] -> world AABB (stagekit wp(): wx = x + lx*c + lz*s, wz = z - lx*s + lz*c, with c, s of the nearest quarter turn)
export function worldBox(x, z, ry, b) {
  const q = quarter(ry), c = [1, 0, -1, 0][q], s = [0, 1, 0, -1][q], xs = [], zs = [];
  for (const lx of [b[0], b[1]]) for (const lz of [b[2], b[3]]) { xs.push(x + lx * c + lz * s); zs.push(z - lx * s + lz * c); }
  return { x0: r6(Math.min(...xs)), x1: r6(Math.max(...xs)), z0: r6(Math.min(...zs)), z1: r6(Math.max(...zs)), y0: 0, y1: b[4] };
}
export const DEFAULTS = {
  stall: { w: 2.4, broken: false, cloth: '#5a3a2a', lanterns: [], snowRing: false }, cart: { hex: '#5a4632', snowRing: false },
  crate: { s: 0.6, hex: '#6a5438' }, barrel: { h: 0.9, hex: '#4a3420', tilt: 0 }, sack: { hex: '#6a5a3a', s: 1 }, post: { h: 4.5, r: 0.05 },
  lamp: { pool: 7, lit: true, h: 3.2, light: 'steady' },
  litter: { r: 3, n: 12, seed: 1 }, laundry: { seed: 1 }, constable: { scan0: 2.2, scanN: 2.6, vN: 2.0, v: 2.6, sway: 0.15 },
  lbarrel: { tilt: false }, lcrate: { up: false }, handcart: {}, litterLane: { kind: 'cluster', jit: false, dir: 1 }, lantern: { side: 1, lit: true, light: 'steady' }, signPost: { idx: 0, w: 0.9, h: 0.28, y: 2.3 }, festoon: { n: 5, sag: 0.5 }, lanternString: { n: 8, sag: 1.4, bunting: false }, cluster: { kind: '' }, churns: { n: 3 },
};
const P_ = it => ({ ...(DEFAULTS[it.type] || {}), ...(it.p || {}) });
// default local collider per type (null = none); p = params with defaults, it = the item
export const TYPES = {
  stall: p => [-p.w / 2, p.w / 2, -0.7, 0.8, 1.2],
  cart: () => [-0.8, 2.0, -0.55, 0.55, 1.0],
  crate: (p, it) => [-p.s / 2, p.s / 2, -p.s / 2, p.s / 2, (it.y || 0) + 0.9 * p.s],
  barrel: p => [-0.37, 0.37, -0.37, 0.37, p.h],
  sack: () => null,
  post: p => [-(p.r + 0.04), p.r + 0.04, -(p.r + 0.04), p.r + 0.04, p.h],
  lamp: () => [-0.12, 0.12, -0.12, 0.12, 3],
  chestnut: () => [-0.4, 0.4, -0.4, 0.4, 1],
  hay: () => [-0.5, 1.3, -0.4, 0.4, 0.8],
  planks: () => null,
  barrow: () => [-0.75, 0.75, -0.5, 0.5, 1.2],
  // lane (v2) props: boxes are only used when a prop is moved into the street (the wall band gives the legacy ones none); litter and lanterns never collide
  lbarrel: () => [-0.32, 0.32, -0.32, 0.32, 0.8],
  lcrate: p => [-0.25, 0.25, -0.2, 0.2, p.up ? 0.8 : 0.4],
  handcart: () => [-0.8, 1.8, -0.45, 0.45, 0.9],
  litterLane: () => null, lantern: () => null, litter: () => null,   // alley litter is ground scatter
  // road (v2) props: the default boxes equal most legacy solids; the others carry an explicit `col`
  trough: () => [-1.1, 1.1, -0.5, 0.5, 0.9], signPost: () => [-0.1, 0.1, -0.1, 0.1, 3], pillarBox: () => [-0.4, 0.4, -0.5, 0.5, 1.7], cab: () => [-1.2, 1.2, -3.6, 1.6, 1.8],
  // station (v2): the platform bench and the row of milk churns (n churns 0.5 m apart along +x from the origin)
  bench: () => [-1.2, 1.2, -0.5, 0.5, 1.1], churns: p => [-0.4, 0.5 * p.n, -0.3, 0.3, 0.8],
  cluster: () => null,   // handled in colliderOf: the world union of the parts' own default boxes
};
const FRONT = { S: [0, 1], E: [1, 0], N: [0, -1], W: [-1, 0] };

// world collider of a prop (or null). rules.noColBands = [{z0,z1}]: a prop whose CENTRE lies in a band gets no DEFAULT collider (the lane's wall band: those props
// stand inside the shop strip / our facade strip, which already have one); an explicit `col` always wins, `col: false` always means none.
export function colliderOf(it, rules) {
  if (it.col === false) return null;
  if (it.col) return worldBox(it.x, it.z, it.ry || 0, it.col);
  if (it.type === 'cluster') {
    const bs = (it.parts || []).map(q => colliderOf({ ...q, col: undefined })).filter(Boolean);
    if (!bs.length) return null;
    return { x0: Math.min(...bs.map(b => b.x0)), x1: Math.max(...bs.map(b => b.x1)), z0: Math.min(...bs.map(b => b.z0)), z1: Math.max(...bs.map(b => b.z1)), y0: 0, y1: Math.max(...bs.map(b => b.y1)) };
  }
  const f = TYPES[it.type]; if (!f) throw new Error('stagerules: unknown prop type ' + it.type);
  if (rules && rules.noColBands && rules.noColBands.some(bd => it.z >= bd.z0 && it.z <= bd.z1)) return null;
  const b = f(P_(it), it);
  return b ? worldBox(it.x, it.z, it.ry || 0, b) : null;
}

// building frame: origin, normal and length of the facade (u = (nz, -nx) runs along the face)
export function buildingFrame(b) {
  const [nx, nz] = FRONT[b.front], ux = nz, uz = -nx;
  const L = (nx === 0 ? b.x1 - b.x0 : b.z1 - b.z0), cx = nx === 0 ? (b.x0 + b.x1) / 2 : (nx > 0 ? b.x1 : b.x0), cz = nz === 0 ? (b.z0 + b.z1) / 2 : (nz > 0 ? b.z1 : b.z0), u0 = b.u0 || 0;
  return { nx, nz, ox: r6(cx - ux * L / 2 + ux * u0), oz: r6(cz - uz * L / 2 + uz * u0), len: b.len || r6(L - u0) };
}

// v1 files keep npc.drunkWander; every consumer reads paths.* (done in memory: the market file is not rewritten)
export function normalise(J) {
  if (J.version >= 2) return J;
  const npc = { ...J.npc }, paths = { ...(J.paths || {}) };
  if (npc.drunkWander) { paths.drunkWander = npc.drunkWander; delete npc.drunkWander; }
  return { ...J, npc, paths, anchors: J.anchors || {} };
}
const nat = id => id.split(/(\d+)/).map(t => /^\d+$/.test(t) ? +t : t);   // k1, k2 ... k10 (the legacy order of MARKET_COVERS)
const natCmp = (a, b) => { const x = nat(a.id), y = nat(b.id); for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1; return x.length - y.length; };

// generic layout derivation for any area file (v1 or v2): colliders and covers follow the props. rules = { noColBands }
export function deriveArea(J0, rules = {}) {
  const J = normalise(J0);
  const props = J.props || [], propColliders = [], covers = [], snowRing = [];
  for (const it of props) {
    const k = colliderOf(it, rules);
    it._col = k; if (k) propColliders.push(k);
    if (it.cover && k) covers.push({ id: it.id.split('.').pop(), kind: it.type === 'cluster' ? (it.p && it.p.kind) || 'cluster' : it.type, x0: k.x0, x1: k.x1, z0: k.z0, z1: k.z1, h: k.y1, full: false });
    if (it.p && it.p.snowRing) snowRing.push([it.x, it.z]);
  }
  covers.sort(natCmp);
  const structs = deriveStructures(J, J.area);   // phase 4a: blocks, facades (frames, options), colliders; the host faces of the decals
  const lamps = J.lamps || [], lampColliders = lamps.map(l => ({ x0: l.x - 0.12, x1: l.x + 0.12, z0: l.z - 0.12, z1: l.z + 0.12, y0: 0, y1: 3 }));
  const byType = t => props.filter(p => p.type === t);
  const inChunk = (list, ch) => list.filter(it => it.chunk === ch);   // kit 'chunk' areas with several chunks (alley: alleyN / alleyS)
  return { area: J.area, props, byType, inChunk, propColliders, covers, snowRing, lamps, lampColliders, strings: J.strings || [], structs, decals: deriveDecals(J, J.area, structs.faces), ground: deriveGround(J, J.area), npc: J.npc || {}, paths: J.paths || {}, anchors: J.anchors || {}, tutorial: J.tutorial, rules };
}

export function deriveMarket(J) {
  const A = deriveArea(J), { props, propColliders, covers, snowRing, lamps, lampColliders } = A;
  const T = J.tutorial, bw = T.barrow, N = J.npc, W = A.paths.drunkWander, c = bw.col || TYPES.barrow();
  return {
    structs: A.structs, props, lamps, strings: J.strings, ground: A.ground, tutorial: T, npc: N, propColliders, lampColliders, covers, snowRing,
    TUT_START: { x: N.tutStart.x, z: N.tutStart.z, yaw: R(N.tutStart.yaw) },
    DRUNK_POST: { x: N.drunkPost.x, z: N.drunkPost.z, h: R(N.drunkPost.h) },
    DRUNK_WANDER: { pts: W.pts, speed: W.speed, pause: W.pause },
    BARROW: { x: bw.x, z: bw.z, ry: R(bw.ry || 0), hx: (c[1] - c[0]) / 2, hz: (c[3] - c[2]) / 2, h: c[4], box: worldBox(bw.x, bw.z, bw.ry || 0, c) },
  };
}
