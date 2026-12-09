// Loads the modelled props (Sketchfab picks + our Blender models) and puts them where the
// placeholder primitives were. Collisions and line-of-sight keep using the simple boxes.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { FL2, CEIL } from './level.js';
const nf = FL2;
const CY2 = FL2 + CEIL;

const BASE = './models/';
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);

// front: the direction the model's front faces in its own file (+z or +x)
// face: the direction it should face in the house; fit: 'h' height, 'w' width (x after turning), 'd' depth
const PLACE = {
  sofa: { front: '+x', face: '-z', fit: ['w', 1.95], at: [1.75, 0, 4.45], cast: true },
  armchair: { front: '+z', face: '+z', fit: ['h', 1.08], at: [1.0, 0, 0.72], cast: true },
  fireplace: { front: '+z', face: '+x', fit: ['w', 1.95], at: [null, 0, 2.6], back: ['x', 0.24], cast: true },
  tree: { front: '+z', face: '+z', fit: ['w', 1.4], at: [3.15, 0, 0.95], cast: true },
  clock: { front: '+z', face: '-z', fit: ['h', 2.15], at: [3.85, 0, null], back: ['z', 10.95] },
  wardrobe: { front: '+z', face: '-x', fit: ['h', 2.05], at: [null, FL2, 1.4], back: ['x', 4.18] },
  bed: { front: '-z', face: '+x', fit: ['d', 1.95], at: [3.12, FL2, 4.78] },
  range: { file: 'kitchenrange', front: '+z', face: '-z', fit: ['w', 1.2], at: [7.9, 0, null], back: ['z', 10.95] },
  rockinghorse: { front: '+x', face: '+z', fit: ['d', 0.95], at: [1.0, FL2, 1.0] },
  // ---- WP-D detail props (tools/blender_detail.py). file: GLB name; clones: extra [x,y,z] copies
  diningtable: { front: '+z', face: '+z', fit: ['d', 2.5], at: [8.9, 0, 2.9] },
  kitchentable: { front: '+z', face: '+z', fit: ['w', 1.4], at: [8.0, 0, 8.0] },
  pantry: { file: 'dresser', front: '+z', face: '+z', fit: ['h', 2.1], at: [7.15, 0, null], back: ['z', 5.6] },
  sideboard: { front: '+z', face: '-x', fit: ['w', 1.8], at: [null, 0, 3.4], back: ['x', 10.95] },
  bookcases: { file: 'bookcase', front: '+z', face: '+x', fit: ['h', 2.2], at: [null, 0, 6.6], back: ['x', 0], clones: [[null, 0, 7.9], [null, 0, 9.2]] },
  desk: { front: '+z', face: '+z', fit: ['w', 1.4], at: [2.4, 0, 8.6] },
  toychest: { front: '+z', face: '-z', fit: ['w', 1.0], at: [1.4, nf, null], back: ['z', 10.9] },
  bath: { front: '+z', face: '+z', fit: ['d', 1.62], at: [7.4, nf, 7.0] },
  linen: { front: '+z', face: '-z', fit: ['h', 1.9], at: [7.6, nf, null], back: ['z', 10.95] },
  hallstand: { front: '+z', face: '+x', fit: ['h', 1.95], at: [null, 0, 1.0], back: ['x', 4.375] },
  nightstand: { front: '+z', face: '-x', fit: ['h', 0.86], at: [3.5, nf, 3.0] },
  dollchair: { front: '+z', face: '-z', fit: ['h', 1.05], at: [2.9, nf, 10.0] },
  nurseryfire: { file: 'smallgrate', front: '+z', face: '+x', fit: ['w', 1.5], at: [null, nf, 2.6], back: ['x', 0.4] },
  diningfire: { file: 'smallgrate', front: '+z', face: '-x', fit: ['w', 1.5], at: [null, 0, 1.0], back: ['x', 10.6] },
  // ---- R2 gas fittings, mantel dressing, story props (no placeholder to hide)
  gasbracket: { front: '-z', face: '-z', fit: ['h', 0.4], at: [9.6, 1.6, null], back: ['z', 10.95], clones: [[2.1, 1.6, null], [2.0, nf + 1.6, null]] },
  gasolier: { front: '+z', face: '+z', fit: ['h', 0.72], at: [1.8, CEIL - 0.74, 2.6], clones: [[8.9, CEIL - 0.74, 2.9], [5.4, CEIL - 0.74, 1.6], [5.5, CY2 - 0.74, 0.8]] },
  mantelclock: { front: '+z', face: '+x', fit: ['h', 0.3], at: [0.55, 1.215, 2.6] },
  fireirons: { front: '+z', face: '+x', fit: ['h', 0.5], at: [0.8, 0, 1.55], clones: [[0.9, nf, 1.55], [10.2, 0, 1.9]] },
  coalscuttle: { front: '+z', face: '+x', fit: ['h', 0.42], at: [0.8, 0, 3.6], clones: [[0.9, nf, 3.6], [10.25, 0, 2.2]] },
  basket: { front: '+z', face: '+z', fit: ['w', 0.5], at: [3.0, 0, 2.2] },
  frame_l: { front: '+z', face: '+x', fit: ['h', 0.7], at: [null, 1.55, 3.9], back: ['x', 0.01], clones: [[null, 1.55, 1.5]] },
  frame_s: { front: '+z', face: '-z', fit: ['h', 0.36], at: [2.4, 1.6, null], back: ['z', 5.14] },
};
const dirAngle = { '+z': 0, '+x': Math.PI / 2, '-z': Math.PI, '-x': -Math.PI / 2 };

