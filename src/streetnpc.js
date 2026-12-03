// Street tutorial assets: the drunk, the constable with his bullseye lantern (fake light cone, no real light), the barrow, the barrel,
// and the nameplate / letterbox on No. 28. Everything is low poly, vertex coloured and shares one Lambert material, so the whole set adds
// only a handful of shader programs, all of which exist in the scene from the start (prewarmed with everything else).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FONT, fitFont } from './fonts.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
// one flat-coloured, transformed, non-indexed piece (position + normal + colour only, so every piece merges)
function part(geo, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.deleteAttribute('uv');
  _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)); g.applyMatrix4(_m);
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
// a tapered limb from a to b
function limb(a, b, ra, rb, hex, seg = 6) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  const g = new THREE.CylinderGeometry(rb, ra, len, seg);   // top = b end, bottom = a end
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  const m = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  const r = new THREE.Euler().setFromQuaternion(q);
  return part(g, hex, m.x, m.y, m.z, r.x, r.y, r.z);
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const merge = (l) => mergeGeometries(l);

export function makeMaterials() {
  return {
    lam: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    glow: new THREE.MeshBasicMaterial({ color: 0xfff0c8 }),
  };
}

// ---------- the drunk: scruffy coat, scarf, flat cap, red nose, bottle in the raised hand ----------
export function buildDrunk(M) {
  const root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt);
  const coat = 0x4a3f33, patch = 0x6a5a3a, trou = 0x2e2a26, skin = 0xc09078, scarf = 0x7a2a22, cap = 0x2c2822, glass = 0x2c5a34;
  const bodyG = merge([
    part(new THREE.CylinderGeometry(0.2, 0.34, 0.85, 8), coat, 0, 0.88, 0),                  // ragged coat skirt
    part(new THREE.CylinderGeometry(0.22, 0.24, 0.35, 8), coat, 0, 1.28, 0),                  // chest
    part(new THREE.BoxGeometry(0.46, 0.1, 0.26), coat, 0, 1.43, 0),                           // shoulders
    part(new THREE.BoxGeometry(0.12, 0.14, 0.02), patch, -0.1, 0.9, 0.28),                    // patch
    part(new THREE.BoxGeometry(0.2, 0.1, 0.02), patch, 0.12, 1.2, 0.235, 0, 0, 0.2),
    part(new THREE.TorusGeometry(0.115, 0.045, 5, 9), scarf, 0, 1.5, 0, Math.PI / 2, 0, 0),   // scarf
    part(new THREE.BoxGeometry(0.1, 0.34, 0.05), scarf, 0.08, 1.36, 0.14, 0.1, 0, 0.1),       // scarf tail
    part(new THREE.SphereGeometry(0.115, 8, 6), skin, 0, 1.62, 0),                            // head
    part(new THREE.SphereGeometry(0.035, 5, 4), 0xc05048, 0, 1.6, 0.115),                     // red nose
    part(new THREE.BoxGeometry(0.2, 0.06, 0.07), 0x8a8478, 0, 1.55, 0.09),                    // stubble / beard
    part(new THREE.CylinderGeometry(0.125, 0.135, 0.07, 8), cap, 0, 1.7, 0),                  // flat cap
    part(new THREE.BoxGeometry(0.16, 0.02, 0.1), cap, 0, 1.67, 0.14),                         // peak
    limb(V(0.24, 1.42, 0), V(0.3, 1.5, 0.3), 0.05, 0.045, coat),                              // right arm, bottle raised
    part(new THREE.SphereGeometry(0.045, 5, 4), skin, 0.3, 1.5, 0.32),
    part(new THREE.CylinderGeometry(0.045, 0.05, 0.2, 7), glass, 0.3, 1.58, 0.34),            // bottle body
    part(new THREE.CylinderGeometry(0.018, 0.04, 0.1, 6), glass, 0.3, 1.72, 0.34),            // neck
  ]);
  const body = new THREE.Mesh(bodyG, M.lam); tilt.add(body);
  const legG = () => merge([limb(V(0, 0, 0), V(0, -0.45, 0.02), 0.075, 0.065, trou), limb(V(0, -0.45, 0.02), V(0, -0.72, 0.03), 0.06, 0.05, trou), part(new THREE.BoxGeometry(0.11, 0.1, 0.22), 0x1a1410, 0, -0.76, 0.07)]);
  const legL = new THREE.Mesh(legG(), M.lam), legR = new THREE.Mesh(legG(), M.lam); legL.position.set(-0.1, 0.82, 0); legR.position.set(0.1, 0.82, 0); tilt.add(legL, legR);
  const armL = new THREE.Mesh(merge([limb(V(0, 0, 0), V(0, -0.5, 0.04), 0.05, 0.045, coat), part(new THREE.SphereGeometry(0.045, 5, 4), skin, 0, -0.54, 0.05)]), M.lam); armL.position.set(-0.25, 1.42, 0); tilt.add(armL);
  // hand lantern in the left hand: little brass-capped box with an emissive glass pane on every side (no real light, see buildDrunkLamp for the fake glow)
  const lamp = new THREE.Group(); lamp.position.set(0, -0.62, 0.07); armL.add(lamp);
  const lampBody = new THREE.Mesh(merge([
    part(new THREE.BoxGeometry(0.11, 0.015, 0.11), 0x3a2c14, 0, -0.095, 0), part(new THREE.BoxGeometry(0.125, 0.03, 0.125), 0xb8923e, 0, 0.1, 0),
    part(new THREE.BoxGeometry(0.012, 0.19, 0.012), 0x3a2c14, -0.055, 0, -0.055), part(new THREE.BoxGeometry(0.012, 0.19, 0.012), 0x3a2c14, 0.055, 0, -0.055),
    part(new THREE.BoxGeometry(0.012, 0.19, 0.012), 0x3a2c14, -0.055, 0, 0.055), part(new THREE.BoxGeometry(0.012, 0.19, 0.012), 0x3a2c14, 0.055, 0, 0.055),
    part(new THREE.TorusGeometry(0.045, 0.008, 4, 8, Math.PI), 0xb8923e, 0, 0.1, 0),
  ]), M.lam); lamp.add(lampBody);
  const lampGlass = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.16, 0.085), M.glow); lamp.add(lampGlass);
  const tris = [bodyG, legL.geometry, armL.geometry].reduce((a, g) => a + g.attributes.position.count / 3, 0) + legR.geometry.attributes.position.count / 3 + 60;
  return { root, tilt, legL, legR, armL, armR: null, body, lamp, tris };
}

