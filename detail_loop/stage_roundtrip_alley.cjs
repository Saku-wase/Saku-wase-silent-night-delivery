// Alley round trip: in the .blend prop.cluster.a02 was moved 2 m south (three z -40.825 -> -38.825), tut.barrel 1 m east (x -56 -> -55) and the constable's path point 1
// 2 m south (z -46 -> -44), then exported. The cluster's collider and meshes moved (ray), the barrel's cover / hit box / exit moved, the player walking south along x -53.5
// is stopped at the new box (and passes where the old one stood), and the constable turns at z -44. rnd seed and 556 programs unchanged.
// node detail_loop/stage_roundtrip_alley.cjs PORT [shotdir]   (see tools/stage_roundtrip_test.sh alley)
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright');
const port = process.argv[2] || 5381, shots = process.argv[3] || '/tmp';
const BASE_SEED = +(process.env.BASE_SEED || 339365543);
const NEW = { x0: -53.95, x1: -53, z0: -39.65, z1: -38.0, y1: 1.2 }, OLD_Z0 = -41.65;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&notutorial&noopening`);
  await p.waitForFunction(() => window.__snd && __snd.ready, null, { timeout: 900000 });
  let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
  const d = await p.evaluate(() => {
    const T = __snd.THREE, ch = __snd.stage.chunks.find(c => c.name === 'alleyN'), meshes = []; ch.group.traverse(o => { if (o.isMesh) meshes.push(o); });
    const ray = (x, z) => { const r = new T.Raycaster(new T.Vector3(x, 3, z), new T.Vector3(0, -1, 0)); const h = r.intersectObjects(meshes, false); return h.length ? h[0].point.y : 0; };
    const t = __snd.tut, bh = t.barrelHide, cv = t.covers[t.covers.length - 1];
    return { cols: __snd.level.colliders.map(k => [k.x0, k.x1, k.z0, k.z1, k.y1]), yNew: ray(-53.6, -39.2), yOld: ray(-53.6, -41.2), barrel: [t.BARREL.x, t.BARREL.z], cover: [cv.x0, cv.x1, cv.z0, cv.z1, cv.full], hide: [bh.x, bh.exit.x, bh.mesh.position.x], mesh: t.props[1].position.x, seed: __snd.rndSeed(), progs: __snd.renderer.info.programs.length };
  });
  const has = (a) => d.cols.some(k => k.every((v, i) => Math.abs(v - a[i]) < 1e-4));
  ok(has([NEW.x0, NEW.x1, NEW.z0, NEW.z1, NEW.y1]), `collider of cluster a02 moved with it (${NEW.x0}..${NEW.x1}, ${NEW.z0}..${NEW.z1}, h ${NEW.y1})`);
  ok(!has([-53.95, -53, OLD_Z0, -40, 1.2]), 'old collider gone');
  ok(d.yNew > 0.3, `a ray at the new crate position hits the crates (y ${d.yNew.toFixed(2)})`); ok(d.yOld < 0.3, `the same ray at the old position hits nothing tall (y ${d.yOld.toFixed(2)})`);
  ok(Math.abs(d.barrel[0] + 55) < 1e-4 && Math.abs(d.mesh + 55) < 1e-4, `tut.barrel moved to x -55 (data ${d.barrel[0]}, mesh ${d.mesh})`);
  ok(Math.abs(d.cover[0] - (-55 - 0.52)) < 1e-4 && Math.abs(d.cover[1] - (-55 + 0.52)) < 1e-4 && d.cover[4] === true, 'barrel full cover follows (x ' + d.cover[0].toFixed(2) + '..' + d.cover[1].toFixed(2) + ')');
  ok(Math.abs(d.hide[0] + 55) < 1e-4 && Math.abs(d.hide[1] - (-55 + 0.15)) < 1e-4 && Math.abs(d.hide[2] + 55) < 1e-4, 'hide spot, exit point and hit box follow the barrel');
  ok(d.seed === BASE_SEED, `rnd seed after the build equals the baseline (${d.seed} vs ${BASE_SEED})`); ok(d.progs === 556, 'programs ' + d.progs);
  await p.evaluate(() => { __snd.start(); }); await p.waitForTimeout(2000); await p.evaluate(() => { __snd.opening && __snd.opening.skip && __snd.opening.skip(); }); await p.waitForFunction(() => __snd.G.state === 'play', null, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(1500);
  await p.evaluate(() => { __snd.G.openLock = null; __snd.player.frozen = false; });
  // walk (W held, facing yaw: PI = south / +z, 0 = north / -z) until the player stops moving or passes zlim
  const walk = async (x, z, yaw, zlim) => {
    await p.evaluate(([x, z, yaw]) => { __snd.child.timer = 9999; __snd.tp(x, z, yaw, 0); __snd.player.pitch = 0; __snd.player.keys = { KeyW: true }; }, [x, z, yaw]);
    let last = z, still = 0, cur = z;
    for (let i = 0; i < 120 && still < 5 && (yaw ? cur < zlim : cur > zlim); i++) { await p.waitForTimeout(500); cur = await p.evaluate(() => __snd.player.pos.z); still = Math.abs(cur - last) < 0.02 ? still + 1 : 0; last = cur; }
    await p.evaluate(() => { __snd.player.keys = {}; }); return cur;
  };
  const blocked = await walk(-53.5, -42.3, Math.PI, -30);
  console.log('walked south along x -53.5 from z -42.3 to', blocked.toFixed(2));
  ok(blocked > -41.2 && blocked < NEW.z0 + 0.05, `player passes the old spot (z -41.65..-40) and is blocked by the moved crates (z ${blocked.toFixed(2)} <= ${NEW.z0})`);
  await p.evaluate(() => { __snd.tp(-55.5, -45, Math.PI * 0.95, 0); __snd.player.pitch = -0.05; }); await p.waitForTimeout(2500); await p.screenshot({ path: `${shots}/roundtrip_moved_crates.png` });
  ok(errs.length === 0, 'no console errors ' + JSON.stringify(errs));
  // ---- the constable: tutorial step 2 with the player far away; the north turn is at the moved point (z -44)
  const q = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 }); const e2 = []; q.on('pageerror', e => e2.push(e.message));
  await q.goto(`http://localhost:${port}/?debug&nolock&q=medium&tutorial&noopening`); await q.waitForFunction(() => window.__snd && __snd.ready, null, { timeout: 900000 });
  await q.evaluate(() => __snd.start({ noOpening: true })); await q.waitForFunction(() => __snd.G.state === 'play' && __snd.tut.on, null, { timeout: 60000 });
  const c = await q.evaluate(() => { const S = __snd, tut = S.tut, C = tut.C; S.player.place(-30, -3, -Math.PI / 2); tut.setStep(2); tut.cueStep2(); let turn = null, minZ = 0, bend = null;
    for (let i = 0; i < 3600 && C.mode !== 'off'; i++) { S.sim(1 / 60, 1 / 60); S.player.place(-30, -3, -Math.PI / 2); minZ = Math.min(minZ, C.z); if (C.mode === 'scanN' && turn === null) turn = [C.x, C.z]; if (C.mode === 'bend' && bend === null) bend = [C.x, C.z]; }
    return { turn, minZ, bend, mode: C.mode }; });
  ok(c.turn && Math.abs(c.turn[1] + 44) < 0.1 && c.minZ > -44.1, `the constable turns at the moved north end (z ${c.turn && c.turn[1].toFixed(2)}, never beyond ${c.minZ.toFixed(2)})`);
  ok(c.mode === 'off' && c.bend && Math.abs(c.bend[1] + 11) < 0.01, 'and still finishes the route round the bend');
  ok(e2.length === 0, 'no page errors in the tutorial run');
  console.log(fails ? 'ALLEY ROUNDTRIP: ' + fails + ' FAIL' : 'ALLEY ROUNDTRIP: all PASS'); await b.close(); process.exit(fails ? 1 : 0);
})();
