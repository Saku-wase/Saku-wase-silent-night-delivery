// First-person arm: rigged glove + Santa sleeve (public/models/fparms.glb, built by tools/blender_fparms.py).
// Bones are posed procedurally: named poses (quaternions per bone) are slerped along small timelines.
// Motions: place/stock (driven by hold progress), hide in/out, climb, and locomotion layers (breath, walk, crouch, landing).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const BASE = './models/';
const TINT = { glove_knit: 0x6fb06a, santa_wool: 0xb88080, santa_fur: 0xd8cfc0 };   // pull the colours back from the warm room light
const D = Math.PI / 180;
const FINGERS = ['idx', 'mid', 'rng', 'pnk'];
const BONES = ['forearm', 'hand', ...FINGERS.flatMap(f => [1, 2, 3].map(k => f + k)), 'thm1', 'thm2', 'thm3'];
const AX = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
const ease = (t) => t * t * (3 - 2 * t);
const clamp01 = (t) => Math.max(0, Math.min(1, t));

// ---------------------------------------------------------------- poses
// pos/rot are offsets from the carry position in camera space (rot = pitch,yaw,roll degrees).
// f: curl (deg) of the 3 joints per finger; sp: finger splay; th: thumb [flex1, flex2, flex3, adduct]; w: wrist pitch,yaw,roll (deg).
const pose = (o) => Object.assign({ pos: [0, 0, 0], rot: [0, 0, 0], w: [0, 0, 0], sp: [0, 0, 0, 0], th: [8, 8, 6, 6], pres: [0, 0, 0],
  f: [[22, 26, 18], [26, 30, 20], [30, 32, 22], [34, 34, 22]] }, o);
const OPEN = [[-4, -3, -2], [-6, -4, -2], [-5, -3, -2], [-3, -2, -1]];
const GRIP = [[62, 66, 40], [66, 70, 44], [66, 70, 44], [62, 66, 42]];
const POSES = {
  idle: pose({}),
  // ---- place the present under the tree / put it in the stocking: reach, lower, open, still
  reachT: pose({ pos: [-0.07, -0.05, -0.19], rot: [-10, 5, 0], w: [-8, 0, 0], f: [[16, 20, 14], [18, 22, 15], [22, 24, 16], [26, 26, 16]] }),
  lowerT: pose({ pos: [-0.09, -0.14, -0.22], rot: [-24, 6, 10], w: [-14, 0, 6], f: [[12, 14, 10], [14, 16, 10], [16, 18, 12], [20, 20, 12]], th: [4, 4, 4, 2] }),
  openT: pose({ pos: [-0.09, -0.145, -0.22], rot: [-24, 6, 14], w: [-14, 0, 8], f: OPEN, sp: [5, 1, -2, -6], th: [-6, -4, -2, -8] }),
  reachS: pose({ pos: [-0.05, 0.03, -0.20], rot: [8, 4, 0], w: [6, 0, 0], f: [[16, 20, 14], [18, 22, 15], [22, 24, 16], [26, 26, 16]] }),
  lowerS: pose({ pos: [-0.06, 0.0, -0.24], rot: [18, 4, 0], w: [10, 0, 0], f: [[12, 14, 10], [14, 16, 10], [16, 18, 12], [20, 20, 12]], th: [4, 4, 4, 2] }),
  openS: pose({ pos: [-0.06, -0.005, -0.24], rot: [20, 4, 0], w: [10, 0, 0], f: OPEN, sp: [5, 1, -2, -6], th: [-6, -4, -2, -8] }),
  empty: pose({ f: [[14, 16, 10], [16, 18, 12], [20, 20, 12], [24, 24, 14]], th: [4, 4, 4, 2] }),
  dip: pose({ pos: [0.02, -0.12, 0.02], rot: [10, 0, -6], f: OPEN, th: [0, 0, 0, 0] }),
  // ---- hiding: push a curtain aside / take hold of a door or lid
  pushA: pose({ pos: [-0.04, 0.02, -0.12], rot: [4, 10, -10], f: OPEN, sp: [4, 0, -2, -4] }),
  pushB: pose({ pos: [-0.17, 0.05, -0.24], rot: [6, 34, -22], w: [0, 14, 0], f: [[-4, -3, -2], [-4, -3, -2], [-3, -2, -1], [0, 0, 0]], sp: [3, 0, -1, -3] }),
  grabA: pose({ pos: [-0.06, 0.06, -0.22], rot: [10, 8, -8], w: [8, 0, 0], f: [[24, 24, 14], [26, 26, 16], [28, 28, 16], [30, 30, 16]] }),
  grabB: pose({ pos: [-0.07, 0.05, -0.26], rot: [8, 8, -8], w: [8, 0, 0], f: GRIP, th: [20, 24, 20, 16] }),
  pullB: pose({ pos: [0.0, 0.0, -0.08], rot: [2, 4, -4], f: GRIP, th: [20, 24, 20, 16] }),
  // ---- climbing: reach up, close the hand, pull down (the side alternates)
  cReach: pose({ pos: [0.0, 0.2, -0.22], rot: [28, -2, -4], w: [14, 0, 0], f: [[6, 8, 6], [8, 10, 6], [10, 12, 8], [12, 14, 8]], th: [0, 0, 0, 0] }),
  cGrab: pose({ pos: [0.0, 0.2, -0.24], rot: [30, -2, -4], w: [16, 0, 0], f: GRIP, th: [24, 26, 22, 14] }),
  // world-anchored two-arm climb: wrist neutral (the arm is aimed at the rung), fingers open -> closed round the rung
  wOpen: pose({ f: [[8, 10, 8], [10, 12, 8], [12, 14, 10], [14, 16, 10]], th: [2, 2, 2, 2] }),
  wShut: pose({ f: GRIP, th: [24, 26, 22, 14] }),
  ladG: pose({ f: GRIP, th: [24, 26, 22, 14], w: [0, 0, 0] }),   // two-handed ladder carry: fist closed round a vertical rail
  cPull: pose({ pos: [0.0, -0.1, -0.1], rot: [6, 0, 0], w: [4, 0, 0], f: GRIP, th: [24, 26, 22, 14] }),
};
// timelines: [u, pose, easing?]
const TL = {
  place: [[0, 'idle'], [0.3, 'reachT'], [0.65, 'lowerT'], [0.88, 'openT'], [1, 'openT']],
  stock: [[0, 'idle'], [0.3, 'reachS'], [0.65, 'lowerS'], [0.88, 'openS'], [1, 'openS']],
  withdrawT: [[0, 'openT'], [0.55, 'empty'], [1, 'empty']],
  withdrawS: [[0, 'openS'], [0.55, 'empty'], [1, 'empty']],
  draw: [[0, 'dip'], [0.45, 'dip'], [1, 'idle']],
  hidePush: [[0, 'idle'], [0.3, 'pushA'], [0.62, 'pushB'], [0.8, 'pushB'], [1, 'idle']],
  hideGrab: [[0, 'idle'], [0.4, 'grabA'], [0.55, 'grabB'], [0.85, 'pullB'], [1, 'idle']],
  hideOutPush: [[0, 'idle'], [0.35, 'pushA'], [0.65, 'pushB'], [1, 'idle']],
  hideOutGrab: [[0, 'idle'], [0.35, 'grabA'], [0.55, 'grabB'], [0.8, 'grabA'], [1, 'idle']],
  climb: [[0, 'cPull'], [0.35, 'cReach'], [0.5, 'cGrab'], [1, 'cPull']],
};
const DUR = { withdrawT: 0.55, withdrawS: 0.55, draw: 0.6, hidePush: 0.75, hideGrab: 0.8, hideOutPush: 0.65, hideOutGrab: 0.7, climb: 0.9 };

