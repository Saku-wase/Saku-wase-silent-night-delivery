// T7: skip at several times == natural end (both pads). node op2_t7.cjs [tut]
const L = require('./op2_lib.cjs'); const TUT = process.argv[2] === 'tut';
(async () => {
  const { b, p, errs } = await L.open('medium', TUT ? '&tutorial' : '&notutorial');
  const snap = () => p.evaluate(() => {
    const S = __snd, c = S.camera, G = S.G, pl = S.player, sl = S.sleigh, r = (x) => +x.toFixed(6);
    const parts = Object.values(sl.parts).map(m => [m.visible, ...m.matrixWorld.elements.map(r)]);
    const pos = sl.parts.team.geometry.attributes.position.array; let h = 0; for (let i = 0; i < pos.length; i += 97) h += pos[i] * (1 + (i % 7));
    return { state: G.state, cam: [...c.position.toArray(), ...c.quaternion.toArray()].map(r), fov: r(c.fov), near: c.near, far: c.far, player: [...pl.pos.toArray(), pl.yaw, pl.pitch].map(r), frozen: !!pl.frozen, fade: r(S.post.uniforms.fade.value), fadeIn: !!G.fadeIn,
      sleighRoot: sl.root.visible, parts, teamHash: r(h), cols: S.level.colliders.length, parked: sl.isParked(), overlayHidden: document.getElementById('opening').hidden, vmY: S.vm.root.position.y, exposure: r(S.post.uniforms.exposure.value), fog: r(S.scene.fog.density), hand: S.opening.hand };
  });
  const run = async (mode, t) => {
    await p.evaluate((tut) => { const S = __snd; if (S.G.state !== 'play') S.G.state = 'play'; S.start(); }, TUT);
    await p.waitForFunction(() => __snd.opening.active && __snd.G.state === 'opening', null, { timeout: 30000 });
    if (mode === 'skip') { await p.evaluate(t => { const o = __snd.opening; o.paused = true; o.t = t; o.apply(t); o.skip(); }, t); }
    else { await p.evaluate(() => { const o = __snd.opening; o.t = 51.95; }); }
    await p.waitForFunction(() => __snd.G.state === 'play', null, { timeout: 30000 });
    await p.waitForTimeout(1700); return snap();
  };
  const nat = await run('nat'); const times = [0.4, 5, 10, 16, 22, 27, 33, 40, 46, 50, 51.9]; let bad = 0;
  for (const t of times) {
    const s = await run('skip', t); const diffs = [];
    for (const k of Object.keys(nat)) { if (k === 'fade') continue; /* fade decays with wall-clock time after the start; its start value (1, fadeIn true) is identical by construction */ const a = JSON.stringify(nat[k]), c = JSON.stringify(s[k]); if (a !== c) diffs.push(k + ' nat=' + a.slice(0, 120) + ' skip=' + c.slice(0, 120)); }
    console.log('skip@' + t, diffs.length ? 'DIFF ' + diffs.join(' | ') : 'identical to natural end'); if (diffs.length) bad++;
  }
  console.log('natural end state', JSON.stringify({ state: nat.state, player: nat.player, fov: nat.fov, near: nat.near, cols: nat.cols, parked: nat.parked, fade: nat.fade, fadeIn: nat.fadeIn, vmY: nat.vmY, overlayHidden: nat.overlayHidden }));
  console.log('mismatching cases', bad, 'errors', errs); await b.close();
})();
