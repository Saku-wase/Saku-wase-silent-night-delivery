// Every sound is synthesised with Web Audio: no recordings, no licences to check.
import { Vector3 } from 'three';
import { NAV_NODES, NAV_EDGES, roomAt, stairAt, FL2, DOOR_DEFS, DOOR_OPEN, doorCross } from './level.js';
const TV = { on: false, bus: null, timer: 0, gen: 0 };
let ctx = null, master = null, musicBus = null, sfxBus = null, noiseBuf = null;
let volume = 0.8;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination);
  musicBus = ctx.createGain(); musicBus.gain.value = 0.5; musicBus.connect(master);
  sfxBus = ctx.createGain(); sfxBus.gain.value = 1; sfxBus.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  initVoiceBus();
}
export function setVolume(v) { volume = v; if (master) master.gain.value = v; }
const now = () => ctx.currentTime;

function env(g, t, a, peak, dcy) { peak = Math.max(peak, 0.0002); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dcy); }
function noise(t, dur, filterType, freq, q, peak, bus = sfxBus, attack = 0.005) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = filterType; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); env(g, t, attack, peak, dur);
  s.connect(f); f.connect(g); g.connect(bus); s.start(t, Math.random()); s.stop(t + attack + dur + 0.05);
  return f;
}
function tone(t, freq, dur, type, peak, bus = sfxBus, attack = 0.005, detune = 0) {
  const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; o.detune.value = detune;
  const g = ctx.createGain(); env(g, t, attack, peak, dur);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + attack + dur + 0.05);
  return o;
}

// ---------- effects ----------
export function step(kind, vol = 1) {
  if (!ctx) return; const t = now();
  const p = { crouch: 0.05, walk: 0.16, run: 0.3, stair: 0.22 }[kind] * vol;
  noise(t, 0.09, 'lowpass', 380 + Math.random() * 120, 1, p);
  noise(t, 0.04, 'bandpass', 1800, 2, p * 0.25);
}
export function splash(vol = 1) {
  if (!ctx) return; const t = now();
  noise(t, 0.16, 'bandpass', 1400 + Math.random() * 500, 1.2, 0.14 * vol);
  noise(t + 0.02, 0.1, 'highpass', 4200, 0.8, 0.07 * vol);
  noise(t, 0.12, 'lowpass', 500, 1, 0.12 * vol);
}
// distant sleigh bells for the logo sequence: a faint, filtered shake that swells and drifts away. Plays only when the context is already running.
export function introBells() {
  if (!ctx || ctx.state !== 'running') return; const t = now(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200; lp.connect(sfxBus);
  for (let i = 0; i < 26; i++) {
    const tt = t + i * 0.085 + Math.random() * 0.05, f = 2300 + Math.random() * 1800, k = Math.sin(Math.PI * i / 26) * 0.7 + 0.1, g = ctx.createGain(); g.connect(lp);
    for (const [m, p, d] of [[1, 0.03, 0.3], [2.76, 0.015, 0.16], [4.1, 0.008, 0.1]]) { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * m; const e = ctx.createGain(); env(e, tt, 0.004, p * k, d); o.connect(e); e.connect(g); o.start(tt); o.stop(tt + d + 0.05); }
  }
}
export function bells(vol = 1) {
  if (!ctx) return; const t = now();
  for (let i = 0; i < 4; i++) {
    const tt = t + i * 0.035 + Math.random() * 0.02, f = 2600 + Math.random() * 1600;
    tone(tt, f, 0.25, 'sine', 0.06 * vol); tone(tt, f * 2.76, 0.12, 'sine', 0.03 * vol);
  }
  noise(t, 0.15, 'highpass', 6000, 0.7, 0.05 * vol);
}
export function creak(vol = 1) {
  if (!ctx) return; const t = now();
  const o = ctx.createOscillator(); o.type = 'sawtooth';
  o.frequency.setValueAtTime(120 + Math.random() * 40, t); o.frequency.linearRampToValueAtTime(70 + Math.random() * 30, t + 0.5);
  const lfo = ctx.createOscillator(); lfo.frequency.value = 28; const lg = ctx.createGain(); lg.gain.value = 18; lfo.connect(lg); lg.connect(o.frequency);
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 6;
  const g = ctx.createGain(); env(g, t, 0.04, 0.22 * vol, 0.5);
  o.connect(f); f.connect(g); g.connect(sfxBus); o.start(t); lfo.start(t); o.stop(t + 0.6); lfo.stop(t + 0.6);
}
export function shutter() {
  if (!ctx) return; const t = now();
  noise(t, 0.03, 'highpass', 3000, 1, 0.5); noise(t + 0.09, 0.05, 'bandpass', 1500, 3, 0.4);
  noise(t + 0.02, 0.6, 'lowpass', 900, 0.5, 0.25);
}
export function radioBlip() {
  if (!ctx) return; const t = now();
  noise(t, 0.12, 'bandpass', 1200, 4, 0.08); tone(t, 520, 0.08, 'square', 0.02);
}
export function tubeVoice(chars) {
  // a muffled murmur through a brass speaking tube, one syllable per ~2 characters
  if (!ctx) return; const t0 = now(); const n = Math.min(18, Math.ceil(chars / 2));
  for (let i = 0; i < n; i++) {
    const t = t0 + i * 0.085; const f = 95 + Math.random() * 40;
    tone(t, f, 0.07, 'sawtooth', 0.035, sfxBus, 0.01);
  }
  noise(t0, n * 0.085, 'bandpass', 700, 3, 0.015);
}
export function murmur() {
  if (!ctx) return; const t = now();
  const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(330, t); o.frequency.linearRampToValueAtTime(260, t + 0.6);
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
  const g = ctx.createGain(); env(g, t, 0.15, 0.05, 0.6); o.connect(f); f.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 0.9);
  noise(t, 0.5, 'lowpass', 500, 0.5, 0.03, sfxBus, 0.1);
}
export function childCry() {
  // "Santa!" — a delighted excited shriek, from where she stands
  if (!ctx) return; voiceShriek();
}
export function place() { if (!ctx) return; const t = now(); noise(t, 0.12, 'lowpass', 600, 1, 0.12); tone(t + 0.05, 880, 0.3, 'sine', 0.04); tone(t + 0.12, 1320, 0.4, 'sine', 0.03); }
export function heartbeat(vol) {
  if (!ctx || vol < 0.02) return; const t = now();
  tone(t, 55, 0.12, 'sine', 0.25 * vol); tone(t + 0.18, 50, 0.14, 'sine', 0.18 * vol);
}
export function breath(vol) { if (!ctx || vol < 0.02) return; noise(now(), 1.4, 'bandpass', 450, 0.8, 0.03 * vol, sfxBus, 0.6); }
export function crackle(vol) { if (!ctx || vol < 0.02) return; const t = now(); noise(t, 0.02 + Math.random() * 0.03, 'highpass', 2500, 1, 0.05 * vol * Math.random()); }

