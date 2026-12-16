// House furniture display meshes, step 1 of `npm run stage:models` (a LOCAL cache, gitignored: stage/cache/). A headless browser loads the game, and tools/house_glb_export.js fits every furniture kind with the
// game's own place() / prep() (the meshopt-compressed public/models/*.glb are decoded by three, which Blender 4.5 cannot do) and writes it as a plain, uncompressed, texture-free GLB to stage/cache/house_glb/<kind>.glb.
// Step 2 (tools/stage_models.py) turns them into stage/cache/house_models.blend, which stage/house.blend links.
//   npm run stage:models                         start a dev server on a free port
//   node tools/stage_models.cjs --port 5173      use a running dev server
const fs = require('fs'), path = require('path'), cp = require('child_process'), http = require('http');
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright');
const a = process.argv.slice(2), arg = (k) => { const i = a.indexOf(k); return i < 0 ? null : a[i + 1]; };
const root = path.join(__dirname, '..');
const up = (port) => new Promise(r => http.get(`http://localhost:${port}/`, () => r(true)).on('error', () => r(false)));
(async () => {
  let port = +arg('--port'), vite = null;
  if (!port) { port = 5790 + Math.floor(Math.random() * 100); vite = cp.spawn('npx', ['vite', '--port', String(port), '--strictPort'], { cwd: root, stdio: 'ignore' }); for (let i = 0; i < 60 && !(await up(port)); i++) await new Promise(r => setTimeout(r, 500)); }
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  // a cold Vite run may re-optimise its dependencies and reload the page once: load again until the game is ready and the export ran
  let r = null;
  for (let i = 0; i < 4 && !r; i++) {
    try {
      await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&noopening`);
      await p.waitForFunction(() => window.__snd && __snd.ready, null, { timeout: 900000 });
      r = await p.evaluate(async () => { const m = await import('/tools/house_glb_export.js'); const o = await m.run(); return Object.fromEntries(Object.entries(o.kinds).map(([k, v]) => [k, v.glb])); });
    } catch (e) { if (i === 3) throw e; console.log('stage_models: page reloaded, again'); }
  }
  const dir = path.join(root, 'stage/cache/house_glb'); fs.mkdirSync(dir, { recursive: true });
  let n = 0, bytes = 0;
  for (const [k, g] of Object.entries(r)) { const buf = Buffer.from(g, 'base64'); fs.writeFileSync(path.join(dir, k + '.glb'), buf); n++; bytes += buf.length; }
  console.log('stage_models:', n, 'kinds ->', path.relative(root, dir), (bytes / 1e6).toFixed(1) + ' MB');
  await b.close(); if (vite) vite.kill();
})().catch(e => { console.error(e); process.exit(1); });
