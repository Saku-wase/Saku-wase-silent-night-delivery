// One-time bootstrap (kept for provenance): every ground item of main 44313af as a table -> tools/legacy/ground_table.json, { area: [item, ...] } in the legacy build order.
// tools/stage_ground_add.py then puts them into the five area .blend files (05_ground / 06_roads), and `npm run stage:export` writes them into src/stage/<area>.json.
// The values are the literals of stage.js (roadStrip calls 138 / 220 / 232 / 244, the market ground 147-177, the alley planes and channels 188-189 / 203-204), exterior.js 141-231
// (laneStreet, kerbs, pavements, coal holes), puddles.js 16-34 (the listed pools) and clutter.js 173-176 (small puddles).
import fs from 'node:fs';
const out = { station: [], market: [], alley: [], road: [], lane: [] };
const ids = (pre, k, w = 2) => pre + String(k).padStart(w, '0');
const box = (area, id, type, x0, x1, z0, z1, p = {}, chunk) => out[area].push({ id, type, x0, x1, z0, z1, ...(chunk ? { chunk } : {}), p });
const strip = (area, id, chunk, z0, z1) => out[area].push({ id, type: 'roadStrip', z0, z1, chunk, p: { ruts: [-30.5, -27.6], litterN: 10, litterR: 3, litterSeed: z0 } });
// stage.js: roadStrip(c, za, zb) of the four road chunks
strip('station', 'gnd.station.road', 'stn', -81, -57);
strip('road', 'gnd.road.r1', 'road1', -57, -33); strip('road', 'gnd.road.r2', 'road2', -33, -9); strip('road', 'gnd.road.r3', 'road3', -9, 25);
// the market ruin ground (stage.js 147-177)
box('market', 'gnd.market.plane', 'groundPlane', -72, -34.5, -81, -52);
box('market', 'gnd.market.apron1', 'apron', -72, -34.5, -81, -79.8, { h: 0.12 });
box('market', 'gnd.market.apron2', 'apron', -72, -70.8, -79.8, -52, { h: 0.12 });
box('market', 'gnd.market.apron3', 'apron', -72, -34.5, -53.2, -52, { h: 0.12, alleyCut: true });
box('market', 'gnd.market.pools', 'poolField', -68, -36, -78, -54, { n: 10, seed: 21 });
box('market', 'gnd.market.patch1', 'patch', -64, -56, -72, -68.5, { h: 0.02 });
box('market', 'gnd.market.patch2', 'patch', -46, -39, -62, -57, { h: 0.02 });
box('market', 'gnd.market.drifts', 'driftField', -66, -32.4, -75, -61, { n: 7, seed: 3 });
box('market', 'gnd.market.breakup', 'breakup', -71.5, -35, -80.5, -56.5, { seed: 5 });
[[-35, -74.5, -62, -64, 0.4], [-35, -58.5, -64, -67, 1.8]].forEach(([ax, az, bx, bz, bend], i) => out.market.push({ id: ids('gnd.market.rut', i + 1, 1), type: 'rut', a: [ax, az], b: [bx, bz], p: { bend } }));
[[-35.5, -77, -50.6, -68.4], [-70, -62, -53.5, -66.2], [-45, -57.5, -66, -76]].forEach(([ax, az, bx, bz], i) => out.market.push({ id: ids('gnd.market.trail', i + 1, 1), type: 'trail', a: [ax, az], b: [bx, bz], p: {} }));
box('market', 'gnd.market.clutter', 'clutterField', -71.5, -35, -80.5, -56.5, { seed: 9 });
// the alley (stage.js 188-189, 203-204): ground planes and the drainage channels, by chunk in build order
box('alley', 'gnd.alley.plane1', 'groundPlane', -57, -53, -52, -30, {}, 'alleyN');
box('alley', 'gnd.alley.plane2', 'groundPlane', -57, -53, -30, -9, {}, 'alleyS');
box('alley', 'gnd.alley.plane3', 'groundPlane', -53, -34.5, -13, -9, {}, 'alleyS');
box('alley', 'gnd.alley.channel1', 'channel', -55.4, -54.6, -52, -30, { hex: '#14110e', h: 0.012 }, 'alleyN');
box('alley', 'gnd.alley.channel2', 'channel', -55.4, -54.6, -30, -9, { hex: '#14110e', h: 0.012 }, 'alleyS');
box('alley', 'gnd.alley.channel3', 'channel', -57, -34.5, -11.4, -10.6, { hex: '#14110e', h: 0.012 }, 'alleyS');
// the lane (exterior.js 141-231): street x -24..32 (the plane is 56 long about x 4), the two pavements, the coal holes
out.lane.push({ id: 'gnd.lane.street', type: 'laneStreet', x0: -24, x1: 32, p: {} });   // z is the carriageway (code: GROUND_TYPES zFixed)
box('lane', 'gnd.lane.pave1', 'pavement', -24, 32, -0.95, 0);
box('lane', 'gnd.lane.pave2', 'pavement', -24, 32, -4.6, -3.65);
[[-17, -0.5], [-9.3, -0.5], [-3, -0.5], [13.5, -0.5], [20, -0.5], [27.5, -0.5], [-14, -4.1], [-2, -4.1], [9, -4.1], [22, -4.1]].forEach(([x, z], i) => out.lane.push({ id: ids('gnd.lane.hole', i + 1), type: 'coalHole', x, z, p: {} }));
// puddles.js: the 14 sunk setts in the ruts, then the 3 drips under the arch vault ([x, z], radii before the x2 of puddles.js, rot in radians)
[[-13.2, -2.92], [-10.4, -1.68], [-7.6, -1.7], [-4.3, -2.95], [-1.4, -2.95], [2.2, -1.66], [6.4, -2.9], [9.0, -2.94], [11.6, -1.68], [14.9, -2.9], [17.8, -1.68], [20.6, -2.92], [23.5, -2.9], [26.4, -1.7]].forEach(([x, z], i) => out.lane.push({ id: ids('gnd.lane.pd', i + 1), type: 'puddle', x, z, p: { rx: 0.45, rz: 0.24, rot: 0.2 } }));
[[-19.6, -1.9], [-18.6, -2.75], [-19.2, -3.25]].forEach(([x, z], i) => out.lane.push({ id: ids('gnd.lane.pd', i + 15), type: 'puddle', x, z, p: { rx: 0.5, rz: 0.3, rot: 0.4 } }));
// clutter.js 173-176: small non-reflective puddles ([x, z, sx, sz]); the plane is turned half a turn on every second one (flip)
[[-15, -1.0, 0.5, 0.14], [-9.4, -0.95, 0.7, 0.16], [-1.6, -1.0, 0.55, 0.14], [5.6, -0.98, 0.6, 0.15], [13.0, -0.9, 0.8, 0.2], [14.6, -0.85, 0.5, 0.15], [20, -1.0, 0.6, 0.14], [-6.5, -3.72, 0.6, 0.15], [4, -3.7, 0.7, 0.16], [15, -3.74, 0.5, 0.14]]
  .forEach(([x, z, sx, sz], i) => out.lane.push({ id: ids('gnd.lane.ps', i + 1), type: 'puddleSmall', x, z, p: { sx, sz, flip: i % 2 === 1 } }));
fs.writeFileSync(new URL('./ground_table.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
console.log(Object.entries(out).map(([a, l]) => a + ' ' + l.length).join(', '));
