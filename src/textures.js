// Procedural canvas textures (no image files, no licensing questions).
import * as THREE from 'three';
import { FONT } from './fonts.js';

let seed = 7, calls = 0;
const MOD = 2147483647;
export const rnd = () => { calls++; seed = (seed * 16807) % MOD; return seed / MOD; };
export const getSeed = () => seed;
export const rndCalls = () => calls;
// Run a data-driven builder so that the global rnd() stream afterwards is exactly "start + K draws", whatever the data made it draw (K = the draws of the
// legacy layout, counted once). Moving / adding / removing props therefore only changes that region's own randomness, never the textures built after it.
// `name` + `K` are logged under ?debug when the region drew a different number (a layout edit): that is expected, it only tells the editor why the region's look changed.
export function rndRegion(name, K, fn) {
  const s0 = seed, c0 = calls, r = fn(), used = calls - c0;
  seed = s0; for (let i = 0; i < K; i++) seed = (seed * 16807) % MOD; calls = c0 + K;
  if (typeof window !== 'undefined') { (window.__rndK || (window.__rndK = {}))[name] = used; if (used !== K && /[?&]debug/.test(location.search)) console.info(`rndRegion ${name}: drew ${used} (legacy ${K}); the stream after it is unchanged`); }
  return r;
}

// Slotted regions (blender_structures_design.md 6.2). `table` = the legacy slots in build order [{ id, K }] (K = draws of that item with legacy data); `items` = the data items (each with an `id`),
// `build(item)` draws from the stream. Each item starts from exactly its legacy seed whatever the others drew; an item that is not in the table (a new one) runs in its own forked stream; a legacy
// slot whose item is gone (deleted) still advances the stream by its K. After the group the stream is "legacy start + sum of K": editing one item never changes the randomness of another, nor of anything built later.
const skipSeed = (s, K) => { for (let i = 0; i < K; i++) s = (s * 16807) % MOD; return s; };
const forkSeed = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619) >>> 0; return (h % (MOD - 1)) + 1; };
export function rndSlots(group, table, items, build) {
  const s0 = seed, c0 = calls, byId = new Map(items.map(it => [it.id, it])); let at = s0, K0 = 0;
  for (const { id, K } of table) {
    const it = byId.get(id); seed = at; if (it) { const c1 = calls; build(it); const used = calls - c1; if (used !== K && typeof window !== 'undefined' && /[?&]debug/.test(location.search)) console.info(`rndSlots ${group}.${id}: drew ${used} (legacy ${K})`); }
    at = skipSeed(at, K); K0 += K; byId.delete(id);
  }
  for (const it of byId.values()) { seed = forkSeed(group + ':' + it.id); build(it); }
  seed = at; calls = c0 + K0;
}
export { skipSeed as rndSkip };

export function tex(w, h, draw, repeat, opts = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (opts.pixel) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
  else { t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; }
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  return t;
}
const clone = (t, rx, ry) => { const c = t.clone(); c.repeat.set(rx, ry); c.needsUpdate = true; return c; };

const wallpaperBase = tex(32, 32, (g) => {
  g.fillStyle = '#2f3424'; g.fillRect(0, 0, 32, 32);
  g.fillStyle = '#363b29'; g.fillRect(0, 0, 2, 32); g.fillRect(16, 0, 2, 32);
  g.fillStyle = '#57502f';
  [[8, 8], [24, 24]].forEach(([x, y]) => { g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x + 3, y); g.lineTo(x, y + 5); g.lineTo(x - 3, y); g.closePath(); g.fill(); g.fillRect(x - 1, y - 8, 2, 2); g.fillRect(x - 1, y + 7, 2, 2); });
});
const nurseryBase = tex(32, 32, (g) => {
  g.fillStyle = '#4a3a3a'; g.fillRect(0, 0, 32, 32);
  g.fillStyle = '#563f40'; g.fillRect(0, 0, 32, 2); g.fillRect(0, 16, 32, 2);
  g.fillStyle = '#7a6250';
  [[8, 8], [24, 24]].forEach(([x, y]) => { g.fillRect(x - 1, y - 3, 2, 6); g.fillRect(x - 3, y - 1, 6, 2); });
});
const kitchenBase = tex(32, 32, (g) => {
  g.fillStyle = '#4a4636'; g.fillRect(0, 0, 32, 32);
  g.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i < 40; i++) g.fillRect(rnd() * 32, rnd() * 32, 2, 2);
});
const plankBase = tex(32, 32, (g) => {
  const cols = ['#3b2718', '#45301d', '#352315', '#4a331f'];
  for (let i = 0; i < 4; i++) {
    g.fillStyle = cols[i]; g.fillRect(i * 8, 0, 8, 32); g.fillStyle = '#1d130b'; g.fillRect(i * 8, 0, 1, 32);
    g.fillRect(i * 8, (i * 11) % 32, 8, 1);
    g.fillStyle = 'rgba(0,0,0,.18)'; for (let k = 0; k < 6; k++) g.fillRect(i * 8 + 1 + Math.floor(rnd() * 6), Math.floor(rnd() * 32), 1, 3);
  }
});
const tileBase = tex(32, 32, (g) => {
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#2c2620' : '#6a5e4a'; g.fillRect(x * 8, y * 8, 8, 8); }
  g.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 30; i++) g.fillRect(rnd() * 32, rnd() * 32, 1, 1);
});
const panelBase = tex(32, 32, (g) => {
  g.fillStyle = '#2a1a10'; g.fillRect(0, 0, 32, 32); g.fillStyle = '#3a2516'; g.fillRect(3, 3, 26, 26); g.fillStyle = '#22150c'; g.fillRect(5, 5, 22, 22); g.fillStyle = '#34210f'; g.fillRect(6, 6, 20, 20);
});