// ---------- music ----------
const N = (n) => 440 * Math.pow(2, (n - 69) / 12);
// Silent Night (public domain), melody in C: G A G E | G A G E | D D B | C C G ...
const SILENT = [[67, 1.5], [69, .5], [67, 1], [64, 3], [67, 1.5], [69, .5], [67, 1], [64, 3], [74, 2], [74, 1], [71, 3], [72, 2], [72, 1], [67, 3],
  [69, 2], [69, 1], [72, 1.5], [71, .5], [69, 1], [67, 1.5], [69, .5], [67, 1], [64, 3], [69, 2], [69, 1], [72, 1.5], [71, .5], [69, 1], [67, 1.5], [69, .5], [67, 1], [64, 3],
  [74, 2], [74, 1], [77, 1.5], [74, .5], [71, 1], [72, 3], [76, 3], [72, 1], [67, 1], [64, 1], [67, 1.5], [65, .5], [62, 1], [60, 6]];
// Jingle Bells (public domain) chorus
const JINGLE = [[64, 1], [64, 1], [64, 2], [64, 1], [64, 1], [64, 2], [64, 1], [67, 1], [60, 1.5], [62, .5], [64, 4],
  [65, 1], [65, 1], [65, 1.5], [65, .5], [65, 1], [64, 1], [64, 1], [64, .5], [64, .5], [64, 1], [62, 1], [62, 1], [64, 1], [62, 2], [67, 2]];

let musicTimer = null, musicGen = 0;
export function stopMusic() { musicGen++; if (musicTimer) clearTimeout(musicTimer); musicTimer = null; }
export function musicLevel(v) { if (musicBus) musicBus.gain.setTargetAtTime(v, now(), 0.5); }   // 0.5 = normal; louder once the cellar door is open
export function keyGet() { if (!ctx) return; const t = now(); noise(t, 0.06, 'highpass', 5000, 3, 0.08); tone(t + 0.02, 1760, 0.35, 'sine', 0.05); tone(t + 0.09, 2349, 0.45, 'sine', 0.035); tone(t + 0.16, 1568, 0.5, 'triangle', 0.02); }
export function musicBox(detuneCents = 0, tempo = 1) {
  if (!ctx) return; stopMusic(); const gen = musicGen;
  const beat = 0.42 / tempo;
  let t = now() + 0.1;
  const play = () => {
    if (gen !== musicGen) return;
    SILENT.forEach(([n, d]) => {
      const f = N(n + 12);
      tone(t, f, 1.6, 'sine', 0.05, musicBus, 0.003, detuneCents * (Math.random() * 2 - 1));
      tone(t, f * 3.01, 0.4, 'sine', 0.012, musicBus, 0.002);
      t += d * beat;
    });
    t += 2;
    musicTimer = setTimeout(play, (t - now() - 1) * 1000);
  };
  play();
}
export function jingle(slow = 1) {
  if (!ctx) return; stopMusic(); const gen = musicGen;
  const beat = 0.19 * slow;
  let t = now() + 0.05;
  const play = () => {
    if (gen !== musicGen) return;
    JINGLE.forEach(([n, d], i) => {
      tone(t, N(n + 12), d * beat * 0.9, 'square', 0.035, musicBus, 0.005, slow > 1 ? -30 * slow : 0);
      if (i % 2 === 0) tone(t, N(n - 12), beat * 0.8, 'triangle', 0.05, musicBus);
      if (i % 2 === 0) noise(t, 0.05, 'highpass', 7000, 1, 0.025, musicBus);
      t += d * beat;
    });
    musicTimer = setTimeout(play, (t - now() - 0.5) * 1000);
  };
  play();
}

