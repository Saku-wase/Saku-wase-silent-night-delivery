// One-time bootstrap (kept for provenance): every building of the chunk kit of main a74cf9f as a table -> tools/legacy/structures_table.json, { area: [block, ...] } in the legacy build order.
// tools/stage_struct_add.py then puts them into the five area .blend files (10_buildings), and `npm run stage:export` writes them into src/stage/<area>.json (version 3; the market file is
// migrated from version 1: its `buildings` become blocks). The legacy expressions are written out below as they stood in stage.js 119-137, 156-165 (market.json), 190-194, 205-211, 221-222,
// 233-234, 246-258. Self-check: the frame derived from (block, face, u0, off) equals the literal Frame(c, ox, oz, nx, nz) of the legacy code (1e-9), and the legacy solids are the blocks.
//   node tools/legacy/structures.mjs [market.json of version 1]
import fs from 'node:fs';
import { facadeFrame, checkStructure } from '../../src/structrules.js';
const root = new URL('../../', import.meta.url).pathname;
const out = { station: [], market: [], alley: [], road: [] }, expect = {};
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };   // stagekit.js
const hx = (n) => '#' + n.toString(16).padStart(6, '0');
const block = (area, id, chunk, x0, z0, x1, z1, h, facades) => { const b = { id, type: 'block', x0, x1, z0, z1, h, chunk, facades: facades.map(f => ({ ...f, p: { ...f.p } })) }; out[area].push(b); return b; };
const fac = (id, face, u0, len, off, p, frame) => { expect[id] = frame; return { id, face, u0, len, ...(off ? { off } : {}), p }; };
const shop = (u, w, idx, a1, a2, aw) => aw === false ? [u, w, idx, hx(a1), hx(a2), false] : [u, w, idx, hx(a1), hx(a2)];
const doors = (...d) => d.map(([u, c, l]) => [u, hx(c), l]);

// ---- station: Frame(c, -36, -81, 0, 1), c.solid(-36, -97, -6, -80.75); the station wall sits 0.25 behind the solid's face
{ const win = [[13.2, 17, 20.8, 24.6, 28.2].map((u, i) => [u, 1.0, 1.3, 3.4, i % 2 === 0 ? 1 : 0])]; const w2 = []; for (let u = 1.5; u < 29; u += 3) w2.push([u, 6.2, 1.0, 2.2, hash(u, 5) < 0.45 ? 1 : 0]);
  block('station', 'bld.station.1.stn', 'stn', -36, -97, -6, -80.75, 11, [fac('fac.station.1.stn', 'S', 0, 30, -0.25, { brick: 'brick', fh: 5.2, seed: 3, spacing: 3, skip: 'all', chimneys: 2, tone: 0.95, windows: [...win[0], ...w2],
    bigDoors: [{ u: 6, w: 1.9, h: 2.8, hex: hx(0x3a2418), lit: 1, glass: 1 }], drift: [[15, 30, 0.3, 0.06, 0, -0.02]] }, [-36, -81, 0, 1, 30])]); }
