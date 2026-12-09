// Gameplay opening cinematic (52 s, skippable; skip == natural end) shown every time a run starts. A DOM overlay plus a camera that is a PURE FUNCTION OF TIME (v4: opening_v4_design.md):
//   ONE forward stroke (a single curve whose every turn is to the right, no reversal) flown by the camera and by the sleigh; the camera faces the way it travels, and turns aside slowly only twice.
//   0-5.4 s   the title in the starry night sky;  4.6-10.8 s  the sweep over the town (info card: date and place);  6-13.8 / 11.5-20.5 s  the express passes close on the left (look left);
//   17.5-24 s the sleigh comes in from the right and the camera (faster) catches it up on the same stroke (look right);  25.5-28.5 / 29-32 s  the camera lands on Santa's seat (merge);
//   first-person ride down Commercial St (lane) / the main road (tutorial), the sleigh lands about 44 s; the 90 deg turn to the end facing happens only once it is slow (44.6-51.9 s);
//   47.2-50.6 s Santa stands up and steps off (the camera ends exactly at the player's start); 51.1-52 s fade to black, then the game starts. The sleigh stays parked.
// Smoothness: no keyframe timing, no per-frame state. The sleigh moves along an arc-length-parametrised path with a C1 speed profile v(t); the camera has its own C1 speed keys
// and catches the sleigh up; at begin() the raw pose is sampled at 120 Hz, low-passed with a zero-phase Gaussian (width 0.03 s while attached) and read back by interpolation,
// so 30 / 60 / 144 fps (and skip, seek, tests) give the identical pose at the same t.
import * as THREE from 'three';
import * as A from './audio.js';
import { PADS, OPENING_START, EYE_LOCAL, OFF } from './sleigh.js';
import { PASS, nearVia, lineZ, trainS as trainSAt } from './opentrain.js';

export const DUR = 52;
const SH = 5;   // the sleigh sequence of v2 (flight, merge, ride, landing, dismount) starts SH seconds later: the circle of the town is longer and slower (opening_v3.md)
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const S5 = (x) => { x = clamp01(x); return x * x * x * (x * (x * 6 - 15) + 10); };   // smootherstep (C2)
const lerp = (a, b, k) => a + (b - a) * k;
const D2R = Math.PI / 180;
const TUT_END_YAW = Math.PI / 2;   // the tutorial dismount ends facing west (the player is placed at TUT_START under the black frame)

const CSS = `
#opening{position:fixed;inset:0;z-index:30;pointer-events:none;overflow:hidden;font-family:var(--f-roman,Georgia,serif)}
#opening .op-stars{position:absolute;inset:0;width:100%;height:100%}
#opening .op-cloud{position:absolute;left:-30%;width:160%;height:60%;will-change:transform,opacity;
  background:radial-gradient(ellipse 38% 40% at 22% 50%,rgba(74,92,128,.55),transparent 70%),radial-gradient(ellipse 34% 36% at 58% 40%,rgba(58,74,108,.6),transparent 70%),radial-gradient(ellipse 30% 40% at 86% 55%,rgba(82,98,134,.5),transparent 70%)}
#opening .op-veil{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 55%,rgba(44,56,82,.0) 0,rgba(30,40,62,.85) 78%);opacity:0}
#opening .op-c{position:absolute;left:0;right:0;top:38%;display:flex;flex-direction:column;align-items:center;gap:16px;text-align:center;padding:0 16px;will-change:opacity,transform,filter}
#opening h1{margin:0;font:400 clamp(34px,6.4vw,84px)/1.1 var(--f-black,serif);letter-spacing:.04em;margin-right:-.04em;color:#e8cf94;
  text-shadow:0 0 30px rgba(255,190,100,.5),0 0 80px rgba(255,150,60,.22),0 3px 4px rgba(0,0,0,.85)}
#opening .op-rule{width:min(300px,52%);height:1px;background:linear-gradient(90deg,transparent,#b89a5e,transparent)}
#opening .op-info{position:absolute;left:max(24px,6vw);bottom:max(28px,9vh);text-align:left;opacity:0;will-change:opacity,transform;text-shadow:0 1px 6px rgba(0,0,0,.9),0 0 24px rgba(0,0,0,.6)}
#opening .op-info .d{font:500 clamp(14px,1.6vw,20px) var(--f-roman,Georgia,serif);letter-spacing:.2em;color:#d9c9a2}
#opening .op-info .r{width:140px;height:1px;background:linear-gradient(90deg,#b89a5e,transparent);margin:8px 0}
#opening .op-info .p{font:700 clamp(20px,2.5vw,32px) var(--f-roman,Georgia,serif);letter-spacing:.16em;color:#f0e2bd}
#opening .op-info .e{font:italic 400 clamp(11px,1.1vw,14px) var(--f-roman,Georgia,serif);letter-spacing:.12em;color:rgba(230,220,196,.55);margin-top:6px}
#opening .op-hint{position:absolute;right:20px;bottom:16px;font:400 13px var(--f-roman,Georgia,serif);letter-spacing:.14em;color:rgba(230,220,196,.55);text-shadow:0 1px 4px #000}
@media (prefers-reduced-motion:reduce){#opening .op-cloud{display:none}}
`;

function starCanvas() {
  const c = document.createElement('canvas'); c.className = 'op-stars'; c.width = 960; c.height = 540;
  const g = c.getContext('2d'); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) {
    const x = r() * 960, y = r() * 540, b = Math.pow(r(), 3), rad = 0.5 + b * 1.4;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad * 3); gr.addColorStop(0, `rgba(255,244,220,${0.35 + b * 0.65})`); gr.addColorStop(1, 'rgba(255,244,220,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad * 3, 0, 7); g.fill();
  }
  return c;
}

