// Constable patrol trace (design test 2/6): tutorial step 2 is started with the player far away (never seen), then updatePatrol runs for the whole route (up to 60 s) at dt 1/60 through
// __snd.sim and C.x, C.z, C.h, C.mode are recorded per frame. Compare against a baseline trace (1e-9) or print the route the constable walked.
//   node detail_loop/stage_patrol_trace.cjs PORT --save FILE | --cmp FILE | --report
const fs = require('fs');
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright');
const a = process.argv.slice(2), port = a[0] || 5381, arg = k => { const i = a.indexOf(k); return i < 0 ? null : a[i + 1]; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&tutorial&noopening`);
  await p.waitForFunction(() => window.__snd && __snd.ready, null, { timeout: 900000 });
  await p.evaluate(() => __snd.start({ noOpening: true })); await p.waitForFunction(() => __snd.G.state === 'play' && __snd.tut.on, null, { timeout: 60000 });
  const tr = await p.evaluate(() => {
    const S = __snd, tut = S.tut, C = tut.C, out = [];
    S.player.place(-30, -3, -Math.PI / 2); tut.setStep(2); tut.cueStep2();
    for (let i = 0; i < 3600; i++) { S.sim(1 / 60, 1 / 60); S.player.place(-30, -3, -Math.PI / 2); out.push([C.x, C.z, C.h, C.mode]); if (C.mode === 'off') break; }
    return { out, step: tut.step, spots: JSON.parse(JSON.stringify(tut.spots)) };
  });
  console.log('frames', tr.out.length, 'last mode', tr.out[tr.out.length - 1][3], 'errors', JSON.stringify(errs));
  const modes = []; tr.out.forEach((r, i) => { if (!modes.length || modes[modes.length - 1][1] !== r[3]) modes.push([i, r[3], +r[0].toFixed(3), +r[1].toFixed(3)]); });
  console.log('mode changes (frame, mode, x, z):', JSON.stringify(modes));
  const save = arg('--save'), cmp = arg('--cmp');
  if (save) { fs.writeFileSync(save, JSON.stringify(tr)); console.log('saved', save); }
  let fails = 0;
  if (cmp) {
    const base = JSON.parse(fs.readFileSync(cmp)); let worst = 0;
    const n = Math.max(base.out.length, tr.out.length); if (base.out.length !== tr.out.length) { console.log('FAIL frame count', base.out.length, tr.out.length); fails++; }
    for (let i = 0; i < Math.min(base.out.length, tr.out.length); i++) { if (base.out[i][3] !== tr.out[i][3]) { console.log('FAIL mode differs at frame', i); fails++; break; } for (let k = 0; k < 3; k++) worst = Math.max(worst, Math.abs(base.out[i][k] - tr.out[i][k])); }
    console.log(worst < 1e-9 ? 'PASS' : 'FAIL', 'patrol trace equal to the baseline (max |diff| ' + worst.toExponential(2) + ', ' + n + ' frames)'); if (worst >= 1e-9) fails++;
    console.log(JSON.stringify(base.spots) === JSON.stringify(tr.spots) ? 'PASS' : 'FAIL', 'tutorial spots equal'); if (JSON.stringify(base.spots) !== JSON.stringify(tr.spots)) fails++;
  }
  if (errs.length) { fails++; console.log('FAIL console errors'); }
  await b.close(); process.exit(fails ? 1 : 0);
})();