// ---- market (stage.js 156-165, market.json v1 `buildings`): front(Frame(...), id, len, h, style, shops, pipes, seed, extra); doors painted by (shop index + seed) % 5, litUpper 0.22
{ const J = JSON.parse(fs.readFileSync(process.argv[2] || root + 'src/stage/market.json', 'utf8'));
  if (!J.buildings) throw new Error('market.json is not version 1 (no buildings)');
  const drifts = { 'bldg.N': [[18, 36, 0.3, 0.06, 0.12, 0.02]], 'bldg.W': [[14, 28, 0.3, 0.06, 0.12, 0.02]] };   // SN.drift(36, .3, .06, -54, .12, -80.98, ry 0) / (28, .3, .06, -71.98, .12, -66, ry PI/2)
  const names = { 'bldg.N': 'n', 'bldg.S1': 's1', 'bldg.S2': 's2', 'bldg.W': 'w' }, order = ['bldg.N', 'bldg.S1', 'bldg.S2', 'bldg.W'];
  order.forEach((id, k) => { const b = J.buildings.find(q => q.id === id), face = { S: 'S', E: 'E', N: 'N', W: 'W' }[b.front], p = { ...b.style, skip: 'shops', shopfronts: b.shops, detail: { pipes: b.pipes, litUpper: 0.22 } };
    if (b.extra && b.extra.pool !== undefined) p.pool = b.extra.pool; if (b.extra && b.extra.steps !== undefined) p.steps = b.extra.steps; if (drifts[id]) p.drift = drifts[id];
    block('market', 'bld.market.' + (k + 1) + '.' + names[id], 'market', b.x0, b.z0, b.x1, b.z1, b.h, [fac('fac.market.' + (k + 1) + '.' + names[id], face, b.u0 || 0, b.len, 0, p, null)]); });
}
// ---- alley, north half (stage.js 190-194)
const dk = { brick: 'dkbrick', wet: true, spacing: 2.6 };
block('alley', 'bld.alleyN.1.w', 'alleyN', -90, -52, -57, -29, 13, [fac('fac.alleyN.1.w', 'E', 1, 22, 0, { ...dk, seed: 21, tone: 0.7, doors: doors([15, 0x2a1c14, 0]), lit: 0.16, boards: 0.5, chimneys: 2, shops: [shop(15, 1.9, 10, 0, 0, false)], detail: { pipes: [7.5], litUpper: 0.26 }, drift: [[11, 22, 0.25, 0.05, 0, 0.03]] }, [-57, -30, 1, 0, 22])]);
block('alley', 'bld.alleyN.2.e', 'alleyN', -53, -52, -34.5, -29, 12.5, [fac('fac.alleyN.2.e', 'W', 0, 22, 0, { ...dk, seed: 22, tone: 0.75, doors: doors([5, 0x1a1a18, 0], [16, 0x2a1c14, 0]), lit: 0.18, boards: 0.4, chimneys: 2, shops: [shop(16, 1.9, 7, 0, 0, false)], detail: { pipes: [10.5], litUpper: 0.26 }, drift: [[11, 22, 0.25, 0.05, 0, 0.03]] }, [-53, -52, -1, 0, 22])]);
// ---- alley, south half and the bend (stage.js 205-211): two walls on one block (FE + FB1); FB2 sits 0.4 m behind the north face of the third block
block('alley', 'bld.alleyS.1.w', 'alleyS', -90, -30, -57, -8.4, 13, [fac('fac.alleyS.1.w', 'E', 0.6, 21, 0, { ...dk, seed: 23, tone: 0.7, doors: doors([6, 0x2a1c14, 0]), lit: 0.12, boards: 0.6, chimneys: 2, detail: { pipes: [10.5, 16.5], litUpper: 0.24 }, drift: [[11, 18, 0.25, 0.05, 0, 0.03]] }, [-57, -9, 1, 0, 21])]);
block('alley', 'bld.alleyS.2.e', 'alleyS', -53, -30, -34.5, -13, 12.5, [
  fac('fac.alleyS.2.e', 'W', 0, 17, 0, { ...dk, seed: 24, tone: 0.75, doors: doors([8, 0x1a1a18, 0]), lit: 0.14, boards: 0.5, chimneys: 1, detail: { pipes: [4.6], litUpper: 0.24 }, drift: [[8, 18, 0.25, 0.05, 0, 0.03]] }, [-53, -30, -1, 0, 17]),
  fac('fac.alleyS.3.b1', 'S', 0, 18.5, 0, { ...dk, seed: 25, tone: 0.8, doors: doors([11, 0x2a1c14, 0]), lit: 0.18, boards: 0.4, detail: { pipes: [7], litUpper: 0.24 } }, [-53, -13, 0, 1, 18.5])]);
block('alley', 'bld.alleyS.3.s', 'alleyS', -57, -9.4, -34.5, -8.4, 12.5, [fac('fac.alleyS.4.b2', 'N', 0, 22.5, -0.4, { ...dk, seed: 26, tone: 0.75, doors: doors([16, 0x1a1a18, 0]), lit: 0.2, boards: 0.4, detail: { pipes: [9, 20], litUpper: 0.24 } }, [-34.5, -9, 0, -1, 22.5])]);
// ---- road (stage.js 221-222, 233-234, 246-258)
block('road', 'bld.road1.1.e', 'road1', -53, -52, -34.5, -33, 12, [fac('fac.road1.1.e', 'E', 0, 19, 0, { brick: 'brick', seed: 31, tone: 0.8, doors: doors([7, 0x1c2a22, 0], [14.5, 0x3a1416, 1]), lit: 0.25, boards: 0.25, chimneys: 2, spacing: 2.6,
  shops: [shop(7, 3.0, 2, 0x7a2a22, 0xc8b890), shop(14.5, 3.0, 11, 0x2a4a2a, 0xc8c0a0), shop(2.5, 2.6, 8, 0x8a6a2a, 0xd8c8a0, false)], drift: [[9.5, 19, 0.3, 0.06, 0.12, 0.05]] }, [-34.5, -33, 1, 0, 19])]);
