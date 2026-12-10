// Stage A layout: the night walk from the station back door (x -30, z -79) to the lane through the railway arch.
// World metres, x east, z south. Zones: station + market ruin (north west), the narrow alley, the main road (Commercial St.), house 2.
import * as THREE from 'three';
import { Chunk, Frame, makeMats, facade, windowAt, doorAt, wreathAt, signTexture, signAt, P, hash } from './stagekit.js';
import * as SN from './snow.js';
import * as D from './stagedeco.js';
import { VIEW } from './drunkview.js';

export const TUT_START = { x: -30, z: -79, yaw: 3 * Math.PI / 4 };           // under the station canopy, looking south-west
export const VIA_H = 6.4, VIA_DECK = 6.9;   // the viaduct's brick top and deck (rail) height; one source for stage.js, lane.js and archtrain.js (was 9.0 / 9.76)
export const ROAD = { w0: -34.5, w1: -32.4, e0: -25.6, e1: -21.3, z0: -81, z1: 25, cx: -29 };
export const BARROW = { x: -40, z: -72, hx: 0.75, hz: 0.5, h: 1.2 };         // tutorial prop (moved here from the lane)
export const BARREL = { x: -56.0, z: -30.5, r: 0.52 };                        // alley hide spot
// Step 1 layout: the drunk wanders the CENTRE of the market (a slow loop through the middle third, pausing and sweeping his head). His view cone is wide
// (150 deg, 16 m) so a standing player at the edges is seen whenever he faces that way. The way round is along the south edge: a corridor (z -54..-52) between
// the building row and a line of low cover (stall counters, crates, a loaded cart, about 1.0-1.2 m). Crouched behind it = unseen; one short gap (x -47..-46)
// has to be crossed when he looks away. The corridor opens onto the road pavement in the east and onto the alley mouth (x -57..-53) in the west.
export const DRUNK_WANDER = { pts: [[-57, -66], [-49, -66], [-49, -61], [-57, -61]], speed: 0.9, pause: 2.4, half: VIEW.half, range: VIEW.range };   // view cone: opening_v3.md (was half 1.31 rad, range 16 m)
export const DRUNK_POST = { x: -53, z: -65, h: Math.PI, half: DRUNK_WANDER.half, range: DRUNK_WANDER.range };   // (start position)
const CZ0 = -54.8, CZ1 = -54.0;                                               // cover line depth
export const MARKET_COVERS = [                                               // low cover for the crouching test (box + height), matched by the props built below
  { id: 'k1', kind: 'stall', x0: -38.0, x1: -35.6, z0: CZ0, z1: CZ1, h: 1.05 },
  { id: 'k2', kind: 'crates', x0: -39.6, x1: -38.0, z0: CZ0, z1: CZ1, h: 1.1 },
  { id: 'k3', kind: 'stall', x0: -42.0, x1: -39.6, z0: CZ0, z1: CZ1, h: 1.05 },
  { id: 'k4', kind: 'cart', x0: -43.6, x1: -42.0, z0: CZ0, z1: CZ1, h: 1.2 },
  { id: 'k5', kind: 'stall', x0: -46.0, x1: -43.6, z0: CZ0, z1: CZ1, h: 1.05 },
  { id: 'k6', kind: 'stall', x0: -49.4, x1: -47.0, z0: CZ0, z1: CZ1, h: 1.05 },   // gap x -47..-46 between k6 and k5
  { id: 'k7', kind: 'crates', x0: -51.0, x1: -49.4, z0: CZ0, z1: CZ1, h: 1.1 },
  { id: 'k8', kind: 'stall', x0: -53.4, x1: -51.0, z0: CZ0, z1: CZ1, h: 1.05 },
  { id: 'k9', kind: 'crates', x0: -55.0, x1: -53.4, z0: CZ0, z1: CZ1, h: 1.1 },
  { id: 'k10', kind: 'stall', x0: -57.4, x1: -55.0, z0: CZ0, z1: CZ1, h: 1.05 },
];
export const DRAY = { x: -28, z: -49.6, hint: 8, x0: -34.5, x1: -21.3 };          // the overturned brewer's dray that shuts the main road (z -50.15..-49.05 collider); the way south is square -> alley -> bend
export const MOUTH = { x: -33.4, z: -11 };                                     // where the alley opens on the main road
export const WATCH = { x: -29, z: 6 };                                         // the second constable
export const ARCH_X = -21.2;                                                   // reaching this x (|z+2.3| < 2.3) = through into the lane
export const HOUSE2 = { x: -34.5, door: { x: -34.5, z: 4.0 }, num: 9 };
export const ALLEY_X = -55;                                                    // centre line of the alley (constable patrol x)

const zsegs = (za, zb, cuts) => { const out = []; let cur = za; [...cuts].sort((a, b) => a[0] - b[0]).forEach(([a, b]) => { if (a > cur) out.push([cur, Math.min(a, zb)]); cur = Math.max(cur, b); }); if (cur < zb) out.push([cur, zb]); return out.filter(([a, b]) => b - a > 0.01); };

