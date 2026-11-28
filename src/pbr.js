// Shared photo-texture materials (Poly Haven CC0, in public/tex/<slug>/) and metre-based UV helpers.
import * as THREE from 'three';

const loader = new THREE.TextureLoader();
const cacheT = new Map(), cacheM = new Map();
function load(path, srgb) {
  if (cacheT.has(path)) return cacheT.get(path);
  const t = loader.load(path);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  cacheT.set(path, t); return t;
}

// tile = metres covered by one repeat of the texture; geometry UVs must be in metres (metricBox / metricUV)
export function pbr(slug, { tile = 1, tint, normalScale = 1, standard = false, rough = false, roughness = 0.9, vertexColors = false } = {}) {
  const key = [slug, tile, tint, normalScale, standard, rough, roughness, vertexColors].join('|');
  if (cacheM.has(key)) return cacheM.get(key);
  const base = './tex/' + slug + '/';
  const rep = 1 / tile;
  const prep = (t) => { const c = t.clone(); c.repeat.set(rep, rep); c.needsUpdate = true; return c; };
  const p = {
    map: prep(load(base + 'diff.jpg', true)),
    normalMap: prep(load(base + 'nor.jpg', false)),
    normalScale: new THREE.Vector2(normalScale, normalScale),
    roughness, metalness: 0, vertexColors,
  };
  if (tint !== undefined) p.color = new THREE.Color(tint);
  if (rough) p.roughnessMap = prep(load(base + 'rough.jpg', false));
  // Lambert (r160 is per-fragment, supports normalMap) is the cheap default; standard for wet/shiny surfaces
  const m = standard ? new THREE.MeshStandardMaterial(p) : new THREE.MeshLambertMaterial({ map: p.map, normalMap: p.normalMap, normalScale: p.normalScale, vertexColors, ...(p.color ? { color: p.color } : {}) });
  cacheM.set(key, m); return m;
}

// BoxGeometry whose UVs are in metres on every face (divide by tile in pbr via repeat)
export function metricBox(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv, n = g.attributes.normal, p = g.attributes.position;
  for (let i = 0; i < uv.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (ax > 0.5) uv.setXY(i, z, y); else if (ay > 0.5) uv.setXY(i, x, z); else uv.setXY(i, x, y);
  }
  uv.needsUpdate = true; return g;
}

// planar metric UVs: axis 'z' projects x,y; 'x' projects z,y; 'y' projects x,z (world-ish local coords)
export function metricUV(geo, axis = 'z', offset = [0, 0]) {
  const p = geo.attributes.position; const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const [u, v] = axis === 'z' ? [x, y] : axis === 'x' ? [z, y] : [x, z];
    uv[i * 2] = u + offset[0]; uv[i * 2 + 1] = v + offset[1];
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo;
}

// vertex-colour soot: darker near the bottom and top of the geometry, and in vertical streaks below given x positions
export function soot(geo, { bottom = 0.9, top = 0.4, streakX = [], streakW = 0.25, streakY = null, strength = 0.55 } = {}) {
  geo.computeBoundingBox(); const bb = geo.boundingBox;
  const p = geo.attributes.position; const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    let k = 1;
    const fromB = y - bb.min.y, fromT = bb.max.y - y;
    if (fromB < bottom) k -= strength * (1 - fromB / bottom);
    if (fromT < top) k -= strength * 0.8 * (1 - fromT / top);
    for (const sx of streakX) { const dx = Math.abs(x - sx); if (dx < streakW && (streakY === null || y < streakY)) k -= strength * 0.5 * (1 - dx / streakW); }
    k = Math.max(0.25, k); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); return geo;
}
