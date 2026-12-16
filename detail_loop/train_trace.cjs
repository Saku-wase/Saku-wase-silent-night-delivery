// Bug 1 trace: per opening time t, is the opening express (csTrain2) visible / in frustum, its position and opS. node train_trace.cjs [tut] [q]
const L = require('./op2_lib.cjs'); const TUT = process.argv[2] === 'tut', Q = process.argv[3] || 'medium';
(async () => {
  const { b, p, errs } = await L.open(Q, TUT ? '&tutorial' : '&notutorial');
  await p.evaluate(() => __snd.start()); await p.waitForFunction(() => __snd.opening.active, null, { timeout: 60000 });
  const pad = await p.evaluate(() => __snd.opening.prog.key);
  const sp = await p.evaluate(() => __snd.opening.prog.setPieces[0]);
  const rows = [];
  for (let t = (+process.env.T0 || 0); t <= (+process.env.T1 || 52); t += (+process.env.DT || 0.1)) {
    rows.push(await p.evaluate(async (t) => {
      const o = __snd.opening; o.paused = true; o.t = t;
      await new Promise(r => requestAnimationFrame(r));
      const S = __snd, T = S.THREE, tr = S.scene.getObjectByName('csTrain2'), cam = S.camera;
      const fr = new T.Frustum(); fr.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      const wp = tr.getWorldPosition(new T.Vector3());
      let inF = false; const g = tr.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
      const sph = g.boundingSphere.clone().applyMatrix4(tr.matrixWorld); inF = fr.intersectsSphere(sph);
      let vis = true; for (let n = tr; n; n = n.parent) if (!n.visible) vis = false;
      return { t: +t.toFixed(1), vis, inF, x: +wp.x.toFixed(1), z: +wp.z.toFixed(1), opS: S.opening && __snd.city ? __snd.city.opS : null, calls: S.renderer.info.render.calls };
    }, t));
  }
  console.log('pad', pad, 'setpiece', JSON.stringify(sp));
  const hid = rows.filter(r => !r.vis && r.t >= sp[0] && r.t <= sp[1]);
  console.log('hidden frames in set piece:', hid.length, hid.map(r => r.t + '(opS=' + (r.opS && r.opS.toFixed(1)) + ',x=' + r.x + ',z=' + r.z + ')').join(' '));
  const all = rows.filter(r => !r.vis); console.log('all hidden t:', all.map(r => r.t).join(','));
  const nf = rows.filter(r => r.vis && !r.inF && r.t >= sp[0] && r.t <= sp[1]); console.log('visible but out of frustum in setpiece:', nf.length);
  require('fs').writeFileSync(process.env.OUT || '/tmp/trace.json', JSON.stringify(rows));
  console.log('errors', errs); await b.close();
})();
