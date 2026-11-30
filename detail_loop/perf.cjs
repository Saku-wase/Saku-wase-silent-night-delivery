// node detail_loop/perf.cjs [label]  — scripted path, per-segment frame stats, programs, heap, draw calls. PORT=5180 default.
const { chromium } = require('/opt/node-tools/node_modules/playwright/index.js');
const fs = require('fs');
const PORT = process.env.PORT || 5180, LABEL = process.argv[2] || 'run', Q = process.env.Q || 'medium';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  await p.addInitScript(() => {
    window.__links = 0; for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) { const o = C.prototype.linkProgram; C.prototype.linkProgram = function (pr) { window.__links++; return o.call(this, pr); }; }
    const raf = window.requestAnimationFrame.bind(window); window.__F = { cur: null, list: [], tickJs: 0, tickT: -1 };
    window.requestAnimationFrame = (cb) => raf((t) => { const a = performance.now(); try { cb(t); } finally { const j = performance.now() - a; if (window.__F.tickT !== t) { window.__F.tickT = t; window.__F.tickJs = 0; } window.__F.tickJs += j; } });
  });
  await p.goto('http://localhost:' + PORT + '/?debug&q=' + Q, { timeout: 180000, waitUntil: 'commit' });
  await p.waitForFunction(() => window.__snd && window.__snd.ready, null, { timeout: 600000 }); await p.waitForTimeout(1500);
  await p.evaluate(() => {
    const S = window.__snd, R = S.renderer;
    window.__P = { ft: [], seg: 'load', segs: {}, keys: () => R.info.programs.map(x => x.name + '#' + x.cacheKey) };
    let last = performance.now(); R.info.autoReset = false; R.info.reset();
    // runs after the game's own rAF callback in the same tick, so tickJs / render info are that frame's
    (function loop(n) { requestAnimationFrame(loop); const d = n - last; last = n; (window.__P.segs[window.__P.seg] ||= []).push([d, window.__F.tickJs, R.info.render.calls, R.info.render.triangles]); R.info.reset(); })(last);
    window.__P.mark = (name) => { window.__P.seg = name; };
    window.__P.dc = () => ({ calls: R.info.render.calls, tris: R.info.render.triangles });
  });
  const progs = () => p.evaluate(() => window.__snd.renderer.info.programs.length);
  const mark = async (n) => { out.programs['at_' + n] = await progs(); if (out.links) out.links['at_' + n] = await p.evaluate(() => window.__links); await p.evaluate(n => window.__P.mark(n), n); };
  const out = { label: LABEL, segs: {}, programs: {} };
  const dcs = {};
  const sample = async () => {};
  const turn = async (n) => { await mark(n); await p.evaluate(() => new Promise(res => { const P = __snd.player; const y0 = P.yaw; const t0 = performance.now(); (function s() { const k = Math.min(1, (performance.now() - t0) / 3000); P.yaw = y0 + k * Math.PI * 2; if (k < 1) requestAnimationFrame(s); else res(); })(); })); await sample(n); };
  await p.evaluate(() => { __snd.start(); }); await p.waitForTimeout(7000);
  await p.evaluate(() => { document.getElementById('hud').style.display = 'none'; });
  out.programs.afterLoad = await progs(); out.links = { afterLoad: await p.evaluate(() => window.__links) }; out.prewarmMs = await p.evaluate(() => window.__snd.prewarmMs()); const keys0 = await p.evaluate(() => window.__P.keys());
  out.programs.names0 = {};
  await p.evaluate(() => { __snd.tp(-3, -2.3, -1.5708, 0); }); await p.waitForTimeout(1500);
  await turn('turn_street');
  // idle heap, standing still outdoors
  await mark('idle'); await p.evaluate(() => gc && gc()); const h0 = await p.evaluate(() => performance.memory.usedJSHeapSize);
  const t0 = Date.now(); await p.waitForTimeout(10000); const h1 = await p.evaluate(() => performance.memory.usedJSHeapSize);
  out.heapMBper10s = +((h1 - h0) / 1048576 / ((Date.now() - t0) / 10000)).toFixed(2); await sample('idle');
  await mark('walk'); await p.evaluate(() => { __snd.player.yaw = -1.5708; __snd.player.keys.KeyW = true; }); await p.waitForTimeout(5000); await p.evaluate(() => { __snd.player.keys.KeyW = false; }); await sample('walk');
  await mark('enter'); await p.evaluate(() => __snd.tp(1.5, -1.5, 0, 0)); await p.waitForTimeout(1500);
  await p.evaluate(() => __snd.inside()); await p.waitForFunction(() => __snd.G.phase === 'inside' && __snd.G.state === 'play', null, { timeout: 90000 }); await p.waitForTimeout(2500);
  await p.evaluate(() => { __snd.child.timer = 9999; __snd.player.hidden = false; __snd.tp(5, 1.5, 0, 0); }); await p.waitForTimeout(1000);
  await turn('turn_inside');
  await mark('exit'); await p.evaluate(() => { const S = __snd; S.G.phase = 'street'; S.G.state = 'play'; S.tp(-3, -2.3, -1.5708, 0); }); await p.waitForTimeout(2500); await sample('exit');
  await turn('turn_street2');
  for (const q of ['high', 'low', 'medium']) {
    await mark('q_' + q); await p.evaluate(q => document.querySelector('[data-q=' + q + ']').click(), q); await p.waitForTimeout(3500); await sample('q_' + q);
    out.programs['after_' + q] = await progs();
  }
  out.links.end = await p.evaluate(() => window.__links); out.linksAfterLoad = out.links.end - out.links.afterLoad;
  const segs = await p.evaluate(() => window.__P.segs);
  const keysEnd = await p.evaluate(() => window.__P.keys());
  const newKeys = keysEnd.slice(keys0.length).map(k => k.split('#')[0]); const hist = {}; newKeys.forEach(k => hist[k] = (hist[k] || 0) + 1);
  for (const [n, a0] of Object.entries(segs)) {
    if (n === 'load') continue; const rows = a0.slice(1); if (!rows.length) continue;
    const a = rows.map(r => r[0]).sort((x, y) => x - y), j = rows.map(r => r[1]).sort((x, y) => x - y), c = rows.map(r => r[2]).sort((x, y) => x - y), tr = rows.map(r => r[3]).sort((x, y) => x - y);
    const med = a[a.length >> 1], jm = j[j.length >> 1], p99 = a[Math.min(a.length - 1, Math.floor(a.length * 0.99))];
    out.segs[n] = { frames: a.length, med: +med.toFixed(1), p99: +p99.toFixed(1), max: +a[a.length - 1].toFixed(0), hitch3x: a.filter(x => x > 3 * med).length, jsMed: +jm.toFixed(1), jsMax: +j[j.length - 1].toFixed(0), jsStall: j.filter(x => x > Math.max(50, 3 * jm)).length, calls: c[c.length >> 1], tris: tr[tr.length >> 1] };
  }
  out.newProgramNames = hist; out.newProgramKeys = keysEnd.slice(keys0.length).slice(0, 14).map(k => k.slice(0, 260)); out.newPrograms = newKeys.length; out.errors = errs.slice(0, 5);
  out.totalHitch = Object.values(out.segs).reduce((s, x) => s + x.hitch3x, 0); out.totalJsStall = Object.values(out.segs).reduce((s, x) => s + x.jsStall, 0);
  console.log(JSON.stringify(out, null, 1)); fs.writeFileSync('/tmp/p/perf_' + LABEL + '.json', JSON.stringify(out, null, 1));
  await b.close();
})();
