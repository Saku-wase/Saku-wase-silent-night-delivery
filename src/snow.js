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
const bucket = [];
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(1, 1, 1);

// profile pts are [dz, y] (z forward, y up); the shape is extruded along x with ragged per-column heights
function ridge(len, pts, o = {}) {
  const step = o.step || 0.2, n = Math.max(2, Math.ceil(len / step)), P = pts.length, pos = [], uv = [], idx = [];
  const off = rnd() * 10, taper = o.taper !== false;
  for (let i = 0; i <= n; i++) {
    const x = -len / 2 + len * i / n, u = i / n;
    let a = 0.75 + 0.5 * vnoise(i * 0.7 + off, 3.1), f = 0.85 + 0.3 * vnoise(i * 0.9 + off, 7.7);
    if (o.gaps) { const m = Math.min(1, Math.max(0, (vnoise(x * (o.gapF || 0.9) + off, 1.7) - (o.gaps)) * 3.2)); a *= m; f *= 0.5 + 0.5 * m; }
    if (taper) { const t = Math.min(1, Math.min(u, 1 - u) * len / 0.25); a *= 0.35 + 0.65 * t; }
    for (let j = 0; j < P; j++) { pos.push(x, pts[j][1] * a, pts[j][0] * (j === 0 ? 1 : f)); uv.push(x * 1.6 + off, pts[j][0] * 1.6 + j * 0.2); }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < P - 1; j++) { const a = i * P + j, b = a + P; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals(); return g;
}
function place(g, x, y, z, o = {}) {
  _e.set(o.rx || 0, o.ry || 0, o.rz || 0); _q.setFromEuler(_e); _m.compose(new THREE.Vector3(x, y, z), _q, _s);
  if (o.base) _m.premultiply(o.base);
  g.applyMatrix4(_m);
  const ng = g.index ? g.toNonIndexed() : g; ng.computeVertexNormals();
  for (const k of Object.keys(ng.attributes)) if (!['position', 'normal', 'uv'].includes(k)) ng.deleteAttribute(k);
  bucket.push(ng);
}
// thin dusting on a ledge: len along x, depth front-to-back (centred at x,y,z; 'front' = +z, rotate with ry), h = thickness
export function slab(len, d, x, y, z, o = {}) {
  const h = (o.h || 0.012) * 1.5;
  place(ridge(len, o.pad ? [[-d / 2, 0], [-d * 0.4, h], [d * 0.4, h], [d / 2, 0]] : [[-d / 2, 0], [-d / 2, h * 1.1], [d / 2 - 0.008, h * 0.5], [d / 2, 0]], o), x, y, z, o);
}
// small drift against a wall at z (wall side), growing toward +z (rotate with ry for the other side)
export function drift(len, d, h, x, y, z, o = {}) {
  place(ridge(len, [[0, 0], [0.01, h * 0.85], [d * 0.3, h], [d * 0.65, h * 0.4], [d, 0]], { gaps: 0.38, step: 0.24, ...o }), x, y, z, o);
}
// arbitrary geometry (e.g. a cone cap on a lamp)
export function add(g, x, y, z, o = {}) { place(g, x, y, z, o); }
export function flush(scene) {
  if (!bucket.length) return null;
  const g = bucket.length > 1 ? mergeAll(bucket) : bucket[0];
  const m = new THREE.Mesh(g, snowMat); m.name = 'snowDust'; m.receiveShadow = false; scene.add(m); bucket.length = 0; return m;
}
function mergeAll(list) {
  let nv = 0; for (const g of list) nv += g.attributes.position.count;
  const p = new Float32Array(nv * 3), n = new Float32Array(nv * 3), u = new Float32Array(nv * 2); let o = 0;
  for (const g of list) { p.set(g.attributes.position.array, o * 3); n.set(g.attributes.normal.array, o * 3); u.set(g.attributes.uv ? g.attributes.uv.array : new Float32Array(g.attributes.position.count * 2), o * 2); o += g.attributes.position.count; }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.BufferAttribute(p, 3)); r.setAttribute('normal', new THREE.BufferAttribute(n, 3)); r.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return r;
}