// ---------------------------------------------------------------- speed profile (shared by both pads)
// v(t) of the sleigh's reference point R: 25 m/s cruise, 25 -> 20 smootherstep (29.4-32.4), glide decel A1, slide decel A2 from the touch-down (smooth ramps), stop at T_STOP.
const T_CRUISE_END = 29.4, T_MERGE = 32.4, T_STOP = 41.7;
function accel(t, A1) {
  const A2 = 1.9 * A1;
  if (t < T_CRUISE_END) return 0;
  if (t < T_MERGE) { const u = (t - T_CRUISE_END) / 3; return -(5 / 3) * 30 * u * u * (1 - u) * (1 - u); }
  if (t < 32.7) return -A1 * smooth((t - T_MERGE) / 0.3);
  if (t < 38.95) return -A1;
  if (t < 39.25) return -lerp(A1, A2, smooth((t - 38.95) / 0.3));
  if (t < 41.4) return -A2;
  if (t < T_STOP) return -A2 * (1 - smooth((t - 41.4) / 0.3));
  return 0;
}
const STEP = 0.001;
function integrate(A1, keep) {
  const n = Math.round(T_STOP / STEP); let v = 25; const V = keep ? new Float64Array(n + 1) : null; if (V) V[0] = v;
  for (let i = 0; i < n; i++) { v += accel((i + 0.5) * STEP, A1) * STEP; if (V) V[i + 1] = v; }
  return keep ? V : v;
}
let SPEED = null;
function speedTables() {
  if (SPEED) return SPEED;
  let lo = 0.5, hi = 4; for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (integrate(mid) > 0) lo = mid; else hi = mid; }   // A1 such that the sleigh stops exactly at T_STOP
  const V = integrate((lo + hi) / 2, true), n = V.length, Dd = new Float64Array(n);
  V[n - 1] = 0; for (let i = n - 2; i >= 0; i--) Dd[i] = Dd[i + 1] + 0.5 * (V[i] + V[i + 1]) * STEP;
  const at = (T, t) => { const x = Math.max(0, Math.min(n - 1.001, t / STEP)), i = Math.floor(x); return T[i] + (T[i + 1] - T[i]) * (x - i); };
  const tWhere = (d) => { let i = 0; while (i < n - 1 && Dd[i] > d) i++; return i * STEP; };   // first t at which the distance still to go is <= d
  SPEED = { v: (t) => (t >= T_STOP ? 0 : at(V, t)), d: (t) => (t >= T_STOP ? 0 : at(Dd, t)), tWhere, A1: (lo + hi) / 2 };
  return SPEED;
}

// ---------------------------------------------------------------- the stroke: ONE flight path for the camera and the sleigh (opening_v4_design.md 3)
// control points [x, z, y] (x east, z south) joined by STRAIGHT segments, every corner turning right; the polyline is low-passed along its length (Gaussian), which keeps
// every turn a right turn (the curvature is a sum of non-negative bumps): no zig-zag, no back-and-forth. Then the road profile PROF down Commercial St / the main road.
const LN = (x, y) => [x, lineZ(x), y];   // a point on the camera's line beside the viaduct (PASS.lat north of the track)
const arcPts = (cx, cz, R, degs, ys) => degs.map((a, i) => [cx + R * Math.cos(a * D2R), cz + R * Math.sin(a * D2R), ys[i]]);   // angle 0 = east, 90 = south
const CP = {
  // lane: east -> viaduct heading west with the express -> west -> a right half-turn over the north -> down Commercial St heading south
  lane: [[172, -5, 76], [164, 50, 63], [134, 87, 45], [90, 103, 28], LN(55, 17.3), LN(10, 15.3), LN(-29, 15.3), LN(-60, 15.6), LN(-95, 16.1), [-148, 106, 24], [-175, 68, 29], [-196, 20, 34], [-207, -60, 40],
    ...arcPts(-116.4, -135.3, 88, [180, 202.5, 225, 247.5, 270, 292.5, 315, 337.5], [43, 44, 45, 45, 44, 42, 38, 33.5])],
  // tutorial: the north-east sky -> a right turn of 135 deg over the far east -> the viaduct's east leg heading west (express, then the sleigh) -> a right quarter-turn onto the main road heading north
  tut: [[512, -124, 80], ...arcPts(460, -34.8, 100, [-45, -22.5, 0, 22.5, 45, 67.5], [77, 70, 59, 47, 35, 26]), LN(440, 17.3), LN(380, 15.8), LN(330, 15.3), LN(270, 15.3), LN(210, 15.3), LN(150, 15.8),
    ...arcPts(61.6, lineZ(61.6) - 90, 90, [90, 112.5, 135, 157.5], [20.5, 20.5, 20, 19.5])],
};
const PROF = { lane: [[133, 29.0], [110, 23.5], [95, 20.0], [79, 16.5], [65, 13.0], [50, 9.6], [40, 6.6], [33, 4.6], [26, 2.5], [19, 0.9], [14.5, 0.25], [11, 0], [0, 0], [-8, 0]],
  // the tutorial's road part is shorter (it starts at dd 87.8): the same descent as the lane's below dd 79 (its linear acceleration at the touch-down was 18.8 m/s^2 with v3's steeper tail, 9.7 with this one)
  tut: [[87.8, 18.0], [79, 16.5], [65, 13.0], [50, 9.6], [40, 6.6], [33, 4.6], [26, 2.5], [19, 0.9], [14.5, 0.25], [11, 0], [0, 0], [-8, 0]] };
const DS = 0.1, KAPPA_DS = 0.5, SG_M = 20;
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _mm = new THREE.Matrix4(), _qq = new THREE.Quaternion(), _qr = new THREE.Quaternion(), _ee = new THREE.Euler();
const Y_UP = new THREE.Vector3(0, 1, 0), X_AX = new THREE.Vector3(1, 0, 0), Z_AX = new THREE.Vector3(0, 0, 1);

