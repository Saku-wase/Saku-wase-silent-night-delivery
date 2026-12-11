// One-time bootstrap (kept for provenance): the legacy alley constants (src/stage.js alleyN / alleyS L168-207, src/tutorial.js SPOT 2 / constable, the tut.barrel of market.json
// at origin/main d8f0ea9) as a table -> src/stage/alley.json (then canonicalised with `python3 tools/stage_json.py --canon`).
// Self-check: every cluster's derived collider equals the legacy c.solid(...) box (1e-9) and no other prop has a collider.
import fs from 'node:fs';
import { deriveArea } from '../../src/stagerules.js';
import { registry } from '../stage_refs.mjs';

const deg = r => r * 180 / Math.PI, r4 = v => Math.round(v * 1e4) / 1e4, pad = n => String(n).padStart(2, '0');
const hx = n => '#' + n.toString(16).padStart(6, '0');
const part = (type, x, z, ryRad = 0, p = {}, y = 0) => ({ type, x, y, z, ry: r4(deg(ryRad)), p });
const B = (x, z, hex) => part('barrel', x, z, 0, hex ? { hex: hx(hex) } : {});
const C = (x, z, s, ry, y = 0) => part('crate', x, z, ry, s === 0.6 ? {} : { s }, y);   // `p` holds only non-default params (as the exporter writes it)
const S = (x, z) => part('sack', x, z);
const zChunk = z => (z < -30 ? 'alleyN' : 'alleyS');
const props = [], lamps = [], strings = [];
// [id, world solid [x0,z0,x1,z1,h], parts]
const clusters = [
  ['a01', [-57, -48.2, -55.9, -46.0, 1], [B(-56.5, -47.6), B(-56.4, -46.6, 0x3a2c1c)]],
  ['a02', [-53.95, -41.65, -53, -40.0, 1.2], [C(-53.6, -41.2, 0.7, 0.1), C(-53.5, -40.4, 0.55, -0.2), C(-53.6, -41.1, 0.5, 0.2, 0.63)]],
  ['a03', [-57, -37.3, -55.9, -35.4, 1], [B(-56.5, -36.7), S(-56.0, -35.8)]],
  ['a04', [-57, -26.2, -55.9, -24.0, 1], [B(-56.5, -25.6), C(-56.4, -24.6, 0.6, 0.3)]],
  ['a05', [-53.95, -22.0, -53, -19.2, 1.2], [C(-53.6, -21.5, 0.65, 0.2), C(-53.5, -20.8, 0.5, 0.1, 0.58), B(-53.6, -19.7, 0x3a2c1c)]],
  ['a06', [-45.1, -13, -43.1, -12.0, 1], [B(-44.5, -12.55), B(-43.7, -12.5, 0x3a2c1c)]],
  ['a07', [-39.0, -10.2, -37.4, -9.0, 1], [C(-38.5, -9.6, 0.6, 0.2), S(-37.8, -9.6)]],
];
for (const [id, [x0, z0, x1, z1, h], parts] of clusters) {
  const x = (x0 + x1) / 2, z = (z0 + z1) / 2;
  props.push({ id: 'prop.cluster.' + id, type: 'cluster', x: r4(x), y: 0, z: r4(z), ry: 0, chunk: zChunk(z), p: {}, col: [r4(x0 - x), r4(x1 - x), r4(z0 - z), r4(z1 - z), h], parts });
}
// P.litter(c, x, z, r, n, seed)
[[-55, -42, 2.2, 22, 4], [-55, -34, 2, 16, 5], [-55, -22, 2.2, 22, 6], [-45, -11, 3, 14, 7]].forEach(([x, z, r, n, seed], i) =>
  props.push({ id: 'prop.litter.t' + pad(i + 1), type: 'litter', x, y: 0, z, ry: 0, chunk: zChunk(z), p: { r, n, seed } }));
props.forEach(q => { for (const k of Object.keys(q.p)) if ((q.type === 'litter') && ((k === 'r' && q.p[k] === 3) || (k === 'n' && q.p[k] === 12) || (k === 'seed' && q.p[k] === 1))) delete q.p[k]; });
// lampAt(c, x, z, { pool, h })
[[-53.55, -43, 5.5], [-56.5, -19.5, 5.5], [-45, -12.6, 6], [-36.3, -9.6, 6]].forEach(([x, z, pool], i) => lamps.push({ id: 'lamp.a' + (i + 1), x, z, chunk: zChunk(z), p: { pool, h: 3 } }));
// D.laundry(c, x0, z0, x1, z1, y, seed)
[[-56.96, -45, -53.04, -45.3, 4.7, 1], [-56.96, -38.3, -53.04, -37.9, 5.4, 2], [-56.96, -33.7, -53.04, -33.3, 4.9, 6], [-56.96, -28.5, -53.04, -28.2, 4.7, 3], [-56.96, -17, -53.04, -16.8, 4.4, 4], [-48, -12.96, -48.2, -9.04, 4.6, 5], [-41, -12.96, -41.2, -9.04, 5.2, 7]]
  .forEach(([x0, z0, x1, z1, y, seed], i) => strings.push({ id: 'str.laundry.w' + (i + 1), type: 'laundry', a: [x0, y, z0], b: [x1, y, z1], chunk: zChunk(z0), p: seed === 1 ? {} : { seed } }));
const J = {
  version: 2, area: 'alley', source: { blend: 'stage/alley.blend', sha256: '' }, bounds: registry.alley.bounds, props, lamps, strings,
  tutorial: { barrel: { id: 'tut.barrel', x: -56, z: -30.5, r: 0.52, h: 1.5 } },                          // market.json (moved)
  npc: { tutSpot2: { x: -55, z: -50.4, yaw: 180 }, tutSpot3: { x: -33.4, z: -11 } },                       // tutorial.js SPOT 2 (ALLEY_X, -50.4, PI); stage.js MOUTH
  paths: { constable: { pts: [[-55, -14.2], [-55, -46], [-55, -11], [-37.5, -11]], closed: false, p: {} } }, // tutorial.js updatePatrol: spawn, north end, south end (clamped), end of the bend
  anchors: {},
};
const D = deriveArea(JSON.parse(JSON.stringify(J)), registry.alley.rules || {});
if (D.propColliders.length !== clusters.length) throw new Error('collider count ' + D.propColliders.length);
clusters.forEach(([id, [x0, z0, x1, z1, h]], i) => { const k = D.propColliders[i]; if (Math.abs(k.x0 - x0) + Math.abs(k.x1 - x1) + Math.abs(k.z0 - z0) + Math.abs(k.z1 - z1) + Math.abs(k.y1 - h) > 1e-9) throw new Error('collider mismatch ' + id + JSON.stringify(k)); });
if (D.covers.length) throw new Error('alley props are not covers');
const out = process.argv[2] || new URL('../../src/stage/alley.json', import.meta.url).pathname;
fs.writeFileSync(out, JSON.stringify(J));
console.log('wrote', out, props.length, 'props', lamps.length, 'lamps', strings.length, 'strings');
