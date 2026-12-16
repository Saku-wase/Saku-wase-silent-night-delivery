// The pure constants of the house shell (metres; no THREE, no DOM): the plot, the hall, the staircases, the rooms and the hinged doors.
// level.js builds the walls from them and re-exports them; node tools (tools/stage_refs.mjs: the shell reference of stage/house.blend, tools/stage_lint.mjs) import this file.
// The shell is code-owned (design 1.3: reference only in Blender): nothing here is read from stage/house.blend.
export const W = 5.5;            // one terrace plot (used by the street)
export const HW = 11, D = 11, FL2 = 2.9, CEIL = 2.75;
export const HALL = { x0: 4.25, x1: 6.75 };
export const STAIRS = [
  { name: 'grand', x0: 5.75, x1: 6.75, z0: 4.0, z1: 8.0, steps: 13, creaky: [2, 6] },
  { name: 'back', x0: 9.85, x1: 11.0, z0: 6.3, z1: 10.3, steps: 13, creaky: [4] },
];
export const STAIR = STAIRS[0];

// rooms (for the light and "where is she" logic)
export const ROOMS = {
  parlour: { x0: 0, x1: HALL.x0, z0: 0, z1: 5.5, fl: 0 }, study: { x0: 0, x1: HALL.x0, z0: 5.5, z1: D, fl: 0 },
  dining: { x0: HALL.x1, x1: HW, z0: 0, z1: 5.5, fl: 0 }, kitchen: { x0: HALL.x1, x1: HW, z0: 5.5, z1: D, fl: 0 },
  hall: { x0: HALL.x0, x1: HALL.x1, z0: 0, z1: D, fl: 0 },
  nursery: { x0: 0, x1: HALL.x0, z0: 0, z1: 5.5, fl: 1 }, playroom: { x0: 0, x1: HALL.x0, z0: 5.5, z1: D, fl: 1 },
  parents: { x0: HALL.x1, x1: HW, z0: 0, z1: 5.5, fl: 1 }, bath: { x0: HALL.x1, x1: HW, z0: 5.5, z1: D, fl: 1 },
  landing: { x0: HALL.x0, x1: HALL.x1, z0: 0, z1: D, fl: 1 },
};
// Hinged room doors (every doorway in the house except the locked ones). ax 'z': wall runs along z at x=pos; ax 'x': wall runs along x at z=pos.
// hinge: which end of the opening carries the hinge; sw: swing side (+1 / -1 along the wall normal); open: initial state
export const DOOR_DEFS = [
  { name: 'd_parlour', ax: 'z', pos: HALL.x0, a: 3.4, b: 4.3, fl: 0, hinge: 'a', sw: -1, open: true },
  { name: 'd_study', ax: 'z', pos: HALL.x0, a: 7.6, b: 8.5, fl: 0, hinge: 'b', sw: -1, open: false },
  { name: 'd_dining', ax: 'z', pos: HALL.x1, a: 1.4, b: 2.3, fl: 0, hinge: 'a', sw: 1, open: true },
  { name: 'd_kitchen', ax: 'z', pos: HALL.x1, a: 9.0, b: 9.9, fl: 0, hinge: 'b', sw: 1, open: false },
  { name: 'd_ps', ax: 'x', pos: 5.5, a: 1.5, b: 2.4, fl: 0, hinge: 'a', sw: 1, open: true },
  { name: 'd_dk', ax: 'x', pos: 5.5, a: 7.6, b: 8.5, fl: 0, hinge: 'b', sw: 1, open: true },
  { name: 'd_nursery', ax: 'z', pos: HALL.x0, a: 3.4, b: 4.3, fl: 1, hinge: 'a', sw: -1, open: true },
  { name: 'd_playroom', ax: 'z', pos: HALL.x0, a: 8.6, b: 9.5, fl: 1, hinge: 'b', sw: -1, open: false },
  { name: 'd_bath', ax: 'z', pos: HALL.x1, a: 9.0, b: 9.9, fl: 1, hinge: 'b', sw: 1, open: false },
  { name: 'd_np', ax: 'x', pos: 5.5, a: 1.5, b: 2.4, fl: 1, hinge: 'a', sw: 1, open: true },
];

