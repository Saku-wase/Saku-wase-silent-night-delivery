// Gameplay opening cinematic (about 12 s) shown every time a run starts (Commence / tutorial / restart). Pure camera maths plus a DOM overlay: no new meshes, materials,
// lights or programs. 0-3 s the title hangs in a starry night sky; 3-10 s the camera cranes down out of the clouds over the whole town, passing No. 28 where one window shows a
// child's silhouette; 10-12 s it settles into the player's first-person eye and the hand fades in. Skippable; reduced motion gets a still title card and a fade instead.
import * as THREE from 'three';
import * as A from './audio.js';

export const DUR = 12, T_TEXT = 3, T_DESC = 3, T_LAND = 10;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const smoother = (x) => { x = clamp01(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const FOV_END = 62;

const CSS = `
#opening{position:fixed;inset:0;z-index:30;pointer-events:none;overflow:hidden;font-family:var(--f-roman,Georgia,serif)}
#opening .op-stars{position:absolute;inset:0;width:100%;height:100%}
#opening .op-cloud{position:absolute;left:-30%;width:160%;height:60%;will-change:transform,opacity;
  background:radial-gradient(ellipse 38% 40% at 22% 50%,rgba(74,92,128,.55),transparent 70%),radial-gradient(ellipse 34% 36% at 58% 40%,rgba(58,74,108,.6),transparent 70%),radial-gradient(ellipse 30% 40% at 86% 55%,rgba(82,98,134,.5),transparent 70%)}
#opening .op-veil{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 55%,rgba(44,56,82,.0) 0,rgba(30,40,62,.85) 78%);opacity:0}
#opening .op-c{position:absolute;left:0;right:0;top:38%;display:flex;flex-direction:column;align-items:center;gap:16px;text-align:center;padding:0 16px;will-change:opacity,transform,filter}
#opening h1{margin:0;font:400 clamp(34px,6.4vw,84px)/1.1 var(--f-black,serif);letter-spacing:.04em;margin-right:-.04em;color:#e8cf94;
  text-shadow:0 0 30px rgba(255,190,100,.5),0 0 80px rgba(255,150,60,.22),0 3px 4px rgba(0,0,0,.85)}
#opening .op-rule{width:min(300px,52%);height:1px;background:linear-gradient(90deg,transparent,#b89a5e,transparent)}
#opening p{margin:0;font:italic 400 clamp(14px,1.9vw,22px) var(--f-roman,Georgia,serif);letter-spacing:.12em;color:#c9b78f;text-shadow:0 1px 6px rgba(0,0,0,.9)}
#opening .op-hint{position:absolute;right:20px;bottom:16px;font:400 13px var(--f-roman,Georgia,serif);letter-spacing:.14em;color:rgba(230,220,196,.55);text-shadow:0 1px 4px #000;transition:opacity .6s}
@media (prefers-reduced-motion:reduce){#opening .op-cloud{display:none}}
`;

function starCanvas() {
  const c = document.createElement('canvas'); c.className = 'op-stars'; c.width = 960; c.height = 540;
  const g = c.getContext('2d'); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) {
    const x = r() * 960, y = r() * 540, b = Math.pow(r(), 3), rad = 0.5 + b * 1.4;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad * 3); gr.addColorStop(0, `rgba(255,244,220,${0.35 + b * 0.65})`); gr.addColorStop(1, 'rgba(255,244,220,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad * 3, 0, 7); g.fill();
  }
  return c;
}

// where the camera goes for a given landing point E {x,z,yaw}: seven eased keyframes (two high above the town, then down past the front of No. 28, then to the eye)
function buildPath(E, tut) {
  const ey = 1.55, fx = -Math.sin(E.yaw), fz = -Math.cos(E.yaw);   // forward vector of the player's yaw
  // after the sky phase the camera glides along the main road (x ~ -29) at 30 m and below: lit facades, chimneys and snowy roofs, smog beyond ~50 m
  const P = tut ? [
    [48, 104, 52], [-24, 22, 8], [-28, 18, -18], [-30, 14, -42], [-31, 9, -60], [-30.5, 5, -73], [E.x, ey, E.z],
  ] : [
    [48, 104, 52], [-30, 22, -50], [-29, 18, -36], [-28, 13, -20], [-27, 8, -6], [-23.5, 3, -2.3], [E.x, ey, E.z],
  ];
  const T = tut ? [
    [8, 150, -70], [-29, 8, -20], [-30, 7, -44], [-30, 5, -62], [-30, 3, -74], [-31, 2.5, -80], [E.x + fx * 20, ey, E.z + fz * 20],
  ] : [
    [8, 150, -70], [-30, 9, -26], [-29, 7, -14], [-28, 5, -2], [-14, 3.5, -2], [-8, 2.4, -1.5], [E.x + fx * 20, ey, E.z + fz * 20],
  ];
  const mk = (a) => new THREE.CatmullRomCurve3(a.map(v => new THREE.Vector3(...v)), false, 'centripetal');
  return { pos: mk(P), look: mk(T) };
}

export function createOpening({ camera, scene, post, dread, hud, reduced = () => false }) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const el = document.createElement('div'); el.id = 'opening'; el.hidden = true;
  el.innerHTML = '<div class="op-cloud" style="top:-8%"></div><div class="op-cloud" style="top:34%"></div><div class="op-veil"></div>'
    + '<div class="op-c"><h1>Silent Night Delivery</h1><div class="op-rule"></div><p>Whitechapel · 24th December 1888</p></div>'
    + '<div class="op-hint">Esc スキップ</div>';
  el.insertBefore(starCanvas(), el.firstChild);
  (document.getElementById('app') || document.body).appendChild(el);
  const q = (s) => el.querySelector(s), stars = q('.op-stars'), clouds = el.querySelectorAll('.op-cloud'), veil = q('.op-veil'), txt = q('.op-c'), hint = q('.op-hint');

  const o = {
    active: false, t: 0, hand: 0, exposure: 0, lift: 0, manual: null, paused: false, E: null, path: null, reduced: false, fog0: 0, done: null, maxT: DUR, snd: { bell1: false, bell2: false },
    // E = the landing point {x,z,yaw}; onDone(skipped) is called once, after which the caller owns the camera again
    begin(E, tut, onDone) {
      o.active = true; o.t = 0; o.hand = 0; o.E = E; o.done = onDone; o.reduced = reduced(); o.snd.bell1 = o.snd.bell2 = false;
      o.path = buildPath(E, tut); o.maxT = o.reduced ? 2.6 : DUR;
      o.fog0 = scene.fog && scene.fog.isFogExp2 ? scene.fog.density : 0;
      el.hidden = false; el.style.opacity = 1; hint.style.opacity = 1; o.apply(0);
    },
    // the pose at time t: eased progress k along the path (a slow drift while the title shows, then a crane-down that comes to rest)
    progress(t) { return t < T_DESC ? 0.018 * smooth(t / T_DESC) : 0.018 + 0.982 * smoother((t - T_DESC) / (DUR - T_DESC)); },
    apply(t) {
      if (o.reduced) { camera.fov = FOV_END; const p = o.path.pos.getPoint(1), l = o.path.look.getPoint(1); camera.position.copy(p); camera.up.set(0, 1, 0); camera.lookAt(l); camera.updateProjectionMatrix(); overlay(t); return; }
      const k = o.progress(t), p = o.path.pos.getPoint(k), l = o.path.look.getPoint(k);
      camera.position.copy(p); camera.up.set(0, 1, 0); camera.lookAt(l);
      if (o.manual) { camera.position.set(...o.manual.p); camera.lookAt(...o.manual.l); camera.fov = o.manual.fov || 60; camera.updateProjectionMatrix(); }   // test hook
      camera.rotateZ(Math.sin(Math.PI * k) * 0.05 * (1 - smooth((t - T_LAND) / 1.8)));   // a slight tilt that straightens as it lands
      const fov = FOV_END + 14 * Math.pow(1 - k, 2); if (Math.abs(camera.fov - fov) > 1e-4) { camera.fov = fov; camera.updateProjectionMatrix(); }
      // fog: thin while high (so the whole town shows), the normal street fog by the time the eye is at head height
      if (o.fog0) scene.fog.density = o.fog0 / (1 + Math.max(0, p.y - 3) * 0.06);
      overlay(t);
      // the child in No. 28's window: visible while the camera swings past (k ~ .55-.85), never a permanent figure
      const w = smooth((t - 9.2) / 0.5) * (1 - smooth((t - 11.0) / 0.7));
      dread.cine(w > 0.01, w, t, camera);
      o.hand = smooth((t - 10.6) / 1.1);
      o.exposure = 0.6 * smooth((t - 3) / 1.5) * (1 - smooth((t - 8) / 2.5)); o.lift = 0.35 * smooth((t - 3) / 1.5) * (1 - smooth((t - 8) / 2));   // the town is lifted out of the dark while it is seen from high up
    },
    update(dt) {
      if (!o.active) return;
      if (!o.paused) o.t += Math.min(dt, 0.05);
      const t = o.t;
      o.apply(t);
      if (!o.reduced) {
        if (!o.snd.bell1 && t > 1.2) { o.snd.bell1 = true; try { A.openingBell(1); } catch (e) { /* silent */ } }
        if (!o.snd.bell2 && t > 7.6) { o.snd.bell2 = true; try { A.openingBell(0.6); } catch (e) { /* silent */ } }
        try { A.windLevel(t < T_DESC ? 0.05 : 0.075 - 0.04 * smooth((t - 5) / 6), 0.5); } catch (e) { /* silent */ }
      }
      post.uniforms.fade.value = o.reduced ? 0 : 1 - smooth(t / 0.9);
      if (t >= o.maxT && !o.paused) o.finish(false);
    },
    finish(skipped) {
      if (!o.active) return; o.active = false; dread.off(); o.hand = 1;
      if (o.fog0) scene.fog.density = o.fog0;
      el.hidden = true; const cb = o.done; o.done = null; if (cb) cb(skipped);
    },
    skip() { if (o.active && o.t > 0.35) o.finish(true); },
  };
  // overlay: stars + clouds + title, driven by time
  function overlay(t) {
    if (o.reduced) {
      const a = t < 0.6 ? smooth(t / 0.6) : 1 - smooth((t - 1.7) / 0.8);
      stars.style.opacity = 0.9 * a; clouds.forEach(c => { c.style.opacity = 0; }); veil.style.opacity = 0.9 * a; txt.style.opacity = a; txt.style.transform = 'none'; txt.style.filter = 'none';
      el.style.background = `rgba(6,9,16,${0.92 * a})`; return;
    }
    el.style.background = 'none';
    const sky = 1 - smooth((t - 3.2) / 3.4);   // stars / title stay while the camera is still in the sky, then thin out
    stars.style.opacity = sky * 0.95;
    const drift = t * 7;
    clouds[0].style.transform = `translate3d(${-drift}px,${t * 2}px,0)`; clouds[1].style.transform = `translate3d(${drift * 1.4 - 80}px,0,0)`;
    const cl = smooth((t - 0.5) / 1.5) * (1 - smooth((t - 3.6) / 2.4)) * 0.8; clouds[0].style.opacity = cl; clouds[1].style.opacity = cl * 0.8;
    veil.style.opacity = 0.75 * smooth((t - 3.0) / 1.2) * (1 - smooth((t - 4.6) / 1.4));   // the camera passes through the cloud deck
    const a = smooth((t - 0.5) / 1.5) * (1 - smooth((t - 3.6) / 2.4));
    txt.style.opacity = a; txt.style.transform = `translate3d(0,${-t * 3}px,0) scale(${1 + t * 0.012})`; txt.style.filter = t > 3.6 ? `blur(${(smooth((t - 3.6) / 2.4) * 6).toFixed(1)}px)` : 'none';
    hint.style.opacity = t > 9.6 ? 1 - smooth((t - 9.6) / 0.8) : 1;
  }
  return o;
}
