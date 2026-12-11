// 4 fixed views of the market ruin (--views lane: the lane street) at 960x540 (q=medium, deviceScaleFactor 1). node detail_loop/stage_shots.cjs --port P --tag T [--dir D]
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright');
const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf(k); return i < 0 ? d : a[i + 1]; };
const port = arg('--port', 5381), tag = arg('--tag', 'x'), dir = arg('--dir', '/tmp');
const LANE_VIEWS = [['ln_west', -9, -1.6, -1.69], ['ln_mid', 3, -2.3, -1.57], ['ln_east', 14, -2.3, -1.57], ['ln_end', 21, -2.2, -1.5]];
const MARKET_VIEWS = [['mk_south', -36, -53.2, Math.PI / 2], ['mk_nw', -45, -58, Math.PI / 4], ['mk_east', -68, -60, -Math.PI / 2], ['mk_north', -55, -77, Math.PI]];
const VIEWS = arg('--views', 'market') === 'lane' ? LANE_VIEWS : MARKET_VIEWS;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&tutorial&noopening`);
  await p.waitForFunction(() => window.__snd && __snd.ready, null, { timeout: 900000 });
  for (const [n, x, z, yaw] of VIEWS) {
    await p.evaluate(([x, z, yaw]) => { __snd.child.timer = 9999; __snd.tp(x, z, yaw, 0); __snd.player.pitch = 0; }, [x, z, yaw]);
    await p.waitForTimeout(2500); await p.screenshot({ path: `${dir}/${tag}_${n}.png` });
  }
  console.log('shots', tag, 'errors', JSON.stringify(errs)); await b.close();
})();
