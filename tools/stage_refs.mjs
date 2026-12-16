// Derived files for the stage tools (node, pure): tools/stage_refs.json (constants + outlines the Blender bootstrap draws as the 90_reference collection)
// and src/stage/rules.json (the per-area rules the game reads: noColBands ...), both from src/stageconst.js and tools/stage_areas.json.
//   node tools/stage_refs.mjs          write both
//   node tools/stage_refs.mjs --check  exit 1 when a file on disk is stale
import fs from 'node:fs';
import * as C from '../src/stageconst.js';
import crypto from 'node:crypto';
import { DECAL_TYPES, GROUND_TYPES, LIGHT_STATES, FACADE_P, FACADE_INTS, BRICKS, SIGN_CELLS, FASCIA_ROWS, FACE_NORMAL, STRUCT_TYPES, deriveStructures, facadeLayout, layoutText } from '../src/structrules.js';
import * as HC from '../src/houseconst.js';
import { FUR_ORDER, LEGACY_HIDES, LEGACY_LIGHTS, FIXED, OWNED, NAV_TIED, MODEL_FILES, legacyJson } from '../src/houserules.js';
const root = new URL('..', import.meta.url).pathname;
export const registry = JSON.parse(fs.readFileSync(root + 'tools/stage_areas.json', 'utf8'));
const r4 = v => Math.round(v * 1e4) / 1e4;
export function buildRefs() {
  const consts = {}; for (const [k, v] of Object.entries(C)) consts[k] = v;
  const rect = (x0, x1, z0, z1) => ({ x0, x1, z0, z1 });
  const lane = registry.lane;
  const out = { consts, areas: {}, decalTypes: JSON.parse(JSON.stringify(DECAL_TYPES)), groundTypes: JSON.parse(JSON.stringify(GROUND_TYPES)), lightStates: LIGHT_STATES };
  if (lane) {
    const b = lane.bounds, bands = (lane.rules && lane.rules.noColBands) || [];
    out.areas.lane = {
      outlines: {
        'ref.street': rect(b.x0, b.x1, b.z0, b.z1),
        'ref.carriageway': rect(-21.3, 30, -3.5, -1.1),
        'ref.shopstrip': rect(b.x0, b.x1, C.LANE_Z, bands[0] ? bands[0].z1 : -3.9),
        'ref.facades': rect(b.x0, b.x1, bands[1] ? bands[1].z0 : -0.35, 0.6),
        'ref.arch': rect(C.ARCH_ZONE.x0, C.ARCH_ZONE.x1, C.ARCH_ZONE.z0, C.ARCH_ZONE.z1),
      },
      points: { 'ref.start': C.START, 'ref.opening_start': C.OPENING_START, 'ref.ladder_foot': C.LADDER_FOOT },
    };
  }
  if (registry.alley) {
    const b = registry.alley.bounds;
    out.areas.alley = {
      outlines: { 'ref.floor': rect(-57, -53, b.z0, -9), 'ref.bend': rect(-53, b.x1, -13, -9), 'ref.mouth_zone': rect(-37.2, b.x1, -16, -6) },
      points: { 'ref.alley_in': { x: C.ALLEY_X, z: -49.2 } },
    };
  }
  if (registry.road) {
    const b = registry.road.bounds, R = C.ROAD;
    out.areas.road = {
      outlines: { 'ref.road': rect(R.w0, R.e1, b.z0, b.z1), 'ref.carriageway': rect(R.w1, R.e0, b.z0, b.z1), 'ref.house2': rect(-46.5, -34.5, -8.5, 13.5), 'ref.dray_span': rect(R.w0, R.e1, -51.5, -48.5) },
      points: { 'ref.house2_door': { x: -34.4, z: 4 } },
    };
  }
  if (registry.station) {
    const b = registry.station.bounds, R = C.ROAD;
    out.areas.station = {
      outlines: { 'ref.station_wall': rect(-36, -6, -97, -80.75), 'ref.canopy': rect(-33.95, -26.05, -81, -77.7), 'ref.road': rect(R.w0, R.e1, b.z0, b.z1), 'ref.carriageway': rect(R.w1, R.e0, b.z0, b.z1) },
      points: { 'ref.back_door': { x: -30, z: -80.95 } },
    };
  }
  // phase 3: the house (stage/house.blend). order lists = the legacy build order of the arrays; the shell constants draw the reference collection; legacy = the seed of the first export
  if (registry.house) out.house = { order: FUR_ORDER, hideOrder: LEGACY_HIDES.map(h => h.id), lightOrder: LEGACY_LIGHTS.map(l => l.id), fixed: FIXED, owned: OWNED, navTied: NAV_TIED, models: MODEL_FILES, legacy: legacyJson(),
    shell: { W: HC.W, HW: HC.HW, D: HC.D, FL2: HC.FL2, CEIL: HC.CEIL, HALL: HC.HALL, STAIRS: HC.STAIRS, ROOMS: HC.ROOMS, DOOR_DEFS: HC.DOOR_DEFS },
    nav: { nodes: HC.LEGACY_NAV_NODES, edges: HC.NAV_EDGES } };
  // phase 4a: the structure schema for the Blender side (block / facade parameters, enums) and the layout digests of every facade of the committed area files (the parity test of the python elevation drawing)
  out.structures = { types: Object.keys(STRUCT_TYPES), facadeP: FACADE_P, ints: FACADE_INTS, bricks: BRICKS, signCells: SIGN_CELLS, fasciaRows: FASCIA_ROWS, faceNormal: FACE_NORMAL };
  out.layouts = {};
  for (const [name, a] of Object.entries(registry)) {
    if (a.kit === 'house' || !fs.existsSync(root + a.json)) continue;
    const J = JSON.parse(fs.readFileSync(root + a.json, 'utf8')); if (!J.structures) continue;
    for (const f of deriveStructures(J, name).facades) { const L = facadeLayout(f); out.layouts[f.id] = { storeys: L.storeys, windows: L.windows.length, doors: L.doors.length, sha: crypto.createHash('sha1').update(layoutText(L)).digest('hex').slice(0, 16) }; }
  }
  // host faces of the decals (stageconst.js FACES), per area: drawn as thin wire boxes in 90_reference (ref.face.*) and the frames the exporter projects a decal onto
  for (const [id, f] of Object.entries(C.FACES)) { const a = (out.areas[f.area] ||= {}); (a.faces ||= {})[id] = { ox: f.ox, oz: f.oz, nx: f.nx, nz: f.nz, len: f.len, h: f.h, chunk: f.chunk || null }; }
  return JSON.parse(JSON.stringify(out), (k, v) => typeof v === 'number' ? r4(v) : v);
}
export function buildRules() {
  const out = {};
  for (const [name, a] of Object.entries(registry)) if (a.rules) out[name] = { ...a.rules, ...(a.litLanterns != null ? { litLanterns: a.litLanterns } : {}) };
  return out;
}
const files = { 'tools/stage_refs.json': buildRefs(), 'src/stage/rules.json': buildRules() };
const text = o => JSON.stringify(o, null, 1) + '\n';
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const check = process.argv.includes('--check'); let bad = 0;
  for (const [f, o] of Object.entries(files)) {
    const cur = fs.existsSync(root + f) ? fs.readFileSync(root + f, 'utf8') : '';
    if (check) { if (cur !== text(o)) { console.log('stage_refs: stale ' + f + ' (run: node tools/stage_refs.mjs)'); bad++; } }
    else { fs.writeFileSync(root + f, text(o)); console.log('stage_refs: wrote', f); }
  }
  if (check && !bad) console.log('stage_refs OK');
  process.exit(bad ? 1 : 0);
}
