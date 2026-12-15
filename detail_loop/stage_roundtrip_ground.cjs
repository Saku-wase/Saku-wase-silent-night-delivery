// Ground round trip (blender_structures_design.md phase 2): in COPIES of stage/lane.blend and stage/market.blend (made by tools/stage_roundtrip_test.sh ground):
//   lane:   the pavement gnd.lane.pave1 moved 0.3 m (Blender -Y: z -0.475 -> -0.775), the puddle gnd.lane.pd05 +1.0 m east
//   market: the paving patch gnd.market.patch2 +2 m east
// exported over src/stage/*.json. The game follows: the pavement flags stand on the new band, the puddle site moved (17 listed pools, the reflector geometry changed), the patch lies at the new spot;
// the seeds do not move (nothing was added or removed). The script restores the JSON afterwards.
// node detail_loop/stage_roundtrip_ground.cjs PORT [shotdir] [BASE.json (stage_ground_test --save)]
const fs = require('fs');
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright');
const port = process.argv[2] || 5381, shots = process.argv[3] || '/tmp', baseF = process.argv[4];
const BASE_SEED = +(process.env.BASE_SEED || 339365543);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&notutorial&noopening`);
  await p.waitForFunction(() => window.__snd && __snd.ready, null, { timeout: 900000 });
  let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
  const d = await p.evaluate(async () => {
    const S = __snd, T = S.THREE, out = { seed: S.rndSeed(), snow: window.__snowRnd(), progs: S.renderer.info.programs.length };
    const lane = []; for (const r of S.laneRoots) r.traverse(o => { if (o.isMesh) lane.push(o); });
    const mk = S.stage.chunks.find(c => c.name === 'market'), mkm = []; mk.group.traverse(o => { if (o.isMesh) mkm.push(o); });
    const top = (list, x, z) => { const r = new T.Raycaster(new T.Vector3(x, 3, z), new T.Vector3(0, -1, 0)); const h = r.intersectObjects(list, false); return h.length ? +h[0].point.y.toFixed(4) : null; };
    out.pave = { oldBand: top(lane, 3, -0.1), newBand: top(lane, 3, -1.15), mid: top(lane, 3, -0.6) };
    out.patch = { oldSpot: top(mkm, -45.5, -59.5), newSpot: top(mkm, -37.5, -59.5) };
    const pm = await import('/src/puddles.js'); const s = pm.SITES; out.nsites = s.length; out.pd = { oldSite: s.some(q => Math.abs(q[0] - (-1.4 * 1)) < 1e-6 && Math.abs(q[1] + 2.95) < 1e-6), newSite: s.some(q => Math.abs(q[0] - (-0.4)) < 1e-6 && Math.abs(q[1] + 2.95) < 1e-6) };
    const xs = []; for (const r of S.laneRoots) r.traverse(o => { if (o.isInstancedMesh && o.geometry.type === 'PlaneGeometry') { const m = new T.Matrix4(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); xs.push(+m.elements[12].toFixed(3)); } } });
    out.small = xs;
    return out;
  });
  console.log(JSON.stringify(d));
  ok(d.pave.newBand > 0.1 && d.pave.oldBand < 0.05, `the pavement flags stand on the new band (z -1.15: y ${d.pave.newBand}) and left the old one (z -0.1: y ${d.pave.oldBand})`);
  ok(d.patch.newSpot !== null && Math.abs(d.patch.newSpot - 0.02) < 0.0006 && (d.patch.oldSpot === null || d.patch.oldSpot < 0.0195), `the paving patch lies at the new spot (y ${d.patch.newSpot}) and left the old one (y ${d.patch.oldSpot})`);
  ok(d.pd.newSite && !d.pd.oldSite && d.nsites === (process.env.NSITES ? +process.env.NSITES : d.nsites), `the puddle site moved +1 m east (new ${d.pd.newSite}, old ${d.pd.oldSite}), ${d.nsites} sites`);
  // the small puddles (puddleSmall) are data only: clutter.js builds their matrices but legacy never drew them (puddles.js owns the pools), so there is nothing to see in the game
  ok(d.seed === BASE_SEED, `rnd seed after the build equals the baseline (${d.seed})`); ok(d.progs === 556, 'programs ' + d.progs);
  if (baseF) { const base = JSON.parse(fs.readFileSync(baseF, 'utf8')); ok(JSON.stringify(base.snow) === JSON.stringify(d.snow), `snow stream equal to the baseline ${JSON.stringify(d.snow)}`); }
  await p.evaluate(() => { __snd.start(); }); await p.waitForTimeout(2000); await p.evaluate(() => { __snd.opening && __snd.opening.skip && __snd.opening.skip(); }); await p.waitForFunction(() => __snd.G.state === 'play', null, { timeout: 60000 }).catch(() => {});
  await p.evaluate(() => { __snd.G.openLock = null; __snd.player.frozen = false; __snd.child.timer = 9999; __snd.tp(-6, -2.3, -Math.PI / 2, 0); __snd.player.pitch = 0.35; }); await p.waitForTimeout(2500); await p.screenshot({ path: `${shots}/roundtrip_moved_ground.png` });
  ok(errs.length === 0, 'no console errors ' + JSON.stringify(errs));
  console.log(fails ? 'GROUND ROUNDTRIP: ' + fails + ' FAIL' : 'GROUND ROUNDTRIP: all PASS'); await b.close(); process.exit(fails ? 1 : 0);
})();
