// Street lamps that are built in code (not in a .blend): none any more. The station lamps moved to stage/station.blend, the alley's wall lamp at the bend became the decal
// `dcl.alley.bend` (type wallLamp, stage/alley.blend). A lamp of a Blender area carries the custom property `light` (steady / pulse / flicker / off) instead.
export const LIGHT_STATES = ['steady', 'pulse', 'flicker', 'off'];
export const CODE_LAMPS = [];
