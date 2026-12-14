// Stage polish for the market square, the alley and the sky: shop fronts with named fascias, lit windows with silhouettes, window boxes / shutters / drainpipes,
// hanging laundry, string lanterns, ground breakup and clutter, chimney smoke, a layered skyline with moon glow and city haze.
// Everything is static geometry merged into the stage chunks (see stagekit.js Chunk) or a handful of InstancedMesh / Points objects that live in a chunk's group,
// so the zone culling of main.js hides them with the chunk. No real lights are added: warm focal points are emissive materials + additive sprites / ground decals.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tex } from './textures.js';
import { FONT, fitFont } from './fonts.js';
import { hash, poolTex, awningAt } from './stagekit.js';

const col3 = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const now = () => performance.now() * 0.001;
const clampTex = (t) => { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };

// ============================================================ textures
// window atlas 1024x512: left half = 8 lit sash windows with silhouettes (128x256 cells), right half = 8 shop windows (256x128 cells)
const WIN_SIL = 8, SHOP_KINDS = ['tailor', 'fish', 'pawn', 'tobacco', 'hats', 'bread', 'pub', 'jars'];
const winAtlas = clampTex(tex(1024, 512, (g) => {
  const warm = (x, y, w, h, c0 = '#f0b868', c1 = '#8a4a18') => { const r = g.createRadialGradient(x + w / 2, y + h * 0.55, 4, x + w / 2, y + h * 0.55, h * 0.75); r.addColorStop(0, c0); r.addColorStop(1, c1); g.fillStyle = r; g.fillRect(x, y, w, h); };
  const ink = '#140a06';
  // --- sash windows
  for (let i = 0; i < WIN_SIL; i++) {
    const x = (i % 4) * 128, y = Math.floor(i / 4) * 256;
    g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, 128, 256); g.clip();
    warm(0, 0, 128, 256);
    g.fillStyle = ink;
    const head = (cx, cy, r) => { g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); };
    const body = (cx, cy, w, h) => { g.beginPath(); g.moveTo(cx - w * 0.5, cy + h); g.quadraticCurveTo(cx - w * 0.55, cy, cx, cy - 2); g.quadraticCurveTo(cx + w * 0.55, cy, cx + w * 0.5, cy + h); g.fill(); };
    if (i === 0) { head(60, 142, 13); body(60, 156, 56, 70); head(48, 128, 6); g.fillRect(14, 206, 100, 6); g.fillRect(20, 212, 5, 44); g.fillRect(102, 212, 5, 44); g.fillStyle = '#ffe9a0'; g.fillRect(92, 192, 3, 14); g.beginPath(); g.ellipse(93.5, 188, 3, 6, 0, 0, 7); g.fill(); }
    else if (i === 1) { head(66, 120, 14); g.fillRect(52, 104, 28, 5); g.fillRect(56, 98, 20, 8); body(66, 136, 70, 120); g.fillRect(80, 124, 22, 3); g.fillStyle = 'rgba(40,30,24,.5)'; g.beginPath(); g.arc(104, 112, 9, 0, 7); g.fill(); }
    else if (i === 2) { g.fillStyle = '#4a1612'; g.beginPath(); g.moveTo(0, 0); g.lineTo(46, 0); g.quadraticCurveTo(24, 120, 40, 256); g.lineTo(0, 256); g.fill(); g.beginPath(); g.moveTo(128, 0); g.lineTo(88, 0); g.quadraticCurveTo(108, 120, 94, 256); g.lineTo(128, 256); g.fill(); g.fillStyle = ink; g.beginPath(); g.ellipse(64, 218, 15, 18, 0, 0, 7); g.fill(); head(64, 196, 10); g.beginPath(); g.moveTo(55, 190); g.lineTo(54, 176); g.lineTo(62, 187); g.fill(); g.beginPath(); g.moveTo(73, 190); g.lineTo(74, 176); g.lineTo(66, 187); g.fill(); }
    else if (i === 3) { head(44, 158, 10); body(44, 170, 34, 90); head(82, 168, 8); body(82, 178, 28, 80); }
    else if (i === 4) { g.fillRect(0, 70, 128, 4); for (let k = 0; k < 5; k++) { g.fillRect(14 + k * 22, 44, 12, 26); g.fillRect(17 + k * 22, 38, 6, 6); } g.fillRect(63, 0, 2, 40); g.beginPath(); g.moveTo(48, 40); g.lineTo(80, 40); g.lineTo(70, 62); g.lineTo(58, 62); g.fill(); g.fillStyle = '#fff2b0'; g.beginPath(); g.arc(64, 70, 10, 0, 7); g.fill(); }
    else if (i === 5) { body(64, 120, 96, 140); head(64, 108, 15); g.fillStyle = '#2a1a10'; g.beginPath(); g.arc(64, 112, 28, Math.PI, 0); g.fill(); g.fillStyle = ink; g.fillRect(80, 168, 14, 16); }
    else if (i === 6) { g.strokeStyle = '#1e3a20'; g.lineWidth = 11; g.beginPath(); g.arc(64, 138, 30, 0, 7); g.stroke(); g.fillStyle = '#a01818'; g.beginPath(); g.arc(64, 170, 8, 0, 7); g.fill(); g.fillStyle = '#ffe9a0'; g.fillRect(61, 206, 6, 22); g.beginPath(); g.ellipse(64, 200, 4, 8, 0, 0, 7); g.fill(); g.fillStyle = ink; g.fillRect(40, 228, 48, 6); }
    else { head(46, 128, 11); body(46, 142, 40, 100); g.fillRect(52, 142, 52, 3); g.save(); g.translate(86, 150); g.rotate(-0.5); g.beginPath(); g.ellipse(0, 0, 15, 9, 0, 0, 7); g.fill(); g.restore(); }
    // glazing bars + sill shadow, glass sheen
    g.fillStyle = 'rgba(16,8,4,.92)'; g.fillRect(61, 0, 6, 256); g.fillRect(0, 84, 128, 5); g.fillRect(0, 168, 128, 5); g.fillRect(0, 0, 5, 256); g.fillRect(123, 0, 5, 256); g.fillRect(0, 0, 128, 5); g.fillRect(0, 251, 128, 5);
    const gl = g.createLinearGradient(0, 0, 128, 256); gl.addColorStop(0, 'rgba(255,255,255,.14)'); gl.addColorStop(0.35, 'rgba(255,255,255,0)'); g.fillStyle = gl; g.fillRect(0, 0, 128, 256);
    g.restore();
  }
  // --- shop windows (right half)
  SHOP_KINDS.forEach((k, i) => {
    const x = 512 + (i % 2) * 256, y = Math.floor(i / 2) * 128;
    g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, 256, 128); g.clip();
    warm(0, 0, 256, 128, k === 'pub' ? '#ffd890' : '#f2c27a', '#7a3e14');
    g.fillStyle = ink;
    g.fillRect(0, 112, 256, 16);                      // stall riser / display floor
    if (k === 'tailor') { for (const cx of [50, 120, 190]) { g.beginPath(); g.moveTo(cx - 22, 110); g.quadraticCurveTo(cx - 26, 60, cx - 10, 42); g.lineTo(cx + 10, 42); g.quadraticCurveTo(cx + 26, 60, cx + 22, 110); g.fill(); g.fillRect(cx - 2, 20, 4, 24); g.beginPath(); g.arc(cx, 20, 6, 0, 7); g.fill(); } g.fillStyle = '#7a2a22'; g.fillRect(8, 90, 24, 20); g.fillStyle = '#2a4a3a'; g.fillRect(224, 86, 24, 24); }
    else if (k === 'fish') { g.fillStyle = '#2a2018'; g.fillRect(10, 84, 236, 12); g.fillStyle = ink; for (let n = 0; n < 7; n++) { g.beginPath(); g.ellipse(34 + n * 32, 80, 15, 5, 0.1 * (n % 3 - 1), 0, 7); g.fill(); g.beginPath(); g.moveTo(48 + n * 32, 80); g.lineTo(58 + n * 32, 73); g.lineTo(58 + n * 32, 87); g.fill(); } for (let n = 0; n < 4; n++) { g.fillRect(40 + n * 56, 0, 2, 30); g.beginPath(); g.ellipse(41 + n * 56, 40, 5, 13, 0, 0, 7); g.fill(); } }
    else if (k === 'pawn') { for (let n = 0; n < 4; n++) { g.beginPath(); g.arc(30 + n * 56, 70, 18, 0, 7); g.fill(); g.fillStyle = '#e8c860'; g.fillRect(29 + n * 56, 58, 2, 12); g.fillRect(30 + n * 56, 68, 9, 2); g.fillStyle = ink; } g.beginPath(); g.ellipse(210, 80, 24, 14, 0.2, 0, 7); g.fill(); g.fillRect(196, 40, 3, 40); g.fillRect(150, 100, 80, 4); for (const cx of [22, 100]) { g.fillRect(cx, 96, 3, 16); g.fillRect(cx - 6, 108, 15, 4); } }
    else if (k === 'tobacco') { for (let n = 0; n < 6; n++) { g.fillRect(14 + n * 38, 70 + (n % 2) * 8, 28, 34); } g.fillRect(20, 36, 4, 28); g.fillRect(14, 30, 16, 10); g.fillRect(110, 20, 4, 36); g.fillRect(104, 14, 16, 10); g.fillRect(200, 28, 28, 6); g.fillRect(214, 22, 4, 40); }
    else if (k === 'hats') { for (let n = 0; n < 5; n++) { const cx = 34 + n * 48; g.fillRect(cx - 18, 86 - (n % 2) * 20, 36, 4); g.fillRect(cx - 10, 62 - (n % 2) * 20, 20, 26); } g.fillRect(0, 44, 256, 3); g.beginPath(); g.moveTo(30, 44); g.lineTo(50, 44); g.lineTo(46, 20); g.lineTo(34, 20); g.fill(); }
    else if (k === 'bread') { for (let n = 0; n < 7; n++) { g.beginPath(); g.ellipse(26 + n * 34, 98 - (n % 2) * 26, 14, 8, 0.2, 0, 7); g.fill(); } g.fillRect(0, 70, 256, 4); g.beginPath(); g.ellipse(128, 30, 40, 14, 0, 0, 7); g.fill(); }
    else if (k === 'pub') { g.fillStyle = 'rgba(255,240,200,.35)'; g.fillRect(0, 0, 256, 128); g.fillStyle = ink; for (let n = 0; n < 5; n++) { g.beginPath(); g.moveTo(36 + n * 44, 100); g.lineTo(32 + n * 44, 60); g.lineTo(60 + n * 44, 60); g.lineTo(56 + n * 44, 100); g.fill(); } g.beginPath(); g.arc(128, 36, 14, 0, 7); g.fill(); g.fillRect(120, 48, 16, 30); }
    else { for (let r = 0; r < 3; r++) for (let n = 0; n < 8; n++) { g.fillRect(12 + n * 30, 14 + r * 34, 18, 26); g.fillRect(15 + n * 30, 8 + r * 34, 12, 6); } }
    // mullions + frame
    g.fillStyle = 'rgba(16,8,4,.92)'; g.fillRect(84, 0, 5, 128); g.fillRect(168, 0, 5, 128); g.fillRect(0, 0, 256, 6); g.fillRect(0, 0, 5, 128); g.fillRect(251, 0, 5, 128);
    const gl = g.createLinearGradient(0, 0, 256, 128); gl.addColorStop(0, 'rgba(255,255,255,.16)'); gl.addColorStop(0.4, 'rgba(255,255,255,0)'); g.fillStyle = gl; g.fillRect(0, 0, 256, 128);
    g.restore();
  });
}));
// fascia atlas 1024x1280: ten 128 px rows
const FASCIA = [
  ['J. COHEN, TAILOR', '#16281f', '#e6d9a8', 'fell'], ['FISHMONGER', '#13263a', '#e8e4d4', 'fell'], ['PAWNBROKER', '#12100e', '#d8b050', 'fell'], ['TOBACCONIST', '#2e1c10', '#e0c068', 'fell'],
  ['Hatter & Hosier', '#3a1214', '#e0c070', 'frak'], ['BAKER & CONFECTIONER', '#3a2a14', '#f4e8c4', 'fell'], ['THE WHITE HART', '#0e1a12', '#f0d890', 'fell'], ['CHEESEMONGER', '#242a16', '#e8e0b0', 'fell'],
  ['HOT CHESTNUTS  1d', '#1a1e22', '#e8e4d8', 'italic'], ['CHURCH ALLEY', '#0e2038', '#e8e8e0', 'fell'],
];
const fasciaAtlas = clampTex(tex(1024, 1280, (g, w) => FASCIA.forEach(([text, bg, fg, face], r) => {
  const h = 128; g.save(); g.translate(0, r * h);
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = fg; g.globalAlpha = 0.75; g.lineWidth = 4; g.strokeRect(12, 12, w - 24, h - 24); g.lineWidth = 1.5; g.strokeRect(20, 20, w - 40, h - 40); g.globalAlpha = 1;
  g.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 40; i++) g.fillRect((i * 97) % w, (i * 53) % h, 60 + (i * 31) % 90, 2);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  const fam = face === 'frak' ? FONT.frak : FONT.fell, style = face === 'italic' ? 'italic' : '';
  fitFont(g, text, fam, face === 'frak' ? 92 : 80, w - 110, style);
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 4; g.shadowOffsetY = 2; g.fillText(text, w / 2, h / 2 + 4);
  g.restore();
})));
const sootTex = clampTex(tex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }));

