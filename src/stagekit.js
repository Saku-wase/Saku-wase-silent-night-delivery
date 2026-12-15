// Stage A (the night walk from the station): building kit.
// Everything is baked into world space and merged per material inside a "chunk" (one THREE.Group = one zone item that main.js culls by player position).
// No real lights (the light count is constant): lamps are emissive glass + an additive ground pool + a Points halo.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { pbr } from './pbr.js';
import { tex } from './textures.js';
import * as SN from './snow.js';
import { FONT, fitFont } from './fonts.js';
import * as LS from './lampstate.js';
import { mb, me } from './rndmark.js';

export const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
export const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const col3 = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

// ---------- textures ----------
const winTex = (lit) => tex(64, 96, (g, w, h) => {
  g.fillStyle = lit ? '#2a1a0c' : '#3a352e'; g.fillRect(0, 0, w, h);
  const pane = (x, y, ww, hh) => {
    if (lit) { const r = g.createRadialGradient(x + ww / 2, y + hh * 0.4, 1, x + ww / 2, y + hh / 2, hh * 0.8); r.addColorStop(0, '#ffd890'); r.addColorStop(1, '#a0642c'); g.fillStyle = r; }
    else { const r = g.createLinearGradient(x, y, x + ww, y + hh); r.addColorStop(0, '#141a20'); r.addColorStop(0.5, '#0a0d11'); r.addColorStop(1, '#10151a'); g.fillStyle = r; }
    g.fillRect(x, y, ww, hh);
  };
  for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) pane(5 + c * 28, 5 + r * 29, 26, 27);
  if (lit) { g.fillStyle = 'rgba(40,18,8,.55)'; g.fillRect(5, 5, 26, 30); g.fillRect(33, 5, 26, 14); }   // half-drawn curtain
  else { g.strokeStyle = 'rgba(120,140,160,.18)'; g.lineWidth = 2; for (let r = 0; r < 3; r++) { g.beginPath(); g.moveTo(8, 12 + r * 29); g.lineTo(26, 5 + r * 29); g.stroke(); } }
});
const glowTex = tex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,214,150,1)'); r.addColorStop(0.2, 'rgba(255,170,80,.4)'); r.addColorStop(1, 'rgba(255,140,50,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
glowTex.wrapS = glowTex.wrapT = THREE.ClampToEdgeWrapping;
const poolTex = tex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,190,110,.9)'); r.addColorStop(0.45, 'rgba(255,150,70,.35)'); r.addColorStop(1, 'rgba(255,130,50,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
poolTex.wrapS = poolTex.wrapT = THREE.ClampToEdgeWrapping;

// one atlas for every shop sign of the stage (one material = one draw call per chunk). 4 columns x 4 rows of 256x64 cells
export const SIGNS = ['WHITECHAPEL STATION', 'TOBACCONIST', 'BUTCHER', 'G. HOLLOWAY  GROCER', 'PAWNBROKER', 'BOOTS & SHOES', 'CHEMIST', 'COAL & COKE', 'BAKER', 'FRIED FISH', 'LODGINGS', 'CORN CHANDLER', 'COMMERCIAL ST.', 'CAB RANK', 'No. 9', 'THE ROYAL OAK'];
const SIGN_PAL = [['#0f1c2a', '#e6dcb0'], ['#2a1a10', '#d8b860'], ['#3a1214', '#eadcc0'], ['#10261c', '#e0cc88'], ['#1a1a2a', '#d8b860'], ['#2a1c10', '#e2d2a0'], ['#102a28', '#e4e0c0'], ['#18181a', '#c8c0a8'], ['#3a2a14', '#f0e4c0'], ['#14243a', '#e8e0c0'], ['#2a2220', '#cfc4a8'], ['#243014', '#e0d8a0'], ['#0e1a26', '#e8e8e0'], ['#101a10', '#e0d8a0'], ['#1a1208', '#d8b860'], ['#2a1210', '#e0c880']];
const signAtlas = tex(1024, 256, (g, w, h) => {
  SIGN_PAL.forEach(([bg, fg], i) => {
    const x = (i % 4) * 256, y = Math.floor(i / 4) * 64;
    g.fillStyle = bg; g.fillRect(x, y, 256, 64); g.strokeStyle = fg; g.globalAlpha = 0.8; g.lineWidth = 2; g.strokeRect(x + 4, y + 4, 248, 56); g.globalAlpha = 1;
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; const t = SIGNS[i]; fitFont(g, t, FONT.fell, 40, 232); g.fillText(t, x + 128, y + 33);
  });
});
export function signTexture(lines, w = 256, h = 96, bg = '#10201a', fg = '#e8d9a0') {
  return tex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 3; g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = fg; g.textAlign = 'center'; const n = lines.length;
    lines.forEach((t, i) => { fitFont(g, t, FONT.fell, Math.floor(h * (i === 0 ? 0.46 : 0.26) / (i === 0 && n === 1 ? 0.9 : 1.1)), w - 22); g.fillText(t, w / 2, h * (n > 1 ? 0.42 + i * 0.32 : 0.62)); });
  });
}

