// Cross-area lints (node only, no Blender). The code keeps the camera paths, zones and start points; the area files are checked against them (design 5.2).
// errors fail `npm run stage:check`; warnings are printed. Imports src/stageconst.js (the same constants the game uses).
import fs from 'node:fs';
import * as C from '../src/stageconst.js';
import { deriveMarket, deriveArea } from '../src/stagerules.js';
import { registry, buildRules } from './stage_refs.mjs';
import { DECAL_TYPES, GROUND_TYPES, faceOf } from '../src/structrules.js';
import { areaDecalTris, areaGroundTris } from './stage_tris.mjs';
import { deriveHouse, checkHouse, FUR_REF, LEGACY_FUR, NAV_TIED, OWNED } from '../src/houserules.js';
import * as HC from '../src/houseconst.js';
const root = new URL('..', import.meta.url).pathname;
const rules = buildRules(), errs = [], warns = [];
const A = {};
let HJ = null;
for (const [name, cfg] of Object.entries(registry)) { const J = JSON.parse(fs.readFileSync(root + cfg.json, 'utf8')); if (cfg.kit === 'house') { HJ = J; continue; } A[name] = { cfg, J, D: name === 'market' ? deriveMarket(J) : deriveArea(J, rules[name] || {}) }; }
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
    const f = (a.D.structs && a.D.structs.faces[d.host]) || faceOf(d.host), T = DECAL_TYPES[d.type];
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

