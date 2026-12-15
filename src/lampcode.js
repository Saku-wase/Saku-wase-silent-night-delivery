// Street lamps that are built in code (not in a .blend): the alley's wall lamp at the bend (the station lamps moved to stage/station.blend).
// Their `light` states live here, in a small table; the lamps of the Blender areas carry the custom property `light` instead.
// The state values are written by tools/lamp_assign.mjs (--write); change one by hand if you like (steady / pulse / flicker / off).
export const LIGHT_STATES = ['steady', 'pulse', 'flicker', 'off'];
export const CODE_LAMPS = [
  { id: 'alley.bend', area: 'alley', x: -52.5, y: 3.1, z: -12.45, light: 'steady' },
];
