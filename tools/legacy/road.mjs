// One-time bootstrap (kept for provenance): the legacy main-road constants of src/stage.js road1 / road2 / road3 + dray() (origin/main 6b2df44, L210-272) as a table
// -> src/stage/road.json (then canonicalised with `python3 tools/stage_json.py --canon`).
// Self-check: every derived prop collider equals the legacy c.solid(...) box (1e-9) and the `col` is only written where the type default differs.
import fs from 'node:fs';
import { deriveArea, colliderOf, quarter } from '../../src/stagerules.js';
import { registry } from '../stage_refs.mjs';

const deg = r => r * 180 / Math.PI, r4 = v => Math.round(v * 1e4) / 1e4;
const part = (type, x, z, ryRad = 0, p = {}, y = 0) => ({ type, x, y, z, ry: r4(deg(ryRad)), p });
const zChunk = z => (z < -33 ? 'road1' : z < -9 ? 'road2' : 'road3');
// world solid [x0,z0,x1,z1,h] at (x,z,ry degrees) -> local col [lx0,lx1,lz0,lz1,h] (inverse of the quarter-turn rule)
function localCol(x, z, ryDeg, [X0, Z0, X1, Z1, h]) {
  const dx0 = X0 - x, dx1 = X1 - x, dz0 = Z0 - z, dz1 = Z1 - z, q = quarter(ryDeg);
  return [...[[dx0, dx1, dz0, dz1], [-dz1, -dz0, dx0, dx1], [-dx1, -dx0, -dz1, -dz0], [dz0, dz1, -dx1, -dx0]][q], h].map(r4);
}
const props = [], lamps = [], strings = [], legacy = [];   // legacy: [id, solid] in prop order
const same = (a, b) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 1e-9);
// a prop with a legacy solid: `col` only when the type default differs
const add = (id, type, x, z, ryDeg, p, solid, o = {}) => {
  const it = { id, type, x, y: 0, z, ry: ryDeg, chunk: o.chunk || zChunk(z), p, ...(o.parts ? { parts: o.parts } : {}) };
  if (solid) {
    const col = localCol(x, z, ryDeg, solid);
    let def = null; try { def = type === 'cluster' ? null : colliderOf({ ...it, col: undefined }); } catch (e) { /* none */ }
    const want = { x0: solid[0], z0: solid[1], x1: solid[2], z1: solid[3], y1: solid[4] };
    if (!(def && ['x0', 'x1', 'z0', 'z1', 'y1'].every(k => Math.abs(def[k] - want[k]) < 1e-9))) it.col = col;
    legacy.push([id, solid]);
  }
  props.push(it); return it;
};
const clusterAt = (id, solid, parts) => add(id, 'cluster', r4((solid[0] + solid[2]) / 2), r4((solid[1] + solid[3]) / 2), 0, {}, solid, { parts });
const C = (x, z, s, ry, y = 0) => part('crate', x, z, ry, s === 0.6 ? {} : { s }, y);

// ---- road1 (z -57..-33)
add('prop.trough.r01', 'trough', -33.3, -56.2, 90, {}, [-33.8, -57.4, -32.8, -55.0, 0.9]);
clusterAt('prop.cluster.r01', [-23.8, -52.4, -22.7, -50.8, 1], [C(-23.4, -52, 0.6, 0.2), C(-23.1, -51.3, 0.5, -0.1)]);
// ---- road2 (z -33..-9)
add('prop.signPost.s01', 'signPost', -33.1, -13.4, 180, { idx: 12, h: 0.24, y: 2.6 }, [-33.2, -13.5, -33.0, -13.3, 3]);
add('prop.pillarBox.b01', 'pillarBox', -33.7, -7.4, 0, {}, [-34.1, -7.9, -33.3, -6.9, 1.7], { chunk: 'road2' });   // legacy: built in road2 although z > -9
clusterAt('prop.cluster.r02', [-22.8, -22.5, -21.7, -20.8, 1], [part('barrel', -22.4, -22), C(-22.3, -21.2, 0.55, 0.2)]);
// ---- road3 (z -9..26): the cab rank, post, sign post, trough, litter
[[16.6, 0], [11.0, 0.15]].forEach(([cz, hx], i) => add('prop.cab.c0' + (i + 1), 'cab', r4(-26.7 + hx), cz, 0, {}, [-27.9, cz - 3.6, -25.5, cz + 1.6, 1.8]));
add('prop.post.p01', 'post', -25.3, 13.5, 0, { h: 1, r: 0.06 }, [-25.5, 13.3, -25.1, 13.7, 1]);
add('prop.signPost.s02', 'signPost', -25.3, 8.6, 180, { idx: 13, h: 0.24, y: 2.4 }, [-25.4, 8.5, -25.2, 8.7, 3]);
add('prop.trough.r02', 'trough', -27.0, 22.4, 0, {}, [-28.1, 21.9, -25.9, 22.9, 0.9]);
add('prop.litter.t01', 'litter', -27, 14, 0, { n: 16, seed: 9 }, null);
// lampAt(c, x, z, { pool, lit })
[[-33.6, -53.4, {}], [-25.4, -44, {}], [-33.6, -28, {}], [-25.4, -17, {}], [-25.4, -9.5, { pool: 6, lit: false }], [-33.6, 0.5, {}], [-25.4, 7.5, {}], [-33.6, 17, {}], [-25.4, 21.5, {}]]
  .forEach(([x, z, p], i) => lamps.push({ id: 'lamp.r' + String(i + 1).padStart(2, '0'), x, z, chunk: zChunk(z), p }));
// P.festoon(c, -34.3, -41, -25.4, -41.5, 5.2, 6, 0.9)
strings.push({ id: 'str.festoon.r01', type: 'festoon', a: [-34.3, 5.2, -41], b: [-25.4, 5.2, -41.5], chunk: 'road1', p: { n: 6, sag: 0.9 } });
const J = {
  version: 2, area: 'road', source: { blend: 'stage/road.blend', sha256: '' }, bounds: registry.road.bounds, props, lamps, strings,
  npc: {}, paths: {},
  anchors: { dray: { z: -49.6 } },   // stage.js DRAY.z (x and the width stay ROAD)
};
const D = deriveArea(JSON.parse(JSON.stringify(J)), registry.road.rules || {});
if (D.propColliders.length !== legacy.length) throw new Error('collider count ' + D.propColliders.length + ' vs ' + legacy.length);
const withCol = props.filter(p => D.propColliders && true);
let k = 0;
for (const it of D.props) {
  const b = it._col; if (!b) continue;
  const [id, [x0, z0, x1, z1, h]] = legacy[k++];
  if (Math.abs(b.x0 - x0) + Math.abs(b.x1 - x1) + Math.abs(b.z0 - z0) + Math.abs(b.z1 - z1) + Math.abs(b.y1 - h) > 1e-9) throw new Error('collider mismatch ' + id + JSON.stringify(b));
  if (id !== it.id) throw new Error('order ' + id + ' ' + it.id);
}
if (D.covers.length) throw new Error('road props are not covers');
const out = process.argv[2] || new URL('../../src/stage/road.json', import.meta.url).pathname;
fs.writeFileSync(out, JSON.stringify(J));
console.log('wrote', out, props.length, 'props', lamps.length, 'lamps', strings.length, 'strings');