export function makeMats() {
  const L = (o) => new THREE.MeshLambertMaterial(o), B = (o) => new THREE.MeshBasicMaterial(o);
  return {
    brick: SN.clingSnow(pbr('slumped_mortar_brick', { tile: 1, tint: 0xc8b088, vertexColors: true }).clone(), 1),
    dkbrick: SN.clingSnow(pbr('dark_brick_wall', { tile: 1.2, tint: 0x8a7a70, vertexColors: true }).clone(), 0.8),
    stone: pbr('stone_tiles_02', { tile: 1, tint: 0xb5ab98 }),
    plank: pbr('weathered_planks', { tile: 0.6, tint: 0x6a5a48 }),
    ground: pbr('square_cobblestone', { tile: 0.7, tint: 0x8c867a, normalScale: 2.2 }),
    flags: pbr('stone_tiles_02', { tile: 0.8, tint: 0x9a9284, normalScale: 1.6 }),
    vc: L({ vertexColors: true }),
    glassD: B({ map: winTex(false) }), glassL: B({ map: winTex(true) }),
    lampG: B({ color: 0xffcf86, vertexColors: true }),   // vertexColors on lampG / add* / halo: the per-lamp factor (src/lampstate.js) is the colour
    sign: L({ map: signAtlas, emissive: 0x241c12 }),
    add: new THREE.MeshBasicMaterial({ map: poolTex, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    halo: new THREE.PointsMaterial({ map: glowTex, vertexColors: true, size: 1.5, sizeAttenuation: true, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    glassRoof: B({ color: 0x6f9696, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }),
  };
}

const WUV = new Set(['brick', 'dkbrick', 'stone', 'plank', 'ground', 'flags']);
const VCK = new Set(['vc']);
const SHADE = new Set(['brick', 'dkbrick']);
const LAMPK = new Set(['lampG', 'add', 'addSoft', 'addFaint']);   // materials whose vertex colour is a lamp's factor (white = unmodulated)
const LAMP_FLOOR = { lampG: 0.05 };                                    // the glass keeps 5 % of its colour when the lamp is out
function worldUV(g) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    if (az >= ax && az >= ay) uv.setXY(i, p.getX(i), p.getY(i)); else if (ax >= ay) uv.setXY(i, p.getZ(i), p.getY(i)); else uv.setXY(i, p.getX(i), p.getZ(i));
  }
}
function shadeBrick(g, tone, wet) {
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let k = 0.95 * tone;
    if (y < 0.9) k -= 0.5 * (1 - y / 0.9);
    k -= 0.4 * sm(5.0, 11.0, y);
    k *= 0.84 + 0.16 * hash(Math.floor(x * 0.9 + z * 0.9), Math.floor(y * 1.1));
    if (wet) k *= 0.85;
    k = Math.max(0.16, k); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
}

// ---------- chunk: a merged piece of world with its own visibility rule ----------
export class Chunk {
  constructor(name, vis, mats) { this.name = name; this.vis = vis; this.mats = mats; this.buf = {}; this.group = new THREE.Group(); this.group.name = name; this.halos = []; this.halos2 = []; this.haloTag = []; this.halo2Tag = []; this.tags = {}; this.curLamp = null; this.colliders = []; this.chimneys = []; this.tris = 0; }
  put(key, g, hex = 0x808080, o = {}) {
    if (g.index) g = g.toNonIndexed();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (WUV.has(key)) worldUV(g);
    if (SHADE.has(key)) shadeBrick(g, o.tone || 1, o.wet);
    else if (VCK.has(key) && o.vcol) g.setAttribute('color', new THREE.BufferAttribute(o.vcol, 3));
    else if (VCK.has(key)) { const [r, gg, b] = col3(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = r; a[i * 3 + 1] = gg; a[i * 3 + 2] = b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
    if (LAMPK.has(key)) { const n = g.attributes.position.count; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); (this.tags[key] ||= []).push(this.curLamp); }
    (this.buf[key] ||= []).push(g);
  }
  // world axis-aligned box (optionally with segments along y so brick shading has vertices to work with)
  box(key, x0, y0, z0, x1, y1, z1, hex, o = {}) {
    if (x1 - x0 < 1e-4 || y1 - y0 < 1e-4 || z1 - z0 < 1e-4) return;
    const hs = o.hs || (SHADE.has(key) ? Math.max(1, Math.ceil((y1 - y0) / 1.5)) : 1);
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0, 1, hs, 1); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    this.put(key, g, hex, o);
  }
  cyl(key, x, y0, y1, z, r0, r1, hex, seg = 6) { const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, seg); g.translate(x, (y0 + y1) / 2, z); this.put(key, g, hex); }
  plane(key, g, x, y, z, hex) { g.translate(x, y, z); this.put(key, g, hex); }
  solid(x0, z0, x1, z1, y1 = 30) { this.colliders.push({ x0, x1, z0, z1, y0: 0, y1 }); }
  halo(x, y, z) { this.halos.push(x, y, z); this.haloTag.push(this.curLamp); }
  halo2(x, y, z) { this.halos2.push(x, y, z); this.halo2Tag.push(this.curLamp); }   // small dim halo (garland / stall lanterns)
  flush(parent) {
    for (const k in this.buf) {
      const g = mergeGeometries(this.buf[k]); if (!g) continue;
      if (LAMPK.has(k)) { let o = 0; this.buf[k].forEach((q, i) => { const n = q.attributes.position.count, l = this.tags[k][i]; if (l) LS.bindColor(l, g.attributes.color, o, n, LAMP_FLOOR[k] || 0); o += n; }); }
      const m = new THREE.Mesh(g, this.mats[k]); m.name = this.name + ':' + k; m.matrixAutoUpdate = false;
      if (k === 'add' || k === 'addSoft' || k === 'addFaint') m.renderOrder = 2; if (k === 'glassRoof') m.renderOrder = 3;
      this.tris += g.attributes.position.count / 3; this.group.add(m);
    }
    if (this.halos.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.halos, 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.halos.length).fill(1), 3)); g.computeBoundingSphere();
      this.haloTag.forEach((l, i) => LS.bindColor(l, g.attributes.color, i, 1));
      const p = new THREE.Points(g, this.mats.halo); p.renderOrder = 4; this.group.add(p);
    }
    if (this.halos2.length) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.halos2, 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.halos2.length).fill(1), 3)); g.computeBoundingSphere();
      this.halo2Tag.forEach((l, i) => LS.bindColor(l, g.attributes.color, i, 1));
      const p = new THREE.Points(g, this.mats.haloSm || this.mats.halo); p.renderOrder = 4; this.group.add(p);
    }
    SN.flush(this.group);
    this.buf = {}; parent.add(this.group); return this;
  }
}

