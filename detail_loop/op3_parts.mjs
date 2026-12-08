// per-part view rate of the camera pieces (orbit / rig / pov) for tuning: node detail_loop/op3_parts.mjs [lane|tut]
import * as THREE from 'three';
const stub = () => new Proxy(function () {}, { get: (t, k) => (k === 'then' ? undefined : k === Symbol.toPrimitive ? () => 0 : stub()), apply: () => stub(), set: () => true }); globalThis.document = stub(); globalThis.window = globalThis; globalThis.localStorage = stub(); globalThis.matchMedia = () => ({ matches: false, addEventListener() {} }); globalThis.addEventListener = () => {};
const M = await import('../src/opening.js'); const P = M._buildProgram(process.argv[2] || 'lane');
const o = { p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 0 }, f = new THREE.Vector3(), prev = {};
for (let t = 14; t <= 48; t += 0.5) {
  const row = [t.toFixed(1)];
  for (const k of ['orbit', 'rig', 'pov']) { const fn = P.parts[k]; fn(t, o); const fw = f.set(0, 0, -1).applyQuaternion(o.q).clone(); fn(t + 1 / 60, o); const f2 = f.set(0, 0, -1).applyQuaternion(o.q).clone(); row.push(k + ' ' + (fw.angleTo(f2) * 60 * 57.2958).toFixed(1)); }
  console.log(row.join('  '));
}