// ============================================================ materials
export function extendMats(M) {
  M.glassS = new THREE.MeshBasicMaterial({ map: winAtlas });
  M.fascia = new THREE.MeshLambertMaterial({ map: fasciaAtlas, emissive: 0xffffff, emissiveMap: fasciaAtlas, emissiveIntensity: 0.4, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  M.addSoft = new THREE.MeshBasicMaterial({ map: poolTex, vertexColors: true, color: 0xffa860, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  M.addFaint = new THREE.MeshBasicMaterial({ map: poolTex, vertexColors: true, color: 0xffa860, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.26, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  M.haloSm = M.halo.clone(); M.haloSm.size = 0.75; M.haloSm.opacity = 0.4;
  return M;
}

// ============================================================ helpers
// plane on a wall frame whose uv is a sub-rectangle of an atlas (cols x rows, cell ci/ri)
function atlasQuad(F, key, u, v, w, h, d, cols, rows, ci, ri, rowSpan = 1) {
  const g = new THREE.PlaneGeometry(w, h); g.rotateY(Math.atan2(F.nx, F.nz));
  const uv = g.attributes.uv, u0 = ci / cols, v1 = 1 - ri / rows;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) / cols, v1 - 1 / rows * rowSpan + uv.getY(i) * (rowSpan / rows));
  const [x, z] = F.pt(u + w / 2, d); F.c.plane(key, g, x, v + h / 2, z, 0);
}
// shop window cells occupy the right half of the window atlas (2 cols x 4 rows of 256x128): uv = x 0.5..1, y quarter strips
function shopQuad(F, u, v, w, h, d, kind) {
  const g = new THREE.PlaneGeometry(w, h); g.rotateY(Math.atan2(F.nx, F.nz));
  const uv = g.attributes.uv, col = kind % 2, row = Math.floor(kind / 2);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 + col * 0.25 + uv.getX(i) * 0.25, 1 - row * 0.25 - 0.25 + uv.getY(i) * 0.25);
  const [x, z] = F.pt(u + w / 2, d); F.c.plane('glassS', g, x, v + h / 2, z, 0);
}
function winQuad(F, u, v, w, h, d, idx) {
  const g = new THREE.PlaneGeometry(w, h); g.rotateY(Math.atan2(F.nx, F.nz));
  const uv = g.attributes.uv, col = idx % 4, row = Math.floor(idx / 4);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, col * 0.125 + uv.getX(i) * 0.125, 1 - row * 0.5 - 0.5 + uv.getY(i) * 0.5);
  const [x, z] = F.pt(u + w / 2, d); F.c.plane('glassS', g, x, v + h / 2, z, 0);
}
const wallGlow = (F, u, v, w, h, d = 0.05, key = 'addFaint') => { const g = new THREE.PlaneGeometry(w, h); g.rotateY(Math.atan2(F.nx, F.nz)); const [x, z] = F.pt(u, d); F.c.plane(key, g, x, v, z, 0); };
const groundGlow = (c, x, y, z, sx, sz, key = 'addSoft', ry = 0) => { const g = new THREE.PlaneGeometry(sx, sz); g.rotateX(-Math.PI / 2); g.rotateY(ry); g.translate(x, y, z); c.put(key, g); };

// ============================================================ facades
// shops: [{ u, side, name, awn: [hex1, hex2] | null, lit }]: door at u, display window on `side`, fascia over both. Returns the footprints (to skip the plain ground-floor windows).
export function shopRanges(shops) { return shops.map(s => s.side > 0 ? [s.u - 0.95, s.u + 3.2] : [s.u - 3.2, s.u + 0.95]); }
export function shopfronts(c, F, shops, o = {}) {
  shops.forEach((s, k) => {
    const a = s.side > 0 ? s.u - 0.85 : s.u - 3.15, w = 4.0, wu = s.side > 0 ? s.u + 0.85 : s.u - 3.05, ww = 2.2;   // fascia [a, a+w], window [wu, wu+ww]
    const kind = s.kind ?? s.name % SHOP_KINDS.length;
    F.box('vc', a - 0.04, a + w + 0.04, 2.72, 3.28, 0.0, 0.11, 0x120e0a);               // fascia board
    atlasQuad(F, 'fascia', a + 0.05, 2.76, w - 0.1, 0.5, 0.115, 1, 10, 0, s.name);
    F.box('stone', a - 0.12, a + w + 0.12, 3.28, 3.4, 0, 0.2, 0);                       // cornice over it
    F.box('vc', wu - 0.1, wu + ww + 0.1, 0.0, 0.62, 0, 0.1, 0x241a12);                  // bulkhead
    F.box('vc', wu - 0.1, wu + ww + 0.1, 2.28, 2.4, 0, 0.12, 0x1a140e);                 // transom beam
    shopQuad(F, wu, 0.62, ww, 1.66, 0.045, kind);
    for (const uu of [wu - 0.1, wu + ww]) F.box('vc', uu, uu + 0.1, 0.0, 2.4, 0, 0.12, 0x1a140e);
    F.box('stone', wu - 0.14, wu + ww + 0.14, 0.58, 0.66, 0.04, 0.2, 0);                // sill
    if (s.awn) awningAt(F, wu + ww / 2, ww + 0.2, 2.62, s.awn[0], s.awn[1], 0.8);
    const wc = wu + ww / 2;
    // warm pool on the pavement in front of the window + a soft wash on the wall around it
    const [px, pz] = F.pt(wc, o.pool || 1.3); groundGlow(c, px, 0.137, pz, 3.6, 2.2, 'addSoft', Math.atan2(F.nx, F.nz));
    wallGlow(F, wc, 1.5, ww + 1.2, 2.4, 0.06, 'addSoft');
    if (s.name === 2) pawnSign(c, F, a + w - 0.4, 3.5);
    if (s.name === 0) tailorSign(F, a + 0.7, 3.5);
  });
}
// the three golden balls on an iron bracket
function pawnSign(c, F, u, v) {
  F.box('vc', u - 0.02, u + 0.02, v - 0.04, v + 0.04, 0.1, 0.78, 0x14110d);
  F.box('vc', u - 0.015, u + 0.015, v - 0.46, v + 0.04, 0.72, 0.76, 0x14110d);
  for (const [du, dv] of [[-0.14, -0.42], [0.14, -0.42], [0, -0.16]]) { const [x, z] = F.pt(u + du, 0.74), g = new THREE.SphereGeometry(0.11, 8, 6); g.translate(x, v + dv, z); c.put('vc', g, 0xc8a038); }
}
// a hanging tailor's sign: a gold shears-and-board shape (cloth bolt on a bracket)
function tailorSign(F, u, v) {
  F.box('vc', u - 0.02, u + 0.02, v - 0.04, v + 0.04, 0.1, 0.62, 0x14110d);
  F.box('vc', u - 0.2, u + 0.2, v - 0.46, v - 0.1, 0.58, 0.66, 0x1a2a20);
  F.box('vc', u - 0.15, u + 0.15, v - 0.4, v - 0.34, 0.66, 0.68, 0xc8a850);
}
const SHUT = [0x2a3a2a, 0x3a2a1c, 0x1e2a3a, 0x3a1e1e];
// window dressing + lit windows with silhouettes + drainpipes along a facade. o.groundSkip(u): ground windows already replaced by shops.
export function facadeDetail(c, F, len, H, o = {}) {
  const seed = o.seed || 1, ws = F.wins || [];
  ws.forEach((wn, i) => {
    const upper = wn.v > 2.2, r = hash(wn.u * 3.7 + seed, wn.v + i), r2 = hash(wn.u * 1.3 + seed * 5, wn.v * 2.1);
    if (upper && wn.v < H - 1.5) {
      const lit = wn.lit ? r < 0.8 : r < (o.litUpper ?? 0.18);
      if (lit) {
        winQuad(F, wn.u - wn.w / 2, wn.v, wn.w, wn.h, 0.036, Math.floor(r2 * 8));
        wallGlow(F, wn.u, wn.v + wn.h / 2, wn.w + 0.9, wn.h + 1.0, 0.05);
      }
      if (r2 > 0.55 && r2 < 0.8) {   // window box with snow and holly
        const bu0 = wn.u - wn.w / 2 - 0.08, bu1 = wn.u + wn.w / 2 + 0.08;
        F.box('vc', bu0, bu1, wn.v - 0.34, wn.v - 0.12, 0.1, 0.34, 0x3a2a1c); F.box('vc', bu0 + 0.02, bu1 - 0.02, wn.v - 0.12, wn.v - 0.06, 0.12, 0.32, 0xcfd6e0);
        for (let k = 0; k < 4; k++) { const [x, z] = F.pt(bu0 + 0.1 + k * (bu1 - bu0 - 0.2) / 3, 0.22), g = new THREE.ConeGeometry(0.07, 0.2, 5); g.translate(x, wn.v - 0.02, z); c.put('vc', g, 0x1e3a22); }
        const [bx, bz] = F.pt(wn.u, 0.26), bg = new THREE.SphereGeometry(0.03, 4, 3); bg.translate(bx, wn.v - 0.04, bz); c.put('vc', bg, 0xa01818);
      } else if (r2 >= 0.8) {   // shutters
        const hex = SHUT[Math.floor(hash(wn.u, seed) * 4)];
        for (const s of [-1, 1]) { const uc = wn.u + s * (wn.w / 2 + 0.26); F.box('vc', uc - 0.2, uc + 0.2, wn.v - 0.04, wn.v + wn.h + 0.04, 0.0, 0.05, hex); for (let k = 1; k < 6; k++) F.box('vc', uc - 0.2, uc + 0.2, wn.v + k * wn.h / 6 - 0.01, wn.v + k * wn.h / 6 + 0.01, 0.05, 0.07, 0x0e0a06); }
      }
    } else if (!upper && wn.lit && r < 0.6) {
      winQuad(F, wn.u - wn.w / 2, wn.v, wn.w, wn.h, 0.036, Math.floor(r2 * 8));
    }
  });
  // drainpipes with brackets (the facade already has one at each end)
  (o.pipes || []).forEach(u => {
    F.cyl('vc', u, 0.1, H - 0.7, 0.1, 0.05, 0.05, 0x1a1a1a, 6); F.box('vc', u - 0.09, u + 0.09, H - 0.95, H - 0.55, 0.03, 0.17, 0x1a1a1a);
    for (let y = 0.6; y < H - 1; y += 1.9) F.box('vc', u - 0.07, u + 0.07, y, y + 0.05, 0.02, 0.15, 0x101010);
  });
  // door steps
  (F.doors || []).forEach(d => { if (o.steps !== false && hash(d.u, seed) < 0.9) { F.box('stone', d.u - d.w / 2 - 0.05, d.u + d.w / 2 + 0.05, 0, 0.07, 0.6, 1.0, 0); F.box('stone', d.u - d.w / 2 - 0.2, d.u + d.w / 2 + 0.2, 0, 0.035, 0.98, 1.3, 0); } });
}

// enamel street-name plate (fascia atlas row `row`) on a wall frame, with a bracket
export function signBoard(c, F, u, v, row, w = 1.2, h = 0.17) {
  F.box('vc', u - w / 2 - 0.04, u + w / 2 + 0.04, v - 0.04, v + h + 0.04, 0.0, 0.07, 0x101820);
  atlasQuad(F, 'fascia', u - w / 2, v, w, h, 0.075, 1, 10, 0, row);
}
// wall-bracket gas lamp: iron arm, glazed lantern (emissive), halo, strong warm pool on the ground and a wash on the wall
export function wallLamp(c, F, u, v) {
  F.box('vc', u - 0.03, u + 0.03, v - 0.07, v + 0.05, 0.03, 0.58, 0x101012);
  F.box('vc', u - 0.09, u + 0.09, v - 0.02, v + 0.0, 0.42, 0.7, 0x101012);
  F.box('lampG', u - 0.1, u + 0.1, v, v + 0.3, 0.46, 0.66, 0);
  F.box('vc', u - 0.12, u + 0.12, v + 0.3, v + 0.34, 0.44, 0.68, 0x101012);
  const cp = new THREE.ConeGeometry(0.15, 0.1, 4); cp.rotateY(Math.PI / 4); const [cx, cz] = F.pt(u, 0.56); cp.translate(cx, v + 0.4, cz); c.put('vc', cp, 0x101012);
  c.halo(cx, v + 0.15, cz);
  const [gx, gz] = F.pt(u, 1.2); groundGlow(c, gx, 0.135, gz, 6.5, 6.5, 'add');
  wallGlow(F, u, v + 0.1, 3.2, 3.0, 0.07, 'addSoft');
}

// ============================================================ lanterns, bunting
const lanternTargets = new WeakMap();
// a catenary string between two points with paper lanterns (instanced, see finishLanterns) and bunting; the rope itself is merged into 'vc'
export function lanternString(c, x0, y0, z0, x1, y1, z1, o = {}) {
  const n = o.n || 8, sag = o.sag || 1.4, len = Math.hypot(x1 - x0, z1 - z0), segs = Math.max(8, Math.round(len / 1.6));
  const at = (t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - sag * 4 * t * (1 - t), z0 + (z1 - z0) * t];
  for (let i = 0; i < segs; i++) {
    const a = at(i / segs), b = at((i + 1) / segs), dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz);
    const g = new THREE.BoxGeometry(0.025, 0.025, L); g.lookAt(new THREE.Vector3(dx, dy, dz)); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); c.put('vc', g, 0x2a2218);
  }
  const list = lanternTargets.get(c) || []; lanternTargets.set(c, list);
  const cols = o.cols || [0xff8a3a, 0xffc060, 0xe85a3a, 0xf4e2a0, 0xff9a50];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, p = at(t);
    list.push({ x: p[0], y: p[1] - 0.26, z: p[2], s: 0.8 + hash(i, x0 + z1) * 0.5, col: (i + Math.floor(Math.abs(x0))) % 2 === 1 ? 0x3c2c1e : cols[(i + Math.floor(Math.abs(x0))) % cols.length] });
    const g = new THREE.BoxGeometry(0.01, 0.2, 0.01); g.translate(p[0], p[1] - 0.1, p[2]); c.put('vc', g, 0x2a2218);
    if (n >= 4 ? i === Math.floor(n / 2) : i === 0) c.halo2(p[0], p[1] - 0.27, p[2]);
  }
  if (o.bunting) {   // pennants between the lanterns: double-sided triangles hung from the rope
    const cl = [0x6a2a24, 0x2a4a3a, 0x8a7a3a, 0x2a3a5a, 0x7a5a2a], m = Math.round(len / 0.5);
    for (let i = 0; i < m; i++) {
      const t = (i + 0.5) / m, p = at(t), q = at(t + 0.35 / len), ang = Math.atan2(q[0] - p[0], q[2] - p[2]), g = new THREE.BufferGeometry();
      const hx = Math.sin(ang) * 0.12, hz = Math.cos(ang) * 0.12, hy = 0.32;
      const pos = [p[0] - hx, p[1], p[2] - hz, p[0] + hx, p[1], p[2] + hz, p[0], p[1] - hy, p[2], p[0] + hx, p[1], p[2] + hz, p[0] - hx, p[1], p[2] - hz, p[0], p[1] - hy, p[2]];
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(18).fill(0).map((_, k) => (k % 3 === 1 ? 1 : 0)), 3)); c.put('vc', g, cl[i % cl.length]);
    }
  }
  // wall brackets at both ends
  for (const [x, y, z] of [[x0, y0, z0], [x1, y1, z1]]) c.box('vc', x - 0.06, y - 0.06, z - 0.06, x + 0.06, y + 0.06, z + 0.06, 0x14110d);
}
function finishLanterns(c) {
  const list = lanternTargets.get(c); if (!list || !list.length) return;
  const g = new THREE.IcosahedronGeometry(0.15, 1); g.scale(1, 1.25, 1);
  const m = new THREE.InstancedMesh(g, lanternMat, list.length), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  list.forEach((l, i) => { M4.compose(new THREE.Vector3(l.x, l.y, l.z), q, new THREE.Vector3(l.s, l.s, l.s)); m.setMatrixAt(i, M4); m.setColorAt(i, col.setHex(l.col)); });
  m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.frustumCulled = false; m.name = c.name + ':lanterns'; c.group.add(m);
}
const lanternMat = new THREE.MeshBasicMaterial({ color: 0xa0a0a0 });

