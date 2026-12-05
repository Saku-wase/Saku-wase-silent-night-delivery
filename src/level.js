// House 1: a double-fronted terraced house in Whitechapel, 1888 (two plots wide).
// Metres. x: 0..11 (party wall to party wall), z: 0 (street) .. 11 (yard). Ground floor y=0, first floor y=FL2.
//
//  first floor  [ nursery ][ landing ][ parents (locked) ]      [ playroom ][ landing ][ bathroom + back stair ]
//  ground floor [ parlour ][  hall   ][ dining room      ]      [ study    ][  hall   ][ kitchen  + back stair  ]
//                 front (z 0..5.5)                                back (z 5.5..11)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { T, rugTex, brickTex, windowTex, faceTex, blobTex, parlourPaper, nurseryPaper, diningPaper, hallPaper, limewash, boardsTex, encaustic, carpetTex, ceilTex, haloTex, stainTex, stripTex, moonPoolTex, deskTex, ragTex, runnerTex, portraitTex, newsTex, cardTex, dollFacade, hallDoorTex, fanTex, scrawlTex, keepOutTex } from './textures.js';
import { pbr, metricBox, metricUV } from './pbr.js';

export const W = 5.5;            // one terrace plot (used by the street)
export const HW = 11, D = 11, FL2 = 2.9, CEIL = 2.75;
export const HALL = { x0: 4.25, x1: 6.75 };
export const STAIRS = [
  { name: 'grand', x0: 5.75, x1: 6.75, z0: 4.0, z1: 8.0, steps: 13, creaky: [2, 6] },
  { name: 'back', x0: 9.85, x1: 11.0, z0: 6.3, z1: 10.3, steps: 13, creaky: [4] },
];
export const STAIR = STAIRS[0];
export const CREAKY_BOARDS = [{ x: 1.95, z: 1.95, r: 0.38, y: 0 }, { x: 5.0, z: 6.6, r: 0.4, y: FL2 }];

// y (optional): only count the stair if the feet are near its surface, so the space UNDER a staircase stays ground floor
export function stairAt(x, z, y) {
  return STAIRS.find(s => x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && (y === undefined || y > (z - s.z0) / (s.z1 - s.z0) * FL2 - 0.45));
}
export function floorAt(x, z, curY) {
  const s = stairAt(x, z, curY);
  if (s) return (z - s.z0) / (s.z1 - s.z0) * FL2;
  return curY > FL2 / 2 ? FL2 : 0;
}

// rooms (for the light and "where is she" logic)
export const ROOMS = {
  parlour: { x0: 0, x1: HALL.x0, z0: 0, z1: 5.5, fl: 0 }, study: { x0: 0, x1: HALL.x0, z0: 5.5, z1: D, fl: 0 },
  dining: { x0: HALL.x1, x1: HW, z0: 0, z1: 5.5, fl: 0 }, kitchen: { x0: HALL.x1, x1: HW, z0: 5.5, z1: D, fl: 0 },
  hall: { x0: HALL.x0, x1: HALL.x1, z0: 0, z1: D, fl: 0 },
  nursery: { x0: 0, x1: HALL.x0, z0: 0, z1: 5.5, fl: 1 }, playroom: { x0: 0, x1: HALL.x0, z0: 5.5, z1: D, fl: 1 },
  parents: { x0: HALL.x1, x1: HW, z0: 0, z1: 5.5, fl: 1 }, bath: { x0: HALL.x1, x1: HW, z0: 5.5, z1: D, fl: 1 },
  landing: { x0: HALL.x0, x1: HALL.x1, z0: 0, z1: D, fl: 1 },
};
// Hinged room doors (every doorway in the house except the locked ones). ax 'z': wall runs along z at x=pos; ax 'x': wall runs along x at z=pos.
// hinge: which end of the opening carries the hinge; sw: swing side (+1 / -1 along the wall normal); open: initial state
export const DOOR_DEFS = [
  { name: 'd_parlour', ax: 'z', pos: HALL.x0, a: 3.4, b: 4.3, fl: 0, hinge: 'a', sw: -1, open: true },
  { name: 'd_study', ax: 'z', pos: HALL.x0, a: 7.6, b: 8.5, fl: 0, hinge: 'b', sw: -1, open: false },
  { name: 'd_dining', ax: 'z', pos: HALL.x1, a: 1.4, b: 2.3, fl: 0, hinge: 'a', sw: 1, open: true },
  { name: 'd_kitchen', ax: 'z', pos: HALL.x1, a: 9.0, b: 9.9, fl: 0, hinge: 'b', sw: 1, open: false },
  { name: 'd_ps', ax: 'x', pos: 5.5, a: 1.5, b: 2.4, fl: 0, hinge: 'a', sw: 1, open: true },
  { name: 'd_dk', ax: 'x', pos: 5.5, a: 7.6, b: 8.5, fl: 0, hinge: 'b', sw: 1, open: true },
  { name: 'd_nursery', ax: 'z', pos: HALL.x0, a: 3.4, b: 4.3, fl: 1, hinge: 'a', sw: -1, open: true },
  { name: 'd_playroom', ax: 'z', pos: HALL.x0, a: 8.6, b: 9.5, fl: 1, hinge: 'b', sw: -1, open: false },
  { name: 'd_bath', ax: 'z', pos: HALL.x1, a: 9.0, b: 9.9, fl: 1, hinge: 'b', sw: 1, open: false },
  { name: 'd_np', ax: 'x', pos: 5.5, a: 1.5, b: 2.4, fl: 1, hinge: 'a', sw: 1, open: true },
];
export const DOOR_OPEN = {};   // name -> openness 0..1 (read by the voice model)
// parameter 0..1 where the segment crosses the doorway, or -1
export function doorCross(def, x0, z0, x1, z1) {
  const [p0, p1, q0, q1] = def.ax === 'z' ? [x0 - def.pos, x1 - def.pos, z0, z1] : [z0 - def.pos, z1 - def.pos, x0, x1];
  if (p0 === p1 || p0 * p1 > 0) return -1;
  const s = p0 / (p0 - p1), q = q0 + (q1 - q0) * s;
  return q >= def.a && q <= def.b ? s : -1;
}
export function roomAt(x, z, y) {
  const fl = y > FL2 / 2 ? 1 : 0;
  for (const [k, r] of Object.entries(ROOMS)) if (r.fl === fl && x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1) return k;
  return 'outside';
}

// Emily's walking graph: [name, x, z, floor]
export const NAV_NODES = [
  ['settee', 2.5, 3.55, 0], ['p_c', 2.0, 2.4, 0], ['p_tree', 2.4, 1.7, 0], ['p_fire', 1.1, 2.6, 0], ['p_door', 3.85, 3.85, 0], ['p_sdoor', 1.95, 5.0, 0],
  ['h_p', 4.85, 3.85, 0], ['h_front', 5.2, 1.8, 0], ['h_d', 6.3, 1.85, 0], ['h_sbot', 6.25, 3.6, 0], ['h_mid', 5.0, 6.0, 0], ['h_s', 4.75, 8.05, 0], ['h_back', 5.2, 9.45, 0], ['h_k', 6.3, 9.45, 0],
  ['d_door', 7.2, 1.85, 0], ['d_c', 7.5, 3.6, 0], ['d_k', 8.05, 5.0, 0],
  ['k_d', 8.05, 6.0, 0], ['k_c', 7.4, 7.3, 0], ['k_h', 7.2, 9.45, 0], ['k_bs', 10.4, 5.95, 0],
  ['s_door', 3.8, 8.05, 0], ['s_c', 2.0, 7.4, 0], ['s_p', 1.95, 6.0, 0],
  ['u_stop', 6.25, 8.45, 1], ['u_back', 5.0, 8.6, 1], ['u_mid', 5.0, 6.0, 1], ['u_n', 4.85, 3.85, 1], ['u_front', 5.2, 1.8, 1], ['u_pl', 4.75, 9.05, 1], ['u_b', 6.3, 9.45, 1],
  ['n_door', 3.8, 3.85, 1], ['n_c', 2.0, 2.9, 1], ['n_stock', 1.05, 2.9, 1], ['n_pl', 1.95, 5.0, 1],
  ['pl_door', 3.8, 9.05, 1], ['pl_c', 2.1, 8.2, 1], ['pl_n', 1.95, 6.0, 1],
  ['b_door', 7.2, 9.45, 1], ['b_c', 8.4, 8.4, 1], ['b_corner', 9.4, 10.6, 1], ['b_bstop', 10.4, 10.65, 1],
];
export const NAV_EDGES = [
  ['settee', 'p_c'], ['settee', 'p_door'], ['p_c', 'p_tree'], ['p_c', 'p_fire'], ['p_c', 'p_door'], ['p_c', 'p_sdoor'], ['p_door', 'h_p'],
  ['h_p', 'h_front'], ['h_front', 'h_d'], ['h_p', 'h_sbot'], ['h_front', 'h_sbot'], ['h_p', 'h_mid'], ['h_mid', 'h_s'], ['h_s', 'h_back'], ['h_back', 'h_k'],
  ['h_d', 'd_door'], ['d_door', 'd_c'], ['d_c', 'd_k'], ['d_k', 'k_d'], ['k_d', 'k_c'], ['k_c', 'k_h'], ['k_h', 'h_k'], ['k_d', 'k_bs'], ['k_c', 'k_bs'],
  ['h_s', 's_door'], ['s_door', 's_c'], ['s_c', 's_p'], ['s_p', 'p_sdoor'],
  ['h_sbot', 'u_stop'], ['k_bs', 'b_bstop'],
  ['u_stop', 'u_back'], ['u_back', 'u_mid'], ['u_mid', 'u_n'], ['u_n', 'u_front'], ['u_n', 'n_door'], ['u_back', 'u_pl'], ['u_back', 'u_b'], ['u_stop', 'u_b'],
  ['n_door', 'n_c'], ['n_c', 'n_stock'], ['n_c', 'n_pl'], ['n_pl', 'pl_n'], ['pl_n', 'pl_c'], ['pl_c', 'pl_door'], ['pl_door', 'u_pl'],
  ['u_b', 'b_door'], ['b_door', 'b_c'], ['b_c', 'b_corner'], ['b_corner', 'b_bstop'],
];

