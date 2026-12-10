// Opening v4 diagnosis (opening_v4_design.md): samples the opening camera (prog.poseAt, the shipped pose table) every 0.05 s and reports
//   - the angle between the camera's forward vector and its velocity (horizontal yaw difference, and 3D)
//   - reversals of the along-path progress (velocity flips > 90 deg against its own 1 s-ago direction, or the travel direction against a 3 s chord)
//   - lateral back-and-forth: sign flips of the path's turn rate (zig-zag) and of the view's yaw rate (looking left-right-left)
//   - yaw / angular-accel / linear accel / jerk maxima (60 Hz, the op3_tl.mjs definitions) so a v4 candidate can be compared with v3
// usage: node detail_loop/op4_diag.mjs [lane|tut] [table]   (table = print the 0.05 s rows; OPV='{...}' as in op3_tl.mjs)
import * as THREE from 'three';
const stub = () => new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : k === Symbol.toPrimitive ? () => 0 : stub()), apply: () => stub(), set: () => true }); globalThis.document = stub(); globalThis.window = globalThis; globalThis.localStorage = stub(); globalThis.matchMedia = () => ({ matches: false, addEventListener() {} }); globalThis.addEventListener = () => {};
if (process.env.OPV) globalThis.__OPV = JSON.parse(process.env.OPV);
const M = await import('../src/opening.js');
const key = process.argv[2] || 'lane', TABLE = process.argv[3] === 'table';
const P = M._buildProgram(key), D = M.DUR, R2D = 180 / Math.PI;
const pose = { p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 0 };
const DT = 0.05, N = Math.round(D / DT);
const pos = [], fwd = [];
for (let i = 0; i <= N; i++) { P.poseAt(i * DT, pose); pos.push(pose.p.clone()); fwd.push(new THREE.Vector3(0, 0, -1).applyQuaternion(pose.q)); }
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const yawOf = (v) => Math.atan2(-v.x, -v.z);
// phases (opening time) of the current program, SH = 5
// v3 phases (SH = 5); a v4 program may export P.phases = [[name, t0], ...] (opening_v4_design.md 6) and then those are used
const SH = 5, PH = P.phases || [['orbit', 0], ['orbit->rig', 13 + SH], ['merge', 26 + SH], ['pov', 30 + SH], ['dismount', 42.2 + SH]];
const phaseOf = (t) => { let n = PH[0][0]; for (const [nm, t0] of PH) if (t >= t0 - 1e-9) n = nm; return n; };
const vel = [], rows = [];
for (let i = 0; i <= N; i++) { const a = pos[Math.max(0, i - 1)], b = pos[Math.min(N, i + 1)]; vel.push(b.clone().sub(a).multiplyScalar(1 / ((Math.min(N, i + 1) - Math.max(0, i - 1)) * DT))); }
for (let i = 0; i <= N; i++) {
  const t = i * DT, v = vel[i], sp = v.length(), vh = Math.hypot(v.x, v.z), f = fwd[i];
  const dYaw = vh > 1 ? wrap(yawOf(f) - yawOf(v)) * R2D : null;                // + = the camera looks left of where it is going
  const ang3 = sp > 1 ? f.angleTo(v) * R2D : null;
  const i1 = Math.max(0, i - 20), back = vel[i1];                               // velocity 1 s ago
  const flip1s = sp > 1 && back.length() > 1 ? v.angleTo(back) * R2D : 0;
  const c0 = pos[Math.max(0, i - 30)], c1 = pos[Math.min(N, i + 30)], chord = c1.clone().sub(c0);   // +-1.5 s chord = the overall travel direction
  const along = chord.lengthSq() > 1 ? v.dot(chord.clone().normalize()) : 0;
  const lat = chord.lengthSq() > 1 ? (v.x * chord.z - v.z * chord.x) / Math.hypot(chord.x, chord.z) : 0;   // + = moving to the right of the chord
  rows.push({ t, ph: phaseOf(t), sp, dYaw, ang3, flip1s, along, lat, yawF: yawOf(f) * R2D, yawV: vh > 1 ? yawOf(v) * R2D : null, y: pos[i].y });
}
for (let i = 1; i <= N; i++) { const a = rows[i - 1], b = rows[i]; b.yawRate = wrap((b.yawF - a.yawF) / R2D) * R2D / DT; b.turn = a.yawV != null && b.yawV != null ? wrap((b.yawV - a.yawV) / R2D) * R2D / DT : 0; }
rows[0].yawRate = 0; rows[0].turn = 0;
// --- summaries
const fmt = (x, d = 1) => (x == null ? '-' : x.toFixed(d));
const phases = PH.map(p => p[0]);
console.log(`# op4_diag ${key}  DUR ${D}  tp ${P.tp.toFixed(2)}  dt ${DT}`);
console.log('phase       t-range      |dYaw| max (at)   |dYaw| mean   3D max   speed min-max');
for (const ph of phases) {
  const R = rows.filter(r => r.ph === ph && r.dYaw != null); if (!R.length) continue;
  const mx = R.reduce((m, r) => (Math.abs(r.dYaw) > Math.abs(m.dYaw) ? r : m)), mean = R.reduce((s, r) => s + Math.abs(r.dYaw), 0) / R.length;
  const all = rows.filter(r => r.ph === ph);
  console.log(`${ph.padEnd(11)} ${fmt(all[0].t, 2).padStart(5)}-${fmt(all.at(-1).t, 2).padEnd(6)}  ${fmt(mx.dYaw).padStart(6)} (${fmt(mx.t, 2)})     ${fmt(mean).padStart(5)}       ${fmt(Math.max(...R.map(r => r.ang3))).padStart(5)}   ${fmt(Math.min(...all.map(r => r.sp)))}-${fmt(Math.max(...all.map(r => r.sp)))}`);
}
// divergence windows: |dYaw| > 20 deg with speed > 1 m/s
const win = []; let cur = null;
for (const r of rows) { const on = r.dYaw != null && Math.abs(r.dYaw) > 20; if (on && !cur) cur = { a: r.t, b: r.t, mx: r.dYaw }; if (on) { cur.b = r.t; if (Math.abs(r.dYaw) > Math.abs(cur.mx)) cur.mx = r.dYaw; } if (!on && cur) { win.push(cur); cur = null; } }
if (cur) win.push(cur);
console.log('\nwindows with |forward - velocity| > 20 deg (horizontal):'); for (const w of win) console.log(`  ${fmt(w.a, 2)}-${fmt(w.b, 2)} s  peak ${fmt(w.mx)} deg  (${phaseOf(w.a)} .. ${phaseOf(w.b)})`);
// acceptance check (opening_v4_design.md 9): |forward - velocity| outside the set pieces while v >= 4 m/s. A v4 program exports P.setPieces = [[t0, t1], ...]
// (the windows where a look offset is non-zero, plus the final turn); for v3 none are declared, so the whole run counts.
{ const SPW = P.setPieces || [], inSP = (t) => SPW.some(([a, b]) => t >= a && t <= b); let m = null;
  for (const r of rows) if (r.dYaw != null && r.sp >= 4 && !inSP(r.t) && (!m || Math.abs(r.dYaw) > Math.abs(m.dYaw))) m = r;
  console.log(`\nforward vs velocity outside set pieces (v >= 4 m/s): max ${m ? fmt(Math.abs(m.dYaw)) : '-'} deg at ${m ? fmt(m.t, 2) : '-'} s   (set pieces declared: ${SPW.length ? JSON.stringify(SPW) : 'none'})`); }
