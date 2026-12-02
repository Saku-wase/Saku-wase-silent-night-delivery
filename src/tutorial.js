// The street tutorial (phase 'street', before the ladder): crouch -> hide -> run -> inspect.
// A drunk and a constable are scripted along the lane; "being seen" is a plain view-cone / distance / crouch / cover test. A failure is gentle:
// a line, a fade, and the player is put back at the start of that step. The tutorial is skipped once finished (localStorage) and can be forced with
// ?tutorial / ?notutorial. All meshes exist from the start (so the shader prewarm covers them) and are only shown while the tutorial runs.
import * as THREE from 'three';
import { makeMaterials, buildDrunk, buildConstable, animateWalk, buildBeam, buildBarrow, buildBarrel, nameplateTex, BEAM } from './streetnpc.js';

const FLAG = 'snd_tutorial_done';
export function tutorialWanted() {
  const q = location.search;
  if (/[?&]notutorial/.test(q)) return false;
  if (/[?&]tutorial/.test(q)) return true;
  try { return localStorage.getItem(FLAG) !== '1'; } catch (e) { return true; }
}
export function tutorialDone(v) { try { if (v) localStorage.setItem(FLAG, '1'); else localStorage.removeItem(FLAG); } catch (e) { /* ignore */ } }

// world layout (the lane runs along x; our facade is z = -0.42, the far shops start at z = -3.9; the arch at the start is x -21..-17)
const BARROW = { x: -8.6, z: -2.55, hx: 0.75, hz: 0.5, h: 1.2 };       // low cover: hides a crouching player, not a standing one
const BARREL = { x: -16.0, z: -3.4, r: 0.52 };                          // big enough to climb into (E): the same hide mechanic as the curtains
const SPOT = { 1: { x: -19.8, z: -2.3, yaw: -Math.PI / 2 }, 2: { x: -11.4, z: -2.6, yaw: Math.PI / 2 }, 3: { x: -16.0, z: -1.7, yaw: -Math.PI / 2 } };
const ZONE_X = 2.2;            // "the front of No. 28": past this x on the street
const WINDOW = 8;            // seconds to get there once the constable has gone
const EXIT_X = -23.6;          // NPCs walk out under the railway arch into the fog and are gone here
// ground height of the lane at world z (same crown as clutter.js: pavement top 0.12, shallow road)
const smooth01 = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const groundY = (z) => { if (z > -1.1 || z < -3.5) return 0.12; const s = Math.abs(z + 2.3); return (s < 0.16 ? -0.04 + 0.02 * (s / 0.16) ** 2 : -0.02 + 0.055 * smooth01(0.16, 0.75, s) - 0.015 * smooth01(0.75, 1.3, s)) + 0.005; };
const dAng = (a, b) => { let d = a - b; d = Math.atan2(Math.sin(d), Math.cos(d)); return d; };

