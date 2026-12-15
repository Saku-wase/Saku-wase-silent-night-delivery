// Triangle estimator for the structure data (design 7): triangles of every decal of an area file, from the builders' primitives (counted with three, exactly as stage.js / decals.js build them).
// `npm run stage:check` compares the sum per area with tools/stage_budget.json decalTris (the legacy data) and projects the opening maximum (perf.tris). Phase 1 knows decals only; later phases add their kinds here.
//   node tools/stage_tris.mjs        print the table
import fs from 'node:fs';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { deriveGround } from '../src/structrules.js';
const tri = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
const box = tri(new THREE.BoxGeometry(1, 1, 1)), plane = tri(new THREE.PlaneGeometry(1, 1)), cyl16 = tri(new THREE.CylinderGeometry(1, 1, 1, 16)), cone4 = tri(new THREE.ConeGeometry(1, 1, 4));
// per decal type: triangles of what the builder emits (stage.js decalsOn / src/decals.js)
export const DECAL_TRIS = {
  sign: box + plane,                       // dark board + the atlas card
  timetable: box + plane,                  // frame + glass
  wallClock: 2 * cyl16 + 2 * box,          // dial, glass, two hands
  plate: box + plane,                      // bracket board + atlas card
  wallLamp: 4 * box + cone4 + 2 * plane + 2 * plane,   // arm, lantern, cap, ironwork + the glass cone + the ground glow + the wall wash (+ one halo point, not a triangle)
  numberPlate: plane,
  notice: (p) => p.curl === false ? plane : tri(new THREE.PlaneGeometry(0.45, 0.62, 2, 2)),
  bill: plane,
  billTorn: plane,
};
export const decalTris = (d) => { const t = DECAL_TRIS[d.type]; return typeof t === 'function' ? t(d.p || {}) : t; };
export const areaDecalTris = (J) => (J.decals || []).reduce((s, d) => s + decalTris(d), 0);

// ---- ground (phase 2): an estimate per item from the builders' primitives (the same primitives, counted with three; breakup / clutter / strips are rough constants per area or metre). The lint compares the sum per
// area with tools/stage_budget.json groundTris (the legacy data, written by `node tools/stage_tris.mjs --write`), so only a CHANGE of the data counts, not the estimator's error.
const kerbStone = (() => { const sh = new THREE.Shape(); [[0.15, -0.03], [-0.15, -0.03], [-0.15, 0.14], [0.13, 0.14], [0.15, 0.12]].forEach(([p, y], i) => i ? sh.lineTo(-p, y) : sh.moveTo(-p, y)); return tri(new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false })); })();
const flagStone = tri(new RoundedBoxGeometry(0.6, 0.06, 0.9, 1, 0.01)), pool = tri(new THREE.CylinderGeometry(1, 1, 0.004, 14));
const kerbRuns = (w) => Math.ceil(w / 1.05) * 2, flagRuns = (w) => Math.ceil(w / 0.82);
export const GROUND_TRIS = {
  roadStrip: (g) => 100 + (g.z1 - g.z0) * 20 + (g.p.litterN || 0) * 12,   // planes, 6 boxes, ruts, wet discs, kerb drifts, litter: about 20 per metre
  groundPlane: () => plane, apron: () => 2 * box, patch: () => box, channel: () => box, poolField: (g) => g.p.n * pool, driftField: (g) => g.p.n * 120,
  breakup: (g) => Math.round(2500 * (g.x1 - g.x0) * (g.z1 - g.z0) / (36.5 * 24)), rut: () => 300, trail: (g) => Math.floor(Math.hypot(g.b[0] - g.a[0], g.b[1] - g.a[1]) / 0.62) * 4,
  clutterField: () => 6000,
  laneStreet: (g) => { const n = Math.round((g.x1 - g.x0) * 4); return 2 * n * 26 + 2 * n * 6 + 2 * 6 * n + kerbRuns(g.x1 - g.x0) * kerbStone; },   // road plane + kennel + wet streaks + granite kerbs
  pavement: (g) => box + flagRuns(g.x1 - g.x0) * flagStone,
  puddle: () => 2, puddleSmall: () => 2, coalHole: () => tri(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 16)),
};
export const groundTris = (g) => GROUND_TRIS[g.type](g);
export const areaGroundTris = (J, area) => deriveGround(J, area || J.area).list.reduce((s, g) => s + groundTris(g), 0);
const root = new URL('..', import.meta.url).pathname;
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const reg = JSON.parse(fs.readFileSync(root + 'tools/stage_areas.json', 'utf8'));
  const gt = {};
  for (const [n, c] of Object.entries(reg)) { const J = JSON.parse(fs.readFileSync(root + c.json, 'utf8')); gt[n] = Math.round(areaGroundTris(J, n)); console.log(n.padEnd(8), 'decals', String((J.decals || []).length).padStart(3), 'triangles', areaDecalTris(J), '  ground', String((J.ground || []).length).padStart(3), 'items, estimate', gt[n]); }
  if (process.argv.includes('--write')) {   // the legacy-data baseline of the ground estimate (phase 2): tools/stage_budget.json groundTris
    const bf = root + 'tools/stage_budget.json', B = JSON.parse(fs.readFileSync(bf, 'utf8')); B.groundTris = gt; fs.writeFileSync(bf, JSON.stringify(B, null, 1) + '\n'); console.log('wrote groundTris to tools/stage_budget.json');
  }
}
