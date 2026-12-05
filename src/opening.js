// Gameplay opening cinematic (about 14 s) shown every time a run starts (Commence / tutorial / restart). Pure camera maths plus a DOM overlay: no meshes, materials,
// lights or programs of its own. 0-3 s the title hangs in a starry sky 150 m up; 3-10 s the camera drops through the clouds, takes in the lit town to the horizon (src/cityscape.js), swings over the map and glides down the main road past No. 28, where one window shows a
// child's silhouette; 12-14 s it settles into the player's first-person eye and the hand fades in. Skippable; reduced motion gets a still title card and a fade instead.
import * as THREE from 'three';
import * as A from './audio.js';

export const DUR = 14, T_TEXT = 3, T_DESC = 3, T_LAND = 12;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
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

// where the camera goes for a given landing point E {x,z,yaw}. Keyframes (time, position, look-at) along two Catmull-Rom curves; k(t) is a monotone cubic through the
// keyframe times, so the camera eases through every key without stopping. 0-3 s: 150 m up, looking into the starry sky under the title; 3-5.6 s: tilts to the horizon and
// drops through the cloud deck; 5.6-8.2 s: the lit town to the horizon (St Paul's on the western skyline); 8.2-10 s: swings south over the map; then the glide down the main road.
function buildPath(E, tut) {
  const ey = 1.55, fx = -Math.sin(E.yaw), fz = -Math.cos(E.yaw);   // forward vector of the player's yaw
  const K = [   // [t, [pos], [look]]
    [0, [60, 150, 40], [-120, 242, -10]],
    [3.0, [58, 146, 36], [-120, 232, -10]],
    [5.6, [40, 98, 22], [-300, 70, -10]],
    [8.2, [-10, 60, -30], [-300, 38, -40]],
  ].concat(tut ? [
    [10.0, [-24, 22, 8], [-29, 8, -20]], [10.9, [-28, 18, -18], [-30, 7, -44]], [11.8, [-30, 14, -42], [-30, 5, -62]], [12.6, [-31, 9, -60], [-30, 3, -74]], [13.3, [-30.5, 5, -73], [-31, 2.5, -80]],
  ] : [
    [10.0, [-30, 22, -50], [-30, 9, -26]], [10.9, [-29, 18, -36], [-29, 7, -14]], [11.8, [-28, 13, -20], [-28, 5, -2]], [12.6, [-27, 8, -6], [-14, 3.5, -2]], [13.3, [-23.5, 3, -2.3], [-8, 2.4, -1.5]],
  ]).concat([[14, [E.x, ey, E.z], [E.x + fx * 20, ey, E.z + fz * 20]]]);
  const mk = (i) => new THREE.CatmullRomCurve3(K.map(a => new THREE.Vector3(...a[i])), false, 'centripetal');
  const n = K.length, T = K.map(a => a[0]), dl = []; for (let i = 0; i < n - 1; i++) dl.push(1 / (n - 1) / (T[i + 1] - T[i]));   // slope of k(t) on each span
  const m = T.map((_, i) => i === 0 || i === n - 1 ? 0 : Math.min((dl[i - 1] * (T[i] - T[i - 1]) + dl[i] * (T[i + 1] - T[i])) / (T[i + 1] - T[i - 1]), 3 * Math.min(dl[i - 1], dl[i])));
  const kOf = (t) => {
    if (t <= 0) return 0; if (t >= T[n - 1]) return 1;
    let i = 0; while (i < n - 2 && t > T[i + 1]) i++;
    const h = T[i + 1] - T[i], u = (t - T[i]) / h, u2 = u * u, u3 = u2 * u, k0 = i / (n - 1), k1 = (i + 1) / (n - 1);
    return (2 * u3 - 3 * u2 + 1) * k0 + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * k1 + (u3 - u2) * h * m[i + 1];
  };
  return { pos: mk(1), look: mk(2), kOf };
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
    active: false, t: 0, hand: 0, exposure: 0, lift: 0, manual: null, paused: false, E: null, path: null, reduced: false, done: null, maxT: DUR, snd: { bell1: false, bell2: false },
    // E = the landing point {x,z,yaw}; onDone(skipped) is called once, after which the caller owns the camera again
    begin(E, tut, onDone) {
      o.active = true; o.t = 0; o.hand = 0; o.E = E; o.done = onDone; o.reduced = reduced(); o.snd.bell1 = o.snd.bell2 = false;
      o.path = buildPath(E, tut); o.maxT = o.reduced ? 2.6 : DUR;
      el.hidden = false; el.style.opacity = 1; hint.style.opacity = 1; o.apply(0);
    },
    // the pose at time t: eased progress k along the path (a slow drift while the title shows, then a crane-down that comes to rest)
    progress(t) { return o.path.kOf(t); },
    apply(t) {
      if (o.reduced) { camera.fov = FOV_END; const p = o.path.pos.getPoint(1), l = o.path.look.getPoint(1); camera.position.copy(p); camera.up.set(0, 1, 0); camera.lookAt(l); camera.updateProjectionMatrix(); overlay(t); return; }
      const k = o.progress(t), p = o.path.pos.getPoint(k), l = o.path.look.getPoint(k);
      camera.position.copy(p); camera.up.set(0, 1, 0); camera.lookAt(l);
      if (o.manual) { camera.position.set(...o.manual.p); camera.lookAt(...o.manual.l); camera.fov = o.manual.fov || 60; camera.updateProjectionMatrix(); }   // test hook
      camera.rotateZ(Math.sin(Math.PI * k) * 0.05 * (1 - smooth((t - T_LAND) / 1.8)));   // a slight tilt that straightens as it lands
      const fov = FOV_END + 14 * Math.pow(1 - k, 2); if (Math.abs(camera.fov - fov) > 1e-4) { camera.fov = fov; camera.updateProjectionMatrix(); }
      // (the fog follows the camera height in main.js updateZones: thin smog above the roofs, the street's own density below)
      overlay(t);
      // the child in No. 28's window: visible while the camera swings past (k ~ .55-.85), never a permanent figure
      const w = smooth((t - 11.2) / 0.5) * (1 - smooth((t - 13.0) / 0.7));
      dread.cine(w > 0.01, w, t, camera);
      o.hand = smooth((t - 12.6) / 1.1);
      o.exposure = 0.6 * smooth((t - 3) / 1.5) * (1 - smooth((t - 10) / 2.5)); o.lift = 0.35 * smooth((t - 3) / 1.5) * (1 - smooth((t - 10) / 2));   // the town is lifted out of the dark while it is seen from high up
    },
    update(dt) {
      if (!o.active) return;
      if (!o.paused) o.t += Math.min(dt, 0.05);
      const t = o.t;
      o.apply(t);
      if (!o.reduced) {
        if (!o.snd.bell1 && t > 1.2) { o.snd.bell1 = true; try { A.openingBell(1); } catch (e) { /* silent */ } }
        if (!o.snd.bell2 && t > 9.6) { o.snd.bell2 = true; try { A.openingBell(0.6); } catch (e) { /* silent */ } }
        try { A.windLevel(t < T_DESC ? 0.05 : 0.075 - 0.04 * smooth((t - 6) / 7), 0.5); } catch (e) { /* silent */ }
      }
      post.uniforms.fade.value = o.reduced ? 0 : 1 - smooth(t / 0.9);
      if (t >= o.maxT && !o.paused) o.finish(false);
    },
    finish(skipped) {
      if (!o.active) return; o.active = false; dread.off(); o.hand = 1;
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
    hint.style.opacity = t > 11.6 ? 1 - smooth((t - 11.6) / 0.8) : 1;
  }
  return o;
}
