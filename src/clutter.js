// Street clutter for the lane: barrels, crates, handcart, washing line, dung, straw, litter, puddles, torn bills.
// Everything is instanced or merged. Big items sit in the far-side collider strip (z -4.6..-3.9) or against our facades.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { pbr, metricBox } from './pbr.js';
import { tex, rnd, rndRegion } from './textures.js';
import { LANE } from './stagedata.js';
import { FONT, fitFont } from './fonts.js';

const L = (o) => new THREE.MeshLambertMaterial(o);
const ni = (g) => { const r = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(r.attributes)) if (!['position', 'normal', 'uv'].includes(k)) r.deleteAttribute(k); return r; };
const merge = (gs) => mergeGeometries(gs.map(ni));
const rr = (a, b) => a + rnd() * (b - a);
const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
function instanced(geo, mat, mats, colors) {
  const im = new THREE.InstancedMesh(geo, mat, mats.length);
  mats.forEach((m, i) => im.setMatrixAt(i, m));
  if (colors) colors.forEach((c, i) => im.setColorAt(i, c));
  im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; return im;
}

// The number of rnd() draws of the legacy layout (counted once under ?debug via window.__rndK.clutter): rndRegion() restores the global stream to "start + K" afterwards,
// so editing the lane layout in Blender never shifts the textures and snow ridges built after it.
const K_CLUTTER = 3941;
export function buildClutter(scene) { return rndRegion('clutter', K_CLUTTER, () => buildClutterBody(scene)); }
const D2R = Math.PI / 180, byType = (t) => LANE.byType(t), pp = (it, k, d) => (it.p && it.p[k] !== undefined ? it.p[k] : d);
function buildClutterBody(scene) {
  const add = (o) => { scene.add(o); return o; };
  const planks = pbr('weathered_planks', { tile: 0.6, tint: 0x6a5a4a });

  // ---- barrels: lathe staves + 3 hoops ----
  const prof = []; for (let i = 0; i <= 8; i++) { const t = i / 8; prof.push(new THREE.Vector2(0.27 + 0.045 * Math.sin(t * Math.PI), t * 0.8)); }
  const barrelG = new THREE.LatheGeometry(prof, 12);
  const barrelHoops = merge([0.08, 0.28, 0.52, 0.72].map((y) => { const r = 0.27 + 0.045 * Math.sin(y / 0.8 * Math.PI) + 0.008; const t = new THREE.TorusGeometry(r, 0.012, 4, 12); t.rotateX(Math.PI / 2); t.translate(0, y, 0); return t; }));
  const barrelsAt = byType('lbarrel').map((it) => [it.x, it.z, pp(it, 'tilt', false)]);   // data: stage/lane.blend (prop.lbarrel.*)
  const bm = barrelsAt.map(([x, z, tilt]) => tilt ? M4(x, 0.27, z, Math.PI / 2, 0, rr(0, 3)) : M4(x, 0, z, 0, rr(0, 6)));
  add(instanced(barrelG, L({ color: 0x4a3420 }), bm)); add(instanced(barrelHoops, L({ color: 0x15130f }), bm));

  // ---- crates: gapped planks (merged) ----
  const crateParts = []; const pl = (w, h, d, x, y, z) => { const g = metricBox(w, h, d); g.translate(x, y, z); crateParts.push(g); };
  for (const sz of [-1, 1]) for (let k = 0; k < 4; k++) pl(0.5, 0.085, 0.02, 0, 0.05 + k * 0.1, sz * 0.19);
  for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) pl(0.02, 0.085, 0.36, sx * 0.24, 0.05 + k * 0.1, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) pl(0.04, 0.4, 0.04, sx * 0.23, 0.2, sz * 0.18);
  pl(0.46, 0.02, 0.36, 0, 0.01, 0);
  const crateG = merge(crateParts);
  const cm = byType('lcrate').map((it) => M4(it.x, pp(it, 'up', false) ? 0.4 : 0, it.z, 0, (it.ry || 0) * D2R));
  add(instanced(crateG, planks, cm));

  // ---- handcart tipped against the stone wall ----
  const cart = []; const cb = (w, h, d, x, y, z, rz = 0) => { const g = metricBox(w, h, d); g.rotateZ(rz); g.translate(x, y, z); cart.push(g); };
  cb(1.3, 0.05, 0.7, 0, 0.5, 0); cb(1.3, 0.22, 0.03, 0, 0.62, 0.34); cb(1.3, 0.22, 0.03, 0, 0.62, -0.34); cb(0.03, 0.22, 0.7, 0.64, 0.62, 0); cb(0.03, 0.22, 0.7, -0.64, 0.62, 0);
  cb(1.1, 0.04, 0.04, 1.15, 0.5, 0.25, 0.1); cb(1.1, 0.04, 0.04, 1.15, 0.5, -0.25, 0.1);
  const cartG = merge(cart);
  const wheelParts = [new THREE.TorusGeometry(0.2, 0.025, 5, 16)]; for (let k = 0; k < 8; k++) { const s = new THREE.BoxGeometry(0.02, 0.4, 0.02); s.rotateZ(k * Math.PI / 8); wheelParts.push(s); }
  const hub = new THREE.CylinderGeometry(0.04, 0.04, 0.06, 6); hub.rotateX(Math.PI / 2); wheelParts.push(hub);
  const wheelG = merge(wheelParts);
  const cart0 = byType('handcart')[0] || { x: 12.0, z: -4.05, ry: 0.35 / D2R };
  const cartGrp = new THREE.Group(); cartGrp.position.set(cart0.x, 0, cart0.z); cartGrp.rotation.set(0, (cart0.ry || 0) * D2R, 0.0);
  const body = new THREE.Group(); body.rotation.z = 0.35; body.position.set(-0.5, 0.0, 0); // shafts down, tipped
  body.add(new THREE.Mesh(cartG, planks));
  for (const z of [-0.4, 0.4]) { const w = new THREE.Mesh(wheelG, L({ color: 0x2a1e14 })); w.position.set(0, 0.25, z); body.add(w); }
  cartGrp.add(body); add(cartGrp);

  // road height at world z (duplicate of exterior.js crown formula; road centre z = -2.3)
  const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const roadY = (z) => { const s = Math.abs(z + 2.3); return s < 0.16 ? -0.04 + 0.02 * (s / 0.16) ** 2 : -0.02 + 0.055 * smooth(0.16, 0.75, s) - 0.015 * smooth(0.75, 1.3, s); };
  const groundY = (z) => (z > -1.1 || z < -3.5) ? 0.125 : roadY(z) + 0.005;   // pavement top = 0.12

  // ---- washing lines: alpha-cut garments from one atlas, hem-wet gradient, thin rope, pegs, 1-2 deg sway ----
  const cloth = tex(512, 256, (g, w, h) => {
    const cw = 102;
    const fill = () => { g.fillStyle = '#d8d4c8'; };
    // 0 shirt with sleeves
    g.save(); g.translate(0, 0); fill(); g.beginPath(); g.moveTo(30, 6); g.lineTo(72, 6); g.lineTo(100, 70); g.lineTo(86, 84); g.lineTo(70, 56); g.lineTo(70, 240); g.lineTo(32, 240); g.lineTo(32, 56); g.lineTo(16, 84); g.lineTo(2, 70); g.closePath(); g.fill(); g.restore();
    // 1 long-johns
    g.save(); g.translate(cw, 0); fill(); g.beginPath(); g.moveTo(20, 6); g.lineTo(82, 6); g.lineTo(86, 90); g.lineTo(78, 250); g.lineTo(54, 250); g.lineTo(51, 100); g.lineTo(48, 100); g.lineTo(46, 250); g.lineTo(22, 250); g.lineTo(16, 90); g.closePath(); g.fill(); g.restore();
    // 2 sheet
    g.save(); g.translate(cw * 2, 0); fill(); g.fillRect(2, 6, 98, 200); g.restore();
    // 3 apron
    g.save(); g.translate(cw * 3, 0); fill(); g.beginPath(); g.moveTo(34, 6); g.lineTo(68, 6); g.lineTo(72, 70); g.lineTo(98, 170); g.lineTo(98, 230); g.lineTo(4, 230); g.lineTo(4, 170); g.lineTo(30, 70); g.closePath(); g.fill(); g.restore();
    // 4 stockings pair
    g.save(); g.translate(cw * 4, 0); fill(); [22, 62].forEach((x) => { g.beginPath(); g.moveTo(x, 6); g.lineTo(x + 16, 6); g.lineTo(x + 16, 150); g.lineTo(x + 30, 190); g.lineTo(x + 28, 214); g.lineTo(x - 6, 214); g.lineTo(x - 2, 180); g.lineTo(x, 150); g.closePath(); g.fill(); }); g.restore();
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(80,70,50,.25)'; for (let i = 0; i < 40; i++) g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 3, 6 + rnd() * 20);
  });
  const clothSizes = [[0.42, 0.52], [0.34, 0.7], [0.62, 0.55], [0.4, 0.5], [0.34, 0.4]];
  const clothTint = [[.62, .6, .56], [.5, .54, .58], [.6, .5, .45], [.66, .64, .58], [.4, .4, .42], [.55, .52, .4]];
  const ropeM = L({ color: 0x5e4e38 });
  const hangLine = (a, b, phase) => {
    const dir = new THREE.Vector3().subVectors(b, a), Lc = dir.length(); dir.normalize();
    const outer = new THREE.Group(); outer.position.copy(a); outer.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir); add(outer);
    const swing = new THREE.Group(); outer.add(swing);
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(Lc / 2, -0.3, 0), new THREE.Vector3(Lc, 0, 0));   // 0.15 m sag
    const parts = [new THREE.TubeGeometry(curve, 20, 0.006, 5)], cg = [];
    [0.14, 0.27, 0.4, 0.54, 0.68, 0.82].forEach((t, i) => {
      const kind = i % 5, [cw, ch] = clothSizes[kind], p = curve.getPoint(t);
      const g = new THREE.PlaneGeometry(cw, ch, 3, 4), pos = g.attributes.position, uv = g.attributes.uv, col = new Float32Array(pos.count * 3), tint = clothTint[i];
      for (let v = 0; v < pos.count; v++) {
        const y = pos.getY(v), x = pos.getX(v), f = (y + ch / 2) / ch;   // f: 0 hem .. 1 top
        pos.setZ(v, Math.sin(x * 14 + i) * 0.02 * (1 - f * 0.6) + 0.04 * Math.sin((x / cw + 0.5) * Math.PI) + 0.05 * (1 - f) + 0.04 * Math.sin((x / cw) * Math.PI * 1.6 + i) + 0.04 * (1 - f) * (1 - f));
        const k = (0.55 + 0.45 * f) * 0.6 * (0.9 + 0.1 * Math.sin(y * 9 + i)); col.set([tint[0] * k * 0.96, tint[1] * k * 0.96, tint[2] * k * 0.96], v * 3);
        uv.setXY(v, (kind * 102 + uv.getX(v) * 102) / 512 * 1, uv.getY(v) * (kind === 2 ? 200 / 256 : 1) + (kind === 2 ? 50 / 256 : 0));
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.translate(p.x, p.y - ch / 2 + 0.02, p.z);
      const fg = g.toNonIndexed(); cg.push(fg);
      const bg = fg.clone(); for (const nm of ['position', 'uv', 'color']) { const a = bg.attributes[nm], n = a.itemSize; for (let t = 0; t < a.count; t += 3) for (let c = 0; c < n; c++) { const t1 = a.array[(t + 1) * n + c]; a.array[(t + 1) * n + c] = a.array[(t + 2) * n + c]; a.array[(t + 2) * n + c] = t1; } }
      for (let v = 0; v < bg.attributes.position.count; v++) { bg.attributes.position.setZ(v, bg.attributes.position.getZ(v) - 0.004); for (let c = 0; c < 3; c++) bg.attributes.color.array[v * 3 + c] *= 0.6; }
      cg.push(bg);
      [-0.45, 0.45].forEach((s) => { const pg = new THREE.BoxGeometry(0.012, 0.06, 0.02); pg.translate(p.x + s * cw * 0.5, p.y - 0.01, p.z); parts.push(pg); });
    });
    swing.add(new THREE.Mesh(merge(parts), ropeM));
    const cm = new THREE.Mesh(mergeGeometries(cg), L({ map: cloth, vertexColors: true, alphaTest: 0.5, side: THREE.FrontSide }));
    cm.onBeforeRender = () => { swing.rotation.x = 0.026 * Math.sin(performance.now() * 0.0011 + phase); };
    swing.add(cm);
  };
  for (const w of LANE.strings.filter((q) => q.type === 'washLine')) hangLine(new THREE.Vector3(...w.a), new THREE.Vector3(...w.b), pp(w, 'phase', 0));

  // ---- litter in the camera lines: dung, straw, crumpled paper, glass, ash ----
  const litter = byType('litterLane'), kindOf = (it) => pp(it, 'kind', 'cluster');
  const clusters = litter.filter((it) => kindOf(it) === 'cluster').map((it) => [it.x + (pp(it, 'jit', false) ? rr(-0.3, 0.3) : 0), it.z]);   // jit: the legacy xs row keeps its +-0.3 m jitter draw
  const each = (fn) => clusters.forEach(([cx, cz], ci) => fn(cx, cz, ci));
  const dung = [], dungC = [];
  each((cx, cz) => { const n = 5 + Math.floor(rr(0, 5)); for (let i = 0; i < n; i++) { const x = cx + rr(-0.55, 0.55), z = cz + rr(-0.14, 0.14), sz = rr(0.035, 0.05); dung.push(M4(x, groundY(z) + sz * 0.3, z, 0, rr(0, 6), 0, sz, sz * 0.45, sz * rr(0.9, 1.3))); dungC.push(new THREE.Color().setHSL(0.08, 0.35, rr(0.07, 0.14), THREE.SRGBColorSpace)); } });
  // hard-placed litter in named camera frustums: [x, z(or null=road y), kind mix]
  const hard = litter.filter((it) => kindOf(it) === 'hard').map((it) => [it.x, it.z]);
  const hardPaper = [], hardStraw = [];
  hard.forEach(([hx, hz], hi) => {
    const gy = groundY(hz);
    for (let i = 0; i < 4; i++) { const sz = rr(0.07, 0.11), z = hz + rr(-0.12, 0.12); dung.push(M4(hx + rr(-0.3, 0.3), gy + sz * 0.3, z, 0, rr(0, 6), 0, sz, sz * 0.4, sz * rr(0.9, 1.3))); dungC.push(new THREE.Color().setHSL(0.08, 0.35, rr(0.13, 0.18), THREE.SRGBColorSpace)); }
    hardPaper.push(M4(hx + rr(-0.25, 0.25), gy + 0.014, hz + rr(-0.1, 0.1), 0, rr(0, 6), 0, 0.28, 1, 0.2));
    if (hi % 3 !== 2) hardStraw.push(M4(hx + rr(-0.2, 0.2), gy + 0.022, hz + rr(-0.1, 0.1), 0, rr(0, 6), 0, rr(0.6, 0.9), 1, rr(0.6, 0.9)));
  });
  // pub step heap
  const heap = litter.find((it) => kindOf(it) === 'heap');
  if (heap) for (let i = 0; i < 9; i++) { const x = heap.x + rr(-0.3, 0.3), z = heap.z + rr(-0.1, 0.1), sz = rr(0.04, 0.06); dung.push(M4(x, groundY(z) + sz * 0.3 + (i > 5 ? 0.03 : 0), z, 0, rr(0, 6), 0, sz, sz * 0.5, sz)); dungC.push(new THREE.Color().setHSL(0.08, 0.35, rr(0.07, 0.14), THREE.SRGBColorSpace)); }
  // C4: four dung trails along the wheel tracks, pats tapering out, with straw trodden in
  const trailStraw = [];
  litter.filter((it) => kindOf(it) === 'trail').map((it) => [it.z, it.x, pp(it, 'dir', 1)]).forEach(([tz, tx, dir]) => {
    const n = 10 + Math.floor(rr(0, 8)); let x = tx;
    for (let i = 0; i < n; i++) {
      const f = 1 - i / n, base = 0.04 + 0.06 * f * rr(0.7, 1.1), z = tz + rr(-0.15, 0.15) * (1 + (1 - f)), sc = base * rr(0.6, 1.4);
      if (rr(0, 1) >= 0.3 && rr(0, 1) < 0.35 + 0.65 * f) {
        dung.push(M4(x, groundY(z) + sc * 0.3, z, 0, rr(0, 6.28), 0, sc * rr(0.7, 1.3), sc * 0.4, sc * rr(0.7, 1.3)));
        dungC.push(new THREE.Color().setHSL(0.08, 0.35, rr(0.12, 0.17), THREE.SRGBColorSpace));
        if (i % 3 === 0) trailStraw.push(M4(x + rr(-0.2, 0.2), groundY(z) + 0.022, z + rr(-0.08, 0.08), 0, rr(0, 6), 0, rr(0.5, 0.8), 1, rr(0.5, 0.8)));
      }
      x += dir * 0.6 * rr(0.6, 1.4) * (0.6 + 0.4 * rr(0.5, 2));
    }
  });
  const wet = hard.map(([hx, hz]) => M4(hx, groundY(hz) + 0.003, hz, -Math.PI / 2, 0, 0, 0.3, 0.3, 1));
  add(instanced(new THREE.CircleGeometry(1, 10), L({ color: 0x100e0c }), wet));
  add(instanced(new THREE.IcosahedronGeometry(1, 1), L({ color: 0xffffff }), dung, dungC));
  const ash = []; clusters.forEach(([cx, cz], i) => { if (i % 2) return; const z = cz + rr(-0.1, 0.1); ash.push(M4(cx + rr(-0.4, 0.4), groundY(z) + 0.004, z, -Math.PI / 2, 0, rr(0, 6), rr(0.08, 0.2), rr(0.05, 0.12), 1)); });
  add(instanced(new THREE.CircleGeometry(1, 8), L({ color: 0x2a2826 }), ash));
  const strawT = tex(64, 64, (g, w, h) => { g.strokeStyle = '#8a7038'; g.lineWidth = 1.5; for (let i = 0; i < 16; i++) { g.beginPath(); const x = rnd() * w, y = rnd() * h, an = rnd() * 6.3, l = 10 + rnd() * 14; g.moveTo(x, y); g.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l); g.stroke(); } });
  const straw = []; each((cx, cz) => { const n = 3 + Math.floor(rr(0, 3)); for (let i = 0; i < n; i++) { const z = cz + rr(-0.15, 0.15); straw.push(M4(cx + rr(-0.5, 0.5), groundY(z) + 0.02, z, 0, rr(0, 6), 0, rr(0.3, 0.45), 1, rr(0.3, 0.45))); } });
  if (heap) for (let i = 0; i < 4; i++) straw.push(M4(heap.x + rr(-0.4, 0.4), 0.145, heap.z + rr(-0.1, 0.1), 0, rr(0, 6), 0, 0.45, 1, 0.45));
  const strawG = merge([new THREE.PlaneGeometry(1, 0.4).rotateX(-Math.PI / 2).rotateX(0.0), new THREE.PlaneGeometry(1, 0.4).rotateX(-Math.PI / 2).rotateZ(0.5).translate(0, 0.012, 0)]);
  add(instanced(strawG, L({ map: strawT, alphaTest: 0.4, side: THREE.DoubleSide }), [...straw, ...hardStraw, ...trailStraw]));
  const glassM = []; [2, 6].forEach((ci) => { if (!clusters[ci]) return; const [cx, cz] = clusters[ci]; for (let i = 0; i < 4; i++) { const z = cz + rr(-0.1, 0.1); glassM.push(M4(cx + rr(-0.3, 0.3), groundY(z) + 0.006, z, -Math.PI / 2 + rr(-0.2, 0.2), 0, rr(0, 6), 0.025, 0.025, 1)); } });
  add(instanced(new THREE.CircleGeometry(1, 3), new THREE.MeshLambertMaterial({ color: 0x8aa0a0, emissive: 0x1a2428, side: THREE.DoubleSide }), glassM));
  const paperT = tex(64, 64, (g, w, h) => { g.fillStyle = '#8a8270'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a2418'; for (let y = 6; y < h; y += 5) g.fillRect(6, y, w - 12 - (y % 3) * 9, 1.5); });
  const crumple = new THREE.PlaneGeometry(1, 1, 4, 4).rotateX(-Math.PI / 2); { const pp = crumple.attributes.position; for (let i = 0; i < pp.count; i++) pp.setY(i, (rnd() - 0.5) * 0.08); crumple.computeVertexNormals(); }
  const paper = []; each((cx, cz, ci) => { const n = 1 + (ci % 2); for (let i = 0; i < n; i++) { const z = cz + rr(-0.12, 0.12); paper.push(M4(cx + rr(-0.5, 0.5), groundY(z) + 0.012, z, 0, rr(0, 6), 0, 0.16, 1, 0.12)); } });
  add(instanced(crumple, L({ map: paperT, side: THREE.DoubleSide }), [...paper, ...hardPaper], [...paper.map(() => new THREE.Color(1, 1, 1)), ...hardPaper.map(() => new THREE.Color(1, 1, 1))]));

  // ---- lamp reflection streaks stay; real puddles live in puddles.js. A few small non-reflective ones sit on the pavement ----
  const blob = () => tex(128, 64, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    [[64, 32, 54, 20, 0], [38, 34, 30, 14, 0.3], [92, 30, 32, 15, -0.25]].forEach(([x, y, rx, ry, a]) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 7); g.fill(); g.restore(); });
    g.filter = 'blur(2px)'; g.drawImage(g.canvas, 0, 0); g.filter = 'none';
  });
  const pm = new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: 0.05, metalness: 0.0, transparent: true, opacity: 0.7, alphaMap: blob(), depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const pud = [[-15, -1.0, 0.5, 0.14], [-9.4, -0.95, 0.7, 0.16], [-1.6, -1.0, 0.55, 0.14], [5.6, -0.98, 0.6, 0.15], [13.0, -0.9, 0.8, 0.2], [14.6, -0.85, 0.5, 0.15], [20, -1.0, 0.6, 0.14], [-6.5, -3.72, 0.6, 0.15], [4, -3.7, 0.7, 0.16], [15, -3.74, 0.5, 0.14]];
  const pmats = pud.map(([x, z, sx, sz], i) => M4(x, groundY(z) + 0.004, z, 0, (i % 2) * Math.PI, 0, sx, 1, sz));
  const pg = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const streak = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x6a5030, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); streak.position.set(2.9, roadY(-3.15) + 0.01, -3.15); add(streak);
  // pavement puddles are now placed by puddles.js (drip lines, downpipes)

  // ---- torn, layered bills (one 1024x360 atlas, 4 cells, one material, one mesh) ----
  const drawBill = (g, seed) => {
    const w = 256, h = 360, papers = ['#d6ccb0', '#c9bd9c', '#b9ae8e', '#dcd2b8'];
    for (let l = 0; l < 3; l++) {
      const x0 = rnd() * 30, y0 = rnd() * 40 + l * 30, x1 = w - rnd() * 30, y1 = h - rnd() * 40 - (2 - l) * 20; g.fillStyle = papers[(seed + l) % 4]; g.beginPath(); g.moveTo(x0, y0);
      for (let x = x0; x < x1; x += 14) g.lineTo(x, y0 + rnd() * 8); for (let y = y0; y < y1; y += 14) g.lineTo(x1 - rnd() * 8, y); for (let x = x1; x > x0; x -= 14) g.lineTo(x, y1 - rnd() * 8); for (let y = y1; y > y0; y -= 14) g.lineTo(x0 + rnd() * 8, y); g.closePath(); g.fill();
      g.fillStyle = 'rgba(20,14,8,.8)'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const cx = (x0 + x1) / 2, pw = x1 - x0;
      if (l === 2) { const word = ['Wanted', 'Notice', 'Reward'][seed % 3]; fitFont(g, word, FONT.frak, 52, pw - 56); g.fillText(word, cx, y0 + 62); fitFont(g, 'BY ORDER OF THE MAGISTRATES', FONT.fell, 14, pw - 44); g.fillText('BY ORDER OF THE MAGISTRATES', cx, y0 + 82); }
      for (let y = y0 + (l === 2 ? 98 : 56); y < y1 - 20; y += 16) g.fillRect(x0 + 24, y, (x1 - x0) - 48 - rnd() * 60, 5);
    }
    g.fillStyle = 'rgba(60,40,20,.25)'; for (let i = 0; i < 6; i++) g.fillRect(rnd() * w, 0, 6 + rnd() * 10, h);
    const mud = g.createLinearGradient(0, h - 120, 0, h); mud.addColorStop(0, 'rgba(46,32,18,0)'); mud.addColorStop(0.5, 'rgba(46,32,18,.45)'); mud.addColorStop(1, 'rgba(38,26,14,.85)'); g.fillStyle = mud; g.fillRect(0, h - 120, w, 120);
    g.fillStyle = 'rgba(40,28,16,.7)'; for (let i = 0; i < 22; i++) { g.beginPath(); g.arc(rnd() * w, h - 10 - rnd() * 90, 1.5 + rnd() * 4, 0, 7); g.fill(); }
    const gr = g.createLinearGradient(w - 50, h - 50, w, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = gr; g.fillRect(w - 50, h - 50, 50, 50);
  };
  const billAtlas = tex(1024, 360, (g) => { for (let c = 0; c < 4; c++) { g.save(); g.translate(c * 256, 0); g.beginPath(); g.rect(0, 0, 256, 360); g.clip(); drawBill(g, c); g.restore(); } });
  // [x, y, z, cell, facing(+1 = faces +z far wall, -1 = faces -z our facades)]
  const bills = [[-19.9, 1.5, -4.58, 0, 1], [-18.7, 1.7, -4.58, 1, 1], [-17.6, 1.45, -4.58, 2, 1], [11.9, 1.7, -4.27, 1, 1], [26.0, 1.6, -4.27, 2, 1], [-0.5, 1.5, -0.428, 3, -1]];
  for (const i of [-3, -1, 3, 5]) bills.push([i * 5.5 + 5.05, 1.5, -0.428, (i + 9) % 4, -1], [i * 5.5 + 1.75, 1.35, -0.428, (i + 6) % 4, -1]);   // beside each police notice (x0 + 2.2)
  // C5: low bills (0.35-0.9 m), torn and mud-splashed, on the stallrisers: [x, y, z, cell, facing, scale]
  [[9.9, 0.52, -4.27, 1, 1], [13.0, 0.62, -4.27, 3, 1], [24.4, 0.5, -4.27, 0, 1], [27.0, 0.7, -4.27, 2, 1], [-19.0, 0.58, -4.58, 3, 1], [-16.9, 0.48, -4.58, 0, 1], [-7.4, 0.55, -0.428, 2, -1], [18.3, 0.6, -0.428, 1, -1]]
    .forEach(([x, y, z, k, f]) => bills.push([x, y, z, k, f, 0.6]));
  const billGeos = bills.map(([x, y, z, k, f, sc = 1]) => {
    const g = new THREE.PlaneGeometry((0.5 + (k % 3) * 0.05) * sc, 0.7 * sc), uv = g.attributes.uv; for (let v = 0; v < uv.count; v++) uv.setX(v, (k + uv.getX(v)) / 4);
    if (f < 0) g.rotateY(Math.PI); g.rotateZ(rr(-0.05, 0.05)); g.translate(x, y, z + 0.005 * f); return g.toNonIndexed();
  });
  add(new THREE.Mesh(mergeGeometries(billGeos), L({ map: billAtlas, alphaTest: 0.4, side: THREE.DoubleSide })));
}
