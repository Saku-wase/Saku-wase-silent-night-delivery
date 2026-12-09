// Opening v4 plan checker (opening_v4_design.md): builds the proposed ONE-STROKE flight path from the design's control points, runs the design's speed keys and
// look rule, and reports the beat timing, the path's turn direction (it must never change sign = no zig-zag), and the comfort metrics with the op3_tl.mjs
// definitions (60 Hz). It is a reference for the implementer, not shipped code. usage: node detail_loop/op4_plan.mjs [lane|tut] [rows]
import * as THREE from 'three';
import { lineZ, PASS } from '../src/opentrain.js';
const key = process.argv[2] || 'lane', ROWS = process.argv[3] === 'rows';
const D2R = Math.PI / 180, R2D = 180 / Math.PI, clamp01 = (x) => Math.max(0, Math.min(1, x)), S5 = (x) => { x = clamp01(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const lerp = (a, b, k) => a + (b - a) * k, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// ---------------------------------------------------------------- the stroke: control points [x, z, y] (x east, z south) -- section 3.1 of the design
const L = (x, y) => [x, lineZ(x), y];                       // a point on the camera's line beside the viaduct (PASS.lat north of the track)
const arc = (cx, cz, R, degs, ys) => degs.map((a, i) => [cx + R * Math.cos(a * D2R), cz + R * Math.sin(a * D2R), ys[i]]);   // angle 0 = east, 90 = south
const PADS = { lane: { x: -28.4, z: -2.3, dir: 1 }, tut: { x: -28.4, z: -70.5, dir: -1 } };
const PROF = { lane: [[133, 29.0], [110, 23.5], [95, 20.0], [79, 16.5], [65, 13.0], [50, 9.6], [40, 6.6], [33, 4.6], [26, 2.5], [19, 0.9], [14.5, 0.25], [11, 0], [0, 0], [-8, 0]],
  tut: [[87.8, 18.0], [79, 16.5], [65, 13.0], [50, 9.6], [40, 6.6], [33, 4.6], [26, 2.5], [19, 0.9], [14.5, 0.25], [11, 0], [0, 0], [-8, 0]] };
const CP = {
  // lane: east -> south (viaduct, heading west with the express) -> west -> north -> one right half-turn (R 88 about (-116.4,-135.3)) onto Commercial St heading south
  lane: [[172, -5, 76], [164, 50, 63], [134, 87, 45], [90, 103, 28], L(55, 17.3), L(10, 15.3), L(-29, 15.3), L(-60, 15.6), L(-95, 16.1), [-148, 106, 24], [-175, 68, 29], [-196, 20, 34], [-207, -60, 40],
    ...arc(-116.4, -135.3, 88, [180, 202.5, 225, 247.5, 270, 292.5, 315, 337.5], [43, 44, 45, 45, 44, 42, 38, 33.5])],
  // tutorial: the north-east sky, one right turn of 135 deg (R 100 about (460, -34.8)) over the far east of the town (x 460-560: the viaduct's east leg runs to x 520) -> the viaduct heading west along its east leg (the express; then the sleigh joins from the right and the camera
  // catches it up on the same line) -> one right quarter-turn (R 90 about (61.6, lineZ - 90)) onto the main road heading north (road part from dd 87.8, PROF.tut)
  tut: [[512, -124, 80], ...arc(460, -34.8, 100, [-45, -22.5, 0, 22.5, 45, 67.5], [77, 70, 59, 47, 35, 26]), L(440, 17.3), L(380, 15.8), L(330, 15.3), L(270, 15.3), L(210, 15.3), L(150, 15.8),
    ...arc(61.6, lineZ(61.6) - 90, 90, [90, 112.5, 135, 157.5], [20.5, 20.5, 20, 19.5])],
};
// speed keys [t, v]: C1 (smootherstep between keys); the end of the list is the sleigh's road glide (a v3-like decel to 0 at the stop)
const VK = {
  lane: [[0, 15], [3.5, 26], [6.5, 26], [8.5, 22], [17.5, 22], [21, 'VA'], [24, 'VA'], [27.5, 25], [27.6, 'v3']],
  tut: [[0, 13], [3, 21], [10, 21], [12, 15], [20, 15], [22.5, 'VA'], [28, 'VA'], [31, 25], [31.1, 'v3']],
};
const pad = PADS[key];
const pts = CP[key].map(([x, z, y]) => new THREE.Vector3(x, y, z)).concat(PROF[key].map(([dd, y]) => new THREE.Vector3(pad.x, y, pad.z - pad.dir * dd)));
// construction: the control points are joined by STRAIGHT segments (every corner turns the same way, right), then the polyline is low-passed along its length
// (Gaussian, sigma SG_M m). Smoothing a polyline whose corners all turn right cannot create a left turn: the curvature becomes the corner turns spread by the kernel.
const SG_M = +(process.env.SG || 20);
const curve = { getPoint: (u) => { const x = u * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(x)); return pts[i].clone().lerp(pts[i + 1], x - i); } };
const NS = 60000, P = [], cum = new Float64Array(NS + 1); let prev = curve.getPoint(0); P.push(prev);
for (let i = 1; i <= NS; i++) { const p = curve.getPoint(i / NS); cum[i] = cum[i - 1] + p.distanceTo(prev); prev = p; P.push(p); }
const LEN = cum[NS], DS = 0.1, n = Math.floor(LEN / DS), pos = new Float64Array((n + 1) * 3);
for (let i = 0, j = 0; i <= n; i++) { const s = i * DS; while (j < NS - 1 && cum[j + 1] < s) j++; const k = clamp01((s - cum[j]) / Math.max(1e-9, cum[j + 1] - cum[j])); pos[i * 3] = lerp(P[j].x, P[j + 1].x, k); pos[i * 3 + 1] = lerp(P[j].y, P[j + 1].y, k); pos[i * 3 + 2] = lerp(P[j].z, P[j + 1].z, k); }
{ // road heights: natural cubic spline through PROF (dd >= 11), eased to zero slope and curvature at the touch-down (as buildPath); applied from the road start on
  const hp = PROF[key].filter(a => a[0] >= 11).reverse(), xs = hp.map(a => a[0]), yv = hp.map(a => a[1]), m = xs.length, h = [], al = [0], l = [1], mu = [0], z = [0], c = new Array(m).fill(0), bb = [], d = [];
  for (let i = 0; i < m - 1; i++) h[i] = xs[i + 1] - xs[i];
  for (let i = 1; i < m - 1; i++) { al[i] = 3 / h[i] * (yv[i + 1] - yv[i]) - 3 / h[i - 1] * (yv[i] - yv[i - 1]); l[i] = 2 * (xs[i + 1] - xs[i - 1]) - h[i - 1] * mu[i - 1]; mu[i] = h[i] / l[i]; z[i] = (al[i] - h[i - 1] * z[i - 1]) / l[i]; }
  for (let j = m - 2; j >= 0; j--) { c[j] = z[j] - mu[j] * c[j + 1]; bb[j] = (yv[j + 1] - yv[j]) / h[j] - h[j] * (c[j + 1] + 2 * c[j]) / 3; d[j] = (c[j + 1] - c[j]) / (3 * h[j]); }
  const ySpl = (x) => { let i = Math.max(0, Math.min(m - 2, xs.findIndex((v) => v > x) - 1)); if (x >= xs[m - 1]) i = m - 2; const t = x - xs[i]; return yv[i] + bb[i] * t + c[i] * t * t + d[i] * t * t * t; };
  const top = xs[m - 1];
  for (let i = 0; i <= n; i++) { const b = i * 3, dd = (pad.z - pos[b + 2]) * pad.dir; if (Math.abs(pos[b] - pad.x) < 3 && dd <= top && dd > -10) { const yr = dd <= 11 ? 0 : Math.max(0, ySpl(dd)) * S5((dd - 11) / 8); pos[b + 1] = lerp(pos[b + 1], yr, S5((top - dd) / 15)); } }
}
{ // low-pass along the length (Gaussian sigma 12 m, as buildPath), x/z blended out 70-100 m after the start of the road part (the last corner sits at the road start: its rounding must be complete first), y blended out 30-60 m after the road start (the road heights are the C2 spline, set first) (the first point on the road line with dd <= 133)
  let sRoad = n * DS; for (let i = 0; i <= n; i++) { const b = i * 3, dd = (pad.z - pos[b + 2]) * pad.dir; if (Math.abs(pos[b] - pad.x) < 0.05 && dd <= PROF[key][0][0] + 0.5 && dd > -10) { sRoad = i * DS; break; } }
  const sm = new Float64Array(pos.length), SG = SG_M / DS, rad = Math.ceil(3 * SG);
  for (let i = 0; i <= n; i++) {
    const b = i * 3, bl = S5((sRoad + 100 - i * DS) / 30);
    
    let ws = 0, a0 = 0, a1 = 0, a2 = 0; for (let k = -rad; k <= rad; k++) { const m = Math.max(0, Math.min(n, i + k)), w = Math.exp(-0.5 * (k / SG) ** 2); ws += w; a0 += w * pos[m * 3]; a1 += w * pos[m * 3 + 1]; a2 += w * pos[m * 3 + 2]; }
    sm[b] = lerp(pos[b], a0 / ws, bl); const by = S5((sRoad + 60 - i * DS) / 30); sm[b + 1] = lerp(pos[b + 1], a1 / ws, by); sm[b + 2] = lerp(pos[b + 2], a2 / ws, bl);
  }
  pos.set(sm);
}
const at = (s, o = new THREE.Vector3()) => { const x = Math.max(0, Math.min(n - 1.001, s / DS)), i = Math.floor(x), f = x - i; return o.set(lerp(pos[i * 3], pos[i * 3 + 3], f), lerp(pos[i * 3 + 1], pos[i * 3 + 4], f), lerp(pos[i * 3 + 2], pos[i * 3 + 5], f)); };
let sStop = 0; { let best = 1e9; for (let i = Math.floor(n * 0.6); i <= n; i++) { const d2 = (pos[i * 3] - pad.x) ** 2 + (pos[i * 3 + 2] - pad.z) ** 2; if (d2 < best) { best = d2; sStop = i * DS; } } }
const yawAt = (s, la = 1) => { const a = at(s + la), b = at(s - la); return Math.atan2(-(a.x - b.x), -(a.z - b.z)); };
// ---------------------------------------------------------------- speed -> s(t); the distance is scaled so that the stop lands exactly on sStop (the design fixes the keys, the implementer scales v by k)
// [t, 'v3'] = from t on, the shipped sleigh speed table of v3 (25 m/s cruise, 25 -> 20 at u 29.4-32.4, glide, touch-down, stop at u 41.7; u = t - SH, SH = 5)
const stub = () => new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : k === Symbol.toPrimitive ? () => 0 : stub()), apply: () => stub(), set: () => true }); globalThis.document = stub(); globalThis.window = globalThis; globalThis.localStorage = stub(); globalThis.matchMedia = () => ({ matches: false, addEventListener() {} }); globalThis.addEventListener = () => {};
const SP = (await import('../src/opening.js'))._buildProgram(key).speed, SH = 5;
const K0 = VK[key], T3 = K0.at(-1)[1] === 'v3' ? K0.at(-1)[0] : null, K = T3 ? K0.slice(0, -1) : K0, T_STOP = T3 ? 41.7 + SH : K.at(-1)[0];
// 'VA' = the catch-up cruise speed: solved by bisection so that the camera reaches the sleigh's seat exactly at the join (gap 0, same speed), as v3 solves A1
let VA = 30; const vRaw = (t) => { if (t >= T_STOP) return 0; if (T3 && t >= K.at(-1)[0]) return SP.v(t - SH); let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const [t0, a0] = K[i], [t1, a1] = K[i + 1], v0 = a0 === 'VA' ? VA : a0, v1 = a1 === 'VA' ? VA : a1; return lerp(v0, v1, S5((t - t0) / (t1 - t0))); };
const DT = 0.001, NT = Math.round(52 / DT), Sx = new Float64Array(NT + 1), iJ = T3 ? Math.round(K.at(-1)[0] / DT) : NT;
const sJoin = T3 ? sStop - SP.d(K.at(-1)[0] - SH) : sStop;
const integ = () => { for (let i = 1; i <= NT; i++) Sx[i] = Sx[i - 1] + vRaw((i - 0.5) * DT) * DT; return Sx[iJ]; };
{ let lo = 10, hi = 60; for (let it = 0; it < 40; it++) { VA = (lo + hi) / 2; if (integ() < sJoin) lo = VA; else hi = VA; } VA = (lo + hi) / 2; integ(); }
const kS = sJoin / Sx[iJ];
const sOf = (t) => { const x = Math.max(0, Math.min(NT - 1.001, t / DT)), i = Math.floor(x), raw = lerp(Sx[i], Sx[i + 1], x - i); return i < iJ ? kS * raw : sJoin + (raw - Sx[iJ]); };
const tOfS = (s) => { let i = 0; while (i < NT && sOf(i * DT) < s) i++; return i * DT; };
// ---------------------------------------------------------------- look rule: tangent with a look-ahead, plus the set-piece offsets (+ = left), pitch = path slope share + scripted tilt
const LOOK = {
  lane: { train: { a: 7, b: 14.8, amp: 22, ramp: 4.2 }, sleigh: { a: 20.5, b: 26.5, amp: -20, ramp: 3 } },
  tut: { train: { a: 12.5, b: 21.5, amp: 22, ramp: 4.2 }, sleigh: { a: 21.5, b: 28, amp: -20, ramp: 3 } },
}[key];
const bump = (t, { a, b, amp, ramp }) => amp * S5((t - a) / ramp) * S5((b - t) / ramp);
const lookOff = (t) => (bump(t, LOOK.train) + bump(t, LOOK.sleigh)) * D2R;
const tilt = (t) => (26 - 36 * S5((t - 2) / 9)) * D2R;   // title: looking up 26 deg, then -10 deg over the town
// pitch: 0.325 x the path slope (= v3 POV: half of the sleigh pitch, which is 65 % of the slope) + the scripted tilt
const camAt = (t, o) => {
  const s = sOf(t), v = Math.max(0.5, (sOf(t + 0.01) - sOf(t - 0.01)) / 0.02), la = Math.min(15, Math.max(4, 0.6 * v));
  at(s, o.p); const a = at(s + la), yaw = Math.atan2(-(a.x - o.p.x), -(a.z - o.p.z)), slope = Math.atan2(a.y - o.p.y, Math.hypot(a.x - o.p.x, a.z - o.p.z));
  o.yaw = yaw + lookOff(t); o.pitch = 0.325 * slope + tilt(t); o.s = s; o.v = v; o.yawPath = yawAt(s); return o;
};
// ---------------------------------------------------------------- report
const HZ = 60, N = Math.round(T_STOP * HZ), A = [], F = [], Y = [], O = [];
for (let i = 0; i <= N; i++) { const o = camAt(i / HZ, { p: new THREE.Vector3() }); A.push(o.p); O.push(o); }
{ // the shipped pose table keeps a Gaussian of at least 0.03 s on the position (removes sub-mm steps of the 0.1 m path table): the same here
  const sg = 0.03 * HZ, R = Math.ceil(3 * sg), B = A.map(p => p.clone());
  for (let i = 0; i <= N; i++) { let ws = 0; const acc = new THREE.Vector3(); for (let k = -R; k <= R; k++) { const m = Math.max(0, Math.min(N, i + k)), w = Math.exp(-0.5 * (k / sg) ** 2); ws += w; acc.addScaledVector(B[m], w); } A[i].copy(acc.multiplyScalar(1 / ws)); } }
