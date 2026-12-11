// One-time bootstrap (kept for provenance): the legacy market-ruin constants of src/stage.js (origin/main 8b12974..bc91105) as a table
// -> src/stage/market.json (then canonicalised with `python3 tools/stage_json.py --canon`).
// Every legacy world collider is converted to a local `col` with the inverse of the quarter-turn rule, and the script self-checks
// worldBox(pos, ry, col) == legacy solid (1e-6) before it writes anything.
import fs from 'node:fs';
import { worldBox, colliderOf, quarter, buildingFrame, DEFAULTS } from '../src/stagerules.js';

const out = process.argv[2] || new URL('../src/stage/market.json', import.meta.url).pathname;
const hx = n => '#' + n.toString(16).padStart(6, '0');
const deg = r => r * 180 / Math.PI;
const r4 = v => Math.round(v * 1e4) / 1e4;

// world solid [x0,z0,x1,z1,h] at (x,z,ry) -> local col [lx0,lx1,lz0,lz1,h]
function localCol(x, z, ryDeg, s) {
  const [X0, Z0, X1, Z1, h] = s, dx0 = X0 - x, dx1 = X1 - x, dz0 = Z0 - z, dz1 = Z1 - z, q = quarter(ryDeg);
  const c = [[dx0, dx1, dz0, dz1], [-dz1, -dz0, dx0, dx1], [-dx1, -dx0, -dz1, -dz0], [dz0, dz1, -dx1, -dx0]][q];
  return [...c, h].map(r4);
}
const sameBox = (a, b) => ['x0', 'x1', 'z0', 'z1', 'y1'].every(k => Math.abs(a[k] - b[k]) < 1e-6);
const props = [];
const add = (id, type, x, z, ryDeg, p, solid, extra = {}) => {
  const it = { id, type, x, y: extra.y || 0, z, ry: ryDeg, p, ...extra }; delete it.y_; if (extra.y === undefined) it.y = 0;
  if (solid === false) it.col = false;
  else if (solid) {
    const col = localCol(x, z, ryDeg, solid), legacy = { x0: solid[0], z0: solid[1], x1: solid[2], z1: solid[3], y1: solid[4] };
    if (!sameBox(worldBox(x, z, ryDeg, col), legacy)) throw new Error('col mismatch ' + id);
    let def = null; try { def = colliderOf({ ...it, col: undefined }); } catch (e) { /* none */ }
    if (!(def && sameBox(def, legacy))) it.col = col;
  }
  props.push(it); return it;
};
const part = (type, x, z, ryRad, p = {}, y = 0) => ({ type, x, y, z, ry: deg(ryRad), p });
const stallLegacy = (id, x, z, ry, p, s) => add(id, 'stall', x, z, ry, p, s);

