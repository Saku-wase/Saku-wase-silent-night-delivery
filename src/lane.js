// The far side of the lane: Whitechapel, 1888-ish. A narrow canyon of jettied timber shops (York Shambles),
// tall soot-black stone tenements (Edinburgh closes) and a brick warehouse, all facing +z towards No. 28.
// Static detail is baked into world space and merged per material (see bake/flush below).
import { winAtlas, winUV, winCell } from './winatlas.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { tex, rnd } from './textures.js';
import { pbr, metricBox, metricUV, soot } from './pbr.js';
import { buildClutter } from './clutter.js';
import * as SN from './snow.js';
import { FONT, fitFont } from './fonts.js';
import { VIA_H, VIA_DECK, LANE_Z } from './stageconst.js';
import { LANE } from './stagedata.js';
export { LANE_Z };

function shopWindow(goods) {   // 512x320 painted goods, native resolution, no bars (bars are geometry)
  return tex(512, 320, (g, w, h) => {
    const dark = goods === 'dark';
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, dark ? '#0c0c0e' : '#c8904a'); gr.addColorStop(1, dark ? '#16140f' : '#4a2a10'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(20,10,4,.55)'; for (const y of [120, 215, 300]) g.fillRect(0, y, w, 5);
    const ink = dark ? '#05050a' : '#2a1a0c';
    if (goods === 'meat') for (let i = 0; i < 8; i++) { const x = 30 + i * 60, hh = 40 + rnd() * 30; g.fillStyle = '#3a3028'; g.fillRect(x, 0, 3, 28); g.fillStyle = i % 2 ? '#6a1e16' : '#7e2a1c'; g.beginPath(); g.ellipse(x + 1, 28 + hh * 0.5, 13, hh * 0.5, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,200,170,.25)'; g.fillRect(x - 6, 36, 3, hh * 0.6); }
    if (goods === 'jars') for (let r = 0; r < 3; r++) for (let x = 14; x < w - 20; x += 40) { const c = ['#6a4a1c', '#5a2a1a', '#3a4a2a', '#7a6a3a'][(x / 40 + r) & 3]; g.fillStyle = c; g.fillRect(x, 70 + r * 95 - 40, 26, 40); g.fillStyle = ink; g.fillRect(x + 2, 70 + r * 95 - 46, 22, 7); g.fillStyle = 'rgba(255,240,200,.35)'; g.fillRect(x + 4, 70 + r * 95 - 36, 4, 28); }
    if (goods === 'clothes') for (let x = 20; x < w - 30; x += 70) { g.fillStyle = ink; g.fillRect(x, 22, 50, 5); g.fillStyle = ['#3a2a2e', '#2a3040', '#4a3a2a', '#40302a'][(x / 70) & 3]; g.beginPath(); g.moveTo(x + 4, 27); g.lineTo(x + 46, 27); g.lineTo(x + 56, 190); g.lineTo(x - 6, 190); g.fill(); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(x + 8, 40, 5, 120); }
    if (goods === 'clocks') { let ci = 0; for (let x = 50; x < w - 20; x += 90) for (const [cy, r0] of [[85, 13], [215, 10]]) { const r = r0, kind = [1, 4, 6, 9].indexOf(ci++);
      if (kind < 0) { g.fillStyle = '#6a4a1a'; g.beginPath(); g.arc(x, cy, r + 2, 0, 7); g.fill(); g.fillStyle = '#d8c89a'; g.beginPath(); g.arc(x, cy, r, 0, 7); g.fill(); g.fillStyle = '#1a1208'; g.fillRect(x - 0.5, cy - r + 2, 1.5, r - 2); g.fillRect(x, cy - 0.5, r * 0.6, 1.5); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(x - r * 0.6, cy - r * 0.6, 3, 2); continue; }
      g.strokeStyle = '#b8a060'; g.fillStyle = '#b8a060'; g.lineWidth = 2;
      if (kind === 0) { g.beginPath(); for (let a = 0; a < 6; a++) g.arc(x - 16 + a * 6, cy + 4 + (a % 2) * 5, 5, 0, 7); g.stroke(); g.beginPath(); g.arc(x + 20, cy + 10, 7, 0, 7); g.fill(); }   // watch chain
      else if (kind === 1) { g.fillRect(x - 2, cy - 14, 4, 24); g.fillRect(x - 8, cy + 10, 16, 4); g.fillStyle = '#e8c860'; g.beginPath(); g.ellipse(x, cy - 18, 3, 5, 0, 0, 7); g.fill(); }   // candlestick
      else if (kind === 2) { g.fillStyle = '#2a2a2e'; g.beginPath(); g.moveTo(x - 20, cy + 8); g.lineTo(x + 18, cy + 8); g.lineTo(x + 8, cy - 8); g.lineTo(x - 10, cy - 8); g.fill(); g.fillRect(x - 8, cy - 14, 14, 4); }   // flat-iron
      else { g.fillStyle = '#d8c89a'; g.fillRect(x - 10, cy - 8, 20, 16); g.fillStyle = '#1a1208'; g.fillRect(x - 6, cy - 4, 12, 2); g.fillRect(x - 6, cy + 1, 8, 2); g.strokeStyle = '#1a1208'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 10, cy - 8); g.lineTo(x + 18, cy - 14); g.stroke(); } } }
    if (dark) { g.fillStyle = '#2a2418'; g.fillRect(160, 110, 14, 120); g.fillRect(110, 230, 220, 20); }
    const gl = g.createLinearGradient(0, 0, w, h); gl.addColorStop(0, 'rgba(255,255,255,.10)'); gl.addColorStop(0.4, 'rgba(255,255,255,0)'); g.fillStyle = gl; g.fillRect(0, 0, w, h);
  });
}
const SIGN_NAMES = ['CLOTHIER', 'BUTCHER', 'PAWNBROKER', 'CHANDLER'];
let signAtlas = null;   // one 1024x512 atlas, 4 fascia rows = 1 material for every shop
function signMat(L) {
  if (signAtlas) return signAtlas;
  const t = tex(1024, 512, (g, w) => SIGN_NAMES.forEach((text, r) => {
    const h = 128; g.save(); g.translate(0, r * h); g.fillStyle = '#1d140c'; g.fillRect(0, 0, w, h); g.fillStyle = '#7a5a22'; g.fillRect(0, 0, w, 8); g.fillRect(0, h - 8, w, 8);
    g.strokeStyle = '#7a5a22'; g.lineWidth = 3; g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = '#d8b46a'; g.textAlign = 'center'; g.textBaseline = 'middle'; const sp = text.split('').join(' '); fitFont(g, sp, FONT.fell, 92, w - 90); g.fillText(sp, w / 2, h / 2 + 4); g.restore();
  }));
  return (signAtlas = L({ map: t, emissive: 0x6a5030, emissiveMap: t, emissiveIntensity: 0.45, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
}
const signRow = (geo, r) => { const uv = geo.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (r + 1) / 4 + uv.getY(k) / 4); return geo; };
export function roundSign(text) {
  return tex(256, 256, (g) => {
    g.scale(256 / 48, 256 / 48);
    g.fillStyle = '#0d0d0f'; g.beginPath(); g.arc(24, 24, 23, 0, 7); g.fill();
    g.strokeStyle = '#8a6a2a'; g.lineWidth = 2; g.beginPath(); g.arc(24, 24, 20, 0, 7); g.stroke();
    g.fillStyle = '#cfae6a'; g.textAlign = 'center';
    text.split('|').forEach((t, i, a) => { fitFont(g, t, FONT.fell, 9, 34); g.fillText(t, 24, 27 + (i - (a.length - 1) / 2) * 10); });
  });
}
// leaded diamond-quarry casement glass; lit = warm candle glow
function leadedTex(lit) {
  return tex(512, 512, (g, w, h) => {
    g.fillStyle = lit ? '#8a5a22' : '#0a0b10'; g.fillRect(0, 0, w, h);
    if (lit) { const gr = g.createRadialGradient(w / 2, h * 0.7, 10, w / 2, h * 0.7, w * 0.7); gr.addColorStop(0, '#e8a850'); gr.addColorStop(1, '#5a3612'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
    else { g.fillStyle = 'rgba(80,90,110,.25)'; g.fillRect(40, 30, 90, 200); }
    g.strokeStyle = lit ? '#1c1208' : '#1b1b1e'; g.lineWidth = 6;
    for (let i = -8; i <= 16; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64 + 512, 512); g.stroke(); g.beginPath(); g.moveTo(i * 64, 512); g.lineTo(i * 64 + 512, 0); g.stroke(); }
  });
}
function paintedSign(text, w, h) {   // flaking brewery lettering on brick (alpha)
  return tex(1024, 128, (g, cw, ch) => {
    g.fillStyle = '#c9c0a8'; g.textAlign = 'center'; g.textBaseline = 'middle'; fitFont(g, text, FONT.fell, 100, cw - 60); g.fillText(text, cw / 2, ch / 2);
    g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(0,0,0,${0.4 + rnd() * 0.6})`; g.fillRect(rnd() * cw, rnd() * ch, 3 + rnd() * 16, 2 + rnd() * 8); }
  });
}
function stainTex() {
  return tex(256, 256, (g, w, h) => { for (let i = 0; i < 14; i++) { const x = rnd() * w, wd = 4 + rnd() * 14; const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(14,10,6,.7)'); gr.addColorStop(1, 'rgba(14,10,6,0)'); g.fillStyle = gr; g.fillRect(x, 0, wd, h * (0.3 + rnd() * 0.7)); } });
}
// 1888 police bill posted on the walls
export const policeNotice = tex(32, 44, (g) => {
  g.fillStyle = '#d8ceb4'; g.fillRect(0, 0, 32, 44); g.fillStyle = 'rgba(0,0,0,.15)'; for (let i = 0; i < 30; i++) g.fillRect(rnd() * 32, rnd() * 44, 2, 2);
  g.fillStyle = '#1a1410'; g.font = `7px ${FONT.fell}`; g.textAlign = 'center';
  g.fillText('POLICE', 16, 8); g.fillText('NOTICE', 16, 15); g.font = `4px ${FONT.fell}`;
  for (let y = 21; y < 40; y += 4) g.fillRect(5, y, 22 - (y % 8), 1);
  g.fillStyle = '#7a1a1a'; g.fillRect(4, 40, 24, 1);
  g.fillStyle = 'rgba(40,28,14,.5)'; g.fillRect(0, 0, 32, 1); g.fillRect(0, 43, 32, 1); g.fillRect(0, 0, 1, 44); g.fillRect(31, 0, 1, 44);   // darker paste margin
});
const noticePlane = () => { const g = new THREE.PlaneGeometry(0.45, 0.62, 2, 2), ps = g.attributes.position; for (let i = 0; i < ps.count; i++) if (ps.getX(i) > 0.1 && ps.getY(i) > 0.1) ps.setZ(i, 0.02); else if ((ps.getX(i) > 0.1 && ps.getY(i) > -0.1) || (ps.getY(i) > 0.1 && ps.getX(i) > -0.1)) ps.setZ(i, 0.006); g.computeVertexNormals(); return g; };   // curled top-right corner

function billsTex() {   // layered torn bills, one 256x256 atlas
  return tex(256, 256, (g) => {
    const cols = ['#cfc4a4', '#b8ac8a', '#d8d0b8'];
    [[10, 14, 110, 150], [96, 40, 120, 170], [40, 120, 100, 124]].forEach(([x, y, w, h], k) => {
      g.fillStyle = cols[k]; g.beginPath(); g.moveTo(x, y); for (let i = 1; i <= 8; i++) g.lineTo(x + w * i / 8, y + (i % 2 ? 0 : 5 + rnd() * 8)); g.lineTo(x + w, y + h); for (let i = 7; i >= 0; i--) g.lineTo(x + w * i / 8, y + h - (i % 2 ? 0 : 4 + rnd() * 10)); g.fill();
      g.fillStyle = '#1a1410'; g.textAlign = 'center'; const wd = ['Reward', 'Wanted', 'Notice'][k]; fitFont(g, wd, FONT.frak, 24, w - 30); g.textBaseline = 'alphabetic'; g.fillText(wd, x + w / 2, y + 30);
      for (let yy = y + 38; yy < y + h - 10; yy += 8) g.fillRect(x + 10, yy, w - 20 - (yy % 16), 2);
      g.fillStyle = 'rgba(40,30,16,.3)'; for (let i = 0; i < 6; i++) g.fillRect(x + rnd() * w, y + rnd() * h, 14 + rnd() * 20, 8 + rnd() * 14);
    });
  });
}
function lodgingTex() {
  return tex(256, 64, (g, w, h) => { g.fillStyle = '#2a2018'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a89870'; g.lineWidth = 2; g.strokeRect(4, 4, w - 8, h - 8); g.fillStyle = '#d0c090'; g.textAlign = 'center'; g.textBaseline = 'middle'; fitFont(g, 'LODGINGS 4d', FONT.fell, 34, w - 36); g.fillText('LODGINGS 4d', w / 2, h / 2 + 2);
    g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 8, 1 + rnd() * 4); } });
}
const glowTex = () => tex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 1, 32, 32, 31); r.addColorStop(0, 'rgba(255,200,120,.8)'); r.addColorStop(1, 'rgba(255,160,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });

// ---------- geometry helpers ----------
const keepAttrs = (g, vc) => {
  g = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  if (vc && !g.attributes.color) { const a = new Float32Array(g.attributes.position.count * 3).fill(1); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
  if (!vc && g.attributes.color) g.deleteAttribute('color');
  return g;
};
const colorize = (g, r, gg, b) => { const a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = r; a[i + 1] = gg; a[i + 2] = b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
// scalloped bargeboard of length len, extruded 4 cm
function scallop(len, n) {
  const s = new THREE.Shape(); s.moveTo(0, 0.2); s.lineTo(len, 0.2); const st = len / n; s.lineTo(len, 0.08);
  for (let k = n; k > 0; k--) s.quadraticCurveTo(k * st - st / 2, -0.07, (k - 1) * st, 0.08);
  s.lineTo(0, 0.2); return new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false });
}
// profile in (depth, y) extruded along x, centred on x=0; profile x becomes +z
function alongX(shape, len, bev = false) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: bev, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1, curveSegments: 16 });
  g.rotateY(-Math.PI / 2); g.translate(len / 2, 0, 0); return g;
}
function ovolo(h, d) {
  const s = new THREE.Shape(); s.moveTo(0, -h / 2); s.lineTo(d, -h / 2); s.lineTo(d, h * 0.2); s.quadraticCurveTo(d, h / 2, 0, h / 2); s.lineTo(0, -h / 2); return s;
}
function bracketShape(D, V) {   // knee brace: straight on wall and under beam, concave quarter-ellipse inner edge
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(D, 0); s.lineTo(D, -0.12); s.absellipse(D, -V, D - 0.12, V - 0.12, Math.PI / 2, Math.PI, false, 0); s.lineTo(0, -V); s.lineTo(0, 0); return s;
}
const pendant = (() => { const p = []; for (let k = 0; k <= 10; k++) { const t = k / 10; p.push(new THREE.Vector2(0.02 + 0.035 * Math.sin(t * Math.PI * 2.2) ** 2 + 0.02 * (1 - t), 0.25 - t * 0.25)); } return new THREE.LatheGeometry(p, 8); })();
function archPath(p, x, y0, w, hRect, rad) {   // arched rectangular opening (clockwise over the top)
  p.moveTo(x - w / 2, y0); p.lineTo(x - w / 2, y0 + hRect); p.absarc(x, y0 + hRect, rad, Math.PI, 0, true); p.lineTo(x + w / 2, y0); p.lineTo(x - w / 2, y0);
}

// metre UVs picked per vertex from the dominant normal axis, so extruded reveals and soffits do not streak
function triUV(geo) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const [u, v] = az >= ax && az >= ay ? [p.getX(i), p.getY(i)] : ax >= ay ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getZ(i)];
    uv[i * 2] = u; uv[i * 2 + 1] = v;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo;
}

export function buildLane(scene, colliders) {
  const L = (o) => new THREE.MeshLambertMaterial(o);
  const B = (o) => new THREE.MeshBasicMaterial(o);
  const add = (m, x, y, z, parent = scene) => { m.position.set(x, y, z); parent.add(m); m.receiveShadow = true; return m; };
  const zf = LANE_Z;

  // ---- baking: every static piece is transformed to world space and merged per material ----
  const buckets = new Map();
  let base = new THREE.Matrix4();
  const put = (mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    let g = keepAttrs(geo, mat.vertexColors);
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(base, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1))));
    if (!buckets.has(mat)) buckets.set(mat, []); buckets.get(mat).push(g);
  };
  const bx = (mat, w, h, d, x, y, z, rz = 0) => put(mat, metricBox(w, h, d), x, y, z, 0, 0, rz);
  const rb = (mat, w, h, d, x, y, z, rz = 0) => put(mat, new RoundedBoxGeometry(w, h, d, 1, Math.min(0.01, w / 3, h / 3, d / 3)), x, y, z, 0, 0, rz);
  const flush = () => { for (const [mat, gs] of buckets) { const m = new THREE.Mesh(mergeGeometries(gs), mat); m.receiveShadow = true; m.layers.enable(2); scene.add(m); } buckets.clear(); };

  // light snow on ledges (merged by snow.js); coordinates are local to the current building group
  const sn = (len, d, x, y, z, o = {}) => SN.slab(len, d, x, y, z, { base, ...o });
  const snDrifts = (wd, z0, skips = []) => { let cur = -wd / 2 + 0.15; const ss = skips.slice().sort((a, b) => a[0] - b[0]); const run = (a, b) => { if (b - a > 0.5) SN.drift(b - a, 0.3, 0.06, (a + b) / 2, 0.12, z0, { base }); }; for (const [a, b] of ss) { run(cur, a); cur = b; } run(cur, wd / 2 - 0.15); };

  // materials
  const potM = L({ color: 0x5a3020 }), blackM = L({ color: 0x050506 }), noticeM = L({ map: policeNotice }), billM = L({ map: billsTex() }), sacksM = L({ color: 0x6a5a3a }), boardM = L({ map: lodgingTex() }), roundM = {};
  const oak = L({ color: 0x24170e }), iron = L({ color: 0x0d0d0d }), dark = L({ color: 0x100e0c }), paint = L({ color: 0x3a3630 });
  const plaster = pbr('worn_plaster_wall', { tile: 1.4, tint: 0xb2a284, vertexColors: true });
  const stone = SN.clingSnow(pbr('old_stone_wall', { tile: 1.6, tint: 0x5e5852, vertexColors: true, normalScale: 0.6 }).clone(), 0.8);
  const dress = pbr('old_stone_wall', { tile: 1.0, tint: 0xa09684 });
  const brick = SN.clingSnow(pbr('dark_brick_wall', { tile: 1.2, tint: 0x8a7a70, vertexColors: true }).clone(), 0.8);
  const brickP = brick;
  const slate = L({ color: 0x111215 });
  const slateP = pbr('roof_slates_02', { tile: 1.2, tint: 0x6a6e78 });
  const stockBrick = SN.clingSnow(pbr('slumped_mortar_brick', { tile: 1, tint: 0xa89070, vertexColors: true }).clone(), 0.8);
  const oakPl = pbr('weathered_planks', { tile: 0.7, tint: 0x7a6a58 });
  const glassM = B({ vertexColors: true });
  const glassLit = B({ vertexColors: true, map: winAtlas }); let winL = 0;
  const glowM = B({ map: glowTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const clothM = L({ color: 0x6a6458, side: THREE.DoubleSide }), cardM = L({ color: 0x5a4a30 });
  const gold = L({ color: 0xb08a30 });
  const leadedDark = L({ map: leadedTex(false) }), leadedLit = L({ map: leadedTex(true), emissive: 0xffffff, emissiveMap: leadedTex(true), emissiveIntensity: 0.55 });
  const shopGlassM = B({ vertexColors: true, transparent: true, depthWrite: false });
  const shopGlass = (w, h, x, y, z) => { const gg = new THREE.PlaneGeometry(w, h), a = new Float32Array(4 * 4); for (let v = 0; v < 4; v++) a.set([0.03, 0.04, 0.06, v < 2 ? 0.55 : 0.0], v * 4); gg.setAttribute('color', new THREE.BufferAttribute(a, 4)); put(shopGlassM, gg, x, y, z); };
  const gMat = {};
  const goodsMat = (goods) => gMat[goods] || (gMat[goods] = (() => { const sw = shopWindow(goods); return L({ map: sw, emissive: 0xffffff, emissiveMap: sw, emissiveIntensity: goods === 'dark' ? 0.15 : 0.2 }); })());

  // ---- B: chimney stacks, pots and smoke anchors; figures are driven by one rAF clock ----
  const smokeSpots = [];
  let silDone = false;
  const world = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(base);
  function stackPots(mat, cx, cz, y0, top, w, d, np, smoke) {
    bx(mat, w, top - y0, d, cx, (y0 + top) / 2, cz);
    const brickStack = mat === stockBrick; if (brickStack) bx(dress, w + 0.1, 0.1, d + 0.1, cx, top + 0.05, cz);
    const pt = top + (brickStack ? 0.1 : 0);
    for (let p = 0; p < np; p++) { const h = 0.5 + (rnd() - 0.5) * 0.16; put(potM, new THREE.CylinderGeometry(0.1, 0.13, h, 6), cx + (p - (np - 1) / 2) * 0.25, pt + h / 2, cz); }
    if (smoke) smokeSpots.push(world(cx, pt + 0.5, cz));
  }
  const silhouetteTex = tex(256, 256, (g) => {   // left: head and shoulders, right: woman with a candle
    g.fillStyle = 'rgba(5,4,4,.9)';
    g.beginPath(); g.arc(64, 82, 22, 0, 7); g.fill(); g.beginPath(); g.ellipse(64, 205, 50, 62, 0, Math.PI, 0); g.fill(); g.fillRect(14, 205, 100, 51); g.fillRect(56, 98, 16, 30);
    g.beginPath(); g.arc(188, 96, 19, 0, 7); g.fill(); g.beginPath(); g.arc(188, 74, 12, 0, 7); g.fill(); g.beginPath(); g.ellipse(190, 214, 44, 58, 0, Math.PI, 0); g.fill(); g.fillRect(146, 214, 88, 42);
    g.lineWidth = 11; g.strokeStyle = 'rgba(5,4,4,.9)'; g.beginPath(); g.moveTo(218, 190); g.lineTo(226, 150); g.stroke(); g.fillRect(220, 142, 12, 8);
    const gl = g.createRadialGradient(226, 134, 1, 226, 134, 14); gl.addColorStop(0, 'rgba(255,200,110,.9)'); gl.addColorStop(1, 'rgba(255,150,50,0)'); g.fillStyle = gl; g.fillRect(208, 116, 36, 36);
  });
  const silM = new THREE.MeshBasicMaterial({ map: silhouetteTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const sils = [];
  const silCard = (half, w, h, wx, wy, wz) => {
    const gg = new THREE.PlaneGeometry(w, h), uv = gg.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setX(k, uv.getX(k) * 0.5 + half * 0.5);
    const m = new THREE.Mesh(gg, silM); m.position.set(wx, wy, wz); m.renderOrder = 1; scene.add(m); sils.push({ m, x0: wx, ph: half * 2.1 });
  };

  const signs = [];
  function hanging(g, x, y, z, text, balls) {
    base = g.matrix;
    bx(iron, 0.04, 0.04, 0.9, x, y + 0.45, z + 0.45);
    const sc = new THREE.TorusGeometry(0.12, 0.014, 5, 12, Math.PI * 1.5); put(iron, sc, x, y + 0.3, z + 0.1);
    const fr = new THREE.TorusGeometry(0.33, 0.025, 5, 20); put(iron, fr, x, y, z + 0.8, 0, Math.PI / 2);
    const rs = roundSign(text);
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 20), [iron, L({ map: rs }), L({ map: rs })]); s.rotation.z = Math.PI / 2; add(s, x, y, z + 0.8, g);
    signs.push(s); sn(0.2, 0.05, x, y + 0.33, z + 0.8, { pad: true, h: 0.02, taper: false });
    if (balls) for (const [dx, dy] of [[-0.13, 0.3], [0.13, 0.3], [0, 0.52]]) put(gold, new THREE.SphereGeometry(0.1, 10, 8), x + dx, y + dy, z + 0.45);
  }

  // ---------- timber shop ----------
  function timberShop(g, wd, name, goods, i) {
    base = g.matrix;
    const front0 = 0.4;
    // ground floor: plaster slab, pilasters, stallriser, glazing, door with fanlight, cornice fascia
    put(plaster, soot(metricBox(wd, 3.0, 0.4), { bottom: 1.2, top: 0.4 }), 0, 1.5, 0.2);
    for (const sx of [-1, 1]) rb(oak, 0.22, 2.7, 0.14, sx * (wd / 2 - 0.11), 1.4, front0 + 0.04);
    const lw = Math.min(0.95, (wd * 0.55 - 0.16) / 2), ww = 2 * lw + 0.16, wx = -wd * 0.16;   // two lights either side of a 0.16 m oak pier
    rb(oak, 0.2, 2.5, 0.12, wd * 0.115 + 0.1, 1.3, front0 + 0.04);
    const gy0 = 0.8, gh0 = 1.2, gcy = gy0 + gh0 / 2;
    rb(oakPl, ww + 0.1, 0.8, 0.1, wx, 0.4, front0 + 0.05);
    rb(oak, 0.16, gh0 + 0.1, 0.1, wx, gcy, front0 + 0.06);
    for (const sd of [-1, 1]) {
      const lx = wx + sd * (lw / 2 + 0.08);
      rb(oakPl, lw * 0.9, 0.62, 0.04, lx, 0.4, front0 + 0.11); bx(dress, lw * 0.62, 0.38, 0.02, lx, 0.4, front0 + 0.125);
      put(goodsMat(goods), new THREE.PlaneGeometry(lw, gh0), lx, gcy, front0 + 0.03);
      shopGlass(lw, gh0, lx, gcy, front0 + 0.04);
      for (let k = 0; k <= 3; k++) bx(oak, k === 0 || k === 3 ? 0.05 : 0.02, gh0, 0.03, lx - lw / 2 + 0.025 + k * (lw - 0.05) / 3, gcy, front0 + 0.05);
      for (const yy of [gy0, gy0 + gh0 - 0.35, gy0 + gh0]) bx(oak, lw, 0.025, 0.03, lx, yy, front0 + 0.05);
      put(glowM, new THREE.PlaneGeometry(0.5, 0.5), lx, gy0 + gh0 - 0.25, front0 + 0.06);
    }
    rb(oak, ww + 0.14, 0.06, 0.14, wx, gy0 + 0.03, front0 + 0.07);   // sill 6 cm proud
    sn(ww + 0.1, 0.13, wx, gy0 + 0.062, front0 + 0.07, { h: 0.016 });
    const dx = wd * 0.3;
    bx(dark, 0.9, 2.0, 0.05, dx, 1.0, front0 - 0.05);
    rb(oak, 0.06, 2.1, 0.1, dx - 0.5, 1.05, front0 + 0.0); rb(oak, 0.06, 2.1, 0.1, dx + 0.5, 1.05, front0 + 0.0); rb(oak, 1.06, 0.07, 0.1, dx, 2.1, front0 + 0.0);
    const fl = new THREE.CircleGeometry(0.45, 14, 0, Math.PI); put(glassM, colorize(fl, 0.75, 0.5, 0.2), dx, 2.15, front0 - 0.02);
    put(signMat(L), signRow(new THREE.PlaneGeometry(wd * 0.9, 0.42), SIGN_NAMES.indexOf(name)), 0, 2.62, front0 + 0.115);
    rb(oak, wd * 0.93, 0.4, 0.06, 0, 2.62, front0 + 0.07); rb(oak, wd * 0.96, 0.1, 0.22, 0, 2.9, front0 + 0.12); sn(wd * 0.94, 0.2, 0, 2.955, front0 + 0.12); snDrifts(wd, front0 + 0.12, [[dx - 0.6, dx + 0.6]]);
    // floors
    const brickShop = name === 'BUTCHER' || name === 'CHANDLER' || name === 'PAWNBROKER';
    const floorUp = (y0, h, front, seed) => {
      if (brickShop) {   // London stock brick upper storey with sash windows
        put(stockBrick, soot(metricBox(wd + 0.1, h, 0.5), { bottom: 0.8, top: 0.7, strength: 0.6 }), 0, y0 + h / 2, front - 0.25);
        const nc = Math.max(2, Math.round(wd / 1.5));
        for (let k = 0; k < nc; k++) { const cx = -wd / 2 + (k + 0.5) * wd / nc, sy = y0 + h * 0.55; sash(cx, sy, 0.85, 1.35, rnd() < 0.3, front + 0.012); bx(dress, 1.05, 0.1, 0.14, cx, sy - 0.72, front + 0.07); sn(1.0, 0.12, cx, sy - 0.668, front + 0.07); bx(dress, 1.05, 0.14, 0.1, cx, sy + 0.75, front + 0.05); }
        return;
      }
      put(plaster, soot(metricBox(wd + 0.1, h, 0.5), { bottom: 0.8, top: 0.5 }), 0, y0 + h / 2, front - 0.25);
      const n = Math.max(2, Math.round(wd)), bw = wd / n, zp = front + 0.0;
      for (let k = 0; k <= n; k++) rb(oak, 0.14, h, 0.09, -wd / 2 + k * bw, y0 + h / 2, zp);
      for (const yy of [0.07, h * 0.5, h - 0.07]) rb(oak, wd + 0.1, 0.14, 0.09, 0, y0 + yy, zp);
      for (let k = 0; k < n; k++) {
        const x0 = -wd / 2 + k * bw, x1 = x0 + bw;
        if ((k + seed) % 2 === 0) { const L2 = Math.hypot(bw, h * 0.45); rb(oak, L2, 0.1, 0.08, (x0 + x1) / 2, y0 + h * 0.25, zp, Math.atan2(h * 0.45, bw)); }
        if ((k + seed) % 3 !== 2) {
          const cx = (x0 + x1) / 2, wwid = bw * 0.58, wh = h * 0.36, cy = y0 + h * 0.74, forceSil = !silDone && y0 < 4, lit = rnd() < 0.3 || forceSil;
          put(lit ? leadedLit : leadedDark, new THREE.PlaneGeometry(wwid, wh), cx, cy, zp + 0.025);
          if (forceSil) { silDone = true; const w3 = world(cx, cy - 0.15, zp + 0.035); silCard(0, 0.36, 0.52, w3.x, w3.y, w3.z); }
          rb(oak, wwid + 0.1, 0.05, 0.05, cx, cy + wh / 2, zp + 0.05); rb(oak, wwid + 0.1, 0.05, 0.05, cx, cy - wh / 2, zp + 0.05);
          rb(oak, 0.05, wh, 0.05, cx - wwid / 2, cy, zp + 0.05); rb(oak, 0.05, wh, 0.05, cx + wwid / 2, cy, zp + 0.05); rb(oak, 0.03, wh, 0.04, cx, cy, zp + 0.05);
          rb(oak, wwid + 0.2, 0.06, 0.13, cx, cy - wh / 2 - 0.05, zp + 0.08); sn(wwid + 0.16, 0.12, cx, cy - wh / 2 - 0.018, zp + 0.08);
        }
      }
    };
    floorUp(3.05, 2.6, 1.35, i); floorUp(5.65, 2.4, 2.25, i + 1);
    // jetties: joist beams, ovolo bressummers, curved brackets at 1.2 m centres
    for (const [yb, w2, zc, zf2] of [[3.05, wd + 0.25, 0.75, 1.55], [5.68, wd + 0.35, 1.65, 1.55]]) {
      bx(oak, w2, 0.06, 1.4, 0, yb + 0.06, zc);   // deck; joists hang below it, open underneath
      for (let k = 0, n = Math.round(w2 / 0.4); k <= n; k++) bx(oak, 0.1, 0.16, zf2, -w2 / 2 + 0.05 + k * (w2 - 0.1) / n, yb - 0.07, zc + 0.075);
      bx(oak, w2, 0.2, 0.14, 0, yb - 0.1, zc + 0.78);   // bressummer lip across the joist ends
      bx(oak, w2, 0.04, 0.06, 0, yb - 0.115, zc - 0.15);
    }
    put(oak, alongX(ovolo(0.26, 0.12), wd + 0.25), 0, 3.05, 1.45); put(oak, alongX(ovolo(0.24, 0.12), wd + 0.35), 0, 5.68, 2.35);
    for (const bxp of [-(wd / 2 - 0.18), wd / 2 - 0.18]) {   // outboard of the 0.9*wd fascia sign so the lettering stays clear
      put(oak, alongX(bracketShape(0.85, 0.5), 0.12, true), bxp, 2.94, 0.4); put(oak, alongX(bracketShape(0.8, 0.45), 0.12, true), bxp, 5.57, 1.35);
      put(oak, pendant, bxp, 2.94 - 0.12 - 0.25, 1.25); put(oak, pendant, bxp, 5.57 - 0.12 - 0.25, 2.15);
    }
    // gable: slate prism roof, plaster gable infill with framing, scalloped bargeboards, lathe finial
    const gh = Math.min(3.2, wd * 0.75), W = wd + 0.5;
    { const sx = i % 2 ? 1 : -1, y0s = brickShop ? 9.66 : 7.75; stackPots(stockBrick, sx * (wd / 2 - 0.4), -1.6, y0s, Math.max(8.05 + gh * 0.55 + 0.9, y0s + 2.0), 0.75, 0.9, 2 + (i % 2), true); }   // party-wall stack, alternating sides
    if (brickShop) {   // parapet + cornice instead of a gable
      { const rp = new THREE.Shape(); rp.moveTo(-3.5, -0.55); rp.lineTo(1.2, -0.55); rp.lineTo(1.2, 0); rp.lineTo(-1.15, 2.2); rp.lineTo(-3.5, 0); rp.lineTo(-3.5, -0.55);
        put(slate, alongX(rp, wd * 0.98), 0, 8.6, 0);   // slate roof pitched back behind the parapet
        const dxx = (i % 2 ? -1 : 1) * wd * 0.2; bx(slateP, 1.1, 1.0, 0.9, dxx, 9.8, -0.25); sash(dxx, 9.85, 0.6, 0.7, rnd() < 0.4, 0.21); }   // flat-roof dormer
      bx(stockBrick, wd + 0.1, 0.9, 0.5, 0, 8.5, 2.0); bx(dress, wd + 0.3, 0.2, 0.75, 0, 8.05, 2.2); bx(dress, wd + 0.2, 0.18, 0.6, 0, 9.05, 2.0); sn(wd + 0.25, 0.7, 0, 8.152, 2.2, { h: 0.02 }); sn(wd + 0.15, 0.55, 0, 9.142, 2.0, { pad: true, h: 0.022 });
      bx(dark, wd, 8.05, 6, 0, 4.03, -3); bx(dark, wd, 2.6, 0.85, 0, 4.35, 0.425); bx(dark, wd, 3.3, 1.75, 0, 7.3, 0.875); return;   // stepped body: fills behind each jettied storey and the parapet only, never in front of a facade
    }
    const tri = new THREE.Shape(); tri.moveTo(-W / 2, 0); tri.lineTo(W / 2, 0); tri.lineTo(0, gh); tri.lineTo(-W / 2, 0);
    const prism = new THREE.ExtrudeGeometry(tri, { depth: 3.2, bevelEnabled: false }); prism.translate(0, 0, -0.8); put(slate, prism, 0, 8.05, 0);
    { const rl0 = Math.hypot(W / 2, gh), a0 = Math.atan2(gh, W / 2);   // overhanging slate slopes with a fascia board
      for (const sx of [-1, 1]) { bx(slateP, rl0 + 0.3, 0.07, 3.5, sx * W / 4, 8.05 + gh / 2 + 0.03, 0.95, -sx * a0); sn(rl0 * 0.9, 3.2, sx * W / 4, 8.05 + gh / 2 + 0.03 + 0.04, 0.95, { rz: -sx * a0, pad: true, h: 0.02, gaps: 0.3, taper: false, gapF: 0.6 }); bx(oak, rl0 + 0.3, 0.14, 0.04, sx * W / 4, 8.05 + gh / 2 - 0.04, 2.72, -sx * a0); } }
    const inf = new THREE.ShapeGeometry(tri); const inf2 = metricUV(inf, 'z'); put(plaster, colorize(inf2, 0.8, 0.8, 0.8), 0, 8.05, 2.4);
    rb(oak, W, 0.14, 0.09, 0, 8.12, 2.45); rb(oak, 0.12, gh * 0.85, 0.09, 0, 8.05 + gh * 0.45, 2.45);
    for (const sx of [-1, 1]) rb(oak, Math.hypot(W * 0.28, gh * 0.5), 0.09, 0.08, sx * W * 0.2, 8.05 + gh * 0.28, 2.45, -sx * Math.atan2(gh * 0.5, W * 0.28));
    const rl = Math.hypot(W / 2 + 0.1, gh), ang = Math.atan2(gh, W / 2);
    const bL = scallop(rl, Math.round(rl / 0.3)); put(oak, bL, -W / 2 - 0.1, 8.0, 2.43, 0, 0, ang);
    const bR = scallop(rl, Math.round(rl / 0.3)); bR.scale(-1, 1, 1); put(oak, bR, W / 2 + 0.1, 8.0, 2.43, 0, 0, -ang);
    const lp = []; for (let k = 0; k <= 10; k++) lp.push(new THREE.Vector2(0.015 + 0.05 * Math.sin(k / 10 * Math.PI * 2.5) ** 2 * (k > 2 ? 1 : 0.5), k * 0.05)); put(oak, new THREE.LatheGeometry(lp, 8), 0, 8.05 + gh + 0.02, 2.45);
    bx(dark, wd, 8.05, 6, 0, 4.03, -3); bx(dark, wd, 2.6, 0.85, 0, 4.35, 0.425); bx(dark, wd, 2.4, 1.75, 0, 6.85, 0.875);   // stepped body behind each jettied storey (a single deep box stuck out under the jetties as a black block)
  }

  // ---------- stone tenement ----------
  const sash = (cx, cy, w, h, lit, z) => {
    const gg = new THREE.PlaneGeometry(w, h); const a = new Float32Array(4 * 3); const top = lit ? [0.8, 0.8, 0.8] : [0.03, 0.035, 0.05], bot = lit ? [1, 1, 1] : [0.07, 0.08, 0.1];
    for (let v = 0; v < 4; v++) { const c = v < 2 ? top : bot; a.set(c, v * 3); } gg.setAttribute('color', new THREE.BufferAttribute(a, 3));
    if (lit) { winUV(gg, winCell(winL++, [4])); put(glassLit, gg, cx, cy, z); } else put(glassM, gg, cx, cy, z);
    const t = 0.045, zz = z + 0.04;
    bx(paint, w, t, 0.04, cx, cy + h / 2 - t / 2, zz); bx(paint, w, t, 0.04, cx, cy - h / 2 + t / 2, zz); bx(paint, t, h, 0.04, cx - w / 2 + t / 2, cy, zz); bx(paint, t, h, 0.04, cx + w / 2 - t / 2, cy, zz);
    bx(paint, 0.03, h, 0.03, cx, cy, zz + 0.01); const rows = h > 1.2 ? 3 : 2; for (let r = 1; r < rows; r++) bx(paint, w, 0.03, 0.03, cx, cy - h / 2 + h * r / rows, zz + 0.01);
  };
  function stoneTenement(g, wd, i) {
    base = g.matrix;
    const hgt = 16 + rnd() * 3, fl = 6, fh = hgt / fl, zb = 0.1;
    const tx = i === 5 ? -wd * 0.3 : wd * 0.25, stair = i === 5;
    const shape = new THREE.Shape(); shape.moveTo(-wd / 2, 0); shape.lineTo(wd / 2, 0); shape.lineTo(wd / 2, hgt); shape.lineTo(-wd / 2, hgt); shape.lineTo(-wd / 2, 0);
    const cols = Math.max(1, Math.round(wd / 2)), wins = [];
    for (let f = 1; f < fl; f++) for (let c = 0; c < cols; c++) {
      if ((f * 3 + c + i) % 4 === 0) continue;
      const cx = (c + 0.5) * wd / cols - wd / 2; if (stair && f === 1 && Math.abs(cx + 0.4) < 1.1) continue;
      wins.push([cx, f * fh + 0.25 * fh, f]);
    }
    const ww = 0.9, wh = 1.5;
    wins.forEach(([cx, y]) => { const p = new THREE.Path(); p.moveTo(cx - ww / 2, y); p.lineTo(cx + ww / 2, y); p.lineTo(cx + ww / 2, y + wh); p.lineTo(cx - ww / 2, y + wh); p.lineTo(cx - ww / 2, y); shape.holes.push(p); });
    const eh = new THREE.Path(); archPath(eh, tx, 0, 1.0, 1.9, 0.5); shape.holes.push(eh);
    const slab = new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: false, curveSegments: 6 }); slab.translate(0, 0, zb);
    soot(slab, { bottom: 2.5, top: 1.5, streakX: [-wd * 0.3, wd * 0.1, wd * 0.35], streakW: 0.4, strength: 0.7 }); put(stockBrick, slab);
    // dark mass behind, with a 1.4 m passage through it
    const tw0 = tx - 0.5, tw1 = tx + 0.5, D = 5.9;
    bx(dark, tw0 + wd / 2, hgt, D, (tw0 - wd / 2) / 2, hgt / 2, zb - D / 2); bx(dark, wd / 2 - tw1, hgt, D, (tw1 + wd / 2) / 2, hgt / 2, zb - D / 2);
    bx(dark, 1.0, hgt - 2.4, D, tx, 2.4 + (hgt - 2.4) / 2, zb - D / 2); bx(dark, 1.0, 2.4, D - 1.4, tx, 1.2, zb - 1.4 - (D - 1.4) / 2);
    const gl = colorize(new THREE.PlaneGeometry(0.34, 1.1), 0.9, 0.55, 0.2); const ga = gl.attributes.color; for (let v = 0; v < 4; v++) { const top = v < 2; ga.setXYZ(v, top ? 0.1 : 0.34, top ? 0.06 : 0.2, top ? 0.025 : 0.08); } put(glassM, gl, tx, 1.0, zb - 1.39);
    for (const dx of [-0.17, 0, 0.17]) bx(iron, 0.025, 1.1, 0.03, tx + dx, 1.0, zb - 1.37);   // door bars across the lit passage
    for (const dy of [0.55, 1.05, 1.55]) bx(iron, 0.34, 0.025, 0.03, tx, dy - 0.05, zb - 1.37);
    const silIdx = i === 5 ? wins.findIndex(w => w[2] === 2) : -1;
    wins.forEach(([cx, y], wi) => {
      const forceSil = wi === silIdx;
      sash(cx, y + wh / 2, ww, wh, rnd() < 0.18 || forceSil, zb + 0.01);
      if (forceSil) { const w3 = world(cx, y + 0.55, zb + 0.035); silCard(1, 0.5, 0.75, w3.x, w3.y, w3.z); }
      bx(dress, 0.13, wh + 0.12, 0.07, cx - ww / 2 - 0.065, y + wh / 2, zb + 0.235); bx(dress, 0.13, wh + 0.12, 0.07, cx + ww / 2 + 0.065, y + wh / 2, zb + 0.235);
      bx(dress, ww + 0.4, 0.16, 0.09, cx, y + wh + 0.08, zb + 0.245); bx(dress, ww + 0.28, 0.09, 0.16, cx, y - 0.045, zb + 0.28);
      sn(ww + 0.24, 0.14, cx, y + 0.002, zb + 0.28, { h: 0.016 }); sn(ww + 0.36, 0.08, cx, y + wh + 0.162, zb + 0.245);
    });
    wins.filter(([, , f]) => f === 1).slice(0, 2).forEach(([cx, y], k) => {   // shutters + broken pane
      if (k === 0) { bx(paint, 0.42, wh, 0.04, cx - ww / 2 - 0.25, y + wh / 2, zb + 0.3); put(paint, metricBox(0.42, wh, 0.04), cx + ww / 2 + 0.05, y + wh / 2, zb + 0.34, 0, 0.21, 0); put(paint, metricBox(0.42, wh, 0.04), cx + ww / 2 + 0.28, y + wh / 2 - 0.02, zb + 0.4, 0, 0.21, 0.02); }
      else {
        put(dark, new THREE.PlaneGeometry(0.4, 0.5), cx + 0.15, y + wh * 0.72, zb + 0.07); put(cardM, new THREE.PlaneGeometry(0.34, 0.4), cx - 0.18, y + wh * 0.3, zb + 0.075);
      }
    });
    if (i === 5 || i === 8) put(boardM, new THREE.PlaneGeometry(0.7, 0.18), tx - 0.95, 1.5, zb + 0.23);
    for (let f = 1; f < fl; f++) { bx(dress, wd + 0.1, 0.1, 0.1, 0, f * fh, 0.3); sn(wd + 0.08, 0.1, 0, f * fh + 0.052, 0.3); }
    snDrifts(wd, 0.4, [[tx - 0.75, tx + 0.75]].concat(stair ? [[wd / 2 - 2.9, wd / 2]] : []));
    sn(wd + 0.15, 0.36, 0, hgt + 1.072, 0.2, { pad: true, h: 0.024 });
    bx(dress, wd + 0.3, 0.2, 0.45, 0, hgt + 0.1, 0.2); bx(dress, wd + 0.1, 0.14, 0.55, 0, hgt - 0.12, 0.25);
    bx(stockBrick, wd + 0.1, 0.75, 0.45, 0, hgt + 0.2 + 0.375, 0.2); bx(dress, wd + 0.2, 0.12, 0.4, 0, hgt + 0.2 + 0.75 + 0.06, 0.2);   // parapet + coping
    if (i === 5) for (let k = 0; k < 3; k++) bx(stockBrick, wd * (0.5 - k * 0.16), 0.45, 0.45, 0, hgt + 0.95 + 0.225 + k * 0.45, 0.2);   // 3-step gable end
    for (let k = 0; k < 2; k++) {
      const sx = (k ? 1 : -1) * wd * 0.3; bx(dress, 1.0, 2.2, 1.0, sx, hgt + 1.1, -0.5); sn(0.9, 0.9, sx, hgt + 2.202, -0.5, { pad: true, h: 0.025, taper: false });
      for (let p = 0; p < 3; p++) put(potM, new THREE.CylinderGeometry(0.1, 0.12, 0.45, 6), sx - 0.25 + p * 0.25, hgt + 2.4, -0.5);
    }
    for (const px of [-wd / 2 + 0.25, wd / 2 - 0.25]) bx(iron, 0.12, hgt, 0.12, px, hgt / 2, 0.38);
    // arched surround for the close entrance
    const ring = new THREE.TorusGeometry(0.55, 0.06, 5, 14, Math.PI); put(dress, ring, tx, 1.9, zb + 0.22); bx(dress, 0.12, 1.9, 0.07, tx - 0.56, 0.95, zb + 0.235); bx(dress, 0.12, 1.9, 0.07, tx + 0.56, 0.95, zb + 0.235);
    if (stair) {   // forestair inside the collider strip (z <= 0.68)
      const rise = 0.2, run = 0.2, n = 12, x0 = wd / 2 - 0.3, x1 = x0 - n * run, top = rise * n;
      for (let k = 0; k < n; k++) bx(dress, run + 0.01, rise * (k + 1), 0.38, x0 - k * run - run / 2, rise * (k + 1) / 2, 0.49);
      bx(dress, 1.3, 0.12, 0.38, -0.5, top - 0.06, 0.49);
      bx(oakPl, 0.9, 2.1, 0.06, -0.5, top + 1.05, zb + 0.23);
      rb(oak, 0.12, 2.2, 0.1, -1.0, top + 1.1, zb + 0.25); rb(oak, 0.12, 2.2, 0.1, 0.0, top + 1.1, zb + 0.25); rb(oak, 1.1, 0.1, 0.1, -0.5, top + 2.2, zb + 0.25);
      for (let k = 0; k <= 16; k++) { const t = k / 16; bx(iron, 0.02, 0.9, 0.02, x0 + (x1 - x0) * t, top * t + 0.45, 0.66); }
      put(iron, new THREE.BoxGeometry(Math.hypot(x0 - x1, top), 0.04, 0.04), (x0 + x1) / 2, top * 0.5 + 0.9, 0.66, 0, 0, Math.atan2(top, x1 - x0));
      bx(iron, 1.3, 0.04, 0.04, -0.5, top + 0.9, 0.66);
    }
    if (i === 3) hanging(g, -wd * 0.3, 3.2, 0.2, 'LODGING|HOUSE');
    base = g.matrix;
  }

  // ---------- brick warehouse ----------
  function warehouse(g, wd, i) {
    base = g.matrix;
    const hgt = 12, zb = 0.1, ww = 0.9, rows = [1.2, 5.0, 8.6], nc = Math.max(2, Math.round(wd / 2.0));
    const shape = new THREE.Shape(); shape.moveTo(-wd / 2, 0); shape.lineTo(wd / 2, 0); shape.lineTo(wd / 2, hgt); shape.lineTo(-wd / 2, hgt); shape.lineTo(-wd / 2, 0);
    const cxs = []; for (let c = 0; c < nc; c++) cxs.push((c + 0.5) * wd / nc - wd / 2);
    const wins = []; rows.forEach((y, r) => cxs.forEach((cx, c) => { if (r === 0 && c === nc - 1) return; wins.push([cx, y, r, c]); }));
    wins.forEach(([cx, y]) => { const p = new THREE.Path(); archPath(p, cx, y, ww, 1.8, ww / 2); shape.holes.push(p); });
    const slab = new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: false, curveSegments: 8 }); slab.translate(0, 0, zb);
    soot(slab, { bottom: 2.0, top: 1.5, streakX: [-wd * 0.3, wd * 0.2], streakW: 0.35, strength: 0.5 }); put(brick, slab);
    bx(dark, wd, hgt, 5.9, 0, hgt / 2, zb - 2.95);
    const nv = 9, rad0 = ww / 2;
    wins.forEach(([cx, y, r, c]) => {
      const gl = new THREE.ShapeGeometry((() => { const p = new THREE.Shape(); archPath(p, 0, 0, ww, 1.8, ww / 2); return p; })()); const pos = gl.attributes.position, a = new Float32Array(pos.count * 3); const lit = rnd() < 0.15;
      for (let v = 0; v < pos.count; v++) { const k = pos.getY(v) / 2.25; const col = lit ? [0.4 + 0.4 * (1 - k), 0.25 + 0.25 * (1 - k), 0.08] : [0.03, 0.035, 0.05]; a.set(col, v * 3); }
      gl.setAttribute('color', new THREE.BufferAttribute(a, 3)); put(glassM, gl, cx, y, zb + 0.01);
      for (let k = 0; k < 4; k++) bx(iron, ww, 0.025, 0.03, cx, y + 0.2 + k * 0.42, zb + 0.04); bx(iron, 0.025, 1.8, 0.03, cx, y + 0.9, zb + 0.04); bx(iron, 0.025, 1.8, 0.03, cx - 0.22, y + 0.9, zb + 0.04); bx(iron, 0.025, 1.8, 0.03, cx + 0.22, y + 0.9, zb + 0.04);
      for (let k = 0; k < nv; k++) {   // voussoirs: instanced-style wedges merged
        const a0 = Math.PI * k / nv + 0.012, a1 = Math.PI * (k + 1) / nv - 0.012, r0 = rad0 + 0.02, r1 = rad0 + 0.26;
        const w = new THREE.Shape(); w.moveTo(Math.cos(a0) * r0, Math.sin(a0) * r0); w.lineTo(Math.cos(a0) * r1, Math.sin(a0) * r1); w.lineTo(Math.cos(a1) * r1, Math.sin(a1) * r1); w.lineTo(Math.cos(a1) * r0, Math.sin(a1) * r0); w.lineTo(Math.cos(a0) * r0, Math.sin(a0) * r0);
        put(dress, new THREE.ExtrudeGeometry(w, { depth: 0.09, bevelEnabled: false }), cx, y + 1.8, zb + 0.2);
      }
      bx(dress, ww + 0.2, 0.09, 0.16, cx, y - 0.045, zb + 0.28); sn(ww + 0.16, 0.14, cx, y + 0.002, zb + 0.28, { h: 0.016 });
    });
    for (let k = 0; k <= nc; k++) bx(brickP, 0.4, hgt, 0.14, -wd / 2 + k * wd / nc, hgt / 2, 0.27);
    for (const y of [4.3, 8.0]) { bx(brickP, wd, 0.12, 0.12, 0, y, 0.28); sn(wd, 0.12, 0, y + 0.062, 0.28); }
    snDrifts(wd, 0.42);
    // loading door and hoist beam
    bx(oakPl, 1.0, 2.0, 0.06, cxs[Math.min(1, nc - 1)], 5.0 + 1.0, zb + 0.07);
    rb(oak, 0.22, 0.26, 1.7, cxs[Math.min(1, nc - 1)], 11.5, 0.9); put(iron, new THREE.TorusGeometry(0.14, 0.025, 6, 14), cxs[Math.min(1, nc - 1)], 11.1, 1.5); bx(iron, 0.02, 1.0, 0.02, cxs[Math.min(1, nc - 1)], 10.6, 1.5);
    put(L({ map: paintedSign('TRUMAN BREWERY STORES'), transparent: true, alphaTest: 0.3 }), new THREE.PlaneGeometry(wd * 0.88, wd * 0.88 / 8), 0, 11.3, 0.33);
    bx(dress, wd + 0.3, 0.25, 0.45, 0, hgt + 0.05, 0.2); sn(wd + 0.25, 0.4, 0, hgt + 0.177, 0.2, { pad: true, h: 0.024 });
    // sawtooth slate roof
    const n = Math.round(wd / 2.2), w = wd / n;
    for (let k = 0; k < n; k++) { const t = new THREE.Shape(); t.moveTo(-w / 2, 0); t.lineTo(w / 2, 0); t.lineTo(0, 1.6); t.lineTo(-w / 2, 0); const pr = new THREE.ExtrudeGeometry(t, { depth: 6, bevelEnabled: false }); put(slate, pr, -wd / 2 + w * (k + 0.5), hgt + 0.1, -5.7); }
    bx(iron, 1.6, 2.6, 0.2, -wd * 0.25, 1.3, 0.35);
    if (i === 0) { for (const [dx, dz, ry] of [[1.2, 0.6, 0], [1.55, 0.55, 0.5], [1.35, 0.62, 0.2]]) { const sg = new THREE.SphereGeometry(0.22, 8, 6); sg.scale(1, 0.75, 0.9); put(sacksM, sg, -wd * 0.25 + dx, dz > 0.6 ? 0.52 : 0.17, dz, 0, ry, 0); }
      put(iron, new THREE.CylinderGeometry(0.14, 0.11, 0.28, 8), -wd * 0.25 + 2.0, 0.14, 0.6); bx(oak, 0.03, 1.1, 0.03, -wd * 0.25 + 2.3, 0.55, 0.45, 0.2); }
    base = g.matrix;
  }

  const types = [
    ['ware', 6.5], ['timber', 4.2, 'CLOTHIER', 'clothes', 0x2a1416], ['timber', 3.6, 'BUTCHER', 'meat', 0x14201a], ['stone', 6.0],
    ['timber', 4.8, 'PAWNBROKER', 'clocks', 0x1a1a22], ['stone', 5.2], ['timber', 4.0, 'CHANDLER', 'jars', 0x2a1416], ['ware', 5.6], ['stone', 6.4],
  ];
  let x = -17;
  types.forEach(([kind, wd, name, goods], i) => {
    const g = new THREE.Group(); g.position.set(x + wd / 2, 0, zf); if (kind === 'timber') g.rotation.z = (rnd() - 0.5) * 0.03; scene.add(g); g.updateMatrix();
    if (kind === 'timber') { timberShop(g, wd, name, goods, i); if (i % 2 === 0) hanging(g, wd * 0.42, 3.6, 0.4, name.split(' ')[0], name === 'PAWNBROKER' ? 1 : 0); }
    else if (kind === 'stone') stoneTenement(g, wd, i);
    else warehouse(g, wd, i);
    colliders.push({ x0: x, x1: x + wd, z0: zf - 6, z1: zf + 0.7, y0: 0, y1: 30 });
    // police bills pasted at eye level
    if ([1, 2, 4, 6].includes(i)) {
      // on the shop door, never on the glass
      const p = new THREE.Mesh(noticePlane(), noticeM); add(p, x + wd / 2 + wd * 0.3, 1.45, zf + 0.405);
      // bills go on the stone tenement next door
      if (i === 2 || i === 4) { const b = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.55), billM); b.rotation.z = 0.05; add(b, x + wd + (i === 4 ? 2.1 : 0.7), 1.45, zf + 0.31); }
    }
    if (i === 3) { const pn = new THREE.Mesh(noticePlane(), noticeM); scene.add(pn); pn.position.set(3.0, 1.5, -4.295); const bl = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.55), billM); bl.rotation.z = -0.04; scene.add(bl); bl.position.set(1.0, 1.2, -4.295); }
    x += wd;
  });

  // ---------- railway arch at the start (glazed white tiles inside, brick outside) ----------
  const archG = new THREE.Group(); archG.position.set(-19, 0, (zf + 0) / 2); scene.add(archG); archG.updateMatrix(); base = archG.matrix;
  const R = 2.3, SPR = 2.0, LEN = 4.2, HALF = (0 - zf) / 2;
  const tileM = pbr('slumped_mortar_brick', { tile: 0.55, tint: 0xa89070, vertexColors: true, normalScale: 1.6 }).clone();   // vault: finer courses + stronger relief than the shared stock brick
   tileM.side = THREE.DoubleSide; tileM.color.setScalar(1.35); tileM.emissive = new THREE.Color(0x120c07); tileM.emissiveMap = tileM.map;   // stock brick, metric UVs, vertex soot ramp
  const vg = new THREE.CylinderGeometry(R, R, LEN, 28, 1, true, 0, Math.PI); const vuv = vg.attributes.uv; for (let k = 0; k < vuv.count; k++) vuv.setXY(k, vuv.getX(k) * Math.PI * R, vuv.getY(k) * LEN);
  { const vp = vg.attributes.position, a = new Float32Array(vp.count * 3); for (let k = 0; k < vp.count; k++) a.fill(1 - 0.22 * Math.min(1, Math.abs(vp.getX(k)) / R), k * 3, k * 3 + 3); vg.setAttribute('color', new THREE.BufferAttribute(a, 3)); }   // soot: light at the springing, dark at the crown
  put(tileM, vg, 0, SPR, 0, 0, 0, Math.PI / 2);
  for (const sz of [-1, 1]) { const w = new THREE.BoxGeometry(LEN, SPR, 0.2), u = w.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) * LEN, u.getY(k) * SPR); { const wp = w.attributes.position, a = new Float32Array(wp.count * 3); for (let k = 0; k < wp.count; k++) a.fill(0.75 + 0.25 * (wp.getY(k) + SPR / 2) / SPR, k * 3, k * 3 + 3); w.setAttribute('color', new THREE.BufferAttribute(a, 3)); } put(tileM, w, 0, SPR / 2, sz * (HALF + 0.1)); }
  const shape = new THREE.Shape(); shape.moveTo(-8, 0); shape.lineTo(8, 0); shape.lineTo(8, VIA_H); shape.lineTo(-8, VIA_H); shape.lineTo(-8, 0);
  const hole = new THREE.Path(); hole.moveTo(-HALF, 0); hole.lineTo(-HALF, SPR); hole.absarc(0, SPR, R, Math.PI, 0, true); hole.lineTo(HALF, 0); hole.lineTo(-HALF, 0); shape.holes.push(hole);
  const faceGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.4, bevelEnabled: false, curveSegments: 20 }); triUV(faceGeo);
  [-LEN / 2 - 0.2, LEN / 2 - 0.2].forEach((px) => put(brick, soot(faceGeo.clone(), { bottom: 1.5, top: 1.0, strength: 0.6 }), px + 0.2, 0, 0, 0, Math.PI / 2, 0));
  put(brick, soot(metricBox(LEN, VIA_H - SPR - R, 16), { bottom: 0.1, top: 0.1 }), 0, SPR + R + (VIA_H - SPR - R) / 2, 0);
  // header-course voussoir rings on both faces
  for (const [face, ry] of [[-LEN / 2 - 0.1, -Math.PI / 2], [LEN / 2 + 0.6, Math.PI / 2]]) for (let ring = 0; ring < 3; ring++) for (let k = 0; k < 18; k++) {
    const off = ring % 2 ? 0.5 : 0, a0 = Math.PI * (k + off) / 18 + 0.01, a1 = Math.PI * (k + off + 1) / 18 - 0.01, r0 = R + ring * 0.22 + 0.01, r1 = r0 + 0.2;
    const w = new THREE.Shape(); w.moveTo(Math.cos(a0) * r0, Math.sin(a0) * r0); w.lineTo(Math.cos(a0) * r1, Math.sin(a0) * r1); w.lineTo(Math.cos(a1) * r1, Math.sin(a1) * r1); w.lineTo(Math.cos(a1) * r0, Math.sin(a1) * r0); w.lineTo(Math.cos(a0) * r0, Math.sin(a0) * r0);
    const eg = new THREE.ExtrudeGeometry(w, { depth: 0.08, bevelEnabled: false }); const sh = 0.7 + rnd() * 0.3; colorize(eg, sh, sh, sh);
    put(brick, eg, face, SPR, 0, 0, ry, 0);
  }
  // riveted I-beam: flanges + web plate + instanced rivets on both ends
  const GB = VIA_DECK - VIA_H, GC = VIA_H + GB / 2;   // girder band 0.5 thick on top of the brick (was 0.8 at 9.3)
  put(iron, new THREE.BoxGeometry(LEN + 0.6, GB, 16), 0, GC, 0);
  const girderM = L({ color: 0x18181a });
  for (const sx of [-1, 1]) { bx(girderM, 0.12, 0.12, 14, sx * (LEN / 2 + 0.34), VIA_DECK - 0.06, 0); bx(girderM, 0.12, 0.12, 14, sx * (LEN / 2 + 0.34), VIA_H + 0.06, 0); bx(girderM, 0.06, GB - 0.12, 14, sx * (LEN / 2 + 0.32), GC, 0); }

  const riv = []; for (const sx of [-1, 1]) for (let zz = -6.5; zz <= 3.5; zz += 0.18) for (const yy of [VIA_H + 0.1, VIA_DECK - 0.1]) riv.push([sx * (LEN / 2 + 0.38), yy, zz]);
  const rivM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 5, 4), L({ color: 0x2a2a2c }), riv.length); const tmp = new THREE.Matrix4();
  riv.forEach(([a, b, c], k) => { tmp.makeTranslation(a, b, c).premultiply(archG.matrix); rivM.setMatrixAt(k, tmp); }); rivM.frustumCulled = false; scene.add(rivM);
  // water stains running down from the girder over the brick faces
  const stM = L({ map: stainTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  [[-LEN / 2 - 0.12, -Math.PI / 2], [LEN / 2 + 0.62, Math.PI / 2]].forEach(([px, ry]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(4.2, VIA_H - SPR - R), stM); m.rotation.y = ry; m.position.set(px, (VIA_H + SPR + R) / 2, 0); archG.add(m); });
  colliders.push({ x0: -21.4, x1: -16.8, z0: -14, z1: zf - 0.0, y0: 0, y1: 20 });   // the viaduct solid either side of the arch (stage.js adds the rest of it, z -81..-14 and 10..25)
  colliders.push({ x0: -21.4, x1: -16.8, z0: 0.0, z1: 10, y0: 0, y1: 20 });
  [[-0.2, -HALF + 0.012], [1.0, HALF - 0.012]].forEach(([dx, dz], k) => { const p = new THREE.Mesh(noticePlane(), noticeM); p.rotation.y = k ? Math.PI : 0; add(p, dx, 1.55, dz, archG); });
  const archLamp = new THREE.PointLight(0xffc070, 4.2, 9, 1.6); archLamp.name = 'archLamp'; add(archLamp, 0.5, 3.2, 0, archG);
  base = archG.matrix; put(B({ color: 0xffd28a }), new THREE.BoxGeometry(0.18, 0.24, 0.18), 0.5, 3.6, -HALF + 0.3);

  // ---------- dead end: coped wall with piers, arched wrought-iron gate, church with buttressed tower and spire ----------
  base = new THREE.Matrix4();
  bx(brick, 1.2, 7, 6, 30.6, 3.5, zf / 2); bx(dress, 1.5, 0.2, 6.3, 30.6, 7.1, zf / 2);
  for (const dz of [-3.0, 3.0]) { bx(brick, 1.5, 7.6, 0.5, 30.5, 3.8, zf / 2 + dz); bx(dress, 1.7, 0.25, 0.7, 30.5, 7.7, zf / 2 + dz); }
  bx(blackM, 1.3, 2.6, 1.3, 30.0, 1.3, zf / 2);
  for (let k = 0; k < 7; k++) bx(iron, 0.04, 2.4, 0.04, 29.95, 1.2, zf / 2 - 0.6 + k * 0.2);
  put(iron, new THREE.TorusGeometry(0.72, 0.025, 5, 14, Math.PI), 29.95, 2.4, zf / 2, 0, Math.PI / 2, 0); put(iron, new THREE.TorusGeometry(0.2, 0.02, 5, 10, Math.PI * 1.5), 29.95, 3.2, zf / 2, 0, Math.PI / 2, 0);
  colliders.push({ x0: 29.8, x1: 32, z0: -14, z1: 10, y0: 0, y1: 20 });
  const stoneC = L({ color: 0x8a8576 }), spireM = L({ color: 0x7a7568 });
  base = new THREE.Matrix4().makeTranslation(37, 0, -3);
  bx(stoneC, 4.5, 22, 4.5, 0, 11, 0); bx(stoneC, 3.4, 6, 3.4, 0, 25, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { bx(stoneC, 0.6, 12, 0.6, sx * 2.45, 6, sz * 2.45); bx(stoneC, 0.5, 0.3, 0.5, sx * 2.45, 12.1, sz * 2.45); bx(stoneC, 0.4, 6, 0.4, sx * 2.35, 15, sz * 2.35); }
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { bx(iron, 0.05, 2.4, 0.9, s * 1.71, 25.0, -1.1 + k * 0.44, 0); }
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) bx(iron, 0.9, 2.4, 0.05, -1.1 + k * 0.44, 25.0, s * 1.71);
  bx(stoneC, 3.8, 0.3, 3.8, 0, 28.1, 0);
  put(spireM, new THREE.ConeGeometry(1.9, 14, 16), 0, 35.1, 0);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; put(spireM, new THREE.ConeGeometry(0.35, 1.0, 4), Math.cos(a) * 1.15, 31.0, Math.sin(a) * 1.15); bx(stoneC, 0.45, 0.8, 0.45, Math.cos(a) * 1.3, 30.3, Math.sin(a) * 1.3); }
  const clock = tex(256, 256, (g) => { g.scale(8, 8); g.fillStyle = '#000'; g.fillRect(0, 0, 32, 32); g.fillStyle = '#e0d6b0'; g.beginPath(); g.arc(16, 16, 15, 0, 7); g.fill(); g.fillStyle = '#1a140c'; g.fillRect(15, 4, 2, 12); g.fillRect(15, 6, 2, 10); });
  const cf = new THREE.Mesh(new THREE.CircleGeometry(1.2, 20), B({ map: clock, transparent: true, fog: false })); cf.rotation.y = -Math.PI / 2; add(cf, 34.73, 18, -3);

  // ---------- B5: back-row skyline behind the far side (dark bucket: no extra draw calls) ----------
  base = new THREE.Matrix4();
  { const brH = [14, 19, 12, 21, 16, 11, 18, 15], brSmoke = [3, 5, 6];
    brH.forEach((h, k) => {
      if (k === 0) return;   // that block would stand in Stage A's main road (x -23..-17)
      const w = 6.5, d = 3, cx = -20 + k * (50 / 7), cz = zf - 7.5 - (k % 3) * 2;
      bx(dark, w, h, d, cx, h / 2, cz);
      if (k % 2 === 0) { const t = new THREE.Shape(); t.moveTo(-w / 2, 0); t.lineTo(w / 2, 0); t.lineTo(0, 2.6); t.lineTo(-w / 2, 0); const pr = new THREE.ExtrudeGeometry(t, { depth: d, bevelEnabled: false }); pr.translate(0, 0, -d / 2); put(dark, pr, cx, h, cz); }
      else bx(dark, w + 0.2, 0.5, d + 0.2, cx, h + 0.25, cz);
      const ns = brSmoke.includes(k) ? 2 : 1 + (k % 3);
      for (let q = 0; q < ns; q++) stackPots(dark, cx + (ns === 1 ? 1.6 : (q - (ns - 1) / 2) * 2.4), cz - 0.2, h - 0.5, h + 2.0 + 0.2 * q, 0.7, 0.7, 2 + ((k + q) & 1), q === 0 && brSmoke.includes(k));
      if (k < 6) put(glassM, colorize(new THREE.PlaneGeometry(0.5, 0.8), 0.9, 0.58, 0.22), cx + (k % 2 ? 1.2 : -1.4), h - 1.8 - (k % 3) * 0.4, cz + d / 2 + 0.02);
    }); }

  flush();
  buildClutter(scene);

  // ---------- B6: chimney smoke, one instanced draw call (billboarded about y, scrolling noise) ----------
  const smokeMat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 } }]), fog: true, transparent: true, depthWrite: false,
    vertexShader: `uniform float uTime; varying vec2 vUv; varying float vSeed;
      #include <fog_pars_vertex>
      void main(){ vUv = uv; vec3 c = (modelMatrix * instanceMatrix * vec4(0.,0.,0.,1.)).xyz; vSeed = fract(sin(dot(c.xz, vec2(12.9898, 78.233))) * 43758.5453);
        vec3 tc = cameraPosition - c; vec3 r = normalize(vec3(tc.z, 0., -tc.x) + 1e-5);
        vec3 wp = c + r * position.x + vec3(0., position.y, 0.); wp.x += uv.y * uv.y * 0.7 + sin(uv.y * 2.5 + uTime * .5 + vSeed * 6.) * .08 * uv.y;
        vec4 mvPosition = viewMatrix * vec4(wp, 1.); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv; varying float vSeed;
      #include <fog_pars_fragment>
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1.)), f.x), f.y); }
      void main(){ float w = mix(.16, .5, vUv.y); float xm = abs(vUv.x - .5); float mask = 1. - smoothstep(0., w, xm);
        vec2 p = vec2(vUv.x * 2. + vSeed * 9., vUv.y * 3. - uTime * .3 + vSeed * 10.);
        float n = vn(p * 2.) * .6 + vn(p * 4.7 + 7.) * .4;
        float a = mask * smoothstep(0., .1, vUv.y) * (1. - smoothstep(.5, 1., vUv.y)) * smoothstep(.25, .75, n + .1) * .28;
        gl_FragColor = vec4(.34, .36, .4, a);
        #include <fog_fragment>
      }`,
  });
  const smokeG = new THREE.PlaneGeometry(0.9, 3.5); smokeG.translate(0, 1.75, 0);
  const smoke = new THREE.InstancedMesh(smokeG, smokeMat, Math.max(1, smokeSpots.length)); const smt = new THREE.Matrix4();
  smokeSpots.forEach((v, k) => smoke.setMatrixAt(k, smt.makeTranslation(v.x, v.y, v.z))); smoke.count = smokeSpots.length; smoke.frustumCulled = false; smoke.renderOrder = 2; scene.add(smoke);

  // ---------- B8: a shawled woman with a basket crosses the lane (alpha card, 2-frame walk) ----------
  const walkTex = tex(256, 256, (g) => { for (let f = 0; f < 2; f++) { g.save(); g.translate(f * 128, 0); g.fillStyle = '#060506';
    g.beginPath(); g.arc(64, 36, 14, 0, 7); g.fill(); g.beginPath(); g.moveTo(64, 48); g.bezierCurveTo(22, 60, 26, 150, 34, 196); g.lineTo(94, 196); g.bezierCurveTo(102, 150, 106, 60, 64, 48); g.fill();
    g.fillRect(48 + (f ? 7 : -7), 196, 11, 56); g.fillRect(70 + (f ? -7 : 7), 196, 11, 56);
    g.fillRect(92, 130, 26, 17); g.lineWidth = 3; g.strokeStyle = '#060506'; g.beginPath(); g.arc(105, 130, 10, Math.PI, 0); g.stroke(); g.restore(); } });
  walkTex.repeat.set(0.5, 1);
  const PB = LANE.paths.passerby.pts;   // data: path.passerby (from, to); the timing stays here
  const walkG = new THREE.PlaneGeometry(0.55, 1.62); walkG.translate(0, 0.81, 0);
  const walker = new THREE.Mesh(walkG, new THREE.MeshBasicMaterial({ map: walkTex, transparent: true, depthWrite: false })); walker.position.set(PB[0][0], 0, PB[0][1]); walker.name = 'passerby'; walker.visible = false; walker.frustumCulled = false;
  walker.onBeforeRender = (r, sc, cam) => { walker.rotation.y = Math.atan2(cam.position.x - walker.position.x, cam.position.z - walker.position.z); walker.updateMatrixWorld(); };
  scene.add(walker);
  let tStart = -1;   // wall clock, counted from the moment play begins
  const playClock = () => { const sn = window.__snd; if (tStart < 0 && (!sn || !sn.G || sn.G.state === 'play')) tStart = performance.now(); return tStart < 0 ? -99 : (performance.now() - tStart) / 1000; };
  const tickLane = () => {
    const tw = performance.now() / 1000; smokeMat.uniforms.uTime.value = tw;
    for (const sl of sils) sl.m.position.x = sl.x0 + 0.06 * Math.sin(tw * 2 * Math.PI / 9 + sl.ph);
    const u = (((playClock() - 4) % 41) + 41) % 41;   // crosses 0-7 s, pauses 7-9, returns 9-16, then waits 25 s
    walker.visible = u < 16; if (u < 16) { const f = u < 7 ? u / 7 : u < 9 ? 1 : 1 - (u - 9) / 7; walker.position.x = PB[0][0] + (PB[1][0] - PB[0][0]) * f; walker.position.z = PB[0][1] + (PB[1][1] - PB[0][1]) * f; walkTex.offset.x = (u < 7 || u > 9) && Math.floor(tw / 0.45) % 2 ? 0.5 : 0; }
    requestAnimationFrame(tickLane);
  };
  requestAnimationFrame(tickLane);

  // ---------- the man at the end of the lane ----------
  const stranger = new THREE.Group(); stranger.position.set(LANE.npc.stranger.x, 0, LANE.npc.stranger.z); stranger.rotation.y = LANE.npc.stranger.h * Math.PI / 180; scene.add(stranger);   // data: npc.stranger
  const coatM = L({ color: 0x070708 });
  const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.42, 1.55, 8), coatM); coat.position.y = 0.78; stranger.add(coat);
  const cape = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 0.5, 8), coatM); cape.position.y = 1.4; stranger.add(cape);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), coatM); head.position.y = 1.72; stranger.add(head);
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.32, 8), coatM); hat.position.y = 1.95; stranger.add(hat);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 10), coatM); brim.position.y = 1.8; stranger.add(brim);
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.12), L({ color: 0x1a1210 })); bag.position.set(0.05, 0.55, 0.35); stranger.add(bag); stranger.traverse(o => o.layers.enable(2));

  return { signs, stranger };
}
