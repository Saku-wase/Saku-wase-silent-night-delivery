// Round trip check: after a stall (prop.stall.p02, moved +3 m in three z) and the barrow (+2 m x) were moved in the .blend and exported,
// the game's stall, its collider and cover moved with them. node detail_loop/stage_roundtrip.cjs PORT [shotdir]   (see tools/stage_roundtrip_test.sh)
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright');
const port = process.argv[2] || 5381, shots = process.argv[3] || '/tmp';
const NEWZ = -78.8 + 3;   // p02 z after the move
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&notutorial&noopening`);
  await p.waitForFunction(() => window.__snd && __snd.ready, null, { timeout: 900000 });
  let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
  const d = await p.evaluate(() => {
    const T = __snd.THREE, ch = __snd.stage.chunks.find(c => c.name === 'market'), meshes = []; ch.group.traverse(o => { if (o.isMesh) meshes.push(o); });
    const ray = (x, z) => { const r = new T.Raycaster(new T.Vector3(x, 3, z), new T.Vector3(0, -1, 0)); const h = r.intersectObjects(meshes, false); return h.length ? h[0].point.y : 0; };
    const t = __snd.tut;
    return { cols: ch.colliders.map(k => [k.x0, k.x1, k.z0, k.z1, k.y1]), yNew: ray(-60, -75.8), yOld: ray(-60, -78.8), barrowX: t.BARROW.x, cover0: t.covers[0], meshX: t.props[0].position.x, progs: __snd.renderer.info.programs.length };
  });
  const has = (a) => d.cols.some(k => k.every((v, i) => Math.abs(v - a[i]) < 1e-4));
  ok(has([-61.2, -58.8, NEWZ - 0.7, NEWZ + 0.8, 1.2]), 'collider moved with the stall: (-61.2,-58.8,' + (NEWZ - 0.7) + ',' + (NEWZ + 0.8) + ')');
  ok(!has([-61.2, -58.8, -79.5, -78.0, 1.2]), 'old collider gone');
  ok(d.yNew > 0.9, `ray at the new stall centre hits the stall (y ${d.yNew.toFixed(2)})`); ok(d.yOld < 0.9, `ray at the old centre hits nothing above 0.9 (y ${d.yOld.toFixed(2)})`);
  ok(Math.abs(d.barrowX - -38) < 1e-4 && Math.abs(d.meshX - -38) < 1e-4, `barrow moved to x -38 (data ${d.barrowX}, mesh ${d.meshX})`);
  ok(Math.abs(d.cover0.x0 - (-40.75 + 2)) < 1e-4 && Math.abs(d.cover0.x1 - (-39.25 + 2)) < 1e-4, 'barrow cover shifted +2 in x');
  ok(d.progs === 556, 'programs ' + d.progs);
  await p.evaluate(() => { __snd.start(); }); await p.waitForTimeout(2000); await p.evaluate(() => { __snd.opening && __snd.opening.skip && __snd.opening.skip(); }); await p.waitForFunction(() => __snd.G.state === 'play', null, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(1500);
  await p.evaluate(() => { __snd.G.openLock = null; __snd.player.frozen = false; });
  // walk north (W held) until the player stops moving (blocked) or reaches z -80.3; swiftshader frame rates make a fixed time unreliable
  const walk = async (x, z) => {
    await p.evaluate(([x, z]) => { __snd.child.timer = 9999; __snd.tp(x, z, 0, 0); __snd.player.pitch = 0; __snd.player.keys = { KeyW: true }; }, [x, z]);
    let last = z, still = 0, cur = z;
    for (let i = 0; i < 120 && still < 5 && cur > -80.3; i++) { await p.waitForTimeout(500); cur = await p.evaluate(() => __snd.player.pos.z); still = Math.abs(cur - last) < 0.02 ? still + 1 : 0; last = cur; }
    await p.evaluate(() => { __snd.player.keys = {}; }); return [0, cur];
  };
  const blocked = await walk(-60, -72), freed = await walk(-60, -77.5);
  console.log('walked north from z -72 to', blocked[1].toFixed(2), '; from z -77.5 to', freed[1].toFixed(2));
  ok(blocked[1] > NEWZ + 0.8 - 0.05, `player is blocked by the moved stall (z ${blocked[1].toFixed(2)} >= ${(NEWZ + 0.8).toFixed(2)})`);
  ok(freed[1] < -79.0, `player walks through where the old stall stood (z ${freed[1].toFixed(2)})`);
  await p.evaluate(() => { __snd.tp(-60, -72.5, 0, 0); __snd.player.pitch = -0.05; }); await p.waitForTimeout(2500); await p.screenshot({ path: `${shots}/roundtrip_moved_stall.png` });
  ok(errs.length === 0, 'no console errors ' + JSON.stringify(errs)); console.log(fails ? 'ROUNDTRIP: ' + fails + ' FAIL' : 'ROUNDTRIP: all PASS'); await b.close(); process.exit(fails ? 1 : 0);
})();