// reversals
const rev = rows.filter(r => r.sp > 1 && r.flip1s > 90);
const revA = rows.filter(r => r.sp > 1 && r.along < 0);
const grp = (R) => { const g = []; for (const r of R) { const l = g.at(-1); if (l && r.t - l.b < 0.11) l.b = r.t; else g.push({ a: r.t, b: r.t }); } return g; };
console.log(`\nprogress reversals: velocity > 90 deg from its 1 s-ago direction: ${rev.length} samples ${JSON.stringify(grp(rev).map(g => [+g.a.toFixed(2), +g.b.toFixed(2)]))}`);
console.log(`                    moving against the +-1.5 s chord: ${revA.length} samples ${JSON.stringify(grp(revA).map(g => [+g.a.toFixed(2), +g.b.toFixed(2)]))}`);
{ // the velocity's own heading swing over a 2 s window (a U-turn of the travel direction shows here even when it is spread over > 1 s)
  let best = { a: 0 }; for (let i = 40; i <= N; i++) { const v = vel[i], b = vel[i - 40]; if (v.length() > 2 && b.length() > 2) { const a = v.angleTo(b) * R2D; if (a > best.a) best = { a, t: i * DT, s0: b.length(), s1: v.length() }; } }
  console.log(`  largest 2 s swing of the travel direction: ${fmt(best.a)} deg ending at ${fmt(best.t, 2)} s (speed ${fmt(best.s0)} -> ${fmt(best.s1)} m/s)`);
  const dips = []; for (let i = 20; i < N - 20; i++) { const r = rows[i]; if (r.t < 3 || r.t > D - 6) continue; if (r.sp < rows[i - 1].sp && r.sp <= rows[i + 1].sp) { const pk = Math.max(...rows.slice(Math.max(0, i - 80), i).map(q => q.sp)); if (pk - r.sp > 8) dips.push(`${fmt(pk)} -> ${fmt(r.sp)} m/s at ${fmt(r.t, 2)}`); } }
  console.log(`  speed dips (> 8 m/s below the peak of the 4 s before): ${dips.join('; ') || 'none'}`);
  const sMax = rows.reduce((m, r) => (r.sp > m.sp ? r : m)); console.log(`  top speed ${fmt(sMax.sp)} m/s at ${fmt(sMax.t, 2)}`); }