// ---------- wall frame: u runs along the wall, v up, d outward; u = (nz, -nx) so textures are never mirrored ----------
export function Frame(c, ox, oz, nx, nz) {
  const ux = nz, uz = -nx;
  const f = {
    c, ox, oz, nx, nz, ux, uz,
    pt: (u, d) => [ox + u * ux + d * nx, oz + u * uz + d * nz],
    box(key, u0, u1, v0, v1, d0, d1, hex, o) {
      const [xa, za] = f.pt(u0, d0), [xb, zb] = f.pt(u1, d1);
      c.box(key, Math.min(xa, xb), v0, Math.min(za, zb), Math.max(xa, xb), v1, Math.max(za, zb), hex, o);
    },
    quad(key, u, v, w, h, d, hex) {
      const g = new THREE.PlaneGeometry(w, h); g.rotateY(Math.atan2(nx, nz));
      const [x, z] = f.pt(u + w / 2, d); c.plane(key, g, x, v + h / 2, z, hex);
    },
    cyl(key, u, v0, v1, d, r0, r1, hex, seg) { const [x, z] = f.pt(u, d); c.cyl(key, x, v0, v1, z, r0, r1, hex, seg); },
    snow(len, d, u, v, dd = 0, o = {}) { const [x, z] = f.pt(u, dd); SN.slab(len, d, x, v, z, { ry: Math.atan2(nx, nz), ...o }); },
  };
  return f;
}

// sash window: glass quad + stone sill and lintel
export function windowAt(F, u, v, w, h, lit, o = {}) {
  (F.wins ||= []).push({ u, v, w, h, lit });   // recorded so stagedeco.facadeDetail can dress the windows
  F.quad(lit ? 'glassL' : 'glassD', u - w / 2, v, w, h, 0.02);
  F.box('stone', u - w / 2 - 0.1, u + w / 2 + 0.1, v - 0.11, v, 0, 0.15, 0);
  if (!o.noSnow && hash(u * 3.1, v) < 0.75) F.snow(w + 0.16, 0.13, u, v, 0.08, { pad: true, h: 0.02, step: 0.22 });
  F.box('stone', u - w / 2 - 0.1, u + w / 2 + 0.1, v + h, v + h + 0.14, 0, 0.1, 0);
  if (o.boards) { for (let k = 0; k < 3; k++) F.box('plank', u - w / 2 - 0.05, u + w / 2 + 0.05, v + 0.12 + k * (h - 0.3) / 2.6, v + 0.12 + k * (h - 0.3) / 2.6 + 0.16, 0.03, 0.07, 0); }
}

