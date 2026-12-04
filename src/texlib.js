// Texture library for the "no flat colours" pass: one shared, tintable detail map per material class (src/texclass.js), applied to every
// flat-coloured mesh after the world is built (texturize), with metric UVs written on the existing (merged / instanced) geometry.
//  - albedo only, sRGB, RepeatWrapping, anisotropy <= 4; 256-512 px detail maps from public/textures (about 0.7 MB in all)
//  - 'detail' maps are mean-normalised grey: the old flat colour is restored as material.color = colour / mean, so brightness and mood are unchanged
//  - vertex-coloured materials (the market / alley kit, NPCs) use one atlas + a small shader hook; a per-vertex class comes from the vertex colour
//  - nothing is split or added: draw calls and light count are untouched; the extra program variants (map / atlas) are created before the prewarm
import * as THREE from 'three';
import { CLASSES, ATLAS, classify } from './texclass.js';

const BASE = './textures/';
const loader = new THREE.TextureLoader();
const cache = new Map(), pending = [];
function load(file) {
  if (cache.has(file)) return cache.get(file);
  const t = new THREE.Texture();   // filled when the image arrives (the program key does not depend on loading, so variants exist at prewarm)
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  pending.push(new Promise((res) => loader.load(BASE + file, (im) => { t.image = im.image; t.needsUpdate = true; res(); }, undefined, () => res())));
  cache.set(file, t); return t;
}
export const texReady = () => Promise.all(pending);

// one shared normal map per class, derived from the class's own grey detail map once its image arrives (no extra download)
const ncache = new Map();
function normalTex(cls) {
  if (ncache.has(cls)) return ncache.get(cls);
  const t = new THREE.Texture(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  pending.push(new Promise((res) => loader.load(BASE + cls + '.jpg', (im) => {
    try {
      const w = im.image.width, h = im.image.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.drawImage(im.image, 0, 0);
      const src = g.getImageData(0, 0, w, h).data, ht = new Float32Array(w * h), out = g.createImageData(w, h), K = 2.2;
      for (let i = 0; i < w * h; i++) ht[i] = (src[i * 4] * 0.3 + src[i * 4 + 1] * 0.59 + src[i * 4 + 2] * 0.11) / 255;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const dx = (ht[y * w + (x + 1) % w] - ht[y * w + (x + w - 1) % w]) * K, dy = (ht[((y + 1) % h) * w + x] - ht[((y + h - 1) % h) * w + x]) * K, l = Math.hypot(dx, dy, 1), o = (y * w + x) * 4;
        out.data[o] = (-dx / l * 0.5 + 0.5) * 255; out.data[o + 1] = (dy / l * 0.5 + 0.5) * 255; out.data[o + 2] = (1 / l * 0.5 + 0.5) * 255; out.data[o + 3] = 255;
      }
      g.putImageData(out, 0, 0); t.image = cv; t.needsUpdate = true;
    } catch (e) { /* flat look */ }
    res();
  }, undefined, () => res())));
  ncache.set(cls, t); return t;
}

const toLin = (s) => (s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4));
const meanLin = (cls) => toLin(CLASSES[cls].mean);
const tex = (cls) => load(cls + '.jpg');
let atlasTex = null;
const atlas = () => atlasTex || (atlasTex = load('atlas.jpg'));
const ATLAS_FALLBACK = { lace: 'porcelain', tartan: 'wool', canvas: 'hessian', wicker: 'wicker' };
const _c = new THREE.Color();

// ---- which flat materials are intentional (returned reason, '' = must be textured) ----
export function exclusion(o, m) {
  if (!m || m.map) return 'has map';
  if (m.visible === false) return 'invisible hit box / hidden helper';
  if (m.isShaderMaterial || m.isRawShaderMaterial || m.isPointsMaterial || m.isSpriteMaterial) return 'shader / particles (smoke, reflector)';
  if (m.isMeshBasicMaterial) return 'unlit basic: glow, flame, bulb, glass, sky, silhouette';
  if (m.blending === THREE.AdditiveBlending || (m.transparent && m.depthWrite === false)) return 'additive / see-through glow or glass';
  if (m.isMeshStandardMaterial && (m.roughness < 0.25 || m.alphaMap)) return 'glass / wet surface (puddle, gutter water, window)';
  if (m.emissive && m.emissive.getHex() !== 0 && m.emissive.getHex() === m.color.getHex()) return 'emissive glass (lamp tulip)';
  return '';
}

