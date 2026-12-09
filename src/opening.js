// Gameplay opening cinematic (45 s, skippable; skip == natural end) shown every time a run starts. A DOM overlay plus a camera that is a PURE FUNCTION OF TIME:
//   0-5.4 s   the title in the starry night sky;  4.5-22 s  one smooth circle around the town sky (info card: date and place);
//   17-28 s   a reindeer sleigh with Santa and a trailer of presents comes in from the north-east, the camera is drawn to it (chase rig);
//   29.6-32.4 the camera merges into Santa; 32.4-41.7 first-person ride, the sleigh glides over the station roof, down Commercial St and lands;
//   41.7-44.4 Santa stands up and steps off (the camera ends exactly at the player's start); 43.6-45 fade to black, then the game starts. The sleigh stays parked.
// Smoothness (design: detail_loop/opening_v2_design.md): no keyframe timing, no per-frame state. The sleigh moves along an arc-length-parametrised path with a C1 speed profile
// v(t); the camera is a closed-form orbit, a rig attached to the sleigh, then the sleigh's own frame; at begin() the raw pose is sampled at 120 Hz, low-passed with a
// zero-phase Gaussian (width 0 while attached) and read back by interpolation, so 30 / 60 / 144 fps (and skip, seek, tests) give the identical pose at the same t.
import * as THREE from 'three';
import * as A from './audio.js';
import { PADS, OPENING_START, EYE_LOCAL, OFF } from './sleigh.js';
import { PASS, nearVia, lineZ, trainS as trainSAt } from './opentrain.js';

export const DUR = 50;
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

// ---------------------------------------------------------------- the sleigh's flight path (arc-length table)
// air part of the flight: a long straight leg from the north-east (bearing 70 deg), then one circular arc (R 95 m, 70 deg, 15 deg/s at 25 m/s) onto the road line x = -28.4,
// so the yaw rate stays low; the tutorial pad is the point reflection of it through the road's mid point
const ARC = { R: 95, phi0: 70 * Math.PI / 180, zEnd: -135.3 };
const AIR_XZY = (() => {
  const C = { x: -28.4 + ARC.R, z: ARC.zEnd }, pts = [[357, -342.6, 106], [263, -308.3, 95], [151.5, -267.5, 80], [99.8, -248.6, 66]];
  [[ARC.phi0, 48], [52.5 * Math.PI / 180, 43], [35 * Math.PI / 180, 38], [17.5 * Math.PI / 180, 33.5]].forEach(([phi, y]) => pts.push([C.x - ARC.R * Math.cos(phi), C.z - ARC.R * Math.sin(phi), y]));
  return pts;
})();
const AIR_TUT_Y = [104, 93, 77, 62, 44, 38, 32, 28];
const AIR = { lane: AIR_XZY.map(([x, z, y]) => [x, y, z]), tut: AIR_XZY.map(([x, z], i) => [-56.8 - x, AIR_TUT_Y[i], -72.8 - z]) };
const PROF = { lane: [[133, 29.0], [110, 23.5], [95, 20.0], [79, 16.5], [65, 13.0], [50, 9.6], [40, 6.6], [33, 4.6], [26, 2.5], [19, 0.9], [14.5, 0.25], [11, 0], [0, 0], [-8, 0]],
  tut: [[133, 24], [100, 18.5], [80, 15], [60, 12], [40, 9.2], [29.5, 7.2], [26, 6.3], [21, 4.3], [17.5, 2.3], [14, 0.6], [11, 0], [0, 0], [-8, 0]] };