// enamel shop sign from the atlas (idx into SIGNS) on a dark board with a bracket
export function signAt(F, u, v, w, h, idx, o = {}) {
  const d = o.d ?? 0.1;
  F.box('vc', u - w / 2 - 0.05, u + w / 2 + 0.05, v - 0.05, v + h + 0.05, 0.02, d - 0.01, 0x14110d);
  const g = new THREE.PlaneGeometry(w, h); g.rotateY(Math.atan2(F.nx, F.nz));
  const uv = g.attributes.uv, col = idx % 4, row = Math.floor(idx / 4), v1 = 1 - row / 4;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (col + uv.getX(i)) / 4, v1 - 0.25 + uv.getY(i) * 0.25);
  const [x, z] = F.pt(u, d); F.c.plane('sign', g, x, v + h / 2, z);
}
// striped canvas awning over a shop front (tilted, with a valance)
export function awningAt(F, u, w, v, h1, h2, proj = 1.0) {
  const n = Math.max(2, Math.round(w / 0.4)), sw = w / n, ry = Math.atan2(F.nx, F.nz), tilt = 0.32, drop = Math.sin(tilt) * proj;
  for (let i = 0; i < n; i++) {
    const uc = u - w / 2 + sw * (i + 0.5), hex = i % 2 ? h1 : h2;
    const g = new THREE.BoxGeometry(sw, 0.03, proj * Math.cos(tilt)); g.rotateX(tilt); g.rotateY(ry);
    const [x, z] = F.pt(uc, proj / 2); g.translate(x, v - drop / 2, z); F.c.put('vc', g, hex);
    const vg = new THREE.BoxGeometry(sw, 0.2, 0.03); vg.rotateY(ry); const [vx, vz] = F.pt(uc, proj); vg.translate(vx, v - drop - 0.1, vz); F.c.put('vc', vg, hex);
  }
}

// door with stone case, fanlight and a step. lit: warm fanlight
export function doorAt(F, u, w, paint, o = {}) {
  const h = o.h || 2.2; (F.doors ||= []).push({ u, w });
  F.box('vc', u - w / 2, u + w / 2, 0.12, h, 0, 0.05, paint);
  F.box('vc', u - w / 2 + 0.12, u - 0.04, 0.3, h * 0.48, 0.05, 0.08, 0x1a1410);
  F.box('vc', u + 0.04, u + w / 2 - 0.12, 0.3, h * 0.48, 0.05, 0.08, 0x1a1410);
  F.box('vc', u - w / 2 + 0.12, u + w / 2 - 0.12, h * 0.55, h - 0.12, 0.05, 0.08, 0x1a1410);
  F.box('stone', u - w / 2 - 0.14, u - w / 2, 0, h + 0.3, 0, 0.12, 0); F.box('stone', u + w / 2, u + w / 2 + 0.14, 0, h + 0.3, 0, 0.12, 0);
  F.box('stone', u - w / 2 - 0.2, u + w / 2 + 0.2, h + 0.3, h + 0.46, 0, 0.18, 0);
  F.quad(o.lit ? 'lampG' : 'glassD', u - w / 2, h + 0.02, w, 0.26, 0.03);
  F.box('stone', u - w / 2 - 0.15, u + w / 2 + 0.15, 0, 0.14, 0.12, 0.62, 0);
  F.box('vc', u + w / 2 - 0.2, u + w / 2 - 0.12, 1.0, 1.08, 0.06, 0.12, 0xb08a30);   // knob
}

