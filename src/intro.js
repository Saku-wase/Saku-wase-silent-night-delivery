// Opening logo sequence (about 6.4 s) shown once per page load before the title screen. Inline CSS, no assets; the timeline is pure CSS animation
// so it keeps running while the scene builds. Click or any key skips. Silent by default (browsers block audio before a gesture); bells play only if audio is allowed.
import * as A from './audio.js';

const CSS = `
#intro{position:fixed;inset:0;z-index:40;overflow:hidden;background:radial-gradient(ellipse at 50% 45%,#141c2a 0,#0a0f18 55%,#04060a 100%);cursor:pointer}
#intro .in-snow{position:absolute;inset:0}
#intro .in-snow i{position:absolute;top:-4vh;left:var(--x);width:var(--s);height:var(--s);border-radius:50%;background:#e9eef5;opacity:var(--o);animation:inFall var(--d) linear var(--dl) infinite}
@keyframes inFall{from{transform:translate3d(0,-6vh,0)}to{transform:translate3d(var(--dx),108vh,0)}}
#intro .in-c{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;text-align:center;padding:0 16px}
#intro h1{margin:0;font:400 clamp(26px,5vw,58px)/1.1 var(--f-cap,Georgia,serif);letter-spacing:.2em;margin-right:-.2em;color:#f1e4c6;text-transform:uppercase;opacity:0;
  animation:inTitle 2.6s ease .9s forwards}
@keyframes inTitle{0%{opacity:0;filter:blur(16px);letter-spacing:.34em;text-shadow:0 0 0 rgba(255,170,80,0)}60%{opacity:.95;filter:blur(2px)}100%{opacity:1;filter:blur(0);letter-spacing:.2em;text-shadow:0 0 28px rgba(255,170,90,.55),0 0 70px rgba(255,140,60,.25)}}
#intro p{margin:0;font:italic 400 clamp(15px,2vw,22px) var(--f-roman,Georgia,serif);letter-spacing:.08em;color:#c9b78f;opacity:0;animation:inSub 1.4s ease 3.2s forwards}
@keyframes inSub{to{opacity:.9}}
#intro .in-rule{width:min(260px,50%);height:1px;background:linear-gradient(90deg,transparent,#b89a5e,transparent);opacity:0;animation:inSub 1.4s ease 3s forwards}
@media (prefers-reduced-motion:reduce){#intro .in-snow{display:none}}
`;

export function createIntro() {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const el = document.createElement('div'); el.id = 'intro';
  const flakes = Array.from({ length: 70 }, () => `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--s:${(1.5 + Math.random() * 2.8).toFixed(1)}px;--o:${(0.25 + Math.random() * 0.55).toFixed(2)};--d:${(8 + Math.random() * 8).toFixed(1)}s;--dl:${(-Math.random() * 14).toFixed(1)}s;--dx:${((Math.random() - 0.5) * 14).toFixed(1)}vw"></i>`).join('');
  el.innerHTML = `<div class="in-snow">${flakes}</div><div class="in-c"><h1>Silent Night Delivery</h1><div class="in-rule"></div><p>Whitechapel · Christmas Eve, 1888</p></div>`;
  (document.getElementById('app') || document.body).appendChild(el);
  // The timeline runs on frame time (capped per frame): while the heavy scene build blocks the page the intro simply waits, instead of expiring unseen.
  const FADE_AT = 5.5, END = 6.4; let done = false, acc = 0, skipAt = -1, bellT = 0, lastT = performance.now();
  window.__introT = 0;
  const end = () => { if (done) return; done = true; clearTimeout(bellT); removeEventListener('keydown', skip, true); el.remove(); st.remove(); };
  function skip(e) { if (done || skipAt >= 0) return; if (e && e.type !== 'keydown') { e.stopPropagation(); e.preventDefault(); } skipAt = acc; }
  el.addEventListener('pointerdown', skip, true); el.addEventListener('click', (e) => { e.stopPropagation(); }, true); addEventListener('keydown', skip, true);
  const tick = (now) => {
    if (done) return; requestAnimationFrame(tick);
    acc += Math.min(0.1, (now - lastT) / 1000); lastT = now; window.__introT = acc;
    for (const a of el.getAnimations({ subtree: true })) { a.pause(); a.currentTime = acc * 1000; }
    const o = skipAt >= 0 ? 1 - (acc - skipAt) / 0.45 : acc > FADE_AT ? 1 - (acc - FADE_AT) / (END - FADE_AT) : 1;
    el.style.opacity = Math.max(0, Math.min(1, o)); if (o <= 0) end();
  };
  requestAnimationFrame((t) => { lastT = t; tick(t); });
  // distant bells, only when the browser lets audio start without a gesture
  try { A.initAudio(); bellT = setTimeout(() => A.introBells(), 700); } catch (e) { /* silent */ }
  return { skip, get active() { return !done; } };
}
