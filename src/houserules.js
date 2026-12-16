// House rules (pure: no THREE, no DOM). Phase 3 of the structures plan: the interior as data (src/stage/house.json, written by tools/stage_export.py from stage/house.blend).
//
// What is data: the furniture (every placed GLB instance and the code-built fallback / collider group that belongs to it), the hide spots, the room lights, the stocking and the
// tree-present spots, Emily's settee. What stays code: the shell (walls, doors, stairs, windows, rooms: houseconst.js / level.js), the nav graph (only the nodes tied to furniture follow it),
// the clues, the creaky boards, the spawn, the fireplaces and the range (they are part of the walls: `fixed`).
//
// Furniture is placed like the legacy PLACE table of models.js: x, y, z = the group origin (bottom centre of the fitted model; `null` = the axis the `back` wall snap derives).
// The fallback boxes, colliders, hit boxes and dressing built by level.js stand at the LEGACY position (FUR_REF); an edited item moves them by the difference (host-relative: never absolute).
import { FL2, CEIL } from './houseconst.js';

const r4 = v => v === null || v === undefined ? v : Math.round(v * 1e4) / 1e4;
const CY2 = FL2 + CEIL;
// ---- the legacy furniture table (models.js PLACE at base 1eecf04), one row per placed instance, in the legacy build order ----
// [id, kind, model, front, face, [fit axis, size], [x, y, z], back, cast]   (null model = built by level.js only)
const F = (id, kind, model, front, face, fit, at, back = null, cast = false) => ({ id: 'fur.' + id, kind, model, front, face, fit, x: r4(at[0]), y: r4(at[1]), z: r4(at[2]), back, cast });
const P = (id, kind, at) => ({ id: 'fur.' + id, kind, model: null, front: null, face: null, fit: null, x: r4(at[0]), y: r4(at[1]), z: r4(at[2]), back: null, cast: false });
export const LEGACY_FUR = [
  F('sofa', 'sofa', 'sofa', '+x', '-z', ['w', 1.95], [1.75, 0, 4.45], null, true),
  F('armchair', 'armchair', 'armchair', '+z', '+z', ['h', 1.08], [1.0, 0, 0.72], null, true),
  F('fireplace', 'fireplace', 'fireplace', '+z', '+x', ['w', 1.95], [null, 0, 2.6], ['x', 0.24], true),
  F('tree', 'tree', 'tree', '+z', '+z', ['w', 1.4], [3.15, 0, 0.95], null, true),
  F('clock', 'clock', 'clock', '+z', '-z', ['h', 2.15], [3.85, 0, null], ['z', 10.95]),
  F('wardrobe', 'wardrobe', 'wardrobe', '+z', '-x', ['h', 2.05], [null, FL2, 1.4], ['x', 4.18]),
  F('bed', 'bed', 'bed', '-z', '+x', ['d', 1.95], [3.12, FL2, 4.78]),
  F('range', 'range', 'kitchenrange', '+z', '-z', ['w', 1.2], [7.9, 0, null], ['z', 10.95]),
  F('rockinghorse', 'rockinghorse', 'rockinghorse', '+x', '+z', ['d', 0.95], [1.0, FL2, 1.0]),
  F('diningtable', 'diningtable', 'diningtable', '+z', '+z', ['d', 2.5], [8.9, 0, 2.9]),
  F('kitchentable', 'kitchentable', 'kitchentable', '+z', '+z', ['w', 1.4], [8.0, 0, 8.0]),
  F('pantry', 'pantry', 'dresser', '+z', '+z', ['h', 2.1], [7.15, 0, null], ['z', 5.6]),
  F('sideboard', 'sideboard', 'sideboard', '+z', '-x', ['w', 1.8], [null, 0, 3.4], ['x', 10.95]),
  F('bookcases1', 'bookcases', 'bookcase', '+z', '+x', ['h', 2.2], [null, 0, 6.6], ['x', 0]),
  F('bookcases2', 'bookcases', 'bookcase', '+z', '+x', ['h', 2.2], [null, 0, 7.9], ['x', 0]),
  F('bookcases3', 'bookcases', 'bookcase', '+z', '+x', ['h', 2.2], [null, 0, 9.2], ['x', 0]),
  F('desk', 'desk', 'desk', '+z', '+z', ['w', 1.4], [2.4, 0, 8.6]),
  F('toychest', 'toychest', 'toychest', '+z', '-z', ['w', 1.0], [1.4, FL2, null], ['z', 10.9]),
  F('bath', 'bath', 'bath', '+z', '+z', ['d', 1.62], [7.4, FL2, 7.0]),
  F('linen', 'linen', 'linen', '+z', '-z', ['h', 1.9], [7.6, FL2, null], ['z', 10.95]),
  F('hallstand', 'hallstand', 'hallstand', '+z', '+x', ['h', 1.95], [null, 0, 1.0], ['x', 4.375]),
  F('nightstand', 'nightstand', 'nightstand', '+z', '-x', ['h', 0.86], [3.5, FL2, 3.0]),
  F('dollchair', 'dollchair', 'dollchair', '+z', '-z', ['h', 1.05], [2.9, FL2, 10.0]),
  F('nurseryfire', 'nurseryfire', 'smallgrate', '+z', '+x', ['w', 1.5], [null, FL2, 2.6], ['x', 0.4]),
  F('diningfire', 'diningfire', 'smallgrate', '+z', '-x', ['w', 1.5], [null, 0, 1.0], ['x', 10.6]),
  F('gasbracket1', 'gasbracket', 'gasbracket', '-z', '-z', ['h', 0.4], [9.6, 1.6, null], ['z', 10.95]),
  F('gasbracket2', 'gasbracket', 'gasbracket', '-z', '-z', ['h', 0.4], [2.1, 1.6, null], ['z', 10.95]),
  F('gasbracket3', 'gasbracket', 'gasbracket', '-z', '-z', ['h', 0.4], [2.0, FL2 + 1.6, null], ['z', 10.95]),
  F('gasolier1', 'gasolier', 'gasolier', '+z', '+z', ['h', 0.72], [1.8, CEIL - 0.74, 2.6]),
  F('gasolier2', 'gasolier', 'gasolier', '+z', '+z', ['h', 0.72], [8.9, CEIL - 0.74, 2.9]),
  F('gasolier3', 'gasolier', 'gasolier', '+z', '+z', ['h', 0.72], [5.4, CEIL - 0.74, 1.6]),
  F('gasolier4', 'gasolier', 'gasolier', '+z', '+z', ['h', 0.72], [5.5, CY2 - 0.74, 0.8]),
  F('mantelclock', 'mantelclock', 'mantelclock', '+z', '+x', ['h', 0.3], [0.55, 1.215, 2.6]),
  F('fireirons1', 'fireirons', 'fireirons', '+z', '+x', ['h', 0.5], [0.8, 0, 1.55]),
  F('fireirons2', 'fireirons', 'fireirons', '+z', '+x', ['h', 0.5], [0.9, FL2, 1.55]),
  F('fireirons3', 'fireirons', 'fireirons', '+z', '+x', ['h', 0.5], [10.2, 0, 1.9]),
  F('coalscuttle1', 'coalscuttle', 'coalscuttle', '+z', '+x', ['h', 0.42], [0.8, 0, 3.6]),
  F('coalscuttle2', 'coalscuttle', 'coalscuttle', '+z', '+x', ['h', 0.42], [0.9, FL2, 3.6]),
  F('coalscuttle3', 'coalscuttle', 'coalscuttle', '+z', '+x', ['h', 0.42], [10.25, 0, 2.2]),
  F('basket', 'basket', 'basket', '+z', '+z', ['w', 0.5], [3.0, 0, 2.2]),
  F('frame_l1', 'frame_l', 'frame_l', '+z', '+x', ['h', 0.7], [null, 1.55, 3.9], ['x', 0.01]),
  F('frame_l2', 'frame_l', 'frame_l', '+z', '+x', ['h', 0.7], [null, 1.55, 1.5], ['x', 0.01]),
  F('frame_s', 'frame_s', 'frame_s', '+z', '-z', ['h', 0.36], [2.4, 1.6, null], ['z', 5.14]),
  // six dining chairs round the table, facing it (k = 0..2 along the table, side -1 / +1)
  ...[0, 1, 2].flatMap(k => [-1, 1].map((side, j) => F('chair' + (k * 2 + j + 1), 'chairs', 'chair', '+x', side < 0 ? '+x' : '-x', ['h', 1.02], [8.9 + side * 0.82, 0, 2.0 + k * 0.9]))),
  // furniture that level.js builds without a model (visible boxes): the plant stand, the landing chair, the side table with the mince pies
  P('plantstand', 'plantstand', [4.45, 0, 6.5]),
  P('landingchair', 'landingchair', [4.6, FL2, 10.5]),
  P('sidetable', 'sidetable', [1.15, 0, 3.35]),
];
export const FUR_ORDER = LEGACY_FUR.map(f => f.id);
export const FUR_REF = Object.fromEntries(LEGACY_FUR.map(f => [f.id, { x: f.x, y: f.y, z: f.z }]));
// the items level.js builds code-owned geometry for (fallback boxes, colliders, hit boxes, dressing): they must exist, and they move that geometry with them
export const OWNED = ['sofa', 'armchair', 'tree', 'clock', 'wardrobe', 'bed', 'rockinghorse', 'diningtable', 'kitchentable', 'pantry', 'sideboard', 'bookcases1', 'bookcases2', 'bookcases3', 'desk', 'toychest', 'bath', 'linen', 'hallstand', 'nightstand', 'dollchair',
  'chair1', 'chair2', 'chair3', 'chair4', 'chair5', 'chair6', 'plantstand', 'landingchair', 'sidetable'].map(n => 'fur.' + n);