// whole front: brick slab with string courses, windows, doors, cornice, parapet, drainpipes and chimney stacks
export function facade(c, F, len, H, o = {}) { const id = 'facade.' + c.name + '.' + (c._nf = (c._nf || 0) + 1); mb(id); facadeBody(c, F, len, H, o); me(id); }   // the marks measure the draws of the snow / texture streams (src/rndmark.js)
function facadeBody(c, F, len, H, o = {}) {
  const key = o.brick || 'brick', fh = o.fh || 3.5, nf = Math.max(1, Math.round((H - 0.8) / fh)), seed = o.seed || 1;
  F.box(key, 0, len, 0, H, -0.4, 0, 0, { tone: o.tone || 1, wet: o.wet });
  F.box('stone', 0, len, 0, 0.62, 0, 0.07, 0);                                  // plinth
  for (let f = 1; f < nf; f++) F.box('stone', 0, len, f * fh - 0.06, f * fh + 0.06, 0, 0.07, 0);
  const paint = o.paint ?? 0x2c3a30, doors = o.doors || [], dw = o.doorW || 1.0;
  doors.forEach(([u, p, lit]) => doorAt(F, u, dw, p ?? paint, { lit: !!lit }));
  (o.shops || []).forEach(([u, w, idx, a1, a2, aw]) => { signAt(F, u, 2.85, w, Math.min(0.62, w * 0.2), idx); if (aw !== false) awningAt(F, u, w - 0.2, 2.75, a1 ?? 0x6a2a22, a2 ?? 0xb8a888, 1.0); });
  const sp = o.spacing || 2.4, n = Math.max(1, Math.floor((len - 1.0) / sp)), step = len / n;
  for (let f = 0; f < nf; f++) {
    const v = f === 0 ? 1.0 : f * fh + 0.85, wh = f === 0 ? 1.5 : 1.6;
    for (let i = 0; i < n; i++) {
      const u = step * (i + 0.5); if (f === 0 && doors.some(d => Math.abs(d[0] - u) < 1.35)) continue;
      if (o.skip && o.skip(f, u)) continue;
      const r = hash(seed * 13.7 + i, f * 3.1 + seed);
      windowAt(F, u, v, 0.95, wh, (o.litFn ? o.litFn(f, i, u) : r < (o.lit ?? 0.15)) && !(o.noLitGround && f === 0), { boards: r > 0.82 && (o.boards ?? 0) > 0 && hash(i, seed) < o.boards });
    }
  }
  // cornice, parapet
  F.box('stone', -0.04, len + 0.04, H - 0.55, H - 0.35, 0, 0.22, 0); F.box('stone', -0.08, len + 0.08, H - 0.35, H - 0.12, 0, 0.34, 0); F.box(key, 0, len, H - 0.12, H + 0.55, -0.4, -0.04, 0, { tone: 0.8 });
  F.snow(len, 0.34, len / 2, H - 0.12, 0.17, { pad: true, h: 0.02, step: 0.25 }); F.snow(len, 0.3, len / 2, H + 0.55, -0.2, { pad: true, h: 0.02, step: 0.3 });
  F.box('vc', 0, len, H - 0.3, H - 0.18, 0.34, 0.44, 0x1a1c1e);   // gutter
  F.box('vc', -0.04, len + 0.04, H - 0.5, H - 0.46, 0.2, 0.7, 0x121214);  // eaves soffit
  [0.16, len - 0.16].forEach(u => { F.cyl('vc', u, 0.1, H - 0.7, 0.07, 0.045, 0.045, 0x1a1a1a); });
  if (o.chimneys) { for (let k = 0; k < o.chimneys; k++) { const u = len * (k + 0.5) / o.chimneys + (hash(k, seed) - 0.5) * 1.5; F.box(key, u - 0.5, u + 0.5, H + 0.4, H + 3.2, -1.6, -0.6, 0, { tone: 0.55 }); F.box('stone', u - 0.58, u + 0.58, H + 3.2, H + 3.32, -1.68, -0.52, 0); F.cyl('vc', u - 0.2, H + 3.32, H + 3.7, -1.1, 0.14, 0.12, 0x7a4a2c); F.cyl('vc', u + 0.2, H + 3.32, H + 3.9, -1.1, 0.14, 0.12, 0x7a4a2c); const [cx, cz] = F.pt(u + 0.2, -1.1); c.chimneys.push([cx, cz, H + 3.95]); } }
  F.box('vc', 0, len, H + 0.5, H + 0.62, -2.0, -0.04, 0x16181c);                   // roof lid (seen only when looking up)
  if (o.wreaths) o.wreaths.forEach(([u, v]) => wreathAt(F, u, v));
  if (o.driftY !== undefined) {   // snow heaped at the foot of the wall, broken at the doors
    let cur = 0; const ss = doors.map(d => [d[0] - 0.9, d[0] + 0.9]).sort((a, b) => a[0] - b[0]);
    const run = (a, b) => { if (b - a > 0.6) { const [x, z] = F.pt((a + b) / 2, 0); SN.drift(b - a, 0.3, 0.06, x, o.driftY, z, { ry: Math.atan2(F.nx, F.nz) }); } };
    for (const [a, b] of ss) { run(cur, a); cur = b; } run(cur, len);
  }
}

export function wreathAt(F, u, v) {
  const [x, z] = F.pt(u, 0.1), g = new THREE.TorusGeometry(0.22, 0.055, 6, 14); g.rotateY(Math.atan2(F.nx, F.nz)); g.translate(x, v, z); F.c.put('vc', g, 0x1e3a20);
  const [bx, bz] = F.pt(u, 0.14); const b = new THREE.BoxGeometry(0.16, 0.1, 0.04); b.rotateY(Math.atan2(F.nx, F.nz)); b.translate(bx, v - 0.22, bz); F.c.put('vc', b, 0x9a1a1a);
  for (let k = 0; k < 6; k++) { const a = k * 1.1 + 0.3, [sx, sz] = F.pt(u + Math.cos(a) * 0.22, 0.14), s = new THREE.SphereGeometry(0.025, 4, 3); s.translate(sx, v + Math.sin(a) * 0.22, sz); F.c.put('vc', s, 0xa01818); }
}