let portrait = null;
function prep(root, spec = {}) {
  root.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = spec.cast === true; o.receiveShadow = true;
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    ms.forEach(m => { if (m.name === 'portrait' && portrait) { const t = typeof portrait === 'function' ? portrait(o.id % 5) : portrait; if (t) { m.map = t; m.color.set(0xffffff); m.needsUpdate = true; } }
      if (m.map) m.map.anisotropy = 4; if ('envMapIntensity' in m) m.envMapIntensity = 0.6; });
  });
  return root;
}

// collapse a static, placed prop into one mesh per material (fewer draw and shadow calls)
function mergeStatic(g) {
  g.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
  const by = new Map(); let n = 0;
  const keep = [];
  g.traverse(o => { if (o.isMesh && (o.isSkinnedMesh || o.isInstancedMesh || Array.isArray(o.material) || o.morphTargetInfluences)) keep.push(o); });
  g.traverse(o => { if (o.isMesh && !keep.includes(o)) { n++; const k = o.material.uuid; if (!by.has(k)) by.set(k, { m: o.material, cast: o.castShadow, gs: [] });
    const geo = o.geometry.clone();
    for (const a of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'uv1'].includes(a) && !(a === 'color' && o.material.vertexColors)) geo.deleteAttribute(a);
    if (o.material.vertexColors && !geo.attributes.color) geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3));
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!geo.attributes.uv1) geo.setAttribute('uv1', geo.attributes.uv);
    const flat = geo.index ? geo.toNonIndexed() : geo;
    for (const a of o.material.vertexColors ? ['position', 'normal', 'uv', 'uv1', 'color'] : ['position', 'normal', 'uv', 'uv1']) { const at = flat.attributes[a], sz = at.itemSize, arr = new Float32Array(at.count * sz);
      for (let i = 0; i < at.count; i++) for (let c = 0; c < sz; c++) arr[i * sz + c] = c === 0 ? at.getX(i) : c === 1 ? at.getY(i) : c === 2 ? at.getZ(i) : at.getW(i);
      flat.setAttribute(a, new THREE.BufferAttribute(arr, sz)); }
    flat.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    by.get(k).gs.push(flat); } });
  if (n < 4) return g;
  const out = new THREE.Group(); out.position.copy(g.position); out.quaternion.copy(g.quaternion); out.scale.copy(g.scale);
  for (const o of keep) { o.updateMatrixWorld(true); const mw = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld); o.removeFromParent(); mw.decompose(o.position, o.quaternion, o.scale); out.add(o); }
  for (const { m, cast, gs } of by.values()) { const merged = mergeGeometries(gs, false); if (!merged) { console.warn('mergeStatic failed'); return g; } const mesh = new THREE.Mesh(merged, m); mesh.castShadow = cast; mesh.receiveShadow = true; out.add(mesh); }
  return out;
}