// part of the walls and lights (the chimney breasts, the opening for Santa, embers, the kitchen light follows the range): moving them is refused
export const FIXED = ['fur.fireplace', 'fur.nurseryfire', 'fur.diningfire', 'fur.range', 'hid.curtain', 'lit.kitchen'];
export const MODEL_FILES = [...new Set(LEGACY_FUR.filter(f => f.model).map(f => f.model))];
export const KINDS = [...new Set(LEGACY_FUR.map(f => f.kind))];
// kinds models.js repairs after placing them (fixup): a new instance of them is allowed, the repair applies to every instance

// ---- hide spots (level.js hides[]): spot (x, z, y, yaw in degrees) and the exit; `fur` = the furniture it belongs to (Blender parents the arrow to it) ----
export const LEGACY_HIDES = [
  { id: 'hid.curtain', fur: null, x: 1.8, z: 0.32, y: 0, yaw: 0, exit: { x: 1.8, z: 1.1 } },
  { id: 'hid.clock', fur: 'fur.clock', x: 3.85, z: 10.6, y: 0, yaw: 0, exit: { x: 3.4, z: 9.7 } },
  { id: 'hid.pantry', fur: 'fur.pantry', x: 7.15, z: 5.9, y: 0, yaw: 180, exit: { x: 7.3, z: 6.8 } },
  { id: 'hid.wardrobe', fur: 'fur.wardrobe', x: 3.85, z: 1.4, y: r4(FL2), yaw: 90, exit: { x: 3.1, z: 1.4 } },
  { id: 'hid.chest', fur: 'fur.toychest', x: 1.4, z: 10.6, y: r4(FL2 - 0.55), yaw: 0, exit: { x: 1.4, z: 9.7 } },
];
// ---- room lights (level.js lights.*): exactly 10, the count is part of every shader program key ----
export const LIGHT_ROLES = ['fire', 'tree', 'street', 'hall', 'dining', 'kitchen', 'study', 'landing', 'nursery', 'playroom'];
export const LEGACY_LIGHTS = [
  ['fire', 0xff7a30, 6, 7, 0.95, 0.45, 2.6, true], ['tree', 0xffc870, 5, 7, 2.7, 1.3, 1.6, true], ['street', 0xffb060, 2.2, 5, 1.8, 1.7, 0.7, false], ['hall', 0xffa860, 2.6, 10, 5.4, 2.1, 1.6, false],
  ['dining', 0xffc070, 1.6, 4, 8.9, 1.3, 2.9, false], ['kitchen', 0xff8a40, 2.6, 6.5, 7.9, 0.95, 9.9, false], ['study', 0xffb060, 2.4, 6, 2.4, 1.15, 8.6, false],
  ['landing', 0xffa860, 3.0, 10, 5.5, r4(FL2 + 1.9), 0.8, false], ['nursery', 0xffb060, 2.4, 5, 3.5, r4(FL2 + 0.9), 3.0, false], ['playroom', 0xffa050, 1.6, 6, 1.4, r4(FL2 + 0.8), 10.3, false],
].map(([role, c, i, dist, x, y, z, shadow]) => ({ id: 'lit.' + role, x, y, z, color: '#' + c.toString(16).padStart(6, '0'), i, dist, shadow }));
// ---- the spots: the stocking on the nursery chimney breast, the present under the tree ----
export const LEGACY_SPOTS = { stocking: { x: 0.58, y: r4(FL2 + 0.7), z: 2.9, scale: 1.4 }, treePresent: { x: 2.65, z: 1.6 } };
// ---- nav nodes tied to a piece (they follow its move): node -> the furniture id or the spot it derives from ----
export const NAV_TIED = { settee: { fur: 'fur.sofa' }, p_tree: { fur: 'fur.tree' }, n_stock: { spot: 'stocking' } };

