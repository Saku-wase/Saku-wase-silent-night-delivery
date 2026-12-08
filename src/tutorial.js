// The street tutorial (phase 'street', before the ladder): the night walk from the station. crouch (market ruin) -> hide (alley) -> run (main road) -> inspect (No. 28).
// A drunk and a constable are scripted along the lane; "being seen" is a plain view-cone / distance / crouch / cover test. A failure is gentle:
// a line, a fade, and the player is put back at the start of that step. The tutorial is skipped once finished (localStorage) and can be forced with
// ?tutorial / ?notutorial. All meshes exist from the start (so the shader prewarm covers them) and are only shown while the tutorial runs.
import * as THREE from 'three';
import { drunkSees as dvSees, susStep, SUS } from './drunkview.js';
import { makeMaterials, buildDrunk, buildDrunkLamp, buildConstable, animateWalk, buildBeam, buildBarrow, buildBarrel, nameplateTex, BEAM } from './streetnpc.js';
import { TUT_START, MARKET_COVERS, DRUNK_POST, DRUNK_WANDER, BARROW as BARROW_P, BARREL as BARREL_P, MOUTH, WATCH, ARCH_X, ALLEY_X, DRAY } from './stage.js';

const FLAG = 'snd_tutorial_done';
export function tutorialWanted() {
  const q = location.search;
  if (/[?&]notutorial/.test(q)) return false;
  if (/[?&]tutorial/.test(q)) return true;
  try { return localStorage.getItem(FLAG) !== '1'; } catch (e) { return true; }
}
export function tutorialDone(v) { try { if (v) localStorage.setItem(FLAG, '1'); else localStorage.removeItem(FLAG); } catch (e) { /* ignore */ } }

// world layout (see stage.js): market ruin x -72..-34.5 z -81..-52, alley x -57..-53 z -52..-9 then east along z -13..-9, main road x -34.5..-21.3, arch into the lane
const BARROW = { x: BARROW_P.x, z: BARROW_P.z, hx: BARROW_P.hx, hz: BARROW_P.hz, h: BARROW_P.h };   // low cover: hides a crouching player, not a standing one
const BARREL = { x: BARREL_P.x, z: BARREL_P.z, r: BARREL_P.r };                                      // big enough to climb into (E)
const yawTo = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));
const SPOT = {
  1: { x: TUT_START.x, z: TUT_START.z, yaw: TUT_START.yaw },
  2: { x: ALLEY_X, z: -50.4, yaw: Math.PI },
  3: { x: MOUTH.x, z: MOUTH.z, yaw: yawTo(MOUTH.x, MOUTH.z, ARCH_X, -2.3) },
};
const LOOP = DRUNK_WANDER.pts;   // the drunk's slow loop through the middle of the square
const ALLEY_IN_Z = -49.2;      // step 1 is done once the player is this far into the alley
const WINDOW = 4.6;            // seconds the watchman keeps his back turned
const WATCH_R = 15;            // reach of his lantern (the first constable's is BEAM.R)
const dAng = (a, b) => { let d = a - b; d = Math.atan2(Math.sin(d), Math.cos(d)); return d; };

