// Phase 0: measure the K values (draws of the two seeded streams, textures.js rnd() and snow.js's LCG) of every slot the structure plan names (blender_structures_design.md 6.3).
//   node detail_loop/rndk_measure.cjs PORT [--write]     (a dev server on PORT; the page is opened with ?debug&rndk)
// The marks mb()/me() (src/rndmark.js) sit in the legacy code around each future slot. Prints one line per slot; --write writes src/stage/rndk.json:
//   { "rnd": { group: [[id, K]...] }, "snow": { group: [[id, K]...] }, "seed": <rnd seed after the build>, "snow_after": {n, seed} }
// Run it twice: the file must be identical (a drift means a slot depends on the page, which it must not).
const fs = require('fs');
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright');
const a = process.argv.slice(2), port = a[0] || 5381, write = a.includes('--write');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto(`http://localhost:${port}/?debug&rndk&nolock&q=medium&tutorial&noopening`);
  await p.waitForFunction(() => window.__snd && __snd.ready, null, { timeout: 900000 });
  const d = await p.evaluate(() => ({ marks: window.__rndMarks, seed: __snd.rndSeed(), snow: window.__snowRnd(), rndK: window.__rndK }));
  await b.close();
  const open = {}, K = {};
  for (const [k, id, r, s] of d.marks) { if (k === 'b') { if (open[id]) throw new Error('nested / repeated begin ' + id); open[id] = [r, s]; } else { const o = open[id]; if (!o) throw new Error('end without begin ' + id); K[id] = [r - o[0], s - o[1]]; delete open[id]; } }
  if (Object.keys(open).length) throw new Error('unclosed marks ' + Object.keys(open));
  const group = (id) => id.startsWith('lane.far') ? 'lane.far' : id.startsWith('ext.terrace') ? 'ext.terrace' : id.startsWith('facade.') || id.startsWith('strip.') || id.startsWith('drift.') ? 'stage.' + id.split('.')[1] : id.startsWith('fac.') || id.startsWith('fdrift.') ? 'stage.' + (id.split('.')[1] === 'station' ? 'stn' : id.split('.')[1]) : id.startsWith('stage.') ? 'chunks' : id;
  const out = { rnd: {}, snow: {} };
  for (const [id, [r, s]] of Object.entries(K)) { const g = group(id); if (r) (out.rnd[g] ||= []).push([id, r]); if (s) (out.snow[g] ||= []).push([id, s]); }
  out.seed = d.seed; out.snow_after = d.snow; out.regions = d.rndK;
  for (const [id, [r, s]] of Object.entries(K)) console.log(id.padEnd(24), 'rnd', String(r).padStart(6), 'snow', String(s).padStart(6));
  console.log('seed after the build', d.seed, 'snow stream after', JSON.stringify(d.snow), 'rndRegion', JSON.stringify(d.rndK), 'errors', JSON.stringify(errs));
  if (write) { fs.writeFileSync(__dirname + '/../src/stage/rndk.json', JSON.stringify(out, null, 1) + '\n'); console.log('wrote src/stage/rndk.json'); }
})();
