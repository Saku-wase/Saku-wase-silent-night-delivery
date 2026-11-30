// Graphics quality: 'low' | 'medium' | 'high'. Saved in localStorage; ?q= overrides; window.__quality + 'qualitychange' event.
const LEVELS = ['low', 'medium', 'high'];
const KEY = 'snd_quality';
let level = 'medium', forced = false, saved = false;
try {
  const m = /[?&]q=(low|medium|high)/.exec(location.search);
  if (m) { level = m[1]; forced = true; }
  else { const s = localStorage.getItem(KEY); if (LEVELS.includes(s)) { level = s; saved = true; } }
} catch (e) { /* storage blocked */ }
window.__quality = level;

export const getQuality = () => level;
export const hasChoice = () => forced || saved;
export function setQuality(q, persist = true) {
  if (!LEVELS.includes(q) || q === level) return;
  level = q; window.__quality = q;
  if (persist && !forced) { try { localStorage.setItem(KEY, q); } catch (e) { /* ignore */ } saved = true; }
  window.dispatchEvent(new CustomEvent('qualitychange', { detail: q }));
}

// First run only: average fps over the first 4 s of play decides low / medium / high.
const sw = (() => { try { const g = document.createElement('canvas').getContext('webgl'); const e = g.getExtension('WEBGL_debug_renderer_info'); return /swiftshader|llvmpipe|software/i.test(e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''); } catch (e) { return false; } })();
let acc = 0, n = 0, done = hasChoice() || sw;   // software renderers stay on medium
export function autoTune(dt, playing) {
  if (done || !playing) return;
  if (dt > 0.25) return;            // skip load hitches
  acc += dt; n++;
  if (acc >= 4) {
    done = true; const fps = n / acc;
    if (fps < 25) setQuality('low'); else if (fps > 55 && !sw) setQuality('high');
    else { try { localStorage.setItem(KEY, level); } catch (e) { /* ignore */ } }
  }
}

// Wire a group of buttons: [data-q] elements get .on class, click applies live.
export function bindButtons(root) {
  const sync = () => root.querySelectorAll('[data-q]').forEach(b => b.classList.toggle('on', b.dataset.q === level));
  root.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => setQuality(b.dataset.q)));
  window.addEventListener('qualitychange', sync); sync();
}
