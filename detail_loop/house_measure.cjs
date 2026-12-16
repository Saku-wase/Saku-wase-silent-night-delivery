// Phase 3 reference data, measured in the browser against the game's own code (a dev server with the LEGACY src/stage/house.json must run on PORT):
//   tools/house_ref.json  = { sizes: {kind: [x, y, z]}, resolved: {id: [x, y, z]} (group origins of the legacy items, wall snap applied), own: {id: [[x0, x1, z0, z1, y0, y1, crouch]...]} (the colliders of each
//                           code-built furniture group at its legacy position), walls: [the wall runs of the shell, reference only] }
//   stage/cache/house_glb/<kind>.glb = the fitted model at the origin (gitignored cache, see npm run stage:models)
//   node detail_loop/house_measure.cjs PORT [--check]     (--check: only compare with the committed tools/house_ref.json)
const fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright');
const a = process.argv.slice(2), port = a[0] || 5381, check = a.includes('--check');
const root = path.join(__dirname, '..');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&noopening`);
  await p.waitForFunction(() => window.__snd && __snd.ready, null, { timeout: 900000 });
  const r = await p.evaluate(async () => {
    const m = await import('/tools/house_glb_export.js'); const out = await m.run();
    const L = __snd.level, own = {}; for (const o of L.own) (own[o.id] ||= []).push(...o.cols); out.own = own;
    out.walls = L.walls; return out;
  });
  const rnd = v => typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : Array.isArray(v) ? v.map(rnd) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, rnd(x)])) : v;
  const ref = rnd({ sizes: Object.fromEntries(Object.entries(r.kinds).map(([k, v]) => [k, v.size])), resolved: r.resolved, own: r.own, walls: r.walls });
  const text = JSON.stringify(ref, null, 1) + '\n', file = path.join(root, 'tools/house_ref.json');
  if (check) { const same = fs.existsSync(file) && fs.readFileSync(file, 'utf8') === text; console.log(same ? 'house_measure --check OK' : 'house_measure --check: tools/house_ref.json is stale (run: node detail_loop/house_measure.cjs PORT)'); await b.close(); process.exit(same ? 0 : 1); }
  fs.mkdirSync(path.join(root, 'stage/cache/house_glb'), { recursive: true });
  for (const [k, v] of Object.entries(r.kinds)) fs.writeFileSync(path.join(root, 'stage/cache/house_glb', k + '.glb'), Buffer.from(v.glb, 'base64'));
  fs.writeFileSync(file, text);
  console.log('wrote tools/house_ref.json:', Object.keys(ref.sizes).length, 'kinds,', Object.keys(ref.resolved).length, 'resolved items,', Object.keys(ref.own).length, 'owned groups,', ref.walls.length, 'wall runs; glb bytes', Object.values(r.kinds).reduce((s, v) => s + Buffer.from(v.glb, 'base64').length, 0), 'errors', JSON.stringify(errs));
  await b.close();
})();
