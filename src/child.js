// Emily. Asleep on the parlour settee; stirs every 8–15 s. If enough noise builds up she gets up and walks
// (by a waypoint graph, up and down both staircases) to see what it was, looks around, then goes back to bed.
import * as THREE from 'three';
import { faceTex } from './textures.js';
import { floorAt, stairAt, FL2, doorCross } from './level.js';

const LIE_DIST = 8, LIE_FOV = Math.PI / 4, WALK_DIST = 7, WALK_FOV = Math.PI * 0.28;
const SPEED = 0.85, HURRY = 1.3;   // both below the player's walk (2.2): breaking line of sight is an escape

// Phase-1 difficulty tuning (playtest: change one number at a time).
// Intent: she looks smart but reacts a little slower and a little less accurately than the player.
// One mistake should not catch you; two stacked mistakes can; the reason is always readable.
// Exception: hiding where she clearly saw you hide is fatal once she opens it — no escape grace.
export const EMILY_TUNE = {
  // sight: seconds of clear view to fill the gauge, by distance band
  fillNear: 0.6, fillMid: 1.0, fillFar: 1.4, nearDist: 1.4, midDist: 3,
  gaugeDecay: 0.5,          // gauge lost per second unseen
  glimpseGauge: 0.35,       // below this she only turns towards you, never pursues
  clearGauge: 0.55,         // at/above this she remembers the spot and walks to it when she loses you
  lookAround: 2.5,          // seconds looking around at a remembered sound / last-seen spot
  // hearing: effective loudness v = loud * (other floor ? otherFloorMul : 1) / (1 + dist * distFalloff)
  distFalloff: 0.45, otherFloorMul: 0.45,
  wakeNoise: 1,             // accumulated noise that gets her up (unchanged from before)
  faceSoundV: 0.03,         // a sound this clear turns her head (lying: a stir/roll towards it)
  investigateV: 0.05,       // run / bells / creak this clear sends her to the sound's nearest waypoint
  walkFaceV: 0.035,         // ordinary walking this clear turns her head...
  walkRepeatCount: 3,       // ...and this many such steps nearby in walkRepeatWindow sends her to look
  walkRepeatWindow: 4, walkRepeatRadius: 3,
  crouchFaceDist: 1.2,      // crouch-walking is safe unless this close (then she only turns)
  listenPause: 0.7,         // how long she stops to listen before resuming what she was doing
  // witnessed hiding
  witnessFovMul: 0.6,       // entering a hide spot must be well inside her view, not a peripheral glimpse
  witnessGauge: 0.2,        // ...and she must already be noticing you (or have seen you last frame)
  openPause: 1.0,           // she stands in front of the hide spot this long before opening it
  hideCooldown: 20,         // the same hide spot is not rechecked for this long
  reactCooldown: 4,         // minimum seconds between her spoken reactions of the same kind
};
export function fillTimeFor(dist) {
  return dist < EMILY_TUNE.nearDist ? EMILY_TUNE.fillNear : dist < EMILY_TUNE.midDist ? EMILY_TUNE.fillMid : EMILY_TUNE.fillFar;
}
// Pure hearing decision for when she is up: 'ignore' | 'face' | 'investigate'.
// streak = how many recent nearby walking steps (including this one) she has registered.
export function hearingDecision(kind, v, dist, streak) {
  const T = EMILY_TUNE;
  if (kind === 'crouch') return dist < T.crouchFaceDist ? 'face' : 'ignore';
  if (kind === 'run' || kind === 'bells' || kind === 'creak') {
    if (v >= T.investigateV) return 'investigate';
    return v >= T.faceSoundV ? 'face' : 'ignore';
  }
  // walk / stair / anything else quiet: face it, investigate only if it keeps happening nearby
  if (v < T.walkFaceV) return 'ignore';
  return streak >= T.walkRepeatCount ? 'investigate' : 'face';
}