// carry position of the rig in camera space (bottom right, slightly visible) and its resting orientation
const CLIMB_SC = 1.0;
const CARRY = { pos: new THREE.Vector3(0.17, -0.15, -0.46), scale: 1.2, euler: new THREE.Euler(0.5, 0.2, -2.3, "YXZ") };
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _e = new THREE.Euler();

function boneQuat(out, p, name) {
  // rotation expressed in the rig frame
  out.identity();
  const curl = (a) => _q.setFromAxisAngle(AX.x, -a * D);
  if (name === 'hand') { _e.set(p.w[0] * D, p.w[1] * D, p.w[2] * D, 'YXZ'); return out.setFromEuler(_e); }
  if (name === 'forearm') return out;
  const fi = FINGERS.indexOf(name.slice(0, 3)), k = +name[3] - 1;
  if (fi >= 0) {
    out.copy(curl(p.f[fi][k]));
    if (k === 0) out.premultiply(_q2.setFromAxisAngle(AX.y, p.sp[fi] * D));
    return out;
  }
  if (name.startsWith('thm')) {
    out.copy(curl(p.th[k]));
    if (k === 0) out.premultiply(_q2.setFromAxisAngle(AX.y, -p.th[3] * D));
    return out;
  }
  return out;
}

// pre-baked pose -> quaternions
function bake(p) {
  const b = {}; BONES.forEach(n => { b[n] = boneQuat(new THREE.Quaternion(), p, n); });
  _e.set(p.rot[0] * D, p.rot[1] * D, p.rot[2] * D, 'YXZ');
  return { pos: new THREE.Vector3(...p.pos), rot: new THREE.Quaternion().setFromEuler(_e), pres: new THREE.Vector3(...p.pres), b };
}
const BAKED = {}; for (const k in POSES) BAKED[k] = bake(POSES[k]);