function place(root, spec) {
  const g = new THREE.Group(); g.add(root);
  root.rotation.y = dirAngle[spec.face] - dirAngle[spec.front];
  g.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3());
  const [axis, target] = spec.fit;
  // w = across the way it faces, d = along the way it faces, h = height
  const alongZ = spec.face === '+z' || spec.face === '-z';
  const cur = axis === 'h' ? size.y : axis === 'w' ? (alongZ ? size.x : size.z) : (alongZ ? size.z : size.x);
  root.scale.multiplyScalar(target / cur);
  g.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(root); const c = box.getCenter(new THREE.Vector3());
  // centre on x/z, stand on the floor
  root.position.set(-c.x, -box.min.y, -c.z);
  g.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(root); size = box.getSize(new THREE.Vector3());
  const [ax, ay, az] = spec.at;
  let x = ax ?? 0, z = az ?? 0;
  if (spec.back) {
    const [bAxis, wall] = spec.back;
    if (bAxis === 'x') x = wall + (spec.face === '+x' ? size.x / 2 : -size.x / 2);
    else z = wall + (spec.face === '+z' ? size.z / 2 : -size.z / 2);
  }
  g.position.set(x, ay, z);
  return g;
}

// .glb normally; some hosts only serve text, so a base64 .json copy is tried as a fallback
async function fetchModel(n) {
  try { const r = await fetch(BASE + n + '.glb'); if (r.ok && !(r.headers.get('content-type') || '').includes('text/html')) return await r.arrayBuffer(); } catch (e) { /* fall through */ }
  const j = await (await fetch(BASE + n + '.json')).json();
  const bin = atob(j.glb), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return buf.buffer;
}

