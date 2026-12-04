// Title-screen camera: a slow cinematic flythrough of the real scene. Each shot is an eased dolly / pan / crane between two (position, look-at) pairs;
// shots are joined by a fade through black (post.uniforms.fade). Pure camera maths: the scene, its lights and its programs are never touched here.
import * as THREE from 'three';

// p0 -> p1 camera position, l0 -> l1 look-at point, fov, dur seconds. `tag` names the dread beats (see main.js) toggled while the shot plays.
export const SHOTS = [
  { id: 'canopy', dur: 15, p0: [-29.0, 1.75, -80.2], p1: [-32.5, 1.8, -76.5], l0: [-45, 2.4, -67], l1: [-48, 2.6, -64], fov: 58 },
  { id: 'market', dur: 16, p0: [-36, 1.7, -75], p1: [-45, 2.1, -70], l0: [-50, 2.4, -64], l1: [-52, 2.4, -62], fov: 60 },
  { id: 'alley', dur: 16, p0: [-55, 1.6, -53], p1: [-55, 1.5, -44], l0: [-55, 1.7, -20], l1: [-55, 1.7, -20], fov: 54 },
  { id: 'dray', dur: 14, p0: [-30, 1.5, -61], p1: [-28, 1.8, -55], l0: [-28, 1.2, -49.6], l1: [-28, 1.3, -49.6], fov: 56 },
  { id: 'road', dur: 16, p0: [-31, 1.7, -40], p1: [-30, 1.9, -22], l0: [-26, 3.2, 0], l1: [-24, 3.0, -2], fov: 58 },
  { id: 'window', dur: 16, p0: [5.4, 2.5, -2.5], p1: [5.65, 2.9, -2.1], l0: [5.5, 3.9, -0.3], l1: [5.5, 4.15, -0.3], fov: 36 },
  { id: 'door', dur: 16, p0: [1.0, 1.55, -3.6], p1: [5.15, 1.3, -1.7], l0: [5.5, 1.7, -0.3], l1: [5.5, 1.06, -0.35], fov: 50 },
  { id: 'roof', dur: 16, p0: [3.6, 8.2, -0.9], p1: [2.2, 8.3, 0.9], l0: [0, 8.5, 2.6], l1: [-0.5, 9.0, 2.6], fov: 58 },
];

const ease = (x) => x * x * (3 - 2 * x);
const FADE_IN = 1.4, FADE_OUT = 1.3;
const _p = new THREE.Vector3(), _l = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();

export function createFlythrough(camera) {
  const fl = {
    idx: 0, t: 0, passes: SHOTS.map(() => 0), manual: null, fade: 1, px: 0, py: 0, sx: 0, sy: 0,
    reduced: false,
    get shot() { return SHOTS[fl.idx]; },
    pass: () => fl.passes[fl.idx],
    update(dt, tag) {
      const s = SHOTS[fl.idx], slow = fl.reduced ? 0.22 : 1;
      fl.t += dt;
      if (fl.t >= s.dur) { fl.passes[fl.idx]++; fl.idx = (fl.idx + 1) % SHOTS.length; fl.t = 0; }
      const S = SHOTS[fl.idx];
      const u = Math.min(1, fl.t / S.dur), k = fl.reduced ? 0.5 + (ease(u) - 0.5) * 0.25 : ease(u);   // reduced motion: only a quarter of the move, so it is a very slow drift
      _p.set(...S.p0).lerp(_a.set(...S.p1), k); _l.set(...S.l0).lerp(_b.set(...S.l1), k);
      if (fl.manual) { _p.set(...fl.manual.p); _l.set(...fl.manual.l); }
      fl.sx += (fl.px - fl.sx) * Math.min(1, dt * 2.5); fl.sy += (fl.py - fl.sy) * Math.min(1, dt * 2.5);
      camera.position.copy(_p); camera.fov !== (fl.manual?.fov || S.fov) && (camera.fov = fl.manual?.fov || S.fov, camera.updateProjectionMatrix());
      camera.up.set(0, 1, 0); camera.lookAt(_l);
      const m = fl.reduced ? 0.35 : 1;
      // pointer parallax: a small sideways / vertical offset of the eye (true parallax) plus a hint of yaw
      camera.translateX(fl.sx * 0.22 * m); camera.translateY(-fl.sy * 0.12 * m);
      camera.rotateY(-fl.sx * 0.012 * m);
      fl.fade = fl.manual ? 0 : Math.max(fl.t < FADE_IN ? 1 - ease(fl.t / FADE_IN) : 0, fl.t > S.dur - FADE_OUT ? ease((fl.t - (S.dur - FADE_OUT)) / FADE_OUT) : 0);
      return fl.fade;
    },
    restart() { fl.idx = 0; fl.t = 0; },
  };
  return fl;
}
