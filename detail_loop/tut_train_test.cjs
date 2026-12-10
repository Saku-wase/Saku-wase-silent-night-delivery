// Tutorial train over the viaduct: numeric sim test + two screenshots. Needs a dev server: PORT=5360 node detail_loop/tut_train_test.cjs [shotdir]
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright');
const PORT = process.env.PORT || 5360, SHOTS = process.argv[2] || '/tmp';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto(`http://localhost:${PORT}/?debug&nolock&q=medium&tutorial&noopening`);
  await p.waitForFunction(() => window.__snd && __snd.ready, null, { timeout: 900000 });
  let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
  await p.evaluate(() => __snd.start({ noOpening: true })); await p.waitForFunction(() => __snd.G.state === 'play' && __snd.tut.on, null, { timeout: 60000 });
  await p.evaluate(() => { window.__fr = () => { const S = __snd, c = S.camera; c.updateMatrixWorld(true); const f = new S.THREE.Frustum(); f.setFromProjectionMatrix(new S.THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); const g = S.archTrain.group; if (!g.visible) return false; g.updateMatrixWorld(true); return g.children.some(m => { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); return f.intersectsBox(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld)); }); };
    window.__steer = (tx, tz) => { const P = __snd.player; P.yaw = Math.atan2(-(tx - P.pos.x), -(tz - P.pos.z)); };
    window.__run = (waypoints, maxT, rec) => { const S = __snd, P = S.player; P.keys = { KeyW: true, ShiftLeft: true }; let wi = 0, t = 0; for (; t < maxT; t += 0.05) { const w = waypoints[wi]; if (Math.hypot(w[0] - P.pos.x, w[1] - P.pos.z) < 0.5 && wi < waypoints.length - 1) wi++; __steer(...waypoints[wi]); S.sim(0.05, 0.05); rec(t); if (P.pos.x > -13.5) break; if (S.G.state !== 'play') break; } P.keys = {}; return t; }; });
  // ---- A. step 3 at run pace from the end of the alley bend ----
  const A = await p.evaluate(() => {
    const S = __snd, P = S.player, T = S.archTrain.state, tut = S.tut, out = { samples: [] };
    tut.setStep(2); P.place(-45, -11, -Math.PI / 2); tut.startStep3(); P.crouch = false; P.eye = 1.55;
    out.consVis = []; let tIn = null, tOut = null, tPass = null, prevS = null, vis = false, visPitch0 = null, firstVis = null, fired0 = T.fired;
    const rec = (t) => {
      const x = P.pos.x, z = P.pos.z, inZone = x > -22.6 && x < -15.6 && z > -5.2 && z < 0.6;
      if (inZone && tIn === null) tIn = t; if (!inZone && tIn !== null && tOut === null) tOut = t;
      if (T.passing && prevS !== null && prevS > -2.3 && T.s <= -2.3 && tPass === null) tPass = t; prevS = T.passing ? T.s : prevS;
      if (T.passing && __fr()) { vis = true; if (firstVis === null) { firstVis = { t, x, z, d: Math.hypot(x + 19.1, z + 2.3), s: T.s }; } }
      out.consVis.push(tut.C.mode !== 'off'); if (S.G.state === 'tutfail') out.failed = true; out.minSeen = Math.max(out.minSeen || 0, tut.T.seen);
    };
    const tEnd = __run([[-33.4, -11], [-24, -4], [-19.1, -2.3], [-12, -2.3]], 20, rec);
    // the player stays at step 4 (x>=-21.2): keep recording until the zone is left
    Object.assign(out, { tIn, tOut, tPass, vis, firstVis, step: tut.step, fired: T.fired - fired0, failed: !!out.failed, tEnd, consAny: out.consVis.some(v => v), passing: T.passing, seenMax: out.minSeen, pitch: P.pitch });
    delete out.consVis; delete out.samples; return out;
  });
  console.log('A', JSON.stringify(A));
  ok(A.step === 4 && !A.failed && A.seenMax === 0 && !A.consAny, 'step 3 completes (step 4 reached) with no watchman: no fail, no detection, no constable shown');
  ok(A.fired === 1, 'train fired exactly once in step 3 (fired=' + A.fired + ')');
  ok(A.vis && A.firstVis && A.firstVis.d > 5, 'train inside the camera frustum on approach at pitch 0 (first seen ' + JSON.stringify(A.firstVis) + ')');
  ok(A.tPass !== null && A.tIn !== null && A.tPass >= A.tIn - 1 && A.tPass <= (A.tOut ?? A.tEnd) + 1, `engine crosses the arch (t=${A.tPass}) within the passage zone [${A.tIn}, ${A.tOut ?? 'end ' + A.tEnd}] +-1 s`);
  // ---- B. finish this pass, check state, then a tutorial reset re-arms it; the pass ends; no double fire ----
  const B = await p.evaluate(() => {
    const S = __snd, T = S.archTrain.state, tut = S.tut, r = {};
    S.sim(1.0); r.stillOnce = T.fired;      // step 4 with the player in the lane: no second train
    S.sim(14); r.ended = !T.passing && !S.archTrain.group.visible;
    tut.setStep(1); S.sim(0.1); r.rearmed = T.tutDone === false;
    S.tp(-45, -11, -Math.PI / 2); tut.startStep3(); const f0 = T.fired; __run([[-33.4, -11], [-19.1, -2.3]], 12, () => { }); r.refired = T.fired - f0; S.sim(14); r.ended2 = !T.passing;
    return r;
  });
  console.log('B', JSON.stringify(B));
  ok(B.stillOnce === 1 && B.ended, 'no second train in step 4; the pass ends and the mesh hides');
  ok(B.rearmed && B.refired === 1 && B.ended2, 'a tutorial reset (step 1) re-arms it: it fires once more');
  // ---- C. main game after the tutorial: zone trigger as before, with cooldown ----
  const C = await p.evaluate(() => {
    const S = __snd, T = S.archTrain.state, tut = S.tut, r = {};
    tut.skipAll(); T.cool = 0; S.G.state = 'play'; S.G.phase = 'street'; S.tp(-30, -2.3, -Math.PI / 2); S.sim(1); r.noneOutside = !T.passing;
    const f0 = T.fired; S.tp(-19.8, -2.3, -Math.PI / 2); S.sim(0.1); r.s0 = T.passing && Math.abs(T.s - 46) < 2; r.f1 = T.fired - f0;
    S.sim(14); r.ended = !T.passing; r.cool = T.cool > 60;
    S.tp(-30, -2.3, 0); S.sim(0.5); S.tp(-19.8, -2.3, 0); S.sim(0.5); r.coolBlocks = !T.passing && T.fired - f0 === 1;
    return r;
  });
  console.log('C', JSON.stringify(C));
  ok(C.noneOutside && C.s0 && C.f1 === 1 && C.ended && C.cool && C.coolBlocks, 'main game unchanged: zone trigger at S0=46, once, 75 s cooldown blocks the next');
  // ---- D. step-2 alley constable still works ----
  const Dd = await p.evaluate(() => {
    const S = __snd, P = S.player, tut = S.tut, r = {};
    tut.begin(); S.G.state = 'play'; tut.setStep(2); P.place(-55, -50.4, Math.PI); tut.startStep2(); S.sim(2); tut.cueStep2();
    P.hidden = false; P.place(-55, -30, Math.PI); r.failState = 'never'; for (let t = 0; t < 30; t += 0.05) { S.sim(0.05, 0.05); if (S.G.state === 'tutfail') { r.failState = 'tutfail'; break; } } r.failWho = tut.T.who;
    S.G.state = 'play'; P.hidden = false; tut.setStep(2); P.place(-55, -50.4, Math.PI); tut.startStep2(); S.sim(2); tut.cueStep2(); P.place(-55, -30, Math.PI); P.hidden = true;
    let t = 0; for (; t < 80 && tut.step === 2; t += 0.05) { S.sim(0.05, 0.05); } P.hidden = false;
    r.hiddenStep = tut.step; r.hiddenState = S.G.state; return r;
  });
  console.log('D', JSON.stringify(Dd));
  ok(Dd.failState === 'tutfail' && Dd.failWho === 'cons', 'step 2: a standing player in the alley is seen by the patrol constable (fail)');
  ok(Dd.hiddenStep === 3 && Dd.hiddenState === 'play', 'step 2: hidden player is not seen; patrol ends and step 3 begins');
  // ---- E. screenshots ----
  const shot = async (name, x, z, yaw, pitch, s) => {
    await p.evaluate(([x, z, yaw, pitch, s]) => { const S = __snd, T = S.archTrain.state; S.tut.begin(); S.tut.setStep(3); S.tut.T.sub = 'run'; S.G.state = 'play'; S.player.keys = {}; if (!S.__orig) S.__orig = S.archTrain.update; S.archTrain.update = () => { }; T.passing = true; T.s = s; S.archTrain.group.visible = true; S.archTrain.group.position.z = s; S.tp(x, z, yaw); S.player.pitch = pitch; S.player.eye = 1.55; S.player.crouch = false; }, [x, z, yaw, pitch, s]);
    await p.waitForTimeout(1500); await p.screenshot({ path: `${SHOTS}/${name}.png` });
    return p.evaluate(() => ({ vis: __fr(), pitch: __snd.player.pitch }));
  };
  const yawTo = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));
  console.log('shot approach', JSON.stringify(await shot('tt_approach', -33.4, -11, yawTo(-33.4, -11, -19.1, -2.3), 0.3, 9)));
  console.log('shot under', JSON.stringify(await shot('tt_under', -26.5, -2.3, -Math.PI / 2, 0.8, -2.3)));
  console.log('errors', JSON.stringify(errs)); ok(errs.length === 0, '0 console errors');
  console.log(fails ? 'FAILS ' + fails : 'ALL PASS'); await b.close(); process.exit(fails ? 1 : 0);
})();
