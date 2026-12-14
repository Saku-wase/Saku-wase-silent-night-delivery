// Road round trip: in the .blend prop.trough.r01 was moved 2 m east (three x -33.3 -> -31.3, onto the carriageway) and anchor.dray 2 m south (z -49.6 -> -47.6), then exported.
// The trough's collider and meshes moved (ray), the player walking south along x -31.3 is stopped at the moved trough, the dray's wall collider (z +-0.55) and the four cask
// colliders moved with its z (and the old ones are gone), a ray hits the dray's top rail at the new z only, the player walking south along x -30 is stopped at the new wall
// (and passes where the old one stood). rnd seed and 556 programs unchanged.
// node detail_loop/stage_roundtrip_road.cjs PORT [shotdir]   (see tools/stage_roundtrip_test.sh road)
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright');
const port = process.argv[2] || 5381, shots = process.argv[3] || '/tmp';
const BASE_SEED = +(process.env.BASE_SEED || 339365543);
const NEWZ = -47.6, OLDZ = -49.6;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&notutorial&noopening`);
  await p.waitForFunction(() => window.__snd && __snd.ready, null, { timeout: 900000 });
  let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
  const d = await p.evaluate(() => {
    const T = __snd.THREE, ch = __snd.stage.chunks.find(c => c.name === 'road1'), meshes = []; ch.group.traverse(o => { if (o.isMesh) meshes.push(o); });
    const ray = (x, z) => { const r = new T.Raycaster(new T.Vector3(x, 4, z), new T.Vector3(0, -1, 0)); const h = r.intersectObjects(meshes, false); return h.length ? h[0].point.y : 0; };
    return { cols: __snd.level.colliders.map(k => [k.x0, k.x1, k.z0, k.z1, k.y1]), troughNew: ray(-31.3, -56.2), troughOld: ray(-33.3, -56.2), drayNew: ray(-28.9, -47.6), drayOld: ray(-28.9, -49.6), seed: __snd.rndSeed(), progs: __snd.renderer.info.programs.length };
  });
  const has = (a) => d.cols.some(k => k.every((v, i) => Math.abs(v - a[i]) < 1e-4));
  ok(has([-31.8, -30.8, -57.4, -55.0, 0.9]), 'trough collider moved to x -31.8..-30.8 (z -57.4..-55, h 0.9)'); ok(!has([-33.8, -32.8, -57.4, -55.0, 0.9]), 'old trough collider gone');
  ok(d.troughNew > 0.4 && d.troughOld < 0.2, `a ray hits the trough at the new spot only (${d.troughNew.toFixed(2)} / ${d.troughOld.toFixed(2)})`);
  const D = NEWZ - OLDZ, wall = [-34.8, -21.2, NEWZ - 0.55, NEWZ + 0.55, 3];
  ok(has(wall) && !has([-34.8, -21.2, OLDZ - 0.55, OLDZ + 0.55, 3]), `dray wall collider moved to z ${NEWZ - 0.55}..${NEWZ + 0.55}, the old one is gone`);
  const casks = [[-31.4, -1.45], [-28.6, -2.2], [-25.9, -1.3], [-23.3, -1.5]]; let nc = 0;
  for (const [x, dz] of casks) { if (has([x - 0.45, x + 0.45, NEWZ + dz - 0.45, NEWZ + dz + 0.45, 0.9]) && !has([x - 0.45, x + 0.45, OLDZ + dz - 0.45, OLDZ + dz + 0.45, 0.9])) nc++; }
  ok(nc === 4, 'the 4 cask colliders follow the dray (' + nc + '/4)');
  ok(d.drayNew > 1.9 && d.drayOld < 1.0, `a ray hits the dray's top rail at the new z only (${d.drayNew.toFixed(2)} / ${d.drayOld.toFixed(2)})`);
  ok(d.seed === BASE_SEED, `rnd seed after the build equals the baseline (${d.seed} vs ${BASE_SEED})`); ok(d.progs === 556, 'programs ' + d.progs);
  await p.evaluate(() => { __snd.start(); }); await p.waitForTimeout(2000); await p.evaluate(() => { __snd.opening && __snd.opening.skip && __snd.opening.skip(); }); await p.waitForFunction(() => __snd.G.state === 'play', null, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(1500);
  await p.evaluate(() => { __snd.G.openLock = null; __snd.player.frozen = false; });
  const walk = async (x, z, yaw, zlim) => {
    await p.evaluate(([x, z, yaw]) => { __snd.child.timer = 9999; __snd.tp(x, z, yaw, 0); __snd.player.pitch = 0; __snd.player.keys = { KeyW: true }; }, [x, z, yaw]);
    let last = z, still = 0, cur = z;
    for (let i = 0; i < 120 && still < 5 && cur < zlim; i++) { await p.waitForTimeout(500); cur = await p.evaluate(() => __snd.player.pos.z); still = Math.abs(cur - last) < 0.02 ? still + 1 : 0; last = cur; }
    await p.evaluate(() => { __snd.player.keys = {}; }); return cur;
  };
  const bt = await walk(-31.3, -63, Math.PI, -40); console.log('walked south along x -31.3 from z -63 to', bt.toFixed(2));
  ok(bt > -58.6 && bt < -57.3, `player is stopped by the moved trough (z ${bt.toFixed(2)}, box starts at -57.4)`);
  const bd = await walk(-30, -56, Math.PI, -40); console.log('walked south along x -30 from z -56 to', bd.toFixed(2));
  ok(bd > OLDZ + 0.6 && bd < NEWZ - 0.55 + 0.05, `player passes the old dray spot (z ${OLDZ - 0.55}..${OLDZ + 0.55}) and is stopped by the moved wall (z ${bd.toFixed(2)} <= ${NEWZ - 0.55})`);
  await p.evaluate(() => { __snd.tp(-28, -57, Math.PI, 0); __snd.player.pitch = 0.0; }); await p.waitForTimeout(2500); await p.screenshot({ path: `${shots}/roundtrip_moved_dray.png` });
  ok(errs.length === 0, 'no console errors ' + JSON.stringify(errs));
  console.log(fails ? 'ROAD ROUNDTRIP: ' + fails + ' FAIL' : 'ROAD ROUNDTRIP: all PASS'); await b.close(); process.exit(fails ? 1 : 0);
})();