// ============================================================ laundry
const U_TIME = { value: 0 };
const clothMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
clothMat.onBeforeCompile = (sh) => {
  sh.uniforms.uTime = U_TIME;
  sh.vertexShader = 'uniform float uTime;\nattribute vec2 aSw;\n' + sh.vertexShader.replace('#include <begin_vertex>',
    `vec3 transformed = vec3(position);
     float sw = aSw.x, ph = aSw.y;
     transformed.x += (sin(uTime * 1.25 + ph) * 0.03 + sin(uTime * 2.9 + ph * 2.0) * 0.008) * sw;
     transformed.z += (sin(uTime * 0.85 + ph * 1.7) * 0.06 + sin(uTime * 2.3 + ph) * 0.015) * sw;
     transformed.y += (sin(uTime * 1.1 + ph) * 0.01) * sw;`);
};
clothMat.customProgramCacheKey = () => 'sndCloth';
const CLOTH = [0x8e8a7c, 0x6e7178, 0x7a6e58, 0x55575e, 0x5e6450, 0x86705f, 0x464c5a, 0x9a9686, 0x6a574d];
const clothBuf = new WeakMap();
// one garment: list of rect patches (u0,u1,v0,v1, droop = v shift per u, flare) hung below the rope point p. Slightly curved (fold), twisted and draped.
function garment(buf, kind, p, dir, slope, hex, seed) {
  const patches = {
    shirt: [[-0.2, 0.2, 0, 0.72, 0], [0.2, 0.5, 0, 0.3, 0.95], [-0.5, -0.2, 0, 0.3, -0.95]],
    sheet: [[-0.55, 0.55, 0, 0.95, 0]],
    johns: [[-0.2, 0.2, 0, 0.22, 0], [-0.2, -0.02, 0.22, 1.05, 0], [0.02, 0.2, 0.22, 1.05, 0]],
    stock: [[-0.1, -0.02, 0, 0.55, 0], [0.04, 0.12, 0, 0.55, 0]],
    skirt: [[-0.17, 0.17, 0, 0.9, 0, 0.16]],
    towel: [[-0.2, 0.2, 0, 0.5, 0]],
  }[kind];
  const C = 4, R = 5, fold = (hash(seed, 3) - 0.5) * 0.12, tw = (hash(seed, 8) - 0.5) * 0.5, base = col3(hex);
  const cs = Math.cos(tw), sn = Math.sin(tw), ddx = dir[0] * cs - dir[2] * sn, ddz = dir[0] * sn + dir[2] * cs, nnx = -ddz, nnz = ddx;
  for (const [u0, u1, v0, v1, sl, flare] of patches) {
    const o0 = buf.pos.length / 3;
    for (let r = 0; r <= R; r++) for (let k = 0; k <= C; k++) {
      const s = k / C, t = r / R, uu = u0 + (u1 - u0) * s + (flare ? (s - 0.5) * 2 * flare * t : 0);
      const vv = v0 + (v1 - v0) * t + (sl ? sl * (uu - (sl > 0 ? u0 : u1)) : 0);
      const ww = fold * Math.sin(Math.PI * s) * (0.35 + 0.65 * t) + (kind === 'sheet' ? 0.045 * Math.sin(uu * 7 + seed) * (0.4 + t) : 0) + (hash(seed + k, r) - 0.5) * 0.012;
      buf.pos.push(p[0] + ddx * uu + nnx * ww, p[1] + uu * slope - vv, p[2] + ddz * uu + nnz * ww);
      const hem = Math.min(1, vv), dirt = 1 - 0.28 * hem * hem - 0.06 * hash(k * 3 + seed, r), sat = 0.97 + 0.06 * hash(r, seed);
      buf.col.push(base[0] * dirt * sat, base[1] * dirt, base[2] * dirt * (2 - sat));
      buf.sw.push(Math.min(1, 0.12 + vv * 0.95) * (kind === 'stock' ? 1.3 : 1), seed * 1.7 + u0 * 3);
    }
    for (let r = 0; r < R; r++) for (let k = 0; k < C; k++) { const a = o0 + r * (C + 1) + k, b = a + 1, d = a + C + 1, e = d + 1; buf.idx.push(a, d, b, b, d, e); }
  }
}
// hanging laundry: sagging rope between two wall brackets, garments on wooden pegs. x0,z0 -> x1,z1 are the bracket positions (on the wall faces).
export function laundry(c, x0, z0, x1, z1, y, seed = 1) {
  const sag = 0.28 + 0.12 * hash(seed, 4), dy = (hash(seed, 6) - 0.5) * 0.5, len = Math.hypot(x1 - x0, z1 - z0), dir = [(x1 - x0) / len, 0, (z1 - z0) / len];
  const at = (t) => [x0 + (x1 - x0) * t, y + dy * (t - 0.5) - sag * 4 * t * (1 - t), z0 + (z1 - z0) * t];
  const segs = 12;
  for (let i = 0; i < segs; i++) {
    const a = at(i / segs), b = at((i + 1) / segs), dxx = b[0] - a[0], dyy = b[1] - a[1], dzz = b[2] - a[2], L = Math.hypot(dxx, dyy, dzz);
    const g = new THREE.BoxGeometry(0.022, 0.022, L); g.lookAt(new THREE.Vector3(dxx, dyy, dzz)); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); c.put('vc', g, 0x8a7a60);
  }
  // wall brackets: plate + eye
  for (const [x, yy, z] of [[x0, at(0)[1], z0], [x1, at(1)[1], z1]]) {
    c.box('vc', x - 0.07, yy - 0.1, z - 0.07, x + 0.07, yy + 0.1, z + 0.07, 0x14110d);
    const ex = x + dir[0] * (x === x0 ? 1 : -1) * 0.1, ez = z + dir[2] * (x === x0 ? 1 : -1) * 0.1; c.box('vc', ex - 0.03, yy - 0.025, ez - 0.03, ex + 0.03, yy + 0.025, ez + 0.03, 0x1a1a1a);
  }
  let buf = clothBuf.get(c); if (!buf) { buf = { pos: [], col: [], sw: [], idx: [] }; clothBuf.set(c, buf); }
  const kinds = ['shirt', 'sheet', 'johns', 'stock', 'skirt', 'towel', 'shirt', 'johns'];
  let t = 0.14 + hash(seed, 1) * 0.06, k = 0;
  while (t < 0.84) {
    const kind = kinds[Math.floor(hash(seed * 3 + k, 11) * kinds.length)], wid = ({ shirt: 1.0, sheet: 1.1, johns: 0.45, stock: 0.3, skirt: 0.4, towel: 0.4 })[kind];
    const p = at(t), p2 = at(Math.min(1, t + 0.05)), slope = (p2[1] - p[1]) / (len * 0.05);
    const hex = CLOTH[Math.floor(hash(seed + k * 5, 2) * CLOTH.length)];
    garment(buf, kind, p, dir, slope, hex, seed * 10 + k);
    // two pegs
    for (const du of [-wid * 0.3, wid * 0.3]) { const pp = at(Math.max(0.02, Math.min(0.98, t + du / len))); c.box('vc', pp[0] - 0.012, pp[1] - 0.05, pp[2] - 0.012, pp[0] + 0.012, pp[1] + 0.04, pp[2] + 0.012, 0x6a4a2a); }
    t += (wid + 0.16 + hash(k, seed) * 0.35) / len; k++;
  }
}
function finishCloth(c) {
  const b = clothBuf.get(c); if (!b || !b.pos.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3)); g.setAttribute('aSw', new THREE.Float32BufferAttribute(b.sw, 2)); g.setIndex(b.idx);
  g.computeVertexNormals(); g.computeBoundingSphere(); g.boundingSphere.radius += 0.3;
  const m = new THREE.Mesh(g, clothMat); m.name = c.name + ':cloth'; m.onBeforeRender = () => { U_TIME.value = now(); }; c.tris += b.idx.length / 3; c.group.add(m);
}

