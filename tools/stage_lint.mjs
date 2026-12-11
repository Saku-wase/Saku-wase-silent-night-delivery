// Cross-area lints (node only, no Blender). The code keeps the camera paths, zones and start points; the area files are checked against them (design 5.2).
// errors fail `npm run stage:check`; warnings are printed. Imports src/stageconst.js (the same constants the game uses).
import fs from 'node:fs';
import * as C from '../src/stageconst.js';
import { deriveMarket, deriveArea } from '../src/stagerules.js';
import { registry, buildRules } from './stage_refs.mjs';
const root = new URL('..', import.meta.url).pathname;
const rules = buildRules(), errs = [], warns = [];
const A = {};
for (const [name, cfg] of Object.entries(registry)) { const J = JSON.parse(fs.readFileSync(root + cfg.json, 'utf8')); A[name] = { cfg, J, D: cfg.version === 1 ? deriveMarket(J) : deriveArea(J, rules[name] || {}) }; }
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
warns.forEach(w => console.log('stage_lint warning:', w));
if (errs.length) { errs.forEach(e => console.log('stage_lint FAIL:', e)); process.exit(1); }
console.log('stage_lint OK (' + Object.keys(A).join(', ') + '; ' + warns.length + ' warnings)');
