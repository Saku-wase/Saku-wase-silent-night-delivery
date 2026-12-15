// Stage A layout: the night walk from the station back door (x -30, z -79) to the lane through the railway arch.
// World metres, x east, z south. Zones: station + market ruin (north west), the narrow alley, the main road (Commercial St.), house 2.
import * as THREE from 'three';
import { Chunk, Frame, makeMats, facade, windowAt, doorAt, wreathAt, signTexture, signAt, P, hash } from './stagekit.js';
import * as SN from './snow.js';
import * as D from './stagedeco.js';
import { VIEW } from './drunkview.js';
import { MARKET as MK, ALLEY as AL, ROADA as RD, STATION as ST } from './stagedata.js';
import * as LS from './lampstate.js';
import { mb, me } from './rndmark.js';
import { R, hex, DEFAULTS } from './stagerules.js';
import { breakupOptions, keepOutOf, driftStep } from './structrules.js';
import RNDK from './stage/rndk.json';

export const TUT_START = MK.TUT_START;           // under the station canopy, looking south-west (data: stage/market.blend -> src/stage/market.json)
import { ROAD, VIA_H, VIA_DECK, ARCH_X, ALLEY_X, LANE_Z, FACES } from './stageconst.js';
export { ROAD, VIA_H, VIA_DECK, ARCH_X, ALLEY_X };   // one source: src/stageconst.js (re-exported so the old imports keep working)
export const BARROW = MK.BARROW;                 // tutorial prop (moved here from the lane); placed in Blender
export const BARREL = { x: AL.tutorial.barrel.x, z: AL.tutorial.barrel.z, r: AL.tutorial.barrel.r, h: AL.tutorial.barrel.h };   // alley hide spot (tutorial data, placed in stage/alley.blend)
// Step 1 layout: the drunk wanders the CENTRE of the market (a slow loop through the middle third, pausing and sweeping his head). His view cone is wide
// (150 deg, 16 m) so a standing player at the edges is seen whenever he faces that way. The way round is along the south edge: a corridor (z -54..-52) between
// the building row and a line of low cover (stall counters, crates, a loaded cart, about 1.0-1.2 m). Crouched behind it = unseen; one short gap (x -47..-46)
// has to be crossed when he looks away. The corridor opens onto the road pavement in the east and onto the alley mouth (x -57..-53) in the west.
export const DRUNK_WANDER = { ...MK.DRUNK_WANDER, half: VIEW.half, range: VIEW.range };   // view cone: opening_v3.md; the path itself comes from path.drunk_wander in the .blend
export const DRUNK_POST = { ...MK.DRUNK_POST, half: DRUNK_WANDER.half, range: DRUNK_WANDER.range };   // (start heading; the drunk spawns at pts[0])
export const MARKET_COVERS = MK.covers;   // low cover for the crouching test (box + height): derived from the props flagged cover:true in the layout data (src/stagerules.js)
export const DRAY = { x: -28, z: RD.anchors.dray.z, hint: 8, x0: -34.5, x1: -21.3 };   // the overturned brewer's dray that shuts the main road (collider z +-0.55 about DRAY.z); the way south is square -> alley -> bend. z is data: anchor.dray in stage/road.blend (x and the width stay the road's)
export const MOUTH = { x: AL.npc.tutSpot3.x, z: AL.npc.tutSpot3.z };       // where the alley opens on the main road (data: npc.tut_spot3 in stage/alley.blend)
export const ALLEY_SPOT2 = { x: AL.npc.tutSpot2.x, z: AL.npc.tutSpot2.z, yaw: R(AL.npc.tutSpot2.yaw) };   // tutorial step 2 start (data: npc.tut_spot2)
export const CONSTABLE = { pts: AL.paths.constable.pts, ...DEFAULTS.constable, ...(AL.paths.constable.p || {}) };   // the alley patrol (data: path.constable + its params; the mode machine stays in tutorial.js)

const zsegs = (za, zb, cuts) => { const out = []; let cur = za; [...cuts].sort((a, b) => a[0] - b[0]).forEach(([a, b]) => { if (a > cur) out.push([cur, Math.min(a, zb)]); cur = Math.max(cur, b); }); if (cur < zb) out.push([cur, zb]); return out.filter(([a, b]) => b - a > 0.01); };

