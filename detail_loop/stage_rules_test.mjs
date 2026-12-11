// Test R: src/stage/market.json + src/stagerules.js reproduce the legacy market-ruin constants (pure node, no browser). `npm run stage:test`
import fs from 'node:fs';
import { deriveMarket, deriveArea, colliderOf, R } from '../src/stagerules.js';
const J = JSON.parse(fs.readFileSync(new URL('../src/stage/market.json', import.meta.url)));
const M = deriveMarket(J);
let fails = 0; const T = 1e-6;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
const near = (a, b, m) => ok(Math.abs(a - b) < T, `${m}: ${a} != ${b}`);
const S = (x0, z0, x1, z1, y1) => ({ x0, x1, z0, z1, y0: 0, y1 });
// legacy world solids (src/stage.js at 8b12974): perimeter props + clusters
const legacyProps = [S(-67.2, -79.3, -64.8, -77.8, 1.2), S(-61.2, -79.5, -58.8, -78.0, 1.2), S(-71, -67.2, -69.4, -64.8, 1.2), S(-54.4, -79.3, -52.0, -77.9, 1.2), S(-44.2, -79.4, -41.8, -78.0, 1.2), S(-71.1, -61.2, -69.5, -58.8, 1.2), S(-37.0, -67.2, -35.4, -64.8, 1.2),
  S(-69, -58.2, -66.2, -55.8, 1), S(-63.6, -62.6, -61.4, -60.4, 1), S(-58.2, -53.0, -57.6, -52.4, 0.5), S(-52.4, -67.4, -51.6, -66.6, 1), S(-46.5, -71, -44.7, -70.2, 0.8), S(-62.1, -70.1, -61.9, -69.9, 4.5), S(-45.9, -64.5, -45.7, -64.3, 4.5),
  S(-70.9, -73.7, -69.6, -71.9, 1.2), S(-37.4, -58.0, -35.4, -55.8, 1.2), S(-70.3, -78.2, -68.4, -76.4, 1), S(-58, -72.6, -56, -70.8, 1), S(-47.2, -79.2, -45.0, -77.8, 1)];
const CZ0 = -54.8, CZ1 = -54.0;
const legacyCovers = [['k1', 'stall', -38.0, -35.6, 1.05], ['k2', 'crates', -39.6, -38.0, 1.1], ['k3', 'stall', -42.0, -39.6, 1.05], ['k4', 'cart', -43.6, -42.0, 1.2], ['k5', 'stall', -46.0, -43.6, 1.05], ['k6', 'stall', -49.4, -47.0, 1.05],
  ['k7', 'crates', -51.0, -49.4, 1.1], ['k8', 'stall', -53.4, -51.0, 1.05], ['k9', 'crates', -55.0, -53.4, 1.1], ['k10', 'stall', -57.4, -55.0, 1.05]];
const legacyBldg = [S(-90, -97, -34.5, -81, 30), S(-90, -81, -72, -52, 30), S(-90, -52, -57, -50, 30), S(-53, -52, -34.5, -50, 30)];
const frames = { 'bldg.N': [-72, -81, 0, 1, 36], 'bldg.W': [-72, -52, 1, 0, 29], 'bldg.S1': [-57, -52, 0, -1, 15], 'bldg.S2': [-34.5, -52, 0, -1, 18.5] };
const sameBox = (a, b, m) => { for (const k of ['x0', 'x1', 'z0', 'z1', 'y1']) near(a[k], b[k], m + '.' + k); };
const findBox = (list, b) => list.find(k => ['x0', 'x1', 'z0', 'z1', 'y1'].every(q => Math.abs(k[q] - b[q]) < T));

