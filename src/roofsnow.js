// Settled snow on every up-facing exterior surface above head height (slate roofs, flat tops, chimney caps, parapets, sills, lamp caps).
// A shader patch on the existing lit (Lambert) materials, applied once after the textures pass and before the prewarm, so the program count is
// fixed from load: no new meshes, no lights, no uniforms (the snow is a function of world position and the surface normal only).
//  - cover = smoothstep(0.55, 0.8, worldNormal.y) with a little noise on the threshold (pitched slate keeps ragged edges, flat tops are blanket-white)
//  - only above ~2.5 m world height, so pavements, kerbs, cart tops and every street-level view are unchanged
//  - the colour is a dim blue-white albedo, so the existing lamp / window / moon lights decide how bright it gets; a tiny emissive floor
//    (about 5 %) keeps it from collapsing to black under the night grade, it never glows
import * as THREE from 'three';
import { snowProgram } from './snow.js';

const KEY = 'roofsnow1';
const BLOCK = new Set(['interior', 'dread', 'sleigh']);   // roots whose materials must never get snow (rooms); a material shared with them is skipped too

export function roofSnow(scene) {
  const bad = new Set(), cand = new Set();
  const underBlocked = (o) => { for (let n = o; n; n = n.parent) { if (BLOCK.has(n.name) || n.isCamera) return true; } return false; };
  scene.traverse((o) => {
    if (!o.material || o.isSkinnedMesh || o.isPoints || o.isSprite) return;
    const ms = Array.isArray(o.material) ? o.material : [o.material], blocked = underBlocked(o);
    for (const m of ms) { if (!m) continue; if (blocked) bad.add(m); else cand.add(m); }
  });
  // the settled-snow material shares its programs with every plain Lambert+map+alphaTest material: patch those identically (shading off) so the program count is unchanged
  for (const m of [...cand, ...bad]) if (m.isMeshLambertMaterial && m.alphaTest > 0 && !m.userData.roofSnow && !Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile')) snowProgram(m);
  let n = 0;
  for (const m of cand) {
    if (bad.has(m) || !m.isMeshLambertMaterial || m.userData.roofSnow || m.transparent || m.emissiveMap || m.alphaTest > 0) continue;
    const prev = m.onBeforeCompile, key = m.customProgramCacheKey() + '|' + KEY;
    m.userData.roofSnow = true;
    m.onBeforeCompile = (sh, r) => {
      if (prev) prev.call(m, sh, r);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRW;')
        .replace('#include <project_vertex>', `#include <project_vertex>
{ vec4 rw = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  rw = instanceMatrix * rw;
#endif
  vRW = (modelMatrix * rw).xyz; }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRW;
float rsH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float rsN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(rsH(i), rsH(i + vec2(1, 0)), f.x), mix(rsH(i + vec2(0, 1)), rsH(i + vec2(1, 1)), f.x), f.y); }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ float hg = smoothstep(2.3, 3.3, vRW.y);
  if (hg > 0.001) {
    vec3 wn = normalize(normal * mat3(viewMatrix));            // view-space -> world-space normal
    vec2 sp = vRW.xz + vRW.y * 0.37;
    float nz = rsN(sp * 2.3) * 0.6 + rsN(sp * 9.0) * 0.4;      // drifts
    float up = smoothstep(0.50 + (nz - 0.5) * 0.12, 0.76 + (nz - 0.5) * 0.12, wn.y);
    float cov = up * hg * (0.74 + 0.22 * smoothstep(0.3, 0.7, nz));
    // R8: the dark ridge band is gone (it read as a stripe down the player's roof)
    float grain = 0.86 + 0.14 * rsN(sp * 31.0);
    vec3 sc = vec3(0.60, 0.66, 0.78) * grain * (0.8 + 0.4 * nz);
    float spk = step(0.992, rsH(floor(sp * 70.0))) * up * hg;   // a few frosty glints
    diffuseColor.rgb = mix(diffuseColor.rgb, sc, cov);
    totalEmissiveRadiance += vec3(0.024, 0.029, 0.040) * cov + vec3(0.05, 0.06, 0.08) * spk;
  } }`);
    };
    m.customProgramCacheKey = () => key;
    m.needsUpdate = true; n++;
  }
  return n;
}