export function buildStage(scene, colliders, interact) {
  const M = D.extendMats(makeMats());
  const chunks = [], lamps = [], extras = [];
  const mk = (name, vis) => { const c = new Chunk(name, vis, M); chunks.push(c); return c; };
  const done = (c) => { D.finish(c); c.flush(scene); c.colliders.forEach(k => colliders.push(k)); return c; };
  const plane = (c, key, x0, z0, x1, z1, y) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); c.put(key, g); };
  const lampAt = (c, x, z, o = {}) => { P.lamp(c, x, z, o); if (o.lit !== false) lamps.push(new THREE.Vector3(x, 3.3, z)); c.colliders.push({ x0: x - 0.12, x1: x + 0.12, z0: z - 0.12, z1: z + 0.12, y0: 0, y1: 3 }); };
  const textMesh = (parent, tx, w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tx, emissive: 0x6a5a40, emissiveMap: tx })); m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); return m; };

  // ---- the road strip between z = za and zb: carriageway, kerbs, pavements (east one leaves the lane's apron / dropped kerb alone) ----
  function roadStrip(c, za, zb) {
    plane(c, 'ground', ROAD.w1, za, ROAD.e0, zb, 0.0);
    c.box('flags', ROAD.w0, 0, za, ROAD.w1, 0.12, zb); c.box('stone', ROAD.w1 - 0.02, 0, za, ROAD.w1 + 0.1, 0.13, zb);
    zsegs(za, zb, [[-3.6, -1.0]]).forEach(([a, b]) => { c.box('flags', ROAD.e0, 0, a, -24, 0.12, b); c.box('stone', ROAD.e0 - 0.1, 0, a, ROAD.e0 + 0.02, 0.13, b); });
    zsegs(za, zb, [[-4.6, 0]]).forEach(([a, b]) => c.box('flags', -24, 0, a, ROAD.e1, 0.12, b));
    if (za < -1.0 && zb > -3.6) { plane(c, 'ground', ROAD.e0, Math.max(za, -3.6), -24, Math.min(zb, -1.0), 0.0); }
    // cart ruts, wet patches and snow banked against the kerbs
    for (const rx of [-30.5, -27.6]) c.box('vc', rx - 0.14, 0.003, za, rx + 0.14, 0.009, zb, 0x1a1712);
    for (let z = za + 2; z < zb - 1; z += 3.7 + 2 * hash(z, 3)) { const r = 0.5 + 0.9 * hash(z, 5), g = new THREE.CylinderGeometry(r, r, 0.004, 12); g.scale(1, 1, 0.55 + 0.4 * hash(z, 8)); g.translate(-32 + 6 * hash(z, 9) + 1.5, 0.011, z); c.put('vc', g, 0x0e131a); }
    for (let z = za; z < zb - 0.5; z += 11) { const len = Math.min(11, zb - z); SN.drift(len, 0.34, 0.07, ROAD.w1 - 0.02, 0.0, z + len / 2, { ry: Math.PI / 2 }); zsegs(z, z + len, [[-3.7, -0.9]]).forEach(([a, b]) => SN.drift(b - a, 0.3, 0.06, ROAD.e0 + 0.0, 0.0, (a + b) / 2, { ry: -Math.PI / 2 })); }
    P.litter(c, -29, (za + zb) / 2, 3, 10, za);
  }
  // ---- the viaduct's west face between z0 and z1: soot-black brick, blind arches, girders on top ----
  function viaduct(c, z0, z1) {
    const x = -21.3, H = VIA_H, key = 'dkbrick';   // brick top 6.4 (was 9.0): 1.0 m over the blind-arch crowns (5.4), 2.1 m over the real passage's (lane.js, 4.3)
    c.box(key, x, 0, z0, x + 4.4, H, z1, 0, { tone: 0.8 });
    const F = Frame(c, x, z0, -1, 0);                                   // faces west, u runs south
    c.box('vc', x - 0.2, H - 0.16, z0, x + 4.6, VIA_DECK, z1, 0x17171a);   // girder band, 0.66 thick; its top is the deck the train rides on
    F.box('stone', 0, z1 - z0, H - 0.5, H - 0.3, 0, 0.14, 0);
    for (let k = Math.floor((z0 + 81) / 6); k * 6 - 81 < z1; k++) {
      const a = k * 6 - 81 + 1.0, b = k * 6 - 81 + 5.0;                  // arch opening [a,b]; piers in between
      if (a < z0 + 0.3 || b > z1 - 0.3) continue;
      const u0 = a - z0, u1 = b - z0, uc = (u0 + u1) / 2, R = (u1 - u0) / 2;
      const arch = (r, d, hex, key2) => { const s = new THREE.Shape(); s.moveTo(-r, 0); s.lineTo(-r, 3.4); s.absarc(0, 3.4, r, Math.PI, 0, true); s.lineTo(r, 0); s.lineTo(-r, 0); const g = new THREE.ShapeGeometry(s, 10); g.rotateY(Math.atan2(F.nx, F.nz)); const [px, pz] = F.pt(uc, d); g.translate(px, 0, pz); c.put(key2, g, hex); };
      arch(R + 0.28, 0.02, 0x8a8070, 'vc'); arch(R, 0.05, 0x14100c, 'vc');
      F.box('vc', u0 + 0.2, u1 - 0.2, 0, 0.5, 0.05, 0.09, 0x1c1814);
    }
    for (let z = z0 + 1.5; z < z1 - 0.6; z += 3) F.box('vc', z - z0 - 0.04, z - z0 + 0.04, H - 0.8, H - 0.16, 0, 0.1, 0x2a2a2c);
  }
  // tutorial-prop positions the facades must leave free are handled by layout; here are the lamps / props of each zone
  const AX = ALLEY_X;

  // =========================================================== station + start (north end of the road)
  {
    const c = mk('stn', (x, z) => z < -34);
    const F = Frame(c, -36, -81, 0, 1);                                  // faces south, u runs east (x = -36 + u)
    facade(c, F, 30, 11, { brick: 'brick', fh: 5.2, seed: 3, spacing: 3, skip: () => true, chimneys: 2, tone: 0.95 });
    [13.2, 17, 20.8, 24.6, 28.2].forEach((u, i) => windowAt(F, u, 1.0, 1.3, 3.4, i % 2 === 0));
    for (let u = 1.5; u < 29; u += 3) windowAt(F, u, 6.2, 1.0, 2.2, hash(u, 5) < 0.45);
    // the lit back door under the glazed canopy
    doorAt(F, 6, 1.9, 0x3a2418, { lit: true, h: 2.8 });
    F.quad('glassL', 5.15, 0.3, 1.7, 2.3, 0.115); F.box('vc', 5.95, 6.05, 0.3, 2.6, 0.07, 0.1, 0x1a1410); F.box('vc', 5.15, 6.85, 1.45, 1.52, 0.07, 0.1, 0x1a1410);
    [2.2, 9.8].forEach(u => { F.cyl('vc', u, 0, 3.75, 3.1, 0.07, 0.07, 0x14181a, 8); c.colliders.push({ x0: -36 + u - 0.12, x1: -36 + u + 0.12, z0: -81 + 3.1 - 0.12, z1: -81 + 3.1 + 0.12, y0: 0, y1: 4 }); });
    F.box('vc', 1.9, 10.1, 3.4, 3.66, 3.1, 3.2, 0x1a1e20);
    for (let u = 2.2; u <= 9.9; u += 0.8) F.box('vc', u - 0.02, u + 0.02, 3.62, 3.7, 0, 3.2, 0x16181a);
    const gr = new THREE.PlaneGeometry(7.9, 3.3); gr.rotateX(-Math.PI / 2); gr.rotateX(0.1); gr.translate(-30, 3.72, -79.35); c.put('glassRoof', gr);
    c.box('vc', -30.12, 2.75, -78.62, -29.88, 3.15, -78.38, 0x14110d);   // dead lantern under the canopy
    const pg = new THREE.PlaneGeometry(6, 5); pg.rotateX(-Math.PI / 2); pg.translate(-29.5, 0.135, -78.2); c.put('add', pg);
    signAt(F, 6, 4.2, 4.15, 1.05, 0, { d: 0.12 });
    // platform bench, timetable board, milk churns, a wall clock
    c.box('vc', -23.6, 0.42, -80.4, -21.6, 0.48, -79.9, 0x5a4632); c.box('vc', -23.6, 0.48, -80.7, -21.6, 1.1, -80.62, 0x4a3826); [-23.4, -21.8].forEach(x => c.box('vc', x - 0.04, 0, -80.4, x + 0.04, 0.42, -80.0, 0x1a1a1c)); c.solid(-23.8, -80.8, -21.4, -79.8, 1.1);
    F.box('vc', 18.2, 19.8, 1.0, 2.2, 0.05, 0.1, 0x14110d); F.quad('glassD', 18.3, 1.1, 1.4, 1.0, 0.11);
    { const g = new THREE.CylinderGeometry(0.45, 0.45, 0.1, 16); g.rotateX(Math.PI / 2); const [cx, cz] = F.pt(22.5, 0.12); g.translate(cx, 5.0, cz); c.put('vc', g, 0x14110d); const g2 = new THREE.CylinderGeometry(0.38, 0.38, 0.02, 16); g2.rotateX(Math.PI / 2); const [cx2, cz2] = F.pt(22.5, 0.19); g2.translate(cx2, 5.0, cz2); c.put('lampG', g2); F.box('vc', 22.46, 22.54, 5.0, 5.34, 0.2, 0.22, 0x14110d); F.box('vc', 22.5, 22.78, 4.96, 5.04, 0.2, 0.22, 0x14110d); }
    for (let k = 0; k < 3; k++) { const g = new THREE.CylinderGeometry(0.2, 0.17, 0.7, 8); g.translate(-35.0 + k * 0.5, 0.35, -80.2); c.put('vc', g, 0x7a7a78); } c.solid(-35.4, -80.5, -33.5, -79.9, 0.8);
    P.litter(c, -29, -78, 4, 12, 3);
    // luggage on the platform apron
    P.crate(c, -24.6, -79.4, 0.7, 0.3); P.crate(c, -24.0, -78.7, 0.55, -0.2); P.crate(c, -24.5, -79.2, 0.5, 0.6, 0.63); P.barrel(c, -23.2, -79.5); P.sack(c, -22.4, -79.3, 0x7a6a4a); P.sack(c, -22.0, -78.8, 0x6a5a3a);
    c.solid(-25.3, -80.3, -22.6, -78.5, 2);
    // west of the door: a cart and milk churns
    P.cart(c, -33.0, -79.6, Math.PI / 2 + 0.2);
    c.solid(-36, -97, -6, -80.75);
    roadStrip(c, -81, -57); viaduct(c, -81, -57);
    lampAt(c, -33.8, -77.2, { pool: 8 }); lampAt(c, -25.2, -70.5, { pool: 7 }); lampAt(c, -33.8, -62, { pool: 7 });
    SN.drift(30, 0.3, 0.06, -21, 0.0, -81.02, { ry: 0 });
    done(c);
  }

  // =========================================================== the market ruin (x -72..-34.5, z -81..-52)
  {
    const c = mk('market', (x, z) => z < -34 && x < -18);
    plane(c, 'ground', -72, -81, ROAD.w0, -52, 0.0);
    // worn flagged apron round the edge, a few paving patches, lamp pools etc.
    c.box('flags', -72, 0, -81, -34.5, 0.12, -79.8); c.box('flags', -72, 0, -79.8, -70.8, 0.12, -52);
    zsegs(-72, -34.5, [[AX - 2, AX + 2]]).forEach(([a, b]) => c.box('flags', a, 0, -53.2, b, 0.12, -52)); c.box('flags', -53.2, 0, -53.2, -53.0, 0.12, -52);
    for (let k = 0; k < 10; k++) { const r = 1.0 + 2.2 * hash(k, 21), g = new THREE.CylinderGeometry(r, r, 0.004, 14); g.scale(1, 1, 0.5 + 0.4 * hash(k, 22)); g.translate(-68 + 32 * hash(k, 23), 0.011, -78 + 24 * hash(k, 24)); c.put('vc', g, 0x0e131a); }
    const cobbleBreak = [[-64, -72, -56, -68.5], [-46, -62, -39, -57]];
    cobbleBreak.forEach(([x0, z0, x1, z1]) => c.box('flags', x0, 0, z0, x1, 0.02, z1));
    // ring of buildings: ground-floor shop fronts with named fascias (stagedeco.shopfronts), lit windows with silhouettes, window boxes, shutters, drainpipes
    const SHOP = {
      N: [{ u: 8, side: 1, name: 0, awn: [0x2a5a3a, 0xc8c0a0], lit: 1 }, { u: 16, side: 1, name: 2, lit: 1 }, { u: 24, side: 1, name: 6, lit: 1 }, { u: 32, side: -1, name: 3, awn: [0x7a2a22, 0xc8b890] }],
      W: [{ u: 5, side: 1, name: 4, awn: [0x4a2a3a, 0xb8a888] }, { u: 13, side: 1, name: 1, lit: 1 }, { u: 20, side: 1, name: 5, awn: [0x8a6a2a, 0xd8c8a0], lit: 1 }, { u: 26.6, side: -1, name: 7 }],
      S1: [{ u: 3, side: 1, name: 3, lit: 1 }, { u: 11, side: -1, name: 5 }],
      S2: [{ u: 4, side: 1, name: 7, lit: 1 }, { u: 12, side: 1, name: 4 }],
    };
    const DOORC = [0x1a1a18, 0x2a1c14, 0x1c2a22, 0x3a1416, 0x20303a];
    const front = (F, key, len, H, o, shops, pipes, seed, extra = {}) => {
      const rg = D.shopRanges(shops);
      facade(c, F, len, H, { ...o, doors: shops.map((sh, i) => [sh.u, DOORC[(i + seed) % 5], sh.lit ? 1 : 0]), skip: (f, u) => f === 0 && rg.some(([a, b]) => u > a && u < b) });
      D.shopfronts(c, F, shops, extra);
      D.facadeDetail(c, F, len, H, { seed, pipes, litUpper: 0.22, ...extra });
    };
    const FN = Frame(c, -72, -81, 0, 1);  front(FN, 'N', 36, 12.5, { brick: 'dkbrick', seed: 11, tone: 0.9, lit: 0.22, boards: 0.35, chimneys: 3, driftY: 0 }, SHOP.N, [12.5, 21.5, 28.2], 11);
    const FW = Frame(c, -72, -52, 1, 0);  front(FW, 'W', 29, 13, { brick: 'dkbrick', seed: 12, tone: 0.8, lit: 0.18, boards: 0.4, chimneys: 3 }, SHOP.W, [10.2, 17.8], 12);
    const FS1 = Frame(c, -57, -52, 0, -1); front(FS1, 'S1', 15, 12, { brick: 'dkbrick', seed: 13, tone: 0.85, lit: 0.25, boards: 0.3, chimneys: 2 }, SHOP.S1, [7.2], 13, { steps: false, pool: 0.5 });
    const FS2 = Frame(c, -34.5, -52, 0, -1); front(FS2, 'S2', 18.5, 12, { brick: 'brick', seed: 14, tone: 0.8, lit: 0.22, boards: 0.3, chimneys: 2 }, SHOP.S2, [9.2], 14, { steps: false, pool: 0.5 });
    c.solid(-90, -97, -34.5, -81.0); c.solid(-90, -81, -72, -52.0); c.solid(-90, -52, -57, -50); c.solid(-53, -52, -34.5, -50);
    // props: perimeter ruin
    P.stall(c, -66, -78.6, 0, { broken: true }); P.stall(c, -60, -78.8, 0, { cloth: 0x3a4a3a }); P.stall(c, -70.2, -66, Math.PI / 2, { broken: true });
    c.solid(-67.2, -79.3, -64.8, -77.8, 1.2); c.solid(-61.2, -79.5, -58.8, -78.0, 1.2); c.solid(-71, -67.2, -69.4, -64.8, 1.2);
    MARKET_COVERS.forEach((v, i) => {   // the south-edge cover line: stall counters, crate stacks and a loaded handcart, touching each other
      const cx = (v.x0 + v.x1) / 2, cz = (v.z0 + v.z1) / 2;
      if (v.kind === 'stall') P.stall(c, cx, cz, 0, { broken: i % 3 === 1, cloth: [0x6a3a2a, 0x3a4a3a, 0x5a4a2a][i % 3] });
      else if (v.kind === 'crates') { P.crate(c, v.x0 + 0.4, cz, 0.8, 0.05 * i); P.crate(c, v.x1 - 0.4, cz, 0.8, -0.06 * i); P.crate(c, cx, cz, 0.6, 0.3, 0.72, 0x5a4630); }
      else { P.cart(c, v.x0 + 0.8, cz, Math.PI); P.crate(c, v.x0 + 0.5, cz, 0.55, 0.2, 0.75, 0x5a4630); P.crate(c, v.x0 + 1.1, cz, 0.5, -0.3, 0.75, 0x6a5438); }
      c.colliders.push({ x0: v.x0, x1: v.x1, z0: v.z0, z1: v.z1, y0: 0, y1: v.h });
    });
    P.crate(c, -57.9, -52.7, 0.5, 0.2); c.solid(-58.2, -53.0, -57.6, -52.4, 0.5);   // the drunk's crate and a bottle crate
    P.cart(c, -68, -57, 0.5); c.solid(-69, -58.2, -66.2, -55.8, 1);
    P.crate(c, -70.3, -73, 0.7, 0.2); P.crate(c, -70.2, -72.2, 0.55, 0.5); P.crate(c, -70.2, -73.1, 0.5, 0.1, 0.65); c.solid(-70.9, -73.7, -69.6, -71.9, 1.2);
    P.crate(c, -36.4, -57.6, 0.65, 0.3); P.crate(c, -36.9, -56.8, 0.5, -0.2); P.barrel(c, -36.0, -56.2); c.solid(-37.4, -58.0, -35.4, -55.8, 1.2);
    P.barrel(c, -69.6, -77.5); P.barrel(c, -68.9, -77.0, 0.9, 0x3a2c1c); P.sack(c, -68.4, -77.9); c.solid(-70.3, -78.2, -68.4, -76.4, 1);
    D.chestnutStand(c, -52, -67);   // the chestnut seller's brazier: ember glow, coals, flue, chalk board (collider below is unchanged)
    c.solid(-52.4, -67.4, -51.6, -66.6, 1);
    // more of the market: striped stalls along the north wall, toppled frames, hay, a fallen cart, poles with festoon lanterns
    P.stall(c, -53.2, -78.7, 0, { stripes: [0x8a2a22, 0xc8b890], goods: [0x6a3a22, 0x4a5a2a, 0x8a6a3a] }); c.solid(-54.4, -79.3, -52.0, -77.9, 1.2);
    P.stall(c, -43.0, -78.8, 0, { stripes: [0x20405a, 0xc8c0a0], goods: [0x8a3a22, 0x6a4a2a] }); c.solid(-44.2, -79.4, -41.8, -78.0, 1.2);
    P.stall(c, -70.3, -60, Math.PI / 2, { stripes: [0x2a5a3a, 0xc8b890], goods: [0x4a5a2a, 0x8a3a22] }); c.solid(-71.1, -61.2, -69.5, -58.8, 1.2);
    P.stall(c, -36.2, -66, -Math.PI / 2, { broken: true }); c.solid(-37.0, -67.2, -35.4, -64.8, 1.2);
    P.cart(c, -62.5, -61.5, 2.2); c.solid(-63.6, -62.6, -61.4, -60.4, 1);
    for (let k = 0; k < 4; k++) { const g = new THREE.BoxGeometry(0.8, 0.4, 0.4); g.rotateY(0.15 * k); g.translate(-46 + (k % 2) * 0.8, 0.2 + (k > 1 ? 0.4 : 0), -70.6); c.put('vc', g, 0x8a7440); } c.solid(-46.5, -71, -44.7, -70.2, 0.8);
    P.crate(c, -57.4, -71.6, 0.6, 0.4); P.crate(c, -56.8, -72.1, 0.5, -0.3); P.barrel(c, -56.4, -71.3, 0.9, 0x3a2c1c, 0.0); c.solid(-58, -72.6, -56, -70.8, 1);
    P.post(c, -62, -70, 4.5, 0.06); P.post(c, -45.8, -64.4, 4.5, 0.06); c.solid(-62.1, -70.1, -61.9, -69.9, 4.5); c.solid(-45.9, -64.5, -45.7, -64.3, 4.5);
    P.festoon(c, -62, -70, -71.8, -66, 4.4, 4, 0.45); P.festoon(c, -62, -70, -45.8, -64.4, 4.4, 8, 0.7); P.festoon(c, -45.8, -64.4, -45.0, -52.4, 4.2, 5, 0.5); P.festoon(c, -45.8, -64.4, -45.0, -80.6, 4.4, 8, 0.8);
    P.litter(c, -52, -66, 9, 60, 1); P.litter(c, -62, -72, 5, 20, 2); P.litter(c, -45, -60, 6, 26, 3);
    for (let k = 0; k < 7; k++) SN.drift(2.4 + 2 * hash(k, 3), 0.9, 0.12, -66 + k * 5.6, 0.0, -75 + 14 * hash(k, 5), { ry: hash(k, 7) * 3.14 });
    for (let k = 0; k < 5; k++) P.sack(c, -39 + k * 0.4, -78.7 + (k % 2) * 0.3, [0x6a5a3a, 0x7a6a4a, 0x5a4a30][k % 3]);
    P.barrel(c, -46.5, -78.4, 0.9, 0x4a3420, 0.0); P.barrel(c, -45.6, -78.6); c.solid(-47.2, -79.2, -45.0, -77.8, 1);
    // a toppled stall frame and loose planks (decor only)
    for (let k = 0; k < 5; k++) { const g = new THREE.BoxGeometry(1.6, 0.05, 0.16); g.rotateY(0.6 + k * 0.5); g.translate(-48 + k * 0.5, 0.03 + (k % 2) * 0.04, -68 + k * 0.3); c.put('vc', g, 0x4a3a28); }
    // ---- polish: stall lanterns, string lanterns across the square, ground breakup and clutter (all off the south cover corridor z -56.5..-52)
    const stallLamp = (x, z, ry, lx) => { const cs = Math.cos(ry), sn = Math.sin(ry), wx = x + lx * cs + 0.55 * sn, wz = z - lx * sn + 0.55 * cs; D.hangLantern(c, wx, 1.95, wz, { dx: sn * 0.5, dz: cs * 0.5, pool: 3.0 }); };
    [[-53.2, -78.7, 0], [-43, -78.8, 0], [-70.3, -60, Math.PI / 2]].forEach(([x, z, ry]) => [-0.75, 0.75].forEach(lx => stallLamp(x, z, ry, lx)));
    [[-60, -78.8, 0], [-66, -78.6, 0], [-70.2, -66, Math.PI / 2]].forEach(([x, z, ry]) => stallLamp(x, z, ry, 0.5));
    [-68, -61, -52, -44.5, -38].forEach((x, i) => D.lanternString(c, x, 7.2, -80.9, x + (i % 2 ? 0.8 : -0.8), 7.2, -52.1, { n: 4, sag: 2.3 + 0.2 * (i % 3), bunting: i % 2 === 0 }));
    const KEEP = (x, z) => z > -56.5 || x > -35.2;
    const stallsAll = [[-66, -78.6], [-60, -78.8], [-70.2, -66], [-53.2, -78.7], [-43, -78.8], [-70.3, -60], [-36.2, -66], [-62.5, -61.5]];
    D.groundBreakup(c, { x0: -71.5, x1: -35, z0: -80.5, z1: -56.5, seed: 5, keepOut: KEEP, stalls: stallsAll, walls: [[-71.5, -81, -35, -81, 0, 1], [-72, -80, -72, -57, 1, 0]], ruts: [[-35, -74.5, -62, -64, 0.4], [-35, -58.5, -64, -67, 1.8]], trails: [[-35.5, -77, -50.6, -68.4], [-70, -62, -53.5, -66.2], [-45, -57.5, -66, -76]] });
    D.clutter(c, { x0: -71.5, x1: -35, z0: -80.5, z1: -56.5, seed: 9, keepOut: KEEP });
    // lamps: two lit, one dead
    lampAt(c, -38.2, -66.5, { pool: 7 }); lampAt(c, -67, -75, { pool: 6 }); lampAt(c, -52.6, -53.4, { pool: 6 }); lampAt(c, -60, -68, { lit: false });
    // snow lumps against the facades
    SN.drift(36, 0.3, 0.06, -54, 0.12, -80.98, { ry: 0 }); SN.drift(28, 0.3, 0.06, -71.98, 0.12, -66, { ry: Math.PI / 2 });
    done(c);
  }

  // =========================================================== the alley, north half (z -52..-30)
  {
    const c = mk('alleyN', (x, z) => x < -34.5 && x > -92 && z > -76 && z < -9);
    plane(c, 'ground', -57, -52, -53, -30, 0.0);
    c.box('vc', -55.4, 0.0, -52, -54.6, 0.012, -30, 0x14110e);                          // central channel
    const FW = Frame(c, -57, -30, 1, 0);  facade(c, FW, 22, 13, { brick: 'dkbrick', seed: 21, tone: 0.7, wet: true, doors: [[15, 0x2a1c14, 0]], lit: 0.16, boards: 0.5, spacing: 2.6, chimneys: 2, shops: [[15, 1.9, 10, 0, 0, false]] });
    const FE = Frame(c, -53, -52, -1, 0); facade(c, FE, 22, 12.5, { brick: 'dkbrick', seed: 22, tone: 0.75, wet: true, doors: [[5, 0x1a1a18, 0], [16, 0x2a1c14, 0]], lit: 0.18, boards: 0.4, spacing: 2.6, chimneys: 2, shops: [[16, 1.9, 7, 0, 0, false]] });
    D.facadeDetail(c, FW, 22, 13, { seed: 21, pipes: [7.5], litUpper: 0.26 }); D.facadeDetail(c, FE, 22, 12.5, { seed: 22, pipes: [10.5], litUpper: 0.26 });
    { const [fx, fz] = FE.pt(2.2, 0); D.signBoard(c, FE, 2.2, 2.85, 9); }   // street-name plate at the alley mouth
    c.solid(-90, -52, -57, -29); c.solid(-53, -52, -34.5, -29);
    P.barrel(c, -56.5, -47.6); P.barrel(c, -56.4, -46.6, 0.9, 0x3a2c1c); c.solid(-57, -48.2, -55.9, -46.0, 1);
    P.crate(c, -53.6, -41.2, 0.7, 0.1); P.crate(c, -53.5, -40.4, 0.55, -0.2); P.crate(c, -53.6, -41.1, 0.5, 0.2, 0.63); c.solid(-53.95, -41.65, -53, -40.0, 1.2);
    P.barrel(c, -56.5, -36.7, 0.9, 0x4a3420, 0.0); P.sack(c, -56.0, -35.8); c.solid(-57, -37.3, -55.9, -35.4, 1);
    D.laundry(c, -56.96, -45, -53.04, -45.3, 4.7, 1); D.laundry(c, -56.96, -38.3, -53.04, -37.9, 5.4, 2); D.laundry(c, -56.96, -33.7, -53.04, -33.3, 4.9, 6);
    P.litter(c, -55, -42, 2.2, 22, 4); P.litter(c, -55, -34, 2, 16, 5);
    lampAt(c, -53.55, -43, { pool: 5.5, h: 3.0 });
    SN.drift(22, 0.25, 0.05, -56.97, 0.0, -41, { ry: Math.PI / 2 }); SN.drift(22, 0.25, 0.05, -53.03, 0.0, -41, { ry: -Math.PI / 2 });
    done(c);
  }

  // =========================================================== the alley, south half and the bend east to the road
  {
    const c = mk('alleyS', (x, z) => (x < -36 && z > -60 && z < -3) || (x >= -36 && x < -17 && z > -28 && z < 6));
    plane(c, 'ground', -57, -30, -53, -9, 0.0); plane(c, 'ground', -53, -13, ROAD.w0, -9, 0.0);
    c.box('vc', -55.4, 0.0, -30, -54.6, 0.012, -9, 0x14110e); c.box('vc', -57, 0.0, -11.4, -34.5, 0.012, -10.6, 0x14110e);
    const FW = Frame(c, -57, -9, 1, 0);  facade(c, FW, 21, 13, { brick: 'dkbrick', seed: 23, tone: 0.7, wet: true, doors: [[6, 0x2a1c14, 0]], lit: 0.12, boards: 0.6, spacing: 2.6, chimneys: 2 });
    const FE = Frame(c, -53, -30, -1, 0); facade(c, FE, 17, 12.5, { brick: 'dkbrick', seed: 24, tone: 0.75, wet: true, doors: [[8, 0x1a1a18, 0]], lit: 0.14, boards: 0.5, spacing: 2.6, chimneys: 1 });
    const FB1 = Frame(c, -53, -13, 0, 1); facade(c, FB1, 18.5, 12.5, { brick: 'dkbrick', seed: 25, tone: 0.8, wet: true, doors: [[11, 0x2a1c14, 0]], lit: 0.18, boards: 0.4, spacing: 2.6 });
    const FB2 = Frame(c, -34.5, -9, 0, -1); facade(c, FB2, 22.5, 12.5, { brick: 'dkbrick', seed: 26, tone: 0.75, wet: true, doors: [[16, 0x1a1a18, 0]], lit: 0.2, boards: 0.4, spacing: 2.6 });
    D.facadeDetail(c, FW, 21, 13, { seed: 23, pipes: [10.5, 16.5], litUpper: 0.24 }); D.facadeDetail(c, FE, 17, 12.5, { seed: 24, pipes: [4.6], litUpper: 0.24 }); D.facadeDetail(c, FB1, 18.5, 12.5, { seed: 25, pipes: [7], litUpper: 0.24 }); D.facadeDetail(c, FB2, 22.5, 12.5, { seed: 26, pipes: [9, 20], litUpper: 0.24 });
    { const [lx, lz] = FB1.pt(0.5, 0.55); D.wallLamp(c, FB1, 0.5, 3.0); lamps.push(new THREE.Vector3(lx, 3.1, lz)); }   // the one gas lamp at the bend
    c.solid(-90, -30, -57, -8.4); c.solid(-53, -30, -34.5, -13); c.solid(-57, -9.4, -34.5, -8.4);
    P.barrel(c, -56.5, -25.6); P.crate(c, -56.4, -24.6, 0.6, 0.3); c.solid(-57, -26.2, -55.9, -24.0, 1);
    P.crate(c, -53.6, -21.5, 0.65, 0.2); P.crate(c, -53.5, -20.8, 0.5, 0.1, 0.58); P.barrel(c, -53.6, -19.7, 0.9, 0x3a2c1c); c.solid(-53.95, -22.0, -53, -19.2, 1.2);
    D.laundry(c, -56.96, -28.5, -53.04, -28.2, 4.7, 3); D.laundry(c, -56.96, -17, -53.04, -16.8, 4.4, 4); D.laundry(c, -48, -12.96, -48.2, -9.04, 4.6, 5); D.laundry(c, -41, -12.96, -41.2, -9.04, 5.2, 7);
    P.litter(c, -55, -22, 2.2, 22, 6); P.litter(c, -45, -11, 3, 14, 7); SN.drift(18, 0.25, 0.05, -56.97, 0.0, -20, { ry: Math.PI / 2 }); SN.drift(18, 0.25, 0.05, -53.03, 0.0, -22, { ry: -Math.PI / 2 });
    P.barrel(c, -44.5, -12.55); P.barrel(c, -43.7, -12.5, 0.9, 0x3a2c1c); c.solid(-45.1, -13, -43.1, -12.0, 1);
    P.crate(c, -38.5, -9.6, 0.6, 0.2); P.sack(c, -37.8, -9.6); c.solid(-39.0, -10.2, -37.4, -9.0, 1);
    lampAt(c, -56.5, -19.5, { pool: 5.5, h: 3.0 }); lampAt(c, -45, -12.6, { pool: 6, h: 3.0 }); lampAt(c, -36.3, -9.6, { pool: 6, h: 3.0 });
    done(c);
  }

  // =========================================================== main road, z -57..-33
  {
    const c = mk('road1', (x, z) => z < 12 && z > -105 && x > -66 && x < -9);
    roadStrip(c, -57, -33); viaduct(c, -57, -33);
    const FE = Frame(c, -34.5, -33, 1, 0); facade(c, FE, 19, 12, { brick: 'brick', seed: 31, tone: 0.8, doors: [[7, 0x1c2a22, 0], [14.5, 0x3a1416, 1]], lit: 0.25, boards: 0.25, chimneys: 2, spacing: 2.6, shops: [[7, 3.0, 2, 0x7a2a22, 0xc8b890], [14.5, 3.0, 11, 0x2a4a2a, 0xc8c0a0], [2.5, 2.6, 8, 0x8a6a2a, 0xd8c8a0, false]] });
    c.solid(-53, -52, -34.5, -33);
    lampAt(c, -33.6, -53.4, { pool: 7 }); lampAt(c, -25.4, -44, { pool: 7 }); P.trough(c, -33.3, -56.2, Math.PI / 2); c.solid(-33.8, -57.4, -32.8, -55.0, 0.9);
    P.festoon(c, -34.3, -41, -25.4, -41.5, 5.2, 6, 0.9);
    P.crate(c, -23.4, -52, 0.6, 0.2); P.crate(c, -23.1, -51.3, 0.5, -0.1); c.solid(-23.8, -52.4, -22.7, -50.8, 1);
    SN.drift(19, 0.3, 0.06, -34.45, 0.12, -42.5, { ry: Math.PI / 2 });
    dray(c);
    done(c);
  }

  // =========================================================== main road, z -33..-9 (alley mouth)
  {
    const c = mk('road2', (x, z) => z < 40 && z > -62 && x > -62 && x < -9);
    roadStrip(c, -33, -9); viaduct(c, -33, -10.3);
    const FE = Frame(c, -34.5, -13, 1, 0); facade(c, FE, 20, 12, { brick: 'brick', seed: 32, tone: 0.85, doors: [[6.5, 0x2a1c14, 0], [13.5, 0x1a1a18, 0]], lit: 0.28, boards: 0.2, chimneys: 2, spacing: 2.6, shops: [[6.5, 3.0, 6, 0x20405a, 0xc8c0a0], [13.5, 3.0, 4, 0x4a2a3a, 0xb8a888], [19, 2.4, 3, 0x2a5a3a, 0xc8c0a0, false]] });
    c.solid(-53, -33, -34.5, -13);
    lampAt(c, -33.6, -28, { pool: 7 }); lampAt(c, -25.4, -17, { pool: 7 }); lampAt(c, -25.4, -9.5, { pool: 6, lit: false });
    P.signPost(c, -33.1, -13.4, 12, Math.PI, 0.9, 0.24, 2.6); c.solid(-33.2, -13.5, -33.0, -13.3, 3);
    P.pillarBox(c, -33.7, -7.4); c.solid(-34.1, -7.9, -33.3, -6.9, 1.7);
    P.barrel(c, -22.4, -22); P.crate(c, -22.3, -21.2, 0.55, 0.2); c.solid(-22.8, -22.5, -21.7, -20.8, 1);
    SN.drift(20, 0.3, 0.06, -34.45, 0.12, -23, { ry: Math.PI / 2 });
    done(c);
  }

  // =========================================================== main road, z -9..26: house 2, the south wall, the cab rank
  const house = {};
  {
    const c = mk('road3', (x, z) => z > -40 && x > -62 && x < -9);
    roadStrip(c, -9, 25); viaduct(c, 5.7, 25);
    // house 2: x -46.5..-34.5, z -8.5..13.5, facing the road. Door at z = 4.0 (u = 13.5 - 4.0 = 9.5)
    const FH = Frame(c, -34.5, 13.5, 1, 0);
    facade(c, FH, 22, 10.6, { brick: 'brick', seed: 41, tone: 1.0, fh: 3.4, doors: [[9.5, 0x1d2a22, 1]], doorW: 1.1, spacing: 2.8, litFn: (f, i) => (f === 1 && (i === 1 || i === 5)) || (f === 0 && i === 2), wreaths: [[9.5, 1.95]], chimneys: 3, driftY: 0.12 });
    signAt(FH, 9.5, 2.78, 1.2, 0.3, 14, { d: 0.1 });
    const [px, pz] = FH.pt(9.5 + 1.2, 0.1);
    house.plate = textMesh(c.group, signTexture(['No. 9'], 128, 64, '#8a6a2a', '#2a1c08'), 0.34, 0.17, px + 0.02, 1.45, pz, Math.PI / 2);
    const [wx, wz] = FH.pt(9.5, 0.1); house.door = { x: wx, z: wz };
    c.solid(-46.5, -8.5, -34.5, 13.5);
    // south block closing the west side, the end wall closing the road
    const ce = mk('roadEnd', (x, z) => z > -16 && x > -62 && x < -9);
    const FSB = Frame(ce, -34.5, 25, 1, 0); facade(ce, FSB, 11.5, 11, { brick: 'brick', seed: 42, tone: 0.85, doors: [[5.5, 0x2a1c14, 0]], lit: 0.3, boards: 0.2, chimneys: 2, shops: [[5.5, 3.0, 9, 0x20405a, 0xc8c0a0]] });
    ce.solid(-46.5, 13.5, -34.5, 26);
    const FEND = Frame(ce, -21.3, 25, 0, -1); facade(ce, FEND, 13.2, 11, { brick: 'dkbrick', seed: 43, tone: 0.8, doors: [[6.6, 0x1a1a18, 0]], lit: 0.2, boards: 0.3 });
    ce.solid(-35, 25, -16.8, 29); ce.solid(-21.4, 10, -16.8, 29);
    done(ce);
    // cab rank on the east side of the carriageway
    for (const [cz, hx] of [[16.6, 0], [11.0, 0.15]]) { cab(c, -26.7 + hx, cz); c.solid(-27.9, cz - 3.6, -25.5, cz + 1.6, 1.8); }
    P.post(c, -25.3, 13.5, 1.0, 0.06); c.solid(-25.5, 13.3, -25.1, 13.7, 1);
    P.signPost(c, -25.3, 8.6, 13, Math.PI, 0.9, 0.24, 2.4); c.solid(-25.4, 8.5, -25.2, 8.7, 3);
    P.trough(c, -27.0, 22.4, 0); c.solid(-28.1, 21.9, -25.9, 22.9, 0.9);
    P.litter(c, -27, 14, 3, 16, 9);
    // cabbies' shelter against the viaduct
    c.box('vc', -23.4, 0, 14.2, -21.5, 2.6, 17.2, 0x1e3426); c.box('vc', -23.6, 2.6, 14.0, -21.3, 2.78, 17.4, 0x14181a); c.box('lampG', -23.45, 1.0, 15.0, -23.38, 1.7, 16.3, 0);
    c.solid(-23.6, 14.0, -21.3, 17.4, 2.8);
    SN.slab(1.9, 3.4, -22.45, 2.82, 15.7, { pad: true, h: 0.03 });
    lampAt(c, -33.6, 0.5, { pool: 7 }); lampAt(c, -25.4, 7.5, { pool: 7 }); lampAt(c, -33.6, 17, { pool: 7 }); lampAt(c, -25.4, 21.5, { pool: 7 });
    SN.drift(22, 0.3, 0.06, -34.45, 0.12, 2.5, { ry: Math.PI / 2 });
    done(c);
  }
  // house 2's front door: an interaction box (the action is filtered as a street action in main.js)
  { const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.3, 1.1), new THREE.MeshBasicMaterial({ visible: false })); m.position.set(house.door.x + 0.15, 1.15, house.door.z); m.userData = { action: 'house2', label: '9番地の玄関' }; m.updateMatrixWorld(true); scene.add(m); interact.push(m); extras.push(m); }

  colliders.push({ x0: -21.4, x1: -16.8, z0: -82, z1: -14, y0: 0, y1: 20 }, { x0: -21.4, x1: -16.8, z0: 10, z1: 30, y0: 0, y1: 20 });
  const skyline = D.skyline(scene);
  return { chunks, lamps, houseDoor: house.door, extras, mats: M, skyline };
}

