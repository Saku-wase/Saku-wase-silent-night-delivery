// The street outside: a foggy East End terrace, 1888. Our house is No. 28 (x 0..5.5).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { tex, rnd, rndSlots } from './textures.js';
import { FONT, fitFont } from './fonts.js';
import { pbr, metricBox, metricUV } from './pbr.js';
import { W, HW, FL2 } from './level.js';
import * as SN from './snow.js';
import { winAtlas, winUV, winCell, hearthFlicker } from './winatlas.js';
import { buildLane, roundSign } from './lane.js';
import { buildSceneDecals } from './decals.js';
import { LANE_Z, FZ, START } from './stageconst.js';
import { LANE } from './stagedata.js';
import * as LS from './lampstate.js';
import { mb, me } from './rndmark.js';
import RNDK from './stage/rndk.json';
export { START };   // one source: src/stageconst.js
export const ROOF_Y = 6.4, RIDGE_Y = 8.4, RIDGE_Z = 5.5;
export const roofY = (z) => z < RIDGE_Z ? ROOF_Y + z / RIDGE_Z * (RIDGE_Y - ROOF_Y) : RIDGE_Y - (z - RIDGE_Z) / (11 - RIDGE_Z) * (RIDGE_Y - ROOF_Y);
export const CHIMNEY = { x: 0, z: 2.6 };

const Fz = FZ;   // plane of every terrace facade (street side)
const I0 = -3, X0 = I0 * W;   // the terrace starts at x -16.5 (the railway viaduct and Stage A's main road take the space west of it)
const XC = (X0 + 38.5) / 2, XL = 38.5 - X0;
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// extruded profile along world x, centred on x=0; pts are [p, y] with p = projection toward the street (-z) from z=0
function prof(pts, len) {
  const s = new THREE.Shape(); pts.forEach(([p, y], i) => i ? s.lineTo(-p, y) : s.moveTo(-p, y));
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false });
  g.translate(0, 0, -len / 2); g.rotateY(-Math.PI / 2); return g;
}
// world-space metric UVs for merged geometry (so brick courses line up between pieces)
function worldUV(g) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), az = Math.abs(n.getZ(i));
    if (az > 0.5) uv.setXY(i, p.getX(i), p.getY(i)); else if (ax > 0.5) uv.setXY(i, p.getZ(i), p.getY(i)); else uv.setXY(i, p.getX(i), p.getZ(i));
  }
  uv.needsUpdate = true;
}
function rod(p0, p1, r, seg = 5) {
  const d = new THREE.Vector3().subVectors(p1, p0), len = d.length();
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  const m = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5); g.translate(m.x, m.y, m.z); return g;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const canv = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
// crown-glass ripple normal map (green, wavy)
const rippleN = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), id = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = x / 256 * 6.2832, v = y / 256 * 6.2832;
    const dx = Math.cos(u * 2 + Math.sin(v * 3)) * 0.5 + Math.cos(u * 5 + v) * 0.2, dy = Math.cos(v * 2 + Math.sin(u * 3)) * 0.5 + Math.cos(v * 4 - u) * 0.2;
    const nx = -dx * 0.45, ny = -dy * 0.45, l = Math.hypot(nx, ny, 1), o = (y * 256 + x) * 4;
    id.data[o] = (nx / l * 0.5 + 0.5) * 255; id.data[o + 1] = (ny / l * 0.5 + 0.5) * 255; id.data[o + 2] = (1 / l * 0.5 + 0.5) * 255; id.data[o + 3] = 255;
  }
  g.putImageData(id, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
})();
const litTex = canv(64, 96, (g, w, h) => {
  g.fillStyle = '#6a4520'; g.fillRect(0, 0, w, h);
  const r = g.createRadialGradient(w / 2, h * 0.35, 2, w / 2, h * 0.4, h * 0.7); r.addColorStop(0, '#d89a50'); r.addColorStop(1, 'rgba(106,69,32,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h);
  g.fillStyle = '#3a2210'; g.fillRect(0, 0, 10, h); g.fillRect(w - 10, 0, 10, h); g.fillStyle = '#5a3818'; g.fillRect(10, 0, 3, h); g.fillRect(w - 13, 0, 3, h);
  g.fillStyle = '#ffd9a0'; g.beginPath(); g.arc(w / 2, 22, 4, 0, 7); g.fill(); g.fillStyle = '#1a0e06'; g.fillRect(w / 2 - 1, 0, 2, 18);
});
const snowRoofTex = canv(256, 64, (g, w, h) => {
  const id = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const f = y / h, n = hash(x * 0.37, y * 0.91) * 0.6 + hash(x * 0.11, y * 0.2) * 0.4; const o = (y * w + x) * 4; const a = n < 1.1 - f * 1.15 ? 255 : 0; id.data[o] = 205; id.data[o + 1] = 212; id.data[o + 2] = 220; id.data[o + 3] = a; }
  g.putImageData(id, 0, 0);
});
snowRoofTex.wrapS = THREE.RepeatWrapping; snowRoofTex.repeat.set(24, 1);

// Sky band all the way round: soot-brown sky, factory glow on the horizon, chimneys and smoke.
const skyTex = tex(1024, 256, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#1a2230"); gr.addColorStop(0.45, "#1a2740"); gr.addColorStop(0.75, '#222f48'); gr.addColorStop(1, '#27314a');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { const cx = rnd() * w, cy = 60 + rnd() * 110, rx = 80 + rnd() * 120, ry = 10 + rnd() * 16; for (let k = 0; k < 4; k++) { g.fillStyle = 'rgba(70,86,118,.045)'; g.beginPath(); g.ellipse(cx, cy, rx * (1 - k * 0.2), ry * (1 - k * 0.2), 0, 0, 7); g.fill(); } }   // soft banks (no hard edges)
  // the moon, the low roofline, chimneys and smoke are real geometry now (stagedeco.skyline): only the soft banks stay in the texture
});

