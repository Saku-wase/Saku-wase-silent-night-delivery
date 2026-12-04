// Slow-burn dread for the title flythrough: a few cheap flat props that are switched on per shot (never a jump scare, never anything the game reacts to).
//   window  - a child's silhouette in the upper window of No. 28, watching the lane; absent on the next pass, then back; it sinks away from the glass late in the shot
//   alley   - a still top-hatted figure far down the alley in the fog, a little closer every time that shot repeats
//   lamp    - a gas lamp on the main road gutters out for a moment and relights
//   flap    - the letterbox of No. 28 lifts slightly as the shot ends on the door
// All of it is built before the shader prewarm (so no program is ever compiled later) and hidden whenever the title is not showing.
import * as THREE from 'three';

const ease = (x) => x * x * (3 - 2 * x);
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const LAMP = [-34.0, 3.3, -30];   // the lamp that goes out (nearest post-glow slot to this point)

export function createDread({ scene, post, reduced = () => false }) {
  const dark = new THREE.MeshLambertMaterial({ color: 0x030303, side: THREE.DoubleSide });
  const root = new THREE.Group(); root.name = 'dread'; scene.add(root);

  // ---- the child at the window (flat shape: head, hair, shoulders) ----
  const child = new THREE.Group(); child.position.set(5.5, 3.98, -0.30); root.add(child);
  {
    const s = new THREE.Shape(); s.moveTo(-0.27, 0); s.lineTo(-0.25, 0.14); s.quadraticCurveTo(-0.21, 0.25, -0.09, 0.29); s.lineTo(-0.06, 0.34); s.lineTo(0.06, 0.34); s.lineTo(0.09, 0.29); s.quadraticCurveTo(0.21, 0.25, 0.25, 0.14); s.lineTo(0.27, 0); s.lineTo(-0.27, 0);
    child.add(new THREE.Mesh(new THREE.ShapeGeometry(s, 10), dark));
    const head = new THREE.Mesh(new THREE.CircleGeometry(0.115, 18), dark); head.position.set(0, 0.45, 0); head.scale.set(1, 1.12, 1); child.add(head);
    const hair = new THREE.Mesh(new THREE.CircleGeometry(0.13, 14, 0, Math.PI), dark); hair.position.set(0, 0.46, 0); hair.rotation.z = 0; child.add(hair);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial({ color: 0x8f6430, transparent: true, opacity: 0.6, fog: true })); glow.position.set(0, 0.32, 0.03); glow.name = 'glow'; child.add(glow);
    const eye = new THREE.MeshBasicMaterial({ color: 0xffd9a0, fog: true });
    for (const sx of [-0.04, 0.04]) { const e = new THREE.Mesh(new THREE.CircleGeometry(0.008, 6), eye); e.position.set(sx, 0.47, -0.004); e.name = 'glint'; child.add(e); }
  }
  child.visible = false;

  // ---- the figure far down the alley ----
  const figure = new THREE.Group(); root.add(figure);
  {
    const s = new THREE.Shape(); s.moveTo(-0.3, 0); s.lineTo(-0.34, 0.9); s.quadraticCurveTo(-0.3, 1.45, -0.2, 1.5); s.lineTo(-0.1, 1.55); s.lineTo(-0.12, 1.7);
    s.lineTo(-0.2, 1.72); s.lineTo(-0.2, 1.76); s.lineTo(-0.15, 1.78); s.lineTo(-0.13, 2.02); s.lineTo(0.13, 2.02); s.lineTo(0.15, 1.78); s.lineTo(0.2, 1.76); s.lineTo(0.2, 1.72); s.lineTo(0.12, 1.7);
    s.lineTo(0.1, 1.55); s.lineTo(0.2, 1.5); s.quadraticCurveTo(0.3, 1.45, 0.34, 0.9); s.lineTo(0.3, 0); s.lineTo(-0.3, 0);
    figure.add(new THREE.Mesh(new THREE.ShapeGeometry(s, 8), dark));
  }
  figure.position.set(-55, 0, -27); figure.visible = false;

  // ---- No. 28's letterbox ----
  const brass = new THREE.MeshLambertMaterial({ color: 0x8a6a2a });
  const lb = new THREE.Group(); lb.position.set(5.5, 1.02, -0.34); root.add(lb);
  const slit = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.05, 0.012), dark); lb.add(slit);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.016, 0.012), brass); plate.position.set(0, 0.034, 0.002); lb.add(plate); const plate2 = plate.clone(); plate2.position.y = -0.034; lb.add(plate2);
  const flapPivot = new THREE.Group(); flapPivot.position.set(0, 0.026, -0.008); lb.add(flapPivot);
  const flap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.052, 0.008), brass); flap.position.set(0, -0.026, 0); flapPivot.add(flap);

  const saved = new Map(); let active = false;
  const d = {
    group: root,
    off() {   // the game is starting: nothing of this stays visible, the letterbox (a plain detail of the door) stays shut
      active = false; child.visible = false; child.scale.setScalar(1); child.rotation.y = 0; figure.visible = false; flapPivot.rotation.x = 0; restoreLamp();
    },
    // the gameplay opening cinematic (src/opening.js): the same child at the window while the camera swings past, larger so it reads from the street; off() hides it again
    cine(on, k, t, cam) {
      child.visible = on; if (!on) return;
      child.position.set(-12.62, 3.95 - (1 - k) * 0.25, -0.62 + (1 - k) * 0.08); child.scale.setScalar(1.9);   // one lit sash of the row 13 m west of No. 28 (the front of No. 28 itself sits in a 2 m alley and cannot be seen from the air), seen as the camera glides out of the arch
      child.getObjectByName('glow').material.opacity = 0.75 * k;
      const blink = !reduced() && k > 0.9 && (t * 1.7) % 1 < 0.2;
      child.children.forEach(c => { if (c.name === 'glint') c.visible = blink; });
    },
    update(dt, fly) {
      active = true;
      const s = fly.shot, t = fly.t, pass = fly.passes[fly.idx], calm = reduced();
      // child at the window: shows on even passes, sinks back from the glass near the end
      child.visible = s.id === 'window' && pass % 2 === 0 && t > 3.2;
      if (child.visible) {
        const sink = ease(clamp01((t - 9.8) / 3.4));
        child.position.y = 3.98 - sink * 0.34; child.position.z = -0.30 + sink * 0.12;
        child.getObjectByName('glow').material.opacity = 0.6 * (1 - sink); child.scale.setScalar(1 - sink * 0.04);
        const blink = !calm && t > 6.4 && t < 6.75;
        child.children.forEach(c => { if (c.name === 'glint') c.visible = blink; });
      }
      // alley: closer by 3 m every repeat (capped)
      figure.visible = s.id === 'alley';
      if (figure.visible) figure.position.z = Math.max(-40, -27 - 3.5 * pass);
      // letterbox flap
      let a = 0; if (s.id === 'door') a = ease(clamp01((t - 10.2) / 1.2)) * (1 - ease(clamp01((t - 13.6) / 0.8))) * 0.5;
      flapPivot.rotation.x = -a;
      lampT = s.id === 'road' ? t : -1;
    },
    // after the zone pass has set the post lamp slots: knock the nearest slot out while the lamp is dead
    afterZones() {
      if (!active || lampT < 0) { restoreLamp(); return; }
      const t = lampT, off = (t > 6.2 && t < 6.45) || (t > 6.6 && t < 8.7) || (t > 8.95 && t < 9.1);
      if (reduced() || !off) { restoreLamp(); return; }
      const lp = post.uniforms.lampPos.value; let best = -1, bd = 1e9;
      for (let i = 0; i < lp.length; i++) { const dd = (lp[i].x - LAMP[0]) ** 2 + (lp[i].z - LAMP[2]) ** 2; if (dd < bd) { bd = dd; best = i; } }
      if (best >= 0 && bd < 400) { if (!saved.has(best)) saved.set(best, lp[best].clone()); lp[best].set(0, -500, 0); }
    },
  };
  let lampT = -1;
  function restoreLamp() { if (!saved.size) return; const lp = post.uniforms.lampPos.value; saved.forEach((v, i) => lp[i].copy(v)); saved.clear(); }
  return d;
}