// ---- perimeter props (stage.js L149-180)
stallLegacy('prop.stall.p01', -66, -78.6, 0, { broken: true, lanterns: [0.5], snowRing: true }, [-67.2, -79.3, -64.8, -77.8, 1.2]);
stallLegacy('prop.stall.p02', -60, -78.8, 0, { cloth: '#3a4a3a', lanterns: [0.5], snowRing: true }, [-61.2, -79.5, -58.8, -78.0, 1.2]);
stallLegacy('prop.stall.p03', -70.2, -66, 90, { broken: true, lanterns: [0.5], snowRing: true }, [-71, -67.2, -69.4, -64.8, 1.2]);
stallLegacy('prop.stall.p04', -53.2, -78.7, 0, { stripes: [hx(0x8a2a22), hx(0xc8b890)], goods: [hx(0x6a3a22), hx(0x4a5a2a), hx(0x8a6a3a)], lanterns: [-0.75, 0.75], snowRing: true }, [-54.4, -79.3, -52.0, -77.9, 1.2]);
stallLegacy('prop.stall.p05', -43, -78.8, 0, { stripes: [hx(0x20405a), hx(0xc8c0a0)], goods: [hx(0x8a3a22), hx(0x6a4a2a)], lanterns: [-0.75, 0.75], snowRing: true }, [-44.2, -79.4, -41.8, -78.0, 1.2]);
stallLegacy('prop.stall.p06', -70.3, -60, 90, { stripes: [hx(0x2a5a3a), hx(0xc8b890)], goods: [hx(0x4a5a2a), hx(0x8a3a22)], lanterns: [-0.75, 0.75], snowRing: true }, [-71.1, -61.2, -69.5, -58.8, 1.2]);
stallLegacy('prop.stall.p07', -36.2, -66, -90, { broken: true, snowRing: true }, [-37.0, -67.2, -35.4, -64.8, 1.2]);
add('prop.cart.c01', 'cart', -68, -57, deg(0.5), {}, [-69, -58.2, -66.2, -55.8, 1]);
add('prop.cart.c02', 'cart', -62.5, -61.5, deg(2.2), { snowRing: true }, [-63.6, -62.6, -61.4, -60.4, 1]);
add('prop.crate.d01', 'crate', -57.9, -52.7, deg(0.2), { s: 0.5 }, [-58.2, -53.0, -57.6, -52.4, 0.5]);
add('prop.chestnut.01', 'chestnut', -52, -67, 0, {}, [-52.4, -67.4, -51.6, -66.6, 1]);
add('prop.hay.01', 'hay', -46, -70.6, 0, {}, [-46.5, -71, -44.7, -70.2, 0.8]);
add('prop.planks.01', 'planks', -48, -68, 0, {}, false);
add('prop.post.01', 'post', -62, -70, 0, { h: 4.5, r: 0.06 }, [-62.1, -70.1, -61.9, -69.9, 4.5]);
add('prop.post.02', 'post', -45.8, -64.4, 0, { h: 4.5, r: 0.06 }, [-45.9, -64.5, -45.7, -64.3, 4.5]);
const cluster = (id, x, z, kind, solid, parts, cover) => add(id, 'cluster', x, z, 0, kind ? { kind } : {}, solid, { parts, ...(cover ? { cover: true } : {}) });
cluster('prop.cluster.cl01', -70.25, -72.8, '', [-70.9, -73.7, -69.6, -71.9, 1.2], [part('crate', -70.3, -73, 0.2, { s: 0.7 }), part('crate', -70.2, -72.2, 0.5, { s: 0.55 }), part('crate', -70.2, -73.1, 0.1, { s: 0.5 }, 0.65)]);
cluster('prop.cluster.cl02', -36.4, -56.9, '', [-37.4, -58.0, -35.4, -55.8, 1.2], [part('crate', -36.4, -57.6, 0.3, { s: 0.65 }), part('crate', -36.9, -56.8, -0.2, { s: 0.5 }), part('barrel', -36.0, -56.2, 0)]);
cluster('prop.cluster.cl03', -69.35, -77.3, '', [-70.3, -78.2, -68.4, -76.4, 1], [part('barrel', -69.6, -77.5, 0), part('barrel', -68.9, -77.0, 0, { hex: hx(0x3a2c1c) }), part('sack', -68.4, -77.9, 0)]);
cluster('prop.cluster.cl04', -57, -71.7, '', [-58, -72.6, -56, -70.8, 1], [part('crate', -57.4, -71.6, 0.4, { s: 0.6 }), part('crate', -56.8, -72.1, -0.3, { s: 0.5 }), part('barrel', -56.4, -71.3, 0, { hex: hx(0x3a2c1c) })]);
cluster('prop.cluster.cl05', -46.1, -78.5, '', [-47.2, -79.2, -45.0, -77.8, 1], [part('barrel', -46.5, -78.4, 0, { hex: hx(0x4a3420) }), part('barrel', -45.6, -78.6, 0)]);
cluster('prop.cluster.cl06', -38.2, -78.55, '', false, [0, 1, 2, 3, 4].map(k => part('sack', -39 + k * 0.4, -78.7 + (k % 2) * 0.3, 0, { hex: hx([0x6a5a3a, 0x7a6a4a, 0x5a4a30][k % 3]) })));

