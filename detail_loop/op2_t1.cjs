// T1-T4: camera smoothness (60 Hz, same metrics as design 0.2), dt independence, attachment, path clearance, orbit-end aim. TUT=1 for the tutorial pad.
const L = require('./op2_lib.cjs'); const TUT = process.env.TUT === '1';
(async () => {
  const { b, p, errs } = await L.open('medium', '&notutorial');
  const r = await p.evaluate((TUT) => {
    const S = __snd, o = S.opening, cam = S.camera, THREE = S.THREE, sl = S.sleigh;
    o.begin(TUT ? { x: -30, z: -79, yaw: 3 * Math.PI / 4 } : { x: -24.95, z: -2.3, yaw: -Math.PI / 2 }, TUT, () => {}); o.paused = true;
    const pose = { p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 0 };
    const sample = (hz) => { const N = Math.round(45 * hz), P = [], Q = [], F = []; for (let i = 0; i <= N; i++) { o.poseAt(i / hz, pose); P.push(pose.p.clone()); Q.push(pose.q.clone()); F.push(pose.fov); } return { P, Q, F, N }; };
    const A = sample(60), dt = 1 / 60, f = new THREE.Vector3(), fw = A.Q.map(q => f.set(0, 0, -1).applyQuaternion(q).clone());
    const w = [], v = [];
    for (let i = 1; i <= A.N; i++) { v.push(A.P[i].distanceTo(A.P[i - 1]) / dt); w.push(fw[i].angleTo(fw[i - 1]) / dt * 57.2958); }
    const acc = [], jerk = [], al = [];
    for (let i = 2; i <= A.N; i++) acc.push(A.P[i].clone().sub(A.P[i - 1]).sub(A.P[i - 1].clone().sub(A.P[i - 2])).length() / dt / dt);
    for (let i = 1; i < acc.length; i++) jerk.push(Math.abs(acc[i] - acc[i - 1]) / dt);
    for (let i = 1; i < w.length; i++) al.push(Math.abs(w[i] - w[i - 1]) / dt);
    // jerk of the vector acceleration
    const ja = []; { const av = []; for (let i = 2; i <= A.N; i++) av.push(A.P[i].clone().sub(A.P[i - 1]).sub(A.P[i - 1].clone().sub(A.P[i - 2])).multiplyScalar(1 / dt / dt)); for (let i = 1; i < av.length; i++) ja.push(av[i].clone().sub(av[i - 1]).length() / dt); }
    const mx = (arr, t0, t1, off = 0) => { let m = 0, at = 0; arr.forEach((x, i) => { const t = (i + off) * dt; if (t >= t0 && t <= t1 && x > m) { m = x; at = t; } }); return [+m.toFixed(2), +at.toFixed(2)]; };
    const out = { vmax: mx(v, 0, 45, 1), accMax_a: mx(acc, 0, 45, 2), accMax_free: mx(acc, 0, 41.7, 2), accMax_dismount: mx(acc, 41.7, 45, 2), jerkMax: mx(ja, 0, 45, 2), wMax_pre417: mx(w, 0, 41.7, 1), wMax_dismount: mx(w, 41.7, 45, 1), alMax_pre417: mx(al, 0, 41.7, 2), alMax_dismount: mx(al, 41.7, 45, 2) };
    // fov continuity
    let fj = 0; for (let i = 1; i <= A.N; i++) fj = Math.max(fj, Math.abs(A.F[i] - A.F[i - 1]) / dt); out.fovRateMax = +fj.toFixed(1);
    // T2: dt independence
    const B = sample(30), C = sample(144); let e = 0; for (let i = 0; i <= B.N; i++) { const j = i * 2; e = Math.max(e, B.P[i].distanceTo(A.P[j])); }
    for (let i = 0; i <= 45 * 144; i += 12) { const t = i / 144; o.poseAt(t, pose); e = Math.max(e, pose.p.distanceTo(C.P[i])); } out.T2_maxDiff = e;
    // T3: attachment (t >= 32.4) at 0.05 s steps up to 41.7
    let att = 0; const E = new THREE.Vector3(); for (let t = 32.4; t <= 41.7; t += 0.05) { o.apply(t); sl.eyeWorld(E); o.poseAt(t, pose); att = Math.max(att, E.distanceTo(pose.p)); } out.T3_attach_mm = +(att * 1000).toFixed(3);
    // endpoint
    o.poseAt(45, pose); out.endPose = pose.p.toArray().map(x => +x.toFixed(4)); const eul = new THREE.Euler().setFromQuaternion(pose.q, 'YXZ'); out.endYawPitch = [+eul.y.toFixed(4), +eul.x.toFixed(4)]; out.endFov = +pose.fov.toFixed(3);
    // orbit end aim: angle between view dir and direction to sleigh at t=22
    o.apply(22); o.poseAt(22, pose); const sp = sl.frames.sleigh.p.clone(); const vd = f.set(0, 0, -1).applyQuaternion(pose.q).clone(); out.aim22_deg = +(vd.angleTo(sp.clone().sub(pose.p)) * 57.2958).toFixed(2); out.dist22 = +pose.p.distanceTo(sp).toFixed(0);
    // sleigh speed + touchdown times
    out.td = o.prog.tTD; out.pathL = +o.prog.path.L.toFixed(1); out.A1 = +o.prog.speed.A1.toFixed(3); out.d = [17, 22, 29.4, 32.4, 39.1, 41.7].map(t => [t, +o.prog.speed.d(t).toFixed(2)]);
    // T4 clearance: element boxes vs the triangles of every static mesh in the road corridor (world space, per-triangle AABB), plus the festoon at z -41 (y 5.2)
    const pad = o.prog.pad, X0 = pad.x - 2.2, X1 = pad.x + 2.2; const tri = []; const v3 = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]; const mw = new THREE.Matrix4(), im = new THREE.Matrix4();
    const addMesh = (m, M) => { const g = m.geometry, pa = g.attributes.position, ix = g.index; const n = ix ? ix.count : pa.count; for (let i = 0; i < n; i += 3) { let x0 = 1e9, x1 = -1e9, y1 = -1e9; for (let k = 0; k < 3; k++) { const vi = ix ? ix.getX(i + k) : i + k; v3[k].set(pa.getX(vi), pa.getY(vi), pa.getZ(vi)).applyMatrix4(M); const v = v3[k]; if (v.x < x0) x0 = v.x; if (v.x > x1) x1 = v.x; if (v.y > y1) y1 = v.y; } if (x1 < X0 || x0 > X1 || y1 < 0.6) continue; tri.push(new THREE.Triangle(v3[0].clone(), v3[1].clone(), v3[2].clone())); } };
    S.scene.updateMatrixWorld(true);
    S.scene.traverse(m => { if (!m.isMesh) return; let n = m, skip = false; for (; n; n = n.parent) if (n.name === 'sleigh' || n.name === 'skyLid' || n === S.ext.sky || n === S.city.group || n === S.ext.cineGround || n.name === 'skylineBlocks' || n.name === 'skyHaze' || n.name === 'skyline' || n.name === 'interior') skip = true; if (skip) return; const bb = new THREE.Box3().setFromObject(m); if (bb.isEmpty() || bb.max.x < X0 || bb.min.x > X1) return;
      if (m.isInstancedMesh) { for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, im); mw.multiplyMatrices(m.matrixWorld, im); addMesh(m, mw); } } else addMesh(m, m.matrixWorld); });
    const tbb = tri.map(t => new THREE.Box3().setFromPoints([t.a, t.b, t.c]));
    const dims = { team: [0.85, 2.2, 1.0], sleigh: [0.75, 1.5, 1.5], trailer: [0.65, 1.6, 1.5] }; let worst = 1e9, hits = [], minAt = ''; const MARG = 0.3, box = new THREE.Box3();
    for (let t = 17; t <= 41.7; t += 0.05) { o.apply(t); const fr = sl.frames; const els = [['sleigh', fr.sleigh], ['trailer', fr.trailer], ['team', fr.pair[0]], ['team', fr.pair[1]]];
      for (const [k, F] of els) { const [hw, h, hl] = dims[k]; const fy = f.set(0, 0, 1).applyQuaternion(F.q).y; const bot = F.p.y - hl * Math.abs(fy);   // pitched element: its lower end
        if (Math.abs(F.p.z + 41) < hl + 0.2 && F.p.x > -34.5 && F.p.x < -25.3) { const c = bot - 5.2; if (c < worst) { worst = c; minAt = k + '@' + t.toFixed(2) + ' festoon'; } }
        box.min.set(F.p.x - hw - MARG, bot - MARG, F.p.z - hl - MARG); box.max.set(F.p.x + hw + MARG, bot + h + MARG, F.p.z + hl + MARG);
        for (let i = 0; i < tri.length; i++) { if (!tbb[i].intersectsBox(box)) continue; if (box.intersectsTriangle(tri[i])) { box.min.addScalar(MARG).y += 0; box.min.set(F.p.x - hw, bot, F.p.z - hl); box.max.set(F.p.x + hw, bot + h, F.p.z + hl); const real = box.intersectsTriangle(tri[i]); hits.push(k + '@' + t.toFixed(2) + (real ? ' REAL' : ' <0.3m') + ' ' + [tri[i].a, tri[i].b, tri[i].c].map(v => v.toArray().map(x => +x.toFixed(1)).join('/')).join(' ')); box.min.set(F.p.x - hw - MARG, bot - MARG, F.p.z - hl - MARG); box.max.set(F.p.x + hw + MARG, bot + h + MARG, F.p.z + hl + MARG); } } } }
    out.T4_festoonClr = +worst.toFixed(2); out.T4_at = minAt; out.T4_tris = tri.length; out.T4_hits_within_0_3m = hits.length; out.T4_REAL_hits = hits.filter(h => h.includes(' REAL')).length; out.T4_minHeightOfHits = hits.length ? hits.map(h => h.split(' ')[0]).filter((v, i, a) => a.indexOf(v) === i).slice(0, 8) : []; out.T4_first = hits.slice(0, 6);
    // y == 0 for d <= 11
    let yb = 0; for (let t = 39.1; t <= 41.7; t += 0.05) { o.apply(t); yb = Math.max(yb, Math.abs(sl.frames.sleigh.p.y)); } out.yMaxAfterTouch = +yb.toFixed(3);
    o.paused = false; o.finish(true);
    return out;
  }, TUT);
  console.log(JSON.stringify(r, null, 1)); console.log('errs', errs); await b.close();
})();