export function hooves() {
  // a hansom cab passing in the fog
  if (!ctx) return; const t0 = now();
  for (let i = 0; i < 28; i++) {
    const t = t0 + i * 0.19 + (i % 2) * 0.05, v = Math.sin(Math.PI * i / 28) * 0.18;
    noise(t, 0.04, 'bandpass', 900 + (i % 2) * 300, 3, v); tone(t, 180 + (i % 2) * 40, 0.04, 'triangle', v * 0.3);
  }
  noise(t0, 5.5, 'lowpass', 260, 0.6, 0.05, sfxBus, 1.5);
}
export function hiccup() {   // street tutorial: the drunk's hiccup
  if (!ctx) return; const t = now();
  const o = tone(t, 300, 0.12, 'triangle', 0.05); o.frequency.exponentialRampToValueAtTime(120, t + 0.1);
  noise(t, 0.06, 'bandpass', 800, 2, 0.03);
}
export function whistle() {
  if (!ctx) return; const t = now();
  [440, 554].forEach(f => tone(t, f, 2.2, 'sawtooth', 0.012, sfxBus, 0.3));
  noise(t, 2.4, 'bandpass', 1500, 2, 0.02, sfxBus, 0.4);
}
// a steam train passing close by: a low rumble that swells to its peak at peakAt seconds (the moment the engine is overhead / abeam),
// rail-joint clicks under it, a breath of steam. Used by the opening's express pass and by the arch pass in Stage A (src/archtrain.js).
export function trainPass(dur = 9, peakAt = 3, vol = 1) {
  if (!ctx) return; const t = now();
  const shape = (g, peak) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + peakAt); g.gain.exponentialRampToValueAtTime(Math.max(peak * 0.32, 0.0002), t + peakAt + (dur - peakAt) * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); };
  const mk = (type, freq, q, peak) => { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = ctx.createGain(); shape(g, peak); s.connect(f); f.connect(g); g.connect(sfxBus); s.start(t, Math.random()); s.stop(t + dur + 0.05); };
  mk('lowpass', 110, 0.6, 0.5 * vol);      // the rumble body
  mk('lowpass', 340, 0.8, 0.15 * vol);     // wheels and rods
  mk('highpass', 2600, 0.7, 0.045 * vol);  // steam breath
  for (let rt = 0.3; rt < dur - 0.3; rt += 0.62) {   // rail joints: a soft double knock per bogie pair, swelling with the same envelope
    const u = rt < peakAt ? rt / peakAt : 1 - (rt - peakAt) / Math.max(1, dur - peakAt) * 0.75, p = 0.09 * vol * u * u;
    if (p < 0.004) continue;
    noise(t + rt, 0.05, 'bandpass', 750, 5, p); tone(t + rt, 58, 0.09, 'sine', p * 0.9);
    noise(t + rt + 0.15, 0.05, 'bandpass', 700, 5, p * 0.7);
  }
}
export function scrape() {
  if (!ctx) return; const t = now();
  const f = noise(t, 1.8, 'bandpass', 1200, 2, 0.25, sfxBus, 0.05); f.frequency.exponentialRampToValueAtTime(220, t + 1.8);
  noise(t + 1.7, 0.25, 'lowpass', 200, 1, 0.4);
}
export function slateStep() { if (!ctx) return; const t = now(); noise(t, 0.05, 'bandpass', 2400, 4, 0.1); tone(t, 1200 + Math.random() * 400, 0.04, 'sine', 0.02); }
export function wind(on) {
  if (!ctx) return;
  if (on && !wind.src) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380;
    const g = ctx.createGain(); g.gain.value = 0.0001; g.gain.exponentialRampToValueAtTime(0.06, now() + 1.5);
    s.connect(f); f.connect(g); g.connect(sfxBus); s.start(); wind.src = s; wind.g = g;
  } else if (!on && wind.src) {
    wind.g.gain.exponentialRampToValueAtTime(0.0001, now() + 0.8); const s = wind.src; setTimeout(() => s.stop(), 900); wind.src = null;
  }
}

// church bell, struck once
export function bell(vol = 1) {
  if (!ctx) return; const t = now();
  [[110, 0.22, 5], [220, 0.12, 4], [262, 0.07, 3.2], [330, 0.05, 2.5], [440, 0.03, 1.8], [587, 0.02, 1.2]].forEach(([f, p, d]) => tone(t, f, d, 'sine', p * vol, sfxBus, 0.004, (Math.random() - 0.5) * 8));
  noise(t, 0.08, 'bandpass', 900, 2, 0.05 * vol);
}

// carol singers: "God Rest Ye Merry, Gentlemen" (traditional, public domain), three voices
const GODREST = [[64, 1], [64, 1], [71, 1], [71, 1], [69, 1], [67, 1], [66, 1], [64, 1], [62, 1], [64, 1], [66, 1], [67, 1], [69, 1], [71, 3],
  [64, 1], [64, 1], [71, 1], [71, 1], [69, 1], [67, 1], [66, 1], [64, 1], [62, 1], [64, 1], [66, 1], [67, 1], [69, 1], [71, 3],
  [71, 1], [72, 1], [69, 1], [71, 1], [72, 1], [74, 1], [76, 1], [71, 1], [69, 1], [67, 1], [64, 1], [66, 1], [67, 1], [69, 2], [67, 1], [69, 1],
  [71, 1], [72, 1], [71, 1], [69, 1], [67, 1], [66, 1], [64, 3], [67, 1], [66, 1], [64, 1], [69, 2], [67, 1], [69, 1], [71, 1], [72, 1], [71, 1], [69, 1], [67, 1], [66, 1], [64, 4]];
