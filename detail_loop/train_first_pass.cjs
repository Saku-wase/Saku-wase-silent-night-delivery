// Fix 2: the first walk under the arch always brings a train (tutorial on or off, noopening, natural or skipped opening); later passes keep the 75 s cooldown.
// node train_first_pass.cjs <mode>   mode: notut | tut | noop | skip | natural
const L = require('./op2_lib.cjs'); const MODE = process.argv[2] || 'notut';
(async () => {
  const extra = { notut: '&notutorial&noopening', tut: '&tutorial&noopening', noop: '&notutorial&noopening', skip: '&notutorial', natural: '&notutorial' }[MODE];
  const { b, p, errs } = await L.open('medium', extra);
  let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
  if (MODE === 'skip' || MODE === 'natural') {
    await p.evaluate(() => __snd.start()); await p.waitForFunction(() => __snd.opening.active && __snd.G.state === 'opening', null, { timeout: 60000 });
    if (MODE === 'skip') await p.evaluate(() => { const o = __snd.opening; o.paused = true; o.t = 20; o.apply(20); o.skip(); }); else await p.evaluate(() => { __snd.opening.t = 51.95; });
  } else await p.evaluate(() => __snd.start({ noOpening: true }));
  await p.waitForFunction(() => __snd.G.state === 'play', null, { timeout: 60000 });
  // the first-person view must have settled; unfreeze the player
  await p.waitForTimeout(2500);
  const walk = (from, to, run) => p.evaluate(([from, to, run]) => {
    const S = __snd, P = S.player, T = S.archTrain.state; P.frozen = false; P.locked = false; S.vm.locked = false; if (S.G.state !== 'play') return { err: 'state ' + S.G.state };
    if (S.tut.on) { S.tut.setStep(3); }   // tutorial: the run to the viaduct (step 3)
    const f0 = T.fired; P.place(from[0], from[1], 0); P.crouch = false; P.eye = 1.55; P.keys = {}; S.sim(0.3); let under = null, eng = null, minD = 1e9; const dir = Math.sign(to[0] - from[0]);
    P.keys = { KeyW: true, ...(run ? { ShiftLeft: true } : {}) };
    for (let t = 0; t < 40; t += 0.05) {
      P.yaw = Math.atan2(-(to[0] - P.pos.x), -(to[1] - P.pos.z)); S.sim(0.05);
      if (T.passing) { const d = Math.abs(T.s - -2.3), px = Math.abs(P.pos.x + 19.1); if (px < 0.3 && under === null) { under = { t, engS: T.s, dEng: +(T.s - -2.3).toFixed(2), px: P.pos.x }; } }
      if (Math.abs(P.pos.x - to[0]) < 0.4) break;
    }
    P.keys = {}; S.sim(0.1);
    return { pos: [+P.pos.x.toFixed(2), +P.pos.z.toFixed(2)], armed: T.armed, fired: T.fired - f0, under, tut: S.tut.on ? S.tut.step : 0, passing: T.passing, s: T.s, cool: T.cool };
  }, [from, to, run]);
  const idle = (sec) => p.evaluate((sec) => { __snd.player.keys = {}; __snd.sim(sec, 0.1); return { passing: __snd.archTrain.state.passing, cool: __snd.archTrain.state.cool, fired: __snd.archTrain.state.fired }; }, sec);
  const st0 = await p.evaluate(() => ({ ...__snd.archTrain.state, pl: __snd.player.pos.toArray(), tutOn: __snd.tut.on }));
  console.log('start state', JSON.stringify(st0));
  // pass 1: west -> east at walking pace, from the apron (the ?opening start) / or from inside the arch for noopening
  const r1 = await walk(MODE === 'noop' ? [-19.8, -2.3] : [-25, -2.3], [-12, -2.3], MODE === 'tut');
  console.log('pass1', JSON.stringify(r1));
  const fired1 = (st0.fired) + r1.fired;
  ok(st0.fired + r1.fired === 1, 'exactly one train on the first pass (fired at start ' + st0.fired + ' + on the walk ' + r1.fired + ')');
  ok(MODE === 'noop' ? st0.lead === 1.5 : (r1.under && Math.abs(r1.under.dEng) <= 6), 'engine within 6 m of ARCH_Z when the player is under the arch: ' + JSON.stringify(r1.under));
  if (MODE === 'tut') await p.evaluate(() => { __snd.tut.skipAll(); });   // the tutorial is over: the zone trigger takes over
  await idle(20);   // the pass ends
  // pass 2 within 75 s
  const r2 = await walk([-12, -2.3], [-25, -2.3], false); console.log('pass2', JSON.stringify(r2));
  ok(r2.fired === 0, 'no train on a second pass within the cooldown (fired=' + r2.fired + ')');
  const r2b = await idle(80);
  const r3 = await walk([-25, -2.3], [-12, -2.3], false); console.log('pass3', JSON.stringify(r3));
  ok(r3.fired === 1, 'a train after the cooldown (fired=' + r3.fired + ')');
  console.log('RESULT', MODE, fails ? 'FAIL ' + fails : 'ok', 'errors', errs); await b.close();
})();