// ---- the south cover line (stage.js L21-32 + L151-157): every item at z -54.4, collider = the legacy cover box
const CZ = -54.4, CV = [['k1', 'stall', -38.0, -35.6, 1.05], ['k2', 'crates', -39.6, -38.0, 1.1], ['k3', 'stall', -42.0, -39.6, 1.05], ['k4', 'cart', -43.6, -42.0, 1.2], ['k5', 'stall', -46.0, -43.6, 1.05],
  ['k6', 'stall', -49.4, -47.0, 1.05], ['k7', 'crates', -51.0, -49.4, 1.1], ['k8', 'stall', -53.4, -51.0, 1.05], ['k9', 'crates', -55.0, -53.4, 1.1], ['k10', 'stall', -57.4, -55.0, 1.05]];
CV.forEach(([id, kind, x0, x1, h], i) => {
  const cx = (x0 + x1) / 2, sol = [x0, -54.8, x1, -54.0, h];
  if (kind === 'stall') add('prop.stall.' + id, 'stall', cx, CZ, 0, { ...(i % 3 === 1 ? { broken: true } : {}), cloth: hx([0x6a3a2a, 0x3a4a3a, 0x5a4a2a][i % 3]) }, sol, { cover: true });
  else if (kind === 'crates') cluster('prop.cluster.' + id, cx, CZ, 'crates', sol, [part('crate', x0 + 0.4, 0.05 * i, 0), part('crate', x1 - 0.4, -0.06 * i, 0), part('crate', cx, 0.3, 0, 0, 0.72)].map((q, j) => j === 0 ? { ...part('crate', x0 + 0.4, CZ, 0.05 * i, { s: 0.8 }) } : j === 1 ? part('crate', x1 - 0.4, CZ, -0.06 * i, { s: 0.8 }) : part('crate', cx, CZ, 0.3, { s: 0.6, hex: hx(0x5a4630) }, 0.72)), true);
  else cluster('prop.cluster.' + id, cx, CZ, 'cart', sol, [part('cart', x0 + 0.8, CZ, Math.PI), part('crate', x0 + 0.5, CZ, 0.2, { s: 0.55, hex: hx(0x5a4630) }, 0.75), part('crate', x0 + 1.1, CZ, -0.3, { s: 0.5, hex: hx(0x6a5438) }, 0.75)], true);
});

// ---- buildings (L130-147)
const sh = (u, side, name, awn, lit) => ({ u, side, name, ...(awn ? { awn: awn.map(hx) } : {}), ...(lit ? { lit } : {}) });
const buildings = [
  { id: 'bldg.N', x0: -90, x1: -34.5, z0: -97, z1: -81, h: 12.5, front: 'S', u0: 18, len: 36, style: { brick: 'dkbrick', seed: 11, tone: 0.9, lit: 0.22, boards: 0.35, chimneys: 3, driftY: 0 },
    shops: [sh(8, 1, 0, [0x2a5a3a, 0xc8c0a0], 1), sh(16, 1, 2, 0, 1), sh(24, 1, 6, 0, 1), sh(32, -1, 3, [0x7a2a22, 0xc8b890])], pipes: [12.5, 21.5, 28.2], extra: {} },
  { id: 'bldg.W', x0: -90, x1: -72, z0: -81, z1: -52, h: 13, front: 'E', u0: 0, len: 29, style: { brick: 'dkbrick', seed: 12, tone: 0.8, lit: 0.18, boards: 0.4, chimneys: 3 },
    shops: [sh(5, 1, 4, [0x4a2a3a, 0xb8a888]), sh(13, 1, 1, 0, 1), sh(20, 1, 5, [0x8a6a2a, 0xd8c8a0], 1), sh(26.6, -1, 7)], pipes: [10.2, 17.8], extra: {} },
  { id: 'bldg.S1', x0: -90, x1: -57, z0: -52, z1: -50, h: 12, front: 'N', u0: 0, len: 15, style: { brick: 'dkbrick', seed: 13, tone: 0.85, lit: 0.25, boards: 0.3, chimneys: 2 },
    shops: [sh(3, 1, 3, 0, 1), sh(11, -1, 5)], pipes: [7.2], extra: { steps: false, pool: 0.5 } },
  { id: 'bldg.S2', x0: -53, x1: -34.5, z0: -52, z1: -50, h: 12, front: 'N', u0: 0, len: 18.5, style: { brick: 'brick', seed: 14, tone: 0.8, lit: 0.22, boards: 0.3, chimneys: 2 },
    shops: [sh(4, 1, 7, 0, 1), sh(12, 1, 4)], pipes: [9.2], extra: { steps: false, pool: 0.5 } },
];
// frames must equal the legacy Frame() origins
[[-72, -81, 0, 1, 36], [-72, -52, 1, 0, 29], [-57, -52, 0, -1, 15], [-34.5, -52, 0, -1, 18.5]].forEach(([ox, oz, nx, nz, len], i) => {
  const f = buildingFrame(buildings[i]); if (Math.abs(f.ox - ox) + Math.abs(f.oz - oz) + Math.abs(f.nx - nx) + Math.abs(f.nz - nz) + Math.abs(f.len - len) > 1e-9) throw new Error('frame mismatch ' + buildings[i].id);
});