function fanTex() {   // soft radial falloff for the hearth glow
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}
// linen wrinkles: long soft creases + weave noise as a tangent-space normal map
let foldN = null;
function foldNormal() {
  if (foldN) return foldN;
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), id = g.createImageData(S, S), h = new Float32Array(S * S);
  const ph = [0.7, 2.1, 4.3, 5.2];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S * 6.2832, v = y / S * 6.2832;
    h[y * S + x] = Math.sin(u * 3 + Math.sin(v * 2 + ph[0]) * 1.4) * 0.6 + Math.sin(u * 7 + v * 1 + ph[1]) * 0.25 + Math.sin(v * 5 + Math.sin(u * 3) + ph[2]) * 0.25 + (Math.sin(x * 2.1) * Math.sin(y * 2.3)) * 0.05; }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const dx = h[y * S + (x + 1) % S] - h[y * S + (x + S - 1) % S], dy = h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x];
    const nx = -dx * 4.5, ny = -dy * 4.5, l = Math.hypot(nx, ny, 1), o = (y * S + x) * 4; id.data[o] = (nx / l * 0.5 + 0.5) * 255; id.data[o + 1] = (ny / l * 0.5 + 0.5) * 255; id.data[o + 2] = (1 / l * 0.5 + 0.5) * 255; id.data[o + 3] = 255; }
  g.putImageData(id, 0, 0); foldN = new THREE.CanvasTexture(c); foldN.wrapS = foldN.wrapT = THREE.RepeatWrapping; return foldN;
}
// real folds for the dining cloth's skirt: the normal map alone read as mild, so the hanging part
// of the damask mesh is pushed in and out along its sides (two sine wavelengths, max 2.4 cm,
// growing with the hang). Existing vertices only: no new triangles, no new draw calls.
function clothFolds(g) {
  g.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
  const v = new THREE.Vector3();
  g.traverse(o => {
    if (!o.isMesh || !o.material || o.material.name !== 'damask') return;
    const toG = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);   // mesh local -> placed-group space (metres)
    const toL = new THREE.Matrix4().copy(toG).invert();
    const geo = o.geometry.clone(), pos = geo.attributes.position, n = pos.count;
    const pts = new Float32Array(n * 3); let top = -Infinity, bot = Infinity;
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(toG); pts[i * 3] = v.x; pts[i * 3 + 1] = v.y; pts[i * 3 + 2] = v.z; if (v.y > top) top = v.y; if (v.y < bot) bot = v.y; }
    // centre and half extents of the flat top, so each vertex knows which side it hangs from
    let cx = 0, cz = 0, hx = 0, hz = 0, m = 0;
    for (let i = 0; i < n; i++) if (pts[i * 3 + 1] > top - 0.02) { cx += pts[i * 3]; cz += pts[i * 3 + 2]; m++; }
    if (!m) return;
    cx /= m; cz /= m;
    for (let i = 0; i < n; i++) if (pts[i * 3 + 1] > top - 0.02) { hx = Math.max(hx, Math.abs(pts[i * 3] - cx)); hz = Math.max(hz, Math.abs(pts[i * 3 + 2] - cz)); }
    const edge = top - 0.055, depth = Math.max(0.05, edge - bot);
    const wave = t => Math.sin(t * (Math.PI * 2 / 0.37)) * 0.65 + Math.sin(t * (Math.PI * 2 / 0.22) + 1.7) * 0.35;
    for (let i = 0; i < n; i++) {
      const x = pts[i * 3], y = pts[i * 3 + 1], z = pts[i * 3 + 2];
      if (y >= edge) continue;
      const t = Math.min(1, (edge - y) / depth), amp = 0.024 * Math.min(1, t * 2.2) * (0.3 + 0.7 * t);   // folds deepen as the cloth hangs
      const nx = (x - cx) / (hx || 1), nz = (z - cz) / (hz || 1);
      const ax = Math.pow(Math.abs(nx), 3), az = Math.pow(Math.abs(nz), 3), sum = ax + az || 1;   // blend at the corners, so they gather diagonally
      v.set(x + Math.sign(nx) * (ax / sum) * wave(z - cz) * amp, y, z + Math.sign(nz) * (az / sum) * wave(x - cx) * amp).applyMatrix4(toL);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    o.geometry = geo;
  });
}
// R4 per-model repairs, applied to the placed group before it is merged
function fixup(n, g, scene, level) {
  if (n === 'diningtable') {   // linen was blown out by the candles: darker, rougher cloth so the folds read
    clothFolds(g);
    g.traverse(o => { if (o.isMesh && o.material && o.material.name === 'damask') { o.material = o.material.clone(); o.material.color.setScalar(0.6); o.material.roughness = 1; o.material.normalMap = foldNormal(); o.material.normalScale = new THREE.Vector2(4.4, 4.4); o.material.needsUpdate = true; } });
  } else if (n === 'sideboard') {   // 'knob' is a big oval boss that reads as a slab; hide it and the pale mirror slab (material colour ~ 0x6a7a82)
    const kill = [];
    g.traverse(o => { if (o.isMesh && (o.name === 'mirror' || o.name === 'knob' || (!Array.isArray(o.material) && o.material.color && Math.abs(o.material.color.getHex() - 0x6a7a82) < 0x101010))) kill.push(o); });
    kill.forEach(o => o.removeFromParent());
  } else if (n === 'nurseryfire' || n === 'diningfire') {   // white palette frame becomes grey marble
    g.traverse(o => { if (o.isMesh && o.material.name === 'PaletteMaterial001') { o.material = o.material.clone(); o.material.color.set(n === 'diningfire' ? 0x403d3a : 0x9a948a); const mm = level.M && level.M.marble; if (mm && mm.map) o.material.map = mm.map; } });
  } else if (n === 'range') {   // blackleaded back plate, ember plane, light moved in front of the firebox
    g.updateMatrixWorld(true);
    const all = new THREE.Box3().setFromObject(g), tmp = new THREE.Box3();
    g.traverse(o => { if (o.isMesh && (o.name === 'back' || tmp.setFromObject(o).min.y > 1.0)) {
      o.material = o.material.clone(); o.material.color.set(0x3a3631); o.material.map = null; o.material.vertexColors = true; o.material.needsUpdate = true;
      o.updateWorldMatrix(true, false); const gp = o.geometry.attributes.position, ca = new Float32Array(gp.count * 3), v = new THREE.Vector3();
      for (let k = 0; k < gp.count; k++) { v.fromBufferAttribute(gp, k).applyMatrix4(o.matrixWorld); const t = Math.min(1, Math.max(0, (v.y - all.min.y - 0.3 * (all.max.y - all.min.y)) / (0.7 * (all.max.y - all.min.y)))); ca.fill(0.7 + 0.3 * t, k * 3, k * 3 + 3); }
      o.geometry = o.geometry.clone(); o.geometry.setAttribute('color', new THREE.BufferAttribute(ca, 3));
    } });
    const h = all.max.y - all.min.y;
    const em = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.16), new THREE.MeshBasicMaterial({ color: 0xff5a18 }));
    em.rotation.y = Math.PI; em.position.set(7.9, 0.3 * h, all.min.z - 0.004); scene.add(em);
    { const barM = new THREE.MeshLambertMaterial({ color: 0x141210 }); for (let b = 1; b <= 5; b++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.17, 0.014), barM); bar.position.set(7.9 - 0.17 + b * (0.34 / 6), 0.3 * h, all.min.z - 0.012); scene.add(bar); } }   // grate bars across the firebox
    if (level.lights && level.lights.kitchen) { const kl = level.lights.kitchen; kl.position.set(7.9, 0.5, all.min.z - 0.15); kl.distance = 6; kl.intensity = 2.0; }
    const fan = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), new THREE.MeshBasicMaterial({ color: 0x5a2a10, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, map: fanTex() }));
    fan.rotation.x = -Math.PI / 2; fan.position.set(7.9, 0.012, all.min.z - 0.45); fan.renderOrder = 2; scene.add(fan);
  }
  return g;
}