// metric box UVs on the geometry: the dominant normal axis picks the projection; `scale` = repeats per metre (object scale folded in)
function projectUV(geo, sx, sy, sz, uvScale) {
  const p = geo.attributes.position; if (!geo.attributes.normal) geo.computeVertexNormals();
  const n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); let u, v;
    if (az >= ax && az >= ay) { u = p.getX(i) * sx; v = p.getY(i) * sy; } else if (ax >= ay) { u = p.getZ(i) * sz; v = p.getY(i) * sy; } else { u = p.getX(i) * sx; v = p.getZ(i) * sz; }
    const s = typeof uvScale === 'function' ? uvScale(i) : uvScale; uv[i * 2] = u * s; uv[i * 2 + 1] = v * s;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

const _sz = new THREE.Vector3(), _ws = new THREE.Vector3(), _q = new THREE.Quaternion(), _p = new THREE.Vector3();
function hintOf(o) { let s = ''; for (let n = o, i = 0; n && i < 4; n = n.parent, i++) s += ' ' + (n.name || ''); return s.toLowerCase(); }

// atlas hook for vertex-coloured materials: per-vertex class cell + gain, fract() inside the cell with explicit gradients (no mip seams)
function atlasHook(m) {
  m.map = atlas(); m.userData.vcAtlas = true;
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aCell; varying vec3 vCell;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vCell = aCell;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCell;')
      .replace('#include <map_fragment>', `#ifdef USE_MAP
 vec2 cuv = fract(vMapUv); vec4 sd = textureGrad(map, vec2(vCell.x, 3.0 - vCell.y) * 0.25 + 0.0015 + cuv * 0.247, dFdx(vMapUv) * 0.25, dFdy(vMapUv) * 0.25);
 diffuseColor *= vec4(sd.rgb * vCell.z, sd.a);
#endif`);
  };
  m.customProgramCacheKey = () => 'vcatlas2';
}

// one flat material -> its textured self for class `cls` (in place, or a cached variant when the same material is shared by meshes of different classes)
function applyClass(m, cls) {
  const C = CLASSES[cls], ml = meanLin(cls);
  m.map = tex(cls);
  if (!m.isMeshBasicMaterial) { m.normalMap = normalTex(cls); m.normalScale = new THREE.Vector2(0.7, 0.7); }
  if (C.kind === 'detail') m.color.setRGB(Math.min(1, m.color.r / ml), Math.min(1, m.color.g / ml), Math.min(1, m.color.b / ml));
  else { const y = 0.2126 * m.color.r + 0.7152 * m.color.g + 0.0722 * m.color.b, k = Math.min(1.4, y / ml); m.color.setRGB(k, k, k); }
  m.userData.txClass = cls; m.needsUpdate = true;
}

