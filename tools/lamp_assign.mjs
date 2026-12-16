// Deterministic assignment of the `light` state (steady / pulse / flicker / off) to every outdoor street lamp.
//   node tools/lamp_assign.mjs            print the table and the checks
//   node tools/lamp_assign.mjs --write    also write tools/lamp_states.json (read by tools/lamp_apply.py) and the states of src/lampcode.js
// Lamps are put in the order a player meets them (station, market, alley, road, lane); a seeded search picks the arrangement with the lowest cost:
// shares 50/20/20/10, a mix in every area, no two `off` lamps next to each other (in the order or within 15 m), no clusters of one non-steady state.
// Never touches the shared rnd stream of the game (this is an offline script with its own generator).
import fs from 'node:fs';
import { CODE_LAMPS } from '../src/lampcode.js';
import { FACES, LEGACY_FACES } from '../src/stageconst.js';
import { facePt } from '../src/structrules.js';
const J = (n) => JSON.parse(fs.readFileSync(new URL(`../src/stage/${n}.json`, import.meta.url)));
const WRITE = process.argv.includes('--write');

// ---- the lamps, in route order ----
const lamps = [];
const add = (id, area, x, z, extra = {}) => lamps.push({ id, area, x, z, ...extra });
// excluded lamps stay steady (reason in the doc)
const EXCL = { 'arch': 'the arch lamp: archtrain.js already shudders it when the train passes', 'lamp.r03': 'the title flythrough (dread.js) puts this lamp out on a script' };
for (const l of J('station').lamps) add(l.id, 'station', l.x, l.z);   // station.json, in the order of the ids (stn.01..03 = the order along the forecourt)
const mk = J('market'); const nn = (list, from) => { const out = [], rest = [...list]; let cur = from; while (rest.length) { rest.sort((a, b) => Math.hypot(a.x - cur.x, a.z - cur.z) - Math.hypot(b.x - cur.x, b.z - cur.z)); cur = rest.shift(); out.push(cur); } return out; };
const stn = lamps.filter(l => l.area === 'station');
for (const l of nn(mk.lamps.filter(l => (l.p || {}).lit !== false), stn[stn.length - 1])) add(l.id, 'market', l.x, l.z);
const dead = [...mk.lamps.filter(l => (l.p || {}).lit === false).map(l => l.id), ...J('road').lamps.filter(l => (l.p || {}).lit === false).map(l => l.id), ...J('lane').props.filter(p => p.type === 'lantern' && (p.p || {}).lit === false).map(p => p.id)];
const al = J('alley').lamps.map(l => ({ id: l.id, x: l.x, z: l.z })); for (const d of J('alley').decals.filter(d => d.type === 'wallLamp')) { const [x, z] = facePt(FACES[d.host] || LEGACY_FACES[d.host], d.u, 0.55); al.push({ id: d.id.replace(/^dcl\./, ''), x, z }); }   // the wall lamp is a decal now (its light point sits 0.55 m off the wall)
al.sort((a, b) => a.z - b.z).forEach(l => add(l.id, 'alley', l.x, l.z));
J('road').lamps.filter(l => (l.p || {}).lit !== false).sort((a, b) => a.z - b.z).forEach(l => add(l.id, 'road', l.x, l.z));
J('lane').props.filter(p => p.type === 'lantern' && (p.p || {}).lit !== false).sort((a, b) => a.x - b.x).forEach(p => add(p.id, 'lane', p.x, p.z));

// tutorial landmarks (the text and the markers point at these): a lamp within 2.5 m of one stays steady
const TUT = [[-40, -72, 'tut.barrow'], [-56, -30.5, 'tut.barrel'], [-55, -50.4, 'tut.spot2'], [-33.4, -11, 'tut.spot3'], [-30, -79, 'tut.start'], [-53, -65, 'npc.drunk_post']];
for (const l of lamps) { const t = TUT.find(([x, z]) => Math.hypot(x - l.x, z - l.z) < 2.5); if (t) EXCL[l.id] = 'within 2.5 m of ' + t[2] + ' (tutorial)'; if (EXCL[l.id]) l.fixed = true; }
const free = lamps.filter(l => !l.fixed), N = free.length;

// ---- target counts: 50 / 20 / 20 / 10 of the included lamps, rounded so that no share is off by more than 0.5 lamps where possible ----
const SH = { steady: .5, pulse: .2, flicker: .2, off: .1 };
const cnt = { steady: Math.round(N * .5), pulse: Math.round(N * .2), flicker: Math.round(N * .2), off: Math.round(N * .1) };
let diff = N - Object.values(cnt).reduce((a, b) => a + b, 0); if (diff) cnt.steady += diff;
const states = [];
for (const k of ['steady', 'pulse', 'flicker', 'off']) for (let i = 0; i < cnt[k]; i++) states.push(k);

