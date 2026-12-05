// The far town: Whitechapel and London to the horizon, seen from the roofs, the title roof shot and the opening descent (never at street level).
// Built once at load, procedurally, from a few seeded random streams (no asset files). 9 draw calls, ~110k triangles, no lights, no shadows:
//   ground   one big quad; a 2048 px canvas mask (roads / lamp pools / Thames) is read by the shader, snow lumps are procedural
//   dome     a gradient sky with a warm city glow at the horizon (replaces the 80 m sky cylinder while the town shows)
//   near     InstancedMesh, single terraced houses (one geometry, ~34 tris: walls, pitched roof, 2 stacks) out to NEAR_R
//   mid/far  InstancedMesh, terrace runs 25-80 m long (stretched; 3 stacks / none) from NEAR_R to the edge; windows are procedural in the fragment shader
//   lamps    one THREE.Points, a warm glow per gas lamp along the streets (+ ship lanterns / scaffold braziers)
//   marks    merged landmarks: St Paul's (west), Tower Bridge under construction (south-west), ships, gasholders, factory chimneys, church spires
//   smoke    camera-facing puffs above the factory chimneys
// Shading is a small unlit-style shader fed with the real moon / hemisphere light colours (so it matches the built map in every state) and its own height fog:
// the street smog is a layer (about 7 m scale height), so roofs, chimneys and the dome poke out of it, and the far ring fades to the horizon colour.
import * as THREE from 'three';

const R_TOWN = 1000, NEAR_R = 200, MID_R = 440;
const C0 = { x: -17, z: -28 };                  // centre of the town (the built map's middle)
const MAP_SPAN = 2400, MAP_PX = 2048;           // canvas mask: covers C0 +- 1200 m
const GY = -0.3;                                // ground height (the cinematic ground disc sat here too)
const TAU = Math.PI * 2;
const RF = 0.28;                                // roof rise / wall height

const mulberry = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// 1888 Thames: a meandering band south of the town (z grows to the south, x to the east)
const riverZ = (x) => 585 + 55 * Math.sin(x / 310 + 0.6) + 28 * Math.sin(x / 127 + 2);
const riverHW = (x) => 95 + 18 * Math.sin(x / 190 + 1);

// ---------------------------------------------------------------- shared GLSL
const COMMON = /* glsl */`
uniform vec3 uFog0, uWarm, uMoonDir, uMoonE, uHemiS, uHemiG;
uniform float uRho, uH, uRhoTop, uFar0, uFar1, uFogK, uTime, uComp;
const float PI = 3.14159265;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
vec3 skyFogCol(vec3 dir){ float h = length(dir.xz); float w = clamp(-dir.x / max(h, 1e-3) * .5 + .5, 0., 1.); return uFog0 + uWarm * (.22 + .78 * w * w); }
float fogF(vec3 wp, float k){
  vec3 v = wp - cameraPosition; float d = length(v), dy = wp.y - cameraPosition.y, kk = 1. / uH;
  float f = abs(kk * dy) < 1e-3 ? exp(-kk * cameraPosition.y) : (exp(-kk * cameraPosition.y) - exp(-kk * wp.y)) / (kk * dy);
  float tau = (uRho * d * f + uRhoTop * d) * k;   // k < 1: tall landmarks keep more of their contrast than the street-level houses
  return max(1. - exp(-tau), smoothstep(uFar0, uFar1, d) * min(1., k * 2.));
}
// exposure compensation + 2 LSB triangular dither (the scene target is 8 bit linear: a dark gradient would band without it)
vec3 outC(vec3 c){ vec2 p = gl_FragCoord.xy; float n = h21(p + fract(uTime) * 17.) + h21(p * 1.37 + 5.1) - 1.; return c * uComp + n * (.45 / 255.); }
vec3 fogC(vec3 wp){ return skyFogCol(normalize(wp - cameraPosition)); }
vec3 irr(vec3 N){ return uMoonE * max(dot(N, uMoonDir), 0.) + mix(uHemiG, uHemiS, .5 + .5 * N.y); }
`;

const HOUSE_VS = /* glsl */`
attribute float kind; attribute vec4 aInst; attribute vec3 aCol;
varying vec3 vN, vW, vCol; varying vec4 vInst; varying vec3 vWall; varying float vKind;
void main(){
  mat4 im = instanceMatrix;
  vec3 s = vec3(length(im[0].xyz), length(im[1].xyz), length(im[2].xyz));
  vec4 wp = modelMatrix * im * vec4(position, 1.);
  vW = wp.xyz; vN = normalize(mat3(modelMatrix * im) * (normal / (s * s)));
  vWall = vec3(kind < .5 ? position.x * s.x : position.z * s.z, position.y * s.y, s.y);
  vKind = kind; vCol = aCol; vInst = aInst;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const HOUSE_FS = /* glsl */`
