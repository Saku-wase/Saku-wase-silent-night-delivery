// Triangle estimator for the structure data (design 7): triangles of every decal of an area file, from the builders' primitives (counted with three, exactly as stage.js / decals.js build them).
// `npm run stage:check` compares the sum per area with tools/stage_budget.json decalTris (the legacy data) and projects the opening maximum (perf.tris). Phase 1 knows decals only; later phases add their kinds here.
//   node tools/stage_tris.mjs        print the table
import fs from 'node:fs';
import * as THREE from 'three';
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
const root = new URL('..', import.meta.url).pathname;
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const reg = JSON.parse(fs.readFileSync(root + 'tools/stage_areas.json', 'utf8'));
  for (const [n, c] of Object.entries(reg)) { const J = JSON.parse(fs.readFileSync(root + c.json, 'utf8')); console.log(n.padEnd(8), 'decals', String((J.decals || []).length).padStart(3), 'triangles', areaDecalTris(J)); }
}