export const legacyJson = () => ({
  version: 3, area: 'house', source: { blend: 'stage/house.blend', sha256: '' }, bounds: { x0: 0, x1: 11, z0: 0, z1: 11 },
  furniture: LEGACY_FUR.map(f => ({ ...f })), hides: LEGACY_HIDES.map(h => JSON.parse(JSON.stringify(h))), lights: LEGACY_LIGHTS.map(l => ({ ...l })), spots: JSON.parse(JSON.stringify(LEGACY_SPOTS)),
});

const eps = v => Math.abs(v) < 1e-9 ? 0 : v;
const hexInt = c => typeof c === 'string' ? parseInt(c.slice(1), 16) : c;
// delta of an item on the two floor axes (an axis the wall snap derives, or an item without a legacy twin: 0)
export function furDelta(it) {
  const ref = it && FUR_REF[it.id]; if (!ref) return [0, 0];
  return [it.x !== null && it.x !== undefined && ref.x !== null ? eps(r4(it.x - ref.x)) : 0, it.z !== null && it.z !== undefined && ref.z !== null ? eps(r4(it.z - ref.z)) : 0];
}
export function deriveHouse(J) {
  const furniture = J.furniture || [], byId = Object.fromEntries(furniture.map(f => [f.id, f]));
  const delta = {}; for (const id of Object.keys(FUR_REF)) delta[id] = furDelta(byId[id]);
  const hides = {}; for (const h of LEGACY_HIDES) { const d = (J.hides || []).find(q => q.id === h.id) || h; hides[h.id.slice(4)] = { x: d.x, z: d.z, y: d.y, yaw: d.yaw * Math.PI / 180, exit: { x: d.exit.x, z: d.exit.z } }; }
  const lights = {}; for (const l of LEGACY_LIGHTS) { const d = (J.lights || []).find(q => q.id === l.id) || l; lights[l.id.slice(4)] = { x: d.x, y: d.y, z: d.z, color: hexInt(d.color), i: d.i, dist: d.dist, shadow: !!d.shadow }; }
  const sp = { stocking: { ...LEGACY_SPOTS.stocking, ...((J.spots || {}).stocking || {}) }, treePresent: { ...LEGACY_SPOTS.treePresent, ...((J.spots || {}).treePresent || {}) } };
  const spotDelta = { stocking: [eps(r4(sp.stocking.x - LEGACY_SPOTS.stocking.x)), eps(r4(sp.stocking.z - LEGACY_SPOTS.stocking.z))], treePresent: [eps(r4(sp.treePresent.x - LEGACY_SPOTS.treePresent.x)), eps(r4(sp.treePresent.z - LEGACY_SPOTS.treePresent.z))] };
  const nav = {}; for (const [n, t] of Object.entries(NAV_TIED)) nav[n] = t.fur ? delta[t.fur] : spotDelta[t.spot];
  return { furniture, byId, delta, hides, lights, spots: sp, spotDelta, nav, place: furniture.filter(f => f.model) };
}

