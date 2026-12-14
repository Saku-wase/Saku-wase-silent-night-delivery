// 4 fixed views of the market ruin (--views lane: the lane street, --views alley: the alley, --views road: the main road) at 960x540 (q=medium, deviceScaleFactor 1). node detail_loop/stage_shots.cjs --port P --tag T [--dir D] [--views lane|alley] [--play]
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright');
const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf(k); return i < 0 ? d : a[i + 1]; };
const port = arg('--port', 5381), tag = arg('--tag', 'x'), dir = arg('--dir', '/tmp');
const LANE_VIEWS = [['ln_west', -9, -1.6, -1.69], ['ln_mid', 3, -2.3, -1.57], ['ln_east', 14, -2.3, -1.57], ['ln_end', 21, -2.2, -1.5]];
const ALLEY_VIEWS = [['al_in', -55, -51.5, Math.PI], ['al_mid', -55, -30, Math.PI], ['al_bend', -50, -11.6, -Math.PI / 2], ['al_back', -55, -14, 0]];
const ROAD_VIEWS = [['rd_dray', -29, -58, Math.PI], ['rd_mid', -30, -40, Math.PI], ['rd_mouth', -30, -15, Math.PI], ['rd_cabs', -29.5, 2, Math.PI]];
const MARKET_VIEWS = [['mk_south', -36, -53.2, Math.PI / 2], ['mk_nw', -45, -58, Math.PI / 4], ['mk_east', -68, -60, -Math.PI / 2], ['mk_north', -55, -77, Math.PI]];
const VIEWS = { lane: LANE_VIEWS, alley: ALLEY_VIEWS, road: ROAD_VIEWS }[arg('--views', 'market')] || MARKET_VIEWS;
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&${a.includes('--play') ? 'notutorial' : 'tutorial'}&noopening`);
  await p.waitForFunction(() => window.__snd && __snd.ready, null, { timeout: 900000 });
  if (a.includes('--play')) {   // in-game views (not the title flythrough): start without the opening, no tutorial actors
    await p.evaluate(() => __snd.start({ noOpening: true })); await p.waitForFunction(() => __snd.G.state === 'play', null, { timeout: 60000 }); await p.evaluate(() => { __snd.G.openLock = null; __snd.player.frozen = false; });
  }
  for (const [n, x, z, yaw] of VIEWS) {
    await p.evaluate(([x, z, yaw]) => { __snd.child.timer = 9999; __snd.tp(x, z, yaw, 0); __snd.player.pitch = 0; }, [x, z, yaw]);
    await p.waitForTimeout(2500); await p.screenshot({ path: `${dir}/${tag}_${n}.png` });
  }
  console.log('shots', tag, 'errors', JSON.stringify(errs)); await b.close();
})();
