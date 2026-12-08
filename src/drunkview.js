// The tutorial drunk's "seeing" (pure functions: no THREE, no DOM; tested by detail_loop/drunk_test.mjs).
// v3 (opening_v3.md): view range 16 -> 10.5 m, half angle 75 -> 50 deg (cone 150 -> 100 deg), and a suspicion delay: while the player is in view the suspicion
// meter fills at 1 /s and he only "sees" at SUS.fail (1.5 s); out of view it drains at 1.2 /s. '?' shows once the meter passes SUS.show.
export const VIEW = { range: 10.5, half: 50 * Math.PI / 180, near: 1.2 };
export const SUS = { fail: 1.5, rise: 1, fall: 1.2, show: 0.2 };
const dAng = (a, b) => { const d = a - b; return Math.atan2(Math.sin(d), Math.cos(d)); };
function segBox(x0, z0, x1, z1, b) {
  let t0 = 0, t1 = 1; const dx = x1 - x0, dz = z1 - z0;
  for (const [p, q0, lo, hi] of [[dx, x0, b.x0, b.x1], [dz, z0, b.z0, b.z1]]) {
    if (Math.abs(p) < 1e-9) { if (q0 < lo || q0 > hi) return false; continue; }
    let a = (lo - q0) / p, e = (hi - q0) / p; if (a > e) { const s = a; a = e; e = s; }
    t0 = Math.max(t0, a); t1 = Math.min(t1, e); if (t0 > t1) return false;
  }
  return true;
}
// d = { x, z, h } the drunk (h = heading, atan2(dx, dz) convention); pl = { x, z, crouch, hidden }; covers = [{x0,x1,z0,z1,full}]
export function drunkSees(d, pl, covers, view = VIEW) {
  if (pl.hidden) return false;
  const dx = pl.x - d.x, dz = pl.z - d.z, r = Math.hypot(dx, dz);
  if (r > view.range || !(r < view.near || Math.abs(dAng(Math.atan2(dx, dz), d.h)) < view.half)) return false;
  if (!pl.crouch) return true;
  return r < view.near || !covers.some(v => (v.full || pl.crouch) && segBox(d.x, d.z, pl.x, pl.z, v));
}
// one step of the suspicion meter; returns the new value (detected when >= SUS.fail)
export const susStep = (s, sees, dt) => Math.max(0, Math.min(SUS.fail + 0.5, s + (sees ? dt * SUS.rise : -dt * SUS.fall)));