varying vec3 vN, vW, vCol; varying vec4 vInst; varying vec3 vWall; varying float vKind;
${COMMON}
float cvr(float a, float b, float x, float w){ w = max(w, 1e-4); return clamp((min(x + w * .5, b) - max(x - w * .5, a)) / w, 0., 1.); }
void main(){
  vec3 N = normalize(vN); float hs = vInst.x, kind = vKind;
  vec3 alb, em = vec3(0.);
  if (kind < 1.5) {                                   // brick wall (front / back, or the gable of the terrace)
    alb = vCol * (.72 + .55 * vn(vWall.xy * vec2(1.6, 1.2) + hs * 40.));
    alb *= 1. - .35 * smoothstep(5., 12., vWall.y) * vn(vWall.xy * .7);   // soot creeping up under the eaves
    vec2 g = vec2(vWall.x / (kind < .5 ? 2.7 : 3.4) + hs * 17., vWall.y / 3.05);
    vec2 fw = fwidth(g) + 1e-4, cell = floor(g), f = g - cell;
    float cov = cvr(.31, .71, f.x, fw.x) * cvr(.30, .78, f.y, fw.y);
    float hc = h21(cell + floor(hs * 97.) * vec2(13.1, 7.3));
    float lit = step(hc, vInst.y * (kind < .5 ? 1. : .3));
    float avg = smoothstep(.5, 1.3, max(fw.x, fw.y));
    float e = mix(lit * cov, vInst.y * .19, avg);
    float fl = .82 + .18 * sin(uTime * (1.3 + hc * 2.) + hc * 40.);
    em = mix(vec3(1.05, .6, .24), vec3(1., .78, .45), h21(cell * 1.7 + 3.)) * e * fl * 1.25;
    alb = mix(alb, vec3(.010, .014, .026), cov * (1. - avg * .6) * .9);
    if (kind > .5) alb *= .8;
  } else if (kind < 2.5) {                            // slate roof with settled snow
    float ns = vn(vW.xz * .33 + hs * 9.) * .6 + vn(vW.xz * 1.4) * .4;
    float cov = vInst.z * smoothstep(.22, .5, ns + .38) * smoothstep(.45, .7, N.y);
    vec3 sn = vec3(.34, .39, .5) * (.82 + .3 * ns);
    alb = mix(vec3(.03, .034, .045) * (.8 + .5 * vn(vW.xz * 2.5)), sn, cov);
  } else if (kind < 3.5) {                            // chimney stack
    alb = vCol * .55 * (.7 + .6 * vn(vWall.xy * 3.));
  } else {                                            // chimney cap: snow
    alb = vec3(.32, .37, .48);
  }
  vec3 col = alb * irr(N);
  col += alb * vec3(1., .55, .22) * .2 * exp(-(vW.y - ${GY.toFixed(2)}) / 3.5);   // gas-lamp glow on the lower storeys
  float fg = fogF(vW, uFogK);
  col = mix(col, fogC(vW), fg) + em * mix(1., .3, fg);
  gl_FragColor = vec4(outC(col), 1.);
}`;

const LAND_VS = /* glsl */`
attribute vec3 color; varying vec3 vN, vW, vC;
void main(){ vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); vC = color; gl_Position = projectionMatrix * viewMatrix * wp; }`;
const LAND_FS = /* glsl */`
varying vec3 vN, vW, vC;
${COMMON}
void main(){
  vec3 N = normalize(vN); vec3 alb = vC * (.8 + .4 * vn(vW.xz * .3 + vW.y * .2));
  float sn = smoothstep(.55, .85, N.y) * step(2., vW.y);
  alb = mix(alb, vec3(.45, .5, .62), sn * .8);
  vec3 col = alb * irr(N);
  col += alb * vec3(1., .55, .25) * .22 * exp(-max(vW.y, 0.) / 38.);                            // lit from below by the town
  float fg = fogF(vW, uFogK);
  col = mix(col, fogC(vW), fg);
  gl_FragColor = vec4(outC(col), 1.);
}`;

const GROUND_VS = /* glsl */`varying vec3 vW; void main(){ vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`;
const GROUND_FS = /* glsl */`
uniform sampler2D uMap; uniform vec3 uO;
varying vec3 vW;
${COMMON}
void main(){
  vec4 m = texture2D(uMap, (vW.xz - uO.xy) / uO.z);
  float n = vn(vW.xz * .08) * .5 + vn(vW.xz * .33) * .3 + vn(vW.xz * 1.6) * .2;
  vec3 snow = vec3(.24, .28, .37) * (.72 + .4 * n);
  vec3 road = vec3(.075, .07, .08) * (.8 + .4 * n);
  vec3 alb = mix(snow, road, clamp(m.r * 1.2, 0., .85));
  vec3 up = vec3(0., 1., 0.);
  vec3 col = alb * irr(up);
  col += alb * vec3(1., .56, .24) * m.g * .55;                    // gas-lamp pools on the snow
  if (m.b > .02) {                                                 // the river: near-black water with moon glints and the odd lantern shimmer
    float gl = pow(vn(vW.xz * vec2(.9, .35) + vec2(uTime * .06, 0.)), 6.) * .6 + pow(vn(vW.xz * 2.7 - uTime * .05), 10.) * .5;
    vec3 water = vec3(.006, .010, .02) + uMoonE * gl * .025 + vec3(.02, .028, .045) * .35;
    col = mix(col, water, smoothstep(.02, .5, m.b));
  }
  float fg = fogF(vW, uFogK);
  gl_FragColor = vec4(outC(mix(col, fogC(vW), fg)), 1.);
}`;

const DOME_VS = /* glsl */`varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * viewMatrix * (modelMatrix * vec4(position, 1.)); }`;
const DOME_FS = /* glsl */`
varying vec3 vD;
${COMMON}
void main(){
  vec3 d = normalize(vD); float e = d.y;
  vec3 hor = skyFogCol(vec3(d.x, 0., d.z));
  float t = pow(clamp(e * 1.7, 0., 1.), .6);
  vec3 col = mix(hor, vec3(.0035, .0055, .0135), t);
  col += uWarm * .9 * exp(-max(e, 0.) * 22.);                      // the lit town glows into the smog
  vec2 sp = vec2(atan(d.x, d.z) * 190., e * 190.);
  vec2 sc = floor(sp); float hh = h21(sc);
  float star = step(.9965, hh) * smoothstep(.1, .4, e) * (.35 + .65 * h21(sc + 7.)) * (.7 + .3 * sin(uTime * 2. + hh * 99.));
  vec2 sf = fract(sp) - .5; star *= smoothstep(.5, .1, length(sf));
  col += vec3(.55, .62, .85) * star * .5;
  gl_FragColor = vec4(outC(col), 1.);
}`;

const LAMP_VS = /* glsl */`
attribute float aS; attribute vec3 aC; uniform float uPx; varying float vA; varying vec3 vW; varying vec3 vC;
void main(){
  vec4 mv = viewMatrix * vec4(position, 1.); float d = max(-mv.z, .5);
  float px = aS * uPx / d, ps = clamp(px, 2.4, 26.);
  vA = min(1., (px / ps) * (px / ps)) ; vW = position; vC = aC;
  gl_PointSize = ps; gl_Position = projectionMatrix * mv;
}`;
const LAMP_FS = /* glsl */`
varying float vA; varying vec3 vW; varying vec3 vC;
${COMMON}
void main(){
  vec2 c = gl_PointCoord - .5; float r = length(c) * 2.;
  float a = exp(-r * r * 4.) * (1. - smoothstep(.8, 1., r));
  float fg = fogF(vW, 1.);
  gl_FragColor = vec4(vC * (1. - .78 * fg) * uComp, a * vA);
}`;

const SMOKE_VS = /* glsl */`
uniform float uTime;
attribute vec3 aC; attribute vec4 aP; varying vec2 vUv; varying float vA; varying vec3 vW; varying float vSeed;
void main(){
  float ph = fract(aP.y + uTime * aP.z);
  vec3 c = aC + vec3(1.0, .55, .25) * ph * aP.w * 11.;           // drifts east (a westerly), rising
  float sz = aP.x * (.45 + 2.3 * ph);
  vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 wp = c + (r * position.x + u * position.y) * sz;
  vUv = position.xy; vA = sin(ph * 3.14159) * .75; vW = wp; vSeed = aP.y * 17.;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.);
}`;
const SMOKE_FS = /* glsl */`
varying vec2 vUv; varying float vA; varying vec3 vW; varying float vSeed;
${COMMON}
void main(){
  float r = length(vUv);
  float n = vn(vUv * 3. + vSeed) * .6 + vn(vUv * 7. - vSeed) * .4;
  float a = smoothstep(1., .25, r) * (.45 + .75 * n) * vA;
  vec3 col = vec3(.05, .05, .062) + vec3(.07, .035, .014) * (1. - smoothstep(0., 60., vW.y));   // lit from below by the furnaces and the town
  float fg = fogF(vW, 1.);
  gl_FragColor = vec4(mix(col, fogC(vW), fg) * uComp, a * (1. - .35 * fg));
}`;

// ---------------------------------------------------------------- geometry helpers
function houseGeometry(stacks) {   // unit house: x -.5..+.5 (along the terrace), z -.5..+.5 (depth), y 0..1 walls; `kind`: 0 wall, 1 gable, 2 roof, 3 stack, 4 cap
  const P = [], Nn = [], K = [];
  const tri = (a, b, c, n, k) => { for (const v of [a, b, c]) { P.push(...v); Nn.push(...n); K.push(k); } };
  const quad = (a, b, c, d, n, k) => { tri(a, b, c, n, k); tri(a, c, d, n, k); };
  quad([-.5, 0, .5], [.5, 0, .5], [.5, 1, .5], [-.5, 1, .5], [0, 0, 1], 0);
  quad([.5, 0, -.5], [-.5, 0, -.5], [-.5, 1, -.5], [.5, 1, -.5], [0, 0, -1], 0);
  quad([.5, 0, .5], [.5, 0, -.5], [.5, 1, -.5], [.5, 1, .5], [1, 0, 0], 1);
  quad([-.5, 0, -.5], [-.5, 0, .5], [-.5, 1, .5], [-.5, 1, -.5], [-1, 0, 0], 1);
  const ez = .52, nz = new THREE.Vector3(0, ez, RF).normalize();
  quad([-.5, 1, ez], [.5, 1, ez], [.5, 1 + RF, 0], [-.5, 1 + RF, 0], [0, nz.y, nz.z], 2);
  quad([.5, 1, -ez], [-.5, 1, -ez], [-.5, 1 + RF, 0], [.5, 1 + RF, 0], [0, nz.y, -nz.z], 2);
  tri([.5, 1, ez], [.5, 1, -ez], [.5, 1 + RF, 0], [1, 0, 0], 1);
  tri([-.5, 1, -ez], [-.5, 1, ez], [-.5, 1 + RF, 0], [-1, 0, 0], 1);
  for (const [cx, cz, w, d, h] of stacks) {   // stacks: centre x / z, width, depth, height above the ridge
    const y0 = 1 + RF * 0.55, y1 = 1 + RF + h, x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], 3);
    quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], 3);
    quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], 3);
    quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], 3);
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('kind', new THREE.Float32BufferAttribute(K, 1));
  return g;
}

class Merge {   // collects transformed non-indexed geometries with a flat colour into one BufferGeometry
  constructor() { this.p = []; this.n = []; this.c = []; this.tris = 0; }
  add(geo, m, hex) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(m);
    const col = new THREE.Color(hex), p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i++) { this.p.push(p[i]); this.n.push(n[i]); }
    for (let i = 0; i < p.length / 3; i++) this.c.push(col.r, col.g, col.b);
    this.tris += p.length / 9; g.dispose();
  }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return g; }
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const mat = (x, y, z, sx, sy, sz, yaw = 0, rx = 0) => { _e.set(rx, yaw, 0, 'YXZ'); _q.setFromEuler(_e); return _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)).clone(); };
const BOX = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);   // base-anchored unit box
const CYL = (seg) => new THREE.CylinderGeometry(1, 1, 1, seg, 1).translate(0, 0.5, 0);

// ---------------------------------------------------------------- the build
export function createCityscape({ scene, moon, skyFill, boxes, resY }) {   // boxes: [x0, z0, x1, z1] of every mesh of the built map (world XZ)
  const rnd = mulberry(1888);
  const group = new THREE.Group(); group.name = 'cityscape'; group.visible = false;
  const stats = { near: 0, far: 0, lamps: 0, tris: 0, calls: 0 };

  // ---- occupancy grid (5 m cells over C0 +- 1200)
  const CELL = 2.5, GN = MAP_SPAN / CELL, GO = { x: C0.x - MAP_SPAN / 2, z: C0.z - MAP_SPAN / 2 };
  const occ = new Uint8Array(GN * GN);
  const cellOf = (x, z) => { const i = Math.floor((x - GO.x) / CELL), j = Math.floor((z - GO.z) / CELL); return i < 0 || j < 0 || i >= GN || j >= GN ? -1 : j * GN + i; };
  const rectCells = (cx, cz, L, D, yaw, fn, shrink = .15) => {   // the cells whose centre lies inside the oriented rect (long side L along (cos,-sin)); fn(cellIndex) -> false to stop; off-grid -> false
    const c = Math.cos(yaw), s = Math.sin(yaw), hl = L / 2 - shrink, hd = D / 2 - shrink, ex = Math.abs(c) * L / 2 + Math.abs(s) * D / 2, ez = Math.abs(s) * L / 2 + Math.abs(c) * D / 2;
    const i0 = Math.floor((cx - ex - GO.x) / CELL), i1 = Math.floor((cx + ex - GO.x) / CELL), j0 = Math.floor((cz - ez - GO.z) / CELL), j1 = Math.floor((cz + ez - GO.z) / CELL);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = GO.x + (i + .5) * CELL - cx, dz = GO.z + (j + .5) * CELL - cz, u = dx * c - dz * s, v = dx * s + dz * c;
      if (Math.abs(u) > hl || Math.abs(v) > hd) continue;
      if (i < 0 || j < 0 || i >= GN || j >= GN) return false;
      if (fn(j * GN + i) === false) return false;
    }
    return true;
  };
  const rectFree = (cx, cz, L, D, yaw) => rectCells(cx, cz, L, D, yaw, (ci) => occ[ci] === 0, .2);
  const rectMark = (cx, cz, L, D, yaw, v = 1) => { rectCells(cx, cz, L, D, yaw, (ci) => { occ[ci] = v; }, -.6); };   // (a hair oversize: every touched cell)
  const discMark = (x, z, r) => { const i0 = Math.floor((x - r - GO.x) / CELL), i1 = Math.floor((x + r - GO.x) / CELL), j0 = Math.floor((z - r - GO.z) / CELL), j1 = Math.floor((z + r - GO.z) / CELL); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (i < 0 || j < 0 || i >= GN || j >= GN) continue; const cx = GO.x + (i + .5) * CELL - x, cz = GO.z + (j + .5) * CELL - z; if (cx * cx + cz * cz <= r * r) occ[j * GN + i] = 1; } };

  // the built map (never touched): the footprint of every one of its meshes + a margin is reserved, and nothing is generated there (the gaps inside the map's bounds get town)
  const M = 7, exMask = new Uint8Array(GN * GN);
  for (const [x0, z0, x1, z1] of boxes) {
    const i0 = Math.max(0, Math.floor((x0 - M - GO.x) / CELL)), i1 = Math.min(GN - 1, Math.floor((x1 + M - GO.x) / CELL)), j0 = Math.max(0, Math.floor((z0 - M - GO.z) / CELL)), j1 = Math.min(GN - 1, Math.floor((z1 + M - GO.z) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) exMask[j * GN + i] = 1;
  }
  occ.set(exMask);
  const inEx = (x, z) => { const ci = cellOf(x, z); return ci < 0 || exMask[ci] === 1; };
  // the river and its wharf apron stay clear of houses
  for (let x = GO.x; x < GO.x + MAP_SPAN; x += 6) { const z = riverZ(x), hw = riverHW(x); for (let dz = -hw - 4; dz <= hw + 4; dz += 4) discMark(x, z + dz, 4); }

  // ---- landmarks reserve their ground first
  const reserve = (x, z, L, D, yaw = 0) => rectMark(x, z, L, D, yaw, 1);
  const ST_PAUL = { x: -935, z: 55 };
  reserve(ST_PAUL.x, ST_PAUL.z, 230, 120);
  const BR = { x: -470, towers: [riverZ(-470) - 41, riverZ(-470) + 41] };
  const GASH = [[390, -215, 32], [445, -165, 26], [650, -385, 30], [790, -110, 34], [535, 70, 28], [250, 230, 24]];
  GASH.forEach(([x, z, r]) => reserve(x, z, r * 2 + 14, r * 2 + 14));
  const FACT = [[255, -335, 3], [520, -300, 2], [810, -300, 3], [335, -640, 2], [700, -560, 3], [905, -50, 2], [560, 190, 2], [150, -205, 2], [-180, -390, 2], [420, 420, 2]];
  FACT.forEach(([x, z]) => reserve(x, z, 80, 50));

  // ---- streets
  const streets = [];   // {pts:[[x,z]...] (6 m steps), w, major}
  const resample = (f, a, b, step) => { const o = []; for (let t = a; t <= b; t += step) o.push(f(t)); return o; };
  const majors = [
    { w: 17, pts: resample((x) => [x, -158 + 26 * Math.sin(x / 270) + 12 * Math.sin(x / 91)], -1100, 1100, 8) },          // Whitechapel Road / Mile End Road
    { w: 17, pts: resample((x) => [x, 178 + 42 * Math.sin(x / 300 + 1) + 14 * Math.sin(x / 110)], -1100, 1100, 8) },         // Commercial Road
    { w: 14, pts: resample((z) => [-29 + 6 * Math.sin(z / 150), z], -1100, 520, 8) },                                       // the main road (continues the built one)
    { w: 12, pts: resample((x) => [x, -2.3 + 18 * Math.sin(x / 200) + 9 * Math.sin(x / 63)], 30, 1100, 8) },                // the lane eastward
    { w: 15, pts: resample((z) => [250 + 85 * Math.sin(z / 240) + 20 * Math.sin(z / 77), z], -1100, 540, 8) },              // Commercial Street / Brick Lane
    { w: 14, pts: resample((t) => [-350 + t * 0.78, -900 + t], 0, 1400, 8) },                                               // a diagonal (Mile End to the river)
    { w: 13, pts: resample((x) => [x, riverZ(x) - riverHW(x) - 30], -1100, 1100, 8) },                                      // Wapping Wall / Narrow Street along the north bank
    { w: 12, pts: resample((x) => [x, riverZ(x) + riverHW(x) + 30], -1100, 1100, 8) },                                      // the south bank
  ];
  const majG = new Uint8Array(GN * GN);
  for (const m of majors) for (const p of m.pts) { const r = 15, i0 = Math.floor((p[0] - r - GO.x) / CELL), i1 = Math.floor((p[0] + r - GO.x) / CELL), j0 = Math.floor((p[1] - r - GO.z) / CELL), j1 = Math.floor((p[1] + r - GO.z) / CELL); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (i >= 0 && j >= 0 && i < GN && j < GN) majG[j * GN + i] = 1; }
  const nearMajor = (x, z) => { const ci = cellOf(x, z); return ci >= 0 && majG[ci] === 1; };
  const okPoint = (x, z) => Math.hypot(x - C0.x, z - C0.z) < R_TOWN - 25 && !inEx(x, z) && Math.abs(z - riverZ(x)) > riverHW(x) + 8;
  const splitRuns = (pts, ok, minPts = 3) => { const runs = []; let cur = []; for (const p of pts) { if (ok(p)) cur.push(p); else { if (cur.length >= minPts) runs.push(cur); cur = []; } } if (cur.length >= minPts) runs.push(cur); return runs; };
  // majors, with the 6 m spacing the row walker wants
  const re6 = (pts) => { const o = [pts[0]]; let acc = 0; for (let i = 1; i < pts.length; i++) { acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc >= 6) { o.push(pts[i]); acc = 0; } } return o; };
  for (const m of majors) for (const run of splitRuns(re6(m.pts), (p) => okPoint(p[0], p[1]), 4)) streets.push({ pts: run, w: m.w, major: true });
  // irregular grid patches: each owns the ground nearest its centre; its streets stop at the seam to the next patch
  const patches = [];
  { const n = 17; for (let i = 0; i < n; i++) { const a = i * 2.399963 + .3, r = 120 + 880 * Math.sqrt((i + .5) / n); patches.push({ x: C0.x + Math.cos(a) * r * (1 + .1 * (rnd() - .5)), z: C0.z + Math.sin(a) * r * (1 + .1 * (rnd() - .5)), rot: rnd() * Math.PI, bx: 52 + rnd() * 36, bz: 40 + rnd() * 22, w: 6 + rnd() * 2.5, jit: rnd() }); } }
  const owner = (x, z) => { let best = 0, bd = 1e12; for (let i = 0; i < patches.length; i++) { const d = (x - patches[i].x) ** 2 + (z - patches[i].z) ** 2; if (d < bd) { bd = d; best = i; } } return best; };
  patches.forEach((P, pi) => {
    const c = Math.cos(P.rot), s = Math.sin(P.rot);
    for (const axis of [0, 1]) {   // axis 0: lines along u (spaced by bz), axis 1: lines along v (spaced by bx)
      const sp = axis ? P.bx : P.bz;
      for (let k = -14; k <= 14; k++) {
        if (rnd() < .1) continue;
        const off = k * sp + (rnd() - .5) * sp * .25;
        const pts = [];
        for (let t = -700; t <= 700; t += 6) {
          const u = axis ? off : t, v = axis ? t : off;
          pts.push([P.x + c * u - s * v, P.z + s * u + c * v]);
        }
        const ok = (p) => owner(p[0], p[1]) === pi && okPoint(p[0], p[1]) && !nearMajor(p[0], p[1]);
        for (const run of splitRuns(pts, ok, 3)) streets.push({ pts: run, w: P.w * (rnd() < .2 ? 1.5 : 1), major: false });
      }
    }
  });
  // mark every street as road (houses keep off it, plus a pavement)
  for (const st of streets) for (const p of st.pts) discMark(p[0], p[1], st.w / 2 + 1.5);

  // ---- houses along the streets (rows parallel to each street, front row first; the occupancy grid rejects overlaps)
  const near = [], mid = [], far = [];
  const PAL = [0x6b4a34, 0x5a4636, 0x4a3b32, 0x7a5a40, 0x553a2c, 0x6e6252, 0x3f3833, 0x86705a];   // stock brick, soot, red, pale stucco (sRGB; converted below)
  const palC = PAL.map((h) => new THREE.Color(h));
  const lenOf = (pts) => { const c = [0]; for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return c; };
  const sampleAt = (pts, cum, s) => { let lo = 0, hi = cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; } const t = (s - cum[lo]) / Math.max(1e-6, cum[hi] - cum[lo]); return [pts[lo][0] + (pts[hi][0] - pts[lo][0]) * t, pts[lo][1] + (pts[hi][1] - pts[lo][1]) * t]; };
  const placeRows = (st) => {
    const cum = lenOf(st.pts), total = cum[cum.length - 1];
    for (const side of [-1, 1]) for (let r = 0; r < 5; r++) {
      if (r === 1 && rnd() > .97) continue; if (r === 2 && rnd() > .9) continue; if (r === 3 && rnd() > .8) continue; if (r === 4 && rnd() > .5) continue;
      const D = 7.4 + rnd() * 1.6, off = st.w / 2 + 2.6 + r * (D + 1);
      let s = rnd() * 4;
      while (s < total - 4) {
        const mp = sampleAt(st.pts, cum, s + 3); const dc = Math.hypot(mp[0] - C0.x, mp[1] - C0.z);
        const zone = dc < NEAR_R ? 0 : dc < MID_R ? 1 : 2;
        const L = zone === 0 ? 5 + rnd() * 1.3 : zone === 1 ? (4 + Math.floor(rnd() * 3)) * 5.8 : (7 + Math.floor(rnd() * 6)) * 5.8;
        if (s + L > total) break;
        const a = sampleAt(st.pts, cum, s), b = sampleAt(st.pts, cum, s + L), dx = b[0] - a[0], dz = b[1] - a[1], cl = Math.hypot(dx, dz);
        if (cl < L * .8) { s += L; continue; }
        const tx = dx / cl, tz = dz / cl, nx = -tz * side, nz = tx * side;
        const cx = (a[0] + b[0]) / 2 + nx * (off + D / 2), cz = (a[1] + b[1]) / 2 + nz * (off + D / 2), yaw = Math.atan2(-tz, tx);
        if (rnd() < .06) { s += L + 3 + rnd() * 5; continue; }   // a gap: alley / yard / vacant lot
        if (Math.hypot(cx - C0.x, cz - C0.z) < R_TOWN - 10 && rectFree(cx, cz, cl * .97, D, yaw)) {
          rectMark(cx, cz, cl, D, yaw);
          let fl = 1.6 + rnd() * 2.7 + (st.major ? .8 : 0); { const t = smooth(110, 300, dc); fl = Math.min(fl, 2.3 + (fl - 2.3) * t + 2 * t); }   // the rows around the built map stay <= ~2.3 storeys (about 7.4 m + roof): from the ridge (eye 10 m) the eye clears them and sees the town to the horizon; they rise back to full height from ~300 m
          const h = fl * 3.05 + .35;
          const pc = palC[Math.floor(rnd() * palC.length)], tint = .8 + rnd() * .4;
          const lit = (.1 + rnd() * .2) * (st.major ? 1.3 : 1) * (rnd() < .12 ? .25 : 1);
          (zone === 0 ? near : zone === 1 ? mid : far).push({ x: cx, z: cz, yaw, L: cl, h, D, r: pc.r * tint * .72, g: pc.g * tint * .72, b: pc.b * tint * .72, hs: rnd(), lit, snow: .62 + rnd() * .38 });
        }
        s += L + (rnd() < .06 ? 2 + rnd() * 3 : .15);
      }
    }
  };
  streets.forEach(placeRows);

  // ---- gas lamps: along every street, alternating sides (+ the river wharves)
  const lampPos = [], lampSize = [], lampCol = [];
  const addLamp = (x, y, z, size, r, g, b) => { lampPos.push(x, y, z); lampSize.push(size); lampCol.push(r, g, b); };
  for (const st of streets) {
    const cum = lenOf(st.pts), total = cum[cum.length - 1], step = st.major ? 21 : 27; let k = 0;
    for (let s = rnd() * step; s < total; s += step * (.85 + .3 * rnd()), k++) {
      const a = sampleAt(st.pts, cum, s), b = sampleAt(st.pts, cum, Math.min(total, s + 3)), dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
      for (const side of st.major ? [-1, 1] : [(k & 1) ? 1 : -1]) addLamp(a[0] - dz / l * side * (st.w / 2 + .3), 3.7, a[1] + dx / l * side * (st.w / 2 + .3), 3.2, 2.4, 1.3, .55);
    }
  }
  // wharf lanterns along both banks
  for (let x = GO.x + 40; x < GO.x + MAP_SPAN - 40; x += 32) for (const sd of [-1, 1]) { const z = riverZ(x) + sd * (riverHW(x) + 3); if (Math.hypot(x - C0.x, z - C0.z) < R_TOWN - 30) addLamp(x, 3.5, z, 1.4, 2., 1.1, .5); }

  // ---- landmark geometry (merged: one draw call)
  const LM = new Merge();
  const lin = (h) => new THREE.Color(h);
  // St Paul's (nave along x; dome over the crossing; west towers at the west end)
  { const { x, z } = ST_PAUL, stone = 0x5c5a58, dark = 0x45464a, lead = 0x3e444e;
    const lathe = new THREE.LatheGeometry([[0, 0], [16.5, 0], [16.5, 12], [15.2, 12.2], [15.2, 13.4], [13.2, 14], [10, 16.5], [7, 20], [4.2, 24], [3.4, 28], [3.6, 30], [3.3, 33], [3.4, 33.6], [0, 34]].map(([r, y]) => new THREE.Vector2(r, y)), 28);
    LM.add(lathe, mat(x, 28, z, 1, 1, 1), lead);                                     // drum + dome + lantern (28 m up: base of drum on the roof line)
    LM.add(BOX, mat(x, 0, z, 150, 28, 30), stone);                                                   // nave + choir
    LM.add(BOX, mat(x, 0, z, 32, 28, 62), stone);                                                    // transept
    LM.add(BOX, mat(x - 55, 28, z, 150, 3, 28), 0x4a4a4c);                                           // roof band
    for (const dz of [-1, 1]) {                                                                      // west towers
      LM.add(BOX, mat(x - 82, 0, z + dz * 9, 11, 48, 11), stone); LM.add(BOX, mat(x - 82, 48, z + dz * 9, 8, 8, 8), dark); LM.add(CYL(10), mat(x - 82, 56, z + dz * 9, 3.4, 8, 3.4), lead);
    }
    LM.add(new THREE.ConeGeometry(.9, 8, 6).translate(0, 4, 0), mat(x, 62, z, 1, 1, 1), dark);       // ball and cross above the lantern
    LM.add(BOX, mat(x, 62 + 7, z, .6, 7, .6), dark); LM.add(BOX, mat(x, 62 + 10.5, z, 4, .6, .6), dark);
    // colonnade ring on the drum
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; LM.add(BOX, mat(x + Math.cos(a) * 17.4, 28 + 0, z + Math.sin(a) * 17.4, 1.2, 12, 1.2), 0x6a6866); }
  }
  // Tower Bridge under construction (1886-94): two stone towers in scaffolding, no deck, no walkways
  { const stone = 0x6a6256, wood = 0x7a6a50, iron = 0x35383c;
    BR.towers.forEach((tz, ti) => {
      const x = BR.x;
      LM.add(BOX, mat(x, -4, tz, 26, 8, 30), 0x4a4640);                                              // pier in the river
      LM.add(BOX, mat(x, 4, tz, 17, 44 + ti * 6, 17), stone);                                        // masonry shaft (the north tower is a little behind the south)
      const top = 48 + ti * 6;
      LM.add(BOX, mat(x, top, tz, 17, 12 + 14 * (1 - ti), 17), iron);                                 // steel frame waiting for its stone skin
      for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) LM.add(BOX, mat(x + cx * 7.2, top + 0, tz + cz * 7.2, 1.3, 26 + 14 * (1 - ti), 1.3), iron);
      // scaffolding: poles on each face + ledgers every 5 m
      const sh = top + 12;
      for (const face of [0, 1, 2, 3]) { const horiz = face < 2, sgn = face % 2 ? 1 : -1;
        for (let k = -4; k <= 4; k++) LM.add(BOX, mat(horiz ? x + k * 2.2 : x + sgn * 11, 0, horiz ? tz + sgn * 11 : tz + k * 2.2, .7, sh, .7), wood);
        for (let y = 6; y < sh; y += 6) LM.add(BOX, mat(horiz ? x : x + sgn * 11, y, horiz ? tz + sgn * 11 : tz, horiz ? 20 : .7, .7, horiz ? .7 : 20), wood);
      }
      LM.add(BOX, mat(x + 3, top + 12, tz, .8, 30, .8), wood); LM.add(BOX, mat(x + 3 + 7, top + 12 + 27, tz, 16, .7, .7), wood);   // a timber derrick on top
      LM.add(BOX, mat(x - 4, top + 12, tz + 3, .8, 24, .8), wood);
      addLamp(x + 8, top + 8, tz + 9, 2.4, 2.4, 1.2, .45); addLamp(x - 8, top + 4, tz - 9, 2.4, 2.4, 1.2, .45); addLamp(x, 14, tz + 11.5, 2.2, 2.2, 1.1, .45);
    });
  }
  // ships moored along both banks (hull, masts, yards)
  { const hull = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);
    for (let i = 0; i < 38; i++) {
      const x = GO.x + 120 + rnd() * (MAP_SPAN - 240), sd = rnd() < .5 ? -1 : 1, z = riverZ(x) + sd * (riverHW(x) - 16 - rnd() * 14);
      if (Math.hypot(x - C0.x, z - C0.z) > R_TOWN - 40 || Math.abs(x - BR.x) < 50) continue;
      const len = 26 + rnd() * 22, w = 6 + rnd() * 3, yaw = (rnd() - .5) * .08, hc = rnd() < .5 ? 0x24211f : 0x2b2622;
      LM.add(hull, mat(x, 0, z, len, 4.2, w, yaw), hc); LM.add(hull, mat(x - len * .5 - 3, 0.2, z, 7, 3.4, w * .6, yaw), hc);
      const masts = 2 + (rnd() < .6 ? 1 : 0);
      for (let k = 0; k < masts; k++) { const mx = x + (k - (masts - 1) / 2) * len * .3, mh = 20 + rnd() * 14; LM.add(CYL(5), mat(mx, 3, z, .3, mh, .3, yaw), 0x2a2622); LM.add(BOX, mat(mx, 3 + mh * .72, z, .3, .3, w * 1.7, yaw), 0x2a2622); LM.add(BOX, mat(mx, 3 + mh * .45, z, .3, .3, w * 2.1, yaw), 0x2a2622); }
      if (rnd() < .55) addLamp(x + len * .42, 6, z, 1.1, 2., 1.2, .55);
      for (let k = 0; k < 2; k++) addLamp(x - len * .2 + k * len * .4, 4.6, z, 1., 1.6, .95, .5);
    }
  }
  // gasholders: guide-frame cylinders (columns + ring girders) around a lowered bell
  for (const [x, z, r] of GASH) {
    const H = 22 + (r - 24) * .6, n = 20, iron = 0x34373b;
    for (let i = 0; i < n; i++) { const a = i / n * TAU, a2 = (i + 1) / n * TAU, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      LM.add(BOX, mat(px, 0, pz, 1, H, 1, -a), iron);
      const mxp = x + Math.cos((a + a2) / 2) * r, mzp = z + Math.sin((a + a2) / 2) * r, ch = 2 * r * Math.sin(Math.PI / n);
      for (const f of [.34, .67, 1]) LM.add(BOX, mat(mxp, H * f - .4, mzp, ch, .8, .8, -(a + a2) / 2 - Math.PI / 2), iron);
    }
    LM.add(CYL(20), mat(x, 0, z, r - 1.4, H * (.55 + .2 * rnd()), r - 1.4), 0x2c2f33);
    addLamp(x + r + 6, 5, z, 1.4, 2., 1.1, .5);
  }
  // factory chimneys with sheds
  const smokeSrc = [];
  for (const [x, z, n] of FACT) {
    for (let i = 0; i < n; i++) {
      const cx = x + (i - (n - 1) / 2) * 17 + (rnd() - .5) * 6, cz = z + (rnd() - .5) * 18, h = 38 + rnd() * 34, rb = 1.9 + rnd() * .9, rt = rb * (.55 + .1 * rnd());
      LM.add(new THREE.CylinderGeometry(rt, rb, h, 10, 1).translate(0, h / 2, 0), mat(cx, 0, cz, 1, 1, 1), 0x4a3f38); LM.add(new THREE.CylinderGeometry(rt * 1.2, rt, 1.2, 10).translate(0, h + .6, 0), mat(cx, 0, cz, 1, 1, 1), 0x2e2a28);
      smokeSrc.push([cx, h + 1, cz]);
    }
    for (let k = 0; k < 2 + Math.floor(rnd() * 3); k++) {
      const sx = x + (rnd() - .5) * 60, sz = z + (rnd() - .5) * 36, yaw = (Math.floor(rnd() * 4)) * Math.PI / 2 + (rnd() - .5) * .06, sl = 26 + rnd() * 36, sw = 14 + rnd() * 14, sh = 9 + rnd() * 8;
      LM.add(BOX, mat(sx, 0, sz, sl, sh, sw, yaw), 0x2f2c2c);
      LM.add(new THREE.CylinderGeometry(.01, 1, 1, 3, 1).rotateZ(Math.PI / 2).translate(0, 0, 0), mat(sx, sh + sw * .12, sz, sl, sw * .24, sw, yaw), 0x242424);
      for (let w = 0; w < 3; w++) addLamp(sx + (rnd() - .5) * sl * .8, 3 + rnd() * 4, sz + (rnd() - .5) * sw, 1.6, 2., 1.1, .5);
    }
  }
  // church spires scattered through the town
  for (let i = 0, got = 0; i < 80 && got < 9; i++) {
    const a = rnd() * TAU, r = 160 + rnd() * 760, x = C0.x + Math.cos(a) * r, z = C0.z + Math.sin(a) * r;
    if (!rectFree(x, z, 36, 22, 0) || Math.abs(z - riverZ(x)) < riverHW(x) + 30) continue; reserve(x, z, 40, 26); got++;
    const S = .8 + rnd() * .6, st = 0x4a4642;
    LM.add(BOX, mat(x, 0, z, 26 * S, 14 * S, 11 * S), st); LM.add(BOX, mat(x + 14 * S, 0, z, 6 * S, 30 * S, 6 * S), st);
    LM.add(new THREE.ConeGeometry(3.4 * S, 22 * S, 4).translate(0, 11 * S, 0).rotateY(Math.PI / 4), mat(x + 14 * S, 30 * S, z, 1, 1, 1), 0x2f3236);
  }
  stats.markTris = LM.tris; stats.streets = streets.length; stats.streetKm = streets.reduce((a, s2) => a + s2.pts.length * 6, 0) / 1000;

  // ---- ground mask canvas
  const cv = document.createElement('canvas'); cv.width = cv.height = MAP_PX; const cx = cv.getContext('2d');
  { const px = (x) => (x - GO.x) / MAP_SPAN * MAP_PX, pz = (z) => (z - GO.z) / MAP_SPAN * MAP_PX, k = MAP_PX / MAP_SPAN;
    cx.fillStyle = '#000'; cx.fillRect(0, 0, MAP_PX, MAP_PX); cx.globalCompositeOperation = 'lighter'; cx.lineCap = 'round'; cx.lineJoin = 'round';
    cx.strokeStyle = '#f00'; for (const st of streets) { cx.lineWidth = Math.max(1.4, st.w * k * .85); cx.beginPath(); st.pts.forEach((p, i) => i ? cx.lineTo(px(p[0]), pz(p[1])) : cx.moveTo(px(p[0]), pz(p[1]))); cx.stroke(); }
    cx.fillStyle = '#00f'; cx.beginPath(); for (let x = GO.x; x <= GO.x + MAP_SPAN; x += 10) cx.lineTo(px(x), pz(riverZ(x) - riverHW(x))); for (let x = GO.x + MAP_SPAN; x >= GO.x; x -= 10) cx.lineTo(px(x), pz(riverZ(x) + riverHW(x))); cx.closePath(); cx.fill();
    for (let i = 0; i < lampPos.length; i += 3) { if (lampPos[i + 1] > 6) continue; const x = px(lampPos[i]), y = pz(lampPos[i + 2]), r = 6 * k + 1.2; const g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(0,255,0,.55)'); g.addColorStop(1, 'rgba(0,255,0,0)'); cx.fillStyle = g; cx.fillRect(x - r, y - r, r * 2, r * 2); }
  }
  const mapTex = new THREE.CanvasTexture(cv); mapTex.flipY = false; mapTex.colorSpace = THREE.NoColorSpace; mapTex.wrapS = mapTex.wrapT = THREE.ClampToEdgeWrapping; mapTex.anisotropy = 4; mapTex.generateMipmaps = true; mapTex.minFilter = THREE.LinearMipmapLinearFilter;

  // ---- uniforms (shared by every material)
  const U = {
    uFog0: { value: new THREE.Vector3(.0062, .0088, .0215) }, uWarm: { value: new THREE.Vector3(.0068, .0036, .0012) },
    uMoonDir: { value: new THREE.Vector3(22, 30, -20).normalize() }, uMoonE: { value: new THREE.Vector3() }, uHemiS: { value: new THREE.Vector3() }, uHemiG: { value: new THREE.Vector3() },
    uRho: { value: 0.012 }, uH: { value: 7 }, uRhoTop: { value: 0.0013 }, uFar0: { value: 600 }, uFar1: { value: 1500 }, uFogK: { value: 1 }, uTime: { value: 0 }, uPx: { value: 450 }, uComp: { value: 1 },
  };
  // RawShaderMaterial (GLSL ES 3.00): no light / shadow / fog parameters in the program key, so each of these is exactly one program at every quality level
  const PRE_V = 'precision highp float;\nprecision highp int;\nuniform mat4 modelMatrix;\nuniform mat4 viewMatrix;\nuniform mat4 projectionMatrix;\nuniform vec3 cameraPosition;\nin vec3 position;\nin vec3 normal;\n';
  const PRE_F = 'precision highp float;\nprecision highp int;\nuniform mat4 viewMatrix;\nuniform vec3 cameraPosition;\nlayout(location = 0) out highp vec4 fragColor;\n';
  const sm = (vs, fs, extra = {}, o = {}) => new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: PRE_V + (o.inst ? 'in mat4 instanceMatrix;\n' : '') + vs.replace(/\battribute /g, 'in ').replace(/\bvarying /g, 'out '),
    fragmentShader: PRE_F + fs.replace(/\bvarying /g, 'in ').replace(/gl_FragColor/g, 'fragColor').replace(/texture2D\(/g, 'texture('),
    uniforms: { ...U, ...extra }, ...Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'inst')),
  });
  const houseMat = sm(HOUSE_VS, HOUSE_FS, {}, { inst: true }), landMat = sm(LAND_VS, LAND_FS, { uFogK: { value: .42 } });
  const groundMat = sm(GROUND_VS, GROUND_FS, { uMap: { value: mapTex }, uO: { value: new THREE.Vector3(GO.x, GO.z, MAP_SPAN) } });
  const domeMat = sm(DOME_VS, DOME_FS, {}, { side: THREE.BackSide, depthWrite: false, depthTest: false });
  const lampMat = sm(LAMP_VS, LAMP_FS, {}, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const smokeMat = sm(SMOKE_VS, SMOKE_FS, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide });
  for (const m of [houseMat, landMat, groundMat, domeMat, lampMat, smokeMat]) m.userData.roofSnow = true;   // (not a Lambert material: roofsnow.js would skip it anyway)

  const finish = (o, name, order) => { o.name = name; o.frustumCulled = false; o.castShadow = o.receiveShadow = false; o.matrixAutoUpdate = false; o.updateMatrix(); if (order !== undefined) o.renderOrder = order; group.add(o); stats.calls++; return o; };

  // ground
  const gg = new THREE.PlaneGeometry(4400, 4400).rotateX(-Math.PI / 2);
  const ground = finish(new THREE.Mesh(gg, groundMat), 'csGround', -5); ground.position.set(C0.x, GY, C0.z); ground.matrixAutoUpdate = true;
  // sky dome (follows the camera)
  const dome = finish(new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), domeMat), 'csDome', -11); dome.matrixAutoUpdate = true;
  // houses
  const mkInst = (list, geo, name) => {
    const im = new THREE.InstancedMesh(geo, houseMat, Math.max(1, list.length)); im.count = list.length;
    const inst = new Float32Array(list.length * 4), col = new Float32Array(list.length * 3), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    list.forEach((h, i) => { e.set(0, h.yaw, 0); q.setFromEuler(e); m4.compose(_p.set(h.x, GY, h.z), q, _s.set(h.L, h.h, h.D)); im.setMatrixAt(i, m4); inst.set([h.hs, h.lit, h.snow, 0], i * 4); col.set([h.r, h.g, h.b], i * 3); });
    geo.setAttribute('aInst', new THREE.InstancedBufferAttribute(inst, 4)); geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(col, 3));
    im.instanceMatrix.needsUpdate = true; return finish(im, name);
  };
  const gNear = houseGeometry([[-.29, 0, .15, .13, .22], [.25, 0, .15, .13, .18]]), gMid = houseGeometry([[-.36, 0, .035, .1, .22], [0, 0, .035, .1, .2], [.36, 0, .035, .1, .24]]), gFar = houseGeometry([]);
  mkInst(near, gNear, 'csNear'); mkInst(mid, gMid, 'csMid'); mkInst(far, gFar, 'csFar');
  stats.near = near.length; stats.mid = mid.length; stats.far = far.length;
  stats.tris = near.length * (gNear.attributes.position.count / 3) + mid.length * (gMid.attributes.position.count / 3) + far.length * (gFar.attributes.position.count / 3);
  // landmarks
  finish(new THREE.Mesh(LM.build(), landMat), 'csMarks');
  stats.tris += LM.tris;
  // lamps
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(lampPos, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(lampSize, 1)); g.setAttribute('aC', new THREE.Float32BufferAttribute(lampCol, 3));
    finish(new THREE.Points(g, lampMat), 'csLamps'); stats.lamps = lampSize.length; }
  // smoke puffs over the chimneys
  { const P = [], C = [], A = [], corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]], idx = [];
    let vi = 0;
    for (const [x, y, z] of smokeSrc) for (let k = 0; k < 7; k++) {
      const ph = (k + rnd() * .5) / 7, par = [4 + rnd() * 3, ph, .028 + rnd() * .01, .55 + rnd() * .7];
      for (const c of corner) { P.push(c[0], c[1], 0); C.push(x, y, z); A.push(...par); }
      idx.push(vi, vi + 1, vi + 2, vi, vi + 2, vi + 3); vi += 4;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(idx);
    finish(new THREE.Mesh(g, smokeMat), 'csSmoke', 1); stats.tris += idx.length / 3; }

  // ---- per-frame
  const _c = new THREE.Color(), tmp = new THREE.Vector3();
  scene.add(group);
  const api = {
    group, stats, U, on: false, k: 0, dome, materials: [houseMat, landMat, groundMat, domeMat, lampMat, smokeMat],
    // k: 0 at street level .. 1 above the roofs (camera y 3.5 .. 6); the meshes show from y 5 (the zone code decides), the fog / post follow k smoothly
    update(camera, t, lift = 0, exposure = 1.5) {   // lift: the opening's temporary light boost (main.js) -- the town is lit by the plain night values instead
      U.uTime.value = t; U.uComp.value = Math.max(.5, Math.min(1.5, 1.5 / exposure));
      moon.color.getRGB(_c); U.uMoonE.value.set(_c.r, _c.g, _c.b).multiplyScalar(Math.max(0, moon.intensity - lift * 2.2) / Math.PI);
      skyFill.color.getRGB(_c); U.uHemiS.value.set(_c.r, _c.g, _c.b).multiplyScalar(Math.max(0, skyFill.intensity - lift * 2.4) / Math.PI); skyFill.groundColor.getRGB(_c); U.uHemiG.value.set(_c.r, _c.g, _c.b).multiplyScalar(Math.max(0, skyFill.intensity - lift * 2.4) / Math.PI);
      U.uPx.value = resY() / (2 * Math.tan(camera.fov * Math.PI / 360));
      dome.position.copy(camera.position); dome.updateMatrix();
    },
  };
  return api;
}

// the fog the built map gets while the town shows: thin smog above the roofs (so the lane, the chunks and the town share one horizon), the street's own density below
export const CITY_FOG = { low: 0.052, roof: 0.0088, color: new THREE.Color(0.022, 0.03, 0.062) };
export function cityFogDensity(y, k) { return CITY_FOG.low + (CITY_FOG.roof / (1 + Math.max(0, y - 9) * 0.02) - CITY_FOG.low) * k; }
export const cityK = (y) => smooth(3.5, 6.5, y);
