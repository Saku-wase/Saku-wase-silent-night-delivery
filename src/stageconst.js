// Shared layout constants (pure: no THREE, no DOM; node lints import this file). One source for stage.js, lane.js, exterior.js, sleigh.js, archtrain.js.
// These are NOT editable in Blender: they are the code-owned frame (road, viaduct, lane walls, start points) that the area files are linted against.
export const ROAD = { w0: -34.5, w1: -32.4, e0: -25.6, e1: -21.3, z0: -81, z1: 25, cx: -29 };
export const VIA_H = 6.4, VIA_DECK = 6.9;   // the viaduct's brick top and deck (rail) height
export const VIA_CX = -19.1;                // the viaduct's centre line (archtrain.js; its solid runs x -21.3..-16.9)
export const ARCH_X = -21.2;                // reaching this x (|z+2.3| < 2.3) = through into the lane (the tutorial trigger)
export const ALLEY_X = -55;                 // centre line of the alley (constable patrol x)
export const LANE_Z = -4.6;                 // property line of the far side of the lane
export const FZ = -0.42;                    // plane of every terrace facade (street side)
export const LANE_ROAD_Z = -2.3;            // centre of the carriageway
export const START = { x: -19.8, z: -2.3, yaw: -Math.PI / 2 };   // inside the railway arch, facing down the lane
export const OPENING_START = { x: -24.95, z: -2.3, yaw: -Math.PI / 2 };   // first-person start after the cinematic (lane pad): on the apron at the arch mouth
export const PADS = { lane: { x: -28.4, z: -2.3, dir: +1 }, tut: { x: -28.4, z: -70.5, dir: -1 } };
export const LADDER_FOOT = { x: 3.3, z: -1.55 };   // the No. 28 ladder (house-tied)
export const ARCH_ZONE = { x0: -22.6, x1: -15.6, z0: -5.2, z1: 0.6 };   // the railway arch passage and its two mouths (archtrain.js ZONE)

// Host faces of the decals (blender_structures_design.md 2.4, phase 1): the code-owned wall frames that bills, notices, signs and plates are placed on. A face is the Frame of stagekit.js:
// origin (ox, oz), outward normal (nx, nz), u = (nz, -nx) runs along the wall, v is the height, d the offset along the normal. stage.js builds its facades on these same frames, so a
// decal follows its wall by construction. `len` / `h` size the outline drawn in Blender (90_reference). `area` = the area file that owns the decals on it. In phase 4 each of these becomes
// the id of a facade in the data and the decal `host` strings are renamed with it.
export const FACES = {
  'face.stn':       { area: 'station', chunk: 'stn',    ox: -36,   oz: -81,   nx: 0,  nz: 1,  len: 30,   h: 11 },     // station building, south face (u runs east)
  'face.alleyN.e':  { area: 'alley',   chunk: 'alleyN', ox: -53,   oz: -52,   nx: -1, nz: 0,  len: 22,   h: 12.5 },   // alley, north half, east wall (faces west, u runs north)
  'face.alleyS.b1': { area: 'alley',   chunk: 'alleyS', ox: -53,   oz: -13,   nx: 0,  nz: 1,  len: 18.5, h: 12.5 },   // alley bend, north wall of the road-side block (faces south, u runs east)
  'face.road3.h2':  { area: 'road',    chunk: 'road3',  ox: -34.5, oz: 13.5,  nx: 1,  nz: 0,  len: 22,   h: 10.6 },   // house 2 (faces east onto the road, u runs north)
  'face.lane.far':  { area: 'lane', ox: -23,  oz: LANE_Z, nx: 0, nz: 1,  len: 54,   h: 6 },     // the far side of the lane (faces +z, u = x + 23)
  'face.terrace':   { area: 'lane', ox: 38.5, oz: FZ,     nx: 0, nz: -1, len: 61.5, h: 6 },     // the terrace facades (faces -z, u = 38.5 - x)
  'face.no28':      { area: 'lane', ox: 11,   oz: -0.28,  nx: 0, nz: -1, len: 11,   h: 6 },     // No. 28 (faces -z, u = 11 - x; plane z -0.28 = FZ + 0.14, exterior.js)
  'face.arch.n':    { area: 'lane', ox: -21.1, oz: LANE_Z, nx: 0, nz: 1, len: 4.2,  h: 2.3 },    // railway arch, north wall inside (faces +z, u = x + 21.1)
  'face.arch.s':    { area: 'lane', ox: -16.9, oz: 0,     nx: 0, nz: -1, len: 4.2, h: 2.3 },     // railway arch, south wall inside (faces -z, u = -16.9 - x)
};