// ============================================================ ground breakup + clutter
const inBox = (c, x, z, pad) => c.colliders.some(k => x > k.x0 - pad && x < k.x1 + pad && z > k.z0 - pad && z < k.z1 + pad && k.y1 < 29);
// flat decal polygon (ragged disc) at height y with a vertex colour
function decal(c, x, z, r, sq, ry, y, hex, k = 7) {
  const g = new THREE.CircleGeometry(r, k); g.rotateX(-Math.PI / 2); g.scale(1, 1, sq); g.rotateY(ry); g.translate(x, y, z); c.put('vc', g, hex);
}
// feathered snow patch: centre + inner ring (body colour) + ~20 jittered rim vertices coloured like the ground under them, so vertex-colour interpolation fades the patch out to the cobbles (no alpha, same 'vc' material)
const _c3 = new THREE.Color(), lerpHex = (a, b, t) => _c3.setHex(a).lerp(new THREE.Color(b), t);
function snowPatch(c, x, z, r, sq, ry, y, body, ground, sd, N = 20) {
  const pos = [], col = [], nor = [], idx = [], cs = Math.cos(ry), sn = Math.sin(ry);
  const add = (lx, lz, h, colr) => { const px = lx, pz = lz * sq; pos.push(x + px * cs + pz * sn, y + h, z - px * sn + pz * cs); nor.push(0, 1, 0); col.push(colr.r, colr.g, colr.b); };
  const crown = new THREE.Color(body).lerp(new THREE.Color(0xffffff), 0.12), bodyC = new THREE.Color(body);
  add(0, 0, 0.004, crown);
  for (let i = 0; i < N; i++) { const a = i / N * 6.2832, j = 0.78 + 0.44 * hash(i + 17, sd); add(Math.cos(a) * r * 0.5 * j, Math.sin(a) * r * 0.5 * j, 0.002, bodyC); }
  for (let i = 0; i < N; i++) { const a = (i + 0.3 * hash(i, sd + 5)) / N * 6.2832, j = 0.72 + 0.56 * hash(i, sd), gc = new THREE.Color(ground).offsetHSL(0, 0, (hash(i + 3, sd) - 0.5) * 0.02); add(Math.cos(a) * r * j, Math.sin(a) * r * j, 0, gc); }
  for (let i = 0; i < N; i++) { const i2 = (i + 1) % N; idx.push(0, 1 + i2, 1 + i); idx.push(1 + i, 1 + i2, 1 + N + i2, 1 + i, 1 + N + i2, 1 + N + i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  const vc = new Float32Array(idx.length * 3); idx.forEach((k, j) => { vc[j * 3] = col[k * 3]; vc[j * 3 + 1] = col[k * 3 + 1]; vc[j * 3 + 2] = col[k * 3 + 2]; });
  c.put('vc', g, 0xffffff, { vcol: vc });
}
// o: { x0,x1,z0,z1 (area), seed, stalls: [[x,z]], keepOut: (x,z) => bool (corridor etc.) }
export function groundBreakup(c, o) {
  const { x0, x1, z0, z1, seed } = o, W = x1 - x0, D = z1 - z0, GROUND = 0x34373e;
  // cobble tone variation: mud, pale paving, wet sheen, soot
  const tones = [0x2c261e, 0x362e24, 0x4c4a42, 0x403c34, 0x181d24, 0x1e1a16, 0x56524a];
  for (let i = 0; i < 70; i++) {
    const x = x0 + W * hash(i, seed), z = z0 + D * hash(seed, i + 3);
    if (o.keepOut(x, z)) continue;
    snowPatch(c, x, z, 0.7 + 2.4 * hash(i, seed + 5), 0.45 + 0.5 * hash(i + 2, seed), hash(i, 9) * 3.14, 0.0055 + (i % 6) * 0.0016, tones[i % tones.length], GROUND, seed + i * 11, 14);
  }
  // old snow: survives against walls, kerbs, stall legs and corners; only a few patches out in the open middle. Rims fade to the ground tone.
  const bodies = [0x5c626d, 0x646a75, 0x565c66];
  const anchors = [];   // [x, z, ry (along the feature), size scale]
  const segs = (o.walls || []).concat([[x1, z0, x1, z1, -1, 0]]);   // + the kerb on the road side
  for (let i = 0; i < 16; i++) { const [wx0, wz0, wx1, wz1, nx, nz] = segs[i % segs.length], t = hash(i, seed + 40), off = 0.45 + 0.7 * hash(i, seed + 41); anchors.push([wx0 + (wx1 - wx0) * t + nx * off, wz0 + (wz1 - wz0) * t + nz * off, Math.atan2(-(wz1 - wz0), wx1 - wx0), 1.1]); }
  (o.stalls || []).forEach(([sx, sz], k) => { for (let m = 0; m < 2; m++) { const a = hash(k, seed + 50 + m) * 6.28; anchors.push([sx + Math.cos(a) * 1.4, sz + Math.sin(a) * 0.9, a, 0.8]); } });
  for (const [cx, cz, ux, uz] of [[x0, z0, 1, 1], [x1, z0, -1, 1], [x0, z1, 1, -1]]) anchors.push([cx + ux * 1.1, cz + uz * 1.1, 0.7, 1.3]);
  for (let i = 0; i < 4; i++) anchors.push([x0 + W * (0.25 + 0.5 * hash(i, seed + 60)), z0 + D * (0.3 + 0.4 * hash(seed + 61, i)), hash(i, 62) * 3.14, 0.7]);
  anchors.slice(0, 40).forEach(([x, z, ry, k], i) => {
    if (o.keepOut(x, z) || inBox(c, x, z, 0.3)) return;
    snowPatch(c, x, z, (0.7 + 0.9 * hash(i, seed + 42)) * k, 0.4 + 0.3 * hash(i, seed + 43), ry, 0.0035 + (i % 4) * 0.0009, bodies[i % 3], GROUND, seed + i * 7);
  });
  // footprint trails across the snow: alternating dark prints with a pale rim, three trails that cross the square
  for (const [ax, az, bx, bz] of o.trails || []) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.floor(L / 0.62), ry = Math.atan2(bx - ax, bz - az);
    for (let i = 0; i < n; i++) {
      const t = i / n, side = i % 2 ? 1 : -1, wob = Math.sin(t * 9 + ax) * 0.5, x = ax + (bx - ax) * t + Math.cos(ry) * (side * 0.14 + wob), z = az + (bz - az) * t - Math.sin(ry) * (side * 0.14 + wob);
      if (o.keepOut(x, z) || inBox(c, x, z, 0.1)) continue;
      decal(c, x, z, 0.17, 1.9, ry + (side * 0.12), 0.0155, 0x80868f, 6); decal(c, x, z, 0.12, 1.8, ry + (side * 0.12), 0.0165, 0x1a1712, 6);
    }
  }
  // wheel ruts: two parallel dark grooves with pale snow ridges either side, running from the road entrance across the square
  for (const [ax, az, bx, bz, bend] of o.ruts || []) {
    const n = 22;
    for (const off of [-0.55, 0.55]) {
      const pts = []; for (let i = 0; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t + Math.sin(t * 6.28 * 0.8 + bend) * 1.2; pts.push([x, z + off]); }
      for (let i = 0; i < n; i++) {
        const [pa, pb] = [pts[i], pts[i + 1]]; if (o.keepOut(pa[0], pa[1]) || o.keepOut(pb[0], pb[1])) continue;
        const dx = pb[0] - pa[0], dz = pb[1] - pa[1], L = Math.hypot(dx, dz), ry = Math.atan2(dx, dz);
        for (const [wd, lat, hex, yy] of [[0.2, 0, 0x14100c, 0.0105], [0.07, -0.19, 0x6e747e, 0.0125], [0.07, 0.19, 0x6e747e, 0.0125]]) {
          if (hex === 0x6e747e && hash(i, off * 7 + seed) < 0.4) continue;
          const g = new THREE.PlaneGeometry(wd, L * 1.04); g.rotateX(-Math.PI / 2); g.rotateY(ry); g.translate((pa[0] + pb[0]) / 2 + Math.cos(ry) * lat, yy, (pa[1] + pb[1]) / 2 - Math.sin(ry) * lat); c.put('vc', g, hex);
        }
      }
    }
  }
  // dirty snow piles against the walls and stall legs (grey-brown lumps, merged)
  const lump = (x, z, r, h) => { const g = new THREE.IcosahedronGeometry(1, 1); g.scale(r, h, r * (0.7 + 0.5 * hash(x, z))); g.rotateY(hash(z, x) * 6.28); g.translate(x, h * 0.2, z); c.put('vc', g, [0xd2d6e0, 0xb8bcc8, 0xa8a8a4, 0xc4c8d4][Math.floor(hash(x * 3, z) * 4)]); };
  for (const [wx0, wz0, wx1, wz1, nx, nz] of o.walls || []) {
    const L = Math.hypot(wx1 - wx0, wz1 - wz0), n = Math.round(L / 0.85);
    for (let i = 0; i < n; i++) { const t = (i + hash(i, seed + 4)) / n, x = wx0 + (wx1 - wx0) * t + nx * (0.25 + 0.2 * hash(i, 2)), z = wz0 + (wz1 - wz0) * t + nz * (0.25 + 0.2 * hash(i, 3)); if (o.keepOut(x, z) || inBox(c, x, z, 0.05)) continue; if (hash(i, seed) < 0.12) continue; lump(x, z, 0.4 + 0.6 * hash(i, seed + 8), 0.2 + 0.2 * hash(i + 5, seed)); snowPatch(c, x + nx * 0.1, z + nz * 0.1, 1.0 + 0.5 * hash(i, 6), 0.6, Math.atan2(-(wz1 - wz0), wx1 - wx0), 0.0125, 0x8a909c, GROUND, seed + i * 3); }
  }
  for (const [sx, sz] of o.stalls || []) for (let k = 0; k < 6; k++) { const a = hash(k, sx) * 6.28, x = sx + Math.cos(a) * 1.3, z = sz + Math.sin(a) * 0.7; if (o.keepOut(x, z) || inBox(c, x, z, 0.05)) continue; lump(x, z, 0.35 + 0.25 * hash(k, sz), 0.14 + 0.1 * hash(sz, k)); }
}
const itemMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
// scattered clutter: cabbage leaves, straw, broken crate planks, baskets: four InstancedMeshes (one draw call each) for the whole square
export function clutter(c, o) {
  const { x0, x1, z0, z1, seed } = o, W = x1 - x0, D = z1 - z0, ok = (x, z) => !o.keepOut(x, z) && !inBox(c, x, z, 0.25);
  const kinds = [
    { n: 150, geo: () => { const g = new THREE.IcosahedronGeometry(0.1, 0); g.scale(1, 0.22, 0.8); return g; }, cols: [0x2e4a1c, 0x3a5622, 0x24401a, 0x55633a], y: 0.02, sc: [0.7, 1.6] },
    { n: 190, geo: () => new THREE.BoxGeometry(0.34, 0.01, 0.014), cols: [0x9a8442, 0x7a6a34, 0xb09a54, 0x8a7438], y: 0.014, sc: [0.6, 1.5], rot: true },
    { n: 46, geo: () => new THREE.BoxGeometry(0.55, 0.035, 0.1), cols: [0x5a4630, 0x4a3a28, 0x6a5438, 0x3a2c1a], y: 0.025, sc: [0.5, 1.3], tilt: 0.25 },
    { n: 9, geo: () => { const g = new THREE.CylinderGeometry(0.24, 0.17, 0.26, 8, 1, true); g.translate(0, 0.13, 0); const bot = new THREE.CircleGeometry(0.17, 8); bot.rotateX(-Math.PI / 2); bot.translate(0, 0.01, 0); return mergeGeometries([g.toNonIndexed(), bot.toNonIndexed()]); }, cols: [0x8a6a38, 0x6a4a28, 0x9a7a44], y: 0, sc: [0.8, 1.1], mat: new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }) },
  ];
  const M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
  kinds.forEach((kd, ki) => {
    const pts = [];
    for (let tries = 0; pts.length < kd.n && tries < kd.n * 12; tries++) {
      // clustered: pick a cluster centre, then jitter (stall bases, wall bases and the middle of the square all collect rubbish)
      const cx = x0 + W * hash(Math.floor(tries / 5) + ki * 31, seed), cz = z0 + D * hash(seed + ki, Math.floor(tries / 5) + 9);
      const x = cx + (hash(tries, ki + 2) - 0.5) * 3.2, z = cz + (hash(ki, tries + 5) - 0.5) * 3.2;
      if (x < x0 || x > x1 || z < z0 || z > z1 || !ok(x, z)) continue; pts.push([x, z, tries]);
    }
    const m = new THREE.InstancedMesh(kd.geo(), kd.mat || itemMat, pts.length);
    pts.forEach(([x, z, t], i) => {
      const s = kd.sc[0] + (kd.sc[1] - kd.sc[0]) * hash(t, ki + 7);
      e.set(kd.tilt ? (hash(t, 1) - 0.5) * kd.tilt : 0, hash(t, ki) * 6.28, kd.tilt ? (hash(t, 2) - 0.5) * kd.tilt : 0); q.setFromEuler(e);
      M4.compose(new THREE.Vector3(x, kd.y + (ki === 1 ? hash(t, 4) * 0.01 : 0), z), q, new THREE.Vector3(s, s, s)); m.setMatrixAt(i, M4);
      m.setColorAt(i, col.setHex(kd.cols[t % kd.cols.length]).multiplyScalar(0.8 + 0.3 * hash(t, 12)));
    });
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.frustumCulled = false; m.name = c.name + ':clutter' + ki; c.group.add(m);
  });
}