let carolBus = null, carolTimer = null, carolGen = 0;
function voice(t, f, d, peak) {
  const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
  const vib = ctx.createOscillator(); vib.frequency.value = 5 + Math.random(); const vg = ctx.createGain(); vg.gain.value = f * 0.008; vib.connect(vg); vg.connect(o.frequency);
  const fl = ctx.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = 800 + Math.random() * 300; fl.Q.value = 1.2;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.08); g.gain.setValueAtTime(peak, t + d * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(fl); fl.connect(g); g.connect(carolBus); o.start(t); vib.start(t); o.stop(t + d + 0.05); vib.stop(t + d + 0.05);
}
export function carolStart() {
  if (!ctx) return; carolGen++; const gen = carolGen;
  if (!carolBus) { carolBus = ctx.createGain(); carolBus.gain.value = 0; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 650; carolBus.connect(lp); lp.connect(master); }
  const beat = 0.42; let t = now() + 0.2;
  const play = () => {
    if (gen !== carolGen) return;
    GODREST.forEach(([n, d]) => { const f = 440 * Math.pow(2, (n - 69) / 12); voice(t, f, d * beat, 0.03); voice(t, f * 0.75, d * beat, 0.022); voice(t, f / 2, d * beat, 0.02); t += d * beat; });
    t += 1.5; carolTimer = setTimeout(play, (t - now() - 1) * 1000);
  };
  play();
}
export function carolVolume(v) { if (carolBus) carolBus.gain.setTargetAtTime(v, now(), v < 0.01 ? 0.05 : 0.4); }
export function carolStop() { carolGen++; if (carolTimer) clearTimeout(carolTimer); if (carolBus) carolBus.gain.setTargetAtTime(0, now(), 0.05); }

// footsteps hurrying away down an alley, with an echo
export function stranger() {
  if (!ctx) return; const t0 = now();
  for (let i = 0; i < 9; i++) { const t = t0 + 0.25 + i * 0.33, v = 0.12 * (1 - i / 10); noise(t, 0.05, 'bandpass', 700, 3, v); noise(t + 0.12, 0.05, 'bandpass', 700, 3, v * 0.35); }
}

export function snore(vol = 1) {
  if (!ctx) return; const t = now();
  const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t); o.frequency.linearRampToValueAtTime(55, t + 1.2);
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09 * vol + 0.0002, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
  o.connect(f); f.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + 1.4);
  noise(t + 1.6, 1.0, 'bandpass', 500, 0.8, 0.03 * vol, sfxBus, 0.5);
}
export function munch() { if (!ctx) return; const t = now(); for (let i = 0; i < 4; i++) noise(t + i * 0.14, 0.05, 'bandpass', 1400 + Math.random() * 600, 2, 0.12); }

// ======================================================================================
// Emily's voice: formant-synthesised non-verbal girl vocalisations, propagated through the house.
//  - same room: HRTF panner at her true head position
//  - other room: the sound arrives from the last doorway / stair head on the nav-graph path to the player,
//    attenuated by path length, muffled by a lowpass that closes with every door and floor crossed,
//    plus a faint heavily-muffled "through the wall" leak from her true position.
// ======================================================================================
let vIn = null, vAnalyser = null;
const VP = {};   // direct / portal chains
function initVoiceBus() {
  vIn = ctx.createGain(); vIn.gain.value = 1;
  vAnalyser = ctx.createScriptProcessor(2048, 1, 1); vIn.connect(vAnalyser);   // debug level meter (dry voice bus peak)
  const sink = ctx.createGain(); sink.gain.value = 0; vAnalyser.connect(sink); sink.connect(ctx.destination);
  vAnalyser.onaudioprocess = (e) => { const b = e.inputBuffer.getChannelData(0); let pk = 0; for (let i = 0; i < b.length; i++) pk = Math.max(pk, Math.abs(b[i])); V.peak = Math.max(V.peak, pk); };
  const chain = (name, rolloff) => {
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 18000; lp.Q.value = 0.5;
    const g = ctx.createGain(); g.gain.value = 0;
    const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1; p.maxDistance = 100; p.rolloffFactor = rolloff;
    vIn.connect(lp); lp.connect(g); g.connect(p); p.connect(master);
    VP[name] = { lp, g, p };
  };
  chain('direct', 1.2);   // her true position (same room, or the wall leak)
  chain('portal', 0);     // the doorway; distance attenuation is applied by hand from the path length
}

