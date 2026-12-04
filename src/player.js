// First-person controller: walk / crouch / run, box collisions, stairs, footstep noise.
import * as THREE from 'three';
import { floorAt, stairAt, CREAKY_BOARDS } from './level.js';

export const SPEED = { walk: 2.2, crouch: 1.0, run: 4.0 };
const R = 0.25, STAND_EYE = 1.55, CROUCH_EYE = 0.8, STAND_H = 1.7, CROUCH_H = 1.0;

export function createPlayer(camera, colliders) {
  const p = {
    pos: new THREE.Vector3(), yaw: 0, pitch: 0, eye: STAND_EYE, crouch: false, running: false,
    keys: {}, sens: 0.0022, invertY: false, stepDist: 0, lastStep: -1, onBoard: false, bob: 0, moving: 0, speed: 0,
    events: [],   // noise events {kind, x, y, z, loud}
  };
  const height = () => (p.crouch ? CROUCH_H : STAND_H);
  function blocked(x, z) {
    const y0 = p.pos.y + 0.05, y1 = p.pos.y + height();
    for (const c of colliders) {
      if (c.y1 <= y0 || c.y0 >= y1) continue;
      if (c.crouchPass && p.crouch) continue;
      const cx = Math.max(c.x0, Math.min(x, c.x1)), cz = Math.max(c.z0, Math.min(z, c.z1));
      if ((x - cx) ** 2 + (z - cz) ** 2 < R * R) return true;
    }
    return false;
  }
  p.canStand = () => {
    const y0 = p.pos.y + 0.05, y1 = p.pos.y + STAND_H;
    for (const c of colliders) {
      if (!c.crouchPass) continue; if (c.y1 <= y0 || c.y0 >= y1) continue;
      const cx = Math.max(c.x0, Math.min(p.pos.x, c.x1)), cz = Math.max(c.z0, Math.min(p.pos.z, c.z1));
      if ((p.pos.x - cx) ** 2 + (p.pos.z - cz) ** 2 < R * R) return false;
    }
    return true;
  };
  p.place = (x, z, yaw, y = 0) => { p.pos.set(x, y, z); p.yaw = yaw; p.pitch = 0; };
  p.look = (dx, dy) => { p.yaw -= dx * p.sens; p.pitch = Math.max(-1.35, Math.min(1.35, p.pitch - dy * p.sens * (p.invertY ? -1 : 1))); };

  p.update = (dt, enabled) => {
    p.events.length = 0;
    if (p.hidden || p.locked || p.frozen) enabled = false;
    const k = p.keys;
    const wantCrouch = !p.frozen && !!(k.KeyC || k.ControlLeft || k.ControlRight);
    if (wantCrouch) p.crouch = true; else if (p.crouch && p.canStand()) p.crouch = false;
    p.running = enabled && !p.crouch && !p.carry && !!(k.ShiftLeft || k.ShiftRight);
    let mx = 0, mz = 0;
    if (enabled) { if (k.KeyW || k.ArrowUp) mz -= 1; if (k.KeyS || k.ArrowDown) mz += 1; if (k.KeyA || k.ArrowLeft) mx -= 1; if (k.KeyD || k.ArrowRight) mx += 1; }
    const len = Math.hypot(mx, mz);
    const sp = (p.crouch ? SPEED.crouch : p.running ? SPEED.run : SPEED.walk) * (p.carry ? (p.crouch ? 0.7 : 0.88) : 1);
    p.moving = len > 0 ? 1 : 0; p.speed = len > 0 ? sp : 0;
    if (len > 0) {
      mx /= len; mz /= len;
      const s = Math.sin(p.yaw), c = Math.cos(p.yaw);
      const dx = (mx * c + mz * s) * sp * dt, dz = (-mx * s + mz * c) * sp * dt;
      const steps = Math.ceil(Math.hypot(dx, dz) / 0.08);
      for (let i = 0; i < steps; i++) {
        const nx = p.pos.x + dx / steps, nz = p.pos.z + dz / steps;
        if (!blocked(nx, p.pos.z)) p.pos.x = nx;
        if (!blocked(p.pos.x, nz)) p.pos.z = nz;
      }
      p.stepDist += Math.hypot(dx, dz);
      const stride = p.crouch ? 0.55 : p.running ? 0.9 : 0.7;
      if (p.stepDist > stride) {
        p.stepDist = 0;
        const onStairs = !!stairAt(p.pos.x, p.pos.z, p.pos.y);
        const kind = p.crouch ? 'crouch' : p.running ? 'run' : onStairs ? 'stair' : 'walk';
        p.events.push({ kind, loud: { crouch: 0.02, walk: 0.1, stair: 0.12, run: 0.32 }[kind] * (p.carry ? 1.6 : 1), carry: !!p.carry });
        if (p.running) p.events.push({ kind: 'bells', loud: 0.35 });
      }
    }
    // stairs and creaks
    const fy = floorAt(p.pos.x, p.pos.z, p.pos.y);
    p.pos.y += (fy - p.pos.y) * Math.min(1, dt * 14);
    if (Math.abs(fy - p.pos.y) < 0.01) p.pos.y = fy;
    const st = stairAt(p.pos.x, p.pos.z, p.pos.y);
    const stepIdx = st ? st.name + Math.floor((p.pos.z - st.z0) / ((st.z1 - st.z0) / st.steps)) : -1;
    if (stepIdx !== p.lastStep) { if (st && st.creaky.includes(Math.floor((p.pos.z - st.z0) / ((st.z1 - st.z0) / st.steps)))) p.events.push({ kind: 'creak', loud: p.crouch ? 0.35 : 0.6 }); p.lastStep = stepIdx; }
    const onB = CREAKY_BOARDS.some(b => Math.abs(p.pos.y - b.y) < 0.5 && (p.pos.x - b.x) ** 2 + (p.pos.z - b.z) ** 2 < b.r ** 2);
    if (onB && !p.onBoard) p.events.push({ kind: 'creak', loud: p.crouch ? 0.3 : 0.5 });
    p.onBoard = onB;
    p.events.forEach(e => { e.x = p.pos.x; e.y = p.pos.y + 0.2; e.z = p.pos.z; });

    // camera
    const target = p.crouch ? CROUCH_EYE : STAND_EYE;
    p.eye += (target - p.eye) * Math.min(1, dt * 10);
    p.bob += dt * (p.speed > 0 ? sp * 3.2 : 0);
    const bobY = p.speed > 0 ? Math.sin(p.bob) * (p.running ? 0.045 : 0.02) : 0;
    camera.position.set(p.pos.x, p.pos.y + p.eye + bobY, p.pos.z);
    camera.rotation.set(p.pitch, p.yaw, p.running ? Math.sin(p.bob * 0.5) * 0.012 : 0, 'YXZ');
  };
  p.eyePos = (v = new THREE.Vector3()) => v.set(p.pos.x, p.pos.y + p.eye, p.pos.z);
  return p;
}