// natural cubic spline through (xs, ys): returns a function (C2 between the road's height points)
function spline(xs, ys) {
  const n = xs.length, h = [], al = [0], l = [1], mu = [0], z = [0], c = new Array(n).fill(0), b = [], d = [];
  for (let i = 0; i < n - 1; i++) h[i] = xs[i + 1] - xs[i];
  for (let i = 1; i < n - 1; i++) { al[i] = 3 / h[i] * (ys[i + 1] - ys[i]) - 3 / h[i - 1] * (ys[i] - ys[i - 1]); l[i] = 2 * (xs[i + 1] - xs[i - 1]) - h[i - 1] * mu[i - 1]; mu[i] = h[i] / l[i]; z[i] = (al[i] - h[i - 1] * z[i - 1]) / l[i]; }
  for (let j = n - 2; j >= 0; j--) { c[j] = z[j] - mu[j] * c[j + 1]; b[j] = (ys[j + 1] - ys[j]) / h[j] - h[j] * (c[j + 1] + 2 * c[j]) / 3; d[j] = (c[j + 1] - c[j]) / (3 * h[j]); }
  return (x) => { let i = Math.max(0, Math.min(n - 2, xs.findIndex((v) => v > x) - 1)); if (x >= xs[n - 1]) i = n - 2; const t = x - xs[i]; return ys[i] + b[i] * t + c[i] * t * t + d[i] * t * t * t; };
}
function buildPath(key) {
  const pad = PADS[key], dir = pad.dir;
  const pts = CP[key].map(([x, z, y]) => new THREE.Vector3(x, y, z)).concat(PROF[key].map(([dd, y]) => new THREE.Vector3(pad.x, y, pad.z - dir * dd)));
  const NS = 60000, cum = new Float64Array(NS + 1), P = [], seg = (u, o) => { const x = u * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(x)); return o.lerpVectors(pts[i], pts[i + 1], x - i); };
  let prev = seg(0, new THREE.Vector3()); P.push(prev);
  for (let i = 1; i <= NS; i++) { const p = seg(i / NS, new THREE.Vector3()); cum[i] = cum[i - 1] + p.distanceTo(prev); prev = p; P.push(p); }
  const L = cum[NS], n = Math.floor(L / DS), pos = new Float64Array((n + 1) * 3); let j = 0;
  for (let i = 0; i <= n; i++) {
    const s = i * DS; while (j < NS - 1 && cum[j + 1] < s) j++;
    const k = clamp01((s - cum[j]) / Math.max(1e-9, cum[j + 1] - cum[j])), b = i * 3;
    pos[b] = lerp(P[j].x, P[j + 1].x, k); pos[b + 1] = lerp(P[j].y, P[j + 1].y, k); pos[b + 2] = lerp(P[j].z, P[j + 1].z, k);
  }
  {   // road heights: C2 spline through the profile (dd >= 11), eased to zero slope and curvature at the touch-down, blended in over the first 15 m of the road part
    const hp = PROF[key].filter(a => a[0] >= 11).reverse(), ySpl = spline(hp.map(a => a[0]), hp.map(a => a[1])), top = hp[hp.length - 1][0];
    for (let i = 0; i <= n; i++) { const b = i * 3, dd = (pad.z - pos[b + 2]) * dir; if (Math.abs(pos[b] - pad.x) < 3 && dd <= top && dd > -10) { const yr = dd <= 11 ? 0 : Math.max(0, ySpl(dd)) * S5((dd - 11) / 8); pos[b + 1] = lerp(pos[b + 1], yr, S5((top - dd) / 15)); } }
  }
  {   // low-pass along the length (Gaussian sigma SG_M m): x / z fully until 70 m after the start of the road part, blended out by 100 m (the last corner sits at the road start and its rounding must be complete first); y until 30 / 60 m
    let sRoad = n * DS; for (let i = 0; i <= n; i++) { const b = i * 3, dd = (pad.z - pos[b + 2]) * dir; if (Math.abs(pos[b] - pad.x) < 0.05 && dd <= PROF[key][0][0] + 0.5 && dd > -10) { sRoad = i * DS; break; } }
    const sm = new Float64Array(pos.length), SG = SG_M / DS, rad = Math.ceil(3 * SG), wk = new Float64Array(2 * rad + 1); for (let k = -rad; k <= rad; k++) wk[k + rad] = Math.exp(-0.5 * (k / SG) * (k / SG));
    for (let i = 0; i <= n; i++) {
      const b = i * 3, bl = S5((sRoad + 100 - i * DS) / 30), by = S5((sRoad + 60 - i * DS) / 30);
      let ws = 0, ax = 0, ay = 0, az = 0; for (let k = -rad; k <= rad; k++) { const m = Math.max(0, Math.min(n, i + k)), w = wk[k + rad]; ws += w; ax += w * pos[m * 3]; ay += w * pos[m * 3 + 1]; az += w * pos[m * 3 + 2]; }
      sm[b] = lerp(pos[b], ax / ws, bl); sm[b + 1] = lerp(pos[b + 1], ay / ws, by); sm[b + 2] = lerp(pos[b + 2], az / ws, bl);
    }
    pos.set(sm);
  }
  const at = (s, out) => { const x = Math.max(0, Math.min(n - 1.001, s / DS)), i = Math.floor(x), f = x - i; return out.set(lerp(pos[i * 3], pos[i * 3 + 3], f), lerp(pos[i * 3 + 1], pos[i * 3 + 4], f), lerp(pos[i * 3 + 2], pos[i * 3 + 5], f)); };
  let sStop = 0, best = 1e9; for (let i = Math.floor(n * 0.6); i <= n; i++) { const dx = pos[i * 3] - pad.x, dz = pos[i * 3 + 2] - pad.z, d2 = dx * dx + dz * dz; if (d2 < best) { best = d2; sStop = i * DS; } }
  const tan = (s, out) => { at(s + 0.5, _a); at(s - 0.5, _b); return out.subVectors(_a, _b).normalize(); };
  // signed yaw rate kappa (rad/m, + = turning left), box-filtered over +-6 m
  const nk = Math.floor(L / KAPPA_DS), kap = new Float32Array(nk + 1), raw = new Float32Array(nk + 1), t1 = new THREE.Vector3(), t2 = new THREE.Vector3();
  for (let i = 0; i <= nk; i++) { const s = i * KAPPA_DS; tan(s - 2, t1); tan(s + 2, t2); raw[i] = Math.atan2(t1.z * t2.x - t1.x * t2.z, t1.x * t2.x + t1.z * t2.z) / 4; }
  for (let i = 0; i <= nk; i++) { let a = 0, c = 0; for (let k = -12; k <= 12; k++) { const m = i + k; if (m >= 0 && m <= nk) { a += raw[m]; c++; } } kap[i] = a / c; }
  const kappaAt = (s) => { const x = Math.max(0, Math.min(nk - 1.001, s / KAPPA_DS)), i = Math.floor(x); return lerp(kap[i], kap[i + 1], x - i); };
  return { L, sStop, at, tan, kappaAt, pad };
}

