// Every sound is synthesised with Web Audio: no recordings, no licences to check.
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
  // "Santa!" — a delighted rising squeal
  if (!ctx) return; const t = now();
  [[0, 520, 760], [0.22, 700, 980]].forEach(([dt, a, b]) => {
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(a, t + dt); o.frequency.exponentialRampToValueAtTime(b, t + dt + 0.18);
    const g = ctx.createGain(); env(g, t + dt, 0.02, 0.14, 0.22); o.connect(g); g.connect(sfxBus); o.start(t + dt); o.stop(t + dt + 0.3);
  });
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
export function whistle() {
  if (!ctx) return; const t = now();
  [440, 554].forEach(f => tone(t, f, 2.2, 'sawtooth', 0.012, sfxBus, 0.3));
  noise(t, 2.4, 'bandpass', 1500, 2, 0.02, sfxBus, 0.4);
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