// ---------- frost on the outside of window glass ----------
// edge and corner dendrites; returns { map (alpha: clear centre -> opaque frost), emissive (frost brightness) }
export function frostTextures(size = 256) {
  const draw = (g, w, h, alphaMode) => {
    g.fillStyle = alphaMode ? '#d1d1d1' : '#000'; g.fillRect(0, 0, w, h);
    const frostCol = alphaMode ? '#ffffff' : '#e6edf6';
    // soft edge band
    for (const [x0, y0, x1, y1, gx0, gy0, gx1, gy1] of [[0, 0, w, 26, 0, 0, 0, 26], [0, h - 26, w, h, 0, h, 0, h - 26], [0, 0, 26, h, 0, 0, 26, 0], [w - 26, 0, w, h, w, 0, w - 26, 0]]) {
      const gr = g.createLinearGradient(gx0, gy0, gx1, gy1); gr.addColorStop(0, frostCol); gr.addColorStop(1, alphaMode ? '#d1d1d1' : '#000'); g.fillStyle = gr; g.globalAlpha = alphaMode ? 1 : 0.8; g.fillRect(x0, y0, x1 - x0, y1 - y0); g.globalAlpha = 1;
    }
    // corner clouds
    for (const [cx, cy] of [[0, 0], [w, 0], [0, h], [w, h]]) { const gr = g.createRadialGradient(cx, cy, 0, cx, cy, w * 0.4); gr.addColorStop(0, frostCol); gr.addColorStop(0.5, alphaMode ? '#e8e8e8' : '#8b97a8'); gr.addColorStop(1, alphaMode ? '#d1d1d1' : '#000'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
    // fern crystals growing inward from edges and corners
    g.strokeStyle = frostCol; g.lineCap = 'round';
    const fern = (x, y, ang, len, wd, depth) => {
      if (len < 4 || depth > 3) return; const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
      g.lineWidth = wd; g.globalAlpha = alphaMode ? 1 : 0.85; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
      for (let k = 1; k <= 3; k++) { const t = k / 3.4, bx = x + (x2 - x) * t, by = y + (y2 - y) * t; for (const s of [-1, 1]) fern(bx, by, ang + s * (0.8 + rnd() * 0.3), len * (0.42 - 0.04 * k), wd * 0.7, depth + 1); }
      fern(x2, y2, ang + (rnd() - 0.5) * 0.4, len * 0.4, wd * 0.8, depth + 1);
    };
    for (let i = 0; i < 20; i++) { const side = i % 4, t = rnd(); const x = side === 0 ? t * w : side === 1 ? t * w : side === 2 ? 0 : w, y = side === 0 ? 0 : side === 1 ? h : t * h;
      const ang = side === 0 ? Math.PI / 2 : side === 1 ? -Math.PI / 2 : side === 2 ? 0 : Math.PI; fern(x, y, ang + (rnd() - 0.5) * 0.7, 26 + rnd() * 40, 1.6, 0); }
    for (const [cx, cy, a] of [[0, 0, Math.PI / 4], [w, 0, 3 * Math.PI / 4], [0, h, -Math.PI / 4], [w, h, -3 * Math.PI / 4]]) for (let i = 0; i < 5; i++) fern(cx, cy, a + (rnd() - 0.5) * 1.1, 36 + rnd() * 50, 2, 0);
    g.globalAlpha = 1;
  };
  const a = canvasTex(size, size, (g, w, h) => draw(g, w, h, true), false), e = canvasTex(size, size, (g, w, h) => draw(g, w, h, false), true);
  a.wrapS = a.wrapT = e.wrapS = e.wrapT = THREE.ClampToEdgeWrapping;
  return { alpha: a, emissive: e };
}
export function frostGlass(mat) {   // mat: MeshStandardMaterial that is transparent
  const f = frostTextures();
  // the alpha map's green channel scales opacity: centre 0.82 (as before), frosted edges ~1
  mat.alphaMap = f.alpha; mat.opacity = 1; mat.emissiveMap = f.emissive; mat.emissive = new THREE.Color(0xffffff); mat.emissiveIntensity = 1.0; mat.needsUpdate = true; return mat;
}

// ---------- falling flakes (two depth layers) + breath puffs ----------
const flakeTex = canvasTex(64, 64, (g) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(240,246,255,0.75)'); r.addColorStop(1, 'rgba(235,242,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
});
const puffTex = canvasTex(128, 128, (g) => {
  for (let k = 0; k < 9; k++) { const x = 64 + (rnd() - 0.5) * 36, y = 64 + (rnd() - 0.5) * 28, rr = 22 + rnd() * 22, r = g.createRadialGradient(x, y, 0, x, y, rr); r.addColorStop(0, 'rgba(255,255,255,0.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
});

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
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ map: flakeTex, color: 0xeef3fa, size: L.size, sizeAttenuation: true, transparent: true, opacity: L.op, depthWrite: false, alphaTest: 0.01 }));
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
      s.position.set(cx + fwd.x * 0.55, cy - 0.16 + fwd.y * 0.3, cz + fwd.z * 0.55); s.userData.age = 0; s.userData.vx = fwd.x * 0.08; s.userData.vz = fwd.z * 0.08; s.visible = true;
    }
    for (const s of puffs) {
      if (!s.visible) continue; const u = s.userData; u.age += dt; const k = u.age / u.life;
      if (k >= 1) { s.visible = false; continue; }
      s.position.x += u.vx * dt; s.position.z += u.vz * dt; s.position.y += 0.12 * dt;
      const sc = 0.22 + 0.55 * Math.sqrt(k); s.scale.set(sc, sc * 0.8, 1); s.material.opacity = 0.55 * Math.sin(Math.min(1, k * 3.2) * Math.PI / 2) * (1 - k) ** 1.2;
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