export const T = {
  wallpaper: (rx, ry) => clone(wallpaperBase, rx, ry),
  nursery: (rx, ry) => clone(nurseryBase, rx, ry),
  kitchen: (rx, ry) => clone(kitchenBase, rx, ry),
  planks: (rx, ry) => clone(plankBase, rx, ry),
  tiles: (rx, ry) => clone(tileBase, rx, ry),
  panel: (rx, ry) => clone(panelBase, rx, ry),
};

export const rugTex = tex(64, 48, (g) => {
  g.fillStyle = '#5a1d1b'; g.fillRect(0, 0, 64, 48); g.fillStyle = '#7a5a2a'; g.fillRect(2, 2, 60, 44); g.fillStyle = '#4a1716'; g.fillRect(5, 5, 54, 38);
  g.fillStyle = '#6e2a22'; for (let x = 10; x < 56; x += 8) for (let y = 10; y < 40; y += 8) g.fillRect(x, y, 3, 3);
  g.fillStyle = '#8a6a34'; g.fillRect(28, 20, 8, 8);
});
export const brickTex = tex(32, 32, (g) => {
  g.fillStyle = '#1b100b'; g.fillRect(0, 0, 32, 32); g.fillStyle = '#2e1a12';
  for (let y = 0; y < 32; y += 6) for (let x = (y / 6) % 2 ? -4 : 0; x < 32; x += 8) g.fillRect(x + 1, y + 1, 6, 4);
}, [2, 1]);

export function windowTex(kind) {
  if (kind === 'yard') return yardCard();
  if (kind === 'street') return streetCard();
  return tex(96, 112, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0a1220'); gr.addColorStop(.6, '#1b2a40'); gr.addColorStop(1, '#33455f'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (kind === 'street') {
      g.fillStyle = '#0e1522'; g.fillRect(0, 34, 96, 62); g.fillRect(10, 26, 30, 10); g.fillRect(60, 22, 8, 14);
      g.fillStyle = '#b07a3a';[[16, 46], [30, 46], [16, 64], [52, 48], [72, 62], [84, 46]].forEach(([x, y]) => g.fillRect(x, y, 4, 6));
      g.fillStyle = '#41546e'; g.fillRect(0, 96, 96, 16);
      const rg = g.createRadialGradient(64, 58, 1, 64, 58, 22); rg.addColorStop(0, 'rgba(255,200,120,.95)'); rg.addColorStop(.25, 'rgba(230,160,80,.45)'); rg.addColorStop(1, 'rgba(230,160,80,0)'); g.fillStyle = rg; g.fillRect(30, 24, 70, 70);
      g.fillStyle = '#05080d'; g.fillRect(63, 60, 2, 40); g.fillRect(60, 54, 8, 5); g.fillStyle = '#ffd28a'; g.fillRect(62, 55, 4, 3);
    } else {
      g.fillStyle = '#121a24'; g.fillRect(0, 60, 96, 52);
      g.fillStyle = '#0a0f16'; for (let x = 0; x < 96; x += 16) g.fillRect(x, 40 + (x % 32) / 2, 10, 30);
      g.fillStyle = '#c9d2dc'; g.beginPath(); g.arc(70, 22, 7, 0, 7); g.fill();
      g.fillStyle = '#5a6c84'; g.fillRect(0, 100, 96, 12);
    }
    g.fillStyle = 'rgba(185,190,170,.15)'; g.fillRect(0, 70, 96, 30);
    g.fillStyle = '#dfe6ee'; for (let i = 0; i < 70; i++) g.fillRect(Math.floor(rnd() * 96), Math.floor(rnd() * 112), 1, 1);
  });
}