// ============================================================ warm focal points
const emberMat = new THREE.MeshBasicMaterial({ map: poolTex, color: 0xff7a30, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
// chestnut seller: roasting pan on a little barrow with a hooded flue, glowing coals, embers, a chalk price board, soft ground pool (flickering). Footprint stays inside the existing 0.8 m collider box +- 0.35.
export function chestnutStand(c, x, z) {
  const bx = (a, b, y0, y1, e, f, hex) => c.box('vc', x + a, y0, z + e, x + b, y1, z + f, hex);
  bx(-0.5, 0.5, 0.0, 0.07, -0.34, 0.34, 0x1c1814);                       // barrow bed (under the brazier)
  for (const s of [-1, 1]) { const g = new THREE.CylinderGeometry(0.3, 0.3, 0.04, 10); g.rotateZ(Math.PI / 2); g.translate(x + s * 0.5, 0.3, z); c.put('vc', g, 0x201810); }
  bx(-0.5, -0.46, 0.3, 0.5, -0.3, 0.3, 0x3a2c1c);
  c.cyl('vc', x, 0.46, 0.5, z, 0.32, 0.32, 0x2a2622, 10);                // pan rim
  c.cyl('vc', x, 0.5, 0.52, z, 0.27, 0.27, 0x0e0c0a, 10);
  for (let i = 0; i < 9; i++) c.box('lampG', x + (hash(i, x) - 0.5) * 0.4, 0.5, z + (hash(x, i) - 0.5) * 0.4, x + (hash(i, x) - 0.5) * 0.4 + 0.06, 0.545, z + (hash(x, i) - 0.5) * 0.4 + 0.06, 0);  // hot coals
  for (let i = 0; i < 14; i++) { const g = new THREE.SphereGeometry(0.03, 5, 4); g.scale(1, 0.7, 1); g.translate(x + (hash(i, 5) - 0.5) * 0.46, 0.53, z + (hash(5, i) - 0.5) * 0.46); c.put('vc', g, 0x6a3a1c); }   // chestnuts
  c.cyl('vc', x + 0.4, 0.5, 1.6, z - 0.3, 0.04, 0.04, 0x1a1816, 6);     // flue
  bx(-0.1, 0.46, 1.0, 1.04, -0.36, 0.36, 0x1a1816);                      // hood
  c.halo(x, 0.62, z); c.halo(x, 0.8, z);
  groundGlow(c, x, 0.139, z, 4.6, 4.2, 'addSoft');
  groundGlow(c, x, 0.137, z, 12, 9.5, 'addFaint');
  for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283 + 0.3 * hash(k, 2), r = 2.6 + 1.6 * hash(k, 5); groundGlow(c, x + Math.cos(a) * r, 0.1435, z + Math.sin(a) * r, 0.35 + 0.3 * hash(k, 8), 1.6 + 1.6 * hash(k, 3), 'addSoft', Math.PI / 2 - a); }   // wet-cobble sheen: radial reflection streaks of the fire
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2), emberMat.clone()); fl.position.set(x, 0.142, z); fl.name = 'emberFlicker';
  fl.onBeforeRender = () => { const t = now(); fl.material.opacity = 0.55 + 0.2 * Math.sin(t * 7.1) * Math.sin(t * 3.3) + 0.08 * Math.sin(t * 17.0); };
  c.group.add(fl);
  emberPoints(c, x, 0.55, z);
  // chalk price board on the barrow's side (fascia atlas row 8)
  const g = new THREE.PlaneGeometry(0.8, 0.2), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), 1 - 9 / 10 + uv.getY(i) * 0.1);
  g.rotateY(Math.PI); g.translate(x - 0.05, 0.62, z + 0.37); c.put('fascia', g);
}