export function texturize(root, { skip } = {}) {
  root.updateMatrixWorld(true);
  // geometries that already carry the UVs of a textured mesh are cloned before we rewrite them
  const used = new Map();
  root.traverse(o => { if ((o.isMesh) && o.geometry) { const ms = Array.isArray(o.material) ? o.material : [o.material]; if (ms.some(m => m && m.map && !m.userData.txClass && !m.userData.vcAtlas)) used.set(o.geometry, true); } });
  const stats = { meshes: 0, mats: 0 };
  root.traverse(o => {
    if (!o.isMesh || o.isSkinnedMesh || !o.geometry || (skip && skip(o))) return;
    const multi = Array.isArray(o.material), ms = multi ? o.material : [o.material];
    ms.forEach((m0, mi) => {
      let m = m0;
      if (!m || (!m.userData.txClass && !m.userData.vcAtlas && exclusion(o, m))) return;
      if (m.map && !m.userData.txClass && !m.userData.vcAtlas) return;
      const hint = hintOf(o) + ' ' + (m.name || '').toLowerCase();
      // geometry (cloned when it is shared with a different material or with a textured mesh)
      let g = o.geometry; const g0 = g;
      if (g0.userData.txOwner === m && g0.userData.txDone) { /* same material, already projected */ }
      if (used.get(g0) || (g0.userData.txOwner && g0.userData.txOwner !== m && g0.userData.txOwner !== m0)) g = o.geometry = g0.clone();
      if (!g.boundingBox) g.computeBoundingBox();
      o.matrixWorld.decompose(_p, _q, _ws);
      const sx = o.isInstancedMesh ? 1 : Math.abs(_ws.x), sy = o.isInstancedMesh ? 1 : Math.abs(_ws.y), sz = o.isInstancedMesh ? 1 : Math.abs(_ws.z);
      g.boundingBox.getSize(_sz); const dim = Math.max(_sz.x * sx, _sz.y * sy, _sz.z * sz, 1e-3);
      if (m.vertexColors && g.attributes.color) {
        // ---- vertex-coloured: atlas path (the per-vertex cell lives on this mesh's geometry; the material is shared)
        if (g.attributes.aCell) return;
        stats.mats++;
        const col = g.attributes.color, N = col.count, cell = new Float32Array(N * 3), cmap = new Map(), mc = m.color;
        const infos = new Array(N);
        for (let i = 0; i < N; i++) {
          _c.setRGB(col.getX(i) * mc.r, col.getY(i) * mc.g, col.getZ(i) * mc.b); const hx = _c.getHex();
          let r = cmap.get(hx); if (!r) { let cls = classify(hx, hint, 1); cls = ATLAS.includes(cls) ? cls : (ATLAS_FALLBACK[cls] || 'plaster'); r = { cls, k: ATLAS.indexOf(cls), tile: CLASSES[cls].tile * 0.6, gain: 1 / meanLin(cls) }; cmap.set(hx, r); }
          infos[i] = r;
        }
        projectUV(g, sx, sy, sz, (i) => 1 / infos[i].tile);
        for (let i = 0; i < N; i++) { const r = infos[i]; cell[i * 3] = r.k % 4; cell[i * 3 + 1] = Math.floor(r.k / 4); cell[i * 3 + 2] = r.gain; }
        g.setAttribute('aCell', new THREE.BufferAttribute(cell, 3));
        g.userData.txOwner = m;
        if (!m.userData.vcAtlas) { if (m.map) return; atlasHook(m); m.needsUpdate = true; }
        return;
      }
      // ---- flat colour: one class map + tint
      if (g.userData.txDone && g.userData.txOwner === m) return;
      if (!m.userData.txOrigHex) m.userData.txOrigHex = m.color.getHex();
      const hex = m.userData.txOrigHex, cls = classify(hex, hint, dim);
      if (m.userData.txClass && m.userData.txClass !== cls) {          // shared material, different class on this mesh: a cached variant
        const vk = m.userData.txVariants || (m.userData.txVariants = {});
        let v = vk[cls];
        if (!v) { v = m.clone(); v.userData = { txOrigHex: hex }; v.map = null; v.color.setHex(hex); vk[cls] = v; applyClass(v, cls); }
        if (multi) o.material[mi] = v; else o.material = v; m = v;
      } else if (!m.userData.txClass) { stats.mats++; applyClass(m, cls); }
      const C = CLASSES[cls], boost = Math.min(12, Math.max(1, C.tile / (dim * 0.9)));   // small props see the map denser so the grain stays readable on a 5 cm object
      projectUV(g, sx, sy, sz, boost / C.tile);
      g.userData.txOwner = m; g.userData.txDone = true;
      if (o.isInstancedMesh && o.instanceColor && C.kind === 'detail' && !o.userData.txInst) { const a = o.instanceColor.array, k = 1 / meanLin(cls); for (let i = 0; i < a.length; i++) a[i] *= k; o.instanceColor.needsUpdate = true; o.userData.txInst = true; }
    });
    stats.meshes++;
  });
  return stats;
}
export { classify };