// ---- seeded search ----
const mulberry = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const rnd = mulberry(1888);
const d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const areas = [...new Set(free.map(l => l.area))];
function cost(s) {
  let c = 0;
  for (let i = 0; i < N; i++) {
    if (s[i] === 'steady') continue;
    if (i + 1 < N && s[i + 1] === s[i]) c += s[i] === 'off' ? 1000 : 20;
    for (let j = i + 1; j < N; j++) { const dd = d(free[i], free[j]); if (s[j] === s[i] && dd < (s[i] === 'off' ? 15 : 8)) c += s[i] === 'off' ? 300 : 15; }
  }
  for (const a of areas) { const idx = free.map((l, i) => l.area === a ? i : -1).filter(i => i >= 0), ns = idx.filter(i => s[i] !== 'steady').length, n = idx.length;
    if (!ns) c += 60; if (n >= 3 && ns === n) c += 60; c += 8 * (ns - n * .5) ** 2; }
  let run = 0; for (let i = 0; i < N; i++) { run = s[i] === 'steady' ? run + 1 : 0; if (run > 3) c += 10; }
  let nsRun = 0; for (let i = 0; i < N; i++) { nsRun = s[i] !== 'steady' ? nsRun + 1 : 0; if (nsRun > 2) c += 12; }   // no long non-steady stretches
  // keep the non-steady lamps evenly spaced in the route
  const pos = s.map((x, i) => x !== 'steady' ? i : -1).filter(i => i >= 0); for (let k = 1; k < pos.length; k++) c += 3 * (pos[k] - pos[k - 1] - 2) ** 2 * 0.2;
  return c;
}
let best = null, bc = 1e18; const cur = [...states];
for (let it = 0; it < 300000; it++) {
  for (let i = cur.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cur[i], cur[j]] = [cur[j], cur[i]]; }
  const c = cost(cur); if (c < bc) { bc = c; best = [...cur]; }
}
free.forEach((l, i) => { l.light = best[i]; });
lamps.filter(l => l.fixed).forEach(l => { l.light = 'steady'; });

// ---- report ----
const out = {}; lamps.forEach(l => { out[l.id] = l.light; }); dead.forEach(id => { out[id] = 'steady'; }); out['arch'] = 'steady';
console.log('lamp'.padEnd(18), 'area'.padEnd(8), 'x'.padStart(7), 'z'.padStart(7), ' state');
for (const l of lamps) console.log(l.id.padEnd(18), l.area.padEnd(8), l.x.toFixed(1).padStart(7), l.z.toFixed(1).padStart(7), ' ' + l.light + (EXCL[l.id] ? '   (excluded: ' + EXCL[l.id] + ')' : ''));
console.log('arch lamp (lane.js archLamp)  steady (excluded:', EXCL.arch + ')');
console.log('dead lamps (lit = 0, never lit, not counted):', dead.join(', '));
const tot = { steady: 0, pulse: 0, flicker: 0, off: 0 }; free.forEach(l => tot[l.light]++);
console.log('included lamps', N, 'counts', JSON.stringify(tot), 'shares', Object.entries(tot).map(([k, v]) => k + ' ' + (100 * v / N).toFixed(1) + '%').join(', '), 'cost', bc.toFixed(1));
for (const a of areas) console.log(' ', a.padEnd(8), free.filter(l => l.area === a).map(l => l.light[0] + (l.light === 'off' ? 'F' : '')).join(' '));
if (WRITE) {
  fs.writeFileSync(new URL('./lamp_states.json', import.meta.url), JSON.stringify({ note: 'written by tools/lamp_assign.mjs --write; read by tools/lamp_apply.py', states: out, excluded: EXCL, dead }, null, 1) + '\n');
  let code = fs.readFileSync(new URL('../src/lampcode.js', import.meta.url), 'utf8');
  for (const l of CODE_LAMPS) code = code.replace(new RegExp(`(id: '${l.id.replace('.', '\\.')}'[^}]*light: ')[a-z]+(')`), `$1${out[l.id]}$2`);
  fs.writeFileSync(new URL('../src/lampcode.js', import.meta.url), code);
  console.log('wrote tools/lamp_states.json and src/lampcode.js');
}
