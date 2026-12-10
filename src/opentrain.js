// The steam train of the opening's circle (opening_v3.md): during the opening the express on the viaduct runs as a pure function of the opening time t, and the camera
// leaves its circle for a few seconds to fly beside it. Pure geometry (no THREE): shared by cityscape.js (places the mesh) and opening.js (the camera line).
// s = distance along the viaduct from its west end (-420, 160) through the kink (-29, 128) to (520, 70); the train runs west (s decreasing).
export const VIA_PTS = [[-420, 160], [-29, 128], [520, 70]];
const LEN = [0, 1].map(i => Math.hypot(VIA_PTS[i + 1][0] - VIA_PTS[i][0], VIA_PTS[i + 1][1] - VIA_PTS[i][1]));
export const VIA_LEN = LEN[0] + LEN[1];
export function viaAt(s) {   // { x, z, ux, uz } (u = direction of increasing s)
  const li = s < LEN[0] ? 0 : 1, sl = li === 0 ? s : s - LEN[0], [ax, az] = VIA_PTS[li], [bx, bz] = VIA_PTS[li + 1], ux = (bx - ax) / LEN[li], uz = (bz - az) / LEN[li];
  return { x: ax + ux * sl, z: az + uz * sl, ux, uz };
}
// the pass: the camera keeps circling (the same angle program) but its radius and height change so that it runs PASS.lat metres north of the track at y PASS.y.
// The express (front of the engine) is abeam the camera at t = tp - PASS.loco and runs PASS.vTrain, a little faster than the camera, so it overtakes slowly.
// PASS.lat / PASS.y were tightened (20 m / 23 m -> 11 m / 19 m) so the express fills the frame as it goes by: about 12 m from the camera at the abeam moment, close enough to startle.
export const PASS = { vTrain: 24, lat: 11, y: 19, loco: 1.5, front: 5.3 };
// nearest point of the viaduct to (x, z): { s, d } with d the signed distance (> 0 on the north side)
export function nearVia(x, z) {
  let best = null;
  for (let li = 0; li < 2; li++) {
    const [ax, az] = VIA_PTS[li], ux = (VIA_PTS[li + 1][0] - ax) / LEN[li], uz = (VIA_PTS[li + 1][1] - az) / LEN[li];
    const sl = Math.max(0, Math.min(LEN[li], (x - ax) * ux + (z - az) * uz)), qx = ax + ux * sl, qz = az + uz * sl, dx = x - qx, dz = z - qz, dist = Math.hypot(dx, dz);
    if (!best || dist < best.dist) best = { dist, s: (li ? LEN[0] : 0) + sl, d: dx * uz - dz * ux > 0 ? dist : -dist };   // (uz, -ux) = the north side
  }
  return best;
}
// z of the camera's line at x: the track's z(x) with the 12 degree kink rounded (c = 40 m), PASS.lat metres to the north
const SL0 = (VIA_PTS[0][1] - VIA_PTS[1][1]) / (VIA_PTS[1][0] - VIA_PTS[0][0]), SL1 = (VIA_PTS[1][1] - VIA_PTS[2][1]) / (VIA_PTS[2][0] - VIA_PTS[1][0]);
export function lineZ(x) {
  const u = x - VIA_PTS[1][0], c = 40, h = (SL0 + SL1) / 2 * u + (SL1 - SL0) / 2 * Math.sqrt(u * u + c * c), dh = (SL0 + SL1) / 2 + (SL1 - SL0) / 2 * u / Math.sqrt(u * u + c * c);
  return VIA_PTS[1][1] - h - PASS.lat * Math.sqrt(1 + dh * dh);
}
// s of the train's origin (the local x = 0; the front buffer is PASS.front ahead = smaller s): sAbeam = the camera's along-track position at t = tp - PASS.loco
// v4: the express speed is per pad (opening_v4_design.md 4.1: lane 32 m/s, tutorial 24 m/s, the camera flies 22 / 15 m/s alongside it and is overtaken at about 10 m/s)
export const trainS = (t, tp, sAbeam, v = PASS.vTrain) => sAbeam - v * (t - (tp - PASS.loco)) + PASS.front;