const DS = 0.1, KAPPA_DS = 0.5;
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
  const pts = AIR[key].map(a => new THREE.Vector3(...a)).concat(PROF[key].map(([dd, y]) => new THREE.Vector3(pad.x, y, pad.z - dir * dd)));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const hp = PROF[key].filter(a => a[0] >= 11).reverse(), ySpl = spline(hp.map(a => a[0]), hp.map(a => a[1]));   // heights of the road part: C2 spline through the profile points, eased to 0 slope and curvature at the touch-down
  const NS = 40000, cum = new Float64Array(NS + 1), P = []; let prev = curve.getPoint(0); P.push(prev); const tmp = new THREE.Vector3();
  for (let i = 1; i <= NS; i++) { const p = curve.getPoint(i / NS); cum[i] = cum[i - 1] + p.distanceTo(prev); prev = p; P.push(p); }
  const L = cum[NS], n = Math.floor(L / DS), pos = new Float32Array((n + 1) * 3); let j = 0;
  for (let i = 0; i <= n; i++) {
    const s = i * DS; while (j < NS - 1 && cum[j + 1] < s) j++;
    const k = (s - cum[j]) / Math.max(1e-9, cum[j + 1] - cum[j]); tmp.lerpVectors(P[j], P[j + 1], clamp01(k));
    const dd = (pad.z - tmp.z) * dir;                  // distance still to go along the road
    let y = Math.max(0, tmp.y); if (Math.abs(tmp.x - pad.x) < 3 && dd <= 133) y = dd <= 11 ? 0 : Math.max(0, ySpl(dd)) * S5((dd - 11) / 8);   // zero slope and curvature at the touch-down (no pitch kink)
    pos[i * 3] = tmp.x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = tmp.z;
  }
  {   // the Catmull-Rom control points leave steps in the curvature (the yaw rate flutters every 25 m): low-pass the air part along its length (Gaussian, sigma 12 m), blended out towards the road part
    const sm = new Float32Array(pos.length), SG = 120, rad = SG * 3, wk = new Float64Array(2 * rad + 1); for (let k = -rad; k <= rad; k++) wk[k + rad] = Math.exp(-0.5 * (k / SG) * (k / SG));
    for (let i = 0; i <= n; i++) {
      const dd = (pad.z - pos[i * 3 + 2]) * dir, bl = S5((dd - 95) / 60), b = i * 3;
      if (bl <= 0 || Math.abs(pos[b] - pad.x) < 3 && dd < 95) { sm[b] = pos[b]; sm[b + 1] = pos[b + 1]; sm[b + 2] = pos[b + 2]; continue; }
      let ws = 0, ax = 0, ay = 0, az = 0; for (let k = -rad; k <= rad; k++) { const m = Math.max(0, Math.min(n, i + k)), w = wk[k + rad]; ws += w; ax += w * pos[m * 3]; ay += w * pos[m * 3 + 1]; az += w * pos[m * 3 + 2]; }
      sm[b] = lerp(pos[b], ax / ws, bl); sm[b + 1] = lerp(pos[b + 1], ay / ws, bl); sm[b + 2] = lerp(pos[b + 2], az / ws, bl);
    }
    pos.set(sm);
  }
  const at = (s, out) => { const x = Math.max(0, Math.min(n - 1.001, s / DS)), i = Math.floor(x), f = x - i; return out.set(lerp(pos[i * 3], pos[i * 3 + 3], f), lerp(pos[i * 3 + 1], pos[i * 3 + 4], f), lerp(pos[i * 3 + 2], pos[i * 3 + 5], f)); };
  let sStop = 0, best = 1e9; for (let i = Math.floor(n * 0.5); i <= n; i++) { const dx = pos[i * 3] - pad.x, dz = pos[i * 3 + 2] - pad.z, d2 = dx * dx + dz * dz; if (d2 < best) { best = d2; sStop = i * DS; } }
  const tan = (s, out) => { at(s + 0.5, _a); at(s - 0.5, _b); return out.subVectors(_a, _b).normalize(); };
  // signed yaw rate kappa (rad/m, + = turning left), box-filtered over +-6 m
  const nk = Math.floor(L / KAPPA_DS), kap = new Float32Array(nk + 1), raw = new Float32Array(nk + 1), t1 = new THREE.Vector3(), t2 = new THREE.Vector3();
  for (let i = 0; i <= nk; i++) { const s = i * KAPPA_DS; tan(s - 2, t1); tan(s + 2, t2); raw[i] = Math.atan2(t1.z * t2.x - t1.x * t2.z, t1.x * t2.x + t1.z * t2.z) / 4; }
  for (let i = 0; i <= nk; i++) { let a = 0, c = 0; for (let k = -12; k <= 12; k++) { const m = i + k; if (m >= 0 && m <= nk) { a += raw[m]; c++; } } kap[i] = a / c; }
  const kappaAt = (s) => { const x = Math.max(0, Math.min(nk - 1.001, s / KAPPA_DS)), i = Math.floor(x); return lerp(kap[i], kap[i + 1], x - i); };
  return { L, sStop, at, tan, kappaAt, pad };
}

