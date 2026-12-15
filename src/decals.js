// The decals of the lane scene (blender_structures_design.md 1.1, phase 1): police notices, layered bills and the brass number plate, placed from the `decals` of stage/lane.blend
// (collection 15_decals -> src/stage/lane.json). Each is a card on a code-owned host face (src/stageconst.js FACES), so its pose follows the wall: structrules.js decalPose().
// Every notice and every bill of the whole scene is merged per material into ONE mesh (they used to be 11 + 3 separate meshes = as many draw calls; the triangles are the same).
// The torn bills of the clutter (type billTorn) are built in clutter.js inside its rnd region (their tilt draws from the clutter stream, in id order).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tex } from './textures.js';
import { FONT } from './fonts.js';
import { LANE } from './stagedata.js';

// materials made by lane.js buildLane (its bill texture draws from the rnd stream there, in its legacy place)
export const DMAT = {};
// police notice card with its top-right corner curled away from the wall
export const noticePlane = () => { const g = new THREE.PlaneGeometry(0.45, 0.62, 2, 2), ps = g.attributes.position; for (let i = 0; i < ps.count; i++) if (ps.getX(i) > 0.1 && ps.getY(i) > 0.1) ps.setZ(i, 0.02); else if ((ps.getX(i) > 0.1 && ps.getY(i) > -0.1) || (ps.getY(i) > 0.1 && ps.getX(i) > -0.1)) ps.setZ(i, 0.006); g.computeVertexNormals(); return g; };

const E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), M4 = new THREE.Matrix4();
const toWorld = (geo, P) => { geo.applyMatrix4(M4.compose(V.set(P.x, P.y, P.z), Q.setFromEuler(E.set(0, P.ry, P.rz)), S)); return geo.index ? geo.toNonIndexed() : geo; };

export function buildSceneDecals(scene) {
  const buckets = new Map(), put = (mat, g) => { if (!buckets.has(mat)) buckets.set(mat, []); buckets.get(mat).push(g); };
  for (const d of LANE.decals.list) {
    const P = d.pose, p = d.p;
    if (d.type === 'notice') put(DMAT.notice, toWorld(p.curl ? noticePlane() : new THREE.PlaneGeometry(0.45, 0.62), P));
    else if (d.type === 'bill') put(DMAT.bill, toWorld(new THREE.PlaneGeometry(0.55, 0.55), P));
    else if (d.type === 'numberPlate' && p.text === '28') {   // the brass "28" of No. 28 (own texture, own mesh)
      const plate = tex(256, 128, (g, w, h) => { g.fillStyle = '#8a6a2a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#5a4416'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = 'rgba(255,230,150,.25)'; g.fillRect(8, 8, w - 16, 4); g.fillStyle = '#1a120c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `84px ${FONT.fell}`; g.fillText('28', w / 2, h / 2 + 6); });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), new THREE.MeshLambertMaterial({ map: plate })); m.position.set(P.x, P.y, P.z); m.rotation.y = P.ry; scene.add(m);
    }
  }
  for (const [mat, gs] of buckets) { const m = new THREE.Mesh(mergeGeometries(gs), mat); m.receiveShadow = true; m.name = 'decals'; scene.add(m); }
}
