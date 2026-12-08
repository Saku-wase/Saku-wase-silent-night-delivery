// T5/T6: shader programs + draw calls/tris in every state. node op2_perf.cjs [quality] [tut] [step]
const L = require('./op2_lib.cjs'); const Q = process.argv[2] || 'medium', TUT = process.argv[3] === 'tut', STEP = +(process.argv[4] || 0.25);
(async () => {
  const { b, p, errs } = await L.open(Q, TUT ? '&tutorial' : '&notutorial');
  const progs = {}; const P = async (n) => { progs[n] = await L.progs(p); };
  await P('ready');
  await p.evaluate(() => __snd.start()); await p.waitForFunction(() => __snd.opening.active, null, { timeout: 60000 }); await P('openingStart');
  let mx = { calls: 0, tris: 0 }, at = {}, set = new Set([progs.ready]), series = [];
  const [R0, R1] = (process.env.RANGE || '0,50').split(',').map(Number);
  for (let t = R0; t <= R1 + 0.001; t += STEP) {
    await p.evaluate(t => { __snd.opening.paused = true; __snd.opening.t = t; }, t); await p.waitForTimeout(120);
    const m = await L.meas(p); const pr = await L.progs(p); set.add(pr); series.push([+t.toFixed(2), m.calls, Math.round(m.tris / 1000)]);
    if (m.calls > mx.calls) { mx.calls = m.calls; at.calls = t; } if (m.tris > mx.tris) { mx.tris = m.tris; at.tris = t; }
  }
  console.log('opening max', JSON.stringify(mx), 'at', JSON.stringify(at), 'programs seen', [...set].join(','));
  const top = series.slice().sort((a, b) => b[1] - a[1]).slice(0, 6); console.log('top calls (t,calls,ktris)', JSON.stringify(top));
  const topT = series.slice().sort((a, b) => b[2] - a[2]).slice(0, 4); console.log('top tris', JSON.stringify(topT));
  console.log('series', series.filter((_, i) => i % 8 === 0).map(a => a.join(':')).join(' '));
  await p.evaluate(() => { __snd.opening.paused = false; __snd.opening.finish(true); }); await p.waitForFunction(() => __snd.G.state === 'play', null, { timeout: 30000 }); await p.waitForTimeout(1500); await P('play');
  const views = TUT ? [['tutstart', -30, -79, 3 * Math.PI / 4], ['tut_E', -26, -70.5, -Math.PI / 2], ['tut_N', -28.4, -60, Math.PI]] : [['start_E', -24.95, -2.3, -Math.PI / 2], ['start_W', -24.95, -2.3, Math.PI / 2], ['start_NW', -25, 4, Math.PI * 0.85], ['lane_E', -9, -1.6, -1.69]];
  for (const [n, x, z, yaw] of views) { await p.evaluate(([x, z, yaw]) => { __snd.tp(x, z, yaw, 0); __snd.player.pitch = 0; }, [x, z, yaw]); await p.waitForTimeout(1200); console.log('play', n, JSON.stringify(await L.meas(p))); }
  await P('playViews');
  await p.keyboard.press('Escape'); await p.waitForTimeout(700); await P('pause'); await p.keyboard.press('Escape'); await p.waitForTimeout(700); await p.evaluate(() => { if (__snd.G.state === 'paused') __snd.G.state = 'play'; });
  await p.evaluate(() => { __snd.startRoof(); }); await p.waitForTimeout(500); await p.evaluate(() => { __snd.G.roofT = 60; }); await p.waitForTimeout(1200); await P('roof'); console.log('roof', JSON.stringify(await L.meas(p)));
  await p.evaluate(() => { __snd.G.state = 'play'; __snd.G.phase = 'street'; __snd.G.roofT = 0; });
  await p.evaluate(() => __snd.inside()); await p.waitForFunction(() => __snd.G.phase === 'inside' && __snd.G.state === 'play', null, { timeout: 90000 }); await p.waitForTimeout(3000); await p.evaluate(() => { __snd.child.timer = 9999; });
  for (const [n, x, z, y] of [['int_parlour', 3.9, 5.0, 0], ['int_kitchen', 7.2, 7.0, 0]]) { await p.evaluate(([x, z, y]) => { __snd.tp(x, z, 0, y); }, [x, z, y]); await p.waitForTimeout(1200); console.log(n, JSON.stringify(await L.meas(p))); }
  await P('inside'); console.log('programs', JSON.stringify(progs)); console.log('errors', errs); await b.close();
})();
