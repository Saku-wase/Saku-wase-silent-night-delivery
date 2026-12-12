// node detail_loop/snow_real/shots.cjs PORT OUTDIR PREFIX  — 3 fixed snow spots (lane lamp, facade ledges, market) + fps
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const port = process.argv[2] || 5391, out = process.argv[3] || '.', pre = process.argv[4] || 'before';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const errs=[]; p.on('pageerror', e => errs.push(e.message));
  await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&notutorial&noopening`, { timeout: 300000 });
  await p.waitForFunction(() => window.__snd && __snd.ready, null, { timeout: 900000 });
  await p.evaluate(() => __snd.start({ noOpening: true }));
  await p.waitForFunction(() => __snd.G.state === 'play', null, { timeout: 120000 }).catch(() => {});
  await p.waitForTimeout(3000);
  const L = await p.evaluate(() => __snd.ext.lamps.map(l => [l.position.x, l.position.y, l.position.z]));
  console.log('ext lamps', JSON.stringify(L.map(a => a.map(n => +n.toFixed(2)))));
  const lp = L[1] || L[0];
  const spots = [
    ['lane', lp[0] - 7, lp[2] + 1.2, null, 0.08, [lp[0], lp[2]]],
    ['ledges', 4, -2.2, Math.PI, 0.35, null],   // No. 28 door, fanlight and window heads from below
    ['market', -30, -79, 135 * Math.PI / 180, 0.02, null],
    ['ledge_close', 0.5, -2.1, 0, 0.4, null],
  ];
  for (const [n, x, z, yaw0, pitch, look] of spots) {
    const yaw = look ? Math.atan2(-(look[0] - x), -(look[1] - z)) : yaw0;
    await p.evaluate(([x, z, yaw, pitch]) => { __snd.child.timer = 9999; __snd.tp(x, z, yaw, 0); __snd.player.pitch = pitch; }, [x, z, yaw, pitch]);
    await p.waitForTimeout(4000);
    const f = await p.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(); const R = __snd.renderer; const tick = () => { n++; if (n < 10) requestAnimationFrame(tick); else r({ fps: +(n / ((performance.now() - t0) / 1000)).toFixed(2), calls: R.info.render.calls, tris: R.info.render.triangles, progs: R.info.programs.length }); }; requestAnimationFrame(tick); }));
    console.log(n, JSON.stringify(f));
    await p.screenshot({ path: `${out}/${pre}_${n}.png` });
  }
  console.log('errs', errs); await b.close();
})();