// frame of a point on the path: position, orientation (forward = tangent, bank into the turn). en = the sleigh's entry offsets (opening_v4_design.md 6): the element is
// Lat metres to the right of and Hgt metres above its path point, the forward direction follows dR/dt = v * tangent + dLat * right + dHgt * up, the bank adds the turn it makes
function frameAt(path, s, v, out, en = null) {
  s = Math.max(0, Math.min(path.L - 0.01, s));
  path.at(s, out.p); path.tan(s, _a);
  let om = v * path.kappaAt(s);
  if (en) {
    _x.set(-_a.z, 0, _a.x).normalize();   // right of the heading
    out.p.addScaledVector(_x, en.lat); out.p.y += en.hgt;
    _z.copy(_a).multiplyScalar(v).addScaledVector(_x, en.dLat); _z.y += en.dHgt; _z.normalize();
    om += en.omega;
  } else _z.copy(_a);
  _z.y *= 0.65; _z.normalize();   // the sleigh levels off a little against the steep descent (visual pitch 65 % of the path slope)
  _x.crossVectors(Y_UP, _z); if (_x.lengthSq() < 1e-8) _x.set(1, 0, 0); _x.normalize(); _y.crossVectors(_z, _x);
  out.q.setFromRotationMatrix(_mm.makeBasis(_x, _y, _z));
  const bank = Math.sign(om) * Math.min(0.35, Math.atan(v * Math.abs(om) / 9.81) * 0.7);   // + = banked left
  out.bank = -bank;   // roll angle about the local forward axis (negative = left side down)
  out.q.multiply(_qr.setFromAxisAngle(Z_AX, out.bank));
  return out;
}
const mkF = () => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), bank: 0 });

// landing springs (offsets of each element once it has touched down): smooth onset so the velocity stays continuous
const ZW = 2 * Math.PI * 2.0, ZZ = 0.4, ZD = ZW * Math.sqrt(1 - ZZ * ZZ);
const spring = (tau, amp) => (tau <= 0 ? 0 : -amp * Math.exp(-ZZ * ZW * tau) * Math.sin(ZD * tau) * S5(tau / 0.2));

// per-pad timing of the v4 opening (opening_v4_design.md 4, 5): tJ = the camera reaches the sleigh's seat (join), [e0, e1] = the sleigh's entry (it flies in from the right and above),
// tM0 = the merge (fov, roll, breath fade in), tAb = the express's engine is abeam the camera, vTr = the express's speed, look windows (+ = left), the camera's own speed keys
// ('VA' = the catch-up cruise, solved so that the camera reaches the seat exactly at tJ)
const CFG = {
  lane: { tJ: 27.5, e0: 17.5, e1: 24.0, tM0: 25.5, tAb: 10.4, vTr: 32, train: { a: 7.0, b: 14.8, amp: 22, ramp: 4.2 }, sleigh: { a: 20.5, b: 26.5, amp: -20, ramp: 3 }, fadeA: 28, fadeB: 38,
    keys: [[0, 15], [3.5, 26], [6.5, 26], [8.5, 22], [17.5, 22], [21, 'VA'], [24, 'VA']] },
  tut: { tJ: 31, e0: 19.0, e1: 25.5, tM0: 29.0, tAb: 16.5, vTr: 24, train: { a: 12.5, b: 21.5, amp: 22, ramp: 4.2 }, sleigh: { a: 21.5, b: 28, amp: -20, ramp: 3 }, fadeA: 31, fadeB: 39,
    keys: [[0, 13], [3, 21], [10, 21], [12, 15], [20, 15], [22.5, 'VA'], [28, 'VA']] },
};
const T_FT0 = 44.6, T_FT1 = 51.9, FT_RAMP = 1.5, T_DIS = 47.2, DIS_LEN = 3.4;   // the final turn (90 deg left, 17 deg/s peak) and the dismount