// small shared ShaderMaterial for drifting soft points (chimney smoke, ember sparks). Time comes from onBeforeRender, no per-frame JS update in main.js.
const pointVS = `uniform float uT; uniform float uPx; uniform float uRise; uniform float uSpeed; uniform float uAlpha;
attribute float aPh; varying float vA;
void main(){ float f = fract(aPh + uT * uSpeed); vec3 p = position + vec3(f * f * 3.5 + sin(uT * 0.3 + aPh * 20.0) * f * 0.9, f * uRise, f * 1.2 + cos(uT * 0.22 + aPh * 17.0) * f * 0.8);
  vA = sin(f * 3.14159) * uAlpha; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = min(uPx * (0.8 + f * 2.4) / max(-mv.z, 0.5), 220.0); gl_Position = projectionMatrix * mv; }`;
const pointFS = `uniform vec3 uCol; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.15, d) * vA; if (a < 0.002) discard; gl_FragColor = vec4(uCol, a); }`;
const mkPoints = (pos, ph, u) => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aPh', new THREE.Float32BufferAttribute(ph, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(pos[0], pos[1] + u.uRise.value * 0.5, pos[2]), 400);
  const m = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, ...u }, vertexShader: pointVS, fragmentShader: pointFS, transparent: true, depthWrite: false, fog: false });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 5; p.onBeforeRender = () => { m.uniforms.uT.value = now(); }; return p;
};
function emberPoints(c, x, y, z) {
  const pos = [], ph = []; for (let i = 0; i < 10; i++) { pos.push(x + (hash(i, 3) - 0.5) * 0.3, y, z + (hash(3, i) - 0.5) * 0.3); ph.push(i / 10); }
  const p = mkPoints(pos, ph, { uPx: { value: 14 }, uRise: { value: 2.2 }, uSpeed: { value: 0.28 }, uAlpha: { value: 0.9 }, uCol: { value: new THREE.Color(1.0, 0.5, 0.18) } }); p.name = 'embers'; c.group.add(p);
}
// hanging oil lantern under a stall awning pole: emissive glass + halo + a small pool on the counter and the ground in front
export function hangLantern(c, x, y, z, o = {}) {
  c.box('vc', x - 0.012, y, z - 0.012, x + 0.012, y + 0.3, z + 0.012, 0x14110d);
  c.box('lampG', x - 0.07, y - 0.2, z - 0.07, x + 0.07, y, z + 0.07, 0); c.box('vc', x - 0.09, y, z - 0.09, x + 0.09, y + 0.04, z + 0.09, 0x14110d); c.box('vc', x - 0.08, y - 0.24, z - 0.08, x + 0.08, y - 0.2, z + 0.08, 0x14110d);
  c.halo2(x, y - 0.1, z);
  groundGlow(c, x + (o.dx || 0), 0.136, z + (o.dz || 0.6), o.pool || 3.2, o.pool || 3.2, 'addSoft');
}
// chimney smoke for every chimney recorded by facade() in this chunk
function finishSmoke(c) {
  if (!c.chimneys.length) return;
  const pos = [], ph = []; c.chimneys.forEach(([x, z, y], i) => { for (let k = 0; k < 4; k++) { pos.push(x, y, z); ph.push((k + hash(i, k)) / 4); } });
  const p = mkPoints(pos, ph, { uPx: { value: 260 }, uRise: { value: 9 }, uSpeed: { value: 0.03 }, uAlpha: { value: 0.2 }, uCol: { value: new THREE.Color(0.52, 0.5, 0.52) } }); p.name = c.name + ':smoke'; c.group.add(p);
}
export function finish(c) { finishLanterns(c); finishCloth(c); finishSmoke(c); }

