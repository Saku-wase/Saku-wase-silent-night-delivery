// One-time bootstrap (kept for provenance): every decal and sign of main 6ed816f as a table -> tools/legacy/decals_table.json, { area: [decal, ...] } in the legacy build order.
// tools/stage_decals_add.py then puts them into the five area .blend files (15_decals), and `npm run stage:export` writes them into src/stage/<area>.json (version 3).
// Self-check: the pose derived from (host, u, v, p) equals the world position the legacy code placed the card at (1e-9). The legacy expressions are written out below as they stood in
// stage.js 132-136 / 193 / 210 / 248-250, lane.js 449-457 / 495, clutter.js 196-205, exterior.js 346 / 459.
import fs from 'node:fs';
import { decalPose } from '../../src/structrules.js';
import { FACES, LEGACY_FACES } from '../../src/stageconst.js';
const ALL = { ...FACES, ...LEGACY_FACES };

const out = { station: [], alley: [], road: [], lane: [] }, legacy = {};
const add = (area, id, type, host, u, v, p, world) => { const it = { id, type, host, u, v, p }; out[area].push(it); legacy[id] = world; };
const F = (id) => ALL[id], pt = (f, u, d) => [f.ox + u * f.nz + d * f.nx, f.oz - u * f.nx + d * f.nz];   // Frame.pt (stagekit.js)

// ---- station (stage.js 132-136): the frame is Frame(c, -36, -81, 0, 1)
{ const f = F('face.stn');
  add('station', 'dcl.station.sign', 'sign', 'face.stn', 6, 4.2, { w: 4.15, h: 1.05, idx: 0, d: 0.12 }, [...pt(f, 6, 0.12), 4.2 + 1.05 / 2]);
  add('station', 'dcl.station.timetable', 'timetable', 'face.stn', 19, 1.0, { w: 1.6, h: 1.2 }, [...pt(f, 19, 0.075), 1.0 + 0.6]);
  add('station', 'dcl.station.clock', 'wallClock', 'face.stn', 22.5, 5.0, {}, [...pt(f, 22.5, 0.12), 5.0]); }
// ---- alley (stage.js 193, 210): FE = Frame(c, -53, -52, -1, 0), FB1 = Frame(c, -53, -13, 0, 1)
{ const f = F('face.alleyN.e'), g = F('face.alleyS.b1');
  add('alley', 'dcl.alley.plate', 'plate', 'face.alleyN.e', 2.2, 2.85, { row: 9, w: 1.2, h: 0.17 }, [...pt(f, 2.2, 0.075), 2.85 + 0.17 / 2]);
  add('alley', 'dcl.alley.bend', 'wallLamp', 'face.alleyS.b1', 0.5, 3.0, { light: 'steady' }, [...pt(g, 0.5, 0.55), 3.1]); }   // the light point (lx, 3.1, lz) = FB1.pt(0.5, 0.55)
// ---- road (stage.js 248-250): FH = Frame(c, -34.5, 13.5, 1, 0)
{ const f = F('face.road3.h2');
  add('road', 'dcl.road.sign', 'sign', 'face.road3.h2', 9.5, 2.78, { w: 1.2, h: 0.3, idx: 14, d: 0.1 }, [...pt(f, 9.5, 0.1), 2.78 + 0.15]);
  add('road', 'dcl.road.plate9', 'numberPlate', 'face.road3.h2', 10.7, 1.45, { text: 'No. 9', d: 0.12 }, [...pt(f, 10.7, 0.1).map((v, i) => i === 0 ? v + 0.02 : v), 1.45]); }
// ---- lane
const zf = -4.6, W = [['ware', 6.5], ['timber', 4.2], ['timber', 3.6], ['stone', 6.0], ['timber', 4.8], ['stone', 5.2], ['timber', 4.0], ['ware', 5.6], ['stone', 6.4]];
const far = F('face.lane.far'), ter = F('face.terrace');
const worldFar = (x, y, z) => [x, z, y];   // legacy (x, y, z) -> [x, z, y] as compared below (x, z, y)
let n = 0, b = 0, x = -17;
const uFar = (x) => x - far.ox, uTer = (x) => ter.ox - x;
const note = (id, host, u, v, p, wx, wy, wz) => add('lane', id, 'notice', host, u, v, p, [wx, wz, wy]);
const bill = (id, host, u, v, p, wx, wy, wz) => add('lane', id, 'bill', host, u, v, p, [wx, wz, wy]);
const ids = (pre, k) => pre + String(k).padStart(2, '0');
W.forEach(([kind, wd], i) => {   // lane.js 449-455: police notices on the doors of shops 1, 2, 4, 6; bills on the tenement next door of 2 and 4
  if ([1, 2, 4, 6].includes(i)) {
    const nx = x + wd / 2 + wd * 0.3; note(ids('dcl.lane.n', ++n), 'face.lane.far', uFar(nx), 1.45, { d: 0.405, curl: true, rz: 0 }, nx, 1.45, zf + 0.405);
    if (i === 2 || i === 4) { const bx = x + wd + (i === 4 ? 2.1 : 0.7); bill(ids('dcl.lane.b', ++b), 'face.lane.far', uFar(bx), 1.45, { d: 0.31, rz: 0.05 * 180 / Math.PI }, bx, 1.45, zf + 0.31); }
  }
  if (i === 3) {   // lane.js 457
    note(ids('dcl.lane.n', ++n), 'face.lane.far', uFar(3.0), 1.5, { d: 0.305, curl: true, rz: 0 }, 3.0, 1.5, -4.295);
    bill(ids('dcl.lane.b', ++b), 'face.lane.far', uFar(1.0), 1.2, { d: 0.305, rz: -0.04 * 180 / Math.PI }, 1.0, 1.2, -4.295);
  }
  x += wd;
});
// lane.js 495: two notices inside the railway arch (archG at x -19, z (zf + 0) / 2; HALF 2.3)
{ const ax = -19, az = zf / 2, HALF = 2.3;
  note(ids('dcl.lane.n', ++n), 'face.arch.n', ax - 0.2 + 21.1, 1.55, { d: 0.012, curl: true, rz: 0 }, ax - 0.2, 1.55, az - HALF + 0.012);
  note(ids('dcl.lane.n', ++n), 'face.arch.s', -16.9 - (ax + 1.0), 1.55, { d: 0.012, curl: true, rz: 0 }, ax + 1.0, 1.55, az + HALF - 0.012); }
