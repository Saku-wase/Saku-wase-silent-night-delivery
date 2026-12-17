// Door leaves block Emily's sight at any angle: closed, opening, open against the wall (behind the leaf).
// Usage: npx vite build && npx vite preview --port 5193 --strictPort ; node detail_loop/door_sight_test.cjs 5193
const { chromium } = require('/opt/node-tools/node_modules/playwright');
(async () => {
  const port = process.argv[2] || 5193;
  const b = await chromium.launch(); const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&noopening`);
  await p.waitForFunction(() => window.__snd && window.__snd.ready, null, { timeout: 900000 });
  const r = await p.evaluate(() => {
    const S = window.__snd, T = S.THREE, out = [];
    const hit = (a, c, leaf) => { const d = new T.Vector3().subVectors(c, a), L = d.length(); const ray = new T.Raycaster(a, d.normalize(), 0, L); let first = null, fd = 1e9;
      for (const o of S.level.occluders) { const h = []; o.raycast(ray, h); if (h.length && h[0].distance < fd) { fd = h[0].distance; first = o; } }
      return { blocked: !!first, byLeaf: first === leaf }; };
    for (const [name, d] of Object.entries(S.level.doors)) {
      if (!d.def) continue;   // room doors only
      const y = (d.def.fl ? 3.2 : 0) + 1.4;   // eye height (FL2 ~3.2 is approximate; only y within the leaf matters)
      const base = d.pivot.position.y, ey = base + 1.4;
      const P = (s, q) => new T.Vector3(d.hx + d.ux * s + d.nx * q, ey, d.hz + d.uz * s + d.nz * q);   // s along the opening from the hinge, q towards the swing side
      const mid = d.w / 2, A = P(mid, -1.2), B = P(mid, 1.2);   // straight through the doorway
      d.set(false, true); const closed = hit(A, B, d.leaf);
      d.set(true); d.update(0.18); const opening = hit(A, B, d.leaf);   // t = 0.3, still mostly across the opening
      d.set(true, true); const open = hit(A, B, d.leaf);
      // behind the open leaf: hidden in the pocket between the leaf and the wall, seen from the swing side
      const behind = hit(P(-0.25 - 0.0, 2.2).add(new T.Vector3(d.ux * 1.6, 0, d.uz * 1.6)), P(-0.12, 0.35), d.leaf);
      d.reset();
      out.push({ name, closed, opening, open, behind });
    }
    return out;
  });
  let fails = 0;
  for (const o of r) {
    const ok = o.closed.byLeaf && o.opening.byLeaf && !o.open.byLeaf && o.behind.byLeaf;
    if (!ok) fails++;
    console.log(ok ? 'PASS' : 'FAIL', o.name, JSON.stringify({ closed: o.closed.byLeaf, opening: o.opening.byLeaf, openClear: !o.open.byLeaf, behind: o.behind.byLeaf }));
  }
  console.log('page errors', errs.length, errs.slice(0, 3)); console.log(fails ? `FAILS ${fails}` : 'ALL PASS');
  await b.close(); process.exit(fails || errs.length ? 1 : 0);
})();
