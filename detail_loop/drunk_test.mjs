// Numeric test of the tutorial drunk's view + suspicion (src/drunkview.js, pure). node detail_loop/drunk_test.mjs
import { drunkSees, susStep, SUS, VIEW } from '../src/drunkview.js';
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const DT = 1 / 60;
// drunk standing at the origin looking +z (heading 0). Run a player track; returns { maxSus, detectedAt }
function run(track, covers = [], dur = 6) {
  const d = { x: 0, z: 0, h: 0 }; let s = 0, maxSus = 0, det = -1;
  for (let t = 0; t < dur; t += DT) {
    const p = track(t); s = susStep(s, drunkSees(d, p, covers), DT); maxSus = Math.max(maxSus, s);
    if (det < 0 && s >= SUS.fail) det = t;
  }
  return { maxSus, det };
}
console.log('view', JSON.stringify({ range: VIEW.range, halfDeg: VIEW.half * 180 / Math.PI }), 'sus', JSON.stringify(SUS));
// 1. sprinting (8 m/s) across the cone close to him: in view < 1 s
{ const v = 8, r = run((t) => ({ x: -9 + v * t, z: 3 }), [], 3); const chord = 2 * 3 * Math.tan(VIEW.half) / v;
  ok(r.det < 0 && chord < 1.0, `sprint across the cone at 3 m (in view ${chord.toFixed(2)} s): not detected, max suspicion ${r.maxSus.toFixed(2)}`); }
// 2. brief entry (0.9 s in view) then out
{ const r = run((t) => ({ x: 0, z: t < 0.9 ? 6 : -6 }), []); ok(r.det < 0, `0.9 s in view then out: not detected (max ${r.maxSus.toFixed(2)} < ${SUS.fail})`); }
// 3. standing in view
{ const r = run((t) => ({ x: 0, z: 6 }), []); ok(r.det > 2 - 0.6 && r.det < 2.0, `standing in view: detected at ${r.det.toFixed(2)} s (> 2 s requirement: detected within 2 s)`); ok(r.det >= 1.4, 'not instant (suspicion delay >= 1.4 s)'); }
{ const r = run((t) => ({ x: 0, z: 6 }), [], 2.0); ok(r.det > 0, 'in view for 2 s: detected'); }
// 4. suspicion decays: 1.2 s in view, 1.2 s out, 1.2 s in again -> still not detected (drained)
{ const r = run((t) => ({ x: 0, z: (t < 1.2 || (t > 2.4 && t < 3.6)) ? 6 : -6 }), [], 5); ok(r.det < 0, `1.2 s in, 1.2 s out, 1.2 s in: not detected (max ${r.maxSus.toFixed(2)})`); }
// 5. cover: crouched behind a low stall between him and the player; standing behind the same box is still seen
const cov = [{ x0: -1.5, x1: 1.5, z0: 2.8, z1: 3.2, full: false }];
{ const r = run((t) => ({ x: 0, z: 6, crouch: true }), cov); ok(r.det < 0 && r.maxSus === 0, 'crouched behind cover in the cone: never suspicious'); }
{ const r = run((t) => ({ x: 0, z: 6, crouch: false }), cov); ok(r.det >= 0, 'standing behind low cover: detected'); }
{ const r = run((t) => ({ x: 0, z: 6, hidden: true }), []); ok(r.det < 0, 'hidden (barrel): not detected'); }
// 6. geometry: range and angle limits
const d0 = { x: 0, z: 0, h: 0 };
ok(!drunkSees(d0, { x: 0, z: 11 }, []) && drunkSees(d0, { x: 0, z: 10 }, []), 'range 10.5 m (old 16 m: a player at 14 m is no longer seen)');
ok(!drunkSees(d0, { x: 9, z: 6 }, []) && drunkSees(d0, { x: 5, z: 6 }, []), 'cone: 56 deg off axis not seen, 40 deg seen (old half 75 deg)');
ok(drunkSees(d0, { x: 0.5, z: -0.5, crouch: true }, []), 'right next to him (< 1.2 m) always seen');
console.log(fails ? 'FAILS ' + fails : 'ALL PASS'); process.exit(fails ? 1 : 0);