// ---------------------------------------------------------------- per-pad program: sleigh frames at t, camera pose table
export const _buildProgram = (k) => buildProgram(k);
function buildProgram(key) {
  const sp = speedTables(), path = buildPath(key), pad = PADS[key], C = CFG[key], tJ = C.tJ;
  const tTD0 = { front: sp.tWhere(11 + OFF.front), rear: sp.tWhere(11 + OFF.rear), sleigh: sp.tWhere(11), trailer: sp.tWhere(11 + OFF.trailer) };   // in sleigh time u = t - SH
  const tTD = { front: tTD0.front + SH, rear: tTD0.rear + SH, sleigh: tTD0.sleigh + SH, trailer: tTD0.trailer + SH };   // in opening time
  const pitchExtra = (t) => {   // nose-up degrees added to the sleigh frame: flare, landing kick, slide dip, final rock
    const u = (t - 37.7) / 1.5, flare = u > 0 && u < 1 ? Math.pow(Math.sin(Math.PI * u), 4) * 3 : 0;
    const kick = 1.2 * spring(t - tTD0.sleigh, 1);
    const slide = -1.5 * smooth((t - 39.1) / 0.3) * (1 - smooth((t - 41.4) / 0.3));
    const tr = t - 41.4, rock = tr > 0 ? 0.9 * Math.exp(-2.5 * tr) * Math.sin(2 * Math.PI * 1.4 * tr) * S5(tr / 0.3) : 0;
    return (flare + kick + slide + rock) * D2R;
  };
  // ---- progress along the stroke. The sleigh: s_sl(t) = sStop - d(t - SH) (the v3 speed table). The camera: its own C1 speed keys until the join tJ, then the sleigh's.
  const sSl = (t) => path.sStop - sp.d(t - SH);
  const SX = (() => {
    const K = C.keys.concat([[tJ, 25]]), T_STOP = 41.7 + SH, DT = 0.001, NT = Math.round(DUR / DT), Sx = new Float64Array(NT + 1), iJ = Math.round(tJ / DT), sJoin = sSl(tJ);
    let VA = 30;
    const vRaw = (t) => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const [t0, a0] = K[i], [t1, a1] = K[i + 1], v0 = a0 === 'VA' ? VA : a0, v1 = a1 === 'VA' ? VA : a1; return lerp(v0, v1, S5((t - t0) / (t1 - t0))); };
    const integ = () => { for (let i = 1; i <= iJ; i++) Sx[i] = Sx[i - 1] + vRaw((i - 0.5) * DT) * DT; return Sx[iJ]; };
    let lo = 10, hi = 60; for (let it = 0; it < 40; it++) { VA = (lo + hi) / 2; if (integ() < sJoin) lo = VA; else hi = VA; } VA = (lo + hi) / 2; const kS = sJoin / integ();
    const sCam = (t) => { if (t >= tJ) return sSl(t); const x = Math.max(0, t / DT), i = Math.min(iJ - 1, Math.floor(x)); return kS * lerp(Sx[i], Sx[i + 1], x - i); };
    return { sCam, VA, T_STOP };
  })();
  const sCam = SX.sCam;
  const vCam = (t) => Math.max(0.5, (sCam(t + 0.01) - sCam(t - 0.01)) / 0.02);

  // ---- the sleigh: flies the same stroke; from e0 to e1 it comes in from the right (60 m) and above (22 m) onto the stroke (S5, C2)
  const entry = (T, en) => {
    const x = (T - C.e0) / (C.e1 - C.e0); if (x >= 1) return null;
    const w = clamp01(x), dw = x > 0 ? 30 * x * x * (1 - x) * (1 - x) : 0, ddw = x > 0 ? 60 * x * (1 - x) * (1 - 2 * x) : 0, D = C.e1 - C.e0, v = sp.v(T - SH);
    en.lat = 60 * (1 - S5(w)); en.hgt = 22 * (1 - S5(w)); en.dLat = -60 * dw / D; en.dHgt = -22 * dw / D; en.omega = 60 * ddw / (D * D) / Math.max(1, v); return en;
  };
  const EN = { lat: 0, hgt: 0, dLat: 0, dHgt: 0, omega: 0 };
  // fills F = { sleigh, trailer, pair:[rear, front] } at time T
  function sleighAt(T, F) {
    const t = T - SH, v = sp.v(t), sR = path.sStop - sp.d(t), en = entry(T, EN);
    frameAt(path, sR, v, F.sleigh, en); frameAt(path, sR + OFF.trailer, v, F.trailer, en); frameAt(path, sR + OFF.rear, v, F.pair[0], en); frameAt(path, sR + OFF.front, v, F.pair[1], en);
    F.sleigh.p.y += spring(t - tTD0.sleigh, 0.07); F.trailer.p.y += spring(t - tTD0.trailer, 0.09); F.pair[0].p.y += spring(t - tTD0.rear, 0.04); F.pair[1].p.y += spring(t - tTD0.front, 0.04);
    F.sleigh.q.multiply(_qr.setFromAxisAngle(X_AX, -pitchExtra(t)));
    return F;
  }
  // gait amplitude of a pair (0..1) and its ground blend
  const gaitOf = (t, tTd) => {
    const tau = t - tTd, k = S5(tau / 0.3), ground = clamp01(sp.v(t - SH) / 8.5), a = tau <= 0 ? 0.7 : lerp(0.7, ground, k);
    return { a: a * (1 - S5((t - SH - 41.5) / 0.4)), g: tau <= 0 ? 0 : k };
  };

  // ---- the dismount (eye path, pitch table) and the final turn
  const d = pad.dir;
  const yaw0 = d > 0 ? Math.PI : 0, yaw1 = key === 'lane' ? 1.5 * Math.PI : TUT_END_YAW;
  const eyeSeat = new THREE.Vector3(pad.x, EYE_LOCAL.y, pad.z + d * EYE_LOCAL.z);
  const endEye = key === 'lane' ? new THREE.Vector3(OPENING_START.x, 1.55, OPENING_START.z) : new THREE.Vector3(pad.x - 1.9, 1.55, pad.z - 1.2);
  const dpts = key === 'lane' ? [eyeSeat, new THREE.Vector3(-28.25, 1.93, -2.6), new THREE.Vector3(-27.25, 1.6, -2.45), new THREE.Vector3(-26.4, 1.55, -2.35), endEye]
    : [eyeSeat, new THREE.Vector3(pad.x - 0.15, 1.93, pad.z + 0.1), new THREE.Vector3(pad.x - 1.1, 1.6, pad.z - 0.1), new THREE.Vector3(pad.x - 1.6, 1.55, pad.z - 0.6), endEye];
  const dcurve = new THREE.CatmullRomCurve3(dpts, false, 'centripetal'), DN = 2000, dcum = new Float64Array(DN + 1);
  { let pv = dcurve.getPoint(0); for (let i = 1; i <= DN; i++) { const p = dcurve.getPoint(i / DN); dcum[i] = dcum[i - 1] + p.distanceTo(pv); pv = p; } }
  const dL = dcum[DN], dAt = (s, out) => { let lo = 0, hi = DN; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (dcum[m] < s) lo = m; else hi = m; } const k = (s - dcum[lo]) / Math.max(1e-9, dcum[hi] - dcum[lo]); return dcurve.getPoint((lo + k) / DN, out); };
  const PK = [[42.2, -9], [43.0, -13], [43.8, -8], [44.4, -3], [45.0, 0]];   // sleigh time u of v3 (the dismount's own clock is stretched DIS_LEN / 2.4 in v4)
  const pitchAt = (t) => {   // C1 Hermite through the pitch keys (Catmull tangents, zero at both ends)
    t = 42.2 + (t - 42.2) * 2.4 / DIS_LEN;
    if (t <= PK[0][0]) return PK[0][1] * D2R; if (t >= PK[4][0]) return PK[4][1] * D2R;
    let i = 0; while (t > PK[i + 1][0]) i++;
    const tg = (j) => (j === 0 || j === 4 ? 0 : (PK[j + 1][1] - PK[j - 1][1]) / (PK[j + 1][0] - PK[j - 1][0])), h = PK[i + 1][0] - PK[i][0], u = (t - PK[i][0]) / h, u2 = u * u, u3 = u2 * u;
    return ((2 * u3 - 3 * u2 + 1) * PK[i][1] + (u3 - 2 * u2 + u) * h * tg(i) + (-2 * u3 + 3 * u2) * PK[i + 1][1] + (u3 - u2) * h * tg(i + 1)) * D2R;
  };
  // the final turn: 0 -> (yaw1 - yaw0) (90 deg to the left), trapezoid with ramps FT_RAMP (the v3 yawOff), only once the sleigh is slow
  const yawEnd = (t) => { const T0 = T_FT0, T1 = T_FT1, YR = FT_RAMP, pk = 1 / (T1 - T0 - YR), I = (x) => x * x * x * x * (x * x - 3 * x + 2.5); let g; if (t <= T0) g = 0; else if (t >= T1) g = 1; else if (t < T0 + YR) g = pk * YR * I((t - T0) / YR); else if (t < T1 - YR) g = pk * YR * 0.5 + pk * (t - T0 - YR); else g = 1 - pk * YR * I((T1 - t) / YR); return g * (yaw1 - yaw0); };
  const dis = (T, o) => {   // dismount; the view's yaw is the final turn
    const u = S5((T - T_DIS) / DIS_LEN); dAt(u * dL, o.p);
    o.p.y += 0.02 * Math.sin(2 * Math.PI * 1.8 * (T - T_DIS)) * 4 * u * (1 - u) * smooth((T - T_DIS - 0.8) / 0.4);
    o.q.setFromEuler(_ee.set(pitchAt(42.2 + (T - T_DIS)), yaw0 + yawEnd(T), 0, 'YXZ')); o.fov = lerp(72, 62, S5((T - T_DIS) / 2.0)); return o;
  };

  // ---- the camera: ONE function (no orbit / rig / pov blend). Forward = the stroke's tangent a short look-ahead ahead, plus the set-piece offsets (express: look left; sleigh: look right).
  const bump = (t, { a, b, amp, ramp }) => amp * S5((t - a) / ramp) * S5((b - t) / ramp);
  const mOf = (t) => S5((t - C.tM0) / 3);   // the merge weight: fov 50 -> 72, roll and breath come in
  const tilt = (t) => (26 - 36 * S5((t - 2) / 9) + mOf(t)) * D2R;   // the title's sky-look, then the town view, then the first-person tilt (-9 deg)
  const PTAP = [[-0.6, 1], [-0.45, 2], [-0.3, 3], [-0.15, 4], [0, 5], [0.15, 4], [0.3, 3], [0.45, 2], [0.6, 1]];   // the pitch term of the sleigh (flare, kick, slide, rock) is smoothed over ~0.3 s as in v3
  const pitchSm = (t) => { let a = 0, ws = 0; for (const [dt, w] of PTAP) { a += w * pitchExtra(t + dt); ws += w; } return a / ws; };
  const S_ = mkF(), a0_ = new THREE.Vector3(), a1_ = new THREE.Vector3(), E = new THREE.Vector3(), fw = new THREE.Vector3(), lf = new THREE.Vector3();
  const mkP = () => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 0 }), A_ = mkP(), B_ = mkP();
  const mix = (o, a, b, w) => { o.p.lerpVectors(a.p, b.p, w); o.q.slerpQuaternions(a.q, b.q, w); o.fov = lerp(a.fov, b.fov, w); return o; };
  function seat(t, o) {
    const s = sCam(t), v = vCam(t), m = mOf(t), la = Math.min(15, Math.max(4, 0.6 * v));
    frameAt(path, s, v, S_);
    S_.p.y += spring(t - SH - tTD0.sleigh, 0.07); S_.q.multiply(_qr.setFromAxisAngle(X_AX, -pitchExtra(t - SH)));
    E.copy(EYE_LOCAL).applyQuaternion(S_.q).add(S_.p);
    _a.set(0, 0, 1).applyQuaternion(S_.q); fw.set(_a.x, 0, _a.z).normalize(); lf.set(fw.z, 0, -fw.x);
    o.p.copy(E).addScaledVector(Y_UP, 2.2 * (1 - S5((t - tJ + 3) / 3))).addScaledVector(lf, 0.6 * (1 - S5((t - tJ + 2.5) / 2.5)));   // 2.2 m above the stroke and 0.6 m over Santa's left shoulder, both come down over the last 3 s before the join: the only position change of the merge (a function of time, not of the gap: the gap closes fast)
    path.at(s, a0_); path.at(s + la, a1_);
    const yawT = Math.atan2(-(a1_.x - a0_.x), -(a1_.z - a0_.z)), slope = Math.atan2(a1_.y - a0_.y, Math.hypot(a1_.x - a0_.x, a1_.z - a0_.z));
    const yaw = yawT + (bump(t, C.train) + bump(t, C.sleigh)) * D2R + yawEnd(t) + m * 0.5 * D2R * Math.sin(2 * Math.PI * 0.23 * t + 1);
    const pit = 0.325 * slope + tilt(t) + 0.5 * pitchSm(t - SH) + m * 0.6 * D2R * Math.sin(2 * Math.PI * 0.3 * t);
    o.q.setFromEuler(_ee.set(pit, yaw, 0, 'YXZ'));
    _b.set(0, 0, -1).applyQuaternion(o.q); _qq.setFromAxisAngle(_b, 0.4 * S_.bank * m); o.q.premultiply(_qq);
    o.fov = lerp(50, 72, m); return o;
  }
  function rawCam(t, o) {
    t = Math.max(0, Math.min(DUR, t));
    if (t < T_DIS) return seat(t, o);
    if (t < T_DIS + 0.7) { seat(t, A_); dis(t, B_); return mix(o, A_, B_, S5((t - T_DIS) / 0.7)); }
    return dis(t, o);
  }
  const S_ABEAM = (() => { const o = mkP(); seat(C.tAb, o); return nearVia(o.p.x, o.p.z).s; })();   // where the camera is along the track when the engine is abeam
  const TP = C.tAb + PASS.loco;
  // 120 Hz table, low-passed by a zero-phase Gaussian: wide for the free flight, falling to 0.03 s at the join (attached), narrow in the dismount
  const HZ = 120, N = Math.round(DUR * HZ) + 1, W = 8, rawT = new Float64Array(N * W), tab = new Float32Array(N * W), o = mkP();
  for (let i = 0; i < N; i++) {
    rawCam(i / HZ, o); const b = i * W;
    if (i > 0 && o.q.x * rawT[b - 5] + o.q.y * rawT[b - 4] + o.q.z * rawT[b - 3] + o.q.w * rawT[b - 2] < 0) o.q.set(-o.q.x, -o.q.y, -o.q.z, -o.q.w);
    rawT[b] = o.p.x; rawT[b + 1] = o.p.y; rawT[b + 2] = o.p.z; rawT[b + 3] = o.q.x; rawT[b + 4] = o.q.y; rawT[b + 5] = o.q.z; rawT[b + 6] = o.q.w; rawT[b + 7] = o.fov;
  }
  const sigmaAt = (T) => Math.max(0.03, T <= tJ - 2 ? 0.25 : T < tJ ? 0.25 * (1 - S5((T - tJ + 2) / 2)) : 0.06 * S5((T - T_DIS) / 0.3) * (1 - S5((T - T_DIS - 3.0) / 0.2)));   // 0.03 s even while attached: removes sub-mm steps of the path table
  const acc = new Float64Array(W);
  for (let i = 0; i < N; i++) {
    const sg = sigmaAt(i / HZ) * HZ, b = i * W;
    if (sg < 0.01) { for (let k = 0; k < W; k++) tab[b + k] = rawT[b + k]; continue; }
    const rad = Math.ceil(4.5 * sg); let ws = 0; acc.fill(0);
    for (let k = -rad; k <= rad; k++) { const m = Math.max(0, Math.min(N - 1, i + k)), w = Math.exp(-0.5 * (k / sg) * (k / sg)); ws += w; for (let c = 0; c < W; c++) acc[c] += w * rawT[m * W + c]; }
    const ql = Math.hypot(acc[3], acc[4], acc[5], acc[6]);
    for (let c = 0; c < W; c++) tab[b + c] = c >= 3 && c <= 6 ? acc[c] / ql : acc[c] / ws;
  }
  for (let k = 0; k < W; k++) tab[(N - 1) * W + k] = rawT[(N - 1) * W + k];   // the last sample is exactly the end pose
  const cr = (p0, p1, p2, p3, u) => 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u);
  function poseAt(t, out) {
    const x = Math.max(0, Math.min(N - 1.0001, t * HZ)), i = Math.floor(x), u = x - i, g = (k) => Math.max(0, Math.min(N - 1, k)) * W;
    const i0 = g(i - 1), i1 = g(i), i2 = g(i + 1), i3 = g(i + 2);
    out.p.set(cr(tab[i0], tab[i1], tab[i2], tab[i3], u), cr(tab[i0 + 1], tab[i1 + 1], tab[i2 + 1], tab[i3 + 1], u), cr(tab[i0 + 2], tab[i1 + 2], tab[i2 + 2], tab[i3 + 2], u));
    out.q.set(lerp(tab[i1 + 3], tab[i2 + 3], u), lerp(tab[i1 + 4], tab[i2 + 4], u), lerp(tab[i1 + 5], tab[i2 + 5], u), lerp(tab[i1 + 6], tab[i2 + 6], u)).normalize();
    out.fov = lerp(tab[i1 + 7], tab[i2 + 7], u); return out;
  }
  const PH = key === 'lane' ? [['title', 0], ['circle', 4.6], ['express', 6.0], ['turn', 13.8], ['sleigh', 17.5], ['merge', C.tM0], ['ride', 28.5], ['landing', 36.1], ['finalturn', T_FT0], ['dismount', T_DIS]]
    : [['title', 0], ['circle', 4.6], ['express', 11.5], ['turn', 20.5], ['sleigh', 19.0], ['merge', C.tM0], ['ride', 32.1], ['landing', 38.3], ['finalturn', T_FT0], ['dismount', T_DIS]];
  const phases = PH.slice().sort((x, y) => x[1] - y[1]), setPieces = [[C.train.a, C.train.b], [C.sleigh.a, C.sleigh.b], [T_FT0, DUR]];
  return { key, pad, poseAt, sleighAt, gaitOf, tTD, path, speed: sp, endEye, endYaw: yaw1, rawCam, parts: { seat, dis }, tp: TP, tSleighOn: C.e0, tMerge: C.tM0, fadeA: C.fadeA, fadeB: C.fadeB, tJoin: tJ, VA: SX.VA, sCam, sSl, phases, setPieces, trainS: (t) => trainSAt(t, TP, S_ABEAM, C.vTr) };
}