// all prop colliders (19 perimeter + 10 cover line = 29)
const nonCover = M.props.filter(p => !p.cover), cover = M.props.filter(p => p.cover);
ok(nonCover.map(colliderOf).filter(Boolean).length === legacyProps.length, 'perimeter collider count');
legacyProps.forEach((b, i) => ok(findBox(M.propColliders, b), 'prop collider ' + i + ' ' + JSON.stringify(b)));
ok(M.propColliders.length === 29, 'collider total ' + M.propColliders.length);
ok(cover.length === 10, 'cover props');
legacyCovers.forEach(([id, kind, x0, x1, h], i) => { const c = M.covers.find(v => v.id === id); ok(c, 'cover ' + id); if (!c) return; ok(c.kind === kind, 'kind ' + id); near(c.x0, x0, id + '.x0'); near(c.x1, x1, id + '.x1'); near(c.z0, CZ0, id + '.z0'); near(c.z1, CZ1, id + '.z1'); near(c.h, h, id + '.h'); ok(c.full === false, 'full'); });
ok(M.covers.length === 10, 'covers length');
['k1', 'k2', 'k3', 'k4', 'k5', 'k6', 'k7', 'k8', 'k9', 'k10'].forEach((id, i) => ok(M.covers[i] && M.covers[i].id === id || M.covers.some(c => c.id === id), 'cover order ' + id));
// buildings
legacyBldg.forEach((b, i) => sameBox(M.buildings.find(x => x.collider.x0 === b.x0 && x.collider.z0 === b.z0).collider, b, 'bldg' + i));
for (const [id, [ox, oz, nx, nz, len]] of Object.entries(frames)) { const b = M.buildings.find(x => x.id === id); ok(b, id); near(b.ox, ox, id + '.ox'); near(b.oz, oz, id + '.oz'); near(b.nx, nx, id + '.nx'); near(b.nz, nz, id + '.nz'); near(b.len, len, id + '.len'); }
// lamps
[[-38.2, -66.5], [-67, -75], [-52.6, -53.4], [-60, -68]].forEach(([x, z], i) => { const k = M.lampColliders[i]; sameBox(k, S(x - 0.12, z - 0.12, x + 0.12, z + 0.12, 3), 'lamp' + i); });
ok(M.lamps.length === 4 && M.lamps[3].p.lit === false, 'lamps');
// NPC + tutorial
near(M.TUT_START.x, -30, 'ts.x'); near(M.TUT_START.z, -79, 'ts.z'); ok(Math.abs(M.TUT_START.yaw - 3 * Math.PI / 4) < 1e-9, 'tut yaw');
ok(JSON.stringify(M.DRUNK_WANDER.pts) === JSON.stringify([[-57, -66], [-49, -66], [-49, -61], [-57, -61]]), 'wander pts'); near(M.DRUNK_WANDER.speed, 0.9, 'speed'); near(M.DRUNK_WANDER.pause, 2.4, 'pause');
near(M.DRUNK_POST.x, -53, 'post.x'); near(M.DRUNK_POST.z, -65, 'post.z'); ok(Math.abs(M.DRUNK_POST.h - Math.PI) < 1e-9, 'post.h');
near(M.BARROW.x, -40, 'barrow.x'); near(M.BARROW.z, -72, 'barrow.z'); near(M.BARROW.hx, 0.75, 'hx'); near(M.BARROW.hz, 0.5, 'hz'); near(M.BARROW.h, 1.2, 'h'); sameBox(M.BARROW.box, S(-40.75, -72.5, -39.25, -71.5, 1.2), 'barrow box');
near(M.BARREL.x, -56, 'barrel.x'); near(M.BARREL.z, -30.5, 'barrel.z'); near(M.BARREL.r, 0.52, 'barrel.r'); near(M.BARREL.h, 1.5, 'barrel.h');
// snow ring (8) and stall lanterns (9)
const ring = [[-66, -78.6], [-60, -78.8], [-70.2, -66], [-53.2, -78.7], [-43, -78.8], [-70.3, -60], [-36.2, -66], [-62.5, -61.5]];
ok(M.snowRing.length === 8, 'snowRing 8'); ring.forEach(([x, z]) => ok(M.snowRing.some(q => Math.abs(q[0] - x) < T && Math.abs(q[1] - z) < T), 'ring ' + x));
const lan = []; M.props.filter(p => p.type === 'stall' && p.p.lanterns).forEach(p => p.p.lanterns.forEach(lx => { const ry = R(p.ry || 0); lan.push([p.x + lx * Math.cos(ry) + 0.55 * Math.sin(ry), p.z - lx * Math.sin(ry) + 0.55 * Math.cos(ry)]); }));
ok(lan.length === 9, 'lanterns ' + lan.length);
const legacyLan = []; [[-53.2, -78.7, 0], [-43, -78.8, 0], [-70.3, -60, Math.PI / 2]].forEach(([x, z, ry]) => [-0.75, 0.75].forEach(lx => legacyLan.push([x + lx * Math.cos(ry) + 0.55 * Math.sin(ry), z - lx * Math.sin(ry) + 0.55 * Math.cos(ry)])));
[[-60, -78.8, 0], [-66, -78.6, 0], [-70.2, -66, Math.PI / 2]].forEach(([x, z, ry]) => legacyLan.push([x + 0.5 * Math.cos(ry) + 0.55 * Math.sin(ry), z - 0.5 * Math.sin(ry) + 0.55 * Math.cos(ry)]));
legacyLan.forEach(([x, z], i) => ok(lan.some(q => Math.abs(q[0] - x) < 1e-4 && Math.abs(q[1] - z) < 1e-4), 'lantern ' + i));
// strings: 4 festoons + 5 lantern strings
ok(M.strings.filter(s => s.type === 'festoon').length === 4 && M.strings.filter(s => s.type === 'lanternString').length === 5, 'strings');
// ---- lane (v2): legacy literals of src/clutter.js, exterior.js, lane.js at origin/main a235824
{
  const RULES = JSON.parse(fs.readFileSync(new URL('../src/stage/rules.json', import.meta.url)));
  const LJ = JSON.parse(fs.readFileSync(new URL('../src/stage/lane.json', import.meta.url)));
  const L = deriveArea(LJ, RULES.lane), by = t => L.byType(t);
  ok(L.propColliders.length === 0 && L.covers.length === 0, 'lane: the 17 legacy props have no collider and no cover (wall band)');
  const barrels = [[-12.1, -4.0], [-11.45, -3.97], [-11.8, -4.05, 1], [0.6, -4.0], [1.25, -3.98], [10.4, -4.0], [24.6, -4.0], [-0.1, -0.3], [19.5, -4.0]];
  ok(by('lbarrel').length === 9, 'lane: 9 barrels'); barrels.forEach(([x, z, t], i) => { const b = by('lbarrel')[i]; near(b.x, x, 'barrel x'); near(b.z, z, 'barrel z'); ok(!!(b.p && b.p.tilt) === !!t, 'barrel tilt ' + i); });
  const crates = [[-14.6, -4.0, 0], [-14.55, -4.0, 0.4, 1], [-14.2, -4.05, 0.1], [19.9, -4.0, 0.2], [26.0, -4.0, -0.15], [26.0, -4.02, 0.3, 1], [6.5, -3.95, 0.5]];
  ok(by('lcrate').length === 7, 'lane: 7 crates'); crates.forEach(([x, z, r, up], i) => { const c = by('lcrate')[i]; near(c.x, x, 'crate x'); near(c.z, z, 'crate z'); ok(Math.abs(c.ry * Math.PI / 180 - r) < 1e-5, 'crate ry ' + i); ok(!!(c.p && c.p.up) === !!up, 'crate up ' + i); });
  const hc = by('handcart')[0]; near(hc.x, 12, 'cart x'); near(hc.z, -4.05, 'cart z'); ok(Math.abs(hc.ry * Math.PI / 180 - 0.35) < 1e-5, 'cart ry');
  const lan = [[-13.5, -1, 1], [-6, 1, 0], [2.9, -1, 1], [8.2, 1, 1], [17.5, -1, 0], [21.5, 1, 1], [26.2, -1, 1]];
  ok(by('lantern').length === 7, 'lane: 7 lanterns'); lan.forEach(([x, side, lit], i) => { const l = by('lantern')[i]; near(l.x, x, 'lantern x'); ok(l.p.side === side, 'lantern side ' + i); ok((l.p.lit !== false) === !!lit, 'lantern lit ' + i); });
  ok(by('lantern').filter(l => l.p.lit !== false).length === 5, 'lane: 5 lit lanterns');
  const lit = by('litterLane'), k = t => lit.filter(q => (q.p.kind || 'cluster') === t);
  ok(k('cluster').length === 18 && k('hard').length === 10 && k('heap').length === 1 && k('trail').length === 4, 'lane: litter counts 18/10/1/4');
  ok(k('cluster').filter(q => q.p.jit).length === 11, 'lane: 11 jittered clusters (the xs row)');
  near(k('heap')[0].x, 13.5, 'heap x'); near(k('heap')[0].z, -1.18, 'heap z');
  [[-2.0, -12, 1], [-2.6, 20, -1], [-2.0, 1, 1], [-2.6, 9, -1]].forEach(([tz, tx, d], i) => { const t = k('trail')[i]; near(t.z, tz, 'trail z'); near(t.x, tx, 'trail x'); ok((t.p.dir || 1) === d, 'trail dir ' + i); });
  const w = L.strings.filter(q => q.type === 'washLine'); ok(w.length === 2, 'lane: 2 washing lines');
  near(w[0].a[0], 16.6, 'wash a'); near(w[1].b[0], -8.2, 'wash b'); near(w[1].p.phase, 2.1, 'wash phase');
  near(L.npc.stranger.x, 25.6, 'stranger x'); near(L.npc.stranger.z, -2.6, 'stranger z'); near(L.npc.stranger.h * Math.PI / 180, -Math.PI / 2, 'stranger h');
  ok(L.paths.passerby.pts.length === 2 && L.paths.passerby.pts[0][0] === 19.5 && L.paths.passerby.pts[0][1] === -4 && L.paths.passerby.pts[1][1] === -0.8, 'lane: passer-by path');
  near(L.anchors.stash.x, 27.9, 'stash x'); near(L.anchors.stash.z, -4.6 + 1.35, 'stash z');
  // a prop moved into the street gets its box (and one against the wall still has none)
  const moved = deriveArea({ ...LJ, props: LJ.props.map(q => q.id === 'prop.lbarrel.b08' ? { ...q, x: 2.0, z: -2.3 } : q) }, RULES.lane);
  ok(moved.propColliders.length === 1, 'lane: a barrel moved into the street gets a collider'); const mc = moved.propColliders[0]; near(mc.x0, 1.68, 'moved x0'); near(mc.z1, -1.98, 'moved z1'); near(mc.y1, 0.8, 'moved h');
}
console.log(fails ? `stage_rules_test: ${fails} FAIL` : 'stage_rules_test: all PASS');
process.exit(fails ? 1 : 0);
