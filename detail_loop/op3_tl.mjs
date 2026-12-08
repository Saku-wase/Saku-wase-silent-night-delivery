import * as THREE from 'three';
const stub = () => new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : k === Symbol.toPrimitive ? () => 0 : stub()), apply: () => stub(), set: () => true }); globalThis.document = stub(); globalThis.window = globalThis; globalThis.localStorage = stub(); globalThis.matchMedia = () => ({ matches: false, addEventListener() {} }); globalThis.addEventListener = () => {};
if (process.env.OPV) globalThis.__OPV = JSON.parse(process.env.OPV);
const M = await import('../src/opening.js');
const key = process.argv[2] || 'lane'; const P = M._buildProgram(key); const MODE = process.argv[3] || 'win';
const pose = { p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 0 }, f = new THREE.Vector3();
const D = M.DUR, HZ = 60, dt = 1 / HZ, N = Math.round(D * HZ); const A = [], F = [];
for (let i = 0; i <= N; i++) { P.poseAt(i / HZ, pose); A.push(pose.p.clone()); F.push(f.set(0, 0, -1).applyQuaternion(pose.q).clone()); }
const w = [0], v = [0], ac = [0, 0], al = [0, 0], jk = [0, 0, 0];
for (let i = 1; i <= N; i++) { w.push(F[i].angleTo(F[i - 1]) / dt * 57.2958); v.push(A[i].distanceTo(A[i - 1]) / dt); }
const av = []; for (let i = 2; i <= N; i++) { av[i] = A[i].clone().sub(A[i - 1]).sub(A[i - 1].clone().sub(A[i - 2])).multiplyScalar(1 / dt / dt); ac[i] = av[i].length(); }
for (let i = 2; i <= N; i++) al[i] = Math.abs(w[i] - w[i - 1]) / dt;
for (let i = 3; i <= N; i++) jk[i] = av[i].clone().sub(av[i - 1]).length() / dt;
const mx = (arr, a = 0, b = D) => { let m = 0, at = 0; for (let i = 0; i <= N; i++) { const t = i / HZ; if (t >= a && t <= b && (arr[i] || 0) > m) { m = arr[i]; at = t; } } return [+m.toFixed(1), +at.toFixed(2)]; };
if (MODE === 'win') { for (let t = 0; t < D; t += 1) console.log(t.toFixed(0), 'w', mx(w, t, t + 1)[0], 'acc', mx(ac, t, t + 1)[0], 'al', mx(al, t, t + 1)[0], 'v', mx(v, t, t + 1)[0], 'pos', A[Math.round(t * HZ)].toArray().map(x => x.toFixed(0)).join(',')); }
console.log(JSON.stringify({ key, tp: +P.tp.toFixed(2), wMax: mx(w), accMax: mx(ac), alMax: mx(al), jerkMax: mx(jk), vMax: mx(v) }));
if (MODE === 'jk') { for (let i = 0; i <= N; i++) { const t = i / HZ; if (t >= +process.argv[4] && t <= +process.argv[5]) console.log(t.toFixed(3), 'acc', (ac[i] || 0).toFixed(1), 'jerk', (jk[i] || 0).toFixed(0), 'w', w[i].toFixed(1), 'pos', A[i].toArray().map(x => x.toFixed(2)).join(',')); } }
