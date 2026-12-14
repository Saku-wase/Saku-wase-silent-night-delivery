// Street lamps that are built in code (not in a .blend): the station forecourt and the alley's wall lamp at the bend.
// Their `light` states live here, in a small table; the lamps of the Blender areas carry the custom property `light` instead.
// The state values are written by tools/lamp_assign.mjs (--write); change one by hand if you like (steady / pulse / flicker / off).
export const LIGHT_STATES = ['steady', 'pulse', 'flicker', 'off'];
export const CODE_LAMPS = [
  { id: 'stn.01', area: 'station', x: -33.8, y: 3.3, z: -77.2, light: 'pulse' },
  { id: 'stn.02', area: 'station', x: -25.2, y: 3.3, z: -70.5, light: 'steady' },
  { id: 'stn.03', area: 'station', x: -33.8, y: 3.3, z: -62, light: 'flicker' },
  { id: 'alley.bend', area: 'alley', x: -52.5, y: 3.1, z: -12.45, light: 'steady' },
];