// interiors (phase 3, house.blend): furniture inside the house and clear of the shell and of each other, the nav nodes tied to a piece keep their line of sight, hide exits are free, lights inside, spots in their rooms
if (HJ) {
  const H = deriveHouse(HJ), REF = JSON.parse(fs.readFileSync(root + 'tools/house_ref.json', 'utf8')), chk = checkHouse(HJ);
  chk.errs.forEach(e => errs.push('house: ' + e)); chk.warns.forEach(w => warns.push('house: ' + w));
  const TW = 0.14, cols = {};   // furniture colliders at their data position [x0, x1, z0, z1, y0, y1, crouch]
  for (const [id, list] of Object.entries(REF.own)) cols[id] = list.map(c => [c[0] + H.delta[id][0], c[1] + H.delta[id][0], c[2] + H.delta[id][1], c[3] + H.delta[id][1], c[4], c[5], c[6]]);
  const legacy = {}; for (const [id, list] of Object.entries(REF.own)) legacy[id] = list;
  // the shell: solid pieces of the wall runs (the cuts of level.js wallX / wallZ: door openings reach the floor, windows leave a sill piece)
  const shell = [];
  for (const w of REF.walls) {
    const y0 = w.fl ? HC.FL2 : 0, cuts = [[w.a, w.a]].concat(w.openings.map(o => [o[0], o[1]])).concat([[w.b, w.b]]);
    const put = (a, b, yy0, yy1) => shell.push(w.ax === 'x' ? { x0: a, x1: b, z0: w.pos - TW / 2, z1: w.pos + TW / 2, y0: yy0, y1: yy1 } : { x0: w.pos - TW / 2, x1: w.pos + TW / 2, z0: a, z1: b, y0: yy0, y1: yy1 });
    for (let i = 0; i < cuts.length - 1; i++) { const a = cuts[i][1], b = cuts[i + 1][0]; if (b - a > 0.01) put(a, b, y0, y0 + HC.FL2); }
    for (const [a, b, yb, yt] of w.openings) { if (yb > 0.01) put(a, b, y0, y0 + yb); if (yt < HC.FL2 - 0.01) put(a, b, y0 + yt, y0 + HC.FL2); }
  }
  const boxOf = c => ({ x0: c[0], x1: c[1], z0: c[2], z1: c[3], y0: c[4], y1: c[5] });
  const hit = (k, s) => k.x0 < s.x1 - 0.02 && k.x1 > s.x0 + 0.02 && k.z0 < s.z1 - 0.02 && k.z1 > s.z0 + 0.02 && k.y0 < s.y1 && k.y1 > s.y0;
  for (const [id, list] of Object.entries(cols)) {
    if (!H.delta[id][0] && !H.delta[id][1]) continue;   // unmoved legacy pieces stand where they always stood
    for (const c of list) {
      const k = boxOf(c);
      if (k.x0 < 0 || k.x1 > HC.HW || k.z0 < 0 || k.z1 > HC.D) errs.push(`house: ${id} is moved outside the house (${k.x0.toFixed(2)}..${k.x1.toFixed(2)}, ${k.z0.toFixed(2)}..${k.z1.toFixed(2)})`);
      if (shell.some(s => hit(k, s))) warns.push(`house: ${id} was moved into a wall of the shell`);
      for (const [id2, list2] of Object.entries(cols)) if (id2 !== id) for (const c2 of list2) if (hit(k, boxOf(c2)) && !list2.some((_, j) => false)) { const l1 = legacy[id].some(q => hit(boxOf(q), boxOf(legacy[id2][0]))); if (!l1 && c[6] === 0 && c2[6] === 0) warns.push(`house: ${id} overlaps ${id2} after the move`); }
    }
  }
  // nav nodes tied to a piece: free of colliders, and the edges to the neighbours do not cross a new collider
  const segHit = (ax, az, bx, bz, k) => { let t0 = 0, t1 = 1; for (const [p, d, lo, hi] of [[ax, bx - ax, k.x0, k.x1], [az, bz - az, k.z0, k.z1]]) { if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return false; } else { let u0 = (lo - p) / d, u1 = (hi - p) / d; if (u0 > u1) [u0, u1] = [u1, u0]; t0 = Math.max(t0, u0); t1 = Math.min(t1, u1); if (t0 > t1) return false; } } return true; };
  const all = Object.values(cols).flat().filter(c => c[6] === 0 && c[5] - c[4] > 0.3), allLegacy = Object.values(legacy).flat().filter(c => c[6] === 0 && c[5] - c[4] > 0.3);
  const nodeAt = (n, moved) => { const q = NAV_SRC.find(a => a[0] === n); const d = moved ? H.nav[n] || [0, 0] : [0, 0]; return [q[1] + d[0], q[2] + d[1], q[3]]; };
  const NAV_SRC = HC.LEGACY_NAV_NODES, EDGES = HC.NAV_EDGES;
  for (const n of Object.keys(NAV_TIED)) {
    const here = nodeAt(n, true), fl = here[2], ok = (c) => (fl ? c[4] > 1 : c[4] < 1.5);
    if (all.filter(ok).some(c => here[0] > c[0] - 0.2 && here[0] < c[1] + 0.2 && here[1] > c[2] - 0.2 && here[1] < c[3] + 0.2) && !allLegacy.filter(ok).some(c => nodeAt(n, false)[0] > c[0] - 0.2 && nodeAt(n, false)[0] < c[1] + 0.2 && nodeAt(n, false)[1] > c[2] - 0.2 && nodeAt(n, false)[1] < c[3] + 0.2)) errs.push(`house: nav node ${n} (${here[0].toFixed(2)}, ${here[1].toFixed(2)}) lies in a collider (Emily would stand inside the furniture)`);
    for (const [a, b] of EDGES) if (a === n || b === n) { const o = nodeAt(a === n ? b : a, true), blk = (list, p, q) => list.filter(ok).some(c => segHit(p[0], p[1], q[0], q[1], boxOf(c))); if (blk(all, here, o) && !blk(allLegacy, nodeAt(n, false), nodeAt(a === n ? b : a, false))) errs.push(`house: the nav edge ${a} - ${b} now crosses a collider (Emily's walk is blocked)`); }
  }
  // hides: the spot near its furniture, the exit free of colliders
  for (const h of HJ.hides) {
    const f = h.fur && HJ.furniture.find(q => q.id === h.fur); const ref0 = LEGACY_FUR.find(q => q.id === h.fur);
    if (f && ref0) { const r = REF.resolved[f.id] || [f.x ?? h.x, 0, f.z ?? h.z], fx = f.x ?? r[0], fz = f.z ?? r[2], dd = Math.hypot(fx - h.x, fz - h.z); if (dd > 4) warns.push(`house: ${h.id} is ${dd.toFixed(1)} m from ${h.fur}`); }
    const fl = h.y > 1 ? 1 : 0, ok = c => (fl ? c[4] > 1 : c[4] < 1.5);
    if (all.filter(ok).some(c => h.exit.x > c[0] && h.exit.x < c[1] && h.exit.z > c[2] && h.exit.z < c[3])) warns.push(`house: the exit of ${h.id} (${h.exit.x}, ${h.exit.z}) lies in a collider`);
    if (h.exit.x < 0.2 || h.exit.x > HC.HW - 0.2 || h.exit.z < 0.2 || h.exit.z > HC.D - 0.2) errs.push(`house: the exit of ${h.id} is outside the house`);
  }
  for (const l of HJ.lights) if (l.x < 0 || l.x > HC.HW || l.z < 0 || l.z > HC.D || l.y < 0 || l.y > HC.FL2 + HC.CEIL) errs.push(`house: ${l.id} (${l.x}, ${l.y}, ${l.z}) is outside the house`);
  const st = HJ.spots.stocking, tp = HJ.spots.treePresent;
  if (!(st.x > 0 && st.x < HC.HALL.x0 && st.z > 0 && st.z < 5.5)) warns.push(`house: spots.stocking (${st.x}, ${st.z}) is not in the nursery`);
  if (!(tp.x > 0 && tp.x < HC.HALL.x0 && tp.z > 0 && tp.z < 5.5)) warns.push(`house: spots.treePresent (${tp.x}, ${tp.z}) is not in the parlour`);
  if (H.delta['fur.sofa'][0] || H.delta['fur.sofa'][1]) warns.push('house: the sofa moved: main.js keeps a literal zone "behind the settee" (x 1.0..2.6, z 3.6..4.2: noise multiplier) that does not follow');
  const extra = HJ.furniture.filter(f => !LEGACY_FUR.some(q => q.id === f.id));
  if (extra.length) warns.push(`house: ${extra.length} new furniture item(s) (${extra.map(f => f.id).join(', ')}): each GLB adds draw calls (its material count); measure op2_perf inside (budget 400)`);
  for (const k of [...new Set(LEGACY_FUR.map(f => f.kind))]) { const n = HJ.furniture.filter(f => f.kind === k).length, n0 = LEGACY_FUR.filter(f => f.kind === k).length; if (n > n0) warns.push(`house: ${k} has ${n} instances, the legacy count is ${n0} (maxFurniture)`); }
}
warns.forEach(w => console.log('stage_lint warning:', w));
if (errs.length) { errs.forEach(e => console.log('stage_lint FAIL:', e)); process.exit(1); }
console.log('stage_lint OK (' + Object.keys(A).concat(HJ ? ['house'] : []).join(', ') + '; ' + warns.length + ' warnings)');