// ---------- the constable: dark greatcoat, cape, belt, custodian helmet, bullseye lantern in the right hand ----------
export function buildConstable(M) {
  const root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt);
  const navy = 0x1c2230, navy2 = 0x262e40, black = 0x0e0e10, skin = 0xb08868, brass = 0xb8923e, leather = 0x2a1c10;
  const hand = V(0.27, 1.02, 0.42);
  const bodyG = merge([
    part(new THREE.CylinderGeometry(0.2, 0.31, 0.95, 8), navy, 0, 0.95, 0),                   // greatcoat to the knee
    part(new THREE.BoxGeometry(0.52, 0.12, 0.28), navy, 0, 1.38, 0),
    part(new THREE.CylinderGeometry(0.27, 0.3, 0.16, 8), navy2, 0, 1.31, 0),                  // short cape
    part(new THREE.CylinderGeometry(0.255, 0.26, 0.05, 8), leather, 0, 1.0, 0),               // belt
    part(new THREE.BoxGeometry(0.07, 0.05, 0.02), brass, 0, 1.0, 0.255),                      // buckle
    part(new THREE.CylinderGeometry(0.02, 0.02, 0.32, 5), leather, -0.27, 0.86, 0.04, 0, 0, 0.12),   // truncheon
    part(new THREE.CylinderGeometry(0.06, 0.07, 0.08, 6), skin, 0, 1.47, 0),
    part(new THREE.SphereGeometry(0.115, 8, 6), skin, 0, 1.58, 0),
    part(new THREE.BoxGeometry(0.13, 0.03, 0.04), 0x2a2018, 0, 1.54, 0.105),                  // moustache
    part(new THREE.SphereGeometry(0.135, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), black, 0, 1.63, 0, 0, 0, 0, 1, 1.4, 1),   // custodian helmet
    part(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 8), black, 0, 1.625, 0.01),
    part(new THREE.BoxGeometry(0.025, 0.05, 0.3), black, 0, 1.79, 0),                         // comb
    part(new THREE.BoxGeometry(0.05, 0.05, 0.015), brass, 0, 1.69, 0.135),                    // badge
    limb(V(0.27, 1.38, 0.02), hand, 0.055, 0.048, navy),                                      // right arm held forward
    part(new THREE.SphereGeometry(0.045, 5, 4), skin, hand.x, hand.y, hand.z),
    part(new THREE.BoxGeometry(0.1, 0.14, 0.1), 0x25201a, hand.x, hand.y - 0.1, hand.z + 0.04),   // lantern body
    part(new THREE.BoxGeometry(0.11, 0.03, 0.11), brass, hand.x, hand.y - 0.015, hand.z + 0.04),
    part(new THREE.BoxGeometry(0.05, 0.05, 0.1), brass, hand.x, hand.y - 0.1, hand.z + 0.1),  // lens barrel
  ]);
  const body = new THREE.Mesh(bodyG, M.lam); tilt.add(body);
  const lens = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.012), M.glow); lens.position.set(hand.x, hand.y - 0.1, hand.z + 0.155); tilt.add(lens);
  const legG = () => merge([limb(V(0, 0, 0), V(0, -0.45, 0.02), 0.085, 0.07, navy), limb(V(0, -0.45, 0.02), V(0, -0.72, 0.03), 0.065, 0.055, navy), part(new THREE.BoxGeometry(0.12, 0.1, 0.24), black, 0, -0.76, 0.07)]);
  const legL = new THREE.Mesh(legG(), M.lam), legR = new THREE.Mesh(legG(), M.lam); legL.position.set(-0.11, 0.82, 0); legR.position.set(0.11, 0.82, 0); tilt.add(legL, legR);
  const armL = new THREE.Mesh(merge([limb(V(0, 0, 0), V(0, -0.5, 0.03), 0.055, 0.05, navy), part(new THREE.SphereGeometry(0.045, 5, 4), skin, 0, -0.54, 0.04)]), M.lam); armL.position.set(-0.27, 1.4, 0); tilt.add(armL);
  const lantern = new THREE.Vector3(hand.x, hand.y - 0.1, hand.z + 0.16);
  return { root, tilt, legL, legR, armL, body, lens, lantern, tris: [bodyG, legL.geometry, legR.geometry, armL.geometry].reduce((a, g) => a + g.attributes.position.count / 3, 0) };
}

