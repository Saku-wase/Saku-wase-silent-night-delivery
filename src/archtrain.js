// The train over the Stage A arch: an event, not a resident of the line. The player starts west of the railway viaduct and must walk
// through its arch (x -21.4..-16.8, z -4.6..0, see lane.js) to reach the lane; when the player steps into the passage, one train comes
// down the viaduct from the south, crosses over the arch with a low rumble (audio.trainPass) and a flicker of the arch lamp, and is gone.
// It re-arms only after the player has left the passage, and then only after a long cooldown, so it stays a surprise, not a metronome.
// The mesh is a simplified sibling of the far town's lit train (cityscape.js): same proportions and lit window strips, two merged
// geometries (body / glow), visible only while a pass runs -- at street level the far town's group is hidden, so this one lives in the scene.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as A from './audio.js';
import { VIA_DECK, VIA_CX as ARCH_X, ARCH_ZONE } from './stageconst.js';

const DECK_Y = VIA_DECK;       // the top of the girder band the train rides on (stage.js; 6.9, was 9.76)
const ARCH_Z = -2.3;           // the arch passage's z (the player's start faces it)
const ZONE = ARCH_ZONE;   // the passage and its two mouths
const SPEED = 17;              // m/s along the viaduct, south to north
const S0 = 46, S_END = -136;   // the engine's origin z at the trigger / when the pass is over (the train is ~57 m long, the viaduct z 25..-81)
const COOLDOWN = 75;           // seconds after a pass before the next can be armed
// Tutorial (src/tutorial.js step 3: the run to the viaduct): the train starts on APPROACH, once per tutorial run, timed so the engine is over the arch
// when the player is under it at a running pace (RUN m/s, = SPEED.run in player.js). Lead time = distance to the arch centre / RUN; the engine starts that far back.
const APPROACH = 18;           // m from the arch centre (main-road side) at which the tutorial train is released (the step-3 spawn is 14 m out: released at once)
const RUN = 4.0;
// The FIRST pass of a session (tutorial off, or after the tutorial's own train): released when the player is within FIRST_R of the arch centre and walking towards it, or at once if they
// already stand under it (the ?noopening start is inside the arch); same lead rule as the tutorial (distance / the player's pace), so the engine is over the arch as they pass under it.
const FIRST_R = 9;
const LEAD_MIN = 1.5, S0_MAX = 110;   // never less than this lead (a teleport under the arch); never start further back than this (the viaduct runs on south past the fog)

