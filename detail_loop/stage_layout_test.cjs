// Test L (layout equality). The branch's geometry equals the baseline's as a triangle multiset, plus colliders, lamps, covers, NPC values, RNG seed.
//   node detail_loop/stage_layout_test.cjs --port P [--chunks market,stn,alleyN,...] [--scene lane] (--save FILE | --cmp FILE) [--allow-merge]
// Needs a dev server on P (?debug&nolock&q=medium&tutorial&noopening). --chunks dumps those stage chunks (their groups); --scene lane dumps every Mesh / InstancedMesh under
// __snd.laneRoots (instance matrices applied; sky, snow and the passer-by card skipped). The page clock is frozen after load so the sway animations compare equal.
const fs = require('fs');
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright');
const noFlick = l => l[5] === 12 ? [l[0], l[1], l[2], l[3], 0, 12] : l;   // street lamps flicker with the wall clock: their intensity is not layout
const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i < 0 ? null : a[i + 1]; };
const port = arg('--port') || 5381, save = arg('--save'), cmp = arg('--cmp');
const scene = arg('--scene'), chunkNames = (arg('--chunks') || (scene ? '' : 'market')).split(',').filter(Boolean);
const TOL = 1e-4, CTOL = 1.5 / 255, T6 = 1e-6;

async function dump() {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.addInitScript(() => { const real = performance.now.bind(performance); window.__frozen = null; performance.now = () => window.__frozen === null ? real() : window.__frozen; });
  await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&tutorial&noopening`);
  await p.waitForFunction(() => window.__snd && __snd.ready, null, { timeout: 900000 });
  await p.evaluate(() => { window.__frozen = 1234567; __snd.G.t = 0; }); await p.waitForTimeout(1500);   // G.t = 0: the lamp states (lampstate.js, looks only) follow G.t, so every dump sees the same factors
  const meta = await p.evaluate(([names, sc]) => {
    const out = [], skip = new Set([__snd.ext.sky, __snd.ext.snow]);
    const add = (key, root) => root.traverse(o => { if (!o.geometry || (!o.isMesh && !o.isPoints)) return; if (o.name === 'passerby' || o.name === 'skyLid') return; out.push([key, o]); });
    for (const n of names) { const ch = __snd.stage.chunks.find(c => c.name === n); if (ch) add('chunk:' + n, ch.group); else out.push(['missing:' + n, null]); }
    if (sc === 'lane') for (const r of __snd.laneRoots) { if (skip.has(r) || r.name === 'passerby') continue; add('lane', r); }
    if (sc === 'house') add('house', __snd.interior);   // houseRoot, every placed GLB (instance matrices applied), Emily's body, the doll heads ...
    for (const [, o] of out) if (o && o.onBeforeRender !== __snd.THREE.Object3D.prototype.onBeforeRender && o.parent && /Group|Object3D/.test(o.parent.type)) o.parent.rotation.set(0, 0, 0);   // time-driven sway: compare the rest pose
    window.__list = out; const path = (o) => { const a = []; while (o && a.length < 3) { a.push(o.name || o.type); o = o.parent; } return a.join('<'); };
    const sig = (m) => { m = Array.isArray(m) ? m[0] : m; return [m.type, m.color && m.type !== 'MeshBasicMaterial' ? m.color.getHex() : '', m.emissive ? m.emissive.getHex() : '', m.opacity, m.transparent ? 1 : 0, m.map ? 1 : 0, m.vertexColors ? 1 : 0, m.alphaTest, m.side].join(':'); };
    return out.map(([key, o], i) => o ? { i, key, name: o.name || o.type, path: path(o), type: o.type, sig: sig(o.material) } : { i, key, missing: true });
  }, [chunkNames, scene]);
  const meshes = [], B = 16;
  for (let s = 0; s < meta.length; s += B) {
    const part = await p.evaluate(([s, e]) => {
      const out = [], T = __snd.THREE, v = new T.Vector3(), im = new T.Matrix4(), w = new T.Matrix4();
      const b64 = (f32) => { const u8 = new Uint8Array(f32.buffer, f32.byteOffset, f32.byteLength); let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
      for (let k = s; k < e; k++) {
        const [key, o] = window.__list[k]; if (!o) { out.push(null); continue; }
        o.updateMatrixWorld(true);
        const g = o.geometry, pos = g.attributes.position, col = g.attributes.color, idx = g.index;
        if (o.isPoints || /snowDust/.test(o.name)) { out.push({ count: pos.count }); continue; }
        const nv = idx ? idx.count : pos.count, ni = o.isInstancedMesh ? o.count : 1, res = new Float32Array(nv * ni * 3), rc = col ? new Float32Array(nv * ni * 3) : null; let q = 0;
        for (let ii = 0; ii < ni; ii++) {
          if (o.isInstancedMesh) { o.getMatrixAt(ii, im); w.multiplyMatrices(o.matrixWorld, im); } else w.copy(o.matrixWorld);
          for (let t = 0; t < nv; t++) { const vi = idx ? idx.getX(t) : t; v.fromBufferAttribute(pos, vi).applyMatrix4(w); res[q] = v.x; res[q + 1] = v.y; res[q + 2] = v.z; if (rc) { rc[q] = col.getX(vi); rc[q + 1] = col.getY(vi); rc[q + 2] = col.itemSize > 2 ? col.getZ(vi) : 0; } q += 3; }
        }
        out.push({ pos: b64(res), col: rc ? b64(rc) : null, n: nv * ni });
      }
      return out;
    }, [s, Math.min(meta.length, s + B)]);
    part.forEach((r, k) => { const m = meta[s + k]; if (!r) { meshes.push({ ...m }); return; } if (r.count !== undefined) { meshes.push({ ...m, n: r.count, points: true }); return; } meshes.push({ ...m, n: r.n, pos: r.pos, col: r.col }); });
  }
  const d = await p.evaluate(async () => {
    const houseDump = async () => {   // phase 3: everything the house data feeds (hides, spots, refs, nav, lights, spawn, the GI volume, Emily's lying head, the hit boxes)
      const L = __snd.level, r = L.refs, T = __snd.THREE, v = new T.Vector3(), gi = (await import('/src/gi.js')).GI.uGi.value, wp = o => { o.updateWorldMatrix(true, false); return o.getWorldPosition(v.clone()).toArray(); };
      let h = 2166136261; if (gi) { const u8 = new Uint8Array(gi.image.data.buffer, gi.image.data.byteOffset, gi.image.data.byteLength); for (let i = 0; i < u8.length; i++) { h ^= u8[i]; h = Math.imul(h, 16777619) >>> 0; } }
      const cp = __snd.child.head; const ch = __snd.child;
      return { hides: L.hides.map(k => [k.id, k.x, k.z, k.y, k.yaw, k.exit.x, k.exit.z, ...wp(k.mesh)]), refs: { sx: r.sx, sz: r.sz, tx: r.tx, tz: r.tz, fz: r.fz }, nav: L.nav.nodes, edges: L.nav.edges, spawn: L.spawn,
        spots: { stocking: wp(r.stocking), stockingScale: r.stocking.scale.x, presentTree: wp(r.presentTree), blanket: wp(r.blanket), pillow: wp(r.pillow), letter: wp(r.letter), stockingPresent: wp(r.stockingPresent), pies: r.pies.map(wp), milk: wp(r.milk), lantern: wp(r.lantern), key: wp(r.key) },
        giHash: h, giLen: gi ? gi.image.data.length : 0, lieHead: wp(cp), childPos: ch.pos.toArray(), nodes: Object.values(L.lights).map(l => l.isPointLight ? [l.position.x, l.position.y, l.position.z, l.color.getHex(), l.intensity, l.distance, l.castShadow ? 1 : 0] : null) };
    };
    const s = __snd.stage, t = __snd.tut, q = (o) => JSON.parse(JSON.stringify(o));
    const lp = __snd.post.uniforms.lampPos.value.map(v => [v.x, v.y, v.z]);
    const lights = []; __snd.scene.traverse(o => { if (o.isLight) lights.push([o.type, o.position.x, o.position.y, o.position.z, o.intensity, o.distance]); });
    const st = __snd.ext.stash;
    return { colliders: __snd.level.colliders.map(k => [k.x0, k.x1, k.z0, k.z1, k.y0, k.y1]), lamps: s.lamps.map(l => [l.x, l.y, l.z]), lampPos: lp, lights,
      interact: __snd.level.interact.map(o => [o.userData.action || '', o.position.x, o.position.y, o.position.z]), seed: __snd.rndSeed(),
      covers: t && t.covers ? q(t.covers) : null, spots: t && t.spots ? q(t.spots) : null, BARROW: t ? q(t.BARROW) : null, BARREL: t ? q(t.BARREL) : null, LOOP: t ? q(t.LOOP) : null,
      stranger: __snd.ext.stranger ? [__snd.ext.stranger.position.x, __snd.ext.stranger.position.z, __snd.ext.stranger.rotation.y] : null, stash: st ? [st.userData.x, st.userData.z] : null,
      progs: __snd.renderer.info.programs.length, rndK: window.__rndK || null, house: await houseDump() };
  });
  d.meshes = meshes; d.errs = errs; await b.close(); return d;
}
const f32 = s => { const bf = Buffer.from(s, 'base64'); return new Float32Array(bf.buffer, bf.byteOffset, bf.length / 4); };
function tris(m) { const P = f32(m.pos), C = m.col ? f32(m.col) : null, out = []; for (let i = 0; i + 3 <= m.n; i += 3) { out.push({ t: Array.from(P.subarray(i * 3, i * 3 + 9)), c: C ? Array.from(C.subarray(i * 3, i * 3 + 9)) : null }); } return out; }
const cen = t => [(t[0] + t[3] + t[6]) / 3, (t[1] + t[4] + t[7]) / 3, (t[2] + t[5] + t[8]) / 3];
// all triangles of one (group, material signature) pool are matched through a spatial hash on the centroid
function cmpPools(A, B) {
  const H = new Map(), key = c => c.map(v => Math.round(v / 0.05)).join(','); let un = 0;
  for (const o of B) { o.k = key(cen(o.t)); (H.get(o.k) || H.set(o.k, []).get(o.k)).push(o); }
  for (const o of A) {
    const [cx, cy, cz] = cen(o.t).map(v => Math.round(v / 0.05)); let hit = null;
    outer: for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) { const L = H.get([cx + dx, cy + dy, cz + dz].join(',')); if (!L) continue;
      for (const q of L) { if (q.used) continue; if (q.t.every((v, i) => Math.abs(v - o.t[i]) < TOL) && (!o.c || !q.c || o.c.every((v, i) => Math.abs(v - q.c[i]) < CTOL))) { q.used = true; hit = q; break outer; } } }
    if (!hit) un++;
  }
  return [un, A.length];
}
// the candle / lantern / stove flames of the house are 2 cm boxes the flicker bobs by the wall clock: the count is compared (ptc), the exact height is not
function isFlame(m) { if (m.key !== 'house' || m.n !== 36 || !m.sig.startsWith('MeshBasicMaterial')) return false; const P = f32(m.pos); let e = 0; for (let k = 0; k < 3; k++) { let lo = 1e9, hi = -1e9; for (let i = k; i < P.length; i += 3) { lo = Math.min(lo, P[i]); hi = Math.max(hi, P[i]); } e = Math.max(e, hi - lo); } return e < 0.05; }
function pool(meshes) { const P = new Map(); for (const m of meshes) { if (m.missing || m.points || isFlame(m)) continue; const k = m.key + '|' + m.sig; (P.get(k) || P.set(k, []).get(k)).push(...tris(m)); } return P; }
const near = (a, b, tol = T6) => JSON.stringify(a, (k, v) => typeof v === 'number' ? Math.round(v / tol) : v) === JSON.stringify(b, (k, v) => typeof v === 'number' ? Math.round(v / tol) : v);
(async () => {
  const d = await dump(); console.log('programs', d.progs, 'errors', JSON.stringify(d.errs), 'meshes', d.meshes.length, 'rndK', JSON.stringify(d.rndK));
  if (save) { fs.writeFileSync(save, JSON.stringify(d)); console.log('saved', save); return; }
  if (!cmp) return;
  const base = JSON.parse(fs.readFileSync(cmp)); let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
  const ptc = x => { const h = {}; for (const m of x.meshes) { if (m.missing) continue; const k = m.key + '|' + m.sig + (m.points ? '|P' : ''); h[k] = (h[k] || 0) + m.n; } return JSON.stringify(Object.entries(h).sort()); };
  ok(a.includes('--allow-merge') || d.meshes.length === base.meshes.length, `mesh count equal${a.includes('--allow-merge') ? ' (skipped: --allow-merge, decal merge)' : ''} (${d.meshes.length}/${base.meshes.length})`);
  ok(ptc(d) === ptc(base), 'vertex counts equal per (group, material signature)');
  const PA = pool(d.meshes), PB = pool(base.meshes); let un = 0, tot = 0;
  for (const [k, A] of PA) { const B = PB.get(k); if (!B) { console.log('  no baseline pool for', k); un += A.length; continue; } const [u, t] = cmpPools(A, B); if (u) console.log('  unmatched', k, u, 'meshes:', d.meshes.filter(m => m.key + '|' + m.sig === k).map(m => (m.name || '?') + ':' + m.n + (m.path ? '@' + m.path : '')).slice(0, 12).join(' ')); un += u; tot += t; }
  for (const k of PB.keys()) if (!PA.has(k)) { console.log('  baseline-only pool', k); un++; }
  ok(un === 0, `0 unmatched triangles (${tot} triangles checked)`);
  const sortC = c => c.map(k => k.map(v => Math.round(v * 1e6) / 1e6).join(',')).sort().join('|');
  ok(sortC(d.colliders) === sortC(base.colliders), `collider multiset equal (${d.colliders.length}/${base.colliders.length})`);
  ok(near(d.lamps, base.lamps), `stage lamps equal, in order (${d.lamps.length})`); ok(near(d.lampPos, base.lampPos), 'post lampPos slots equal');
  ok(near(d.lights.map(noFlick), base.lights.map(noFlick)), `lights equal, in order (${d.lights.length})`); ok(near(d.interact, base.interact), `interact boxes equal (${d.interact.length})`);
  ok(d.seed === base.seed, `rnd seed after the build equal (${d.seed}/${base.seed})`);
  ok(near(d.covers, base.covers), 'tut covers equal'); ok(near(d.spots, base.spots), 'tut spots equal');
  const bx = x => x && { x: x.x, z: x.z, hx: x.hx, hz: x.hz, h: x.h, r: x.r };
  ok(near(bx(d.BARROW), bx(base.BARROW)), 'BARROW equal'); ok(near(bx(d.BARREL), bx(base.BARREL)), 'BARREL equal'); ok(near(d.LOOP, base.LOOP), 'LOOP equal');
  ok(near(d.stranger, base.stranger, 1e-5), 'stranger pose equal'); ok(near(d.stash, base.stash), 'stash anchor equal');
  if (scene === 'house') { ok(base.house && near(d.house, base.house, 1e-5), 'house data equal (hides, refs, nav, spots, light list, GI volume hash, Emily\'s head)'); if (base.house && !near(d.house, base.house, 1e-5)) for (const k of Object.keys(d.house)) if (!near(d.house[k], base.house[k], 1e-5)) console.log('  differs:', k, JSON.stringify(d.house[k]).slice(0, 200), '|', JSON.stringify(base.house[k]).slice(0, 200)); }
  ok(d.progs === base.progs, `programs equal (${d.progs}/${base.progs})`); ok(d.errs.length === 0, 'no console errors');
  console.log(fails ? 'TEST L: ' + fails + ' FAIL' : 'TEST L: all PASS'); process.exit(fails ? 1 : 0);
})();