function evalTL(out, tl, u) {
  u = clamp01(u); let i = 0; while (i < tl.length - 2 && u > tl[i + 1][0]) i++;
  const A = tl[i], Bk = tl[i + 1]; const k = ease(clamp01((u - A[0]) / (Bk[0] - A[0] || 1)));
  const a = BAKED[A[1]], b = BAKED[Bk[1]];
  out.pos.lerpVectors(a.pos, b.pos, k); out.rot.slerpQuaternions(a.rot, b.rot, k); out.pres.lerpVectors(a.pres, b.pres, k);
  for (const n of BONES) out.b[n].slerpQuaternions(a.b[n], b.b[n], k);
  return out;
}
const newState = () => ({ pos: new THREE.Vector3(), rot: new THREE.Quaternion(), pres: new THREE.Vector3(), b: Object.fromEntries(BONES.map(n => [n, new THREE.Quaternion()])) });

async function fetchModel(n) {
  try { const r = await fetch(BASE + n + '.glb'); if (r.ok && !(r.headers.get('content-type') || '').includes('text/html')) return await r.arrayBuffer(); } catch (e) { /* fall through */ }
  const j = await (await fetch(BASE + n + '.json')).json();
  const s = atob(j.glb), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer;
}

function darkenPresent(p) {   // D3: the lit present was the brightest thing in hand
  p.traverse(o => { if (!o.isMesh || !o.material || !o.material.color) return; o.material = o.material.clone(); o.material.color.set(o.material.map ? 0xb8b8b8 : 0x8a6a2a); if (o.material.emissive) o.material.emissive.set(0x1e160c); });   // G3: faint emissive lifts the unlit underside (no dark slab)
}
export function createViewmodel(camera, present) {
  const vm = {
    ready: false, root: new THREE.Group(), locked: false, carry: true, forceP: null,
    placeP: 0,            // smoothed place/stock progress (what the arm shows)
    drive: null,          // {kind, p} from interact()
  };
  vm.root.visible = false; camera.add(vm.root);
  const rig = new THREE.Group(); vm.root.add(rig);
  rig.position.copy(CARRY.pos); rig.scale.setScalar(CARRY.scale);
  const baseQ = new THREE.Quaternion().setFromEuler(CARRY.euler);
  const holder = new THREE.Group();     // present, child of the palm bone; offset keeps it in camera space while drawn up
  let bones = {}, rest = {}, restW = {}, palm = null; const gloveSk = [];
  const S = newState(), tmpS = newState();
  let anim = null;                      // {tl, t, dur, loop, lock, flip, done}
  let mode = 'hold';                    // hold | placing | withdraw | draw
  let kind = 'place', presentShown = true, presentHide = 0;
  const climbArms = [], gripRig = new THREE.Vector3(), C = { on: false, lad: null, a: 0, hp: null, rel: -1, st: newState() };
  vm.climbRoot = new THREE.Group();      // add to the scene: holds the world-anchored climbing arms
  // two-handed ladder carry: the ladder (a camera child owned by main.js) is posed here and both gloves are aimed at its near rail
  const L = { mode: 'none', t: 0, lk: 0, mid: null, fired: false }, LB = { x: 0.04, y: -0.16, z: -0.8 }, LGL = new THREE.Vector3(-0.16, 0, 0), LGR = new THREE.Vector3(0.16, 0, 0), LSH = new THREE.Vector3(0.62, -0.75, 0.3), LPALM = new THREE.Vector3(1, 0, 0);
  const lq = new THREE.Quaternion(), lp = new THREE.Vector3(), gA = new THREE.Vector3(), gB = new THREE.Vector3(), aPos = new THREE.Vector3(), aQ = new THREE.Quaternion(), lArm = { wrap: null, rig: null, bones: null };
  vm.ladderMesh = null; let lOver = false;
  let t = 0, bobPh = 0, kLoco = 0, crouchK = 0, prevY = null, vy = 0, prevVy = 0, dipPos = 0, dipVel = 0, hasMoved = false;

  vm.load = async () => {
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    const g = await loader.parseAsync(await fetchModel('fparms'), BASE);
    const root = g.scene; rig.add(root); root.updateMatrixWorld(true);
    root.traverse(o => {
      if (o.isBone) bones[o.name] = o;
      if (o.isSkinnedMesh) {
        o.userData.glove = (Array.isArray(o.material) ? o.material : [o.material]).some(m => m.name === 'glove_knit');
        o.frustumCulled = false; o.castShadow = o.receiveShadow = false;
        // glove materials are always transparent (opacity 1): one fixed program, and the ladder carry can order the gloves after the ladder and the shop glass
    const ms = (Array.isArray(o.material) ? o.material : [o.material]).map(m => { const n = new THREE.MeshLambertMaterial({ map: m.map, color: TINT[m.name] ? new THREE.Color(TINT[m.name]) : m.color, transparent: true }); if (m.map) { n.emissive = new THREE.Color(0xffffff); n.emissiveMap = m.map; n.emissiveIntensity = 0.07; } return n; });
        o.material = Array.isArray(o.material) ? ms : ms[0];
      }
    });
    for (const n of [...BONES, 'palm']) if (!bones[n]) throw new Error('fparms: missing bone ' + n);
    // rest orientations in the rig frame, so a rotation about a rig axis can be applied as a local bone rotation
    const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
    for (const n of BONES) {
      rest[n] = bones[n].quaternion.clone();
      restW[n] = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().multiplyMatrices(rootInv, bones[n].matrixWorld));
    }
    // climb arms: two skinned clones of the same rig (the left is the right one mirrored by a parent with scale.x = -1)
    gripRig.set(-0.008, -0.03, -0.045);                    // centre of the closed fist (rig frame): where the rung (or, rolled 90 deg, the rail) passes
    for (let a = 0; a < 2; a++) {
      const wrap = new THREE.Group(), r = new THREE.Group(), cr = skClone(root), cb = {};
      cr.traverse(o => { if (o.isBone) cb[o.name] = o; });
      r.scale.setScalar(CLIMB_SC); r.add(cr); wrap.add(r); wrap.scale.x = a ? -1 : 1; wrap.visible = false;
      vm.climbRoot.add(wrap); climbArms.push({ wrap, rig: r, bones: cb, g: 1 });
    }
    { const wrap = new THREE.Group(), r = new THREE.Group(), cr = skClone(root), cb = {};   // the left hand: a mirrored clone of the right, a camera child
      cr.traverse(o => { if (o.isBone) cb[o.name] = o; }); r.add(cr); wrap.add(r); wrap.scale.x = -1; wrap.visible = false; vm.root.add(wrap); lArm.wrap = wrap; lArm.rig = r; lArm.bones = cb; }
    gloveSk.length = 0; root.traverse(o => { if (o.isSkinnedMesh) gloveSk.push(o); });
    // D4: pull glove skin near the cuff ring in x0.9 toward the wrist axis (no green poking through the sleeve), cuff off-white
    {   // G3: the mesh axis is z. Clamp every glove vertex inside the fur cuff's length (+0.02) to 0.85 x the cuff's inner radius at that z, so no knit pokes through the fur
      const cuff = gloveSk.find(m => !m.userData.glove && (Array.isArray(m.material) ? m.material[0] : m.material).color.getHex() === new THREE.Color(TINT.santa_fur).getHex());
      const glove = gloveSk.find(m => m.userData.glove);
      if (cuff && glove) {
        const cp = cuff.geometry.attributes.position; let sx = 0, sy = 0, z0 = 1e9, z1 = -1e9;
        for (let i = 0; i < cp.count; i++) { sx += cp.getX(i); sy += cp.getY(i); z0 = Math.min(z0, cp.getZ(i)); z1 = Math.max(z1, cp.getZ(i)); }
        const cx = sx / cp.count, cy = sy / cp.count, inner = {};
        for (let i = 0; i < cp.count; i++) { const k = Math.round(cp.getZ(i) * 50), r = Math.hypot(cp.getX(i) - cx, cp.getY(i) - cy); inner[k] = Math.min(inner[k] ?? 1e9, r); }
        const ks = Object.keys(inner).map(Number), innerAt = (z) => { let b = 1e9; for (const k of ks) if (Math.abs(k / 50 - z) <= 0.03) b = Math.min(b, inner[k]); return b === 1e9 ? Math.min(...Object.values(inner)) : b; };
        const gp = glove.geometry.attributes.position;
        for (let i = 0; i < gp.count; i++) { const z = gp.getZ(i); if (z < z0 - 0.02 || z > z1 + 0.02) continue;
          const dx = gp.getX(i) - cx, dy = gp.getY(i) - cy, r = Math.hypot(dx, dy), lim = 0.85 * innerAt(z); if (r > lim) gp.setXY(i, cx + dx * lim / r, cy + dy * lim / r); }
        gp.needsUpdate = true;
        const cm = Array.isArray(cuff.material) ? cuff.material[0] : cuff.material; cm.side = THREE.DoubleSide; cm.polygonOffset = true; cm.polygonOffsetFactor = -4; cm.polygonOffsetUnits = -4; cm.needsUpdate = true;
      }
    }
    palm = bones.palm; palm.add(holder);
    if (present) { holder.add(present); present.visible = true; present.scale.setScalar(0.27); darkenPresent(present); present.position.set(0, 0, 0); present.rotation.set(0, 0, 0); placePresentAtPalm(rootInv); }
    vm.ready = true; vm.root.visible = true; return vm;
  };
  const holdPos = new THREE.Vector3(0.012, -0.056, -0.02);    // rig frame: the palm faces -y, the box rests on it
  function placePresentAtPalm(rootInv) {
    const pw = new THREE.Matrix4().multiplyMatrices(rootInv, palm.matrixWorld);
    const want = new THREE.Matrix4().compose(holdPos, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.5, 0)), new THREE.Vector3(1, 1, 1));
    const loc = new THREE.Matrix4().copy(pw).invert().multiply(want);
    holder.matrixAutoUpdate = true; holder.position.setFromMatrixPosition(loc);
    holder.quaternion.setFromRotationMatrix(loc);
    // seat the present body on the palm underside (4 mm overlap, bow excluded): measure glove vertices near the palm and the body top in the rig frame
    if (present && gloveSk.length) {
      holder.updateMatrixWorld(true); const pp = new THREE.Vector3().setFromMatrixPosition(palm.matrixWorld).applyMatrix4(rootInv), v = new THREE.Vector3(); let under = 1e9, top = -1e9;
      for (const m of gloveSk) { m.skeleton.update(); const ps = m.geometry.attributes.position; for (let i = 0; i < ps.count; i++) { v.fromBufferAttribute(ps, i); m.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld).applyMatrix4(rootInv); if (Math.hypot(v.x - pp.x, v.z - pp.z) < 0.04) under = Math.min(under, v.y); } }
      present.traverse(o => { if (!o.isMesh) return; o.geometry.boundingBox || o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox; let lo = 1e9, hi = -1e9;
        for (let i = 0; i < 8; i++) { v.set(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(o.matrixWorld).applyMatrix4(rootInv); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); }
        if (hi - lo > 0.05) top = Math.max(top, hi); });
      if (under < 1e8 && top > -1e8) { const dy = (under + 0.004) - top; if (Math.abs(dy) < 0.03) { holdPos.y += dy; placePresentAtPalm.n = (placePresentAtPalm.n || 0) + 1; if (placePresentAtPalm.n < 2) return placePresentAtPalm(rootInv); } }
    }
    holder.userData.base = holder.position.clone();
    palm.userData.restW = restW.hand;
  }

  // ------------------------------------------------------------ public control
  vm.play = (name, opts = {}) => {
    anim = { tl: TL[name], t: 0, dur: DUR[name] || 1, loop: !!opts.loop, lock: opts.lock !== false, hide: !!opts.hidePresent, flip: 1, name, done: opts.done, manual: !!opts.manual, n: 0 };
  };
  // climb driven by ladder progress n (rungs, fractional): one rung = one grab, sides alternate; holds its pose when n stops changing
  vm.setClimb = (n) => { if (anim && anim.manual) anim.n = n; };
  // world-anchored climb: lad = {x, z0, ax:[y,z], n:[y,z]} (ladder frame), a = axis coordinate of the shoulders (follows the climb HEIGHT only)
  vm.climbBegin = (lad, a) => { C.on = true; C.lad = lad; C.a = a; C.hp = null; C.rel = -1; };
  vm.climbing = () => C.on;
  vm.climbHeight = (a) => { C.a = a; };
  vm.climbRelease = () => { if (C.on && C.rel < 0) C.rel = 0; };
  vm.stop = () => {
    if (C.on) { C.on = false; C.rel = -1; for (const A of climbArms) A.wrap.visible = false; }
    if (!anim || !anim.hide) return;
    anim = null; presentHide = 0;
    if (vm.carry) { mode = 'draw'; presentShown = true; anim = { tl: TL.draw, t: 0, dur: DUR.draw, loop: false, lock: false, flip: 1, name: 'draw', done: () => { mode = 'hold'; anim = null; } }; }
  };
  vm.setDrive = (k, p) => { vm.drive = k ? { kind: k, p } : null; };
  // called when a hold completes; more = another present is still in the bag
  vm.completePlace = (k, more) => {
    mode = 'withdraw'; presentShown = false; kind = k; vm.carry = more;
    anim = { tl: TL[k === 'tree' ? 'withdrawT' : 'withdrawS'], t: 0, dur: DUR.withdrawT, loop: false, lock: false, flip: 1, name: 'withdraw', done: () => { if (vm.carry) { mode = 'draw'; presentShown = true; anim = { tl: TL.draw, t: 0, dur: DUR.draw, loop: false, lock: false, flip: 1, name: 'draw', done: () => { mode = 'hold'; anim = null; } }; } else { mode = 'hold'; anim = null; } } };
    vm.placeP = 0;
  };
  vm.ladderState = () => L.mode;
  vm.setLadderHold = (on) => { L.mode = on ? 'hold' : 'none'; L.t = 0; L.lk = on ? 1 : 0; L.mid = null; if (!on && vm.ladderMesh) vm.ladderMesh.visible = false; if (!on && lArm.wrap) lArm.wrap.visible = false; };
  vm.liftLadder = () => { L.mode = 'lift'; L.t = 0; L.lk = 0; };     // about 0.6 s: both hands lift it to waist height
  vm.leanLadder = (mid) => { L.mode = 'lean'; L.t = 0; L.mid = mid; L.fired = false; };   // push it forward and away, then the hands return
  const startDraw = () => { mode = 'draw'; presentShown = true; anim = { tl: TL.draw, t: 0, dur: DUR.draw, loop: false, lock: false, flip: 1, name: 'draw', done: () => { mode = 'hold'; anim = null; } }; };
  vm.reset = (carry) => { C.on = false; for (const A of climbArms) A.wrap.visible = false; mode = 'hold'; anim = null; vm.placeP = 0; vm.drive = null; vm.carry = carry; presentShown = carry; presentHide = 0; };

  const tlOf = (k) => TL[k === 'tree' ? 'place' : 'stock'];
  // ------------------------------------------------------------ frame
  const RS = 0.3, RAIL_ROLL = Math.PI / 2, _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _gp = new THREE.Vector3(), _sh = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
  const ladPt = (o, a, nOff, xOff, drop) => o.set(xOff, a * C.lad.ax[0] + C.lad.n[0] * nOff - drop, C.lad.z0 + a * C.lad.ax[1] + C.lad.n[1] * nOff);
  function updateClimb(dt) {
    const lad = C.lad, h = C.a / RS;
    if (C.hp === null) C.hp = Math.round(h);
    const moving = Math.abs(h - (C.hPrev ?? h)) > 1e-5; C.hPrev = h;
    if (C.rel >= 0) C.rel += dt / 0.7;
    const target = moving || C.rel >= 0 ? h : Math.round(h);
    C.hp += (target - C.hp) * Math.min(1, dt * (moving ? 14 : 7));
    const i = Math.floor(C.hp), u = C.hp - i, mover = (i + 1) & 1;
    const relK = C.rel >= 0 ? ease(clamp01(C.rel)) : 0, drop = relK * 1.6;
    for (let k = 0; k < 2; k++) {
      const A = climbArms[k]; if (!A) continue;
      let ra, nOff = 0, g = 1;
      if (k === mover) {
        const e = ease(clamp01((u - 0.1) / 0.7));
        ra = RS * (i + 2 * e); nOff = 0.07 * Math.sin(Math.PI * e);
        g = u < 0.1 ? 1 : u < 0.3 ? 1 - (u - 0.1) / 0.2 : u < 0.8 ? 0 : (u - 0.8) / 0.18;
      } else ra = RS * (i + 1);
      if (C.rel >= 0) g = Math.min(g, 1 - clamp01(C.rel * 4));
      A.g += (clamp01(g) - A.g) * Math.min(1, dt * 30);
      const xl = -0.22;                                                   // grip the RAIL (stile), not the rung: the rails sit at x = ±0.22 in the ladder frame (arm-local; the left arm is mirrored by its parent)
      A.wrap.position.set(lad.x, 0, 0);
      const gw = ladPt(_gp, ra, nOff, 0, drop); gw.x = xl;              // grip point on the rail (x relative to the ladder centre)
      // shoulder anchor: 0.2 m under the camera, 0.18 m to the side -- follows the climb height only, never the look direction
      const shoulder = ladPt(_sh, C.a - 0.2, 0.38, 0, drop * 0.5); shoulder.x = -0.18;
      shoulder.x -= 0.16; shoulder.y -= 0.22;                            // the elbow hangs out and down from the shoulder anchor: aim the forearm from there
      _z.copy(shoulder).sub(gw).normalize();                              // rig +z points back towards the shoulder (fingers point -z)
      _y.copy(_up).addScaledVector(_z, -_up.dot(_z)).normalize();         // palm (-y) faces down onto the rung
      _x.crossVectors(_y, _z);
      // roll the fist 90 deg about the arm axis (_z): the closed fist's channel, which ran across the rung, now runs UP the rail,
      // so the fingers wrap round the rail and the palm faces the ladder centre instead of floating inside the stiles
      { const c = Math.cos(RAIL_ROLL), s = Math.sin(RAIL_ROLL);
        _v.copy(_x).multiplyScalar(c).addScaledVector(_y, s); _y.multiplyScalar(c).addScaledVector(_x, -s); _x.copy(_v); }
      _m.makeBasis(_x, _y, _z); A.rig.quaternion.setFromRotationMatrix(_m);
      A.rig.position.copy(gw).addScaledVector(_x, -gripRig.x * CLIMB_SC).addScaledVector(_y, -gripRig.y * CLIMB_SC).addScaledVector(_z, -gripRig.z * CLIMB_SC);
      const o = BAKED.wOpen, c = BAKED.wShut, st = C.st;
      for (const n of BONES) st.b[n].slerpQuaternions(o.b[n], c.b[n], A.g);
      for (const n of BONES) {
        if (n === 'forearm') continue;
        _q2.copy(restW[n]).invert().multiply(st.b[n]).multiply(restW[n]);
        A.bones[n].quaternion.copy(rest[n]).multiply(_q2);
      }
      A.wrap.visible = relK < 1;
    }
    if (C.rel >= 1) for (const A of climbArms) A.wrap.visible = false;
  }
  function aimArm(g, sc) {   // rig pose (aPos, aQ) that puts the fist at camera-space point g, forearm running back to the shoulder, palm down over the rail
    _z.copy(LSH).sub(g).normalize(); _y.copy(LPALM).addScaledVector(_z, -LPALM.dot(_z)).normalize(); _x.crossVectors(_y, _z);
    _m.makeBasis(_x, _y, _z); aQ.setFromRotationMatrix(_m);
    aPos.copy(g).addScaledVector(_x, -gripRig.x * sc).addScaledVector(_y, -gripRig.y * sc).addScaledVector(_z, -gripRig.z * sc);
  }
  vm.update = (dt, c) => {
    if (!vm.ready) return;
    t += dt;
    vm.root.visible = !C.on;
    if (C.on) updateClimb(dt);
    // 1. what the arm is doing
    let cur = null, u = 0;
    if (mode === 'hold' && !anim) {
      const d = vm.forceP != null ? { kind: vm.forceKind || 'tree', p: vm.forceP } : vm.drive;
      const target = d ? clamp01(d.p) : 0;
      if (d) kind = d.kind;
      if (vm.forceP != null) vm.placeP = target;
      else if (target >= vm.placeP) vm.placeP = target;
      else vm.placeP = Math.max(target, vm.placeP - dt / 0.8);     // released early: play it back
      if (vm.placeP > 0.001) { cur = tlOf(kind); u = vm.placeP; }
    }
    if (anim) {
      let tt;
      if (anim.manual) { tt = Math.max(0, anim.n); anim.flip = Math.floor(tt) % 2 ? -1 : 1; u = tt - Math.floor(tt); cur = anim.tl; }
      else { anim.t += dt; tt = anim.t / anim.dur; u = tt; cur = anim.tl; }
      if (anim.manual) {}
      else if (anim.loop) { const cyc = Math.floor(tt); u = tt - cyc; anim.flip = cyc % 2 ? -1 : 1; }
      else if (tt >= 1) { const d = anim.done; anim = null; if (d) d(); u = 1; }
    }
    presentHide = anim && anim.hide ? 1 : 0;
    vm.locked = !!(anim && anim.lock) || L.mode === 'lift' || L.mode === 'lean';
    if (cur) evalTL(S, cur, u); else evalTL(S, TL.place, 0);
    const flip = anim && (anim.loop || anim.manual) ? anim.flip : 1;
    // 2. locomotion layers (additive)
    const speed = c.speed || 0, k = Math.min(1.8, speed / 2.2);
    kLoco += (k - kLoco) * Math.min(1, dt * 6);
    bobPh += dt * speed * 3.2 * 0.5;
    crouchK += ((c.crouch ? 1 : 0) - crouchK) * Math.min(1, dt * 8);
    const y = c.y ?? 0; if (prevY === null) prevY = y; vy = (y - prevY) / Math.max(dt, 1e-3); prevY = y;
    if (prevVy < -1.0 && vy > -0.35) dipVel -= Math.min(1.4, -prevVy * 0.45);   // landed / reached the foot of the stairs
    prevVy = vy;
    dipVel += (-160 * dipPos - 15 * dipVel) * dt; dipPos += dipVel * dt;
    const br = Math.sin(t * 1.35), br2 = Math.sin(t * 0.83 + 1);
    const wk = kLoco;
    const pos = _v.copy(CARRY.pos).add(S.pos);
    if (flip < 0) pos.x += -0.08;                                       // climbing alternates sides
    pos.y += br * 0.0028 + br2 * 0.0012 - Math.abs(Math.sin(bobPh * 2)) * 0.011 * wk + dipPos * 0.5 + Math.max(-0.05, Math.min(0.05, -vy * 0.008));
    pos.x += Math.sin(bobPh) * 0.012 * wk + br2 * 0.0016 - 0.03 * crouchK;
    pos.y -= 0.035 * crouchK; pos.z += 0.03 * crouchK + Math.sin(bobPh * 2) * 0.004 * wk;
    rig.position.copy(pos);
    _e.set(br * 0.004 + Math.sin(bobPh * 2) * 0.012 * wk + 0.05 * crouchK, br2 * 0.003, Math.sin(bobPh) * 0.03 * wk, 'YXZ');
    _q.setFromEuler(_e);
    rig.quaternion.copy(S.rot).multiply(baseQ).multiply(_q);
    if (flip < 0) rig.quaternion.premultiply(_q2.setFromAxisAngle(AX.y, 0.18));
    // 2b. the ladder carry: pose the ladder (walk bob / sway / crouch), aim both hands at its near rail, blend them with the normal carry pose by lk
    let lk = 0;
    if (L.mode !== 'none') {
      let low = 0, push = 0;
      if (L.mode !== 'hold') L.t += dt;
      if (L.mode === 'lift') { const tt = clamp01(L.t / 0.6); low = 1 - ease(tt); L.lk = ease(clamp01(tt / 0.4)); if (tt >= 1) { L.mode = 'hold'; L.lk = 1; } }
      else if (L.mode === 'lean') {
        push = ease(clamp01(L.t / 0.5)); L.lk = L.t < 0.5 ? 1 : 1 - ease(clamp01((L.t - 0.5) / 0.45));
        if (L.t >= 0.5 && !L.fired) { L.fired = true; if (L.mid) L.mid(); }
        if (L.t >= 0.95) { L.mode = 'none'; L.lk = 0; if (vm.ladderMesh) vm.ladderMesh.visible = false; if (vm.carry) startDraw(); }
      } else L.lk = 1;
      lk = L.lk;
      if (L.mode !== 'none') {
        const m = vm.ladderMesh, w = kLoco, sw = Math.sin(bobPh), bb = Math.abs(Math.sin(bobPh * 2));
        lp.set(LB.x + sw * 0.014 * w - 0.01 * crouchK, LB.y - low * 1.7 + push * 0.1 - bb * 0.012 * w + br * 0.003 - 0.055 * crouchK, LB.z - push * 0.9 + 0.03 * crouchK);
        _e.set(-0.06 - push * 0.9 - low * 0.25 + Math.sin(bobPh * 2) * 0.012 * w + br * 0.003, 0, sw * 0.03 * w + br * 0.004, 'YXZ'); lq.setFromEuler(_e);
        if (m) { m.position.copy(lp); m.quaternion.copy(lq); m.visible = !(L.mode === 'lean' && L.fired); }
        gA.copy(LGR).applyQuaternion(lq).add(lp); gB.copy(LGL).applyQuaternion(lq).add(lp); gB.x = -gB.x;   // gB: the left grip point in the mirrored (right-hand) frame
      }
    }
    const rs = CARRY.scale + (1.3 - CARRY.scale) * lk; rig.scale.setScalar(rs);
    if ((lk > 0.001) !== lOver) { lOver = lk > 0.001; for (const m of gloveSk) { m.renderOrder = lOver ? 1000 : 0; } lArm.rig.traverse(o => { if (o.isMesh) o.renderOrder = lOver ? 1000 : 0; }); }   // the ladder ignores depth and is drawn late: the gloves must come after it
    if (lk > 0.001) {
      aimArm(gA, rs); rig.position.lerp(aPos, lk); rig.quaternion.slerp(aQ, lk);
      if (lArm.wrap) { aimArm(gB, rs); lArm.rig.scale.setScalar(rs); lArm.rig.position.copy(aPos); lArm.rig.position.y -= (1 - lk) * 0.45; lArm.rig.quaternion.copy(aQ); }
    }
    if (lArm.wrap) lArm.wrap.visible = lk > 0.001;
    // 3. bones
    const breathe = (br * 0.5 + 0.5) * 2.5 + crouchK * 8;
    for (const n of BONES) {
      if (n === 'forearm') continue;
      const q = S.b[n]; if (lk > 0.001) q.slerp(BAKED.ladG.b[n], lk);
      _q2.copy(restW[n]).invert().multiply(q);
      _q2.multiply(restW[n]);
      bones[n].quaternion.copy(rest[n]).multiply(_q2); if (lArm.bones) lArm.bones[n].quaternion.copy(bones[n].quaternion);
    }
    // breathing curl on the first joints, applied through the same frame trick
    for (const f of FINGERS) { _q.setFromAxisAngle(AX.x, -breathe * D); _q2.copy(restW[f + '1']).invert().multiply(_q).multiply(restW[f + '1']); bones[f + '1'].quaternion.multiply(_q2); if (lArm.bones) lArm.bones[f + '1'].quaternion.copy(bones[f + '1'].quaternion); }
    // 4. present
    present.visible = mode !== 'withdraw' && vm.carry && presentShown && !presentHide && L.mode === 'none';
    if (mode === 'draw' && anim) {                                       // drawn up from the bag below the view
      const k2 = ease(clamp01((anim.t / anim.dur - 0.25) / 0.75)); present.visible = vm.carry && k2 > 0.001 && L.mode === 'none';
      holder.position.copy(holder.userData.base); const cq = palm.getWorldQuaternion(new THREE.Quaternion()), cc = camera.getWorldQuaternion(new THREE.Quaternion());
      const off = new THREE.Vector3(0, -(1 - k2) * 0.4, 0).applyQuaternion(cq.invert().multiply(cc)); holder.position.add(off.divideScalar(CARRY.scale));
    } else if (holder.userData.base) holder.position.copy(holder.userData.base);
  };
  return vm;
}