// ---- lamps, strings
const lamps = [{ id: 'lamp.01', x: -38.2, z: -66.5, p: {} }, { id: 'lamp.02', x: -67, z: -75, p: { pool: 6 } }, { id: 'lamp.03', x: -52.6, z: -53.4, p: { pool: 6 } }, { id: 'lamp.04', x: -60, z: -68, p: { lit: false } }];
const F = [[-62, -70, -71.8, -66, 4.4, 4, 0.45], [-62, -70, -45.8, -64.4, 4.4, 8, 0.7], [-45.8, -64.4, -45.0, -52.4, 4.2, 5, 0.5], [-45.8, -64.4, -45.0, -80.6, 4.4, 8, 0.8]];
const strings = F.map(([x0, z0, x1, z1, y, n, sag], i) => ({ id: 'str.festoon.0' + (i + 1), type: 'festoon', a: [x0, y, z0], b: [x1, y, z1], p: { ...(n !== 5 ? { n } : {}), ...(sag !== 0.5 ? { sag } : {}) } }));
[-68, -61, -52, -44.5, -38].forEach((x, i) => strings.push({ id: 'str.lanterns.0' + (i + 1), type: 'lanternString', a: [x, 7.2, -80.9], b: [x + (i % 2 ? 0.8 : -0.8), 7.2, -52.1], p: { n: 4, sag: 2.3 + 0.2 * (i % 3), ...(i % 2 === 0 ? { bunting: true } : {}) } }));

// `p` holds only non-default params (the .blend exporter does the same)
const strip = (t, p) => Object.fromEntries(Object.entries(p || {}).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify((DEFAULTS[t] || {})[k])));
props.forEach(it => { it.p = strip(it.type, it.p); (it.parts || []).forEach(q => { q.p = strip(q.type, q.p); }); });
const J = {
  version: 1, area: 'market', source: { blend: 'stage/market.blend', sha256: '' }, bounds: { x0: -72, x1: -34.5, z0: -81, z1: -52 },
  buildings, props, lamps, strings,
  tutorial: { barrow: { id: 'tut.barrow', x: -40, z: -72, ry: 0, col: [-0.75, 0.75, -0.5, 0.5, 1.2] }, barrel: { id: 'tut.barrel', x: -56, z: -30.5, r: 0.52, h: 1.5 } },
  npc: { tutStart: { x: -30, z: -79, yaw: 135 }, drunkPost: { x: -53, z: -65, h: 180 }, drunkWander: { pts: [[-57, -66], [-49, -66], [-49, -61], [-57, -61]], speed: 0.9, pause: 2.4 } },
};
fs.writeFileSync(out, JSON.stringify(J));
console.log('wrote', out, props.length, 'props');