// walk cycle: phase in radians, k = 0..1 stride amount
export function animateWalk(n, phase, k, sway = 0) {
  n.legL.rotation.x = Math.sin(phase) * 0.55 * k; n.legR.rotation.x = -Math.sin(phase) * 0.55 * k;
  n.armL.rotation.x = -Math.sin(phase) * 0.45 * k;
  n.tilt.position.y = Math.abs(Math.sin(phase)) * 0.025 * k;
  n.tilt.rotation.z = sway;
}

// ---------- the lantern's fake light: a lit fan on the ground plus a faint beam in the fog (no light object) ----------
export const BEAM = { R: 9.5, HALF: 0.4 };
// the drunk's lantern glow: a camera-facing additive halo and a faint warm pool on the ground (both fake, same material kind as the constable's fan)
export function buildDrunkLamp() {
  const mk = (n, f) => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), id = g.createImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const d = Math.hypot(x / (n - 1) * 2 - 1, y / (n - 1) * 2 - 1), a = f(Math.min(1, d)); const o = (y * n + x) * 4; id.data[o] = 255; id.data[o + 1] = 200; id.data[o + 2] = 120; id.data[o + 3] = Math.round(255 * a); }
    g.putImageData(id, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; return t; };
  const mat = (t, o) => new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: o, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat(mk(64, d => Math.pow(1 - d, 2.2)), 0.8)); glow.renderOrder = 6;
  const pg = new THREE.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2);
  const pool = new THREE.Mesh(pg, mat(mk(64, d => Math.pow(1 - d, 1.6) * 0.5), 0.5)); pool.renderOrder = 2;
  return { glow, pool };
}

export function buildBeam() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), id = g.createImageData(64, 64);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const u = x / 63, v = 1 - y / 63, edge = Math.pow(Math.max(0, 1 - Math.abs(u * 2 - 1)), 0.7), along = Math.pow(Math.max(0, 1 - v), 0.8) * Math.min(1, v * 5 + 0.3);
    const o = (y * 64 + x) * 4; id.data[o] = 255; id.data[o + 1] = 226; id.data[o + 2] = 170; id.data[o + 3] = Math.round(255 * edge * along);
  }
  g.putImageData(id, 0, 0);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  const N = 14, K = 5, pos = [], uv = [], idx = [];
  for (let k = 0; k <= K; k++) for (let i = 0; i <= N; i++) { const a = -BEAM.HALF + 2 * BEAM.HALF * i / N, r = BEAM.R * Math.max(0.04, k / K); pos.push(Math.sin(a) * r, 0, Math.cos(a) * r); uv.push(i / N, k / K); }
  for (let k = 0; k < K; k++) for (let i = 0; i < N; i++) { const a = k * (N + 1) + i, b = a + 1, c2 = a + N + 1, d = c2 + 1; idx.push(a, c2, b, b, c2, d); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); fg.setIndex(idx);
  const fan = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.85, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  const cg = new THREE.ConeGeometry(Math.tan(BEAM.HALF) * BEAM.R, BEAM.R, 14, 1, true); cg.rotateX(-Math.PI / 2); cg.translate(0, 0, BEAM.R / 2);
  const cone = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: 0xffd8a0, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  cone.rotation.order = 'YXZ'; fan.renderOrder = 3; cone.renderOrder = 3; fan.frustumCulled = false; cone.frustumCulled = false;
  return { fan, cone, tex };
}

