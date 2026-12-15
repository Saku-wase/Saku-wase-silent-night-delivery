// Light Christmas snow: it has only just started to fall after the rain.
// Thin ragged dustings on ledges (merged into ONE mesh), small drifts against walls, frost on window glass,
// white breath puffs and soft two-layer falling flakes.
import * as THREE from 'three';

const canvasTex = (w, h, fn, srgb = true) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
};
// deterministic rng so the dusting is identical every load
let seed = 1337, rndN = 0;
const rnd = () => { rndN++; seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
if (typeof window !== 'undefined' && /[?&]debug/.test(window.location.search)) window.__snowRnd = () => ({ n: rndN, seed });   // determinism check: the seeded stream must not change
export const getSnowSeed = () => ({ n: rndN, seed }), snowCalls = () => rndN;
// Slotted regions for the snow stream (the same contract as textures.js rndRegion / rndSlots): the stream after the region is "start + K draws".
const skipSnow = (s, K) => { for (let i = 0; i < K; i++) s = (s * 1664525 + 1013904223) >>> 0; return s; };
export function snowRegion(name, K, fn) {
  const s0 = seed, n0 = rndN, r = fn(), used = rndN - n0;
  seed = skipSnow(s0, K); rndN = n0 + K;
  if (used !== K && typeof window !== 'undefined' && /[?&]debug/.test(window.location.search)) console.info(`snowRegion ${name}: drew ${used} (legacy ${K})`);
  return r;
}
export function snowSlots(group, table, items, build) {
  const s0 = seed, n0 = rndN, byId = new Map(items.map(it => [it.id, it])); let at = s0, K0 = 0;
  for (const { id, K } of table) { const it = byId.get(id); seed = at; if (it) build(it); at = skipSnow(at, K); K0 += K; byId.delete(id); }
  for (const it of byId.values()) { let h = 2166136261; const str = group + ':' + it.id; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619) >>> 0; seed = h || 1; build(it); }
  seed = at; rndN = n0 + K0;
}
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return (hash(ix, iy) * (1 - u) + hash(ix + 1, iy) * u) * (1 - v) + (hash(ix, iy + 1) * (1 - u) + hash(ix + 1, iy + 1) * u) * v; };

// tuning block for the settled snow (rounded profiles, no alpha holes)
export const SNOW = {
  slabH: 3.4,      // sill/lintel thickness multiplier (was the hard-coded 1.5)
  padH: 2.6,       // pads / chimney caps / flat tops
  lip: 0.030,      // front lip overhang past the ledge edge (m)
  lipDrop: 0.022,  // how far the lip curls below the ledge top (m)
  driftH: 1.5, driftD: 1.15, driftGaps: 0.30,
  colNoise: 0.30,  // per-column height noise (was 0.5)
  slabStep: 0.25,  // column step for slab ridges (smooth normals hide the coarser columns)
  cling: 1.2,      // multiplier on clingSnow amount (uniform only; the cache key keeps the passed amount)
};

// lamp positions (set from main.js to the post pass's lampPos array): flakes inside a lamp's glow forward-scatter and glint
export const flakeLamps = { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3(0, -99, 0)) };

// soft, rounded settled snow. It must keep sharing the existing "Lambert + map + alphaTest + DoubleSide" programs (the program count is a hard
// budget), so there is no custom shader: the rounding comes from the profiles + smooth normals, and the soft contact darkening / grain is baked into
// a small fully opaque texture (v = the profile parameter 0..1 from toe/wall to lip, u = along the ridge, tileable). alphaTest stays only to keep the program.
const powderTex = canvasTex(64, 64, (g, w, h) => {
  const id = g.createImageData(w, h), sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const per = (x, y, p) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), H = (a, b) => hash(((a % p) + p) % p, b);
    return (H(ix, iy) * (1 - u) + H(ix + 1, iy) * u) * (1 - v) + (H(ix, iy + 1) * (1 - u) + H(ix + 1, iy + 1) * u) * v; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = (y + 0.5) / h, contact = sm(0, 0.14, t) * sm(1, 0.86, t);
    const k = (0.62 + 0.38 * contact) * (0.9 + 0.1 * per(x / 4, y / 4, 16) + 0.04 * (hash(x, y) - 0.5)), o = (y * w + x) * 4;
    id.data[o] = 240 * k; id.data[o + 1] = 246 * k; id.data[o + 2] = 255 * k; id.data[o + 3] = 255;
  }
  g.putImageData(id, 0, 0);
});
export const snowMat = new THREE.MeshLambertMaterial({ map: powderTex, alphaTest: 0.5, color: 0xeef3fb, emissive: 0x8696b0, side: THREE.DoubleSide });
snowMat.userData.roofSnow = true; snowMat.userData.isSnow = true;   // keep roofSnow() from patching it again