export function createTutorial(c) {
  const { scene, colliders, interact, G, player, hud, post, A } = c;
  const M = makeMaterials();
  const T = { on: false, step: 0, sub: '', t: 0, clock: 0, seen: 0, who: '', failT: 0, hint: null, stepAt: 0 };

  // ---- props ----
  const barrow = buildBarrow(M), barrel = buildBarrel(M);
  barrow.group.position.set(BARROW.x, groundY(BARROW.z), BARROW.z); barrel.group.position.set(BARREL.x, groundY(BARREL.z), BARREL.z);
  const covers = [{ x0: BARROW.x - BARROW.hx, x1: BARROW.x + BARROW.hx, z0: BARROW.z - BARROW.hz, z1: BARROW.z + BARROW.hz, full: false },
    { x0: BARREL.x - BARREL.r, x1: BARREL.x + BARREL.r, z0: BARREL.z - BARREL.r, z1: BARREL.z + BARREL.r, full: true }];
  const colls = covers.map((v, i) => ({ x0: v.x0, x1: v.x1, z0: v.z0, z1: v.z1, y0: 0, y1: i ? 1.5 : BARROW.h }));
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const mkHit = (w, h, d, x, y, z, action, label) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hitMat); m.position.set(x, y, z); m.userData = { action, label }; m.updateMatrixWorld(true); scene.add(m); return m; };
  const barrelHit = mkHit(1.1, 1.6, 1.1, BARREL.x, 0.8, BARREL.z, 'hide_barrel', '樽');
  const plateHit = mkHit(0.5, 0.36, 0.16, 6.5, 1.45, -0.5, 'inspect_plate', '真鍮の表札');
  const boxHit = mkHit(0.56, 0.3, 0.14, 5.5, 1.08, -0.47, 'inspect_box', '郵便受け');
  const hits = [barrelHit, plateHit, boxHit];
  const barrelHide = { id: 'barrel', label: '樽', x: BARREL.x, z: BARREL.z, y: 0, yaw: -Math.PI * 3 / 4, exit: { x: BARREL.x + 0.15, z: BARREL.z + 1.6 }, mesh: barrelHit };
  // nameplate, letterbox slot and the letter sticking out of it (on No. 28's front)
  const brass = new THREE.MeshLambertMaterial({ color: 0x8a6a2a });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), new THREE.MeshLambertMaterial({ map: nameplateTex() })); plate.position.set(6.5, 1.45, -0.44); plate.rotation.y = Math.PI;
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.02), brass); slot.position.set(5.5, 1.08, -0.375);
  const letter = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.2), new THREE.MeshLambertMaterial({ color: 0xe6dcc0, side: THREE.DoubleSide })); letter.position.set(5.52, 1.0, -0.4); letter.rotation.set(-0.35, Math.PI, 0.1);
  const frontBits = [plate, slot, letter];
  // ---- the two actors and the lantern's fake light ----
  const drunk = buildDrunk(M), cons = buildConstable(M), beam = buildBeam();
  const D = { x: 0, z: 0, h: 0, mode: 'off', t: 0, ph: 0, said: {}, pauseT: 0, stride: 0 };
  const C = { x: 0, z: 0, h: 0, mode: 'off', t: 0, ph: 0, said: {}, pauseT: 0, stride: 0, by: 0 };
  const props = [barrow.group, barrel.group, ...frontBits, drunk.root, cons.root, beam.fan, beam.cone];
  props.forEach(o => { scene.add(o); o.visible = false; });
  colls.forEach(k => { k.y1 = -10; k.y0 = -20; colliders.push(k); });
  const setColl = (on) => colls.forEach((k, i) => { k.y0 = on ? 0 : -20; k.y1 = on ? (i ? 1.5 : BARROW.h) : -10; });
  const setHits = (list, on) => list.forEach(m => { const i = interact.indexOf(m); if (on && i < 0) interact.push(m); else if (!on && i >= 0) interact.splice(i, 1); });

  const say = (who, text, ms = 2600) => hud.say(who, text, ms);
  const key = (html) => { if (T.hint !== html) { T.hint = html; hud.tutKey(html); } };

  // ---- seeing ----
  // 2D slab test: does the segment (x0,z0)-(x1,z1) cross the box?
  function segBox(x0, z0, x1, z1, b) {
    let t0 = 0, t1 = 1; const dx = x1 - x0, dz = z1 - z0;
    for (const [p, q0, q1, lo, hi] of [[dx, x0, 0, b.x0, b.x1], [dz, z0, 0, b.z0, b.z1]]) {
      if (Math.abs(p) < 1e-9) { if (q0 < lo || q0 > hi) return false; continue; }
      let a = (lo - q0) / p, e = (hi - q0) / p; if (a > e) { const s = a; a = e; e = s; }
      t0 = Math.max(t0, a); t1 = Math.min(t1, e); if (t0 > t1) return false;
    }
    return true;
  }
  const covered = (nx, nz) => covers.some(v => (v.full || player.crouch) && segBox(nx, nz, player.pos.x, player.pos.z, v));
  // the drunk: a cone of +-55 deg; standing players are seen out to 9 m, a crouching one only from 2.2 m, and low cover hides a crouching player completely
  function drunkSees() {
    if (player.hidden) return false;
    const dx = player.pos.x - D.x, dz = player.pos.z - D.z, d = Math.hypot(dx, dz);
    if (d > (player.crouch ? 2.2 : 9)) return false;
    if (d > 0.9 && Math.abs(dAng(Math.atan2(dx, dz), D.h)) > 0.96) return false;
    return !covered(D.x, D.z);
  }
  // the constable: the lit fan of his bullseye lantern counts at any posture and over low cover; a standing player is also seen in front of him up to 4.5 m
  function beamYaw() { return C.by; }
  function constableSees() {
    if (player.hidden) return false;
    const dx = player.pos.x - C.x, dz = player.pos.z - C.z, d = Math.hypot(dx, dz);
    if (d < 0.6) return true;
    const a = Math.atan2(dx, dz);
    if (d < BEAM.R && Math.abs(dAng(a, beamYaw())) < BEAM.HALF) return true;
    if (!player.crouch && d < 4.5 && Math.abs(dAng(a, C.h)) < 1.0) return true;
    return false;
  }

  // ---- actors ----
  function placeActor(n, a, extra = 0) { n.root.position.set(a.x, groundY(a.z), a.z); n.root.rotation.y = a.h + extra; }
  function stepSound(a, vol, dt, every) { a.stride -= dt; if (a.stride <= 0 && A) { a.stride = every; const d = Math.hypot(a.x - player.pos.x, a.z - player.pos.z); if (d < 22) A.step('walk', vol * Math.max(0.15, 1 - d / 22)); } }
  function updateDrunk(dt) {
    D.t += dt;
    let v = 0;
    if (D.mode === 'walk') v = 1.3 * (0.7 + 0.4 * Math.sin(D.t * 2.1));
    else if (D.mode === 'pause') { D.pauseT -= dt; if (D.pauseT <= 0) D.mode = 'walk'; }
    D.x -= v * dt; D.z = -1.55 + 0.35 * Math.sin(D.t * 0.8);
    D.h = -Math.PI / 2 + 0.4 * Math.sin(D.t * 1.25 + 1);
    D.ph += dt * (v > 0.05 ? 5.2 : 1.6);
    animateWalk(drunk, D.ph, v > 0.05 ? 0.8 : 0.1, 0.14 * Math.sin(D.t * 1.7) + 0.05);
    drunk.tilt.rotation.x = 0.06 + 0.06 * Math.sin(D.t * 1.1);
    placeActor(drunk, D);
    if (v > 0.05) stepSound(D, 0.8, dt, 0.62);
    if (D.mode === 'walk' && D.x <= -5.2 && !D.said.a) { D.said.a = 1; D.mode = 'pause'; D.pauseT = 3.4; say('酔っぱらい', 'ひっく……メリー……くりすま……', 3000); A.hiccup(); setTimeout(() => A.hiccup(), 1500); }
    if (D.x <= -12.8 && !D.said.b) { D.said.b = 1; say('酔っぱらい', 'うぃ〜……さんたさん……どこ行ったぁ……ひっく', 3000); A.hiccup(); }
    if (D.mode === 'pause' && D.pauseT < 1.2 && !D.said.c) { D.said.c = 1; A.hiccup(); }
    if (D.x <= EXIT_X) { D.mode = 'off'; drunk.root.visible = false; return true; }
    return false;
  }
  function updateCons(dt, dir) {
    C.t += dt;
    let v = 0;
    if (C.mode === 'walk') v = (dir > 0 ? 2.3 : 1.65);
    else if (C.mode === 'scan') { C.pauseT -= dt; if (C.pauseT <= 0) C.mode = 'walk'; }
    C.x += dir * v * dt; C.z = -2.15 + 0.1 * Math.sin(C.t * 0.7);
    C.h = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    const amp = C.mode === 'scan' ? 0.95 : 0.42;
    C.by = C.h + amp * Math.sin(C.clock * 1.5 + 0.7);
    C.clock += dt;
    C.ph += dt * (v > 0.05 ? 4.6 : 1.2);
    animateWalk(cons, C.ph, v > 0.05 ? 0.85 : 0.05, 0);
    placeActor(cons, C);
    // lantern position in the world (it hangs in his right hand, 0.45 m ahead of him) and the lit fan under it
    const fx = Math.sin(C.h), fz = Math.cos(C.h), rx = Math.cos(C.h), rz = -Math.sin(C.h);
    const lx = C.x + fx * 0.58 + rx * 0.27, lz = C.z + fz * 0.58 + rz * 0.27;
    beam.fan.position.set(lx, groundY(lz) + 0.04, lz); beam.fan.rotation.y = C.by;
    beam.cone.position.set(lx, groundY(lz) + 0.97, lz); beam.cone.rotation.set(Math.atan2(0.85, BEAM.R), C.by, 0);
    beam.fan.visible = beam.cone.visible = true;
    if (v > 0.05) stepSound(C, 1.15, dt, 0.5);
    if (dir < 0) {
      if (C.mode === 'walk' && C.x <= -9.2 && !C.said.a) { C.said.a = 1; C.mode = 'scan'; C.pauseT = 2.8; say('巡査', '……異常なし、と。', 2400); }
      if (C.x <= EXIT_X) { C.mode = 'off'; cons.root.visible = beam.fan.visible = beam.cone.visible = false; return true; }
    } else if (C.x >= 3) { C.mode = 'off'; cons.root.visible = beam.fan.visible = beam.cone.visible = false; }
    return false;
  }
  function spawnDrunk() { Object.assign(D, { x: 2.5, z: -1.55, h: -Math.PI / 2, mode: 'walk', t: 0, ph: 0, said: {}, pauseT: 0, stride: 0 }); drunk.root.visible = true; updateDrunk(0); }
  function spawnCons(x, dir, wait = 0) { Object.assign(C, { x, z: -2.15, h: dir > 0 ? Math.PI / 2 : -Math.PI / 2, by: dir > 0 ? Math.PI / 2 : -Math.PI / 2, mode: 'walk', t: 0, ph: 0, said: {}, pauseT: 0, stride: 0, clock: 0 }); cons.root.visible = true; updateCons(0, dir); }
  const hideActors = () => { D.mode = C.mode = 'off'; drunk.root.visible = cons.root.visible = beam.fan.visible = beam.cone.visible = false; };

  // ---- the steps ----
  function mentor(line, ms = 3800) { c.radioNow([line, ms]); }
  function objectives() {
    const s = T.step;
    return [{ text: '荷車の陰でしゃがむ（C）', done: s > 1 }, { text: '巡査から、樽に隠れる（E）', done: s > 2 },
      { text: '28番地まで走る（Shift）', done: s > 3 }, { text: '表札と郵便受けを調べる（E）', done: false }];
  }
  function setStep(n) { T.step = n; T.t = 0; T.seen = 0; T.sub = ''; c.objectives(); }
  function begin() {
    T.on = true; T.clock = 0; hideActors(); T.hint = null; hud.tutKey(null);
    props.slice(0, 5).forEach(o => { o.visible = true; }); setColl(true); setHits([barrelHit], true);
    setStep(1); T.sub = 'wait';
  }
  function cueStep1() {
    T.sub = 'drunk'; spawnDrunk(); key('<kbd>C</kbd> しゃがむ ― 荷車の陰で');
    c.radio('誰か来る。そこの荷車の陰でしゃがめ（C）。……見られるな。', 4200);
  }
  function startStep2() {
    setStep(2); T.sub = 'pre'; key(null);
  }
  function cueStep2() {
    T.sub = 'cons'; spawnCons(4.5, -1); key('<kbd>E</kbd> 樽に隠れる ― しゃがむだけでは見つかる');
    mentor('巡査だ。しゃがむだけじゃ見つかる。そこの樽に隠れろ（E）');
  }
  function startStep3(retry) {
    setStep(3); T.sub = 'go'; hideActors();
    if (retry) { leaveHideSilently(); player.place(SPOT[3].x, SPOT[3].z, SPOT[3].yaw); player.crouch = false; player.eye = 1.55; }
    key('<kbd>Shift</kbd> 走る ― 巡査が戻る前に28番地へ');
    mentor('巡査が去った。今だ、走れ（Shift）！ 28番地の前まで。', 4200);
  }
  function startStep4() {
    setStep(4); T.sub = 'inspect'; hideActors(); setHits([plateHit, boxHit], true); frontBits.forEach(o => { o.visible = true; });
    key('<kbd>E</kbd> 表札と郵便受けを調べる');
    mentor('よし、間に合ったな。玄関の表札と、郵便受けを調べろ（E）。', 4200);
  }
  function finish() {
    T.on = false; T.step = 5; key(null); tutorialDone(true); setHits([barrelHit, plateHit, boxHit], false);
    c.objectives();
    c.radio('調べたことは、帳簿に書かれる。<b>Tab</b>で開ける。', 4200);
    c.radio('練習は終わりだ。あとは梯子で屋根にのぼれ。……行け、新入り。', 4200);
    key('<kbd>Tab</kbd> 帳簿'); setTimeout(() => { if (!T.on) key(null); }, 9000);
  }
  // while the player is in the barrel the camera sits inside its hoops: hide the barrel mesh for that view only (the bands were its hoops / rim)
  let inBarrel = false;
  const barrelInside = (on) => { if (on) { inBarrel = true; barrel.group.visible = false; } else if (inBarrel) { inBarrel = false; barrel.group.visible = true; } };
  function leaveHideSilently() { if (G.hide) c.leaveHide(true); }

  // ---- failing: a line, a fade, back to the start of the step ----
  function fail(who) {
    if (G.state !== 'play') return;
    T.who = who; T.failT = 0; T.hidFail = !!player.hidden; G.state = 'tutfail'; player.keys = {}; G.eHeld = false; hud.prompt(null); hud.ring(0); key(null);
    const a = who === 'drunk' ? D : C, n = who === 'drunk' ? drunk : cons;
    a.h = Math.atan2(player.pos.x - a.x, player.pos.z - a.z); placeActor(n, a); if (who === 'cons') { C.by = C.h; }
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
    if (T.step === 1) { hideActors(); player.place(SPOT[1].x, SPOT[1].z, SPOT[1].yaw); T.t = 0; T.sub = 'wait'; T.seen = 0; T.cue1 = 6.5; }
    else if (T.step === 2) { hideActors(); player.place(SPOT[2].x, SPOT[2].z, SPOT[2].yaw); T.t = 0; T.sub = 'pre'; T.seen = 0; }
    else if (T.step === 3) { startStep3(true); return; }
    c.radio(T.step === 1 ? '見つかったか。……もう一度だ。荷車の陰で、しゃがめ（C）。' : T.step === 2 ? '落ち着け。もう一度だ。しゃがむだけでは足りない。樽に隠れろ（E）。' : '……もう一度だ。', 3800);
  }

  // ---- per frame (only while G.state === 'play' on the street) ----
  function update(dt) {
    if (!T.on) return;
    T.t += dt;
    const s = T.step;
    if (s === 1) {
      if (T.sub === 'wait' && T.t >= (T.cue1 || 8.5)) cueStep1();
      else if (T.sub === 'drunk') {
        const done = updateDrunk(dt);
        if (drunkSees()) T.seen += dt; else T.seen = Math.max(0, T.seen - dt * 1.5);
        if (T.seen > 0.45) { fail('drunk'); return; }
        if (done) startStep2();
        else if (D.mode === 'walk' && D.x < -12 && !T.hinted1 && player.crouch) T.hinted1 = true;
      }
    } else if (s === 2) {
      if (T.sub === 'pre' && T.t >= 1.6) cueStep2();
      else if (T.sub === 'cons') {
        const done = updateCons(dt, -1);
        if (constableSees()) T.seen += dt; else T.seen = Math.max(0, T.seen - dt * 1.5);
        if (T.seen > 0.35) { fail('cons'); return; }
        if (done) startStep3(false);
      }
    } else if (s === 3) {
      if (player.pos.x >= ZONE_X && player.pos.z > -3.2) { startStep4(); return; }
      // he comes back under the arch a moment before the window ends (heading east, lantern first)
      if (T.t >= WINDOW - 1.8 && C.mode === 'off') spawnCons(EXIT_X + 0.5, 1);
      if (C.mode === 'walk') { updateCons(dt, 1); if (constableSees()) T.seen += dt; else T.seen = Math.max(0, T.seen - dt * 1.5); if (T.seen > 0.35) { fail('cons'); return; } }
      if (T.t >= WINDOW) fail('cons');
    }
  }

  // ---- the front of No. 28 ----
  function inspect(which) {
    if (!T.on || T.step !== 4) return;
    if (which === 'plate') { hud.toast('真鍮の表札　<b>J. HARTLEY</b><br>ハートリー家の家だ。', 3600); T.plate = true; return; }
    c.showLetter('ハートリーさま方\nエミリー（7さい）へ\n教会学校より\nクリスマスの お菓子を\nお届けします<small>聖メアリー教会</small>', () => { c.writeStreetLine(); finish(); });
  }
  function skipAll() { T.on = false; T.step = 5; hideActors(); setHits([barrelHit, plateHit, boxHit], false); key(null); }

  return {
    T, M, D, C, covers, barrelHide, props, begin, barrelInside, update, failFrame, objectives, inspect, skipAll, fail, key, setStep, startStep2, startStep3, startStep4, cueStep1, cueStep2, drunkSees, constableSees,
    get on() { return T.on; }, get step() { return T.step; },
    stats() { return { drunk: drunk.tris, cons: cons.tris, barrow: barrow.tris, barrel: barrel.tris }; },
    zone: ZONE_X, window: WINDOW, spots: SPOT, BARROW, BARREL,
  };
}
