// Phase 2 (ground) equality helper: the things stage_layout_test.cjs does not dump. node detail_loop/stage_ground_test.cjs PORT (--save FILE | --cmp FILE)
// Dumps (page ?debug&nolock&q=medium&tutorial&noopening): the global rnd seed and call count, the snow stream {n, seed}, puddles.js SITES (order and values), the Reflector's puddle geometry (positions, exact),
// the chunk list with its mesh / triangle counts. --cmp: every value must be IDENTICAL (the ground phase changes no value).
const fs = require('fs');
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright');
const a = process.argv.slice(2), port = a[0] || 5381, arg = k => { const i = a.indexOf(k); return i < 0 ? null : a[i + 1]; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&tutorial&noopening`);
  await p.waitForFunction(() => window.__snd && __snd.ready, null, { timeout: 900000 });
  const d = await p.evaluate(async () => {
    const S = __snd, out = { seed: S.rndSeed(), calls: S.rndCalls(), snow: window.__snowRnd() };
    const pm = await import('/src/puddles.js'); out.sites = pm.SITES;
    const refl = []; S.scene.traverse(o => { if (o.isReflector) refl.push(o); });
    out.reflectors = refl.map(r => { const pos = r.geometry.attributes.position.array, pud = r.geometry.attributes.pud.array; let h = 0; for (let i = 0; i < pos.length; i++) h = (h * 31 + Math.round(pos[i] * 1e6)) % 1000000007; let g = 0; for (let i = 0; i < pud.length; i++) g = (g * 31 + Math.round(pud[i] * 1e6)) % 1000000007; return [pos.length, h, g]; });
    out.chunks = S.stage.chunks.map(c => { let m = 0, t = 0; c.group.traverse(o => { if (o.isMesh) { m++; const g = o.geometry; t += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); } }); return [c.name, m, Math.round(t)]; });
    return out;
  });
  await b.close();
  d.errors = errs;
  const text = JSON.stringify(d);
  if (arg('--save')) { fs.writeFileSync(arg('--save'), text); console.log('saved', arg('--save'), 'sites', d.sites.length, 'reflectors', JSON.stringify(d.reflectors), 'seed', d.seed, 'snow', JSON.stringify(d.snow), 'errors', errs.length); }
  else if (arg('--cmp')) {
    const base = JSON.parse(fs.readFileSync(arg('--cmp'), 'utf8')); let bad = 0;
    for (const k of Object.keys(base)) { if (k === 'errors') continue; const x = JSON.stringify(base[k]), y = JSON.stringify(d[k]); if (x !== y) { bad++; console.log('DIFF', k, '\n  base', x.slice(0, 300), '\n  here', y.slice(0, 300)); } else console.log('same', k); }
    console.log('errors', JSON.stringify(errs)); console.log(bad || errs.length ? 'FAIL' : 'PASS: ground values identical to base'); process.exit(bad || errs.length ? 1 : 0);
  } else console.log(text.slice(0, 600));
})();
