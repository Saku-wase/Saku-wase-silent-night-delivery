// Baked interior irradiance volume: one-bounce approximation of the house PointLights, sampled by every lit material (gated by uGiOn).
import * as THREE from 'three';

export const GI = {
  uGi: { value: null }, uGiOn: { value: 0 }, uGiMin: { value: new THREE.Vector3(0, -0.85, 0) }, uGiSize: { value: new THREE.Vector3(11, 5.8, 11) }, uGiScale: { value: 6 }, uGiFl2: { value: 2.9 },
};
let installed = false;

// patch ShaderChunk once, before any material compiles
export function installGi() {
  if (installed) return; installed = true;
  const C = THREE.ShaderChunk;
  C.common += '\nprecision highp sampler3D;varying vec3 vGiW;\nuniform sampler3D uGi;uniform float uGiOn;uniform vec3 uGiMin;uniform vec3 uGiSize;uniform float uGiScale;uniform float uGiFl2;\n';
  C.worldpos_vertex += '\n{vec4 gw=vec4(transformed,1.);\n#ifdef USE_INSTANCING\ngw=instanceMatrix*gw;\n#endif\nvGiW=(modelMatrix*gw).xyz;}\n';
  C.lights_fragment_maps += '\nif(uGiOn>.5){vec3 wN=inverseTransformDirection(normal,viewMatrix);vec3 g=clamp((vGiW-uGiMin)/uGiSize,0.,1.);g.y=(step(uGiFl2-.05,vGiW.y)+.5)*.5;vec4 gt=texture(uGi,g);irradiance+=gt.rgb*gt.a*mix(.75,1.,wN.y*.5+.5)*uGiScale;}\n';
  // share the (single) uniform objects instead of cloning the 3D texture per material
  for (const k of ['lambert', 'phong', 'standard', 'physical']) Object.assign(THREE.ShaderLib[k].uniforms, GI);
  const clone = THREE.UniformsUtils.clone;
  THREE.UniformsUtils.clone = (src) => { const d = clone(src); for (const k in GI) if (k in src) d[k] = GI[k]; return d; };
}

function segHitsBox(a, b, bx) { // slab test, a->b
  let t0 = 0, t1 = 1;
  const lo = [bx.x0, bx.y0, bx.z0], hi = [bx.x1, bx.y1, bx.z1], p = [a.x, a.y, a.z], d = [b.x - a.x, b.y - a.y, b.z - a.z];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) { if (p[i] < lo[i] || p[i] > hi[i]) return false; continue; }
    let u0 = (lo[i] - p[i]) / d[i], u1 = (hi[i] - p[i]) / d[i]; if (u0 > u1) [u0, u1] = [u1, u0];
    t0 = Math.max(t0, u0); t1 = Math.min(t1, u1); if (t0 > t1) return false;
  }
  return true;
}

export function bakeIrradiance(level, ROOMS, roomAt, FL2) {
  const N = 22, CELL = 0.5, LY = [0.6, FL2 + 0.6], CLAMP = 0.09, MUL = { parlour: 1.2, study: 1.1 };
  GI.uGiFl2.value = FL2;
  const walls = level.colliders.filter(c => c.y1 > 1.5 && Math.min(c.x1 - c.x0, c.z1 - c.z0) < 0.4);
  const lamps = [];
  for (const k in level.lights) { if (k === 'amb') continue; const l = level.lights[k]; if (l.isPointLight) lamps.push({ p: l.position.clone(), c: l.color.clone(), i: l.userData.i0 ?? l.intensity }); }
  const data = new Float32Array(N * N * 2 * 3), room = new Array(N * N * 2);
  const idx = (x, y, z) => ((y * N + z) * N + x);
  const cp = new THREE.Vector3();
  for (let y = 0; y < 2; y++) for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    cp.set((x + .5) * CELL, LY[y], (z + .5) * CELL);
    const here = walls.filter(w => cp.x >= w.x0 && cp.x <= w.x1 && cp.y >= w.y0 && cp.y <= w.y1 && cp.z >= w.z0 && cp.z <= w.z1);
    const mine = walls.filter(w => !here.includes(w));
    let r = 0, g = 0, b = 0;
    for (const L of lamps) {
      if (mine.some(w => segHitsBox(cp, L.p, w))) continue;
      const d2 = cp.distanceToSquared(L.p), f = L.i * 0.35 / (1 + d2 * 0.6);
      r += L.c.r * f; g += L.c.g * f; b += L.c.b * f;
    }
    const e = Math.min(cp.z, 11 - cp.z); if (e < 1.2) { const s = 0.012 * (1 - e / 1.2); r += .55 * s; g += .62 * s; b += .8 * s; }
    const i = idx(x, y, z) * 3; data[i] = r; data[i + 1] = g; data[i + 2] = b;
    room[idx(x, y, z)] = roomAt(cp.x, cp.z, cp.y);
  }
  // blur only between cells of the same room
  const tmp = new Float32Array(data.length);
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < 2; y++) for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
      const c = idx(x, y, z); let s0 = 0, s1 = 0, s2 = 0, n = 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, zz = z + dz; if (xx < 0 || zz < 0 || xx >= N || zz >= N) continue;
        const o = idx(xx, y, zz); if (room[o] !== room[c]) continue;
        s0 += data[o * 3]; s1 += data[o * 3 + 1]; s2 += data[o * 3 + 2]; n++;
      }
      tmp[c * 3] = s0 / n; tmp[c * 3 + 1] = s1 / n; tmp[c * 3 + 2] = s2 / n;
    }
    data.set(tmp);
  }
  const half = new Uint16Array(N * N * 2 * 4);
  for (let i = 0; i < N * N * 2; i++) {
    let r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
    const Y = 0.2126 * r + 0.7152 * g + 0.0722 * b; if (Y > CLAMP) { const k = CLAMP / Y; r *= k; g *= k; b *= k; }  // luminance clamp keeps hue
    half[i * 4] = THREE.DataUtils.toHalfFloat(r); half[i * 4 + 1] = THREE.DataUtils.toHalfFloat(g); half[i * 4 + 2] = THREE.DataUtils.toHalfFloat(b);
    half[i * 4 + 3] = THREE.DataUtils.toHalfFloat(MUL[room[i]] ?? 1);
  }
  const tex = new THREE.Data3DTexture(half, N, N, 2);
  tex.format = THREE.RGBAFormat; tex.type = THREE.HalfFloatType; tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.ClampToEdgeWrapping; tex.unpackAlignment = 1; tex.needsUpdate = true;
  GI.uGi.value = tex;
  return tex;
}