// a hansom cab with a horse, standing along z (horse towards -z)
function cab(c, x, z) {
  const bx = (x0, x1, y0, y1, z0, z1, hex) => c.box('vc', x + x0, y0, z + z0, x + x1, y1, z + z1, hex);
  bx(-0.55, 0.55, 0.75, 1.75, -0.7, 0.7, 0x14120f); bx(-0.6, 0.6, 1.75, 1.85, -0.8, 0.8, 0x0e0d0c); bx(-0.45, 0.45, 1.0, 1.55, -0.74, -0.7, 0x2a2a20);
  bx(-0.5, 0.5, 1.6, 2.2, 0.9, 1.1, 0x1a1815); bx(-0.3, 0.3, 2.2, 2.3, 0.82, 1.18, 0x0e0d0c);
  for (const s of [-1, 1]) { const g = new THREE.CylinderGeometry(0.75, 0.75, 0.06, 12); g.rotateZ(Math.PI / 2); g.translate(x + s * 0.86, 0.75, z + 0.1); c.put('vc', g, 0x1c1a16); }
  bx(-0.5, -0.45, 0.65, 0.7, -2.7, -0.5, 0x2a2018); bx(0.45, 0.5, 0.65, 0.7, -2.7, -0.5, 0x2a2018);
  // horse
  bx(-0.28, 0.28, 1.0, 1.75, -3.7, -2.4, 0x3a2a1c); bx(-0.15, 0.15, 1.5, 2.3, -3.95, -3.5, 0x3a2a1c); bx(-0.13, 0.13, 2.0, 2.28, -4.5, -3.8, 0x34261a);
  for (const [sx, sz] of [[-0.18, -2.6], [0.18, -2.6], [-0.18, -3.5], [0.18, -3.5]]) bx(sx - 0.05, sx + 0.05, 0, 1.05, sz - 0.05, sz + 0.05, 0x2a1e14);
  bx(-0.1, 0.1, 1.7, 1.78, -2.4, -2.0, 0x1a1410);
}

