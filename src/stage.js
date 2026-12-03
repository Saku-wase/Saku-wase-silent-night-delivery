// Stage A layout: the night walk from the station back door (x -30, z -79) to the lane through the railway arch.
// World metres, x east, z south. Zones: station + market ruin (north west), the narrow alley, the main road (Commercial St.), house 2.
import * as THREE from 'three';
import { Chunk, Frame, makeMats, facade, windowAt, doorAt, wreathAt, signTexture, P, hash } from './stagekit.js';
import * as SN from './snow.js';

export const TUT_START = { x: -30, z: -79, yaw: 3 * Math.PI / 4 };           // under the station canopy, looking south-west
export const ROAD = { w0: -34.5, w1: -32.4, e0: -25.6, e1: -21.3, z0: -81, z1: 25, cx: -29 };
export const BARROW = { x: -40, z: -72, hx: 0.75, hz: 0.5, h: 1.2 };         // tutorial prop (moved here from the lane)
export const BARREL = { x: -56.0, z: -30.5, r: 0.52 };                        // alley hide spot
export const MARKET_COVERS = [                                                 // low cover for the crouching test (box + height), matched by the props built below
  { id: 'stallA', x0: -42.7, x1: -40.3, z0: -62.4, z1: -61.6, h: 1.05 },
  { id: 'stallB', x0: -59.7, x1: -57.3, z0: -65.4, z1: -64.6, h: 1.05 },
  { id: 'cartC', x0: -54.2, x1: -51.5, z0: -60.9, z1: -60.1, h: 0.85 },
  { id: 'cratesD', x0: -50.3, x1: -48.7, z0: -54.2, z1: -52.6, h: 1.3 },
];
export const MOUTH = { x: -33.4, z: -11 };                                     // where the alley opens on the main road
export const WATCH = { x: -29, z: 6 };                                         // the second constable
export const ARCH_X = -21.2;                                                   // reaching this x (|z+2.3| < 2.3) = through into the lane
export const HOUSE2 = { x: -34.5, door: { x: -34.5, z: 4.0 }, num: 9 };
export const ALLEY_X = -55;                                                    // centre line of the alley (constable patrol x)

const zsegs = (za, zb, cuts) => { const out = []; let cur = za; [...cuts].sort((a, b) => a[0] - b[0]).forEach(([a, b]) => { if (a > cur) out.push([cur, Math.min(a, zb)]); cur = Math.max(cur, b); }); if (cur < zb) out.push([cur, zb]); return out.filter(([a, b]) => b - a > 0.01); };