// ============================================================ the skyline
// A ring of silhouettes at three depths (paler with distance), chimney stacks with pots, a church spire, a moon with glow and a warm haze band at the horizon.
// None of it writes depth on the long route (same rule as the sky itself): see setSkyMode().
export function skyline(scene) {
  const grp = new THREE.Group(); grp.name = 'skyline';
  const pos = [], col = [], idx = [];
  const addBox = (x0, y0, z0, x1, y1, z1, rot, cx, cz, hexBot, hexTop) => {   // axis box rotated about the ring centre-line, vertex colour fades bottom -> top
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.rotateY(rot); g.translate(cx, 0, cz); push(g, hexBot, hexTop, y0, y1);
  };
  const push = (g, hb, ht, y0, y1) => {
    g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, o = pos.length / 3, cb = col3(hb), ct = col3(ht);
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); const t = Math.min(1, Math.max(0, (p.getY(i) - y0) / Math.max(1, y1 - y0))); col.push(cb[0] + (ct[0] - cb[0]) * t, cb[1] + (ct[1] - cb[1]) * t, cb[2] + (ct[2] - cb[2]) * t); idx.push(o + i); }
  };
  const layers = [   // radius, base colour (haze) / top colour, height range (3-4 storeys + pitched roof), blocks. Far layers: only a touch paler/bluer than the near roofs
    { r: 76, hb: 0x2b3246, ht: 0x1a2030, h: [9.5, 14], n: 56, chim: 0.7 },
    { r: 64, hb: 0x1c2232, ht: 0x131825, h: [9, 13.5], n: 48, chim: 0.7 },
    { r: 53, hb: 0x10141d, ht: 0x0b0e15, h: [8.5, 13], n: 42, chim: 0.6 },
  ];
  const prism = (w, d, rh) => { const sh = new THREE.Shape(); sh.moveTo(-d / 2, 0); sh.lineTo(d / 2, 0); sh.lineTo(0, rh); sh.closePath(); const g = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false }); g.translate(0, 0, -w / 2); g.rotateY(Math.PI / 2); return g; };
  layers.forEach((L, li) => {
    for (let i = 0; i < L.n; i++) {
      const a = (i + 0.5 * hash(i, li)) / L.n * Math.PI * 2, w = (2 * Math.PI * L.r / L.n) * (0.9 + 0.3 * hash(i, li + 4)), h = L.h[0] + (L.h[1] - L.h[0]) * hash(i, li + 9), d = 6 + 3 * hash(li, i);
      const cx = Math.sin(a) * L.r, cz = Math.cos(a) * L.r, rot = a;   // local x = along the ring tangent
      addBox(-w / 2, -4, -d / 2, w / 2, h, d / 2, rot, cx, cz, L.hb, L.ht);
      const rh = d * (0.32 + 0.2 * hash(i, li + 22)), pr = prism(w * 1.02, d * 1.04, rh); pr.translate(0, h, 0); pr.rotateY(rot); pr.translate(cx, 0, cz); push(pr, L.ht, L.ht, h, h + rh);   // pitched roof, ridge along the terrace
      if (li < 2) for (let k = 0; k < 4; k++) {   // a few dim warm windows (vertex colour, no lights): small boxes on the face towards the centre
        if (hash(i * 5 + k, li + 60) > 0.3) continue;
        const wx = (hash(i + k, li + 70) - 0.5) * w * 0.8, wy = 1.5 + (h - 4) * hash(k, i + li * 9);
        addBox(wx - 0.4, wy, -d / 2 - 0.2, wx + 0.4, wy + 1.1, -d / 2, rot, cx, cz, 0x7a5a30, 0x5e4426);
      }
      const nc = hash(i, li + 31) < L.chim ? 1 + Math.floor(hash(i, li + 40) * 2.4) : 0;
      for (let k = 0; k < nc; k++) {   // chimney stack + pots, rising 1-3 m above the ridge
        const lx = (hash(i * 7 + k, li) - 0.5) * w * 0.8, top = h + rh + 1 + 2 * hash(i + k, li + 50), cw = 0.9 + 0.4 * hash(k, i);
        addBox(lx - cw / 2, h - 1, -cw / 2, lx + cw / 2, top, cw / 2, rot, cx, cz, L.ht, L.ht);
        for (const dx of [-0.25, 0.25]) { const g = new THREE.CylinderGeometry(0.24, 0.2, 0.8 + 0.4 * hash(k, i + dx), 6); g.translate(lx + dx * cw, top + 0.4, 0); g.rotateY(rot); g.translate(cx, 0, cz); push(g, L.ht, L.ht, top, top + 1); }
      }
    }
  });
  // church: nave + tower + tall spire (and a smaller steeple elsewhere)
  const church = (ang, r, S) => {
    const cx = Math.sin(ang) * r, cz = Math.cos(ang) * r, hb = 0x1c2232, ht = 0x121724;
    addBox(-9 * S, -4, -4 * S, 9 * S, 11 * S, 4 * S, ang, cx, cz, hb, ht);                         // nave
    addBox(-3.2 * S, -4, -3.2 * S, 3.2 * S, 27 * S, 3.2 * S, ang, cx, cz, hb, ht);                    // tower
    const sp = new THREE.ConeGeometry(2.7 * S, 22 * S, 8); sp.translate(0, 27 * S + 11 * S, 0); sp.rotateY(ang); sp.translate(cx, 0, cz); push(sp, ht, ht, 27 * S, 49 * S);   // spire
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const g = new THREE.ConeGeometry(0.5 * S, 3 * S, 4); g.translate(dx * 2.9 * S, 28.5 * S, dz * 2.9 * S); g.rotateY(ang); g.translate(cx, 0, cz); push(g, ht, ht, 27 * S, 30 * S); }   // pinnacles
    const cr = new THREE.BoxGeometry(0.2 * S, 2.4 * S, 0.2 * S); cr.translate(0, 49 * S + 1.2 * S, 0); cr.rotateY(ang); cr.translate(cx, 0, cz); push(cr, ht, ht, 49 * S, 52 * S);
    const cb = new THREE.BoxGeometry(1.3 * S, 0.2 * S, 0.2 * S); cb.translate(0, 49 * S + 1.7 * S, 0); cb.rotateY(ang); cb.translate(cx, 0, cz); push(cb, ht, ht, 49 * S, 52 * S);
  };
  // tall factory chimneys (1888 East End): slim tapering stacks that rise above the nearer roofs
  [[0.3, 1, 36], [1.7, 0, 40], [3.4, 1, 34], [5.0, 0, 38]].forEach(([ang, li, hh], i) => {
    const r = [74, 66, 58][li], cx = Math.sin(ang) * r, cz = Math.cos(ang) * r, hb = [0x2b3246, 0x1c2232, 0x10141d][li], ht = [0x1a2030, 0x131825, 0x0b0e15][li];
    const g = new THREE.CylinderGeometry(0.9, 1.6, hh + 4, 8); g.translate(0, (hh - 4) / 2, 0); g.translate(cx, 0, cz); push(g, hb, ht, -4, hh);
    const rim = new THREE.CylinderGeometry(1.15, 0.95, 0.8, 8); rim.translate(cx, hh + 0.4, cz); push(rim, ht, ht, hh, hh + 1);
  });
  church(Math.atan2(-0.45, -0.89), 71, 1.0);      // north-west, visible over the market roofs
  church(Math.atan2(0.8, 0.6), 74, 0.7);          // south-east
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  g.computeBoundingSphere(); g.boundingSphere.radius = 200;
  const sil = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide, depthWrite: false })); sil.name = 'skylineBlocks'; sil.frustumCulled = false;
  // warm city haze: open cylinder with a vertical gradient (additive, no depth), brighter towards the east end
  const hz = new THREE.CylinderGeometry(78, 78, 40, 36, 1, true), hmat = new THREE.MeshBasicMaterial({
    map: clampTex(tex(256, 64, (gg, w, h) => { const gr = gg.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, 'rgba(255,150,70,.55)'); gr.addColorStop(0.25, 'rgba(230,120,60,.22)'); gr.addColorStop(0.6, 'rgba(120,90,110,.07)'); gr.addColorStop(1, 'rgba(60,70,110,0)'); gg.fillStyle = gr; gg.fillRect(0, 0, w, h);
      for (let i = 0; i < 6; i++) { const cx = hash(i, 4) * w, rg = gg.createRadialGradient(cx, h, 2, cx, h, 70); rg.addColorStop(0, 'rgba(255,170,90,.35)'); rg.addColorStop(1, 'rgba(255,170,90,0)'); gg.fillStyle = rg; gg.fillRect(0, 0, w, h); } })),
    side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, color: 0xffffff,
  });
  const haze = new THREE.Mesh(hz, hmat); haze.position.y = 8; haze.name = 'skyHaze'; haze.frustumCulled = false;
  // moon: bright disc + wide soft glow, towards the moon light (22, 30, -20)
  const mdir = new THREE.Vector3(22, 0, -20).normalize(), moonP = new THREE.Vector3(mdir.x * 70, 46, mdir.z * 70);
  const moonTex = clampTex(tex(128, 128, (gg) => { const r = gg.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(235,240,255,1)'); r.addColorStop(0.1, 'rgba(210,222,250,.9)'); r.addColorStop(0.16, 'rgba(150,170,220,.35)'); r.addColorStop(0.45, 'rgba(90,110,170,.12)'); r.addColorStop(1, 'rgba(60,80,140,0)'); gg.fillStyle = r; gg.fillRect(0, 0, 128, 128); }));
  const moon = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), new THREE.MeshBasicMaterial({ map: moonTex, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  moon.position.copy(moonP); moon.lookAt(0, 1.65, 0); moon.name = 'moonGlow'; moon.frustumCulled = false;
  const disc = new THREE.Mesh(new THREE.CircleGeometry(2.6, 20), new THREE.MeshBasicMaterial({ color: 0xdfe6f4, fog: false, depthWrite: false })); disc.position.copy(moonP).multiplyScalar(0.995); disc.lookAt(0, 1.65, 0); disc.name = 'moonDisc'; disc.frustumCulled = false;
  grp.add(haze, moon, disc, sil);
  const parts = [[moon, -9.8, 0.01], [disc, -9.7, 0.02], [haze, -9.5, 0.03], [sil, -9, 0.05]];   // [mesh, renderOrder on the long route, renderOrder elsewhere]
  parts.forEach(([m]) => { m.material.depthWrite = false; });
  scene.add(grp);
  return {
    group: grp,
    // far = on the long route (the sky writes no depth there: neither may the skyline, or the lamp mist lands on it); otherwise like the sky: ordinary depth, drawn after the world
    setMode(far, outside) { grp.visible = outside; for (const [m, a, b] of parts) { m.renderOrder = far ? a : b; m.material.depthWrite = !far; } },
  };
}