let drayHinted = false;   // the dray radio hint: once per page load
export function createTutorial(c) {
  const { scene, colliders, interact, G, player, hud, post, A } = c;
  const M = makeMaterials();
  const T = { on: false, step: 0, sub: '', t: 0, clock: 0, seen: 0, who: '', failT: 0, hint: null, stepAt: 0, t3: 0 };

  // ---- props ----
  const barrow = buildBarrow(M), barrel = buildBarrel(M);
  barrow.group.position.set(BARROW.x, 0, BARROW.z); barrel.group.position.set(BARREL.x, 0, BARREL.z);
  const covers = [{ x0: BARROW.x - BARROW.hx, x1: BARROW.x + BARROW.hx, z0: BARROW.z - BARROW.hz, z1: BARROW.z + BARROW.hz, full: false },
    ...MARKET_COVERS.map(v => ({ x0: v.x0, x1: v.x1, z0: v.z0, z1: v.z1, full: false })),
    { x0: BARREL.x - BARREL.r, x1: BARREL.x + BARREL.r, z0: BARREL.z - BARREL.r, z1: BARREL.z + BARREL.r, full: true }];
  const colls = [covers[0], covers[covers.length - 1]].map((v, i) => ({ x0: v.x0, x1: v.x1, z0: v.z0, z1: v.z1, y0: 0, y1: i ? 1.5 : BARROW.h }));
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const mkHit = (w, h, d, x, y, z, action, label) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hitMat); m.position.set(x, y, z); m.userData = { action, label }; m.updateMatrixWorld(true); scene.add(m); return m; };
  const barrelHit = mkHit(1.1, 1.6, 1.1, BARREL.x, 0.8, BARREL.z, 'hide_barrel', '樽');
  const plateHit = mkHit(0.5, 0.36, 0.16, 6.5, 1.45, -0.5, 'inspect_plate', '真鍮の表札');
  const boxHit = mkHit(0.56, 0.3, 0.14, 5.5, 1.08, -0.47, 'inspect_box', '郵便受け');
  const barrelHide = { id: 'barrel', label: '樽', x: BARREL.x, z: BARREL.z, y: 0, yaw: -Math.PI * 3 / 4, exit: { x: BARREL.x + 0.15, z: BARREL.z + 1.6 }, mesh: barrelHit };
  const brass = new THREE.MeshLambertMaterial({ color: 0x8a6a2a });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), new THREE.MeshLambertMaterial({ map: nameplateTex() })); plate.position.set(6.5, 1.45, -0.44); plate.rotation.y = Math.PI;
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.02), brass); slot.position.set(5.5, 1.08, -0.375);
  const letter = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.2), new THREE.MeshLambertMaterial({ color: 0xe6dcc0, side: THREE.DoubleSide })); letter.position.set(5.52, 1.0, -0.4); letter.rotation.set(-0.35, Math.PI, 0.1);
  const frontBits = [plate, slot, letter];
  const drunk = buildDrunk(M), dlamp = buildDrunkLamp(), cons = buildConstable(M), beam = buildBeam();
  const D = { x: 0, z: 0, h: 0, sus: 0, mode: 'off', t: 0, ph: 0, said: {}, pauseT: 0, stride: 0, wp: 0, move: 0, alert: 0, head: 0, talkT: 0, lineI: 0, gaze: 0 };
  const C = { x: 0, z: 0, h: 0, mode: 'off', t: 0, ph: 0, said: {}, pauseT: 0, stride: 0, by: 0, clock: 0, R: BEAM.R, amp: 0.42, moving: false, facing: 'north' };
  const props = [barrow.group, barrel.group, ...frontBits, drunk.root, dlamp.glow, dlamp.pool, cons.root, beam.fan, beam.cone];
  props.forEach(o => { scene.add(o); o.visible = false; });
  colls.forEach(k => { k.y1 = -10; k.y0 = -20; colliders.push(k); });
  const setColl = (on) => colls.forEach((k, i) => { k.y0 = on ? 0 : -20; k.y1 = on ? (i ? 1.5 : BARROW.h) : -10; });
  const setHits = (list, on) => list.forEach(m => { const i = interact.indexOf(m); if (on && i < 0) interact.push(m); else if (!on && i >= 0) interact.splice(i, 1); });

  const say = (who, text, ms = 2600) => hud.say(who, text, ms);
  const key = (html) => { if (T.hint !== html) { T.hint = html; hud.tutKey(html); } };

  // ---- seeing ----
  // the drunk wanders the middle of the square and sweeps his head: a 100 deg cone, 10.5 m, along his current heading D.h (src/drunkview.js; was 150 deg / 16 m).
  // Standing in it fills his suspicion meter (D.sus, '?' over his head and the HUD eye); he only sees you at SUS.fail (1.5 s). Crouched: seen too, unless low cover blocks the line.
  function drunkSees() { return dvSees(D, { x: player.pos.x, z: player.pos.z, crouch: player.crouch, hidden: player.hidden }, covers); }
  const qMark = document.createElement('div'); qMark.textContent = '?'; qMark.style.cssText = 'position:fixed;left:0;top:0;z-index:12;pointer-events:none;font:700 34px Georgia,serif;color:#f0d890;text-shadow:0 0 8px #000,0 2px 3px #000;display:none;will-change:transform,opacity'; document.body.appendChild(qMark);
  const _qp = new THREE.Vector3();
  function susFrame(on) {
    const s = D.sus, show = on && s > SUS.show && T.sub === 'drunk' && c.camera;
    if (show) {
      _qp.set(D.x, 2.35, D.z).project(c.camera);
      if (_qp.z < 1) { const k = Math.min(1, s / SUS.fail); qMark.style.display = 'block'; qMark.style.opacity = (0.35 + 0.65 * k).toFixed(2); qMark.style.transform = `translate3d(${((_qp.x + 1) / 2 * innerWidth - 8).toFixed(0)}px,${((1 - _qp.y) / 2 * innerHeight - 34).toFixed(0)}px,0) scale(${(0.8 + 0.5 * k).toFixed(2)})`; } else qMark.style.display = 'none';
    } else if (qMark.style.display !== 'none') qMark.style.display = 'none';
  }

  // the constable: the lit fan of his lantern counts at any posture and over low cover; a standing player is also seen in front of him up to 4.5 m
  function constableSees() {
    if (player.hidden) return false;
    if (player.pos.x > -21.4) return false;                 // already behind the viaduct wall
    const dx = player.pos.x - C.x, dz = player.pos.z - C.z, d = Math.hypot(dx, dz);
    if (d < 0.6) return true;
    const a = Math.atan2(dx, dz);
    if (d < C.R && Math.abs(dAng(a, C.by)) < BEAM.HALF) return true;
    if (!player.crouch && d < 4.5 && Math.abs(dAng(a, C.h)) < 1.0) return true;
    return false;
  }

  // ---- actors ----
  function placeActor(n, a) { n.root.position.set(a.x, 0, a.z); n.root.rotation.y = a.h; }
  function stepSound(a, vol, dt, every) { a.stride -= dt; if (a.stride <= 0 && A) { a.stride = every; const d = Math.hypot(a.x - player.pos.x, a.z - player.pos.z); if (d < 22) A.step('walk', vol * Math.max(0.15, 1 - d / 22)); } }
  const _v = new THREE.Vector3();
  function updateDrunk(dt) {
    D.t += dt;
    const W = DRUNK_WANDER, P = W.pts, tgt = P[D.wp % P.length];
    let moving = false;
    if (D.pauseT > 0) { D.pauseT -= dt; if (D.pauseT <= 0) D.wp++; }
    else {
      const dx = tgt[0] - D.x, dz = tgt[1] - D.z, d = Math.hypot(dx, dz), st = Math.min(d, W.speed * dt);
      if (d < 0.05) { D.pauseT = W.pause; D.said.corner = (D.said.corner || 0) + 1; D.talkT = Math.min(D.talkT, 0.4); }
      else { D.x += dx / d * st; D.z += dz / d * st; D.travel = Math.atan2(dx, dz); moving = true; }
    }
    D.move += ((moving ? 1 : 0) - D.move) * Math.min(1, dt * 3);
    // heading: the way he is stumbling, plus a head sweep that is wide while he stands about (this is what the view cone follows)
    const amp = 1.5 + 0.4 * (1 - D.move);
    let base = (D.travel === undefined ? Math.PI : D.travel) + amp * Math.sin(D.t * 1.05) + 0.3 * Math.sin(D.t * 0.37);
    // footsteps: a standing player who is walking or running within 14 m is heard, and he turns to look (a crouched one makes no noise)
    const ex = player.pos.x - D.x, ez = player.pos.z - D.z;
    const hear = !player.crouch && !player.hidden && player.speed > 1.5 && Math.hypot(ex, ez) < 14 ? 1 : 0;
    D.alert += (hear - D.alert) * Math.min(1, dt * 2.2);
    D.h = base + dAng(Math.atan2(ex, ez), base) * D.alert;
    D.ph += dt * 3.2 * (0.25 + D.move);
    animateWalk(drunk, D.ph, 0.1 + 0.6 * D.move, 0.12 * Math.sin(D.t * 1.7) + 0.04);
    drunk.tilt.rotation.x = 0.06 + 0.08 * Math.sin(D.t * 1.1);
    placeActor(drunk, D);
    D.talkT -= dt;
    if (D.talkT <= 0) {
      const lines = ['ひっく……メリー……くりすま……', 'うぃ〜……さんたさん……どこ行ったぁ……ひっく', 'もう一杯だけ……ひっく……', 'おれのランタン……あったかいなぁ……', 'ん〜？ 今、赤いのが……ひっく……'];
      say('酔っぱらい', lines[D.lineI++ % lines.length], 3000); A.hiccup(); setTimeout(() => A.hiccup(), 1500); D.talkT = 9;
    }
    if (moving) stepSound(D, 0.5, dt, 0.8);
    lampFrame();
  }
  // the lantern in his left hand: halo billboard + faint warm pool on the ground follow it (no real light)
  function lampFrame() {
    drunk.root.updateMatrixWorld(true); drunk.lamp.getWorldPosition(_v);
    const fl = 0.9 + 0.1 * Math.sin(D.t * 9.1) * Math.sin(D.t * 5.3);
    dlamp.glow.position.copy(_v); dlamp.glow.quaternion.copy(c.camera ? c.camera.quaternion : dlamp.glow.quaternion); dlamp.glow.scale.setScalar(1.7 * fl);
    dlamp.pool.position.set(_v.x, 0.035, _v.z); dlamp.pool.scale.setScalar(5.2 * fl);
    dlamp.glow.visible = dlamp.pool.visible = true;
  }
  // the lantern: model, ground fan and fog cone follow his hand (scaled to his reach)
  function lanternFrame() {
    C.by = C.h + C.amp * Math.sin(C.clock * 1.5 + 0.7);
    animateWalk(cons, C.ph, C.moving ? 0.85 : 0.05, 0);
    placeActor(cons, C);
    const fx = Math.sin(C.h), fz = Math.cos(C.h), rx = Math.cos(C.h), rz = -Math.sin(C.h), k = C.R / BEAM.R;
    const lx = C.x + fx * 0.58 + rx * 0.27, lz = C.z + fz * 0.58 + rz * 0.27;
    beam.fan.position.set(lx, 0.04, lz); beam.fan.rotation.y = C.by; beam.fan.scale.set(k, 1, k);
    beam.cone.position.set(lx, 0.97, lz); beam.cone.rotation.set(Math.atan2(0.85, C.R), C.by, 0); beam.cone.scale.setScalar(k);
    beam.fan.visible = beam.cone.visible = true;
  }
  const consOff = () => { C.mode = 'off'; cons.root.visible = beam.fan.visible = beam.cone.visible = false; };
  // step 2: scan at the bend, north to the market mouth, scan, back south, round the bend and out onto the main road
  function updatePatrol(dt) {
    C.t += dt; C.clock += dt; C.moving = false;
    const sp = C.mode === 'north' ? 2.0 : 2.6;
    if (C.mode === 'scan0') { C.pauseT -= dt; C.amp = 0.8; C.h = Math.PI; if (C.pauseT <= 0) { C.mode = 'north'; C.amp = 0.42; } }
    else if (C.mode === 'north') { C.moving = true; C.h = Math.PI; C.z -= sp * dt; if (C.z <= -46) { C.mode = 'scanN'; C.pauseT = 2.6; say('巡査', '……異常なし、と。', 2400); } }
    else if (C.mode === 'scanN') { C.pauseT -= dt; C.amp = 0.95; if (C.pauseT <= 0) { C.mode = 'south'; C.amp = 0.42; } }
    else if (C.mode === 'south') {
      C.moving = true; C.h = 0; C.z += sp * dt; C.amp = 0.42;
      if (C.z > BARREL.z + 6 && !C.said.out) { C.said.out = 1; mentor('行ったな。……樽から出ていい。足音を殺して、あとをつけろ。', 3600); key('<kbd>E</kbd> 樽から出る ― 巡査の後ろを、距離をあけて'); }
      if (C.z >= -11) { C.mode = 'bend'; C.z = -11; }
    } else if (C.mode === 'bend') { C.moving = true; C.h = Math.PI / 2; C.x += sp * dt; C.z = -11; if (C.x >= -37.5) { consOff(); return true; } }
    if (C.mode !== 'bend') C.x = ALLEY_X + 0.15 * Math.sin(C.t * 0.6);
    C.ph += dt * (C.moving ? 4.6 : 1.2);
    lanternFrame();
    if (C.moving) stepSound(C, 1.15, dt, 0.5);
    return false;
  }
  // step 3: the watchman on the main road. Faces north (lantern sweeping up the road), then turns his back for a few seconds
  function updateWatch(dt) {
    C.t += dt; C.clock += dt; C.moving = false;
    const goal = C.facing === 'away' ? 0.15 : Math.PI - 0.2;   // facing north, a little toward the arch side
    C.h += dAng(goal, C.h) * Math.min(1, dt * 4.5);
    C.amp = C.facing === 'away' ? 0.3 : 0.6;
    C.x = WATCH.x; C.z = WATCH.z;
    C.ph += dt * 1.2;
    lanternFrame();
  }
  const spawnWatch = () => { Object.assign(C, { x: WATCH.x, z: WATCH.z, h: Math.PI, by: Math.PI, mode: 'watch', t: 0, ph: 0, said: {}, stride: 0, clock: 0, R: WATCH_R, amp: 0.42, moving: false, facing: 'north' }); cons.root.visible = true; lanternFrame(); };
  const spawnPatrol = () => { Object.assign(C, { x: ALLEY_X, z: -14.2, h: Math.PI, by: Math.PI, mode: 'scan0', t: 0, ph: 0, said: {}, stride: 0, clock: 0, R: BEAM.R, amp: 0.8, pauseT: 2.2, moving: false }); cons.root.visible = true; lanternFrame(); };
  function spawnDrunk() {
    Object.assign(D, { sus: 0, mode: 'wander', x: DRUNK_WANDER.pts[0][0], z: DRUNK_WANDER.pts[0][1], t: 0, ph: 0, said: {}, pauseT: 1.0, stride: 0, wp: 1, move: 0, alert: 0, travel: undefined, talkT: 3, lineI: 0 }); drunk.root.visible = true; updateDrunk(0);
  }
  const hideActors = () => { D.mode = C.mode = 'off'; D.sus = 0; qMark.style.display = 'none'; drunk.root.visible = dlamp.glow.visible = dlamp.pool.visible = cons.root.visible = beam.fan.visible = beam.cone.visible = false; };

  // ---- the steps ----
  function mentor(line, ms = 3800) { c.radioNow([line, ms]); }
  function objectives() {
    const s = T.step;
    return [{ text: '屋台の陰でしゃがみ、市場の南の路地へ（C）', done: s > 1 }, { text: '巡査から、路地の樽に隠れる（E）', done: s > 2 },
      { text: '巡査が背を向けたら、高架まで走る（Shift）', done: s > 3 }, { text: '28番地の表札と郵便受けを調べる（E）', done: false }];
  }
  function setStep(n) { T.step = n; T.t = 0; T.seen = 0; T.sub = ''; c.objectives(); }
  function begin() {
    T.on = true; T.clock = 0; hideActors(); T.hint = null; hud.tutKey(null);
    setColl(true); setHits([barrelHit], true);
    setStep(1); T.sub = 'wait'; T.cue1 = 2.5;
    frontBits.forEach(o => { o.visible = false; });
  }
  function cueStep1() {
    T.sub = 'drunk'; spawnDrunk(); key('<kbd>C</kbd> しゃがむ ― 広場の端の屋台や荷車の陰を、しゃがんで進む');
    mentor('酔っぱらいが広場をうろついてる。端の屋台の陰を、しゃがんで回り込め（C）。', 5000);
  }
  function startStep2() {
    setStep(2); T.sub = 'pre'; key(null); hideActors();
    mentor('……いいぞ。気づかれていない。その路地に入れ。', 3000);
  }
  function cueStep2() {
    T.sub = 'cons'; spawnPatrol(); key('<kbd>E</kbd> 樽に隠れる ― しゃがむだけでは見つかる');
    mentor('巡査だ。しゃがむだけじゃ見つかる。そこの樽に隠れろ（E）');
  }
  function startStep3(retry) {
    setStep(3); T.sub = retry ? 'wait' : 'walk'; T.t3 = 0; T.said3 = !!retry; key(null); hideActors();
    if (retry) { leaveHideSilently(); player.place(SPOT[3].x, SPOT[3].z, SPOT[3].yaw); player.crouch = false; player.eye = 1.55; }
    spawnWatch();
    if (retry) { key('<kbd>Shift</kbd> 走る ― 向きを変えた隙に、高架のアーチまで'); mentor('……もう一度だ。向きを変えた隙に、一気に走れ。', 3600); }
    else mentor('路地の出口まで進め。……大通りに、もう一人いる。', 3600);
  }
  function startStep4() {
    setStep(4); T.sub = 'inspect'; hideActors(); setHits([plateHit, boxHit], true); frontBits.forEach(o => { o.visible = true; });
    key('<kbd>E</kbd> 表札と郵便受けを調べる');
    mentor('よし、抜けたな。高架の先、28番地の表札と、郵便受けを調べろ（E）。', 4200);
  }
  function finish() {
    T.on = false; T.step = 5; key(null); tutorialDone(true); setHits([barrelHit, plateHit, boxHit], false);
    c.objectives();
    c.radio('調べたことは、帳簿に書かれる。<b>Tab</b>で開ける。', 4200);
    c.noEntryHint();
    key('<kbd>Tab</kbd> 帳簿'); setTimeout(() => { if (!T.on) key(null); }, 9000);
  }
  let inBarrel = false;
  const barrelInside = (on) => { if (on) { inBarrel = true; barrel.group.visible = false; } else if (inBarrel) { inBarrel = false; barrel.group.visible = T.on; } };
  function leaveHideSilently() { if (G.hide) c.leaveHide(true); }
  // the few real tutorial meshes are only drawn where they could be seen
  function placeProps() {
    const px = player.pos.x, pz = player.pos.z;
    barrow.group.visible = T.on && pz < -40 && px < -20;
    if (!inBarrel) barrel.group.visible = T.on && px < -40 && pz > -62 && pz < 0;
  }

  // ---- failing: a line, a fade, back to the start of the step ----
  function fail(who) {
    if (G.state !== 'play') return;
    T.who = who; T.failT = 0; T.hidFail = !!player.hidden; G.state = 'tutfail'; player.keys = {}; G.eHeld = false; hud.prompt(null); hud.ring(0); key(null); qMark.style.display = 'none';
    const a = who === 'drunk' ? D : C, n = who === 'drunk' ? drunk : cons;
    a.h = Math.atan2(player.pos.x - a.x, player.pos.z - a.z); placeActor(n, a); if (who === 'cons') { C.by = C.h; C.amp = 0; lanternFrame(); }
    if (who === 'drunk') { say('酔っぱらい', 'おお？ サンタだぁ〜 ひっく', 3000); A.hiccup(); }
    else say('巡査', T.hidFail ? 'ん？ この樽、妙に重いな……' : 'おい、そこの赤いの！', 3000);
  }
  function failFrame(dt) {
    T.failT += dt; const t = T.failT;
    if (t < 1.5) { post.uniforms.fade.value = 0; return; }
    if (t < 2.2) { post.uniforms.fade.value = (t - 1.5) / 0.7; return; }
    if (!T.reset) { T.reset = true; resetStep(); }
    if (t < 2.9) { post.uniforms.fade.value = 1 - (t - 2.2) / 0.7; return; }
    post.uniforms.fade.value = 0; T.reset = false; G.state = 'play';
  }
  function resetStep() {
    leaveHideSilently(); player.crouch = false; player.eye = 1.55; player.keys = {}; hud.prompt(null);
    if (T.step === 1) { T.fails1 = (T.fails1 || 0) + 1; hideActors(); player.place(SPOT[1].x, SPOT[1].z, SPOT[1].yaw); T.t = 0; T.sub = 'wait'; T.seen = 0; T.cue1 = 6.5; }
    else if (T.step === 2) { hideActors(); player.place(SPOT[2].x, SPOT[2].z, SPOT[2].yaw); T.t = 0; T.sub = 'pre'; T.seen = 0; }
    else if (T.step === 3) { startStep3(true); return; }
    c.radio(T.step === 1 ? (T.fails1 >= 2 ? '屋台の陰をしゃがんで進め（C）。' : '見つかったか。……もう一度だ。屋台や荷車の陰で、しゃがめ（C）。') : '落ち着け。もう一度だ。しゃがむだけでは足りない。樽に隠れろ（E）。', 3800);
  }

  // ---- per frame (only while G.state === 'play' on the street) ----
  function update(dt) {
    placeProps();
    if (!T.on) return;
    T.t += dt;
    if (qMark.style.display !== 'none' && !(T.step === 1 && T.sub === 'drunk')) qMark.style.display = 'none';
    const s = T.step, px = player.pos.x, pz = player.pos.z;
    if (!drayHinted && s <= 2 && pz < DRAY.z && Math.hypot(px - DRAY.x, pz - DRAY.z) < DRAY.hint) { drayHinted = true; c.radioNow(['通りはビール馬車がひっくり返って塞がってる。広場を抜けて、路地から回れ。', 4600]); }
    if (s === 1) {
      if (T.sub === 'wait' && T.t >= (T.cue1 || 9)) cueStep1();
      else if (T.sub === 'drunk') {
        updateDrunk(dt);
        D.sus = susStep(D.sus, drunkSees(), dt); T.seen = D.sus; susFrame(true);
        if (D.sus >= SUS.fail) { fail('drunk'); return; }
        if (pz > ALLEY_IN_Z && pz < -40 && px > -57.4 && px < -52.6) startStep2();
      }
    } else if (s === 2) {
      if (T.sub === 'pre' && T.t >= 1.6) cueStep2();
      else if (T.sub === 'cons') {
        const done = updatePatrol(dt);
        if (constableSees()) T.seen += dt; else T.seen = Math.max(0, T.seen - dt * 1.5);
        if (T.seen > 0.35) { fail('cons'); return; }
        if (done) startStep3(false);
      }
    } else if (s === 3) {
      if (px >= ARCH_X && Math.abs(pz + 2.3) < 2.4) { startStep4(); return; }
      updateWatch(dt);
      if (constableSees()) T.seen += dt; else T.seen = Math.max(0, T.seen - dt * 1.5);
      if (T.seen > 0.35) { fail('cons'); return; }
      if (T.sub === 'walk' && px >= -37.2 && pz > -16) { T.sub = 'wait'; T.t3 = 0; C.facing = 'north'; mentor('見ろ。ランタンの光が、通りを掃いている。あの男が背を向けたら、高架のアーチまで走れ。', 4600); key('<kbd>Shift</kbd> 走る ― 向きを変えた隙に、高架のアーチまで'); }
      else if (T.sub === 'wait') { T.t3 += dt; if (T.t3 >= (T.said3 ? 3.5 : 5.5)) { T.sub = 'go'; T.t3 = 0; C.facing = 'away'; T.said3 = true; mentor('今だ、走れ（Shift）！', 2400); } }
      else if (T.sub === 'go') { T.t3 += dt; if (T.t3 >= WINDOW) { T.sub = 'wait'; T.t3 = 0; C.facing = 'north'; } }
    }
  }

  // ---- the front of No. 28 ----
  function inspect(which) {
    if (!T.on || T.step !== 4) return;
    if (which === 'plate') { hud.toast('真鍮の表札　<b>J. HARTLEY</b><br>ハートリー家の家だ。', 3600); T.plate = true; return; }
    c.showLetter('ハートリーさま方\nエミリー（7さい）へ\n教会学校より\nクリスマスの お菓子を\nお届けします<small>聖メアリー教会</small>', () => { c.writeStreetLine(); finish(); });
  }
  function skipAll() { T.on = false; T.step = 5; hideActors(); setHits([barrelHit, plateHit, boxHit], false); key(null); props.forEach(o => { o.visible = false; }); }

  return {
    T, M, D, C, covers, barrelHide, props, begin, barrelInside, update, failFrame, objectives, inspect, skipAll, fail, key, setStep, startStep2, startStep3, startStep4, cueStep1, cueStep2, drunkSees, constableSees, placeProps,
    get on() { return T.on; }, get step() { return T.step; },
    stats() { return { drunk: drunk.tris, cons: cons.tris, barrow: barrow.tris, barrel: barrel.tris }; },
    zone: ARCH_X, window: WINDOW, spots: SPOT, BARROW, BARREL, LOOP, MOUTH, WATCH,
  };
}
