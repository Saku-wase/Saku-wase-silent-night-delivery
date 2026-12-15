// Structure rules (pure: no THREE, no DOM). blender_structures_design.md section 4: what the game derives from the structure data. Phase 1: decals (bills, notices, signs, plates, the wall lamp).
// A decal is a card on a code-owned host face (src/stageconst.js FACES): { id, type, host, u, v, p }. Its world pose is derived from the host frame, so it follows its wall.
import { FACES } from './stageconst.js';
const r6 = v => Math.round(v * 1e6) / 1e6;

// per type: default params and the one fixed property that matters to the budget / the lints. `mats` = the chunk material keys the builder uses (stage_check lints them against
// the chunk's baseline in tools/stage_budget.json); `scene` = built into the lane scene (merged per material by src/decals.js) instead of a stage chunk.
// Enums (`enum`) are the existing atlases only: a new name or word is a code change (atlas redraw), never data (design Q10).
export const DECAL_TYPES = {
  sign:        { mats: ['vc', 'sign'],            p: { w: 1.2, h: 0.3, idx: 0, d: 0.1 }, enums: { idx: 16 } },                  // enamel shop sign from the SIGNS atlas (stagekit.js), on a dark board
  timetable:   { mats: ['vc', 'glassD'],          p: { w: 1.6, h: 1.2 } },                                                       // station timetable board (frame + dark glass)
  wallClock:   { mats: ['vc', 'lampG'],           p: {} },                                                                       // station wall clock (dial, glass, hands); u, v = the centre
  plate:       { mats: ['vc', 'fascia'],          p: { row: 9, w: 1.2, h: 0.17 }, enums: { row: 10 } },                        // street-name plate from the fascia atlas rows (stagedeco.js), on a bracket
  wallLamp:    { mats: ['vc', 'lampG', 'add', 'addSoft'], p: { light: 'steady' }, lamp: true },                                // wall-bracket gas lamp: registers a lampstate lamp, a light point and a post lampPos slot
  numberPlate: { mats: [],                        p: { text: 'No. 9', d: 0.12 }, texts: ['No. 9', '28'] },                      // brass house-number plate (own mesh, own texture)
  notice:      { scene: true, p: { d: 0.305, curl: true, rz: 0 } },                                                              // police notice (policeNotice texture, curled corner)
  bill:        { scene: true, p: { d: 0.305, rz: 0 } },                                                                          // layered torn bills card (billsTex)
  billTorn:    { scene: true, p: { d: 0.025, cell: 0, scale: 1 }, enums: { cell: 4 }, rnd: true },                              // low / high torn bills (clutter.js atlas); the tilt is drawn from the clutter stream in id order
};
export const LIGHT_STATES = ['steady', 'pulse', 'flicker', 'off'];
export const decalParams = (it) => ({ ...(DECAL_TYPES[it.type] ? DECAL_TYPES[it.type].p : {}), ...(it.p || {}) });

export const faceOf = (host) => { const f = FACES[host]; if (!f) throw new Error('structrules: unknown host face ' + host); return f; };
// face frame -> world: u along the wall, d along the normal (stagekit.js Frame.pt)
export const facePt = (f, u, d) => [r6(f.ox + u * f.nz + d * f.nx), r6(f.oz - u * f.nx + d * f.nz)];
// world -> face frame (the inverse; used by the Blender exporter's python twin)
export const faceUV = (f, x, z) => ({ u: r6((x - f.ox) * f.nz - (z - f.oz) * f.nx), d: r6((x - f.ox) * f.nx + (z - f.oz) * f.nz) });
// the world pose of a decal: position of the card (x, y, z), the facing angle about y (the plane's +z turned to the host normal: atan2(nx, nz)), the roll about its own normal (rz, radians)
export function decalPoseOn(f, it) {   // on an explicit face frame (a moved wall: the decal follows)
  const p = decalParams(it), [x, z] = facePt(f, it.u, p.d || 0);
  return { x, y: it.v, z, ry: Math.atan2(f.nx, f.nz), rz: (p.rz || 0) * Math.PI / 180, nx: f.nx, nz: f.nz };
}
export const decalPose = (it) => decalPoseOn(faceOf(it.host), it);
// validation shared by the node lints and the game (throws on a broken item): host exists and belongs to the area, enums in range, texts known
export function checkDecal(it, area) {
  const T = DECAL_TYPES[it.type]; if (!T) throw new Error(`${it.id}: unknown decal type ${it.type}`);
  const f = faceOf(it.host); if (area && f.area !== area) throw new Error(`${it.id}: host ${it.host} belongs to ${f.area}, not ${area}`);
  const p = decalParams(it);
  for (const [k, n] of Object.entries(T.enums || {})) if (!Number.isInteger(p[k]) || p[k] < 0 || p[k] >= n) throw new Error(`${it.id}: ${k} must be an integer 0..${n - 1} (the atlas has ${n}), is ${p[k]}`);
  if (T.texts && !T.texts.includes(p.text)) throw new Error(`${it.id}: text must be one of ${T.texts.join(' / ')} (an atlas / texture of the game), is ${JSON.stringify(p.text)}`);
  if (T.lamp && !LIGHT_STATES.includes(p.light)) throw new Error(`${it.id}: light must be one of ${LIGHT_STATES.join(' / ')}`);
  for (const k of Object.keys(it.p || {})) if (!(k in T.p) && k !== 'rz') throw new Error(`${it.id}: unknown parameter ${k} for ${it.type}`);
  return true;
}
// decals of one area file (v3), with their poses; v1 / v2 files have none
export function deriveDecals(J, area) {
  const list = (J.decals || []).map(it => { checkDecal(it, area || J.area); return { ...it, p: decalParams(it), face: faceOf(it.host), pose: decalPose(it) }; });
  const byHost = (h) => list.filter(d => d.host === h), byType = (t) => list.filter(d => d.type === t);
  return { list, byHost, byType };
}