const _m = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _c = new THREE.Color();
function part(geo, hex, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  _e.set(rx, ry, rz); _q.setFromEuler(_e); _m.compose(new THREE.Vector3(x, y, z), _q, _s.set(sx, sy, sz)); g.applyMatrix4(_m);
  const n = g.attributes.position.count, col = new Float32Array(n * 3); _c.setHex(hex);
  for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
const BOX = new THREE.BoxGeometry(1, 1, 1);
const cylX = (r, len, seg = 14) => new THREE.CylinderGeometry(r, r, len, seg).rotateZ(Math.PI / 2);   // axis along the travel direction
const cylZ = (r, th, seg = 12) => new THREE.CylinderGeometry(r, r, th, seg).rotateX(Math.PI / 2);     // axis across (wheels)

// local frame: +x = the direction of travel, y = 0 at the railhead, the front buffer at x +5.65, the tail lamp at x -51.35
function buildTrain() {
  const bl = 0x2a2624, bl2 = 0x1c1a18, br = 0x7a5e2c, cr = 0x4a2a26, body = [], glow = [];
  body.push(part(BOX, bl2, -0.2, 0.98, 0, 12.0, 0.35, 2.5));                                  // footplate
  body.push(part(cylX(1.05, 6.4), bl, 1.4, 2.3, 0));                                          // boiler
  body.push(part(cylX(1.12, 1.0), bl2, 4.7, 2.3, 0));                                         // smokebox
  for (const bx of [-0.6, 1.2, 3.0]) body.push(part(cylX(1.09, 0.14), br, bx, 2.3, 0));        // brass bands
  body.push(part(new THREE.CylinderGeometry(0.27, 0.27, 1.3, 8), bl2, 4.4, 3.95, 0));           // chimney
  body.push(part(new THREE.CylinderGeometry(0.44, 0.44, 0.22, 8), bl2, 4.4, 4.68, 0));          // flared cap
  body.push(part(new THREE.SphereGeometry(0.55, 10, 8), br, 1.6, 3.2, 0));                     // dome
  body.push(part(new THREE.CylinderGeometry(0.34, 0.34, 0.4, 8), bl, 3.0, 3.2, 0));             // second dome
  body.push(part(BOX, bl, -3.9, 2.6, 0, 3.6, 2.9, 2.6));                                      // cab
  body.push(part(BOX, bl2, -3.9, 4.14, 0, 4.2, 0.18, 3.0));                                   // cab roof
  body.push(part(BOX, bl, -8.4, 1.75, 0, 4.6, 1.5, 2.5));                                     // tender
  body.push(part(BOX, 0x14120f, -8.4, 2.75, 0, 4.0, 0.5, 2.1));                               // coal
  body.push(part(BOX, 0x6a1c14, 5.5, 0.85, 0, 0.3, 0.7, 2.7));                                // buffer beam
  for (const bx of [-0.8, 1.6, 4.0]) for (const sd of [-1, 1]) body.push(part(cylZ(0.8, 0.14), bl2, bx, 1.2, sd * 1.29));        // driving wheels
  for (const sd of [-1, 1]) body.push(part(BOX, br, 1.6, 1.1, sd * 1.46, 4.8, 0.12, 0.1));    // connecting rods
  for (const bx of [-7.4, -8.6, -9.8]) for (const sd of [-1, 1]) body.push(part(cylZ(0.5, 0.14, 8), bl2, bx, 0.8, sd * 1.19));  // tender wheels
  for (let k = 0; k < 4; k++) {
    const cx = -15 - k * 10.3;
    body.push(part(BOX, cr, cx, 2.3, 0, 9.6, 3.0, 2.7));                                      // carriage body
    body.push(part(BOX, 0x2e2c2a, cx, 3.91, 0, 9.8, 0.22, 2.9));                              // roof
    body.push(part(BOX, 0x34322f, cx, 4.12, 0, 8.8, 0.3, 1.5));                              // clerestory
    body.push(part(BOX, bl2, cx, 0.55, 0, 8.6, 0.5, 2.0));                                   // underframe
    for (const sd of [-1, 1]) for (const ex of [-4.5, 4.5]) body.push(part(BOX, 0x24201e, cx + ex, 1.75, sd * 1.37, 0.9, 2.3, 0.06));   // doors
    for (const bx of [-3.3, 3.3]) for (const ax of [-0.9, 0.9]) for (const sd of [-1, 1]) body.push(part(cylZ(0.45, 0.1, 8), bl2, cx + bx + ax, 0.5, sd));   // bogies
    if (k < 3) body.push(part(BOX, bl2, cx - 5.15, 1.1, 0, 0.7, 0.3, 0.3));                  // couplings
  }
  body.push(part(BOX, bl2, -12.4, 1.1, 0, 1.6, 0.3, 0.3));
  for (const sd of [-1, 1]) for (const wx of [-3.3, -4.6]) glow.push(part(BOX, 0xffb860, wx, 2.4, sd * 1.31, 0.9, 0.8, 0.1));       // cab windows
  glow.push(part(BOX, 0xff7a20, -3.9, 0.85, 0, 2.0, 0.7, 2.9));                               // the firebox glow under the cab
  glow.push(part(BOX, 0xfff0c0, 5.1, 3.45, 0, 0.35, 0.7, 0.5));                               // the headlamp
  for (let k = 0; k < 4; k++) { const cx = -15 - k * 10.3; for (const sd of [-1, 1]) for (let pn = 0; pn < 6; pn++) glow.push(part(BOX, 0xffc070, cx - 3.45 + pn * 1.38, 2.45, sd * 1.36, 1.1, 1.1, 0.12)); }   // six lit panes a side
  glow.push(part(BOX, 0xff3a20, -51.1, 1.35, 0, 0.5, 0.7, 0.7));                              // the red tail lamp
  const bodyMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  bodyMat.userData.roofSnow = true;   // keep the far trains' dark roofs: roofsnow.js leaves this material alone
  const grp = new THREE.Group();
  for (const [geos, mat] of [[body, bodyMat], [glow, new THREE.MeshBasicMaterial({ vertexColors: true })]]) {
    const mesh = new THREE.Mesh(mergeGeometries(geos), mat);
    mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = false; grp.add(mesh);
  }
  grp.rotation.y = Math.PI / 2;   // local +x (the front) now points to -z: the train runs south to north, towards the station
  grp.position.set(ARCH_X, DECK_Y, S0);
  grp.visible = false;
  return grp;
}

export function createArchTrain(scene) {
  const grp = buildTrain(); scene.add(grp);
  let lamp = null, lampBase = 0;
  const st = { passing: false, s: S0, cool: 0, armed: false, t: 0, tutDone: false, firstDone: false, prevD: Infinity, lead: 0, fired: 0, tut: false };
  function launch(s0, peakAt) {
    st.passing = true; st.armed = false; st.s = s0; grp.visible = true; grp.position.set(ARCH_X, DECK_Y, s0); st.fired++;
    try { A.trainPass(peakAt + 7, peakAt, 0.9); } catch (e) { /* silent */ }   // the rumble peaks as the engine draws over the arch
    if (!lamp) { lamp = scene.getObjectByName('archLamp'); if (lamp) lampBase = lamp.intensity; }
  }
  return {
    group: grp, state: st,
    // tutStep: the tutorial step while it runs (0 = not running). While it runs only the approach trigger applies, so the train comes exactly once per run.
    update(dt, player, live, tutStep = 0) {
      st.t += dt; if (st.cool > 0) st.cool -= dt;
      if (tutStep === 1) st.tutDone = false;   // a new tutorial run (first start, or a reset back to step 1) re-arms the one-off
      st.tut = tutStep > 0;
      if (tutStep > 0) {
        if (!st.passing && live && !st.tutDone && tutStep >= 3) {
          const d = Math.hypot(player.pos.x - ARCH_X, player.pos.z - ARCH_Z);
          if (d <= APPROACH) {
            st.tutDone = true; st.firstDone = true; st.lead = Math.max(LEAD_MIN, d / RUN);
            launch(Math.min(S0_MAX, ARCH_Z + SPEED * st.lead), st.lead);
          }
        }
      }
      const p = player.pos, dA = Math.hypot(p.x - ARCH_X, p.z - ARCH_Z), closing = dA < st.prevD - 1e-3; st.prevD = dA;
      if (tutStep === 0 && !st.passing && live && !st.firstDone && p.y < 2.5 && dA <= FIRST_R && (closing || dA < 2.5)) {
        st.firstDone = true; st.lead = Math.max(LEAD_MIN, dA / Math.max(1.5, Math.min(RUN, player.speed || RUN)));
        launch(Math.min(S0_MAX, ARCH_Z + SPEED * st.lead), st.lead);
      }
      const inZone = p.x > ZONE.x0 && p.x < ZONE.x1 && p.z > ZONE.z0 && p.z < ZONE.z1 && p.y < 2.5;
      if (!inZone) st.armed = true;   // re-arm only once the player has been outside the passage
      if (!st.passing) {
        if (tutStep === 0 && live && st.armed && inZone && st.cool <= 0) {
          launch(S0, 3.2);   // (t = (S0 - ARCH_Z) / SPEED = 2.84 s to the arch)
        }
        return;
      }
      st.s -= SPEED * dt;
      grp.position.z = st.s;
      if (lamp) { const d = Math.abs(st.s - ARCH_Z); lamp.intensity = d < 16 ? lampBase * (0.7 + 0.3 * Math.abs(Math.sin(st.t * 31) * Math.sin(st.t * 17.3))) : lampBase; }   // the lamp shudders while the train is over the arch
      if (st.s < S_END) { st.passing = false; grp.visible = false; st.cool = COOLDOWN; if (lamp) lamp.intensity = lampBase; }
    },
  };
}
