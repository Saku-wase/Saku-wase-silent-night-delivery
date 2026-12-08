// shared helpers for the op2_*.cjs opening tests (headless chromium, ?debug&nolock)
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright');
const PORT = process.env.PORT || 5221;
exports.PORT = PORT;
exports.open = async (q = 'medium', extra = '') => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto(`http://localhost:${PORT}/?debug&nolock&q=${q}${extra}`);
  await p.waitForFunction(() => window.__snd && __snd.ready, null, { timeout: 900000 });
  return { b, p, errs };
};
// draw calls / triangles of one real frame
exports.meas = (p) => p.evaluate(() => new Promise(res => { setTimeout(() => res({ calls: -1, tris: -1 }), 20000); const R = __snd.renderer; R.info.autoReset = false; requestAnimationFrame(() => { R.info.reset(); requestAnimationFrame(() => { const i = R.info.render; const o = { calls: i.calls, tris: i.triangles }; R.info.autoReset = true; res(o); }); }); }));
exports.progs = (p) => p.evaluate(() => __snd.renderer.info.programs.length);
