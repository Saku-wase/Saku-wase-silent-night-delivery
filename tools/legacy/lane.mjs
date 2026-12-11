// One-time bootstrap (kept for provenance): the legacy lane constants (src/clutter.js, src/exterior.js, src/lane.js at origin/main a235824) as a table
// -> src/stage/lane.json (then canonicalised with `python3 tools/stage_json.py --canon`). Self-check: every derived collider is null (the wall band), so the layout
// gains no collider; the type counts match the legacy arrays.
import fs from 'node:fs';
import { deriveArea } from '../../src/stagerules.js';
import { registry } from '../stage_refs.mjs';

const deg = r => r * 180 / Math.PI, r4 = v => Math.round(v * 1e4) / 1e4;
const pad = (n, w = 2) => String(n).padStart(w, '0');
const props = [], it = (id, type, x, z, ryDeg, p) => props.push({ id, type, x, y: 0, z, ry: ryDeg, p });
// clutter.js barrelsAt [x, z, tilt]
[[-12.1, -4.0], [-11.45, -3.97], [-11.8, -4.05, 1], [0.6, -4.0], [1.25, -3.98], [10.4, -4.0], [24.6, -4.0], [-0.1, -0.3], [19.5, -4.0]]
  .forEach(([x, z, tilt], i) => it('prop.lbarrel.b' + pad(i + 1), 'lbarrel', x, z, 0, tilt ? { tilt: true } : {}));
// clutter.js crates [x, z, r (rad), up]
[[-14.6, -4.0, 0], [-14.55, -4.0, 0.4, 1], [-14.2, -4.05, 0.1], [19.9, -4.0, 0.2], [26.0, -4.0, -0.15], [26.0, -4.02, 0.3, 1], [6.5, -3.95, 0.5]]
  .forEach(([x, z, r, up], i) => it('prop.lcrate.c' + pad(i + 1), 'lcrate', x, z, r4(deg(r)), up ? { up: true } : {}));
it('prop.handcart.h1', 'handcart', 12.0, -4.05, r4(deg(0.35)), {});
// clutter.js litter clusters (xs list with jitter, the extra every 3rd, 3 fixed), hard spots, the pub step heap, 4 dung trails
let n = 0; const cl = (x, z, jit) => it('prop.litterLane.cl' + pad(++n), 'litterLane', x, z, 0, jit ? { jit: true } : {});
[-14, -11, -7.5, -4, 0.5, 3, 6, 9.5, 13.4, 16, 20].forEach((x, i) => { cl(x, i % 2 ? -1.2 : -3.45, true); if (i % 3 === 0) cl(x + 1.2, i % 2 ? -3.45 : -1.2, false); });
cl(-6.4, -1.2, false); cl(-5.0, -3.45, false); cl(-8.3, -3.45, false);
[[-3.0, -2.9], [-4.5, -3.6], [-2.0, -1.25], [-16.5, -2.6], [-15.5, -3.7], [-14.5, -1.9], [16.5, -3.7], [17.0, -1.3], [15.5, -2.7], [1.5, -1.2]]
  .forEach(([x, z], i) => it('prop.litterLane.hd' + pad(i + 1), 'litterLane', x, z, 0, { kind: 'hard' }));
it('prop.litterLane.hp1', 'litterLane', 13.5, -1.18, 0, { kind: 'heap' });
[[-2.0, -12, 1], [-2.6, 20, -1], [-2.0, 1, 1], [-2.6, 9, -1]].forEach(([tz, tx, dir], i) => it('prop.litterLane.tr' + (i + 1), 'litterLane', tx, tz, 0, { kind: 'trail', ...(dir < 0 ? { dir: -1 } : {}) }));
// exterior.js lanterns [x, side, lit]; z = the wall of the side (Fz - 0.55 near, LANE_Z + 0.75 + 0.55 far)
[[-13.5, -1, 1], [-6, 1, 0], [2.9, -1, 1], [8.2, 1, 1], [17.5, -1, 0], [21.5, 1, 1], [26.2, -1, 1]]
  .forEach(([x, side, lit], i) => it('prop.lantern.l' + (i + 1), 'lantern', x, side > 0 ? -0.97 : -3.3, 0, { side, ...(lit ? {} : { lit: false }) }));
// clutter.js washing lines
const strings = [{ id: 'str.washLine.w1', type: 'washLine', a: [16.6, 4.3, -0.4], b: [17.2, 3.9, -3.2], p: {} }, { id: 'str.washLine.w2', type: 'washLine', a: [-8.8, 3.7, -0.4], b: [-8.2, 3.3, -3.2], p: { phase: 2.1 } }];
const J = { version: 2, area: 'lane', source: { blend: 'stage/lane.blend', sha256: '' }, bounds: registry.lane.bounds, props, strings,
  npc: { stranger: { x: 25.6, z: -2.6, h: -90 } },                                   // lane.js: the stranger (rotation.y -PI/2)
  paths: { passerby: { pts: [[19.5, -4.0], [19.5, -0.8]], closed: false, p: {} } },   // lane.js: the passer-by crosses x 19.5, z -4.0 -> -0.8
  anchors: { stash: { x: 27.9, z: -3.25 } } };                                       // exterior.js: the chimney sweep's stash (LANE_Z + 1.35)
const D = deriveArea(JSON.parse(JSON.stringify(J)), registry.lane.rules);
if (D.propColliders.length || D.covers.length) throw new Error('lane props must have no collider / cover (wall band): ' + D.propColliders.length);
const cnt = t => props.filter(p => p.type === t).length;
if (cnt('lbarrel') !== 9 || cnt('lcrate') !== 7 || cnt('lantern') !== 7 || props.filter(p => p.p.kind === 'hard').length !== 10 || props.filter(p => p.type === 'litterLane' && !p.p.kind).length !== 18) throw new Error('count mismatch');
const out = process.argv[2] || new URL('../../src/stage/lane.json', import.meta.url).pathname;
fs.writeFileSync(out, JSON.stringify(J));
console.log('wrote', out, props.length, 'props');
