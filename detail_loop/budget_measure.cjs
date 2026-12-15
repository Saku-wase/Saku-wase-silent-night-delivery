// Phase 0: the budget baseline. Prints (and with --write writes) tools/stage_budget.json: the material keys of every stage chunk (a structure may not add one: each key is a draw call per chunk), the
// triangles per chunk, the shader programs, and the perf limits. The perf maxima (outside / inside calls, triangles) come from op2_perf.cjs; pass them as --perf outside,inside,tris,tutOutside,tutInside,tutTris.
//   node detail_loop/budget_measure.cjs PORT [--write] [--perf 442,394,494000,401,395,474000]
const fs = require('fs');
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright');
const a = process.argv.slice(2), port = a[0] || 5381, write = a.includes('--write'), pi = a.indexOf('--perf'), perf = pi < 0 ? null : a[pi + 1].split(',').map(Number);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&tutorial&noopening`);
  await p.waitForFunction(() => window.__snd && __snd.ready, null, { timeout: 900000 });
  const d = await p.evaluate(() => { const out = {}; for (const c of __snd.stage.chunks) { const keys = []; let tris = 0; c.group.children.forEach(o => { if (o.isMesh) { keys.push(o.name.split(':')[1] || o.name); tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } else if (o.isPoints) keys.push('points:' + o.material.type); else keys.push(o.type + ':' + (o.name || '')); }); out[c.name] = { keys: keys.sort(), tris: Math.round(tris), meshes: c.group.children.length }; } return { chunks: out, progs: __snd.renderer.info.programs.length }; });
  await b.close();
  const J = { note: 'written by detail_loop/budget_measure.cjs from main 6ed816f (q=medium); read by tools/stage_lint.mjs (a structure may not add a material key to its chunk; decal triangles are checked against decalTris)', programs: d.progs,
    limits: { outsideCalls: 450, insideCalls: 400, tris: 500000, trisWarn: 495000, areaTrisWarn: 2000 },
    perf: perf ? { outsideCalls: perf[0], insideCalls: perf[1], tris: perf[2], tutOutsideCalls: perf[3], tutInsideCalls: perf[4], tutTris: perf[5] } : null,
    chunkKeys: Object.fromEntries(Object.entries(d.chunks).map(([k, v]) => [k, v.keys])), chunkTris: Object.fromEntries(Object.entries(d.chunks).map(([k, v]) => [k, v.tris])) };
  for (const [k, v] of Object.entries(d.chunks)) console.log(k.padEnd(8), 'meshes', String(v.meshes).padStart(3), 'tris', String(v.tris).padStart(7), v.keys.join(' '));
  console.log('programs', d.progs);
  if (write) { fs.writeFileSync(__dirname + '/../tools/stage_budget.json', JSON.stringify(J, null, 1) + '\n'); console.log('wrote tools/stage_budget.json'); }
})();