export async function loadProps(scene, level, onProgress) {
  portrait = level.portraitTex || null;
  const names = Object.keys(PLACE);
  const results = {};
  const files = [...new Set(names.map(n => PLACE[n].file || n))];
  const all = files.concat(['chair', 'emily', 'santa']); let got = 0;
  await Promise.all(all.map(async n => {
    try { results[n] = await loader.parseAsync(await fetchModel(n), BASE); }
    catch (e) { console.warn('model failed', n, e); }
    onProgress && onProgress(n, ++got, all.length);
  }));
  for (const n of names) {
    const gltf = results[PLACE[n].file || n]; if (!gltf) continue;
    scene.add(mergeStatic(fixup(n, place(prep(gltf.scene, PLACE[n]), PLACE[n]), scene, level)));
    for (const c of PLACE[n].clones || []) scene.add(mergeStatic(fixup(n, place(prep(gltf.scene.clone(true), PLACE[n]), { ...PLACE[n], at: c }), scene, level)));
    (level.props[n] || []).forEach(m => { m.visible = false; });
  }
  // six dining chairs round the table, facing it
  if (results.chair) {
    for (let k = 0; k < 3; k++) for (const side of [-1, 1]) {
      const r = prep(results.chair.scene.clone(true));
      scene.add(mergeStatic(place(r, { front: '+x', face: side < 0 ? '+x' : '-x', fit: ['h', 1.02], at: [8.9 + side * 0.82, 0, 2.0 + k * 0.9] })));
    }
    (level.props.chairs || []).forEach(m => { m.visible = false; });
  }
  return results;
}