export function createOpening({ camera, scene, post, dread, hud, sleigh, reduced = () => false }) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const el = document.createElement('div'); el.id = 'opening'; el.hidden = true;
  el.innerHTML = '<div class="op-cloud" style="top:-8%"></div><div class="op-cloud" style="top:34%"></div><div class="op-veil"></div>'
    + '<div class="op-c"><h1>Silent Night Delivery</h1><div class="op-rule"></div></div>'
    + '<div class="op-info"><div class="d">1888年12月24日　深夜</div><div class="r"></div><div class="p">ロンドン・ホワイトチャペル</div><div class="e">Whitechapel, London — 24th December 1888</div></div>'
    + '<div class="op-hint">Esc スキップ</div>';
  el.insertBefore(starCanvas(), el.firstChild);
  (document.getElementById('app') || document.body).appendChild(el);
  const q = (s) => el.querySelector(s), stars = q('.op-stars'), clouds = el.querySelectorAll('.op-cloud'), veil = q('.op-veil'), txt = q('.op-c'), hint = q('.op-hint'), info = q('.op-info');
  const info1 = q('.op-info .d'), info2 = q('.op-info .p'), info3 = q('.op-info .e');
  const progs = {}; const programOf = (key) => progs[key] || (progs[key] = buildProgram(key));
  const pose = { p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 62 }, F = { sleigh: mkF(), trailer: mkF(), pair: [mkF(), mkF()] }, hw = new THREE.Vector3();

  const o = {
    active: false, t: 0, hand: 0, exposure: 0, lift: 0, paused: false, E: null, prog: null, key: 'lane', reduced: false, done: null, maxT: DUR, sleighOn: false, snd: {},
    // E = the player's start {x,z,yaw}; onDone(skipped) is called once, after which the caller owns the camera again
    begin(E, tut, onDone) {
      o.active = true; o.t = 0; o.hand = 0; o.E = E; o.done = onDone; o.reduced = reduced(); o.snd = {}; o.key = tut ? 'tut' : 'lane'; o.prog = programOf(o.key);
      o.maxT = o.reduced ? 3.2 : DUR; sleigh.unpark(); sleigh.show(false); o.sleighOn = false;
      el.hidden = false; el.style.opacity = 1; hint.style.opacity = 1; o.apply(0);
    },
    poseAt(t, out = pose) { return o.prog.poseAt(t, out); },
    // everything the screen shows at time t, as a pure function of t
    apply(t) {
      const P = o.prog;
      if (o.reduced) {
        P.poseAt(DUR, pose); camera.position.copy(pose.p); camera.quaternion.copy(pose.q); camera.fov = pose.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
        sleigh.park(o.key); o.sleighOn = true; o.hand = 0; o.exposure = o.lift = 0; overlay(t); return;
      }
      P.poseAt(t, pose); camera.position.copy(pose.p); camera.quaternion.copy(pose.q);
      { const shT = t - (P.tp - PASS.loco), shA = 0.05 * Math.exp(-shT * shT / 2.4);   // a faint tremor as the express goes by, a hand's breadth at the closest second (runtime only: the pose table stays pure)
        if (shA > 0.002) { camera.position.x += Math.sin(t * 43.7) * shA; camera.position.y += Math.sin(t * 57.3 + 1.7) * shA * 0.7; camera.position.z += Math.cos(t * 38.9 + 0.6) * shA; } }
      if (Math.abs(camera.fov - pose.fov) > 1e-5) { camera.fov = pose.fov; camera.updateProjectionMatrix(); }
      camera.updateMatrixWorld(true);
      o.sleighOn = t >= P.tSleighOn;
      if (o.sleighOn) {
        P.sleighAt(t, F); sleigh.setFrames(F);
        const gr = P.gaitOf(t, P.tTD.rear), gf = P.gaitOf(t, P.tTD.front);
        sleigh.setGait(t, gr.a, gf.a, Math.max(gr.g, gf.g)); sleigh.flush();
        sleigh.headWorld(hw); sleigh.headVisible(camera.position.distanceTo(hw) > 0.9);
      }
      overlay(t);
      o.hand = 0;
      const ramp = smooth((t - 3) / 1.5) * (1 - smooth((t - P.fadeA) / (P.fadeB - P.fadeA)));
      o.exposure = 0.6 * ramp; o.lift = 0.35 * ramp;   // the town is lifted out of the dark while it is seen from high up
      post.uniforms.fade.value = Math.max(1 - smooth(t / 1.2), smooth((t - (DUR - 0.9)) / 0.8));
    },
    update(dt) {
      if (!o.active) return;
      if (!o.paused) o.t += Math.min(dt, 0.1);
      const t = o.t; o.apply(t);
      if (o.reduced) post.uniforms.fade.value = 0;
      else {
        const tm = o.prog.tMerge, once = (k, tt, fn) => { if (!o.snd[k] && t > tt) { o.snd[k] = true; try { fn(); } catch (e) { /* silent */ } } };
        once('bell', 1.2, () => A.openingBell(1)); once('hoof', o.prog.tTD.front, () => A.hooves()); once('scrape', o.prog.tTD.sleigh, () => A.scrape());
        once('s1', 48.4, () => A.step('walk', 0.8)); once('s2', 49.3, () => A.step('walk', 0.8)); once('whistle', o.prog.tp - PASS.loco - 1.2, () => A.whistle());
        once('train', o.prog.tp - PASS.loco - 2.6, () => A.trainPass(9.5, 2.6));   // the express's rumble, peaking as the engine draws abeam
        try { A.windLevel(t < tm ? 0.05 + 0.02 * smooth((t - 4.5) / (tm - 4.5)) : t < 44 ? 0.07 + 0.05 * smooth((t - tm) / (44 - tm)) : 0.12 - 0.06 * smooth((t - 47) / 5), 0.5); } catch (e) { /* silent */ }
      }
      if (t >= o.maxT && !o.paused) o.finish(false);
    },
    // skip and natural end are the same code path
    finish(skipped) {
      if (!o.active) return; o.active = false; dread.off(); o.hand = 0;
      if (!o.reduced) { o.prog.poseAt(DUR, pose); camera.position.copy(pose.p); camera.quaternion.copy(pose.q); camera.fov = pose.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); }
      sleigh.park(o.key); o.sleighOn = true;
      post.uniforms.fade.value = 1; el.hidden = true; try { A.windLevel(0.06, 0.5); } catch (e) { /* silent */ }
      const cb = o.done; o.done = null; if (cb) cb(skipped);
    },
    skip() { if (o.active && o.t > 0.35) o.finish(true); },
  };
  // overlay: stars + clouds + title + info card, all driven by time
  function overlay(t) {
    if (o.reduced) {
      const a = t < 0.6 ? smooth(t / 0.6) : t < 1.5 ? 1 : 1 - smooth((t - 1.5) / 0.4), ia = smooth((t - 1.8) / 0.5) * (1 - smooth((t - 3.0) / 0.2));
      stars.style.opacity = 0; clouds.forEach(c => { c.style.opacity = 0; }); veil.style.opacity = 0; txt.style.opacity = a; txt.style.transform = 'none'; txt.style.filter = 'none';
      info.style.opacity = ia; info.style.transform = 'none'; info3.style.opacity = 1; el.style.background = `rgba(6,9,16,${0.92 * Math.max(a, ia)})`; hint.style.opacity = 0; return;
    }
    el.style.background = 'none';
    stars.style.opacity = (1 - smooth((t - 3.8) / 2.7)) * 0.95;
    const drift = t * 7;
    clouds[0].style.transform = `translate3d(${-drift}px,${t * 2}px,0)`; clouds[1].style.transform = `translate3d(${drift * 1.4 - 80}px,0,0)`;
    const cl = smooth((t - 0.5) / 1.5) * (1 - smooth((t - 3.8) / 2.7)) * 0.8; clouds[0].style.opacity = cl; clouds[1].style.opacity = cl * 0.8; veil.style.opacity = 0;
    const a = smooth((t - 0.5) / 1.5) * (1 - smooth((t - 3.8) / 1.6));
    txt.style.opacity = a; txt.style.transform = `translate3d(0,${-t * 3}px,0) scale(${1 + t * 0.012})`; txt.style.filter = t > 3.8 ? `blur(${(smooth((t - 3.8) / 1.6) * 6).toFixed(1)}px)` : 'none';
    // info card 4.6-10.8 s (the English line lags 0.4 s)
    const ia = smooth((t - 4.6) / 1.2) * (1 - smooth((t - 9.6) / 1.2)), ie = smooth((t - 5.0) / 1.2) * (1 - smooth((t - 9.6) / 1.2)), k = 1 - smooth((t - 4.6) / 1.2);
    info.style.opacity = ia; info.style.transform = `translate3d(0,${(10 * k).toFixed(2)}px,0)`; info1.style.letterSpacing = `${(0.2 + 0.08 * k).toFixed(3)}em`; info2.style.letterSpacing = `${(0.16 + 0.08 * k).toFixed(3)}em`; info3.style.opacity = ia > 0.001 ? ie / ia : 0;
    hint.style.opacity = t > DUR - 4 ? 1 - smooth((t - (DUR - 4)) / 0.6) : 1;
  }
  return o;
}