// ---- formant synthesis ----
// vowel: [F1, F2, F3, g1, g2, g3]  (child-sized vocal tract)
const VOW = {
  mm: [260, 1150, 2500, 1, 0.12, 0.05], n: [250, 1700, 2600, 1, 0.14, 0.06], a: [950, 1750, 3200, 1, 0.6, 0.3], u: [380, 950, 2700, 1, 0.3, 0.1],
  i: [350, 3000, 3600, 1, 0.5, 0.3], o: [600, 1000, 2800, 1, 0.4, 0.1], e: [700, 2100, 3100, 1, 0.5, 0.3],
};
let glot = null;
function glottal() {
  if (glot) return glot;
  const re = new Float32Array(40), im = new Float32Array(40);
  for (let n = 1; n < 40; n++) im[n] = 1 / Math.pow(n, 1.6);   // soft source spectrum (~ -10 dB/oct)
  return (glot = ctx.createPeriodicWave(re, im));
}
const curveAt = (pts, u) => { for (let i = 1; i < pts.length; i++) if (u <= pts[i][0]) { const [u0, v0] = pts[i - 1], [u1, v1] = pts[i]; return v0 + (v1 - v0) * (u - u0) / Math.max(1e-6, u1 - u0); } return pts[pts.length - 1][1]; };
// o: { dur, f:[[u,hz]..], v:[from,to], amp, breath, voiced, vib, jit, atk }
function utter(t, o) {
  const dur = o.dur, amp = o.amp, atk = o.atk ?? 0.04, vib = o.vib ?? 0.018, jit = o.jit ?? 0.012, breath = o.breath ?? 0.15, voiced = o.voiced ?? 1;
  const [v0, v1] = o.v.map(k => VOW[k]);
  const mix = ctx.createGain(); mix.gain.value = 1;
  const stops = [];
  if (voiced > 0) {
    const osc = ctx.createOscillator(); osc.setPeriodicWave(glottal());
    const vph = Math.random() * 6, vr = 5 + Math.random();
    const steps = Math.max(2, Math.ceil(dur / 0.02));
    for (let i = 0; i <= steps; i++) {
      const u = i / steps, tt = t + u * dur;
      const f = curveAt(o.f, u) * (1 + (Math.random() - 0.5) * 2 * jit) * (1 + vib * Math.sin(vph + 2 * Math.PI * vr * u * dur) * Math.min(1, u * dur / 0.2));
      if (i === 0) osc.frequency.setValueAtTime(f, tt); else osc.frequency.linearRampToValueAtTime(f, tt);
    }
    const vg = ctx.createGain(); vg.gain.value = voiced; osc.connect(vg); vg.connect(mix); osc.start(t); osc.stop(t + dur + 0.05); stops.push(osc);
  }
  if (breath > 0) {   // aspiration noise
    const ns = ctx.createBufferSource(); ns.buffer = noiseBuf; ns.loop = true;
    const ng = ctx.createGain(); ng.gain.value = breath * (voiced > 0 ? 0.5 : 1.6); ns.connect(ng); ng.connect(mix); ns.start(t, Math.random()); ns.stop(t + dur + 0.05);
  }
  const out = ctx.createGain(); out.gain.setValueAtTime(0.0001, t);
  out.gain.linearRampToValueAtTime(amp, t + Math.min(atk, dur * 0.5));
  out.gain.setValueAtTime(amp, t + dur * 0.6);
  out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  for (let k = 0; k < 3; k++) {
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = [7, 9, 10][k];
    bp.frequency.setValueAtTime(v0[k], t); bp.frequency.linearRampToValueAtTime(v1[k], t + dur * 0.85);
    const fg = ctx.createGain(); fg.gain.setValueAtTime(v0[3 + k], t); fg.gain.linearRampToValueAtTime(v1[3 + k], t + dur * 0.85);
    mix.connect(bp); bp.connect(fg); fg.connect(out);
  }
  out.connect(vIn); if (TV.on && TV.bus) out.connect(TV.bus);
}
function consonant(t, kind, amp = 0.05) {
  const [type, fr, q, d] = kind === 's' ? ['highpass', 5200, 0.7, 0.09] : ['bandpass', 3400, 2.5, 0.02];
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = fr; f.Q.value = q;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(amp, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(f); f.connect(g); g.connect(vIn); s.start(t, Math.random()); s.stop(t + d + 0.02);
}

// ---- phrases ----
function vBreath() {   // soft sleeping breath: in, then a longer out
  const t = now(), a = 0.11 + Math.random() * 0.04;
  utter(t, { dur: 1.0, f: [[0, 300], [1, 300]], v: ['u', 'a'], amp: a, voiced: 0, breath: 1, atk: 0.45 });
  utter(t + 1.25, { dur: 1.5, f: [[0, 300], [1, 300]], v: ['a', 'mm'], amp: a * 1.2, voiced: 0, breath: 1, atk: 0.5 });
}
function vMumble() {
  const t = now(), f = 270 + Math.random() * 40;
  utter(t, { dur: 0.4, f: [[0, f], [1, f * 1.08]], v: ['mm', 'mm'], amp: 0.16, breath: 0.2 });
  utter(t + 0.46, { dur: 0.6, f: [[0, f * 1.08], [0.5, f * 1.15], [1, f * 0.85]], v: ['mm', 'o'], amp: 0.15, breath: 0.25, vib: 0.03 });
}
function vHum() {   // a few notes of the music-box tune (Silent Night: G A G E), hummed through the nose
  const t = now();
  [[67, 0.55], [69, 0.2], [67, 0.45], [64, 0.95]].reduce((tt, [n, d]) => {
    const f = N(n); utter(tt, { dur: d * 0.9 + 0.15, f: [[0, f * 0.98], [0.2, f], [1, f * 0.99]], v: ['mm', 'mm'], amp: 0.32, breath: 0.18, vib: 0.03, atk: 0.08 });
    return tt + d + 0.12;
  }, t);
}
function vWhimper() {   // "nn…" sigh as she turns over
  const t = now();
  utter(t, { dur: 0.95, f: [[0, 330], [0.3, 430], [1, 290]], v: ['n', 'mm'], amp: 0.7, breath: 0.35, vib: 0.03, atk: 0.12 });
  utter(t + 0.9, { dur: 0.7, f: [[0, 300], [1, 300]], v: ['a', 'mm'], amp: 0.16, voiced: 0, breath: 1, atk: 0.2 });
}
function vCall() {   // "San-ta…?"  two syllables, rising
  const t = now(), b = 1 + (Math.random() - 0.5) * 0.08;
  consonant(t, 's', 0.03);
  utter(t + 0.05, { dur: 0.26, f: [[0, 400 * b], [1, 420 * b]], v: ['e', 'a'], amp: 0.45, breath: 0.12, atk: 0.03 });
  consonant(t + 0.36, 't', 0.05);
  utter(t + 0.38, { dur: 0.5, f: [[0, 430 * b], [0.55, 560 * b], [1, 640 * b]], v: ['a', 'a'], amp: 0.48, breath: 0.12, vib: 0.025, atk: 0.03 });
}
function vGiggle() {
  const t = now(), n = 4 + Math.floor(Math.random() * 3), f = 560 + Math.random() * 60;
  for (let i = 0; i < n; i++) utter(t + i * 0.12, { dur: 0.085, f: [[0, f * (1 - i * 0.03)], [1, f * (0.93 - i * 0.03)]], v: ['i', 'a'], amp: 0.2 * (1 - i * 0.08), breath: 0.6, atk: 0.012, vib: 0 });
}
function vGasp() {
  const t = now();
  utter(t, { dur: 0.22, f: [[0, 400], [1, 400]], v: ['a', 'a'], amp: 0.12, voiced: 0, breath: 1, atk: 0.1 });
  utter(t + 0.2, { dur: 0.18, f: [[0, 520], [1, 680]], v: ['a', 'o'], amp: 0.3, breath: 0.2, atk: 0.02 });
}
function voiceShriek() {   // "SAN-ta!" — delighted
  if (!ctx) return; const t = now();
  consonant(t, 's', 0.06);
  utter(t + 0.05, { dur: 0.3, f: [[0, 620], [1, 820]], v: ['e', 'a'], amp: 0.5, breath: 0.1, vib: 0.03, atk: 0.02 });
  consonant(t + 0.36, 't', 0.08);
  utter(t + 0.38, { dur: 0.85, f: [[0, 900], [0.25, 1180], [0.7, 1120], [1, 860]], v: ['a', 'i'], amp: 0.55, breath: 0.08, vib: 0.04, jit: 0.02, atk: 0.02 });
}

// ---- scheduler ----
const V = { prev: null, sleepT: 6, breathT: 2, callT: 3, sig: '', peak: 0, dbg: null, nodeT: 0, pathCache: null, routeT: 0 };
const rand = (a, b) => a + Math.random() * (b - a);
export function voiceTrigger(kind) { if (!ctx) return; ({ breath: vBreath, mumble: vMumble, hum: vHum, whimper: vWhimper, call: vCall, giggle: vGiggle, gasp: vGasp, shriek: voiceShriek })[kind](); }

// ---- navigation (same graph Emily walks) ----
const NV = {}; NAV_NODES.forEach(([k, x, z, f]) => { NV[k] = { k, x, z, y: f ? FL2 : 0, adj: [], room: roomAt(x, z, f ? FL2 : 0) }; });
NAV_EDGES.forEach(([a, b]) => { NV[a].adj.push(NV[b]); NV[b].adj.push(NV[a]); });
const d3 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) + Math.abs(a.y - b.y);
const NV_LIST = Object.values(NV);
function nearestNode(x, z, y) {
  let best = null, bd = 1e9; const st = stairAt(x, z);
  for (const n of NV_LIST) { const d = Math.hypot(n.x - x, n.z - z) + Math.abs(n.y - y) * (st ? 1 : 3); if (d < bd) { bd = d; best = n; } }
  return best;
}
const _pathMemo = new Map();   // the graph is static: memoise by node pair
function navPath(from, to) {
  const key = from.k + '>' + to.k; let hit = _pathMemo.get(key); if (!hit) { hit = navPathSearch(from, to); _pathMemo.set(key, hit); } return hit;
}
function navPathSearch(from, to) {
  const dd = new Map([[from, 0]]), prev = new Map(), open = [from];
  while (open.length) {
    open.sort((a, b) => dd.get(a) - dd.get(b)); const u = open.shift(); if (u === to) break;
    for (const v of u.adj) { const nd = dd.get(u) + d3(u, v); if (!dd.has(v) || nd < dd.get(v)) { dd.set(v, nd); prev.set(v, u); open.push(v); } }
  }
  const path = []; let u = to; while (u) { path.unshift(u); u = prev.get(u); } return path[0] === from ? path : [from, to];
}
const isPortalName = (k) => /door|stop|^k_bs$|^h_sbot$/.test(k);
const invGain = (d, rolloff = 1.2) => 1 / (1 + rolloff * (Math.max(1, d) - 1));
const EYE = 1.5;

