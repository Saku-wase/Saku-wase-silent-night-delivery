// Street-lamp states, for looks only (detail_loop/lamp_states.md): every outdoor street lamp is `steady`, `pulse`, `flicker` or `off`.
// ONE per-lamp factor f (0..1) is computed here, once per frame (update(t)), from a deterministic seed per lamp (a hash of the lamp's id; never the shared `rnd` stream).
// Everything that belongs to a lamp follows that same factor through a "sink" registered here: the glass (vertex colour), the halo point, the ground pool and wall wash
// (vertex colour), the real PointLight (intensity), the lane's baked road pools, the fog cone, the post-pass glow slots (lampK) and the flake glow (flakeLamps).
// Nothing here changes a shader program, a draw call or a light count. Game logic never reads this module: positions / intensities it needs stay the unmodulated ones.
import * as THREE from 'three';
import { CODE_LAMPS, LIGHT_STATES } from './lampcode.js';

export { LIGHT_STATES };
export const LAMPS = [];                                   // every registered lamp: { id, area, state, x, y, z, f, ... }
const byId = new Map();
export const lampF = { value: new Float32Array(64).fill(1) };   // uniform-ready: lampF.value[lamp.index] = the factor (for shaders that want one lamp's factor)
export const slotK = new Float32Array(6).fill(1);          // the factor of the lamp in each of the 6 post-pass lamp slots (post.js `lampK`)
// For the snow shader (branch claude/snow-real wraps flakes round lamps): flakeLamps.value[i] is the slot position, y = -99 while that lamp is out;
// slotK[i] is the smooth factor, to be multiplied into the wrap strength there.

const hashStr = (s) => { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h; };
const mulberry = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const TAU = Math.PI * 2, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- registration ----
// a lamp built in code takes its state from the CODE_LAMPS table (src/lampcode.js); a lamp of a Blender area passes the custom property `light`
export function codeLamp(id) { const l = CODE_LAMPS.find(c => c.id === id); if (!l) throw new Error('lampstate: unknown code lamp ' + id); return l; }
export function register({ id, area, x, y = 3.2, z, light = 'steady' }) {
  if (byId.has(id)) return byId.get(id);
  if (!LIGHT_STATES.includes(light)) throw new Error(`lampstate: ${id}: light "${light}" is not one of ${LIGHT_STATES.join(' / ')}`);
  const r = mulberry(hashStr('lamp:' + id)), o = {
    id, area, state: light, x, y, z, index: LAMPS.length + 1, f: -1, sinks: [],
    // pulse: period 2.5..5 s (differs per lamp), phase 0..1
    per: 2.5 + 2.5 * r(), ph: r(),
    // flicker: three wander layers + a fast jitter, and the dropout schedule (below)
    w1: 0.35 + 0.35 * r(), w2: 1.6 + 1.4 * r(), p1: r() * TAU, p2: r() * TAU, nz: r() * 977, jr: 11 + 5 * r(),
    ev: [], evT: -1, evEnd: 0, evR: mulberry(hashStr('flick:' + id)), evI: 0,
  };
  o.evEnd = o.evR() * 5;   // the first dropout comes 3..9 s after the start (the gap is added when the group is generated)
  LAMPS.push(o); byId.set(id, o); return o;
}
export const get = (id) => byId.get(id);