block('road', 'bld.road2.1.e', 'road2', -53, -33, -34.5, -13, 12, [fac('fac.road2.1.e', 'E', 0, 20, 0, { brick: 'brick', seed: 32, tone: 0.85, doors: doors([6.5, 0x2a1c14, 0], [13.5, 0x1a1a18, 0]), lit: 0.28, boards: 0.2, chimneys: 2, spacing: 2.6,
  shops: [shop(6.5, 3.0, 6, 0x20405a, 0xc8c0a0), shop(13.5, 3.0, 4, 0x4a2a3a, 0xb8a888), shop(19, 2.4, 3, 0x2a5a3a, 0xc8c0a0, false)], drift: [[10, 20, 0.3, 0.06, 0.12, 0.05]] }, [-34.5, -13, 1, 0, 20])]);
block('road', 'bld.road3.1.h2', 'road3', -46.5, -8.5, -34.5, 13.5, 10.6, [fac('fac.road3.1.h2', 'E', 0, 22, 0, { brick: 'brick', seed: 41, tone: 1.0, fh: 3.4, doors: doors([9.5, 0x1d2a22, 1]), doorW: 1.1, spacing: 2.8, litList: [[1, 1], [1, 5], [0, 2]], wreaths: [[9.5, 1.95]], chimneys: 3, driftY: 0.12,
  drift: [[11, 22, 0.3, 0.06, 0.12, 0.05]] }, [-34.5, 13.5, 1, 0, 22])]);
block('road', 'bld.roadEnd.1.sb', 'roadEnd', -46.5, 13.5, -34.5, 26, 11, [fac('fac.roadEnd.1.sb', 'E', 1, 11.5, 0, { brick: 'brick', seed: 42, tone: 0.85, doors: doors([5.5, 0x2a1c14, 0]), lit: 0.3, boards: 0.2, chimneys: 2, shops: [shop(5.5, 3.0, 9, 0x20405a, 0xc8c0a0)] }, [-34.5, 25, 1, 0, 11.5])]);
block('road', 'bld.roadEnd.2.se', 'roadEnd', -35, 25, -16.8, 29, 11, [fac('fac.roadEnd.2.se', 'N', 4.5, 13.2, 0, { brick: 'dkbrick', seed: 43, tone: 0.8, doors: doors([6.6, 0x1a1a18, 0]), lit: 0.2, boards: 0.3 }, [-21.3, 25, 0, -1, 13.2])]);
block('road', 'bld.roadEnd.3.v', 'roadEnd', -21.4, 10, -16.8, 29, 6.4, []);   // the solid beside the viaduct at the south end (no wall)

// self-check
const R = 1e-9;
for (const [area, list] of Object.entries(out)) for (const b of list) { checkStructure(b, area);
  for (const f of b.facades) { const e = expect[f.id], fr = facadeFrame(b, f); if (e) { const got = [fr.ox, fr.oz, fr.nx, fr.nz, fr.len]; e.forEach((v, i) => { if (Math.abs(v - got[i]) > R) throw new Error(`${f.id}: frame ${got} != legacy ${e}`); }); }
    if (f.u0 < 0 || f.u0 + f.len > fr.faceLen + 1e-9) console.log('warning:', f.id, 'overhangs its block face (u0 + len > face length)'); } }
const market = out.market.map(b => b.facades[0].id);
fs.writeFileSync(root + 'tools/legacy/structures_table.json', JSON.stringify(out, null, 1) + '\n');
console.log('structures table:', Object.entries(out).map(([a, l]) => `${a} ${l.length} blocks / ${l.reduce((n, b) => n + b.facades.length, 0)} facades`).join(', '), '| market', market.join());