export function buildLevel(scene0) {
  const root = new THREE.Group(); root.name = 'houseRoot'; scene0.add(root); const scene = root;
  const colliders = [], occluders = [], interact = [], hides = [];
  const props = {}; let TAG = null; const tagPush = (o) => { if (TAG) (props[TAG] ||= []).push(o); return o; };
  const lCache = new Map();
  const L = (o) => { if (o.map || o.normalMap) return new THREE.MeshLambertMaterial(o); const k = JSON.stringify(o); if (!lCache.has(k)) lCache.set(k, new THREE.MeshLambertMaterial(o)); return lCache.get(k); };
  const dmesh = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.receiveShadow = true; m.userData.static = true; root.add(m); return m; };
  const B = (o) => new THREE.MeshBasicMaterial(o);
  const CASTTAGS = new Set(['sofa', 'armchair', 'fireplace', 'tree']);
  // vertex-colour ageing on walls: damp-darkened at the foot, yellowed (nicotine / gas) towards the ceiling
  function wallTone(geo, yBase) {
    const p = geo.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const wy = yBase + p.getY(i) + (geo.parameters.height / 2), ry = Math.max(0, wy - (wy > FL2 - 0.01 ? FL2 : 0));
      const t = Math.min(1, ry / CEIL), foot = 0.8 + 0.2 * Math.min(1, ry / 0.6);
      c[i * 3] = foot; c[i * 3 + 1] = foot * (1 - 0.08 * t * t); c[i * 3 + 2] = foot * (1 - 0.3 * t * t);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo;
  }
  function box(w, h, d, mat, x, y, z, opt = {}) {
    const o = new THREE.Mesh((opt.metric ?? mat.userData.metric) ? wallTone(metricBox(w, h, d), y - h / 2) : new THREE.BoxGeometry(w, h, d), mat);
    o.position.set(x, y, z); (opt.parent || scene).add(o);
    if (opt.col !== false && !opt.parent) colliders.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0: y - h / 2, y1: y + h / 2, crouchPass: !!opt.crouchPass });
    if (opt.occ !== false && !opt.parent) occluders.push(o);
    o.castShadow = opt.cast === true || (opt.cast !== false && CASTTAGS.has(TAG) && h >= 0.4); o.receiveShadow = true;
    if (opt.col === false && opt.occ === false && !opt.parent && !TAG && mat.visible !== false) o.userData.static = true;
    return tagPush(o);
  }
  const deco = (w, h, d, mat, x, y, z, parent) => box(w, h, d, mat, x, y, z, { col: false, occ: false, parent });
  function plane(w, d, mat, x, y, z, up = true) {
    const g = new THREE.PlaneGeometry(w, d);
    if (mat.userData.metric) { const uv = g.attributes.uv, ps = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i) + x, (up ? -ps.getY(i) : ps.getY(i)) + z); }
    const o = new THREE.Mesh(g, mat); o.rotation.x = up ? -Math.PI / 2 : Math.PI / 2; o.position.set(x, y, z); o.receiveShadow = true; scene.add(o); return o; }
  const hit = (w, h, d, x, y, z, action, label, extra = {}) => { const m = deco(w, h, d, B({ visible: false }), x, y, z); m.userData = { action, label, ...extra }; interact.push(m); return m; };
  const blob = (x, z, w, d, y = 0.012) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), B({ map: blobTex, transparent: true, depthWrite: false, color: 0, opacity: 0.7 })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); scene.add(m); };

  // metric-UV surfaces: one texture repeat = `tile` metres, so every wall piece / plane gets the same texel density
  const nrmPaper = pbr('decrepit_wallpaper', { tile: 0.5 }).normalMap;
  const withRep = (t, tile) => { t.repeat.set(1 / tile, 1 / tile); return t; };
  function paper(t, tint = 0xffffff) {
    const m = new THREE.MeshLambertMaterial({ map: withRep(t, 0.53), normalMap: nrmPaper, normalScale: new THREE.Vector2(0.7, 0.7), vertexColors: true, color: tint });
    // stronger print contrast (stripe / damask against the ground)
    m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = max(vec3(0.), (diffuseColor.rgb - 0.2) * 1.65 + 0.2);'); };
    m.customProgramCacheKey = () => 'paperc1';
    m.userData.metric = true; return m;
  }
  function plasterM() { const m = pbr('worn_cracked_plaster', { tile: 1.5, tint: 0x6a6358, vertexColors: true }).clone(); m.userData.metric = true; return m; }
  function metricM(t, tile, nrm = 0, tileNrm = false, slug = null, color = 0xffffff) {
    const o = { color, vertexColors: false };
    if (slug) { const src = pbr(slug, { tile }); o.map = src.map; o.normalMap = src.normalMap; o.normalScale = new THREE.Vector2(0.8, 0.8); }
    else {
      o.map = withRep(t, tile);
      if (nrm) { o.normalMap = pbr('worn_tile_floor', { tile }).normalMap; o.normalScale = new THREE.Vector2(nrm, nrm); }
    }
    const m = new THREE.MeshLambertMaterial(o); m.userData.metric = true; return m;
  }
  // grain (Poly Haven weathered_planks, CC0) on formerly flat-coloured joinery; metric UVs keep the grain at scale
  const grain = (tint, tile) => { const m = pbr('weathered_planks', { tile, tint, normalScale: 1.2 }).clone(); m.userData.metric = true; return m; };
  const M = {
    wall: paper(parlourPaper()), wallN: paper(nurseryPaper()), wallK: paper(limewash()), wallP: paper(hallPaper(), 0xe6e6e6),
    wallD: paper(diningPaper()), wallH: paper(hallPaper()),
    floor: metricM(boardsTex(), 0.72), tiles: metricM(encaustic(), 0.9, 0.3, true, null, 0x8a8070), slate: metricM(null, 1, 1, false, 'slate_floor', 0x8a8a8a), ceil: metricM(ceilTex(), 1.5, 0, false, null, 0xb0a898),
    dark: L({ color: 0x1d130c }), wood: grain(0x6a4a30, 0.5), woodL: grain(0x9a7048, 0.5), panel: L({ map: T.panel(18, 1) }),
    brass: L({ color: 0x6a5022 }), marble: L({ color: 0x2c2622 }), sett: L({ color: 0x4a1c1e }), settD: L({ color: 0x381416 }),
    curt: L({ color: 0x4a1618 }), frame: L({ color: 0x24180f }), iron: L({ color: 0x141414 }),
    lace: L({ color: 0xd8d0c2, emissive: 0x2a2724, emissiveIntensity: 1 }), blanket: L({ color: 0x6b7a6a }), red: L({ color: 0x9a2228 }),
    cream: L({ color: 0xe0d8c8 }), door: grain(0x4e3524, 0.7), cloth: L({ color: 0xa69d8a }),
  };

  // Turkey carpet, 6 mm thick with fringe at both ends
  const rugM = L({ map: carpetTex() }), fringeM = L({ color: 0xb8a888 });
  function rug(w, d, x, y, z) { deco(w, 0.007, d, rugM, x, y + 0.0035, z).receiveShadow = true; deco(w, 0.005, 0.07, fringeM, x, y + 0.0025, z - d / 2 - 0.035); deco(w, 0.005, 0.07, fringeM, x, y + 0.0025, z + d / 2 + 0.035); }
  // ---------- floors & ceilings ----------
  plane(HALL.x0, 5.5, M.floor, HALL.x0 / 2, 0, 2.75); plane(HALL.x0, 5.5, M.floor, HALL.x0 / 2, 0, 8.25);
  plane(HW - HALL.x1, 5.5, M.floor, (HALL.x1 + HW) / 2, 0, 2.75);
  // kitchen slate floor, with a hole under the back stair for the cellar head (x CX0..HW, z CZ0..CZ1)
  const CX0 = 9.93, CZ0 = 9.32, CZ1 = 10.28;
  plane(HW - HALL.x1, CZ0 - 5.5, M.slate, (HALL.x1 + HW) / 2, 0, (5.5 + CZ0) / 2); plane(CX0 - HALL.x1, CZ1 - CZ0, M.slate, (HALL.x1 + CX0) / 2, 0, (CZ0 + CZ1) / 2); plane(HW - HALL.x1, D - CZ1, M.slate, (HALL.x1 + HW) / 2, 0, (CZ1 + D) / 2);
  plane(HALL.x1 - HALL.x0, D, M.tiles, (HALL.x0 + HALL.x1) / 2, 0, D / 2);
  const slab = (x0, x1, z0, z1) => {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    plane(w, d, M.floor, cx, FL2, cz); plane(w, d, M.ceil, cx, CEIL, cz, false);
    const s = deco(w, FL2 - CEIL, d, M.dark, cx, (FL2 + CEIL) / 2, cz); occluders.push(s);
  };
  const [G_, BK] = STAIRS;
  slab(0, HW, 0, G_.z0); slab(0, G_.x0, G_.z0, BK.z0); slab(G_.x1, HW, G_.z0, BK.z0);
  slab(0, G_.x0, BK.z0, G_.z1); slab(G_.x1, BK.x0, BK.z0, G_.z1); slab(0, BK.x0, G_.z1, BK.z1); slab(0, HW, BK.z1, D);
  plane(HW, D, M.ceil, HW / 2, FL2 + CEIL, D / 2, false);

  // ---------- walls ----------
  const TW = 0.14;
  const walls = [];   // every wall run, for mouldings / architraves / contact shadows
  function wallX(z, x0, x1, fl, mat, openings = [], h = FL2, faces = [1, -1]) {
    const y0 = fl ? FL2 : 0; walls.push({ ax: 'x', pos: z, a: x0, b: x1, fl, openings, faces, mat });
    const cuts = [[x0, x0]].concat(openings.map(o => [o[0], o[1]])).concat([[x1, x1]]);
    for (let i = 0; i < cuts.length - 1; i++) { const a = cuts[i][1], b = cuts[i + 1][0]; if (b - a > 0.01) box(b - a, h, TW, mat, (a + b) / 2, y0 + h / 2, z); }
    openings.forEach(([a, b, yb, yt]) => {
      if (yb > 0.01) box(b - a, yb, TW, mat, (a + b) / 2, y0 + yb / 2, z);
      if (yt < h - 0.01) box(b - a, h - yt, TW, mat, (a + b) / 2, y0 + (yt + h) / 2, z);
    });
  }
  function wallZ(x, z0, z1, fl, mat, openings = [], h = FL2, faces = [1, -1]) {
    const y0 = fl ? FL2 : 0; walls.push({ ax: 'z', pos: x, a: z0, b: z1, fl, openings, faces, mat });
    const cuts = [[z0, z0]].concat(openings.map(o => [o[0], o[1]])).concat([[z1, z1]]);
    for (let i = 0; i < cuts.length - 1; i++) { const a = cuts[i][1], b = cuts[i + 1][0]; if (b - a > 0.01) box(TW, h, b - a, mat, x, y0 + h / 2, (a + b) / 2); }
    openings.forEach(([a, b, yb, yt]) => {
      if (yb > 0.01) box(TW, yb, b - a, mat, x, y0 + yb / 2, (a + b) / 2);
      if (yt < h - 0.01) box(TW, h - yt, b - a, mat, x, y0 + (yt + h) / 2, (a + b) / 2);
    });
  }
  const DOOR = (a) => [a, a + 0.9, 0, 2.2];
  [0, 1].forEach(fl => { wallZ(-TW / 2, 0, D, fl, fl ? M.wallN : M.wall, [], FL2, [1]); wallZ(HW + TW / 2, 0, D, fl, fl ? M.wallP : M.wallD, [], FL2, [-1]); });
  // ground floor
  wallX(-TW / 2, 0, HW, 0, M.wall, [[0.9, 2.7, 0.8, 2.4], [8.3, 10.1, 0.8, 2.4]], FL2, [1]);                    // parlour bay, dining window (front door is solid)
  wallX(D + TW / 2, 0, HW, 0, M.wallK, [[1.2, 3.0, 0.9, 2.2], [7.2, 8.6, 0.9, 2.2]], FL2, [-1]);                 // study, kitchen windows
  wallZ(HALL.x0, 0, D, 0, M.wallH, [DOOR(3.4), DOOR(7.6)]);                                         // parlour, study
  wallZ(HALL.x1, 0, D, 0, M.wallH, [DOOR(1.4), DOOR(9.0)]);                                         // dining, kitchen
  wallX(5.5, 0, HALL.x0, 0, M.wall, [DOOR(1.5)]);                                                   // parlour | study
  wallX(5.5, HALL.x1, HW, 0, M.wallD, [DOOR(7.6)]);                                                 // dining | kitchen
  // under the grand stair: panelling with a crouch-height cupboard door (z CD0..CD1, 1.25 m high), a sealed back panel at the stair head
  const CD0 = 6.65, CD1 = 7.35, CDH = 1.25;
  { const parts = [];
    const piece = (x0, x1, y0, y1, z0, z1, cy1 = y1) => {   // box with panel-texture UVs in metres (18 panels per 4 m of wall), so cutting the wall keeps the pattern
      const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      const uv = g.attributes.uv, n = g.attributes.normal, p = g.attributes.position;
      for (let i = 0; i < uv.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); uv.setXY(i, ax > 0.5 ? p.getZ(i) / 4 : p.getX(i) / 4, ay > 0.5 ? p.getZ(i) / 4 : p.getY(i) / FL2); }
      parts.push(g);
      colliders.push({ x0, x1, z0, z1, y0, y1: cy1, crouchPass: false });
    };
    piece(G_.x0 - TW / 2, G_.x0 + TW / 2, 0, FL2, G_.z0, CD0); piece(G_.x0 - TW / 2, G_.x0 + TW / 2, 0, FL2, CD1, G_.z1); piece(G_.x0 - TW / 2, G_.x0 + TW / 2, CDH, FL2, CD0, CD1);
    piece(G_.x0 - TW / 2, G_.x1, 0, FL2, G_.z1, G_.z1 + 0.1, 2.3);   // collider stops below the stair head, so a player climbing the top treads is not stopped by it;                                      // back of the cupboard (nothing is reachable from the hall behind the stair any more)
    const wm = new THREE.Mesh(mergeGeometries(parts, false), M.panel); wm.receiveShadow = true; scene.add(wm); occluders.push(wm); }
  // back stair side panelling (open for its first steps, z < 7.0), with the cellar door cut into it (z DA..DB, DH high; the soffit is 2.1 m above the floor there)
  const DA = 9.32, DB = 10.2, DH = 1.9;
  { const parts = [];
    const piece = (y0, y1, z0, z1) => {   // panel UVs in metres along the wall (the whole run used to be one box), so cutting it keeps the pattern
      const x0 = BK.x0 - TW / 2, x1 = BK.x0 + TW / 2, g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      const uv = g.attributes.uv, n = g.attributes.normal, p = g.attributes.position;
      for (let i = 0; i < uv.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); uv.setXY(i, ax > 0.5 ? (p.getZ(i) - 7.0) / 3.3 : (p.getX(i) - x0) / 3.3, ay > 0.5 ? (p.getZ(i) - 7.0) / 3.3 : p.getY(i) / FL2); }
      parts.push(g);
      if (y0 < 0.01) colliders.push({ x0, x1, z0, z1, y0, y1, crouchPass: false });
    };
    piece(0, FL2, 7.0, DA); piece(0, FL2, DB, BK.z1); piece(DH, FL2, DA, DB);
    const wm = new THREE.Mesh(mergeGeometries(parts, false), M.panel); wm.receiveShadow = true; scene.add(wm); occluders.push(wm); }
  // first floor
  wallX(-TW / 2, 0, HW, 1, M.wallN, [[1.0, 2.6, 0.8, 2.3], [5.0, 6.0, 0.9, 2.2], [8.4, 10.0, 0.8, 2.3]], FL2, [1]);
  wallX(D + TW / 2, 0, HW, 1, M.wallP, [[1.2, 3.0, 0.9, 2.2], [7.2, 8.6, 0.9, 2.2]], FL2, [-1]);
  wallZ(HALL.x0, 0, D, 1, M.wallP, [DOOR(3.4), DOOR(8.6)]);                                         // nursery, playroom
  wallZ(HALL.x1, 0, D, 1, M.wallP, [DOOR(9.0)]);                                                    // bathroom (parents' door is solid)
  wallX(5.5, 0, HALL.x0, 1, M.wallN, [DOOR(1.5)]);                                                  // nursery | playroom
  wallX(5.5, HALL.x1, HW, 1, M.wallP);
  // ---------- mouldings, panelling, architraves, ceiling roses, contact shadows (C2, C8) ----------
  const paintG = [], woodG = [], shadeG = [];
  const paintM = L({ color: 0x8a8070 }), woodM = L({ color: 0x3a2414 });
  const PROF = {
    skirt: [[0, 0], [.03, 0], [.03, .12], [.022, .135], [.036, .15], [.03, .17], [.012, .18], [0, .18]],
    dado: [[0, .92], [.025, .92], [.04, .94], [.045, .96], [.03, .985], [0, .985]],
    pic: [[0, CEIL - .36], [.02, CEIL - .36], [.032, CEIL - .34], [.032, CEIL - .31], [.016, CEIL - .3], [0, CEIL - .3]],
    cornice: [[0, CEIL - .14], [.02, CEIL - .14], [.026, CEIL - .12], [.06, CEIL - .07], [.1, CEIL - .045], [.14, CEIL - .02], [.14, CEIL], [0, CEIL]],
  };
  const finish = (g, list) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); list.push(n); };
  function sweep(prof, ax, face, n, a, b, y0, list) {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(prof.map(([u, v]) => new THREE.Vector2(u, v))), { depth: b - a, bevelEnabled: false, curveSegments: 1 });
    const p = g.attributes.position, nr = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i), v = p.getY(i), t = p.getZ(i) + a, nu = nr.getX(i), nv = nr.getY(i), nt = nr.getZ(i);
      if (ax === 'x') { p.setXYZ(i, t, y0 + v, face + n * u); nr.setXYZ(i, nt, nv, n * nu); } else { p.setXYZ(i, face + n * u, y0 + v, t); nr.setXYZ(i, n * nu, nv, nt); }
    }
    if ((ax === 'x' && n > 0) || (ax === 'z' && n < 0)) for (const at of [p, nr]) for (let i = 0; i < at.count; i += 3) { const x = at.getX(i + 1), y = at.getY(i + 1), z = at.getZ(i + 1); at.setXYZ(i + 1, at.getX(i + 2), at.getY(i + 2), at.getZ(i + 2)); at.setXYZ(i + 2, x, y, z); }
    finish(g, list);
  }
  function wbox(ax, face, n, a0, a1, ya, yb, th, list, off = 0) {   // axis-aligned slab standing off the wall face
    const len = a1 - a0, hh = yb - ya, c = (a0 + a1) / 2, o = face + n * (off + th / 2);
    const g = ax === 'x' ? new THREE.BoxGeometry(len, hh, th) : new THREE.BoxGeometry(th, hh, len);
    if (ax === 'x') g.translate(c, (ya + yb) / 2, o); else g.translate(o, (ya + yb) / 2, c);
    finish(g, list);
  }
  const cutsOf = (wl) => wl.openings.filter(o => o[2] < 0.01).map(o => [o[0], o[1]]).sort((p, q) => p[0] - q[0]);
  const segs = (a, b, cuts) => { const r = []; let c = a; for (const [x0, x1] of cuts) { if (x0 > c + 0.01) r.push([c, x0]); c = Math.max(c, x1); } if (b > c + 0.01) r.push([c, b]); return r; };
  const strip = (ax, face, n, a, b, yf) => {
    const g = new THREE.BufferGeometry(), w = 0.45, o = face + n * 0.01;
    const P = ax === 'x' ? [a, yf, o, b, yf, o, b, yf, o + n * w, a, yf, o + n * w] : [o, yf, a, o, yf, b, o + n * w, yf, b, o + n * w, yf, a];
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); shadeG.push(g);
  };
  walls.forEach(wl => {
    const y0 = wl.fl ? FL2 : 0, cuts = cutsOf(wl);
    wl.faces.forEach(n => {
      const face = wl.pos + n * TW / 2, hallFace = wl.ax === 'z' && ((wl.pos === HALL.x0 && n > 0) || (wl.pos === HALL.x1 && n < 0));
      const diningFace = wl.ax === 'z' && wl.pos === HALL.x1 && n > 0 && !wl.fl;
      segs(wl.a, wl.b, cuts).forEach(([a, b]) => {
        sweep(PROF.skirt, wl.ax, face, n, a, b, y0, paintG); strip(wl.ax, face, n, a, b, y0 + 0.006);
        if (hallFace || diningFace) sweep(PROF.dado, wl.ax, face, n, a, b, y0, woodG);
        if (hallFace && !wl.fl) {   // fielded panelling below the dado rail
          const np = Math.max(1, Math.round((b - a) / 0.62)), pw = (b - a) / np;
          wbox(wl.ax, face, n, a, b, 0.18, 0.95, 0.012, woodG);
          wbox(wl.ax, face, n, a, b, 0.18, 0.25, 0.026, woodG); wbox(wl.ax, face, n, a, b, 0.88, 0.93, 0.026, woodG);
          for (let k = 0; k <= np; k++) { const c = a + k * pw; wbox(wl.ax, face, n, Math.max(a, c - 0.04), Math.min(b, c + 0.04), 0.25, 0.88, 0.026, woodG); }
          for (let k = 0; k < np; k++) { const c0 = a + k * pw + 0.07, c1 = a + (k + 1) * pw - 0.07; if (c1 - c0 < 0.1) continue;
            wbox(wl.ax, face, n, c0, c1, 0.3, 0.33, 0.02, woodG); wbox(wl.ax, face, n, c0, c1, 0.78, 0.81, 0.02, woodG);
            wbox(wl.ax, face, n, c0, c0 + 0.03, 0.33, 0.78, 0.02, woodG); wbox(wl.ax, face, n, c1 - 0.03, c1, 0.33, 0.78, 0.02, woodG); }
        }
      });
      sweep(PROF.pic, wl.ax, face, n, wl.a, wl.b, y0, paintG); sweep(PROF.cornice, wl.ax, face, n, wl.a, wl.b, y0, paintG);
      // 9 cm architraves round every door and window reveal
      wl.openings.forEach(([a, b, yb, yt]) => {
        for (const [e, w, th] of [[0, 0.04, 0.034], [0.04, 0.05, 0.02]]) {
          const lo = yb > 0.01 ? yb - e - w : 0;
          wbox(wl.ax, face, n, a - e - w, a - e, lo, yt + e + w, th, paintG); wbox(wl.ax, face, n, b + e, b + e + w, lo, yt + e + w, th, paintG);
          wbox(wl.ax, face, n, a - e - w, b + e + w, yt + e, yt + e + w, th, paintG);
          if (yb > 0.01) wbox(wl.ax, face, n, a - e - w, b + e + w, yb - e - w, yb - e, th, paintG);
        }
      });
    });
  });
  // ceiling roses (lathe, Ø 0.48)
  const roseG = new THREE.LatheGeometry([[0.001, -0.075], [0.07, -0.07], [0.12, -0.045], [0.17, -0.05], [0.21, -0.03], [0.24, -0.01], [0.245, 0]].map(([r, y]) => new THREE.Vector2(r, y)), 14);
  [[2.1, 2.75, CEIL], [8.9, 2.9, CEIL], [5.5, 2.0, CEIL], [5.5, 8.0, CEIL], [2.1, FL2 + 3.0 - 0.0, FL2 + CEIL]].forEach(([x, z, y]) => { const g = roseG.clone(); g.translate(x, y, z); finish(g, paintG); });
  const addMerged = (list, mat, name) => { if (!list.length) return; const m = new THREE.Mesh(mergeGeometries(list, false), mat); m.name = name; m.receiveShadow = true; scene.add(m); return m; };
  addMerged(paintG, paintM, 'mouldings_paint'); addMerged(woodG, woodM, 'mouldings_wood');
  { const m = new THREE.Mesh(mergeGeometries(shadeG, false), B({ map: stripTex(), transparent: true, depthWrite: false, color: 0, opacity: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide })); m.renderOrder = 1; scene.add(m); }
  // railings round both stairwells: the box() calls stay (colliders) but are invisible; a turned balustrade is drawn next to them
  const invis = B({ visible: false });
  const rail = (x0, z0, x1, z1) => { const w = Math.max(0.06, x1 - x0), d = Math.max(0.06, z1 - z0); box(w, 1.0, d, invis, (x0 + x1) / 2, FL2 + 0.5, (z0 + z1) / 2, { occ: false }); balustrade(x0, z0, x1, z1); };
  const balG = [], capG = [], balPos = [];       // balusters are instanced; rails / newels merged
  const balGeo = new THREE.LatheGeometry([[0.012, 0], [0.026, 0.02], [0.016, 0.06], [0.03, 0.16], [0.014, 0.3], [0.012, 0.45], [0.026, 0.55], [0.016, 0.7], [0.02, 0.8]].map(([r, y]) => new THREE.Vector2(r, y)), 8);
  const tmpO = new THREE.Object3D();
  function boxG(w, h, d, x, y, z, rx = 0, list = capG) { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); g.translate(x, y, z); finish(g, list); }
  function balustrade(x0, z0, x1, z1) {
    const len = Math.hypot(x1 - x0, z1 - z0), horiz = Math.abs(z1 - z0) < Math.abs(x1 - x0);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, base = FL2;
    if (horiz) { boxG(len, 0.06, 0.07, cx, base + 0.93, cz); boxG(len, 0.05, 0.06, cx, base + 0.06, cz); } else { boxG(0.07, 0.06, len, cx, base + 0.93, cz); boxG(0.06, 0.05, len, cx, base + 0.06, cz); }
    for (let t = 0.06; t < len - 0.03; t += 0.115) { const x = horiz ? x0 + t : x0, z = horiz ? z0 : z0 + t; balPos.push([x, base + 0.085, z, 0.8]); }
  }
  rail(G_.x0, G_.z0, G_.x0, G_.z1); rail(G_.x0, G_.z0, G_.x1, G_.z0);
  rail(BK.x0, BK.z0, BK.x0, BK.z1); rail(BK.x0, BK.z0, BK.x1, BK.z0);
  // stairs: bullnosed treads, separate risers, closed strings, balusters, handrail, runner with brass rods
  const stepMat = pbr('old_wood_floor', { tile: 0.6, tint: 0x9a8a78 }), stepCreak = L({ color: 0x6a5238 });
  const treadG = [], riserG = [], runG = [], rodG = [], stringG = [];
  const runnerM = L({ color: 0x7a1c20 }), brassM = L({ color: 0x8a6a2a });
  const strCap = L({ color: 0x4a2c18 });
  STAIRS.forEach(s => {
    const run = (s.z1 - s.z0) / s.steps, rise = FL2 / s.steps, w = s.x1 - s.x0, cxs = (s.x0 + s.x1) / 2, L2 = s.z1 - s.z0;
    for (let i = 0; i < s.steps; i++) {
      const top = (i + 1) * rise, z = s.z0 + (i + 0.5) * run, zf = s.z0 + i * run;
      let g = new THREE.BoxGeometry(w, 0.04, run + 0.03); g.translate(cxs, top - 0.02, z + 0.015); metricUV(g, 'y'); finishKeep(g, treadG);
      g = new THREE.CylinderGeometry(0.02, 0.02, w, 8); g.rotateZ(Math.PI / 2); g.translate(cxs, top - 0.02, zf - 0.0); metricUV(g, 'y'); finishKeep(g, treadG);
      g = new THREE.BoxGeometry(w, rise, 0.02); g.translate(cxs, top - rise / 2 - 0.04 + 0.04, zf + 0.0); metricUV(g, 'y'); finishKeep(g, riserG);
      if (w > 0.7) { g = new THREE.BoxGeometry(0.62, 0.006, run * 0.78); g.translate(cxs, top + 0.003, z); finish(g, runG); g = new THREE.BoxGeometry(0.62, rise, 0.006); g.translate(cxs, top - rise / 2, zf - 0.014); finish(g, runG);
        g = new THREE.CylinderGeometry(0.007, 0.007, 0.7, 6); g.rotateZ(Math.PI / 2); g.translate(cxs, top - rise * 0.35, zf - 0.03); finish(g, rodG); }
      if (s.creaky.includes(i)) { deco(0.04, 0.01, 0.04, stepCreak, s.x0 + 0.2, top + 0.005, z); deco(0.04, 0.01, 0.04, stepCreak, s.x1 - 0.2, top + 0.005, z); }
    }
    // closed strings with moulded capping, one each side
    const slope = FL2 / L2, hi = (zz) => slope * (zz - s.z0) + 0.2, zc = s.z0 + (0.45 - 0.2) / slope;
    for (const xs of [s.x0, s.x1]) {
      const sh = new THREE.Shape([[s.z0, 0], [zc, 0], [s.z1, hi(s.z1) - 0.45], [s.z1, hi(s.z1)], [s.z0, hi(s.z0)]].map(([a, b]) => new THREE.Vector2(a, b)));
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: false, curveSegments: 1 });
      const p = g.attributes.position, nr = g.attributes.normal;
      for (let i = 0; i < p.count; i++) { p.setXYZ(i, xs + (xs === s.x0 ? 0 : -0.04) + p.getZ(i), p.getY(i), p.getX(i)); nr.setXYZ(i, nr.getZ(i), nr.getY(i), nr.getX(i)); }
      for (const at of [p, nr]) for (let i = 0; i < at.count; i += 3) { const x = at.getX(i + 1), y = at.getY(i + 1), z = at.getZ(i + 1); at.setXYZ(i + 1, at.getX(i + 2), at.getY(i + 2), at.getZ(i + 2)); at.setXYZ(i + 2, x, y, z); }
      finish(g, stringG);
      // capping: a sloped moulded bar along the top edge
      const ang = Math.atan2(FL2 - 0.0, L2), sl = Math.hypot(L2, FL2);
      const cg = new THREE.BoxGeometry(0.06, 0.035, sl); cg.rotateX(-ang); cg.translate(xs + (xs === s.x0 ? 0.01 : -0.01), (hi(s.z0) + hi(s.z1)) / 2 + 0.015, (s.z0 + s.z1) / 2); finish(cg, stringG);
    }
    // handrail + balusters + newel on the open (x0) side
    const zEnd = s.name === 'back' ? 7.0 : s.z1, hy = (zz) => slope * (zz - s.z0) + rise / 2 + 0.93;
    const hl = Math.hypot(zEnd - s.z0, (hy(zEnd) - hy(s.z0))), ha = Math.atan2(hy(zEnd) - hy(s.z0), zEnd - s.z0);
    const hg = new THREE.BoxGeometry(0.07, 0.05, hl); hg.rotateX(-ha); hg.translate(s.x0 + 0.02, (hy(s.z0) + hy(zEnd)) / 2 + 0.02, (s.z0 + zEnd) / 2); finish(hg, capG);
    for (let i = 0; i < s.steps; i++) for (const f of [0.25, 0.75]) { const zz = s.z0 + (i + f) * run; if (zz > zEnd - 0.05) continue; balPos.push([s.x0 + 0.02, (i + 1) * rise, zz, hy(zz) - (i + 1) * rise - 0.02]); }
    const nz = s.z0 + 0.06; boxG(0.09, 1.1, 0.09, s.x0 + 0.02, 0.55, nz); const ball = new THREE.SphereGeometry(0.06, 10, 8); ball.translate(s.x0 + 0.02, 1.16, nz); finish(ball, capG);
  });
  function finishKeep(g, list) { list.push(g.index ? g.toNonIndexed() : g); }
  const stepsMerged = (list, mat) => { const m = new THREE.Mesh(mergeGeometries(list, false), mat); m.receiveShadow = true; scene.add(m); return m; };
  stepsMerged(treadG, stepMat); stepsMerged(riserG, L({ color: 0x4a3a2a }));
  stepsMerged(runG, runnerM); stepsMerged(rodG, brassM); stepsMerged(stringG, strCap); stepsMerged(capG, L({ color: 0x4a2412 }));
  { const im = new THREE.InstancedMesh(balGeo, M.wood, balPos.length); balPos.forEach(([x, y, z, h], i) => { tmpO.position.set(x, y, z); tmpO.scale.set(1, h / 0.8, 1); tmpO.updateMatrix(); im.setMatrixAt(i, tmpO.matrix); }); scene.add(im); }
  CREAKY_BOARDS.forEach(b => plane(0.22, 0.8, L({ color: 0x5a4028 }), b.x, b.y + 0.004, b.z));
  // stair undersides. stairAt/floorAt keep the space under a flight at ground level, so it needs its own colliders: one stepped box per tread,
  // solid where a crouched player (1.0 m) would not fit, crouch-only where a standing one (1.7 m) would not. Boxes sit 0.45 m below the tread line,
  // so a player riding the ramp (feet lag the surface a little) never clips them.
  const soffitG = [];
  STAIRS.forEach(s => {
    const run = (s.z1 - s.z0) / s.steps, rise = FL2 / s.steps, L2 = s.z1 - s.z0;
    for (let i = 0; i < s.steps; i++) {
      const soff = i * rise - 0.45, c = { x0: s.x0, x1: s.x1, z0: s.z0 + i * run, z1: s.z0 + (i + 1) * run };
      if (soff < 1.0) { if (soff > 0.05) colliders.push({ ...c, y0: 0, y1: soff, crouchPass: false }); }
      else if (soff < 1.7) colliders.push({ ...c, y0: soff, y1: soff + 0.05, crouchPass: true });
    }
    const ang = Math.atan2(FL2, L2), g = new THREE.BoxGeometry(s.x1 - s.x0, 0.05, Math.hypot(L2, FL2));   // sloped soffit plank closing the underside
    g.rotateX(-ang); g.translate((s.x0 + s.x1) / 2, FL2 / 2 - 0.05, (s.z0 + s.z1) / 2); finish(g, soffitG);
  });
  { const m = new THREE.Mesh(mergeGeometries(soffitG, false), L({ color: 0x2a1c12 })); m.receiveShadow = true; scene.add(m); }

  // ---------- windows ----------
  const winYard = windowTex('yard'), streetCard = windowTex('street'); const sashG = [];
  const glassMats = [], glass = [];   // glass: window panes, only used as line-of-sight blockers for interaction / markers (not for Emily's sight)
  function win(x0, x1, y0, y1, z, tex, facing) {
    const mat = tex === 'glass' ? B({ color: 0x0e1622, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }) : B({ map: tex, fog: false, color: 0xb8b8b8 });
    if (tex === 'glass') glassMats.push(mat);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), mat); p.position.set((x0 + x1) / 2, (y0 + y1) / 2, z); if (facing < 0) p.rotation.y = Math.PI; scene.add(p); if (tex === 'glass') glass.push(p);
    if (tex === 'glass') { const sc = new THREE.Mesh(new THREE.PlaneGeometry((x1 - x0) * 1.15, (y1 - y0) * 1.15), B({ map: streetCard, fog: false, color: 0x6a7a90 })); sc.position.set((x0 + x1) / 2, (y0 + y1) / 2 + 0.1, -0.6); scene.add(sc); }
    deco(0.05, y1 - y0, 0.06, M.frame, (x0 + x1) / 2, (y0 + y1) / 2, z + facing * 0.05);
    deco(x1 - x0, 0.05, 0.06, M.frame, (x0 + x1) / 2, (y0 + y1) / 2 + 0.1, z + facing * 0.05);
    deco(x1 - x0 + 0.2, 0.07, 0.22, M.woodL, (x0 + x1) / 2, y0, z + facing * 0.25);
    // inner sashes: perimeter, meeting rail and glazing bars (merged below)
    const w = x1 - x0, h = y1 - y0, zc = z + facing * 0.045, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, bw = 0.04;
    const bx = (ww, hh, x, y, dd = 0.03) => { const g = new THREE.BoxGeometry(ww, hh, dd); g.translate(x, y, zc); finish(g, sashG); };
    bx(w, bw, cx, y0 + bw / 2); bx(w, bw, cx, y1 - bw / 2); bx(bw, h, x0 + bw / 2, cy); bx(bw, h, x1 - bw / 2, cy); bx(w, 0.05, cx, cy, 0.04);
    if (facing > 0) { bx(0.022, h, cx, cy); }          // front: 2-over-2, one meeting rail (matches the street side)
    else { for (let k = 1; k < 3; k++) { bx(0.022, h, x0 + w * k / 3, cy); } for (let k = 1; k < 3; k++) { bx(w, 0.018, cx, y0 + h * k / 6, 0.022); bx(w, 0.018, cx, cy + h * k / 6, 0.022); } }
  }
  win(0.9, 2.7, 0.8, 2.4, -0.2, 'glass', 1); win(8.3, 10.1, 0.8, 2.4, -0.2, 'glass', 1);
  win(1.0, 2.6, FL2 + 0.8, FL2 + 2.3, -0.2, 'glass', 1); win(5.0, 6.0, FL2 + 0.9, FL2 + 2.2, -0.2, 'glass', 1); win(8.4, 10.0, FL2 + 0.8, FL2 + 2.3, -0.2, 'glass', 1);
  [[1.2, 3.0], [7.2, 8.6]].forEach(([a, b]) => { win(a, b, 0.9, 2.2, D + 0.2, winYard, -1); win(a, b, FL2 + 0.9, FL2 + 2.2, D + 0.2, winYard, -1); });

  addMerged(sashG, L({ color: 0x6a6252 }), 'sashes');
  // doors that stay shut
  const doorMesh = (w, h, x, y, z, rotY, action, label) => {
    const d = box(w, h, 0.06, M.door, x, y, z); d.rotation.y = rotY;
    if (rotY) { const c = colliders[colliders.length - 1]; c.x0 = x - 0.03; c.x1 = x + 0.03; c.z0 = z - w / 2; c.z1 = z + w / 2; }
    d.userData = { action, label }; interact.push(d);
    deco(0.05, 0.05, 0.05, M.brass, x + (rotY ? 0.04 : w * 0.35), y, z + (rotY ? w * 0.35 : 0.04));
    // four raised panels each side, finger plate (one merged child mesh)
    const pg = []; for (const sd of [1, -1]) { for (const [px, py, ph] of [[-0.2, 0.55, 0.45], [0.2, 0.55, 0.45], [-0.2, -0.3, 0.9], [0.2, -0.3, 0.9]].map(([a, b, c]) => [a * w / 0.9, b * h / 2.2 + (b < 0 ? 0 : 0), c * h / 2.2 * (c > 0.6 ? 1 : 1)]) ) { const g = new THREE.BoxGeometry(w * 0.34, ph, 0.016); g.translate(px, py * 1 + (py > 0 ? 0.25 * h / 2.2 : 0), sd * 0.034); finish(g, pg); }
      const g = new THREE.BoxGeometry(0.06, 0.2, 0.006); g.translate(w * 0.35 * (rotY ? -1 : 1), -0.0, sd * 0.034); finish(g, pg); }
    const pm = new THREE.Mesh(mergeGeometries(pg, false), L({ color: 0x3a2514 })); d.add(pm);
    return d;
  };
  doorMesh(1.0, 2.3, 5.5, 1.15, 0.04, 0, 'locked_front', '玄関');
  doorMesh(0.7, 2.1, 9.35, 1.05, D - 0.04, 0, 'locked_back', '勝手口');
  doorMesh(0.9, 2.2, HALL.x1 - 0.08, FL2 + 1.1, 1.85, Math.PI / 2, 'parents', '両親の寝室');

  // ---------- animated doors (under-stair cupboard, cellar) ----------
  const doors = {}; let keyMesh = null, keyFlame = null, cellarGlow = null;
  const decalMEarly = (t, o = {}) => new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, color: 0xffffff, ...o });
  // Hinged leaf. The hinge is at (hx, hz); u = unit vector along the wall from the hinge across the opening; n = unit vector the leaf swings towards when open.
  // The leaf is built along local +z inside two groups (pivot: placement + wall direction, swing: the animated angle).
  function buildDoor(name, o) {
    const { hx, hz, ux, uz, nx, nz, w, h, y0 = 0, action = 'door', label = '扉', panels, col = null, t = 0.05, openAng = 1.65, def = null, open0 = false } = o;
    const phi = Math.atan2(ux, uz), sgn = (nx * Math.cos(phi) - nz * Math.sin(phi)) >= 0 ? 1 : -1;
    const pivot = new THREE.Group(); pivot.position.set(hx, y0, hz); pivot.rotation.y = phi; scene.add(pivot);
    const swing = new THREE.Group(); pivot.add(swing);
    const leaf = box(t, h, w, M.door, 0, h / 2, w / 2, { col: false, occ: false, parent: swing });
    const pg = [], bg = [];
    for (const [zc, yc, pw, ph] of panels) for (const sd of [1, -1]) { const g = new THREE.BoxGeometry(0.014, ph, pw); g.translate(sd * (t / 2 + 0.005), yc, zc); finish(g, pg); }
    for (const sd of [1, -1]) {
      let g = new THREE.SphereGeometry(0.028, 8, 6); g.translate(sd * (t / 2 + 0.03), h * 0.46, w - 0.09); finish(g, bg);
      g = new THREE.BoxGeometry(0.008, 0.1, 0.04); g.translate(sd * (t / 2 + 0.006), h * 0.46, w - 0.09); finish(g, bg);
      for (const yy of [0.14, h - 0.16]) { g = new THREE.BoxGeometry(0.012, 0.1, 0.035); g.translate(sd * (t / 2 + 0.006), yy, 0.035); finish(g, bg); }
    }
    for (const [g, m] of [[pg, L({ color: 0x3a2514 })], [bg, M.brass]]) { const mm = new THREE.Mesh(mergeGeometries(g, false), m); mm.receiveShadow = true; swing.add(mm); }
    const d = { name, pivot, leaf, t: 0, open: false, col, keep: col ? { y0: col.y0, y1: col.y1 } : null, moving: false, def, open0, hx, hz, ux, uz, nx, nz, w, blockCheck: null };
    leaf.userData = { action, label, door: d }; interact.push(leaf);
    let inOcc = false;
    const sync = () => {
      DOOR_OPEN[name] = d.t;
      if (col) { const solid = !d.open && d.t === 0; col.y0 = solid ? d.keep.y0 : -9; col.y1 = solid ? d.keep.y1 : -9; }   // the closed leaf blocks; an open one never does
      const want = !d.open && d.t < 0.05; if (want !== inOcc) { inOcc = want; if (want) occluders.push(leaf); else occluders.splice(occluders.indexOf(leaf), 1); }   // a closed leaf hides Emily's view
    };
    const apply = () => { const e = d.t * d.t * (3 - 2 * d.t); swing.rotation.y = sgn * openAng * e; sync(); };
    d.set = (v, instant = false) => { d.open = v; if (instant) { d.t = v ? 1 : 0; apply(); } else sync(); };
    d.reset = () => d.set(open0, true);
    d.update = (dt) => {
      const goal = d.open ? 1 : 0; d.moving = d.t !== goal; if (!d.moving) return;
      let nt = d.t + Math.sign(goal - d.t) * dt / 0.6; if ((goal - nt) * (goal ? 1 : -1) <= 0) nt = goal;
      if (!goal && nt < 0.04 && d.blockCheck && d.blockCheck(d)) nt = 0.04;   // never click shut on somebody standing in the doorway
      d.t = nt; apply();
    };
    // can the door be closed now? pts: [{x, z}] people near the swing area (hinge frame: s along the wall, q towards the swing side)
    d.swingBlocked = (pts, r = 0.3) => pts.some(p => { const rx = p.x - hx, rz = p.z - hz, s = rx * ux + rz * uz, q = rx * nx + rz * nz; return s > -r && s < w + r && ((q > -r && q < w + r && Math.hypot(s, q) < w + r) || Math.abs(q) < r + 0.05); });
    d.reset(); DOOR_OPEN[name] = d.t;
    doors[name] = d; return d;
  }
  const roomDoors = [];
  for (const def of DOOR_DEFS) {
    const base = def.fl ? FL2 : 0, W_ = def.b - def.a - 0.02, hingeAt = def.hinge === 'a' ? def.a + 0.01 : def.b - 0.01, dir = def.hinge === 'a' ? 1 : -1;
    const col = def.ax === 'z' ? { x0: def.pos - 0.04, x1: def.pos + 0.04, z0: def.a, z1: def.b } : { x0: def.a, x1: def.b, z0: def.pos - 0.04, z1: def.pos + 0.04 };
    Object.assign(col, { y0: base, y1: base + 2.2, crouchPass: false }); colliders.push(col);
    const o = def.ax === 'z' ? { hx: def.pos, hz: hingeAt, ux: 0, uz: dir, nx: def.sw, nz: 0 } : { hx: hingeAt, hz: def.pos, ux: dir, uz: 0, nx: 0, nz: def.sw };
    roomDoors.push(buildDoor(def.name, { ...o, w: W_, h: 2.18, y0: base, label: '扉', def, open0: def.open, col, t: 0.045, openAng: 1.65,
      panels: [[0.23, 0.55, 0.3, 0.8], [0.63, 0.55, 0.3, 0.8], [0.23, 1.58, 0.3, 0.5], [0.63, 1.58, 0.3, 0.5]] }));
  }
  const stoneD = metricM(null, 1, 1, false, 'slate_floor', 0x8a8a8a); stoneD.emissive.setHex(0x2a1e14);   // dark, but the shaft stays readable (no light reaches it)

  // cellar head under the back stair (kitchen side): a stone-lined well inside the flight's footprint, entered through a door in the stair's side panelling.
  // Dark steps drop away east behind a rope with a KEEP OUT board; boards are nailed across the flight; a collider seals the opening.
  { const zc = (CZ0 + CZ1) / 2, zl = CZ1 - CZ0, wx = BK.x0 + 0.08, ramp = (z) => (z - BK.z0) / (BK.z1 - BK.z0) * FL2, top = (z) => ramp(z) - 0.09;
    const stoneB = (x0, x1, y0, y1, z0, z1) => deco(x1 - x0, y1 - y0, z1 - z0, stoneD, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    stoneB(CX0 - 0.02, CX0, -1.7, 0, CZ0, CZ1);                                                // west wall of the well, below the sill
    stoneB(CX0, HW, -1.7, top(CZ0), CZ0 - 0.02, CZ0); stoneB(CX0, HW, -1.7, top(CZ1), CZ1, CZ1 + 0.02);   // side walls, up to the soffit
    stoneB(HW - 0.02, HW, -1.7, top(zc), CZ0, CZ1);                                                  // end wall
    stoneB(HW - 0.4, HW, -1.7, -1.3, CZ0, CZ1);                                                    // bottom landing
    { const ang = Math.atan2(FL2, BK.z1 - BK.z0), len = zl / Math.cos(ang), g = new THREE.Mesh(new THREE.BoxGeometry(HW - CX0, 0.02, len), stoneD);
      g.rotation.x = -ang; g.position.set((CX0 + HW) / 2, ramp(zc) - 0.09, zc); g.receiveShadow = true; scene.add(g); }   // dark ceiling slope following the flight above
    const capM = L({ color: 0x7a6a58, emissive: 0x3a2c1c });   // worn, paler tread edges so the flight reads in the gloom
    for (let i = 0; i < 4; i++) { const t = -0.26 * (i + 1), x0 = CX0 + 0.02 + 0.2 * i; stoneB(x0, x0 + 0.2, -1.7, t, CZ0, CZ1); deco(0.07, 0.02, zl - 0.04, capM, x0 + 0.035, t - 0.008, zc); }
    deco(0.2, 0.02, zl - 0.04, capM, HW - 0.2, -1.3 - 0.008, zc);   // five treads down (the fifth is the landing)
    const plankM = L({ color: 0x6a5238, emissive: 0x1c1610 }), planks = (rx) => { const b = deco(0.03, 0.13, 1.2, plankM, 10.5, 0.15, zc); b.rotation.x = rx; };
    planks(-0.95); planks(0.95);
    const ropeM = L({ color: 0x7a6a4a, emissive: 0x1c1810 });
    { const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), new THREE.MeshBasicMaterial({ map: haloTex('255,150,60', 0.9), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); gl.rotation.y = -Math.PI / 2; gl.position.set(HW - 0.05, -0.9, zc); gl.renderOrder = 3; gl.visible = false; scene.add(gl); cellarGlow = gl; }   // warm flicker from far below; only while the door is open
    const rx = wx + 0.03; deco(0.022, 0.022, 0.84, ropeM, rx, 1.42, zc); deco(0.01, 0.12, 0.01, ropeM, rx, 1.33, zc - 0.1); deco(0.01, 0.12, 0.01, ropeM, rx, 1.33, zc + 0.1);
    deco(0.02, 0.2, 0.36, L({ map: keepOutTex() }), rx + 0.015, 1.17, zc);
    colliders.push({ x0: BK.x0 - 0.07, x1: wx + 0.25, z0: CZ0, z1: CZ1 + 0.02, y0: 0, y1: 1.6, crouchPass: false });   // nobody climbs down (stops 0.45 m under the tread line, like the soffit boxes, so a player riding the ramp above never clips it)
    colliders.push({ x0: BK.x0, x1: HW, z0: CZ1, z1: CZ1 + 0.03, y0: 0, y1: 2.3, crouchPass: false });                // the stair's high end under the flight is sealed too (stops below the stair head)
    deco(HW - BK.x0 - TW / 2, CEIL, 0.02, M.wood, (BK.x0 + TW / 2 + HW) / 2, CEIL / 2, CZ1 + 0.03);   // panelled face of the sealed stair end, towards the kitchen
    // door casing on the kitchen side
    deco(0.024, DH + 0.05, 0.05, M.woodL, BK.x0 - TW / 2 - 0.012, (DH + 0.05) / 2, DA - 0.025); deco(0.024, DH + 0.05, 0.05, M.woodL, BK.x0 - TW / 2 - 0.012, (DH + 0.05) / 2, DB + 0.025); deco(0.024, 0.05, DB - DA + 0.1, M.woodL, BK.x0 - TW / 2 - 0.012, DH + 0.025, (DA + DB) / 2); }
  buildDoor('cellar', { hx: BK.x0, hz: DB - 0.01, ux: 0, uz: -1, nx: -1, nz: 0, w: DB - DA - 0.02, h: DH, action: 'cellar', label: '地下室の扉', openAng: 1.75, panels: [[0.43, 0.5, 0.6, 0.7], [0.43, 1.4, 0.6, 0.8]] });

  // under-stair cupboard: lining, door in the panelling (hinged at the stair-foot side), clutter, scrawl, and the cellar key on a nail lit by a stub candle
  const closetCol = { x0: G_.x0 - TW / 2, x1: G_.x0 + TW / 2, z0: CD0, z1: CD1, y0: 0, y1: CDH, crouchPass: false }; colliders.push(closetCol);
  { buildDoor('closet', { hx: G_.x0, hz: CD0, ux: 0, uz: 1, nx: -1, nz: 0, w: CD1 - CD0, h: CDH, action: 'closet', label: '階段下の物置', openAng: 1.75, panels: [[0.35, 0.34, 0.46, 0.48], [0.35, 0.93, 0.46, 0.3]],
      col: closetCol });
    deco(0.024, CDH + 0.05, 0.05, M.woodL, G_.x0 - TW / 2 - 0.012, (CDH + 0.05) / 2, CD0 - 0.025); deco(0.024, CDH + 0.05, 0.05, M.woodL, G_.x0 - TW / 2 - 0.012, (CDH + 0.05) / 2, CD1 + 0.025);
    deco(0.024, 0.05, CD1 - CD0 + 0.1, M.woodL, G_.x0 - TW / 2 - 0.012, CDH + 0.025, (CD0 + CD1) / 2);
    const rise = FL2 / G_.steps, run = (G_.z1 - G_.z0) / G_.steps, ix0 = G_.x0 + TW / 2, ix1 = HALL.x1 - TW / 2, icx = (ix0 + ix1) / 2;
    deco(ix1 - ix0, 0.012, 2.1, M.floor, icx, 0.006, 6.95);                                                 // bare boards over the hall tiles
    deco(ix1 - ix0, 1.28, 0.04, M.wood, icx, 0.64, 5.87);                                                    // bulkhead closing the low end under the flight
    for (let i = 6; i < G_.steps; i++) deco(0.02, i * rise - 0.1, run, M.wood, ix1 - 0.01, (i * rise - 0.1) / 2, G_.z0 + (i + 0.5) * run);   // east wall lining, stepped under the soffit
    // clutter, one vertex-coloured mesh
    const cl = [], vc = (g, hex, rx = 0, ry = 0, rz = 0, x = 0, y = 0, z = 0) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z); const c = new THREE.Color(hex), q = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < q.length; i += 3) { q[i] = c.r; q[i + 1] = c.g; q[i + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(q, 3)); cl.push(g); };
    const Bx = (w, h, d) => new THREE.BoxGeometry(w, h, d), Cy = (r0, r1, h, n = 8) => new THREE.CylinderGeometry(r0, r1, h, n);
    vc(Cy(0.011, 0.011, 1.55, 6), 0x5a4026, -0.05, 0, 0.07, 5.95, 0.78, 7.88); vc(Bx(0.16, 0.3, 0.05), 0x8a6a2a, -0.05, 0, 0.07, 5.93, 0.15, 7.9); vc(Bx(0.17, 0.03, 0.06), 0x2a2018, -0.05, 0, 0.07, 5.93, 0.31, 7.89);   // broom
    vc(Cy(0.15, 0.12, 0.28, 12), 0x5c5c58, 0, 0, 0, 6.42, 0.14, 7.62); vc(new THREE.CircleGeometry(0.135, 12), 0x0a0a0a, -Math.PI / 2, 0, 0, 6.42, 0.279, 7.62); vc(new THREE.TorusGeometry(0.14, 0.006, 4, 10, Math.PI), 0x3a3a38, 0, 0, 0.4, 6.42, 0.28, 7.62);   // bucket + handle
    vc(Bx(0.09, 0.035, 0.26), 0x2a1a10, 0, 0.3, 0, 6.12, 0.018, 7.42); vc(Cy(0.05, 0.056, 0.24, 8), 0x2a1a10, 0, 0, 0, 6.13, 0.15, 7.34);   // boot, standing
    vc(Bx(0.09, 0.035, 0.26), 0x3a2616, 0, -0.5, 0, 6.3, 0.04, 6.62); vc(Cy(0.05, 0.056, 0.24, 8), 0x3a2616, 0, 0, Math.PI / 2, 6.38, 0.056, 6.7);   // boot, fallen
    vc(Bx(0.04, 0.05, 0.5), 0x2a1a10, 0, 0, 0, 6.65, 1.2, 6.55);                                                                             // coat-hook rail
    for (const z of [6.35, 6.55, 6.75]) vc(Cy(0.007, 0.007, 0.06, 5), 0x1a1a1a, 0, 0, Math.PI / 2, 6.62, 1.2, z);
    vc(Bx(0.07, 0.62, 0.3), 0x2b2622, 0, 0, 0, 6.6, 0.86, 6.55); vc(Bx(0.06, 0.48, 0.07), 0x2b2622, 0, 0, 0.05, 6.585, 0.82, 6.37); vc(Bx(0.06, 0.48, 0.07), 0x2b2622, 0, 0, 0.05, 6.585, 0.82, 6.73);   // a long coat
    vc(Bx(0.05, 0.36, 0.18), 0x3a1818, 0, 0, 0, 6.63, 1.0, 6.78);                                                                           // a child's red coat, hung beside it
    vc(Cy(0.017, 0.017, 0.07, 8), 0xd8cfb0, 0, 0, 0, 6.6, 0.645, 7.05); vc(Cy(0.03, 0.02, 0.01, 8), 0xc8bf9e, 0, 0, 0, 6.6, 0.612, 7.05);       // stub candle and its wax
    vc(Cy(0.004, 0.004, 0.05, 5), 0x1a1a1a, 0, 0, Math.PI / 2, 6.655, 1.105, 7.05);                                                         // nail
    // the doll's arm: porcelain, broken at the elbow, lace cuff, curled fingers
    {  const parts = []; const add = (g, hex, x = 0) => { g.translate(x, 0, 0); parts.push([g, hex]); };
      add(Cy(0.017, 0.014, 0.18, 8).rotateZ(Math.PI / 2), 0xd9c4b0, 0); add(Bx(0.05, 0.016, 0.045), 0xe0cdb9, 0.115); add(Cy(0.02, 0.02, 0.035, 8).rotateZ(Math.PI / 2), 0xe6e0d0, -0.07); add(Cy(0.012, 0.014, 0.012, 6).rotateZ(Math.PI / 2), 0x2a1c14, -0.095);
      for (let k = 0; k < 4; k++) add(Bx(0.035, 0.008, 0.008).translate(0, 0, (k - 1.5) * 0.011), 0xdcc8b4, 0.158);
      parts.forEach(([g, hex]) => vc(g, hex, 0, 0.6, 0, 6.42, 0.022, 7.18)); }
    { const m = new THREE.Mesh(mergeGeometries(cl, false), L({ vertexColors: true })); m.receiveShadow = true; scene.add(m); }
    // key: ring, shaft, two teeth in one mesh; hidden on pickup
    { const parts = [new THREE.TorusGeometry(0.03, 0.007, 6, 12).rotateY(Math.PI / 2).translate(0, 0.075, 0), new THREE.CylinderGeometry(0.006, 0.006, 0.15, 6), new THREE.BoxGeometry(0.008, 0.03, 0.03).translate(0, -0.06, 0.016), new THREE.BoxGeometry(0.008, 0.015, 0.022).translate(0, -0.028, 0.013)];
      const km = new THREE.Mesh(mergeGeometries(parts.map(g => g.index ? g.toNonIndexed() : g), false), L({ color: 0xc09a40, emissive: 0x3a2808 })); km.position.set(6.648, 1.0, 7.05); scene.add(km); keyMesh = km; }
    hit(0.14, 0.3, 0.16, 6.64, 0.98, 7.05, 'key', '地下室の鍵');
    // candle flame (animated with the others) and the warm glow it throws up the wall onto the key
    const flame = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.035, 0.02), B({ color: 0xffd27a })); flame.position.set(6.6, 0.7, 7.05); scene.add(flame); keyFlame = flame;
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial({ map: haloTex('255,160,70', 0.7), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); glow.rotation.y = -Math.PI / 2; glow.position.set(6.672, 0.85, 7.05); glow.renderOrder = 3; scene.add(glow);
    // the child's scrawl on the back panel
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.78), decalMEarly(scrawlTex(), { color: 0xe0d8c8 })); scr.rotation.y = Math.PI; scr.position.set(icx, 0.92, 7.99); scr.renderOrder = 2; scene.add(scr);
  }

  // ---------- parlour: fireplace (the way in and out), candle tree, Emily's settee ----------
  const fz = 2.6;
  box(0.45, CEIL, 0.5, M.wall, 0.225, CEIL / 2, fz - 0.95); box(0.45, CEIL, 0.5, M.wall, 0.225, CEIL / 2, fz + 0.95);
  box(0.45, CEIL - 1.15, 1.4, M.wall, 0.225, 1.15 + (CEIL - 1.15) / 2, fz);
  TAG = 'fireplace'; deco(0.32, 1.15, 1.7, M.marble, 0.42, 0.575, fz); deco(0.3, 0.72, 0.86, L({ map: brickTex }), 0.5, 0.36, fz); TAG = null;
  const embers = deco(0.18, 0.08, 0.55, B({ color: 0xff6a20 }), 0.62, 0.06, fz);
  TAG = 'fireplace'; deco(0.04, 0.04, 0.9, M.iron, 0.7, 0.04, fz); deco(0.42, 0.07, 1.9, M.woodL, 0.47, 1.18, fz); TAG = null;
  const gilt = L({ color: 0x8a6a2a }), ptexA = portraitTex(0), ptexB = portraitTex(8), ptexC = portraitTex(-6);
  const portrait = (tex, x, y, z, ry, w = 0.5, h = 0.625) => {   // oil portrait in a gilt ogee frame, facing +x (ry=PI/2) or -x (ry=-PI/2)
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex, color: 0xb0a090 })); pm.position.set(x, y, z); pm.rotation.y = ry; scene.add(pm);
    const n = Math.sign(ry), f = 0.06, g = [[0.015, h + 2 * f, 0, (h + 2 * f) * 0 + 0, 0]];
    for (const [dz, dy, sw, sh] of [[(w + f) / 2, 0, f, h + 2 * f], [-(w + f) / 2, 0, f, h + 2 * f], [0, (h + f) / 2, w, f], [0, -(h + f) / 2, w, f]]) dmesh(new THREE.BoxGeometry(0.03, sh, sw), gilt, x - n * 0.005, y + dy, z + dz);
    return pm;
  };
  portrait(ptexA, 0.52, 1.82, fz, Math.PI / 2, 0.62, 0.78);
  deco(0.04, 0.84, 0.7, L({ color: 0x1a120c }), 0.5, 1.82, fz);
  deco(0.16, 0.28, 0.22, M.wood, 0.45, 1.36, fz);
  hit(0.5, 1.2, 1.4, 0.75, 0.6, fz, 'fireplace', '暖炉');
  [[-0.5, 0], [-0.3, 1], [0.15, 2]].forEach(([dz, v], i) => dmesh(new THREE.BoxGeometry(0.012, 0.11, 0.08), L({ map: cardTex(v) }), 0.5, 1.275, fz + dz, 0, 0, 0).rotation.set(0, 0.2 - i * 0.2, 0.12 * (i - 1)));
  // tree
  const tx = 3.15, tz = 0.95;
  TAG = 'tree';
  box(0.4, 0.3, 0.4, L({ color: 0x5a2a18 }), tx, 0.15, tz);
  const mTree = L({ color: 0x1e3220 }), mTreeD = L({ color: 0x16261a });
  [[0.8, 0.7, 0.55], [0.66, 0.65, 0.95], [0.52, 0.6, 1.32], [0.34, 0.55, 1.66], [0.16, 0.4, 1.95]].forEach(([r, h, y], i) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), i % 2 ? mTree : mTreeD); c.position.set(tx, y, tz); c.rotation.y = i * 0.6; c.castShadow = true; scene.add(c); occluders.push(c); tagPush(c);
  });
  colliders.push({ x0: tx - 0.55, x1: tx + 0.55, z0: tz - 0.55, z1: tz + 0.55, y0: 0, y1: 2.2 });
  const candleFlames = [];
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4, lvl = i % 5, r = [0.7, 0.58, 0.44, 0.29, 0.14][lvl] - 0.04, y = [0.5, 0.86, 1.22, 1.56, 1.86][lvl];
    const x = tx + Math.cos(a) * r, z = tz + Math.sin(a) * r;
    deco(0.025, 0.07, 0.025, M.cream, x, y, z); candleFlames.push(deco(0.02, 0.035, 0.02, B({ color: 0xffd27a }), x, y + 0.055, z));
  }
  deco(0.07, 0.12, 0.02, B({ color: 0xf0d070 }), tx, 2.17, tz);
  TAG = null;
  hit(1.2, 0.5, 1.2, tx - 0.25, 0.25, tz + 0.55, 'tree', 'クリスマスツリー');
  const presentTree = new THREE.Group(); scene.add(presentTree); presentTree.position.set(tx - 0.5, 0, tz + 0.65); presentTree.visible = false;
  deco(0.3, 0.22, 0.3, L({ color: 0x1f4a2e }), 0, 0.11, 0, presentTree); deco(0.31, 0.23, 0.05, L({ color: 0xd8b060 }), 0, 0.11, 0, presentTree); deco(0.05, 0.23, 0.31, L({ color: 0xd8b060 }), 0, 0.11, 0, presentTree);
  // settee (head end towards the door)
  const sx = 1.75, sz = 4.4;
  TAG = 'sofa';
  box(1.8, 0.42, 0.75, M.sett, sx, 0.31, sz); box(1.8, 0.6, 0.16, M.settD, sx, 0.7, sz + 0.32);
  box(0.18, 0.42, 0.75, M.settD, sx - 0.9, 0.62, sz); box(0.18, 0.42, 0.75, M.settD, sx + 0.9, 0.62, sz);
  TAG = null;
  // a soft wool blanket over a small sleeping body, and a lace pillow
  const blanket = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.72, 6, 14), M.blanket); blanket.rotation.z = Math.PI / 2; blanket.scale.set(1, 1, 0.55);
  blanket.position.set(sx - 0.15, 0.62, sz - 0.02); blanket.castShadow = true; blanket.receiveShadow = true; scene.add(blanket);
  const pillow = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.24, 6, 12), M.lace); pillow.rotation.x = Math.PI / 2; pillow.scale.set(1.3, 1, 0.6);
  pillow.position.set(sx + 0.55, 0.62, sz); scene.add(pillow);
  rug(2.6, 2.0, 1.9, 0, 2.6);
  TAG = 'armchair'; box(0.75, 0.42, 0.75, M.settD, 1.0, 0.3, 0.75); box(0.75, 0.62, 0.14, M.sett, 1.0, 0.82, 0.44);
  box(0.14, 0.3, 0.75, M.sett, 0.67, 0.62, 0.75); box(0.14, 0.3, 0.75, M.sett, 1.33, 0.62, 0.75); TAG = null;
  const ttx = 1.15, ttz = 3.35;
  box(0.36, 0.64, 0.36, M.wood, ttx, 0.32, ttz, { occ: false });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 10), M.woodL); top.position.set(ttx, 0.66, ttz); scene.add(top);
  deco(0.26, 0.02, 0.26, M.cream, ttx, 0.69, ttz);
  const pies = []; [[-0.06, 0.03], [0.05, -0.04], [0.02, 0.07]].forEach(([dx, dz]) => pies.push(deco(0.08, 0.03, 0.08, L({ color: 0x9a6a3a }), ttx + dx, 0.715, ttz + dz)));
  const sherry = deco(0.04, 0.1, 0.04, L({ color: 0x7a2a20 }), ttx + 0.15, 0.73, ttz - 0.05);
  hit(0.34, 0.3, 0.24, ttx + 0.02, 0.75, ttz - 0.06, 'pies', 'ミンスパイ');   // kept narrow: the charity tin (clue 7) sits on the same table
  // curtains you can hide behind
  { // pleated curtains, tied back, with a fringed pelmet and a lace net
    const curtM = L({ color: 0x4a1618, side: THREE.DoubleSide });
    for (const [cx, dir] of [[0.72, 1], [2.88, -1]]) {
      const g = new THREE.PlaneGeometry(0.5, 2.2, 28, 14), ps = g.attributes.position;
      for (let i = 0; i < ps.count; i++) {
        const x = ps.getX(i), y = ps.getY(i), pinch = 1 - 0.5 * Math.exp(-(((y + 0.2) / 0.2) ** 2)), u = (x + 0.25) * pinch;
        ps.setXYZ(i, u * 0.9 * 1 - 0.25 + (1 - pinch) * 0.12 * dir, y, Math.sin(x * 40) * 0.035 * (0.6 + 0.4 * pinch) + (y < -0.2 ? 0 : 0.0));
      }
      g.computeVertexNormals(); const m = new THREE.Mesh(g, curtM); m.position.set(cx + dir * 0.08, 1.6, 0.1); scene.add(m);
    }
    deco(2.5, 0.22, 0.16, L({ color: 0x3a1214 }), 1.8, 2.68, 0.12); deco(2.5, 0.07, 0.03, L({ color: 0x8a6a2a }), 1.8, 2.52, 0.2);
    const lace = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.55), L({ color: 0x8a8478, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false })); lace.position.set(1.8, 1.55, 0.05); scene.add(lace);
  }
  const curtainHide = deco(1.6, 2.2, 0.1, L({ color: 0x3e1214, transparent: true, opacity: 0.0 }), 1.8, 1.4, 0.32);
  hides.push({ id: 'curtain', label: 'カーテンの裏', x: 1.8, z: 0.32, y: 0, yaw: 0, exit: { x: 1.8, z: 1.1 }, mesh: curtainHide });
  blob(sx, sz, 2.4, 1.1); blob(1.0, 0.75, 1.0, 1.0); blob(ttx, ttz, 0.7, 0.7); blob(tx, tz, 1.7, 1.7);

  // ---------- hall ----------
  TAG = 'hallstand'; box(0.35, 1.9, 0.35, M.wood, 4.55, 0.95, 1.0); deco(0.3, 0.12, 0.3, L({ color: 0x1a1410 }), 4.55, 1.75, 1.0); TAG = null;
  deco(1.0, 0.005, 3.6, L({ color: 0x3a1a18 }), 5.25, 0.006, 2.0);
  TAG = 'plantstand'; box(0.3, 0.8, 0.3, M.wood, 4.45, 0.4, 6.5); deco(0.2, 0.5, 0.2, L({ color: 0x2a4a2a }), 4.45, 1.0, 6.5); TAG = null; // plant stand

  // ---------- study: books, desk, grandfather clock you can hide in ----------
  TAG = 'bookcases'; for (let i = 0; i < 3; i++) { box(0.4, 2.2, 1.2, M.wood, 0.2, 1.1, 6.6 + i * 1.3); for (let r = 0; r < 4; r++) for (let k = 0; k < 8; k++) deco(0.05, 0.3, 0.12, L({ color: [0x5a1a1a, 0x1a3a2a, 0x3a2a1a, 0x2a2a4a][(k + r) % 4] }), 0.42, 0.5 + r * 0.5, 6.1 + i * 1.3 + k * 0.14); } TAG = null;
  TAG = 'desk'; box(1.4, 0.08, 0.8, M.woodL, 2.4, 0.76, 8.6); deco(1.2, 0.004, 0.62, L({ map: deskTex() }), 2.4, 0.802, 8.6); box(1.3, 0.7, 0.7, M.wood, 2.4, 0.36, 8.6, { crouchPass: true });
  deco(0.3, 0.03, 0.22, L({ color: 0x6a2a24 }), 2.1, 0.82, 8.7); deco(0.26, 0.012, 0.2, M.cream, 2.1, 0.84, 8.7); deco(0.04, 0.05, 0.04, B({ color: 0x0a0a0a }), 2.7, 0.83, 8.45); deco(0.01, 0.12, 0.01, M.cream, 2.74, 0.9, 8.45);
  { const lg = new THREE.LatheGeometry([[0.001, 0.0], [0.06, 0.0], [0.07, 0.02], [0.03, 0.12], [0.012, 0.16], [0.012, 0.2]].map(([r, y]) => new THREE.Vector2(r, y)), 14); const lamp = new THREE.Mesh(lg, M.brass); lamp.position.set(2.4, 0.804, 8.6); scene.add(lamp);
    const sh = new THREE.Mesh(new THREE.LatheGeometry([[0.03, 0.17], [0.11, 0.17], [0.13, 0.24], [0.08, 0.31], [0.03, 0.31]].map(([r, y]) => new THREE.Vector2(r, y)), 14), B({ color: 0x9bd29a, side: THREE.DoubleSide })); sh.position.set(2.4, 0.804, 8.6); scene.add(sh); } TAG = null;
  TAG = 'clock'; const clock = box(0.55, 2.1, 0.45, M.wood, 3.85, 1.05, 10.6); deco(0.36, 0.36, 0.02, M.cream, 3.85, 1.75, 10.36); deco(0.02, 0.5, 0.02, M.brass, 3.85, 1.2, 10.36); TAG = null;
  hides.push({ id: 'clock', label: '柱時計の中', x: 3.85, z: 10.6, y: 0, yaw: 0, exit: { x: 3.4, z: 9.7 }, mesh: clock });
  rug(2.2, 1.6, 2.2, 0, 8.3);

  // ---------- dining room ----------
  TAG = 'diningtable'; box(1.0, 0.06, 2.4, M.woodL, 8.9, 0.76, 2.9, { crouchPass: true });
  [[-0.42, -1.1], [0.42, -1.1], [-0.42, 1.1], [0.42, 1.1]].forEach(([dx, dz]) => box(0.06, 0.73, 0.06, M.wood, 8.9 + dx, 0.36, 2.9 + dz, { occ: false }));
  const cloth = deco(1.1, 0.45, 2.5, M.cloth, 8.9, 0.56, 2.9); occluders.push(cloth); deco(1.12, 0.07, 2.52, L({ color: 0x8a8272 }), 8.9, 0.365, 2.9); TAG = null;
  TAG = 'chairs'; for (let k = 0; k < 3; k++) { box(0.4, 0.9, 0.4, M.wood, 8.1, 0.45, 2.0 + k * 0.9); box(0.4, 0.9, 0.4, M.wood, 9.7, 0.45, 2.0 + k * 0.9); } TAG = null;
  deco(0.06, 0.3, 0.06, M.brass, 8.9, 0.95, 2.9); deco(0.03, 0.06, 0.03, B({ color: 0xffd27a }), 8.9, 1.12, 2.9);
  TAG = 'sideboard'; box(0.5, 0.9, 1.8, M.wood, 10.7, 0.45, 3.4);    // sideboard
  deco(0.3, 0.1, 0.5, L({ color: 0xb08a50 }), 10.65, 0.95, 3.0); TAG = null;   // the roast goose's leftovers
  box(0.4, CEIL, 1.6, M.wallD, 10.8, CEIL / 2, 1.0);                  // chimney breast
  TAG = 'diningfire'; deco(0.3, 1.0, 1.4, M.marble, 10.55, 0.5, 1.0); deco(0.25, 0.6, 0.7, M.dark, 10.52, 0.3, 1.0); TAG = null;
  blob(8.9, 2.9, 1.6, 3.0);
  deco(0.34, 0.05, 1.55, M.marble, 10.45, 1.22, 1.0);                                 // mantel shelf
  { const vcx = (g, hex) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const c = new THREE.Color(hex), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
    const gg = [], gb = (w, h, d, x, y, z, hex) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); gg.push(vcx(g, hex)); };
    for (let i = 0; i < 5; i++) gb(0.012, 0.22, 0.012, 10.47, 0.29, 0.78 + i * 0.11, 0x1a1816);   // grate bars
    gb(0.014, 0.014, 0.5, 10.44, 0.19, 1.0, 0x1a1816); gb(0.014, 0.014, 0.5, 10.44, 0.4, 1.0, 0x1a1816);   // front rails
    gb(0.14, 0.05, 0.22, 10.5, 0.2, 1.0, 0x3a1606);                                      // fire bed
    const gm = new THREE.Mesh(mergeGeometries(gg, false), L({ vertexColors: true, emissive: 0x0c0c10 })); gm.receiveShadow = true; root.add(gm); }
  deco(0.03, 0.78, 0.82, L({ color: 0x0a0a0a }), 10.58, 0.39, 1.0);
  deco(1.0, 0.03, 2.4, L({ color: 0x101216 }), 10.1, 0.015, 1.0);   // slate hearth slab (neutral, keeps the floor warmth out of the grate)
  { const tg = [], tc = (g, hex) => { g = g.toNonIndexed(); g.deleteAttribute('uv'); const c = new THREE.Color(hex), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); tg.push(g); };
    const gl = [], pr = [[0.001, 0], [0.03, 0], [0.03, 0.06], [0.04, 0.1], [0.035, 0.12]].map(([r, y]) => new THREE.Vector2(r, y));
    for (const px of [8.6, 9.2]) for (const pz of [2.1, 3.7]) {
      let g = new THREE.CylinderGeometry(0.12, 0.12, 0.004, 16); g.translate(px, 0.79, pz); tc(g, 0xf2eee4);
      g = new THREE.TorusGeometry(0.114, 0.006, 4, 20); g.rotateX(Math.PI / 2); g.translate(px, 0.793, pz); tc(g, 0x2a2a30);   // dark rim ring
      for (const dx of [-0.17, 0.17]) { g = new THREE.BoxGeometry(0.01, 0.003, 0.2); g.translate(px + dx, 0.791, pz); tc(g, 0x5a5a5a); }
      const w = new THREE.LatheGeometry(pr, 8); w.translate(px + 0.08, 0.79, pz - 0.15); gl.push(w.toNonIndexed());
    }
    const tm = new THREE.Mesh(mergeGeometries(tg, false), L({ vertexColors: true })); tm.receiveShadow = true; root.add(tm);
    const wgm = new THREE.Mesh(mergeGeometries(gl.map(g => { g.deleteAttribute('uv'); return g; }), false), L({ color: 0xc8d4e0, transparent: true, opacity: 0.5, depthWrite: false })); root.add(wgm);
    const dec = new THREE.LatheGeometry([[0.001, 0], [0.05, 0], [0.055, 0.04], [0.03, 0.12], [0.018, 0.2], [0.024, 0.22]].map(([r, y]) => new THREE.Vector2(r, y)), 10); dmesh(dec, L({ color: 0x2a0e10 }), 8.9, 0.79, 3.3); }

  // ---------- kitchen ----------
  TAG = 'range'; box(1.4, 0.9, 0.6, M.iron, 7.9, 0.45, 10.65); deco(1.2, 1.4, 0.5, M.dark, 7.9, 1.6, 10.7);
  deco(0.4, 0.2, 0.04, B({ color: 0x6a2a10 }), 7.9, 0.35, 10.33); TAG = null;
  TAG = 'kitchentable'; box(1.4, 0.06, 0.9, L({ color: 0x9a8460 }), 8.0, 0.75, 8.0, { crouchPass: true });
  [[-0.6, -0.38], [0.6, -0.38], [-0.6, 0.38], [0.6, 0.38]].forEach(([dx, dz]) => box(0.06, 0.72, 0.06, M.wood, 8.0 + dx, 0.36, 8.0 + dz, { occ: false }));
  const kcloth = deco(1.46, 0.4, 0.96, L({ color: 0xc8c0b0, transparent: true, opacity: 0.85 }), 8.0, 0.6, 8.0); occluders.push(kcloth); TAG = null;
  const jugG = new THREE.LatheGeometry([[0.001, 0], [0.04, 0], [0.05, 0.03], [0.052, 0.09], [0.04, 0.15], [0.034, 0.165], [0.042, 0.175], [0.04, 0.18]].map(([r, y]) => new THREE.Vector2(r, y - 0.09)), 12);
  const milk = deco(0.08, 0.2, 0.08, L({ color: 0xc8bfa8 }), 7.7, 0.88, 7.9); milk.geometry = jugG; milk.position.y = 0.87;
  // table dressing: loaf, bread knife, three cups, tin lid, candle stub
  dmesh(new THREE.CapsuleGeometry(0.05, 0.2, 4, 8), L({ color: 0x9a6a38 }), 8.25, 0.835, 7.8, 0, 0.4, Math.PI / 2);
  dmesh(new THREE.BoxGeometry(0.3, 0.008, 0.03), L({ color: 0x8a8a88 }), 8.3, 0.784, 8.12, 0, -0.2, 0);
  [[7.85, 8.25], [8.05, 8.3], [8.45, 7.95]].forEach(([x, z]) => dmesh(new THREE.CylinderGeometry(0.04, 0.032, 0.07, 10), L({ color: 0xd8d2c4 }), x, 0.815, z));
  dmesh(new THREE.CylinderGeometry(0.045, 0.045, 0.008, 10), L({ color: 0x7a7a78 }), 7.75, 0.784, 8.15);
  dmesh(new THREE.CylinderGeometry(0.02, 0.02, 0.07, 8), L({ color: 0xd8cfae }), 8.15, 0.815, 7.65);
  // D1: candle flame + halo on the table, ember fan on the floor before the range, moon-pool under the window
  { const fl = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), B({ color: 0xffc070 })); fl.scale.y = 1.6; fl.position.set(8.15, 0.875, 7.65); scene.add(fl);
    const hs = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex('255,170,90', 0.4), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.35, fog: false, color: 0x8a5020 })); hs.scale.set(0.4, 0.4, 1); hs.position.set(8.15, 0.89, 7.65); scene.add(hs);
    const ef = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.0), new THREE.MeshBasicMaterial({ color: 0x8a3a10, map: haloTex('255,255,255', 1), blending: THREE.AdditiveBlending, transparent: true, opacity: 0.5, depthWrite: false, fog: false }));
    ef.rotation.x = -Math.PI / 2; ef.position.set(7.9, 0.012, 9.85); ef.renderOrder = 3; scene.add(ef);
    const kp = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.5), new THREE.MeshBasicMaterial({ map: moonPoolTex(), opacity: 0.3, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false }));
    kp.rotation.x = -Math.PI / 2; kp.position.set(8.5, 0.007, D - 0.9); kp.renderOrder = 3; scene.add(kp); }
  // boots by the back door, coal scuttles, slate and chalk
  [[9.1, 10.7, 0.3], [9.3, 10.55, -0.4]].forEach(([x, z, r]) => { dmesh(new THREE.BoxGeometry(0.1, 0.15, 0.26), L({ color: 0x1c1410 }), x, 0.075, z, 0, r, 0); dmesh(new THREE.BoxGeometry(0.1, 0.07, 0.1), L({ color: 0x1c1410 }), x + Math.sin(r) * 0.13, 0.035, z + Math.cos(r) * 0.13, 0, r, 0); });
  const scut = (x, y, z) => { dmesh(new THREE.CylinderGeometry(0.11, 0.15, 0.3, 9), M.iron, x, y + 0.15, z); dmesh(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 9), L({ color: 0x050505 }), x, y + 0.29, z); };
  scut(0.5, 0, 4.0);
  hit(0.4, 0.4, 0.4, 7.7, 0.9, 7.9, 'milk', '牛乳');
  TAG = 'pantry'; const pantry = box(0.65, 2.1, 0.6, M.wood, 7.15, 1.05, 5.9); TAG = null;
  hides.push({ id: 'pantry', label: '食料棚の中', x: 7.15, z: 5.9, y: 0, yaw: Math.PI, exit: { x: 7.3, z: 6.8 }, mesh: pantry });
  blob(8.0, 8.0, 1.7, 1.2);

  // ---------- nursery ----------
  const nf = FL2;
  box(0.4, CEIL, 0.5, M.wallN, 0.2, nf + CEIL / 2, fz - 0.75); box(0.4, CEIL, 0.5, M.wallN, 0.2, nf + CEIL / 2, fz + 0.75);
  box(0.4, CEIL - 0.95, 1.0, M.wallN, 0.2, nf + 0.95 + (CEIL - 0.95) / 2, fz);
  TAG = 'nurseryfire'; deco(0.25, 0.95, 1.4, M.marble, 0.33, nf + 0.475, fz); deco(0.22, 0.55, 0.6, M.dark, 0.38, nf + 0.28, fz); deco(0.34, 0.06, 1.6, M.woodL, 0.38, nf + 0.98, fz); TAG = null;
  const stocking = new THREE.Group(); scene.add(stocking); stocking.position.set(0.58, nf + 0.7, fz + 0.3); stocking.scale.setScalar(1.4);
  deco(0.05, 0.34, 0.13, M.red, 0, 0, 0, stocking); deco(0.05, 0.11, 0.22, M.red, 0, -0.16, 0.06, stocking); deco(0.055, 0.08, 0.14, M.cream, 0, 0.17, 0, stocking);
  const letter = deco(0.01, 0.1, 0.08, L({ color: 0xe8dcc0 }), 0.03, 0.2, -0.02, stocking);
  const stockingPresent = new THREE.Group(); stocking.add(stockingPresent); stockingPresent.position.set(0.02, 0.24, 0.02); stockingPresent.visible = false;   // the four sack gifts are built below (after the doll face texture)
  hit(0.8, 1.5, 1.4, 0.8, nf + 0.9, fz + 0.2, 'stocking', '靴下');
  deco(0.03, 0.78, 0.82, L({ color: 0x0a0a0a }), 0.415, nf + 0.39, 2.6);
  // bed you can crawl under (crouch)
  box(1.9, 0.06, 1.3, M.wood, 3.15, nf + 0.55, 4.78, { crouchPass: true }); TAG = 'bed';
  deco(1.55, 0.12, 0.95, M.cream, 3.3, nf + 0.57, 4.85); deco(0.35, 0.1, 0.85, M.lace, 3.95, nf + 0.67, 4.85);
  deco(0.06, 0.9, 1.0, M.iron, 4.12, nf + 0.45, 4.85); deco(0.06, 0.6, 1.0, M.iron, 2.48, nf + 0.3, 4.85);
  const bedskirt = deco(1.6, 0.3, 1.02, L({ color: 0x7a5a5a }), 3.3, nf + 0.3, 4.85); TAG = null; occluders.push(bedskirt); bedskirt.visible = true;
  TAG = 'wardrobe'; const wardrobe = box(0.6, 2.1, 1.0, M.wood, 3.85, nf + 1.05, 1.4); TAG = null;
  hides.push({ id: 'wardrobe', label: '衣装だんすの中', x: 3.85, z: 1.4, y: nf, yaw: Math.PI / 2, exit: { x: 3.1, z: 1.4 }, mesh: wardrobe });
  TAG = 'rockinghorse'; box(0.25, 0.55, 0.8, L({ color: 0x8a6a4a }), 1.0, nf + 0.4, 1.0); TAG = null;
  TAG = 'nightstand'; box(0.4, 0.55, 0.4, M.wood, 3.5, nf + 0.275, 3.0, { occ: false });
  const lantern = deco(0.1, 0.16, 0.1, B({ color: 0xffc070 }), 3.5, nf + 0.64, 3.0); TAG = null;
  rug(1.8, 1.4, 1.9, nf, 2.6);
  const ragM = L({ map: ragTex() }), runM = L({ map: runnerTex() }); runM.map.repeat.set(1, 4);
  deco(1.2, 0.01, 0.9, ragM, 1.9, nf + 0.005, 8.4);                                   // playroom rag rug
  deco(0.7, 0.008, 5.6, runM, 5.5, nf + 0.004, 4.6);                                  // landing runner
  deco(0.55, 0.01, 0.4, L({ map: ragTex() }), 2.0, nf + 0.006, 4.1);                  // nursery braided mat

  // ---------- playroom: the shelf of identical dolls, the big doll in the chair ----------
  box(0.3, 0.05, 2.6, invis, 0.2, nf + 1.15, 7.6, { occ: false }); box(0.3, 0.05, 2.6, invis, 0.2, nf + 1.7, 7.6, { occ: false });   // collider boxes stay, shelves drawn at 1.05 / 1.6
  deco(0.3, 0.05, 2.6, M.woodL, 0.2, nf + 1.05, 7.6); deco(0.3, 0.05, 2.6, M.woodL, 0.2, nf + 1.6, 7.6);
  const dollHeads = [], dollFace = faceTex(true, 1);
  // bell-skirt doll: one lathe + two arms + a lace collar, merged; 12 instances with faded dress tints
  const dollBodyG = (() => {
    const lg = new THREE.LatheGeometry([[0.001, 0], [0.075, 0], [0.072, 0.03], [0.055, 0.09], [0.035, 0.14], [0.028, 0.18]].map(([r, y]) => new THREE.Vector2(r, y)), 12);
    const gs = [lg.toNonIndexed()];
    for (const sd of [1, -1]) { const a = new THREE.CapsuleGeometry(0.012, 0.07, 2, 5); a.rotateX(sd * 0.5); a.translate(0, 0.13, sd * 0.045); gs.push(a.toNonIndexed()); }
    const col = new THREE.TorusGeometry(0.03, 0.007, 4, 10); col.rotateX(Math.PI / 2); col.translate(0, 0.18, 0); gs.push(col.toNonIndexed());
    gs.forEach(g => { g.deleteAttribute('uv'); }); return mergeGeometries(gs, false);
  })();
  const dollIM = new THREE.InstancedMesh(dollBodyG, L({ color: 0xffffff }), 12); dollIM.receiveShadow = true; scene.add(dollIM);
  const dressTints = [0x8a5a4a, 0x4a5a6a, 0xb0a8a0].map(c => new THREE.Color(c));
  for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) {
    const k = r * 6 + i, z = 6.5 + i * 0.42 + (r ? 0.05 : 0), y = nf + (r ? 1.625 : 1.075), fallen = false, tilt = k === 3 ? 0.4 : k === 8 ? -0.4 : 0;
    const lean = tilt || (((k * 37) % 13) / 13 - 0.5) * 0.21;
    tmpO.position.set(0.22, y + (fallen ? 0.05 : 0), z); tmpO.rotation.set(fallen ? -1.35 : (k === 3 ? 0.4 : 0), 0, fallen ? 0 : lean); tmpO.scale.setScalar(1 + (((k * 53) % 11) / 10 - 0.5) * 0.2); tmpO.updateMatrix();
    dollIM.setMatrixAt(k, tmpO.matrix); dollIM.setColorAt(k, dressTints[k % 3]);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), L({ map: dollFace })); h.position.set(0, 0.245, 0).applyMatrix4(tmpO.matrix); h.rotation.y = Math.PI / 2; scene.add(h); dollHeads.push(h);
  }
  dollIM.instanceColor.needsUpdate = true; dollIM.frustumCulled = false; tmpO.rotation.set(0, 0, 0);
  hit(0.5, 1.2, 2.7, 0.4, nf + 1.5, 7.6, 'dolls', '人形の棚');
  dmesh(new THREE.BoxGeometry(0.22, 0.016, 0.3), L({ color: 0x20262a }), 2.1, nf + 0.02, 8.2, 0, 0.3, 0); dmesh(new THREE.BoxGeometry(0.06, 0.012, 0.012), M.cream, 2.15, nf + 0.03, 8.25, 0, 0.9, 0);
  TAG = 'dollchair'; box(0.6, 0.45, 0.6, M.wood, 2.9, nf + 0.22, 9.9); box(0.6, 0.6, 0.12, M.wood, 2.9, nf + 0.75, 10.15); TAG = null;
  const bigDoll = new THREE.Group(); scene.add(bigDoll); bigDoll.position.set(2.9, nf + 0.45, 9.85);
  { const bm = new THREE.Mesh(dollBodyG, L({ color: 0xb8a890 })); bm.scale.setScalar(2.2); bm.position.y = 0.0; bigDoll.add(bm); }
  const bigHead = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), L({ map: dollFace })); bigHead.position.y = 0.55; bigHead.rotation.y = Math.PI; bigDoll.add(bigHead);
  { const bon = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), L({ color: 0xd0c4aa, side: THREE.DoubleSide })); bon.position.y = 0.02; bon.rotation.x = -0.25; bigHead.add(bon);
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.014, 5, 12, Math.PI), L({ color: 0xd0c4aa })); brim.position.set(0, 0.03, 0.05); brim.rotation.set(-0.2, Math.PI, 0); bigHead.add(brim); }
  hit(0.7, 1.0, 0.7, 2.9, nf + 0.6, 9.85, 'bigdoll', '大きな人形');
  TAG = 'toychest'; const chest = box(1.0, 0.6, 0.55, L({ color: 0x5a3a24 }), 1.4, nf + 0.3, 10.6); TAG = null;
  hides.push({ id: 'chest', label: 'おもちゃ箱の中', x: 1.4, z: 10.6, y: nf - 0.55, yaw: 0, exit: { x: 1.4, z: 9.7 }, mesh: chest });
  { const fd = new THREE.Group(); fd.position.set(1.55, nf + 0.1, 9.95); fd.rotation.set(Math.PI / 2, 0, 0.5, 'YXZ');   // D5: a doll lying face-down by the chest
    fd.add(new THREE.Mesh(dollBodyG, L({ color: 0x8a5a4a }))); const fh = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), L({ map: dollFace })); fh.position.y = 0.245; fd.add(fh); scene.add(fd); }
  TAG = 'dollhouse'; box(0.5, 0.8, 0.9, invis, 0.42, nf + 0.4, 7.5); TAG = null;        // collider only; the doll's house is built procedurally below
  { // two merged meshes: plinth/roof (vertex colours) + a canvas facade box, facing +x; stands on the floor under the shelves
    const vc = (g, hex) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const c = new THREE.Color(hex), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
    const wg = [], X = 0.42, Z = 7.5;
    const bx = (w, h, d, x, y, z, hex) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); wg.push(vc(g, hex)); };
    bx(0.46, 0.08, 0.86, X, nf + 0.04, Z, 0x2a1a12);                                  // dark plinth
    const sh = new THREE.Shape(); sh.moveTo(-0.23, 0); sh.lineTo(0.23, 0); sh.lineTo(0, 0.3); sh.closePath();   // 2-slope prism, 0.03 eave overhang
    const rg = new THREE.ExtrudeGeometry(sh, { depth: 0.86, bevelEnabled: false }); rg.translate(X, nf + 0.63, Z - 0.43); wg.push(vc(rg, 0x2a2a30));
    bx(0.06, 0.12, 0.06, X - 0.06, nf + 0.9, Z + 0.22, 0x5a2a1e);                      // chimney
    const wm = new THREE.Mesh(mergeGeometries(wg, false), L({ vertexColors: true })); wm.receiveShadow = true; scene.add(wm);
    const dark = L({ color: 0x2a1a14 });
    const fm = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.55, 0.8), [L({ map: dollFacade() }), dark, dark, dark, dark, dark]); fm.position.set(X, nf + 0.355, Z); fm.receiveShadow = true; scene.add(fm);
  }
  // landing: pier mirror and a chair
  const mirror = deco(0.05, 1.8, 0.7, M.brass, HALL.x0 + 0.08, nf + 1.15, 6.4); deco(0.05, 1.66, 0.58, new THREE.MeshStandardMaterial({ color: 0x1a2026, roughness: 0.15, metalness: 0.2 }), HALL.x0 + 0.1, nf + 1.15, 6.4);
  mirror.userData = { action: 'mirror', label: '姿見' }; interact.push(mirror);
  // story props: knitting basket, newspaper, mince-pie plate, slate and chalk, cot blanket, scuttle, portraits
  scut(0.4, nf, fz + 1.1);
  dmesh(new THREE.CylinderGeometry(0.17, 0.13, 0.2, 10), L({ color: 0x7a5a32 }), 3.0, 0.1, 4.55); dmesh(new THREE.SphereGeometry(0.09, 8, 6), L({ color: 0x8a3a3a }), 3.0, 0.22, 4.55);
  for (const rz of [0.5, -0.4]) dmesh(new THREE.CylinderGeometry(0.004, 0.004, 0.32, 4), M.cream, 3.0, 0.32, 4.55, 0.1, 0, rz);
  const newsM = L({ map: newsTex() });
  dmesh(new THREE.BoxGeometry(0.26, 0.004, 0.34), newsM, 4.56, 1.815, 1.0, 0, 0.3, 0); dmesh(new THREE.BoxGeometry(0.24, 0.004, 0.3), newsM, 4.56, 1.82, 1.0, 0.1, -0.2, 0);
  dmesh(new THREE.CylinderGeometry(0.1, 0.08, 0.012, 12), M.cream, 9.15, 0.795, 3.7);
  dmesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 10, 1, false, 0, Math.PI), L({ color: 0x9a6a3a }), 9.15, 0.815, 3.7, 0, 0.6, 0);
  dmesh(new THREE.BoxGeometry(0.22, 0.016, 0.3), L({ color: 0x20262a }), 3.3, nf + 0.01, 7.3, 0, 0.4, 0); dmesh(new THREE.BoxGeometry(0.24, 0.012, 0.32), M.woodL, 3.3, nf + 0.006, 7.3, 0, 0.4, 0);
  dmesh(new THREE.BoxGeometry(0.06, 0.012, 0.012), M.cream, 3.5, nf + 0.012, 7.45, 0, 0.9, 0);
  deco(0.03, 0.38, 0.7, M.blanket, 2.43, nf + 0.4, 4.85); deco(0.14, 0.03, 0.7, M.blanket, 2.49, nf + 0.62, 4.85);
  portrait(ptexB, 10.9, 1.75, 3.4, -Math.PI / 2, 0.5, 0.625);
  portrait(ptexC, G_.x0 - 0.1, 1.5, 5.0, -Math.PI / 2, 0.4, 0.5); portrait(ptexB, G_.x0 - 0.1, 2.0, 6.8, -Math.PI / 2, 0.4, 0.5);
  TAG = 'landingchair'; box(0.45, 0.9, 0.45, M.wood, 4.6, nf + 0.45, 10.5); TAG = null;
  // bathroom: claw-foot bath, linen cupboard
  TAG = 'bath'; box(0.75, 0.6, 1.6, M.cream, 7.4, nf + 0.3, 7.0); deco(0.6, 0.05, 1.45, L({ color: 0x3a4a5a }), 7.4, nf + 0.56, 7.0); TAG = null;
  TAG = 'linen'; box(1.0, 1.9, 0.45, M.wood, 7.6, nf + 0.95, 10.72); TAG = null;


  // ---------- clues (Good or Naughty?): props, canvas notes, hit boxes ----------
  const HAND = '"New Tegomin","Yu Mincho","Hiragino Mincho ProN","Noto Serif CJK JP","WenQuanYi Zen Hei",serif';
  function paperTex(w, h, draw, tint = '#e6d9ba') {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const paint = () => {
      g.clearRect(0, 0, w, h); g.fillStyle = tint; g.fillRect(0, 0, w, h);
      const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75); gr.addColorStop(0, 'rgba(120,90,50,0)'); gr.addColorStop(1, 'rgba(120,90,50,.35)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      draw(g, w, h); tex.needsUpdate = true;
    };
    paint();
    try { if (document.fonts) { document.fonts.load('400 24px "New Tegomin"', 'あ').then(paint, () => {}); document.fonts.ready.then(paint, () => {}); } } catch (e) { /* ignore */ }
    return tex;
  }
  const ink = (g, lines, x, y, lh, size, color = '#2a1c10', align = 'center') => {
    g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.font = `400 ${size}px ${HAND}`;
    lines.forEach((t, i) => { g.save(); g.translate(x, y + i * lh); g.rotate((i % 2 ? 0.012 : -0.012)); g.fillText(t, 0, 0); g.restore(); });
  };
  const noteMat = (tex) => L({ map: tex });
  const clueHits = [];
  const chit = (w, h, d, x, y, z, id, label) => { const m = hit(w, h, d, x, y, z, 'clue', label, { clue: id }); clueHits.push(m); return m; };
  const vcg = (g, hex) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const c = new THREE.Color(hex), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const vcMesh = (parts, x = 0, y = 0, z = 0, ry = 0) => { const g = mergeGeometries(parts, false); if (ry) g.rotateY(ry); g.translate(x, y, z); const m = new THREE.Mesh(g, L({ vertexColors: true })); m.receiveShadow = true; scene.add(m); return m; };
  const bxp = (parts, w, h, d, x, y, z, hex, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))); g.translate(x, y, z); parts.push(vcg(g, hex)); };

  // C1 -- mother's note on the dining mantel, vase shards on the floor
  { const t = paperTex(256, 358, (g, w, h) => { ink(g, ['おばあさまの', '花瓶を割った', 'エミリーは、', 'クリスマスの', 'プディング抜き'], w / 2, 70, 52, 31); ink(g, ['母'], w - 40, h - 36, 0, 28, '#5a2a20'); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.28), noteMat(t)); m.position.set(10.595, 1.4, 1.3); m.rotation.set(0, -Math.PI / 2, -0.06); scene.add(m);
    chit(0.35, 0.45, 0.35, 10.45, 1.42, 1.3, 1, '母の書き置き'); }
  { const parts = [], rnd = (i) => { const v = Math.sin(i * 91.7) * 43758.5; return v - Math.floor(v); };
    for (let i = 0; i < 9; i++) {
      const sh = new THREE.Shape(), a = 0.05 + rnd(i) * 0.05, b = 0.02 + rnd(i + 9) * 0.04, c = 0.04 + rnd(i + 20) * 0.04;
      sh.moveTo(0, 0); sh.lineTo(a, 0.01); sh.lineTo(b, c); sh.closePath();
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.rotateY(rnd(i + 40) * 6.28);
      g.translate(9.25 + (rnd(i + 3) - 0.5) * 0.45, 0.012 + (i % 3) * 0.002, 1.2 + (rnd(i + 5) - 0.5) * 0.4); parts.push(vcg(g, i % 3 === 2 ? 0x8aa4c6 : 0xdcdedf));
    }
    for (let i = 0; i < 4; i++) bxp(parts, 0.05, 0.003, 0.005, 9.24 + i * 0.03, 0.022, 1.18 + i * 0.015, 0x8c8c8a, 0, 0.4 + i, 0);   // grey cat fur on a shard (clue 2)
    vcMesh(parts); }
  { const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d');
    const paw = (x, y, a, s) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(48,32,20,.82)'; g.beginPath(); g.ellipse(0, 6 * s, 13 * s, 11 * s, 0, 0, 7); g.fill();
      [[-14, -10], [-5, -18], [6, -18], [15, -10]].forEach(([dx, dy]) => { g.beginPath(); g.ellipse(dx * s, dy * s, 5 * s, 6.5 * s, dx * 0.03, 0, 7); g.fill(); }); g.restore(); };
    const pts = [[80, 60], [118, 126], [182, 150], [220, 214], [292, 236], [330, 304], [398, 330]];
    pts.forEach(([x, y], i) => paw(x + (i % 2 ? 14 : -14), y, Math.atan2(70, 40) - 1.57 + 3.14 * 0 + 0.5, 1.15));
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), L({ map: tex, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(8.95, 0.011, 0.8); m.receiveShadow = true; m.renderOrder = 2; scene.add(m);
    chit(1.1, 0.3, 1.2, 8.95, 0.15, 0.85, 2, '泥の足跡と灰色の毛'); }

  // C3 -- chore chart with a gold star every day of December (kitchen, north wall)
  { const t = paperTex(384, 512, (g, w, h) => {
      ink(g, ['おてつだいひょう'], w / 2, 44, 0, 38); ink(g, ['エミリー　　12月'], w / 2, 88, 0, 24, '#5a3a22');
      g.strokeStyle = 'rgba(60,40,24,.55)'; g.lineWidth = 2;
      for (let d = 1; d <= 24; d++) {
        const c = (d - 1) % 4, r = Math.floor((d - 1) / 4), x = 32 + c * 80, y = 116 + r * 60;
        g.strokeRect(x, y, 76, 56); g.fillStyle = '#5a3a22'; g.font = `400 14px ${HAND}`; g.textAlign = 'left'; g.fillText(String(d), x + 5, y + 14);
        if (d < 24) { g.fillStyle = '#d6a419'; g.strokeStyle = '#8a6a10'; g.lineWidth = 1.5; g.beginPath(); for (let k = 0; k < 10; k++) { const rr = k % 2 ? 9 : 21, an = -Math.PI / 2 + k * Math.PI / 5; g.lineTo(x + 40 + Math.cos(an) * rr, y + 33 + Math.sin(an) * rr); } g.closePath(); g.fill(); g.stroke(); g.strokeStyle = 'rgba(60,40,24,.55)'; g.lineWidth = 2; }
      }
      ink(g, ['MDCCCLXXXVIII'], w / 2, h - 22, 0, 16, '#7a6040'); }, '#e9dfc6');
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.56), noteMat(t)); m.position.set(9.7, 1.5, 5.585); scene.add(m);
    chit(0.55, 0.7, 0.3, 9.7, 1.5, 5.75, 3, 'お手伝い表'); }

  // C6 -- a diary page under Emily's pillow on the settee (right beside her)
  { const t = paperTex(192, 256, (g, w, h) => { ink(g, ['おかあさまに', 'かびんのこと', 'いえなかった。', 'ねこちゃんが', 'おこられるから。'], w / 2, 50, 38, 19); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.2), noteMat(t)); m.rotation.set(-Math.PI / 2, 0, 0.35); m.position.set(2.27, 0.527, 4.1); scene.add(m);
    chit(0.4, 0.3, 0.4, 2.3, 0.62, 4.22, 6, '枕の下の紙きれ'); }

  // C7 -- charity tin on the side table by the tree
  { const parts = [];
    bxp(parts, 0.12, 0.07, 0.09, 1.08, 0.725, 3.52, 0xa8321e); bxp(parts, 0.125, 0.012, 0.095, 1.08, 0.766, 3.52, 0xc8a050);
    for (let i = 0; i < 3; i++) { const g = new THREE.CylinderGeometry(0.012, 0.012, 0.003, 8); g.translate(0.98 + i * 0.045, 0.693, 3.62 - (i % 2) * 0.05); parts.push(vcg(g, 0xa8603a)); }
    vcMesh(parts);
    const t = paperTex(256, 128, (g, w, h) => { ink(g, ['まずしい人へ', 'エミリーより'], w / 2, 40, 48, 36); }, '#e8d8a8');
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.05), noteMat(t)); lab.rotation.x = -Math.PI / 2; lab.position.set(1.08, 0.7735, 3.52); scene.add(lab);
    chit(0.22, 0.2, 0.22, 1.05, 0.78, 3.55, 7, '慈善の缶'); }

  // C8 -- Emily's small apron on a hook, sugar-mouse wrappers in the pocket, the cook's note
  { const parts = [];
    bxp(parts, 0.3, 0.42, 0.012, 0, 0, 0, 0xd8d0bc); bxp(parts, 0.16, 0.14, 0.012, 0, 0.27, 0, 0xd8d0bc); bxp(parts, 0.3, 0.025, 0.014, 0, 0.1, 0.002, 0x9a7a7a);
    bxp(parts, 0.15, 0.11, 0.018, 0, -0.07, 0.012, 0xbcb29c); bxp(parts, 0.02, 0.05, 0.004, -0.03, -0.01, 0.02, 0xe6a4b4, 0, 0, 0.35); bxp(parts, 0.025, 0.045, 0.004, 0.025, -0.012, 0.02, 0xf0e8dc, 0, 0, -0.25); bxp(parts, 0.018, 0.04, 0.004, 0.0, -0.008, 0.022, 0xd88aa0, 0, 0, 0.1);
    bxp(parts, 0.02, 0.02, 0.03, 0, 0.36, 0.02, 0xb8923c);
    const g = mergeGeometries(parts, false); g.rotateY(Math.PI / 2); g.translate(6.84, 1.28, 7.75); const m = new THREE.Mesh(g, L({ vertexColors: true })); m.receiveShadow = true; scene.add(m);
    const t = paperTex(160, 200, (g, w, h) => { ink(g, ['砂糖菓子の', 'ねずみが', 'また足りない'], w / 2, 62, 40, 21); ink(g, ['料理番'], w - 36, h - 24, 0, 18, '#5a2a20'); }, '#e2d4b0');
    const n = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.19), noteMat(t)); n.rotation.set(0, Math.PI / 2, 0.05); n.position.set(6.835, 1.55, 7.28); scene.add(n);
    chit(0.3, 0.8, 1.0, 6.95, 1.35, 7.5, 8, 'エプロンとメモ'); }

  // C4 -- the doll with hacked hair, clippings and sewing scissors (playroom floor, below the shelf)
  { const dg = new THREE.Group(); dg.position.set(1.0, nf + 0.07, 8.75); dg.rotation.set(-Math.PI / 2, 0, 0.5, 'YXZ'); scene.add(dg);
    dg.add(new THREE.Mesh(dollBodyG, L({ color: 0xc8b8a0 })));
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), L({ map: dollFace })); hd.position.y = 0.245; dg.add(hd);
    const hairM = L({ color: 0x2a1608 });
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 4, 0, Math.PI * 2, 0, 0.9), hairM); cap.position.y = 0.012; cap.rotation.x = 0.2; hd.add(cap);
    [[0.05, 0.05, 0.4], [-0.05, 0.04, -0.5], [0.0, 0.07, 0.1], [0.03, -0.0, 1.3]].forEach(([x, y, r]) => { const c = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.035, 4), hairM); c.position.set(x, y + 0.03, 0.02); c.rotation.z = r; hd.add(c); });
    const parts = [];
    for (let i = 0; i < 9; i++) bxp(parts, 0.05, 0.003, 0.006, 1.2 + Math.sin(i * 3.1) * 0.14, nf + 0.004, 8.6 + Math.cos(i * 2.3) * 0.14, 0x3a2410, 0, i * 1.1, 0);
    bxp(parts, 0.11, 0.004, 0.012, 1.3, nf + 0.012, 8.35, 0xb4b4b0, 0, 0.5, 0); bxp(parts, 0.11, 0.004, 0.012, 1.3, nf + 0.012, 8.35, 0xb4b4b0, 0, -0.4, 0);
    for (const s of [-1, 1]) { const g = new THREE.TorusGeometry(0.016, 0.004, 5, 10); g.rotateX(Math.PI / 2); g.translate(1.3 + s * 0.065, nf + 0.012, 8.35 + s * 0.04); g.rotateY(0); parts.push(vcg(g, 0x2a2a2a)); }
    vcMesh(parts);
    chit(1.0, 0.3, 1.0, 1.1, nf + 0.15, 8.6, 4, '髪を切られた人形'); }

  // the four sack gifts (shown at the top of the stocking; only the chosen one is visible)
  const giftMeshes = {};
  { const add = (id, m) => { m.visible = false; stockingPresent.add(m); giftMeshes[id] = m; };
    const rag = new THREE.Group(); const rb = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.06, 4, 8), L({ color: 0xb8805a })); rb.rotation.z = 0.3; rag.add(rb);
    const rh = new THREE.Mesh(new THREE.SphereGeometry(0.033, 8, 6), L({ color: 0xe0c4a0 })); rh.position.set(-0.025, 0.07, 0); rag.add(rh);
    const rhr = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 4, 0, Math.PI * 2, 0, 1.2), L({ color: 0x9a3a2a })); rhr.position.set(-0.025, 0.075, 0); rag.add(rhr);
    const rd = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.045, 0.05, 8), L({ color: 0x4a7a5a })); rd.position.set(0, -0.01, 0); rd.rotation.z = 0.3; rag.add(rd); add('rag', rag);
    const bk = new THREE.Group(); bk.add(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.028), L({ color: 0x2c4a7a }))); const pg = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.112, 0.022), L({ color: 0xeee4c8 })); pg.position.x = 0.006; bk.add(pg);
    const bd = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.014, 0.03), L({ color: 0xc8a850 })); bd.position.y = 0.03; bk.add(bd); bk.rotation.z = -0.15; bk.position.y = 0.01; add('book', bk);
    const pc = new THREE.Group(); const pb = new THREE.Mesh(dollBodyG, L({ color: 0xe8e0d0 })); pb.scale.setScalar(0.62); pb.position.y = -0.03; pc.add(pb);
    const ph = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), L({ map: dollFace })); ph.position.y = 0.12; ph.rotation.y = Math.PI / 2; pc.add(ph); pc.rotation.z = 0.15; add('porcelain', pc);
    const cl = new THREE.Group(); const cm = L({ color: 0x161616 });
    [[0, 0, 0, 0.04, 0.3], [0.045, -0.005, 0.01, 0.03, 1.1], [-0.04, 0, -0.01, 0.033, 2.2], [0.01, 0.04, 0, 0.028, 0.7]].forEach(([x, y, z, r, rot]) => { const c = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), cm); c.position.set(x, y, z); c.rotation.set(rot, rot * 2, 0); c.scale.set(1, 0.8, 1.1); cl.add(c); });
    add('coal', cl);
    const rd2 = new THREE.Group(), tw = L({ color: 0x6a4a2c }), tw2 = L({ color: 0x8a6a46 });   // birch rod: a bundle of twigs tied with red cord
    [[0, 0.1, 0.0, 0.012, 0.0], [0.012, 0.1, 0.01, 0.1, 0.5], [-0.012, 0.1, 0.005, -0.09, 1.4], [0.004, 0.1, -0.012, 0.05, 2.5]].forEach(([x, y, z, tz, ry], i) => { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.007, 0.26, 5), i % 2 ? tw2 : tw); t.position.set(x, y, z); t.rotation.z = tz; t.rotation.y = ry; rd2.add(t); const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.003, 0.08, 4), tw); tip.position.set(x - tz * 0.14, y + 0.15, z); tip.rotation.z = tz * 2.2; rd2.add(tip); });
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.018, 8), L({ color: 0x9a2a22 })); cord.position.y = -0.01; rd2.add(cord); rd2.rotation.z = -0.35; rd2.position.y = -0.01; add('rod', rd2); }
  const setGift = (id) => { for (const k in giftMeshes) giftMeshes[k].visible = k === id; };

  hides.forEach(h => { h.mesh.userData = { action: 'hide', label: h.label, hide: h }; interact.push(h.mesh); });

  // ---------- lights ----------
  const lights = {};
  const amb = new THREE.AmbientLight(0x262630, 1.25); scene0.add(amb); lights.amb = amb;
  const pl = (color, i, dist, x, y, z, shadow) => { const l = new THREE.PointLight(color, i, dist, 1.25); l.position.set(x, y, z); if (shadow) { l.castShadow = true; l.shadow.mapSize.set(256, 256); l.shadow.bias = -0.0008; l.shadow.normalBias = 0.02; l.shadow.camera.near = 0.1; l.shadow.camera.far = dist; } scene0.add(l); return l; };
  lights.fire = pl(0xff7a30, 6, 7, 0.95, 0.45, fz, true);
  lights.tree = pl(0xffc870, 5, 7, tx - 0.45, 1.3, tz + 0.65, true);
  lights.street = pl(0xffb060, 2.2, 5, 1.8, 1.7, 0.7, false);
  lights.hall = pl(0xffa860, 2.6, 10, 5.4, 2.1, 1.6, false);
  lights.dining = pl(0xffc070, 1.6, 4, 8.9, 1.3, 2.9, false);
  lights.kitchen = pl(0xff8a40, 2.6, 6.5, 7.9, 0.95, 9.9, false);
  lights.study = pl(0xffb060, 2.4, 6, 2.4, 1.15, 8.6, false);
  lights.landing = pl(0xffa860, 3.0, 10, 5.5, nf + 1.9, 0.8, false);
  lights.nursery = pl(0xffb060, 2.4, 5, 3.5, nf + 0.9, 3.0, false);
  lights.playroom = pl(0xffa050, 1.6, 6, 1.4, nf + 0.8, 10.3, false);

  // ---------- decals (C4, C7) and gas fittings / moonlight (C8): no new lights ----------
  const decalM = (t, o = {}) => new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, color: 0xffffff, ...o });
  // dir: 'u' ceiling (faces down), 'x'/'z' wall with sign n
  function decal(w, h, mat, x, y, z, dir, n = 1) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    if (dir === 'c') m.rotation.x = Math.PI / 2; else if (dir === 'x') m.rotation.y = n * Math.PI / 2; else if (n < 0) m.rotation.y = Math.PI;
    m.position.set(x, y, z); m.renderOrder = 2; scene.add(m); return m;
  }
  const sootH = decalM(haloTex('0,0,0', 0.55)), stain = decalM(stainTex(), { opacity: 0.35 }), sootW = decalM(haloTex('0,0,0', 0.5)), damp = decalM(stainTex(), { opacity: 0.8 });
  [[5.4, 1.6, 0], [8.9, 2.9, 0], [2.1, 10.3, 0], [8.0, 10.2, 0], [5.5, 0.8, 1], [3.5, 3.0, 1], [2.0, 10.2, 1], [5.5, 8.0, 0]].forEach(([x, z, fl]) => decal(1.5, 1.5, sootH, x, (fl ? FL2 : 0) + CEIL - 0.004, z, 'c'));
  decal(2.0, 1.6, stain, 1.5, FL2 + CEIL - 0.006, 8.0, 'c'); decal(1.0, 0.8, stain, 2.6, FL2 + CEIL - 0.006, 9.3, 'c');   // playroom water stain
  decal(1.6, 1.3, sootW, 0.235 + 0.001, 2.4, fz, 'x', 1); decal(1.4, 1.2, sootW, 10.6 - 0.001, 1.9, 1.0, 'x', -1);   // soot above the chimney pieces
  decal(1.6, 0.9, damp, 8.7, 0.35, D - 0.001, 'z', -1); decal(1.8, 0.9, damp, HALL.x0 + 0.075, 0.3, 7.2, 'x', 1);           // damp tide marks (kitchen, hall)
  decal(0.5, 0.7, decalM(null, { color: 0xb0a080, opacity: 0.25 }), 3.0, 1.6, 0.001, 'z', 1);                            // ghost of a removed picture
  // peeling wallpaper corners: little curled flaps
  [[0.001, 1.9, 8.2, 'x', 1], [HW - 0.001, 2.1, 8.4, 'x', -1], [HALL.x0 + 0.075, 2.3, 1.2, 'x', 1]].forEach(([x, y, z, d, n]) => { const g = new THREE.PlaneGeometry(0.22, 0.28, 3, 3), ps = g.attributes.position; for (let i = 0; i < ps.count; i++) { const k = Math.max(0, ps.getX(i) + 0.11) * Math.max(0, ps.getY(i) + 0.14); ps.setZ(i, k * 1.2); }
    g.computeVertexNormals(); const m = new THREE.Mesh(g, L({ color: 0x6a6244, side: THREE.DoubleSide })); m.rotation.y = n * Math.PI / 2; m.position.set(x, y, z); scene.add(m); });
  // gas pendants: emissive globe + additive halo (they become models later)
  const haloMat = new THREE.SpriteMaterial({ map: haloTex('255,190,110', 0.4), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false });
  const globeM = B({ color: 0xffd9a0 }), stemM = L({ color: 0x6a5022 });
  [[5.4, 2.1, 1.6, 0], [5.5, FL2 + 1.9, 0.8, 1], [8.0, 1.8, 10.2, 0], [2.1, 1.8, 10.3, 0], [2.0, FL2 + 1.8, 10.2, 1]].forEach(([x, y, z, fl]) => {
    const ceilY = (fl ? FL2 : 0) + CEIL, g = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), globeM); g.position.set(x, y, z); scene.add(g);
    deco(0.02, ceilY - y - 0.1, 0.02, stemM, x, (y + 0.1 + ceilY) / 2, z); deco(0.08, 0.03, 0.08, stemM, x, y - 0.1, z);
    if (!(x === 8.0 && z === 10.2 && !fl)) { const sp = new THREE.Sprite(haloMat); sp.scale.set(0.45, 0.45, 1); sp.position.set(x, y, z); scene.add(sp); }
  });
  // moon-pools: blurred sash-pane shapes on the floor under the four yard windows (one merged mesh)
  const poolM = new THREE.MeshBasicMaterial({ map: moonPoolTex(), opacity: 0.16, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false });
  { const pos = [], uv = [], idx = []; let n = 0;
    [[1.2, 3.0, 0], [7.2, 8.6, 0], [1.2, 3.0, 1], [7.2, 8.6, 1]].forEach(([a, b, fl]) => {
      const y = (fl ? FL2 : 0) + 0.004, z0 = D - 0.12, z1 = D - 1.5, k = 0.5;
      pos.push(a, y, z0, b, y, z0, b + k, y, z1, a + k, y, z1); uv.push(0, 1, 1, 1, 1, 0, 0, 0); idx.push(n, n + 2, n + 1, n, n + 3, n + 2); n += 4; });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, poolM); m.renderOrder = 3; scene.add(m); }

  // hall back door and landing sash (the two blank end walls)
  { const vcg = (g, hex) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const c = new THREE.Color(hex), q = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < q.length; i += 3) { q[i] = c.r; q[i + 1] = c.g; q[i + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(q, 3)); return g; };
    const vm = (list) => { const m = new THREE.Mesh(mergeGeometries(list, false), L({ vertexColors: true })); m.receiveShadow = true; scene.add(m); return m; };
    const bxg = (list, w, h, d, x, y, z, hex) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); list.push(vcg(g, hex)); };
    const dkM = L({ color: 0x2e1c10 });
    const dm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.1, 0.05), [dkM, dkM, dkM, dkM, dkM, L({ map: hallDoorTex() })]); dm.position.set(5.5, 1.05, 10.97); dm.receiveShadow = true; scene.add(dm);
    { const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.25), new THREE.MeshBasicMaterial({ color: 0x6a5a40 })); fl.rotation.y = Math.PI; fl.position.set(5.5, 2.25, 10.93); scene.add(fl);
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.7), new THREE.MeshBasicMaterial({ color: 0x55607a })); gl.rotation.y = Math.PI; gl.position.set(5.5 + 0.2, 1.6, 10.935); gl.rotation.z = -0.12; scene.add(gl); }
    const ag = []; const zf = 10.955;
    bxg(ag, 0.08, 2.18, 0.04, 5.5 - 0.49, 1.09, zf, 0x3a2414); bxg(ag, 0.08, 2.18, 0.04, 5.5 + 0.49, 1.09, zf, 0x3a2414); bxg(ag, 1.06, 0.08, 0.04, 5.5, 2.17, zf, 0x3a2414);
    for (const dx of [-0.2, 0, 0.2]) bxg(ag, 0.025, 0.25, 0.012, 5.5 + dx, 2.25, 10.922, 0x1a1410);
    { const k = new THREE.SphereGeometry(0.03, 8, 6); k.translate(5.5 + 0.34, 1.0, 10.915); ag.push(vcg(k, 0x9a7a30)); }
    vm(ag);
    // landing sash with holland blind
    const wx = 5.5, wy = FL2 + 1.6, wz = 10.97;
    const wp = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.4), B({ map: winYard, fog: false, color: 0xb8b8b8 })); wp.position.set(wx, wy, wz - 0.005); wp.rotation.y = Math.PI; scene.add(wp);
    const fg = [], zz = wz - 0.04;
    bxg(fg, 0.05, 1.5, 0.05, wx - 0.475, wy, zz, 0x8a8478); bxg(fg, 0.05, 1.5, 0.05, wx + 0.475, wy, zz, 0x8a8478);
    bxg(fg, 1.0, 0.05, 0.05, wx, wy + 0.725, zz, 0x8a8478); bxg(fg, 1.0, 0.05, 0.05, wx, wy - 0.725, zz, 0x8a8478); bxg(fg, 0.9, 0.04, 0.03, wx, wy, zz, 0x8a8478);
    bxg(fg, 1.1, 0.05, 0.2, wx, wy - 0.77, wz - 0.1, 0x6a645a);
    bxg(fg, 0.94, 0.55, 0.02, wx, wy + 0.43, zz - 0.03, 0xb8a888); bxg(fg, 0.94, 0.02, 0.03, wx, wy + 0.155, zz - 0.03, 0x8a7a58);
    bxg(fg, 0.006, 0.45, 0.006, wx + 0.3, wy - 0.07, zz - 0.045, 0xd0c4a0);
    vm(fg);
    const mp = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.2), poolM); mp.rotation.x = -Math.PI / 2; mp.position.set(wx, FL2 + 0.009, 10.2); mp.renderOrder = 3; scene.add(mp); }

  // merge static decorations per material (everything not animated, tagged, interactive or an occluder)
  function bake() {
    const excl = new Set([...occluders, ...interact]);
    for (const v of Object.values(refs)) (Array.isArray(v) ? v : [v]).forEach(o => o && o.isObject3D && excl.add(o));
    root.updateMatrixWorld(true);
    const groups = new Map();
    root.children.slice().forEach(o => { if (o.isMesh && !o.isInstancedMesh && o.userData.static && !excl.has(o) && o.material.visible !== false && !Array.isArray(o.material)) { (groups.get(o.material) || groups.set(o.material, []).get(o.material)).push(o); } });
    groups.forEach((list, mat) => {
      const gs = list.map(o => { const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld); return g.index ? g : g.toNonIndexed(); });
      const names = Object.keys(gs[0].attributes).filter(n => gs.every(g => g.attributes[n]));
      gs.forEach(g => { for (const n of Object.keys(g.attributes)) if (!names.includes(n)) g.deleteAttribute(n); });
      const anyIdx = gs.some(g => g.index); if (anyIdx) gs.forEach((g, i) => { if (!g.index) gs[i] = g.toNonIndexed(); });
      let merged; try { merged = mergeGeometries(gs, false); } catch (e) { merged = null; }
      if (!merged) return;
      const m = new THREE.Mesh(merged, mat); m.receiveShadow = true; m.castShadow = false; m.name = 'baked'; root.add(m);
      list.forEach(o => root.remove(o));
    });
  }
  candleFlames.push(keyFlame);
  const refs = { setGift, glassMats, cellarGlow, key: keyMesh, embers, candleFlames, blanket, pillow, presentTree, stocking, letter, stockingPresent, dollHeads, bigHead, lantern, pies, sherry, milk, fz, tx, tz, sx, sz };
  bake();
  return {
    root, doors, portraitTex: ptexA, colliders, occluders, glass, interact, hides, lights, props, refs,
    spawn: { x: 1.0, z: fz, yaw: -1.95 },
    nav: { nodes: NAV_NODES, edges: NAV_EDGES, doors: roomDoors },
  };
}
