// node detail_loop/poster_audit.cjs  — lists every poster / bill / notice quad and the distance to the nearest static surface behind or in front of it (both along its normal)
const { chromium } = require(process.env.PW || '/opt/node-tools/node_modules/playwright/index.js');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  await p.goto('http://localhost:5180/?debug&nolock&tutorial&q=low'); await p.waitForFunction(() => window.__snd && window.__snd.ready, null, { timeout: 300000 });
  const r = await p.evaluate(() => {
    const T = __snd.THREE, scene = __snd.scene; scene.updateMatrixWorld(true);
    const isPoster = (o) => { const m = o.material; if (!o.isMesh || !m || Array.isArray(m) || !m.map || !m.map.image) return false; const w = m.map.image.width, h = m.map.image.height; return (w === 32 && h === 44) || (w === 1024 && h === 360) || (w === 256 && h === 256 && m.alphaTest > 0) || (w === 256 && h === 192); };
    const posters = []; scene.traverse(o => { if (isPoster(o)) posters.push(o); });
    const rc = new T.Raycaster(); rc.far = 6;
    const targets = []; scene.traverse(o => { if (o.isMesh && !isPoster(o) && o.geometry && o.material && !Array.isArray(o.material) && !o.material.isMeshBasicMaterial && !(o.material.transparent && o.material.depthWrite === false) && !o.material.visible === false && o.material.visible !== false) targets.push(o); });
    const allM = []; scene.traverse(o => { if (o.isMesh && !isPoster(o)) allM.push(o); });
    const out = [];
    posters.forEach(o => {
      const g = o.geometry, pos = g.attributes.position, idx = g.index; const nTri = (idx ? idx.count : pos.count) / 3;
      const v = (i) => new T.Vector3().fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(o.matrixWorld);
      // group triangles into quads by the connected components of a coarse position cluster: simply treat each connected component by shared proximity
      const tris = []; for (let t = 0; t < nTri; t++) tris.push([v(t * 3), v(t * 3 + 1), v(t * 3 + 2)]);
      const comps = []; tris.forEach(tr => { const c = tr[0].clone().add(tr[1]).add(tr[2]).multiplyScalar(1 / 3); let hit = null; for (const k of comps) if (k.c.distanceTo(c) < 0.55 && Math.abs(k.n.dot(new T.Vector3().crossVectors(tr[1].clone().sub(tr[0]), tr[2].clone().sub(tr[0])).normalize())) > 0.9) { hit = k; break; } if (hit) { hit.pts.push(...tr); } else comps.push({ c, n: new T.Vector3().crossVectors(tr[1].clone().sub(tr[0]), tr[2].clone().sub(tr[0])).normalize(), pts: [...tr] }); });
      comps.forEach(k => {
        const c = new T.Vector3(); k.pts.forEach(q => c.add(q)); c.multiplyScalar(1 / k.pts.length);
        let best = 1e9, who = '';
        for (const s of [1, -1]) { rc.set(c.clone().addScaledVector(k.n, -s * 0.002), k.n.clone().multiplyScalar(s)); const h = rc.intersectObjects(targets, false)[0]; if (h && h.distance < best) { best = h.distance; who = h.object.name || h.object.parent?.name || h.object.type; } }
        let all = []; for (const s of [1, -1]) { rc.set(c.clone().addScaledVector(k.n, -s * 0.002), k.n.clone().multiplyScalar(s)); const hs = rc.intersectObjects(allM, false).filter(h => h.object !== o).slice(0, 2); hs.forEach(h => all.push((s > 0 ? '+' : '-') + h.distance.toFixed(3) + ':' + (h.object.material.type || '') + ':' + (h.object.name || h.object.parent?.name || ''))); }
        out.push({ src: o.material.map.image.width + 'x' + o.material.map.image.height, all, mesh: o.name || o.parent?.name || '?', x: +c.x.toFixed(2), y: +c.y.toFixed(2), z: +c.z.toFixed(2), n: k.n.toArray().map(a => +a.toFixed(2)), d: +best.toFixed(3), who });
      });
    });
    return { posters: posters.length, out };
  });
  console.log(JSON.stringify(r.posters), 'poster meshes;', r.out.length, 'quads');
  r.out.forEach(q => console.log((q.d > 0.05 ? 'FLOAT ' : 'ok    ') + JSON.stringify(q)));
  await b.close();
})();
