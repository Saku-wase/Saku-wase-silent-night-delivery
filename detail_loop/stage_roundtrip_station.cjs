// Station round trip: in the .blend prop.bench.s01 was moved 3 m south (three z -80.3 -> -77.3) and lamp stn.02 1 m east (x -25.2 -> -24.2), then exported.
// The bench's collider and meshes moved (the old collider is gone, a ray hits the seat at the new spot only), the player walking east along z -77.3 is stopped by the moved bench,
// the lamp's collider, light point and post lampPos slot moved, the lamp keeps its `light` state (steady), the rnd seed after the build equals the baseline's, 556 programs.
// node detail_loop/stage_roundtrip_station.cjs PORT [shotdir]   (see tools/stage_roundtrip_test.sh station)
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
    const T = __snd.THREE, ch = __snd.stage.chunks.find(c => c.name === 'stn'), meshes = []; ch.group.traverse(o => { if (o.isMesh) meshes.push(o); });
    const ray = (x, z) => { const r = new T.Raycaster(new T.Vector3(x, 4, z), new T.Vector3(0, -1, 0)); const h = r.intersectObjects(meshes, false); return h.length ? h[0].point.y : 0; };
    return { cols: __snd.level.colliders.map(k => [k.x0, k.x1, k.z0, k.z1, k.y1]), seatNew: ray(-22.6, -77.15), seatOld: ray(-22.6, -80.15), lamps: __snd.stage.lamps.map(l => [l.x, l.z]), lp: __snd.post.uniforms.lampPos.value.map(v => [v.x, v.z]),
      ls: __snd.LS.LAMPS.filter(l => l.area === 'station').map(l => [l.id, l.state, l.x]), seed: __snd.rndSeed(), progs: __snd.renderer.info.programs.length };
  });
  const has = (a) => d.cols.some(k => k.every((v, i) => Math.abs(v - a[i]) < 1e-4));
  ok(has([-23.8, -21.4, -77.8, -76.8, 1.1]), 'bench collider moved to z -77.8..-76.8'); ok(!has([-23.8, -21.4, -80.8, -79.8, 1.1]), 'old bench collider gone');
  ok(d.seatNew > 0.4 && d.seatOld < 0.3, `a ray hits the bench seat at the new spot only (${d.seatNew.toFixed(2)} / ${d.seatOld.toFixed(2)})`);
  ok(has([-24.32, -24.08, -70.62, -70.38, 3]) && !has([-25.32, -25.08, -70.62, -70.38, 3]), 'lamp stn.02 collider moved to x -24.2');
  ok(d.lamps.some(l => Math.abs(l[0] + 24.2) < 1e-3 && Math.abs(l[1] + 70.5) < 1e-3) && !d.lamps.some(l => Math.abs(l[0] + 25.2) < 1e-3 && Math.abs(l[1] + 70.5) < 1e-3), 'stage lamp point followed (x -24.2)');
  ok(d.lp.some(l => Math.abs(l[0] + 24.2) < 1e-3) && !d.lp.some(l => Math.abs(l[0] + 25.2) < 1e-3), 'post lampPos slot follows the lamp (x -24.2)');
  ok(JSON.stringify(d.ls.map(l => [l[0], l[1]])) === JSON.stringify([['stn.01', 'pulse'], ['stn.02', 'steady'], ['stn.03', 'flicker']]), 'lamp states pulse / steady / flicker kept ' + JSON.stringify(d.ls));
  ok(d.seed === BASE_SEED, `rnd seed after the build equals the baseline (${d.seed} vs ${BASE_SEED})`); ok(d.progs === 556, 'programs ' + d.progs);
  await p.evaluate(() => { __snd.start(); }); await p.waitForTimeout(2000); await p.evaluate(() => { __snd.opening && __snd.opening.skip && __snd.opening.skip(); }); await p.waitForFunction(() => __snd.G.state === 'play', null, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(1500);
  await p.evaluate(() => { __snd.G.openLock = null; __snd.player.frozen = false; });
  const walk = async (x, z, xmax) => {   // east: W held, yaw -PI/2
    await p.evaluate(([x, z]) => { __snd.child.timer = 9999; __snd.tp(x, z, -Math.PI / 2, 0); __snd.player.pitch = 0; __snd.player.keys = { KeyW: true }; }, [x, z]);
    let last = x, still = 0, cur = x;
    for (let i = 0; i < 120 && still < 5 && cur < xmax; i++) { await p.waitForTimeout(500); cur = await p.evaluate(() => __snd.player.pos.x); still = Math.abs(cur - last) < 0.02 ? still + 1 : 0; last = cur; }
    await p.evaluate(() => { __snd.player.keys = {}; }); return cur;
  };
  const bw = await walk(-28, -77.3, -20); console.log('walked east along z -77.3 from x -28 to', bw.toFixed(2));
  ok(bw > -25 && bw < -23.8 + 0.05, `player is stopped by the moved bench (x ${bw.toFixed(2)} <= -23.75)`);
  await p.evaluate(() => { __snd.tp(-28, -73, -Math.PI / 2 - 0.5, 0); __snd.player.pitch = 0.0; }); await p.waitForTimeout(2500); await p.screenshot({ path: `${shots}/roundtrip_moved_bench.png` });
  ok(errs.length === 0, 'no console errors ' + JSON.stringify(errs));
  console.log(fails ? 'STATION ROUNDTRIP: ' + fails + ' FAIL' : 'STATION ROUNDTRIP: all PASS'); await b.close(); process.exit(fails ? 1 : 0);
})();
