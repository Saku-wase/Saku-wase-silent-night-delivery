// Lane round trip: prop.lbarrel.b08 (-0.1, -0.3, against our facades) was moved to (2.0, -2.3) in the .blend, lantern l3 +1 m in x, the stranger -1.6 m in x, then exported.
// The collider of the barrel exists at the new spot (and none at the old one: wall band), the player walking along z -2.3 stops at it, a ray hits the barrel there, the lit
// lantern's PointLight and post lampPos slot moved, the stranger moved, the rnd seed after the build still equals the baseline's and programs stay 556.
// node detail_loop/stage_roundtrip_lane.cjs PORT [shotdir]   (see tools/stage_roundtrip_test.sh lane)
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright');
const port = process.argv[2] || 5381, shots = process.argv[3] || '/tmp';
const BASE_SEED = +(process.env.BASE_SEED || 339365543);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&notutorial&noopening`);
  await p.waitForFunction(() => window.__snd && __snd.ready, null, { timeout: 900000 });
  let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
  const d = await p.evaluate(() => {
    const T = __snd.THREE, cols = __snd.level.colliders.map(k => [k.x0, k.x1, k.z0, k.z1, k.y1]);
    const ray = (x, z) => { const r = new T.Raycaster(new T.Vector3(x - 1, 0.4, z), new T.Vector3(1, 0, 0), 0, 2);   // horizontal ray at 0.4 m through the barrel centre
       r.camera = __snd.camera; const h = r.intersectObjects(__snd.laneRoots.filter(o => o.type !== 'Sprite'), true).filter(q => q.object.isInstancedMesh && Math.abs(q.point.x - x) < 0.5); return h.length ? h[0].point.y : 0; };
    const lamps = __snd.ext.lamps.map(l => [l.position.x, l.position.z]), lp = __snd.post.uniforms.lampPos.value.map(v => [v.x, v.z]);
    const S = __snd.ext.stranger;
    return { cols, yNew: ray(2.0, -2.3), yOld: ray(-0.1, -0.3), lamps, lp, stranger: [S.position.x, S.position.z], seed: __snd.rndSeed(), progs: __snd.renderer.info.programs.length, nLights: __snd.ext.lamps.length };
  });
  const has = (a) => d.cols.some(k => k.every((v, i) => Math.abs(v - a[i]) < 1e-4));
  ok(has([1.68, 2.32, -2.62, -1.98, 0.8]), 'collider exists at the new barrel spot (1.68..2.32, -2.62..-1.98, h 0.8)');
  ok(!d.cols.some(k => Math.abs((k[0] + k[1]) / 2 - -0.1) < 0.05 && Math.abs((k[2] + k[3]) / 2 - -0.3) < 0.05), 'no collider at the old spot (wall band)');
  ok(d.yNew > 0.1, `a horizontal ray through the new barrel position hits it (y ${d.yNew.toFixed(2)})`); ok(d.yOld === 0, `the same ray at the old position hits nothing (y ${d.yOld.toFixed(2)})`);
  ok(d.nLights === 5, 'still 5 lamp PointLights');
  ok(d.lamps.some(l => Math.abs(l[0] - 3.9) < 1e-4) && !d.lamps.some(l => Math.abs(l[0] - 2.9) < 1e-4), 'lantern l3 PointLight moved to x 3.9');
  ok(Math.abs(d.stranger[0] - 24.0) < 1e-4, `stranger moved to x 24.0 (${d.stranger[0]})`);
  ok(d.seed === BASE_SEED, `rnd seed after the build equals the baseline (${d.seed} vs ${BASE_SEED})`);
  ok(d.progs === 556, 'programs ' + d.progs);
  await p.evaluate(() => { __snd.start(); }); await p.waitForTimeout(2000); await p.evaluate(() => { __snd.opening && __snd.opening.skip && __snd.opening.skip(); }); await p.waitForFunction(() => __snd.G.state === 'play', null, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(1500);
  await p.evaluate(() => { __snd.G.openLock = null; __snd.player.frozen = false; });
  // walk east (W held, yaw -PI/2 = +x) along z until blocked
  const walk = async (x, z, xmax) => {
    await p.evaluate(([x, z]) => { __snd.child.timer = 9999; __snd.tp(x, z, -Math.PI / 2, 0); __snd.player.pitch = 0; __snd.player.keys = { KeyW: true }; }, [x, z]);
    let last = x, still = 0, cur = x;
    for (let i = 0; i < 120 && still < 5 && cur < xmax; i++) { await p.waitForTimeout(500); cur = await p.evaluate(() => __snd.player.pos.x); still = Math.abs(cur - last) < 0.02 ? still + 1 : 0; last = cur; }
    await p.evaluate(() => { __snd.player.keys = {}; }); return cur;
  };
  await p.evaluate(() => { __snd.tp(3.9, -2.3, -Math.PI / 2, 0); }); await p.waitForTimeout(1500);
  const lp = await p.evaluate(() => __snd.post.uniforms.lampPos.value.map(v => [v.x, v.z]));
  ok(lp.some(l => Math.abs(l[0] - 3.9) < 1e-3) && !lp.some(l => Math.abs(l[0] - 2.9) < 1e-3), 'post lampPos slot follows the lantern (x 3.9)');
  const blocked = await walk(0.6, -2.3, 6), freed = await walk(0.6, -1.6, 6);
  console.log('walked east along z -2.3 to x', blocked.toFixed(2), '; along z -1.6 to x', freed.toFixed(2));
  ok(blocked > 0.8 && blocked < 1.68 + 0.05, `player is blocked by the moved barrel (x ${blocked.toFixed(2)} <= 1.73)`);
  ok(freed > 5.5, `player passes beside it (x ${freed.toFixed(2)})`);
  await p.evaluate(() => { __snd.tp(-1.5, -2.0, -Math.PI / 2 + 0.2, 0); __snd.player.pitch = -0.05; }); await p.waitForTimeout(2500); await p.screenshot({ path: `${shots}/roundtrip_moved_barrel.png` });
  ok(errs.length === 0, 'no console errors ' + JSON.stringify(errs)); console.log(fails ? 'LANE ROUNDTRIP: ' + fails + ' FAIL' : 'LANE ROUNDTRIP: all PASS'); await b.close(); process.exit(fails ? 1 : 0);
})();