// ---------- props (all vertex coloured 'vc', placed in world space) ----------
export const P = {
  barrel(c, x, z, h = 0.9, hex = 0x4a3420, tilt = 0) {
    const prof = []; for (let i = 0; i <= 5; i++) { const t = i / 5; prof.push(new THREE.Vector2(0.3 + 0.07 * Math.sin(t * Math.PI), t * h)); }
    const g = new THREE.LatheGeometry(prof, 8); if (tilt) { g.rotateZ(tilt); } g.translate(x, tilt ? 0.35 : 0, z); c.put('vc', g, hex);
    if (!tilt) [0.14, h * 0.5, h - 0.14].forEach(y => { const r = 0.3 + 0.07 * Math.sin(y / h * Math.PI) + 0.012, t = new THREE.TorusGeometry(r, 0.016, 3, 8); t.rotateX(Math.PI / 2); t.translate(x, y, z); c.put('vc', t, 0x15130f); });
  },
  crate(c, x, z, s = 0.6, ry = 0, y0 = 0, hex = 0x6a5438) {
    const g = new THREE.BoxGeometry(s, s * 0.9, s); g.rotateY(ry); g.translate(x, y0 + s * 0.45, z); c.put('vc', g, hex);
    const t = new THREE.BoxGeometry(s + 0.03, 0.05, s + 0.03); t.rotateY(ry); t.translate(x, y0 + s * 0.9 - 0.04, z); c.put('vc', t, 0x3a2c1a);
  },
  sack(c, x, z, hex = 0x6a5a3a, s = 1) { const g = new THREE.SphereGeometry(0.26 * s, 6, 5); g.scale(1, 0.75, 0.85); g.translate(x, 0.17 * s, z); c.put('vc', g, hex); },
  // broken market stall: counter, posts, a sagging torn cloth
  stall(c, x, z, ry, o = {}) {
    const w = o.w || 2.4, d = 0.8, h = 1.05, cs = Math.cos(ry), sn = Math.sin(ry);
    const wp = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];
    const bx = (lx0, lx1, y0, y1, lz0, lz1, hex) => { const g = new THREE.BoxGeometry(lx1 - lx0, y1 - y0, lz1 - lz0); const [px, pz] = wp((lx0 + lx1) / 2, (lz0 + lz1) / 2); g.rotateY(ry); g.translate(px, (y0 + y1) / 2, pz); c.put('vc', g, hex); };
    bx(-w / 2, w / 2, h - 0.06, h, -d / 2, d / 2, 0x6a5238); bx(-w / 2, w / 2, 0.15, h - 0.06, d / 2 - 0.05, d / 2, 0x4a3826); bx(-w / 2, -w / 2 + 0.05, 0.15, h, -d / 2, d / 2, 0x4a3826); bx(w / 2 - 0.05, w / 2, 0.15, h, -d / 2, d / 2, 0x4a3826);
    bx(-w / 2, w / 2, 0, 0.16, -d / 2, d / 2, 0x2a2018);
    if (!o.broken) for (const sx of [-1, 1]) { bx(sx * (w / 2 - 0.05) - 0.03, sx * (w / 2 - 0.05) + 0.03, 0, 2.3, -d / 2, -d / 2 + 0.06, 0x3a2c1c); }
    else bx(-w / 2 + 0.05, -w / 2 + 0.11, 0, 1.6, -d / 2, -d / 2 + 0.06, 0x3a2c1c);
    bx(-w / 2, w / 2 * 0.4, 2.15, 2.22, -d / 2 - 0.1, -d / 2 + 0.7, 0x3a2c1c);
    if (o.stripes && !o.broken) {   // pitched striped awning over the whole counter
      const n = 6, sw = w / n;
      for (let i = 0; i < n; i++) { const cl = new THREE.BoxGeometry(sw, 0.02, 1.25); cl.rotateX(0.38); const [qx, qz] = wp(-w / 2 + sw * (i + 0.5), 0.0); cl.rotateY(ry); cl.translate(qx, 2.0, qz); c.put('vc', cl, i % 2 ? o.stripes[0] : o.stripes[1]); }
    } else {
      const cl = new THREE.BoxGeometry(w * 0.55, 0.02, 0.9); cl.rotateX(-0.7); cl.rotateY(ry); const [qx, qz] = wp(-w * 0.2, -0.2); cl.translate(qx, 1.85, qz); c.put('vc', cl, o.cloth || 0x5a3a2a);
    }
    if (o.goods) for (let i = 0; i < 7; i++) { const gg = new THREE.SphereGeometry(0.1, 5, 4); const [gx, gz] = wp(-w / 2 + 0.25 + i * (w - 0.5) / 6, 0.05 * Math.sin(i)); gg.translate(gx, h + 0.1, gz); c.put('vc', gg, o.goods[i % o.goods.length]); }
  },
  cart(c, x, z, ry, hex = 0x5a4632) {
    const cs = Math.cos(ry), sn = Math.sin(ry), wp = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];
    const bx = (lx0, lx1, y0, y1, lz0, lz1, hh) => { const g = new THREE.BoxGeometry(lx1 - lx0, y1 - y0, lz1 - lz0); const [px, pz] = wp((lx0 + lx1) / 2, (lz0 + lz1) / 2); g.rotateY(ry); g.translate(px, (y0 + y1) / 2, pz); c.put('vc', g, hh); };
    bx(-0.7, 0.7, 0.42, 0.47, -0.4, 0.4, hex); bx(-0.7, 0.7, 0.47, 0.75, 0.36, 0.4, hex); bx(-0.7, 0.7, 0.47, 0.75, -0.4, -0.36, hex); bx(0.66, 0.7, 0.47, 0.75, -0.4, 0.4, hex);
    bx(0.7, 2.0, 0.34, 0.39, 0.28, 0.33, 0x4a3a28); bx(0.7, 2.0, 0.34, 0.39, -0.33, -0.28, 0x4a3a28);
    for (const s of [-1, 1]) { const [wx, wz] = wp(0, s * 0.46), g = new THREE.CylinderGeometry(0.4, 0.4, 0.05, 10); g.rotateX(Math.PI / 2); g.rotateY(ry); g.translate(wx, 0.4, wz); c.put('vc', g, 0x201810); }
  },
  brazier(c, x, z) {
    c.cyl('vc', x, 0.5, 0.9, z, 0.2, 0.36, 0x1a1a1c, 8); c.cyl('vc', x, 0.85, 0.88, z, 0.3, 0.3, 0x2a2622, 8);
    for (const a of [0, 2.1, 4.2]) { const g = new THREE.CylinderGeometry(0.025, 0.02, 0.55, 4); g.translate(Math.cos(a) * 0.22, 0.27, Math.sin(a) * 0.22); g.translate(x, 0, z); c.put('vc', g, 0x161618); }
  },
  // loose straw, cabbage leaves and rubbish on the ground
  litter(c, cx, cz, r, n, seed = 1, y = 0.012) {
    const cols = [0x8a7440, 0x6a5a30, 0x3a4a22, 0x4a5a2a, 0x5a4a3a, 0xb8b0a0];
    for (let i = 0; i < n; i++) {
      const a = hash(i, seed) * 6.283, d = Math.sqrt(hash(seed, i + 7)) * r, w = 0.1 + 0.18 * hash(i, seed + 3), g = new THREE.BoxGeometry(w, 0.012, w * (0.3 + 0.5 * hash(i + 2, seed)));
      g.rotateY(hash(i + 9, seed) * 6.28); g.translate(cx + Math.cos(a) * d, y, cz + Math.sin(a) * d); c.put('vc', g, cols[i % cols.length]);
    }
  },
  // a string of lanterns hung across a gap: rope with sag, small emissive lanterns, a few halos
  festoon(c, x0, z0, x1, z1, y, n = 5, sag = 0.5) {
    const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), ang = Math.atan2(dx, dz), segs = 8;
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs, ya = y - sag * Math.sin(t0 * Math.PI), yb = y - sag * Math.sin(t1 * Math.PI);
      const g = new THREE.BoxGeometry(0.02, 0.02, len / segs * 1.02); g.rotateX(-Math.atan2(yb - ya, len / segs)); g.rotateY(ang);
      g.translate(x0 + dx * (t0 + t1) / 2, (ya + yb) / 2, z0 + dz * (t0 + t1) / 2); c.put('vc', g, 0x2a2218);
    }
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, px = x0 + dx * t, pz = z0 + dz * t, py = y - sag * Math.sin(t * Math.PI) - 0.28;
      c.box('lampG', px - 0.08, py - 0.1, pz - 0.08, px + 0.08, py + 0.1, pz + 0.08, 0); c.box('vc', px - 0.1, py + 0.1, pz - 0.1, px + 0.1, py + 0.14, pz + 0.1, 0x14120e);
      c.box('vc', px - 0.005, py + 0.14, pz - 0.005, px + 0.005, py + 0.28, pz + 0.005, 0x2a2218);
      if (i % 3 === 0) (c.halo2 || c.halo).call(c, px, py, pz);
    }
  },
  trough(c, x, z, ry = 0) {
    const bx = (a, b, y0, y1, e, f, hex) => { const g = new THREE.BoxGeometry(b - a, y1 - y0, f - e); g.translate((a + b) / 2, (y0 + y1) / 2, (e + f) / 2); g.rotateY(ry); g.translate(x, 0, z); c.put('vc', g, hex); };
    bx(-1.0, 1.0, 0.5, 0.58, -0.35, 0.35, 0x4a463e); bx(-1.0, 1.0, 0.58, 0.8, -0.35, -0.28, 0x4a463e); bx(-1.0, 1.0, 0.58, 0.8, 0.28, 0.35, 0x4a463e); bx(-1.0, -0.94, 0.58, 0.8, -0.35, 0.35, 0x4a463e); bx(0.94, 1.0, 0.58, 0.8, -0.35, 0.35, 0x4a463e);
    bx(-0.9, 0.9, 0.7, 0.72, -0.27, 0.27, 0x2a3844); bx(-0.8, -0.6, 0, 0.5, -0.3, 0.3, 0x3a362f); bx(0.6, 0.8, 0, 0.5, -0.3, 0.3, 0x3a362f);
  },
  // a free-standing enamel sign on a post (idx into SIGNS), facing +/-x (ry = 0 faces +z)
  signPost(c, x, z, idx, ry = 0, w = 0.9, h = 0.28, y = 2.3) {
    c.cyl('vc', x, 0, y + h + 0.1, z, 0.04, 0.04, 0x1c1c1e, 6);
    const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv, col = idx % 4, row = Math.floor(idx / 4), v1 = 1 - row / 4;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (col + uv.getX(i)) / 4, v1 - 0.25 + uv.getY(i) * 0.25);
    for (const side of [1, -1]) { const q = g.clone(); if (side < 0) q.rotateY(Math.PI); q.translate(0, 0, side * 0.045); q.rotateY(ry); q.translate(x, y + h / 2, z); c.put('sign', q); }
    const b = new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.06); b.rotateY(ry); b.translate(x, y + h / 2, z); c.put('vc', b, 0x14110d);
  },
  post(c, x, z, h, r = 0.05, hex = 0x2a2622) { c.cyl('vc', x, 0, h, z, r, r, hex, 5); },
  // gas lamp: fluted post, bracket, glass lantern (emissive), cap; lit adds the ground pool and the halo
  lamp(c, x, z, o = {}) {
    const y = o.h || 3.2, lit = o.lit !== false;
    c.cyl('vc', x, 0.12, y - 0.1, z, 0.05, 0.075, 0x101012, 6); c.cyl('vc', x, 0.12, 0.45, z, 0.13, 0.1, 0x101012, 6);
    c.box('vc', x - 0.14, y - 0.12, z - 0.14, x + 0.14, y - 0.07, z + 0.14, 0x101012);
    c.box(lit ? 'lampG' : 'vc', x - 0.11, y - 0.07, z - 0.11, x + 0.11, y + 0.22, z + 0.11, 0x3a3a38);
    const cp = new THREE.CylinderGeometry(0.02, 0.18, 0.12, 4); cp.rotateY(Math.PI / 4); cp.translate(x, y + 0.28, z); c.put('vc', cp, 0x101012);
    if (lit) {
      c.halo(x, y + 0.08, z);
      const g = new THREE.PlaneGeometry((o.pool || 7), (o.pool || 7)); g.rotateX(-Math.PI / 2); g.translate(x + (o.dx || 0), 0.135, z + (o.dz || 0)); c.put('add', g);
    }
  },
  // wall spill: a vertical additive card on a facade near a lamp
  spill(c, F, u, v, w, h) { F.quad('add', u - w / 2, v - h / 2, w, h, 0.05); },
  pillarBox(c, x, z) {
    c.cyl('vc', x, 0, 1.45, z, 0.27, 0.27, 0x8a1a18, 10); c.cyl('vc', x, 1.45, 1.6, z, 0.3, 0.2, 0x8a1a18, 10); c.cyl('vc', x, 0, 0.12, z, 0.32, 0.32, 0x1a1a1a, 10);
    c.box('vc', x - 0.14, 1.05, z - 0.3, x + 0.14, 1.18, z - 0.24, 0x101010);
  },
  // ordinary sash window light spill is baked by the lit texture; a washing line across a gap: rope between two points and hanging cloth
  washing(c, x0, z0, x1, z1, y, seed = 1) {
    const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), ang = Math.atan2(dx, dz);
    const r = new THREE.BoxGeometry(0.035, 0.035, len); r.rotateY(ang); r.translate((x0 + x1) / 2, y, (z0 + z1) / 2); c.put('vc', r, 0x8a7a60);
    const n = Math.max(2, Math.floor(len / 1.1));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, w = 0.4 + 0.35 * hash(i, seed), h = 0.45 + 0.5 * hash(seed, i), px = x0 + dx * t, pz = z0 + dz * t, sag = 0.12 * Math.sin(t * Math.PI), tint = [0xb8b4a6, 0x8a8e96, 0xa89678, 0x6a6e78][(i + seed) % 4];
      const g = new THREE.BoxGeometry(w, h, 0.015); g.rotateY(ang - Math.PI / 2); g.translate(px, y - sag - h / 2, pz); c.put('vc', g, tint);
    }
  },
};

export { poolTex, glowTex };
