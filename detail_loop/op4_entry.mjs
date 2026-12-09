// Opening v4: where is the sleigh in the camera's view while it comes in (design 6: out of frame at the entry)? usage: node detail_loop/op4_entry.mjs [lane|tut]
import * as THREE from 'three';
const stub = () => new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : k === Symbol.toPrimitive ? () => 0 : stub()), apply: () => stub(), set: () => true }); globalThis.document = stub(); globalThis.window = globalThis; globalThis.localStorage = stub(); globalThis.matchMedia = () => ({ matches: false, addEventListener() {} }); globalThis.addEventListener = () => {};
const M = await import('../src/opening.js'); const key = process.argv[2] || 'lane', P = M._buildProgram(key);
const pose = { p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 0 }, F = { sleigh: { p: new THREE.Vector3(), q: new THREE.Quaternion(), bank: 0 }, trailer: { p: new THREE.Vector3(), q: new THREE.Quaternion(), bank: 0 }, pair: [{ p: new THREE.Vector3(), q: new THREE.Quaternion(), bank: 0 }, { p: new THREE.Vector3(), q: new THREE.Quaternion(), bank: 0 }] };
const R2D = 180 / Math.PI, fw = new THREE.Vector3(), d = new THREE.Vector3(); let first = null;
for (let t = P.tSleighOn; t <= P.tJoin + 0.01; t += 0.5) {
  P.poseAt(t, pose); fw.set(0, 0, -1).applyQuaternion(pose.q); P.sleighAt(t, F);
  const ang = (p) => d.copy(p).sub(pose.p).angleTo(fw) * R2D;   // angle off the view axis (3D)
  const aS = Math.min(ang(F.sleigh.p), ang(F.pair[1].p), ang(F.trailer.p)), hf = 2 * Math.atan(Math.tan(pose.fov * Math.PI / 360) * 16 / 9) * R2D / 2;
  console.log(t.toFixed(1), 'sleigh off-axis', aS.toFixed(1), 'deg (half-diagonal-ish limit: h-fov/2', hf.toFixed(1) + ')', 'dist', F.sleigh.p.distanceTo(pose.p).toFixed(1), 'gap', (P.sSl(t) - P.sCam(t)).toFixed(1));
}
