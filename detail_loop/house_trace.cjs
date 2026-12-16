// Emily trace (design test, phase 3): Math.random is replaced by a fixed LCG, the player is a fixed dummy that is hidden (never seen), the child is reset in its sleeping state
// and noises are played at four spots (the tree, the landing, the kitchen, the nursery). child.update + the doors run for 90 s at dt 1/60; per frame the position, state, facing, look and yaw are recorded.
// The recorded graph (nav nodes) and hide spots are stored too. Compare against a baseline trace (1e-9).
//   node detail_loop/house_trace.cjs PORT --save FILE | --cmp FILE
const fs = require('fs');
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright');
const a = process.argv.slice(2), port = a[0] || 5381, arg = k => { const i = a.indexOf(k); return i < 0 ? null : a[i + 1]; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.addInitScript(() => { const real = performance.now.bind(performance); window.__frozen = null; performance.now = () => window.__frozen === null ? real() : window.__frozen; });
  await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&noopening`);
  await p.waitForFunction(() => window.__snd && __snd.ready, null, { timeout: 900000 });
  const tr = await p.evaluate(() => {
    window.__frozen = 1234567;
    const S = __snd, C = S.child, L = S.level; let s = 12345; Math.random = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    const player = { pos: { x: 6, y: 0, z: 1, set() {} }, hidden: true, eyePos(v) { return v.set(6, 1.6, 1); } };
    C.reset(12);
    const noises = [[5, 2.4, 0.3, 1.7], [30, 5.5, 3.1, 6.0], [50, 8.0, 0.3, 8.0], [70, 2.0, 3.1, 3.0]];
    const out = []; let ni = 0; const dt = 1 / 60; let t = 0;
    for (let f = 0; f < 90 * 60; f++) {
      t += dt;
      if (ni < noises.length && t >= noises[ni][0]) { const [, x, y, z] = noises[ni++]; C.hear({ kind: 'creak', loud: 6, x, y, z }); }
      for (const k in L.doors) L.doors[k].update(dt);
      const caught = C.update(dt, player, 1, t);
      out.push([C.pos.x, C.pos.y, C.pos.z, C.facing, C.look, C.yaw, C.state, C.up ? 1 : 0, C.gauge, caught ? 1 : 0]);
    }
    return { out, nodes: L.nav.nodes, edges: L.nav.edges, hides: L.hides.map(h => [h.id, h.x, h.z, h.y, h.yaw, h.exit.x, h.exit.z]), stirs: C.stirs };
  });
  const states = []; tr.out.forEach((r, i) => { if (!states.length || states[states.length - 1][1] !== r[6]) states.push([i, r[6], +r[0].toFixed(2), +r[2].toFixed(2)]); });
  console.log('frames', tr.out.length, 'stirs', tr.stirs, 'state changes', states.length, 'errors', JSON.stringify(errs));
  console.log('walked to', JSON.stringify(states.slice(0, 40)));
  const save = arg('--save'), cmp = arg('--cmp'); let fails = 0;
  if (save) { fs.writeFileSync(save, JSON.stringify(tr)); console.log('saved', save); }
  if (cmp) {
    const base = JSON.parse(fs.readFileSync(cmp)); let worst = 0, bad = 0;
    if (base.out.length !== tr.out.length) { console.log('FAIL frame count'); fails++; }
    for (let i = 0; i < Math.min(base.out.length, tr.out.length); i++) {
      const A = base.out[i], B = tr.out[i];
      if (A[6] !== B[6] || A[7] !== B[7] || A[9] !== B[9]) { if (!bad++) console.log('FAIL state differs at frame', i, A[6], B[6]); }
      for (let k = 0; k < 6; k++) if (k !== 6) worst = Math.max(worst, Math.abs(A[k] - B[k]));
      worst = Math.max(worst, Math.abs(A[8] - B[8]));
    }
    if (bad) fails++;
    const ok = worst < 1e-9; if (!ok) fails++;
    console.log(ok ? 'PASS' : 'FAIL', 'Emily trace equal to the baseline (max |diff| ' + worst.toExponential(2) + ', ' + tr.out.length + ' frames, ' + tr.stirs + ' stirs)');
    const r9 = (k, v) => typeof v === 'number' ? Math.round(v * 1e9) / 1e9 : v;
    const same = JSON.stringify(base.nodes) === JSON.stringify(tr.nodes) && JSON.stringify(base.edges) === JSON.stringify(tr.edges) && JSON.stringify(base.hides, r9) === JSON.stringify(tr.hides, r9);   // (hid.chest y: 2.3499999999999996 in code, 2.35 in the data: 1e-9 is exact enough)
    console.log(same ? 'PASS' : 'FAIL', 'nav graph and hide spots equal'); if (!same) fails++;
  }
  if (errs.length) { fails++; console.log('FAIL console errors'); }
  await b.close(); process.exit(fails ? 1 : 0);
})();
