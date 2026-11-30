// node detail_loop/alloc.cjs [outdoors|inside]  — sampling heap profile (allocation sites) while standing still; prints top JS sites.
const { chromium } = require('/opt/node-tools/node_modules/playwright/index.js');
const MODE = process.argv[2] || 'outdoors', PORT = process.env.PORT || 5180;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  await p.goto('http://localhost:' + PORT + '/?debug&q=low', { timeout: 180000, waitUntil: 'commit' });
  await p.waitForFunction(() => window.__snd, null, { timeout: 120000 }); await p.waitForTimeout(3000);
  await p.evaluate(() => __snd.start()); await p.waitForTimeout(25000);
  if (MODE === 'inside') { await p.evaluate(() => __snd.inside()); await p.waitForFunction(() => __snd.G.phase === 'inside' && __snd.G.state === 'play', null, { timeout: 120000 }); await p.waitForTimeout(2000); await p.evaluate(() => { __snd.child.startStir(0.1, true); }); await p.waitForTimeout(3000); await p.evaluate(() => __snd.tp(1, 9, 0, 0)); }
  const c = await p.context().newCDPSession(p);
  await c.send('HeapProfiler.enable'); await c.send('HeapProfiler.startSampling', { samplingInterval: 128, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  await p.waitForTimeout(12000);
  const { profile } = await c.send('HeapProfiler.stopSampling');
  const by = {}; let tot = 0;
  (function walk(n, own) { const f = n.callFrame; const mine = f.url.includes('/src/'); const lbl = (f.url.split('/').slice(-1)[0].split('?')[0]) + ':' + (f.lineNumber + 1) + ' ' + f.functionName; const o = mine ? lbl : own; const k = (o || 'other') + (mine ? '' : ' <- ' + f.functionName); by[o || 'other'] = (by[o || 'other'] || 0) + n.selfSize; tot += n.selfSize; n.children.forEach(c => walk(c, o)); })(profile.head, null);
  const leaf = {}; (function w2(n, inR) { const f = n.callFrame; const r = inR || (f.url.includes('/src/') && f.functionName === 'render'); if (r) { const k = f.functionName + ' ' + f.url.split('/').slice(-1)[0].split('?')[0] + ':' + (f.lineNumber + 1); leaf[k] = (leaf[k] || 0) + n.selfSize; } n.children.forEach(c => w2(c, r)); })(profile.head, false);
  console.log('--- leaf functions under post.render'); Object.entries(leaf).sort((a, b) => b[1] - a[1]).slice(0, 12).forEach(([k, v]) => console.log(((v / 1024) | 0) + 'KB', k));
  const paths = {}; (function w3(n, path) { const f = n.callFrame; const np = [...path, f.functionName || '(anon)']; if (f.functionName === 'getParameters') { const k = np.slice(-14).join(' > '); paths[k] = (paths[k] || 0) + n.selfSize; return; } n.children.forEach(c => w3(c, np)); })(profile.head, []);
  console.log('--- getParameters call paths'); Object.entries(paths).sort((a, b) => b[1] - a[1]).slice(0, 4).forEach(([k, v]) => console.log(((v / 1024) | 0) + 'KB', k));
  console.log('total sampled KB', (tot / 1024) | 0);
  Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 25).forEach(([k, v]) => console.log(((v / 1024) | 0) + 'KB', k));
  await b.close();
})();
