// Cross-area lints (node only, no Blender). The code keeps the camera paths, zones and start points; the area files are checked against them (design 5.2).
// errors fail `npm run stage:check`; warnings are printed. Imports src/stageconst.js (the same constants the game uses).
import fs from 'node:fs';
import * as C from '../src/stageconst.js';
import { deriveMarket, deriveArea } from '../src/stagerules.js';
import { registry, buildRules } from './stage_refs.mjs';
import { DECAL_TYPES, GROUND_TYPES, faceOf } from '../src/structrules.js';
import { areaDecalTris, areaGroundTris } from './stage_tris.mjs';
const root = new URL('..', import.meta.url).pathname;
const rules = buildRules(), errs = [], warns = [];
const A = {};
for (const [name, cfg] of Object.entries(registry)) { const J = JSON.parse(fs.readFileSync(root + cfg.json, 'utf8')); A[name] = { cfg, J, D: cfg.version === 1 ? deriveMarket(J) : deriveArea(J, rules[name] || {}) }; }
const budget = JSON.parse(fs.readFileSync(root + 'tools/stage_budget.json', 'utf8'));
const inside = (k, x, z, pad = 0) => k.x0 - pad < x && x < k.x1 + pad && k.z0 - pad < z && z < k.z1 + pad;
const overlap = (k, r) => k.x0 < r.x1 && k.x1 > r.x0 && k.z0 < r.z1 && k.z1 > r.z0;
const allCols = () => Object.entries(A).flatMap(([n, a]) => (a.D.propColliders || []).map(k => [n, k]));
// start points: no prop collider within 0.35 m
const pts = { START: C.START, OPENING_START: C.OPENING_START, LADDER_FOOT: C.LADDER_FOOT, TUT_START: A.market && A.market.D.TUT_START };
if (A.lane && A.lane.D.anchors.stash) pts.STASH = A.lane.D.anchors.stash;
for (const [pn, p] of Object.entries(pts)) if (p) for (const [an, k] of allCols()) if (inside(k, p.x, p.z, 0.35)) errs.push(`${pn} (${p.x}, ${p.z}) is covered by a collider of ${an}`);
// the arch passage stays free
for (const [an, k] of allCols()) if (overlap(k, C.ARCH_ZONE)) errs.push(`a collider of ${an} (${k.x0}..${k.x1}, ${k.z0}..${k.z1}) is inside the arch passage`);
// items outside the area bounds: name the file that owns that spot
const owner = (x, z) => Object.entries(registry).find(([n, c]) => x >= c.bounds.x0 && x <= c.bounds.x1 && z >= c.bounds.z0 && z <= c.bounds.z1);
for (const [name, a] of Object.entries(A)) for (const it of a.J.props || []) {
  const b = a.cfg.bounds; if (it.x < b.x0 || it.x > b.x1 || it.z < b.z0 || it.z > b.z1) { const o = owner(it.x, it.z); warns.push(`${name}: ${it.id} is outside the ${name} bounds (${it.x}, ${it.z})` + (o ? `; that spot belongs to ${o[0]}` : '')); }
}
// lane specifics
if (A.lane) {
  const L = A.lane.J, st = L.npc.stranger;
  if (st && st.x < 18.5) errs.push(`npc.stranger x ${st.x} < 18.5 (the stranger vanishes when the player passes x 10.5)`);
  const pb = L.paths.passerby; if (pb) for (const [x, z] of pb.pts) if (z < C.LANE_Z || z > 0 || x < A.lane.cfg.bounds.x0 || x > A.lane.cfg.bounds.x1) warns.push(`path.passerby point (${x}, ${z}) is outside the street`);
  const lit = L.props.filter(p => p.type === 'lantern' && (!p.p || p.p.lit !== false)).length;
  if (lit !== A.lane.cfg.litLanterns) errs.push(`lane has ${lit} lit lanterns, ${A.lane.cfg.litLanterns} required`);
}
// alley specifics: the constable's patrol shape (tutorial.js updatePatrol), the hide barrel, the tutorial spots (design 3.4, 5.2)
if (A.alley) {
  const AJ = A.alley.J, P = AJ.paths.constable.pts, br = AJ.tutorial.barrel, sp = AJ.npc, FL = { x0: -57, x1: -53 }, cols = A.alley.D.propColliders;
  if (P.length !== 4) errs.push('path.constable needs 4 points, it has ' + P.length);
  else {
    if (Math.max(Math.abs(P[1][0] - P[0][0]), Math.abs(P[2][0] - P[0][0])) > 0.01) errs.push('path.constable points 0..2 must share x');
    if (!(P[0][1] > P[1][1])) errs.push('path.constable point 1 must lie north of point 0');
    if (!(P[2][1] > P[0][1])) errs.push('path.constable point 2 must lie south of point 0');
    if (Math.abs(P[3][1] - P[2][1]) > 0.01 || !(P[3][0] > P[2][0])) errs.push('path.constable point 3 must have the z of point 2 and lie east of it');
    if (P[0][0] < FL.x0 || P[0][0] > FL.x1) errs.push(`path.constable x ${P[0][0]} is outside the alley floor (${FL.x0}..${FL.x1})`);
    if (!(P[0][1] > br.z + 6)) errs.push(`path.constable point 0 (z ${P[0][1]}) must be south of tut.barrel.z + 6 (${br.z + 6}): the "come out" cue`);
    if (!(P[1][1] < br.z - 2)) warns.push(`path.constable point 1 (z ${P[1][1]}) is not north of tut.barrel (z ${br.z}): the constable never passes it`);
  }
  if (br.x - br.r < FL.x0 || br.x + br.r > FL.x1) warns.push(`tut.barrel (${br.x}, ${br.z}) is not inside the alley floor`);
  for (const [n, q] of [['tut_spot2', sp.tutSpot2], ['tut_spot3', sp.tutSpot3]]) for (const k of cols) if (inside(k, q.x, q.z, 0.35)) errs.push(`npc.${n} (${q.x}, ${q.z}) is covered by a collider of alley`);
  for (const k of cols) if (inside(k, br.x, br.z, br.r)) errs.push(`tut.barrel is inside a collider of alley (${k.x0}..${k.x1}, ${k.z0}..${k.z1})`);
}
// road specifics: the overturned dray shuts the road at anchor.dray.z (its geometry and 5 colliders are derived from that z in stage.js); nothing else may stand in its band
if (A.road) {
  const dz = A.road.J.anchors.dray.z, ROADC = C.ROAD, band = { x0: ROADC.w0 - 0.3, x1: ROADC.e1 + 0.1, z0: dz - 1.0, z1: dz + 0.8 };
  if (!(dz > -55.5 && dz < -36)) errs.push(`anchor.dray z ${dz} must lie in z -55.5..-36 (between the trough / square end and the alley mouth)`);
  for (const k of A.road.D.propColliders) if (overlap(k, band)) warns.push(`a road prop collider (${k.x0}..${k.x1}, ${k.z0}..${k.z1}) lies inside the dray band (z ${band.z0.toFixed(1)}..${band.z1.toFixed(1)})`);
  for (const l of A.road.J.lamps || []) if (l.z > band.z0 - 0.2 && l.z < band.z1 + 0.2) warns.push(`${l.id} (z ${l.z}) is inside the dray band`);
  for (const it of A.road.J.props) if (it.x < ROADC.w0 || it.x > ROADC.e1) warns.push(`${it.id} (x ${it.x}) is off the road`);
  if (Math.abs(dz - (-49.6)) > 3) warns.push(`anchor.dray z ${dz}: the title flythrough shot "dray" (flythrough.js) looks at z -49.6`);
}
// decals (phase 1): on their wall, inside its extent, no new material key in the host's chunk, the triangle budget (design 7)
for (const [name, a] of Object.entries(A)) {
  const seen = new Map();
  for (const d of a.J.decals || []) {
    const f = faceOf(d.host), T = DECAL_TYPES[d.type];
    if (d.u < 0 || d.u > f.len) warns.push(`${d.id}: u ${d.u} is outside ${d.host} (0..${f.len})`);
    if (d.v < 0 || d.v > f.h) warns.push(`${d.id}: v ${d.v} is outside ${d.host} (0..${f.h})`);
    if (d.p && d.p.d !== undefined && (d.p.d < 0 || d.p.d > 0.6)) warns.push(`${d.id}: d ${d.p.d} (the card floats ${d.p.d} m off ${d.host})`);
    const key = d.host + '|' + Math.round(d.u * 4) + '|' + Math.round(d.v * 4); if (seen.has(key)) warns.push(`${d.id} lies on top of ${seen.get(key)} (${d.host})`); seen.set(key, d.id);
    if (f.chunk) { const base = budget.chunkKeys[f.chunk] || []; for (const m of T.mats || []) if (!base.includes(m)) errs.push(`${d.id}: material key "${m}" is not in the baseline of chunk ${f.chunk} (it would add a draw call there); see tools/stage_budget.json`); }
  }
  const t = areaDecalTris(a.J), t0 = (budget.decalTris || {})[name] || 0;
  if (t - t0 > budget.limits.areaTrisWarn) warns.push(`${name}: decals add ${t - t0} triangles over the baseline (> ${budget.limits.areaTrisWarn})`);
  if (budget.perf && budget.perf.tris + (t - t0) > budget.limits.trisWarn) errs.push(`${name}: projected maximum ${budget.perf.tris + (t - t0)} triangles exceeds ${budget.limits.trisWarn} (limit ${budget.limits.tris})`);
}
// ground (phase 2): the road strips abut from the station to the end wall, material keys stay in the chunk's baseline, the lane street / pavements / holes / puddles are on the lane, the triangle estimate
const strips = Object.values(A).flatMap(a => (a.D.ground ? a.D.ground.byType('roadStrip') : [])).sort((p, q) => p.z0 - q.z0);
if (strips.length) {
  if (Math.abs(strips[0].z0 - C.ROAD.z0) > 1e-6) errs.push(`the first road strip starts at z ${strips[0].z0}, the road at ${C.ROAD.z0} (the station's back door side)`);
  if (Math.abs(strips[strips.length - 1].z1 - C.ROAD.z1) > 1e-6) errs.push(`the last road strip ends at z ${strips[strips.length - 1].z1}, the road at ${C.ROAD.z1}`);
  for (let i = 1; i < strips.length; i++) { const d = strips[i].z0 - strips[i - 1].z1; if (d > 1e-6) errs.push(`gap of ${d.toFixed(2)} m between road strips ${strips[i - 1].id} and ${strips[i].id} (the sky would show)`); else if (d < -1e-6) errs.push(`road strips ${strips[i - 1].id} and ${strips[i].id} overlap by ${(-d).toFixed(2)} m (z-fighting, double kerbs)`); }
}
for (const [name, a] of Object.entries(A)) {
  const G = a.D.ground; if (!G) continue;
  const chunks = a.cfg.chunks ? Object.keys(a.cfg.chunks) : [];
  for (const g of G.list) {
    const T = GROUND_TYPES[g.type], ch = g.chunk || (chunks.length === 1 ? chunks[0] : null);
    if (ch) { const base = budget.chunkKeys[ch] || []; for (const m of T.mats || []) if (!base.includes(m)) errs.push(`${g.id}: material key "${m}" is not in the baseline of chunk ${ch} (it would add a draw call there); see tools/stage_budget.json`); }
    const b = a.cfg.bounds, cx = g.x !== undefined ? g.x : g.a ? g.a[0] : (g.x0 + g.x1) / 2, cz = g.z !== undefined ? g.z : g.a ? g.a[1] : (g.z0 + g.z1) / 2;
    if (!['laneStreet', 'pavement', 'roadStrip', 'groundPlane', 'apron', 'channel'].includes(g.type) && (cx < b.x0 - 1 || cx > b.x1 + 1 || cz < b.z0 - 0.5 || cz > b.z1 + 0.5)) warns.push(`${g.id} (${g.type}) lies outside the ${name} bounds (${cx.toFixed(1)}, ${cz.toFixed(1)})`);
    if (ch && a.cfg.chunks && a.cfg.chunks[ch] && !(g.chunk === undefined) && Object.keys(a.cfg.chunks).length > 1) { const r = a.cfg.chunks[ch]; if (cz < r.z0 || cz >= r.z1) warns.push(`${g.id}: its centre (z ${cz.toFixed(1)}) is outside chunk ${ch} (z ${r.z0}..${r.z1}): it would be culled with the wrong chunk`); }
  }
  if (name === 'lane') {
    const st = G.byType('laneStreet')[0], pv = G.byType('pavement');
    if (st) { if (st.x0 > C.ARCH_ZONE.x0) errs.push(`laneStreet x0 ${st.x0} is east of the arch passage (${C.ARCH_ZONE.x0}): the train arch and the player's start (${C.START.x}) would stand on nothing`); if (st.x1 < a.cfg.bounds.x1) warns.push(`laneStreet x1 ${st.x1} ends before the lane bounds (${a.cfg.bounds.x1}): the church side would show the bare ground`); }
    for (const h of G.byType('coalHole')) if (!pv.some(p => h.x >= p.x0 && h.x <= p.x1 && h.z >= p.z0 && h.z <= p.z1)) warns.push(`${h.id} (${h.x}, ${h.z}) is not on a pavement`);
    for (const q of [...G.byType('puddle'), ...G.byType('puddleSmall')]) if (q.z < C.LANE_Z - 0.1 || q.z > 0.1) warns.push(`${q.id} (${q.x}, ${q.z}) is outside the lane (z ${C.LANE_Z}..0)`); else if (st && (q.x < st.x0 || q.x > st.x1)) warns.push(`${q.id} (x ${q.x}) is outside the lane street (${st.x0}..${st.x1})`);
    for (const p of pv) if (Math.abs(p.z1 - p.z0 - 0.95) > 1e-3) warns.push(`${p.id}: a pavement band is 0.95 m (it is ${(p.z1 - p.z0).toFixed(3)}); the game uses its centre`);
  }
  if (G.byType('breakup').length > 1) warns.push(`${name}: more than one breakup (ruts and trails are shared by all)`);
  const t = areaGroundTris(a.J, name), t0 = (budget.groundTris || {})[name];
  if (t0 !== undefined) { if (t - t0 > budget.limits.areaTrisWarn) warns.push(`${name}: ground adds about ${Math.round(t - t0)} triangles over the baseline (> ${budget.limits.areaTrisWarn})`); if (budget.perf && budget.perf.tris + (t - t0) > budget.limits.trisWarn) errs.push(`${name}: projected maximum ${Math.round(budget.perf.tris + (t - t0))} triangles exceeds ${budget.limits.trisWarn} (limit ${budget.limits.tris})`); }
}
warns.forEach(w => console.log('stage_lint warning:', w));
if (errs.length) { errs.forEach(e => console.log('stage_lint FAIL:', e)); process.exit(1); }
console.log('stage_lint OK (' + Object.keys(A).join(', ') + '; ' + warns.length + ' warnings)');
