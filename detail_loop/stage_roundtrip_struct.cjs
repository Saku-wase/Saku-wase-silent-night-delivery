// Building round trip (phase 4a): in a COPY of stage/alley.blend a building is moved and one of its parameters changed (tools/stage_roundtrip_struct.sh), exported over src/stage/alley.json.
// The game follows with no code change: the block's collider, the walls / snow / ledges / decals (every vertex of the chunk beside the wall), the facade layout (fewer windows at a wider spacing);
// nothing else moves, rnd seed and programs unchanged.
//   node detail_loop/stage_roundtrip_struct.cjs PORT before FILE | after FILE SCEN [shotdir]       SCEN 1: bld.alleyN.2.e +1 m east, spacing 3.1;  SCEN 2: bld.alleyS.2.e +0.5 m east, spacing 3.4
const fs = require('fs');
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright');
const [port = 5381, mode = 'after', file, scen = '1', shots = '/tmp'] = process.argv.slice(2), BASE_SEED = +(process.env.BASE_SEED || 339365543);
const SC = { 1: { chunk: 'alleyN', dx: 1, z0: -52, z1: -29, x0: -53 }, 2: { chunk: 'alleyS', dx: 0.5, z0: -30, z1: -13, x0: -53 } }[scen];
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&notutorial&noopening`);
  await p.waitForFunction(() => window.__snd && __snd.ready, null, { timeout: 900000 });
  const d = await p.evaluate((SC) => {
    const S = __snd, T = S.THREE, out = { seed: S.rndSeed(), progs: S.renderer.info.programs.length, chunks: {}, cols: S.level.colliders.map(k => [k.x0, k.x1, k.z0, k.z1, k.y1]) };
    for (const name of ['alleyN', 'alleyS']) {
      const ch = S.stage.chunks.find(c => c.name === name), sc = S.THREE; let verts = 0, tris = 0, bOld = 0, bNew = 0; const v = new T.Vector3();
      ch.group.updateMatrixWorld(true);
      ch.group.traverse(o => { if (!o.isMesh) return; const pos = o.geometry.attributes.position; verts += pos.count; tris += o.geometry.index ? o.geometry.index.count / 3 : pos.count / 3;
        const R = { alleyN: [-51, -30], alleyS: [-29, -14] }[name];
        for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); if (v.y > 3.4 && v.y < 12 && v.z > R[0] && v.z < R[1]) { if (v.x > SC.x0 - 0.3 && v.x < SC.x0 + 0.05) bOld++; if (v.x > SC.x0 + SC.dx - 0.3 && v.x < SC.x0 + SC.dx + 0.05) bNew++; } } });
      out.chunks[name] = { verts, tris, bOld, bNew };
    }
    return out;
  }, SC);
  console.log(JSON.stringify({ seed: d.seed, progs: d.progs, chunks: d.chunks }));
  if (mode === 'before') { fs.writeFileSync(file, JSON.stringify(d)); console.log('saved', file); await b.close(); return; }
  const B = JSON.parse(fs.readFileSync(file)); let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
  const has = (cols, a) => cols.some(k => k.every((v, i) => Math.abs(v - a[i]) < 1e-4));
  const oldBox = B.cols.find(k => Math.abs(k[0] - SC.x0) < 1e-6 && Math.abs(k[2] - SC.z0) < 1e-6 && Math.abs(k[3] - SC.z1) < 1e-6 && k[4] === 30);
  ok(!!oldBox, 'the old block collider was found in the baseline ' + JSON.stringify(oldBox));
  ok(has(d.cols, [oldBox[0] + SC.dx, oldBox[1] + SC.dx, oldBox[2], oldBox[3], 30]) && !has(d.cols, oldBox), `the block collider moved +${SC.dx} m east (x0 ${oldBox[0] + SC.dx})`);
  const cb = B.chunks[SC.chunk], ca = d.chunks[SC.chunk];   // vertices of the upper walls (y > 3.4) in a 0.35 m band at the old wall plane / at the new one
  ok(cb.bOld > 100 && ca.bOld < cb.bOld * 0.2 && ca.bNew > cb.bOld * 0.5, `the wall, snow, ledges and decals of the chunk follow: vertices in the old band ${cb.bOld} -> ${ca.bOld}, in the new band ${cb.bNew} -> ${ca.bNew}`);
  ok(d.chunks[SC.chunk].verts < B.chunks[SC.chunk].verts, `a wider window spacing draws fewer windows: vertices ${B.chunks[SC.chunk].verts} -> ${d.chunks[SC.chunk].verts}`);
  const other = SC.chunk === 'alleyN' ? 'alleyS' : 'alleyN'; ok(d.chunks[other].verts === B.chunks[other].verts && d.chunks[other].tris === B.chunks[other].tris, `the other chunk (${other}) is untouched (${d.chunks[other].verts} vertices)`);
  ok(d.seed === BASE_SEED, `rnd seed after the build equals the baseline (${d.seed})`); ok(d.progs === 556, 'programs ' + d.progs);
  if (scen === '1') {   // the plate decal (host fac.alleyN.2.e, u 2.2, v 2.85) rides on the moved wall: a ray along +x at its height first hits near the new wall, not the old one
    const hit = await p.evaluate(() => { const T = __snd.THREE, ch = __snd.stage.chunks.find(c => c.name === 'alleyN'), ms = []; ch.group.traverse(o => { if (o.isMesh) ms.push(o); });
      const zs = []; for (let z = -50.5; z < -30; z += 0.05) { const r = new T.Raycaster(new T.Vector3(-54, 2.85, z), new T.Vector3(1, 0, 0)); const h = r.intersectObjects(ms, false); if (h.length) zs.push([z, h[0].point.x]); }
      return zs.filter(q => q[1] < -51.5 && q[1] > -52.6).length; });
    ok(hit > 0, `rays at plate height (y 2.85) meet the moved wall / plate near x -52 (${hit} of the z samples)`);
  }
  await p.evaluate(() => { __snd.start(); }); await p.waitForTimeout(2000); await p.evaluate(() => { __snd.opening && __snd.opening.skip && __snd.opening.skip(); }); await p.waitForFunction(() => __snd.G.state === 'play', null, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(1500);
  await p.evaluate(() => { __snd.G.openLock = null; __snd.player.frozen = false; __snd.child.timer = 9999; __snd.tp(-55.5, -40, -Math.PI / 2, 0); __snd.player.pitch = 0.1; }); await p.waitForTimeout(2500);
  if (scen === '1') await p.screenshot({ path: `${shots}/bld_moved.png` });
  ok(errs.length === 0, 'no console errors ' + JSON.stringify(errs));
  console.log(fails ? 'BUILDING ROUNDTRIP ' + scen + ': ' + fails + ' FAIL' : 'BUILDING ROUNDTRIP ' + scen + ': all PASS'); await b.close(); process.exit(fails ? 1 : 0);
})();
