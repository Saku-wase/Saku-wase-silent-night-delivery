// House round trip (blender_structures_design.md phase 3): fur.desk moved +0.3 m east and spot.treePresent +0.3 m south / -0.2 m west in a copy of stage/house.blend (tools/stage_roundtrip_house.sh),
// exported over src/stage/house.json. The game follows: the desk's colliders, its model and fallback dressing, the present's hit box and group; nothing else moves; seed and programs unchanged.
// node detail_loop/stage_roundtrip_house.cjs PORT
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright');
const port = process.argv[2] || 5381, BASE_SEED = +(process.env.BASE_SEED || 339365543);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto(`http://localhost:${port}/?debug&nolock&q=medium&notutorial&noopening`);
  await p.waitForFunction(() => window.__snd && __snd.ready, null, { timeout: 900000 });
  let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
  const d = await p.evaluate(() => {
    const S = __snd, T = S.THREE, L = S.level, out = { seed: S.rndSeed(), progs: S.renderer.info.programs.length };
    const meshes = []; S.scene.traverse(o => { if (o.isMesh && o.visible !== false) meshes.push(o); });
    const top = (x, z) => { const r = new T.Raycaster(new T.Vector3(x, 1.6, z), new T.Vector3(0, -1, 0)); const h = r.intersectObjects(meshes, false).filter(q => q.point.y > 0.5); return h.length ? +h[0].point.y.toFixed(3) : null; };
    out.deskOwn = L.own.filter(o => o.id === 'fur.desk').flatMap(o => o.cols);
    out.deskTopOld = top(1.85, 8.6); out.deskTopNew = top(3.25, 8.6);
    const tree = L.interact.find(o => o.userData.action === 'tree'); out.treeHit = tree.position.toArray();
    out.presentTree = L.refs.presentTree.position.toArray(); out.refs = { tx: L.refs.tx, tz: L.refs.tz, sx: L.refs.sx, sz: L.refs.sz };
    out.navTree = L.nav.nodes.find(n => n[0] === 'p_tree'); out.stocking = L.refs.stocking.position.toArray();
    out.colliders = L.colliders.filter(k => k.y1 > 0.7 && k.y1 < 0.85 && k.z0 > 8 && k.z1 < 9.1).map(k => [k.x0, k.x1, k.z0, k.z1]);
    return out;
  });
  console.log(JSON.stringify(d));
  const near = (a, b, t = 1e-6) => Math.abs(a - b) < t;
  ok(d.deskOwn.length > 0 && d.deskOwn.every(c => c[0] >= 1.99) && d.deskOwn.some(c => near(c[0], 2.0) && near(c[1], 3.4)), 'the desk colliders moved +0.3 m east (' + JSON.stringify(d.deskOwn.map(c => c.slice(0, 4))) + ')');
  ok(d.colliders.some(c => near(c[0], 2.0) && near(c[1], 3.4)) && !d.colliders.some(c => near(c[0], 1.7)), 'the desk top collider stands at x 2.0..3.4 and left x 1.7');
  ok(d.deskTopNew !== null && d.deskTopOld === null, `the desk model stands at the new spot (top y ${d.deskTopNew} at x 3.25) and left the old (${d.deskTopOld} at x 1.85)`);
  ok(near(d.treeHit[0], 2.65 - 0.2 + 0.25) && near(d.treeHit[2], 1.6 + 0.3 - 0.1), 'the tree interaction box follows the present spot ' + JSON.stringify(d.treeHit));
  ok(near(d.presentTree[0], 2.45) && near(d.presentTree[2], 1.9), 'the present group sits at the new spot ' + JSON.stringify(d.presentTree));
  ok(near(d.refs.tx, 3.15) && near(d.refs.tz, 0.95) && d.navTree[1] === 2.4 && d.navTree[2] === 1.7, 'the tree (not moved) keeps its refs ' + JSON.stringify(d.refs));
  ok(d.seed === BASE_SEED, `rnd seed after the build equals the baseline (${d.seed})`); ok(d.progs === 556, 'programs ' + d.progs);
  ok(errs.length === 0, 'no console errors ' + JSON.stringify(errs));
  console.log(fails ? 'HOUSE ROUNDTRIP: ' + fails + ' FAIL' : 'HOUSE ROUNDTRIP: all PASS'); await b.close(); process.exit(fails ? 1 : 0);
})();