// the overturned brewer's dray: it lies on its right side across the whole road (x -34.5..-21.3), the deck is a wall facing north, the upper wheels turn in the air,
// casks are piled against the west wall and the viaduct and spilled in front. One continuous collider (no gap, 3 m high); everything is 'vc' (no new draw call).
function dray(c) {
  const Z = DRAY.z, XC = -28.9, TILT = 0.05, A = Math.PI / 2;
  const M = new THREE.Matrix4().makeTranslation(XC, 0, Z).multiply(new THREE.Matrix4().makeRotationY(TILT));
  const put = (g, hex) => { g.applyMatrix4(M); c.put('vc', g, hex); };
  const bx = (x0, x1, y0, y1, z0, z1, hex) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); put(g, hex); };
  const WOOD = [0x5a4630, 0x4e3c28, 0x66503a, 0x4a3826, 0x5a4632, 0x6a5238];
  // deck boards (now vertical wall, north face), a broken gap, cross bearers behind, iron straps, top and bottom rails
  for (let r = 0; r < 8; r++) {
    const y0 = 0.12 + r * 0.228, y1 = y0 + 0.205, j = (k) => (hash(r, k) - 0.5) * 0.16, jz = (hash(r, 9) - 0.5) * 0.05;
    const segs = (r === 5 || r === 6) ? [[-2.3 + j(1), 0.8 + 0.2 * hash(r, 2)], [1.7 + 0.15 * hash(r, 3), 2.3 + j(4)]] : [[-2.3 + j(1), 2.3 + j(4)]];
    segs.forEach(([a, b]) => bx(a, b, y0, y1, -0.1 + jz, 0.02, WOOD[(r * 2 + (a > 0 ? 1 : 0)) % WOOD.length]));
  }
  [-2.15, -1.05, 0.1, 1.2, 2.15].forEach(u => bx(u - 0.07, u + 0.07, 0.08, 1.95, 0.02, 0.16, 0x2e2218));
  [-1.7, 0.6].forEach(u => bx(u - 0.03, u + 0.03, 0.1, 1.94, -0.115, -0.1, 0x1a1a1c));
  bx(-2.35, 2.35, 1.92, 2.02, -0.17, 0.17, 0x3a2c1c); bx(-2.35, 2.35, 0.0, 0.12, -0.17, 0.17, 0x3a2c1c);
  // stakes (the old uprights) and a coil of rope
  [[-2.2, 2.55], [0.1, 2.4], [2.15, 2.1]].forEach(([u, t]) => bx(u - 0.04, u + 0.04, 2.0, t, -0.04, 0.04, 0x4a3826));
  { const g = new THREE.TorusGeometry(0.16, 0.025, 4, 10); g.rotateX(A); g.translate(0.1, 2.06, 0.16); put(g, 0x8a7a5a); }
  // the two upper wheels, spokes and iron tyres; the front one has lost two spokes
  const wheel = (lx, R, miss) => {
    const y = 2.12, tyre = new THREE.TorusGeometry(R, 0.035, 5, 22); tyre.rotateX(A); tyre.translate(lx, y, 0); put(tyre, 0x1c1a18);
    const fel = new THREE.TorusGeometry(R - 0.07, 0.05, 5, 22); fel.rotateX(A); fel.translate(lx, y, 0); put(fel, 0x5a4630);
    const hub = new THREE.CylinderGeometry(0.1, 0.1, 0.24, 8); hub.translate(lx, y, 0); put(hub, 0x201a14);
    bx(lx - 0.045, lx + 0.045, 1.95, 2.1, -0.045, 0.045, 0x1a1a1c);
    for (let k = 0; k < 12; k++) { if (miss && (k === 3 || k === 4)) continue; const L = R - 0.14, g = new THREE.BoxGeometry(L, 0.05, 0.045); g.translate(0.1 + L / 2, 0, 0); g.rotateY(k * Math.PI / 6 + 0.1); g.translate(lx, y, 0); put(g, 0x6a5030); }
  };
  wheel(-1.3, 0.66, false); wheel(1.35, 0.5, true);
  // shafts: one leans on the deck, one snapped and lying in front
  const pole = (a, b, r, hex) => {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), d = vb.clone().sub(va), L = d.length();
    const g = new THREE.CylinderGeometry(r, r * 1.15, L, 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    const m = va.clone().add(vb).multiplyScalar(0.5); g.translate(m.x, m.y, m.z); put(g, hex);
  };
  pole([1.7, 0.06, -2.1], [0.8, 1.9, -0.18], 0.045, 0x5a4630); pole([-0.4, 0.06, -1.5], [-1.9, 0.06, -2.3], 0.045, 0x5a4630); pole([-2.0, 0.05, -2.45], [-2.45, 0.05, -2.7], 0.035, 0x6a5238);
  bx(-0.1, 0.4, 0.04, 0.09, -1.6, -1.4, 0x1a1a1c);   // a swingletree bar on the ground
  // --- casks: a lying cask with caps and hoops, built upright then laid along an axis ---
  const CK = [0x4a3420, 0x5a4028, 0x3a2c1c, 0x6a4a2c, 0x54381f, 0x45301c];
  const cask = (x, y, z, ry, hex, tilt = 0) => {
    const h = 0.95, prof = []; for (let i = 0; i <= 5; i++) { const t = i / 5; prof.push(new THREE.Vector2(0.34 + 0.07 * Math.sin(t * Math.PI), (t - 0.5) * h)); }
    const mat = new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(new THREE.Matrix4().makeRotationX(tilt)).multiply(new THREE.Matrix4().makeRotationZ(A));
    const add = (g, col) => { g.applyMatrix4(mat); c.put('vc', g, col); };
    add(new THREE.LatheGeometry(prof, 10), hex);
    for (const s of [-1, 1]) { const cap = new THREE.CircleGeometry(0.335, 10); cap.rotateX(s * -A); cap.translate(0, s * (h / 2 - 0.02), 0); add(cap, 0x6a5238); }
    [-0.4, -0.27, 0.27, 0.4].forEach(t => { const r = 0.34 + 0.07 * Math.sin((t / h + 0.5) * Math.PI) + 0.012, g = new THREE.TorusGeometry(r, 0.018, 3, 10); g.rotateX(A); g.translate(0, t, 0); add(g, 0x5a564e); });
  };
  const pile = (xa, xb, n, rows) => {
    const sp = (xb - xa - 0.8) / (n - 1);
    for (let r = 0; r < rows; r++) for (let i = 0; i < n - r; i++) {
      const k = r * 7 + i + n, x = xa + 0.4 + sp * (i + r * 0.5), y = 0.41 + r * 0.69 + 0.01 * hash(k, 1);
      cask(x, y, Z + (hash(k, 2) - 0.5) * 0.14, A + (hash(k, 3) - 0.5) * 0.22, CK[(k * 3) % CK.length]);
    }
  };
  pile(-34.5, -31.1, 4, 3); pile(-26.55, -21.35, 6, 3);
  // spilled casks and a smashed one on the ground in front, straw, ale
  cask(-31.4, 0.4, Z - 1.45, 0.5, CK[1]); cask(-28.6, 0.4, Z - 2.2, 1.9, CK[3]); cask(-25.9, 0.42, Z - 1.3, -0.4, CK[4], 0.04); cask(-23.3, 0.4, Z - 1.5, 0.15, CK[0]);
  { const g = new THREE.CylinderGeometry(0.34, 0.34, 0.9, 10, 1, true); g.translate(-26.6, 0.45, Z - 2.5); c.put('vc', g, 0x3a2c1c); }   // an upright one with the head stove in
  for (let k = 0; k < 9; k++) { const g = new THREE.BoxGeometry(0.07, 0.025, 0.65); g.rotateY(hash(k, 4) * 6.28); g.translate(-29.6 + (hash(k, 5) - 0.5) * 1.8, 0.03 + 0.03 * (k % 2), Z - 2.0 + (hash(k, 6) - 0.5) * 1.4); c.put('vc', g, 0x5a4630); }
  for (const [x, z, r] of [[-30.2, Z - 1.9, 0.5], [-24.6, Z - 1.7, 0.4]]) { const g = new THREE.TorusGeometry(r, 0.018, 3, 12); g.rotateX(A); g.translate(x, 0.025, z); c.put('vc', g, 0x15130f); }
  for (const [x, z, rx, rz] of [[-29.4, Z - 2.0, 1.5, 0.9], [-24.9, Z - 2.1, 1.0, 0.7], [-33.2, Z - 1.1, 0.9, 0.5]]) { const g = new THREE.CircleGeometry(1, 14); g.rotateX(-A); g.scale(rx, 1, rz); g.translate(x, 0.014, z); c.put('vc', g, 0x0e131a); }   // spilled ale
  const STRAW = [0x8a8040, 0x7a7038, 0x9a8a48];
  for (const [x, z, s] of [[-32.4, Z - 1.0, 1], [-27.0, Z - 1.2, 0.8], [-22.8, Z - 1.1, 1], [-30.0, Z + 1.1, 0.9], [-24.0, Z + 1.0, 1]]) { const g = new THREE.SphereGeometry(0.55 * s, 7, 4); g.scale(1.1, 0.22, 0.75); g.translate(x, 0.05, z); c.put('vc', g, STRAW[0]); }
  for (let k = 0; k < 40; k++) { const g = new THREE.BoxGeometry(0.35 + 0.3 * hash(k, 11), 0.012, 0.025); g.rotateY(hash(k, 12) * 6.28); g.translate(-34 + 12.6 * hash(k, 13), 0.03 + 0.04 * hash(k, 15), Z - 2.8 + 4.2 * hash(k, 14)); c.put('vc', g, STRAW[k % 3]); }
  {   // a fallen gas lantern still burning: warm glass on its side, a cage, a pool on the road and a small halo (no light is added)
    const lx = -27.3, lz = Z - 1.15;
    const gl = new THREE.BoxGeometry(0.3, 0.2, 0.2); gl.rotateZ(0.5); gl.rotateY(0.7); gl.translate(lx, 0.14, lz); c.put('lampG', gl, 0xffcf86);
    const cg = new THREE.BoxGeometry(0.34, 0.05, 0.24); cg.rotateZ(0.5); cg.rotateY(0.7); cg.translate(lx - 0.1, 0.09, lz + 0.06); c.put('vc', cg, 0x101012);
    const pool = new THREE.PlaneGeometry(4.2, 4.2); pool.rotateX(-A); pool.translate(lx, 0.04, lz); c.put('add', pool);
    c.halo2(lx, 0.3, lz); c.halo2(lx + 0.02, 0.2, lz);
  }
  c.colliders.push({ x0: DRAY.x0 - 0.3, x1: DRAY.x1 + 0.1, z0: Z - 0.55, z1: Z + 0.55, y0: 0, y1: 3 });   // the whole road, wall to wall
  for (const [x, z, r] of [[-31.4, Z - 1.45, 0.45], [-28.6, Z - 2.2, 0.45], [-25.9, Z - 1.3, 0.45], [-23.3, Z - 1.5, 0.45]]) c.colliders.push({ x0: x - r, x1: x + r, z0: z - r, z1: z + r, y0: 0, y1: 0.9 });
}
