// Santa's sleigh for the opening cinematic and the parked prop in play: rough, procedural, vertex-coloured models (swappable for a GLB later: keep the API).
// 4 meshes / 4 draw calls, one shared MeshLambertMaterial (vertexColors, no map, no shadows). Local axes of every part: +x = Santa's left, +y up, +z forward, origin R =
// the centre of Santa's seat at runner level. The reindeer team is CPU-skinned (rigid, one bone per vertex): the gallop is a pure function of time, so skip / seek / low fps
// can never desync it. The whole module creates no lights and no other materials.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const PADS = { lane: { x: -28.4, z: -2.3, dir: +1 }, tut: { x: -28.4, z: -70.5, dir: -1 } };
export const OPENING_START = { x: -24.95, z: -2.3, yaw: -Math.PI / 2 };   // first-person start after the cinematic (lane pad): on the apron at the arch mouth, facing the arch
export const EYE_LOCAL = new THREE.Vector3(0, 1.46, -0.36);   // Santa's eye, sleigh-local
const HEAD_LOCAL = new THREE.Vector3(0, 1.43, -0.44);
export const OFF = { rear: 2.9, front: 4.9, trailer: -3.0 };   // path offsets (m, along the flight path) of the rear pair, front pair and trailer relative to the sleigh point R
const HAND = { x: 0.16, y: 1.08, z: 0.22 };

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
function part(geo, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.deleteAttribute('uv');
  _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)); g.applyMatrix4(_m);
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
function limb(a, b, ra, rb, hex, seg = 6) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  const g = new THREE.CylinderGeometry(rb, ra, len, seg);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  const m = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), r = new THREE.Euler().setFromQuaternion(q);
  return part(g, hex, m.x, m.y, m.z, r.x, r.y, r.z);
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const box = (w, h, d, hex, x, y, z, rx, ry, rz) => part(new THREE.BoxGeometry(w, h, d), hex, x, y, z, rx, ry, rz);
const ball = (r, hex, x, y, z, sx = 1, sy = 1, sz = 1, seg = 8) => part(new THREE.SphereGeometry(r, seg, Math.max(4, seg - 2)), hex, x, y, z, 0, 0, 0, sx, sy, sz);
const tris = (g) => g.attributes.position.count / 3;

const C = { lacquer: 0x8c1a1a, gold: 0xc09a48, cushion: 0x2a4a32, coat: 0xa82a2e, fur: 0xe6dfd2, belt: 0x1a1410, mitt: 0x4f8a4a, boot: 0x141210, skin: 0xd9a58a, beard: 0xeeeae2,
  brown: 0x6a4a30, belly: 0xb09070, antler: 0xc8b89a, harness: 0x7a1818, bell: 0xd0a040, rein: 0x2a1a10, nose: 0xd02a20, green: 0x2e6b3a, red: 0x8a1c1c, blue: 0x2a4a7a, cream: 0xe8e2d4, sack: 0x6a5236 };