// Pure computation of how Emily's voice reaches the listener. her/pl: {x,y,z}.
export function voiceRoute(her, pl) {
  const rh = roomAt(her.x, her.z, her.fy), rp = roomAt(pl.x, pl.z, pl.fy);   // fy = feet height (room / floor tests)
  const out = { herRoom: rh, playerRoom: rp, same: rh === rp, silent: rh === 'outside' || rp === 'outside', doors: 0, floorChange: false, pathLen: 0, portal: null, portalName: null,
    closedDoors: 0, directGain: 0, portalGain: 0, cutoff: 18000, directCutoff: 18000 };
  const dist = Math.hypot(her.x - pl.x, her.y - pl.y, her.z - pl.z);
  if (out.silent) return out;
  if (out.same) { out.pathLen = dist; out.directGain = 1; return out; }
  // different rooms: route through the doors
  const A = nearestNode(her.x, her.z, her.fy), B = nearestNode(pl.x, pl.z, pl.fy);
  const nodes = navPath(A, B);
  const pts = [{ x: her.x, y: her.fy, z: her.z, room: rh, name: null }, ...nodes.map(n => ({ x: n.x, y: n.y, z: n.z, room: n.room === 'outside' ? null : n.room, name: n.k })), { x: pl.x, y: pl.fy, z: pl.z, room: rp, name: null }];
  let last = rh; pts.forEach(p => { if (!p.room) p.room = last; last = p.room; });
  let len = 0; for (let i = 1; i < pts.length; i++) len += d3(pts[i - 1], pts[i]);
  let doors = 0; for (let i = 1; i < pts.length; i++) if (pts[i].room !== pts[i - 1].room) doors++;
  out.doors = Math.max(1, doors); out.pathLen = len; out.floorChange = (her.fy > 1.45) !== (pl.fy > 1.45);
  let i = pts.length - 1; while (i > 0 && pts[i - 1].room === rp) i--;   // pts[i] = first point in the player's room; pts[i-1] = last outside
  const cand = [pts[i], pts[i - 1]].filter(p => p && p.name && isPortalName(p.name));
  const portal = cand[0] || (pts[i - 1] && pts[i - 1].name ? pts[i - 1] : pts[i]);
  out.portal = { x: portal.x, y: portal.y + EYE, z: portal.z }; out.portalName = portal.name;
  // closed doors on the path: extra gain loss and lowpass on top of the plain doorway
  let closed = 0; for (let k = 1; k < pts.length; k++) for (const df of DOOR_DEFS) { if ((pts[k].y > 1.45 ? 1 : 0) !== df.fl || (pts[k - 1].y > 1.45 ? 1 : 0) !== df.fl) continue; if ((DOOR_OPEN[df.name] ?? 1) < 0.5 && doorCross(df, pts[k - 1].x, pts[k - 1].z, pts[k].x, pts[k].z) >= 0) closed++; }
  out.closedDoors = closed;
  out.portalGain = invGain(len) * Math.pow(0.8, out.doors) * (out.floorChange ? 0.7 : 1) * Math.pow(0.4, closed);
  // the portal panner has no distance rolloff, so the path-length attenuation above is the whole story
  const n = out.doors;
  out.cutoff = out.floorChange ? 800 * Math.pow(0.9, Math.max(0, n - 1)) : n === 1 ? 2500 : n === 2 ? 1200 : Math.max(500, 1200 * Math.pow(0.75, n - 2));
  // faint "through the wall" leak: weaker per extra wall, much weaker through a floor, and always well under the
  // portal sound so the door direction stays the dominant cue
  const leak = Math.pow(10, -18 / 20) * Math.pow(0.5, n - 1) * (out.floorChange ? 0.25 : 1);
  out.directGain = Math.min(leak, 0.5 * out.portalGain / Math.max(1e-4, invGain(dist)));
  out.cutoff = Math.max(300, out.cutoff * Math.pow(0.45, closed));
  out.directCutoff = out.floorChange ? 250 : 400;
  return out;
}

