// One-time bootstrap (kept for provenance): the legacy station constants of src/stage.js `stn` chunk (origin/main cba2f75, L126-139) as a table -> src/stage/station.json
// (then canonicalised with `python3 tools/stage_json.py --canon`; the sha256 is written by the exporter).
// Self-check: every derived prop collider equals the legacy c.solid(...) box (1e-9), in the legacy order bench, churns, luggage (the cart has none: col false).
import fs from 'node:fs';
import { deriveArea, colliderOf, quarter } from '../../src/stagerules.js';
import { registry } from '../stage_refs.mjs';

const deg = r => r * 180 / Math.PI, r4 = v => Math.round(v * 1e4) / 1e4;
const part = (type, x, z, ryRad = 0, p = {}, y = 0) => ({ type, x, y, z, ry: r4(deg(ryRad)), p });
function localCol(x, z, ryDeg, [X0, Z0, X1, Z1, h]) {   // world solid [x0,z0,x1,z1,h] -> local col [lx0,lx1,lz0,lz1,h] (inverse of the quarter-turn rule)
  const dx0 = X0 - x, dx1 = X1 - x, dz0 = Z0 - z, dz1 = Z1 - z, q = quarter(ryDeg);
  return [...[[dx0, dx1, dz0, dz1], [-dz1, -dz0, dx0, dx1], [-dx1, -dx0, -dz1, -dz0], [dz0, dz1, -dx1, -dx0]][q], h].map(r4);
}
const props = [], legacy = [];
const same = (a, b) => ['x0', 'x1', 'z0', 'z1', 'y1'].every(k => Math.abs(a[k] - b[k]) < 1e-9);
const add = (id, type, x, z, ryDeg, p, solid, o = {}) => {
  const it = { id, type, x, y: 0, z, ry: ryDeg, p, ...(o.parts ? { parts: o.parts } : {}) };
  if (o.noCol) it.col = false;
  else if (solid) {
    let def = null; try { def = type === 'cluster' ? null : colliderOf({ ...it, col: undefined }); } catch (e) { /* none */ }
    if (!(def && same(def, { x0: solid[0], z0: solid[1], x1: solid[2], z1: solid[3], y1: solid[4] }))) it.col = localCol(x, z, ryDeg, solid);
    legacy.push([id, solid]);
  }
  props.push(it);
};
// the legacy order: bench (92), churns (95), litter (96), luggage (98-99), cart (101)
add('prop.bench.s01', 'bench', -22.6, -80.3, 0, {}, [-23.8, -80.8, -21.4, -79.8, 1.1]);
add('prop.churns.s01', 'churns', -35.0, -80.2, 0, {}, [-35.4, -80.5, -33.5, -79.9, 0.8]);
add('prop.litter.s01', 'litter', -29, -78, 0, { r: 4, n: 12, seed: 3 }, null);
const crate = (x, z, s, ry, y = 0) => part('crate', x, z, ry, { s }, y);
add('prop.cluster.s01', 'cluster', -23.95, -79.4, 0, {}, [-25.3, -80.3, -22.6, -78.5, 2], {
  parts: [crate(-24.6, -79.4, 0.7, 0.3), crate(-24.0, -78.7, 0.55, -0.2), crate(-24.5, -79.2, 0.5, 0.6, 0.63), part('barrel', -23.2, -79.5), part('sack', -22.4, -79.3, 0, { hex: '#7a6a4a' }), part('sack', -22.0, -78.8, 0, { hex: '#6a5a3a' })],
});
add('prop.cart.s01', 'cart', -33.0, -79.6, r4(deg(Math.PI / 2 + 0.2)), {}, null, { noCol: true });   // no collider today
// P.lamp pool: 8 for stn.01, 7 else; light = the lamp_states.md assignment
const lamps = [['stn.01', -33.8, -77.2, { pool: 8, light: 'pulse' }], ['stn.02', -25.2, -70.5, { light: 'steady' }], ['stn.03', -33.8, -62, { light: 'flicker' }]].map(([id, x, z, p]) => ({ id, x, z, p }));
const J = { version: 2, area: 'station', source: { blend: 'stage/station.blend', sha256: '' }, bounds: registry.station.bounds, props, lamps, strings: [] };
const D = deriveArea(JSON.parse(JSON.stringify(J)), {});
if (D.propColliders.length !== legacy.length) throw new Error('collider count ' + D.propColliders.length + ' vs ' + legacy.length);
let k = 0;
for (const it of D.props) {
  const b = it._col; if (!b) continue;
  const [id, [x0, z0, x1, z1, h]] = legacy[k++];
  if (id !== it.id) throw new Error('order ' + id + ' ' + it.id);
  if (Math.abs(b.x0 - x0) + Math.abs(b.x1 - x1) + Math.abs(b.z0 - z0) + Math.abs(b.z1 - z1) + Math.abs(b.y1 - h) > 1e-4) throw new Error('collider mismatch ' + id + JSON.stringify(b));
}
if (D.covers.length) throw new Error('station props are not covers');
const out = process.argv[2] || new URL('../../src/stage/station.json', import.meta.url).pathname;
fs.writeFileSync(out, JSON.stringify(J));
console.log('wrote', out, props.length, 'props', lamps.length, 'lamps');