function buildBody() {
  const L = [];
  for (const sx of [-1, 1]) {
    L.push(box(0.06, 0.08, 2.7, C.lacquer, sx * 0.62, 0.04, 0.0));                                           // runner
    let pz = 1.35, py = 0.04;
    for (let i = 1; i <= 6; i++) { const u = i / 6, nz = 1.35 + 0.4 * Math.sin(u * Math.PI / 2), ny = 0.04 + 0.51 * (1 - Math.cos(u * Math.PI / 2)); L.push(limb(V(sx * 0.62, py, pz), V(sx * 0.62, ny, nz), 0.04, 0.035, C.gold, 5)); pz = nz; py = ny; }   // curl
    for (const z of [-0.9, 0, 0.9]) L.push(limb(V(sx * 0.62, 0.08, z), V(sx * 0.66, 0.4, z), 0.03, 0.03, C.gold, 5));     // struts
    L.push(box(0.06, 0.57, 2.15, C.lacquer, sx * 0.68, 0.665, -0.075));                                          // tub side
    L.push(box(0.09, 0.04, 2.15, C.gold, sx * 0.68, 0.96, -0.075));                                              // gold trim
  }
  L.push(box(1.36, 0.06, 2.15, C.lacquer, 0, 0.38, -0.075));                                                     // tub floor
  L.push(box(1.36, 0.58, 0.06, C.lacquer, 0, 0.68, 1.02));                                                       // dash
  L.push(part(new THREE.CylinderGeometry(0.065, 0.065, 1.4, 8), C.gold, 0, 1.03, 1.1, 0, 0, Math.PI / 2));            // dash scroll
  L.push(box(1.36, 0.64, 0.06, C.lacquer, 0, 0.7, -1.15));
  L.push(box(1.0, 0.7, 0.1, C.lacquer, 0, 0.95, -1.1, -0.12, 0, 0), box(0.9, 0.12, 0.7, C.cushion, 0, 0.62, -0.5));  // seat back, cushion
  L.push(limb(V(0, 0.6, 1.1), V(0, 0.6, 4.3), 0.035, 0.03, C.gold, 5));                                          // shaft to the team
  return mergeGeometries(L);
}
function buildSanta() {
  const L = [];
  // Santa (the head is a separate mesh)
  L.push(box(0.46, 0.55, 0.32, C.coat, 0, 0.98, -0.48, -0.105, 0, 0), ball(0.24, C.coat, 0, 0.88, -0.36, 1, 1, 0.9, 8));
  L.push(box(0.5, 0.08, 0.36, C.fur, 0, 0.72, -0.45), box(0.08, 0.5, 0.02, C.fur, 0, 0.98, -0.3), box(0.5, 0.07, 0.34, C.belt, 0, 0.84, -0.45), box(0.08, 0.07, 0.02, C.gold, 0, 0.84, -0.27));
  L.push(box(0.5, 0.08, 0.3, C.fur, 0, 1.24, -0.52));                                                          // collar
  for (const sx of [-1, 1]) {
    L.push(limb(V(sx * 0.24, 1.18, -0.48), V(sx * 0.26, 1.0, -0.15), 0.07, 0.06, C.coat, 6), limb(V(sx * 0.26, 1.0, -0.15), V(sx * HAND.x, HAND.y, HAND.z), 0.06, 0.05, C.coat, 6));
    L.push(ball(0.065, C.mitt, sx * HAND.x, HAND.y, HAND.z, 1, 1, 1, 6), ball(0.06, C.fur, sx * 0.17, 1.075, 0.17, 1, 0.6, 1, 6));   // mitten, fur cuff
    L.push(limb(V(sx * 0.13, 0.68, -0.5), V(sx * 0.13, 0.66, -0.05), 0.09, 0.075, C.belt, 6), limb(V(sx * 0.13, 0.66, -0.05), V(sx * 0.13, 0.5, 0.05), 0.07, 0.06, C.belt, 6));
    L.push(box(0.12, 0.12, 0.26, C.boot, sx * 0.13, 0.46, 0.12));
  }
  return mergeGeometries(L);
}
function buildHead() {
  return mergeGeometries([
    ball(0.115, C.skin, 0, 1.43, -0.44, 1, 1, 1, 8), ball(0.026, 0xc87a68, 0, 1.42, -0.33, 1, 1, 1, 5), box(0.15, 0.03, 0.05, C.beard, 0, 1.385, -0.335),
    ball(0.13, C.beard, 0, 1.3, -0.38, 1, 1.2, 0.9, 8),
    part(new THREE.ConeGeometry(0.13, 0.34, 7), C.coat, 0, 1.69, -0.5, -0.55, 0, 0), part(new THREE.CylinderGeometry(0.138, 0.138, 0.06, 8), C.fur, 0, 1.52, -0.44), ball(0.05, C.fur, 0, 1.78, -0.66, 1, 1, 1, 5),
  ]);
}
// the team: geometry in sleigh-rest space, one bone id per vertex (see bone table in createSleigh)
const BONE = { sleigh: 0, rear: 1, front: 2, body0: 3, leg0: 7 };   // 4 deer bodies at 3..6, 16 legs at 7..22
const NBONE = 23;
function buildTeam() {
  const L = [], B = [];
  const add = (g, b) => { L.push(g); B.push(b); };
  const legs = [];   // per leg: hip in sleigh-rest space
  for (let pair = 0; pair < 2; pair++) {
    const zc = pair === 0 ? OFF.rear : OFF.front, pb = pair === 0 ? BONE.rear : BONE.front;
    for (let k = 0; k < 2; k++) {
      const di = pair * 2 + k, x = k === 0 ? 0.45 : -0.45, bb = BONE.body0 + di, rud = pair === 1 && k === 0;
      const P = (dx, y, dz) => V(x + dx, y, zc + dz);
      add(part(new THREE.CapsuleGeometry(0.25, 0.7, 2, 8), C.brown, x, 1.05, zc, Math.PI / 2, 0, 0), bb);
      add(part(new THREE.CapsuleGeometry(0.2, 0.6, 2, 6), C.belly, x, 0.92, zc, Math.PI / 2, 0, 0, 0.8, 1, 0.8), bb);
      add(limb(P(0, 1.2, 0.45), P(0, 1.55, 0.85), 0.13, 0.09, C.brown, 6), bb);
      add(ball(0.11, C.brown, x, 1.62, zc + 0.95, 1, 1, 1.3, 7), bb);
      add(limb(P(0, 1.6, 1.0), P(0, 1.55, 1.18), 0.07, 0.05, C.belly, 5), bb);
      add(ball(rud ? 0.045 : 0.03, rud ? C.nose : C.boot, x, 1.55, zc + 1.2, 1, 1, 1, 5), bb);
      add(ball(0.04, 0xf0ece4, x, 1.17, zc - 0.62, 1, 1, 1, 5), bb);
      for (const sx of [-1, 1]) {
        add(part(new THREE.ConeGeometry(0.04, 0.16, 4), C.brown, x + sx * 0.1, 1.72, zc + 0.9, 0, 0, -sx * 0.5), bb);
        add(limb(P(sx * 0.07, 1.7, 0.93), P(sx * 0.2, 2.1, 0.78), 0.022, 0.015, C.antler, 4), bb);                      // antler beam + tines
        add(limb(P(sx * 0.2, 2.1, 0.78), P(sx * 0.3, 2.35, 0.9), 0.014, 0.01, C.antler, 4), bb);
        add(limb(P(sx * 0.14, 1.9, 0.86), P(sx * 0.3, 2.0, 1.0), 0.014, 0.01, C.antler, 4), bb);
        add(limb(P(sx * 0.18, 2.05, 0.8), P(sx * 0.05, 2.25, 0.7), 0.012, 0.01, C.antler, 4), bb);
        add(limb(P(sx * 0.12, 1.8, 0.88), P(sx * 0.3, 1.8, 0.7), 0.012, 0.01, C.antler, 4), bb);
      }
      add(part(new THREE.CylinderGeometry(0.27, 0.27, 0.1, 8), C.harness, x, 1.05, zc + 0.3, Math.PI / 2, 0, 0), bb);       // chest harness band
      add(part(new THREE.TorusGeometry(0.12, 0.03, 4, 8), C.harness, x, 1.4, zc + 0.62, Math.PI / 2.4, 0, 0), bb);          // collar
      for (let i = 0; i < 3; i++) add(ball(0.03, C.bell, x + (i - 1) * 0.07, 1.31, zc + 0.7 + (i === 1 ? 0.03 : 0), 1, 1, 1, 5), bb);
      // legs: [dx, dz, phase slot]
      [[-0.1, 0.45], [0.1, 0.45], [-0.1, -0.45], [0.1, -0.45]].forEach(([dx, dz], li) => {
        const lb = BONE.leg0 + di * 4 + li, hip = P(dx, 0.9, dz), knee = P(dx, 0.5, dz + (li < 2 ? -0.06 : 0.07)), hoof = P(dx, 0.04, dz);
        add(limb(hip, knee, 0.06, 0.045, C.brown, 5), lb); add(limb(knee, hoof, 0.045, 0.035, C.brown, 5), lb); add(box(0.07, 0.05, 0.09, C.boot, hoof.x, 0.03, hoof.z), lb);
        legs[di * 4 + li] = hip;
      });
    }
  }
  // reins (hands -> rear pair collars) and traces (rear pair -> front pair): thin rods whose two ends follow different bones
  const split = (g, zmid, b0, b1) => { const n = g.attributes.position.count, bb = new Array(n); for (let i = 0; i < n; i++) bb[i] = g.attributes.position.getZ(i) < zmid ? b0 : b1; return bb; };
  const perVert = [];
  for (const sx of [-1, 1]) {
    const hand = V(sx * HAND.x, HAND.y, HAND.z), col = V(sx * 0.45, 1.4, OFF.rear + 0.62), g = limb(hand, col, 0.012, 0.012, C.rein, 4);
    perVert.push([g, split(g, (hand.z + col.z) / 2, BONE.sleigh, BONE.rear)]);
    const a = V(sx * 0.45, 1.3, OFF.rear + 0.7), b = V(sx * 0.45, 1.2, OFF.front - 0.3), g2 = limb(a, b, 0.012, 0.012, C.rein, 4);
    perVert.push([g2, split(g2, (a.z + b.z) / 2, BONE.rear, BONE.front)]);
  }
  const geos = L.concat(perVert.map(a => a[0]));
  const bone = []; L.forEach((g, i) => { const n = g.attributes.position.count; for (let j = 0; j < n; j++) bone.push(B[i]); }); perVert.forEach(([, bb]) => bb.forEach(x => bone.push(x)));
  const g = mergeGeometries(geos);
  return { geo: g, bone: Uint8Array.from(bone), legs };
}
function buildTrailer() {   // local origin = the trailer point (3 m behind R); the bed spans z +1.1 .. -1.0
  const L = [], rnd = (() => { let s = 11; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  L.push(box(0.1, 0.06, 0.8, C.lacquer, 0, 0.3, 1.4), box(1.1, 0.08, 2.1, C.lacquer, 0, 0.36, 0.05));
  for (const sx of [-1, 1]) {
    L.push(box(0.06, 0.07, 2.3, C.lacquer, sx * 0.5, 0.05, 0), limb(V(sx * 0.5, 0.06, 1.1), V(sx * 0.5, 0.36, 1.35), 0.03, 0.03, C.gold, 4), limb(V(sx * 0.5, 0.06, -1.1), V(sx * 0.5, 0.36, -0.9), 0.03, 0.03, C.gold, 4));
    L.push(box(0.05, 0.3, 2.1, C.green, sx * 0.55, 0.55, 0.05), box(0.07, 0.04, 2.1, C.gold, sx * 0.55, 0.72, 0.05));
    for (const z of [-0.8, 0.9]) L.push(limb(V(sx * 0.5, 0.06, z), V(sx * 0.5, 0.36, z), 0.03, 0.03, C.gold, 4));
  }
  const cols = [C.green, C.red, C.blue, C.gold, C.cream], rib = [C.gold, C.cream, C.red, C.blue, C.green];
  const stack = [[-0.25, 0, 0.45, 0.4, 0.4], [0.2, 0, 0.5, 0.5, 0.45], [-0.2, 0.0, 0.0, 0.5, 0.5], [0.25, 0, -0.5, 0.45, 0.42], [-0.22, 0, -0.55, 0.38, 0.4], [0.0, 0.42, 0.25, 0.4, 0.36], [-0.2, 0.5, -0.05, 0.4, 0.4], [0.2, 0.46, -0.3, 0.36, 0.4]];
  stack.forEach(([x, up, z, w, h], i) => {
    const y = 0.4 + up + h / 2, c = cols[i % 5], r = rib[(i + 2) % 5];
    L.push(box(w, h, w * 0.9, c, x, y, z, 0, (rnd() - 0.5) * 0.4, 0), box(w + 0.02, 0.04, 0.05, r, x, y + h / 2 + 0.002, z), box(0.05, h + 0.02, 0.05, r, x, y, z + w * 0.45), box(w * 0.5, 0.025, w * 0.4, 0xf4f4f8, x, y + h / 2 + 0.02, z));
  });
  L.push(ball(0.42, C.sack, 0.05, 1.0, 0.05, 1, 1.15, 0.95, 8), part(new THREE.CylinderGeometry(0.06, 0.1, 0.12, 6), C.belt, 0.05, 1.5, 0.05));
  return mergeGeometries(L);
}

export function createSleigh({ scene, colliders }) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const root = new THREE.Group(); root.name = 'sleigh'; scene.add(root);
  const bodyG = buildBody(), santaG = buildSanta(), headG = buildHead(), T = buildTeam(), trailG = buildTrailer();
  const mk = (g, name) => { const m = new THREE.Mesh(g, mat); m.name = name; m.castShadow = m.receiveShadow = false; m.matrixAutoUpdate = true; root.add(m); return m; };
  const body = mk(bodyG, 'sleighBody'), santa = mk(santaG, 'sleighSanta'), head = mk(headG, 'sleighHead'), team = mk(T.geo, 'sleighTeam'), trailer = mk(trailG, 'sleighTrailer');
  const nTeamV = T.geo.attributes.position.count;
  const rest = new Float32Array(T.geo.attributes.position.array), restN = new Float32Array(T.geo.attributes.normal.array);
  T.geo.attributes.position.setUsage(THREE.DynamicDrawUsage); T.geo.attributes.normal.setUsage(THREE.DynamicDrawUsage);
  team.geometry.boundingSphere = new THREE.Sphere(V(0, 1.2, 3.2), 6.5); trailer.geometry.boundingSphere = new THREE.Sphere(V(0, 0.8, 0), 3.2);
  body.geometry.computeBoundingSphere(); body.geometry.boundingSphere.radius += 0.5; head.geometry.boundingSphere = new THREE.Sphere(V(0, 1.4, -0.4), 0.8); santa.geometry.boundingSphere = new THREE.Sphere(V(0, 0.9, -0.3), 1.0);
  const st = { tris: tris(bodyG) + tris(santaG) + tris(headG) + tris(T.geo) + tris(trailG), calls: 5 };

  // current world frames: sleigh, trailer, rear pair, front pair
  const F = { sleigh: { p: new THREE.Vector3(), q: new THREE.Quaternion() }, trailer: { p: new THREE.Vector3(), q: new THREE.Quaternion() }, pair: [{ p: new THREE.Vector3(), q: new THREE.Quaternion() }, { p: new THREE.Vector3(), q: new THREE.Quaternion() }] };
  const bones = Array.from({ length: NBONE }, () => new THREE.Matrix4());
  const bm = new Float32Array(NBONE * 12);
  const sInv = new THREE.Matrix4(), pm = new THREE.Matrix4(), rel = [new THREE.Matrix4(), new THREE.Matrix4()], tmp = new THREE.Matrix4(), tmp2 = new THREE.Matrix4(), rx = new THREE.Matrix4();
  const zoff = [OFF.rear, OFF.front];
  let dirty = true, gait = { t: 0, a0: 0, a1: 0, g: 0 };
  const LEGO = [0, 0.1, 0.5, 0.6], DEERO = [0, 0.25, 0.5, 0.75];

  function skin() {
    // pair frames relative to the sleigh frame, then the bone matrices (relative to the rest pose in sleigh space)
    sInv.compose(F.sleigh.p, F.sleigh.q, _s.set(1, 1, 1)).invert();
    for (let i = 0; i < 2; i++) { pm.compose(F.pair[i].p, F.pair[i].q, _s.set(1, 1, 1)); rel[i].multiplyMatrices(sInv, pm); }
    bones[BONE.sleigh].identity();
    for (let i = 0; i < 2; i++) bones[BONE.rear + i].copy(rel[i]).multiply(tmp.makeTranslation(0, 0, -zoff[i]));
    for (let di = 0; di < 4; di++) {
      const pair = di >> 1, A = pair === 0 ? gait.a0 : gait.a1, ph = 2 * Math.PI * (2.2 * gait.t + DEERO[di]);
      const bob = 0.04 * A * Math.sin(2 * ph), pit = 0.05 * A * Math.sin(ph);    // 3 deg
      const cx = di % 2 === 0 ? 0.45 : -0.45;
      // deer motion in pair space (bob / pitch about the deer centre), then the pair frame; the rest pose sits at z = zoff, hence the shift back
      const motion = new THREE.Matrix4().makeTranslation(cx, 1.0 + bob, 0).multiply(rx.makeRotationX(-pit)).multiply(tmp2.makeTranslation(-cx, -1.0, 0));
      const shift = new THREE.Matrix4().makeTranslation(0, 0, -zoff[pair]);
      bones[BONE.body0 + di].copy(rel[pair]).multiply(motion).multiply(shift);
      for (let li = 0; li < 4; li++) {
        const hip = T.legs[di * 4 + li], hx = hip.x, hy = hip.y, hz = hip.z - zoff[pair];
        const ang = A * (25 + 10 * gait.g) * Math.PI / 180 * Math.sin(ph + 2 * Math.PI * LEGO[li]);
        const leg = new THREE.Matrix4().makeTranslation(hx, hy, hz).multiply(rx.makeRotationX(ang)).multiply(tmp2.makeTranslation(-hx, -hy, -hz));
        bones[BONE.leg0 + di * 4 + li].copy(rel[pair]).multiply(motion).multiply(leg).multiply(shift);
      }
    }
    for (let b = 0; b < NBONE; b++) { const e = bones[b].elements, o = b * 12; bm[o] = e[0]; bm[o + 1] = e[4]; bm[o + 2] = e[8]; bm[o + 3] = e[12]; bm[o + 4] = e[1]; bm[o + 5] = e[5]; bm[o + 6] = e[9]; bm[o + 7] = e[13]; bm[o + 8] = e[2]; bm[o + 9] = e[6]; bm[o + 10] = e[10]; bm[o + 11] = e[14]; }
    const P = T.geo.attributes.position.array, N = T.geo.attributes.normal.array, bn = T.bone;
    for (let i = 0; i < nTeamV; i++) {
      const o = bn[i] * 12, i3 = i * 3, x = rest[i3], y = rest[i3 + 1], z = rest[i3 + 2], nx = restN[i3], ny = restN[i3 + 1], nz = restN[i3 + 2];
      P[i3] = bm[o] * x + bm[o + 1] * y + bm[o + 2] * z + bm[o + 3]; P[i3 + 1] = bm[o + 4] * x + bm[o + 5] * y + bm[o + 6] * z + bm[o + 7]; P[i3 + 2] = bm[o + 8] * x + bm[o + 9] * y + bm[o + 10] * z + bm[o + 11];
      N[i3] = bm[o] * nx + bm[o + 1] * ny + bm[o + 2] * nz; N[i3 + 1] = bm[o + 4] * nx + bm[o + 5] * ny + bm[o + 6] * nz; N[i3 + 2] = bm[o + 8] * nx + bm[o + 9] * ny + bm[o + 10] * nz;
    }
    T.geo.attributes.position.needsUpdate = true; T.geo.attributes.normal.needsUpdate = true;
    dirty = false;
  }
  const place = (m, f) => { m.position.copy(f.p); m.quaternion.copy(f.q); m.updateMatrix(); m.updateMatrixWorld(true); };
  let parked = null; const colBoxes = [];
  const api = {
    root, parts: { body, santa, head, team, trailer }, stats: st, frames: F,
    // fr = { sleigh:{p,q}, trailer:{p,q}, pair:[rear, front] } world frames (the opening adds its landing springs before calling)
    setFrames(fr) {
      F.sleigh.p.copy(fr.sleigh.p); F.sleigh.q.copy(fr.sleigh.q); F.trailer.p.copy(fr.trailer.p); F.trailer.q.copy(fr.trailer.q);
      for (let i = 0; i < 2; i++) { F.pair[i].p.copy(fr.pair[i].p); F.pair[i].q.copy(fr.pair[i].q); }
      place(body, F.sleigh); place(santa, F.sleigh); place(head, F.sleigh); place(team, F.sleigh); place(trailer, F.trailer); dirty = true;
    },
    // gallop: pure function of t. aRear / aFront 0..1 leg amplitude, g 0 = in the air, 1 = on the ground (longer stride)
    setGait(t, aRear, aFront, g = 0) {
      if (!dirty && gait.t === t && gait.a0 === aRear && gait.a1 === aFront && gait.g === g) return;
      if (aRear === 0 && aFront === 0 && gait.a0 === 0 && gait.a1 === 0 && !dirty) { gait.t = t; return; }   // standing: the pose does not depend on t
      gait.t = t; gait.a0 = aRear; gait.a1 = aFront; gait.g = g; skin();
    },
    // call after setFrames + setGait (skin is lazy so a parked sleigh costs nothing per frame)
    flush() { if (dirty) skin(); },
    headVisible(on) { head.visible = on; santa.visible = true; },   // opening only: Santa is aboard
    santaAboard(on) { santa.visible = head.visible = on; },
    show(on) { root.visible = on; },
    eyeWorld(out) { return out.copy(EYE_LOCAL).applyQuaternion(F.sleigh.q).add(F.sleigh.p); },
    headWorld(out) { return out.copy(HEAD_LOCAL).applyQuaternion(F.sleigh.q).add(F.sleigh.p); },
    park(key) {
      const pad = PADS[key], d = pad.dir, yaw = d > 0 ? 0 : Math.PI, q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw);
      const at = (off) => ({ p: V(pad.x, 0, pad.z + d * off), q });
      api.setFrames({ sleigh: at(0), trailer: at(OFF.trailer), pair: [at(OFF.rear), at(OFF.front)] });
      gait.a0 = gait.a1 = 0; gait.g = 1; gait.t = 0; skin(); santa.visible = head.visible = false; root.visible = true;   // parked: the player is Santa and has stepped off
      if (parked !== key) {
        api.unpark();
        const add = (a, b, z0, z1, h) => { const za = pad.z + d * a, zb = pad.z + d * b; colBoxes.push({ x0: pad.x - 0.75, x1: pad.x + 0.75, z0: Math.min(za, zb), z1: Math.max(za, zb), y0: 0, y1: h, sleigh: true }); };
        add(-4.1, 3.8, 0, 0, 1.4); add(3.8, 6.0, 0, 0, 1.9);
        for (const c of colBoxes) colliders.push(c);
        parked = key;
      }
    },
    unpark() { for (const c of colBoxes) { const i = colliders.indexOf(c); if (i >= 0) colliders.splice(i, 1); } colBoxes.length = 0; parked = null; },
    isParked: () => parked,
  };
  api.park('lane');
  return api;
}
