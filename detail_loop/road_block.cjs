// node detail_loop/road_block.cjs [shots_dir]   (dev server on :5180, PW=/opt/node-tools/node_modules/playwright/index.js)
// a) scripted walks south from TUT_START (all lanes, walk/run/crouch)  b) reachability flood fill  c) dray radio line once  d) programs + draw calls  e) 2 shots
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright/index.js');
const OUT = process.argv[2]; const MODE = process.argv[3] || 'all';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  let errs = 0; p.on('pageerror', e => { errs++; console.log('PAGEERR', e.message); }); p.on('console', m => { if (m.type() === 'error') { errs++; console.log('CONSOLE', m.text().slice(0, 200)); } });
  await p.goto('http://localhost:5180/?debug&nolock&tutorial&q=medium'); await p.waitForFunction(() => window.__snd && window.__snd.ready, null, { timeout: 300000 });
  await p.evaluate(() => { window.__says = []; new MutationObserver(() => { const s = document.getElementById('sub'); if (!s.hidden) window.__says.push(s.textContent); }).observe(document.getElementById('sub'), { childList: true, subtree: true }); __snd.start({ nolock: true }); });
  await p.waitForTimeout(3000);
  const prog = () => p.evaluate(() => __snd.renderer.info.programs.length);
  const P0 = await prog(); console.log('programs at start', P0);
  const calls = async (n) => { const r = await p.evaluate(() => new Promise(res => { const R = __snd.renderer; R.info.autoReset = false; requestAnimationFrame(() => { R.info.reset(); requestAnimationFrame(() => { const i = R.info.render; const o = { calls: i.calls, tris: i.triangles }; R.info.autoReset = true; res(o); }); }); })); console.log('calls', n, JSON.stringify(r)); return r; };

  if (MODE === 'all' || MODE === 'walk') {
    // a) walks. yaw PI faces +z (south). start z -77 (north of everything); sim until z stops or 45 s
    await p.evaluate(() => { __snd.tut.T.cue1 = 1e9; });   // keep the drunk away so a seen-fail does not interrupt the walks
    const trials = [];
    for (const x of [-34.1, -33, -30, -28.9, -26, -22, -21.7]) for (const mode of ['walk', 'run', 'crouch']) trials.push([x, mode, 0]);
    for (const [x, yaw] of [[-33, Math.PI - 0.8], [-24, Math.PI + 0.8], [-30, Math.PI - 0.3], [-26, Math.PI + 0.3]]) trials.push([x, 'run', yaw - Math.PI]);
    let worst = -999, bad = 0;
    for (const [x, mode, dy] of trials) {
      const r = await p.evaluate(([x, mode, dy]) => {
        const P = __snd.player, G = __snd.G; P.keys = {}; P.crouch = false; G.state = 'play'; if (__snd.tut.T.step > 2) __snd.tut.setStep(2);
        __snd.tp(x, -68, Math.PI + dy, 0); P.keys = { KeyW: true }; if (mode === 'run') P.keys.ShiftLeft = true; if (mode === 'crouch') P.keys.KeyC = true;
        let maxz = -999, st = null;
        for (let t = 0; t < 70; t += 2) { __snd.sim(2); if (G.state !== 'play') { st = G.state; G.state = 'play'; } maxz = Math.max(maxz, P.pos.z); }
        const o = { x: +P.pos.x.toFixed(2), z: +P.pos.z.toFixed(2), maxz: +maxz.toFixed(2), st }; P.keys = {}; return o;
      }, [x, mode, dy]);
      worst = Math.max(worst, r.maxz); if (r.maxz > -50.35) bad++;
      console.log('walk', x, mode, dy.toFixed(2), JSON.stringify(r));
    }
    console.log(`WALK worst maxz ${worst} (barrier face -50.15, player stops at -50.40), crossing: ${bad}`);
    await p.waitForTimeout(16000);
    const says = await p.evaluate(() => window.__says.filter(s => s.includes('ビール馬車')));
    console.log('dray radio lines shown', says.length, new Set(says).size, 'all says', await p.evaluate(() => window.__says.length));
  }
  if (MODE === 'radio') {   // c) fresh page: approach the dray, wait (real time, the headless loop is slow) for the line, leave and come back: still exactly one
    await p.evaluate(() => { __snd.tut.T.cue1 = 1e9; __snd.G.state = 'play'; __snd.tp(-30, -70, Math.PI, 0); __snd.sim(1); });
    const cnt = () => p.evaluate(() => window.__says.filter(s => s.includes('ビール馬車')).length);
    console.log('before approach', await cnt());
    await p.evaluate(() => { __snd.tp(-30, -56, Math.PI, 0); __snd.sim(1); });
    for (let i = 0; i < 40 && !(await cnt()); i++) await p.waitForTimeout(3000);
    console.log('after approach', await cnt(), await p.evaluate(() => window.__says.at(-1)));
    for (let k = 0; k < 3; k++) { await p.evaluate(() => { __snd.tp(-30, -75, Math.PI, 0); __snd.sim(1); __snd.tp(-30, -54, Math.PI, 0); __snd.sim(1); }); await p.waitForTimeout(8000); }
    console.log('after leaving and returning x3', await cnt());
  }
  if (MODE === 'all' || MODE === 'flood') {
    const R = await p.evaluate(() => {
      const cols = __snd.level.colliders, RP = 0.25, X0 = -80, X1 = -8, Z0 = -100, Z1 = 32, S = 0.1, W = Math.round((X1 - X0) / S), H = Math.round((Z1 - Z0) / S);
      const build = (top, crouch, drop) => {
        const blk = new Uint8Array(W * H);
        for (const c of cols) {
          if (drop && drop(c)) continue; if (c.y1 <= 0.05 || c.y0 >= top) continue; if (c.crouchPass && crouch) continue;
          const i0 = Math.max(0, Math.floor((c.x0 - RP - X0) / S)), i1 = Math.min(W - 1, Math.ceil((c.x1 + RP - X0) / S)), j0 = Math.max(0, Math.floor((c.z0 - RP - Z0) / S)), j1 = Math.min(H - 1, Math.ceil((c.z1 + RP - Z0) / S));
          for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = X0 + i * S, z = Z0 + j * S, cx = Math.max(c.x0, Math.min(x, c.x1)), cz = Math.max(c.z0, Math.min(z, c.z1)); if ((x - cx) ** 2 + (z - cz) ** 2 < RP * RP) blk[j * W + i] = 1; }
        }
        return blk;
      };
      const bfs = (blk, sx, sz) => {
        const seen = new Uint8Array(W * H), q = new Int32Array(W * H); let h = 0, t = 0; const s = Math.round((sz - Z0) / S) * W + Math.round((sx - X0) / S); seen[s] = 1; q[t++] = s;
        while (h < t) { const k = q[h++], i = k % W, j = (k / W) | 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, bb = j + dj; if (a < 0 || bb < 0 || a >= W || bb >= H) continue; const n = bb * W + a; if (!seen[n] && !blk[n]) { seen[n] = 1; q[t++] = n; } } }
        return seen;
      };
      const at = (seen, x, z) => !!seen[Math.round((z - Z0) / S) * W + Math.round((x - X0) / S)];
      const isDray = (c) => c.z0 > -50.3 && c.z1 < -48.9 && c.x0 < -34 || (c.z0 > -50.2 && c.z1 < -48.9 && c.y1 === 3 && c.x1 > -21.3 && c.x0 < -34);
      const alley = (c) => c.x0 >= -57 && c.x1 <= -53 && 0; // placeholder
      const out = {};
      for (const [name, top, crouch] of [['stand', 1.7, false], ['crouch', 1.0, true]]) {
        const full = bfs(build(top, crouch), -30, -79), nod = bfs(build(top, crouch, c => c.z0 > -50.3 && c.z1 < -48.9 && c.y1 === 3 && c.x0 < -34 && c.x1 > -22), -30, -79);
        // block the alley (a wall across it at z -40) to prove it is the only way
        const blkA = build(top, crouch); for (let j = Math.round((-41 - Z0) / S); j < Math.round((-39 - Z0) / S); j++) for (let i = Math.round((-58 - X0) / S); i < Math.round((-52 - X0) / S); i++) blkA[j * W + i] = 1;
        const noAlley = bfs(blkA, -30, -79);
        out[name] = { arch: at(full, -20.5, -2.3), roadSouth: at(full, -28, -40), alleyMouth: at(full, -33.4, -11), alleyN: at(full, -55, -50), square: at(full, -50, -60), corridor: at(full, -48, -53), noDrayArch: at(nod, -20.5, -2.3), noDrayRoadSouth: at(nod, -28, -40), noAlleyArch: at(noAlley, -20.5, -2.3), noAlleyRoad: at(noAlley, -28, -40), noDrayNoAlleyArch: at(bfs((() => { const bk = build(top, crouch, c => c.z0 > -50.3 && c.z1 < -48.9 && c.y1 === 3 && c.x0 < -34 && c.x1 > -22); for (let j = Math.round((-41 - Z0) / S); j < Math.round((-39 - Z0) / S); j++) for (let i = Math.round((-58 - X0) / S); i < Math.round((-52 - X0) / S); i++) bk[j * W + i] = 1; return bk; })(), -30, -79), -20.5, -2.3) };
        // every reachable cell south of the barrier that is NOT reachable through the alley: count cells on the road reachable only with... (arch false in noAlley proves it)
      }
      return out;
    });
    console.log('FLOOD', JSON.stringify(R, null, 1));
  }
  if (MODE === 'all' || MODE === 'calls') {
    const poses = [['station', -30, -79, 3 * Math.PI / 4], ['look_dray', -29, -60, Math.PI], ['near_dray', -29, -53, Math.PI], ['road_south', -28, -30, Math.PI]];
    for (const [n, x, z, yaw] of poses) { await p.evaluate(([x, z, yaw]) => { __snd.G.state = 'play'; __snd.tp(x, z, yaw, 0); __snd.player.pitch = 0; __snd.player.keys = {}; }, [x, z, yaw]); await p.waitForTimeout(1500); await calls(n); }
    console.log('programs at end', await prog(), '(start', P0, ')');
  }
  if (OUT && (MODE === 'all' || MODE === 'shots')) {
    const shot = async (n, x, z, yaw, pitch = 0) => { await p.evaluate(([x, z, yaw, pitch]) => { __snd.G.state = 'play'; __snd.player.keys = {}; __snd.tp(x, z, yaw, 0); __snd.player.pitch = pitch; }, [x, z, yaw, pitch]); await p.waitForTimeout(2500); await p.screenshot({ path: `${OUT}/${n}.png` }); };
    await shot('rb_station', -30, -79, Math.PI - 0.05, 0.0);
    await shot('rb_close', -28.5, -55.0, Math.PI + 0.1, 0.12);
    await shot('rb_viaduct', -28.5, 3.0, -Math.PI / 2 - 0.5, 0.0);
  }
  console.log('errors', errs);
  await b.close();
})();