export function createChild(scene, refs, occluders, nav) {
  const faceOpen = faceTex(true), faceShut = faceTex(false);
  const mat = new THREE.MeshLambertMaterial({ map: faceShut, emissive: 0x55504c, emissiveMap: faceShut, emissiveIntensity: 0.8 });
  const lace = new THREE.MeshLambertMaterial({ color: 0xd8d0c2, emissive: 0x2a2724 });
  const red = new THREE.MeshLambertMaterial({ color: 0x9a2228 });

  // lying on the settee
  const lieHead = new THREE.Group(); lieHead.position.set(refs.sx + 0.62, 0.98, refs.sz + 0.02); scene.add(lieHead);
  { const s = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), mat); s.rotation.y = Math.PI; lieHead.add(s); const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.05), red); b.position.set(0, 0.13, 0.04); lieHead.add(b); }
  // standing / walking
  const body = new THREE.Group(); body.visible = false; body.userData.interior = true; scene.add(body);   // interior: main.js parents it under the culled house group
  const gown = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.3, 0.95, 9), lace); gown.position.y = 0.48; body.add(gown);
  let armL = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.42, 5), lace); armL.position.set(-0.15, 0.78, 0); armL.rotation.z = 0.15; body.add(armL);
  let armR = armL.clone(); armR.position.x = 0.15; armR.rotation.z = -0.15; body.add(armR);
  const walkHead = new THREE.Group(); walkHead.position.y = 1.12; body.add(walkHead);
  const walkBow = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.06), red); walkBow.position.set(0, 0.14, 0.05);
  { const s = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 14), mat); s.rotation.y = Math.PI; walkHead.add(s); walkHead.add(walkBow); }
  body.castShadow = true;
  // she carries a candlestick when she gets up: you can see her coming, and she can see you better
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.05, 0.12, 6), new THREE.MeshLambertMaterial({ color: 0x8a6a2a })); stick.position.set(0.17, 0.62, -0.16); body.add(stick);
  const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 6), new THREE.MeshLambertMaterial({ color: 0xe8dcc0 })); wax.position.set(0.17, 0.74, -0.16); body.add(wax);
  const flame = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.02), new THREE.MeshBasicMaterial({ color: 0xffd27a })); flame.position.set(0.17, 0.84, -0.16); body.add(flame);
  // the candle light lives at the scene root and follows the body: a light under a hidden group drops out of the renderer's light list,
  // and a changing light count recompiles every lit shader. Intensity 0 keeps it constant.
  const candle = new THREE.PointLight(0xffb060, 0, 5, 1.6); scene.add(candle);

  // waypoint graph
  const N = {}; nav.nodes.forEach(([k, x, z, f]) => { N[k] = { k, x, z, y: f ? FL2 : 0, f, adj: [] }; });
  nav.edges.forEach(([a, b]) => { N[a].adj.push(N[b]); N[b].adj.push(N[a]); });
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) + Math.abs(a.y - b.y);
  function nearest(x, z, y) { let best = null, bd = 1e9; for (const n of Object.values(N)) { if ((n.y > 1.4) !== (y > 1.4)) continue; const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; best = n; } } return best; }
  function route(from, to) {
    const dd = new Map([[from, 0]]), prev = new Map(), open = [from];
    while (open.length) {
      open.sort((a, b) => dd.get(a) - dd.get(b)); const u = open.shift(); if (u === to) break;
      for (const v of u.adj) { const nd = dd.get(u) + dist(u, v); if (!dd.has(v) || nd < dd.get(v)) { dd.set(v, nd); prev.set(v, u); open.push(v); } }
    }
    const path = []; let u = to; while (u) { path.unshift(u); u = prev.get(u); } return path[0] === from ? path : [to];
  }

  const c = {
    state: 'sleep', timer: 12, gauge: 0, noise: 0, yaw: 0.55, targetYaw: 0.55, stirs: 0, sees: false,
    pos: new THREE.Vector3(N.settee.x, 0, N.settee.z), facing: 0, look: 0, path: [], speed: SPEED, returning: false, alertT: 0, talkT: 30, goal: null,
    // phase-1 memory: where she last heard / saw you, and a hide spot she saw you enter
    clock: 0, lastHeard: null, lastSeen: null, witnessedHide: null, purpose: null,
    sawClearly: false, walkStreak: 0, walkStreakT: -1e9, walkStreakAt: null,
    hideCooldownUntil: {}, reactAt: {}, resume: null,
    onDoor: null, doorT: 0, onStir: null, onWake: null, onGetUp: null, onTalk: null, onBack: null,
    onReact: null, onOpenHide: null,
    get up() { return body.visible; },
    get head() { return body.visible ? walkHead : lieHead; },
    headPos(v = new THREE.Vector3()) { (body.visible ? walkHead : lieHead).getWorldPosition(v); return v; },
    reset(firstSleep = 12) {
      c.state = 'sleep'; c.timer = firstSleep; c.gauge = 0; c.noise = 0; c.yaw = c.targetYaw = 0.55; c.path = []; c.returning = false;
      c.lastHeard = c.lastSeen = c.witnessedHide = c.purpose = c.resume = null;
      c.sawClearly = false; c.walkStreak = 0; c.hideCooldownUntil = {}; c.reactAt = {};
      body.visible = false; lieHead.visible = true; refs.blanket.visible = true; refs.blanket.position.y = 0.62; setFace(false);
      c.pos.set(N.settee.x, 0, N.settee.z);
    },
    react(kind) {
      if (!c.onReact) return;
      if (c.clock - (c.reactAt[kind] ?? -1e9) < EMILY_TUNE.reactCooldown) return;
      c.reactAt[kind] = c.clock; c.onReact(kind);
    },
    hear(e) {
      const hp = c.headPos();
      const d = Math.hypot(e.x - hp.x, (e.y - hp.y) * 0.5, e.z - hp.z);
      const otherFloor = Math.abs(e.y - c.pos.y) > 1.5;
      const v = e.loud * (otherFloor ? EMILY_TUNE.otherFloorMul : 1) / (1 + d * EMILY_TUNE.distFalloff);
      c.noise += v;
      if (v >= EMILY_TUNE.faceSoundV) c.lastHeard = { x: e.x, z: e.z, y: e.y, kind: e.kind, v };
      if (c.state === 'sleep' || c.state === 'awake') {
        // not enough to get up: she rolls / turns towards the sound, nothing more.
        // (Other-floor sounds reach here already damped, so they rarely do even this.)
        if (v >= EMILY_TUNE.faceSoundV) { c.targetYaw = Math.atan2(-(e.x - hp.x), -(e.z - hp.z)); c.faceUntil = c.clock + 1.5; }
        if (c.noise >= EMILY_TUNE.wakeNoise && c.state === 'sleep') {
          c.noise = 0.2; c.goal = { x: e.x, z: e.z, y: e.y }; c.purpose = 'heard'; c.startStir(0.6, true);
        }
        return;
      }
      if (!c.up || c.state === 'alert' || c.state === 'getup' || c.state === 'stir' || c.state === 'openhide' || c.purpose === 'hide') return;
      // repeated nearby walking counts up; a single step only turns her head
      if ((e.kind === 'walk' || e.kind === 'stair') && v >= EMILY_TUNE.walkFaceV) {   // only steps she actually registers count
        const near = c.walkStreakAt && Math.hypot(e.x - c.walkStreakAt.x, e.z - c.walkStreakAt.z) < EMILY_TUNE.walkRepeatRadius;
        c.walkStreak = (near && c.clock - c.walkStreakT < EMILY_TUNE.walkRepeatWindow) ? c.walkStreak + 1 : 1;
        c.walkStreakT = c.clock; c.walkStreakAt = { x: e.x, z: e.z };
      }
      const decision = hearingDecision(e.kind, v, d, c.walkStreak);
      if (decision === 'investigate') {
        // she goes to where the sound WAS (nearest waypoint), not to where you are now:
        // make a noise, then slip away quietly, and she checks the old spot.
        c.walkStreak = 0; c.returning = false; c.purpose = 'heard'; c.resume = null;
        goTo(nearest(e.x, e.z, e.y), HURRY); c.react('heard');
      } else if (decision === 'face' && (c.state === 'walk' || c.state === 'look')) {
        if (c.state !== 'listen') c.resume = { state: c.state, timer: c.timer };
        c.state = 'listen'; c.timer = EMILY_TUNE.listenPause; c.faceTo(e.x, e.z); c.react('heard');
      }
    },
    // Called by main.js at the moment you enter a hide spot, before you count as hidden.
    // Only a clear sighting counts: well inside her view and already noticing you.
    // An unwitnessed hide spot is absolutely safe in phase 1.
    witnessHide(h, player) {
      if ((c.hideCooldownUntil[h.id] ?? 0) > c.clock) return false;
      let seen = false;
      if (c.up && c.state !== 'getup') seen = canSee(player, c.headPos(_hp), c.facing + c.look, WALK_DIST, WALK_FOV * EMILY_TUNE.witnessFovMul);
      else if (c.state === 'awake') { c.headPos(_hp); _hp.y += 0.05; seen = canSee(player, _hp, c.yaw, LIE_DIST, LIE_FOV * EMILY_TUNE.witnessFovMul); }
      if (!seen || !(c.sees || c.gauge >= EMILY_TUNE.witnessGauge)) return false;
      c.witnessedHide = h; c.purpose = 'hide'; c.returning = false; c.resume = null; c.sawClearly = false;
      c.react('witnessed');
      if (c.up) goTo(nearest(h.exit.x, h.exit.z, h.y), HURRY);
      else { c.goal = { x: h.exit.x, z: h.exit.z, y: h.y }; c.startStir(0.6, true); }
      return true;
    },
    startStir(t = 1.2, willGetUp = false) { c.state = 'stir'; c.timer = t; c.stirs++; c.willGetUp = willGetUp; if (c.onStir) c.onStir(); },
    patrol(nodeName) { c.goal = N[nodeName]; c.purpose = null; if (!c.up) c.startStir(0.8, true); else goTo(N[nodeName], SPEED); },
    faceTo(x, z) { c.facing = Math.atan2(-(x - c.pos.x), -(z - c.pos.z)); },
    // swap the primitive body for the modelled one (nightgown, sleeves, arms, ringlets, ribbon)
    attachModel(gltf) {
      const S = 1.06, root = gltf.scene;
      root.updateMatrixWorld(true);
      root.traverse(o => { if (o.isMesh) { const bs = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()); o.castShadow = Math.max(bs.x, bs.y, bs.z) >= 0.3; o.receiveShadow = true; } });
      const headNode = root.getObjectByName('head');
      const hy = headNode ? headNode.position.y : 0.99;
      root.scale.setScalar(S); root.rotation.y = Math.PI;      // the model faces +z; Emily walks towards -z
      gown.visible = false; armL.visible = false; armR.visible = false; walkBow.visible = false;
      body.add(root);
      walkHead.position.y = hy * S;
      if (headNode) {
        // the hair rides on her painted porcelain head, both standing and lying down
        const hair = new THREE.Group(); hair.rotation.y = Math.PI; hair.scale.setScalar(S);
        [...headNode.children].forEach(ch => hair.add(ch));
        walkHead.add(hair);
        const lieHair = hair.clone(true); lieHead.add(lieHair); lieHead.children[1].visible = false;
        if (hair.getObjectByName('skin')) {
          // a sculpted porcelain face: hide the painted spheres, blink with real eyelids
          walkHead.children[0].visible = false; lieHead.children[0].visible = false;
          for (const g of [hair, lieHair]) {
            g.traverse(o => { if (o.isMesh && /^lid[LR]/.test(o.name)) lids.push(o); });
            g.traverse(o => { if (o.isMesh && o.material && o.material.name === 'porcelain') { o.material.emissive = new THREE.Color(0x15120f); } });
          }
          setFace(mat.map === faceOpen);
        }
      }
      const L = root.getObjectByName('armL'), R = root.getObjectByName('armR');
      if (L && R) { armL = L; armR = R; }
    },
  };
  const lids = [];
  function setFace(open) { mat.map = mat.emissiveMap = open ? faceOpen : faceShut; lids.forEach(l => { l.visible = !open; }); }
  // on a staircase the only ways off are its two ends
  const STAIR_ENDS = { grand: ['h_sbot', 'u_stop'], back: ['k_bs', 'b_bstop'] };
  function startNode() {
    const st = stairAt(c.pos.x, c.pos.z, c.pos.y);
    if (st) { const [a, b] = STAIR_ENDS[st.name].map(k => N[k]); const p = { x: c.pos.x, z: c.pos.z, y: c.pos.y }; return dist(p, a) < dist(p, b) ? a : b; }
    return nearest(c.pos.x, c.pos.z, c.pos.y);
  }
  // a closed (or still swinging shut) door within 0.6 m ahead on the way to node n
  const doorList = nav.doors || [];
  function blockingDoor(n) {
    const fl = c.pos.y > 1.4 ? 1 : 0, len = Math.hypot(n.x - c.pos.x, n.z - c.pos.z);
    for (const d of doorList) {
      if (d.def.fl !== fl || d.t >= 0.55 && d.open) continue;
      const sc = doorCross(d.def, c.pos.x, c.pos.z, n.x, n.z); if (sc >= 0 && sc * len < 0.6) return d;
    }
    return null;
  }
  function goTo(node, speed) { c.path = route(startNode(), node).slice(); c.speed = speed; c.state = 'walk'; }
  function standUp() {
    lieHead.visible = false; refs.blanket.visible = false; body.visible = true; setFace(true);
    c.pos.set(N.settee.x, 0, N.settee.z); c.facing = 0.3;
    if (c.onGetUp) c.onGetUp();
  }
  function lieDown() {
    body.visible = false; lieHead.visible = true; refs.blanket.visible = true; setFace(false);
    c.state = 'sleep'; c.timer = 10 + Math.random() * 6; c.returning = false; c.yaw = c.targetYaw = 0.55;
    // back in bed, the alert is over: no permanent escalation across the night
    c.gauge = 0; c.noise = 0; c.lastHeard = c.lastSeen = c.witnessedHide = c.purpose = c.resume = null;
    c.sawClearly = false; c.walkStreak = 0;
    if (c.onBack) c.onBack();
  }
  const ray = new THREE.Raycaster();
  const LOOK = { window: 0.13, tree: -0.17, fireplace: 0.75, door: -1.5, room: 0.3 };
  const scanOrder = [['room', 'tree'], ['fireplace', 'room'], ['door', 'tree'], ['tree', 'fireplace'], ['room', 'door']]; let scanI = 0, scan = null;

  const _eye = new THREE.Vector3(), _to = new THREE.Vector3(), _fw = new THREE.Vector3(), _hp = new THREE.Vector3(), _hits = [];
  function canSee(player, from, fwdYaw, range, fov) {
    if (!player || player.hidden) return false;
    player.eyePos(_eye); _to.subVectors(_eye, from); const d = _to.length();
    if (d > range) return false;
    _fw.set(-Math.sin(fwdYaw), 0, -Math.cos(fwdYaw));
    const fl = Math.hypot(_to.x, _to.z); if (fl * fl < 1e-4) return true;
    if (Math.acos(Math.max(-1, Math.min(1, (_to.x * _fw.x + _to.z * _fw.z) / fl))) > fov) return false;
    ray.set(from, _to.normalize()); ray.far = d - 0.3;
    for (let i = 0; i < occluders.length; i++) { _hits.length = 0; occluders[i].raycast(ray, _hits); if (_hits.length) return false; }   // first hit is enough; no sorted result arrays
    return true;
  }

  c.update = (dt, player, lightMul, t) => {
    c.clock += dt;
    c.noise = Math.max(0, c.noise - dt * 0.12);
    c.timer -= dt; c.sees = false;
    if (c.state === 'sleep') {
      if (c.clock >= (c.faceUntil ?? 0)) c.targetYaw = 0.55 + Math.sin(t * 0.3) * 0.05;   // else: rolled towards the last sound
      c.talkT -= dt; if (c.talkT < 0) { c.talkT = 28 + Math.random() * 20; if (c.onTalk) c.onTalk(); }
      if (c.timer <= 0) c.startStir();
    } else if (c.state === 'stir') {
      refs.blanket.position.y = 0.62 + Math.abs(Math.sin(t * 18)) * 0.03;
      if (c.timer <= 0) {
        if (c.willGetUp) { c.willGetUp = false; standUp(); c.state = 'getup'; c.timer = 0.9; }
        else {
          c.state = 'awake'; c.timer = 2.6 + Math.random() * 1.2; setFace(true);
          scan = scanOrder[scanI++ % scanOrder.length]; c.targetYaw = LOOK[scan[0]];
          if (c.onWake) c.onWake();
        }
      }
    } else if (c.state === 'awake') {
      if (c.timer < 1.4 && c.clock >= (c.faceUntil ?? 0)) c.targetYaw = LOOK[scan[1]];
      if (c.timer <= 0) { c.state = 'sleep'; c.timer = 8 + Math.random() * 7; setFace(false); refs.blanket.position.y = 0.62; }
    } else if (c.state === 'getup') {
      if (c.timer <= 0) { const g = c.goal && (c.goal.k ? c.goal : nearest(c.goal.x, c.goal.z, c.goal.y)); goTo(g || N.p_c, c.goal && !c.goal.k ? HURRY : SPEED); c.goal = null; }
    } else if (c.state === 'listen') {
      c.look *= 0.9;   // stopped, facing the sound (set in hear())
      if (c.timer <= 0) {
        const r = c.resume; c.resume = null;
        if (r && r.state === 'look') { c.state = 'look'; c.timer = Math.max(r.timer, 0.4); }
        else c.state = 'walk';
      }
    } else if (c.state === 'walk') {
      const n = c.path[0];
      if (!n) {
        if (c.purpose === 'hide' && c.witnessedHide) {
          c.state = 'openhide'; c.timer = EMILY_TUNE.openPause; c.faceTo(c.witnessedHide.x, c.witnessedHide.z);
        } else { c.state = 'look'; c.timer = c.returning ? 0.2 : (c.purpose ? EMILY_TUNE.lookAround : 3.2); c.lookT = c.timer; }
      }
      else if (blockingDoor(n)) { c.state = 'opendoor'; c.doorT = 0.5; c.doorWho = blockingDoor(n); c.doorFired = false; }
      else {
        const dx = n.x - c.pos.x, dz = n.z - c.pos.z, d = Math.hypot(dx, dz);
        if (d < 0.08) c.path.shift();
        else {
          const step = Math.min(d, c.speed * dt); c.pos.x += dx / d * step; c.pos.z += dz / d * step;
          const want = Math.atan2(-dx, -dz); let df = want - c.facing; df = Math.atan2(Math.sin(df), Math.cos(df)); c.facing += df * Math.min(1, dt * 6);
        }
        c.look = Math.sin(t * 0.9) * 0.25;
      }
    } else if (c.state === 'opendoor') {
      const d = c.doorWho; c.doorT -= dt; c.look *= 0.9;
      if (!d.open && c.doorT <= 0) { d.set(true); if (c.onDoor) c.onDoor(d); }
      if (d.open && d.t >= 0.55) c.state = 'walk';   // she walks on once the leaf has swung clear (it may stay open)
    } else if (c.state === 'look') {
      c.look = Math.sin(((c.lookT ?? 3.2) - c.timer) * 1.6) * 1.1;
      if (c.timer <= 0) {
        c.purpose = null; c.lastHeard = null;
        if (Math.hypot(c.pos.x - N.settee.x, c.pos.z - N.settee.z) < 0.25) lieDown();
        else { c.returning = true; goTo(N.settee, SPEED); }
      }
    } else if (c.state === 'openhide') {
      c.look *= 0.9;   // standing in front of it, a beat of dread before she opens it
      if (c.timer <= 0) {
        const h = c.witnessedHide; c.witnessedHide = null; c.purpose = null;
        c.hideCooldownUntil[h.id] = c.clock + EMILY_TUNE.hideCooldown;
        const stillInside = c.onOpenHide ? c.onOpenHide(h) : false;
        if (stillInside) {
          // opened on you after a clear witness: caught on the spot, no escape grace
          c.state = 'alert'; c.alertT = 0; c.gauge = 1;
          c.lastSeen = { x: h.exit.x, z: h.exit.z, y: h.y }; c.faceTo(h.exit.x, h.exit.z);
        } else { c.state = 'look'; c.timer = EMILY_TUNE.lookAround; c.lookT = c.timer; }   // empty: she looks around, then gives up
      }
    } else if (c.state === 'alert') {
      // she faces where she last SAW you, not where you are: slip sideways and she stares at the old spot
      if (c.lastSeen) c.faceTo(c.lastSeen.x, c.lastSeen.z);
      c.look *= 0.9;
      if (c.gauge <= 0.01) { c.alertT += dt; if (c.alertT > 1.5) { c.state = 'look'; c.timer = EMILY_TUNE.lookAround; c.lookT = c.timer; } } else c.alertT = 0;
    }

    // body motion
    candle.intensity = body.visible ? 0.7 + Math.sin(t * 13) * 0.08 + Math.sin(t * 7.3) * 0.05 : 0; flame.scale.y = 1 + Math.sin(t * 15) * 0.3;
    if (body.visible) { const cf = Math.cos(c.facing), sf = Math.sin(c.facing); candle.position.set(c.pos.x + 0.17 * cf - 0.2 * sf, c.pos.y + 0.9, c.pos.z - 0.17 * sf - 0.2 * cf); }
    if (body.visible) {
      const fy = floorAt(c.pos.x, c.pos.z, c.pos.y); c.pos.y += (fy - c.pos.y) * Math.min(1, dt * 10);
      const moving = c.state === 'walk' && c.path.length;
      body.position.set(c.pos.x, c.pos.y + (moving ? Math.abs(Math.sin(t * 7)) * 0.03 : 0), c.pos.z);
      body.rotation.set(0, c.facing, moving ? Math.sin(t * 7) * 0.04 : 0);
      walkHead.rotation.set(0.05, c.look, Math.sin(t * 0.7) * 0.12);   // the head tilts, doll-like
      armL.rotation.x = moving ? Math.sin(t * 7) * 0.3 : 0; armR.rotation.x = -armL.rotation.x;
    } else {
      c.yaw += (c.targetYaw - c.yaw) * Math.min(1, dt * (c.state === 'awake' ? 4 : 1.5));
      const lift = c.state === 'awake' ? 1 : 0;
      lieHead.rotation.set(0.9 - lift * 0.75, c.yaw, (1 - lift) * 0.25, 'YXZ');
    }

    // sight
    let dist = 1e9;
    if (player) {
      dist = Math.hypot(player.pos.x - c.pos.x, player.pos.z - c.pos.z);
      if (c.state === 'awake') { c.headPos(_hp); _hp.y += 0.05; c.sees = canSee(player, _hp, c.yaw, LIE_DIST, LIE_FOV); }
      else if (body.visible && c.state !== 'getup') {
        c.sees = canSee(player, c.headPos(_hp), c.facing + c.look, WALK_DIST, WALK_FOV);
      }
      if (c.sees) {
        c.lastSeen = { x: player.pos.x, z: player.pos.z, y: player.pos.y };
        if (c.gauge >= EMILY_TUNE.clearGauge) c.sawClearly = true;
        if (body.visible && c.purpose !== 'hide' && c.state !== 'openhide') {
          if (c.gauge >= EMILY_TUNE.glimpseGauge && c.state !== 'alert') { c.state = 'alert'; c.alertT = 0; c.resume = null; c.react('glimpse'); }
          else if (c.gauge >= 0.15 && (c.state === 'walk' || c.state === 'look' || c.state === 'listen')) {
            // a glimpse turns her towards you but does not stop or redirect her walk
            const want = Math.atan2(-(player.pos.x - c.pos.x), -(player.pos.z - c.pos.z));
            let df = want - c.facing; df = Math.atan2(Math.sin(df), Math.cos(df));
            c.facing += df * Math.min(1, dt * 4);
          }
        }
      } else if (c.sawClearly && body.visible && c.purpose !== 'hide' && c.state !== 'openhide') {
        // clearly seen, then lost: she walks to the last-seen spot and looks around there.
        // Break line of sight and keep moving and she searches where you WERE.
        c.sawClearly = false; c.purpose = 'lastSeen'; c.returning = false; c.resume = null;
        goTo(nearest(c.lastSeen.x, c.lastSeen.z, c.lastSeen.y), HURRY);
      }
    }
    if (c.sees) c.gauge += dt / fillTimeFor(dist) * lightMul;
    else if (c.gauge < 1) c.gauge = Math.max(0, c.gauge - dt * EMILY_TUNE.gaugeDecay);   // a full gauge (opened hide) stays caught
    return c.gauge >= 1;
  };
  return c;
}
