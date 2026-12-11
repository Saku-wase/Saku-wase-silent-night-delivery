// Test L: the market chunk of the branch equals the baseline (geometry as a triangle multiset, colliders, lamps, covers, NPC spots).
// node detail_loop/stage_layout_test.cjs --port P (--save FILE | --cmp FILE)   (dev server on P; needs ?debug&nolock&q=medium&tutorial&noopening)
const fs = require('fs');
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright');
const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i < 0 ? null : a[i + 1]; };
const port = arg('--port') || 5381, save = arg('--save'), cmp = arg('--cmp');
const TOL = 1e-4, CTOL = 1.5 / 255, T6 = 1e-6;
async function dump() {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&tutorial&noopening`);
  await p.waitForFunction(() => window.__snd && __snd.ready, null, { timeout: 900000 });
  const d = await p.evaluate(() => {
    const s = __snd.stage, ch = s.chunks.find(c => c.name === 'market'), meshes = [];
    ch.group.traverse(o => { if (!o.geometry) return; const g = o.geometry, pos = g.attributes.position, col = g.attributes.color;
      meshes.push({ name: o.name || o.type, type: o.type, n: pos.count, mat: o.matrixWorld.elements.map(v => +v.toFixed(6)).join(','), pos: Array.from(pos.array), col: col ? Array.from(col.array) : null }); });
    const t = __snd.tut, q = (o) => JSON.parse(JSON.stringify(o));
    return { colliders: ch.colliders.map(k => [k.x0, k.x1, k.z0, k.z1, k.y0, k.y1]), meshes,
      lamps: s.lamps.filter(l => l.x < -34.5 && l.z < -52).map(l => [l.x, l.y, l.z]),
      covers: t && t.covers ? q(t.covers) : null, spots: t && t.spots ? q(t.spots[1]) : null, BARROW: t ? q(t.BARROW) : null, BARREL: t ? q(t.BARREL) : null, LOOP: t ? q(t.LOOP) : null,
      progs: __snd.renderer.info.programs.length, tutKeys: t ? Object.keys(t).slice(0, 40) : null };
  });
  d.errs = errs; await b.close(); return d;
}
function tris(m) { const out = [], s = m.type === 'Points' ? 1 : 3; for (let i = 0; i + s <= m.n; i += s) { const t = []; for (let k = 0; k < s * 3; k++) t.push(m.pos[i * 3 + k]); const c = m.col ? m.col.slice(i * 3, (i + s) * 3) : null; out.push({ t, c }); } return out; }
const cen = t => { const s = t.length / 3; let x = 0, y = 0, z = 0; for (let i = 0; i < s; i++) { x += t[i * 3]; y += t[i * 3 + 1]; z += t[i * 3 + 2]; } return [x / s, y / s, z / s]; };
function cmpMesh(A, B, name) {
  const ta = tris(A), tb = tris(B), H = new Map(), key = c => c.map(v => Math.round(v / 0.05)).join(','); let un = 0;
  tb.forEach((o, i) => { o.k = key(cen(o.t)); (H.get(o.k) || H.set(o.k, []).get(o.k)).push(o); });
  for (const o of ta) {
    const c = cen(o.t), [cx, cy, cz] = c.map(v => Math.round(v / 0.05)); let hit = null;
    outer: for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) { const L = H.get([cx + dx, cy + dy, cz + dz].join(',')); if (!L) continue;
      for (const q of L) { if (q.used) continue; if (q.t.every((v, i) => Math.abs(v - o.t[i]) < TOL) && (!o.c || !q.c || o.c.every((v, i) => Math.abs(v - q.c[i]) < CTOL))) { q.used = true; hit = q; break outer; } } }
    if (!hit) un++;
  }
  return un;
}
const near = (a, b, tol = T6) => JSON.stringify(a, (k, v) => typeof v === 'number' ? Math.round(v / tol) : v) === JSON.stringify(b, (k, v) => typeof v === 'number' ? Math.round(v / tol) : v);
(async () => {
  const d = await dump(); console.log('programs', d.progs, 'errors', JSON.stringify(d.errs), 'meshes', d.meshes.length);
  if (save) { fs.writeFileSync(save, JSON.stringify(d)); console.log('saved', save); return; }
  if (!cmp) return;
  const base = JSON.parse(fs.readFileSync(cmp)); let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
  const nm = x => x.meshes.map(m => m.name + ':' + m.n).sort().join('|');
  ok(d.meshes.map(m => m.name).sort().join('|') === base.meshes.map(m => m.name).sort().join('|'), 'mesh name set equal (' + d.meshes.length + ')');
  ok(nm(d) === nm(base), 'vertex counts equal per mesh');
  let tot = 0, un = 0;
  for (const m of d.meshes) { if (m.type === 'Points' || /snowDust/.test(m.name)) { const o = base.meshes.find(x => x.name === m.name && x.n === m.n && !x.seen); if (o) o.seen = true; else un += m.n; continue; }   // random particle clouds: count only
    const o = base.meshes.find(x => x.name === m.name && x.n === m.n && !x.seen); if (!o) { un += m.n; continue; } o.seen = true; const u = cmpMesh(m, o); if (u) console.log('  unmatched', m.name, u); un += u; tot += m.n; }
  ok(un === 0, `0 unmatched triangles (${tot} verts checked)`);
  const sortC = c => c.map(k => k.map(v => Math.round(v * 1e6) / 1e6).join(',')).sort().join('|');
  ok(sortC(d.colliders) === sortC(base.colliders), `collider multiset equal (${d.colliders.length}/${base.colliders.length})`);
  ok(near(d.lamps, base.lamps), 'lamps equal'); ok(near(d.covers, base.covers), 'tut covers equal'); ok(near(d.spots, base.spots), 'tut spot 1 equal');
  const bx = x => x && { x: x.x, z: x.z, hx: x.hx, hz: x.hz, h: x.h, r: x.r };
  ok(near(bx(d.BARROW), bx(base.BARROW)), 'BARROW equal'); ok(near({ x: d.BARREL.x, z: d.BARREL.z, r: d.BARREL.r }, { x: base.BARREL.x, z: base.BARREL.z, r: base.BARREL.r }), 'BARREL equal'); ok(near(d.LOOP, base.LOOP), 'LOOP equal');
  ok(d.progs === base.progs, `programs equal (${d.progs}/${base.progs})`); ok(d.errs.length === 0, 'no console errors');
  console.log(fails ? 'TEST L: ' + fails + ' FAIL' : 'TEST L: all PASS'); process.exit(fails ? 1 : 0);
})();