// snow-stream slots of the ground builders (blender_structures_design.md 6.2): the item runs from its legacy start seed whatever the others drew, and the stream after it is "legacy start + K"
// (K = src/stage/rndk.json, measured on the legacy data). A ground item the legacy had no slot for (a new road strip) draws from its own forked stream.
const snowK = (id) => { for (const g of Object.values(RNDK.snow)) for (const [i, K] of g) if (i === id) return K; return null; };
const snowAt = (group, slotId, items, build) => { const K = snowK(slotId); if (K === null) { items.forEach(build); return; }   // not measured yet (rndk_measure): draw straight from the stream
  SN.snowSlots(group, K === null ? [] : [{ id: slotId, K }], items.map((it, i) => ({ ...it, id: i === 0 && K !== null ? slotId : it.id })), build); };
const LANE_APRON = [[-3.6, -1.0]], LANE_DROP = [[LANE_Z, 0]];   // where the lane mouth cuts the east pavement and its kerb (stagerules: the lane's apron / dropped kerb)

export function buildStage(scene, colliders, interact) {
  const M = D.extendMats(makeMats());
  const chunks = [], lamps = [], extras = [];
  const mk = (name, vis) => { const c = new Chunk(name, vis, M); chunks.push(c); mb('stage.' + c.name); return c; };
  const done = (c) => { me('stage.' + c.name); D.finish(c); c.flush(scene); c.colliders.forEach(k => colliders.push(k)); return c; };
  const plane = (c, key, x0, z0, x1, z1, y) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); c.put(key, g); };
  // ground planes and drainage channels of one alley chunk (data: groundPlane / channel items of stage/alley.blend, 05_ground)
  const alleyGround = (c, chunk) => { const G = AL.ground; G.byType('groundPlane', chunk).forEach(g => plane(c, 'ground', g.x0, g.z0, g.x1, g.z1, 0.0)); G.byType('channel', chunk).forEach(g => c.box('vc', g.x0, 0.0, g.z0, g.x1, g.p.h, g.z1, hex(g.p.hex))); };
  // id / area: the lamp's identity for src/lampstate.js (looks only: its glass, halo, pool follow one factor); a lamp of a code table (station) passes a CODE_LAMPS id as `id` and no `light`
  const lampAt = (c, x, z, o = {}, id, area) => { const L = o.lit !== false && id ? LS.register({ id, area, x, y: 3.3, z, light: o.light || LS.codeLamp(id).light }) : null; LS.tag(c, L); P.lamp(c, x, z, o); LS.tag(c, null); if (o.lit !== false) lamps.push(new THREE.Vector3(x, 3.3, z)); c.colliders.push({ x0: x - 0.12, x1: x + 0.12, z0: z - 0.12, z1: z + 0.12, y0: 0, y1: 3 }); };
  const textMesh = (parent, tx, w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tx, emissive: 0x6a5a40, emissiveMap: tx })); m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); return m; };

  // ---- the road strip between z = za and zb: carriageway, kerbs, pavements (east one leaves the lane's apron / dropped kerb alone) ----
  function roadStrip(c, g) {   // g: a roadStrip item of the area's ground[] (z0, z1, ruts, litter); x is the road (ROAD)
    const za = g.z0, zb = g.z1, q = g.p;
    mb('strip.' + c.name);
    plane(c, 'ground', ROAD.w1, za, ROAD.e0, zb, 0.0);
    c.box('flags', ROAD.w0, 0, za, ROAD.w1, 0.12, zb); c.box('stone', ROAD.w1 - 0.02, 0, za, ROAD.w1 + 0.1, 0.13, zb);
    zsegs(za, zb, LANE_APRON).forEach(([a, b]) => { c.box('flags', ROAD.e0, 0, a, -24, 0.12, b); c.box('stone', ROAD.e0 - 0.1, 0, a, ROAD.e0 + 0.02, 0.13, b); });
    zsegs(za, zb, LANE_DROP).forEach(([a, b]) => c.box('flags', -24, 0, a, ROAD.e1, 0.12, b));
    if (za < -1.0 && zb > -3.6) { plane(c, 'ground', ROAD.e0, Math.max(za, -3.6), -24, Math.min(zb, -1.0), 0.0); }
    // cart ruts, wet patches and snow banked against the kerbs
    for (const rx of q.ruts) c.box('vc', rx - 0.14, 0.003, za, rx + 0.14, 0.009, zb, 0x1a1712);
    for (let z = za + 2; z < zb - 1; z += 3.7 + 2 * hash(z, 3)) { const r = 0.5 + 0.9 * hash(z, 5), g = new THREE.CylinderGeometry(r, r, 0.004, 12); g.scale(1, 1, 0.55 + 0.4 * hash(z, 8)); g.translate(-32 + 6 * hash(z, 9) + 1.5, 0.011, z); c.put('vc', g, 0x0e131a); }
    snowAt('stage.' + c.name, 'strip.' + c.name, [g], () => { for (let z = za; z < zb - 0.5; z += 11) { const len = Math.min(11, zb - z); SN.drift(len, 0.34, 0.07, ROAD.w1 - 0.02, 0.0, z + len / 2, { ry: Math.PI / 2 }); zsegs(z, z + len, [[-3.7, -0.9]]).forEach(([a, b]) => SN.drift(b - a, 0.3, 0.06, ROAD.e0 + 0.0, 0.0, (a + b) / 2, { ry: -Math.PI / 2 })); } });
    P.litter(c, ROAD.cx, (za + zb) / 2, q.litterR, q.litterN, q.litterSeed);
    me('strip.' + c.name);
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
  // station props (the bench: slats, back, legs; the row of n milk churns 0.5 m apart along +x), relative to the object's origin
  const stnBench = (c, x, z) => { c.box('vc', x - 1.0, 0.42, z - 0.1, x + 1.0, 0.48, z + 0.4, 0x5a4632); c.box('vc', x - 1.0, 0.48, z - 0.4, x + 1.0, 1.1, z - 0.32, 0x4a3826); [x - 0.8, x + 0.8].forEach(bx => c.box('vc', bx - 0.04, 0, z - 0.1, bx + 0.04, 0.42, z + 0.3, 0x1a1a1c)); };
  const stnChurns = (c, x, z, n) => { for (let k = 0; k < n; k++) { const g = new THREE.CylinderGeometry(0.2, 0.17, 0.7, 8); g.translate(x + k * 0.5, 0.35, z); c.put('vc', g, 0x7a7a78); } };
  // one layout prop (market and alley data share the builders); clusters build their parts
  const hexA = a => a && a.map(hex);
  const buildProp = (c, it) => {
    const p = { ...(DEFAULTS[it.type] || {}), ...(it.p || {}) }, x = it.x, z = it.z, y = it.y || 0, ry = R(it.ry || 0);
    switch (it.type) {
      case 'stall': P.stall(c, x, z, ry, { ...(it.p && it.p.w ? { w: p.w } : {}), broken: p.broken, cloth: hex(p.cloth), stripes: hexA(p.stripes), goods: hexA(p.goods) }); break;
      case 'cart': P.cart(c, x, z, ry, hex(p.hex)); break;
      case 'crate': P.crate(c, x, z, p.s, ry, y, hex(p.hex)); break;
      case 'barrel': P.barrel(c, x, z, p.h, hex(p.hex), p.tilt); break;
      case 'sack': P.sack(c, x, z, hex(p.hex), p.s); break;
      case 'post': P.post(c, x, z, p.h, p.r); break;
      case 'chestnut': D.chestnutStand(c, x, z); break;   // the chestnut seller's brazier: ember glow, coals, flue, chalk board
      case 'hay': for (let k = 0; k < 4; k++) { const g = new THREE.BoxGeometry(0.8, 0.4, 0.4); g.rotateY(0.15 * k + ry); const ox = (k % 2) * 0.8; g.translate(x + ox * Math.cos(ry), 0.2 + (k > 1 ? 0.4 : 0), z - ox * Math.sin(ry)); c.put('vc', g, 0x8a7440); } break;
      case 'planks': for (let k = 0; k < 5; k++) { const g = new THREE.BoxGeometry(1.6, 0.05, 0.16); g.rotateY(0.6 + k * 0.5 + ry); const ox = k * 0.5, oz = k * 0.3; g.translate(x + ox * Math.cos(ry) + oz * Math.sin(ry), 0.03 + (k % 2) * 0.04, z - ox * Math.sin(ry) + oz * Math.cos(ry)); c.put('vc', g, 0x4a3a28); } break;
      case 'litter': P.litter(c, x, z, p.r, p.n, p.seed); break;
      case 'cluster': (it.parts || []).forEach(q => buildProp(c, q)); break;
      case 'trough': P.trough(c, x, z, ry); break;
      case 'signPost': P.signPost(c, x, z, p.idx, ry, p.w, p.h, p.y); break;
      case 'pillarBox': P.pillarBox(c, x, z); break;
      case 'cab': cab(c, x, z); break;
      case 'bench': stnBench(c, x, z); break;    // (station props are built unrotated: the exporter ignores their rotation)
      case 'churns': stnChurns(c, x, z, p.n); break;
      default: console.warn('stage: unknown prop type', it.type);
    }
  };
  // the alley's layout data (stage/alley.blend -> src/stage/alley.json) for one chunk: props (cluster colliders derived), laundry, lamps (lampAt pushes the collider and the light point)
  const alleyProps = (c, name) => {
    AL.inChunk(AL.props, name).forEach((it) => { buildProp(c, it); if (it._col) c.colliders.push({ ...it._col }); });
    AL.inChunk(AL.strings, name).filter(q => q.type === 'laundry').forEach((q) => D.laundry(c, q.a[0], q.a[2], q.b[0], q.b[2], q.a[1], (q.p && q.p.seed) || 1));
    AL.inChunk(AL.lamps, name).forEach((l) => lampAt(c, l.x, l.z, { ...(l.p || {}) }, l.id, 'alley'));
  };
  // the main road's layout data (stage/road.blend -> src/stage/road.json) for one chunk: props (colliders derived), the festoon, lamps (lampAt pushes the collider and the light point)
  const roadProps = (c, name) => {
    RD.inChunk(RD.props, name).forEach((it) => { buildProp(c, it); if (it._col) c.colliders.push({ ...it._col }); });
    RD.inChunk(RD.strings, name).filter(q => q.type === 'festoon').forEach((q) => { const p = { ...DEFAULTS.festoon, ...q.p }; P.festoon(c, q.a[0], q.a[2], q.b[0], q.b[2], q.a[1], p.n, p.sag); });
    RD.inChunk(RD.lamps, name).forEach((l) => lampAt(c, l.x, l.z, { ...(l.p || {}) }, l.id, 'road'));
  };
  // the station's layout data (stage/station.blend -> src/stage/station.json): props in the legacy order (bench, churns, litter, luggage cluster, cart); colliders derived (the cart has none)
  const stnProps = (c) => ['bench', 'churns', 'litter', 'cluster', 'cart'].forEach((t) => ST.byType(t).forEach((it) => { buildProp(c, it); if (it._col) c.colliders.push({ ...it._col }); }));
  // the code-owned wall frames the decals are placed on (src/stageconst.js FACES): the facades are built on the very same Frame, so a decal follows its wall
  const fr = (id) => [FACES[id].ox, FACES[id].oz, FACES[id].nx, FACES[id].nz];
  // decals (bills, notices, signs, plates, the wall lamp): data in decals[] of the area file (stage/<area>.blend, collection 15_decals) -> the cards of one host face, on that face's Frame
  const decalsOn = (A, c, F, face) => A.decals.byHost(face).forEach((d) => {
    const p = d.p;
    switch (d.type) {
      case 'sign': signAt(F, d.u, d.v, p.w, p.h, p.idx, { d: p.d }); break;
      case 'timetable': F.box('vc', d.u - p.w / 2, d.u + p.w / 2, d.v, d.v + p.h, 0.05, 0.1, 0x14110d); F.quad('glassD', d.u - p.w / 2 + 0.1, d.v + 0.1, p.w - 0.2, p.h - 0.2, 0.11); break;
      case 'wallClock': {
        const g = new THREE.CylinderGeometry(0.45, 0.45, 0.1, 16); g.rotateX(Math.PI / 2); const [cx, cz] = F.pt(d.u, 0.12); g.translate(cx, d.v, cz); c.put('vc', g, 0x14110d);
        const g2 = new THREE.CylinderGeometry(0.38, 0.38, 0.02, 16); g2.rotateX(Math.PI / 2); const [cx2, cz2] = F.pt(d.u, 0.19); g2.translate(cx2, d.v, cz2); c.put('lampG', g2);
        F.box('vc', d.u - 0.04, d.u + 0.04, d.v, d.v + 0.34, 0.2, 0.22, 0x14110d); F.box('vc', d.u, d.u + 0.28, d.v - 0.04, d.v + 0.04, 0.2, 0.22, 0x14110d); break; }
      case 'plate': D.signBoard(c, F, d.u, d.v, p.row, p.w, p.h); break;
      case 'wallLamp': {   // a lamp of src/lampstate.js (id = the decal id without `dcl.`), its light point (stage.lamps, post lampPos) and the glass / halo / pools of stagedeco.wallLamp
        const [lx, lz] = F.pt(d.u, 0.55), L = LS.register({ id: d.id.replace(/^dcl\./, ''), area: d.face.area, x: lx, y: d.v + 0.1, z: lz, light: p.light });
        LS.tag(c, L); D.wallLamp(c, F, d.u, d.v); LS.tag(c, null); lamps.push(new THREE.Vector3(lx, d.v + 0.1, lz)); break; }
      case 'numberPlate': { const [px, pz] = F.pt(d.u, p.d); house.plate = textMesh(c.group, signTexture([p.text], 128, 64, '#8a6a2a', '#2a1c08'), 0.34, 0.17, px, d.v, pz, Math.atan2(F.nx, F.nz)); break; }
      default: console.warn('stage: unknown decal type', d.type);
    }
  });
  // tutorial-prop positions the facades must leave free are handled by layout; here are the lamps / props of each zone
  const AX = ALLEY_X;

  // =========================================================== station + start (north end of the road)
  {
    const c = mk('stn', (x, z) => z < -34);
    const F = Frame(c, ...fr('face.stn'));                               // faces south, u runs east (x = -36 + u)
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
    decalsOn(ST, c, F, 'face.stn');   // data: the enamel station sign, the timetable board and the wall clock (decals of stage/station.blend)
    // platform bench, timetable board, milk churns, a wall clock
    stnProps(c);   // data: stage/station.blend -> src/stage/station.json (bench, milk churns, litter, luggage cluster, cart + the colliders derived from them); in the legacy order
    c.solid(-36, -97, -6, -80.75);
    ST.ground.byType('roadStrip').forEach(g => roadStrip(c, g)); viaduct(c, -81, -57);
    ST.lamps.forEach((l) => lampAt(c, l.x, l.z, { ...(l.p || {}) }, l.id, 'station'));   // data: stn.01..03 with their `light` state
    SN.drift(30, 0.3, 0.06, -21, 0.0, -81.02, { ry: 0 });
    done(c);
  }

  // =========================================================== the market ruin (x -72..-34.5, z -81..-52)
  {
    const c = mk('market', (x, z) => z < -34 && x < -18);
    // data (stage/market.blend, 05_ground): the ground plane, the worn flagged apron round the edge, dark ground pools, paving patches (lamp pools etc. follow)
    const GM = MK.ground;
    GM.byType('groundPlane').forEach(g => plane(c, 'ground', g.x0, g.z0, g.x1, g.z1, 0.0));
    GM.byType('apron').forEach(g => {
      if (!g.p.alleyCut) { c.box('flags', g.x0, 0, g.z0, g.x1, g.p.h, g.z1); return; }
      zsegs(g.x0, g.x1, [[AX - 2, AX + 2]]).forEach(([a, b]) => c.box('flags', a, 0, g.z0, b, g.p.h, g.z1)); c.box('flags', AX + 1.8, 0, g.z0, AX + 2, g.p.h, g.z1);   // the alley mouth stays open; its east end is capped
    });
    GM.byType('poolField').forEach(g => { for (let k = 0; k < g.p.n; k++) { const s = g.p.seed, r = 1.0 + 2.2 * hash(k, s), cg = new THREE.CylinderGeometry(r, r, 0.004, 14); cg.scale(1, 1, 0.5 + 0.4 * hash(k, s + 1)); cg.translate(g.x0 + (g.x1 - g.x0) * hash(k, s + 2), 0.011, g.z0 + (g.z1 - g.z0) * hash(k, s + 3)); c.put('vc', cg, 0x0e131a); } });
    GM.byType('patch').forEach(g => c.box('flags', g.x0, 0, g.z0, g.x1, g.p.h, g.z1));
    // ring of buildings: ground-floor shop fronts with named fascias (stagedeco.shopfronts), lit windows with silhouettes, window boxes, shutters, drainpipes
    const DOORC = [0x1a1a18, 0x2a1c14, 0x1c2a22, 0x3a1416, 0x20303a];
    const front = (F, key, len, H, o, shops, pipes, seed, extra = {}) => {
      const rg = D.shopRanges(shops);
      facade(c, F, len, H, { ...o, doors: shops.map((sh, i) => [sh.u, DOORC[(i + seed) % 5], sh.lit ? 1 : 0]), skip: (f, u) => f === 0 && rg.some(([a, b]) => u > a && u < b) });
      D.shopfronts(c, F, shops, extra);
      D.facadeDetail(c, F, len, H, { seed, pipes, litUpper: 0.22, ...extra });
    };
    const shopsHex = shops => shops.map(s => ({ ...s, ...(s.awn ? { awn: s.awn.map(hex) } : {}) }));
    // ---- layout data (stage/market.blend -> src/stage/market.json): buildings first, then props, then decor, then lamps. The phase order matters: groundBreakup/clutter read c.colliders.
    for (const b of MK.buildings) front(Frame(c, b.ox, b.oz, b.nx, b.nz), b.id, b.len, b.h, b.style, shopsHex(b.shops), b.pipes, b.style.seed, b.extra);
    for (const b of MK.buildings) c.colliders.push({ ...b.collider });
    MK.props.forEach((it) => { buildProp(c, it); if (it._col) c.colliders.push({ ...it._col }); });
    // festoons, string lanterns, litter, snow drifts, stall lanterns, ground breakup, clutter
    MK.strings.filter(s => s.type === 'festoon').forEach(s => { const p = { ...DEFAULTS.festoon, ...s.p }; P.festoon(c, s.a[0], s.a[2], s.b[0], s.b[2], s.a[1], p.n, p.sag); });
    P.litter(c, -52, -66, 9, 60, 1); P.litter(c, -62, -72, 5, 20, 2); P.litter(c, -45, -60, 6, 26, 3);
    mb('drift.market');
    snowAt('stage.market', 'drift.market', GM.byType('driftField'), (g) => { const st = driftStep(g), sd = g.p.seed; for (let k = 0; k < g.p.n; k++) SN.drift(2.4 + 2 * hash(k, sd), 0.9, 0.12, g.x0 + k * st, 0.0, g.z0 + (g.z1 - g.z0) * hash(k, sd + 2), { ry: hash(k, sd + 4) * 3.14 }); });   // loose drifts in the square
    me('drift.market');
    // ---- polish: stall lanterns, string lanterns across the square, ground breakup and clutter (all off the south cover corridor z -56.5..-52)
    const stallLamp = (x, z, ry, lx) => { const cs = Math.cos(ry), sn = Math.sin(ry), wx = x + lx * cs + 0.55 * sn, wz = z - lx * sn + 0.55 * cs; D.hangLantern(c, wx, 1.95, wz, { dx: sn * 0.5, dz: cs * 0.5, pool: 3.0 }); };
    MK.props.filter(it => it.type === 'stall' && it.p && it.p.lanterns).forEach(it => it.p.lanterns.forEach(lx => stallLamp(it.x, it.z, R(it.ry || 0), lx)));
    MK.strings.filter(s => s.type === 'lanternString').forEach(s => { const p = { ...DEFAULTS.lanternString, ...s.p }; D.lanternString(c, s.a[0], s.a[1], s.a[2], s.b[0], s.b[1], s.b[2], { n: p.n, sag: p.sag, bunting: p.bunting }); });
    GM.byType('breakup').forEach(g => D.groundBreakup(c, breakupOptions(g, GM.byType('rut'), GM.byType('trail'), MK.snowRing)));   // walls / keep-out derived from the box (structrules.js)
    GM.byType('clutterField').forEach(g => D.clutter(c, { x0: g.x0, x1: g.x1, z0: g.z0, z1: g.z1, seed: g.p.seed, keepOut: keepOutOf(g) }));
    // lamps: two lit, one dead (lampAt pushes the collider and the light point)
    MK.lamps.forEach(l => lampAt(c, l.x, l.z, { ...(l.p || {}) }, l.id, 'market'));
    // snow lumps against the facades
    SN.drift(36, 0.3, 0.06, -54, 0.12, -80.98, { ry: 0 }); SN.drift(28, 0.3, 0.06, -71.98, 0.12, -66, { ry: Math.PI / 2 });
    done(c);
  }

  // =========================================================== the alley, north half (z -52..-30)
  {
    const c = mk('alleyN', (x, z) => x < -34.5 && x > -92 && z > -76 && z < -9);
    alleyGround(c, 'alleyN');   // data: the ground plane and the central channel (stage/alley.blend, 05_ground)
    const FW = Frame(c, -57, -30, 1, 0);  facade(c, FW, 22, 13, { brick: 'dkbrick', seed: 21, tone: 0.7, wet: true, doors: [[15, 0x2a1c14, 0]], lit: 0.16, boards: 0.5, spacing: 2.6, chimneys: 2, shops: [[15, 1.9, 10, 0, 0, false]] });
    const FE = Frame(c, ...fr('face.alleyN.e')); facade(c, FE, 22, 12.5, { brick: 'dkbrick', seed: 22, tone: 0.75, wet: true, doors: [[5, 0x1a1a18, 0], [16, 0x2a1c14, 0]], lit: 0.18, boards: 0.4, spacing: 2.6, chimneys: 2, shops: [[16, 1.9, 7, 0, 0, false]] });
    D.facadeDetail(c, FW, 22, 13, { seed: 21, pipes: [7.5], litUpper: 0.26 }); D.facadeDetail(c, FE, 22, 12.5, { seed: 22, pipes: [10.5], litUpper: 0.26 });
    decalsOn(AL, c, FE, 'face.alleyN.e');   // data: the street-name plate at the alley mouth
    c.solid(-90, -52, -57, -29); c.solid(-53, -52, -34.5, -29);
    alleyProps(c, 'alleyN');   // data: stage/alley.blend (clusters + colliders, litter, laundry, lamps)
    SN.drift(22, 0.25, 0.05, -56.97, 0.0, -41, { ry: Math.PI / 2 }); SN.drift(22, 0.25, 0.05, -53.03, 0.0, -41, { ry: -Math.PI / 2 });
    done(c);
  }

  // =========================================================== the alley, south half and the bend east to the road
  {
    const c = mk('alleyS', (x, z) => (x < -36 && z > -60 && z < -3) || (x >= -36 && x < -17 && z > -28 && z < 6));
    alleyGround(c, 'alleyS');   // data: the two ground planes and the two channels
    const FW = Frame(c, -57, -9, 1, 0);  facade(c, FW, 21, 13, { brick: 'dkbrick', seed: 23, tone: 0.7, wet: true, doors: [[6, 0x2a1c14, 0]], lit: 0.12, boards: 0.6, spacing: 2.6, chimneys: 2 });
    const FE = Frame(c, -53, -30, -1, 0); facade(c, FE, 17, 12.5, { brick: 'dkbrick', seed: 24, tone: 0.75, wet: true, doors: [[8, 0x1a1a18, 0]], lit: 0.14, boards: 0.5, spacing: 2.6, chimneys: 1 });
    const FB1 = Frame(c, ...fr('face.alleyS.b1')); facade(c, FB1, 18.5, 12.5, { brick: 'dkbrick', seed: 25, tone: 0.8, wet: true, doors: [[11, 0x2a1c14, 0]], lit: 0.18, boards: 0.4, spacing: 2.6 });
    const FB2 = Frame(c, -34.5, -9, 0, -1); facade(c, FB2, 22.5, 12.5, { brick: 'dkbrick', seed: 26, tone: 0.75, wet: true, doors: [[16, 0x1a1a18, 0]], lit: 0.2, boards: 0.4, spacing: 2.6 });
    D.facadeDetail(c, FW, 21, 13, { seed: 23, pipes: [10.5, 16.5], litUpper: 0.24 }); D.facadeDetail(c, FE, 17, 12.5, { seed: 24, pipes: [4.6], litUpper: 0.24 }); D.facadeDetail(c, FB1, 18.5, 12.5, { seed: 25, pipes: [7], litUpper: 0.24 }); D.facadeDetail(c, FB2, 22.5, 12.5, { seed: 26, pipes: [9, 20], litUpper: 0.24 });
    decalsOn(AL, c, FB1, 'face.alleyS.b1');   // data: the one gas lamp at the bend (wallLamp: lamp 'alley.bend', its state, light point and pools)
    c.solid(-90, -30, -57, -8.4); c.solid(-53, -30, -34.5, -13); c.solid(-57, -9.4, -34.5, -8.4);
    alleyProps(c, 'alleyS');   // data: stage/alley.blend
    SN.drift(18, 0.25, 0.05, -56.97, 0.0, -20, { ry: Math.PI / 2 }); SN.drift(18, 0.25, 0.05, -53.03, 0.0, -22, { ry: -Math.PI / 2 });
    done(c);
  }

  // =========================================================== main road, z -57..-33
  {
    const c = mk('road1', (x, z) => z < 12 && z > -105 && x > -66 && x < -9);
    RD.ground.byType('roadStrip', 'road1').forEach(g => roadStrip(c, g)); viaduct(c, -57, -33);
    const FE = Frame(c, -34.5, -33, 1, 0); facade(c, FE, 19, 12, { brick: 'brick', seed: 31, tone: 0.8, doors: [[7, 0x1c2a22, 0], [14.5, 0x3a1416, 1]], lit: 0.25, boards: 0.25, chimneys: 2, spacing: 2.6, shops: [[7, 3.0, 2, 0x7a2a22, 0xc8b890], [14.5, 3.0, 11, 0x2a4a2a, 0xc8c0a0], [2.5, 2.6, 8, 0x8a6a2a, 0xd8c8a0, false]] });
    c.solid(-53, -52, -34.5, -33);
    roadProps(c, 'road1');   // data: stage/road.blend (trough, crates + colliders, festoon, 2 lamps); the dray's z is anchor.dray
    SN.drift(19, 0.3, 0.06, -34.45, 0.12, -42.5, { ry: Math.PI / 2 });
    dray(c);
    done(c);
  }

  // =========================================================== main road, z -33..-9 (alley mouth)
  {
    const c = mk('road2', (x, z) => z < 40 && z > -62 && x > -62 && x < -9);
    RD.ground.byType('roadStrip', 'road2').forEach(g => roadStrip(c, g)); viaduct(c, -33, -10.3);
    const FE = Frame(c, -34.5, -13, 1, 0); facade(c, FE, 20, 12, { brick: 'brick', seed: 32, tone: 0.85, doors: [[6.5, 0x2a1c14, 0], [13.5, 0x1a1a18, 0]], lit: 0.28, boards: 0.2, chimneys: 2, spacing: 2.6, shops: [[6.5, 3.0, 6, 0x20405a, 0xc8c0a0], [13.5, 3.0, 4, 0x4a2a3a, 0xb8a888], [19, 2.4, 3, 0x2a5a3a, 0xc8c0a0, false]] });
    c.solid(-53, -33, -34.5, -13);
    roadProps(c, 'road2');   // data: stage/road.blend (3 lamps, sign post, pillar box, barrel + crate cluster)
    SN.drift(20, 0.3, 0.06, -34.45, 0.12, -23, { ry: Math.PI / 2 });
    done(c);
  }

  // =========================================================== main road, z -9..26: house 2, the south wall, the cab rank
  const house = {};
  {
    const c = mk('road3', (x, z) => z > -40 && x > -62 && x < -9);
    RD.ground.byType('roadStrip', 'road3').forEach(g => roadStrip(c, g)); viaduct(c, 5.7, 25);
    // house 2: x -46.5..-34.5, z -8.5..13.5, facing the road. Door at z = 4.0 (u = 13.5 - 4.0 = 9.5)
    const FH = Frame(c, ...fr('face.road3.h2'));
    facade(c, FH, 22, 10.6, { brick: 'brick', seed: 41, tone: 1.0, fh: 3.4, doors: [[9.5, 0x1d2a22, 1]], doorW: 1.1, spacing: 2.8, litFn: (f, i) => (f === 1 && (i === 1 || i === 5)) || (f === 0 && i === 2), wreaths: [[9.5, 1.95]], chimneys: 3, driftY: 0.12 });
    decalsOn(RD, c, FH, 'face.road3.h2');   // data: house 2's enamel sign and the "No. 9" plate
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
    roadProps(c, 'road3');   // data: stage/road.blend (cab rank, post, sign post, trough, litter, 4 lamps)
    // cabbies' shelter against the viaduct
    c.box('vc', -23.4, 0, 14.2, -21.5, 2.6, 17.2, 0x1e3426); c.box('vc', -23.6, 2.6, 14.0, -21.3, 2.78, 17.4, 0x14181a); c.box('lampG', -23.45, 1.0, 15.0, -23.38, 1.7, 16.3, 0);
    c.solid(-23.6, 14.0, -21.3, 17.4, 2.8);
    SN.slab(1.9, 3.4, -22.45, 2.82, 15.7, { pad: true, h: 0.03 });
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
