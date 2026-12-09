// Light Christmas snow: it has only just started to fall after the rain.
// Thin ragged dustings on ledges (merged into ONE mesh), small drifts against walls, frost on window glass,
// white breath puffs and soft two-layer falling flakes.
import * as THREE from 'three';

const canvasTex = (w, h, fn, srgb = true) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
};
// deterministic rng so the dusting is identical every load
let seed = 1337;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return (hash(ix, iy) * (1 - u) + hash(ix + 1, iy) * u) * (1 - v) + (hash(ix, iy + 1) * (1 - u) + hash(ix + 1, iy + 1) * u) * v; };

// ragged-edged, slightly blue-white powder: alpha holes via alphaTest
const powderTex = canvasTex(128, 128, (g, w, h) => {
  const id = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = vnoise(x / 9, y / 9) * 0.55 + vnoise(x / 4, y / 4) * 0.3 + hash(x, y) * 0.15, o = (y * w + x) * 4;
    const k = 0.9 + 0.1 * vnoise(x / 3, y / 3);
    id.data[o] = 238 * k; id.data[o + 1] = 244 * k; id.data[o + 2] = 255 * k; id.data[o + 3] = n > 0.27 ? 255 : 0;
  }
  g.putImageData(id, 0, 0);
});
export const snowMat = new THREE.MeshLambertMaterial({ map: powderTex, alphaTest: 0.5, color: 0xeef3fb, emissive: 0x8d9cb4, side: THREE.DoubleSide });

// ---------- geometry builders (collected, merged once) ----------
const bucket = [], parts = [];
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(1, 1, 1);

// profile pts are [dz, y] (z forward, y up); the shape is extruded along x with ragged per-column heights
function ridge(len, pts, o = {}) {
  const off = rnd() * 10, taper = o.taper !== false, P = pts.length;   // (one rnd() per ridge, as ever: the layout and the rest of the seeded sequence do not change)
  const build = (step, ik, oo = o, hk = 1) => {   // ik: noise stride, so the coarse twin keeps the full ridge's outline
    const n = Math.max(2, Math.ceil(len / step)), pos = [], uv = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const x = -len / 2 + len * i / n, u = i / n, k = i * ik;
      let a = 0.75 + 0.5 * vnoise(k * 0.7 + off, 3.1), f = 0.85 + 0.3 * vnoise(k * 0.9 + off, 7.7);
      if (oo.gaps) { const m = Math.min(1, Math.max(0, (vnoise(x * (oo.gapF || 0.9) + off, 1.7) - (oo.gaps)) * 3.2)); a *= m; f *= oo.hard ? m : 0.5 + 0.5 * m; }
      if (taper) { const t = Math.min(1, Math.min(u, 1 - u) * len / 0.25); a *= 0.35 + 0.65 * t; }
      for (let j = 0; j < P; j++) { pos.push(x, pts[j][1] * a * hk, pts[j][0] * (j === 0 ? 1 : f)); uv.push(x * 1.6 + off, pts[j][0] * 1.6 + j * 0.2); }
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < P - 1; j++) { const a = i * P + j, b = a + P; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    g.computeVertexNormals(); return g;
  };
  const step = o.step || 0.2, g = build(step, 1);
  g.userData.coarse = len / step > 6 ? build(Math.max(step * 4, len / 3), 4) : null;   // the distance twin (B6): 4x coarser columns
  if (o.lodAlt) g.userData.alt = build(step, 1, { ...o, ...o.lodAlt }, 0.7);   // R4: the twin carries a broken ridge pad (full step, gaps, thinner); no extra rnd()
  return g;
}
const finishPart = (g, _m) => {
  g.applyMatrix4(_m);
  const ng = g.index ? g.toNonIndexed() : g; ng.computeVertexNormals();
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
  const h = (o.h || 0.012) * 1.5;
  const rg = ridge(len, o.pad ? [[-d / 2, 0], [-d * 0.4, h], [d * 0.4, h], [d / 2, 0]] : [[-d / 2, 0], [-d / 2, h * 1.1], [d / 2 - 0.008, h * 0.5], [d / 2, 0]], o);
  if (o.none) return;   // R8: the ridge band is dropped but ridge() still drew its rnd()
  place(rg, x, y, z, o);
}
// small drift against a wall at z (wall side), growing toward +z (rotate with ry for the other side)
export function drift(len, d, h, x, y, z, o = {}) {
  place(ridge(len, [[0, 0], [0.01, h * 0.85], [d * 0.3, h], [d * 0.65, h * 0.4], [d, 0]], { gaps: 0.38, step: 0.24, ...o }), x, y, z, o);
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

// ---------- falling flakes (two depth layers) + breath puffs ----------
const flakeTex = canvasTex(64, 64, (g) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(240,246,255,0.75)'); r.addColorStop(1, 'rgba(235,242,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
});
const puffTex = canvasTex(128, 128, (g) => {
  for (let k = 0; k < 9; k++) { const x = 64 + (rnd() - 0.5) * 36, y = 64 + (rnd() - 0.5) * 28, rr = 22 + rnd() * 22, r = g.createRadialGradient(x, y, 0, x, y, rr); r.addColorStop(0, 'rgba(255,255,255,0.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
});

// lamp positions (set from main.js to the post pass's lampPos array) and clock: flakes inside a lamp's glow grow, turn warm and twinkle
export const flakeLamps = { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3(0, -99, 0)) };
const flakeT = { value: 0 };
function flakeLit(m) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uLamps = flakeLamps; sh.uniforms.uFT = flakeT;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uLamps[6];uniform float uFT;varying float vLg;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n{vec3 fw=(modelMatrix*vec4(transformed,1.)).xyz;float lg=0.;for(int i=0;i<6;i++){vec3 d=fw-uLamps[i];lg+=step(0.,uLamps[i].y)*exp(-dot(d,d)/7.);}lg=min(lg,1.5);float tw=.65+.35*sin(uFT*9.+fw.x*7.+fw.y*13.+fw.z*5.);vLg=lg*tw;gl_PointSize=min(gl_PointSize*(1.+vLg*1.6),min(gl_PointSize+3.,8.));}');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLg;')
      .replace('#include <map_particle_fragment>', '#include <map_particle_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.86,.52),clamp(vLg,0.,1.)*.75);diffuseColor.a=min(1.,diffuseColor.a*(1.+vLg*.8));');
  };
  m.customProgramCacheKey = () => 'flakelit1'; return m;
}
const qFactor = () => { const q = typeof window !== 'undefined' ? window.__quality : undefined; return q === 'low' ? 0.5 : q === 'high' ? 1.4 : 1; };