// exterior.js 346: plain (no curl) notices on the odd terrace plots, x0 + 2.2, y 1.6, z Fz - 0.006
for (const i of [-3, -1, 3, 5]) { const wx = i * 5.5 + 2.2; note(ids('dcl.lane.n', ++n), 'face.terrace', uTer(wx), 1.6, { d: 0.006, curl: false, rz: 0 }, wx, 1.6, -0.42 - 0.006); }
// exterior.js 459: the No. 28 brass plate (0.3 x 0.15) at (5.5, 2.45, -0.345)
add('lane', 'dcl.lane.plate28', 'numberPlate', 'face.no28', 11 - 5.5, 2.45, { text: '28', d: 0.065 }, [5.5, -0.345, 2.45]);
// clutter.js 196-205: the 22 torn bills, [x, y, z, cell, facing, scale] in the legacy order; the card sits at z + 0.005 * facing
const bills = [[-19.9, 1.5, -4.58, 0, 1], [-18.7, 1.7, -4.58, 1, 1], [-17.6, 1.45, -4.58, 2, 1], [11.9, 1.7, -4.27, 1, 1], [26.0, 1.6, -4.27, 2, 1], [-0.5, 1.5, -0.428, 3, -1]];
for (const i of [-3, -1, 3, 5]) bills.push([i * 5.5 + 5.05, 1.5, -0.428, (i + 9) % 4, -1], [i * 5.5 + 1.75, 1.35, -0.428, (i + 6) % 4, -1]);
[[9.9, 0.52, -4.27, 1, 1], [13.0, 0.62, -4.27, 3, 1], [24.4, 0.5, -4.27, 0, 1], [27.0, 0.7, -4.27, 2, 1], [-19.0, 0.58, -4.58, 3, 1], [-16.9, 0.48, -4.58, 0, 1], [-7.4, 0.55, -0.428, 2, -1], [18.3, 0.6, -0.428, 1, -1]].forEach(([x, y, z, k, f]) => bills.push([x, y, z, k, f, 0.6]));
bills.forEach(([x, y, z, k, f, sc = 1], j) => {
  const wz = z + 0.005 * f, id = ids('dcl.lane.tb', j + 1);
  if (f > 0) add('lane', id, 'billTorn', 'face.lane.far', uFar(x), y, { d: Math.round((wz - zf) * 1e4) / 1e4, cell: k, scale: sc }, [x, wz, y]);
  else add('lane', id, 'billTorn', 'face.terrace', uTer(x), y, { d: Math.round((-0.42 - wz) * 1e4) / 1e4, cell: k, scale: sc }, [x, wz, y]);
});

// ---- self-check: for the cards whose pose is the card centre (notice, bill, billTorn, numberPlate) the derived pose equals the legacy world position (x, z, y); a sign's x, z too (v is its bottom edge)
let worst = 0, checked = 0;
for (const [area, list] of Object.entries(out)) for (const it of list) {
  const w = legacy[it.id], P = decalPose(it, ALL), got = [P.x, P.z, P.y];
  if (!(it.p && 'd' in it.p)) continue;   // timetable, plate, wallClock, wallLamp: offsets are fixed by their builders
  const n = it.type === 'sign' ? 2 : 3, e = Math.max(...got.slice(0, n).map((g, i) => Math.abs(g - w[i]))); worst = Math.max(worst, e); checked++;
  if (e > 1e-6) throw new Error(`${it.id}: derived ${got} vs legacy ${w}`);
}
console.log('decals', Object.entries(out).map(([a, l]) => a + ' ' + l.length).join(', '), '; checked', checked, 'worst mismatch', worst.toExponential(2));
fs.writeFileSync(new URL('./decals_table.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