// Warm lamp wrap, a blue shadow side and a faint sparkle for the settled snow. Program count stays put: the old snowMat shared its programs with every plain
// "Lambert + map + alphaTest" material, so roofSnow() applies THIS SAME patch (same cache key, uSnowOn = 0, shading skipped) to all of those, and each old program
// is replaced 1:1 by a 'snowsoft1' one.
export function snowProgram(m) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uLamps = flakeLamps; sh.uniforms.uSnowOn = { value: m.userData.isSnow ? 1 : 0 };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSWp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vSWp; uniform vec3 uLamps[6]; uniform float uSnowOn;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (uSnowOn > 0.5) {
  vec3 wn = normalize(normal * mat3(viewMatrix));
  float up = clamp(wn.y * 0.5 + 0.5, 0., 1.);
  totalEmissiveRadiance *= mix(vec3(0.42, 0.52, 0.72), vec3(1.0, 1.0, 1.0), up);
  float lw = 0.; vec3 V = normalize(cameraPosition - vSWp);
  for (int i = 0; i < 6; i++) { vec3 d = uLamps[i] - vSWp; float d2 = dot(d, d);
    lw += step(0., uLamps[i].y) * (0.55 + 0.45 * dot(wn, d * inversesqrt(d2 + 1e-4))) / (1. + d2 * 0.22); }
  totalEmissiveRadiance += vec3(1.0, 0.70, 0.40) * 0.055 * lw;
  vec3 cl = floor(vSWp * 55.); float hh = fract(sin(dot(cl, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  float fc = fract(hh * 13.7 + dot(V, vec3(3.1, 1.7, 2.3)) * 1.6);
  float spk = step(0.985, hh) * smoothstep(0.92, 1., fc) * (0.4 + 0.6 * up) * (1. - smoothstep(3., 11., length(cameraPosition - vSWp)));
  totalEmissiveRadiance += vec3(0.85, 0.92, 1.0) * spk * (0.07 + 0.8 * min(lw, 1.));
}`);
  };
  m.customProgramCacheKey = () => 'snowsoft1'; m.needsUpdate = true; return m;
}
snowProgram(snowMat);

// ---------- geometry builders (collected, merged once) ----------
const bucket = [], parts = [];
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(1, 1, 1);

// profile pts are [dz, y] (z forward, y up); the shape is extruded along x with per-column heights; smooth normals, no alpha holes
function ridge(len, pts0, o = {}) {
  const off = rnd() * 10, taper = o.taper !== false;   // (one rnd() per ridge, as ever: the layout and the rest of the seeded sequence do not change)
  const build = (step, ik, oo = o, hk = 1, pts = pts0) => {   // ik: noise stride, so the coarse twin keeps the full ridge's outline
    const P = pts.length, n = Math.max(2, Math.ceil(len / step)), pos = [], uv = [], idx = [], tl = Math.min(0.25, len / 4);
    for (let i = 0; i <= n; i++) {
      const x = -len / 2 + len * i / n, u = i / n, k = i * ik;
      let a = 1 - SNOW.colNoise / 2 + SNOW.colNoise * vnoise(k * 0.5 + off, 3.1), f = 0.92 + 0.16 * vnoise(k * 0.9 + off, 7.7);
      if (oo.gaps) { const m = Math.min(1, Math.max(0, (vnoise(x * (oo.gapF || 0.9) + off, 1.7) - (oo.gaps)) * 3.2)); a *= m; f *= oo.hard ? m : 0.5 + 0.5 * m; }
      if (taper) { const t = Math.min(1, Math.min(u, 1 - u) * len / tl); a *= t * t * (3 - 2 * t); }
      for (let j = 0; j < P; j++) { pos.push(x, pts[j][1] * a * hk, pts[j][0] * (j === 0 ? 1 : f)); uv.push(x * 1.6 + off, j / (P - 1)); }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < P - 1; j++) { const a = i * P + j, b = a + P; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    g.computeVertexNormals(); return g;
  };
  const step = o.step || SNOW.slabStep, g = build(step, 1);
  g.userData.coarse = len / step > 6 ? build(Math.max(step * 4, len / 3), 4, o, 1, o.coarsePts || pts0) : null;   // the distance twin (B6): 4x coarser columns, 4-point profile
  if (o.lodAlt) g.userData.alt = build(step, 1, { ...o, ...o.lodAlt }, 0.7);   // R4: the twin carries a broken ridge pad (full step, gaps, thinner); no extra rnd()
  return g;
}
const finishPart = (g, _m) => {
  g.applyMatrix4(_m);
  const ng = g.index ? g.toNonIndexed() : g; if (!ng.attributes.normal) ng.computeVertexNormals();   // ridge()'s smooth normals survive
  for (const k of Object.keys(ng.attributes)) if (!['position', 'normal', 'uv'].includes(k)) ng.deleteAttribute(k);
  return ng;
};
function place(g, x, y, z, o = {}) {
  _e.set(o.rx || 0, o.ry || 0, o.rz || 0); _q.setFromEuler(_e); _m.compose(new THREE.Vector3(x, y, z), _q, _s);
  if (o.base) _m.premultiply(o.base);
  const co = g.userData && g.userData.coarse;
  const ng = finishPart(g, _m);
  const part = { full: ng, coarse: co ? finishPart(co, _m) : null };
  if (g.userData && g.userData.alt) { part.alt = finishPart(g.userData.alt, _m); if (!part.coarse) part.coarse = part.alt; }
  if (part.coarse) { ng.computeBoundingBox(); const c = new THREE.Vector3(); ng.boundingBox.getCenter(c); part.c = c; }
  bucket.push(ng); parts.push(part);
}
// thin dusting on a ledge: len along x, depth front-to-back (centred at x,y,z; 'front' = +z, rotate with ry), h = thickness
export function slab(len, d, x, y, z, o = {}) {
  const H = (o.h || 0.012) * (o.pad ? SNOW.padH : SNOW.slabH), l = SNOW.lip, dr = SNOW.lipDrop;
  const pts = o.pad
    ? [[-d / 2 - 0.6 * l, -dr], [-d / 2, 0.5 * H], [-0.3 * d, H], [0.3 * d, H], [d / 2, 0.5 * H], [d / 2 + 0.6 * l, -dr]]   // symmetric pillow with a small lip each side
    : [[-d / 2, 0], [-d / 2 + 0.006, 0.8 * H], [-d / 6, H], [d / 2 - 0.012, 0.74 * H], [d / 2 + l, 0.32 * H], [d / 2 + 0.6 * l, -dr]];   // wind-packed against the wall, rounded front lip
  const coarsePts = [pts[0], pts[2], pts[4], pts[5]];
  const rg = ridge(len, pts, { coarsePts, ...o });
  if (o.none) return;   // R8: the ridge band is dropped but ridge() still drew its rnd()
  place(rg, x, y, z, o);
}
// small drift against a wall at z (wall side), growing toward +z (rotate with ry for the other side)
export function drift(len, d, h, x, y, z, o = {}) {
  const H = h * SNOW.driftH, D = d * SNOW.driftD;
  const pts = [[0, 0], [0.01, 0.9 * H], [0.15 * D, H], [0.45 * D, 0.7 * H], [0.75 * D, 0.25 * H], [D, 0]];
  place(ridge(len, pts, { gaps: SNOW.driftGaps, step: 0.24, coarsePts: [pts[0], pts[2], pts[3], pts[5]], ...o }), x, y, z, o);
}
// arbitrary geometry (e.g. a cone cap on a lamp)
export function add(g, x, y, z, o = {}) { place(g, x, y, z, o); }
// B6: a distance twin of a snowDust mesh (same material, so no new program). Ridges within `keep(worldX, worldZ)` stay at full resolution. Built once at load, shown by main.js only while the far town is on screen from the roof or high up.
export function makeLod(mesh, keep) {
  const parts = mesh.userData.snowParts; if (!parts) return null;
  mesh.updateWorldMatrix(true, false);
  const v = new THREE.Vector3(), list = []; let nFull = 0, nLod = 0;
  for (const p of parts) {
    let g = p.full;
    if (p.alt) g = p.alt;
    else if (p.coarse) { v.copy(p.c).applyMatrix4(mesh.matrixWorld); if (!keep(v.x, v.z)) g = p.coarse; }
    list.push(g); nFull += p.full.attributes.position.count / 3; nLod += g.attributes.position.count / 3;
  }
  const twin = new THREE.Mesh(list.length > 1 ? mergeAll(list) : list[0], snowMat); twin.name = 'snowDustLod'; twin.receiveShadow = false; twin.visible = false;
  twin.position.copy(mesh.position); twin.quaternion.copy(mesh.quaternion); twin.scale.copy(mesh.scale); twin.matrixAutoUpdate = mesh.matrixAutoUpdate; twin.matrixWorldAutoUpdate = mesh.matrixWorldAutoUpdate; twin.matrix.copy(mesh.matrix); twin.matrixWorld.copy(mesh.matrixWorld); twin.layers.mask = mesh.layers.mask; twin.frustumCulled = mesh.frustumCulled;
  mesh.parent.add(twin); mesh.userData.lod = twin; mesh.userData.snowTris = [nFull, nLod]; delete mesh.userData.snowParts;
  return twin;
}
export function flush(scene) {
  if (!bucket.length) return null;
  const g = bucket.length > 1 ? mergeAll(bucket) : bucket[0];
  const m = new THREE.Mesh(g, snowMat); m.name = 'snowDust'; m.receiveShadow = false; m.userData.snowParts = parts.splice(0); scene.add(m); bucket.length = 0; return m;
}
function mergeAll(list) {
  let nv = 0; for (const g of list) nv += g.attributes.position.count;
  const p = new Float32Array(nv * 3), n = new Float32Array(nv * 3), u = new Float32Array(nv * 2); let o = 0;
  for (const g of list) { p.set(g.attributes.position.array, o * 3); n.set(g.attributes.normal.array, o * 3); u.set(g.attributes.uv ? g.attributes.uv.array : new Float32Array(g.attributes.position.count * 2), o * 2); o += g.attributes.position.count; }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.BufferAttribute(p, 3)); r.setAttribute('normal', new THREE.BufferAttribute(n, 3)); r.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return r;
}

// ---------- frost on the outside of window glass ----------
// fine frost, corners and bottom edge only: a soft noisy haze plus thousands of tiny crystals, peak coverage ~0.32, clear centre.
// (H2 note: the near-window frost read quite dense, so the peak, the frosted bands and the crystal load are all thinned here.)
// returns { alpha (glass opacity: 0.82 clear, a little denser under frost), emissive (reflected light on the frost) }
export const FROST_PEAK = 0.32;
export function frostTextures(size = 512) {
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  let cov = null;   // Float32 coverage 0..1, built once, shared by both maps
  const build = (w, h) => {
    cov = new Float32Array(w * h);
    const field = (x, y) => {   // edge proximity: bottom strip, four corners, faint sides / top
      const u = x / w, v = y / h, bot = sm(0.16, 0, 1 - v), top = 0.3 * sm(0.06, 0, v), side = 0.4 * sm(0.05, 0, Math.min(u, 1 - u));
      let corner = 0; for (const [cx, cy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) corner = Math.max(corner, sm(0.26, 0, Math.hypot(u - cx, (v - cy) * 0.9)));
      return Math.max(bot, corner, top, side);
    };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const f = field(x, y); if (f <= 0) continue;
      const n = vnoise(x / 22, y / 22) * 0.5 + vnoise(x / 8, y / 8) * 0.3 + hash(x, y) * 0.2;   // slight noise
      cov[y * w + x] = Math.max(0, Math.min(1, (f * 1.25 - 0.18 + (n - 0.5) * 0.7))) * 0.55;
    }
    // many tiny six-armed crystals, dropped where the field is strong
    const stamp = (cx, cy, r, k) => { for (let a = 0; a < 3; a++) { const an = rnd() * Math.PI; for (let i = -r; i <= r; i += 0.7) { const px = Math.round(cx + Math.cos(an) * i), py = Math.round(cy + Math.sin(an) * i); if (px < 0 || py < 0 || px >= w || py >= h) continue; const j = py * w + px; cov[j] = Math.min(1, cov[j] + k * (1 - Math.abs(i) / (r + 1))); } } };
    const N = Math.round(w * h / 40);
    for (let i = 0; i < N; i++) { const x = rnd() * w, y = rnd() * h, f = field(x, y); if (rnd() > f * f * 1.1) continue; stamp(x, y, 1.5 + rnd() * 3.2, 0.2 + rnd() * 0.25); }
    // peak normalisation: the densest spot reaches FROST_PEAK
    let mx = 0; for (let i = 0; i < cov.length; i++) mx = Math.max(mx, cov[i]); for (let i = 0; i < cov.length; i++) cov[i] = cov[i] / (mx || 1) * FROST_PEAK;
  };
  const draw = (g, w, h, alphaMode) => {
    if (!cov) build(w, h);
    const id = g.createImageData(w, h);
    for (let i = 0; i < cov.length; i++) {
      const c = cov[i], o = i * 4;
      if (alphaMode) { const v = 209 + c * 0.35 * 255; id.data[o] = id.data[o + 1] = id.data[o + 2] = Math.min(255, v); }
      else { id.data[o] = 214 * c; id.data[o + 1] = 226 * c; id.data[o + 2] = 242 * c; }
      id.data[o + 3] = 255;
    }
    g.putImageData(id, 0, 0);
  };
  const a = canvasTex(size, size, (g, w, h) => draw(g, w, h, true), false), e = canvasTex(size, size, (g, w, h) => draw(g, w, h, false), true);
  a.wrapS = a.wrapT = e.wrapS = e.wrapT = THREE.ClampToEdgeWrapping;
  const stats = () => { const w = size, lo = Math.floor(w * 0.25), hi = Math.floor(w * 0.75); let sc = 0, nc = 0, sa = 0; for (let y = lo; y < hi; y++) for (let x = lo; x < hi; x++) { sc += cov[y * w + x]; nc++; } for (let i = 0; i < cov.length; i++) sa += cov[i]; return { centreMean: sc / nc, allMean: sa / cov.length, peak: FROST_PEAK }; };
  return { alpha: a, emissive: e, stats };
}
export function frostGlass(mat) {   // mat: MeshStandardMaterial that is transparent
  const f = frostTextures(); mat.userData.frostStats = f.stats;
  // the alpha map's green channel scales opacity: centre 0.82 (as before), frosted edges ~1
  mat.alphaMap = f.alpha; mat.opacity = 1; mat.emissiveMap = f.emissive; mat.emissive = new THREE.Color(0xffffff); mat.emissiveIntensity = 0.75; mat.needsUpdate = true; return mat;
}

// ---------- falling flakes: one world-anchored GPU point field + breath puffs ----------
// A 128x128 sprite atlas (2x2 cells of 64 px, built with hash() only: the seeded rnd stream is untouched): soft disc, clump, pellet, star.
const flakeAtlas = (() => {
  const W = 128, C = 64, id = new ImageData(W, W), pad = 3;
  const put = (cx, cy, x, y, a) => { const o = ((cy * C + y) * W + cx * C + x) * 4; id.data[o] = 255; id.data[o + 1] = 255; id.data[o + 2] = 255; id.data[o + 3] = Math.max(id.data[o + 3], Math.min(255, a * 255)); };
  const gauss = (cx, cy, mx, my, sg, k) => { for (let y = pad; y < C - pad; y++) for (let x = pad; x < C - pad; x++) { const dx = (x - mx) / C, dy = (y - my) / C, g = Math.exp(-(dx * dx + dy * dy) / (2 * sg * sg)); put(cx, cy, x, y, g * k); } };
  gauss(0, 0, 32, 32, 0.22 * 0.55, 0.9); gauss(0, 0, 32, 32, 0.08, 0.35);   // soft disc, slightly brighter core
  for (let k = 0; k < 5; k++) gauss(1, 0, 32 + (hash(k, 1.3) - 0.5) * 26, 32 + (hash(k, 7.1) - 0.5) * 26, 0.075 + 0.03 * hash(k, 3.3), 0.75);   // clump: overlapping small discs
  gauss(0, 1, 32, 32, 0.12 * 0.8, 1.6);   // pellet: small dense disc, opaque core
  gauss(1, 1, 32, 32, 0.12, 0.45);   // star: faint dendrite arms over a soft disc
  for (let arm = 0; arm < 3; arm++) { const an = arm * Math.PI / 3; for (let r = -26; r <= 26; r += 0.5) { const f = 1 - Math.abs(r) / 28; for (let w = -0.75; w <= 0.75; w += 0.75) { const x = Math.round(32 + Math.cos(an) * r - Math.sin(an) * w), y = Math.round(32 + Math.sin(an) * r + Math.cos(an) * w); if (x >= pad && y >= pad && x < C - pad && y < C - pad) put(1, 1, x, y, 0.8 * f); } } }
  const c = document.createElement('canvas'); c.width = c.height = W; c.getContext('2d').putImageData(id, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter; return t;
})();
const puffTex = canvasTex(128, 128, (g) => {
  for (let k = 0; k < 9; k++) { const x = 64 + (rnd() - 0.5) * 36, y = 64 + (rnd() - 0.5) * 28, rr = 22 + rnd() * 22, r = g.createRadialGradient(x, y, 0, x, y, rr); r.addColorStop(0, 'rgba(255,255,255,0.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
});

const flakeT = { value: 0 }, flakeU = { uCam: { value: new THREE.Vector3() }, uWind: { value: new THREE.Vector2() }, uPx: { value: new THREE.Vector2(1.5, 22) }, uQ: { value: 1 } };
function flakeLit(m) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uLamps = flakeLamps; sh.uniforms.uFT = flakeT; Object.assign(sh.uniforms, flakeU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aF; attribute vec4 aG; uniform vec3 uLamps[6]; uniform float uFT; uniform vec3 uCam; uniform vec2 uWind; uniform vec2 uPx; uniform float uQ;
varying float vLg; varying float vA; varying float vRot; varying float vCell; varying float vStr; varying float vGl;`)
      .replace('#include <begin_vertex>', `
vec3 p = position; float R = aF.w, H = aG.w, ph = aF.x, sp = aF.y;
p.y -= sp * uFT;
p.xz += uWind * (0.7 + 0.3 * aF.z);
float fw = 1.3 + 2.2 * fract(ph * 7.13);
p.x += aG.z * sin(uFT * fw + ph * 6.283); p.z += aG.z * cos(uFT * fw * 0.9 + ph * 4.1);
p.x += 0.22 * sin(p.y * 0.8 + uFT * 0.7 + p.z * 0.35);
p.z += 0.22 * sin(p.y * 0.7 - uFT * 0.6 + p.x * 0.30);
vec3 c0 = uCam - vec3(R, H, R) * 0.5;
p = c0 + mod(p - c0, vec3(R, H, R));
vec3 e3 = min(p - c0, c0 + vec3(R, H, R) - p);
float vEdge = smoothstep(0.0, 0.12 * R, min(min(e3.x, e3.z), e3.y));
vec3 transformed = p;`)
      .replace('#include <fog_vertex>', `#include <fog_vertex>
{ float vz = -mvPosition.z;
  float lg = 0.; vec3 vd = normalize(p - cameraPosition);
  for (int i = 0; i < 6; i++) { vec3 d = uLamps[i] - p; float d2 = dot(d, d); float il = inversesqrt(d2 + 1e-4);
    float cone = 0.35 + 0.65 * smoothstep(-0.2, 0.6, d.y * il);
    float fwd = pow(max(dot(vd, d * il), 0.), 6.);
    lg += step(0., uLamps[i].y) * cone * (1. + 2.5 * fwd) / (1. + d2 * 0.30); }
  vLg = min(lg, 2.0);
  float px = gl_PointSize * aF.z;
  float nearK = 1. - smoothstep(0.6, 1.8, vz);
  px *= 1. + 0.8 * nearK;
  vStr = (uQ > 0.5) ? clamp(vLg - 0.25, 0., 1.) * clamp(sp * 0.9, 0., 1.4) : 0.;
  float pxc = clamp(px * (1. + 1.4 * vStr), uPx.x, uPx.y);
  vA = vEdge * smoothstep(0.4, 1.0, vz) * min(1., (px * px) / (uPx.x * uPx.x * 0.5)) * (1. - 0.55 * nearK);
  vRot = ph * 6.283 + aG.y * uFT; vCell = aG.x;
  vGl = (uQ > 0.5) ? pow(max(0., sin(uFT * (3. + 5. * fract(ph * 3.7)) + ph * 40.)), 24.) : 0.;
  gl_PointSize = pxc; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLg; varying float vA; varying float vRot; varying float vCell; varying float vStr; varying float vGl;')
      .replace('#include <map_particle_fragment>', `
vec2 pc = gl_PointCoord - 0.5;
pc.x *= 1. + 1.4 * vStr;
float cr = cos(vRot), sr = sin(vRot); vec2 q = mat2(cr, -sr, sr, cr) * pc;
vec2 cell = vec2(mod(vCell, 2.), floor(vCell / 2.));
vec4 mc = texture2D(map, (clamp(q + 0.5, 0.03, 0.97) + cell) * 0.5);
float lit = clamp(vLg, 0., 1.);
diffuseColor.rgb *= mc.rgb;
diffuseColor.rgb = mix(diffuseColor.rgb * 0.7, vec3(1.0, 0.84, 0.55), lit * 0.8);
diffuseColor.rgb += vec3(1.0, 0.92, 0.75) * vGl * lit * 1.5;
diffuseColor.a *= mc.a * vA * (0.8 + 0.6 * lit) / (1. + 0.6 * vStr);`);
  };
  m.customProgramCacheKey = () => 'flakelit2'; return m;
}
const qTier = () => { const q = typeof window !== 'undefined' ? window.__quality : undefined; return q === 'low' ? 0 : q === 'high' ? 2 : 1; };
const vn1 = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i, 5.5) * (1 - u) + hash(i + 1, 5.5) * u; };

export function makeFlakes() {
  const root = new THREE.Group(); root.name = 'flakes';
  // private LCG: flakes are reproducible and never touch the seeded ridge/frost stream
  let fs = 90210; const frnd = () => { fs = (fs * 1664525 + 1013904223) >>> 0; return fs / 4294967296; };
  const bands = [{ N: 180, R: 5, H: 5, base: 0.034 }, { N: 960, R: 16, H: 12, base: 0.052 }, { N: 1320, R: 30, H: 16, base: 0.060 }];
  const N = bands.reduce((a, b) => a + b.N, 0), pos = new Float32Array(N * 3), aF = new Float32Array(N * 4), aG = new Float32Array(N * 4), got = [0, 0, 0];
  for (let i = 0; i < N; i++) {
    let bi = 0, best = 9; for (let k = 0; k < 3; k++) { const v = (got[k] + 1) / bands[k].N; if (got[k] < bands[k].N && v < best) { best = v; bi = k; } }   // interleave so any drawRange prefix keeps the band ratio
    got[bi]++; const B = bands[bi], u = frnd(), sm = 0.55 + 1.7 * u * u * u, r = frnd();
    let cell, fall, flut;
    if (r < 0.45) { cell = 0; fall = 0.6 + 0.25 * sm; flut = 0.04 + 0.06 * frnd(); }
    else if (r < 0.80) { cell = 1; fall = 0.75 + 0.2 * sm; flut = 0.06 + 0.08 * frnd(); }
    else if (r < 0.92) { cell = 2; fall = 1.3 + 0.4 * frnd(); flut = 0.01; }
    else { cell = 3; fall = 0.5 + 0.2 * frnd(); flut = 0.12; }
    pos[i * 3] = frnd() * B.R; pos[i * 3 + 1] = frnd() * B.H; pos[i * 3 + 2] = frnd() * B.R;
    aF.set([frnd(), fall, sm * B.base / 0.04, B.R], i * 4); aG.set([cell, (frnd() - 0.5) * 2.4, flut, B.H], i * 4);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aF', new THREE.BufferAttribute(aF, 4)); g.setAttribute('aG', new THREE.BufferAttribute(aG, 4));
  const pts = new THREE.Points(g, flakeLit(new THREE.PointsMaterial({ map: flakeAtlas, color: 0xeef3fa, size: 0.04, sizeAttenuation: true, transparent: true, opacity: 0.9, depthWrite: false, alphaTest: 0.01 })));
  pts.frustumCulled = false; root.add(pts);
  // breath puffs (4 pooled sprites)
  const puffs = []; for (let i = 0; i < 4; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xf4f8ff, transparent: true, opacity: 0, depthWrite: false, fog: false })); s.visible = false; s.userData = { age: 9, life: 1.9 }; root.add(s); puffs.push(s); }
  let nextBreath = 1.2, pi = 0, lastQ = null, pxT = -9;
  const fwd = new THREE.Vector3();
  const applyQ = () => { const t = qTier(); g.setDrawRange(0, Math.floor(N * (t === 0 ? 0.4 : t === 2 ? 1 : 0.78))); flakeU.uQ.value = t; lastQ = window.__quality; };
  if (typeof window !== 'undefined') window.addEventListener('qualitychange', applyQ);
  applyQ();
  // called every frame while outside; camera is optional (breath needs it)
  root.update = (dt, cx, cy, cz, t, camera) => {
    flakeT.value = t; flakeU.uCam.value.set(cx, cy, cz);
    if (window.__quality !== lastQ) applyQ();
    const gust = 0.32 * (vn1(t * 0.13) - 0.5);
    flakeU.uWind.value.x += (0.14 + gust) * dt; flakeU.uWind.value.y += (0.04 + 0.4 * gust) * dt;
    if (t - pxT > 1 || t < pxT) { pxT = t; flakeU.uPx.value.set(1.5, 13 * Math.max(240, window.innerHeight * (window.devicePixelRatio || 1)) / 540); }
    // breath: a soft puff in front of the mouth about every 3 s
    nextBreath -= dt;
    if (camera && nextBreath <= 0) {
      nextBreath = 2.6 + Math.random() * 0.8; const s = puffs[pi++ % 4]; camera.getWorldDirection(fwd);
      s.position.set(cx + fwd.x * 0.55, cy - 0.22 + fwd.y * 0.3, cz + fwd.z * 0.55); s.userData.age = 0; s.userData.vx = fwd.x * 0.08; s.userData.vz = fwd.z * 0.08; s.visible = true;
    }
    for (const s of puffs) {
      if (!s.visible) continue; const u = s.userData; u.age += dt; const k = u.age / u.life;
      if (k >= 1) { s.visible = false; continue; }
      s.position.x += u.vx * dt; s.position.z += u.vz * dt; s.position.y += 0.12 * dt;
      const sc = 0.12 + 0.2 * Math.sqrt(k); s.scale.set(sc, sc * 0.8, 1); s.material.opacity = 0.16 * Math.sin(Math.min(1, k * 3.2) * Math.PI / 2) * (1 - k) ** 1.2;
    }
  };
  return root;
}

// ---------- wind-driven snow clinging to masonry (shader patch on shared Lambert materials) ----------
// speckled patches that grow toward the upper walls; the lower wall stays dark and wet. amount 0..1
export function clingSnow(mat, amount = 1) {
  const key = 'cling' + amount;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.uCling = { value: amount * SNOW.cling };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSW=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vSW; uniform float uCling;
float sh2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float svn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(sh2(i),sh2(i+vec2(1,0)),f.x),mix(sh2(i+vec2(0,1)),sh2(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ vec2 sp=vec2(vSW.x+vSW.z*0.7, vSW.y); float sn=svn(sp*6.5)*0.5+svn(sp*21.0)*0.5; float nb=(1.0-smoothstep(2.0,14.0,length(vSW-cameraPosition)))*0.02;
  float hm=smoothstep(0.9,3.0,vSW.y)*(1.0-smoothstep(11.0,16.0,vSW.y)*0.3);
  float up=smoothstep(0.7,0.85,abs(normalize(cross(dFdx(vSW),dFdy(vSW))).y)); float cl=smoothstep(0.50+nb,0.70+nb,sn)*hm*uCling*step(0.0,vSW.y)*up;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.93,0.96,1.0),cl);
  totalEmissiveRadiance+=vec3(0.30,0.33,0.40)*cl; }`);
  };
  const pk = mat.customProgramCacheKey; mat.customProgramCacheKey = () => (pk ? pk.call(mat) : '') + key; mat.needsUpdate = true;
  return mat;
}