// unwrap + a zero-phase Gaussian (sigma 0.25 s) on yaw / pitch, as the shipped pose table does
const uy = [O[0].yaw]; for (let i = 1; i <= N; i++) uy.push(uy[i - 1] + wrap(O[i].yaw - O[i - 1].yaw));
const g = (arr, sg) => arr.map((_, i) => { let ws = 0, a = 0; for (let k = -3 * sg; k <= 3 * sg; k++) { const m = Math.max(0, Math.min(N, i + k)), w = Math.exp(-0.5 * (k / sg) ** 2); ws += w; a += w * arr[m]; } return a / ws; });
const ys = g(uy, 15), ps = g(O.map(o => o.pitch), 15);
for (let i = 0; i <= N; i++) F.push(new THREE.Vector3(-Math.sin(ys[i]) * Math.cos(ps[i]), Math.sin(ps[i]), -Math.cos(ys[i]) * Math.cos(ps[i])));
const dt = 1 / HZ, w = [0], al = [0, 0], ac = [0, 0], jk = [0, 0, 0], av = [];
for (let i = 1; i <= N; i++) w.push(F[i].angleTo(F[i - 1]) / dt * R2D);
for (let i = 2; i <= N; i++) { av[i] = A[i].clone().sub(A[i - 1]).sub(A[i - 1].clone().sub(A[i - 2])).multiplyScalar(1 / dt / dt); ac[i] = av[i].length(); al[i] = Math.abs(w[i] - w[i - 1]) / dt; }
for (let i = 3; i <= N; i++) jk[i] = av[i].clone().sub(av[i - 1]).length() / dt;
const mx = (arr, a = 0.2, b = T_STOP) => { let m = 0, t0 = 0; for (let i = 0; i <= N; i++) { const t = i / HZ; if (t >= a && t <= b && (arr[i] || 0) > m) { m = arr[i]; t0 = t; } } return `${m.toFixed(1)} @${t0.toFixed(2)}`; };
// turn direction of the path (signed yaw rate of the TANGENT, deg/m); right turns are negative yaw rate (yaw = atan2(-dx,-dz))
let pos_ = 0, neg_ = 0, minK = 0, maxK = 0; for (let s = 2; s < sStop - 2; s += 0.5) { const k = wrap(yawAt(s + 0.5) - yawAt(s - 0.5)) * R2D; if (k > 0.02) pos_++; if (k < -0.02) neg_++; minK = Math.min(minK, k); maxK = Math.max(maxK, k); }
{ const R = []; for (let s = 2; s < sStop - 2; s += 0.5) { const k = wrap(yawAt(s + 0.5) - yawAt(s - 0.5)) * R2D; if (k > 0.02) { const l = R.at(-1); if (l && s - l[1] < 1.1) { l[1] = s; l[2] = Math.max(l[2], k); } else R.push([s, s, k]); } }
  for (const [a, b, k] of R) { const p = at(a); console.log(`  left turn s ${a.toFixed(0)}-${b.toFixed(0)} (t ${tOfS(a).toFixed(2)}-${tOfS(b).toFixed(2)}) at x ${p.x.toFixed(0)} z ${p.z.toFixed(0)}, peak ${k.toFixed(3)} deg/m`); } }
