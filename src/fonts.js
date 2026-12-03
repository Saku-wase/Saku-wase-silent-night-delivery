// Bundled fonts (SIL OFL 1.1; see CREDITS.md and licenses/fonts/). Subsets built by scripts/subset-fonts.py;
// inlined as base64 data URIs (fonts.generated.js) so dist/game.js stays self-contained: no network, no extra files.
import F from './fonts/fonts.generated.js';
const fraktur = F.fraktur, fellR = F.fell, fellI = F['fell-i'], decol = F.decol, tokumin = F.tokumin, zen5 = F.zen500, zen7 = F.zen700, tegomin = F.tegomin;

// [family, url, weight, style]
const FACES = [
  ['UnifrakturMaguntia', fraktur, 400, 'normal'],
  ['IM Fell DW Pica', fellR, 400, 'normal'],
  ['IM Fell DW Pica', fellI, 400, 'italic'],
  ['Kaisei Decol', decol, 700, 'normal'],
  ['Kaisei Tokumin', tokumin, 800, 'normal'],
  ['Zen Old Mincho', zen5, 500, 'normal'],
  ['Zen Old Mincho', zen7, 700, 'normal'],
  ['New Tegomin', tegomin, 400, 'normal'],
];
export const FONT_CSS = FACES.map(([f, u, w, s]) => `@font-face{font-family:"${f}";src:url(${u}) format("woff2");font-weight:${w};font-style:${s};font-display:block}`).join('\n');

let ready = null;
// inject the @font-face rules once and start decoding every face at once; resolves when all are usable (never rejects)
export function loadFonts() {
  if (ready) return ready;
  const st = document.createElement('style'); st.id = 'snd-fonts'; st.textContent = FONT_CSS; document.head.appendChild(st);
  try {
    ready = Promise.all(FACES.map(([f, , w, s]) => document.fonts.load(`${s} ${w} 20px "${f}"`, 'Aあ永A'))).then(() => document.fonts.ready).then(() => true, () => false);
  } catch (e) { ready = Promise.resolve(false); }
  return ready;
}