// the legacy nodes; the ones tied to a piece of furniture (settee, p_tree, n_stock) follow it (HOUSE.nav, houserules.js NAV_TIED), the rest of the graph stays code
export const LEGACY_NAV_NODES = [
  ['settee', 2.5, 3.55, 0], ['p_c', 2.0, 2.4, 0], ['p_tree', 2.4, 1.7, 0], ['p_fire', 1.1, 2.6, 0], ['p_door', 3.85, 3.85, 0], ['p_sdoor', 1.95, 5.0, 0],
  ['h_p', 4.85, 3.85, 0], ['h_front', 5.2, 1.8, 0], ['h_d', 6.3, 1.85, 0], ['h_sbot', 6.25, 3.6, 0], ['h_mid', 5.0, 6.0, 0], ['h_s', 4.75, 8.05, 0], ['h_back', 5.2, 9.45, 0], ['h_k', 6.3, 9.45, 0],
  ['d_door', 7.2, 1.85, 0], ['d_c', 7.5, 3.6, 0], ['d_k', 8.05, 5.0, 0],
  ['k_d', 8.05, 6.0, 0], ['k_c', 7.4, 7.3, 0], ['k_h', 7.2, 9.45, 0], ['k_bs', 10.4, 5.95, 0],
  ['s_door', 3.8, 8.05, 0], ['s_c', 2.0, 7.4, 0], ['s_p', 1.95, 6.0, 0],
  ['u_stop', 6.25, 8.45, 1], ['u_back', 5.0, 8.6, 1], ['u_mid', 5.0, 6.0, 1], ['u_n', 4.85, 3.85, 1], ['u_front', 5.2, 1.8, 1], ['u_pl', 4.75, 9.05, 1], ['u_b', 6.3, 9.45, 1],
  ['n_door', 3.8, 3.85, 1], ['n_c', 2.0, 2.9, 1], ['n_stock', 1.05, 2.9, 1], ['n_pl', 1.95, 5.0, 1],
  ['pl_door', 3.8, 9.05, 1], ['pl_c', 2.1, 8.2, 1], ['pl_n', 1.95, 6.0, 1],
  ['b_door', 7.2, 9.45, 1], ['b_c', 8.4, 8.4, 1], ['b_corner', 9.4, 10.6, 1], ['b_bstop', 10.4, 10.65, 1],
];
export const NAV_EDGES = [
  ['settee', 'p_c'], ['settee', 'p_door'], ['p_c', 'p_tree'], ['p_c', 'p_fire'], ['p_c', 'p_door'], ['p_c', 'p_sdoor'], ['p_door', 'h_p'],
  ['h_p', 'h_front'], ['h_front', 'h_d'], ['h_p', 'h_sbot'], ['h_front', 'h_sbot'], ['h_p', 'h_mid'], ['h_mid', 'h_s'], ['h_s', 'h_back'], ['h_back', 'h_k'],
  ['h_d', 'd_door'], ['d_door', 'd_c'], ['d_c', 'd_k'], ['d_k', 'k_d'], ['k_d', 'k_c'], ['k_c', 'k_h'], ['k_h', 'h_k'], ['k_d', 'k_bs'], ['k_c', 'k_bs'],
  ['h_s', 's_door'], ['s_door', 's_c'], ['s_c', 's_p'], ['s_p', 'p_sdoor'],
  ['h_sbot', 'u_stop'], ['k_bs', 'b_bstop'],
  ['u_stop', 'u_back'], ['u_back', 'u_mid'], ['u_mid', 'u_n'], ['u_n', 'u_front'], ['u_n', 'n_door'], ['u_back', 'u_pl'], ['u_back', 'u_b'], ['u_stop', 'u_b'],
  ['n_door', 'n_c'], ['n_c', 'n_stock'], ['n_c', 'n_pl'], ['n_pl', 'pl_n'], ['pl_n', 'pl_c'], ['pl_c', 'pl_door'], ['pl_door', 'u_pl'],
  ['u_b', 'b_door'], ['b_door', 'b_c'], ['b_c', 'b_corner'], ['b_corner', 'b_bstop'],
];