const _fwd = new Vector3(), _up = new Vector3();
const setP = (param, v, tc = 0.06) => { if (param._v === v) return; param._v = v; param.setTargetAtTime(v, ctx.currentTime, tc); };   // skip automation events when the value did not change
export function voiceDebug(resetPeak) {
  const d = V.dbg; if (!d) return null; if (resetPeak) V.peak = 0;
  return { ...d, directPannerGain: d.directGain * invGain(d.directDist), peak: V.peak };
}
// called every frame. head = Emily's head world position, listener = camera, active = she may speak (inside the house, in play)
const _her = new Vector3(), _pl = new Vector3(); let _routeAct = null;
export function voiceUpdate(dt, child, player, camera, active) {
  const her = child.headPos(_her); camera.getWorldPosition(_pl); const pl = _pl;
  her.fy = child.pos.y; pl.fy = player.pos.y;
  // the path search over the nav graph runs at ~5 Hz (or at once when she may start/stop speaking); positions below still follow every frame
  V.routeT -= dt;
  if (!V.dbg || V.routeT <= 0 || _routeAct !== active) { V.routeT = 0.2; _routeAct = active; V.dbg = voiceRoute(her, pl); if (!active) { V.dbg.silent = true; V.dbg.directGain = V.dbg.portalGain = 0; } }
  const r = V.dbg;
  r.directDist = Math.hypot(her.x - pl.x, her.y - pl.y, her.z - pl.z);
  if (!ctx) return;
  // listener = camera
  const L = ctx.listener; camera.getWorldDirection(_fwd); _up.set(0, 1, 0).applyQuaternion(camera.quaternion);
  if (L.positionX) { L.positionX.value = pl.x; L.positionY.value = pl.y; L.positionZ.value = pl.z; L.forwardX.value = _fwd.x; L.forwardY.value = _fwd.y; L.forwardZ.value = _fwd.z; L.upX.value = _up.x; L.upY.value = _up.y; L.upZ.value = _up.z; }
  else { L.setPosition(pl.x, pl.y, pl.z); L.setOrientation(_fwd.x, _fwd.y, _fwd.z, _up.x, _up.y, _up.z); }
  const D = VP.direct, P = VP.portal;
  D.p.positionX.value = her.x; D.p.positionY.value = her.y; D.p.positionZ.value = her.z;
  const tgt = r.same ? her : (r.portal || her);
  P.p.positionX.value = tgt.x; P.p.positionY.value = tgt.y; P.p.positionZ.value = tgt.z;
  setP(D.g.gain, r.silent ? 0 : r.directGain); setP(D.lp.frequency, r.same ? 18000 : r.directCutoff);
  setP(P.g.gain, r.silent || r.same ? 0 : r.portalGain); setP(P.lp.frequency, r.cutoff);

  // what she says
  const s = child.state;
  if (s !== V.prev) {
    if (s === 'stir' && active) voiceTrigger('whimper');
    if (s === 'alert' && active) voiceTrigger('gasp');
    if (s === 'getup') V.callT = 1.2;
    if (s === 'sleep') { V.sleepT = rand(5, 9); V.breathT = 1.5; }
    V.prev = s;
  }
  if (!active) return;
  if (s === 'sleep') {
    V.breathT -= dt; if (V.breathT < 0) { V.breathT = rand(3.6, 4.6); voiceTrigger('breath'); }
    V.sleepT -= dt; if (V.sleepT < 0) { V.sleepT = rand(8, 15); voiceTrigger(Math.random() < 0.5 ? 'hum' : 'mumble'); }
  } else if (s === 'walk' || s === 'look' || s === 'getup' || s === 'awake') {
    V.callT -= dt; if (V.callT < 0) { V.callT = rand(5, 9); voiceTrigger('call'); if (Math.random() < 0.6) setTimeout(() => voiceTrigger('giggle'), 1500 + Math.random() * 1500); }
  }
}

