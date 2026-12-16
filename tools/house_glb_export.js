// Browser module (served by the Vite dev server; used by detail_loop/house_measure.cjs): the display data of stage/house.blend, made with the GAME'S OWN placement (models.js place / prep).
// Per kind: the model fitted, turned and standing on the floor at the origin (what the game puts in its placed group), exported as an uncompressed GLB (Blender 4.5 cannot read the meshopt-compressed
// files of public/models), its size, and the resolved group position of every legacy item (the wall snap `back` applied).
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { place, prep, loadGlb } from '../src/models.js';
import { LEGACY_FUR } from '../src/houserules.js';

const spec = (it, at, back) => ({ front: it.front, face: it.face, fit: it.fit, at, ...(back && it.back ? { back: it.back } : {}), ...(it.cast ? { cast: true } : {}) });
const b64 = (buf) => { const u8 = new Uint8Array(buf); let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };

export async function run() {
  const out = { kinds: {}, resolved: {} };
  const files = {};
  for (const it of LEGACY_FUR) if (it.model && !files[it.model]) files[it.model] = await loadGlb(it.model);
  const seen = new Set();
  for (const it of LEGACY_FUR) {
    if (!it.model) continue;
    // resolved placement of this instance (the real spec)
    const g = place(prep(files[it.model].scene.clone(true), spec(it, [it.x, it.y, it.z], true)), spec(it, [it.x, it.y, it.z], true));
    out.resolved[it.id] = [g.position.x, g.position.y, g.position.z];
    if (seen.has(it.kind)) continue; seen.add(it.kind);
    // the kind at the origin, no wall snap, flat colours only (no textures: the file stays small)
    const o = place(prep(files[it.model].scene.clone(true), spec(it, [0, 0, 0], false)), spec(it, [0, 0, 0], false));
    o.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(o), size = box.getSize(new THREE.Vector3());
    o.traverse(m => {
      if (!m.isMesh) return;
      const mat = Array.isArray(m.material) ? m.material[0] : m.material;
      m.material = new THREE.MeshStandardMaterial({ color: mat.color ? mat.color.clone() : new THREE.Color(0x888888), roughness: mat.roughness ?? 0.8, metalness: mat.metalness ?? 0, vertexColors: !!mat.vertexColors, name: mat.name || 'mat' });
      m.geometry = m.geometry.clone(); m.geometry.deleteAttribute('uv'); if (m.geometry.attributes.uv1) m.geometry.deleteAttribute('uv1');
      m.name = it.kind + '.' + (m.name || 'part');
    });
    const glb = await new Promise((res, rej) => new GLTFExporter().parse(o, res, rej, { binary: true, onlyVisible: false }));
    out.kinds[it.kind] = { model: it.model, front: it.front, face: it.face, fit: it.fit, size: size.toArray(), glb: b64(glb) };
  }
  return out;
}
