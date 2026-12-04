// Live-reflection puddles: one Reflector over the road, cut into puddle shapes by a world-space mask.
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';

const Y = 0.03;   // reflector plane height; puddle quads carry their own height (road or pavement) in the geometry
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const W = 5.5, PAVE = 0.138;
const roadY = (z) => { const s = Math.abs(z + 2.3); const sm2 = (a, b, x) => sm(a, b, x); return s < 0.16 ? -0.04 + 0.02 * (s / 0.16) ** 2 : -0.02 + 0.055 * sm2(0.16, 0.75, s) - 0.015 * sm2(0.75, 1.3, s); };

// Where rain water actually collects: [x, z, rx, rz, y, rot]
//  - drip line under our eaves (pavement ~0.3 m off the wall), only where flags have sunk
//  - at the foot of every downpipe, spreading toward the kerb, and where that water meets the kerb channel
//  - the far side's drip line under the jettied shop fronts
//  - short pools in the centre kennel, a few ruts, and under the railway-arch vault
export const SITES = (() => {
  const out = [], SZ = 2, add = (x, z, rx, rz, y, rot = 0) => out.push([x, z, rx * SZ, rz * SZ, y, rot]);
  const pipes = [0.18, 10.82]; for (let i = -5; i <= 6; i++) if (i !== 0 && i !== 1) pipes.push(i * W + 0.18);
  for (const x of pipes) {
    const h = hash(x, 1);
    add(x + 0.12, -0.24, 0.28 + h * 0.12, 0.2, PAVE);                                   // at the shoe
    if (h > 0.08) add(x + 0.05 + (h - 0.5) * 0.4, -1.2, 0.55 + h * 0.4, 0.17, roadY(-1.2) + 0.02);   // in the kerb channel
  }
  for (let x = -23; x < 29; x += 1.1) { const h = hash(x, 2); if (h < 0.6) add(x + h, -0.36, 0.3 + h * 0.5, 0.17 + h * 0.1, PAVE, (h - 0.14) * 0.3); }
  for (let x = -16; x < 29; x += 1.25) { const h = hash(x, 3); if (h < 0.6) add(x + h, -3.9, 0.35 + h * 0.6, 0.18 + h * 0.1, PAVE, (h - 0.15) * 0.3); }
  for (let x = -16; x < 29; x += 3.2) { const h = hash(x, 4); if (h < 0.7) add(x + h * 2, -3.42, 0.5 + h * 0.6, 0.16, roadY(-3.42) + 0.02); }
  for (let x = -22; x < 29; x += 4.5) { const h = hash(x, 5); if (h < 0.3) add(x + h * 1.5, -2.3, 0.4 + h * 0.7, 0.15, roadY(-2.3) + 0.02); }
  [[-13.2, -2.92], [-10.4, -1.68], [-7.6, -1.7], [-4.3, -2.95], [-1.4, -2.95], [2.2, -1.66], [6.4, -2.9], [9.0, -2.94], [11.6, -1.68], [14.9, -2.9], [17.8, -1.68], [20.6, -2.92], [23.5, -2.9], [26.4, -1.7]].forEach(([x, z]) => add(x, z, 0.45, 0.24, roadY(z) + 0.02, 0.2));   // sunk setts in the ruts
  [[-19.6, -1.9], [-18.6, -2.75], [-19.2, -3.25]].forEach(([x, z]) => add(x, z, 0.5, 0.3, roadY(z) + 0.02, 0.4)); // drips under the arch vault
  return out.filter(s => s[0] > -23.2);   // nothing west of the arch (Stage A's road has no puddles)
})();