// debug: render one phrase offline (dry, no spatialisation) and return its peak / rms
export async function voiceRender(kind) {
  const live = [ctx, master, noiseBuf, vIn, vAnalyser, VP.direct, VP.portal];
  const sr = 44100, oc = new OfflineAudioContext(1, sr * 4, sr);
  ctx = oc; master = oc.createGain(); master.connect(oc.destination);
  noiseBuf = oc.createBuffer(1, sr * 2, sr); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  vIn = oc.createGain(); vIn.connect(master);
  try { voiceTrigger(kind); const buf = await oc.startRendering(); const x = buf.getChannelData(0); let pk = 0, ss = 0; for (const v of x) { pk = Math.max(pk, Math.abs(v)); ss += v * v; } return { peak: +pk.toFixed(3), rms: +Math.sqrt(ss / x.length).toFixed(4) }; }
  finally { [ctx, master, noiseBuf, vIn, vAnalyser, VP.direct, VP.portal] = live; }
}
export function rustle() { if (!ctx) return; const t = now(); for (let i = 0; i < 3; i++) noise(t + i * 0.07, 0.08, 'highpass', 3500, 1, 0.05); }

// ---------- title screen ambience (only runs once the browser has allowed audio) ----------
// A low wind, now and then a distant sleigh bell that is slightly wrong (slowed, a quarter-tone flat, sliding down) and a faint child's giggle or hummed tune.
export function titleAmbience(on) {
  if (!on) { TV.on = false; TV.gen++; clearTimeout(TV.timer); if (TV.bus) TV.bus.gain.setTargetAtTime(0, ctx.currentTime, 0.4); wind(false); return; }
  if (!ctx || TV.on) return;
  TV.on = true; const gen = ++TV.gen;
  if (!TV.bus) {
    TV.bus = ctx.createGain(); TV.bus.gain.value = 0; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null; TV.pan = pan;
    TV.bus.connect(lp); if (pan) { lp.connect(pan); pan.connect(master); } else lp.connect(master);
  }
  TV.bus.gain.setTargetAtTime(1, ctx.currentTime, 0.8);
  wind(true); if (wind.g) wind.g.gain.setTargetAtTime(0.035, ctx.currentTime, 1);
  const wrongBell = () => {   // three sleigh-bell jingles, each slower and flatter than the last
    const t = now(); let tt = t;
    for (let i = 0; i < 3; i++) {
      const f = 2350 * Math.pow(0.97, i * 2), gap = 0.18 + i * 0.12;
      for (let k = 0; k < 4; k++) { const o = tone(tt + k * gap * 0.25, f * (1 + k * 0.31), 0.9, 'sine', 0.05 / (1 + k * 0.7), TV.bus, 0.004, (Math.random() - 0.5) * 40); o.frequency.exponentialRampToValueAtTime(f * 0.93 * (1 + k * 0.31), tt + k * gap * 0.25 + 0.9); }
      noise(tt, 0.1, 'highpass', 6000, 1, 0.025, TV.bus); tt += gap + 0.3 + i * 0.25;
    }
  };
  const child = () => { if (Math.random() < 0.55) vGiggle(); else vHum(); };
  const next = (fn, lo, hi) => { TV.timer = setTimeout(() => { if (gen !== TV.gen) return; if (TV.pan) TV.pan.pan.value = (Math.random() - 0.5) * 1.6; if (!document.hidden) fn(); next(Math.random() < 0.6 ? wrongBell : child, 14000, 30000); }, lo + Math.random() * (hi - lo)); };
  next(wrongBell, 7000, 12000);
}

// ---------- opening cinematic: a soft, slowed sleigh bell (two or three jingles, each slower and a little flatter) and a wind that swells while the camera is high ----------
export function openingBell(vol = 1) {
  if (!ctx) return; let tt = now() + 0.02;
  for (let i = 0; i < 3; i++) {
    const f = 2200 * Math.pow(0.975, i * 2), gap = 0.2 + i * 0.14;
    for (let k = 0; k < 4; k++) { const o = tone(tt + k * gap * 0.25, f * (1 + k * 0.31), 1.1, 'sine', 0.028 * vol / (1 + k * 0.7), sfxBus, 0.006, (Math.random() - 0.5) * 30); o.frequency.exponentialRampToValueAtTime(f * 0.94 * (1 + k * 0.31), tt + k * gap * 0.25 + 1.1); }
    noise(tt, 0.1, 'highpass', 6000, 1, 0.012 * vol, sfxBus); tt += gap + 0.35 + i * 0.3;
  }
}
export function windLevel(v, tc = 0.6) { if (wind.g) wind.g.gain.setTargetAtTime(Math.max(0.0001, v), ctx.currentTime, tc); }