const angF = (i) => { const o = O[i], v = A[Math.min(N, i + 1)].clone().sub(A[Math.max(0, i - 1)]); return Math.hypot(v.x, v.z) < 0.05 ? null : wrap(ys[i] - Math.atan2(-v.x, -v.z)) * R2D; };
const outside = (t) => Math.abs(bump(t, LOOK.train)) < 0.5 && Math.abs(bump(t, LOOK.sleigh)) < 0.5;
let fvMax = 0, fvAt = 0; for (let i = 0; i <= N; i++) { const t = i / HZ, a = angF(i); if (a != null && outside(t) && O[i].v > 3 && Math.abs(a) > fvMax) { fvMax = Math.abs(a); fvAt = t; } }
let rev = 0; for (let i = 1; i <= N; i++) if (O[i].s < O[i - 1].s - 1e-6) rev++;
console.log(`# op4_plan ${key}: stroke ${LEN.toFixed(0)} m, stop at s ${sStop.toFixed(1)} (t ${T_STOP}), catch-up cruise VA ${VA.toFixed(2)} m/s (join s ${sJoin.toFixed(1)} at t ${K.at(-1)[0]})`);
console.log(`turn samples (0.5 m): right ${neg_}, left ${pos_}; tangent turn deg/m min ${minK.toFixed(3)} max ${maxK.toFixed(3)}  -> left turns allowed only on the road part (none)`);
console.log(`progress reversals: ${rev}; forward vs velocity outside set pieces (v > 3): max ${fvMax.toFixed(1)} deg @${fvAt.toFixed(2)}`);
console.log(`60 Hz: view rate ${mx(w)} deg/s, ang accel ${mx(al)} deg/s^2, lin accel ${mx(ac)} m/s^2, jerk ${mx(jk)} m/s^3`);
const marks = key === 'lane' ? [['line start (x 62)', 62], ['kink x -29', -29], ['line end x -80', -80], ['west point', -204.4]] : [['line x 440', 440], ['line x 380', 380], ['line x 300', 300], ['line x 200', 200], ['line x 100', 100], ['turn start x 62', 62]];
for (const [nm, x] of marks) { let sb = 0, best = 1e9; for (let s = 0; s < sStop; s += 0.5) { const p = at(s), d = Math.abs(p.x - x) + (nm.includes('west') ? Math.abs(p.z + 135.3) : (p.z > 0 ? 0 : 99)); if (d < best) { best = d; sb = s; } } console.log(`  ${nm.padEnd(18)} s ${sb.toFixed(0)}  t ${tOfS(sb).toFixed(2)}`); }
{ const s133 = sStop - PROF[key][0][0]; console.log(`  road start (dd ${PROF[key][0][0]}) s ${s133.toFixed(0)} t ${tOfS(s133).toFixed(2)};  touch-down dd 11 t ${tOfS(sStop - 11).toFixed(2)}`); }
// the sleigh: it flies the same stroke on the v3 speed table (s_sl = sStop - d(t - SH)); the camera catches it up: gap = s_sl - s_cam must fall monotonically to 0 at the join
{ const tJ = K.at(-1)[0], out = []; let mono = true, prevG = Infinity; for (let t = LOOK.sleigh.a; t <= tJ + 0.001; t += 0.5) { const g = (sStop - SP.d(t - SH)) - sOf(t); out.push(`${t.toFixed(1)}:${g.toFixed(1)}`); if (g > prevG + 1e-6 || g < -0.05) mono = false; prevG = g; }
  console.log(`gap sleigh - camera along the stroke (m): ${out.join(' ')}  -> ${mono ? 'monotone, >= 0' : 'NOT monotone / negative'}`); }
