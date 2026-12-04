// Cheap "somebody is home" impressions for lit windows seen from the street (interiors are culled): a 2x2 canvas atlas of warm window interiors.
//  cell 0 curtain glow, 1 hearth (the material flickers), 2 lace curtain, 3 a single figure at the window (used on at most 3 windows on the whole map)
import * as THREE from 'three';

const CELL = 128;
export const winAtlas = (() => {
  const c = document.createElement('canvas'); c.width = c.height = CELL * 2; const g = c.getContext('2d');
  const drapes = (x, y, col) => {
    g.fillStyle = col; g.fillRect(x, y, 26, CELL); g.fillRect(x + CELL - 26, y, 26, CELL);
    g.fillStyle = 'rgba(0,0,0,.28)'; for (let i = 0; i < 4; i++) { g.fillRect(x + 4 + i * 6, y, 2, CELL); g.fillRect(x + CELL - 24 + i * 6, y, 2, CELL); }
  };
  const room = (x, y, top, bot, glowCol) => {
    const gr = g.createLinearGradient(0, y, 0, y + CELL); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(x, y, CELL, CELL);
    const r = g.createRadialGradient(x + 64, y + 84, 4, x + 64, y + 84, 70); r.addColorStop(0, glowCol); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(x, y, CELL, CELL);
  };
  room(0, 0, '#6a3c14', '#d89a48', 'rgba(255,214,140,.75)'); drapes(0, 0, '#4a2410');
  room(CELL, 0, '#7a2a10', '#e0702c', 'rgba(255,150,70,.8)'); drapes(CELL, 0, '#3a160a');
  room(0, CELL, '#8a6a30', '#e0b468', 'rgba(255,230,170,.6)');
  g.strokeStyle = 'rgba(255,240,210,.55)'; g.lineWidth = 1.5;   // lace: little scallops over the whole pane
  for (let yy = 8; yy < CELL; yy += 14) for (let xx = (yy / 14 % 2) * 7; xx < CELL; xx += 14) { g.beginPath(); g.arc(xx, CELL + yy, 5, 0, Math.PI); g.stroke(); }
  room(CELL, CELL, '#8a5a22', '#e8b062', 'rgba(255,225,160,.8)'); drapes(CELL, CELL, '#4a2410');
  g.fillStyle = '#140a04'; g.beginPath(); g.ellipse(CELL + 64, CELL + 54, 11, 14, 0, 0, 7); g.fill();   // head
  g.beginPath(); g.moveTo(CELL + 34, CELL + 128); g.quadraticCurveTo(CELL + 36, CELL + 82, CELL + 64, CELL + 76); g.quadraticCurveTo(CELL + 92, CELL + 82, CELL + 94, CELL + 128); g.fill();   // shoulders
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
})();

// remap a plane's 0..1 UVs onto atlas cell k (0..3)
export function winUV(geo, k) {
  const uv = geo.attributes.uv, cx = k % 2, cy = 1 - Math.floor(k / 2);   // canvas y runs down, texture v up
  for (let i = 0; i < uv.count; i++) uv.setXY(i, cx * 0.5 + 0.01 + uv.getX(i) * 0.48, cy * 0.5 + 0.01 + uv.getY(i) * 0.48);
  return geo;
}
// which cell the n-th lit window gets: figures only at the listed indices (map-wide, keep <= 3), some hearths, the rest curtains / lace
export function winCell(n, figures = []) { if (figures.includes(n)) return 3; const r = (n * 7 + 3) % 10; return r < 2 ? 1 : r < 6 ? 0 : 2; }
export const hearthFlicker = (m) => { const t = performance.now() / 1000; m.color.setScalar(0.78 + 0.14 * Math.sin(t * 9.1) * Math.sin(t * 3.7) + 0.08 * Math.sin(t * 23.3)); };
