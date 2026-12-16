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
const frames = { 'fac.market.1.n': [-72, -81, 0, 1, 36], 'fac.market.4.w': [-72, -52, 1, 0, 29], 'fac.market.2.s1': [-57, -52, 0, -1, 15], 'fac.market.3.s2': [-34.5, -52, 0, -1, 18.5] };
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
legacyBldg.forEach((b, i) => sameBox(M.structs.blocks.find(x => x.collider.x0 === b.x0 && x.collider.z0 === b.z0).collider, b, 'bldg' + i));
for (const [id, [ox, oz, nx, nz, len]] of Object.entries(frames)) { const b = M.structs.byId(id); ok(b, id); near(b.frame.ox, ox, id + '.ox'); near(b.frame.oz, oz, id + '.oz'); near(b.frame.nx, nx, id + '.nx'); near(b.frame.nz, nz, id + '.nz'); near(b.len, len, id + '.len'); }
// lamps
[[-38.2, -66.5], [-67, -75], [-52.6, -53.4], [-60, -68]].forEach(([x, z], i) => { const k = M.lampColliders[i]; sameBox(k, S(x - 0.12, z - 0.12, x + 0.12, z + 0.12, 3), 'lamp' + i); });
ok(M.lamps.length === 4 && M.lamps[3].p.lit === false, 'lamps');
// NPC + tutorial
near(M.TUT_START.x, -30, 'ts.x'); near(M.TUT_START.z, -79, 'ts.z'); ok(Math.abs(M.TUT_START.yaw - 3 * Math.PI / 4) < 1e-9, 'tut yaw');
ok(JSON.stringify(M.DRUNK_WANDER.pts) === JSON.stringify([[-57, -66], [-49, -66], [-49, -61], [-57, -61]]), 'wander pts'); near(M.DRUNK_WANDER.speed, 0.9, 'speed'); near(M.DRUNK_WANDER.pause, 2.4, 'pause');
near(M.DRUNK_POST.x, -53, 'post.x'); near(M.DRUNK_POST.z, -65, 'post.z'); ok(Math.abs(M.DRUNK_POST.h - Math.PI) < 1e-9, 'post.h');
near(M.BARROW.x, -40, 'barrow.x'); near(M.BARROW.z, -72, 'barrow.z'); near(M.BARROW.hx, 0.75, 'hx'); near(M.BARROW.hz, 0.5, 'hz'); near(M.BARROW.h, 1.2, 'h'); sameBox(M.BARROW.box, S(-40.75, -72.5, -39.25, -71.5, 1.2), 'barrow box');
ok(M.BARREL === undefined && !J.tutorial.barrel, 'tut.barrel left market.json (it lives in alley.json)');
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
// ---- alley (v2): legacy literals of src/stage.js alleyN / alleyS and src/tutorial.js at origin/main d8f0ea9
{
  const AJ = JSON.parse(fs.readFileSync(new URL('../src/stage/alley.json', import.meta.url))), A = deriveArea(AJ, {});
  const solids = [S(-57, -48.2, -55.9, -46.0, 1), S(-53.95, -41.65, -53, -40.0, 1.2), S(-57, -37.3, -55.9, -35.4, 1), S(-57, -26.2, -55.9, -24.0, 1), S(-53.95, -22.0, -53, -19.2, 1.2), S(-45.1, -13, -43.1, -12.0, 1), S(-39.0, -10.2, -37.4, -9.0, 1)];
  ok(A.propColliders.length === 7 && A.covers.length === 0, 'alley: 7 cluster colliders, no cover');
  solids.forEach((b, i) => { const k = findBox(A.propColliders, b); ok(k, 'alley collider ' + i); });
  const ids = A.props.filter(q => q.type === 'cluster').map(q => q.id); ok(ids.join() === 'prop.cluster.a01,prop.cluster.a02,prop.cluster.a03,prop.cluster.a04,prop.cluster.a05,prop.cluster.a06,prop.cluster.a07', 'alley: clusters a01..a07');
  const parts = A.props.filter(q => q.type === 'cluster').map(q => q.parts.map(r => r.type).join('+')); ok(parts.join() === 'barrel+barrel,crate+crate+crate,barrel+sack,barrel+crate,crate+barrel+crate,barrel+barrel,crate+sack', 'alley: parts ' + parts.join());
  ok(A.props.filter(q => q.type === 'litter').length === 4 && A.strings.filter(q => q.type === 'laundry').length === 7 && A.lamps.length === 4, 'alley: 4 litter, 7 laundry lines, 4 lamps');
  ok(A.inChunk(A.props, 'alleyN').length === 5 && A.inChunk(A.props, 'alleyS').length === 6 && A.inChunk(A.lamps, 'alleyN').length === 1 && A.inChunk(A.strings, 'alleyN').length === 3, 'alley: chunk split N 5 props / 3 laundry / 1 lamp');
  [[-53.55, -43, 5.5], [-56.5, -19.5, 5.5], [-45, -12.6, 6], [-36.3, -9.6, 6]].forEach(([x, z, pool], i) => { const l = A.lamps[i]; near(l.x, x, 'lamp x'); near(l.z, z, 'lamp z'); near(l.p.pool, pool, 'lamp pool'); near(l.p.h, 3, 'lamp h'); });
  const li = A.props.filter(q => q.type === 'litter').map(q => [q.x, q.z, q.p.r || 3, q.p.n || 12, q.p.seed || 1].join()); ok(li.join('|') === '-55,-42,2.2,22,4|-55,-34,2,16,5|-55,-22,2.2,22,6|-45,-11,3,14,7', 'alley: litter ' + li.join('|'));
  const lw = A.strings.map(q => [q.a[0], q.a[2], q.b[0], q.b[2], q.a[1], (q.p && q.p.seed) || 1].join()); ok(lw.join('|') === '-56.96,-45,-53.04,-45.3,4.7,1|-56.96,-38.3,-53.04,-37.9,5.4,2|-56.96,-33.7,-53.04,-33.3,4.9,6|-56.96,-28.5,-53.04,-28.2,4.7,3|-56.96,-17,-53.04,-16.8,4.4,4|-48,-12.96,-48.2,-9.04,4.6,5|-41,-12.96,-41.2,-9.04,5.2,7', 'alley: laundry ' + lw.join('|'));
  const b = A.tutorial.barrel; near(b.x, -56, 'barrel.x'); near(b.z, -30.5, 'barrel.z'); near(b.r, 0.52, 'barrel.r'); near(b.h, 1.5, 'barrel.h');
  near(A.npc.tutSpot2.x, -55, 'spot2.x'); near(A.npc.tutSpot2.z, -50.4, 'spot2.z'); near(R(A.npc.tutSpot2.yaw), Math.PI, 'spot2.yaw'); near(A.npc.tutSpot3.x, -33.4, 'spot3.x'); near(A.npc.tutSpot3.z, -11, 'spot3.z');
  ok(JSON.stringify(A.paths.constable.pts) === JSON.stringify([[-55, -14.2], [-55, -46], [-55, -11], [-37.5, -11]]), 'alley: constable pts'); ok(Object.keys(A.paths.constable.p || {}).length === 0, 'alley: constable params are the defaults (scan0 2.2, scanN 2.6, vN 2, v 2.6, sway .15)');
  // a cluster moved 2 m south (the round trip) moves its collider
  const mv = deriveArea({ ...AJ, props: AJ.props.map(q => q.id === 'prop.cluster.a02' ? { ...q, z: q.z + 2 } : q) }, {}); ok(findBox(mv.propColliders, S(-53.95, -39.65, -53, -38.0, 1.2)) && !findBox(mv.propColliders, solids[1]), 'alley: moving a02 +2 m moves its collider');
}
// ---- road (v2): legacy literals of src/stage.js road1 / road2 / road3 at origin/main 6b2df44
{
  const RJ = JSON.parse(fs.readFileSync(new URL('../src/stage/road.json', import.meta.url))), A = deriveArea(RJ, {});
  const solids = [S(-33.8, -57.4, -32.8, -55.0, 0.9), S(-23.8, -52.4, -22.7, -50.8, 1), S(-33.2, -13.5, -33.0, -13.3, 3), S(-34.1, -7.9, -33.3, -6.9, 1.7), S(-22.8, -22.5, -21.7, -20.8, 1),
    S(-27.9, 13.0, -25.5, 18.2, 1.8), S(-27.9, 7.4, -25.5, 12.6, 1.8), S(-25.5, 13.3, -25.1, 13.7, 1), S(-25.4, 8.5, -25.2, 8.7, 3), S(-28.1, 21.9, -25.9, 22.9, 0.9)];
  ok(A.propColliders.length === 10 && A.covers.length === 0, 'road: 10 prop colliders, no cover');
  solids.forEach((b, i) => ok(findBox(A.propColliders, b), 'road collider ' + i));
  ok(A.lamps.length === 9 && A.lamps.filter(l => !l.p || l.p.lit !== false).length === 8, 'road: 9 lamps, 8 lit');
  ok(A.inChunk(A.props, 'road1').length === 2 && A.inChunk(A.props, 'road2').length === 3 && A.inChunk(A.props, 'road3').length === 6 && A.inChunk(A.lamps, 'road1').length === 2 && A.inChunk(A.lamps, 'road2').length === 3 && A.inChunk(A.lamps, 'road3').length === 4, 'road: chunk split (the pillar box is road2)');
  near(A.anchors.dray.z, -49.6, 'dray z'); const mv = deriveArea({ ...RJ, props: RJ.props.map(q => q.id === 'prop.trough.r01' ? { ...q, x: q.x + 2 } : q) }, {});
  ok(findBox(mv.propColliders, S(-31.8, -57.4, -30.8, -55.0, 0.9)) && !findBox(mv.propColliders, solids[0]), 'road: moving the trough +2 m in x moves its collider');
}
// ---- station (v2): legacy literals of src/stage.js `stn` chunk at origin/main cba2f75
{
  const SJ = JSON.parse(fs.readFileSync(new URL('../src/stage/station.json', import.meta.url))), A = deriveArea(SJ, {});
  const solids = [S(-23.8, -80.8, -21.4, -79.8, 1.1), S(-35.4, -80.5, -33.5, -79.9, 0.8), S(-25.3, -80.3, -22.6, -78.5, 2)];
  ok(A.propColliders.length === 3 && A.covers.length === 0, 'station: 3 prop colliders (bench, churns, luggage), no cover, none for the cart');
  solids.forEach((b, i) => ok(findBox(A.propColliders, b), 'station collider ' + i));
  ok(A.byType('cart').length === 1 && A.byType('cart')[0]._col === null, 'station: the cart has no collider (col: false)');
  ok(A.lamps.length === 3 && A.lamps.map(l => l.p.light).join() === 'pulse,steady,flicker', 'station: lamps stn.01..03 pulse, steady, flicker');
  const mv = deriveArea({ ...SJ, props: SJ.props.map(q => q.id === 'prop.bench.s01' ? { ...q, z: q.z + 3 } : q) }, {});
  ok(findBox(mv.propColliders, S(-23.8, -77.8, -21.4, -76.8, 1.1)) && !findBox(mv.propColliders, solids[0]), 'station: moving the bench +3 m in z moves its collider');
  const cn = deriveArea({ ...SJ, props: SJ.props.map(q => q.id === 'prop.churns.s01' ? { ...q, p: { n: 5 } } : q) }, {});
  ok(findBox(cn.propColliders, S(-35.4, -80.5, -32.5, -79.9, 0.8)), 'station: 5 churns widen the collider');
}
// ---- decals (phase 1): the poses equal the legacy world positions of main 6ed816f, a decal follows its wall, the enums are the atlases
{
  const { decalPose, decalPoseOn, checkDecal, faceOf, facePt } = await import('../src/structrules.js');
  const FS = {}; const D = (n) => { const d = deriveArea(JSON.parse(fs.readFileSync(new URL(`../src/stage/${n}.json`, import.meta.url))), {}); Object.assign(FS, d.structs.faces); return d.decals; };
  const st = D('station'), al = D('alley'), rd = D('road'), ln = D('lane');
  ok(st.list.length === 3 && al.list.length === 2 && rd.list.length === 2 && ln.list.length === 37, 'decal counts 3 / 2 / 2 / 37');
  const at = (A, id) => A.list.find(d => d.id === id);
  // legacy: stage.js 132 signAt(F, 6, ...) d 0.12 on Frame(-36, -81, 0, 1): x -30, z -80.88; lamp (lx, 3.1, lz) = FB1.pt(0.5, 0.55) = (-52.5, -12.45)
  const P1 = at(st, 'dcl.station.sign').pose; near(P1.x, -30, 'sign.x'); near(P1.z, -80.88, 'sign.z'); near(P1.y, 4.2, 'sign.v');
  const L2 = at(al, 'dcl.alley.bend'), [lx, lz] = facePt(faceOf(L2.host, FS), L2.u, 0.55); near(lx, -52.5, 'lamp.x'); near(lz, -12.45, 'lamp.z'); near(L2.v + 0.1, 3.1, 'lamp light y');   // the light point sits 0.55 m off the wall
  const P3 = at(rd, 'dcl.road.plate9').pose; near(P3.x, -34.5 + 0.12, 'plate9.x'); near(P3.z, 13.5 - 10.7, 'plate9.z'); near(P3.ry, Math.PI / 2, 'plate9 facing');
  const P4 = at(ln, 'dcl.lane.plate28').pose; near(P4.x, 5.5, 'plate28.x'); near(P4.z, -0.345, 'plate28.z'); near(P4.y, 2.45, 'plate28.y'); near(Math.abs(P4.ry), Math.PI, 'plate28 faces -z');
  const n8 = at(ln, 'dcl.lane.n08').pose; near(n8.x, -3 * 5.5 + 2.2, 'terrace notice x'); near(n8.z, -0.426, 'terrace notice z');
  const nA = at(ln, 'dcl.lane.n06').pose, nB = at(ln, 'dcl.lane.n07').pose; near(nA.x, -19.2, 'arch notice n x'); near(nA.z, -4.588, 'arch notice n z'); near(nB.x, -18, 'arch notice s x'); near(nB.z, -0.012, 'arch notice s z');
  ok(ln.byType('billTorn').length === 22 && ln.byType('notice').length === 11 && ln.byType('bill').length === 3, 'lane: 22 torn bills, 11 notices, 3 bills');
  const first = ln.byType('billTorn')[0].pose; near(first.x, -19.9 + 0, 'tb01.x'); near(first.z, -4.575, 'tb01.z (z + 0.005)'); near(ln.byType('billTorn')[5].pose.z, -0.433, 'tb06.z (terrace, facing -z)');
  ok(ln.byType('billTorn').map(d => d.id).join() === Array.from({ length: 22 }, (_, i) => 'dcl.lane.tb' + String(i + 1).padStart(2, '0')).join(), 'torn bills stay in the legacy order (their tilt is drawn in that order)');
  // follows the wall: the same decal on a face shifted by (+3, -2) is shifted by (+3, -2); turned a quarter, it stays on the face
  const s = at(st, 'dcl.station.sign'), f0 = faceOf(s.host, FS), f1 = { ...f0, ox: f0.ox + 3, oz: f0.oz - 2 };
  near(decalPoseOn(f1, s).x - decalPoseOn(f0, s).x, 3, 'follows the wall in x'); near(decalPoseOn(f1, s).z - decalPoseOn(f0, s).z, -2, 'follows the wall in z');
  const r90 = { ...f0, nx: 1, nz: 0 }; near(decalPoseOn(r90, s).x, f0.ox + 0.12, 'quarter turn: the offset runs along the new normal'); near(decalPoseOn(r90, s).z, f0.oz - 6, 'quarter turn: u runs along the new wall');
  // enums are the atlases only
  const bad = (it, area) => { try { checkDecal(it, area, FS); return false; } catch (e) { return true; } };
  ok(bad({ ...s, p: { ...s.p, idx: 16 } }) && !bad(s), 'sign idx 0..15 (the 16 SIGNS cells)'); ok(bad({ ...at(al, 'dcl.alley.plate'), p: { ...at(al, 'dcl.alley.plate').p, row: 10 } }), 'plate row 0..9 (the fascia atlas)');
  ok(bad({ ...at(rd, 'dcl.road.plate9'), p: { text: 'No. 11' } }), 'number plate text is an enum'); ok(bad({ ...s, host: 'face.nowhere' }), 'unknown host'); ok(bad({ ...s, type: 'graffiti' }), 'unknown type');
  ok(bad({ ...ln.list[0], host: 'fac.station.1.stn' }, 'lane') && !bad(ln.list[0], 'lane'), 'a host of another area is refused'); ok(bad({ ...at(ln, 'dcl.lane.tb01'), p: { cell: 4 } }), 'torn bill cell 0..3');
}
// ---- ground (phase 2): the data equals the legacy literals of main 44313af (stage.js roadStrip / market ground / alley planes, exterior.js street, puddles.js, clutter.js), the derived options equal the old ones
{
  const { checkGround, deriveGround, breakupOptions, keepOutOf, driftStep, withExtent } = await import('../src/structrules.js');
  const Gd = (n) => deriveArea(JSON.parse(fs.readFileSync(new URL(`../src/stage/${n}.json`, import.meta.url))), {}).ground;
  const st = Gd('station'), mk = Gd('market'), al = Gd('alley'), rd = Gd('road'), ln = Gd('lane');
  ok(st.list.length === 1 && mk.list.length === 15 && al.list.length === 6 && rd.list.length === 3 && ln.list.length === 40, 'ground counts 1 / 15 / 6 / 3 / 40');
  // the four road strips: z ranges abut from the station to the end wall; x is the road; the litter seed is the legacy z0
  const strips = [...st.byType('roadStrip'), ...rd.byType('roadStrip')].map(g => [g.z0, g.z1, g.x0, g.x1, g.p.litterSeed, g.p.ruts.join()]);
  ok(JSON.stringify(strips) === JSON.stringify([[-81, -57, -34.5, -21.3, -81, '-30.5,-27.6'], [-57, -33, -34.5, -21.3, -57, '-30.5,-27.6'], [-33, -9, -34.5, -21.3, -33, '-30.5,-27.6'], [-9, 25, -34.5, -21.3, -9, '-30.5,-27.6']]), 'road strips = the legacy roadStrip calls');
  ok(rd.byType('roadStrip').map(g => g.chunk).join() === 'road1,road2,road3', 'road strip chunks');
  // market: the legacy keep-out (stage.js KEEP), walls, drift positions, pool box, aprons and patches
  const bk = mk.byType('breakup')[0], o = breakupOptions(bk, mk.byType('rut'), mk.byType('trail'), []);
  const KEEP = (x, z) => z > -56.5 || x > -35.2; let same = true; for (let x = -75; x < -30; x += 0.37) for (let z = -85; z < -50; z += 0.41) if (KEEP(x, z) !== o.keepOut(x, z)) same = false;
  ok(same && KEEP(-40, -56.4) === keepOutOf(mk.byType('clutterField')[0])(-40, -56.4), 'keepOut derived from the box = the legacy KEEP');
  ok(JSON.stringify(o.walls) === JSON.stringify([[-71.5, -81, -35, -81, 0, 1], [-72, -80, -72, -57, 1, 0]]), 'walls derived from the box = the legacy wall list');
  ok(JSON.stringify(o.ruts) === JSON.stringify([[-35, -74.5, -62, -64, 0.4], [-35, -58.5, -64, -67, 1.8]]) && JSON.stringify(o.trails) === JSON.stringify([[-35.5, -77, -50.6, -68.4], [-70, -62, -53.5, -66.2], [-45, -57.5, -66, -76]]), 'ruts and trails');
  ok(o.seed === 5 && mk.byType('clutterField')[0].p.seed === 9 && mk.byType('poolField')[0].p.seed === 21 && mk.byType('poolField')[0].p.n === 10, 'seeds 5 / 9 / 21');
  const dr = mk.byType('driftField')[0]; ok(driftStep(dr) === 5.6 && dr.x0 + 3 * driftStep(dr) === -66 + 3 * 5.6 && dr.p.n === 7 && dr.p.seed === 3 && dr.z1 - dr.z0 === 14, 'drift field: step 5.6, 7 drifts, seed 3');
  const ap = mk.byType('apron'); ok(ap.length === 3 && ap[2].p.alleyCut && ap[2].z0 === -53.2 && ap[0].p.h === 0.12, 'aprons (the south row has the alley cut)');
  ok(mk.byType('patch').map(g => [g.x0, g.z0, g.x1, g.z1].join()).join('|') === '-64,-72,-56,-68.5|-46,-62,-39,-57', 'cobble patches');
  // alley: 3 planes + 3 channels (chunk order alleyN, alleyS, alleyS)
  ok(al.byType('groundPlane').map(g => [g.chunk, g.x0, g.z0, g.x1, g.z1].join()).join('|') === 'alleyN,-57,-52,-53,-30|alleyS,-57,-30,-53,-9|alleyS,-53,-13,-34.5,-9', 'alley planes');
  ok(al.byType('channel').map(g => [g.chunk, g.x0, g.z0, g.x1, g.z1, g.p.h, g.p.hex].join()).join('|') === 'alleyN,-55.4,-52,-54.6,-30,0.012,#14110e|alleyS,-55.4,-30,-54.6,-9,0.012,#14110e|alleyS,-57,-11.4,-34.5,-10.6,0.012,#14110e', 'alley channels');
  // lane: the street, the two pavements (centres -0.475 / -4.125), 10 coal holes, 17 listed pools (14 + 3), 10 small puddles
  const strt = ln.byType('laneStreet')[0]; ok(strt.x0 === -24 && strt.x1 === 32 && strt.z0 === -3.6 && strt.z1 === -1, 'lane street x -24..32');
  ok(ln.byType('pavement').map(g => (g.z0 + g.z1) / 2).join() === '-0.475,-4.125', 'pavement band centres');
  ok(ln.byType('coalHole').length === 10 && ln.byType('coalHole')[0].x === -17 && ln.byType('coalHole')[9].z === -4.1, 'coal holes');
  ok(ln.byType('puddle').length === 17 && ln.byType('puddle')[13].x === 26.4 && ln.byType('puddle')[14].p.rx === 0.5 && ln.byType('puddle')[16].p.rot === 0.4, 'listed puddles');
  ok(ln.byType('puddleSmall').map(g => +g.p.flip).join('') === '0101010101' && ln.byType('puddleSmall')[4].p.sz === 0.2, 'small puddles flip on every second one');
  // validation: types, areas, ranges
  const bad = (it, area) => { try { checkGround(it, area); return false; } catch (e) { return true; } };
  const g0 = mk.byType('poolField')[0];
  ok(bad({ id: 'x', type: 'asphalt', x0: 0, x1: 1, z0: 0, z1: 1 }, 'market') && bad(g0, 'lane') && bad({ ...g0, p: { n: 2.5, seed: 1 } }, 'market') && bad({ ...g0, x1: g0.x0 }, 'market') && bad({ ...g0, p: { pi: 3 } }, 'market') && !bad(g0, 'market'), 'ground validation (type, area, integer n, extent, parameters)');
  ok(bad({ id: 'p', type: 'puddle', x: 1, z: 1, p: { rx: -1, rz: 1, rot: 0 } }, 'lane') && bad({ id: 'r', type: 'rut', a: [1, 2], b: [3] }, 'market') && bad({ id: 's', type: 'roadStrip', z0: 5, z1: 4 }, 'road'), 'ground validation (radii, rut points, strip z)');
  ok(withExtent({ type: 'roadStrip', z0: 0, z1: 1 }).x0 === -34.5, 'a road strip takes its x from the road');
}
// ---- phase 3: the house (src/houserules.js)
{
  const { deriveHouse, checkHouse, legacyJson, OWNED, FIXED } = await import('../src/houserules.js');
  const L = legacyJson(), H = deriveHouse(L), clone = o => JSON.parse(JSON.stringify(o));
  ok(checkHouse(L).errs.length === 0 && Object.values(H.delta).every(d => d[0] === 0 && d[1] === 0), 'house: the legacy data checks clean and every offset is zero');
  ok(Object.keys(H.hides).length === 5 && Object.keys(H.lights).length === 10 && H.spots.stocking.scale === 1.4, 'house: 5 hides, 10 lights, the stocking scale');
  const mv = clone(L); mv.furniture.find(f => f.id === 'fur.desk').x += 0.3; mv.spots.treePresent.z += 0.3;
  const M2 = deriveHouse(mv); ok(Math.abs(M2.delta['fur.desk'][0] - 0.3) < 1e-9 && M2.delta['fur.desk'][1] === 0 && Math.abs(M2.spotDelta.treePresent[1] - 0.3) < 1e-9, 'house: a moved desk / present spot gives the offsets');
  const gone = clone(L); gone.furniture = gone.furniture.filter(f => f.id !== OWNED[0]); ok(checkHouse(gone).errs.length > 0, 'house: deleting an owned piece is an error');
  const fx = clone(L); fx.furniture.find(f => f.id === FIXED[0]).x += 1; ok(checkHouse(fx).errs.length > 0, 'house: moving a fixed piece is an error');
  const yy = clone(L); yy.furniture.find(f => f.id === 'fur.desk').y = 1; ok(checkHouse(yy).errs.length > 0, 'house: changing y is an error');
  const nl = clone(L); nl.lights.pop(); ok(checkHouse(nl).errs.length > 0, 'house: fewer than 10 lights is an error');
  const nc = clone(L); nc.furniture.push({ id: 'fur.newbox', kind: 'basket', model: 'basket', front: '+z', face: '+z', fit: ['w', 0.5], x: 1, y: 0, z: 1, back: null, cast: false, col: [[-0.2, 0.2, -0.2, 0.2, 0, 0.3, 0]] }); ok(checkHouse(nc).errs.length === 0 && deriveHouse(nc).place.length === H.place.length + 1, 'house: a new piece with col is accepted');
}
console.log(fails ? `stage_rules_test: ${fails} FAIL` : 'stage_rules_test: all PASS');
process.exit(fails ? 1 : 0);
