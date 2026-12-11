// No-Blender check: the committed JSON parses, deriveMarket runs, every type is known, the required ids are present,
// and sha256(stage/market.blend) === source.sha256 (otherwise: the .blend was saved without re-exporting).
import fs from 'node:fs';
import crypto from 'node:crypto';
import { deriveMarket, TYPES } from '../src/stagerules.js';
const root = new URL('..', import.meta.url).pathname;
const J = JSON.parse(fs.readFileSync(root + 'src/stage/market.json', 'utf8'));
const errs = [];
try { deriveMarket(JSON.parse(JSON.stringify(J))); } catch (e) { errs.push('deriveMarket: ' + e.message); }
const walk = (it, top) => { if (!(it.type in TYPES)) errs.push('unknown type ' + it.type + ' (' + (it.id || '') + ')'); (it.parts || []).forEach(q => walk(q)); };
J.props.forEach(walk);
const ids = new Set([...J.buildings, ...J.props, ...J.lamps, ...J.strings].map(x => x.id));
if (ids.size !== J.buildings.length + J.props.length + J.lamps.length + J.strings.length) errs.push('duplicate ids');
if (J.tutorial.barrow.id !== 'tut.barrow' || J.tutorial.barrel.id !== 'tut.barrel') errs.push('tut.barrow / tut.barrel missing');
if (!J.npc.tutStart || !J.npc.drunkPost || !(J.npc.drunkWander && J.npc.drunkWander.pts.length >= 2)) errs.push('npc.tut_start / npc.drunk_post / path.drunk_wander missing');
const blend = root + J.source.blend;
if (!fs.existsSync(blend)) errs.push('missing ' + J.source.blend);
else { const h = crypto.createHash('sha256').update(fs.readFileSync(blend)).digest('hex'); if (h !== J.source.sha256) errs.push(`the .blend does not match the JSON (source.sha256). Re-export: npm run stage:export (or run stage_export_run.py in Blender)`); }
if (errs.length) { errs.forEach(e => console.log('stage_check FAIL:', e)); process.exit(1); }
console.log('stage_check OK (' + J.props.length + ' props, ' + J.buildings.length + ' buildings)');