const minSp = rows.filter(r => r.t > 1 && r.t < D - 3.5).reduce((m, r) => (r.sp < m.sp ? r : m));
console.log(`  slowest point before the landing: ${fmt(minSp.sp, 2)} m/s at ${fmt(minSp.t, 2)} s`);
// back-and-forth: sign flips of (a) the path's turn rate, (b) the view's yaw rate, (c) dYaw (looking from one side of the velocity to the other); hysteresis thresholds
const flips = (get, thr) => { let s = 0; const out = []; for (const r of rows) { const x = get(r); if (x == null) continue; if (x > thr && s <= 0) { if (s < 0) out.push(r.t); s = 1; } else if (x < -thr && s >= 0) { if (s > 0) out.push(r.t); s = -1; } } return out; };
const fTurn = flips(r => (r.sp > 3 ? r.turn : null), 2), fYaw = flips(r => r.yawRate, 2), fSide = flips(r => (r.sp > 3 ? r.dYaw : null), 5), fLat = flips(r => (r.sp > 3 ? r.lat : null), 0.5);
console.log(`\nback-and-forth (sign flips, hysteresis):`);
console.log(`  path turn rate  (|.|>2 deg/s): ${fTurn.length}  at ${fTurn.map(x => x.toFixed(2)).join(' ')}`);
console.log(`  view yaw rate   (|.|>2 deg/s): ${fYaw.length}  at ${fYaw.map(x => x.toFixed(2)).join(' ')}`);
console.log(`  look side of velocity (|dYaw|>5): ${fSide.length}  at ${fSide.map(x => x.toFixed(2)).join(' ')}`);
console.log(`  lateral velocity vs chord (|.|>0.5 m/s): ${fLat.length}  at ${fLat.map(x => x.toFixed(2)).join(' ')}`);
const latMax = rows.reduce((m, r) => (Math.abs(r.lat) > Math.abs(m.lat) ? r : m));
console.log(`  max lateral velocity vs chord: ${fmt(latMax.lat, 2)} m/s at ${fmt(latMax.t, 2)}`);
// smoothness at 60 Hz (same definitions as op3_tl.mjs)
{
  const HZ = 60, dt = 1 / HZ, n = Math.round(D * HZ), A = [], F = [];
  for (let i = 0; i <= n; i++) { P.poseAt(i / HZ, pose); A.push(pose.p.clone()); F.push(new THREE.Vector3(0, 0, -1).applyQuaternion(pose.q)); }
  let w = [0], wm = 0, am = 0, alm = 0, jm = 0, av = [];
  for (let i = 1; i <= n; i++) { w.push(F[i].angleTo(F[i - 1]) / dt * R2D); wm = Math.max(wm, w[i]); }
  for (let i = 2; i <= n; i++) { av[i] = A[i].clone().sub(A[i - 1]).sub(A[i - 1].clone().sub(A[i - 2])).multiplyScalar(1 / dt / dt); am = Math.max(am, av[i].length()); alm = Math.max(alm, Math.abs(w[i] - w[i - 1]) / dt); }
  for (let i = 3; i <= n; i++) jm = Math.max(jm, av[i].clone().sub(av[i - 1]).length() / dt);
  console.log(`\n60 Hz: yaw/ang rate max ${fmt(wm)} deg/s, ang accel max ${fmt(alm)} deg/s^2, lin accel max ${fmt(am)} m/s^2, jerk max ${fmt(jm, 0)} m/s^3`);
}
if (TABLE) { console.log('\nt ph speed dYaw ang3 yawRate turn along lat y'); for (const r of rows) console.log([fmt(r.t, 2), r.ph, fmt(r.sp), fmt(r.dYaw), fmt(r.ang3), fmt(r.yawRate), fmt(r.turn), fmt(r.along), fmt(r.lat, 2), fmt(r.y)].join(' ')); }