// JS twin of the GLSL edge (keep both in step). Returns 0..1.
export function puddleAt(x, z) {
  let m = 0;
  for (const [cx, cz, rx, rz, , rot] of SITES) {
    const c = Math.cos(rot), s = Math.sin(rot), dx = x - cx, dz = z - cz;
    const u = (dx * c + dz * s) / rx, v = (-dx * s + dz * c) / rz;
    const ph = cx + cz * 1.7, n = 0.2 * Math.sin(u * 3.1 + v * 2.3 + ph) + 0.08 * Math.sin(u * 7.3 - v * 5.1 + ph * 3.) + 0.05 * Math.sin(u * 13. + v * 11. + ph * 5.);
    m = Math.max(m, sm(-0.35, 0.55, 1 - Math.hypot(u, v) + n));
  }
  return m;
}

const MASK = `
varying vec3 vP;
float puddleMask(){
  float n=.2*sin(vP.x*3.1+vP.y*2.3+vP.z)+.08*sin(vP.x*7.3-vP.y*5.1+vP.z*3.)+.05*sin(vP.x*13.+vP.y*11.+vP.z*5.);
  return smoothstep(-.35,.55,1.-length(vP.xy)+n);
}`;

const Shader = {
  name: 'PuddleShader',
  uniforms: {
    color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
    time: { value: 0 }, fogColor: { value: new THREE.Color() }, fogDensity: { value: 0.05 },
  },
  vertexShader: `
    attribute vec3 pud; uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW; varying float vDepth; varying vec3 vP;
    void main(){ vP=pud; vUv=textureMatrix*vec4(position,1.); vec4 wp=modelMatrix*vec4(position,1.); vW=wp.xyz; vec4 mv=viewMatrix*wp; vDepth=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `
    uniform vec3 color; uniform sampler2D tDiffuse; uniform float time; uniform vec3 fogColor; uniform float fogDensity;
    varying vec4 vUv; varying vec3 vW; varying float vDepth;
    ${MASK}
    float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    void main(){
      float m=puddleMask();
      if(m<.002) discard;
      vec2 p=vW.xz;
      // ripples: slow swell + rain drip rings
      vec2 d=vec2(sin(p.x*9.+time*1.7)+sin(p.y*11.-time*1.3), sin(p.x*7.-time*1.1)+sin(p.y*13.+time*1.9))*.0035;
      float ring=0.;
      for(int i=0;i<3;i++){
        vec2 cell=floor(p*vec2(.9,1.4)+float(i)*7.3); vec2 cc=(cell+vec2(h21(cell+float(i)),h21(cell.yx+3.1))*.8+.1)/vec2(.9,1.4)-float(i)*7.3/vec2(.9,1.4);
        float ph=fract(time*.45+h21(cell+9.7)); float r=ph*.32; float dd=length(p-cc);
        float w=exp(-pow((dd-r)/.025,2.))*(1.-ph)*step(.35,h21(cell+2.2)); ring+=w;
        d+=normalize(p-cc+1e-4)*w*.01;
      }
      vec4 uv=vUv; uv.xy+=d*uv.w*1.4;
      vec3 refl=texture2DProj(tDiffuse,uv).rgb;
      vec3 V=normalize(cameraPosition-vW); float fr=pow(1.-clamp(V.y,0.,1.),3.);
      float k=clamp(.6+.6*fr,0.,1.);
      vec3 base=vec3(.012,.010,.009);
      vec3 sky=mix(fogColor,vec3(.42,.32,.2),.45)*(.06+.22*fr);   // misty sky mirrored in still water
      float deep=m*m;   // only the middle of a puddle is a mirror; the rim is just wet, darker stone
      vec3 col=mix(base,refl*vec3(1.3,1.4,1.6)+sky,k*.55*deep)+ring*deep*vec3(.035,.04,.055);
      // C1: dark silt ring just inside the edge, soft low-frequency silt stain just outside it
      float a=smoothstep(0.,.18,m)*(1.-smoothstep(.18,.45,m));
      col*=1.-.25*a;
      vec2 q=vW.xz*3.; vec2 qi=floor(q), qf=fract(q); qf=qf*qf*(3.-2.*qf);
      float sn=mix(mix(h21(qi),h21(qi+vec2(1.,0.)),qf.x),mix(h21(qi+vec2(0.,1.)),h21(qi+vec2(1.,1.)),qf.x),qf.y);
      float s=(1.-smoothstep(.02,.22,m))*smoothstep(.0,.12,m)*(.4+.6*sn);
      col*=1.-.18*s;
      float fg=1.-exp(-pow(vDepth*fogDensity,2.));
      col=mix(col,fogColor,fg);
      float al=m*m*(3.-2.*m)*.8*(1.-.3*fr*(1.-m));
      al=max(al,.25*s);
      gl_FragColor=vec4(col,al);
      #include <colorspace_fragment>
    }`,
};

export function createPuddles(scene, lights) {
  // one quad per site, built in the reflector's local frame (local x = world x, local y = -world z, local z = world y - Y)
  const pos = [], pud = [], idx = [];
  SITES.forEach(([cx, cz, rx, rz, y, rot], k) => {
    const c = Math.cos(rot), s = Math.sin(rot), b = pos.length / 3;
    for (const [u, v] of [[-1.45, -1.45], [1.45, -1.45], [1.45, 1.45], [-1.45, 1.45]]) {
      const wx = cx + u * rx * c - v * rz * s, wz = cz + u * rx * s + v * rz * c;
      pos.push(wx, -wz, y - Y); pud.push(u, v, cx + cz * 1.7);
    }
    idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('pud', new THREE.Float32BufferAttribute(pud, 3)); geo.setIndex(idx);
  geo.computeVertexNormals(); geo.computeBoundingSphere();
  const r = new Reflector(geo, { textureWidth: 480, textureHeight: 270, shader: Shader, clipBias: 0.003, multisample: 0 });
  r.rotation.x = -Math.PI / 2; r.position.set(0, Y, 0);
  r.camera.layers.set(2);
  const mat = r.material; mat.transparent = true; mat.depthWrite = false; mat.polygonOffset = true; mat.polygonOffsetFactor = -2; mat.polygonOffsetUnits = -2;
  r.renderOrder = 2;
  scene.add(r);
  lights.forEach(l => l.layers.enable(2));
  // The reflection used to render from inside the main pass (Reflector.onBeforeRender), i.e. as a nested render call with its own light state;
  // every shared material then saw a different lights version each call and rebuilt its program parameters twice per frame.
  // Rendering it before the main pass (same render state, same light set -- see enableLightLayers) removes that churn.
  const reflect = r.onBeforeRender; r.onBeforeRender = () => {};
  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sph = new THREE.Sphere();
  const inReflection = new Set(lights), others = [], saved = [];
  return {
    mesh: r,
    // call once every light exists: lights that were never part of the reflection (ambient, house lamps, glove, candle ...) are kept in the pass at intensity 0
    // so the light *count* matches the main pass, and the picture is the same as when they were left out
    collectLights(sc) { others.length = 0; sc.traverse(o => { if (o.isLight && !inReflection.has(o)) { o.layers.enable(2); others.push(o); } }); },
    renderReflection(renderer, sc, camera) {
      if (!r.visible) return;
      camera.updateMatrixWorld(); r.updateMatrixWorld();
      fr.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      if (!fr.intersectsSphere(sph.copy(geo.boundingSphere).applyMatrix4(r.matrixWorld))) return;
      for (let i = 0; i < others.length; i++) { saved[i] = others[i].intensity; others[i].intensity = 0; }
      try { reflect(renderer, sc, camera); } finally { for (let i = 0; i < others.length; i++) others[i].intensity = saved[i]; }
    },
    update(t, fog) {
      mat.uniforms.time.value = t;
      if (fog) { mat.uniforms.fogColor.value.copy(fog.color); mat.uniforms.fogDensity.value = fog.density ?? 0.05; }
    },
  };
}