// painted backyard roofline (1024x768): slate roofs, chimney stacks with pots, a few dim lit windows, moon haze
function yardCard() {
  return tex(1024, 768, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1a2433'); gr.addColorStop(.7, '#121a28'); gr.addColorStop(1, '#0a0f18'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const mg = g.createRadialGradient(740, 130, 4, 740, 130, 260); mg.addColorStop(0, 'rgba(200,215,235,.55)'); mg.addColorStop(.15, 'rgba(120,140,170,.25)'); mg.addColorStop(1, 'rgba(120,140,170,0)'); g.fillStyle = mg; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d8e0ea'; g.beginPath(); g.arc(740, 130, 22, 0, 7); g.fill();
    // far then near roof rows
    for (const [base, col, hh, step] of [[470, '#0e1520', 90, 150], [560, '#0a1019', 120, 190]]) {
      g.fillStyle = col; let x = -40;
      while (x < w + 40) { const ww = step * (0.8 + rnd() * 0.5), pk = base - hh * (0.6 + rnd() * 0.5); g.beginPath(); g.moveTo(x, h); g.lineTo(x, base + 20); g.lineTo(x + ww / 2, pk); g.lineTo(x + ww, base + 20); g.lineTo(x + ww, h); g.fill(); x += ww; }
      // slate rows
      g.strokeStyle = 'rgba(70,85,110,.18)'; g.lineWidth = 1; for (let y = base - hh; y < h; y += 7) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    }
    // chimney stacks with pots
    const nst = 6 + Math.floor(rnd() * 5);
    for (let i = 0; i < nst; i++) { const x = 40 + i * (w - 80) / nst + rnd() * 30, y = 360 + rnd() * 120, cw = 36 + rnd() * 20;
      g.fillStyle = '#080c14'; g.fillRect(x, y, cw, h - y); g.fillStyle = '#0d1420'; g.fillRect(x - 4, y - 6, cw + 8, 8);
      for (let k = 0; k < 1 + (i % 3); k++) { g.fillStyle = '#05080e'; g.fillRect(x + 4 + k * 14, y - 30, 9, 24); g.fillRect(x + 2 + k * 14, y - 34, 13, 5); } }
    // dim lit windows in the back wall
    for (const [x, y] of [[180, 600], [620, 640], [860, 590]]) { g.fillStyle = '#6a4a22'; g.fillRect(x, y, 26, 34); g.fillStyle = 'rgba(255,190,100,.12)'; g.fillRect(x - 14, y - 14, 54, 62); g.fillStyle = '#05080e'; g.fillRect(x + 12, y, 2, 34); g.fillRect(x, y + 16, 26, 2); }
    g.fillStyle = '#dfe6ee'; for (let i = 0; i < 90; i++) g.fillRect(Math.floor(rnd() * w), Math.floor(rnd() * 330), 1, 1);
    g.fillStyle = 'rgba(150,165,190,.1)'; g.fillRect(0, 560, w, 120);
  });
}
// cold street seen from the front windows: terrace opposite, one distant gas lamp glow
function streetCard() {
  return tex(512, 384, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#10192a'); gr.addColorStop(.55, '#1d2b42'); gr.addColorStop(1, '#2a3a52'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#0b111c'; g.fillRect(0, 150, w, 190);
    for (let x = 0; x < w; x += 64) { g.fillStyle = '#080d16'; g.fillRect(x + 10, 120 + (x % 128) / 8, 30, 40); }
    g.fillStyle = '#7a5a30'; [[40, 200], [120, 200], [250, 240], [330, 200], [440, 240]].forEach(([x, y]) => g.fillRect(x, y, 14, 22));
    g.fillStyle = '#26364e'; g.fillRect(0, 340, w, 44);
    const rg = g.createRadialGradient(360, 230, 2, 360, 230, 90); rg.addColorStop(0, 'rgba(255,205,130,.9)'); rg.addColorStop(.3, 'rgba(230,160,80,.35)'); rg.addColorStop(1, 'rgba(230,160,80,0)'); g.fillStyle = rg; g.fillRect(260, 130, 200, 200);
    g.fillStyle = '#05080d'; g.fillRect(358, 238, 4, 110); g.fillStyle = '#ffd28a'; g.fillRect(354, 222, 12, 10);
    g.fillStyle = '#dfe6ee'; for (let i = 0; i < 120; i++) g.fillRect(Math.floor(rnd() * w), Math.floor(rnd() * h), 1, 1);
  });
}

// Doll face. Drawn centred at u=0.25 so it faces +z on a THREE.SphereGeometry.
export function faceTex(open, variant = 0) {
  return tex(128, 64, (g) => {
    const hair = variant ? '#5a3a1e' : '#3a2416';
    g.fillStyle = '#e8dccb'; g.fillRect(0, 0, 128, 64);
    g.fillStyle = hair; g.fillRect(0, 0, 128, 17); for (let x = 0; x < 128; x += 4) g.fillRect(x, 17, 4, (x > 12 && x < 52) ? 1 + ((x / 4) % 2) : 14);
    g.fillRect(0, 0, 6, 64); g.fillRect(58, 0, 70, 64);
    const cx = 32;
    g.fillStyle = 'rgba(205,95,95,.55)'; g.fillRect(cx - 15, 38, 7, 4); g.fillRect(cx + 8, 38, 7, 4);
    g.fillStyle = '#6a4a3a'; g.fillRect(cx - 13, 24, 8, 1); g.fillRect(cx + 5, 24, 8, 1);
    if (open) {
      g.fillStyle = '#0d0806'; g.fillRect(cx - 13, 28, 8, 8); g.fillRect(cx + 5, 28, 8, 8);
      g.fillStyle = '#3d6a8a'; g.fillRect(cx - 12, 29, 6, 6); g.fillRect(cx + 6, 29, 6, 6);
      g.fillStyle = '#050302'; g.fillRect(cx - 10, 31, 3, 3); g.fillRect(cx + 8, 31, 3, 3);
      g.fillStyle = '#ffffff'; g.fillRect(cx - 12, 29, 2, 2); g.fillRect(cx + 6, 29, 2, 2);
    } else {
      g.fillStyle = '#2a1810'; g.fillRect(cx - 13, 32, 8, 1); g.fillRect(cx + 5, 32, 8, 1); g.fillRect(cx - 13, 31, 1, 1); g.fillRect(cx + 12, 31, 1, 1); g.fillRect(cx - 6, 31, 1, 1); g.fillRect(cx + 5, 31, 1, 1);
    }
    g.fillStyle = '#b8323a'; g.fillRect(cx - 6, 44, 12, 1); g.fillRect(cx - 8, 43, 2, 1); g.fillRect(cx + 6, 43, 2, 1); g.fillRect(cx - 4, 45, 8, 1);
  });
}

// Santa's startled face for the photo.
export const santaFaceTex = tex(128, 64, (g) => {
  g.fillStyle = '#7a1e22'; g.fillRect(0, 0, 128, 64);
  const cx = 32;
  g.fillStyle = '#e2b89a'; g.fillRect(cx - 18, 14, 36, 30);
  g.fillStyle = '#f2efe8'; g.fillRect(cx - 22, 34, 44, 30); g.fillRect(cx - 20, 10, 40, 5);
  g.fillStyle = '#f2efe8'; g.fillRect(cx - 14, 20, 10, 3); g.fillRect(cx + 4, 20, 10, 3);
  g.fillStyle = '#ffffff'; g.fillRect(cx - 13, 24, 9, 8); g.fillRect(cx + 4, 24, 9, 8);
  g.fillStyle = '#111'; g.fillRect(cx - 10, 26, 3, 4); g.fillRect(cx + 7, 26, 3, 4);
  g.fillStyle = '#c06a5a'; g.fillRect(cx - 3, 30, 6, 5);
  g.fillStyle = '#2a1010'; g.fillRect(cx - 5, 40, 10, 8);
});