// ---- the factor ----
const vn = (x, s) => { const i = Math.floor(x), f = x - i, h = (k) => { const q = Math.sin((k + s) * 127.1) * 43758.5453; return (q - Math.floor(q)) * 2 - 1; }; const u = f * f * (3 - 2 * f); return h(i) * (1 - u) + h(i + 1) * u; };
const FALL = 0.035, REC = 0.18;   // a dropout switches off in 35 ms and recovers over 180 ms
function genEvents(l, upTo) {
  const r = l.evR;
  while (l.evEnd < upTo) {
    let s = l.evEnd + 3 + 6 * r();                     // 3..9 s of burning between dropout groups
    let d = 0.1 + 0.4 * r(); l.ev.push([s, s + d]);    // a dropout lasts 0.1..0.5 s
    let e = s + d;
    if (r() < 0.4) { const g = 0.12 + 0.16 * r(), d2 = 0.08 + 0.17 * r(); l.ev.push([e + g, e + g + d2]); e = e + g + d2; }   // sometimes a double blink
    l.evEnd = e;
  }
}
export function factor(l, t) {
  switch (l.state) {
    case 'off': return 0;
    case 'pulse': return 0.775 + 0.225 * Math.sin(TAU * (t / l.per + l.ph));     // swells and fades between 0.55 and 1.0
    case 'flicker': {
      const n = 0.5 * Math.sin(TAU * l.w1 * t + l.p1) + 0.3 * Math.sin(TAU * l.w2 * t + l.p2) + 0.2 * vn(t * l.jr, l.nz);   // |n| <= 1
      let w = 0.775 + 0.175 * n;                                                    // wavers in 0.6..0.95
      genEvents(l, t + 12);
      if (t < l.evT) l.evI = 0; l.evT = t;
      while (l.evI < l.ev.length && l.ev[l.evI][1] + REC < t) l.evI++;
      let env = 0;
      for (let i = l.evI; i < l.ev.length; i++) {
        const [s, e] = l.ev[i]; if (s > t) break;
        const v = t < e ? ss(0, FALL, t - s) : 1 - ss(0, REC, t - e);
        if (v > env) env = v;
      }
      return w * (1 - env);
    }
    default: return 1;
  }
}

// ---- sinks: what follows a lamp's factor ----
export function bindFn(l, fn) { if (!l) return; l.sinks.push(fn); if (l.f >= 0) fn(l.f); }
// vertex colour of `count` vertices from `start` in a colour attribute: rgb = floor + (1 - floor) * f  (glass keeps a little colour when out, light-only things go to black)
export function bindColor(l, attr, start, count, floor = 0) {
  if (!l) return;
  const a = attr.array; l.sinks.push((f) => { const v = floor + (1 - floor) * f; for (let i = start * 3, e = (start + count) * 3; i < e; i++) a[i] = v; attr.needsUpdate = true; });
  if (l.f >= 0) { const v = floor + (1 - floor) * l.f; for (let i = start * 3, e = (start + count) * 3; i < e; i++) a[i] = v; }
}
// a chunk tags what it builds while a lamp is being made: tag(c, lamp) ... tag(c, null)
export const tag = (c, l) => { c.curLamp = l || null; };
const after = [];   // callbacks run once per frame after the factors changed: fn(changedAny)
export const onAfter = (fn) => after.push(fn);

// ---- per frame ----
let anyChanged = false;
export function update(t) {
  anyChanged = false;
  for (const l of LAMPS) {
    const f = Math.min(1, Math.max(0, factor(l, t)));
    if (Math.abs(f - l.f) < 1e-4) continue;
    l.f = f; lampF.value[l.index] = f; anyChanged = true;
    for (const s of l.sinks) s(f);
  }
  for (const fn of after) fn(anyChanged);
}
// first call before anything is built: give every lamp its state-at-time-0 so sinks bound later start in the right state
export function prime(t = 0) { for (const l of LAMPS) { l.f = Math.min(1, Math.max(0, factor(l, t))); lampF.value[l.index] = l.f; } }

// ---- the post-pass slots and the flake glow ----
const nearest = (x, z) => { let b = null, bd = 0.8 * 0.8; for (const l of LAMPS) { const d = (l.x - x) ** 2 + (l.z - z) ** 2; if (d < bd) { bd = d; b = l; } } return b; };
// lp: the post pass's lampPos (6 Vector3), flake: the snow shader's copy (same slots; y = -99 while the lamp is out), K: the factors
export function syncSlots(lp, flake) {
  for (let i = 0; i < 6; i++) {
    const p = lp[i], l = p.y > 0 ? nearest(p.x, p.z) : null, f = l ? Math.max(0, l.f) : 1;
    slotK[i] = f; flake[i].copy(p); if (f < 0.3) flake[i].y = -99;
  }
}