// frame of a point on the path: position, orientation (forward = tangent, bank into the turn)
function frameAt(path, s, v, out) {
  s = Math.max(0, Math.min(path.L - 0.01, s));
  path.at(s, out.p); path.tan(s, _z); _z.y *= 0.65; _z.normalize();   // the sleigh levels off a little against the steep descent (visual pitch 65 % of the path slope)
  _x.crossVectors(Y_UP, _z); if (_x.lengthSq() < 1e-8) _x.set(1, 0, 0); _x.normalize(); _y.crossVectors(_z, _x);
  out.q.setFromRotationMatrix(_mm.makeBasis(_x, _y, _z));
  const k = path.kappaAt(s), bank = Math.sign(k) * Math.min(0.35, Math.atan(v * v * Math.abs(k) / 9.81) * 0.7);   // + = banked left
  out.bank = -bank;   // roll angle about the local forward axis (negative = left side down)
  out.q.multiply(_qr.setFromAxisAngle(Z_AX, out.bank));
  return out;
}
const mkF = () => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), bank: 0 });

// landing springs (offsets of each element once it has touched down): smooth onset so the velocity stays continuous
const ZW = 2 * Math.PI * 2.0, ZZ = 0.4, ZD = ZW * Math.sqrt(1 - ZZ * ZZ);
const spring = (tau, amp) => (tau <= 0 ? 0 : -amp * Math.exp(-ZZ * ZW * tau) * Math.sin(ZD * tau) * S5(tau / 0.2));