export const blobTex = tex(32, 32, (g) => {
  const r = g.createRadialGradient(16, 16, 2, 16, 16, 15.5); r.addColorStop(0, 'rgba(0,0,0,.85)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32);
});

// ---------- WP-C: 1024 px interior surfaces (one repeat = a real size in metres, see level.js) ----------
const S = 1024;
function damask(g, x, y, s, col, a = 1) {
  g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = col; g.globalAlpha = a;
  g.beginPath(); g.moveTo(0, -60); g.bezierCurveTo(30, -35, 34, -5, 0, 15); g.bezierCurveTo(-34, -5, -30, -35, 0, -60); g.fill();
  g.beginPath(); g.moveTo(0, 15); g.bezierCurveTo(40, 20, 50, 50, 0, 70); g.bezierCurveTo(-50, 50, -40, 20, 0, 15); g.fill();
  g.beginPath(); g.arc(0, 0, 8, 0, 7); g.fill(); g.restore();
}
function paperAge(g, w, h, o = {}) {
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '230,200,140'},${(rnd() * 0.05).toFixed(3)})`; const r = 4 + rnd() * 26; g.beginPath(); g.arc(rnd() * w, rnd() * h, r, 0, 7); g.fill(); }
  if (o.floor) return;
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(0,0,0,${(rnd() * 0.06).toFixed(3)})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); }
}
export const parlourPaper = () => tex(S, S, (g) => {          // sage stripe with a damask
  g.fillStyle = '#4a523a'; g.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += 128) { g.fillStyle = '#566043'; g.fillRect(x, 0, 64, S); g.fillStyle = '#2f3524'; g.fillRect(x + 64, 0, 3, S); g.fillRect(x - 3, 0, 3, S); }
  [[256, 256], [768, 768], [256, 768 + 0], [768, 256]].forEach(([x, y], i) => damask(g, x, y, 2.4, i % 3 === 0 ? '#8a7f4a' : '#7a7345', .75));
  paperAge(g, S, S);
});
export const nurseryPaper = () => tex(S, S, (g) => {          // faded rose trellis
  g.fillStyle = '#6b5148'; g.fillRect(0, 0, S, S);
  g.strokeStyle = '#8a7058'; g.lineWidth = 6;
  for (let i = -2; i < 6; i++) { g.beginPath(); g.moveTo(i * 256, 0); g.lineTo(i * 256 + S, S); g.moveTo(i * 256 + S, 0); g.lineTo(i * 256, S); g.stroke(); }
  [[256, 256], [768, 256], [256, 768], [768, 768], [512, 512], [0, 512], [1024, 512], [512, 0], [512, 1024]].forEach(([x, y]) => { g.fillStyle = '#a45a5a'; g.beginPath(); g.arc(x, y, 34, 0, 7); g.fill(); g.fillStyle = '#7a3a3e'; g.beginPath(); g.arc(x, y, 16, 0, 7); g.fill(); g.fillStyle = '#4e6a48'; g.beginPath(); g.ellipse(x + 40, y + 24, 24, 10, .6, 0, 7); g.ellipse(x - 40, y + 24, 24, 10, -.6, 0, 7); g.fill(); });
  paperAge(g, S, S);
});
export const diningPaper = () => tex(S, S, (g) => {           // oxblood flock
  g.fillStyle = '#5a2224'; g.fillRect(0, 0, S, S);
  [[256, 256], [768, 768], [256, 768], [768, 256]].forEach(([x, y]) => damask(g, x, y, 2.6, '#7a3030', .9));
  g.fillStyle = '#3a1416'; for (let x = 0; x < S; x += 512) g.fillRect(x - 2, 0, 4, S);
  paperAge(g, S, S);
});
export const hallPaper = () => tex(S, S, (g) => {             // muted ochre stripe
  g.fillStyle = '#6a5a3a'; g.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += 128) { g.fillStyle = '#5a4c30'; g.fillRect(x, 0, 20, S); g.fillStyle = '#7a6a46'; g.fillRect(x + 90, 0, 6, S); }
  paperAge(g, S, S);
});
export const limewash = () => tex(S, S, (g) => {
  g.fillStyle = '#6a6652'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 350; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '255,250,230' : '0,0,0'},${(rnd() * 0.025).toFixed(3)})`; g.beginPath(); g.arc(rnd() * S, rnd() * S, 12 + rnd() * 60, 0, 7); g.fill(); }   // low-contrast, large-scale: speck delta <= ~4/255
});
// 9 cm pine boards: one repeat = 0.72 m (8 boards across) in both directions
export const boardsTex = () => tex(S, S, (g) => {
  const bw = S / 8; g.fillStyle = '#3a2618'; g.fillRect(0, 0, S, S);   // base: unfilled gaps between board segments used to show as white speckles
  for (let i = 0; i < 8; i++) {
    const L = 0.5 + rnd() * 0.5, off = rnd() * S;
    for (let seg = -1; seg < 3; seg++) {
      const y0 = off + seg * S * 0.5, len = S * (0.35 + rnd() * 0.25);
      const v = 0.92 + rnd() * 0.16; g.fillStyle = `rgb(${Math.round(70 * v)},${Math.round(48 * v)},${Math.round(30 * v)})`;
      for (const oy of [0, -S, S]) g.fillRect(i * bw, y0 + oy, bw, len);
      g.fillStyle = 'rgba(15,8,4,.4)'; for (const oy of [0, -S, S]) { g.fillRect(i * bw, y0 + oy, bw, 2); }
      g.strokeStyle = 'rgba(25,14,6,.15)'; g.lineWidth = 1;
      for (let k = 0; k < 7; k++) { const gx = i * bw + 6 + rnd() * (bw - 12); g.beginPath(); g.moveTo(gx, y0); g.bezierCurveTo(gx + 4, y0 + len * .3, gx - 4, y0 + len * .6, gx + 2, y0 + len); g.stroke(); }
    }
    g.fillStyle = 'rgba(10,5,2,.55)'; g.fillRect(i * bw, 0, 2.5, S);
  }
  paperAge(g, S, S, { floor: true });
});
// Minton encaustic hall tiles: one repeat = 0.9 m (2x2 tiles of 0.45 m), red/buff/black geometric
export const encaustic = () => tex(S, S, (g) => {
  const t = S / 2;
  for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
    const x = tx * t, y = ty * t, a = (tx + ty) % 2;
    g.fillStyle = a ? '#2a1e18' : '#9a8a70'; g.fillRect(x, y, t, t);
    g.fillStyle = a ? '#8a2a22' : '#2a1e18';
    g.beginPath(); g.moveTo(x + t / 2, y + 40); g.lineTo(x + t - 40, y + t / 2); g.lineTo(x + t / 2, y + t - 40); g.lineTo(x + 40, y + t / 2); g.closePath(); g.fill();
    g.fillStyle = a ? '#9a8a70' : '#8a2a22'; g.beginPath(); g.moveTo(x + t / 2, y + 120); g.lineTo(x + t - 120, y + t / 2); g.lineTo(x + t / 2, y + t - 120); g.lineTo(x + 120, y + t / 2); g.closePath(); g.fill();
    g.fillStyle = '#2a1e18'; g.beginPath(); g.arc(x + t / 2, y + t / 2, 36, 0, 7); g.fill();
    g.strokeStyle = '#2a1e18'; g.lineWidth = 6; g.strokeRect(x + 3, y + 3, t - 6, t - 6);
  }
  g.strokeStyle = 'rgba(20,14,8,.15)'; g.lineWidth = 10; g.strokeRect(0, 0, S, S); g.beginPath(); g.moveTo(t, 0); g.lineTo(t, S); g.moveTo(0, t); g.lineTo(S, t); g.stroke();
  for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(0,0,0,${(rnd() * 0.18).toFixed(3)})`; g.fillRect(rnd() * S, rnd() * S, 2, 2); }
});
export const carpetTex = () => tex(S, S, (g) => {             // Turkey carpet, 1 repeat = whole rug
  g.fillStyle = '#6a1e18'; g.fillRect(0, 0, S, S);
  g.fillStyle = '#b8a888'; g.fillRect(20, 20, S - 40, S - 40);
  g.fillStyle = '#242a4a'; g.fillRect(36, 36, S - 72, S - 72);
  g.fillStyle = '#6a1e18'; g.fillRect(100, 100, S - 200, S - 200);
  g.strokeStyle = '#b8a888'; g.lineWidth = 6; g.strokeRect(112, 112, S - 224, S - 224);
  g.fillStyle = '#242a4a'; g.fillRect(50, 50, S - 100, 24);
  for (let i = 0; i < 24; i++) { g.fillStyle = i % 2 ? '#6a1e18' : '#b8a888'; g.fillRect(60 + i * 38, 54, 20, 16); g.fillRect(60 + i * 38, S - 70, 20, 16); g.fillRect(54, 60 + i * 38, 16, 20); g.fillRect(S - 70, 60 + i * 38, 16, 20); }
  // two rows of octagonal guls
  const oct = (cx, cy, r, c) => { g.fillStyle = c; g.beginPath(); for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + k * Math.PI / 4; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 1.15); } g.closePath(); g.fill(); };
  for (const cy of [330, 694]) for (let i = 0; i < 3; i++) { const cx = 220 + i * 292; oct(cx, cy, 120, '#b8a888'); oct(cx, cy, 104, '#242a4a'); oct(cx, cy, 70, '#8a2a20'); oct(cx, cy, 34, '#b8a888'); oct(cx, cy, 18, '#242a4a'); }
  g.fillStyle = '#b8a888'; for (const cy of [330, 694]) for (let i = 0; i < 2; i++) { const cx = 366 + i * 292; g.beginPath(); g.moveTo(cx, cy - 36); g.lineTo(cx + 26, cy); g.lineTo(cx, cy + 36); g.lineTo(cx - 26, cy); g.closePath(); g.fill(); }
  // abrash (+/-6% by row), worn path, grain
  for (let y = 0; y < S; y += 32) { const k = (rnd() - 0.5) * 0.12; g.fillStyle = k > 0 ? `rgba(255,220,170,${k.toFixed(3)})` : `rgba(10,0,10,${(-k).toFixed(3)})`; g.fillRect(0, y, S, 32); }
  g.save(); g.fillStyle = 'rgba(150,130,100,.25)'; g.beginPath(); g.ellipse(512, 540, 230, 330, 0, 0, 7); g.fill(); g.restore();
  for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(0,0,0,${(rnd() * 0.12).toFixed(3)})`; g.fillRect(rnd() * S, rnd() * S, 2, 2); }
});
export const ceilTex = () => tex(512, 512, (g) => {
  g.fillStyle = '#4a443a'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '255,240,210' : '0,0,0'},${(rnd() * 0.05).toFixed(3)})`; g.beginPath(); g.arc(rnd() * 512, rnd() * 512, 5 + rnd() * 24, 0, 7); g.fill(); }
});
// soft radial decals (soot halo / damp stain / light shaft / contact shadow strip)
export const haloTex = (rgb = '0,0,0', a = .6) => tex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 60); for (let i = 0; i <= 8; i++) { const t = i / 8; r.addColorStop(t, `rgba(${rgb},${(a * Math.pow(1 - t, 2.2)).toFixed(4)})`); } g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
export const stainTex = () => tex(256, 256, (g) => {
  g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, 256, 256);
  for (let k = 0; k < 3; k++) { const r = g.createRadialGradient(128, 128, 20 + k * 10, 128, 128, 110 - k * 14); r.addColorStop(0, `rgba(70,50,20,${.25 - k * .06})`); r.addColorStop(.85, `rgba(60,40,15,${.3 - k * .05})`); r.addColorStop(1, 'rgba(60,40,15,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); }
});
export const stripTex = () => tex(8, 64, (g) => { const r = g.createLinearGradient(0, 0, 0, 64); r.addColorStop(0, 'rgba(0,0,0,.75)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 8, 64); });
// floor moon-pool: 2-over-2 sash panes, blurred, additive
export const moonPoolTex = () => tex(256, 256, (g) => {
  g.clearRect(0, 0, 256, 256); g.filter = 'blur(6px)'; g.fillStyle = 'rgba(120,140,170,1)';
  for (const cx of [0, 1]) for (const cy of [0, 1]) g.fillRect(30 + cx * 100, 30 + cy * 100, 90, 90);
  g.filter = 'none';
});
// desk top: green leather inset in a wood border, with a little wear
export const deskTex = () => tex(256, 128, (g, w, h) => {
  g.fillStyle = '#4a2e1a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(0,0,0,${(rnd() * .12).toFixed(3)})`; g.fillRect(0, rnd() * h, w, 1); }
  g.fillStyle = '#1f3a28'; g.fillRect(14, 12, w - 28, h - 24); g.strokeStyle = '#b8923e'; g.lineWidth = 1.5; g.strokeRect(17, 15, w - 34, h - 30);
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '120,150,110'},${(rnd() * .08).toFixed(3)})`; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
});
// rag rug: concentric bands of torn cloth, braided look
export const ragTex = () => tex(256, 192, (g, w, h) => {
  const cols = ['#6a2a24', '#3a4a5a', '#8a7a58', '#4a3a2a', '#5a6a4a', '#8a4a3a'];
  for (let k = 0; k < 10; k++) { g.fillStyle = cols[(k * 7) % cols.length]; const m = k * 9; g.fillRect(m, m * .75, w - m * 2, h - m * 1.5); }
  for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,240,210'},${(rnd() * .12).toFixed(3)})`; g.fillRect(rnd() * w, rnd() * h, 3, 1.5); }
});
// narrow runner: border, repeating lozenges
export const runnerTex = () => tex(128, 512, (g, w, h) => {
  g.fillStyle = '#4a1818'; g.fillRect(0, 0, w, h); g.fillStyle = '#b09050'; g.fillRect(8, 0, 6, h); g.fillRect(w - 14, 0, 6, h);
  g.fillStyle = '#1e2442'; g.fillRect(20, 0, w - 40, h);
  for (let y = 0; y < h; y += 128) { g.fillStyle = '#7a2420'; g.beginPath(); g.moveTo(64, y + 14); g.lineTo(100, y + 64); g.lineTo(64, y + 114); g.lineTo(28, y + 64); g.fill(); g.fillStyle = '#b09050'; g.beginPath(); g.moveTo(64, y + 42); g.lineTo(80, y + 64); g.lineTo(64, y + 86); g.lineTo(48, y + 64); g.fill(); }
  for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(0,0,0,${(rnd() * .15).toFixed(3)})`; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
});
// oil portrait: dark varnish, vignette, pale face oval, craquelure
export const portraitTex = (seedShift = 0) => tex(256, 320, (g, w, h) => {
  g.fillStyle = '#1c130c'; g.fillRect(0, 0, w, h);
  const bg = g.createRadialGradient(128, 130, 10, 128, 140, 200); bg.addColorStop(0, '#3a2a1a'); bg.addColorStop(1, '#0c0805'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = '#0e0a07'; g.beginPath(); g.moveTo(40, h); g.bezierCurveTo(50, 210, 100, 200, 128, 200); g.bezierCurveTo(160, 200, 210, 210, 216, h); g.fill();
  g.fillStyle = '#b89a80'; g.beginPath(); g.ellipse(128, 120 + seedShift, 36, 46, 0, 0, 7); g.fill();
  g.fillStyle = '#1a1008'; g.beginPath(); g.ellipse(128, 86 + seedShift, 40, 26, 0, Math.PI, 0); g.fill();
  g.fillStyle = 'rgba(20,10,5,.7)'; g.fillRect(112, 112 + seedShift, 10, 3); g.fillRect(134, 112 + seedShift, 10, 3);
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1;
  for (let i = 0; i < 40; i++) { let x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (rnd() - .5) * 30; y += (rnd() - .5) * 30; g.lineTo(x, y); } g.stroke(); }
  const vg = g.createRadialGradient(128, 160, 60, 128, 160, 220); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.7)'); g.fillStyle = vg; g.fillRect(0, 0, w, h);
});
// knitted / paper helpers for small story props
export const newsTex = () => tex(128, 128, (g) => {
  g.fillStyle = '#b8ae94'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#2a2620'; g.fillRect(8, 8, 112, 14);
  for (let y = 28; y < 124; y += 4) for (let c = 0; c < 3; c++) g.fillRect(8 + c * 38, y, 32 - rnd() * 10, 1.5);
});
export const cardTex = (v) => tex(64, 64, (g) => {
  g.fillStyle = ['#d8d0c0', '#c8c0a8', '#d0c4b0'][v % 3]; g.fillRect(0, 0, 64, 64);
  g.fillStyle = ['#7a2024', '#2a4a2e', '#7a2024'][v % 3]; g.fillRect(6, 6, 52, 52); g.fillStyle = '#d8d0c0'; g.fillRect(10, 10, 44, 44);
  g.fillStyle = ['#2a4a2e', '#7a2024', '#3a3a5a'][v % 3]; g.beginPath(); g.moveTo(32, 16); g.lineTo(44, 44); g.lineTo(20, 44); g.fill();
});

// doll's house facade: +x face of the procedural doll's house (512x352 px = 0.80 m wide, 0.55 m tall)
export const dollFacade = () => tex(512, 352, (g) => {
  g.fillStyle = '#6a3a2a'; g.fillRect(0, 0, 512, 352);
  for (let y = 0; y < 352; y += 16) { g.fillStyle = '#3a1c14'; g.fillRect(0, y, 512, 2); for (let x = (y / 16) % 2 ? 0 : 12; x < 512; x += 24) g.fillRect(x, y, 2, 16); }
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '140,70,50' : '30,10,6'},.2)`; g.fillRect(rnd() * 512, rnd() * 352, 22, 14); }
  g.fillStyle = 'rgba(168,154,128,.6)'; for (let y = 0; y < 352; y += 32) { g.fillRect(0, y, 3, 18); g.fillRect(509, y + 14, 3, 18); }
  const win = (x, y, lit) => { g.fillStyle = '#e8e2d0'; g.fillRect(x, y, 80, 92); g.fillStyle = '#141a22'; g.fillRect(x + 6, y + 6, 32, 36); g.fillRect(x + 42, y + 6, 32, 36); g.fillRect(x + 6, y + 48, 32, 38); g.fillRect(x + 42, y + 48, 32, 38); if (lit) { g.fillStyle = '#ffc060'; g.fillRect(x + 42, y + 48, 32, 38); } };
  win(50, 24, false); win(382, 24, false); win(216, 24, true); win(50, 226, false); win(382, 226, false);
  g.fillStyle = '#e8e2d0'; g.fillRect(212, 214, 88, 138); g.fillStyle = '#2e5a38'; g.fillRect(220, 244, 72, 108);
  g.fillStyle = '#e8e2d0'; g.beginPath(); g.arc(256, 240, 36, Math.PI, 0); g.fill(); g.fillStyle = '#e8b868'; g.beginPath(); g.arc(256, 240, 28, Math.PI, 0); g.fill();
  g.fillStyle = '#1e3c26'; g.fillRect(228, 256, 24, 40); g.fillRect(260, 256, 24, 40); g.fillRect(228, 304, 24, 40); g.fillRect(260, 304, 24, 40);
  g.fillStyle = '#c8a040'; g.beginPath(); g.arc(280, 300, 4, 0, 7); g.fill();
});
// hall back door: 4 panels, upper two glazed (moonlit), light mouldings so it reads on the unlit wall
export const hallDoorTex = () => tex(256, 512, (g) => {
  g.fillStyle = '#4a3020'; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '90,60,34' : '20,10,4'},.25)`; g.fillRect(rnd() * 256, rnd() * 512, 1.5, 10 + rnd() * 40); }
  g.strokeStyle = '#8a6a48'; g.lineWidth = 3; g.strokeRect(4, 4, 248, 504);
  const panel = (x, y, w, h, glass) => { g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x - 6, y - 6, w + 12, h + 12); g.strokeStyle = '#8a6a48'; g.lineWidth = 3; g.strokeRect(x - 5, y - 5, w + 10, h + 10); g.fillStyle = glass ? '#2a3448' : '#5a3a20'; g.fillRect(x, y, w, h);
    if (glass) { const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, 'rgba(170,190,230,.5)'); gr.addColorStop(.4, 'rgba(170,190,230,0)'); g.fillStyle = gr; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(220,232,255,.6)'; g.fillRect(x + w * .7, y + 8, 6, h * .4); }
    else { g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 3; g.strokeRect(x + 8, y + 8, w - 16, h - 16); g.strokeStyle = 'rgba(160,120,80,.5)'; g.lineWidth = 2; g.strokeRect(x + 12, y + 12, w - 24, h - 24); } };
  panel(30, 30, 80, 190, true); panel(146, 30, 80, 190, true); panel(30, 260, 80, 220, false); panel(146, 260, 80, 220, false);
});
// hall fanlight: pale moonlit glass with radiating glazing bars
export const fanTex = () => tex(256, 80, (g) => {
  g.fillStyle = '#8a98b0'; g.fillRect(0, 0, 256, 80);
  const gr = g.createLinearGradient(0, 0, 256, 80); gr.addColorStop(0, 'rgba(255,255,255,.25)'); gr.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 80);
  g.strokeStyle = '#1a1208'; g.lineWidth = 4; g.strokeRect(2, 2, 252, 76);
  for (let i = 0; i <= 8; i++) { const a = Math.PI * (i / 8); g.beginPath(); g.moveTo(128, 80); g.lineTo(128 + Math.cos(a) * 200, 80 - Math.sin(a) * 200); g.stroke(); }
  g.lineWidth = 3; for (const r of [28, 56]) { g.beginPath(); g.arc(128, 80, r, Math.PI, 0); g.stroke(); }
});

// under-stair cupboard: a child's crayon / chalk scrawl on bare boards (transparent PNG-style canvas, laid over the panelling)
export const scrawlTex = () => tex(512, 512, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.lineCap = 'round'; g.lineJoin = 'round';
  const wob = (v, a = 3) => v + (rnd() - 0.5) * a;
  const stroke = (pts, col, lw) => { for (let pass = 0; pass < 2; pass++) { g.strokeStyle = col; g.lineWidth = lw * (pass ? 0.55 : 1); g.globalAlpha = pass ? 0.9 : 0.75; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(wob(x), wob(y)) : g.moveTo(wob(x), wob(y)))); g.stroke(); } g.globalAlpha = 1; };
  const CH = '#d9d3c0', RED = '#b02a24', YEL = '#cdb860';
  const scribble = (x0, y0, x1, y1, n, col, lw) => { const pts = []; for (let i = 0; i < n; i++) pts.push([i % 2 ? x1 : x0, y0 + (y1 - y0) * i / (n - 1)]); stroke(pts, col, lw); };
  // "DON'T GO DOWN" in wobbly red crayon capitals
  g.fillStyle = RED; g.strokeStyle = RED; g.textBaseline = 'alphabetic';
  const word = (s, x, y, size) => { g.font = `${size}px ${FONT.hand}`; for (const ch of s) { g.save(); g.translate(x, y + (rnd() - 0.5) * 8); g.rotate((rnd() - 0.5) * 0.28); g.fillText(ch, 0, 0); g.lineWidth = 2; g.strokeText(ch, 1, 1); g.restore(); x += g.measureText(ch).width * (0.92 + rnd() * 0.18); } };
  word("DON'T GO", 34, 82, 76); word('DOWN', 60, 168, 86);
  stroke([[360, 100], [362, 170], [364, 232]], RED, 9); stroke([[330, 200], [363, 238], [396, 196]], RED, 9);   // arrow pointing down
  // stick family, chalk: tall, small, tiny, holding hands
  const fig = (x, y, s, col) => { g.strokeStyle = col; g.fillStyle = col; stroke([[x - 10 * s, y - 26 * s], [x, y - 36 * s], [x + 10 * s, y - 26 * s], [x, y - 16 * s], [x - 10 * s, y - 26 * s]], col, 3.5);
    stroke([[x, y - 16 * s], [x, y + 28 * s]], col, 3.5); stroke([[x, y + 28 * s], [x - 12 * s, y + 52 * s]], col, 3.5); stroke([[x, y + 28 * s], [x + 12 * s, y + 52 * s]], col, 3.5); };
  fig(60, 330, 1.25, CH); fig(150, 360, 0.9, CH); fig(205, 380, 0.6, CH);
  stroke([[72, 345], [128, 362]], CH, 3); stroke([[160, 372], [196, 384]], CH, 3);
  stroke([[40, 410], [60, 436], [30, 456], [75, 470]], CH, 3);   // the tall one has no face, just a scrawl
  // crude Santa: red hat, round face, X eyes, frown, scribbled beard
  const sx = 340, sy = 345;
  g.fillStyle = RED; g.globalAlpha = 0.8; g.beginPath(); g.moveTo(sx - 52, sy - 30); g.lineTo(sx + 4, sy - 120); g.lineTo(sx + 56, sy - 28); g.closePath(); g.fill(); g.globalAlpha = 1;
  scribble(sx - 46, sy - 74, sx + 46, sy - 34, 9, RED, 6);
  g.strokeStyle = CH; stroke([[sx - 60, sy - 30], [sx + 64, sy - 28]], CH, 9);
  g.beginPath(); stroke(Array.from({ length: 18 }, (_, i) => [sx + Math.cos(i / 17 * 6.5) * 56, sy + 22 + Math.sin(i / 17 * 6.5) * 52]), CH, 4);
  for (const ex of [-22, 22]) { stroke([[sx + ex - 9, sy + 2], [sx + ex + 9, sy + 20]], YEL, 5); stroke([[sx + ex + 9, sy + 2], [sx + ex - 9, sy + 20]], YEL, 5); }   // X eyes
  stroke([[sx - 26, sy + 58], [sx - 10, sy + 44], [sx + 10, sy + 44], [sx + 26, sy + 58]], RED, 5);   // down-turned mouth
  scribble(sx - 44, sy + 70, sx + 44, sy + 120, 11, CH, 3.5);   // beard
  stroke([[sx + 70, sy + 20], [sx + 120, sy + 90], [sx + 100, sy + 130]], CH, 4); g.strokeStyle = CH; stroke(Array.from({ length: 14 }, (_, i) => [sx + 96 + Math.cos(i / 13 * 6.3) * 28, sy + 140 + Math.sin(i / 13 * 6.3) * 30]), CH, 3.5);   // the sack
  // tally marks
  for (let i = 0; i < 4; i++) stroke([[420 + i * 14, 300], [424 + i * 14, 350]], CH, 3);
  stroke([[414, 342], [478, 308]], CH, 3);
  for (let i = 0; i < 3; i++) stroke([[420 + i * 14, 372], [424 + i * 14, 420]], CH, 3);
  // crayon grain: knock little holes out of every stroke
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(0,0,0,${0.25 + rnd() * 0.5})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 2); }
  g.globalCompositeOperation = 'source-over';
});
// hand-painted KEEP OUT board on a rope
export const keepOutTex = () => tex(256, 128, (g, w, h) => {
  g.fillStyle = '#6a4c2c'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '110,80,48' : '30,18,8'},.25)`; g.fillRect(rnd() * w, rnd() * h, 30 + rnd() * 90, 1.5); }
  g.fillStyle = '#c9bfa4'; g.fillRect(10, 12, w - 20, h - 24);
  g.fillStyle = '#9a1c18'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `70px ${FONT.fell}`; g.fillText('KEEP', w / 2, 44); g.fillText('OUT', w / 2, 92);
  g.fillStyle = 'rgba(0,0,0,.45)'; for (const [x, y] of [[20, 22], [w - 20, 22], [20, h - 22], [w - 20, h - 22]]) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.5})`; g.fillRect(rnd() * w, rnd() * h, 2, 1 + rnd() * 3); } g.globalCompositeOperation = 'source-over';
});
