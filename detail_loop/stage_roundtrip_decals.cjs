// Decal round trip (blender_structures_design.md phase 1): in a COPY of stage/station.blend the enamel sign dcl.station.sign was moved +3 m east (u 6 -> 9) and the timetable
// dcl.station.timetable +2 m east (u 19 -> 21), then exported. The cards of the game follow: a horizontal ray from the south hits the card (not the bare wall) at the new spot only.
// node detail_loop/stage_roundtrip_decals.cjs PORT [shotdir]   (see tools/stage_roundtrip_test.sh decals)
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
    // the station wall is the plane z -81 (face.stn, nz +1, u runs east from x -36); a ray from z -70 towards -z returns the z of the first surface
    const hit = (x, y) => { const r = new T.Raycaster(new T.Vector3(x, y, -70), new T.Vector3(0, 0, -1)); const h = r.intersectObjects(meshes, false); return h.length ? h[0].point.z : null; };
    const u = (v) => -36 + v;
    return { wall: hit(-34, 4.2), signOld: hit(u(6), 4.2), signNew: hit(u(9), 4.2), ttOld: hit(u(19), 1.0), ttNew: hit(u(21), 1.0), clock: hit(u(22.5), 5), seed: __snd.rndSeed(), progs: __snd.renderer.info.programs.length };
  });
  console.log(JSON.stringify(d));
  ok(d.wall !== null && d.signNew > d.wall + 0.05, `the sign is at the new spot (u 9: z ${d.signNew && d.signNew.toFixed(3)} vs wall ${d.wall && d.wall.toFixed(3)})`);
  ok(d.signOld < d.wall + 0.05, `the old sign spot (u 6) is bare wall again (z ${d.signOld && d.signOld.toFixed(3)})`);
  ok(d.ttNew > d.wall + 0.05, `the timetable is at the new spot (u 21: z ${d.ttNew && d.ttNew.toFixed(3)})`);
  ok(d.ttOld < d.wall + 0.05, `the old timetable spot (u 19) is bare wall again (z ${d.ttOld && d.ttOld.toFixed(3)})`);
  ok(d.clock > d.wall + 0.02, `the unmoved wall clock stays (u 22.5: z ${d.clock && d.clock.toFixed(3)})`);
  ok(d.seed === BASE_SEED, `rnd seed after the build equals the baseline (${d.seed})`); ok(d.progs === 556, 'programs ' + d.progs);
  await p.evaluate(() => { __snd.start(); }); await p.waitForTimeout(2000); await p.evaluate(() => { __snd.opening && __snd.opening.skip && __snd.opening.skip(); }); await p.waitForFunction(() => __snd.G.state === 'play', null, { timeout: 60000 }).catch(() => {});
  await p.evaluate(() => { __snd.G.openLock = null; __snd.player.frozen = false; __snd.child.timer = 9999; __snd.tp(-22, -72, Math.PI, 0); __snd.player.pitch = 0.25; }); await p.waitForTimeout(2500); await p.screenshot({ path: `${shots}/roundtrip_moved_decals.png` });
  ok(errs.length === 0, 'no console errors ' + JSON.stringify(errs));
  console.log(fails ? 'DECAL ROUNDTRIP: ' + fails + ' FAIL' : 'DECAL ROUNDTRIP: all PASS'); await b.close(); process.exit(fails ? 1 : 0);
})();
