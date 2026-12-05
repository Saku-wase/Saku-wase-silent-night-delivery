// T8 (sleigh rules) + T12 (the tutorial route is not blocked by the parked sleigh). node op2_t8.cjs [tut]
const L = require('./op2_lib.cjs'); const TUT = process.argv[2] === 'tut';
(async () => {
  const { b, p, errs } = await L.open('medium', TUT ? '&tutorial' : '&notutorial'); const out = {};
  out.title = await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r({ state: __snd.G.state, visible: __snd.sleigh.root.visible })))));
  await p.evaluate(() => __snd.start({ noOpening: true })); await p.waitForTimeout(1500);
  out.noOpening = await p.evaluate((TUT) => { const S = __snd, pad = TUT ? { x: -28.4, z: -70.5 } : { x: -28.4, z: -2.3 }; S.tp(pad.x + 6, pad.z, Math.PI / 2, 0); return { parked: S.sleigh.isParked(), cols: S.level.colliders.filter(c => c.sleigh).length }; }, TUT);
  await p.waitForTimeout(600); out.visibleNear = await p.evaluate(() => __snd.sleigh.root.visible);
  out.farHidden = await p.evaluate(() => { __snd.tp(-30, 20, 0, 0); return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(!__snd.sleigh.root.visible)))); });
  // blocked: walk straight into the sleigh's side from the east / west
  out.walk = await p.evaluate((TUT) => { const S = __snd, pl = S.player, pad = TUT ? { x: -28.4, z: -70.5 } : { x: -28.4, z: -2.3 }; const side = TUT ? -1 : 1; const x0 = pad.x + side * 3, yaw = side > 0 ? Math.PI / 2 : -Math.PI / 2; S.tp(x0, pad.z, yaw, 0); pl.keys = { KeyW: true }; S.G.openLock = null; pl.frozen = false; S.sim(2.5); pl.keys = {}; return { start: x0, end: +pl.pos.x.toFixed(2), stoppedBy: +(Math.abs(pl.pos.x - pad.x)).toFixed(2) }; }, TUT);
  // inside: hidden
  await p.evaluate(() => __snd.inside()); await p.waitForFunction(() => __snd.G.phase === 'inside' && __snd.G.state === 'play', null, { timeout: 90000 }); await p.waitForTimeout(800);
  out.inside = await p.evaluate(() => !__snd.sleigh.root.visible);
  // T12: reachability on a 0.25 m grid from TUT_START to the lane end of the road, with and without the sleigh colliders
  out.route = await p.evaluate(() => { const cols = __snd.level.colliders, R = 0.25; const ok = (x, z, skipSl) => { for (const c of cols) { if (skipSl && c.sleigh) continue; if (c.y1 <= 0.05 || c.y0 >= 1.7) continue; if (c.crouchPass) continue; const cx = Math.max(c.x0, Math.min(x, c.x1)), cz = Math.max(c.z0, Math.min(z, c.z1)); if ((x - cx) ** 2 + (z - cz) ** 2 < R * R) return false; } return true; };
    const bfs = (skipSl) => { const st = [-30, -79], seen = new Set(), q = [st], key = (x, z) => Math.round(x * 4) + ',' + Math.round(z * 4); seen.add(key(...st)); let reach = 0, goal = false, maxZ = -99; while (q.length) { const [x, z] = q.pop(); reach++; if (z > maxZ) maxZ = z; if (z > -3) goal = true; for (const [dx, dz] of [[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]]) { const nx = x + dx, nz = z + dz; if (nx < -40 || nx > -18 || nz < -90 || nz > 10) continue; const k = key(nx, nz); if (seen.has(k) || !ok(nx, nz, skipSl)) continue; seen.add(k); q.push([nx, nz]); } } return { reach, goal, maxZ }; };
    return { withSleigh: bfs(false), withoutSleigh: bfs(true) }; });
  console.log(JSON.stringify(out)); console.log('errors', errs); await b.close();
})();