if (ROWS) for (let i = 0; i <= N; i += 30) { const o = O[i], a = angF(i); console.log([(i / HZ).toFixed(1), 'x', o.p.x.toFixed(0), 'z', o.p.z.toFixed(0), 'y', o.p.y.toFixed(1), 'v', o.v.toFixed(1), 'w', w[i].toFixed(1), 'fv', a == null ? '-' : a.toFixed(1), 'off', (lookOff(i / HZ) * R2D).toFixed(1)].join(' ')); }
if (process.env.DBG) { const [a, b] = process.env.DBG.split(',').map(Number); for (let i = Math.round(a * HZ); i <= Math.round(b * HZ); i++) console.log((i / HZ).toFixed(3), 'acc', (ac[i] || 0).toFixed(1), 'jerk', (jk[i] || 0).toFixed(0), 's', O[i].s.toFixed(2), 'p', A[i].toArray().map(x => x.toFixed(3)).join(',')); }
if (process.env.TIMES) for (const t of process.env.TIMES.split(',').map(Number)) { const o = camAt(t, { p: new THREE.Vector3() }); console.log(`t ${t}: x ${o.p.x.toFixed(1)} z ${o.p.z.toFixed(1)} y ${o.p.y.toFixed(1)} v ${o.v.toFixed(1)} s ${o.s.toFixed(0)} pathYaw ${(o.yawPath * R2D).toFixed(0)} gap ${((sStop - SP.d(t - SH)) - o.s).toFixed(1)}`); }
