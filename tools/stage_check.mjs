// No-Blender check over every area of tools/stage_areas.json: the committed JSON parses, derives, every type is known, required ids and min counts are present,
// sha256(.blend) === source.sha256 (otherwise the .blend was saved without re-exporting), src/stagedata.js imports exactly the registry's files,
// and tools/stage_refs.json + src/stage/rules.json are fresh.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { deriveMarket, deriveArea, TYPES } from '../src/stagerules.js';
import { buildRefs, buildRules, registry } from './stage_refs.mjs';
import { LIGHT_STATES } from '../src/lampcode.js';
import { checkHouse, deriveHouse, FUR_ORDER } from '../src/houserules.js';
const root = new URL('..', import.meta.url).pathname;
const errs = [], summary = [];
const err = (a, m) => errs.push(`[${a}] ${m}`);
const rules = buildRules();
function shaCheck(name, cfg, J) {
  const blend = root + cfg.blend;
  if (J.source.blend !== cfg.blend) err(name, `source.blend is ${J.source.blend}`);
  if (!fs.existsSync(blend)) err(name, 'missing ' + cfg.blend);
  else { const h = crypto.createHash('sha256').update(fs.readFileSync(blend)).digest('hex'); if (h !== J.source.sha256) err(name, `the .blend does not match the JSON (source.sha256). Re-export: npm run stage:export (or run stage_export_run.py in Blender)`); }
}
for (const [name, cfg] of Object.entries(registry)) {
  const jf = root + cfg.json;
  if (!fs.existsSync(jf)) { err(name, 'missing ' + cfg.json); continue; }
  const J = JSON.parse(fs.readFileSync(jf, 'utf8'));
  if ((J.version || 1) !== cfg.version) err(name, `version ${J.version} != registry ${cfg.version}`);
  if (J.area !== name) err(name, `JSON area is "${J.area}"`);
  if (cfg.kit === 'house') {   // phase 3: furniture / hides / lights / spots (no props, no types)
    const { errs: e, warns: w } = checkHouse(J); e.forEach(m => err(name, m)); w.forEach(m => console.log(`stage_check warning: [${name}] ${m}`));
    try { deriveHouse(JSON.parse(JSON.stringify(J))); } catch (x) { err(name, 'derive: ' + x.message); }
    const order = J.furniture.map(f => f.id), legacy = order.filter(i => FUR_ORDER.includes(i)); if (legacy.join() !== FUR_ORDER.filter(i => order.includes(i)).join()) err(name, 'furniture is not in the legacy build order (the writer sorts it; re-export)');
    shaCheck(name, cfg, J); summary.push(`${name}: ${J.furniture.length} furniture, ${J.hides.length} hides, ${J.lights.length} lights`); continue;
  }
  try { if (name === 'market') deriveMarket(JSON.parse(JSON.stringify(J))); else deriveArea(JSON.parse(JSON.stringify(J)), rules[name] || {}); } catch (e) { err(name, 'derive: ' + e.message); }
  const walk = (it) => { if (!(it.type in TYPES)) err(name, 'unknown type ' + it.type + ' (' + (it.id || '') + ')'); (it.parts || []).forEach(walk); };
  (J.props || []).forEach(walk);
  const all = [...(J.structures || []).flatMap(b => [b.id, ...(b.facades || []).map(f => f.id)]).map(id => ({ id })), ...(J.props || []), ...(J.lamps || []), ...(J.strings || []), ...(J.decals || []), ...(J.ground || [])].map(x => x.id);
  if ((J.structures || []).length && !cfg.structures) err(name, 'structures in an area that does not take them (registry structures: true)');
  if (cfg.structures && cfg.chunks) { const st = (J.structures || []); for (const b of st) if (!(b.chunk in cfg.chunks)) err(name, `${b.id}: chunk "${b.chunk}" is not a chunk of this area`); }
  if ((J.decals || []).length && !cfg.decals) err(name, 'decals in an area that does not take them (registry decals: true)');
  if ((J.ground || []).length && !cfg.ground) err(name, 'ground items in an area that does not take them (registry ground: true)');
  for (const g of J.ground || []) { if (g.chunk && cfg.chunks && !(g.chunk in cfg.chunks)) err(name, `${g.id}: chunk "${g.chunk}" is not a chunk of this area`); if (cfg.chunks && Object.keys(cfg.chunks).length > 1 && ['roadStrip', 'groundPlane', 'channel'].includes(g.type) && !g.chunk) err(name, `${g.id}: needs a chunk (this area has several)`); }
  for (const [t, n] of Object.entries(cfg.groundMin || {})) if ((J.ground || []).filter(g => g.type === t).length < n) err(name, `needs at least ${n} ground "${t}" (an instanced mesh with 0 instances would drop a shader program)`);
  for (const d of J.decals || []) if (d.type === 'wallLamp' && !LIGHT_STATES.includes(d.p && d.p.light)) err(name, `${d.id}: light must be one of ${LIGHT_STATES.join(' / ')}`);
  if (cfg.chunks) for (const x of [...(J.props || []), ...(J.lamps || []), ...(J.strings || [])]) if (Object.keys(cfg.chunks).length > 1 && !(x.chunk in cfg.chunks)) err(name, `${x.id} has no valid chunk`);
  if (new Set(all).size !== all.length) err(name, 'duplicate ids');
  // lamp look (custom property `light`): every lamp and lantern carries one of the four states
  for (const l of [...(J.lamps || []), ...(J.props || []).filter(p => p.type === 'lantern')]) { const v = l.p && l.p.light; if (!LIGHT_STATES.includes(v)) err(name, `${l.id}: light must be one of ${LIGHT_STATES.join(' / ')} (is ${JSON.stringify(v)})`); }
  if (name === 'market') {
    if (J.tutorial.barrow.id !== 'tut.barrow') err(name, 'tut.barrow missing');
    if (J.tutorial.barrel) err(name, 'tut.barrel belongs to alley.json now');
    if (!J.npc.tutStart || !J.npc.drunkPost || !(J.paths && J.paths.drunkWander && J.paths.drunkWander.pts.length >= 2)) err(name, 'npc.tut_start / npc.drunk_post / path.drunk_wander missing');
  } else {
    const camel = k => k.replace(/_([a-z0-9])/g, (m, c) => c.toUpperCase());   // tut_spot2 -> tutSpot2 (object names are snake_case, JSON keys camelCase)
    const has = { npc: k => J.npc && J.npc[camel(k)], path: k => J.paths && J.paths[camel(k)], anchor: k => J.anchors && J.anchors[camel(k)], tut: k => J.tutorial && J.tutorial[k] };
    for (const r of cfg.required) { const [kind, key] = r.split('.'); if (!(has[kind] && has[kind](key))) err(name, 'required ' + r + ' missing'); }
    for (const [t, n] of Object.entries(cfg.minCount || {})) if (J.props.filter(p => p.type === t).length < n) err(name, `needs at least ${n} "${t}"`);
    if (cfg.litLanterns != null) { const lit = J.props.filter(p => p.type === 'lantern' && (!p.p || p.p.lit !== false)).length; if (lit !== cfg.litLanterns) err(name, `${lit} lit lanterns, exactly ${cfg.litLanterns} are required (PointLights are part of every program key)`); }
    const allowed = new Set(cfg.types); for (const p of J.props) if (!allowed.has(p.type)) err(name, `type ${p.type} (${p.id}) is not allowed in this area`);
  }
  shaCheck(name, cfg, J);
  summary.push(`${name}: ${(J.props || []).length} props` + ((J.decals || []).length ? `, ${J.decals.length} decals` : '') + ((J.ground || []).length ? `, ${J.ground.length} ground` : ''));
}
// registry <-> stagedata.js
const sd = fs.readFileSync(root + 'src/stagedata.js', 'utf8');
const imported = [...sd.matchAll(/from '\.\/stage\/([a-z0-9_]+)\.json'/g)].map(m => m[1]).filter(n => n !== 'rules').sort().join(',');
if (imported !== Object.keys(registry).sort().join(',')) err('registry', `src/stagedata.js imports [${imported}] but the registry has [${Object.keys(registry).sort().join(',')}]`);
// derived files fresh
const text = o => JSON.stringify(o, null, 1) + '\n';
for (const [f, o] of [['tools/stage_refs.json', buildRefs()], ['src/stage/rules.json', rules]]) if (!fs.existsSync(root + f) || fs.readFileSync(root + f, 'utf8') !== text(o)) err('refs', `${f} is stale (run: node tools/stage_refs.mjs)`);
if (errs.length) { errs.forEach(e => console.log('stage_check FAIL:', e)); process.exit(1); }
console.log('stage_check OK (' + summary.join('; ') + ')');
