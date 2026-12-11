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