export function buildExterior(scene, colliders, interact) {
  const L = (o) => new THREE.MeshLambertMaterial(o);
  const B = (o) => new THREE.MeshBasicMaterial(o);
  const inv = B({ visible: false });
  const add = (geo, mat, x, y, z, col) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); scene.add(m);
    if (col) colliders.push({ x0: x - col[0] / 2, x1: x + col[0] / 2, z0: z - col[1] / 2, z1: z + col[1] / 2, y0: 0, y1: 20 });
    return m;
  };
  const box = (w, h, d, mat, x, y, z, col = false) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, col ? [w, d] : null);
  const BG = (w, h, d) => new THREE.BoxGeometry(w, h, d);

  // ---------- merge buffers: everything static and facade-like is collected here and merged per material ----------
  let smokeTex = null;
  const bufs = {}, streaks = [];
  const WUV = new Set(['brick', 'stone', 'iron']);
  const put = (key, g, x = 0, y = 0, z = 0, ry = 0) => {
    if (ry) g.rotateY(ry); g.translate(x, y, z);
    if (g.index) g = g.toNonIndexed();
    if (WUV.has(key)) worldUV(g);
    (bufs[key] ||= []).push(g);
  };
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x141a1a, roughness: 0.32, metalness: 0, normalMap: rippleN, normalScale: new THREE.Vector2(0.05, 0.05), transparent: true, opacity: 0.82, depthWrite: false });
  SN.frostGlass(glassMat);
  const mats = {
    brick: SN.clingSnow(pbr('slumped_mortar_brick', { tile: 1, tint: 0xc8b088, vertexColors: true }).clone(), 1),
    stone: pbr('stone_tiles_02', { tile: 1, tint: 0xb5ab98 }),
    paint0: L({ color: 0x9a9484 }), paint1: L({ color: 0x2c3a30 }), paint2: L({ color: 0x4a2222 }),
    door0: L({ color: 0x0e0d0c }), door1: L({ color: 0x1d2a22 }), door2: L({ color: 0x3a1416 }),
    glass: glassMat, iron: pbr('rusty_painted_metal', { tile: 0.5, tint: 0x555555 }),
    lit: B({ map: winAtlas }), litH: B({ map: winAtlas }), amber: B({ color: 0xa8702f }), dark: B({ color: 0x070606 }),
    brass: L({ color: 0x8a6a2a }), wreath: L({ color: 0x1e3a20 }), red: L({ color: 0x9a1a1a }), board: pbr('weathered_planks', { tile: 0.6, tint: 0x6a5a48 }), pubgreen: L({ color: 0x1a2a20 }),
  };
  function tintBrick(g) {
    const p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      let k = 0.92;
      if (y < 0.9) k -= 0.5 * (1 - y / 0.9);
      if (y < 6.9) k -= 0.4 * sm(5.6, 6.5, y); else k -= 0.45 * sm(6.9, 9.3, y);
      for (let s = 0; s < streaks.length; s++) { const [sx, sy] = streaks[s], dx = Math.abs(x - sx); if (dx < 0.2 && y < sy && y > sy - 1.4) k -= 0.3 * (1 - dx / 0.2) * (1 - (sy - y) / 1.4); }
      k *= 0.86 + 0.14 * hash(Math.floor(x * 1.3), Math.floor(y * 1.1));
      k = Math.max(0.2, k); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }
  function flush() {
    for (const k in bufs) { const g = mergeGeometries(bufs[k]); if (!g) continue; if (k === 'brick') tintBrick(g); { const fm = new THREE.Mesh(g, mats[k]); fm.layers.enable(2); if (k === 'litH') fm.onBeforeRender = () => hearthFlicker(mats.litH); scene.add(fm); } }
  }

  mb('ext.ground');
  // ---------- A1 ground ----------
  // lit lantern positions (x, z of the lamp head): warm pools are baked into road + flag colour
  // data: stage/lane.blend (prop.lantern.*): [x, side, lit]; the wall of `side` fixes z. The count of LIT ones is the PointLight count (fixed at 5 by the exporter)
  const lanterns = LANE.byType('lantern').map((it) => [it.x, it.p && it.p.side !== undefined ? it.p.side : 1, it.p && it.p.lit === false ? 0 : 1, it.id, it.p && it.p.light]);   // + id and the `light` state (src/lampstate.js)
  const nLit = lanterns.filter((l) => l[2]).length;
  const lampXZ = lanterns.map(([x, side]) => [x, side > 0 ? Fz - 0.55 : LANE_Z + 0.75 + 0.55]);
  const litXZ = lampXZ.filter((_, i) => lanterns[i][2]);
  lanterns.forEach(([x, , lit, id, light], i) => { if (lit) LS.register({ id, area: 'lane', x, y: 3.0, z: lampXZ[i][1], light: light || 'steady' }); });   // looks only: every visual of a lit lantern follows its factor
  // data: stage/lane.blend 05_ground: the street (x0 x1: carriageway, kennel, wet streaks and granite kerbs; the plane is 4 segments per metre), two pavements, the coal-hole covers
  const GL = LANE.ground, street = GL.byType('laneStreet')[0], sx0 = street.x0, sx1 = street.x1, sW = sx1 - sx0, scx = (sx0 + sx1) / 2, sdx = scx - 4, sSeg = Math.round(sW * 4);   // sdx: the noise stays anchored to the world (legacy centre x 4)
  const roadF = litXZ.map(() => 1); let roadDirty = false;   // the lit lanterns' factors as the baked road pools see them
  const pool = (x, z) => { let g = 0; for (const [lx, lz] of litXZ) { const d2 = (x - lx) ** 2 + (z - lz) ** 2; g += Math.exp(-d2 / 2.56); } return Math.min(g, 1.4); };
  // crown profile, s = |distance from road centre|
  const roadH = (s) => s < 0.16 ? -0.04 + 0.02 * (s / 0.16) ** 2 : -0.02 + 0.055 * sm(0.16, 0.75, s) - 0.015 * sm(0.75, 1.3, s);
  // crowned carriageway with a rounded kennel down the middle; r,g = dark wet cobble albedo (+ lamp pools), b = wheel-track wetness mask
  const rg = new THREE.PlaneGeometry(sW, 2.6, sSeg, 26); rg.rotateX(-Math.PI / 2);
  { const rp = rg.attributes.position, rc = new Float32Array(rp.count * 3), roadK = new Float64Array(rp.count), roadG = litXZ.map(() => new Float64Array(rp.count));
    for (let i = 0; i < rp.count; i++) {
      const zl = rp.getZ(i), s = Math.abs(zl), x = rp.getX(i) + sdx, wx = x + 4, wz = zl - 2.3;
      rp.setY(i, roadH(s));
      const n = 0.5 + 0.5 * Math.sin(x * 3.1 + zl * 5.3) * Math.sin(x * 1.7 + 1);
      const track = Math.exp(-(((s - 0.62) / 0.17) ** 2));
      let k = 0.32 + 0.08 * n; k *= 1 - 0.35 * track;
      const patch = hash(Math.floor(wx * 0.7), zl > 0 ? 1 : 2) > 0.55 ? 1 : 0;
      k += 0.25 * sm(1.05, 1.3, s) * patch;
      k *= 0.9 + 0.1 * hash(Math.floor(x * 4), Math.floor(zl * 4));
      roadK[i] = k; litXZ.forEach(([lx, lz], q) => { roadG[q][i] = Math.exp(-((wx - lx) ** 2 + (wz - lz) ** 2) / 2.56); }); rc[i * 3 + 2] = track;
    }
    // the warm pools under the lit lanterns are baked into the vertex colour (r, g): repainted when a lantern's factor changes (same formula as before, factor 1 = the old values)
    const roadPaint = () => {
      for (let i = 0; i < rp.count; i++) {
        let g = 0; for (let q = 0; q < roadG.length; q++) g += roadF[q] * roadG[q][i];
        const pl = Math.min(g, 1.4), cool = 1 - Math.min(1, pl), f = 1 + 0.9 * pl, k = roadK[i];
        rc[i * 3] = k * f * (1.0 * Math.min(1, pl) + 0.85 * cool + 0.0); rc[i * 3 + 1] = k * f * (0.75 * Math.min(1, pl) + 0.9 * cool);
      }
    };
    roadPaint(); LS.onAfter(() => { if (roadDirty) { roadDirty = false; roadPaint(); rg.attributes.color.needsUpdate = true; } });
    rg.setAttribute('color', new THREE.BufferAttribute(rc, 3)); rg.computeVertexNormals(); metricUV(rg, 'y'); }
  const roadMat = pbr('square_cobblestone', { tile: 0.6, standard: true, rough: true, roughness: 0.42, vertexColors: true, normalScale: 1.8 }).clone();
  roadMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRW=(modelMatrix*vec4(transformed,1.)).xyz;');
    const FN = `varying vec3 vRW;
float rh2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float rvn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rh2(i),rh2(i+vec2(1,0)),f.x),mix(rh2(i+vec2(0,1)),rh2(i+vec2(1,1)),f.x),f.y);}`;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FN)
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= vec3(vColor.r, vColor.g, vColor.g * vColor.g / max(vColor.r, 0.02));')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor *= mix(1.0, 0.3, vColor.b);\n { float jz = 1.0 - smoothstep(0.86, 0.96, texture2D(normalMap, vNormalMapUv).z * 2.0 - 1.0); float sk = 1.0 - smoothstep(0.12, 0.5, abs(vRW.z + 2.3)); roughnessFactor *= mix(1.0, 0.6, jz * sk); }')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { vec3 nj = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0; diffuseColor.rgb *= mix(0.5, 1.0, smoothstep(0.86, 0.96, nj.z));\n float jt = 1.0 - smoothstep(0.86, 0.96, nj.z); float sa = abs(vRW.z + 2.3); float nk = smoothstep(0.7, 1.2, sa) + (1.0 - smoothstep(0.1, 0.5, sa));\n float mw = clamp(jt * (0.5 + 0.5 * rvn(vRW.xz / 0.7)) * (1.0 + 0.8 * nk), 0.0, 1.0);\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .11, .07) * .55, mw); }');
  };
  roadMat.customProgramCacheKey = () => 'roadwet2';
  const road = new THREE.Mesh(rg, roadMat);
  road.position.set(scx, 0, -2.3); scene.add(road);
  // kennel follows the road's own height, 4 mm under it, so it never floats
  const kg = new THREE.PlaneGeometry(sW, 0.3, sSeg, 6); kg.rotateX(-Math.PI / 2);
  { const kp = kg.attributes.position; for (let i = 0; i < kp.count; i++) kp.setY(i, roadH(Math.abs(kp.getZ(i))) - 0.004); kg.computeVertexNormals(); }
  const kennel = new THREE.Mesh(kg, new THREE.MeshStandardMaterial({ color: 0x0a0806, roughness: 0.08, metalness: 0 }));
  kennel.position.set(scx, 0, -2.3); scene.add(kennel);
  // C2: wet streaks lying in the kennel and running from each downpipe foot to the kerb channel (one merged decal, one call)
  { let st; rndSlots('ext.ground', [{ id: 'laneStreet', K: RNDK.rnd['ext.ground'][0][1] }], [{ ...street, id: 'laneStreet' }], () => { st = canv(64, 512, (g, w, h) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) { const x = w * (0.18 + 0.64 * rnd()), ww = 1.5 + rnd() * 5, y0 = rnd() * h, ln = 90 + rnd() * 380, gr = g.createLinearGradient(0, y0, 0, y0 + ln); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.2, `rgba(255,255,255,${0.35 + rnd() * 0.5})`); gr.addColorStop(0.8, `rgba(255,255,255,${0.3 + rnd() * 0.5})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - ww / 2, y0, ww, ln); }
      const body = g.createLinearGradient(0, 0, w, 0); body.addColorStop(0, 'rgba(0,0,0,1)'); body.addColorStop(0.3, 'rgba(0,0,0,0)'); body.addColorStop(0.7, 'rgba(0,0,0,0)'); body.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = body; g.fillRect(0, 0, w, h);
    }); });
    st.colorSpace = THREE.NoColorSpace; st.wrapT = THREE.RepeatWrapping;
    const gs = [];
    { const g = new THREE.PlaneGeometry(0.56, sW, 6, sSeg); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI / 2);   // long axis -> x
      const p = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < p.count; i++) { const zl = p.getZ(i), x = p.getX(i); p.setY(i, roadH(Math.abs(zl)) + 0.004 + 0.002 * (0)); p.setX(i, x + scx); p.setZ(i, zl - 2.3); uv.setXY(i, uv.getX(i), (x + sdx + 28) / 4.5); }
      gs.push(g); }
    const pipesX = [0.18, 10.82]; for (let i = I0; i <= 6; i++) if (i !== 0 && i !== 1) pipesX.push(i * W + 0.18);
    pipesX.forEach((x, k) => {   // across the flags to the kerb, then along the channel
      const g = new THREE.PlaneGeometry(0.34 + 0.1 * hash(x, 8), 0.8, 1, 1).rotateX(-Math.PI / 2); g.rotateY((hash(x, 9) - 0.5) * 0.25);
      const uv = g.attributes.uv; for (let v = 0; v < uv.count; v++) uv.setY(v, 0.1 + 0.5 * uv.getY(v) + k * 0.13);
      g.translate(x + 0.1, 0.128, -0.72); gs.push(g);
      const c = new THREE.PlaneGeometry(0.4, 0.3, 1, 1).rotateX(-Math.PI / 2); const cu = c.attributes.uv; for (let v = 0; v < cu.count; v++) cu.setY(v, 0.2 + 0.4 * cu.getY(v) + k * 0.11);
      c.translate(x + 0.1, roadH(1.0) + 0.004, -1.3); gs.push(c);
    });
    const km = new THREE.Mesh(mergeGeometries(gs.map(g => g.index ? g.toNonIndexed() : g)), new THREE.MeshStandardMaterial({ color: 0x0d0b09, roughness: 0.12, metalness: 0, transparent: true, alphaMap: st, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    km.renderOrder = 1; km.layers.enable(2); scene.add(km); }

  // granite kerbs: one instanced profile, 0.9-1.2 m stones, 6 mm gaps, tiny jitter
  { const kerbG = prof([[0.15, -0.03], [-0.15, -0.03], [-0.15, 0.14], [0.13, 0.14], [0.15, 0.12]], 1);
    const list = [];
    for (const side of [1, -1]) { let x = sx0; while (x < sx1) { const len = 0.9 + hash(x, side) * 0.3; list.push([x + len / 2, side, len - 0.006]); x += len; } }
    const im = new THREE.InstancedMesh(kerbG, mats.stone, list.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    list.forEach(([x, side, len], i) => {
      e.set(0, (side < 0 ? Math.PI : 0) + (hash(x, 3) - 0.5) * 0.014, 0); q.setFromEuler(e);
      m4.compose(new THREE.Vector3(x + (hash(x, 5) - 0.5) * 0.006, (hash(x, 7) - 0.5) * 0.006, -2.3 + side * 1.2 * -1 * -1 * 1), q, new THREE.Vector3(len, 1, 1));
      im.setMatrixAt(i, m4); const k = 0.75 + 0.25 * hash(x, 9); im.setColorAt(i, new THREE.Color(k, k, k));
    });
    // our side kerb is at z=-1.1 (side +1), the far side at -3.5
    list.forEach(([x, side], i) => { im.getMatrixAt(i, m4); const p = new THREE.Vector3(), s = new THREE.Vector3(); m4.decompose(p, q, s); p.z = side > 0 ? -1.1 : -3.5; m4.compose(p, q, s); im.setMatrixAt(i, m4); });
    scene.add(im); }
  // pavements raised +0.12: dark bed, then bevelled instanced flags
  const paves = GL.byType('pavement').map(g => ({ x0: g.x0, x1: g.x1, zc: (g.z0 + g.z1) / 2 }));   // the flagged bands (0.95 m wide, raised 0.12): x extent and the centre of the band
  paves.forEach((pv) => box(pv.x1 - pv.x0, 0.105, 0.95, L({ color: 0x14120f }), (pv.x0 + pv.x1) / 2, 0.0525, pv.zc));
  { const fl = [], geos = [0, 1, 2].map((v) => { const g = new RoundedBoxGeometry(0.6, 0.06, 0.9, 1, 0.01); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.9 + v * 0.31, uv.getY(i) * 0.9 + v * 0.17); return g; });
    for (const { x0: px0, x1: px1, zc } of paves) { let x = px0; while (x < px1) { const len = 0.62 + hash(x, zc) * 0.4; if (hash(x, zc + 4) > 0.03) fl.push([x + len / 2, zc, len - 0.005, Math.floor(hash(x, zc + 1) * 3)]); x += len; } }
    for (let v = 0; v < 3; v++) {
      const sub = fl.filter(f => f[3] === v), im = new THREE.InstancedMesh(geos[v], pbr('stone_tiles_02', { tile: 0.8, tint: 0xa8a090 }), sub.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
      sub.forEach(([x, zc, len], i) => { q.setFromEuler(new THREE.Euler((hash(x, 11) - 0.5) * 0.01, (hash(x, 12) - 0.5) * 0.02, (hash(x, 13) - 0.5) * 0.01)); m4.compose(new THREE.Vector3(x, 0.09 + (hash(x, 14) - 0.5) * 0.008, zc + (hash(x, 15) - 0.5) * 0.01), q, new THREE.Vector3(len / 0.6, 1, 0.99)); im.setMatrixAt(i, m4); const k = 0.7 + 0.3 * hash(x, zc + 2), pl = Math.min(1, pool(x, zc)); im.setColorAt(i, new THREE.Color(k * (1 + 0.6 * pl), k * (1 + 0.45 * pl), k * (1.02 - 0.1 * pl))); });
      scene.add(im);
    } }
  // iron coal-hole covers
  { const cs = GL.byType('coalHole').map(g => [g.x, g.z]);
    const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 16), pbr('rusty_painted_metal', { tile: 0.5, tint: 0x666666 }), cs.length), m4 = new THREE.Matrix4();
    cs.forEach(([x, z], i) => { m4.makeTranslation(x, 0.125, z); im.setMatrixAt(i, m4); }); scene.add(im); }

  me('ext.ground');
  // ---------- A2/A3/A4 facade kit ----------
  const back = (xa, xb) => put('dark', new THREE.PlaneGeometry(xb - xa, 6.8).rotateY(Math.PI), (xa + xb) / 2, 3.4, -0.2);
  back(X0, 0); back(11, 38.5);
  const wallPieces = (xa, xb, ya, yb, holes, zc, t) => {
    const bx = (a, b, y0, y1) => { if (b - a > 0.005 && y1 - y0 > 0.005) put('brick', BG(b - a, y1 - y0, t), (a + b) / 2, (y0 + y1) / 2, zc); };
    let cur = xa;
    [...holes].sort((p, q) => p[0] - q[0]).forEach(h => { bx(cur, h[0], ya, yb); bx(h[0], h[1], ya, h[2]); bx(h[0], h[1], h[3], yb); cur = h[1]; });
    bx(cur, xb, ya, yb);
  };
  const sillPts = [[-0.06, 0], [0.06, 0], [0.06, 0.05], [0.07, 0.06], [0.07, 0.122], [-0.06, 0.14]];
  let winN = 0;
  function sashWin(a, b, yb, yt, pk, cols, rows, o = {}) {
    const w = b - a, h = yt - yb, cx = (a + b) / 2, cy = (yb + yt) / 2, zc = Fz + (o.rev || 0.10), pn = 'paint' + pk, iw = w - 0.08;
    put(pn, BG(0.04, h, 0.06), a + 0.02, cy, zc); put(pn, BG(0.04, h, 0.06), b - 0.02, cy, zc);
    put(pn, BG(w, 0.04, 0.06), cx, yt - 0.02, zc); put(pn, BG(w, 0.03, 0.1), cx, yb + 0.015, zc - 0.02);
    const ym = cy, r = Math.min(o.raised || 0, 0.2);
    const sash = (y0, y1, z, topR, botR) => {
      const hh = y1 - y0;
      [-1, 1].forEach(s => put(pn, BG(0.05, hh, 0.04), cx + s * (iw / 2 - 0.025), (y0 + y1) / 2, z));
      put(pn, BG(iw, topR, 0.04), cx, y1 - topR / 2, z); put(pn, BG(iw, botR, 0.04), cx, y0 + botR / 2, z);
      const gx0 = cx - iw / 2 + 0.05, gw = iw - 0.1, gy0 = y0 + botR, gy1 = y1 - topR;
      for (let c = 1; c < cols; c++) put(pn, BG(0.025, gy1 - gy0, 0.025), gx0 + gw * c / cols, (gy0 + gy1) / 2, z - 0.005);
      for (let k = 1; k < rows; k++) put(pn, BG(gw, 0.025, 0.025), cx, gy0 + (gy1 - gy0) * k / rows, z - 0.005);
    };
    sash(ym - 0.02, yt - 0.04, zc - 0.02, 0.05, 0.04);
    sash(yb + 0.03 + r, ym + 0.02 + r, zc, 0.04, 0.06);
    put('glass', new THREE.PlaneGeometry(iw, h - 0.07).rotateY(Math.PI), cx, cy, zc + 0.02);
    if (o.lit) { const wc = winCell(winN++, [3, 8]); put(wc === 1 ? 'litH' : 'lit', winUV(new THREE.PlaneGeometry(w, h).rotateY(Math.PI), wc), cx, cy, -0.2); }
    if (o.boards) {
      for (let k = 0; k < 4; k++) put('board', metricBox(0.22, h + 0.12, 0.03).rotateZ((hash(k, a) - 0.5) * 0.04), a + w * (k + 0.5) / 4, cy, Fz - 0.03);
      [0.25, 0.75].forEach((f, k) => {
        put('board', metricBox(w + 0.14, 0.1, 0.025).rotateZ((hash(k + 7, a) - 0.5) * 0.04), cx, yb + h * f, Fz - 0.055);
        for (let q = 0; q < 4; q++) [-0.04, 0.04].forEach((d) => put('iron', new THREE.BoxGeometry(0.02, 0.02, 0.012), a + w * (q + 0.5) / 4 + d, yb + h * f, Fz - 0.07));
      });
    }
    put('stone', prof(sillPts, w + 0.16), cx, yb - 0.11, Fz);
    SN.slab(w + 0.14, 0.13, cx, yb + 0.018, Fz - 0.005, { ry: Math.PI, h: 0.016 });
    if (o.rooms) { const c = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.2).rotateY(Math.PI), L({ map: roomsTex })); c.position.set(cx + w * 0.12, cy + 0.1, zc + 0.045); scene.add(c); }
    if (o.cracked) { const c = new THREE.Mesh(new THREE.PlaneGeometry(iw * 0.8, h * 0.8).rotateY(Math.PI), new THREE.MeshLambertMaterial({ map: crackTex, transparent: true, alphaTest: 0.1, depthWrite: false })); c.position.set(cx, cy, zc - 0.005); scene.add(c); }
    if (o.lintel) { put('stone', BG(w + 0.3, 0.2, 0.14), cx, yt + 0.1, Fz + 0.045); put('stone', BG(0.16, 0.26, 0.16), cx, yt + 0.12, Fz + 0.045); SN.slab(w + 0.28, 0.12, cx, yt + 0.2, Fz + 0.045, { ry: Math.PI }); }
    else { SN.slab(w + 0.04, 0.11, cx, yt + 0.232, Fz + 0.04, { ry: Math.PI }); const n = Math.max(3, Math.round(w / 0.105)), bw = (w + 0.06) / n; for (let k = 0; k < n; k++) put('brick', BG(bw - 0.006, 0.23, 0.12), a - 0.03 + bw * (k + 0.5), yt + 0.115, Fz + 0.04); }
    streaks.push([a - 0.08, yb], [b + 0.08, yb]);
  }
  const roomsTex = canv(128, 86, (g, w, h) => { g.fillStyle = '#c9b88a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#6a5a3a'; g.lineWidth = 2; g.strokeRect(4, 4, w - 8, h - 8); g.fillStyle = '#1e1810'; g.textAlign = 'center'; g.font = `28px ${FONT.fell}`; g.fillText('ROOMS', w / 2, 38); g.fillText('TO LET', w / 2, 67); });
  const crackTex = canv(256, 256, (g, w, h) => {
    g.save(); g.translate(188, 176); g.rotate(-0.12); g.fillStyle = 'rgba(30,26,18,.9)'; g.beginPath(); g.moveTo(-42, -40); g.lineTo(-10, -48); g.lineTo(18, -38); g.lineTo(44, -44); g.lineTo(38, -6); g.lineTo(46, 22); g.lineTo(30, 46); g.lineTo(2, 38); g.lineTo(-26, 48); g.lineTo(-40, 20); g.lineTo(-34, -8); g.closePath(); g.fill();
    g.fillStyle = 'rgba(176,164,128,.95)'; g.beginPath(); g.moveTo(-38, -36); g.lineTo(-8, -43); g.lineTo(16, -33); g.lineTo(40, -39); g.lineTo(33, -4); g.lineTo(41, 20); g.lineTo(27, 41); g.lineTo(2, 33); g.lineTo(-24, 43); g.lineTo(-36, 18); g.lineTo(-30, -8); g.closePath(); g.fill();
    g.fillStyle = 'rgba(40,34,22,.75)'; for (let y = -30; y < 36; y += 6) g.fillRect(-28, y, 56 - ((y + 30) % 4) * 9, 2);
    g.strokeStyle = 'rgba(70,60,40,.7)'; g.lineWidth = 1.2; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(-34 + rnd() * 68, -40 + rnd() * 20); g.lineTo(-34 + rnd() * 68, 10 + rnd() * 34); g.stroke(); }
    g.restore();
    g.strokeStyle = '#0e0e0e'; g.lineWidth = 1.5; const cx = 95, cy = 95;
    for (let k = 0; k < 9; k++) { let x = cx, y = cy, an = k * 0.7 + rnd() * 0.3; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 4; j++) { x += Math.cos(an) * (18 + rnd() * 22); y += Math.sin(an) * (18 + rnd() * 22); an += (rnd() - 0.5) * 0.7; g.lineTo(x, y); } g.stroke(); }
    g.beginPath(); g.arc(cx, cy, 20, 0, 7); g.stroke(); g.beginPath(); g.arc(cx, cy, 42, 0.3, 4.8); g.stroke();
  });
  const doorTop = (w) => 2.33 + (w / 2 - 0.045);
  const wreathBits = [];
  function doorKit(a, b, dk, pk, lit) {
    const w = b - a, cx = (a + b) / 2, zc = Fz + 0.10, yl = 0.31, yh = 2.3, dn = 'door' + dk, pn = 'paint' + pk, R = w / 2 - 0.045;
    [-1, 1].forEach(s => put(pn, BG(0.045, yh - yl, 0.06), cx + s * (w / 2 - 0.0225), (yl + yh) / 2, zc));
    put(pn, BG(w, 0.05, 0.06), cx, yh + 0.025, zc);
    const lw = w - 0.09; put(dn, BG(lw, yh - yl, 0.05), cx, (yl + yh) / 2, zc);
    const colw = (lw - 0.3) / 2;
    [-1, 1].forEach(s => { const px = cx + s * (colw / 2 + 0.05 + 0.05); put(dn, BG(colw, 0.62, 0.015), px, yl + 0.1 + 0.31 + 0.1, zc - 0.0325); put(dn, BG(colw, 0.62, 0.015), px, yh - 0.1 - 0.31 - 0.08, zc - 0.0325); });
    // semicircular fanlight in a painted surround, 5 radial bars
    const fan = () => { const s = new THREE.Shape(); s.absarc(0, 0, R, 0, Math.PI, false); s.lineTo(R, 0); const g = new THREE.ShapeGeometry(s, 12), u = g.attributes.uv, q = g.attributes.position; for (let k = 0; k < u.count; k++) u.setXY(k, q.getX(k) / (2 * R) + 0.5, q.getY(k) / R); return g; };
    put('glass', fan().rotateY(Math.PI), cx, 2.33, zc + 0.02);
    if (lit) put('amber', fan().rotateY(Math.PI), cx, 2.33, -0.2);
    for (let k = 1; k <= 5; k++) put(pn, BG(R, 0.02, 0.025).translate(R / 2, 0, 0).rotateZ(k * Math.PI / 6), cx, 2.33, zc - 0.005);
    const sp = new THREE.Shape(); sp.moveTo(-R, 0); sp.lineTo(-R, R); sp.lineTo(0, R); for (let t = 1; t <= 12; t++) { const an = Math.PI / 2 + t / 12 * Math.PI / 2; sp.lineTo(R * Math.cos(an), R * Math.sin(an)); }
    put(pn, new THREE.ShapeGeometry(sp).rotateY(Math.PI), cx, 2.33, zc - 0.01);
    const sp2 = new THREE.Shape(); sp2.moveTo(R, 0); sp2.lineTo(R, R); sp2.lineTo(0, R); for (let t = 1; t <= 12; t++) { const an = Math.PI / 2 - t / 12 * Math.PI / 2; sp2.lineTo(R * Math.cos(an), R * Math.sin(an)); }
    put(pn, new THREE.ShapeGeometry(sp2).rotateY(Math.PI), cx, 2.33, zc - 0.01);
    // furniture
    put('brass', new THREE.TorusGeometry(0.035, 0.007, 6, 10), cx, 1.65, zc - 0.045); put('brass', new THREE.SphereGeometry(0.025, 6, 4), cx, 1.72, zc - 0.045);
    put('brass', BG(0.2, 0.05, 0.01), cx, 1.15, zc - 0.036); put('brass', new THREE.SphereGeometry(0.03, 6, 5), cx + lw / 2 - 0.1, 1.05, zc - 0.05);
    // door case: pilasters, frieze, stepped hood
    [-1, 1].forEach(s => { const x = cx + s * (w / 2 + 0.09), top = doorTop(w); put('stone', BG(0.13, top - 0.31, 0.07), x, (0.31 + top) / 2, Fz + 0.025); put('stone', BG(0.17, 0.2, 0.09), x, 0.41, Fz + 0.035); put('stone', BG(0.17, 0.12, 0.09), x, top - 0.06, Fz + 0.035); });
    const top = doorTop(w);
    put('stone', BG(w + 0.42, 0.12, 0.09), cx, top + 0.06, Fz + 0.005); put('stone', BG(w + 0.46, 0.05, 0.14), cx, top + 0.145, Fz - 0.03); put('stone', BG(w + 0.52, 0.04, 0.2), cx, top + 0.19, Fz - 0.08);
    put('stone', BG(w + 0.1, 0.31, 0.25), cx, 0.155, -0.425); put('stone', BG(w + 0.2, 0.25, 0.37), cx, 0.125, -0.485); put('stone', BG(w + 0.3, 0.19, 0.49), cx, 0.095, -0.545);
    SN.slab(w + 0.5, 0.18, cx, top + 0.212, Fz - 0.08, { ry: Math.PI, h: 0.016 });
    SN.slab(w + 0.1, 0.22, cx, 0.31, -0.425, { ry: Math.PI, h: 0.02 }); SN.slab(w + 0.2, 0.1, cx, 0.25, -0.61, { ry: Math.PI, h: 0.016 }); SN.slab(w + 0.3, 0.1, cx, 0.19, -0.73, { ry: Math.PI, h: 0.016 });
    wreathBits.push([cx, 1.75, Fz + 0.01]);
  }
  // drainpipe with collars, hopper head and shoe
  function pipe(x, y1) {
    const z = Fz - 0.065, y0 = 0.12;
    put('iron', new THREE.CylinderGeometry(0.045, 0.045, y1 - y0, 12), x, (y0 + y1) / 2, z);
    for (let y = y0 + 0.9; y < y1; y += 1.8) put('iron', new THREE.CylinderGeometry(0.058, 0.058, 0.05, 12), x, y, z);
    put('iron', new THREE.CylinderGeometry(0.115, 0.05, 0.2, 8), x, y1 + 0.08, z); put('iron', new THREE.CylinderGeometry(0.065, 0.048, 0.14, 12), x, 0.2, z);
    streaks.push([x, y1]);
  }
  function wreathAt(x, y, z) { wreathBits.push([x, y, z]); }
  function plot(i, x0) {
    mb('ext.terrace.p' + i);
    const v = (((i * 7) % 3) + 3) % 3, isPub = i === 2, lit1 = v === 1, lit2 = v === 2;
    const dA = x0 + 0.5, dB = x0 + 1.45, dT = doorTop(dB - dA), zc = Fz + 0.06;
    box(W, 6.8, 0.3, inv, x0 + W / 2, 3.4, -0.15, true);
    const cols = v === 0 ? 2 : 3, rows = v === 0 ? 1 : 2, lintel = (i & 1) === 1;
    const smallG = i === -2 || i === -1, gW = smallG ? [x0 + 3.1, x0 + 4.1, 0.85, 2.35] : [x0 + 2.8, x0 + 4.6, 0.8, 2.4], uW = [x0 + 2.9, x0 + 4.5, FL2 + 0.8, FL2 + 2.3], uN = [x0 + 0.5, x0 + 1.4, FL2 + 0.9, FL2 + 2.2];
    if (!isPub) {
      wallPieces(x0, x0 + W, 0, FL2, [[dA, dB, 0, dT], gW], zc, 0.12);
      doorKit(dA, dB, v, v, v === 0);
      sashWin(gW[0], gW[1], gW[2], gW[3], v, smallG ? 2 : cols, smallG ? 1 : rows, { lit: lit1, lintel, raised: (i * 5 + 3) % 4 === 0 ? 0.15 : 0, boards: i === -3 || i === 4 || i === -1, rooms: i === 5 || i === -2 });
    }
    wallPieces(x0, x0 + W, isPub ? 2.9 : FL2, 6.8, [uW, uN], zc, 0.12);
    sashWin(uW[0], uW[1], uW[2], uW[3], v, cols, rows, { lit: lit2, lintel: !lintel, raised: (i * 3 + 1) % 4 === 0 ? 0.12 : 0, cracked: i === 3 || i === -1 });
    sashWin(uN[0], uN[1], uN[2], uN[3], v, 1, 2, { lintel: !lintel });
    pipe(x0 + 0.18, 6.0);
    if (isPub) pub(x0);
    me('ext.terrace.p' + i);
  }
  // ---------- A8 the Bell: moulded pilasters, panelled risers, mullioned etched glass, gilded fascia, scrolled sign bracket ----------
  const pubLights = [];
  function pub(x0) {
    const zf = -0.6, G = 'pubgreen', cx = x0 + W / 2;
    const frost = canv(512, 340, (g, w, h) => {
      // upper half: dim interior card with a gas glow; lower half: frosted etched glass
      g.fillStyle = '#1a1208'; g.fillRect(0, 0, w, h);
      const gl = g.createRadialGradient(w * 0.5, h * 0.2, 4, w * 0.5, h * 0.2, w * 0.45); gl.addColorStop(0, 'rgba(255,190,100,.75)'); gl.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = gl; g.fillRect(0, 0, w, h * 0.55);
      g.fillStyle = 'rgba(20,10,4,.55)'; g.fillRect(0, h * 0.12, w, 12); g.fillRect(40, h * 0.3, 90, 70); g.fillRect(w - 150, h * 0.28, 110, 80);
      const fr = g.createLinearGradient(0, h * 0.5, 0, h); fr.addColorStop(0, 'rgba(170,120,60,.0)'); fr.addColorStop(0.1, '#9a7240'); fr.addColorStop(1, '#6a4620'); g.fillStyle = fr; g.fillRect(0, h * 0.5, w, h * 0.5);
            g.fillStyle = 'rgba(255,240,210,.3)'; g.fillRect(20, 20, w - 40, 5); g.fillRect(20, h - 26, w - 40, 5);
      g.fillStyle = 'rgba(40,24,10,.8)'; g.textAlign = 'center'; fitFont(g, 'PUBLIC  BAR', FONT.fell, 62, w - 80); g.fillText('PUBLIC  BAR', w / 2, h * 0.76);
    });
    put(G, BG(W, 3.2, 0.3), cx, 1.6, -0.45);
    [[0.17, 0.3], [2.6, 0.44], [5.18, 0.5]].forEach(([dx, pw]) => {
      const x = x0 + dx;
      put(G, BG(pw + 0.06, 0.28, 0.1), x, 0.26, zf - 0.05); put(G, BG(pw, 2.15, 0.08), x, 1.475, zf - 0.04); put('brass', BG(pw + 0.08, 0.14, 0.12), x, 2.62, zf - 0.06); put(G, BG(pw + 0.12, 0.05, 0.13), x, 2.7, zf - 0.065);
    });
    [[x0 + 1.35, 2.0], [x0 + 3.85, 2.0]].forEach(([wx, ww]) => {
      put(G, BG(ww - 0.12, 0.7, 0.03), wx, 0.6, zf - 0.015); put('brass', BG(ww - 0.06, 0.025, 0.035), wx, 0.97, zf - 0.02);
      const fm = new THREE.Mesh(new THREE.PlaneGeometry(ww - 0.08, 1.15).rotateY(Math.PI), L({ map: frost, emissive: 0xffffff, emissiveMap: frost, emissiveIntensity: 0.35 })); fm.position.set(wx, 1.6, zf - 0.03); scene.add(fm);
      [-1, 1].forEach(s => put(G, BG(0.07, 1.62, 0.07), wx + s * (ww / 2 - 0.035), 1.45, zf - 0.035));
      put(G, BG(ww, 0.07, 0.07), wx, 2.26, zf - 0.035); put(G, BG(ww, 0.07, 0.07), wx, 1.0, zf - 0.035); put(G, BG(ww, 0.05, 0.07), wx, 1.88, zf - 0.035);
      [-1, 1].forEach(s => put(G, BG(0.045, 1.2, 0.06), wx + s * ww / 6, 1.26, zf - 0.04)); put(G, BG(0.045, 0.34, 0.06), wx, 2.07, zf - 0.04);
    });
    const st = canv(1024, 128, (g, w, h) => { g.fillStyle = '#0e1a12'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b8924a'; g.lineWidth = 3; g.strokeRect(10, 10, w - 20, h - 20); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; fitFont(g, 'THE  BELL', FONT.fell, 96, w - 120); g.fillStyle = 'rgba(0,0,0,.7)'; g.fillText('THE  BELL', w / 2 + 3, 93); const gr = g.createLinearGradient(0, 28, 0, 100); gr.addColorStop(0, '#f2d890'); gr.addColorStop(1, '#a8802c'); g.fillStyle = gr; g.fillText('THE  BELL', w / 2, 90); });
    put(G, BG(W - 0.2, 0.6, 0.1), cx, 2.93, zf - 0.05);
    const fa = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.34, 0.5).rotateY(Math.PI), L({ map: st, emissive: 0x6a5030, emissiveMap: st, emissiveIntensity: 0.6 })); fa.position.set(cx, 2.93, zf - 0.102); scene.add(fa);
    put('brass', BG(W - 0.2, 0.025, 0.11), cx, 2.63, zf - 0.055); put('brass', BG(W - 0.2, 0.025, 0.11), cx, 3.23, zf - 0.055);
    put(G, prof([[-0.05, 0], [0.1, 0], [0.1, 0.04], [0.16, 0.06], [0.16, 0.12], [0.22, 0.14], [0.22, 0.2], [-0.05, 0.2]], W - 0.1), cx, 3.24, zf - 0.1);
    // sign: scrolled bracket + stay, hanging round board
    const sx = x0 + 0.5, tube = (pts, r) => put('brass', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r, 6));
    tube([V(sx, 3.95, -0.65), V(sx, 3.97, -1.1), V(sx, 3.93, -1.45), V(sx, 3.83, -1.5), V(sx, 3.77, -1.42)], 0.018);
    tube([V(sx, 3.3, -0.65), V(sx, 3.62, -0.9), V(sx, 3.88, -1.2)], 0.012);
    [-1.2, -1.45].forEach(z => put('brass', BG(0.012, 0.16, 0.012), sx, 3.87, z));
    const rs = roundSign('THE|BELL'), gold = L({ color: 0x8a6a2a });
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.04, 16), [gold, L({ map: rs }), L({ map: rs })]); s.rotation.z = Math.PI / 2; s.position.set(sx, 3.45, -1.4); scene.add(s);
    SN.slab(W - 0.1, 0.26, cx, 3.44, zf - 0.17, { ry: Math.PI, h: 0.016 }); SN.slab(0.1, 0.05, sx, 3.785, -1.4, { rz: 0, pad: true, h: 0.02, taper: false });
    const l = new THREE.PointLight(0xffb060, 4, 6, 1.6); l.position.set(x0 + 2.7, 1.5, -1.3); scene.add(l); pubLights.push(l);
    colliders.push({ x0, x1: x0 + W, z0: -0.7, z1: 0, y0: 0, y1: 4 });
  }

  // ---------- terrace row ----------
  for (let i = I0; i <= 6; i++) { if (i === 0 || i === 1) continue; plot(i, i * W); }   // No. 28 (two plots wide) is built separately
  mb('ext.terrace.row');
  // continuous plinth (chamfered), string course at 3.0 m, cornice with dentils and jointed coping
  { const gaps = [[11, 16.5]]; for (let i = I0; i <= 6; i++) if (i !== 0 && i !== 1 && i !== 2) gaps.push([i * W + 0.36, i * W + 1.59]); gaps.push([4.76, 6.24]);
    gaps.sort((a, b) => a[0] - b[0]); let cur = X0;
    const seg = (a, b) => { if (b - a > 0.05) { put('stone', prof([[-0.05, 0], [0.03, 0], [0.03, 0.72], [0, 0.78], [-0.05, 0.78]], b - a), (a + b) / 2, 0, Fz); SN.slab(b - a, 0.08, (a + b) / 2, 0.78, Fz - 0.005, { ry: Math.PI, h: 0.014 }); } };
    gaps.forEach(([a, b]) => { seg(cur, a); cur = b; }); seg(cur, 38.5);
    const sc = [[X0, 11], [16.5, 38.5]]; sc.forEach(([a, b]) => put('stone', prof([[-0.05, 0], [0.05, 0], [0.05, 0.04], [0.07, 0.07], [0.07, 0.12], [-0.05, 0.12]], b - a), (a + b) / 2, 3.0, Fz));
    put('stone', prof([[-0.05, 0], [0.1, 0], [0.1, 0.04], [0.16, 0.07], [0.16, 0.12], [0.24, 0.15], [0.24, 0.2], [0.2, 0.24], [0.2, 0.3], [-0.05, 0.3]], XL), XC, 6.4, Fz);
    sc.forEach(([a, b]) => SN.slab(b - a, 0.12, (a + b) / 2, 3.12, Fz - 0.01, { ry: Math.PI }));
    SN.slab(XL, 0.24, XC, 6.7, Fz - 0.07, { ry: Math.PI, h: 0.02 }); SN.slab(XL, 0.46, XC, 6.87, Fz + 0.06, { ry: Math.PI, h: 0.022, pad: true, step: 0.3 });
    for (let x = X0 + 0.1; x < 38.5; x += 0.14) put('stone', BG(0.07, 0.06, 0.06), x, 6.5, Fz - 0.19);
    for (let x = X0; x < 38.5; x += 0.9) put('stone', BG(0.88, 0.07, 0.5), x + 0.45, 6.835, Fz + 0.06);
  }
  // roof: slate (metric UVs), snow on the lower 40% only, ridge tiles, lead-free for now
  { const len = Math.hypot(RIDGE_Z, RIDGE_Y - ROOF_Y), ang = Math.atan2(RIDGE_Y - ROOF_Y, RIDGE_Z), slateM = pbr('roof_slates_02', { tile: 1.2, tint: 0xa8aeb8 });
    const front = new THREE.Mesh(metricBox(XL, 0.12, len), slateM); front.position.set(XC, (ROOF_Y + RIDGE_Y) / 2, RIDGE_Z / 2); front.rotation.x = -ang; scene.add(front);
    const bk = new THREE.Mesh(metricBox(XL, 0.12, len), slateM); bk.position.set(XC, (ROOF_Y + RIDGE_Y) / 2, RIDGE_Z * 1.5); bk.rotation.x = ang; scene.add(bk);
    const sg = new THREE.PlaneGeometry(XL, len * 0.4).rotateX(-Math.PI / 2);
    const snowR = new THREE.Mesh(sg, new THREE.MeshLambertMaterial({ map: snowRoofTex, alphaTest: 0.5, color: 0xd0d6dc })); snowR.position.set(0, 0.07, -len / 2 + len * 0.2); front.add(snowR);
    SN.slab(XL, 0.2, XC, RIDGE_Y + 0.13, RIDGE_Z, { none: true, pad: true, h: 0.022, step: 0.25, ry: 0, lodAlt: { gaps: 0.5, gapF: 1.4, hard: true } });
    const rt = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.075, 0.075, 0.45, 6).rotateZ(Math.PI / 2), L({ color: 0x2a2c30 }), 120), m4 = new THREE.Matrix4();
    for (let k = 0; k < 120; k++) { m4.makeTranslation(X0 + 0.2 + k * 0.4585, RIDGE_Y + 0.05, RIDGE_Z); rt.setMatrixAt(k, m4); } scene.add(rt);
    // stacks (oversailing courses + cap) and instanced lathe pots with a soot gradient
    const potProf = [[0.09, 0], [0.115, 0.03], [0.11, 0.28], [0.13, 0.36], [0.14, 0.42], [0.12, 0.45], [0.085, 0.43]].map(([r, y]) => new THREE.Vector2(r, y));
    const potG = new THREE.LatheGeometry(potProf, 12), pc = new Float32Array(potG.attributes.position.count * 3);
    for (let k = 0; k < potG.attributes.position.count; k++) { const c = 1 - 0.65 * Math.pow(potG.attributes.position.getY(k) / 0.45, 2); pc[k * 3] = pc[k * 3 + 1] = pc[k * 3 + 2] = c; } potG.setAttribute('color', new THREE.BufferAttribute(pc, 3));
    const pots = new THREE.InstancedMesh(potG, L({ color: 0x8a4a2a, vertexColors: true }), 13 * 5 + 25); let pi = 0; const smokeG = [], dormG = [];
    for (let i = I0; i <= 7; i++) {
      const x = i * W, z = CHIMNEY.z, base = roofY(CHIMNEY.z);
      put('brick', BG(1.0, 3.6, 1.3), x, base + 1.4, z); put('brick', BG(1.08, 0.1, 1.38), x, base + 2.9, z); put('brick', BG(1.14, 0.1, 1.44), x, base + 3.05, z); put('stone', BG(1.2, 0.1, 1.5), x, base + 3.25, z); SN.slab(1.08, 1.34, x, base + 3.302, z, { pad: true, h: 0.025, taper: false });
      const np = 3 + ((i + 9) % 3), x0p = x - (np - 1) * 0.1;
      for (let k = 0; k < np; k++) { const hh = [0.3, 0.45, 0.6][(i + k + 9) % 3]; m4.compose(new THREE.Vector3(x0p + k * 0.2, base + 3.3, z + (k % 2 ? 0.15 : -0.15)), new THREE.Quaternion(), new THREE.Vector3(1, hh / 0.45, 1)); pots.setMatrixAt(pi++, m4); }
      smokeG.push(new THREE.PlaneGeometry(1.2, 2.5).translate(x, base + 3.3 + 1.25 + 0.4, z - 0.1), new THREE.PlaneGeometry(1.2, 2.5).rotateY(Math.PI / 2).translate(x, base + 3.3 + 1.25 + 0.4, z - 0.1));
      if (((i + 5) % 3) === 0) { const dg = new THREE.PlaneGeometry(0.6, 0.8).rotateX(-Math.PI / 2).rotateX(-Math.atan2(RIDGE_Y - ROOF_Y, RIDGE_Z)); dg.translate(x + 2.8, roofY(3.6) + 0.1, 3.6); dormG.push(dg); }
    }
    [8.25, 13.75, 19.25, 24.75, 30.25].forEach((x, si) => {
      put('brick', BG(0.9, 2.4, 0.6), x, 7.7, -0.15); put('brick', BG(1.0, 0.12, 0.7), x, 8.75, -0.15); put('brick', BG(1.06, 0.12, 0.74), x, 8.86, -0.15); put('stone', BG(0.96, 0.06, 0.72), x, 9.1, -0.15); SN.slab(0.86, 0.6, x, 9.132, -0.15, { pad: true, h: 0.022, taper: false });
      const np = 3;
      for (let k = 0; k < np; k++) { const hh = k === 1 ? 0.6 : [0.3, 0.4][(si + k) % 2]; m4.compose(new THREE.Vector3(x - (np - 1) * 0.1 + k * 0.2, 9.13, -0.15 + (k % 2 ? 0 : 0.12)), new THREE.Quaternion(), new THREE.Vector3(1, hh / 0.45, 1)); pots.setMatrixAt(pi++, m4); }
      smokeG.push(new THREE.PlaneGeometry(1.2, 2.5).translate(x, 9.13 + 1.65, -0.25), new THREE.PlaneGeometry(1.2, 2.5).rotateY(Math.PI / 2).translate(x, 9.13 + 1.65, -0.25));
    });
    pots.count = pi; scene.add(pots);
    const smokeT = tex(64, 128, (g, w, h) => { for (let k = 0; k < 14; k++) { const r = g.createRadialGradient(0, 0, 0, 0, 0, 22); r.addColorStop(0, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.save(); g.translate(w / 2 + (rnd() - 0.5) * 18, (k + 0.5) / 14 * h); g.scale(1 + rnd() * 0.6, 1); g.fillStyle = r; g.beginPath(); g.arc(0, 0, 22, 0, 7); g.fill(); g.restore(); } const m = g.createLinearGradient(0, 0, 0, h); m.addColorStop(0, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'destination-in'; const e = g.createLinearGradient(0, 0, 0, h); e.addColorStop(0, '#000'); e.addColorStop(0.15, '#fff'); e.addColorStop(0.7, '#fff'); e.addColorStop(1, '#000'); g.fillStyle = e; g.fillRect(0, 0, w, h); });
    smokeT.wrapS = smokeT.wrapT = THREE.RepeatWrapping; smokeTex = smokeT;
    { const cs = new THREE.Mesh(mergeGeometries(smokeG.map(g => g.toNonIndexed())), new THREE.MeshBasicMaterial({ map: smokeT, color: 0x6a6660, transparent: true, opacity: 0.18, depthWrite: false })); cs.name = 'chimneySmoke'; scene.add(cs); }
    scene.add(new THREE.Mesh(mergeGeometries(dormG.map(g => g.toNonIndexed())), B({ color: 0x5a3a18 }))); }
  function wreath(x, y, z) { wreathBits.push([x, y, z]); }
  wreath(5.5, 1.75, Fz + 0.01);

  me('ext.terrace.row');
  const laneParts = buildLane(scene, colliders);
  mb('ext.no28');

  // ---------- No. 28: the real house, with openings the parlour shows through ----------
  const fz = -0.22, T = 0.16, zc28 = Fz + 0.14, T28 = 0.28;
  const facX = (x0, x1, y0, y1, holes) => {
    const cuts = [[x0, x0]].concat(holes.map(o => [o[0], o[1]])).concat([[x1, x1]]);
    for (let i = 0; i < cuts.length - 1; i++) { const a = cuts[i][1], b = cuts[i + 1][0]; if (b - a > 0.01) box(b - a, y1 - y0, T, inv, (a + b) / 2, (y0 + y1) / 2, fz, true); }
    wallPieces(x0, x1, y0, y1, holes, zc28, T28);
  };
  const dT28 = doorTop(1.0);
  facX(0, HW, 0, FL2, [[0.9, 2.7, 0.8, 2.4], [5.0, 6.0, 0, dT28], [8.3, 10.1, 0.8, 2.4]]);
  facX(0, HW, FL2, 6.8, [[1.0, 2.6, FL2 + 0.8, FL2 + 2.3], [5.0, 6.0, FL2 + 0.9, FL2 + 2.2], [8.4, 10.0, FL2 + 0.8, FL2 + 2.3]]);
  sashWin(0.9, 2.7, 0.8, 2.4, 0, 2, 2, { lintel: false, rev: 0.15 }); sashWin(8.3, 10.1, 0.8, 2.4, 0, 2, 2, { lintel: false, rev: 0.15 });
  sashWin(1.0, 2.6, FL2 + 0.8, FL2 + 2.3, 0, 2, 1, { lintel: true }); sashWin(5.0, 6.0, FL2 + 0.9, FL2 + 2.2, 0, 1, 2, { lintel: true }); sashWin(8.4, 10.0, FL2 + 0.8, FL2 + 2.3, 0, 2, 1, { lintel: true });
  doorKit(5.0, 6.0, 1, 0, false);
  pipe(0.18, 6.0); pipe(10.82, 6.0);
  const door = box(1.0, 2.3, 0.06, inv, 5.5, 1.15, -0.32, true);
  door.userData.action = 'front_out'; door.userData.label = '28番地の玄関'; interact.push(door);
  // (the brass "28" plate is a decal of stage/lane.blend now: face.no28, built by src/decals.js)

  // wreaths (torus 8x16 + bow + berries), merged
  wreathBits.forEach(([x, y, z]) => {
    put('wreath', new THREE.TorusGeometry(0.2, 0.05, 8, 16), x, y, z - 0.1);
    put('red', BG(0.14, 0.08, 0.04), x, y - 0.2, z - 0.16);
    for (let k = 0; k < 6; k++) { const a = k * 1.1 + 0.3; put('red', new THREE.SphereGeometry(0.018, 5, 4), x + Math.cos(a) * 0.2, y + Math.sin(a) * 0.2, z - 0.15); }
  });
  flush();
  { // small drifts against the wall base (pavement top 0.12), not across doorways; the carriageway stays wet
    const doors = []; for (let i = I0; i <= 6; i++) { if (i === 0 || i === 1) continue; doors.push([i * W + 0.4, i * W + 1.6]); } doors.push([4.8, 6.2]);
    const gapsD = doors.sort((a, b) => a[0] - b[0]); let cur = X0 + 0.1;
    const run = (a, b) => { if (b - a > 0.5) SN.drift(b - a, 0.3, 0.06, (a + b) / 2, 0.12, Fz - 0.03, { ry: Math.PI }); };
    for (const [a, b] of gapsD) { run(cur, a); cur = b; } run(cur, 38);
  }
  SN.flush(scene);

  // the ladder (chamfered rails, round rungs). It is NOT standing at No. 28 any more: the player finds a chimney-sweep's ladder at the far end of the lane,
  // carries it over the shoulder and leans it here (ext.ladder.group becomes visible, the 'ladder' hit box then starts the climb)
  const ladderGeo = (len) => { const parts = [];
    [-0.22, 0.22].forEach(dx => parts.push(new THREE.CylinderGeometry(0.035, 0.035, len, 4).rotateY(Math.PI / 4).translate(dx, len / 2, 0)));
    for (let y = 0.3; y < len; y += 0.3) parts.push(new THREE.CylinderGeometry(0.014, 0.014, 0.44, 8).rotateZ(Math.PI / 2).translate(0, y, 0));
    return mergeGeometries(parts); };
  const ladder = new THREE.Group(); scene.add(ladder);
  const lb = { x: 3.3, z: -1.55 }, lt = { y: 6.3, z: -0.45 };
  const lLen = Math.hypot(lt.y, lt.z - lb.z), lAng = Math.atan2(lt.z - lb.z, lt.y);
  ladder.position.set(lb.x, 0, lb.z); ladder.rotation.x = lAng;
  ladder.add(new THREE.Mesh(ladderGeo(lLen), L({ color: 0x6a5038 }))); ladder.visible = false;
  const ladderHit = box(0.9, 2.0, 0.9, B({ visible: false }), lb.x, 1.0, lb.z + 0.25);
  ladderHit.userData.action = 'ladder'; ladderHit.userData.label = '梯子'; interact.push(ladderHit);
  // the chimney-sweep's stash at the dead end of the lane (north wall, by the church gate): a ladder leaning on the wall, brushes, a sooty bucket, a sack
  const stash = new THREE.Group(); scene.add(stash);
  LANE.propColliders.forEach((k) => colliders.push({ ...k }));   // lane props moved into the street (the wall band gives the legacy ones none)
  { const sx = LANE.anchors.stash.x, sz = LANE.anchors.stash.z, len = 4.4, top = { y: 4.1, z: LANE_Z + 0.12 };
    const m = new THREE.Mesh(ladderGeo(len), L({ color: 0x6a5038 })); m.position.set(sx, 0, sz); m.rotation.x = Math.atan2(top.z - sz, top.y); m.rotation.z = 0.05; stash.add(m);
    const soot = L({ color: 0x1c1a18 }), wood = L({ color: 0x5a4430 });
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.34, 10), soot); bucket.position.set(sx + 0.9, 0.17, sz + 0.1); stash.add(bucket);
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), soot); sack.scale.set(1, 0.7, 0.9); sack.position.set(sx + 1.5, 0.2, sz - 0.1); stash.add(sack);
    for (let k = 0; k < 3; k++) { const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.7, 5), wood); stick.position.set(sx - 0.7 - k * 0.12, 0.85, sz - 0.5 + 0.1 * k); stick.rotation.z = 0.12 + 0.03 * k; stash.add(stick);
      const bristle = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.22, 8), soot); bristle.position.set(sx - 0.7 - k * 0.12 - 0.1, 1.7, sz - 0.5 + 0.1 * k); stash.add(bristle); }
    const notice = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.24), L({ map: tex(256, 192, (g, w, h) => { g.fillStyle = '#c8bc98'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(60,40,20,.5)'; g.lineWidth = 3; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#2a1e14'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `46px ${FONT.antique}`; g.fillText('本日', w / 2, 62); fitFont(g, '煙突掃除', FONT.antique, 52, w - 34); g.fillText('煙突掃除', w / 2, 128); }) }));
    notice.position.set(sx + 0.7, 1.35, LANE_Z + 0.31); stash.add(notice);   // on the wall face (the facade stands at z -4.29 here; at +0.07 the notice was buried in the wall)
    const take = box(2.0, 2.0, 1.6, B({ visible: false }), sx + 0.2, 1.0, sz); take.userData.action = 'ladder_take'; take.userData.label = '梯子'; interact.push(take);
    stash.userData = { take, ladder: m, x: sx, z: sz };
  }

  me('ext.no28');
  buildSceneDecals(scene);   // data: the police notices, bills and number plate of stage/lane.blend (15_decals), merged per material
  // ---------- A9 gas lanterns: tapered glazed lantern, crown + finial, scrolled bracket; 7 instances ----------
  const lamps = [];
  const glowTex = tex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,236,190,1)'); r.addColorStop(.1, 'rgba(255,190,100,.55)'); r.addColorStop(.3, 'rgba(255,160,70,.2)'); r.addColorStop(.6, 'rgba(255,140,50,.06)'); r.addColorStop(1, 'rgba(255,140,50,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  glowTex.magFilter = THREE.LinearFilter; glowTex.minFilter = THREE.LinearFilter;
  const streak = tex(32, 64, (g) => { const r = g.createRadialGradient(16, 32, 0, 16, 32, 30); r.addColorStop(0, 'rgba(255,190,110,.9)'); r.addColorStop(.4, 'rgba(255,150,70,.35)'); r.addColorStop(1, 'rgba(255,140,50,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 64); });
  streak.magFilter = streak.minFilter = THREE.LinearFilter;
  { const fr = [];
    fr.push(new THREE.CylinderGeometry(0.03, 0.2, 0.1, 4).rotateY(Math.PI / 4).translate(0, 0.23, 0), new THREE.CylinderGeometry(0.12, 0.08, 0.04, 4).rotateY(Math.PI / 4).translate(0, -0.2, 0), new THREE.SphereGeometry(0.03, 6, 5).translate(0, 0.3, 0), new THREE.TorusGeometry(0.025, 0.006, 5, 8).translate(0, 0.35, 0), BG(0.12, 0.2, 0.03).translate(0, 0.1, -0.55));
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sz]) => fr.push(rod(V(sx * 0.113, 0.18, sz * 0.113), V(sx * 0.078, -0.18, sz * 0.078), 0.008, 4)));
    [[V(0, 0.05, -0.55), V(0, 0.2, -0.5), V(0, 0.4, -0.36), V(0, 0.46, -0.16), V(0, 0.4, -0.04), V(0, 0.35, 0)], [V(0, 0.0, -0.55), V(0, -0.12, -0.45), V(0, -0.1, -0.35), V(0, -0.04, -0.34)]].forEach(p => fr.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 16, 0.012, 5)));
    const ironI = new THREE.InstancedMesh(mergeGeometries(fr.map(g => g.index ? g : g.toNonIndexed()).map(g => g.index ? g : (g.setIndex([...Array(g.attributes.position.count).keys()]), g))), L({ color: 0x0f0f0f }), lanterns.length);
    const glI = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.15, 0.105, 0.34, 4).rotateY(Math.PI / 4), B({ color: 0xffd28a }), lanterns.length);
    const maI = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 6, 5), B({ color: 0xfff4d8 }), lanterns.length), m4 = new THREE.Matrix4();
    const reflI = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.25, 1.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: streak, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.35, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), Math.max(1, nLit)); let nRef = 0;
    // faint light cone in the fog under every lit lantern: one instanced open cone, additive, soft edges (fresnel) and a fade toward the ground and toward the eye
    const coneM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
      uniforms: { uT: { value: 0 }, uK: { value: new Float32Array(8).fill(1) } },   // uK: each lantern's factor (indexed by instance)
      vertexShader: 'uniform float uK[8];varying float vK;varying float vH;varying vec3 vN;varying vec3 vV;void main(){vK=uK[gl_InstanceID];vH=-position.y/3.;vec4 wp=modelMatrix*instanceMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);vV=cameraPosition-wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}',
      fragmentShader: 'uniform float uT;varying float vK;varying float vH;varying vec3 vN;varying vec3 vV;void main(){float dv=length(vV);float f=pow(abs(dot(normalize(vN),vV/dv)),1.6);float a=f*(1.-vH*.75)*smoothstep(.0,.12,vH)*smoothstep(.5,2.5,dv)*(1.-smoothstep(5.,14.,dv))*(.9+.1*sin(uT*7.+vH*3.));gl_FragColor=vec4(vec3(1.,.7,.36)*a*.075*vK,1.);}' });
    const coneI = new THREE.InstancedMesh(new THREE.ConeGeometry(2.1, 3.0, 20, 1, true).translate(0, -1.5, 0), coneM, Math.max(1, nLit)); let nCone = 0;
    coneI.renderOrder = 3; coneI.onBeforeRender = () => { coneM.uniforms.uT.value = performance.now() / 1000; };
    const white = new THREE.Color(1, 1, 1), tmpC = new THREE.Color(), q0 = new THREE.Quaternion(), p0 = new THREE.Vector3(), s0 = new THREE.Vector3();
    for (let i = 0; i < lanterns.length; i++) { glI.setColorAt(i, white); maI.setColorAt(i, white); }   // instance colour = the lamp factor (glass keeps 5 % when out)
    lanterns.forEach(([x, side, light, lid], i) => {
      const wz = side > 0 ? Fz : LANE_Z + 0.75, out = side > 0 ? -0.55 : 0.55, y = 3.1;
      m4.compose(new THREE.Vector3(x, y, wz + out), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), side > 0 ? Math.PI : 0), new THREE.Vector3(1, 1, 1)); ironI.setMatrixAt(i, m4); glI.setMatrixAt(i, m4); maI.setMatrixAt(i, m4);
      SN.add(new THREE.CylinderGeometry(0.02, 0.125, 0.058, 4).rotateY(Math.PI / 4), x, y + 0.254, wz + out);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.65, fog: false }));
      s.position.set(x, y, wz + out); s.scale.set(1.4, 1.4, 1); s.layers.enable(2); scene.add(s);
      const lz = wz + out, dir = lz > -2.3 ? -1 : 1, rz = lz + dir * 0.85, ry = roadH(Math.min(1.25, Math.abs(rz + 2.3))) + 0.006;   // reflection streak lies on the road, long axis toward the road centre
      m4.compose(new THREE.Vector3(x, ry, rz), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)); if (light) reflI.setMatrixAt(nRef++, m4);
      if (light) { m4.compose(new THREE.Vector3(x, y - 0.1, wz + out), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)); coneI.setMatrixAt(nCone++, m4); }
      if (light) { const l = new THREE.PointLight(0xffb060, 8, 12, 1.4); l.position.set(x, y - 0.1, wz + out); scene.add(l); lamps.push(l);
        const ri = nRef - 1, ci = nCone - 1;   // this lantern's slot in the streak and cone instances (= its place among the lit ones)
        LS.bindFn(LS.get(lid), (f) => {   // everything of this lantern follows one factor: glass, mantle, halo sprite, streak, cone, the PointLight (intensity only: the light stays), the baked pool
          tmpC.setScalar(0.05 + 0.95 * f); glI.setColorAt(i, tmpC); glI.instanceColor.needsUpdate = true; tmpC.setScalar(f); maI.setColorAt(i, tmpC); maI.instanceColor.needsUpdate = true;
          s.material.opacity = 0.65 * f;
          const k = Math.max(f, 1e-3); reflI.setMatrixAt(ri, m4.compose(p0.set(x, ry, rz), q0, s0.set(k, 1, k))); reflI.instanceMatrix.needsUpdate = true;
          coneM.uniforms.uK.value[ci] = f; l.intensity = 8 * f; roadF[ci] = f; roadDirty = true;
        }); }
    });
    reflI.count = nRef; coneI.count = nCone; scene.add(coneI); ironI.layers.enable(2); glI.layers.enable(2); maI.layers.enable(2); scene.add(ironI, glI, maI, reflI); }

  // sky
  const sky = new THREE.Mesh(new THREE.CylinderGeometry(80, 80, 70, 24, 1, true), B({ map: skyTex, side: THREE.BackSide, fog: false }));
  sky.position.set(3, 30, -5); sky.layers.enable(2); scene.add(sky);
  skyTex.wrapS = THREE.RepeatWrapping; skyTex.repeat.set(2, 1);

  // falling snow (follows the player while outside): two depth layers of soft flakes, plus breath puffs
  const snow = SN.makeFlakes(); scene.add(snow);
  const flakeUpdate = snow.update;
  snow.update = (dt, cx, cy, cz, t, cam) => { flakeUpdate(dt, cx, cy, cz, t, cam); if (smokeTex) smokeTex.offset.y = -t * 0.01; };

  return { lamps, snow, sky, ladder: { x: lb.x, z: lb.z, group: ladder }, stash, stranger: laneParts.stranger, pub: { x: 2 * W + W / 2, z: -1.0 } };
}