// ---------------------------------------------------------------- per-pad program: sleigh frames at t, camera pose table
export const _buildProgram = (k) => buildProgram(k);
function buildProgram(key) {
  const sp = speedTables(), path = buildPath(key), pad = PADS[key];
  const tTD0 = { front: sp.tWhere(11 + OFF.front), rear: sp.tWhere(11 + OFF.rear), sleigh: sp.tWhere(11), trailer: sp.tWhere(11 + OFF.trailer) };   // in sleigh time u = t - SH
  const tTD = { front: tTD0.front + SH, rear: tTD0.rear + SH, sleigh: tTD0.sleigh + SH, trailer: tTD0.trailer + SH };   // in opening time
  const pitchExtra = (t) => {   // nose-up degrees added to the sleigh frame: flare, landing kick, slide dip, final rock
    const u = (t - 37.7) / 1.5, flare = u > 0 && u < 1 ? Math.pow(Math.sin(Math.PI * u), 4) * 3 : 0;
    const kick = 1.2 * spring(t - tTD0.sleigh, 1);
    const slide = -1.5 * smooth((t - 39.1) / 0.3) * (1 - smooth((t - 41.4) / 0.3));
    const tr = t - 41.4, rock = tr > 0 ? 0.9 * Math.exp(-2.5 * tr) * Math.sin(2 * Math.PI * 1.4 * tr) * S5(tr / 0.3) : 0;
    return (flare + kick + slide + rock) * D2R;
  };
  // fills F = { sleigh, trailer, pair:[rear, front] } at time t
  function sleighAt(T, F) {
    const t = T - SH, v = sp.v(t), sR = path.sStop - sp.d(t);
    frameAt(path, sR, v, F.sleigh); frameAt(path, sR + OFF.trailer, v, F.trailer); frameAt(path, sR + OFF.rear, v, F.pair[0]); frameAt(path, sR + OFF.front, v, F.pair[1]);
    F.sleigh.p.y += spring(t - tTD0.sleigh, 0.07); F.trailer.p.y += spring(t - tTD0.trailer, 0.09); F.pair[0].p.y += spring(t - tTD0.rear, 0.04); F.pair[1].p.y += spring(t - tTD0.front, 0.04);
    F.sleigh.q.multiply(_qr.setFromAxisAngle(X_AX, -pitchExtra(t)));
    return F;
  }
  // gait amplitude of a pair (0..1) and its ground blend
  const gaitOf = (t, tTd) => {
    const tau = t - tTd, k = S5(tau / 0.3), ground = clamp01(sp.v(t - SH) / 8.5), a = tau <= 0 ? 0.7 : lerp(0.7, ground, k);
    return { a: a * (1 - S5((t - SH - 41.5) / 0.4)), g: tau <= 0 ? 0 : k };
  };

  // ---- raw camera pose
  // the circle: angular speed = trapezoid with smootherstep ramps, dipped while the train passes; progress g(t) by numerical integration (1 ms). TURN < 360 deg: the
  // slower the circle, the gentler the view rotation (peak ~16 deg/s). tp = the time the camera is at angle TH_PASS (just east of the south point): the train pass is centred there.
  const ORB = { cx: -17, cz: -25, R: 120 }, thEnd = key === 'lane' ? Math.PI : 0;
  const OPW = globalThis.__OPV || {}, TURN = (OPW.TURN ?? 260) * D2R, O0 = 1.5, O1 = OPW.O1 ?? 28, RMP = 4.5, TH_PASS = 0.3, DIP = 0.55, BETA = (globalThis.__OPV || {}).BETA ?? 12, PITCH_W = (globalThis.__OPV || {}).PW ?? 8, RI = 5, RO = 6, F0 = 1.5, F1 = 2.0, XD = 2, PI2 = 2 * Math.PI, NI = Math.round(O1 / 0.001);
  const wP = (t, tp) => S5((t - (tp - F0 - RI)) / RI) * S5((tp + F1 + RO - t) / RO);
  const wD = (t, tp) => S5((t - (tp - F0 - RI)) / RI) * S5((tp + F1 + RO + XD - t) / (RO + XD));   // the circle's slow-down lasts XD s longer than the camera's detour
  const OG = (() => {
    const want = 1 - ((((TH_PASS - thEnd) % PI2) + PI2) % PI2) / TURN;   // g at the pass
    let tpd = 12, g = null, tp = 0;
    for (let it = 0; it < 8; it++) {
      g = new Float64Array(NI + 1); let a = 0;
      for (let i = 1; i <= NI; i++) { const t = (i - 0.5) * 0.001; a += S5((t - O0) / RMP) * S5((O1 - t) / RMP) * (1 - DIP * wD(t, tpd)); g[i] = a; }
      for (let i = 1; i <= NI; i++) g[i] /= a;
      let i = 0; while (i < NI && g[i] < want) i++; tp = i * 0.001; if (Math.abs(tp - tpd) < 0.002) break; tpd = tp;
    }
    return { at: (t) => (t <= 0 ? 0 : t >= O1 ? 1 : g[Math.floor(t * 1000)] + (g[Math.min(NI, Math.floor(t * 1000) + 1)] - g[Math.floor(t * 1000)]) * (t * 1000 - Math.floor(t * 1000))), tp };
  })();
  const TP = OG.tp;   // the camera leaves the circle for its line beside the track: ramps RI / RO, flat from TP - F0 to TP + F1
  const wPass = (t) => wP(t, TP);
  const qDir = (dx, dy, dz, out) => { const yaw = Math.atan2(-dx, -dz), pit = Math.asin(Math.max(-1, Math.min(1, dy / Math.hypot(dx, dy, dz)))); return out.setFromEuler(_ee.set(pit, yaw, 0, 'YXZ')); };
  const orbit = (t, o) => {
    const th = thEnd + TURN * (1 - OG.at(t)), w = wPass(t), yOrb = 74 - 28 * S5((t - 2) / 12);
    const gx = ORB.cx + ORB.R * Math.sin(th), gz = ORB.cz + ORB.R * Math.cos(th);   // the point on the circle; the pass keeps its x but moves to the line beside the track, lower
    o.p.set(gx, lerp(yOrb, PASS.y, w), w > 0 ? lerp(gz, lineZ(gx), w) : gz);
    const bet = (35 + BETA * w) * D2R, Tx = -Math.cos(th), Tz = Math.sin(th), Ox = Math.sin(th), Oz = Math.cos(th), c = Math.cos(bet), s = Math.sin(bet);   // looking 35 deg outward of the direction of travel; towards the track (perpendicular) during the pass
    let dx = Tx * c + Ox * s, dz = Tz * c + Oz * s; const l = Math.hypot(dx, dz); dx /= l; dz /= l;
    const pit = (28 + (-10 - 28) * S5((t - 2.5) / 7.5) - PITCH_W * w) * D2R;
    qDir(dx * Math.cos(pit), Math.sin(pit), dz * Math.cos(pit), o.q); o.fov = 50; return o;
  };
  const S_ABEAM = (() => { const o = { p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 0 }; orbit(TP - PASS.loco, o); return nearVia(o.p.x, o.p.z).s; })();   // where the camera is along the track when the engine is abeam
  const Fa = { sleigh: mkF(), trailer: mkF(), pair: [mkF(), mkF()] };
  const OW = [16, 4, -10], OC = [0.9, 0.55, -2.2], RK = (globalThis.__OPV || {}).RK ?? 14;
  const fwd = new THREE.Vector3(), left = new THREE.Vector3(), E = new THREE.Vector3(), tgt = new THREE.Vector3(), cp = new THREE.Vector3();
  const rig = (t, o) => {
    const f = sleighAt(t, Fa).sleigh;
    _a.set(0, 0, 1).applyQuaternion(f.q); fwd.set(_a.x, 0, _a.z).normalize(); left.set(fwd.z, 0, -fwd.x);   // yaw-only frame: +x left, forward
    E.copy(EYE_LOCAL).applyQuaternion(f.q).add(f.p);
    const k = S5((t - SH - RK) / 5);
    o.p.copy(E).addScaledVector(left, lerp(OW[0], OC[0], k)).addScaledVector(Y_UP, lerp(OW[1], OC[1], k)).addScaledVector(fwd, lerp(OW[2], OC[2], k));
    tgt.copy(E).addScaledVector(fwd, lerp(2.5, 12, k)); tgt.y += lerp(-0.6, -1.2, k);
    cp.subVectors(tgt, o.p); qDir(cp.x, cp.y, cp.z, o.q);
    _qq.setFromAxisAngle(cp.normalize(), 0.3 * f.bank); o.q.premultiply(_qq);
    o.fov = lerp(50, 55, k); return o;
  };
  // the turn to face the house (90 deg) is spread over the last 9.2 s of the ride (13 deg/s peak) instead of the 1.8 s of the dismount
  const YA = 33.0 + SH, YB = 42.2 + SH, YR = 2.4;
  const yawOff = (t) => { const T0 = YA, T1 = YB, pk = 1 / (T1 - T0 - YR), I = (x) => x * x * x * x * (x * x - 3 * x + 2.5); let g; if (t <= T0) g = 0; else if (t >= T1) g = 1; else if (t < T0 + YR) g = pk * YR * I((t - T0) / YR); else if (t < T1 - YR) g = pk * YR * 0.5 + pk * (t - T0 - YR); else g = 1 - pk * YR * I((T1 - t) / YR); return g * (yaw1 - yaw0); };
  const PTAP = [[-0.6, 1], [-0.45, 2], [-0.3, 3], [-0.15, 4], [0, 5], [0.15, 4], [0.3, 3], [0.45, 2], [0.6, 1]];   // the view direction follows the sleigh's heading and pitch smoothed over ~0.3 s (the position stays exactly on the seat)
  const pov = (t, o) => {
    let y0 = null, yS = 0, pS = 0, ws = 0;
    for (const [dt, w] of PTAP) {
      const q = sleighAt(Math.min(DUR, Math.max(0, t + dt)), Fa).sleigh.q; _a.set(0, 0, 1).applyQuaternion(q); const yy = Math.atan2(-_a.x, -_a.z); if (y0 === null) y0 = yy;
      yS += w * (y0 + Math.atan2(Math.sin(yy - y0), Math.cos(yy - y0))); pS += w * Math.asin(_a.y); ws += w;
    }
    const f = sleighAt(t, Fa).sleigh; o.p.copy(EYE_LOCAL).applyQuaternion(f.q).add(f.p);
    const yaw = yS / ws, sp_ = pS / ws;
    const pit = 0.5 * sp_ - 9 * D2R + 0.6 * D2R * Math.sin(2 * Math.PI * 0.3 * t), yw = yaw + yawOff(t) + 0.5 * D2R * Math.sin(2 * Math.PI * 0.23 * t + 1);
    o.q.setFromEuler(_ee.set(pit, yw, 0, 'YXZ'));
    _b.set(0, 0, -1).applyQuaternion(o.q); _qq.setFromAxisAngle(_b, 0.4 * f.bank); o.q.premultiply(_qq);
    o.fov = 72; return o;
  };
  // dismount: eye path (arc length, smootherstep progress), yaw / pitch tables, fov 72 -> 62
  const d = pad.dir;
  const eyeSeat = new THREE.Vector3(pad.x, EYE_LOCAL.y, pad.z + d * EYE_LOCAL.z);
  const endEye = key === 'lane' ? new THREE.Vector3(OPENING_START.x, 1.55, OPENING_START.z) : new THREE.Vector3(pad.x - 1.9, 1.55, pad.z - 1.2);
  const dpts = key === 'lane' ? [eyeSeat, new THREE.Vector3(-28.25, 1.93, -2.6), new THREE.Vector3(-27.25, 1.6, -2.45), new THREE.Vector3(-26.4, 1.55, -2.35), endEye]
    : [eyeSeat, new THREE.Vector3(pad.x - 0.15, 1.93, pad.z + 0.1), new THREE.Vector3(pad.x - 1.1, 1.6, pad.z - 0.1), new THREE.Vector3(pad.x - 1.6, 1.55, pad.z - 0.6), endEye];
  const dcurve = new THREE.CatmullRomCurve3(dpts, false, 'centripetal'), DN = 2000, dcum = new Float64Array(DN + 1);
  { let pv = dcurve.getPoint(0); for (let i = 1; i <= DN; i++) { const p = dcurve.getPoint(i / DN); dcum[i] = dcum[i - 1] + p.distanceTo(pv); pv = p; } }
  const dL = dcum[DN], dAt = (s, out) => { let lo = 0, hi = DN; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (dcum[m] < s) lo = m; else hi = m; } const k = (s - dcum[lo]) / Math.max(1e-9, dcum[hi] - dcum[lo]); return dcurve.getPoint((lo + k) / DN, out); };
  const yaw0 = d > 0 ? Math.PI : 0, yaw1 = key === 'lane' ? 1.5 * Math.PI : TUT_END_YAW;
  const PK = [[42.2, -9], [43.0, -13], [43.8, -8], [44.4, -3], [45.0, 0]];   // sleigh time u
  const pitchAt = (t) => {   // C1 Hermite through the pitch keys (Catmull tangents, zero at both ends)
    if (t <= PK[0][0]) return PK[0][1] * D2R; if (t >= PK[4][0]) return PK[4][1] * D2R;
    let i = 0; while (t > PK[i + 1][0]) i++;
    const tg = (j) => (j === 0 || j === 4 ? 0 : (PK[j + 1][1] - PK[j - 1][1]) / (PK[j + 1][0] - PK[j - 1][0])), h = PK[i + 1][0] - PK[i][0], u = (t - PK[i][0]) / h, u2 = u * u, u3 = u2 * u;
    return ((2 * u3 - 3 * u2 + 1) * PK[i][1] + (u3 - 2 * u2 + u) * h * tg(i) + (-2 * u3 + 3 * u2) * PK[i + 1][1] + (u3 - u2) * h * tg(i + 1)) * D2R;
  };
  const dis = (T, o) => {   // dismount (the view already faces yaw1: see yawOff); T = opening time
    const t = T - SH, u = S5((t - 42.2) / 2.4); dAt(u * dL, o.p);
    o.p.y += 0.02 * Math.sin(2 * Math.PI * 1.8 * (t - 42.2)) * 4 * u * (1 - u) * smooth((t - 43.0) / 0.4);
    o.q.setFromEuler(_ee.set(pitchAt(t), yaw1, 0, 'YXZ')); o.fov = lerp(72, 62, S5((t - 42.2) / 2.0)); return o;
  };
  const mkP = () => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 0 }), A_ = mkP(), B_ = mkP();
  const mix = (o, a, b, w) => { o.p.lerpVectors(a.p, b.p, w); o.q.slerpQuaternions(a.q, b.q, w); o.fov = lerp(a.fov, b.fov, w); return o; };
  // chase: the camera is drawn from the circle's end onto the sleigh's seat during the straight flight (u BL0-BL1 blend, rig offsets close up RK..RK+5), merges into Santa
  // M0-M1 and rides the arc (15 deg/s) already attached
  const OPV = globalThis.__OPV || {}, BL0 = OPV.BL0 ?? 13, BL1 = OPV.BL1 ?? 27, M0 = OPV.M0 ?? 26, M1 = OPV.M1 ?? 30;
  function rawCam(t, o) {
    t = Math.max(0, Math.min(DUR, t)); const u = t - SH;   // u = sleigh time of v2
    if (u < BL0) return orbit(t, o);
    if (u < M1) {
      if (u < BL1) { orbit(t, A_); rig(t, B_); mix(o, A_, B_, S5((u - BL0) / (BL1 - BL0))); } else rig(t, o);
      if (u > M0) { const w = S5((u - M0) / (M1 - M0)); A_.p.copy(o.p); A_.q.copy(o.q); A_.fov = o.fov; pov(t, B_); mix(o, A_, B_, w); }
      return o;
    }
    if (u < 42.2) return pov(t, o);
    if (u < 44.4) { pov(t, A_); dis(t, B_); return mix(o, A_, B_, S5((u - 42.2) / 0.7)); }
    return dis(t, o);
  }
  // 120 Hz table, low-passed by a zero-phase Gaussian: wide for the free flight, 0 while attached, narrow in the dismount
  const HZ = 120, N = Math.round(DUR * HZ) + 1, W = 8, rawT = new Float64Array(N * W), tab = new Float32Array(N * W), o = mkP();
  for (let i = 0; i < N; i++) {
    rawCam(i / HZ, o); const b = i * W;
    if (i > 0 && o.q.x * rawT[b - 5] + o.q.y * rawT[b - 4] + o.q.z * rawT[b - 3] + o.q.w * rawT[b - 2] < 0) o.q.set(-o.q.x, -o.q.y, -o.q.z, -o.q.w);
    rawT[b] = o.p.x; rawT[b + 1] = o.p.y; rawT[b + 2] = o.p.z; rawT[b + 3] = o.q.x; rawT[b + 4] = o.q.y; rawT[b + 5] = o.q.z; rawT[b + 6] = o.q.w; rawT[b + 7] = o.fov;
  }
  const sigmaAt = (T) => { const t = T - SH; return Math.max(0.03, t <= M1 - 4 ? 0.25 : t < M1 ? 0.25 * (1 - S5((t - M1 + 4) / 4)) : 0.06 * S5((t - 42.2) / 0.3) * (1 - S5((t - 44.2) / 0.2))); };   // 0.03 s even while attached: removes sub-mm steps of the path table (1 mm of lag at the seat)
  const acc = new Float64Array(W);
  for (let i = 0; i < N; i++) {
    const sg = sigmaAt(i / HZ) * HZ, b = i * W;
    if (sg < 0.01) { for (let k = 0; k < W; k++) tab[b + k] = rawT[b + k]; continue; }
    const rad = Math.ceil(3 * sg); let ws = 0; acc.fill(0);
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
  return { key, pad, poseAt, sleighAt, gaitOf, tTD, path, speed: sp, endEye, endYaw: yaw1, rawCam, parts: { orbit, rig, pov, dis }, tp: TP, trainS: (t) => trainSAt(t, TP, S_ABEAM) };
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
      o.sleighOn = t >= 17 + SH;
      if (o.sleighOn) {
        P.sleighAt(t, F); sleigh.setFrames(F);
        const gr = P.gaitOf(t, P.tTD.rear), gf = P.gaitOf(t, P.tTD.front);
        sleigh.setGait(t, gr.a, gf.a, Math.max(gr.g, gf.g)); sleigh.flush();
        sleigh.headWorld(hw); sleigh.headVisible(camera.position.distanceTo(hw) > 0.9);
      }
      overlay(t);
      o.hand = 0;
      const ramp = smooth((t - 3) / 1.5) * (1 - smooth((t - 24) / 7));
      o.exposure = 0.6 * ramp; o.lift = 0.35 * ramp;   // the town is lifted out of the dark while it is seen from high up
      post.uniforms.fade.value = Math.max(1 - smooth(t / 1.2), smooth((t - SH - 43.6) / 0.8));
    },
    update(dt) {
      if (!o.active) return;
      if (!o.paused) o.t += Math.min(dt, 0.1);
      const t = o.t; o.apply(t);
      if (o.reduced) post.uniforms.fade.value = 0;
      else {
        const once = (k, tt, fn) => { if (!o.snd[k] && t > tt) { o.snd[k] = true; try { fn(); } catch (e) { /* silent */ } } };
        once('bell', 1.2, () => A.openingBell(1)); once('hoof', o.prog.tTD.front, () => A.hooves()); once('scrape', o.prog.tTD.sleigh, () => A.scrape());
        once('s1', SH + 42.9, () => A.step('walk', 0.8)); once('s2', SH + 43.6, () => A.step('walk', 0.8)); once('whistle', o.prog.tp - PASS.loco - 1.2, () => A.whistle());
        once('train', o.prog.tp - PASS.loco - 2.6, () => A.trainPass(9.5, 2.6));   // the express's rumble, peaking as the engine draws abeam
        try { A.windLevel(t < 27 ? 0.05 + 0.02 * smooth((t - 4.5) / 22.5) : t < 41 ? 0.07 + 0.05 * smooth((t - 27) / 14) : 0.12 - 0.06 * smooth((t - 44) / 5), 0.5); } catch (e) { /* silent */ }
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
    // info card 8.0-14.5 s (the English line lags 0.4 s)
    const ia = smooth((t - 8) / 1.2) * (1 - smooth((t - 13.3) / 1.2)), ie = smooth((t - 8.4) / 1.2) * (1 - smooth((t - 13.3) / 1.2)), k = 1 - smooth((t - 8) / 1.2);
    info.style.opacity = ia; info.style.transform = `translate3d(0,${(10 * k).toFixed(2)}px,0)`; info1.style.letterSpacing = `${(0.2 + 0.08 * k).toFixed(3)}em`; info2.style.letterSpacing = `${(0.16 + 0.08 * k).toFixed(3)}em`; info3.style.opacity = ia > 0.001 ? ie / ia : 0;
    hint.style.opacity = t > 48 ? 1 - smooth((t - 48) / 0.6) : 1;
  }
  return o;
}