export function makeFlakes() {
  const root = new THREE.Group(); root.name = 'flakes';
  const layers = [
    { N: 600, size: 0.075, fall: [0.55, 0.95], sway: 0.35, op: 0.95, spread: 18 },   // near, big, soft
    { N: 1040, size: 0.04, fall: [0.4, 0.7], sway: 0.2, op: 0.8, spread: 30 },        // far, small
  ].map((L, li) => {
    const pos = new Float32Array(L.N * 3), ph = new Float32Array(L.N), sp = new Float32Array(L.N);
    for (let i = 0; i < L.N; i++) { pos[i * 3] = (Math.random() - 0.5) * L.spread; pos[i * 3 + 1] = Math.random() * 14; pos[i * 3 + 2] = (Math.random() - 0.5) * L.spread; ph[i] = Math.random() * 6.28; sp[i] = L.fall[0] + Math.random() * (L.fall[1] - L.fall[0]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(g, flakeLit(new THREE.PointsMaterial({ map: flakeTex, color: 0xeef3fa, size: L.size, sizeAttenuation: true, transparent: true, opacity: L.op, depthWrite: false, alphaTest: 0.01 })));
    pts.frustumCulled = false; root.add(pts); return { L, g, pos, ph, sp, pts };
  });
  // breath puffs (4 pooled sprites)
  const puffs = []; for (let i = 0; i < 4; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xf4f8ff, transparent: true, opacity: 0, depthWrite: false, fog: false })); s.visible = false; s.userData = { age: 9, life: 1.9 }; root.add(s); puffs.push(s); }
  let nextBreath = 1.2, pi = 0, lastQ = null;
  const fwd = new THREE.Vector3();
  const applyQ = () => { const f = qFactor(); for (const l of layers) l.g.setDrawRange(0, Math.floor(l.L.N * Math.min(1, f))); lastQ = window.__quality; };
  if (typeof window !== 'undefined') window.addEventListener('qualitychange', applyQ);
  applyQ();
  // called every frame while outside; camera is optional (breath needs it)
  root.update = (dt, cx, cy, cz, t, camera) => {
    flakeT.value = t;
    if (window.__quality !== lastQ) applyQ();
    for (const l of layers) {
      const a = l.pos, n = l.L.N; const R = l.L.spread;
      for (let i = 0; i < n; i++) {
        a[i * 3 + 1] -= dt * l.sp[i]; a[i * 3] += (Math.sin(t * 0.6 + l.ph[i]) * l.L.sway + 0.12) * dt; a[i * 3 + 2] += Math.cos(t * 0.5 + l.ph[i] * 1.3) * l.L.sway * 0.6 * dt;
        if (a[i * 3 + 1] < 0) a[i * 3 + 1] += 14;
      }
      l.g.attributes.position.needsUpdate = true; l.pts.position.set(cx, cy - 7, cz);
    }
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
      const sc = 0.16 + 0.32 * Math.sqrt(k); s.scale.set(sc, sc * 0.8, 1); s.material.opacity = 0.3 * Math.sin(Math.min(1, k * 3.2) * Math.PI / 2) * (1 - k) ** 1.2;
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
    sh.uniforms.uCling = { value: amount };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSW=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vSW; uniform float uCling;
float sh2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float svn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(sh2(i),sh2(i+vec2(1,0)),f.x),mix(sh2(i+vec2(0,1)),sh2(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ vec2 sp=vec2(vSW.x+vSW.z*0.7, vSW.y); float sn=svn(sp*6.5)*0.5+svn(sp*21.0)*0.5; float nb=(1.0-smoothstep(2.0,14.0,length(vSW-cameraPosition)))*0.02;
  float hm=smoothstep(0.9,3.0,vSW.y)*(1.0-smoothstep(11.0,16.0,vSW.y)*0.3);
  float up=smoothstep(0.7,0.85,abs(normalize(cross(dFdx(vSW),dFdy(vSW))).y)); float cl=smoothstep(0.52+nb,0.64+nb,sn)*hm*uCling*step(0.0,vSW.y)*up;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.93,0.96,1.0),cl);
  totalEmissiveRadiance+=vec3(0.78,0.84,0.96)*cl; }`);
  };
  const pk = mat.customProgramCacheKey; mat.customProgramCacheKey = () => (pk ? pk.call(mat) : '') + key; mat.needsUpdate = true;
  return mat;
}