// ---- checks (stage_check.mjs, stage_lint.mjs and the exporter): errors fail, warnings print ----
export function checkHouse(J) {
  const errs = [], warns = [];
  const ids = (J.furniture || []).map(f => f.id); if (new Set(ids).size !== ids.length) errs.push('duplicate furniture ids');
  for (const id of OWNED) if (!ids.includes(id)) errs.push(`${id} is missing (level.js builds colliders, hit boxes and dressing for it: it cannot be deleted; move it away instead)`);
  for (const f of J.furniture || []) {
    if (!FUR_REF[f.id] && f.col && (typeof f.x !== 'number' || typeof f.z !== 'number')) errs.push(`${f.id}: a new piece with col needs x and z`);
    const ref = FUR_REF[f.id], leg = LEGACY_FUR.find(q => q.id === f.id);
    if (f.model && !MODEL_FILES.includes(f.model)) errs.push(`${f.id}: model "${f.model}" is not one of ${MODEL_FILES.join(', ')}`);
    if (!f.kind || !KINDS.includes(f.kind)) errs.push(`${f.id}: kind "${f.kind}" is not a known kind (${KINDS.join(', ')})`);
    if (f.model && (!f.front || !f.face || !f.fit)) errs.push(`${f.id}: a modelled item needs front, face and fit`);
    if (f.model && f.back) { const ax = f.back[0] === 'x' ? 'x' : 'z'; if (f[ax] !== null) warns.push(`${f.id}: ${ax} is snapped by back, it is ignored (export it as null)`); }
    if (leg) {
      if (FIXED.includes(f.id)) for (const k of ['x', 'y', 'z']) if (f[k] !== leg[k]) errs.push(`${f.id}: ${k} ${f[k]} differs from ${leg[k]}: this piece is part of the shell (chimney breast, opening, embers) and is fixed`);
      for (const k of ['kind', 'model', 'front', 'face', 'cast']) if (f[k] !== leg[k]) errs.push(`${f.id}: ${k} "${f[k]}" differs from the legacy "${leg[k]}" (turning or re-modelling legacy pieces is not editable in this phase; the colliders do not turn)`);
      if (JSON.stringify(f.fit) !== JSON.stringify(leg.fit)) errs.push(`${f.id}: fit ${JSON.stringify(f.fit)} differs from ${JSON.stringify(leg.fit)}`);
      if (JSON.stringify(f.back) !== JSON.stringify(leg.back)) errs.push(`${f.id}: back ${JSON.stringify(f.back)} differs from ${JSON.stringify(leg.back)}`);
      if (ref && f.y !== ref.y) errs.push(`${f.id}: y ${f.y} differs from ${ref.y} (floors are fixed: the colliders stay on their floor)`);
    }
  }
  const hs = (J.hides || []).map(h => h.id);
  for (const h of LEGACY_HIDES) if (!hs.includes(h.id)) errs.push(`${h.id} is missing`);
  for (const h of J.hides || []) { if (!LEGACY_HIDES.some(q => q.id === h.id)) errs.push(`${h.id}: only the five legacy hides exist (a hide needs a built interaction mesh)`); const lg = LEGACY_HIDES.find(q => q.id === h.id); if (lg && FIXED.includes(h.id) && (h.x !== lg.x || h.z !== lg.z || h.y !== lg.y || h.yaw !== lg.yaw || h.exit.x !== lg.exit.x || h.exit.z !== lg.exit.z)) errs.push(`${h.id}: fixed (its interaction mesh is part of the bay window)`); if (lg && h.y !== lg.y) errs.push(`${h.id}: y is fixed (floor)`); }
  const ls = (J.lights || []).map(l => l.id);
  if ((J.lights || []).length !== 10) errs.push(`${(J.lights || []).length} lights, exactly 10 are required (each PointLight is part of every shader program key)`);
  for (const r of LIGHT_ROLES) if (!ls.includes('lit.' + r)) errs.push(`lit.${r} is missing`);
  for (const l of J.lights || []) { if (!LIGHT_ROLES.includes(l.id.slice(4))) errs.push(`${l.id}: unknown light (the roles are ${LIGHT_ROLES.join(', ')})`); if (l.shadow !== LEGACY_LIGHTS.find(q => q.id === l.id).shadow) errs.push(`${l.id}: shadow is fixed (two shadow lights; the count is part of the program key)`); const lg = LEGACY_LIGHTS.find(q => q.id === l.id); if (FIXED.includes(l.id) && (l.x !== lg.x || l.y !== lg.y || l.z !== lg.z || l.i !== lg.i || l.dist !== lg.dist)) errs.push(`${l.id}: fixed (models.js moves it with the range)`); if (['lit.fire', 'lit.tree', 'lit.nursery', 'lit.study'].includes(l.id) && l.i !== lg.i) warns.push(`${l.id}: the intensity is driven by main.js (flicker / inside); the value only sets the start`); if (!(l.dist > 0) || !(l.i >= 0)) errs.push(`${l.id}: dist and i must be positive`); }
  const sp = J.spots || {};
  for (const k of ['stocking', 'treePresent']) if (!sp[k]) errs.push(`spots.${k} missing`);
  if (sp.stocking && sp.stocking.y !== LEGACY_SPOTS.stocking.y) errs.push('spots.stocking: y is fixed (the chimney breast of the nursery)');
  return { errs, warns };
}