export function buildStage(scene, colliders, interact) {
  const M = makeMats();
  const chunks = [], lamps = [], extras = [];
  const mk = (name, vis) => { const c = new Chunk(name, vis, M); chunks.push(c); return c; };
  const done = (c) => { c.flush(scene); c.colliders.forEach(k => colliders.push(k)); return c; };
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
  }
  // ---- the viaduct's west face between z0 and z1: soot-black brick, blind arches, girders on top ----
  function viaduct(c, z0, z1) {
    const x = -21.3, H = 9.0, key = 'dkbrick';
    c.box(key, x, 0, z0, x + 4.4, H, z1, 0, { tone: 0.8 });
    const F = Frame(c, x, z0, -1, 0);                                   // faces west, u runs south
    c.box('vc', x - 0.2, 8.84, z0, x + 4.6, 9.76, z1, 0x17171a);
    F.box('stone', 0, z1 - z0, H - 0.5, H - 0.3, 0, 0.14, 0);
    for (let k = Math.floor((z0 + 81) / 6); k * 6 - 81 < z1; k++) {
      const a = k * 6 - 81 + 1.0, b = k * 6 - 81 + 5.0;                  // arch opening [a,b]; piers in between
      if (a < z0 + 0.3 || b > z1 - 0.3) continue;
      const u0 = a - z0, u1 = b - z0, uc = (u0 + u1) / 2, R = (u1 - u0) / 2;
      const arch = (r, d, hex, key2) => { const s = new THREE.Shape(); s.moveTo(-r, 0); s.lineTo(-r, 3.4); s.absarc(0, 3.4, r, Math.PI, 0, true); s.lineTo(r, 0); s.lineTo(-r, 0); const g = new THREE.ShapeGeometry(s, 10); g.rotateY(Math.atan2(F.nx, F.nz)); const [px, pz] = F.pt(uc, d); g.translate(px, 0, pz); c.put(key2, g, hex); };
      arch(R + 0.28, 0.02, 0x8a8070, 'vc'); arch(R, 0.05, 0x14100c, 'vc');
      F.box('vc', u0 + 0.2, u1 - 0.2, 0, 0.5, 0.05, 0.09, 0x1c1814);
    }
    for (let z = z0 + 1.5; z < z1 - 0.6; z += 3) F.box('vc', z - z0 - 0.04, z - z0 + 0.04, 8.2, 8.84, 0, 0.1, 0x2a2a2c);
  }
  // tutorial-prop positions the facades must leave free are handled by layout; here are the lamps / props of each zone
  const AX = ALLEY_X;

  // =========================================================== station + start (north end of the road)
  {
    const c = mk('stn', (x, z) => z < -34);
    const F = Frame(c, -36, -81, 0, 1);                                  // faces south, u runs east (x = -36 + u)
    facade(c, F, 30, 11, { brick: 'brick', fh: 5.2, seed: 3, spacing: 3, skip: () => true, chimneys: 2, tone: 0.95 });
    [13.2, 17, 20.8, 24.6, 28.2].forEach((u, i) => windowAt(F, u, 1.0, 1.3, 3.4, i % 2 === 0));
    for (let u = 1.5; u < 29; u += 3) windowAt(F, u, 6.2, 1.0, 2.2, hash(u, 5) < 0.3);
    // the lit back door under the glazed canopy
    doorAt(F, 6, 1.9, 0x3a2418, { lit: true, h: 2.8 });
    F.quad('lampG', 5.15, 0.3, 1.7, 2.45, 0.07); F.box('vc', 5.95, 6.05, 0.3, 2.75, 0.07, 0.1, 0x1a1410); F.box('vc', 5.15, 6.85, 1.45, 1.52, 0.07, 0.1, 0x1a1410);
    F.quad('add', 2.4, 0.3, 7.2, 4.8, 0.1);
    [2.2, 9.8].forEach(u => { F.cyl('vc', u, 0, 3.75, 3.1, 0.07, 0.07, 0x14181a, 8); c.colliders.push({ x0: -36 + u - 0.12, x1: -36 + u + 0.12, z0: -81 + 3.1 - 0.12, z1: -81 + 3.1 + 0.12, y0: 0, y1: 4 }); });
    F.box('vc', 1.9, 10.1, 3.4, 3.66, 3.1, 3.2, 0x1a1e20);
    for (let u = 2.2; u <= 9.9; u += 0.8) F.box('vc', u - 0.02, u + 0.02, 3.62, 3.7, 0, 3.2, 0x16181a);
    const gr = new THREE.PlaneGeometry(7.9, 3.3); gr.rotateX(-Math.PI / 2); gr.rotateX(0.1); gr.translate(-30, 3.72, -79.35); c.put('glassRoof', gr);
    c.box('lampG', -30.12, 2.75, -78.62, -29.88, 3.15, -78.38, 0); c.halo(-30, 3.0, -78.5);
    const pg = new THREE.PlaneGeometry(10, 8); pg.rotateX(-Math.PI / 2); pg.translate(-29.5, 0.135, -77.2); c.put('add', pg);
    const sg = signTexture(['STAFF  ENTRANCE', 'Whitechapel Station', 'Goods & Parcels'].slice(0, 2), 320, 96, '#0f1a22', '#e2d6a8');
    textMesh(c.group, sg, 2.6, 0.78, -30, 4.35, -80.9, 0);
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
    const cobbleBreak = [[-64, -72, -56, -68.5], [-46, -62, -39, -57]];
    cobbleBreak.forEach(([x0, z0, x1, z1]) => c.box('flags', x0, 0, z0, x1, 0.02, z1));
    // ring of buildings
    const FN = Frame(c, -72, -81, 0, 1);  facade(c, FN, 36, 12.5, { brick: 'dkbrick', seed: 11, tone: 0.9, doors: [[8, 0x1a1a18, 0], [24, 0x2a1c14, 1]], lit: 0.18, boards: 0.5, chimneys: 3, driftY: 0 });
    const FW = Frame(c, -72, -52, 1, 0);  facade(c, FW, 29, 13, { brick: 'dkbrick', seed: 12, tone: 0.8, doors: [[6, 0x1a1a18, 0], [19, 0x1c2a22, 0]], lit: 0.15, boards: 0.6, chimneys: 3 });
    const FS1 = Frame(c, -57, -52, 0, -1); facade(c, FS1, 15, 12, { brick: 'dkbrick', seed: 13, tone: 0.85, doors: [[4.5, 0x2a1c14, 0]], lit: 0.2, boards: 0.4, chimneys: 2 });
    const FS2 = Frame(c, -34.5, -52, 0, -1); facade(c, FS2, 18.5, 12, { brick: 'brick', seed: 14, tone: 0.8, doors: [[5, 0x1a1a18, 0], [13, 0x3a1416, 1]], lit: 0.16, boards: 0.5, chimneys: 2 });
    c.solid(-90, -97, -34.5, -81.0); c.solid(-90, -81, -72, -52.0); c.solid(-90, -52, -57, -50); c.solid(-53, -52, -34.5, -50);
    // props: perimeter ruin
    P.stall(c, -66, -78.6, 0, { broken: true }); P.stall(c, -60, -78.8, 0, { cloth: 0x3a4a3a }); P.stall(c, -70.2, -66, Math.PI / 2, { broken: true });
    c.solid(-67.2, -79.3, -64.8, -77.8, 1.2); c.solid(-61.2, -79.5, -58.8, -78.0, 1.2); c.solid(-71, -67.2, -69.4, -64.8, 1.2);
    P.stall(c, -41, -62, 0, { cloth: 0x6a3a2a });                      // cover A
    P.stall(c, -58.5, -65, 0, { broken: true });                        // cover B
    P.cart(c, -53.5, -60.5, 0);                                         // cover C
    for (let k = 0; k < 3; k++) P.crate(c, -50 + (k % 2) * 0.55, -53.9 + (k === 2 ? 0.25 : 0), 0.6, k * 0.3, k === 2 ? 0.55 : 0);   // cover D
    MARKET_COVERS.forEach(v => c.colliders.push({ x0: v.x0, x1: v.x1, z0: v.z0, z1: v.z1, y0: 0, y1: v.h }));
    P.cart(c, -68, -57, 0.5); c.solid(-69, -58.2, -66.2, -55.8, 1);
    P.crate(c, -70.3, -73, 0.7, 0.2); P.crate(c, -70.2, -72.2, 0.55, 0.5); P.crate(c, -70.2, -73.1, 0.5, 0.1, 0.65); c.solid(-70.9, -73.7, -69.6, -71.9, 1.2);
    P.crate(c, -36.4, -57.6, 0.65, 0.3); P.crate(c, -36.9, -56.8, 0.5, -0.2); P.barrel(c, -36.0, -56.2); c.solid(-37.4, -58.0, -35.4, -55.8, 1.2);
    P.barrel(c, -69.6, -77.5); P.barrel(c, -68.9, -77.0, 0.9, 0x3a2c1c); P.sack(c, -68.4, -77.9); c.solid(-70.3, -78.2, -68.4, -76.4, 1);
    P.brazier(c, -52, -67);
    c.solid(-52.4, -67.4, -51.6, -66.6, 1);
    for (let k = 0; k < 5; k++) P.sack(c, -39 + k * 0.4, -78.7 + (k % 2) * 0.3, [0x6a5a3a, 0x7a6a4a, 0x5a4a30][k % 3]);
    P.barrel(c, -46.5, -78.4, 0.9, 0x4a3420, 0.0); P.barrel(c, -45.6, -78.6); c.solid(-47.2, -79.2, -45.0, -77.8, 1);
    // a toppled stall frame and loose planks (decor only)
    for (let k = 0; k < 5; k++) { const g = new THREE.BoxGeometry(1.6, 0.05, 0.16); g.rotateY(0.6 + k * 0.5); g.translate(-48 + k * 0.5, 0.03 + (k % 2) * 0.04, -68 + k * 0.3); c.put('vc', g, 0x4a3a28); }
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
    const FW = Frame(c, -57, -30, 1, 0);  facade(c, FW, 22, 13, { brick: 'dkbrick', seed: 21, tone: 0.7, wet: true, doors: [[15, 0x2a1c14, 0]], lit: 0.12, boards: 0.6, spacing: 2.6, chimneys: 2 });
    const FE = Frame(c, -53, -52, -1, 0); facade(c, FE, 22, 12.5, { brick: 'dkbrick', seed: 22, tone: 0.75, wet: true, doors: [[5, 0x1a1a18, 0], [16, 0x2a1c14, 0]], lit: 0.14, boards: 0.5, spacing: 2.6, chimneys: 2 });
    c.solid(-90, -52, -57, -29); c.solid(-53, -52, -34.5, -29);
    P.barrel(c, -56.5, -47.6); P.barrel(c, -56.4, -46.6, 0.9, 0x3a2c1c); c.solid(-57, -48.2, -55.9, -46.0, 1);
    P.crate(c, -53.6, -41.2, 0.7, 0.1); P.crate(c, -53.5, -40.4, 0.55, -0.2); P.crate(c, -53.6, -41.1, 0.5, 0.2, 0.63); c.solid(-53.95, -41.65, -53, -40.0, 1.2);
    P.barrel(c, -56.5, -36.7, 0.9, 0x4a3420, 0.0); P.sack(c, -56.0, -35.8); c.solid(-57, -37.3, -55.9, -35.4, 1);
    P.washing(c, -57, -45, -53, -45.4, 5.4, 1); P.washing(c, -57, -38, -53, -37.7, 6.4, 2);
    lampAt(c, -53.55, -43, { pool: 5.5, h: 3.0 });
    SN.drift(22, 0.25, 0.05, -56.97, 0.0, -41, { ry: Math.PI / 2 });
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
    c.solid(-90, -30, -57, -8.4); c.solid(-53, -30, -34.5, -13); c.solid(-57, -9.4, -34.5, -8.4);
    P.barrel(c, -56.5, -25.6); P.crate(c, -56.4, -24.6, 0.6, 0.3); c.solid(-57, -26.2, -55.9, -24.0, 1);
    P.crate(c, -53.6, -21.5, 0.65, 0.2); P.crate(c, -53.5, -20.8, 0.5, 0.1, 0.58); P.barrel(c, -53.6, -19.7, 0.9, 0x3a2c1c); c.solid(-53.95, -22.0, -53, -19.2, 1.2);
    P.washing(c, -57, -28.5, -53, -28.2, 6.0, 3); P.washing(c, -57, -17, -53, -16.8, 5.2, 4); P.washing(c, -48, -13, -48.2, -9, 5.0, 5);
    P.barrel(c, -44.5, -12.55); P.barrel(c, -43.7, -12.5, 0.9, 0x3a2c1c); c.solid(-45.1, -13, -43.1, -12.0, 1);
    P.crate(c, -38.5, -9.6, 0.6, 0.2); P.sack(c, -37.8, -9.6); c.solid(-39.0, -10.2, -37.4, -9.0, 1);
    lampAt(c, -56.5, -19.5, { pool: 5.5, h: 3.0 }); lampAt(c, -45, -12.6, { pool: 6, h: 3.0 }); lampAt(c, -36.3, -9.6, { pool: 6, h: 3.0 });
    done(c);
  }

  // =========================================================== main road, z -57..-33
  {
    const c = mk('road1', (x, z) => z < 12 && z > -105 && x > -66 && x < -9);
    roadStrip(c, -57, -33); viaduct(c, -57, -33);
    const FE = Frame(c, -34.5, -33, 1, 0); facade(c, FE, 19, 12, { brick: 'brick', seed: 31, tone: 0.8, doors: [[7, 0x1c2a22, 0], [14.5, 0x3a1416, 1]], lit: 0.2, boards: 0.3, chimneys: 2, spacing: 2.6 });
    c.solid(-53, -52, -34.5, -33);
    lampAt(c, -33.6, -50, { pool: 7 }); lampAt(c, -25.4, -44, { pool: 7 });
    P.crate(c, -23.4, -52, 0.6, 0.2); P.crate(c, -23.1, -51.3, 0.5, -0.1); c.solid(-23.8, -52.4, -22.7, -50.8, 1);
    SN.drift(19, 0.3, 0.06, -34.45, 0.12, -42.5, { ry: Math.PI / 2 });
    done(c);
  }

  // =========================================================== main road, z -33..-9 (alley mouth)
  {
    const c = mk('road2', (x, z) => z < 40 && z > -62 && x > -62 && x < -9);
    roadStrip(c, -33, -9); viaduct(c, -33, -10.3);
    const FE = Frame(c, -34.5, -13, 1, 0); facade(c, FE, 20, 12, { brick: 'brick', seed: 32, tone: 0.85, doors: [[6.5, 0x2a1c14, 0], [13.5, 0x1a1a18, 0]], lit: 0.22, boards: 0.3, chimneys: 2, spacing: 2.6 });
    c.solid(-53, -33, -34.5, -13);
    lampAt(c, -33.6, -28, { pool: 7 }); lampAt(c, -25.4, -17, { pool: 7 }); lampAt(c, -25.4, -9.5, { pool: 6, lit: false });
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
    const [px, pz] = FH.pt(9.5 + 1.2, 0.1);
    house.plate = textMesh(c.group, signTexture(['No. 9'], 128, 64, '#8a6a2a', '#2a1c08'), 0.34, 0.17, px + 0.02, 1.45, pz, Math.PI / 2);
    const [wx, wz] = FH.pt(9.5, 0.1); house.door = { x: wx, z: wz };
    c.solid(-46.5, -8.5, -34.5, 13.5);
    // south block closing the west side, the end wall closing the road
    const FSB = Frame(c, -34.5, 25, 1, 0); facade(c, FSB, 11.5, 11, { brick: 'brick', seed: 42, tone: 0.85, doors: [[5.5, 0x2a1c14, 0]], lit: 0.25, boards: 0.3, chimneys: 2 });
    c.solid(-46.5, 13.5, -34.5, 26);
    const FEND = Frame(c, -21.3, 25, 0, -1); facade(c, FEND, 13.2, 11, { brick: 'dkbrick', seed: 43, tone: 0.8, doors: [[6.6, 0x1a1a18, 0]], lit: 0.2, boards: 0.3 });
    c.solid(-35, 25, -16.8, 29); c.solid(-21.4, 10, -16.8, 29);
    // cab rank on the east side of the carriageway
    for (const [cz, hx] of [[16.6, 0], [11.0, 0.15]]) { cab(c, -26.7 + hx, cz); c.solid(-27.9, cz - 3.6, -25.5, cz + 1.6, 1.8); }
    P.post(c, -25.3, 13.5, 1.0, 0.06); c.solid(-25.5, 13.3, -25.1, 13.7, 1);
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
  return { chunks, lamps, houseDoor: house.door, extras, mats: M };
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