// ---------- props ----------
const PLANK = 0x5a4632;
export function buildBarrow(M) {
  const g = new THREE.Group();
  const geo = merge([
    part(new THREE.BoxGeometry(1.4, 0.05, 0.8), PLANK, 0, 0.5, 0),
    part(new THREE.BoxGeometry(1.4, 0.3, 0.04), PLANK, 0, 0.66, 0.38), part(new THREE.BoxGeometry(1.4, 0.3, 0.04), PLANK, 0, 0.66, -0.38),
    part(new THREE.BoxGeometry(0.04, 0.3, 0.8), PLANK, 0.68, 0.66, 0), part(new THREE.BoxGeometry(0.04, 0.3, 0.8), PLANK, -0.68, 0.66, 0),
    part(new THREE.SphereGeometry(0.72, 9, 6), 0x3a3a2c, 0, 0.78, 0, 0, 0, 0, 1, 0.58, 0.66),        // sacks under a tarpaulin
    part(new THREE.SphereGeometry(0.24, 6, 5), 0x6a5a3a, -0.4, 1.0, 0.18, 0, 0, 0, 1, 0.8, 1),
    part(new THREE.BoxGeometry(1.4, 0.05, 0.05), 0x4a3a28, 1.4, 0.42, 0.3, 0, 0, -0.14), part(new THREE.BoxGeometry(1.4, 0.05, 0.05), 0x4a3a28, 1.4, 0.42, -0.3, 0, 0, -0.14),   // shafts
    part(new THREE.BoxGeometry(0.05, 0.3, 0.05), 0x4a3a28, 0.95, 0.3, 0.3), part(new THREE.BoxGeometry(0.05, 0.3, 0.05), 0x4a3a28, 0.95, 0.3, -0.3),
    ...[0.46, -0.46].flatMap(z => [part(new THREE.TorusGeometry(0.4, 0.035, 5, 14), 0x201810, 0, 0.4, z), ...[0, 1, 2, 3].map(k => part(new THREE.BoxGeometry(0.03, 0.8, 0.03), 0x2a2018, 0, 0.4, z, 0, 0, k * Math.PI / 4))]),
  ]);
  g.add(new THREE.Mesh(geo, M.lam));
  return { group: g, tris: geo.attributes.position.count / 3 };
}
export function buildBarrel(M) {
  const g = new THREE.Group(), prof = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8; prof.push(new THREE.Vector2(0.43 + 0.1 * Math.sin(t * Math.PI), t * 1.5)); }
  const hoops = [0.12, 0.45, 1.05, 1.38].map(y => { const t = y / 1.5, r = 0.43 + 0.1 * Math.sin(t * Math.PI) + 0.012; return part(new THREE.TorusGeometry(r, 0.022, 4, 16), 0x17140f, 0, y, 0, Math.PI / 2); });
  const geo = merge([part(new THREE.LatheGeometry(prof, 16), 0x4e3822), ...hoops,
    part(new THREE.TorusGeometry(0.43, 0.03, 4, 16), 0x3a2a18, 0, 1.5, 0, Math.PI / 2),
    part(new THREE.CircleGeometry(0.42, 12), 0x0a0806, 0, 0.25, 0, -Math.PI / 2)]);                       // dark bottom, seen from above
  g.add(new THREE.Mesh(geo, M.lam));
  return { group: g, tris: geo.attributes.position.count / 3 };
}

// brass nameplate beside the door of No. 28
export function nameplateTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#8f6f2c'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#5a4416'; g.lineWidth = 3; g.strokeRect(3, 3, 122, 58);
  g.fillStyle = '#e0c070'; g.fillRect(5, 5, 118, 2); g.fillStyle = '#2a1c08'; g.textAlign = 'center'; fitFont(g, 'J. HARTLEY', FONT.fell, 26, 104); g.fillText('J. HARTLEY', 64, 33); g.font = `italic 17px ${FONT.fell}`; g.fillText('No. 28', 64, 53);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
