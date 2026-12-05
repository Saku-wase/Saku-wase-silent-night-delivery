// Interaction markers: a small brass icon floats above an interactable while the player is looking at it.
// DOM overlay only (absolutely positioned elements projected from world positions): no shader programs, no draw calls.
// Also exports the shared line-of-sight test used by interact() so nothing can be used through a wall.
import * as THREE from 'three';

const SVG = (b) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${b}</svg>`;
const ICONS = {
  clue: SVG('<circle cx="10" cy="10" r="5.5"/><path d="M14.2 14.2L20 20"/>'),
  gift: SVG('<rect x="4" y="10" width="16" height="10" rx="1"/><path d="M3 7h18v3H3zM12 7v13M12 7c-1-3-5-4-5-1.5C7 7 9 7 12 7zM12 7c1-3 5-4 5-1.5C17 7 15 7 12 7z"/>'),
  stocking: SVG('<path d="M9 3h6v10l4.5 3.2c1.3 1 .7 3.3-1 3.8l-3 .8c-1 .3-2-.2-2.6-1L9 14.5z"/><path d="M9 6.5h6"/>'),
  up: SVG('<path d="M12 20V5M6 11l6-6 6 6"/>'),
  chimney: SVG('<path d="M7 21V9h10v12M5 9h14M9 9V5h6v4M12 3.5v-1"/><path d="M12 19v-4"/>'),
  door: SVG('<path d="M6 21V4h12v17M4 21h16"/><circle cx="15" cy="13" r="1" fill="currentColor"/>'),
};
export const LOS_TOL = 0.4;   // an occluder this close in front of the target counts as the target's own surface / a thin prop next to it

const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _rc = new THREE.Raycaster();
// true when an occluder (wall, ceiling...) sits between the camera and a point `dist` m away along `dir`
export function blockedBetween(rc, occluders, dist, tol = LOS_TOL) {
  rc.far = Math.max(0, dist - tol);
  return rc.far > 0 && rc.intersectObjects(occluders, false).length > 0;
}

export function createMarkers({ camera, canvas, root, interact, occluders, G, tut }) {
  const FADE = 0.2, RANGE = 10, CONE = Math.cos(14 * Math.PI / 180), TICK = 0.1;
  const box = new THREE.Box3(), ctr = new THREE.Vector3(), mpos = new THREE.Vector3(), v = new THREE.Vector3(), fwd = new THREE.Vector3(), cam = new THREE.Vector3();
  const css = document.createElement('style');
  css.textContent = '.mk{position:absolute;left:0;top:0;width:20px;height:20px;margin:-10px 0 0 -10px;color:#b99a5a;opacity:0;pointer-events:none;will-change:transform,opacity;filter:drop-shadow(0 0 3px rgba(0,0,0,.85))}.mk svg{display:block;animation:mkbob 3.2s ease-in-out infinite}.mk.done{filter:grayscale(1) drop-shadow(0 0 3px rgba(0,0,0,.85))}@keyframes mkbob{50%{transform:translateY(-3px)}}';
  document.head.appendChild(css);
  const layer = document.createElement('div'); layer.id = 'markers'; layer.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none'; root.appendChild(layer);
  const ents = new Map();   // mesh -> { el, a (alpha), want, done, type, pos }
  let acc = 0, focus = null, active = false;
  const api = { ents, focus: null, debug: () => [...ents.values()].map(e => ({ type: e.type, want: e.want, done: e.done, a: e.a, label: e.mesh.userData.label })) };

  // registry: type + done-state per interactable (derived from the same userData.action keys interact() uses)
  function classify(m) {
    const u = m.userData, a = u.action;
    if (G.ladder === 'carry' && a !== 'ladder') return null;   // shouldered ladder: only the spot to lean it is usable
    switch (a) {
      case 'clue': return ['clue', () => !!G.clues[u.clue]];
      case 'inspect_plate': return ['clue', () => !!tut.T.plate];
      case 'inspect_box': return ['clue', () => !!G.streetLine];
      case 'tree': return ['gift', () => !!G.tree];
      case 'stocking': return ['stocking', () => !!G.stocking];
      case 'fireplace': return ['chimney', () => false];
      case 'ladder': return G.ladder === 'none' || tut.on ? null : ['up', () => false];
      case 'ladder_take': return ['up', () => false];
      case 'door': case 'closet': return ['door', () => false];
      case 'cellar': return G.hasKey ? ['door', () => false] : null;
      default: return null;   // hiding spots, locked doors, pies, milk, dolls...: no marker
    }
  }
  api.classify = classify;
  api.worldCenter = (m, out) => { box.setFromObject(m); return box.getCenter(out); };

  function scan() {
    camera.updateMatrixWorld();
    camera.getWorldPosition(cam); camera.getWorldDirection(fwd);
    const seen = new Set();
    if (active) for (const m of interact) {
      const c = classify(m); if (!c) continue;
      m.getWorldPosition(v); if (v.distanceToSquared(cam) > (RANGE + 2) * (RANGE + 2)) continue;
      api.worldCenter(m, ctr);
      _d.copy(ctr).sub(cam); const dist = _d.length(); if (dist > RANGE || dist < 0.4) continue;
      _d.multiplyScalar(1 / dist); if (_d.dot(fwd) < CONE) continue;
      _rc.set(cam, _d); if (blockedBetween(_rc, occluders, dist)) continue;
      let e = ents.get(m);
      if (!e) { const el = document.createElement('div'); el.className = 'mk'; el.innerHTML = ICONS[c[0]]; layer.appendChild(el); e = { mesh: m, el, a: 0, type: c[0], icon: c[0], pos: new THREE.Vector3(), shown: false }; ents.set(m, e); }
      if (e.icon !== c[0]) { e.icon = e.type = c[0]; e.el.innerHTML = ICONS[c[0]]; }
      const hh = Math.min(0.5 * (box.max.y - box.min.y), 0.4);
      e.pos.copy(ctr); e.pos.y += hh + 0.18;
      e.done = c[1](); e.el.classList.toggle('done', e.done);
      seen.add(m);
    }
    for (const [m, e] of ents) e.want = seen.has(m);
  }

  api.update = (dt, on, foc) => {
    active = on; focus = foc || null; api.focus = focus ? focus.userData.label : null; api.on = on;
    acc += dt; if (acc >= TICK) { acc = 0; scan(); }
    if (!on) for (const e of ents.values()) e.want = false;
    const r = canvas.getBoundingClientRect();
    for (const e of ents.values()) {
      const tgt = e.want && e.mesh !== focus ? 1 : 0;   // the interaction prompt already names this object: no duplicate icon
      e.a += Math.sign(tgt - e.a) * Math.min(Math.abs(tgt - e.a), dt / FADE);
      if (e.a <= 0.001) { if (e.shown) { e.el.style.opacity = '0'; e.shown = false; } continue; }
      mpos.copy(e.pos).project(camera);
      if (mpos.z > 1) { e.el.style.opacity = '0'; continue; }
      e.shown = true;
      e.el.style.transform = `translate(${(r.left + (mpos.x * 0.5 + 0.5) * r.width).toFixed(1)}px,${(r.top + (-mpos.y * 0.5 + 0.5) * r.height).toFixed(1)}px)`;
      e.el.style.opacity = (e.a * (e.done ? 0.35 : 0.78)).toFixed(3);
    }
  };
  return api;
}
